// 0.23.0, parte 1: narrador de cena inteira, desligado até o Jhon escolher a chave e o custo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAILY_LIMIT,
  buildNarrationPrompt,
  dailyLimit,
  generateAiNarration,
  isNarrationOn,
  narrationModel,
  resetDailyCount,
  resetNarrateRateLimits,
  sanitizeAiNarration,
  takeDailyLocal,
  validateNarrateRequest,
} from './narrativeService.js';
import { makeDailyTaker } from './apiApp.js';

const KEY = 'real-server-key-value-12345';

test('NC-01 o narrador só liga com a chave e com NARRATE_ENABLED=1', () => {
  assert.equal(isNarrationOn({}), false);
  assert.equal(isNarrationOn({ GEMINI_API_KEY: KEY }), false, 'chave guardada sozinha não gasta');
  assert.equal(isNarrationOn({ NARRATE_ENABLED: '1' }), false);
  assert.equal(isNarrationOn({ GEMINI_API_KEY: KEY, NARRATE_ENABLED: '1' }), true);
});

test('NC-02 com a chave mas desligado, responde 503 e o jogo segue com o motor', async () => {
  resetNarrateRateLimits();
  const res = await generateAiNarration({ captainName: 'Kairo', location: 'Porto Raso' }, { env: { GEMINI_API_KEY: KEY }, clientKey: 'nc-02' });
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
  assert.equal(res.code, 'AI_NOT_CONFIGURED');
});

test('NC-03 modelo e limite do dia vêm do servidor, com padrão seguro', () => {
  assert.equal(narrationModel({ NARRATE_MODEL: 'gemini-2.5-flash' }), 'gemini-2.5-flash');
  assert.equal(narrationModel({ NARRATE_MODEL: 'x; rm -rf' }), narrationModel({}), 'nome estranho cai no padrão');
  assert.equal(dailyLimit({}), DEFAULT_DAILY_LIMIT);
  assert.equal(dailyLimit({ NARRATE_DAILY_LIMIT: '40' }), 40);
  assert.equal(dailyLimit({ NARRATE_DAILY_LIMIT: '0' }), 0);
  assert.equal(dailyLimit({ NARRATE_DAILY_LIMIT: 'muito' }), DEFAULT_DAILY_LIMIT);
});

test('NC-04 a conta do dia para no limite e recomeça no dia seguinte', () => {
  resetDailyCount();
  const dia = Date.UTC(2026, 11, 31, 10);
  assert.equal(takeDailyLocal(2, dia), true);
  assert.equal(takeDailyLocal(2, dia), true);
  assert.equal(takeDailyLocal(2, dia), false);
  assert.equal(takeDailyLocal(2, dia + 24 * 3600 * 1000), true);
  assert.equal(takeDailyLocal(0, dia + 48 * 3600 * 1000), false, 'limite 0 desliga');
  resetDailyCount();
});

