import test from 'node:test';
import assert from 'node:assert/strict';

import { Mulberry32 } from '../prng';
import { UtilityAI, applyResponseCurve, type PersonalityProfile, type UtilityContext } from '../utilityAI';
import {
  MAX_ADAPTATION_REDUCTION,
  MIN_RESIDUAL_DAMAGE_MULT,
  NemesisEngine,
} from '../nemesisEngine';
import { WorldClock } from '../worldClock';

test('UtilityAI: curvas de resposta, impacto da personalidade e determinismo', () => {
  assert.equal(applyResponseCurve(0.5, 'linear'), 0.5);
  assert.equal(applyResponseCurve(0.5, 'quadratic'), 0.25);
  assert.equal(applyResponseCurve(0.2, 'inverse'), 0.8);
  assert.ok(applyResponseCurve(0.8, 'logistic') > 0.9);

  const ai = new UtilityAI();
  const baseCtx: UtilityContext = {
    actorId: 'NPC-001',
    factionId: 'FAC-1',
    turn: 12,
    healthRatio: 0.2,
    resourceRatio: 0.4,
    threatLevel: 0.9,
    grievanceLevel: 0.2,
    opportunityLevel: 0.3,
    allySupport: 0.2,
    knowsTargetWeakness: false,
  };
  const cautious: PersonalityProfile = {
    ambition: 0.2,
    caution: 0.95,
    loyalty: 0.6,
    vengeance: 0.1,
    greed: 0.2,
  };
  const decisionCautious = ai.decide(baseCtx, cautious, new Mulberry32(101), 0);
  assert.equal(decisionCautious.chosen.action.intent, 'retreat');

  const aggressiveCtx: UtilityContext = {
    ...baseCtx,
    healthRatio: 0.95,
    threatLevel: 0.2,
    grievanceLevel: 0.95,
    opportunityLevel: 0.8,
    knowsTargetWeakness: true,
  };
  const vengeful: PersonalityProfile = {
    ambition: 0.8,
    caution: 0.05,
    loyalty: 0.3,
    vengeance: 0.95,
    greed: 0.4,
  };
  const decisionA = ai.decide(aggressiveCtx, vengeful, new Mulberry32(555), 0.1);
  const decisionB = ai.decide(aggressiveCtx, vengeful, new Mulberry32(555), 0.1);
  assert.equal(decisionA.chosen.action.id, decisionB.chosen.action.id);
  assert.ok(
    decisionA.chosen.action.intent === 'attack' || decisionA.chosen.action.intent === 'ambush',
  );
});

test('NemesisEngine: adaptações sempre parciais (nunca anulação absoluta) e vazio de poder', () => {
  const rng = new Mulberry32(3030);
  const engine = new NemesisEngine();

  engine.registerNemesis({
    id: 'NEM-001',
    name: 'Krag Ferreiro',
    factionId: 'FAC-FERRO',
    locationId: 'LOC-001',
    rank: 'C',
    primarySystem: 'ferro_negro',
    status: 'active',
    vendetta: 40,
    lastSeenTurn: 5,
  });

  // Simula 15 encontros sobrevividos contra o mesmo poder (`energia_amaldicoada`):
  // a adaptação jamais pode ultrapassar MAX_ADAPTATION_REDUCTION (0.45) nem zerar dano!
  for (let i = 1; i <= 15; i += 1) {
    const res = engine.recordEncounter({
      nemesisId: 'NEM-001',
      turn: 5 + i,
      locationId: 'LOC-001',
      playerPowerUsed: 'energia_amaldicoada',
      outcome: 'nemesis_escaped',
      scarNote: i === 1 ? 'Queimadura no antebraço esquerdo' : undefined,
    });
    assert.ok(res.adaptationGained !== undefined);
    assert.ok((res.adaptationGained?.damageReduction ?? 1) <= MAX_ADAPTATION_REDUCTION);
    assert.ok((res.adaptationGained?.residualDamageMult ?? 0) >= MIN_RESIDUAL_DAMAGE_MULT);
  }

  const mult = engine.getEffectiveDamageMultiplier('NEM-001', 'energia_amaldicoada');
  assert.equal(mult, MIN_RESIDUAL_DAMAGE_MULT);
  assert.ok(mult > 0.5);
  assert.equal(engine.getEffectiveDamageMultiplier('NEM-001', 'haki'), 1);

  // Queda do Nêmesis abre um vazio de poder na facção/local
  const defeat = engine.recordEncounter({
    nemesisId: 'NEM-001',
    turn: 30,
    locationId: 'LOC-001',
    playerPowerUsed: 'haki',
    outcome: 'nemesis_killed',
    causeEventId: 'EVT-000030',
  });
  assert.equal(defeat.nemesis.status, 'dead');
  assert.ok(defeat.vacuumOpened !== undefined);
  assert.equal(engine.getOpenVacuums().length, 1);

  // Resolução do vazio promove um sucessor determinístico
  const vacuumId = defeat.vacuumOpened?.id ?? '';
  const { vacuum, successor } = engine.resolvePowerVacuum(vacuumId, 35, rng);
  assert.equal(vacuum.resolved, true);
  assert.equal(vacuum.successorId, successor.id);
  assert.equal(successor.factionId, 'FAC-FERRO');
  assert.equal(engine.getOpenVacuums().length, 0);
  assert.equal(engine.getActiveNemeses().length, 1);

  // Snapshot roundtrip
  const restored = NemesisEngine.fromSnapshot(engine.toSnapshot());
  assert.equal(restored.getNemesis(successor.id)?.name, successor.name);
  assert.equal(restored.getEffectiveDamageMultiplier('NEM-001', 'energia_amaldicoada'), MIN_RESIDUAL_DAMAGE_MULT);
});

