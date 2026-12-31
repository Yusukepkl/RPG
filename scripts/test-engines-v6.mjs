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
    remove() {},
    setAttribute() {},
    getAttribute() { return ''; },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

const sandbox = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  performance: { now: () => Date.now() },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: {
    body: makeEl(),
    head: makeEl(),
    documentElement: makeEl(),
    addEventListener() {},
    getElementById: () => makeEl(),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: makeEl
  },
  location: { href: 'http://localhost:3000/game.html', pathname: '/game.html', search: '' },
  navigator: { userAgent: 'node-test' },
  fetch: async () => ({ ok: true, json: async () => ({}) }),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0,
  AudioContext: undefined,
  webkitAudioContext: undefined,
  speechSynthesis: undefined
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const loadOrder = [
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
  'public/js/11-expansion-engines-v6.js'
];
for (const file of loadOrder) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
}

// Initialize campaign state cleanly
vm.runInContext(`
  state = createEmptyState();
  state.meta.berries = 500000;
  ensureVideoIntegrationState();
  ensureLongCampaignSystems();
  if (window.UVP_SYSTEMIC_ENGINES) window.UVP_SYSTEMIC_ENGINES.ensureState();
  window.UVP_ENGINES_V6.ensureState();
`, sandbox);

const results = [];
function check(name, fn) {
  fn();
  results.push(name);
  console.log('PASS:', name);
}

// 0. Base UVP_EXPANSAO_COLOSSAL frozen & 118 entities (14 LOC com Homens-Peixe e Inferno)
check('BASE UVP_EXPANSAO_COLOSSAL frozen (118 entities)', () => {
  const audit = sandbox.window.UVP_ENGINES_V6.selfAudit();
  assert.equal(audit.ok, true, 'selfAudit failed: ' + JSON.stringify(audit));
  assert.equal(audit.frozenReadOnly, true);
  assert.equal(audit.totalEntities, 118);
  assert.equal(audit.enginesReady.length, 9);
  const expAudit = sandbox.window.UVP_EXPANSAO_COLOSSAL.auditExpansao();
  assert.equal(expAudit.ok, true, 'expAudit failed: ' + JSON.stringify(expAudit.checks.filter(c => !c.ok)));
  assert.equal(expAudit.passed, 13);
});

// 1. P0 UVP_WORLD_SIM
check('P0 UVP_WORLD_SIM advances days, fires EVT off-screen & posts headlines', () => {
  const beforeDay = vm.runInContext('state.worldDay', sandbox);
  const res = sandbox.window.UVP_WORLD_SIM.advanceDays(6, 'teste-v6');
  assert.equal(res.ok, true);
  assert.equal(res.day, beforeDay + 6);
  assert.ok(res.eventsTriggered.length >= 1, 'Expected at least 1 event triggered');
  assert.ok(sandbox.window.UVP_WORLD_SIM.getHeadlines().length >= 2);
  // locked ages invariant preserved
  assert.equal(sandbox.window.ensureTimeControl().agesLocked, true);
});

// 2. P0 UVP_COMBAT_RESOLVER
check('P0 UVP_COMBAT_RESOLVER preserves physical damage when cancelling mana/flux (VOL05)', () => {
  const axes = sandbox.window.UVP_COMBAT_RESOLVER.getActorAxes('NPC-002');
  assert.equal(axes.letters.PD, 'E');
  assert.equal(axes.letters.EI, 'A+');
  assert.equal(axes.letters.IP, 'S');
  const turn = sandbox.window.UVP_COMBAT_RESOLVER.resolveTurn({
    attackerId: 'PLAYER',
    defenderId: 'NPC-004',
    techniqueId: 'TEC-001',
    attackerSystem: 'SYS-005',
    defenderSystem: 'SYS-001',
    defenderNullifier: 'anti_magia'
  });
  assert.equal(turn.ok, true);
  assert.equal(turn.result.sourceCancelled, true);
  assert.ok(turn.result.physicalDamageApplied > 0);
  assert.equal(turn.result.physicalDamagePreserved, true);
  assert.equal(turn.result.undoPhysicalAttempted, false);
  assert.ok(turn.result.physiologicalCost.fatigue > 0);
});

