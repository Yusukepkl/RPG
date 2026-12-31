#!/usr/bin/env node
// Lore no motor (0.15.0 parte 1) — Item 1: Pessoas do códex (12 culturas + Runeterra) no UVP_NPC_ENGINE.
// Confere conversão completa, cultura/mar/rank/raça/facção, entrada em cena sem herói feito para o capitão,
// e compatibilidade com save antigo.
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

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

await t('LMP-01 todas as pessoas do códex (incluindo Runeterra) viraram dados no motor', () => {
  const st = run('return UVP_LORE_MOTOR.stats();');
  assert.ok(st.npcs >= 2600, 'esperava >= 2600 pessoas, veio ' + st.npcs);
  const runeterra = run(`return UVP_NPC_ENGINE.codexPool({ culture: 'Runeterra' }).length;`);
  assert.ok(runeterra >= 800, 'Runeterra deve ter >= 800 pessoas, veio ' + runeterra);
  const corsarios = run(`return UVP_NPC_ENGINE.codexPool({ culture: 'Corsários' }).length;`);
  assert.ok(corsarios >= 140, 'Corsários deve ter >= 140 pessoas, veio ' + corsarios);
});

await t('LMP-02 cada pessoa tem cultura, mar, rank/civil, raça e facção e nenhuma fala de escolhido/herdeiro', () => {
  const sample = run(`return UVP_NPC_ENGINE.codexPool({ sea: 'Mar do Leste', limit: 40 });`);
  assert.ok(sample.length === 40);
  for (const p of sample) {
    assert.ok(p.id && p.name && p.culture && p.regionBase && p.race && p.faction, 'campos obrigatórios em ' + p.id);
    assert.ok(p.kind === 'civil' ? p.rank === null : Boolean(p.rank), 'rank coerente em ' + p.id);
    assert.ok(!/escolhid|herdeir|destinad/i.test(p.role + ' ' + p.voice), 'sem tropo de escolhido em ' + p.id);
  }
});

await t('LMP-03 UVP_NPC_ENGINE põe pessoa do códex em cena com a força própria (sem escalar para o capitão)', () => {
  const res = run(`
    const cc = UVP_CHARACTER_CREATION;
    cc.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmp-03' });
    const sabo = UVP_NPC_ENGINE.codexNpc('COR-CAN-sabo');
    const yasuo = UVP_NPC_ENGINE.codexNpc('RUN-CAM-yasuo');
    const met = UVP_NPC_ENGINE.meet('COR-CAN-sabo', { island: 'Loguetown', islandCode: 'EB-001', sea: 'Mar do Leste' });
    const rumor = UVP_NPC_ENGINE.hearRumor('RUN-CAM-yasuo', 'Boato no cais.');
    const pick = UVP_NPC_ENGINE.pickSceneNpc({ sea: 'Mar do Leste', day: 3 });
    return { saboRank: sabo && sabo.rank, yasuoSea: yasuo && yasuo.regionBase, metOk: met.ok, metRank: met.npc && met.npc.rank, metFaction: met.npc && met.npc.faction, metRace: met.npc && met.npc.race, rumorOk: rumor.ok, pickId: pick && pick.id };
  `);
  assert.equal(res.saboRank, 'SS', 'força própria preservada mesmo com capitão iniciante');
  assert.equal(res.metOk, true);
  assert.equal(res.metRank, 'SS');
  assert.ok(res.metFaction && res.metRace);
  assert.equal(res.rumorOk, true);
  assert.ok(res.yasuoSea && res.pickId);
});

await t('LMP-04 save antigo sem campos novos abre sem perder NPCs conhecidos', () => {
  const ok = run(`
    const raw = JSON.stringify({
      meta: { name: 'Save Antigo', day: 12, worldDay: 12, reputation: 5, berries: 5000, supplies: 80, sceneNumber: 4 },
      islandCode: 'EB-001',
      npcs: [{ id: 'NPC-001', name: 'Dário Mendonça', status: 'conhecido', alive: true, relationScore: 1 }]
    });
    const parsed = JSON.parse(raw);
    state.npcs = parsed.npcs.slice();
    const before = state.npcs.length;
    const met = UVP_NPC_ENGINE.meet('COR-ORG-01', { island: 'Loguetown', islandCode: 'EB-001', sea: 'Mar do Leste' });
    return { before, after: state.npcs.length, keptOld: state.npcs.some(n => n.id === 'NPC-001'), addedNew: met.ok && state.npcs.some(n => n.id === 'COR-ORG-01') };
  `);
  assert.equal(ok.before, 1);
  assert.equal(ok.after, 2);
  assert.equal(ok.keptOld, true);
  assert.equal(ok.addedNew, true);
});

console.log(`[test-lore-motor-pessoas] ${pass}/${total}`);
