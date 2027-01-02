import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AKUMA_NO_MI_LAYER_ID,
  BrainPersistence,
  ConstraintGuard,
  InMemoryStorageAdapter,
  NarrativeBrainFacade,
  POWER_SYSTEM_IDS,
  adaptLegacyStateToBrainInput,
  canonicalStringify,
  computeChecksum,
  type SeaRoute,
  type TurnStepInput,
  type WorldCatalog,
} from '../index';

const SIM_CATALOG: WorldCatalog = {
  entities: {
    'CAP-001': {
      id: 'CAP-001',
      name: 'Jhon',
      rank: 'C',
      factionId: 'FAC-BANDO',
      power: {
        primarySystem: 'haki',
        stage: 2,
        akumaNoMi: {
          layerId: AKUMA_NO_MI_LAYER_ID,
          fruitName: 'Fruta da Brasa',
          category: 'Logia',
          rank: 'B',
          stage: 2,
          element: 'fogo',
        },
      },
    },
    'NPC-TRAIDOR': {
      id: 'NPC-TRAIDOR',
      name: 'Vasco do Trapiche',
      rank: 'C',
      factionId: 'FAC-PATRULHA',
      power: { primarySystem: 'arsenal_vigilante', stage: 2 },
    },
    'NPC-MARA': {
      id: 'NPC-MARA',
      name: 'Mara',
      rank: 'D',
      factionId: 'FAC-BANDO',
      power: { primarySystem: 'alquimia', stage: 2 },
    },
    'NPC-DISTANTE': {
      id: 'NPC-DISTANTE',
      name: 'Rute',
      rank: 'B',
      factionId: 'FAC-GL',
      power: { primarySystem: 'reiatsu', stage: 3 },
    },
  },
  locations: {
    'LOC-001': {
      id: 'LOC-001',
      name: 'Porto de Santa Irene',
      region: 'east_blue',
      rankFloor: 'E',
      rankCeiling: 'C',
    },
    'LOC-002': {
      id: 'LOC-002',
      name: 'Enseada do Sal',
      region: 'east_blue',
      rankFloor: 'E',
      rankCeiling: 'B',
    },
    'LOC-101': {
      id: 'LOC-101',
      name: 'Cais da Bússola Torta',
      region: 'grand_line',
      rankFloor: 'C',
      rankCeiling: 'A',
    },
  },
  factions: {
    'FAC-BANDO': { id: 'FAC-BANDO', name: 'Bando do Convés', region: 'east_blue' },
    'FAC-PATRULHA': { id: 'FAC-PATRULHA', name: 'Patrulha de Santa Irene', region: 'east_blue' },
    'FAC-GL': { id: 'FAC-GL', name: 'Companhia da Grande Linha', region: 'grand_line' },
  },
};

const SIM_ROUTES: readonly SeaRoute[] = Object.freeze([
  { from: 'LOC-001', to: 'LOC-002', routeType: 'direta', travelTurns: 2, reliability: 0.9 },
  { from: 'LOC-002', to: 'LOC-001', routeType: 'direta', travelTurns: 2, reliability: 0.9 },
  { from: 'LOC-002', to: 'LOC-101', routeType: 'tempestade', travelTurns: 4, reliability: 0.65 },
  { from: 'LOC-101', to: 'LOC-002', routeType: 'tempestade', travelTurns: 4, reliability: 0.65 },
]);

function createSeededBrain(seed: number | string, persistence?: BrainPersistence): NarrativeBrainFacade {
  const brain = new NarrativeBrainFacade({
    seed,
    catalog: SIM_CATALOG,
    routes: SIM_ROUTES,
    persistence,
  });

  brain.worldClock.registerFaction({
    factionId: 'FAC-PATRULHA',
    name: 'Patrulha de Santa Irene',
    region: 'east_blue',
    homeLocationId: 'LOC-001',
    strength: 52,
    tension: 44,
    projectName: 'reforçar o bloqueio da barra',
    projectProgress: 10,
  });
  brain.worldClock.registerFaction({
    factionId: 'FAC-GL',
    name: 'Companhia da Grande Linha',
    region: 'grand_line',
    homeLocationId: 'LOC-101',
    strength: 70,
    tension: 50,
    projectName: 'cobrar taxa extra nos estaleiros',
    projectProgress: 20,
  });

  brain.nemesisEngine.registerNemesis({
    id: 'NPC-TRAIDOR',
    name: 'Vasco do Trapiche',
    factionId: 'FAC-PATRULHA',
    locationId: 'LOC-001',
    rank: 'C',
    primarySystem: 'arsenal_vigilante',
    status: 'active',
    vendetta: 35,
    lastSeenTurn: 0,
  });

  return brain;
}

