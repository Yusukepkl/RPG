#!/usr/bin/env node
// Bloco 6 — Tarefa 2: Testes unitários das 16 mecânicas reais das 12 culturas + Runeterra no UVP_POWER_ENGINE.
// Cobre Onda 1 (prioridade máxima) e Onda 2 (cobertura completa das 12 culturas) + lei "sem anulação absoluta".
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

await t('B6-POW-01 [Onda 1] Alquimia de chama penalizada na chuva e bloqueada sob submersão', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Igor Chama', age: 22, description: 'Luva de pano branco.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'alquimia', seed: 'b6-p1' });
    const dry = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', attackerElement: 'fogo', weather: 'sol' });
    const rain = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', attackerElement: 'fogo', weather: 'chuva' });
    const sub = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', attackerElement: 'fogo', submerged: true });
    const earthSub = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', attackerElement: 'terra', submerged: true });
    const tech = UVP_POWER_ENGINE.getPowerSheet().systems[0].techniques[0];
    const chkSub = UVP_POWER_ENGINE.checkTechnique(tech.id, { flameAlchemy: true, submerged: true });
    return { dry, rain, sub, earthSub, chkSub };
  `);
  assert.equal(res.dry.damageMult, 1);
  assert.equal(res.rain.damageMult, 0.35, 'chuva penaliza alquimia de chama');
  assert.equal(res.rain.flags.flameAlchemyPenalized, true);
  assert.equal(res.sub.blocked, true, 'submersão bloqueia alquimia de chama');
  assert.equal(res.sub.blockedByRule, 'ALQUIMIA-CHAMA-SUBMERSA');
  assert.equal(res.earthSub.blocked, false, 'alquimia não-chama não é bloqueada');
  assert.equal(res.chkSub.ok, false, 'checkTechnique bloqueia alquimia de chama submersa');
  assert.equal(res.chkSub.blockedByRule, 'ALQUIMIA-CHAMA-SUBMERSA');
});

await t('B6-POW-02 [Onda 1] Energia Reversa cobra exatamente o dobro de energia amaldiçoada', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Tadeu Barreira', age: 21, description: 'Sino na cintura.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'energia_amaldicoada', seed: 'b6-p2' });
    const sys0 = UVP_POWER_ENGINE.getPowerSheet().systems[0];
    const tech = sys0.techniques[0];
    const energyBefore = Number(sys0.energy);
    const normalChk = UVP_POWER_ENGINE.checkTechnique(tech.id);
    const revChk = UVP_POWER_ENGINE.checkTechnique(tech.id, { reverseEnergy: true });
    const used = UVP_POWER_ENGINE.useTechnique(tech.id, { reverseEnergy: true });
    const vsCursed = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerSystem: 'energia_amaldicoada', reverseEnergy: true, defenderBody: 'maldito' });
    return { baseCost: tech.cost, normalCost: normalChk.effectiveCost, revCost: revChk.effectiveCost, costPaid: used.costPaid, energyBefore, energyLeft: used.energyLeft, vsCursedMult: vsCursed.damageMult, vsCursedCost: vsCursed.costMult };
  `);
  assert.equal(res.revCost, res.normalCost * 2, 'custo dobrado em checkTechnique');
  assert.equal(res.costPaid, res.baseCost * 2, 'custo dobrado efetivamente descontado em useTechnique');
  assert.equal(res.energyLeft, res.energyBefore - res.baseCost * 2);
  assert.equal(res.vsCursedCost, 2);
  assert.equal(res.vsCursedMult, 1.4);
});

