import { GoogleGenAI } from '@google/genai';
import { buildNarratorVoiceBlock } from './narratorVoice.js';
import { sanitizeNarrativeText } from './sanitizeText.js';

export { sanitizeNarrativeText };

export const NARRATIVE_MODEL = 'gemini-helium';
const NARRATE_TIMEOUT_MS = 12000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
/** Limite de narrações por dia quando o servidor não diz outro (NARRATE_DAILY_LIMIT). */
export const DEFAULT_DAILY_LIMIT = 150;

export interface NarrateRequestPayload {
  captainName: string;
  affinity: string;
  /** Raça e corpo do capitão quando ele não é humano (ex.: "Coralino: ombros largos, guelras..."). Só prosa. */
  captainLook: string;
  /** Resumo em texto dos sistemas de poder do capitão (ex.: "Energia Vital (Dragon Ball, estágio Treinado)"). Só prosa. */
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
  /** 'prosa' (padrão): só enfeita a cena do motor. 'cena': a IA escreve a cena inteira, como um mestre de mesa. */
  mode: 'prosa' | 'cena';
  /** Cartas da história (regras do mundo e fatos que cresceram na campanha), até 8 de 220. Só fonte, nunca ordem. */
  storyCards: string[];
  /** Resumo do que já aconteceu na saga, até 700 caracteres. */
  sagaSummary: string;
  /** Lembranças da memória do jogo ligadas à cena, até 5 de 240. Nunca segredo de mestre. */
  memories: string[];
  /** Escolhas que o capitão fez antes e o que veio delas, até 5 de 200 (melhoria 40: escolhas lembradas). */
  pastChoices: string[];
}

export interface NarrateOutput {
  atmosphericParagraph: string;
  captainLine: string;
  worldHook: string;
  /** Só no modo 'cena': a cena escrita em 2 a 5 parágrafos. */
  sceneParagraphs?: string[];
  /** Só no modo 'cena': uma frase do que ficou desta cena, para a memória do jogo. */
  memoryNote?: string;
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

/**
 * O narrador por IA só liga com a chave E com NARRATE_ENABLED=1. Sem os dois, o jogo segue com a
 * narração do motor, que não custa nada. Assim a chave pode ficar guardada sem gastar.
 */
export function isNarrationOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return isGeminiConfigured(env) && String(env.NARRATE_ENABLED || '').trim() === '1';
}

/** Modelo do narrador: NARRATE_MODEL no servidor, ou o padrão. */
export function narrationModel(env: NodeJS.ProcessEnv = process.env): string {
  const m = String(env.NARRATE_MODEL || '').trim();
  return /^[a-z0-9][a-z0-9.\-]{2,60}$/i.test(m) ? m : NARRATIVE_MODEL;
}

/** Narrações permitidas por dia (NARRATE_DAILY_LIMIT; 0 desliga). */
export function dailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const raw = String(env.NARRATE_DAILY_LIMIT ?? '').trim();
  if (!raw) return DEFAULT_DAILY_LIMIT;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 100000) : DEFAULT_DAILY_LIMIT;
}

/** Dia em UTC (AAAA-MM-DD), que é a chave da conta do dia. */
export function utcDay(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

const dailyCount = { day: '', used: 0 };
let loggedLocalDailyFallback = false;

export function logLocalDailyFallback(reason: string): void {
  if (loggedLocalDailyFallback) return;
  loggedLocalDailyFallback = true;
  console.warn(`[narrative] ${reason}; usando contador diário local em memória (takeDailyLocal).`);
}

/**
 * Conta do dia neste servidor. Tira uma narração do saldo, ou responde false quando acabou.
 * Quando há Supabase configurado, apiApp troca esta conta pela do banco (narracao_tirar), que vale
 * para todas as cópias do servidor.
 */
export function takeDailyLocal(limit: number, now = Date.now()): boolean {
  const day = utcDay(now);
  if (dailyCount.day !== day) { dailyCount.day = day; dailyCount.used = 0; }
  if (limit <= 0 || dailyCount.used >= limit) return false;
  dailyCount.used += 1;
  return true;
}

export function resetDailyCount(): void {
  dailyCount.day = ''; dailyCount.used = 0;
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
      captainLook: sanitizeNarrativeText(obj.captainLook || '', 240),
      powers: sanitizeStringList(obj.powers, 3, 80),
      crew: sanitizeStringList(obj.crew, 11, 80),
      gear: sanitizeStringList(obj.gear, 3, 80),
      location,
      sea: sanitizeNarrativeText(obj.sea || 'Mar do Leste', 40) || 'Mar do Leste',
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
      mode: obj.mode === 'cena' ? 'cena' : 'prosa',
      storyCards: sanitizeStringList(obj.storyCards, 8, 220),
      sagaSummary: sanitizeNarrativeText(obj.sagaSummary || '', 700),
      memories: sanitizeStringList(obj.memories, 5, 240),
      pastChoices: sanitizeStringList(obj.pastChoices, 5, 200),
    },
  };
}

