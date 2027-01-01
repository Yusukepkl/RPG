#!/usr/bin/env node
// Golpe da raça e galho de raça na árvore (ADR 0041; pedido do Jhon de 01/01: habilidades de raça e passivas de raça).
// GR-01 a GR-06 rodam na VM isolada. GR_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.GR_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const RACE = (id) => `T.tx(() => { state.captainCanon.race = ${JSON.stringify(id)}; });`;
const LEARN = (ids) => `T.tx(() => { state.enginesV6.combat.talentos = { nos: [], vitorias: 20 }; }); ${JSON.stringify(ids)}.forEach(id => { const r = F.learnTalent(id); if (!r.ok) throw new Error(id + ': ' + r.msg); });`;

function run(code) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const F = UVP_COMBAT_RESOLVER;
    const solo = () => T.tx(() => { (state.crew || []).forEach(m => { m.captured = true; }); });
    const raceGroup = () => F.moveMenu(T.foe.id).groups.find(g => g.id === 'raca');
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

t('GR-01 toda raça tem um golpe do corpo, com efeito que o jogo conhece; as raças com regra têm golpe próprio', () => {
  const out = run(`return { races: RACES.map(r => ({ id: r.id, neutral: r.neutral, golpe: r.golpe })), status: Object.keys(STATUS_EFFECTS), stats: Object.keys(STAT_LABELS), els: Object.keys(ELEMENT_TABLE) };`);
  assert.ok(out.races.length >= 84, out.races.length);
  const ids = new Set();
  out.races.forEach(r => {
    const g = r.golpe;
    assert.ok(g && g.name, r.id + ' sem golpe');
    assert.equal(g.id, 'RAC-' + r.id);
    assert.ok(!ids.has(g.id));
    ids.add(g.id);
    assert.ok(['ataque', 'status', 'reforco'].includes(g.kind), r.id);
    if (g.status) assert.ok(out.status.includes(g.status), r.id);
    if (g.stat) assert.ok(out.stats.includes(g.stat.id), r.id);
    if (g.element) assert.ok(out.els.includes(g.element), r.id);
    if (!r.neutral) assert.notEqual(g.name, 'Golpe de Sobrevivente', r.id + ' tem regra e ficou com o golpe comum');
  });
  const names = out.races.filter(r => !r.neutral).map(r => r.golpe.name);
  assert.equal(new Set(names).size, names.length, 'golpe de raça com nome repetido');
});

t('GR-02 menu da luta: o galho Raça traz o golpe do corpo do capitão, com o elemento quando tem', () => {
  const out = run(`const human = raceGroup().moves.map(m => m.name); ${RACE('COR-RAC-02')} const cor = raceGroup().moves.map(m => [m.id, m.name, m.element, m.ready]); return { human, cor };`);
  assert.deepEqual(out.human, ['Soco de Marujo']);
  assert.deepEqual(out.cor, [['RAC-COR-RAC-02', 'Puxão para o Fundo', 'agua', true]]);
});

t('GR-03 o golpe da raça entra na rodada; golpe de outra raça é recusado', () => {
  const out = run(`solo(); T.rank('B'); T.set(T.foe.id, 999); ${RACE('COR-RAC-04')} const other = T.go({ moveId: 'RAC-COR-RAC-02' });
    const r = T.until({ moveId: 'RAC-COR-RAC-04' }, o => o.move && o.move.ok); return { other: [other.ok, other.msg], move: r.move, notes: r.growth.map(g => g.note) };`);
  assert.deepEqual(out.other, [false, 'O capitão não sabe esse golpe.']);
  assert.equal(out.move.name, 'Garrada');
  assert.equal(out.move.status, 'sangrando', JSON.stringify(out));
  assert.ok(out.notes.some(n => /Golpe: Garrada/.test(n)), out.notes.join(' | '));
});

t('GR-04 galho de raça: fôlego a menos no golpe do corpo, mais vida e golpe mais forte', () => {
  const out = run(`${RACE('COR-RAC-05')} const cost0 = raceGroup().moves[0].cost; T.tx(() => { delete state.enginesV6.combat.actorVitals.PLAYER; }); const hp0 = F.getActorVitals('PLAYER').maxHp;
    ${LEARN(['TAL-RAC-01', 'TAL-RAC-02', 'TAL-RAC-03'])} const cost1 = raceGroup().moves[0].cost; T.tx(() => { delete state.enginesV6.combat.actorVitals.PLAYER; }); const hp1 = F.getActorVitals('PLAYER').maxHp;
    const branch = F.talentView().branches.find(b => b.id === 'raca'); return { cost0, cost1, hp0, hp1, fx: F.talentView().fx, nodes: branch.nodes.map(n => [n.id, n.got]) };`);
  assert.equal(out.cost1, out.cost0 - 3, JSON.stringify(out));
  assert.ok(out.hp1 > out.hp0, JSON.stringify(out));
  assert.equal(out.fx.racePower, 1.25);
  assert.deepEqual(out.nodes, [['TAL-RAC-01', true], ['TAL-RAC-02', true], ['TAL-RAC-03', true]]);
});

t('GR-05 ficha e criação mostram a passiva da raça (o bom e o ruim) e o golpe do corpo', () => {
  const out = run(`return raceTraitsHtml(raceById('COR-RAC-03'));`);
  assert.match(out, /Bom:/);
  assert.match(out, /Ruim:/);
  assert.match(out, /Golpe do corpo:<\/strong> Rasante de Asas/);
});

t('GR-06 save sem raça (ou raça que o códex não conhece) luta como humano, com o golpe do humano', () => {
  const out = run(`solo(); T.set(T.foe.id, 999); ${RACE('RACA-QUE-NAO-EXISTE')} const g = raceGroup().moves.map(m => m.id); const r = T.go({ moveId: 'RAC-COR-RAC-01' }); return { g, ok: r.ok };`);
  assert.deepEqual(out.g, ['RAC-COR-RAC-01']);
  assert.equal(out.ok, true);
});

console.log(`\n${passed}/${total} testes do golpe da raça passaram`);
if (passed !== total) process.exit(1);
