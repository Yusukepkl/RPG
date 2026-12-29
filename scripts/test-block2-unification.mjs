import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function makeEl() {
  return {
    style: {}, dataset: {}, innerHTML: '', textContent: '', className: '',
    value: 'LOC-002', firstChild: null, firstElementChild: null,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {}, insertBefore() {}, prepend() {}, remove() {},
    setAttribute() {}, getAttribute() { return ''; }, addEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; }
  };
}

let throwOnSetItem = false;
const store = new Map();
const sb = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  performance: { now: () => Date.now() },
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      if (throwOnSetItem) throw new Error('QuotaExceededError (simulado)');
      store.set(k, String(v));
    },
    removeItem: (k) => { store.delete(k); }
  },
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
  'public/js/13-unified-ui-and-aliases.js',
  'public/js/10-app-bootstrap.js'
];
for (const f of files) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), sb, { filename: f });
}

vm.runInContext(`
  state = createEmptyState();
  state.meta.berries = 500000;
  state.meta.hull = 72;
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

t('01. saveState() retorna true no sucesso e false quando localStorage falha (rollback estrito real)', () => {
  const okSave = vm.runInContext('saveState()', sb);
  assert.equal(okSave, true);
  assert.ok(store.size > 0);

  const berriesBefore = vm.runInContext('state.meta.berries', sb);
  throwOnSetItem = true;
  try {
    const failSave = vm.runInContext('saveState()', sb);
    assert.equal(failSave, false);

    const tx = sb.window.UVP_TRANSACTION_ENGINE.run({
      name: 'Teste strictPersist com QuotaExceeded',
      engines: ['UVP_ECON_ENGINE'],
      strictPersist: true,
      execute: () => {
        vm.runInContext('state.meta.berries -= 12345', sb);
        return { ok: true };
      }
    });
    assert.equal(tx.ok, false);
    assert.equal(tx.rolledBack, true);
    assert.equal(vm.runInContext('state.meta.berries', sb), berriesBefore);
  } finally {
    throwOnSetItem = false;
  }
});

t('02. Todos os 9 motores e UVP_SYSTEMIC_ENGINES executam via núcleo transacional e causal', () => {
  vm.runInContext("state.meta.shipName = 'Maré Alta'", sb); // conserto pede navio próprio
  const tx0 = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  const ev0 = sb.window.UVP_EVENT_BUS.getHistory().length;
  const cause0 = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity().nodeCount;

  assert.equal(sb.window.UVP_WORLD_SIM.advanceDays(1, 'bloco2-test').ok, true);
  assert.equal(sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001', attackerSystem: 'SYS-005', defenderSystem: 'SYS-001', defenderNullifier: 'anti_magia' }).ok, true);
  assert.equal(sb.window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', 'Eco de bronze no píer', 'bloco2').ok, true);
  const soc = sb.window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'favor', actorId: 'NPC-001', locationId: 'LOC-001', witnessed: true, note: 'Ajuda no cais' });
  assert.equal(soc.ok, true);
  assert.equal(sb.window.UVP_SOCIAL_MEMORY.propagateRumor(soc.record.id).ok, true);
  assert.equal(sb.window.UVP_ECON_ENGINE.buyInsuranceOrg001('LOC-002', 100000).ok, true);
  assert.equal(sb.window.UVP_CRAFT_ENGINE.repairPart('hull').ok, true);
  vm.runInContext('state.meta.supplies = 50', sb); // navio cheio não compra (economia viva)
  { const tr = sb.window.UVP_ECON_ENGINE.buyProvisions(['supplies'], false); assert.equal(tr.ok, true, JSON.stringify(tr)); }
  assert.equal(sb.window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair').ok, true);

  const tx1 = sb.window.UVP_TRANSACTION_ENGINE.getStats();
  const ev1 = sb.window.UVP_EVENT_BUS.getHistory().length;
  const cause1 = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity().nodeCount;
  assert.ok(tx1.committed >= tx0 + 9, `esperava >= ${tx0 + 9} commits, veio ${tx1.committed}`);
  assert.ok(ev1 >= ev0 + 9, `esperava >= ${ev0 + 9} eventos, veio ${ev1}`);
  assert.ok(cause1 >= cause0 + 8, `esperava >= ${cause0 + 8} nós causais, veio ${cause1}`);
  const latest = sb.window.UVP_TRANSACTION_ENGINE.getHistory()[0];
  assert.equal(latest.lifecycle, 'TOTALMENTE_PROCESSADA');
  assert.ok(latest.correlationId);
});

t('03. Operações aninhadas entram na transação pai (nestedJoins > 0) sem duplo commit', () => {
  const beforeJoins = sb.window.UVP_TRANSACTION_ENGINE.getStats().nestedJoins;
  const resFake = sb.window.UVP_ECON_ENGINE.inspectItemForCounterfeit('ITEM-015', true);
  assert.equal(resFake.ok, true);
  const resVoy = sb.window.UVP_VOYAGE_ENGINE.startVoyage(null, 'LOC-002', true);
  assert.equal(resVoy.ok, true);
  const afterJoins = sb.window.UVP_TRANSACTION_ENGINE.getStats().nestedJoins;
  assert.ok(afterJoins >= beforeJoins + 2, `esperava >= ${beforeJoins + 2} nestedJoins, veio ${afterJoins}`);
});

t('04. Rejeições de regra sofrem rollback limpo preservando códigos e flags originais', () => {
  const tx0 = sb.window.UVP_TRANSACTION_ENGINE.getStats();
  const dupG = sb.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(4);
  assert.equal(dupG.ok, false);
  assert.equal(dupG.blockedByLock, true);

  const secret = sb.window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'traicao', actorId: 'NPC-002', locationId: 'LOC-002', witnessed: false, note: 'Ato oculto' });
  const prop = sb.window.UVP_SOCIAL_MEMORY.propagateRumor(secret.record.id);
  assert.equal(prop.ok, false);
  assert.equal(prop.localOnly, true);

  const tx1 = sb.window.UVP_TRANSACTION_ENGINE.getStats();
  assert.ok(tx1.rolledBack >= tx0.rolledBack + 2, 'rejeições devem ser registradas como rolledBack/REJEITADA');
  const lastRb = sb.window.UVP_TRANSACTION_ENGINE.getHistory().find(h => h.status === 'ROLLED_BACK');
  assert.equal(lastRb.lifecycle, 'REJEITADA');
});

t('05. Passo do mundo V3 deduplica tick repetido e ouve o barramento único', () => {
  assert.equal(sb.window.UVP_CAUSAL_BUS, undefined, 'o nome antigo saiu: o passo V3 tem um nome só');
  const r1 = sb.window.UVP_WORLD_STEP_V3.stepCausalWorldV3('pulse', null);
  assert.equal(r1.ok, true);
  const r2 = sb.window.UVP_WORLD_STEP_V3.stepCausalWorldV3('pulse', null);
  assert.equal(r2.skippedDuplicate, true);
  const stats = sb.window.UVP_EVENT_BUS.getStats();
  assert.ok(stats.registeredTypes.includes('WORLD_DAY_STARTED'), 'passo V3 deve ouvir WORLD_DAY_STARTED');
  assert.ok(!stats.registeredTypes.includes('LEGACY_CAUSAL_EVENT_BRIDGED'), 'a ponte legada não existe mais');
});

t('06. Cadeia combinada comércio -> viagem -> combate -> reparo mantém integridade e grafo íntegro', () => {
  const v = sb.window.UVP_ENGINES_V6.ensureState();
  const hullStart = v.craft.wear.hull;
  const beforeGraph = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
  assert.equal(beforeGraph.ok, true);

  // Avança dias até chegar da viagem iniciada no teste 03
  let safety = 0;
  while (v.voyage.active && safety < 20) {
    sb.window.UVP_WORLD_SIM.advanceDays(1, 'viagem-bloco2');
    safety++;
  }
  assert.equal(v.voyage.active, null);
  assert.equal(v.voyage.currentLocId, 'LOC-002');
  assert.equal(sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001', defenderNullifier: 'anti_magia' }).ok, true);
  assert.equal(sb.window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair').ok, true);
  assert.ok(v.craft.wear.hull >= Math.min(100, hullStart - 20));
  const afterGraph = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
  assert.equal(afterGraph.ok, true);
});

console.log(`\nRESULTADO BLOCO 2: ${passed.length}/6 APROVADOS`);