// 3. P1 UVP_MYSTERY_ENGINE
check('P1 UVP_MYSTERY_ENGINE enforces antiSpoilerFogOfWar & clue cross-reference', () => {
  const pub = sandbox.window.UVP_MYSTERY_ENGINE.getPublicMysteryView('MYS-001');
  assert.equal(pub.hasAuthorTruth, false);
  assert.equal('authorTruth' in pub, false);
  const gmLocked = sandbox.window.UVP_MYSTERY_ENGINE.getGmMysteryView('MYS-001', 'PLAYER');
  assert.equal(gmLocked.gmLocked, true);
  assert.equal(gmLocked.authorTruth, null);
  // Must fail cross-reference with < 2 clues
  const failCross = sandbox.window.UVP_MYSTERY_ENGINE.crossReference('MYS-001');
  assert.equal(failCross.ok, false);
  // Gather 2 clues and cross-reference
  assert.equal(sandbox.window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', 'Pista do sino em LOC-006', 'Campo').ok, true);
  assert.equal(sandbox.window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', 'Carta de vigia em LOC-007', 'Campo').ok, true);
  const okCross = sandbox.window.UVP_MYSTERY_ENGINE.crossReference('MYS-001');
  assert.equal(okCross.ok, true);
  assert.equal(okCross.hasAuthorTruth, false);
});

// 4. P1 UVP_NPC_BRAIN
check('P1 UVP_NPC_BRAIN tracks 16 autonomous agents with movement/goals', () => {
  const agents = sandbox.window.UVP_NPC_BRAIN.getAllAgents();
  assert.equal(agents.length, 16);
  const moved = sandbox.window.UVP_NPC_BRAIN.stepDay(10);
  assert.equal(moved.ok, true);
  assert.ok(agents.some(a => a.id === 'CHAR-001'));
  assert.ok(agents.some(a => a.id === 'CHAR-002'));
  assert.ok(agents.some(a => a.id === 'NPC-014'));
});

// 5. P1 UVP_SOCIAL_MEMORY
check('P1 UVP_SOCIAL_MEMORY separates local vs global reputation (no instant fame)', () => {
  const secret = sandbox.window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'traicao', actorId: 'NPC-006', locationId: 'LOC-002', witnessed: false, weight: -15 });
  assert.equal(secret.record.scope, 'local');
  const blockedSpread = sandbox.window.UVP_SOCIAL_MEMORY.propagateRumor(secret.record.id);
  assert.equal(blockedSpread.ok, false);
  assert.equal(blockedSpread.localOnly, true);
  const pub = sandbox.window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'favor', actorId: 'NPC-001', locationId: 'LOC-001', witnessed: true, weight: 12 });
  const spread = sandbox.window.UVP_SOCIAL_MEMORY.propagateRumor(pub.record.id);
  assert.equal(spread.ok, true);
  assert.equal(spread.scope, 'global');
});

// 6. P2 UVP_ECON_ENGINE
check('P2 UVP_ECON_ENGINE links multipliers, EVT-004 +25%, ORG-001 insurance & ITEM-015 detection', () => {
  const eb = sandbox.window.UVP_ECON_ENGINE.getIslandEconomy('LOC-001');
  const nm = sandbox.window.UVP_ECON_ENGINE.getIslandEconomy('LOC-010');
  assert.equal(eb.baseMult, 1);
  assert.equal(nm.baseMult, 6.5);
  assert.ok(eb.insuranceRatePct >= 2 && eb.insuranceRatePct <= 6);
  const steelBefore = sandbox.window.UVP_ECON_ENGINE.priceOfGood('steel', 'LOC-004');
  sandbox.window.UVP_WORLD_SIM.triggerEvent('EVT-004', { force: true });
  const loc4 = sandbox.window.UVP_ECON_ENGINE.getIslandEconomy('LOC-004');
  // Greve da forja (economia viva): choque de +25% só no aço, com prazo, e o aço do porto cai.
  const steel4 = loc4.goods.find(g => g.key === 'steel');
  assert.equal(steel4.shock, 1.25);
  assert.ok(steel4.price > steelBefore * 1.25, 'aço mais caro pela greve e pela falta');
  assert.equal(sandbox.window.UVP_ENGINES_V6.ensureState().econ.strikeActiveEvt004, true);
  const ins = sandbox.window.UVP_ECON_ENGINE.buyInsuranceOrg001('LOC-002', 100000);
  assert.equal(ins.ok, true);
  const fake = sandbox.window.UVP_ECON_ENGINE.inspectItemForCounterfeit('ITEM-015', true);
  assert.equal(fake.result.detected, true);
});

