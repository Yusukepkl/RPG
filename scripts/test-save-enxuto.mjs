#!/usr/bin/env node
// Save enxuto e a campanha de 20 sagas seguidas (0.22.0). Regras em 02 (SAVE_TRIM_RULES); a arrumação mensal roda
// no passo do dia (advanceDays, módulo 11, trimSave). SE_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.SE_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  return r;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

const AFTER_ARC5 = `
  H.start(SEED);
  H.go('GL-100');
  UVP_ARCS.status();
  const A = H.A();
  ['arc2', 'arc3', 'arc4', 'arc5'].forEach(id => { A.arcs[id] = { status: 'concluido', startedDay: state.worldDay, completedDay: state.worldDay, late: false }; });
  A.current = 'arc5'; A.phase = null;
  ARC5_MILESTONES.forEach(m => { A.milestones[m.id] = { day: state.worldDay, text: 'teste', causeId: null }; });
`;
// Anda de 5 em 5 dias, com uma cena e uma viagem curta de vez em quando, até abrir a saga n.
const UP_TO = `
  const sea = ALL_ISLANDS.filter(i => i.sea === 'Grande Linha' && !i.rumorOnly).slice(0, 12).map(i => i.code);
  let hop = 0;
  const upTo = (n) => {
    for (let i = 0; i < 500 && ((H.A().sagas || {}).n || 0) < n; i++) {
      H.days(5); H.scene();
      if (i % 9 === 8) { hop += 1; H.go(sea[hop % sea.length]); }
    }
  };
  const size = () => JSON.stringify(state).length;
`;

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

await t('SE-01 a arrumação guarda o que está perto e o que tem laço, e encurta o que ficou longe e quieto', () => {
  const { sandbox: sb } = boot();
  const r = run(sb, `(() => {
    const SEED = 'se-01';
    ${AFTER_ARC5}
    const L = state.enginesV6.living;
    const day = state.worldDay + 400;
    const far = ALL_ISLANDS.find(i => i.sea === 'Novo Mundo' && !(state.discoveredPlacesByIsland || {})[i.code]).code;
    const farBando = ALL_ISLANDS.filter(i => i.sea === 'Novo Mundo' && !(state.discoveredPlacesByIsland || {})[i.code])[1].code;
    const line = (d, by) => ({ day: d, text: 'Notícia do dia ' + d, ref: null, by: by || 'mundo' });
    L.islandLog[far] = [line(day - 10), line(day - 20), line(day - 30), line(day - 40), line(day - 500)];
    L.islandLog[farBando] = [line(day - 10), line(day - 600, 'bando'), line(day - 700), line(day - 800)];
    L.islandLog['GL-100'] = Array.from({ length: 8 }, (_, i) => line(day - 700 - i));
    const old = ALL_ISLANDS.filter(i => i.sea === 'Novo Mundo' && !(state.discoveredPlacesByIsland || {})[i.code])[2].code;
    L.islandLog[old] = [line(day - 800)];
    const person = (id, extra) => Object.assign({ id, name: 'Pessoa ' + id, origin: 'Procedural', procedural: true, status: 'conhecido', relationScore: 0, timesMet: 1, lastSeenDay: day - 200,
      historyLog: Array.from({ length: 10 }, (_, i) => ({ day: day - 200 - i, text: 'linha ' + i })), goalHistory: Array.from({ length: 5 }, (_, i) => ({ id: 'g' + i, day: day - 300 - i })),
      background: 'passado', description: 'rosto', traits: 'jeito', personality: 'calma', memoryNote: 'Encontrado no cais.' }, extra || {});
    state.npcs = (state.npcs || []).concat([
      person('Q-1'), person('Q-2', { timesMet: 3 }), person('Q-3', { relationScore: -8 }), person('Q-4', { lastSeenDay: day - 30 }),
      person('Q-5'), person('Q-6', { origin: 'Canônico', procedural: false })
    ]);
    state.quests.push({ id: 'Q-TESTE', title: 'Levar a carta', status: 'ativa', linkedNpc: 'Pessoa Q-5' });
    H.days(400);
    H.days((SAVE_TRIM_RULES.everyDays - state.worldDay % SAVE_TRIM_RULES.everyDays) % SAVE_TRIM_RULES.everyDays);
    const by = (id) => state.npcs.find(n => n.id === id);
    const pick = (n) => ({ h: n.historyLog.length, g: n.goalHistory.length, note: n.memoryNote, name: n.name });
    return { far: (L.islandLog[far] || []).map(e => e.day - (day - 0)), farBando: (L.islandLog[farBando] || []).length, home: (L.islandLog['GL-100'] || []).length, old: L.islandLog[old] || null,
      q1: pick(by('Q-1')), q2: pick(by('Q-2')), q3: pick(by('Q-3')), q5: pick(by('Q-5')), q6: pick(by('Q-6')), rules: SAVE_TRIM_RULES };
  })()`);
  assert.ok(r.far.length <= r.rules.farIslandLog, 'ilha longe guarda só as mais novas: ' + JSON.stringify(r.far));
  assert.equal(r.old, null, 'ilha longe sem notícia do último ano sai do save');
  assert.equal(r.farBando, 4, 'ilha onde o bando deixou marca fica como estava');
  assert.ok(r.home > r.rules.farIslandLog, 'ilha onde o bando pisou guarda o histórico inteiro: ' + r.home);
  assert.deepEqual(r.q1, { h: r.rules.npcQuietHistory, g: r.rules.npcQuietGoals, note: 'Encontrado no cais.', name: 'Pessoa Q-1' }, 'pessoa vista uma vez, longe e sem laço, fica quieta');
  for (const [k, why] of [['q2', 'quem o bando viu várias vezes'], ['q3', 'inimizade também é laço'], ['q5', 'quem está numa missão do bando'], ['q6', 'gente das obras']]) {
    assert.ok(r[k].h > r.rules.npcQuietHistory && r[k].g > r.rules.npcQuietGoals, why + ' não fica quieto: ' + JSON.stringify(r[k]));
  }
});

