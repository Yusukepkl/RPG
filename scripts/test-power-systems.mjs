#!/usr/bin/env node
// Sistemas de poder dos 12 universos: registro, ficha do jogador, regra de natureza
// (quem afeta quem), técnicas no combate e recuperação de energia.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

let passed = 0;
let total = 0;
function t(name, fn) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e);
  }
}

t('PWR-01: 12 sistemas, um por universo, todos com natureza válida, fraqueza e técnicas em estágios 1..5', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const ids = POWER_SYSTEMS_12.map(s => s.id);
    const natures = Object.keys(POWER_NATURES);
    const bad = POWER_SYSTEMS_12.filter(s => !natures.includes(s.nature) || !s.weakness || !s.techniques.length
      || s.techniques.some(tc => tc.stage < 1 || tc.stage > 5 || tc.cost < 0 || !tc.name)
      || !s.techniques.some(tc => tc.stage === 1)).map(s => s.id);
    const techIds = POWER_SYSTEMS_12.flatMap(s => s.techniques.map(tc => tc.id))
      .concat(Object.values(AKUMA_POWER_SYSTEM.techniquesByType).flat().map(tc => tc.id));
    return { count: ids.length, unique: new Set(ids).size, universes: new Set(POWER_SYSTEMS_12.map(s => s.universe)).size, bad, dupTech: techIds.length - new Set(techIds).size };
  })()`);
  assert.equal(r.count, 12);
  assert.equal(r.unique, 12);
  assert.equal(r.universes, 12);
  assert.deepEqual(r.bad, []);
  assert.equal(r.dupTech, 0, 'ids de técnica únicos');
});

t('PWR-02: cada sistema corresponde a uma das 12 tradições do mundo único (POP_ARCHETYPES_12)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const bg = window.UVP_BACKGROUND_ENGINE;
    const archetypes = bg.getArchetypes().map(a => a.id);
    return { traditions: POWER_SYSTEMS_12.map(s => s.tradition), archetypes };
  })()`);
  assert.equal(new Set(r.traditions).size, 12);
  assert.equal(r.archetypes.length, 12);
  r.traditions.forEach(tr => assert.ok(r.archetypes.includes(tr), 'tradição inexistente: ' + tr));
});

t('PWR-03: regra de natureza — Haki afeta maldição, jutsu (força da natureza) não afeta, vital afeta em parte', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    return {
      hakiVsCurse: pe.resolveInteraction({ attackerSystem: 'haki', defenderSystem: 'energia_amaldicoada' }),
      chakraVsCurse: pe.resolveInteraction({ attackerSystem: 'chakra', defenderSystem: 'energia_amaldicoada' }),
      kiVsCurse: pe.resolveInteraction({ attackerSystem: 'ki', defenderSystem: 'energia_amaldicoada' }),
      steelVsCurse: pe.resolveInteraction({ attackerSystem: 'ferro_negro', defenderSystem: 'energia_amaldicoada' }),
      chakraVsHaki: pe.resolveInteraction({ attackerSystem: 'chakra', defenderSystem: 'haki' }),
      reiatsuVsCurse: pe.resolveInteraction({ attackerSystem: 'reiatsu', defenderSystem: 'energia_amaldicoada' })
    };
  })()`);
  assert.equal(r.hakiVsCurse.touches, true);
  assert.ok(r.hakiVsCurse.multiplier > 1);
  assert.equal(r.reiatsuVsCurse.multiplier, r.hakiVsCurse.multiplier, 'espírito vale o mesmo para Haki e Pressão Espiritual');
  assert.equal(r.chakraVsCurse.touches, false);
  assert.equal(r.chakraVsCurse.multiplier, 0);
  assert.equal(r.kiVsCurse.multiplier, 0.5);
  assert.equal(r.steelVsCurse.multiplier, 0);
  assert.equal(r.chakraVsHaki.multiplier, 1, 'sem anulação genérica entre sistemas');
});

t('PWR-04: Logia intangível — só espírito toca, elemento que vence o da Logia também acerta, ciclo elemental', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    return {
      kiVsLogia: pe.resolveInteraction({ attackerSystem: 'ki', defenderSystem: 'akuma_no_mi', defenderFruit: { type: 'Logia' }, defenderBody: 'intangivel', defenderElement: 'fogo' }),
      hakiVsLogia: pe.resolveInteraction({ attackerSystem: 'haki', defenderSystem: 'akuma_no_mi', defenderFruit: { type: 'Logia' }, defenderBody: 'intangivel', defenderElement: 'fogo' }),
      waterVsFireLogia: pe.resolveInteraction({ attackerNature: 'NATUREZA', element: 'agua', defenderSystem: 'akuma_no_mi', defenderFruit: { type: 'Logia' }, defenderBody: 'intangivel', defenderElement: 'fogo' }),
      fireVsWind: pe.elementEdge('fogo', 'vento'),
      windVsFire: pe.elementEdge('vento', 'fogo'),
      fireVsEarth: pe.elementEdge('fogo', 'terra')
    };
  })()`);
  assert.equal(r.kiVsLogia.touches, false);
  assert.equal(r.hakiVsLogia.touches, true);
  assert.equal(r.waterVsFireLogia.touches, true);
  assert.equal(r.waterVsFireLogia.multiplier, 1.25);
  assert.equal(r.fireVsWind, 1.25);
  assert.equal(r.windVsFire, 0.75);
  assert.equal(r.fireVsEarth, 0.75, 'tabela de tipos: terra aguenta fogo');
});