await t('B6-POW-03 [Onda 1] Quebra de voto/restrição de Aura aplica penalidade severa e trava Hatsu', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Luan Caçador', age: 20, description: 'Olhar frio.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'nen', seed: 'b6-p3' });
    state.captainCanon.powerSheet.energy.nen = 100;
    const intact = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'nen', vowActive: true, vowBroken: false });
    const brk = UVP_POWER_ENGINE.breakNenVow('Quebrou a condição do Hatsu em duelo.');
    const after = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerSystem: 'nen' });
    return { intactMult: intact.damageMult, brk, afterMult: after.damageMult, afterCost: after.costMult, afterSelf: after.attackerSelfDamage, lockDays: after.flags.vowLockDays };
  `);
  assert.equal(res.intactMult, 1.2, 'voto respeitado dá +20%');
  assert.equal(res.brk.ok, true);
  assert.equal(res.brk.vowBroken, true);
  assert.equal(res.afterMult, 0.25, 'voto quebrado derruba dano de Aura para 25%');
  assert.equal(res.afterCost, 1.5);
  assert.ok(res.afterSelf >= 18, 'voto quebrado causa auto-dano severo');
  assert.equal(res.lockDays, 7);
});

await t('B6-POW-04 [Onda 1] Risco e estado mecânico de tomada de corpo Darkin progride até tomada', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Rui Ferro', age: 24, description: 'Mão marcada.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'ferro_negro', seed: 'b6-p4' });
    const s0 = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerRules: ['darkin'], attackerStage: 4, attackerSystem: 'ferro_negro', darkinCorruption: 0 });
    const s1 = UVP_POWER_ENGINE.advanceDarkinCorruption(35, 'Lâmina sussurrou na luta.');
    const s2 = UVP_POWER_ENGINE.advanceDarkinCorruption(30, 'Disputa pela vontade.');
    const s3 = UVP_POWER_ENGINE.advanceDarkinCorruption(25, 'Perda total de controle.');
    const evalTomada = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerRules: ['darkin'], attackerStage: 4, attackerSystem: 'ferro_negro' });
    return { s0: s0.flags.darkinState, s1, s2, s3, tomada: evalTomada.flags.darkinState, tomadaSelf: evalTomada.attackerSelfDamage };
  `);
  assert.equal(res.s0.state, 'controlada');
  assert.equal(res.s0.takeoverRiskPct, 0);
  assert.equal(res.s1.state, 'sussurro');
  assert.equal(res.s2.state, 'disputa');
  assert.equal(res.s3.state, 'tomada');
  assert.equal(res.s3.takeoverActive, true);
  assert.equal(res.s3.lossOfControl, true);
  assert.equal(res.tomada.state, 'tomada');
  assert.ok(res.tomadaSelf >= 14);
});

await t('B6-POW-05 [Onda 1] Bankai quebrada em Pressão Espiritual gera desgaste permanente', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Kenji Dojô', age: 23, description: 'Lâmina trincada.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'reiatsu', seed: 'b6-p5' });
    const brk = UVP_POWER_ENGINE.breakBankai('Partida por capitão rival.');
    const ev = UVP_POWER_ENGINE.evaluateSpecialRules({ attackerSystem: 'reiatsu' });
    const cs = UVP_POWER_ENGINE.getCultureState();
    return { brk, evMult: ev.damageMult, evCost: ev.costMult, evSelf: ev.attackerSelfDamage, permWear: ev.flags.permanentBankaiWear, savedBroken: cs.reiatsu.bankaiBroken };
  `);
  assert.equal(res.brk.ok, true);
  assert.equal(res.savedBroken, true);
  assert.equal(res.permWear, true);
  assert.equal(res.evMult, 0.65);
  assert.equal(res.evCost, 1.35);
  assert.ok(res.evSelf >= 10);
});

await t('B6-POW-06 [Onda 2] Dials (recuo/cargas), Senjutsu (equilíbrio/sobrecarga) e Cortinas/Domínios', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Nino Mar', age: 20, description: 'Concha no punho.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'b6-p6' });
    const d1 = UVP_POWER_ENGINE.useDial('rejeicao');
    const d2 = UVP_POWER_ENGINE.useDial('rejeicao');
    const senjOk = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'chakra', senjutsu: true, natureBalance: 55 });
    const senjOver = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'chakra', senjutsu: true, natureBalance: 85 });
    const curt = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'energia_amaldicoada', curtainActive: true });
    const dom = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'energia_amaldicoada', domainActive: true });
    const clash = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'energia_amaldicoada', domainActive: true, defenderDomain: true });
    return { d1, d2, senjOk, senjOver, curt, dom, clash };
  `);
  assert.equal(res.d1.ok, true);
  assert.equal(res.d1.damageMult, 1.5);
  assert.equal(res.d1.recoilDamage, 15);
  assert.equal(res.d1.remaining, 0);
  assert.equal(res.d2.ok, false, 'dial sem cargas falha');
  assert.equal(res.senjOk.flags.senjutsuState, 'equilibrado');
  assert.equal(res.senjOk.damageMult, 1.3);
  assert.equal(res.senjOver.flags.senjutsuState, 'sobrecarga_petrea');
  assert.ok(res.senjOver.flags.petrificationRiskPct > 0);
  assert.equal(res.curt.flags.witnessSuppression, true);
  assert.equal(res.dom.costMult, 1.85);
  assert.equal(res.dom.damageMult, 1.35);
  assert.equal(res.dom.flags.territorialBonus, true);
  assert.equal(res.clash.flags.domainClash, true);
  assert.equal(res.clash.damageMult, 1);
});