test('WorldClock: LOD narrativo (high/medium/low) e orçamento estrito < 5 ms por turno', () => {
  const rng = new Mulberry32(8080);
  const clock = new WorldClock();

  clock.registerFaction({
    factionId: 'FAC-EAST',
    name: 'Patrulha de Santa Irene',
    region: 'east_blue',
    homeLocationId: 'LOC-001',
    strength: 50,
    tension: 40,
    projectName: 'reforçar o bloqueio da barra',
    projectProgress: 0,
  });
  clock.registerFaction({
    factionId: 'FAC-GL',
    name: 'Companhia da Grande Linha',
    region: 'grand_line',
    homeLocationId: 'LOC-101',
    strength: 70,
    tension: 55,
    projectName: 'cobrar taxa extra nos estaleiros',
    projectProgress: 0,
  });
  clock.registerFaction({
    factionId: 'FAC-NW',
    name: 'Frota do Novo Mundo',
    region: 'new_world',
    homeLocationId: 'LOC-201',
    strength: 85,
    tension: 65,
    projectName: 'apertar a patrulha noturna no cais',
    projectProgress: 0,
  });

  // Turno 1: apenas FAC-EAST (high) simula
  const tick1 = clock.tick(1, 'east_blue', ['grand_line'], rng);
  assert.equal(tick1.lodByFaction['FAC-EAST'], 'high');
  assert.equal(tick1.lodByFaction['FAC-GL'], 'medium');
  assert.equal(tick1.lodByFaction['FAC-NW'], 'low');
  assert.deepEqual(tick1.simulatedFactions, ['FAC-EAST']);

  // Turno 3: high + medium simulam, low ainda não
  clock.tick(2, 'east_blue', ['grand_line'], rng);
  const tick3 = clock.tick(3, 'east_blue', ['grand_line'], rng);
  assert.ok(tick3.simulatedFactions.includes('FAC-EAST'));
  assert.ok(tick3.simulatedFactions.includes('FAC-GL'));
  assert.equal(tick3.simulatedFactions.includes('FAC-NW'), false);

  // Benchmark de 200 ticks: média estritamente < 5 ms por tick
  const t0 = performance.now();
  let totalMilestones = 0;
  for (let turn = 4; turn <= 203; turn += 1) {
    const res = clock.tick(turn, 'east_blue', ['grand_line'], rng);
    totalMilestones += res.milestones.length;
  }
  const elapsedMs = performance.now() - t0;
  const avgMs = elapsedMs / 200;
  assert.ok(avgMs < 5, `Esperado < 5 ms/turno, obtido ${avgMs.toFixed(4)} ms`);
  assert.ok(totalMilestones > 0, 'Facções em background devem concluir projetos');

  // Snapshot roundtrip
  const restored = WorldClock.fromSnapshot(clock.toSnapshot());
  assert.equal(restored.turn, 203);
  assert.equal(restored.getAllFactions().length, 3);
});
