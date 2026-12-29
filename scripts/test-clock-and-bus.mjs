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

const throwOnSetItem = false;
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
  console.log('OK ' + name);
}
const run = (code) => vm.runInContext(code, sb);
const W = sb.window;

t('01. state.worldDay é apelido do relógio único (worldSim.day)', () => {
  const v = W.UVP_ENGINES_V6.ensureState();
  run('state.worldDay = 7');
  assert.equal(v.worldSim.day, 7);
  v.worldSim.day = 9;
  assert.equal(run('state.worldDay'), 9);
  assert.equal(W.UVP_CLOCK.getDay(), 9);
  const json = JSON.parse(run('JSON.stringify(state)'));
  assert.equal(json.worldDay, 9, 'save deve gravar o dia');
  assert.equal(json.enginesV6.worldSim.day, 9);
});

t('02. Save antigo com os dois dias diferentes carrega pelo maior', () => {
  const old = JSON.parse(run('JSON.stringify(state)'));
  old.worldDay = 40;
  old.enginesV6.worldSim.day = 12;
  sb.__old = old;
  run('Object.assign(state, __old)');
  assert.equal(run('state.worldDay'), 40);
  assert.equal(W.UVP_ENGINES_V6.ensureState().worldSim.day, 40);
  run('UVP_CLOCK.setDay(5)');
  assert.equal(W.UVP_ENGINES_V6.ensureState().worldSim.day, 5);
});

t('03. advanceDays (Mesa) roda o mundo vivo por dia, como o pulso', () => {
  const day0 = run('state.worldDay');
  const otherClock0 = run('JSON.stringify(state.otherCrews.map(c => c.ag ? [c.ag.clock, c.ag.stepsDone] : null))');
  const seen = [];
  const offA = W.UVP_EVENT_BUS.on('WORLD_DAY_STARTED', (e) => { seen.push(e.payload.day); }, { engine: 'teste' });
  let batch = null;
  const offB = W.UVP_EVENT_BUS.on('WORLD_DAYS_ADVANCED', (e) => { batch = e.payload; }, { engine: 'teste' });
  const r = W.UVP_WORLD_SIM.advanceDays(3, 'Mesa Mestre');
  offA(); offB();
  assert.equal(r.ok, true);
  assert.equal(run('state.worldDay'), day0 + 3);
  assert.deepEqual(seen, [day0 + 1, day0 + 2, day0 + 3], 'um WORLD_DAY_STARTED por dia');
  assert.equal(batch.days, 3);
  assert.equal(batch.day, day0 + 3);
  assert.notEqual(run('JSON.stringify(state.otherCrews.map(c => c.ag ? [c.ag.clock, c.ag.stepsDone] : null))'), otherClock0, 'bandos rivais devem andar (relógio de agenda do mundo vivo)');
});

t('04. pulseLivingWorld avança 1 dia pelo mesmo comando', () => {
  run('ensureTimeControl().manualOnly = false');
  const day0 = run('state.worldDay');
  const tick0 = W.UVP_ENGINES_V6.ensureState().worldSim.tickCount;
  const r = run("pulseLivingWorld('manual-autorizado')");
  assert.equal(r.ok, true);
  assert.equal(run('state.worldDay'), day0 + 1);
  assert.equal(W.UVP_ENGINES_V6.ensureState().worldSim.tickCount, tick0 + 1, 'motor v6 roda uma vez, não duas');
  assert.equal(W.UVP_ENGINES_V6.ensureState().worldSim.lastReason, 'manual-autorizado');
});

t('05. Trava de tempo manual continua bloqueando o pulso automático', () => {
  run('ensureTimeControl().manualOnly = true');
  const day0 = run('state.worldDay');
  const r = run("pulseLivingWorld('automático')");
  assert.equal(r.blockedByTimeLock, true);
  assert.equal(run('state.worldDay'), day0);
  run('ensureTimeControl().manualOnly = false');
});

