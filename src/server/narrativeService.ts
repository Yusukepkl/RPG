import { GoogleGenAI } from '@google/genai';
import { buildNarratorVoiceBlock } from './narratorVoice';

export const NARRATIVE_MODEL = 'gemini-helium';
const NARRATE_TIMEOUT_MS = 12000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;

export interface NarrateRequestPayload {
  captainName: string;
  affinity: string;
  /** Resumo em texto dos sistemas de poder do capitão (ex.: "Ki (Dragon Ball, estágio Treinado)"). Só prosa. */
  powers: string[];
  /** Tripulantes no formato "Nome (Classe/Subclasse)", até 11. Só prosa: a IA não muda a tripulação. */
  crew: string[];
  /** Equipamento do capitão no formato "Nome (estado)", até 3 peças. Só prosa: a IA não dá nem tira itens. */
  gear: string[];
  location: string;
  sea: string;
  worldDay: number;
  sceneNumber: number;
  weather: string;
  actionLabel: string;
  actionOutcome: string;
  directorBeat: string;
  liveNpcNames: string[];
  /** Pessoas na cena como "Nome (ofício ou jeito de lutar, tradição)", até 4. Só prosa: sem rank nem números. */
  npcProfiles: string[];
  publicHeadlines: string[];
  publicMysteries: string[];
  /** Mundo vivo em texto (tempo, gente, facções, boatos que chegaram), até 6 linhas de 160. Só cenário. */
  livingWorld: string[];
  /** Trechos do códex único (docs/lore/codex) ligados à cena, até 4 de 600. Só fonte de lore, nunca segredo de mestre. */
  codexLore: string[];
  localReputation: number;
  injuries: string[];
  hull: number;
  supplies: number;
}

export interface NarrateOutput {
  atmosphericParagraph: string;
  captainLine: string;
  worldHook: string;
}

