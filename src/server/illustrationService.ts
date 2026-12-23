import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DrawError, drawWithAntigravity, findAntigravity, type DrawErrorCode } from './antigravityImages';
import { isGeminiConfigured, sanitizeNarrativeText } from './narrativeService';

/**
 * Desenha a imagem de qualquer coisa do jogo a partir da ficha visual que ele manda, pelo Antigravity deste
 * computador (cota do plano) ou pela API do Gemini (chave do servidor).
 * Receita: design/art/guia-ilustracoes.md. Preço conferido em 2026-12-23: US$ 0,0336 por imagem de 1K,
 * sem cota grátis (https://aistudio.google.com/docs/pricing).
 */
export const ILLUSTRATION_MODEL = 'gemini-nano-banana-3';
/** Imagens novas por dia pela chave paga, quando IMAGE_DAILY_LIMIT não diz outra coisa. */
export const DEFAULT_DAILY_LIMIT = 20;
const TIMEOUT_MS = 60_000;
const MAX_PARALLEL = 2;
const APPEARANCE_MAX = 700;
const KEY_MAX = 120;
const MAX_VARIANT = 20;

/** Seção 1 do guia, palavra por palavra. O teste falha se um dos dois mudar sozinho. */
export const ILLUSTRATION_STYLE =
  'Ilustração original em estilo anime de aventura marítima, cartunesca e expressiva. ' +
  'Contorno de tinta marrom-escura com espessura variável, cor chapada com duas camadas ' +
  'de sombra, formas exageradas e silhueta fácil de reconhecer. Cores quentes contra azul ' +
  'profundo, com a luz do lugar e da hora. Sem texto, sem letras, sem moldura, sem ' +
  'marca-d\'água.';

export type IllustrationKind = 'pessoa' | 'ilha' | 'item' | 'criatura' | 'poder' | 'navio' | 'bandeira' | 'cena';

/** Seção 3 do guia: formato e enquadramento de cada tipo. */
const FRAMING: Record<IllustrationKind, { ratio: '1:1' | '16:9'; text: string }> = {
  pessoa: { ratio: '1:1', text: 'Meio-corpo de uma pessoa só, olhando de frente ou quase, com fundo simples do lugar onde ela vive.' },
  ilha: { ratio: '16:9', text: 'Vista a partir do mar, com um marco principal, céu e clima da região. Sem gente em destaque.' },
  item: { ratio: '1:1', text: 'Um objeto só, inteiro, sobre pergaminho ou madeira escura. Sem mãos e sem gente.' },
  criatura: { ratio: '1:1', text: 'Uma criatura só, de corpo inteiro, no lugar onde vive, com algo pequeno ao lado para mostrar o tamanho dela.' },
  poder: { ratio: '1:1', text: 'O efeito do poder em ação, visto de perto, saindo de uma figura sem rosto visível.' },
  navio: { ratio: '16:9', text: 'O navio inteiro, de lado, navegando, com velas e casco bem visíveis.' },
  bandeira: { ratio: '1:1', text: 'Uma bandeira de pano ao vento com um símbolo simples, sem letras.' },
  cena: { ratio: '16:9', text: 'O lugar e o momento vistos de meia distância, com as pessoas pequenas no quadro.' },
};

const LIMITS = 'Sem nudez, sem pose sensual e sem sangue. Não imite foto nem rosto de pessoa real, nem o desenho de uma obra conhecida.';
const MINOR = 'É uma criança ou adolescente: roupa comum e coberta, pose do dia a dia, sem ferimento.';

export interface IllustrationRequest {
  kind: IllustrationKind;
  /** Identidade no jogo. Só entra na conta do arquivo guardado, nunca no pedido de imagem. */
  key: string;
  appearance: string;
  minor: boolean;
  /** 0 é a primeira imagem; cada "Desenhar de novo" soma 1. */
  variant: number;
}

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

export function validateIllustrationRequest(
  body: unknown
): { ok: true; data: IllustrationRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Ficha visual inválida.' };
  const obj = body as Record<string, unknown>;
  const kind = obj.kind;
  if (typeof kind !== 'string' || !Object.hasOwn(FRAMING, kind)) return { ok: false, error: 'Tipo de imagem desconhecido.' };
  const key = sanitizeNarrativeText(obj.key, KEY_MAX);
  const appearance = sanitizeNarrativeText(obj.appearance, APPEARANCE_MAX);
  if (!key || appearance.length < 12) return { ok: false, error: 'A ficha visual precisa de identidade e aparência.' };
  const v = Number(obj.variant);
  const variant = Number.isInteger(v) && v > 0 ? Math.min(v, MAX_VARIANT) : 0;
  return { ok: true, data: { kind: kind as IllustrationKind, key, appearance, minor: obj.minor === true, variant } };
}

export function buildIllustrationPrompt(req: IllustrationRequest): string {
  return [ILLUSTRATION_STYLE, FRAMING[req.kind].text, 'Aparência: ' + req.appearance, req.minor ? MINOR : '', LIMITS]
    .filter(Boolean)
    .join('\n');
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

/** O dia vira à meia-noite de São Paulo, a mesma hora do jogador. */
function dayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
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

/** Tipo real do arquivo pelos primeiros bytes; `null` se não é imagem que o navegador abre. */
function sniffImage(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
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
  const id = crypto.createHash('sha256').update([ILLUSTRATION_MODEL, req.key, req.variant, prompt].join('\n')).digest('hex');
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
      create({
        model: ILLUSTRATION_MODEL,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: FRAMING[req.kind].ratio, image_size: '1K' },
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DrawError('AI_TIMEOUT', 'A imagem demorou demais.')), opts.timeoutMs ?? TIMEOUT_MS);
      }),
    ]);
    return Buffer.from(String(interaction?.output_image?.data || ''), 'base64');
  } finally {
    clearTimeout(timer);
  }
}
