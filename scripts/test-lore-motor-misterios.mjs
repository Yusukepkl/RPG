#!/usr/bin/env node
// Lore no motor (0.15.0 parte 1) — Item 4: Mistérios das culturas e de Runeterra no UVP_MYSTERY_ENGINE.
// Confere sorteio e vínculo com ilhas, coleta e cruzamento de pistas públicas, sigilo absoluto do segredo
// do mestre fora da tela do jogador, e compatibilidade com save antigo.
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

await t('LMM-01 todos os 195 mistérios (12 culturas + Runeterra) carregam e se ligam a ilhas do mar', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Téo', age: 24, description: 'Luneta rachada.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmm-01' });
    const st = UVP_LORE_MOTOR.stats();
    const runMys = UVP_MYSTERY_ENGINE.getPublicMysteryView('RUN-MYS-01');
    const corMys = UVP_MYSTERY_ENGINE.getPublicMysteryView('COR-MYS-01');
    const eb = UVP_MYSTERY_ENGINE.islandMysteries('EB-001', 'Mar do Leste');
    return { total: st.mysteries, runMys, corMys, ebCount: eb.length, ebFirst: eb[0] || null };
  `);
  assert.equal(res.total, 195);
  assert.ok(res.runMys && res.runMys.question && res.runMys.islandCode);
  assert.ok(res.corMys && res.corMys.question && res.corMys.islandCode);
  assert.ok(res.ebCount >= 1 && res.ebFirst.islandCode === 'EB-001');
});

await t('LMM-02 segredo do mestre (authorTruth) NUNCA vaza na visão pública, nem em getGmMysteryView sem MESA_MESTRE', () => {
  const res = run(`
    const raw = UVP_LORE_MOTOR.mysteryById('RUN-MYS-01');
    const pub = UVP_MYSTERY_ENGINE.getPublicMysteryView('RUN-MYS-01');
    const gmBlocked = UVP_MYSTERY_ENGINE.getGmMysteryView('RUN-MYS-01', 'JOGADOR');
    const gmLocked = UVP_MYSTERY_ENGINE.getGmMysteryView('RUN-MYS-01', 'MESA_MESTRE');
    return {
      hasRawTruth: Boolean(raw && raw.authorTruth && raw.authorTruth.length > 20),
      pubHasTruth: 'authorTruth' in pub || JSON.stringify(pub).includes(raw.authorTruth.slice(0, 30)),
      pubFlag: pub.hasAuthorTruth,
      gmBlockedTruth: gmBlocked.authorTruth,
      gmBlockedLocked: gmBlocked.gmLocked,
      gmLockedWithoutReveal: gmLocked.gmLocked
    };
  `);
  assert.equal(res.hasRawTruth, true);
  assert.equal(res.pubHasTruth, false, 'authorTruth não pode aparecer na visão pública');
  assert.equal(res.pubFlag, false);
  assert.equal(res.gmBlockedTruth, null);
  assert.equal(res.gmBlockedLocked, true);
  assert.equal(res.gmLockedWithoutReveal, true);
});

await t('LMM-03 jogador coleta pistas públicas da ilha e cruza sem revelar a verdade do autor', () => {
  const res = run(`
    const c1 = UVP_MYSTERY_ENGINE.drawIslandClue('EB-001', 'Mar do Leste', 'Porto');
    const c2 = UVP_MYSTERY_ENGINE.drawIslandClue('EB-001', 'Mar do Leste', 'Taverna');
    const cross = UVP_MYSTERY_ENGINE.crossReference(c1.mysId);
    const pub = UVP_MYSTERY_ENGINE.getPublicMysteryView(c1.mysId);
    const raw = UVP_LORE_MOTOR.mysteryById(c1.mysId);
    return {
      c1Ok: c1.ok, c2Ok: c2.ok, mysId: c1.mysId,
      crossOk: cross.ok, crossHasTruth: cross.hasAuthorTruth,
      status: pub.status, clues: pub.discoveredClues.length,
      leaked: JSON.stringify(pub).includes(raw.authorTruth.slice(0, 30))
    };
  `);
  assert.equal(res.c1Ok, true);
  assert.equal(res.c2Ok, true);
  assert.equal(res.crossOk, true);
  assert.equal(res.crossHasTruth, false);
  assert.equal(res.status, 'Cruzado');
  assert.ok(res.clues >= 2);
  assert.equal(res.leaked, false);
});

await t('LMM-04 save antigo sem entradas de mistérios do códex abre e mantém mistérios antigos', () => {
  const res = run(`
    const v = state.enginesV6;
    v.mysteries['MYS-001'] = { discoveredClues: [{ text: 'Pista antiga', source: 'Save', day: 2 }], linkedInsights: [], status: 'Em andamento', crossReferenced: false };
    delete v.mysteries['COR-MYS-01'];
    const pubOld = UVP_MYSTERY_ENGINE.getPublicMysteryView('MYS-001');
    const pubNew = UVP_MYSTERY_ENGINE.getPublicMysteryView('COR-MYS-01');
    return { oldClues: pubOld && pubOld.discoveredClues.length, newId: pubNew && pubNew.id };
  `);
  assert.equal(res.oldClues, 1);
  assert.equal(res.newId, 'COR-MYS-01');
});

console.log(`[test-lore-motor-misterios] ${pass}/${total}`);
