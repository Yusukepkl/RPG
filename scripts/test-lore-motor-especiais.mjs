#!/usr/bin/env node
// Lore no motor (0.15.0 parte 2) — Item 4: Regras especiais (Petricita, Gelo Verdadeiro, Vazio, armas Darkin
// e regras próprias das 12 culturas) no UVP_POWER_ENGINE e UVP_EQUIPMENT_ENGINE.
// Confere que Petricita afeta só mana, Kairouseki continua anulando frutas, Gelo Verdadeiro e Darkin cobram custo real
// abaixo do estágio 3, Vazio drena energia, o Selo dos Clãs tem lista fechada e save antigo abre sem perda.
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

await t('LME-01 todas as regras especiais (materiais/fenômenos + 13 culturas) estão carregadas no motor', () => {
  const res = run(`
    const st = UVP_LORE_MOTOR.stats();
    const required = ['petricita', 'gelo_verdadeiro', 'vazio', 'darkin', 'nevoa_negra', 'hextec', 'quimtec', 'kairouseki', 'forja_solar', 'cultura_runeterra'];
    const missing = required.filter(id => !UVP_POWER_ENGINE.specialRuleById(id));
    const missingCults = POWER_SYSTEMS_12.filter(s => !UVP_POWER_ENGINE.cultureRuleFor(s.id)).map(s => s.id);
    return { total: st.specialRules, missing, missingCults };
  `);
  assert.equal(res.total, 22, 'esperava 9 especiais + 13 culturas = 22');
  assert.deepEqual(res.missing, []);
  assert.deepEqual(res.missingCults, []);
});

