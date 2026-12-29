import { sanitizeNarrativeText } from './sanitizeText.js';

/**
 * A receita da imagem, sem disco nem rede: serve ao servidor do computador (illustrationService) e ao
 * servidor na internet (illustrationEdge). Texto: design/art/guia-ilustracoes.md.
 */
export const ILLUSTRATION_MODEL = 'gemini-nano-banana-3';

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
export const FRAMING: Record<IllustrationKind, { ratio: '1:1' | '16:9'; text: string }> = {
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

/** O dia vira à meia-noite de São Paulo, a mesma hora do jogador. */
export function dayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
}

/** Tipo real do arquivo pelos primeiros bytes; `null` se não é imagem que o navegador abre. */
export function sniffImage(buf: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  const text = (from: number, to: number) => String.fromCharCode(...buf.subarray(from, to));
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** O texto que identifica a imagem guardada: mesma ficha, mesma receita e mesma versão, mesmo arquivo. */
export function imageIdentity(req: IllustrationRequest, prompt: string): string {
  return [ILLUSTRATION_MODEL, req.key, req.variant, prompt].join('\n');
}

/** Os parâmetros do pedido à API do Gemini. */
export function geminiParams(req: IllustrationRequest, prompt: string): Record<string, unknown> {
  return {
    model: ILLUSTRATION_MODEL,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'minimal' },
    response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: FRAMING[req.kind].ratio, image_size: '1K' },
  };
}
