#!/usr/bin/env node
// Golpes das frutas (ADR 0039; pedido do Jhon de 01/01: golpes que façam sentido com a fruta, sem nomes estranhos).
// GF-01 e GF-02 leem o códex; GF-03 a GF-08 rodam na VM isolada. GF_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { gerar } from './codex/gerar-codex-json.mjs';
import { ESTAGIOS } from './codex/golpes-frutas.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.GF_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Dá ao capitão a fruta de nome `name`, no estágio `stage` de domínio. */
const EAT = (name, stage) => `T.tx(() => { const ps = state.captainCanon.powerSheet; ps.fruit = { name: ${JSON.stringify(name)}, type: 'Logia' }; ps.fruitFeats = { vitoria: false, limite: false, mestre: false, aulas: 0 };
  ps.mastery.akuma_no_mi = POWER_STAGES[${stage} - 1].xp; ps.energy = Object.assign({}, ps.energy, { akuma_no_mi: 100 }); });`;

function run(code) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const F = UVP_COMBAT_RESOLVER;
    const solo = () => T.tx(() => { (state.crew || []).forEach(m => { m.captured = true; }); });
    ${code} })()`, r.sandbox)) ?? 'null');
}

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

/** O códex montado, com a coleção de golpes e o catálogo de frutas. */
let built = null;
function codex() {
  if (built) return built;
  global.window = {};
  const r = gerar();
  const js = r.js.replace(/^\/\/.*\n/, '');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  vm.runInContext(r.pasta['mundo.js'].replace(/^\/\/.*\n/, ''), sandbox);
  const D = sandbox.window.UVP_CODEX_DADOS;
  const M = sandbox.window.UVP_CODEX_MUNDO;
  // JSON: as listas saem do contexto da VM como listas daqui.
  built = { golpes: JSON.parse(JSON.stringify(M.listas.GOLPES_FRUTAS)), nomes: decode(D.colunas.FRUITS_CATALOG.name), elementos: decode(D.colunas.FRUITS_CATALOG.element) };
  return built;
}
/** Uma coluna do códex: lista pura, ou valores distintos {v} e uma letra por ficha {i}. */
function decode(c) { return Array.isArray(c) ? c : [...c.i].map(ch => c.v[ch.charCodeAt(0) - 65]); }

const STATUS = ['queimado', 'sangrando', 'envenenado', 'congelado', 'atordoado', 'encharcado', 'cego'];
const STATS = ['forca', 'defesa', 'velocidade', 'foco'];
const ELEMENTOS = ['fogo', 'agua', 'gelo', 'raio', 'vento', 'terra', 'luz', 'sombra'];

t('GF-01 toda fruta do catálogo tem cinco golpes, um por estágio, com efeito que o jogo conhece e o elemento da própria fruta', () => {
  const C = codex();
  assert.equal(C.golpes.length, C.nomes.length);
  const ids = new Set();
  C.golpes.forEach((g, i) => {
    assert.equal(g.fruta, C.nomes[i]);
    assert.equal(g.golpes.length, ESTAGIOS.length, g.fruta);
    assert.deepEqual(g.golpes.map(x => x.stage), ESTAGIOS, g.fruta);
    assert.equal(new Set(g.golpes.map(x => x.name)).size, g.golpes.length, 'nome repetido em ' + g.fruta);
    g.golpes.forEach(x => {
      assert.ok(!ids.has(x.id), 'código repetido ' + x.id);
      ids.add(x.id);
      assert.ok(['ataque', 'status', 'reforco'].includes(x.kind), x.id);
      assert.ok(x.kind === 'ataque' ? x.power > 0 : x.power === 0, x.id);
      if (x.status) assert.ok(STATUS.includes(x.status), x.id + ' ' + x.status);
      if (x.stat) assert.ok(STATS.includes(x.stat.id) && ['eu', 'alvo'].includes(x.stat.who), x.id);
      if (x.element) assert.ok(ELEMENTOS.includes(x.element), x.id);
      assert.ok(x.kind !== 'status' || x.status || x.stat, x.id + ' não faz nada');
      assert.ok(!/undefined|null|\{N\}/.test(x.name), x.id + ' ' + x.name);
    });
    // Fruta com elemento no códex: todo golpe de dano dela fere com aquele elemento, salvo quando a lista escrita diz outro.
    if (C.elementos[i]) assert.ok(g.golpes.some(x => x.element === C.elementos[i]), g.fruta + ' sem golpe do elemento ' + C.elementos[i]);
  });
});

t('GF-02 frutas conhecidas têm os golpes que fazem sentido com elas', () => {
  const C = codex();
  const of = (nome) => C.golpes.find(g => g.fruta === nome).golpes;
  assert.deepEqual(of('Fruta da Borracha').map(x => x.name), ['Soco Esticado', 'Chicote de Borracha', 'Corpo de Balão', 'Rajada de Socos', 'Punho Gigante']);
  const chama = of('Fruta da Chama');
  assert.equal(chama[0].name, 'Punho de Fogo');
  assert.ok(chama.filter(x => x.kind === 'ataque').every(x => x.element === 'fogo'));
  assert.equal(chama.find(x => x.status).status, 'queimado');
  assert.equal(of('Fruta do Gelo').find(x => x.status).status, 'congelado');
  const fenix = of('Fruta do Pássaro, Modelo Fênix');
  assert.equal(fenix[1].name, 'Forma Híbrida');
  assert.equal(fenix[4].name, 'Fúria de Fênix');
});

t('GF-03 menu: sem fruta não há galho de fruta; no estágio 1 abre um golpe, e o próximo aparece fechado com o estágio que falta', () => {
  const out = run(`const none = F.moveMenu(T.foe.id).groups.map(g => g.id); ${EAT('Fruta da Chama', 1)}
    const g = F.moveMenu(T.foe.id).groups.find(x => x.id === 'fruta'); return { none, moves: g.moves.map(m => [m.name, m.ready, m.why, m.element]) };`);
  assert.ok(!out.none.includes('fruta'), out.none.join());
  assert.deepEqual(out.moves[0], ['Punho de Fogo', true, '', 'fogo']);
  assert.equal(out.moves.length, 2, JSON.stringify(out.moves));
  assert.equal(out.moves[1][1], false);
  assert.match(out.moves[1][2], /estágio 2 da fruta/);
});

t('GF-04 golpe fechado é recusado; o aberto entra, e o de status deixa o status', () => {
  const out = run(`solo(); T.rank('B'); ${EAT('Fruta da Chama', 3)} const shut = T.go({ moveId: 'FRT-0001-4' }); const r = T.until({ moveId: 'FRT-0001-3' }, o => o.move && o.move.ok);
    return { shut: [shut.ok, shut.msg], ok: r.ok, move: r.move, notes: r.growth.map(g => g.note) };`);
  assert.deepEqual(out.shut, [false, 'O capitão não sabe esse golpe.']);
  assert.equal(out.ok, true);
  assert.equal(out.move.name, 'Muralha de Fogo');
  assert.equal(out.move.status, 'queimado', JSON.stringify(out));
  assert.ok(out.notes.some(n => /Golpe: Muralha de Fogo/.test(n)), out.notes.join(' | '));
});

t('GF-05 o elemento da fruta vale no golpe: fogo fere mais quem é de vento do que quem é de água', () => {
  const out = run(`solo(); T.rank('B'); ${EAT('Fruta da Chama', 1)} T.set(T.foe.id, 999);
    T.element('vento'); const weak = T.probe(1, { moveId: 'FRT-0001-1' });
    T.element('agua'); const strong = T.probe(1, { moveId: 'FRT-0001-1' });
    return { weak: [weak.result.totalDamage, weak.element], strong: [strong.result.totalDamage, strong.element] };`);
  assert.ok(out.weak[1] && out.weak[1].edge > 1, JSON.stringify(out));
  assert.ok(out.strong[1] && out.strong[1].edge < 1, JSON.stringify(out));
  assert.ok(out.weak[0] > out.strong[0], JSON.stringify(out));
});

t('GF-06 fora da luta: a ficha do capitão lista os golpes por galho, com os da fruta abertos e fechados', () => {
  const out = run(`const a = F.moveBook().map(g => g.id); ${EAT('Fruta do Gelo', 2)} const b = F.moveBook(); const html = moveBookHtml(b, 'capitao-golpes', 'Golpes');
    return { a, b: b.find(g => g.id === 'fruta').moves.map(m => [m.name, m.locked]), html: /Prisão de Gelo/.test(html) && /abre no estágio 3 da fruta/.test(html) };`);
  assert.ok(!out.a.includes('fruta'));
  assert.ok(out.a.includes('corpo') && out.a.includes('especial'));
  assert.deepEqual(out.b.map(x => x[1]), [false, false, true, true, true]);
  assert.equal(out.html, true);
});

t('GF-07 bando: a ficha de quem comeu fruta mostra os golpes dela pelo domínio dele', () => {
  const out = run(`const m = state.crew[0]; const haki = { observacao: { marks: 0, lastDay: null, day: null }, armamento: { marks: 0, lastDay: null, day: null }, conquistador: { marks: 0, lastDay: null, day: null } };
    const before = F.crewMoveBook(m.id);
    T.tx(() => { const cl = state.enginesV6.crewLife; cl.growth = Object.assign({}, cl.growth || {}, { [m.id]: { v: 1, rank: 'C', rankXp: 0, rankFeat: false, affinityId: null, path: null, second: null,
      mastery: { akuma_no_mi: POWER_STAGES[1].xp }, feats: {}, fruit: { name: 'Fruta da Borracha', type: 'Paramecia' }, haki, school: null, lastTrainDay: null, lastFightDay: null } }); });
    return { before: F.crewMoveBook(m.id).length ? before.filter(g => g.id === 'fruta') : [], after: F.crewMoveBook(m.id).find(g => g.id === 'fruta').moves.map(x => [x.name, x.locked]) };`);
  assert.deepEqual(out.before, []);
  assert.deepEqual(out.after.slice(0, 3), [['Soco Esticado', false], ['Chicote de Borracha', false], ['Corpo de Balão', true]]);
});

t('GF-08 fruta que o catálogo não conhece (save antigo): sem golpes de fruta, e a luta segue com o resto', () => {
  const out = run(`solo(); ${EAT('Fruta Que Não Existe', 5)} T.set(T.foe.id, 999); const groups = F.moveMenu(T.foe.id).groups.map(g => g.id); const r = T.go({ moveId: 'GLP-01' });
    return { groups, ok: r.ok };`);
  assert.ok(!out.groups.includes('fruta'), out.groups.join());
  assert.equal(out.ok, true);
});

console.log(`\n${passed}/${total} testes de golpes das frutas passaram`);
if (passed !== total) process.exit(1);
