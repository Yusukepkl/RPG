#!/usr/bin/env node
// 0.23.0, parte 1 — narrador de cena inteira (desligado no servidor até o Jhon escolher chave e custo)
// e a melhor voz grátis do aparelho. O motor segue decidindo números e estado: a IA só escreve texto.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');
const runAsync = async (code) => JSON.parse(JSON.stringify(await vm.runInContext(`(async () => { ${code} })()`, sb)) ?? 'null');

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

// Servidor de mentira: guarda o pedido e responde o que o teste mandar.
vm.runInContext(`
  globalThis.__pedidos = [];
  globalThis.__resposta = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('/api/narrate')) {
      globalThis.__pedidos.push(JSON.parse(init.body));
      const r = globalThis.__resposta;
      return { ok: r.status === 200, status: r.status, json: async () => r.body };
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
  };
`, sb);

run(`UVP_CHARACTER_CREATION.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'nv-01' });
     state.journal.unshift({ scene: 1, decision: 'Poupou o guarda do cais', consequence: 'O guarda ficou devendo um favor.' });
     state.journal.unshift({ scene: 2, decision: 'Pagou a taverna', consequence: 'O dono passou a sorrir.' });`);

await t('NV-01 o pedido vai no modo cena com cartas, resumo da saga, lembranças e escolhas lembradas', async () => {
  vm.runInContext(`globalThis.__pedidos = []; globalThis.__resposta = { status: 503, body: { ok: false, code: 'AI_NOT_CONFIGURED', error: 'desligado' } };`, sb);
  const res = await runAsync(`return await UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);`);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'AI_NOT_CONFIGURED');
  const p = run(`return globalThis.__pedidos[0];`);
  assert.equal(p.mode, 'cena');
  assert.ok(Array.isArray(p.storyCards) && p.storyCards.length >= 1 && p.storyCards.length <= 8);
  assert.ok(p.pastChoices.some(c => c.includes('Poupou o guarda do cais')), 'escolha lembrada vai no pedido');
  assert.match(p.sagaSummary, /Pagou a taverna/);
  assert.ok(Array.isArray(p.memories) && p.memories.length <= 5);
  assert.equal(JSON.stringify(p).includes('authorTruth'), false, 'nada do mestre');
});

await t('NV-02 narrador desligado: a cena do motor fica como estava', () => {
  const s = run(`return { ai: !!state.currentScene._aiEnriched, n: state.currentScene.paragraphs.length };`);
  assert.equal(s.ai, false);
  assert.ok(s.n >= 1);
});

await t('NV-03 a cena inteira entra no lugar do primeiro parágrafo e a nota vira carta da história', async () => {
  const antes = run(`return { n: state.currentScene.paragraphs.length, cards: state.storyCards.length, ouro: state.resources ? JSON.stringify(state.resources) : '' };`);
  vm.runInContext(`globalThis.__resposta = { status: 200, body: { ok: true, model: 'teste', narration: {
    sceneParagraphs: ['A névoa desce no cais.', 'O guarda reconhece o capitão e baixa a lança.', 'Um sino toca longe.'],
    atmosphericParagraph: 'A névoa desce no cais.', captainLine: 'Vamos com calma.', worldHook: 'Um barco sem bandeira entra no porto.',
    memoryNote: 'O guarda do cais lembrou do favor.' } } };`, sb);
  const res = await runAsync(`return await UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);`);
  assert.equal(res.ok, true, JSON.stringify(res));
  const depois = run(`return { ps: state.currentScene.paragraphs.map(p => p.text), cards: state.storyCards, ouro: state.resources ? JSON.stringify(state.resources) : '' };`);
  assert.equal(depois.ps[0], 'A névoa desce no cais.');
  assert.equal(depois.ps[1], 'O guarda reconhece o capitão e baixa a lança.');
  assert.ok(depois.ps.includes('"Vamos com calma."'));
  const nova = depois.cards.filter(c => c.source === 'narrador');
  assert.equal(nova.length, 1);
  assert.equal(nova[0].text, 'O guarda do cais lembrou do favor.');
  assert.equal(depois.cards.length, antes.cards + 1);
  assert.equal(depois.ouro, antes.ouro, 'a IA não mexe em recurso nenhum');
});

await t('NV-04 no pedido vão as cartas mais novas do narrador primeiro, até 8', () => {
  const r = run(`
    for (let i = 0; i < 40; i++) state.storyCards.push({ id: 'sc-n-x' + i, source: 'narrador', title: 'C' + i, keys: '', text: 'Nota ' + i });
    const ctx = UVP_NARRATIVE_ENGINE.narrationContext.storyCardsForNarration(state);
    return { ctx };
  `);
  assert.ok(r.ctx.length <= 8);
  assert.match(r.ctx[0], /Nota 39/, 'a carta mais nova vai primeiro');
});

await t('NV-05 sem saldo do dia, o jogo para de pedir até amanhã e diz isso', async () => {
  vm.runInContext(`globalThis.__pedidos = []; globalThis.__resposta = { status: 429, body: { ok: false, code: 'DAILY_LIMIT', error: 'limite' } };`, sb);
  const a = await runAsync(`state.currentScene._aiEnriched = false; return await UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);`);
  assert.equal(a.code, 'DAILY_LIMIT');
  const b = await runAsync(`return await UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);`);
  assert.equal(b.code, 'DAILY_LIMIT');
  assert.match(b.error, /limite de hoje/);
  assert.equal(run(`return globalThis.__pedidos.length;`), 1, 'o segundo pedido nem saiu');
  assert.equal(run(`return UVP_NARRATIVE_ENGINE.narrationContext.narratorPausedToday(state);`), true);
});

await t('NV-06 a voz do aparelho: pt-BR de qualidade primeiro, no gênero pedido', () => {
  const r = run(`
    const vozes = [
      { name: 'Joana', lang: 'pt-PT', localService: true },
      { name: 'Luciana', lang: 'pt-BR', localService: true },
      { name: 'Luciana (Aprimorada)', lang: 'pt-BR', localService: true },
      { name: 'Felipe', lang: 'pt-BR', localService: true },
      { name: 'Felipe (Premium)', lang: 'pt-BR', localService: true },
      { name: 'Grandpa (Português (Brasil))', lang: 'pt-BR', localService: true },
      { name: 'Samantha', lang: 'en-US', localService: true },
    ];
    return { f: bestPtBrDeviceVoice(vozes, true).name, m: bestPtBrDeviceVoice(vozes, false).name, nada: bestPtBrDeviceVoice([{ name: 'Alex', lang: 'en-US' }], false) };
  `);
  assert.equal(r.f, 'Luciana (Aprimorada)');
  assert.equal(r.m, 'Felipe (Premium)');
  assert.equal(r.nada, null);
});

await t('NV-07 save antigo sem as fatias novas abre e pede normalmente', async () => {
  vm.runInContext(`globalThis.__pedidos = []; globalThis.__resposta = { status: 503, body: { ok: false, code: 'AI_NOT_CONFIGURED' } };`, sb);
  const r = await runAsync(`
    delete state.meta.narratorPausedDay;
    state.storyCards = state.storyCards.filter(c => c.source !== 'narrador');
    const j = state.journal; delete state.journal;
    const res = await UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);
    state.journal = j;
    return { code: res.code, pedido: globalThis.__pedidos[0] };
  `);
  assert.equal(r.code, 'AI_NOT_CONFIGURED');
  assert.deepEqual(r.pedido.pastChoices, []);
  assert.equal(r.pedido.sagaSummary, '');
});

console.log(`\nNarrador e voz: ${pass}/${total}`);