await t('LME-02 Petricita afeta mana, mas não fruta; Kairouseki continua anulando frutas', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'fruta_e_afinidade', affinityId: 'mana', fruit: 'Logia — Mera Mera no Mi', seed: 'lme-02' });
    UVP_POWER_ENGINE.eatPendingFruit('Comeu a fruta no fim do arco 1.');
    const ps = state.captainCanon.powerSheet;
    ps.energy.akuma_no_mi = 100;
    ps.energy.mana = 100;
    const fruitTech = UVP_POWER_ENGINE.getPowerSheet().systems.find(s => s.id === 'akuma_no_mi').techniques[0];
    const beforeCheck = UVP_POWER_ENGINE.checkTechnique(fruitTech.id);
    const petItem = UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: 'petricita', limit: 1 })[0];
    const got = UVP_EQUIPMENT_ENGINE.acquire(petItem.id, { source: 'achado' });
    const bearerWhile = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects();
    const duringCheck = UVP_POWER_ENGINE.checkTechnique(fruitTech.id);
    delete state.enginesV6.gear.items[got.instId];
    const bearerAfter = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects();
    const afterCheck = UVP_POWER_ENGINE.checkTechnique(fruitTech.id);
    const seaStoneItem = UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: 'kairouseki', limit: 1 })[0];
    UVP_EQUIPMENT_ENGINE.acquire(seaStoneItem.id, { source: 'achado' });
    const seaStoneBearer = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects();
    const seaStoneAttack = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: ['kairouseki'], attackerSystem: 'akuma_no_mi' });
    return {
      petId: petItem.id,
      beforeOk: beforeCheck.ok,
      fruitSuppressedWhile: bearerWhile.fruitSuppressed,
      manaSuppressedWhile: bearerWhile.manaSuppressed,
      duringOk: duringCheck.ok,
      duringRule: duringCheck.blockedByRule,
      fruitSuppressedAfter: bearerAfter.fruitSuppressed,
      afterOk: afterCheck.ok,
      seaStoneFruitSuppressed: seaStoneBearer.fruitSuppressed,
      seaStoneDamageMult: seaStoneAttack.damageMult
    };
  `);
  assert.equal(res.beforeOk, true, 'antes de carregar Petricita a fruta funciona');
  assert.equal(res.fruitSuppressedWhile, false, 'carregar Petricita não silencia fruta');
  assert.equal(res.manaSuppressedWhile, true, 'carregar Petricita silencia mana');
  assert.equal(res.duringOk, true, 'técnica de fruta continua disponível enquanto carrega Petricita');
  assert.equal(res.duringRule, undefined);
  assert.equal(res.fruitSuppressedAfter, false);
  assert.equal(res.afterOk, true);
  assert.equal(res.seaStoneFruitSuppressed, true, 'Kairouseki continua silenciando fruta');
  assert.equal(res.seaStoneDamageMult, 0, 'Kairouseki ainda anula o ataque de fruta');
});

await t('LME-03 Gelo Verdadeiro, Vazio e armas Darkin devolvem consequências reais via evaluateSpecialRules', () => {
  const res = run(`
    const geloLow = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerRules: ['gelo_verdadeiro'], attackerStage: 1, defenderRules: ['gelo_verdadeiro'], attackerElement: 'fogo' });
    const darkinLow = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerRules: ['darkin'], attackerStage: 1, attackerSystem: 'ferro_negro' });
    const darkinHigh = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerRules: ['darkin'], attackerStage: 4, attackerSystem: 'ferro_negro' });
    const vazio = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: ['vazio'], attackerSystem: 'mana' });
    const petVsPhys = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: ['petricita'], attackerSystem: 'ferro_negro' });
    const petVsMana = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: ['petricita'], attackerSystem: 'mana' });
    const petVsFruit = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: ['petricita'], attackerSystem: 'akuma_no_mi' });
    return {
      geloSelfDmg: geloLow.attackerSelfDamage,
      geloFireMult: geloLow.damageMult,
      darkinLowSelfDmg: darkinLow.attackerSelfDamage,
      darkinHighSelfDmg: darkinHigh.attackerSelfDamage,
      darkinMult: darkinHigh.damageMult,
      vazioDrain: vazio.energyDrain,
      vazioHull: vazio.hullWear,
      petVsPhysMult: petVsPhys.damageMult,
      petVsManaMult: petVsMana.damageMult,
      petVsFruitMult: petVsFruit.damageMult
    };
  `);
  assert.ok(res.geloSelfDmg > 0, 'Gelo Verdadeiro fere quem está abaixo do estágio 3');
  assert.equal(res.geloFireMult, 0.5, 'Gelo Verdadeiro reduz fogo comum pela metade');
  assert.ok(res.darkinLowSelfDmg > 0, 'Arma Darkin cobra dano abaixo do estágio 3');
  assert.equal(res.darkinHighSelfDmg, 0, 'estágio 4 segura a arma Darkin sem auto-dano imediato');
  assert.equal(res.darkinMult, 1.25, 'Arma Darkin amplifica o corte');
  assert.ok(res.vazioDrain > 0 && res.vazioHull > 0, 'Vazio drena energia e desgasta casco');
  assert.equal(res.petVsPhysMult, 1, 'Petricita não bloqueia golpe físico');
  assert.equal(res.petVsManaMult, 0.45, 'Petricita amortece ataque de mana');
  assert.equal(res.petVsFruitMult, 1, 'Petricita não amortece ataque de fruta');
});

await t('LME-04 save antigo sem gear.items especiais abre normalmente sem efeitos falsos', () => {
  const res = run(`
    state.enginesV6.gear = { items: {}, equipped: { arma: null, defesa: null, acessorio: null }, nextSeq: 1, log: [] };
    const fx = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects();
    return { fruitSuppressed: fx.fruitSuppressed, activeLen: fx.activeRules.length, selfDamage: fx.selfDamagePerTurn };
  `);
  assert.deepEqual(res, { fruitSuppressed: false, activeLen: 0, selfDamage: 0 });
});

await t('LME-05 o Selo dos Clãs anula somente chakra e energia amaldiçoada', () => {
  const res = run(`
    const rule = UVP_POWER_ENGINE.cultureRuleFor('chakra');
    const sealNullifies = rule && rule.mechanics && rule.mechanics.sealNullifies;
    return {
      sealNullifies,
      forbidden: ['nen', 'ki', 'fator_mutante'].filter(system => sealNullifies.includes(system))
    };
  `);
  assert.deepEqual(res.sealNullifies, ['chakra', 'energia_amaldicoada']);
  assert.deepEqual(res.forbidden, [], 'Aura, Energia Vital e fator mutante nunca são anulados pelo selo');
});

console.log(`[test-lore-motor-especiais] ${pass}/${total}`);