await t('SE-02 vinte sagas seguidas: o save cresce devagar, a campanha não quebra e o save reabre igual', () => {
  const { sandbox: sb, runtimeErrors } = boot();
  const r = run(sb, `(() => {
    const SEED = 'se-02';
    ${AFTER_ARC5}
    ${UP_TO}
    const s0 = size();
    upTo(10); const s10 = size();
    upTo(21); const s20 = size();
    const S = H.A().sagas;
    const copy = JSON.parse(JSON.stringify(state));
    migrateStateSchema(copy);
    const before = JSON.stringify({ sagas: S.history.map(h => [h.n, h.code, h.ending]), day: state.worldDay, crew: state.crew.map(m => m.id) });
    const after = JSON.stringify({ sagas: copy.enginesV6.arcs.sagas.history.map(h => [h.n, h.code, h.ending]), day: copy.worldDay, crew: copy.crew.map(m => m.id) });
    return { s0, s10, s20, n: S.n, closed: S.history.length, day: state.worldDay, same: before === after, ages: state.crew.every(m => m.age === m.lockedAge || m.lockedAge === undefined) };
  })()`);
  assert.deepEqual(runtimeErrors, []);
  assert.ok(r.n >= 21 && r.closed >= 20, 'fechou 20 sagas: ' + JSON.stringify(r));
  assert.ok(r.day > 600, 'vinte sagas levam perto de dois anos');
  const perSaga = (r.s20 - r.s10) / 11;
  assert.ok(perSaga < 16000, 'o save cresce menos de 16 KB por saga: ' + Math.round(perSaga));
  assert.ok(r.s20 < 2600000, 'save inteiro depois de 20 sagas: ' + r.s20);
  assert.ok(r.same, 'o save reabre com as mesmas sagas, o mesmo dia e o mesmo bando');
});

console.log(`[test-save-enxuto] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
