import test from 'node:test';
import assert from 'node:assert/strict';

import { EventStore } from '../eventStore';
import { Mulberry32 } from '../prng';
import { FactGraph } from '../factGraph';
import { ThreadTracker } from '../threadTracker';
import { RumorEngine } from '../rumorEngine';

test('FactGraph: consultas de 1 e 2 saltos recuperam memória do turno 42 no turno 442', () => {
  const store = new EventStore();
  const graph = new FactGraph();

  const ev42 = store.append({
    turn: 42,
    category: 'betrayal',
    locationId: 'LOC-001',
    actorIds: ['NPC-TRAIDOR'],
    targetIds: ['CAP-001'],
    witnessIds: ['NPC-MARA'],
    factionIds: ['FAC-CORSA'],
    tags: ['carga-roubada'],
    intensity: 85,
    summary: 'O imediato entregou o mapa do cais à patrulha.',
  });
  graph.ingestEvent(ev42);

  // 400 turnos depois, no turno 442, outro evento ocorre no mesmo porto
  for (let t = 43; t < 442; t += 1) {
    if (t % 50 === 0) {
      const filler = store.append({
        turn: t,
        category: 'voyage',
        locationId: 'LOC-009',
        actorIds: ['CAP-001'],
        intensity: 15,
        summary: `Travessia de rotina no turno ${t}.`,
      });
      graph.ingestEvent(filler);
    }
  }

  // 1 salto: CAP-001 -> ev42
  const oneHop = graph.queryOneHop('CAP-001', { maxTurn: 50 });
  assert.ok(oneHop.some((e) => e.eventId === ev42.id));

  // 2 saltos: CAP-001 -> ev42 -> LOC-001 (memória de longo prazo intacta no turno 442)
  const paths = graph.findPaths('CAP-001', 'LOC-001', 2);
  assert.ok(paths.length >= 1);
  assert.ok(paths.some((p) => p.hops === 2 && p.eventIds.includes(ev42.id) && p.earliestTurn === 42));

  // 2 saltos entre testemunha e facção envolvida
  const witnessToFaction = graph.findPaths('NPC-MARA', 'FAC-CORSA', 2);
  assert.ok(witnessToFaction.some((p) => p.hops === 2 && p.via === ev42.id));

  // Snapshot roundtrip preserva consultas
  const restored = FactGraph.fromSnapshot(graph.toSnapshot());
  const restoredPaths = restored.findPaths('CAP-001', 'LOC-001', 2);
  assert.equal(restoredPaths.length, paths.length);
});

test('ThreadTracker: fios abertos nunca caducam mesmo após 500 turnos e reemergem com eventos', () => {
  const store = new EventStore();
  const tracker = new ThreadTracker();

  const ev10 = store.append({
    turn: 10,
    category: 'betrayal',
    locationId: 'LOC-001',
    actorIds: ['NPC-RIVAL'],
    targetIds: ['CAP-001'],
    intensity: 75,
    summary: 'Roubo do caderno de rotas.',
  });

  const thread = tracker.openThread({
    title: 'Dívida do caderno de rotas',
    kind: 'vendetta',
    openedAtTurn: 10,
    urgency: 55,
    stakes: 'O rival conhece o esconderijo da enseada.',
    entityIds: ['CAP-001', 'NPC-RIVAL'],
    locationIds: ['LOC-001'],
    sourceEventIds: [ev10.id],
  });

  // Avança 500 turnos sem atualizar o fio: ele entra em dormência, mas NUNCA caduca
  const transitioned = tracker.advanceTurn(510, 25);
  assert.equal(transitioned.length, 1);
  assert.equal(transitioned[0]?.status, 'dormant');
  assert.equal(tracker.getActiveThreads().length, 1);
  assert.equal(tracker.getThread(thread.id)?.openedAtTurn, 10);

  // Um novo evento envolvendo o rival no turno 512 reacende o fio dormente
  const ev512 = store.append({
    turn: 512,
    category: 'discovery',
    locationId: 'LOC-004',
    actorIds: ['NPC-RIVAL'],
    intensity: 60,
    summary: 'Sinal do rival avistado no estaleiro.',
  });
  const touched = tracker.observeEvent(ev512);
  assert.equal(touched.length, 1);
  assert.equal(touched[0]?.status, 'escalating');
  assert.ok(touched[0]?.sourceEventIds.includes(ev10.id));
  assert.ok(touched[0]?.sourceEventIds.includes(ev512.id));

  // Snapshot roundtrip e resolução explícita
  const restored = ThreadTracker.fromSnapshot(tracker.toSnapshot());
  assert.equal(restored.getActiveThreads().length, 1);
  const resolved = restored.resolveThread(thread.id, 520, 'Caderno recuperado no convés.');
  assert.equal(resolved.status, 'resolved');
  assert.equal(restored.getActiveThreads().length, 0);
});

