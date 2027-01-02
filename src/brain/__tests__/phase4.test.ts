import test from 'node:test';
import assert from 'node:assert/strict';

import { POWER_SYSTEM_IDS, RANKS, type ForgedWeaponProfile } from '../types';
import { Mulberry32 } from '../prng';
import {
  POWER_SYSTEM_META,
  evaluateElementEdge,
  evaluatePowerClash,
  evaluateWeaponMultiplier,
} from '../powerSynergy';
import { NarrativeDirector } from '../director';
import { StoryletEngine } from '../storyletEngine';
import { STORYLET_CATALOG } from '../storyletCatalog';

test('PowerSynergy: cobre os 12 IDs reais, leis do universo e armas forjadas E..SSS', () => {
  // Todos os 12 IDs reais presentes no catálogo de metadados
  assert.equal(Object.keys(POWER_SYSTEM_META).length, 12);
  for (const id of POWER_SYSTEM_IDS) {
    assert.equal(POWER_SYSTEM_META[id].id, id);
    assert.ok(POWER_SYSTEM_META[id].sensorySignature.length > 10);
  }

  // Kairouseki afeta akuma_no_mi, mas NUNCA anula haki/chakra/nen
  const akumaSuppressed = evaluatePowerClash({
    attackerSystem: 'akuma_no_mi',
    attackerStage: 3,
    attackerAkumaCategory: 'Logia',
    defenderSystem: 'haki',
    activeNullifiers: ['kairouseki'],
  });
  assert.equal(akumaSuppressed.suppressedByNullifier, 'kairouseki');
  assert.ok(akumaSuppressed.damageMult < 0.25);

  const hakiUnaffected = evaluatePowerClash({
    attackerSystem: 'haki',
    attackerStage: 3,
    defenderSystem: 'mana',
    activeNullifiers: ['kairouseki'],
  });
  assert.equal(hakiUnaffected.suppressedByNullifier, undefined);
  assert.equal(hakiUnaffected.damageMult, 1);

  // Selo shinobi contém chakra e maldição, não anula ferro_negro
  const ferroVsSelo = evaluatePowerClash({
    attackerSystem: 'ferro_negro',
    attackerStage: 2,
    defenderSystem: 'chakra',
    activeNullifiers: ['selo_shinobi'],
  });
  assert.equal(ferroVsSelo.suppressedByNullifier, undefined);

  // Corpo maldito + Respiração + Forja Solar -> bônus alto
  const solarBlade: ForgedWeaponProfile = {
    id: 'WPN-SOL-01',
    name: 'Lâmina da Serra Clara',
    rank: 'A',
    systemAffinity: 'respiracao',
    specialRules: ['forja_solar'],
    deeds: 6,
    named: true,
  };
  const vsCursed = evaluatePowerClash({
    attackerSystem: 'respiracao',
    attackerStage: 3,
    defenderSystem: 'energia_amaldicoada',
    defenderBody: 'maldito',
    weapon: solarBlade,
  });
  assert.equal(vsCursed.touchedSpecialBody, true);
  assert.ok(vsCursed.damageMult > 3);

  // Escala monotônica de armas forjadas E..SSS
  let prevMult = 0;
  for (const rank of RANKS) {
    const evalWpn = evaluateWeaponMultiplier(
      {
        id: `WPN-${rank}`,
        name: `Aço ${rank}`,
        rank,
        specialRules: [],
        deeds: 0,
        named: false,
      },
      'haki',
    );
    assert.ok(evalWpn.mult > prevMult, `Rank ${rank} deve superar rank anterior`);
    prevMult = evalWpn.mult;
  }

  // Tabela elemental nunca zera
  assert.equal(evaluateElementEdge('agua', 'fogo'), 1.25);
  assert.equal(evaluateElementEdge('fogo', 'agua'), 0.75);
});

test('NarrativeDirector: usa os 4 beats reais sem repetição consecutiva e serializa estado', () => {
  const rng = new Mulberry32(4040);
  const director = new NarrativeDirector();

  let prevBeat: string | undefined;
  const seenBeats = new Set<string>();
  for (let turn = 1; turn <= 40; turn += 1) {
    const decision = director.decideBeat(
      {
        turn,
        activeThreadCount: turn % 4 === 0 ? 2 : 1,
        maxThreadUrgency: 50,
        openVacuumCount: turn % 7 === 0 ? 1 : 0,
        nearbyNemesisCount: turn % 5 === 0 ? 1 : 0,
        factionTension: 45 + (turn % 30),
        crewFatigue: 30 + (turn % 40),
      },
      rng,
    );
    assert.notEqual(decision.beat, prevBeat, `Beat repetiu consecutivamente no turno ${turn}`);
    prevBeat = decision.beat;
    seenBeats.add(decision.beat);
  }
  assert.equal(seenBeats.size, 4, 'Todos os 4 beats devem aparecer em 40 turnos');

  const restored = NarrativeDirector.fromSnapshot(director.toSnapshot());
  assert.equal(restored.lastBeat, director.lastBeat);
  assert.equal(restored.currentTension, director.currentTension);
});

test('StoryletEngine + STORYLET_CATALOG: >= 12 storylets, zero repetição consecutiva e snapshot', () => {
  assert.ok(STORYLET_CATALOG.length >= 12, `Esperado >= 12 storylets, obtido ${STORYLET_CATALOG.length}`);
  const ids = new Set(STORYLET_CATALOG.map((s) => s.id));
  assert.equal(ids.size, STORYLET_CATALOG.length, 'IDs de storylets devem ser únicos');

  const rng = new Mulberry32(7777);
  const director = new NarrativeDirector();
  const engine = new StoryletEngine(STORYLET_CATALOG);

  let prevId: string | null = null;
  const triggered = new Set<string>();

  for (let turn = 1; turn <= 120; turn += 1) {
    const beatDecision = director.decideBeat(
      {
        turn,
        activeThreadCount: 1,
        maxThreadUrgency: 60,
        openVacuumCount: turn % 9 === 0 ? 1 : 0,
        nearbyNemesisCount: turn % 6 === 0 ? 1 : 0,
        factionTension: 55,
        crewFatigue: 35,
      },
      rng,
    );

    const sel = engine.selectNext(
      {
        turn,
        beat: beatDecision.beat,
        region: 'east_blue',
        tension: beatDecision.tension,
        activeThreadCount: 1,
        openVacuumCount: turn % 9 === 0 ? 1 : 0,
        nearbyNemesisCount: turn % 6 === 0 ? 1 : 0,
        captainPowerSystems: ['haki', 'akuma_no_mi'],
      },
      rng,
    );

    assert.notEqual(sel.storylet.id, prevId, `Storylet repetiu no turno ${turn}`);
    prevId = sel.storylet.id;
    triggered.add(sel.storylet.id);
  }

  assert.ok(triggered.size >= 10, `Esperado variedade ampla, disparou ${triggered.size}`);

  const restored = StoryletEngine.fromSnapshot(STORYLET_CATALOG, engine.toSnapshot());
  assert.equal(restored.previousStoryletId, engine.previousStoryletId);
});