export interface NarrateServiceResult {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  model?: string;
  narration?: NarrateOutput;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function sanitizeNarrativeText(raw: unknown, maxLen = 420): string {
  return String(raw ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/authorTruth/gi, '')
    .replace(/trueVersion/gi, '')
    .replace(/\bEXCL-\d+\b/gi, '')
    .replace(/\b1522\b/g, '')
    .replace(/\bCM\b/g, '')
    .replace(/timeskip/gi, '')
    .replace(/multiverso/gi, 'único oceano')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeStringList(raw: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, maxItems)
    .map((item) => sanitizeNarrativeText(item, maxItemLen))
    .filter(Boolean);
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function isGeminiConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const key = String(env.GEMINI_API_KEY || '').trim();
  return key.length >= 10 && key !== 'MY_GEMINI_API_KEY';
}

export function checkNarrateRateLimit(clientKey: string, now = Date.now()): boolean {
  const key = String(clientKey || 'local').slice(0, 80);
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (rateBuckets.size > 500) {
      for (const [k, b] of rateBuckets.entries()) {
        if (now >= b.resetAt) rateBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function resetNarrateRateLimits(): void {
  rateBuckets.clear();
}

export function validateNarrateRequest(
  body: unknown
): { ok: true; data: NarrateRequestPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Corpo JSON inválido para narração.' };
  }
  const obj = body as Record<string, unknown>;
  // Rejeita explicitamente envio de campos secretos de mestre
  if ('authorTruth' in obj || 'trueVersion' in obj || 'gmSecrets' in obj) {
    return { ok: false, error: 'Campos sigilosos de mestre não são permitidos na camada narrativa pública.' };
  }

  const captainName = sanitizeNarrativeText(obj.captainName, 60);
  const location = sanitizeNarrativeText(obj.location, 80);
  if (!captainName || !location) {
    return { ok: false, error: 'Campos obrigatórios ausentes: captainName e location.' };
  }

  return {
    ok: true,
    data: {
      captainName,
      affinity: sanitizeNarrativeText(obj.affinity || 'Haki', 40) || 'Haki',
      powers: sanitizeStringList(obj.powers, 3, 80),
      crew: sanitizeStringList(obj.crew, 11, 80),
      gear: sanitizeStringList(obj.gear, 3, 80),
      location,
      sea: sanitizeNarrativeText(obj.sea || 'East Blue', 40) || 'East Blue',
      worldDay: clampInt(obj.worldDay, 1, 1, 99999),
      sceneNumber: clampInt(obj.sceneNumber, 1, 0, 99999),
      weather: sanitizeNarrativeText(obj.weather || 'Brisa salgada', 80) || 'Brisa salgada',
      actionLabel: sanitizeNarrativeText(obj.actionLabel || '', 160),
      actionOutcome: sanitizeNarrativeText(obj.actionOutcome || '', 320),
      directorBeat: sanitizeNarrativeText(obj.directorBeat || 'exploracao', 32) || 'exploracao',
      liveNpcNames: sanitizeStringList(obj.liveNpcNames, 5, 60),
      npcProfiles: sanitizeStringList(obj.npcProfiles, 4, 120),
      publicHeadlines: sanitizeStringList(obj.publicHeadlines, 3, 140),
      publicMysteries: sanitizeStringList(obj.publicMysteries, 3, 100),
      livingWorld: sanitizeStringList(obj.livingWorld, 6, 160),
      codexLore: sanitizeStringList(obj.codexLore, 4, 600),
      localReputation: clampInt(obj.localReputation, 0, -100, 100),
      injuries: sanitizeStringList(obj.injuries, 4, 80),
      hull: clampInt(obj.hull, 100, 0, 100),
      supplies: clampInt(obj.supplies, 100, 0, 100),
    },
  };
}

export function sanitizeAiNarration(raw: unknown): NarrateOutput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const atmosphericParagraph = sanitizeNarrativeText(obj.atmosphericParagraph, 520);
  const captainLine = sanitizeNarrativeText(obj.captainLine, 260);
  const worldHook = sanitizeNarrativeText(obj.worldHook, 280);
  if (!atmosphericParagraph || !captainLine) return null;
  return { atmosphericParagraph, captainLine, worldHook };
}

export function buildNarrationPrompt(ctx: NarrateRequestPayload): {
  systemInstruction: string;
  userPrompt: string;
} {
  const systemInstruction = [
    'Você é o narrador literário em português do Brasil do RPG "Uma Vida de Pirata — Mundo Vivo Multiculturas".',
    'REGRAS INVIOLÁVEIS:',
    '1. Único oceano sem multiverso, Era Única sem calendários numéricos de anos (NUNCA cite 1522, CM ou timeskip).',
    '2. NUNCA revele segredos ocultos de mestre, spoilers futuros, nem altere números de estado (não dê dinheiro, itens ou curas).',
    '3. NUNCA invente ou ressuscite NPCs fora da lista de NPCs vivos fornecida.',
    '4. Responda apenas em JSON válido com atmosphericParagraph (2-3 frases imersivas), captainLine (1 fala curta do capitão) e worldHook (1 frase de gancho do mundo vivo).',
    '5. mundoVivo descreve o mundo agora (tempo, gente, facções, boatos): use como cenário, sem contradizer e sem citar números.',
    '6. loreDoCodex traz trechos do códex do mundo ligados à cena: trate como verdade do mundo, use só o que couber na cena e não cite códigos, ranks nem preços.',
    buildNarratorVoiceBlock(),
  ].join('\n');

  const userPrompt = JSON.stringify({
    capitão: ctx.captainName,
    afinidade: ctx.affinity,
    poderesDoCapitao: ctx.powers,
    tripulacao: ctx.crew,
    equipamentoDoCapitao: ctx.gear,
    local: ctx.location,
    mar: ctx.sea,
    diaMundial: ctx.worldDay,
    cena: ctx.sceneNumber,
    clima: ctx.weather,
    ritmoDiretor: ctx.directorBeat,
    acaoRecente: ctx.actionLabel,
    resultadoMecanico: ctx.actionOutcome,
    npcsVivosNoLocal: ctx.liveNpcNames,
    pessoasNaCena: ctx.npcProfiles,
    manchetesPublicas: ctx.publicHeadlines,
    misteriosPublicos: ctx.publicMysteries,
    mundoVivo: ctx.livingWorld,
    loreDoCodex: ctx.codexLore,
    reputacaoLocal: ctx.localReputation,
    ferimentosAtivos: ctx.injuries,
    cascoPct: ctx.hull,
    suprimentosPct: ctx.supplies,
  });

  return { systemInstruction, userPrompt };
}

let cachedClientKey = '';
let cachedClient: GoogleGenAI | null = null;

function getAiClient(apiKey: string): GoogleGenAI {
  if (cachedClient && cachedClientKey === apiKey) return cachedClient;
  cachedClientKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedClient;
}

export async function generateAiNarration(
  body: unknown,
  opts?: {
    env?: NodeJS.ProcessEnv;
    clientKey?: string;
    createInteraction?: (params: Record<string, unknown>) => Promise<{ output_text?: string }>;
  }
): Promise<NarrateServiceResult> {
  const env = opts?.env || process.env;
  const validated = validateNarrateRequest(body);
  if (!validated.ok) {
    return { ok: false, status: 400, code: 'INVALID_PAYLOAD', error: validated.error };
  }

  if (!checkNarrateRateLimit(opts?.clientKey || 'local')) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: 'Muitas solicitações de narração em curto intervalo. Aguarde alguns segundos.',
    };
  }

