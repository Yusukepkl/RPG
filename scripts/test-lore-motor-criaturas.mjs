#!/usr/bin/env node
// Lore no motor (0.15.0 parte 2) — Item 2: Criaturas do bestiário (12 culturas + Runeterra) no UVP_CRAFT_ENGINE (caça 0.20.0).
// Confere conversão completa, mar/ilha/rank/perigo/espólio, criaturas fracas (E/D) nos mares iniciais
// para a caça não terminar quase sempre mal, estudo/caça e compatibilidade com save antigo.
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

await t('LMC-01 todas as criaturas do bestiário do códex viraram dados no motor', () => {
  const st = run('return UVP_LORE_MOTOR.stats();');
  assert.ok(st.creatures >= 1000, 'esperava >= 1000 criaturas, veio ' + st.creatures);
  const eb = run(`return UVP_CRAFT_ENGINE.beastsOf('Mar do Leste').length;`);
  assert.ok(eb >= 120, 'Mar do Leste deve ter >= 120 criaturas no bestiário da caça, veio ' + eb);
});

await t('LMC-02 mares iniciais têm criaturas fracas (E e D) com família compatível com BEAST_MATERIALS', () => {
  const res = run(`
    const seas = ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul'];
    return Object.fromEntries(seas.map(s => {
      const all = UVP_CRAFT_ENGINE.beastsOf(s);
      const weak = all.filter(b => b.tier === 'E' || b.tier === 'D');
      return [s, { total: all.length, weak: weak.length, allHaveMat: all.every(b => Boolean(BEAST_MATERIALS[b.family])) }];
    }));
  `);
  for (const [sea, info] of Object.entries(res)) {
    assert.ok(info.weak >= 50, `${sea} deve ter >= 50 criaturas E/D, veio ${info.weak}`);
    assert.equal(info.allHaveMat, true, `${sea}: toda criatura deve ter material de forja`);
  }
});

await t('LMC-03 cada criatura tem mar, rank, perigo, fraqueza e material; beastLore lê criatura do códex', () => {
  const res = run(`
    const list = UVP_CRAFT_ENGINE.codexBeasts('Mar do Leste');
    const sample = list[0];
    const lore = UVP_CRAFT_ENGINE.beastLore(sample.id);
    const bad = list.filter(b => !b.id || !b.name || !b.sea || !b.tier || !(b.danger >= 1 && b.danger <= 8) || !b.dropMaterial || !b.weakness);
    return { badLen: bad.length, sampleId: sample.id, loreOk: Boolean(lore && lore.steps === BEAST_RULES.studySteps) };
  `);
  assert.equal(res.badLen, 0, 'nenhuma criatura com campo obrigatório ausente');
  assert.equal(res.loreOk, true, 'beastLore deve funcionar para criaturas do códex');
});

await t('LMC-04 save antigo sem criaturas do códex abre sem perder registros de bestiário', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmc-04' });
    state.bestiary = [{ id: 'BST-001', name: 'Serpente Antiga', sea: 'Mar do Leste', tier: 'C', seen: true, study: 2 }];
    const before = state.bestiary.length;
    const codexB = UVP_CRAFT_ENGINE.codexBeasts('Mar do Leste', { maxTier: 'E' })[0];
    const lore = UVP_CRAFT_ENGINE.beastLore(codexB.id);
    return { before, keptOld: state.bestiary.some(x => x.id === 'BST-001'), codexTier: codexB.tier, loreSteps: lore && lore.steps };
  `);
  assert.equal(res.before, 1);
  assert.equal(res.keptOld, true);
  assert.equal(res.codexTier, 'E');
  assert.equal(res.loreSteps, 3);
});

console.log(`[test-lore-motor-criaturas] ${pass}/${total}`);