test('RumorEngine: rotas marítimas, distorção progressiva e anti-onisciência doesEntityKnowEvent', () => {
  const rng = new Mulberry32(9911);
  const store = new EventStore();
  const rumors = new RumorEngine();

  // LOC-A --(direta, 2 turnos)--> LOC-B --(tempestade, 3 turnos)--> LOC-C
  rumors.addBidirectionalRoute('LOC-A', 'LOC-B', 'direta', 2, 0.9);
  rumors.addBidirectionalRoute('LOC-B', 'LOC-C', 'tempestade', 3, 0.65);

  const entityLocations: Record<string, string> = {
    'CAP-001': 'LOC-A',
    'NPC-WITNESS': 'LOC-A',
    'NPC-PORT-B': 'LOC-B',
    'NPC-PORT-C': 'LOC-C',
    'NPC-ISOLATED': 'LOC-Z',
  };

  const ev = store.append({
    turn: 10,
    category: 'combat',
    locationId: 'LOC-A',
    actorIds: ['CAP-001'],
    witnessIds: ['NPC-WITNESS'],
    intensity: 70,
    summary: 'O capitão afundou o brigue da alfândega no cais.',
  });

  rumors.recordEvent(ev, rng);

  // Turno 10: apenas participantes diretos sabem; ninguém em B, C ou Z sabe
  assert.equal(rumors.doesEntityKnowEvent('CAP-001', ev.id), true);
  assert.equal(rumors.doesEntityKnowEvent('NPC-WITNESS', ev.id), true);
  assert.equal(rumors.getEntityKnowledge('NPC-WITNESS', ev.id)?.fidelity, 1);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-B', ev.id), false);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-C', ev.id), false);
  assert.equal(rumors.doesEntityKnowEvent('NPC-ISOLATED', ev.id), false);

  // Turno 11: rumor ainda está em trânsito para LOC-B
  rumors.propagateTick(11, entityLocations, rng);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-B', ev.id), false);

  // Turno 12: rumor chega em LOC-B (salto 1), ainda não chegou em LOC-C
  rumors.propagateTick(12, entityLocations, rng);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-B', ev.id), true);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-C', ev.id), false);
  const knowledgeB = rumors.getEntityKnowledge('NPC-PORT-B', ev.id);
  assert.equal(knowledgeB?.source, 'rumor');
  assert.equal(knowledgeB?.hops, 1);
  assert.ok((knowledgeB?.fidelity ?? 1) < 1);

  // Turno 15: rumor atravessa tempestade e chega em LOC-C (salto 2) com maior distorção
  rumors.propagateTick(15, entityLocations, rng);
  assert.equal(rumors.doesEntityKnowEvent('NPC-PORT-C', ev.id), true);
  const knowledgeC = rumors.getEntityKnowledge('NPC-PORT-C', ev.id);
  assert.equal(knowledgeC?.hops, 2);
  assert.ok((knowledgeC?.fidelity ?? 1) < (knowledgeB?.fidelity ?? 0));
  assert.notEqual(knowledgeC?.heardSummary, ev.summary);

  // Entidade em ilha desconectada continua sem saber (anti-onisciência)
  assert.equal(rumors.doesEntityKnowEvent('NPC-ISOLATED', ev.id), false);

  // Snapshot roundtrip preserva conhecimento e anti-onisciência
  const restored = RumorEngine.fromSnapshot(rumors.toSnapshot());
  assert.equal(restored.doesEntityKnowEvent('NPC-PORT-C', ev.id), true);
  assert.equal(restored.doesEntityKnowEvent('NPC-ISOLATED', ev.id), false);
});
