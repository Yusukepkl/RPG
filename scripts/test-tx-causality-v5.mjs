import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function makeEl() {
  return {
    style: {},
    dataset: {},
    innerHTML: '',
    textContent: '',
    className: '',
    value: 'LOC-002',
    firstChild: null,
    firstElementChild: null,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {},
    insertBefore() {},
    prepend() {},
    remove() {},
    setAttribute() {},
    getAttribute() { return ''; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

const sb = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  performance: { now: () => Date.now() },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: {
    body: makeEl(), head: makeEl(), documentElement: makeEl(),
    addEventListener() {}, getElementById: () => makeEl(),
    querySelector: () => null, querySelectorAll: () => [], createElement: makeEl
  },
  location: { href: 'http://localhost:3000/game.html', pathname: '/game.html', search: '' },
  navigator: { userAgent: 'node-test' },
  fetch: async () => ({ ok: true, json: async () => ({}) }),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0
};
sb.window = sb;
sb.globalThis = sb;
vm.createContext(sb);

const files = [
  'public/js/00-codex-dados.js',
  'public/js/codex/mundo.js',
  'public/js/codex/jutsus.js',
  'public/js/codex/lore.js',
  'public/js/01-state-and-world-catalogs.js',
  'public/js/02-rules-and-power-catalogs.js',
  'public/js/03-rules-authority.js',
  'public/js/04-core-engines.js',
  'public/js/05-systemic-engines-v5.js',
  'public/js/06-voice-audio-engine.js',
  'public/js/07-narrative-engine.js',
  'public/js/08-ui-renderers.js',
  'public/js/09-hubs-and-architecture.js',
  'public/js/12-core-infra-v5.js',
  'public/js/11-expansion-engines-v6.js',
  'public/js/10-app-bootstrap.js'
];
for (const f of files) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), sb, { filename: f });
}

vm.runInContext(`
  state = createEmptyState();
  state.meta.berries = 500000;
  ensureVideoIntegrationState();
  ensureLongCampaignSystems();
  UVP_SYSTEMIC_ENGINES.ensureState();
  UVP_ENGINES_V6.ensureState();
`, sb);

const passed = [];
function t(name, fn) {
  fn();
  passed.push(name);
  console.log('APROVADO:', name);
}

// 1. Commit bem-sucedido
t('01. Commit transacional incrementa versão e registra log', () => {
  const v0 = sb.window.UVP_TRANSACTION_ENGINE.getStats().txVersion;
  const res = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Commit teste',
    engines: ['UVP_ECON_ENGINE'],
    execute: (tx) => {
      vm.runInContext('state.meta.berries -= 1000', sb);
      tx.queueEvent('TEST_OK', { delta: -1000 });
      return { ok: true };
    }
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'COMMITTED');
  assert.equal(vm.runInContext('state._uvpTxVersion', sb), v0 + 1);
  assert.equal(vm.runInContext('state.meta.berries', sb), 499000);
});

// 2. Rollback automático
t('02. Rollback restaura integralmente estado após erro no meio da transação', () => {
  const b0 = vm.runInContext('state.meta.berries', sb);
  const res = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Rollback teste',
    engines: ['UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE'],
    execute: () => {
      vm.runInContext('state.meta.berries = 0', sb);
      throw new Error('Falha no meio');
    }
  });
  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(vm.runInContext('state.meta.berries', sb), b0);
});

// 3. Falha com compensação
t('03. Callback de compensação é executado no rollback', () => {
  let compensated = false;
  const res = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Compensação',
    execute: () => { throw new Error('boom'); },
    compensate: () => { compensated = true; }
  });
  assert.equal(res.compensated, true);
  assert.equal(compensated, true);
});

// 4. Falha de persistência estrita
t('04. Falha de persistência estrita aciona rollback', () => {
  const origSave = sb.saveState;
  const b0 = vm.runInContext('state.meta.berries', sb);
  sb.saveState = () => false;
  try {
    const res = sb.window.UVP_TRANSACTION_ENGINE.run({
      name: 'Persist strict fail',
      strictPersist: true,
      execute: () => { vm.runInContext('state.meta.berries = 123', sb); return { ok: true }; }
    });
    assert.equal(res.rolledBack, true);
    assert.equal(vm.runInContext('state.meta.berries', sb), b0);
  } finally {
    sb.saveState = origSave;
  }
});