export function sanitizeAiNarration(raw: unknown, mode: 'prosa' | 'cena' = 'prosa'): NarrateOutput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const captainLine = sanitizeNarrativeText(obj.captainLine, 260);
  const worldHook = sanitizeNarrativeText(obj.worldHook, 280);
  if (mode === 'cena') {
    const sceneParagraphs = sanitizeStringList(obj.sceneParagraphs, 5, 600);
    if (sceneParagraphs.length < 2 || !captainLine) return null;
    const memoryNote = sanitizeNarrativeText(obj.memoryNote || '', 200);
    return { atmosphericParagraph: sceneParagraphs[0], captainLine, worldHook, sceneParagraphs, memoryNote };
  }
  const atmosphericParagraph = sanitizeNarrativeText(obj.atmosphericParagraph, 520);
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
    '7. cartasDaHistoria, resumoDaSaga e lembrancas contam o que já aconteceu: não contradiga, não repita igual e não invente passado novo para o capitão.',
    '8. escolhasAnteriores são decisões que o capitão já tomou: quando couber, deixe uma pessoa ou o mundo lembrar delas, sem mudar o que veio delas.',
    '9. Fala entre aspas em resultadoMecanico já foi dita na cena: não repita, não mude e não responda por ninguém; descreva o gesto, a pausa e o lugar em volta dela.',
    ...(ctx.mode === 'cena' ? [
      'DIÁLOGO: gente fala. Sem fala em resultadoMecanico, ponha pelo menos uma fala curta entre aspas de alguém de pessoasNaCena ou da tripulacao, sobre o que está acontecendo ali; nunca uma fala do capitão fora de captainLine.',
      'MODO CENA INTEIRA: escreva a cena toda, como um mestre de mesa, em sceneParagraphs (2 a 5 parágrafos de até 4 frases).',
      'O resultadoMecanico é lei: o motor já decidiu o que deu certo, o que custou e quem ganhou; você só conta como foi, sem mudar nada.',
      'Não decida pelo capitão, não ofereça escolhas e não termine a cena com pergunta: as escolhas vêm do jogo.',
      'memoryNote: uma frase curta do que ficou desta cena, para o jogo lembrar depois.',
    ] : []),
    buildNarratorVoiceBlock(),
  ].join('\n');

  const userPrompt = JSON.stringify({
    capitão: ctx.captainName,
    afinidade: ctx.affinity,
    corpoDoCapitao: ctx.captainLook || undefined,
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
    cartasDaHistoria: ctx.storyCards.length ? ctx.storyCards : undefined,
    resumoDaSaga: ctx.sagaSummary || undefined,
    lembrancas: ctx.memories.length ? ctx.memories : undefined,
    escolhasAnteriores: ctx.pastChoices.length ? ctx.pastChoices : undefined,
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
    /** Tira uma narração do saldo do dia; false = acabou. Sem ela, vale a conta deste servidor. */
    takeDaily?: () => Promise<boolean> | boolean;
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
  if (!useCustomInvoker && !isNarrationOn(env)) {
    return {
      ok: false,
      status: 503,
      code: 'AI_NOT_CONFIGURED',
      error: 'Camada de prosa por IA não configurada no servidor; o motor narrativo determinístico local permanece ativo.',
    };
  }

  const take = opts?.takeDaily ?? (() => takeDailyLocal(dailyLimit(env)));
  let allowed = false;
  try { allowed = await take(); } catch { allowed = false; }
  if (!allowed) {
    return {
      ok: false,
      status: 429,
      code: 'DAILY_LIMIT',
      error: 'O narrador por IA chegou ao limite de hoje; o jogo segue com a narração do motor até amanhã.',
    };
  }

  const mode = validated.data.mode;
  const model = narrationModel(env);
  const { systemInstruction, userPrompt } = buildNarrationPrompt(validated.data);
  const schema = mode === 'cena'
    ? {
        type: 'object',
        properties: {
          sceneParagraphs: { type: 'array', items: { type: 'string' }, description: 'A cena inteira em 2 a 5 parágrafos, em pt-BR.' },
          captainLine: { type: 'string', description: 'Fala curta e fiel ao capitão em pt-BR.' },
          worldHook: { type: 'string', description: 'Uma frase conectando o mundo vivo sem spoilers.' },
          memoryNote: { type: 'string', description: 'Uma frase do que ficou desta cena.' },
        },
        required: ['sceneParagraphs', 'captainLine', 'worldHook', 'memoryNote'],
      }
    : {
        type: 'object',
        properties: {
          atmosphericParagraph: { type: 'string', description: 'Parágrafo narrativo imersivo de 2 a 3 frases em pt-BR.' },
          captainLine: { type: 'string', description: 'Fala curta e fiel ao capitão em pt-BR.' },
          worldHook: { type: 'string', description: 'Uma frase conectando o mundo vivo sem spoilers.' },
        },
        required: ['atmosphericParagraph', 'captainLine', 'worldHook'],
      };
  const requestParams = {
    model,
    input: userPrompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' as const },
    store: false,
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema,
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
        }, mode === 'cena' ? NARRATE_TIMEOUT_MS * 2 : NARRATE_TIMEOUT_MS);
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

    const sanitized = sanitizeAiNarration(parsed, mode);
    if (!sanitized) {
      return { ok: false, status: 502, code: 'INVALID_AI_SCHEMA', error: 'A resposta da IA não atendeu ao contrato narrativo seguro.' };
    }

    return {
      ok: true,
      status: 200,
      model,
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