t('PWR-05: anulações são específicas — Kairouseki só desliga fruta, Anti-Magia só corta arcano, nenhuma é universal', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    const nul = POWER_NULLIFIERS;
    const all = POWER_SYSTEMS_12.map(s => s.id).concat(['akuma_no_mi']);
    const universal = Object.keys(nul).filter(k => all.every(id => nul[k].cancelsSystems.includes(id) || nul[k].cancelsNatures.includes(id === 'akuma_no_mi' ? 'MATERIA' : POWER_SYSTEMS_12.find(s => s.id === id).nature)));
    return {
      universal,
      antiVsMana: pe.resolveInteraction({ attackerSystem: 'mana', defenderSystem: 'mana', nullifier: 'anti_magia' }).cancelsDefenderPower,
      antiVsHaki: pe.resolveInteraction({ attackerSystem: 'mana', defenderSystem: 'haki', nullifier: 'anti_magia' }).cancelsDefenderPower,
      antiVsCurse: pe.resolveInteraction({ attackerSystem: 'mana', defenderSystem: 'energia_amaldicoada', nullifier: 'anti_magia' }).cancelsDefenderPower,
      sealVsCurse: pe.resolveInteraction({ attackerSystem: 'chakra', defenderSystem: 'energia_amaldicoada', nullifier: 'selo_shinobi' }).cancelsDefenderPower,
      kairoVsFruit: pe.resolveInteraction({ attackerSystem: 'ferro_negro', defenderSystem: 'akuma_no_mi', defenderFruit: { type: 'Zoan' }, nullifier: 'kairouseki' }).cancelsDefenderPower,
      kairoVsChakra: pe.resolveInteraction({ attackerSystem: 'ferro_negro', defenderSystem: 'chakra', nullifier: 'kairouseki' }).cancelsDefenderPower
    };
  })()`);
  assert.deepEqual(r.universal, []);
  assert.equal(r.antiVsMana, true);
  assert.equal(r.antiVsHaki, false);
  assert.equal(r.antiVsCurse, false);
  assert.equal(r.sealVsCurse, true);
  assert.equal(r.kairoVsFruit, true);
  assert.equal(r.kairoVsChakra, false);
});

t('PWR-06: ficha do jogador — 1 afinidade obrigatória, fruta opcional, eixos de combate mudam com a ficha e com o estágio', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    const invalid = pe.setupPowerSheet({ affinityId: 'akuma_no_mi' });
    pe.setupPowerSheet({ affinityId: 'ki', fruit: null });
    const kiOnly = pe.computePlayerAxes();
    const sheetKi = pe.getPowerSheet();
    pe.setupPowerSheet({ affinityId: 'ki', fruit: 'Zoan Mítica — Fera de Teste' });
    // Fruta escolhida fica guardada até o tesouro do arco 1: antes de comer, só a afinidade conta.
    const beforeEating = { axes: pe.computePlayerAxes(), systems: pe.getPowerSheet().systems.length, pending: pe.getPowerSheet().pendingFruit };
    const noReason = pe.eatPendingFruit('');
    const eaten = pe.eatPendingFruit('teste: o capitão come a fruta');
    const twice = pe.eatPendingFruit('de novo');
    const kiZoan = pe.computePlayerAxes();
    const sheetZoan = pe.getPowerSheet();
    state.captainCanon.powerSheet.mastery.ki = 400;
    const kiMaster = pe.computePlayerAxes();
    const combatAxes = window.UVP_COMBAT_RESOLVER && window.UVP_COMBAT_RESOLVER.getActorAxes ? window.UVP_COMBAT_RESOLVER.getActorAxes('PLAYER').letters : null;
    return { invalid, kiOnly, kiZoan, kiMaster, sheetKi, sheetZoan, combatAxes, beforeEating, noReason, eaten, twice };
  })()`);
  assert.equal(r.invalid.ok, false);
  assert.equal(r.sheetKi.systems.length, 1);
  assert.equal(r.beforeEating.systems, 1, 'fruta guardada não entra na ficha');
  assert.deepEqual(r.beforeEating.axes, r.kiOnly, 'fruta guardada não muda os eixos');
  assert.equal(r.beforeEating.pending.type, 'Zoan');
  assert.equal(r.noReason.ok, false, 'comer a fruta precisa de motivo da história');
  assert.equal(r.eaten.ok, true);
  assert.equal(r.twice.ok, false, 'só uma fruta por pessoa');
  assert.equal(r.sheetZoan.systems.length, 2);
  assert.equal(r.sheetZoan.fruit.type, 'Zoan');
  assert.equal(r.kiOnly.PD, 'C', 'Energia Vital dá +2 em PD a partir de D');
  assert.equal(r.kiZoan.PD, 'B', 'Zoan soma +2 em PD');
  assert.equal(r.kiMaster.PD, 'A+', 'estágio 4 soma +3 no eixo principal (PD): B → B+ → A → A+');
  if (r.combatAxes) assert.deepEqual(r.combatAxes, r.kiMaster);
});