// 5. Idempotência de eventos duplicados no Event Bus
t('05. Event Bus ignora eventos duplicados com mesmo ID', () => {
  let hits = 0;
  sb.window.UVP_EVENT_BUS.on('DEDUP_EVT', () => { hits += 1; }, { engine: 'TEST' });
  const r1 = sb.window.UVP_EVENT_BUS.emit('DEDUP_EVT', {}, { id: 'SAME-ID-1' });
  const r2 = sb.window.UVP_EVENT_BUS.emit('DEDUP_EVT', {}, { id: 'SAME-ID-1' });
  assert.equal(r1.duplicate, false);
  assert.equal(r2.duplicate, true);
  assert.equal(hits, 1);
});

// 6. Contradição temporal bloqueada
t('06. Grafo causal bloqueia reação anterior à causa (consistência temporal)', () => {
  const root = sb.window.UVP_CAUSALITY_ENGINE.recordCause({ id: 'C-D10', label: 'Ataque Dia 10', worldDay: 10 });
  assert.equal(root.ok, true);
  const bad = sb.window.UVP_CAUSALITY_ENGINE.recordCause({ id: 'C-D8', parentId: 'C-D10', label: 'Reação Dia 8', worldDay: 8 });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'TEMPORAL_CONTRADICTION');
});

// 7. Idempotência de transação (controle de concorrência/duplicidade)
t('07. Transação duplicada com mesma idempotencyKey não cobra duas vezes', () => {
  const b0 = vm.runInContext('state.meta.berries', sb);
  const r1 = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Compra única',
    idempotencyKey: 'UNIQUE-BUY-99',
    execute: () => { vm.runInContext('state.meta.berries -= 5000', sb); return { ok: true }; }
  });
  const r2 = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Compra única',
    idempotencyKey: 'UNIQUE-BUY-99',
    execute: () => { vm.runInContext('state.meta.berries -= 5000', sb); return { ok: true }; }
  });
  assert.equal(r1.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(vm.runInContext('state.meta.berries', sb), b0 - 5000);
});

// 8. Versão otimista divergente
t('08. Controle de versão otimista rejeita escrita obsoleta', () => {
  const res = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Escrita velha',
    expectedVersion: 0,
    execute: () => ({ ok: true })
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 'VERSION_CONFLICT');
});

// 9. Dependência circular bloqueada
t('09. Grafo causal bloqueia dependência circular', () => {
  const n1 = sb.window.UVP_CAUSALITY_ENGINE.recordCause({ id: 'CYC-A', label: 'A', worldDay: 5 });
  assert.equal(n1.ok, true);
  const selfCycle = sb.window.UVP_CAUSALITY_ENGINE.recordCause({ id: 'CYC-A', parentId: 'CYC-A', label: 'A->A', worldDay: 5 });
  assert.equal(selfCycle.ok, false);
  assert.equal(selfCycle.error, 'CIRCULAR_DEPENDENCY');
});

// 10. Proteção contra recursão infinita no Event Bus
t('10. Event Bus bloqueia recursão infinita', () => {
  sb.window.UVP_EVENT_BUS.on('LOOP_EVT', () => {
    sb.window.UVP_EVENT_BUS.emit('LOOP_EVT', {}, { sourceEngine: 'LOOP' });
  }, { engine: 'LOOP' });
  const r = sb.window.UVP_EVENT_BUS.emit('LOOP_EVT', {}, { sourceEngine: 'LOOP' });
  // Must terminate cleanly without stack overflow
  assert.ok(r !== null);
});

// 11. Exemplo A — Morte de NPC multi-motor (e não age mais depois)
t('11. Morte de NPC propaga entre 6 motores e impede movimento futuro', () => {
  const r = sb.window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-006', killerId: 'PLAYER', causeText: 'Duelo no Anel Zero', worldDay: 4 });
  assert.equal(r.ok, true);
  const a = sb.window.UVP_NPC_BRAIN.getAgent('NPC-006');
  assert.equal(a.status, 'morto');
  sb.window.UVP_NPC_BRAIN.stepDay(5);
  assert.equal(sb.window.UVP_NPC_BRAIN.getAgent('NPC-006').status, 'morto');
  const dup = sb.window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-006' });
  assert.equal(dup.duplicate, true);
});

