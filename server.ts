import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import text2wav from 'text2wav';
import {
  NOOP_VITE_CLIENT_SOURCE,
  buildViteDevServerOptions,
  isHmrDisabled,
} from './src/server/viteDevShim';
import {
  NARRATIVE_MODEL,
  generateAiNarration,
  isGeminiConfigured,
} from './src/server/narrativeService';
import { isOwnComputer } from './src/server/antigravityImages';
import { generateIllustration, getIllustrationStatus } from './src/server/illustrationService';

const PORT = 3000;
const MAX_CACHE_ENTRIES = 160;
const MAX_TEXT_LENGTH = 800;

const ALLOWED_VARIANTS = new Set([
  'pt-br',
  'pt-br+m1',
  'pt-br+m2',
  'pt-br+m3',
  'pt-br+m4',
  'pt-br+m5',
  'pt-br+m6',
  'pt-br+m7',
  'pt-br+f1',
  'pt-br+f2',
  'pt-br+f3',
  'pt-br+f4',
  'pt-br+f5',
  'pt-br+whisper',
  'pt-br+croak',
]);

const wavCache = new Map<string, Buffer>();

function sanitizeText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

function clampNum(raw: unknown, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeVariant(raw: unknown): string {
  const v = String(raw ?? 'pt-br+m3').trim().toLowerCase();
  return ALLOWED_VARIANTS.has(v) ? v : 'pt-br+m3';
}

function getCachedWav(key: string): Buffer | null {
  const hit = wavCache.get(key);
  if (!hit) return null;
  // Refresh recency for LRU eviction
  wavCache.delete(key);
  wavCache.set(key, hit);
  return hit;
}

function setCachedWav(key: string, buf: Buffer): void {
  if (wavCache.has(key)) wavCache.delete(key);
  wavCache.set(key, buf);
  if (wavCache.size > MAX_CACHE_ENTRIES) {
    const oldest = wavCache.keys().next().value;
    if (oldest !== undefined) wavCache.delete(oldest);
  }
}

async function synthesizeWav(input: {
  text: unknown;
  variant: unknown;
  pitch: unknown;
  speed: unknown;
  wordGap: unknown;
}): Promise<{ wav: Buffer; cached: boolean; variant: string }> {
  const text = sanitizeText(input.text);
  if (!text) {
    throw new Error('Texto vazio para síntese de voz.');
  }
  const variant = sanitizeVariant(input.variant);
  const pitch = clampNum(input.pitch, 38, 8, 92);
  const speed = clampNum(input.speed, 158, 110, 220);
  const wordGap = clampNum(input.wordGap, 1, 0, 5);
  const cacheKey = `${variant}|${pitch}|${speed}|${wordGap}|${text}`;

  const cached = getCachedWav(cacheKey);
  if (cached) {
    return { wav: cached, cached: true, variant };
  }

  const TTS_TIMEOUT_MS = 4000;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const out = await Promise.race([
    text2wav(text, {
      voice: variant,
      pitch,
      speed,
      wordGap,
      amplitude: 110,
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error('Tempo limite excedido na síntese local de voz.');
        (err as Error & { code?: string }).code = 'TTS_TIMEOUT';
        reject(err);
      }, TTS_TIMEOUT_MS);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
  const wav = Buffer.from(out);
  setCachedWav(cacheKey, wav);
  return { wav, cached: false, variant };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/tts/status', (_req, res) => {
    res.json({
      ok: true,
      offlineWavEngine: 'text2wav-pt-br',
      language: 'pt-BR',
      variants: Array.from(ALLOWED_VARIANTS),
      cachedCount: wavCache.size,
      maxCacheEntries: MAX_CACHE_ENTRIES,
      timeoutMs: 4000,
    });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const result = await synthesizeWav({
        text: req.body?.text,
        variant: req.body?.variant,
        pitch: req.body?.pitch,
        speed: req.body?.speed,
        wordGap: req.body?.wordGap,
      });
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Engine', 'text2wav-pt-br');
      res.setHeader('X-TTS-Cache', result.cached ? 'hit' : 'miss');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(result.wav);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const message = err instanceof Error ? err.message : 'Falha na síntese local.';
      res.status(code === 'TTS_TIMEOUT' ? 504 : 400).json({ ok: false, error: message });
    }
  });

  app.get('/api/tts', async (req, res) => {
    try {
      const result = await synthesizeWav({
        text: req.query.text,
        variant: req.query.variant,
        pitch: req.query.pitch,
        speed: req.query.speed,
        wordGap: req.query.wordGap,
      });
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Engine', 'text2wav-pt-br');
      res.setHeader('X-TTS-Cache', result.cached ? 'hit' : 'miss');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(result.wav);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const message = err instanceof Error ? err.message : 'Falha na síntese local.';
      res.status(code === 'TTS_TIMEOUT' ? 504 : 400).json({ ok: false, error: message });
    }
  });

  app.get('/api/narrate/status', (_req, res) => {
    res.json({
      ok: true,
      available: isGeminiConfigured(process.env),
      model: NARRATIVE_MODEL,
      mutatesState: false,
    });
  });

  app.post('/api/narrate', async (req, res) => {
    const clientKey = req.ip || req.socket.remoteAddress || 'local';
    const result = await generateAiNarration(req.body, { env: process.env, clientKey });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        code: result.code || 'AI_ERROR',
        error: result.error || 'Falha na narração IA.',
      });
      return;
    }
    res.json({
      ok: true,
      model: result.model,
      narration: result.narration,
    });
  });

  app.get('/api/ilustracao/status', (req, res) => {
    res.json(getIllustrationStatus({ ownComputer: isOwnComputer(req.socket.remoteAddress, req.headers) }));
  });

  app.post('/api/ilustracao', async (req, res) => {
    const result = await generateIllustration(req.body, { ownComputer: isOwnComputer(req.socket.remoteAddress, req.headers) }).catch((err: unknown) => {
      // Disco cheio ou conta do dia ilegível: sem conferir o gasto, não desenha.
      console.error('[ilustracao]', err);
      return { ok: false as const, status: 500, code: 'STORAGE_ERROR', error: 'O servidor não conseguiu guardar a imagem.' };
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.setHeader('Content-Type', result.mime);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Ilustracao-Guardada', result.cached ? 'sim' : 'nao');
    res.send(result.image);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    if (isHmrDisabled(process.env)) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(NOOP_VITE_CLIENT_SOURCE);
      });
    }
    const vite = await createViteServer(buildViteDevServerOptions(process.env, httpServer));
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