function makeTurnInput(turn: number): TurnStepInput {
  const inGrandLine = turn % 30 >= 20;
  return {
    captainId: 'CAP-001',
    locationId: inGrandLine ? 'LOC-101' : turn % 2 === 0 ? 'LOC-001' : 'LOC-002',
    locationName: inGrandLine ? 'Cais da Bússola Torta' : 'Porto de Santa Irene',
    region: inGrandLine ? 'grand_line' : 'east_blue',
    nearbyRegions: inGrandLine ? ['east_blue', 'new_world'] : ['grand_line'],
    entityLocations: {
      'CAP-001': inGrandLine ? 'LOC-101' : 'LOC-001',
      'NPC-MARA': 'LOC-001',
      'NPC-TRAIDOR': 'LOC-002',
      'NPC-DISTANTE': 'LOC-101',
    },
    captainPowerSystems: ['haki', AKUMA_NO_MI_LAYER_ID],
    crewFatigue: 20 + (turn % 55),
    factionTension: 35 + (turn % 45),
  };
}

test('Adapter & ConstraintGuard: 12 IDs reais, camada akuma_no_mi e bloqueio de violações', () => {
  const adapted = adaptLegacyStateToBrainInput({
    turn: 12,
    captainId: 'CAP-001',
    locationId: 'LOC-001',
    locationName: 'Porto de Santa Irene',
    region: 'Mar do Leste',
    powerSheet: {
      affinityId: 'energia_amaldicoada',
      stage: 3,
      secondarySystem: 'respiracao',
      secondaryStage: 2,
      fruit: { name: 'Fruta da Brasa', type: 'Logia', rank: 'B', stage: 2 },
    },
  });

  assert.equal(adapted.region, 'east_blue');
  assert.equal(adapted.captainPower.primarySystem, 'energia_amaldicoada');
  assert.equal(adapted.captainPower.secondarySystem, 'respiracao');
  assert.equal(adapted.captainPower.akumaNoMi?.layerId, AKUMA_NO_MI_LAYER_ID);
  assert.equal(POWER_SYSTEM_IDS.includes(adapted.captainPower.primarySystem), true);

  const guard = new ConstraintGuard();
  const dirty = 'No multiverso em 1522 CM, o ataque épico tirou 50% de HP no rank S.';
  const audit = guard.auditProse(dirty, 'paragraph');
  assert.equal(audit.ok, false);
  const codes = new Set(audit.violations.map((v) => v.code));
  assert.ok(codes.has('FORBIDDEN_WORLD_TERM'));
  assert.ok(codes.has('FORBIDDEN_NUMERIC_YEAR'));
  assert.ok(codes.has('FORBIDDEN_CLICHE_ADJECTIVE'));
  assert.ok(codes.has('FORBIDDEN_SYSTEM_TERM'));

  const clean = guard.sanitizeProse(dirty);
  assert.equal(guard.auditProse(clean, 'paragraph').ok, true);
});

test('OBRIGATÓRIO 1: Memória turno 42 → 442 em 2 saltos intacta após 400 turnos', () => {
  const brain = createSeededBrain('memoria-42-442');

  for (let t = 1; t < 42; t += 1) {
    brain.stepTurn(makeTurnInput(t));
  }

  // Turno 42: evento marcante de traição + fio aberto
  const ev42 = brain.recordEvent({
    turn: 42,
    category: 'betrayal',
    locationId: 'LOC-001',
    actorIds: ['NPC-TRAIDOR'],
    targetIds: ['CAP-001'],
    witnessIds: ['NPC-MARA'],
    factionIds: ['FAC-PATRULHA'],
    powerSystems: ['arsenal_vigilante'],
    tags: ['chave-do-cais'],
    intensity: 88,
    summary: 'Vasco entregou a rota secreta do cais à patrulha.',
  });
  const thread42 = brain.openThread({
    title: 'Traição no cais de Santa Irene',
    kind: 'vendetta',
    openedAtTurn: 42,
    urgency: 70,
    stakes: 'A patrulha sabe onde o barco ancora na maré baixa.',
    entityIds: ['CAP-001', 'NPC-TRAIDOR'],
    locationIds: ['LOC-001'],
    sourceEventIds: [ev42.id],
  });

  // Executa 400 turnos contínuos até o turno 442
  for (let t = 42; t <= 442; t += 1) {
    brain.stepTurn(makeTurnInput(t));
  }

  assert.equal(brain.turn, 442);

  // Recuperação em 2 saltos no turno 442: CAP-001 -> ev42 -> NPC-TRAIDOR e CAP-001 -> ev42 -> LOC-001
  const pathsToTraitor = brain.queryMemoryTwoHops('CAP-001', 'NPC-TRAIDOR');
  assert.ok(
    pathsToTraitor.some((p) => p.hops === 2 && p.eventIds.includes(ev42.id) && p.earliestTurn === 42),
    'Memória de 2 saltos do turno 42 para NPC-TRAIDOR deve permanecer intacta no turno 442',
  );

  const pathsToPort = brain.queryMemoryTwoHops('CAP-001', 'LOC-001');
  assert.ok(
    pathsToPort.some((p) => p.hops === 2 && p.eventIds.includes(ev42.id) && p.earliestTurn === 42),
    'Memória de 2 saltos do turno 42 para LOC-001 deve permanecer intacta no turno 442',
  );

  // Fio aberto no turno 42 nunca caducou após 400 turnos
  const stillOpen = brain.threadTracker.getThread(thread42.id);
  assert.ok(stillOpen !== undefined);
  assert.notEqual(stillOpen?.status, 'resolved');
});

