import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DrawError, drawWithAntigravity, findAntigravity, type DrawErrorCode } from './antigravityImages.js';
import {
  FRAMING, buildIllustrationPrompt, dayKey, geminiParams, imageIdentity, sniffImage, validateIllustrationRequest, type IllustrationRequest,
} from './illustrationRecipe.js';
import { isGeminiConfigured } from './narrativeService.js';

export * from './illustrationRecipe.js';

/**
 * Desenha a imagem de qualquer coisa do jogo a partir da ficha visual que ele manda, pelo Antigravity deste
 * computador (cota do plano) ou pela API do Gemini (chave do servidor).
 * Receita: design/art/guia-ilustracoes.md. Preço conferido em 2026-12-23: US$ 0,0336 por imagem de 1K,
 * sem cota grátis (https://aistudio.google.com/docs/pricing).
 */

/** Imagens novas por dia pela chave paga, quando IMAGE_DAILY_LIMIT não diz outra coisa. */
export const DEFAULT_DAILY_LIMIT = 20;
const TIMEOUT_MS = 60_000;
const MAX_PARALLEL = 2;

export type IllustrationErrorCode =
  | 'INVALID_PAYLOAD' | 'AI_NOT_CONFIGURED' | 'NOT_THIS_COMPUTER' | 'DAILY_LIMIT' | 'BUSY' | 'NO_IMAGE' | DrawErrorCode;

export type ImageProvider = 'antigravity' | 'gemini';

export type IllustrationResult =
  | { ok: true; image: Buffer; mime: string; cached: boolean; remaining: number | null }
  | { ok: false; status: number; code: IllustrationErrorCode; error: string };

interface InteractionImage { output_image?: { data?: string; mime_type?: string } | null }
type CreateInteraction = (params: Record<string, unknown>) => Promise<InteractionImage>;

export interface IllustrationOptions {
  env?: NodeJS.ProcessEnv;
  /** Pasta das imagens prontas e da conta do dia. */
  dir?: string;
  now?: () => Date;
  timeoutMs?: number;
  /** O pedido veio do próprio computador do servidor? O Antigravity só atende esse caso. */
  ownComputer?: boolean;
  createInteraction?: CreateInteraction;
}

/**
 * Quem desenha. IMAGE_PROVIDER manda; vazio usa o Antigravity se ele estiver neste computador, e senão a chave.
 * Escolhido o Antigravity, uma falha dele nunca passa para a chave paga.
 */
export function imageProviderOf(env: NodeJS.ProcessEnv): ImageProvider | null {
  const set = String(env.IMAGE_PROVIDER || '').trim().toLowerCase();
  if (set !== 'gemini' && findAntigravity(env)) return 'antigravity';
  if (set !== 'antigravity' && isGeminiConfigured(env)) return 'gemini';
  return null;
}

/** @returns quantas imagens novas por dia; `null` é sem limite. Vazio limita só a chave paga. */
export function dailyLimitOf(env: NodeJS.ProcessEnv): number | null {
  const raw = String(env.IMAGE_DAILY_LIMIT ?? '').trim().toLowerCase();
  if (raw === 'sem-limite') return null;
  if (raw === '') return imageProviderOf(env) === 'antigravity' ? null : DEFAULT_DAILY_LIMIT;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_DAILY_LIMIT;
}

function storeDir(opts: IllustrationOptions): string {
  const env = opts.env || process.env;
  return opts.dir || String(env.ILLUSTRATION_DIR || '').trim() || path.resolve(process.cwd(), 'data', 'ilustracoes');
}

function writeAtomic(file: string, data: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

/** A conta do dia mora em disco: reiniciar o servidor não libera mais gasto. */
function readUsage(dir: string, day: string): number {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, 'uso.json'), 'utf8')) as { day?: unknown; count?: unknown };
    return raw.day === day && Number.isInteger(raw.count) ? Number(raw.count) : 0;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return 0;
    throw err;
  }
}

function takeQuota(dir: string, day: string): void {
  writeAtomic(path.join(dir, 'uso.json'), JSON.stringify({ day, count: readUsage(dir, day) + 1 }));
}

/** Devolve uma imagem à conta. Se o dia virou no meio do pedido, a conta nova fica como está. */
function returnQuota(dir: string, day: string): void {
  const used = readUsage(dir, day);
  if (used > 0) writeAtomic(path.join(dir, 'uso.json'), JSON.stringify({ day, count: used - 1 }));
}

export function getIllustrationStatus(opts: IllustrationOptions = {}): {
  ok: true; available: boolean; provider: ImageProvider | null; reason: 'sem-gerador' | 'outro-aparelho' | ''; dailyLimit: number | null; remaining: number | null;
} {
  const env = opts.env || process.env;
  const dailyLimit = dailyLimitOf(env);
  const used = readUsage(storeDir(opts), dayKey((opts.now || (() => new Date()))()));
  const provider = imageProviderOf(env);
  const reason = !provider ? 'sem-gerador' : provider === 'antigravity' && opts.ownComputer === false ? 'outro-aparelho' : '';
  return {
    ok: true,
    available: !reason && dailyLimit !== 0,
    provider,
    reason,
    dailyLimit,
    remaining: dailyLimit === null ? null : Math.max(0, dailyLimit - used),
  };
}

