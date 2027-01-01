/**
 * Rotas da API do jogo (voz e narrador), separadas do servidor
 * para rodarem também como função na Vercel (api/index.ts).
 */
import express, { type Express, type RequestHandler } from 'express';
import text2wav from 'text2wav';
import {
  dailyLimit,
  generateAiNarration,
  isNarrationOn,
  logLocalDailyFallback,
  narrationModel,
  takeDailyLocal,
  utcDay,
} from './narrativeService.js';

/**
 * Conta do dia no Supabase (tabela narracao_uso, migração 20261231120000_narracao.sql), que vale para
 * todas as cópias do servidor. Sem SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY, ou se o banco não
 * responder, vale a conta deste servidor.
 */
export function makeDailyTaker(env: NodeJS.ProcessEnv, fetchImpl: typeof fetch = fetch): () => Promise<boolean> {
  return async () => {
    const limit = dailyLimit(env);
    if (limit <= 0) return false;
    const url = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !key) {
      const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean).join(', ');
      logLocalDailyFallback(`Supabase sem configuração: ${missing} ausente(s)`);
      return takeDailyLocal(limit);
    }
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || key.length < 20) {
      logLocalDailyFallback('configuração do Supabase inválida');
      return takeDailyLocal(limit);
    }
    try {
      const resp = await fetchImpl(`${url}/rest/v1/rpc/narracao_tirar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ p_dia: utcDay(), p_limite: limit }),
      });
      if (!resp.ok) return takeDailyLocal(limit);
      const used = await resp.json();
      return typeof used === 'number' && used > 0;
    } catch {
      return takeDailyLocal(limit);
    }
  };
}

const MAX_CACHE_ENTRIES = 160;
const MAX_TEXT_LENGTH = 800;
const TTS_RATE_WINDOW_MS = 60_000;
const TTS_RATE_MAX_REQUESTS = 20;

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

function createTtsRateLimit(): RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  let requestCount = 0;

  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'local';
    let bucket = buckets.get(ip);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + TTS_RATE_WINDOW_MS };
      buckets.set(ip, bucket);
    }

    if (bucket.count >= TTS_RATE_MAX_REQUESTS) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({ ok: false, error: 'Limite de síntese de voz excedido.' });
      return;
    }

    bucket.count += 1;
    requestCount += 1;
    if (requestCount % 256 === 0) {
      for (const [key, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(key);
      }
    }
    if (buckets.size > 4096) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) buckets.delete(oldestKey);
    }
    next();
  };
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

/** Rotas /api do jogo. O servidor local e a função da Vercel usam as mesmas. */
export function createApiApp(app: Express = express()): Express {
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));
  const ttsRateLimit = createTtsRateLimit();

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

  app.post('/api/tts', ttsRateLimit, async (req, res) => {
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

  app.get('/api/tts', ttsRateLimit, async (req, res) => {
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
      available: isNarrationOn(process.env),
      model: narrationModel(process.env),
      dailyLimit: dailyLimit(process.env),
      mutatesState: false,
    });
  });

  app.post('/api/narrate', async (req, res) => {
    const clientKey = req.ip || req.socket.remoteAddress || 'local';
    const result = await generateAiNarration(req.body, { env: process.env, clientKey, takeDaily: makeDailyTaker(process.env) });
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

  return app;
}