t('PWR-07: técnica exige estágio e energia, gasta energia, dá maestria e entra no combate com a regra de natureza', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    pe.setupPowerSheet({ affinityId: 'chakra', fruit: null });
    const locked = pe.useTechnique('CHK-10');
    const notMine = pe.useTechnique('HAK-01');
    const energyBefore = pe.getPowerSheet().systems[0].energy;
    const curseHit = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', powerTechniqueId: 'CHK-01', defenderPower: 'energia_amaldicoada' });
    const energyAfter = pe.getPowerSheet().systems[0].energy;
    state.captainCanon.powerSheet.energy.chakra = 1;
    const tired = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', powerTechniqueId: 'CHK-01' });
    return { locked, notMine, energyBefore, energyAfter, curseHit, tired, xp: state.captainCanon.powerSheet.mastery.chakra };
  })()`);
  assert.equal(r.locked.ok, false);
  assert.equal(r.locked.blockedByRule, 'POWER-STAGE');
  assert.equal(r.notMine.ok, false);
  assert.equal(r.curseHit.ok, true, JSON.stringify(r.curseHit));
  assert.equal(r.energyAfter, r.energyBefore - 6);
  assert.ok(r.xp > 0);
  assert.equal(r.curseHit.result.powerInteraction.multiplier, 0, 'chakra não afeta maldição');
  assert.equal(r.curseHit.result.residualEnergyDamage, 0);
  assert.equal(r.tired.ok, false, 'sem energia a técnica é recusada');
});

t('PWR-08: golpe que não toca (Energia Vital contra Logia) causa 0 de dano físico; Haki contra Logia causa dano', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    const cr = window.UVP_COMBAT_RESOLVER;
    pe.setupPowerSheet({ affinityId: 'ki', fruit: null });
    const miss = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-005', powerTechniqueId: 'KIX-02', defenderPower: 'akuma_no_mi', defenderFruitType: 'Logia', defenderBody: 'intangivel', defenderElement: 'fogo' });
    pe.setupPowerSheet({ affinityId: 'haki', fruit: null });
    const hit = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-006', powerTechniqueId: 'HAK-02', defenderPower: 'akuma_no_mi', defenderFruitType: 'Logia', defenderBody: 'intangivel', defenderElement: 'fogo' });
    const pick = (x) => x.result || x;
    return { miss: pick(miss), hit: pick(hit) };
  })()`);
  assert.equal(r.miss.physicalDamageApplied, 0);
  assert.equal(r.miss.totalDamage, 0);
  assert.ok(r.hit.physicalDamageApplied > 0);
  assert.ok(r.hit.totalDamage > 0);
});

