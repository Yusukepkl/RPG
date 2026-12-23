import {
  buildIllustrationPrompt, dayKey, geminiParams, imageIdentity, sniffImage, validateIllustrationRequest,
} from './illustrationRecipe';

/**
 * O servidor de imagens na internet, para o jogo no celular (ADR 0011). Só usa o que todo ambiente web tem;
 * chave, banco e gerador chegam de fora por EdgeDeps. Mesmas rotas do server.ts: GET .../status e POST.
 */

/** Imagens novas por mês: os US$ 10 de crédito mensal do plano Pro pagam perto de 297 de 1K. */
export const DEFAULT_MONTHLY_LIMIT = 280;
export const CODE_MIN = 8;
const DRAW_TIMEOUT_MS = 90_000;
const BODY_MAX = 4_000;

export interface EdgeDeps {
  /** Código combinado com o jogador. Sem ele, qualquer pessoa gastaria os créditos. */
  accessCode: string;
  hasKey: boolean;
  monthlyLimit: number;
  now(): Date;
  used(month: string): Promise<number>;
  /** Tira uma imagem da conta do mês. @returns quantas foram usadas, ou `null` se o limite já acabou. */
  take(month: string, limit: number): Promise<number | null>;
  giveBack(month: string): Promise<void>;
  load(id: string): Promise<Uint8Array | null>;
  save(id: string, image: Uint8Array, mime: string): Promise<void>;
  create(params: Record<string, unknown>): Promise<{ output_image?: { data?: string } | null }>;
  timeoutMs?: number;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-codigo',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-Ilustracao-Guardada',
  'Cache-Control': 'no-store',
};

const fail = (status: number, code: string, error: string) => Response.json({ ok: false, code, error }, { status, headers: CORS });

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** Compara pelo resumo, para o tempo da resposta não contar quantas letras estão certas. */
async function sameCode(given: string, wanted: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(given), digest(wanted)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

function imageResponse(image: Uint8Array, mime: string, kept: boolean): Response {
  return new Response(new Uint8Array(image), { headers: { ...CORS, 'Content-Type': mime, 'X-Ilustracao-Guardada': kept ? 'sim' : 'nao' } });
}

export async function handleIllustration(request: Request, deps: EdgeDeps): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const month = dayKey(deps.now()).slice(0, 7);
  const ready = deps.hasKey && deps.accessCode.length >= CODE_MIN;
  const allowed = ready && await sameCode(request.headers.get('x-codigo') || '', deps.accessCode);

  if (request.method === 'GET' && new URL(request.url).pathname.endsWith('/status')) {
    const reason = !ready ? 'sem-gerador' : allowed ? '' : 'sem-codigo';
    const remaining = allowed ? Math.max(0, deps.monthlyLimit - await deps.used(month)) : 0;
    return Response.json({ ok: true, available: allowed && deps.monthlyLimit > 0, reason, period: 'mes', remaining }, { headers: CORS });
  }
  if (request.method !== 'POST') return fail(405, 'METHOD', 'Caminho desconhecido.');
  if (!ready) return fail(501, 'AI_NOT_CONFIGURED', 'O servidor de imagens ainda não tem chave e código.');
  if (!allowed) return fail(401, 'WRONG_CODE', 'O código do jogo não confere.');

  const raw = await request.text();
  if (raw.length > BODY_MAX) return fail(413, 'TOO_BIG', 'A ficha visual é grande demais.');
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return fail(400, 'INVALID_PAYLOAD', 'Ficha visual inválida.'); }
  const checked = validateIllustrationRequest(body);
  if (checked.ok === false) return fail(400, 'INVALID_PAYLOAD', checked.error);

  const prompt = buildIllustrationPrompt(checked.data);
  const id = Array.from(await digest(imageIdentity(checked.data, prompt)), b => b.toString(16).padStart(2, '0')).join('');
  const kept = await deps.load(id);
  const keptMime = kept && sniffImage(kept);
  if (kept && keptMime) return imageResponse(kept, keptMime, true);

  // A cota sai antes do pedido, para dois pedidos juntos não passarem do limite.
  if (await deps.take(month, deps.monthlyLimit) === null) return fail(429, 'LIMIT', 'As imagens novas deste mês acabaram.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let late = false;
  let image: Uint8Array;
  try {
    const answer = await Promise.race([
      deps.create(geminiParams(checked.data, prompt)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => { late = true; reject(new Error('tempo esgotado')); }, deps.timeoutMs ?? DRAW_TIMEOUT_MS); }),
    ]);
    image = Uint8Array.from(atob(String(answer.output_image?.data || '')), c => c.charCodeAt(0));
  } catch (err) {
    console.error('[ilustracao]', err instanceof Error ? err.message : err);
    // No tempo esgotado a imagem pode ter sido cobrada: a cota não volta.
    if (late) return fail(504, 'AI_TIMEOUT', 'A imagem demorou demais.');
    await deps.giveBack(month);
    const status = Number((err as { status?: unknown } | null)?.status);
    if (status === 402 || status === 429) return fail(502, 'AI_CREDIT', 'A conta do Gemini está sem crédito ou no limite.');
    if (status === 401 || status === 403) return fail(502, 'AI_KEY', 'O Gemini recusou a chave do servidor.');
    return fail(502, 'AI_ERROR', 'O gerador de imagens falhou.');
  } finally {
    clearTimeout(timer);
  }
  const mime = sniffImage(image);
  if (!mime) {
    await deps.giveBack(month);
    return fail(422, 'NO_IMAGE', 'O gerador não desenhou esta ficha.');
  }
  // A imagem já foi paga: se guardar falhar, ela vai para o jogador do mesmo jeito.
  await deps.save(id, image, mime).catch((err: unknown) => console.error('[ilustracao] guardar', err));
  return imageResponse(image, mime, false);
}