  const useCustomInvoker = typeof opts?.createInteraction === 'function';
  if (!useCustomInvoker && !isGeminiConfigured(env)) {
    return {
      ok: false,
      status: 503,
      code: 'AI_NOT_CONFIGURED',
      error: 'Camada de prosa por IA não configurada no servidor; o motor narrativo determinístico local permanece ativo.',
    };
  }

  const { systemInstruction, userPrompt } = buildNarrationPrompt(validated.data);
  const requestParams = {
    model: NARRATIVE_MODEL,
    input: userPrompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' as const },
    store: false,
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema: {
        type: 'object',
        properties: {
          atmosphericParagraph: { type: 'string', description: 'Parágrafo narrativo imersivo de 2 a 3 frases em pt-BR.' },
          captainLine: { type: 'string', description: 'Fala curta e fiel ao capitão em pt-BR.' },
          worldHook: { type: 'string', description: 'Uma frase conectando o mundo vivo sem spoilers.' },
        },
        required: ['atmosphericParagraph', 'captainLine', 'worldHook'],
      },
    },
  };

  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const invoker = useCustomInvoker
      ? opts!.createInteraction!
      : (params: Record<string, unknown>) =>
          getAiClient(String(env.GEMINI_API_KEY)).interactions.create(
            params as Parameters<GoogleGenAI['interactions']['create']>[0]
          ) as Promise<{ output_text?: string }>;

    const interaction = await Promise.race([
      invoker(requestParams),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const e = new Error('Tempo limite excedido na narração IA.');
          (e as Error & { code?: string }).code = 'AI_TIMEOUT';
          reject(e);
        }, NARRATE_TIMEOUT_MS);
      }),
    ]);

    const rawText = (interaction && typeof interaction.output_text === 'string')
      ? interaction.output_text.trim()
      : '';
    if (!rawText) {
      return { ok: false, status: 502, code: 'EMPTY_AI_RESPONSE', error: 'A IA retornou resposta vazia.' };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { ok: false, status: 502, code: 'MALFORMED_AI_JSON', error: 'A IA retornou formato inválido.' };
    }

    const sanitized = sanitizeAiNarration(parsed);
    if (!sanitized) {
      return { ok: false, status: 502, code: 'INVALID_AI_SCHEMA', error: 'A resposta da IA não atendeu ao contrato narrativo seguro.' };
    }

    return {
      ok: true,
      status: 200,
      model: NARRATIVE_MODEL,
      narration: sanitized,
    };
  } catch (err) {
    const code = (err as { code?: string; status?: number } | null)?.code;
    const statusNum = (err as { status?: number } | null)?.status;
    if (code === 'AI_TIMEOUT') {
      return { ok: false, status: 504, code: 'AI_TIMEOUT', error: 'Tempo limite excedido ao consultar o serviço de narração.' };
    }
    if (statusNum === 429) {
      return { ok: false, status: 429, code: 'UPSTREAM_QUOTA', error: 'Cota temporariamente esgotada na API de IA.' };
    }
    if (statusNum === 401 || statusNum === 403) {
      return { ok: false, status: 502, code: 'UPSTREAM_AUTH', error: 'Credencial de IA rejeitada pelo serviço externo.' };
    }
    return { ok: false, status: 502, code: 'UPSTREAM_ERROR', error: 'Falha temporária no serviço de narração IA.' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