t('PWR-09: energia volta com WORLD_DAYS_ADVANCED e descanso; save antigo migra afinidade e fruta em texto', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    delete state.captainCanon.powerSheet;
    state.captainCanon.affinity = 'Energia Amaldiçoada';
    state.captainCanon.chosenArc1Fruit = 'Logia — Fruta da Chama';
    const migrated = pe.getPowerSheet();
    state.captainCanon.powerSheet.energy.energia_amaldicoada = 0;
    window.UVP_EVENT_BUS.emit('WORLD_DAYS_ADVANCED', { days: 1, day: 2 }, { sourceEngine: 'TEST' });
    const afterDay = state.captainCanon.powerSheet.energy.energia_amaldicoada;
    window.UVP_EVENT_BUS.emit('PLAYER_RESTED', {}, { sourceEngine: 'TEST' });
    const afterRest = state.captainCanon.powerSheet.energy.energia_amaldicoada;
    delete state.captainCanon.powerSheet;
    state.captainCanon.chosenArc1Fruit = 'Logia Mítica — Fruta da Chama Eterna';
    return { migrated, afterDay, afterRest, unknown: pe.getPowerSheet().fruit };
  })()`);
  assert.equal(r.migrated.affinityId, 'energia_amaldicoada');
  assert.equal(r.migrated.fruit.type, 'Logia');
  assert.equal(r.migrated.fruit.element, 'fogo');
  assert.deepEqual([r.unknown.type, r.unknown.element], ['Logia', null], 'fruta fora do códex não ganha elemento pelo nome (ADR 0020)');
  assert.equal(r.afterDay, 35);
  assert.equal(r.afterRest, 40, 'limitado à reserva máxima do estágio 1');
});

t('PWR-10: combate legado por SYS-xxx sem ficha continua igual (dano físico preservado)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    delete state.captainCanon.powerSheet;
    state.captainCanon.affinity = '';
    state.captainCanon.chosenArc1Fruit = '';
    const res = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001', attackerSystem: 'SYS-005', defenderSystem: 'SYS-001', defenderNullifier: 'anti_magia' });
    return res.result || res;
  })()`);
  assert.ok(r.physicalDamageApplied >= 4);
  assert.equal(r.physicalDamagePreserved, true);
  assert.equal(r.powerInteraction, null);
});