await t('B6-POW-07 [Onda 2] Restrição Celeste, Espíritos Elementais, Kidō e Zetsu/En', () => {
  const res = run(`
    const hrPhys = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'haki', heavenlyRestriction: true });
    const hrCurse = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'energia_amaldicoada', heavenlyRestriction: true });
    const spMatch = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'mana', attackerElement: 'fogo', elementalSpirit: 'salamandra', spiritBond: 80 });
    const spMiss = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'mana', attackerElement: 'agua', elementalSpirit: 'salamandra', spiritBond: 80 });
    const kidoFull = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'reiatsu', kido: true, fullIncantation: true, attackerStage: 2, bankaiBroken: false });
    const kidoSkip = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'reiatsu', kido: true, fullIncantation: false, attackerStage: 2, bankaiBroken: false });
    const zetsu = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'nen', nenMode: 'zetsu', vowBroken: false });
    const en = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'nen', nenMode: 'en', attackerStage: 3, vowBroken: false });
    return { hrPhys, hrCurse, spMatch, spMiss, kidoFull, kidoSkip, zetsu, en };
  `);
  assert.equal(res.hrPhys.damageMult, 1.45);
  assert.equal(res.hrPhys.speedBonus, 25);
  assert.equal(res.hrCurse.blocked, true, 'Restrição Celeste impede conjurar energia amaldiçoada própria');
  assert.equal(res.spMatch.damageMult, 1.35);
  assert.equal(res.spMatch.costMult, 0.85);
  assert.equal(res.spMiss.damageMult, 1);
  assert.equal(res.kidoFull.damageMult, 1.15);
  assert.equal(res.kidoSkip.damageMult, 0.72);
  assert.equal(res.kidoSkip.flags.kidoReduced, true);
  assert.equal(res.zetsu.stealthBonus, 40);
  assert.equal(res.zetsu.defenseMult, 0.45);
  assert.equal(res.zetsu.incomingDamageMult, 1.65);
  assert.equal(res.en.detectionRadiusM, 45);
  assert.equal(res.en.costMult, 1.25);
});