t('06. Evento de mundo passa pelo barramento único, sem ponte legada', () => {
  let got = null;
  const off = W.UVP_EVENT_BUS.on('WORLD_EVENT_PROPAGATED', (e) => { got = e.payload; }, { engine: 'teste' });
  W.UVP_WORLD_STEP_V3.dispatchEvent({ id: 'EV-TESTE-1', kind: 'guerra', island: 'Ilha Teste', faction: 'Marinha', severity: 3, title: 'Teste de propagação' });
  off();
  assert.ok(got, 'WORLD_EVENT_PROPAGATED deve sair no UVP_EVENT_BUS');
  assert.equal(got.kind, 'guerra');
  const types = W.UVP_EVENT_BUS.getHistory().map(h => h.type);
  assert.ok(!types.includes('LEGACY_CAUSAL_EVENT_BRIDGED'));
  assert.equal(typeof W.UVP_TRANSACTION_ENGINE.recordLegacyBridge, 'undefined');
});

t('07. Reverter transação devolve o dia junto com o resto do estado', () => {
  const day0 = run('state.worldDay');
  const res = W.UVP_TRANSACTION_ENGINE.run({
    name: 'teste-rollback-relogio',
    execute: () => { W.UVP_ENGINES_V6.ensureState().worldSim.day += 5; throw new Error('falha proposital'); }
  });
  assert.equal(res.ok, false);
  assert.equal(run('state.worldDay'), day0);
  assert.equal(W.UVP_ENGINES_V6.ensureState().worldSim.day, day0);
});

t('08. Ferida nova não some na mesma passagem de dia; cura 25 por dia depois', () => {
  const v = W.UVP_ENGINES_V6.ensureState();
  v.combat.actorVitals['NPC-TESTE'] = { hp: 40, maxHp: 100, status: 'ativo' };
  W.UVP_WORLD_SIM.advanceDays(1, 'teste-ferida');
  assert.equal(v.combat.actorVitals['NPC-TESTE'].hp, 40, 'dano fresco preservado');
  W.UVP_WORLD_SIM.advanceDays(1, 'teste-ferida');
  assert.equal(v.combat.actorVitals['NPC-TESTE'].hp, 65);
  W.UVP_WORLD_SIM.advanceDays(2, 'teste-ferida');
  assert.equal(v.combat.actorVitals['NPC-TESTE'].hp, 100);
});

t('09. Lesão temporária: braço machucado tira força por poucos dias e sara pelo relógio', () => {
  run("state.injuries = []");
  const inj = run("addInjury('Capitão', 'Braço direito distendido', { part: 'braço', severity: 'moderada', days: 2, cause: 'técnica além do limite' })");
  assert.equal(inj.daysRemaining, 2);
  assert.equal(run("getInjuryPenalty('Capitão', 'forca').multiplier"), 0.7);
  assert.equal(run("getInjuryPenalty('Capitão', 'velocidade').multiplier"), 1);
  const longa = run("addInjury('Capitão', 'Perna quebrada', { part: 'perna', severity: 'grave', days: 30 })");
  assert.equal(longa.daysRemaining, W.UVP_INJURIES.rules.maxDays, 'nada de muitos dias: teto aplicado');
  W.UVP_WORLD_SIM.advanceDays(1, 'teste-lesao');
  assert.equal(run("state.injuries.find(i => i.label === 'Braço direito distendido').daysRemaining"), 1);
  W.UVP_WORLD_SIM.advanceDays(1, 'teste-lesao');
  assert.equal(run("state.injuries.some(i => i.label === 'Braço direito distendido')"), false, 'braço sarou');
  assert.equal(run("getInjuryPenalty('Capitão', 'forca').multiplier"), 1);
  assert.equal(run("state.injuries.some(i => i.label === 'Perna quebrada')"), true);
  run("state.injuries.push({ label: 'Antiga', scenesRemaining: 9 })");
  run("tickInjuriesOnScene()");
  assert.equal(run("state.injuries.find(i => i.label === 'Antiga').daysRemaining"), W.UVP_INJURIES.rules.maxDays, 'save antigo migra cenas para dias');
});

console.log(`\nRESULTADO RELÓGIO E BARRAMENTO: ${passed.length}/9 APROVADOS`);
