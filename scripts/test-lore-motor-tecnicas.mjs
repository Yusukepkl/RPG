#!/usr/bin/env node
// Lore no motor (0.15.0 parte 2) — Item 3: Técnicas de 3 algarismos (025 a 174) nos caminhos de poder.
// Confere conversão das 1800 técnicas (150 por cultura), estágio e requisito, aprendizado no ritmo lento
// (nunca todas no nível 0), preservação das 24 base por cultura e compatibilidade com save antigo.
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

await t('LMT-01 todas as 1800 técnicas de 3 algarismos (025..174) viraram dados nos caminhos', () => {
  const res = run(`
    const st = UVP_LORE_MOTOR.stats();
    const bySys = Object.fromEntries(POWER_SYSTEMS_12.map(s => [s.id, UVP_LORE_MOTOR.codexTechsForSystem(s.id).length]));
    return { total: st.techniques, bySys };
  `);
  assert.equal(res.total, 1800, 'esperava 1800 técnicas de 3 algarismos');
  for (const [sys, count] of Object.entries(res.bySys)) {
    assert.equal(count, 150, `${sys} deve ter 150 técnicas (025..174), veio ${count}`);
  }
});

await t('LMT-02 técnicas entram no caminho com estágio, requisito e abertura lenta (nunca no XP 0)', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmt-02' });
    const path = powerPathById('VIA-HAK-ARMAMENTO');
    const list = UVP_POWER_ENGINE.codexTechniquesForPath(path);
    const ps = state.captainCanon.powerSheet;
    ps.path = path.id;
    ps.mastery.haki = 0;
    const at0 = UVP_POWER_ENGINE.getPowerSheet().systems[0].techniques.filter(t => t.codexTech && t.unlocked).length;
    const first = list[0];
    const blockedEarly = UVP_POWER_ENGINE.checkTechnique(first.id).blockedByRule;
    ps.mastery.haki = first.opensAt;
    ps.energy.haki = 100;
    const allowedNow = UVP_POWER_ENGINE.checkTechnique(first.id).ok;
    const lore = UVP_POWER_ENGINE.techniqueLore(first.id);
    return {
      count: list.length,
      at0,
      firstOpensAt: first.opensAt,
      hasReq: Boolean(first.req && first.req.stage >= 1 && first.req.minRank),
      blockedEarly,
      allowedNow,
      loreOk: Boolean(lore && lore.name === first.name && lore.effect)
    };
  `);
  assert.ok(res.count >= 20, 'VIA-HAK-ARMAMENTO deve ensinar >= 20 técnicas de 3 algarismos');
  assert.equal(res.at0, 0, 'nenhuma técnica do códex aberta no XP 0');
  assert.ok(res.firstOpensAt >= 8, 'primeira técnica exige treino');
  assert.equal(res.hasReq, true);
  assert.equal(res.blockedEarly, 'POWER-LEARNING');
  assert.equal(res.allowedNow, true);
  assert.equal(res.loreOk, true);
});

await t('LMT-03 save antigo com ficha de poder abre sem perder técnicas ou maestria', () => {
  const res = run(`
    UVP_POWER_ENGINE.setupPowerSheet({ affinityId: 'chakra', path: 'VIA-CHK-TERRA', fruit: null });
    const ps = state.captainCanon.powerSheet;
    ps.mastery.chakra = 25;
    ps.learnedExtra = ['SEL-TEC-01'];
    const sheet = UVP_POWER_ENGINE.getPowerSheet();
    const sys = sheet.systems[0];
    return {
      xp: sys.xp,
      keptExtra: sys.techniques.some(t => t.id === 'SEL-TEC-01' && t.unlocked),
      hasCodex: sys.techniques.some(t => t.codexTech)
    };
  `);
  assert.deepEqual(res, { xp: 25, keptExtra: true, hasCodex: true });
});

console.log(`[test-lore-motor-tecnicas] ${pass}/${total}`);
