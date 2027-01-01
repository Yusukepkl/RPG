#!/usr/bin/env node
// Bando no códex (0.20.0): CODEX_BANDO no pacote 'mundo' e a leitura em UVP_LORE_MOTOR.
// Confere: falas de todo sonho que o motor conhece (6 de fogueira, 4 de ajuda, 3 fins), 96 passados (8 por cultura)
// com 3 partes e custo, 10 falas de cena por classe do jogo, nenhum nome de obra, ninguém herdeiro ou escolhido,
// leitura que não mexe no save, e a primeira tela no limite.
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

// Os ids de sonho que o motor conhece (bloco "Vida a bordo" do módulo 11): lidos do código, sem mexer nele.
const m11 = fs.readFileSync(path.join(ROOT, 'public', 'js', '11-expansion-engines-v6.js'), 'utf8');
const chavesDe = (nome) => {
  const i = m11.indexOf(`const ${nome} = freezeDeep({`);
  assert.ok(i >= 0, `${nome} no módulo 11`);
  const bloco = m11.slice(i, m11.indexOf('\n  });', i));
  return [...bloco.matchAll(/^ {4}([a-z]+): \{/gm)].map(x => x[1]);
};
const SONHOS_CAPITAO = chavesDe('CAPTAIN_DREAMS');
const SONHOS_BANDO = chavesDe('DREAM_KINDS');
const CULTURAS = ['Atóis dos Despertos', 'Clãs de Selos', 'Conventos de Barreiras', 'Corsários', 'Dojôs da Lâmina Espiritual',
  'Fortalezas do Ferro Negro', 'Guildas de Caçadores', 'Ilhas-Templo de Ki', 'Oficinas da Troca', 'Portos de Detetives',
  'Reinos de Grimórios', 'Serras da Respiração'];
const OBRAS = /\b(One Piece|Dragon Ball|Naruto|Bleach|Jujutsu|Hunter x Hunter|Demon Slayer|Kimetsu|Fullmetal|X-Men|Marvel|Black Clover|Berserk|Vertigo|League of Legends|Runeterra)\b/i;
const ESCOLHIDO = /\b(escolhid[oa]|herdeir[oa]|profecia|destinad[oa])\b/i;

await t('LMB-01 todo sonho do capitão e da tripulação tem 6 falas de fogueira, 4 de ajuda e 3 fins', () => {
  assert.equal(SONHOS_CAPITAO.length, 5);
  assert.ok(SONHOS_BANDO.length >= 7);
  const res = run(`return ${JSON.stringify([...SONHOS_CAPITAO, ...SONHOS_BANDO])}.map(id => [id, UVP_LORE_MOTOR.crewDreamLines(id, 'Corsários')]);`);
  for (const [id, s] of res) {
    assert.ok(s, `falas do sonho ${id}`);
    assert.equal(s.fire.length, 6, `${id}: fogueira`);
    assert.equal(s.help.length, 4, `${id}: ajuda`);
    assert.ok(s.end.cumprido && s.end.desistido && s.end.perdido, `${id}: fins`);
    assert.equal(s.of, SONHOS_CAPITAO.includes(id) ? 'capitao' : 'tripulante');
  }
  assert.equal(run(`return UVP_LORE_MOTOR.crewDreamLines('nao-existe');`), null);
});

await t('LMB-02 96 passados, 8 por cultura, cada um com 3 partes e um custo', () => {
  const todos = run(`return UVP_LORE_MOTOR.crewBackstories();`);
  assert.equal(todos.length, 96);
  for (const c of CULTURAS) {
    const daqui = run(`return UVP_LORE_MOTOR.crewBackstories(${JSON.stringify(c)});`);
    assert.equal(daqui.length, 8, `${c}: ${daqui.length} passados`);
  }
  for (const p of todos) {
    assert.equal(p.parts.length, 3, `${p.id}: partes`);
    assert.ok(p.parts.every(x => typeof x === 'string' && x.length > 20), `${p.id}: partes preenchidas`);
    assert.ok(p.cost, `${p.id}: custo`);
  }
  assert.equal(new Set(todos.map(p => p.id)).size, 96, 'ids únicos');
});

await t('LMB-03 toda classe de tripulante do jogo tem as 10 falas de cena', () => {
  const classes = run(`return CREW_CLASSES.map(c => c.id).filter(id => id !== 'capitao');`);
  assert.equal(classes.length, 11);
  for (const id of classes) {
    const todas = run(`return UVP_LORE_MOTOR.crewClassLines(${JSON.stringify(id)});`);
    assert.ok(todas, `falas da classe ${id}`);
    assert.equal(Object.values(todas).filter(Boolean).length, 10, `${id}: 10 falas`);
  }
  const uma = run(`return [UVP_LORE_MOTOR.crewClassLines('medico', 'antes da luta'), UVP_LORE_MOTOR.crewClassLines('medico', 'antesLuta'), UVP_LORE_MOTOR.crewClassLines('vigia', 'Confiança baixa'), UVP_LORE_MOTOR.crewClassLines('vigia', 'dança')];`);
  assert.ok(uma[0] && uma[0] === uma[1], 'momento por chave ou por nome');
  assert.ok(uma[2]);
  assert.equal(uma[3], null);
});

await t('LMB-04 nenhum nome de obra de origem e ninguém escolhido ou herdeiro no texto', () => {
  const textos = run(`
    const L = UVP_LORE_MOTOR, out = [];
    L.crewBackstories().forEach(p => out.push([p.id, [p.label, ...p.parts, p.cost].join(' ')]));
    CREW_CLASSES.forEach(c => { const l = L.crewClassLines(c.id); if (l) out.push([c.id, Object.values(l).join(' ')]); });
    return out;
  `);
  const sonhos = run(`return ${JSON.stringify([...SONHOS_CAPITAO, ...SONHOS_BANDO])}.map(id => { const s = UVP_LORE_MOTOR.crewDreamLines(id); return [id, [s.label, ...s.fire, ...s.help, ...Object.values(s.end)].join(' ')]; });`);
  for (const [id, texto] of [...textos, ...sonhos]) {
    assert.ok(!OBRAS.test(texto), `${id}: nome de obra`);
    assert.ok(!ESCOLHIDO.test(texto), `${id}: escolhido ou herdeiro`);
  }
});

await t('LMB-05 ler não mexe no save e devolve cópias', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Téo', age: 24, description: 'Luneta rachada.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmb-05' });
    const antes = JSON.stringify(state);
    const s = UVP_LORE_MOTOR.crewDreamLines('mapa'); s.fire.push('x');
    const p = UVP_LORE_MOTOR.crewBackstories('Corsários'); p[0].parts.push('x');
    UVP_LORE_MOTOR.crewClassLines('cozinheiro');
    return { igual: antes === JSON.stringify(state), fire: UVP_LORE_MOTOR.crewDreamLines('mapa').fire.length, parts: UVP_LORE_MOTOR.crewBackstories('Corsários')[0].parts.length, stat: UVP_LORE_MOTOR.stats().crewLore };
  `);
  assert.equal(res.igual, true);
  assert.equal(res.fire, 6);
  assert.equal(res.parts, 3);
  assert.equal(res.stat, 12 + 96 + 11);
});

await t('LMB-06 o bando vai no pacote mundo, não na abertura, e a primeira tela fica no limite', () => {
  const abertura = fs.readFileSync(path.join(ROOT, 'public', 'js', '00-codex-dados.js'), 'utf8');
  const mundo = fs.readFileSync(path.join(ROOT, 'public', 'js', 'codex', 'mundo.js'), 'utf8');
  assert.ok(!abertura.includes('BANDO-PAS-COR-01'), 'fora da abertura');
  assert.ok(mundo.includes('BANDO-PAS-COR-01'), 'no pacote mundo');
  assert.ok(abertura.length < 5.6e6, `abertura com ${abertura.length} bytes`);
});

console.log(`\n${pass}/${total} testes passaram`);