const running = new Map<string, Promise<IllustrationResult>>();
let client: { key: string; ai: GoogleGenAI } | null = null;

function geminiInteraction(env: NodeJS.ProcessEnv): CreateInteraction {
  const key = String(env.GEMINI_API_KEY);
  if (!client || client.key !== key) client = { key, ai: new GoogleGenAI({ apiKey: key }) };
  const { ai } = client;
  return (params) => ai.interactions.create(params as Parameters<GoogleGenAI['interactions']['create']>[0]) as Promise<InteractionImage>;
}

/** Devolve a imagem da ficha: a guardada, a que já está sendo desenhada ou uma nova, nessa ordem. */
export async function generateIllustration(body: unknown, opts: IllustrationOptions = {}): Promise<IllustrationResult> {
  const env = opts.env || process.env;
  const checked = validateIllustrationRequest(body);
  if (!checked.ok) return { ok: false, status: 400, code: 'INVALID_PAYLOAD', error: checked.error };
  const req = checked.data;
  const dir = storeDir(opts);
  const prompt = buildIllustrationPrompt(req);
  const id = crypto.createHash('sha256').update(imageIdentity(req, prompt)).digest('hex');
  const file = path.join(dir, id + '.img');

  if (fs.existsSync(file)) {
    const image = fs.readFileSync(file);
    const mime = sniffImage(image);
    if (mime) return { ok: true, image, mime, cached: true, remaining: getIllustrationStatus(opts).remaining };
  }
  const same = running.get(file);
  if (same) return same;
  const provider: ImageProvider | null = opts.createInteraction ? 'gemini' : imageProviderOf(env);
  if (!provider) {
    return { ok: false, status: 501, code: 'AI_NOT_CONFIGURED', error: 'O servidor não tem Antigravity nem chave para desenhar imagens.' };
  }
  if (provider === 'antigravity' && opts.ownComputer === false) {
    return { ok: false, status: 403, code: 'NOT_THIS_COMPUTER', error: 'O Antigravity só desenha no computador onde o jogo está rodando.' };
  }
  if (getIllustrationStatus(opts).remaining === 0) {
    return { ok: false, status: 429, code: 'DAILY_LIMIT', error: 'As imagens novas de hoje acabaram.' };
  }
  if (running.size >= MAX_PARALLEL) {
    return { ok: false, status: 503, code: 'BUSY', error: 'Já há imagens sendo desenhadas. Tente de novo em instantes.' };
  }
  const job = draw(provider, req, prompt, file, dir, env, opts).finally(() => running.delete(file));
  running.set(file, job);
  return job;
}

async function draw(
  provider: ImageProvider, req: IllustrationRequest, prompt: string, file: string, dir: string, env: NodeJS.ProcessEnv, opts: IllustrationOptions
): Promise<IllustrationResult> {
  const day = dayKey((opts.now || (() => new Date()))());
  // A cota sai antes do pedido, para dois pedidos juntos não passarem do limite.
  takeQuota(dir, day);
  try {
    const image = provider === 'antigravity'
      ? await drawWithAntigravity(prompt, FRAMING[req.kind].ratio, { bin: String(findAntigravity(env)), env, timeoutMs: opts.timeoutMs })
      : await drawWithGemini(req, prompt, env, opts);
    const mime = image && sniffImage(image);
    if (!mime) {
      returnQuota(dir, day);
      return { ok: false, status: 422, code: 'NO_IMAGE', error: 'O gerador não desenhou esta ficha.' };
    }
    writeAtomic(file, image);
    return { ok: true, image, mime, cached: false, remaining: getIllustrationStatus(opts).remaining };
  } catch (err) {
    const known = err instanceof DrawError ? err : null;
    // No tempo esgotado a imagem pode ter sido cobrada: a cota não volta.
    if (known?.code !== 'AI_TIMEOUT') returnQuota(dir, day);
    console.error('[ilustracao]', err instanceof Error ? err.message : err);
    if (known) return { ok: false, status: known.code === 'AI_TIMEOUT' ? 504 : 502, code: known.code, error: known.message };
    return { ok: false, status: 502, code: 'AI_ERROR', error: 'O gerador de imagens falhou.' };
  }
}

async function drawWithGemini(req: IllustrationRequest, prompt: string, env: NodeJS.ProcessEnv, opts: IllustrationOptions): Promise<Buffer> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const create = opts.createInteraction || geminiInteraction(env);
    const interaction = await Promise.race([
      create(geminiParams(req, prompt)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DrawError('AI_TIMEOUT', 'A imagem demorou demais.')), opts.timeoutMs ?? TIMEOUT_MS);
      }),
    ]);
    return Buffer.from(String(interaction?.output_image?.data || ''), 'base64');
  } finally {
    clearTimeout(timer);
  }
}