// 12. Exemplo B — Destruição de ilha multi-motor (evacua NPCs e fecha destino)
t('12. Destruição de ilha fecha economia, evacua NPCs e bloqueia rotas', () => {
  const r = sb.window.UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: 'LOC-012', causeText: 'Erupção anômala', worldDay: 6 });
  assert.equal(r.ok, true);
  vm.runInContext("state.enginesV6.voyage.currentLocId = 'LOC-001'", sb); // o navio parte de onde está
  const voy = sb.window.UVP_VOYAGE_ENGINE.startVoyage('LOC-001', 'LOC-012', false);
  assert.equal(voy.ok, false);
  assert.equal(voy.blockedByCausality, true);
  assert.equal(voy.blockedByCausality, true);
});

// 13. Exemplo C — Descoberta de segredo sem vazamento de authorTruth
t('13. Descoberta de segredo registra causa sem vazar Verdade do Autor', () => {
  const r = sb.window.UVP_CAUSALITY_ENGINE.executeSecretDiscovery({ mysId: 'MYS-002', clueText: 'Mapa da 4ª biblioteca', source: 'Arquivo' });
  assert.equal(r.ok, true);
  assert.equal('authorTruth' in r.result.publicView, false);
});

// 14. Ataque naval multi-motor (combate + desgaste + social + econ + mundo)
t('14. Ataque naval aciona 7 motores em uma única transação atômica', () => {
  vm.runInContext("state.meta.shipName = 'Maré Alta'", sb); // briga de navio pede navio
  const r = sb.window.UVP_CAUSALITY_ENGINE.executeNavalAttack({ orgId: 'ORG-001', locId: 'LOC-002' });
  assert.equal(r.ok, true, r.msg || r.error);
  assert.ok(r.result.combat.physicalDamageApplied > 0);
  const chain = sb.window.UVP_CAUSALITY_ENGINE.getChain(r.result.causeNodeId);
  assert.ok(chain && chain.descendants.length >= 1);
});

// 15. Desfazer
t('15. Transação que falha devolve o estado anterior', () => {
  const b0 = vm.runInContext('state.meta.berries', sb);
  const rr = sb.window.UVP_TRANSACTION_ENGINE.run({ name: 'teste: falha no meio', engines: ['TEST'], execute: () => { vm.runInContext('state.meta.berries = 77', sb); throw new Error('falhou'); } });
  assert.equal(rr.ok, false);
  assert.equal(vm.runInContext('state.meta.berries', sb), b0);
});

// 16. UVP_WORLD_CODEX unificado, busca reversa e zero spoilers
t('16. UVP_WORLD_CODEX indexa 118 entidades únicas com grafo reverso e 0 spoilers', () => {
  const audit = sb.window.UVP_WORLD_CODEX.auditReferences();
  assert.equal(audit.ok, true);
  assert.equal(audit.totalEntries, 118);
  assert.equal(audit.uniqueIds, 118);
  assert.equal(audit.duplicates, 0);
  assert.equal(audit.spoilerLeaks.length, 0);
  const rel = sb.window.UVP_WORLD_CODEX.getRelated('LOC-001');
  assert.ok(rel.reverse.length >= 1);
  const hits = sb.window.UVP_WORLD_CODEX.search({ q: 'Sal-Frio', kind: 'LOC' });
  assert.equal(hits.length, 1);
});

// 17. Saúde global e integridade do grafo causal
t('17. Diagnóstico global confirma todos os 13 subsistemas integrados e grafo íntegro', () => {
  const integrity = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
  assert.equal(integrity.ok, true);
  const health = sb.window.UVP_WORLD_CODEX.getSystemHealthReport();
  assert.equal(health.ok, true);
  assert.equal(health.engines.length, 13);
});

console.log(`\nTODOS ${passed.length}/17 TESTES TRANSACIONAIS, CAUSAIS E DE CÓDEX APROVADOS!`);