await t('B6-POW-08 [Onda 2] Glicínia, Marca Solar, Semente Verde, Automail/Alcahestria, Escala Ômega e Ecos Hextec', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Davi', age: 21, description: 'Bolsa de sementes.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'ki', seed: 'b6-p8' });
    state.captainCanon.powerSheet.energy.ki = 10;
    const g1 = UVP_POWER_ENGINE.useGreenSeed();
    const g2 = UVP_POWER_ENGINE.useGreenSeed();
    const g3 = UVP_POWER_ENGINE.useGreenSeed();
    const wDemon = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'respiracao', wisteriaPoison: true, defenderBody: 'maldito' });
    const wHuman = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'respiracao', wisteriaPoison: true, defenderBody: 'comum' });
    const mark = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'respiracao', solarMark: true });
    const autoCold = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', automail: true, climate: 'frio', automailMaintenance: 40 });
    const alca = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'alquimia', alcahestry: true });
    const omega = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerSystem: 'fator_mutante', omegaScale: true });
    const hexOk = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerRules: ['hextec'], hextecEcho: true, hextecInstability: 20 });
    const hexOver = UVP_POWER_ENGINE.evaluateCultureMechanics({ attackerRules: ['hextec'], hextecEcho: true, hextecInstability: 50 });
    return { g1, g2, g3, wDemon, wHuman, mark, autoCold, alca, omega, hexOk, hexOver };
  `);
  assert.equal(res.g1.ok, true);
  assert.equal(res.g1.remaining, 1);
  assert.equal(res.g2.ok, true);
  assert.equal(res.g2.remaining, 0);
  assert.equal(res.g3.ok, false, 'Semente Verde tem estoque finito');
  assert.equal(res.g3.blockedByRule, 'KI-NO-SEEDS');
  assert.equal(res.wDemon.damageMult, 1.3);
  assert.equal(res.wDemon.poisonDamage, 10);
  assert.equal(res.wHuman.damageMult, 1);
  assert.equal(res.mark.damageMult, 1.35);
  assert.equal(res.mark.flags.vitalCost, true);
  assert.equal(res.autoCold.gearWearExtra, 4);
  assert.equal(res.autoCold.damageMult, 0.85);
  assert.equal(res.alca.flags.rangedHeal, true);
  assert.equal(res.alca.healingMult, 1.25);
  assert.equal(res.omega.damageMult, 1.45);
  assert.equal(res.omega.collateralRiskPct, 35);
  assert.equal(res.hexOk.flags.hextecOverload, false);
  assert.equal(res.hexOver.flags.hextecOverload, true);
  assert.ok(res.hexOver.gearWearExtra >= 4);
});

await t('B6-POW-09 Lei inviolável: nenhum modificador quebra "sem anulação absoluta"', () => {
  const res = run(`
    const cases = [
      { attackerSystem: 'alquimia', attackerElement: 'fogo', weather: 'chuva' },
      { attackerSystem: 'energia_amaldicoada', reverseEnergy: true },
      { attackerSystem: 'nen', vowBroken: true },
      { attackerRules: ['darkin'], darkinCorruption: 90, attackerSystem: 'ferro_negro' },
      { attackerSystem: 'reiatsu', bankaiBroken: true },
      { attackerSystem: 'haki', dialType: 'rejeicao', dialCharges: 1 },
      { attackerSystem: 'chakra', senjutsu: true, natureBalance: 85 },
      { attackerSystem: 'energia_amaldicoada', domainActive: true, defenderDomain: true },
      { attackerSystem: 'mana', elementalSpirit: 'salamandra', attackerElement: 'fogo' },
      { attackerSystem: 'reiatsu', kido: true, fullIncantation: false },
      { attackerSystem: 'nen', nenMode: 'zetsu' },
      { attackerSystem: 'respiracao', solarMark: true, wisteriaPoison: true },
      { attackerSystem: 'fator_mutante', omegaScale: true },
      { attackerRules: ['hextec'], hextecEcho: true, hextecInstability: 60 }
    ];
    return cases.map(c => UVP_POWER_ENGINE.evaluateCultureMechanics(c));
  `);
  for (const r of res) {
    assert.equal(r.absoluteNullification, false, 'nenhum modificador pode causar anulação absoluta');
  }
});

console.log(`[test-bloco6-poderes-culturas] ${pass}/${total}`);