// 7. P2 UVP_CRAFT_ENGINE
check('P2 UVP_CRAFT_ENGINE enforces wear, multicultural recipe & ITEM-001 1/1 lock', () => {
  const skip = sandbox.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(4);
  assert.equal(skip.ok, false);
  assert.equal(skip.blockedByLock, true);
  const miss = sandbox.window.UVP_CRAFT_ENGINE.craftMulticulturalGauntletRecipe();
  assert.equal(miss.ok, false);
  vm.runInContext("state.islandCode = UVP_SLICES.findIsland('LOC-004').code", sandbox); // cada material só existe na ilha dele
  sandbox.window.UVP_CRAFT_ENGINE.collectMaterial('ITEM-007');
  vm.runInContext("state.islandCode = UVP_SLICES.findIsland('LOC-009').code", sandbox); // cada material só existe na ilha dele
  sandbox.window.UVP_CRAFT_ENGINE.collectMaterial('ITEM-008');
  vm.runInContext("state.islandCode = UVP_SLICES.findIsland('LOC-003').code", sandbox); // cada material só existe na ilha dele
  sandbox.window.UVP_CRAFT_ENGINE.collectMaterial('RESINA-LOC-003');
  const okCraft = sandbox.window.UVP_CRAFT_ENGINE.craftMulticulturalGauntletRecipe();
  assert.equal(okCraft.ok, true);
  assert.equal(sandbox.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(1).ok, true);
  assert.equal(sandbox.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(2).ok, true);
  assert.equal(sandbox.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(3).ok, true);
  assert.equal(sandbox.window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(4).ok, true);
  vm.runInContext("state.islandCode = UVP_SLICES.findIsland('LOC-001').code", sandbox);
});

// 8. P2 UVP_VOYAGE_ENGINE
check('P2 UVP_VOYAGE_ENGINE consumes water/food, tracks fatigue & arrives at destination', () => {
  const plan = sandbox.window.UVP_VOYAGE_ENGINE.planVoyage('LOC-001', 'LOC-012');
  assert.equal(plan.days, 2); // ilhas vizinhas no Mar do Leste: VOYAGE_TUNING.regions['Mar do Leste'].baseDays
  vm.runInContext("state.enginesV6.voyage.currentLocId = 'LOC-001'", sandbox); // o navio parte de onde está
  vm.runInContext("state.meta.shipName = 'Maré Alta'", sandbox); // de carona, água e comida são do barco dos outros
  const w0 = vm.runInContext('state.survivalState.water', sandbox);
  const s = sandbox.window.UVP_VOYAGE_ENGINE.startVoyage('LOC-001', 'LOC-012', false);
  assert.equal(s.ok, true);
  let last = null;
  // O vento do dia sai do nome da região e pode atrasar a chegada: até dois dias além do plano.
  for (let d = 0; d < plan.days + 2 && !(last && last.arrived); d++) last = sandbox.window.UVP_VOYAGE_ENGINE.advanceVoyageDay();
  assert.equal(last.arrived, true);
  assert.equal(sandbox.window.UVP_VOYAGE_ENGINE.getState().currentLocId, 'LOC-012');
  assert.ok(vm.runInContext('state.survivalState.water', sandbox) < w0);
});

// 9. P3 UVP_DIRECTOR_ENGINE
check('P3 UVP_DIRECTOR_ENGINE avoids repetition & respects permanent injuries', () => {
  sandbox.window.UVP_DIRECTOR_ENGINE.recordBeat('combate', 35);
  sandbox.window.UVP_DIRECTOR_ENGINE.recordBeat('combate', 35);
  vm.runInContext("addInjury('Capitão', 'Cicatriz permanente no ombro', { part: 'ombro', severity: 'permanente' })", sandbox);
  sandbox.window.UVP_DIRECTOR_ENGINE.syncInjury();
  const rec = sandbox.window.UVP_DIRECTOR_ENGINE.recommendNextBeat();
  assert.equal(rec.respectInjuries, true);
  assert.notEqual(rec.beat, 'combate');
});

console.log(`\nALL ${results.length}/10 V6 ENGINE CHECKS PASSED!`);