test('OBRIGATÓRIO 2 & 3: 1.000 turnos headless sem crash, sem corrupção, sem repetição consecutiva e média < 5 ms/turno', async () => {
  const memory = new InMemoryStorageAdapter();
  const persistence = new BrainPersistence({ adapter: memory });
  const brain = createSeededBrain('sim-1000-turnos', persistence);

  let prevBeat: string | null = null;
  let prevStoryletId: string | null = null;
  let prevParagraph: string | null = null;

  const t0 = performance.now();
  for (let t = 1; t <= 1000; t += 1) {
    const out = brain.stepTurn(makeTurnInput(t));

    assert.equal(out.turn, t);
    assert.equal(out.guardAudit.ok, true, `Violação de voz no turno ${t}: ${JSON.stringify(out.guardAudit.violations)}`);
    assert.notEqual(out.beat, prevBeat, `Beat repetido consecutivamente no turno ${t}`);
    assert.notEqual(
      out.storyletSelection.storylet.id,
      prevStoryletId,
      `Storylet repetido consecutivamente no turno ${t}`,
    );
    assert.notEqual(
      out.prose.paragraph,
      prevParagraph,
      `Parágrafo repetido consecutivamente no turno ${t}`,
    );

    prevBeat = out.beat;
    prevStoryletId = out.storyletSelection.storylet.id;
    prevParagraph = out.prose.paragraph;
  }
  const totalMs = performance.now() - t0;
  const avgMs = totalMs / 1000;

  // Critério obrigatório 3: média estritamente < 5 ms por turno
  assert.ok(avgMs < 5, `Média excedeu 5 ms/turno: ${avgMs.toFixed(4)} ms`);

  // Verifica integridade pós-save/load sem corrupção no turno 1000
  const env = await brain.save('slot-1000');
  const loaded = await NarrativeBrainFacade.load('slot-1000', persistence, {
    catalog: SIM_CATALOG,
    routes: SIM_ROUTES,
  });
  assert.equal(loaded.result.ok, true);
  assert.equal(loaded.result.envelope?.checksum, env.checksum);
  assert.equal(loaded.facade?.turn, 1000);
  assert.equal(loaded.facade?.eventStore.size, brain.eventStore.size);
});

test('OBRIGATÓRIO 4: Replay determinístico bit a bit pós-save/restore (500 → 600)', async () => {
  const memory = new InMemoryStorageAdapter();
  const persistence = new BrainPersistence({ adapter: memory });
  const original = createSeededBrain('replay-500-600', persistence);

  // Roda até o turno 500
  for (let t = 1; t <= 500; t += 1) {
    original.stepTurn(makeTurnInput(t));
  }
  assert.equal(original.turn, 500);

  // Salva snapshot oficial no turno 500
  const saved500 = await original.save('checkpoint-500');
  assert.equal(saved500.savedAtTurn, 500);

  // Continua no ramo original de 501 a 600
  const originalOutputs: string[] = [];
  for (let t = 501; t <= 600; t += 1) {
    const out = original.stepTurn(makeTurnInput(t));
    originalOutputs.push(
      canonicalStringify({
        turn: out.turn,
        beat: out.beat,
        storyletId: out.storyletSelection.storylet.id,
        paragraph: out.prose.paragraph,
        worldHook: out.prose.worldHook,
        eventId: out.turnEvent.id,
        milestones: out.worldClockMilestones,
      }),
    );
  }
  const originalFinalHash = computeChecksum(canonicalStringify(original.exportSnapshot()));

  // Restaura uma instância completamente nova a partir do save do turno 500
  const { result, facade: restored } = await NarrativeBrainFacade.load(
    'checkpoint-500',
    persistence,
    {
      catalog: SIM_CATALOG,
      routes: SIM_ROUTES,
    },
  );
  assert.equal(result.ok, true);
  assert.ok(restored !== undefined);
  assert.equal(restored.turn, 500);

  // Roda o ramo restaurado de 501 a 600
  const restoredOutputs: string[] = [];
  for (let t = 501; t <= 600; t += 1) {
    const out = restored.stepTurn(makeTurnInput(t));
    restoredOutputs.push(
      canonicalStringify({
        turn: out.turn,
        beat: out.beat,
        storyletId: out.storyletSelection.storylet.id,
        paragraph: out.prose.paragraph,
        worldHook: out.prose.worldHook,
        eventId: out.turnEvent.id,
        milestones: out.worldClockMilestones,
      }),
    );
  }
  const restoredFinalHash = computeChecksum(canonicalStringify(restored.exportSnapshot()));

  // Igualdade bit a bit em todos os 100 turnos e no snapshot final do turno 600
  assert.deepEqual(restoredOutputs, originalOutputs);
  assert.equal(restoredFinalHash, originalFinalHash);
});
