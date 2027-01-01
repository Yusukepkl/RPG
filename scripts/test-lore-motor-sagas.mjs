#!/usr/bin/env node
// Moldes de saga (0.22.0, campanha sem fim): CODEX_MOLDES_SAGA no pacote 'mundo' e a leitura em UVP_LORE_MOTOR.
// Confere: 24 ou mais moldes (dois por cultura e seis gerais), gatilho, 3 a 5 etapas, custos, o que fica,
// ligações a ids que existem no códex, nenhum nome de obra de origem no texto, e a primeira tela no limite.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

const CULTURAS = ['Atóis dos Despertos', 'Clãs de Selos', 'Conventos de Barreiras', 'Corsários', 'Dojôs da Lâmina Espiritual',
  'Fortalezas do Ferro Negro', 'Guildas de Caçadores', 'Ilhas-Templo de Ki', 'Oficinas da Troca', 'Portos de Detetives',
  'Reinos de Grimórios', 'Serras da Respiração'];
const OBRAS = /\b(One Piece|Dragon Ball|Naruto|Bleach|Jujutsu|Hunter x Hunter|Demon Slayer|Kimetsu|Fullmetal|X-Men|Marvel|Black Clover|Berserk|Vertigo|League of Legends|Runeterra)\b/i;
const MARES = ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Novo Mundo', 'Ilha dos Homens-Peixe', 'Ilhas do Céu', 'Portal do Inferno', 'Inferno'];
const todos = run(`return UVP_LORE_MOTOR.sagaTemplates();`);

await t('LMS-01 há 24 ou mais moldes: dois por cultura e seis gerais', () => {
  assert.ok(todos.length >= 24, `só ${todos.length} moldes`);
  for (const c of CULTURAS) {
    const n = todos.filter(m => m.culture.startsWith(c)).length;
    assert.ok(n >= 2, `${c}: ${n} moldes`);
  }
  assert.ok(todos.filter(m => m.kind === 'geral').length >= 6, 'seis moldes gerais');
  assert.equal(run(`return UVP_LORE_MOTOR.stats().sagaTemplates;`), todos.length);
});

await t('LMS-02 todo molde tem gatilho, 3 a 5 etapas, custo de ganhar e de perder, e o que fica', () => {
  for (const m of todos) {
    assert.ok(m.triggerText && m.trigger, `${m.id}: gatilho`);
    assert.ok(m.stages.length >= 3 && m.stages.length <= 5, `${m.id}: ${m.stages.length} etapas`);
    assert.ok(m.winCost && m.loseCost, `${m.id}: custos`);
    assert.ok(m.aftermath, `${m.id}: o que fica`);
    assert.ok(MARES.includes(m.sea), `${m.id}: mar "${m.sea}"`);
  }
});

await t('LMS-03 as ligações apontam para ids que existem no códex (pessoas, facções, mistérios, ilhas)', () => {
  const faltam = run(`
    const D = window.UVP_CODEX_DADOS;
    const ids = new Set((D.entradas || []).map(e => e[0]));
    const T = window.UVP_CODEX_TEXTOS; if (T && T.entradas) T.entradas.forEach(e => ids.add(e[0]));
    Object.values(D.colecoes).forEach(l => Array.isArray(l) && l.forEach(x => { if (x && x.id) ids.add(x.id); if (x && x.code) ids.add(x.code); }));
    return UVP_LORE_MOTOR.sagaTemplates().flatMap(m => m.links.filter(id => !ids.has(id)).map(id => m.id + ' -> ' + id));
  `);
  assert.deepEqual(faltam, []);
  assert.ok(todos.every(m => m.kind === 'geral' || m.links.length >= 2), 'moldes de cultura ligados a pelo menos duas coisas do códex');
});

await t('LMS-04 nenhum nome de obra de origem e nenhum capitão escolhido ou herdeiro no texto', () => {
  for (const m of todos) {
    const texto = [m.name, m.triggerText, ...m.stages, m.winCost, m.loseCost, m.aftermath].join(' ');
    assert.ok(!OBRAS.test(texto), `${m.id}: nome de obra no texto`);
    assert.ok(!/\b(escolhido|herdeiro|profecia|destinado)\b/i.test(texto), `${m.id}: capitão como escolhido`);
  }
});

await t('LMS-05 filtros e leitura por id, sem mexer no save', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Téo', age: 24, description: 'Luneta rachada.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'lms-05' });
    const antes = JSON.stringify(state);
    const cor = UVP_LORE_MOTOR.sagaTemplates({ cultura: 'Corsários' });
    const corGeral = UVP_LORE_MOTOR.sagaTemplates({ cultura: 'corsarios', geral: true });
    const norte = UVP_LORE_MOTOR.sagaTemplates({ mar: 'Mar do Norte' });
    const rival = UVP_LORE_MOTOR.sagaTemplates({ gatilho: 'rival' });
    const um = UVP_LORE_MOTOR.sagaTemplateById('saga-cor-01');
    um.stages.push('mexido');
    const de_novo = UVP_LORE_MOTOR.sagaTemplateById('SAGA-COR-01');
    return { cor: cor.length, corGeral: corGeral.length, norte: norte.map(m => m.sea), rival: rival.map(m => m.trigger),
      um: um.id, etapas: de_novo.stages.length, nada: UVP_LORE_MOTOR.sagaTemplateById('NAO-EXISTE'), igual: antes === JSON.stringify(state) };
  `);
  assert.equal(res.cor, 2);
  assert.ok(res.corGeral >= 8);
  assert.ok(res.norte.length >= 2 && res.norte.every(s => s === 'Mar do Norte'));
  assert.ok(res.rival.length >= 2 && res.rival.every(s => s === 'rival'));
  assert.equal(res.um, 'SAGA-COR-01');
  assert.ok(res.etapas >= 3 && res.etapas <= 5, 'a cópia devolvida não muda o molde');
  assert.equal(res.nada, null);
  assert.equal(res.igual, true, 'ler moldes não mexe no save');
});

await t('LMS-06 os moldes vão no pacote mundo, não na abertura, e a primeira tela fica no limite', () => {
  const abertura = fs.readFileSync(path.join(ROOT, 'public', 'js', '00-codex-dados.js'), 'utf8');
  const mundo = fs.readFileSync(path.join(ROOT, 'public', 'js', 'codex', 'mundo.js'), 'utf8');
  assert.ok(!abertura.includes('SAGA-COR-01'), 'moldes fora da abertura');
  assert.ok(mundo.includes('SAGA-COR-01'), 'moldes no pacote mundo');
  assert.ok(abertura.length < 5.6e6, `abertura com ${abertura.length} bytes`);
});

console.log(`\n${pass}/${total} testes passaram`);