t('PWR-11: balanceamento — por estágio, nenhum sistema passa 1,6x outro e os golpes para derrubar ficam na faixa', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    const target = POWER_TUNING.balanceTargets.referenceTarget;
    const rows = [];
    POWER_SYSTEMS_12.forEach(sys => {
      [1, 2, 3, 4, 5].forEach(stage => {
        pe.setupPowerSheet({ affinityId: sys.id });
        const ps = state.captainCanon.powerSheet;
        ps.mastery[sys.id] = POWER_STAGES[stage - 1].xp;
        ps.energy[sys.id] = 999;
        const atk = pe.combatTechniques().filter(t => t.power > 0 && t.kind === 'ataque').sort((a, b) => b.power - a.power)[0];
        state.enginesV6.combat.actorVitals = {};
        state.enginesV6.combat.playerFatigue = 0;
        state.injuries = [];
        const res = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: target, powerTechniqueId: atk ? atk.id : undefined, defenderNature: 'FISICO' }); // alvo neutro: mede a força, não a vantagem de natureza
        const rec = res.result || res;
        rows.push({ sys: sys.id, stage, tech: atk ? atk.id : null, total: rec.totalDamage, hp: rec.defenderMaxHp });
      });
    });
    return { rows, targets: POWER_TUNING.balanceTargets };
  })()`);
  const problems = [];
  for (let stage = 1; stage <= 5; stage++) {
    const rows = r.rows.filter(x => x.stage === stage);
    const totals = rows.map(x => x.total);
    const min = Math.min(...totals), max = Math.max(...totals);
    const [lo, hi] = r.targets.hitsToKill[stage];
    console.log(`  estágio ${stage}: dano ${min}–${max}, golpes ${Math.ceil(rows[0].hp / max)}–${Math.ceil(rows[0].hp / min)}`);
    if (rows.some(x => !x.tech)) problems.push(`estágio ${stage}: sistema sem técnica de ataque`);
    if (max / min > r.targets.maxSpreadPerStage) problems.push(`estágio ${stage}: ${max}/${min} passa ${r.targets.maxSpreadPerStage}`);
    rows.forEach(x => {
      const hits = Math.ceil(x.hp / Math.max(1, x.total));
      if (hits < lo || hits > hi) problems.push(`${x.sys} estágio ${stage}: ${hits} golpes fora de [${lo}, ${hi}]`);
    });
    if (stage > 1) {
      const prev = r.rows.filter(x => x.stage === stage - 1);
      rows.forEach(x => {
        const p = prev.find(y => y.sys === x.sys);
        if (x.total < p.total) problems.push(`${x.sys}: estágio ${stage} causa menos que o ${stage - 1}`);
      });
    }
  }
  assert.deepEqual(problems, [], problems.join('; '));
});

t('PWR-12: integração — Autoridade de Regras valida POWER_USE, narrador recebe resumo em texto, aba de poderes lista as 12 afinidades', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE, auth = window.UVP_RULES_AUTHORITY;
    pe.setupPowerSheet({ affinityId: 'ki' });
    const stageBlocked = auth.validateAction('Usar técnica', { actionType: 'POWER_USE', techniqueId: 'KIX-08' });
    const notOwned = auth.validateAction('Usar técnica', { actionType: 'POWER_USE', techniqueId: 'HAK-02' });
    const allowed = auth.validateAction('Usar técnica', { actionType: 'POWER_USE', techniqueId: 'KIX-01' });
    const ctx = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(state);
    const prov = window.UVP_POWER_REGISTRY.listProviders().find(p => p.id === 'power_systems_12');
    return {
      stageBlocked: { allowed: stageBlocked.allowed, rule: stageBlocked.blockedByRule },
      notOwned: { allowed: notOwned.allowed, rule: notOwned.blockedByRule },
      allowed: allowed.allowed,
      powers: ctx.captain.powers,
      provCount: prov ? prov.count : 0,
      ruleRows: pe.describeInteractionRules().rows.length
    };
  })()`);
  assert.deepEqual(r.stageBlocked, { allowed: false, rule: 'POWER-STAGE' });
  assert.deepEqual(r.notOwned, { allowed: false, rule: 'POWER-NOT-OWNED' });
  assert.equal(r.allowed, true);
  assert.equal(r.powers.length, 1);
  assert.match(r.powers[0], /Energia Vital \(Dragon Ball, estágio Desperto\)/);
  assert.ok(r.provCount >= 100, 'provedor power_systems_12 lista as técnicas dos 12 sistemas e da fruta');
  assert.equal(r.ruleRows, 15, "12 afinidades + 3 tipos de fruta em quem afeta quem");
});

console.log(`\nSISTEMAS DE PODER: ${passed}/${total} aprovados.`);
if (passed !== total) process.exit(1);