test('NC-05 sem saldo do dia, responde DAILY_LIMIT sem chamar a IA', async () => {
  resetNarrateRateLimits();
  let chamou = false;
  const res = await generateAiNarration({ captainName: 'Kairo', location: 'Porto Raso' }, {
    clientKey: 'nc-05', takeDaily: () => false,
    createInteraction: async () => { chamou = true; return { output_text: '{}' }; },
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 429);
  assert.equal(res.code, 'DAILY_LIMIT');
  assert.equal(chamou, false);
});

test('NC-06 o pedido leva cartas, resumo da saga, lembranças e escolhas, curtos e limpos', () => {
  const v = validateNarrateRequest({
    captainName: 'Kairo', location: 'Porto Raso', mode: 'cena',
    storyCards: Array.from({ length: 12 }, (_, i) => `Carta ${i} <b>forte</b>`),
    sagaSummary: 'x'.repeat(900),
    memories: ['Lembrança 1', 'Lembrança 2', 'authorTruth: segredo'],
    pastChoices: Array.from({ length: 9 }, (_, i) => `Escolha ${i}`),
  });
  assert.ok(v.ok);
  if (!v.ok) return;
  assert.equal(v.data.mode, 'cena');
  assert.equal(v.data.storyCards.length, 8);
  assert.equal(v.data.storyCards.some(c => c.includes('<b>')), false);
  assert.ok(v.data.sagaSummary.length <= 700);
  assert.equal(v.data.pastChoices.length, 5);
  assert.equal(v.data.memories.some(m => /authorTruth/i.test(m)), false);
  assert.equal(validateNarrateRequest({ captainName: 'K', location: 'P', mode: 'outro' }).ok && (validateNarrateRequest({ captainName: 'K', location: 'P', mode: 'outro' }) as { data: { mode: string } }).data.mode, 'prosa');
});

test('NC-07 no modo cena o prompt manda escrever a cena toda sem mudar o resultado do motor', () => {
  const v = validateNarrateRequest({ captainName: 'Kairo', location: 'Porto Raso', mode: 'cena', pastChoices: ['Poupou o guarda do cais'] });
  assert.ok(v.ok);
  if (!v.ok) return;
  const { systemInstruction, userPrompt } = buildNarrationPrompt(v.data);
  assert.match(systemInstruction, /MODO CENA INTEIRA/);
  assert.match(systemInstruction, /resultadoMecanico é lei/);
  assert.match(systemInstruction, /escolhasAnteriores/);
  assert.match(userPrompt, /Poupou o guarda do cais/);
  const prosa = buildNarrationPrompt({ ...v.data, mode: 'prosa' }).systemInstruction;
  assert.equal(/MODO CENA INTEIRA/.test(prosa), false);
});

test('NC-08 a cena inteira volta limpa, com 2 a 5 parágrafos e a nota para a memória', async () => {
  resetNarrateRateLimits();
  const calls: Record<string, unknown>[] = [];
  const res = await generateAiNarration({ captainName: 'Kairo', location: 'Porto Raso', mode: 'cena' }, {
    clientKey: 'nc-08', takeDaily: () => true,
    createInteraction: async (p) => {
      calls.push(p);
      return { output_text: JSON.stringify({
        sceneParagraphs: ['<i>A névoa</i> desce no cais.', 'O guarda reconhece o capitão em 1522.', 'O barco range.', 'Quatro.', 'Cinco.', 'Seis.'],
        captainLine: 'Vamos com calma.', worldHook: 'Um sino toca longe.', memoryNote: 'O guarda lembrou do capitão.',
      }) };
    },
  });
  assert.ok(res.ok && res.narration);
  const n = res.narration!;
  assert.equal(n.sceneParagraphs!.length, 5);
  assert.equal(n.sceneParagraphs!.some(p => p.includes('<i>')), false);
  assert.equal(n.sceneParagraphs!.some(p => /\b1522\b/.test(p)), false);
  assert.equal(n.atmosphericParagraph, n.sceneParagraphs![0]);
  assert.equal(n.memoryNote, 'O guarda lembrou do capitão.');
  const schema = (calls[0].response_format as { schema: { required: string[] } }).schema;
  assert.ok(schema.required.includes('sceneParagraphs'));
  assert.equal(sanitizeAiNarration({ sceneParagraphs: ['só um'], captainLine: 'x' }, 'cena'), null, 'cena com 1 parágrafo não vale');
});

test('NC-09 a conta do Supabase é usada quando configurada, e cai na local se ele falhar', async () => {
  resetDailyCount();
  const env = { SUPABASE_URL: 'https://ajmfetzczgibwartnrfj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k'.repeat(40), NARRATE_DAILY_LIMIT: '3' };
  const pedidos: { url: string; body: string }[] = [];
  const ok = makeDailyTaker(env, (async (url: string, init: { body: string }) => { pedidos.push({ url, body: init.body }); return new Response('2', { status: 200 }); }) as unknown as typeof fetch);
  assert.equal(await ok(), true);
  assert.match(pedidos[0].url, /\/rest\/v1\/rpc\/narracao_tirar$/);
  assert.equal(JSON.parse(pedidos[0].body).p_limite, 3);
  const acabou = makeDailyTaker(env, (async () => new Response('null', { status: 200 })) as unknown as typeof fetch);
  assert.equal(await acabou(), false, 'null do banco = acabou o dia');
  const caiu = makeDailyTaker(env, (async () => { throw new Error('rede'); }) as unknown as typeof fetch);
  assert.equal(await caiu(), true, 'banco fora: conta local');
  const outro = makeDailyTaker({ ...env, SUPABASE_URL: 'https://evil.example.com' }, (async () => { throw new Error('não devia chamar'); }) as unknown as typeof fetch);
  assert.equal(await outro(), true, 'endereço que não é do Supabase não recebe a chave');
  resetDailyCount();
});
