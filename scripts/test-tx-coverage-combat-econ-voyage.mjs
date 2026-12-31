// Garante que combate, economia e viagem só escrevem em `state` dentro de
// UVP_TRANSACTION_ENGINE.run (snapshot, rollback e evento).
//
// Troca `state` por um Proxy que registra qualquer escrita feita fora de
// transação, executa cada ação pública desses sistemas e exige zero registros.
// A contabilidade do próprio motor (txInfra, versão, auditoria de regras e
// trava de idades) fica de fora: é escrita pelo motor antes/depois do escopo.
//
// Uso: node scripts/test-tx-coverage-combat-econ-voyage.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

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
for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), sb, { filename: f });

vm.runInContext(`
  state = createEmptyState();
  state.meta.berries = 500000;
  ensureVideoIntegrationState();
  ensureLongCampaignSystems();
  UVP_SYSTEMIC_ENGINES.ensureState();
  UVP_ENGINES_V6.ensureState();
`, sb);

/** Contabilidade do próprio motor e das regras, não estado de jogo. */
const BOOKKEEPING = [
  /^state\._uvpTxVersion$/,
  /^state\.txInfra(\.|$)/,
  /^state\.rulesAuditLog(\.|$)/,
  /^state\.timeControl(\.|$)/
];
const guard = installTxWriteGuard(vm, sb, { ignore: BOOKKEEPING });
const W = sb.window;

const ACTIONS = [
  ['combate: descanso do capitão', () => W.UVP_COMBAT_RESOLVER.restPlayer()],
  ['combate: turno', () => W.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001' })],
  ['combate: ataque naval', () => W.UVP_CAUSALITY_ENGINE.executeNavalAttack({ orgId: 'ORG-001', locId: 'LOC-002' })],
  ['navio: desgaste solto', () => W.UVP_CRAFT_ENGINE.applyWear('hull', 5)],
  ['navio: reparo', () => W.UVP_CRAFT_ENGINE.repairPart('hull')],
  ['economia: passo diário', () => W.UVP_ECON_ENGINE.stepDay(2)],
  ['economia: seguro ORG-001', () => W.UVP_ECON_ENGINE.buyInsuranceOrg001()],
  ['economia: inspeção naval', () => W.UVP_ECON_ENGINE.runNavalInspection('LOC-001', ['rum'])],
  ['economia: abastecimento de água', () => W.UVP_ECON_ENGINE.buyProvisions(['water'], false)],
  ['economia: abastecimento de víveres', () => W.UVP_ECON_ENGINE.buyProvisions(['supplies'], false)],
  ['economia: reparo naval pago', () => W.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair')],
  ['viagem: partida', () => W.UVP_VOYAGE_ENGINE.startVoyage(null, 'LOC-012', false)],
  ['viagem: dias no mar até chegar', () => { for (let i = 0; i < 8; i++) W.UVP_VOYAGE_ENGINE.advanceVoyageDay(); }],
  ['cena: custos, recompensas e casco', () => vm.runInContext(`advanceScene('Teste', 'ok', { berriesDelta: -100, suppliesDelta: -2, hullDelta: -3, silentRender: true })`, sb)],
  ['cena: combate tipado', () => vm.runInContext(`advanceScene('Luta', 'ok', { engineAction: { type: 'combat', defenderId: 'NPC-004' }, silentRender: true })`, sb)],
  ['cena: dia de viagem tipado', () => vm.runInContext(`advanceScene('Mar', 'ok', { engineAction: { type: 'voyage_day' }, silentRender: true })`, sb)],
  ['poder: migração de save antigo (afinidade e fruta em texto)', () => {
    // Preparo do save antigo dentro de uma transação, para não contar como vazamento.
    W.UVP_TRANSACTION_ENGINE.run({ name: 'teste: save antigo', engines: ['TEST'], persist: false, execute: () => {
      vm.runInContext(`state.captainCanon = state.captainCanon || {}; delete state.captainCanon.powerSheet; state.captainCanon.affinity = 'Energia Vital'; state.captainCanon.chosenArc1Fruit = 'Logia — Mera Mera no Mi (fogo)';`, sb);
      return true;
    } });
    return W.UVP_POWER_ENGINE.getPowerSheet();
  }],
  ['poder: criar ficha (Energia Vital + Logia)', () => W.UVP_POWER_ENGINE.setupPowerSheet({ affinityId: 'ki', fruit: 'Logia — Mera Mera no Mi (fogo)' })],
  ['poder: técnica fora do combate', () => W.UVP_POWER_ENGINE.useTechnique('KIX-02')],
  ['poder: treino', () => W.UVP_POWER_ENGINE.trainSystem('ki', 'Teste')],
  ['poder: turno de combate com técnica', () => W.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', powerTechniqueId: 'KIX-02' })],
  // A recarga diária ouve WORLD_DAYS_ADVANCED; os outros ouvintes desse evento são do relógio, testados à parte.
  ['poder: recarga por dia e por descanso', () => { W.UVP_POWER_ENGINE.regenEnergy(35); W.UVP_COMBAT_RESOLVER.restPlayer(); }],
  ['poder: leituras (ficha, eixos, resumo, regra)', () => { W.UVP_POWER_ENGINE.getPowerSheet(); W.UVP_POWER_ENGINE.computePlayerAxes(); W.UVP_POWER_ENGINE.getNarrativeSummary(); W.UVP_POWER_ENGINE.checkTechnique('KIX-08'); }]
];

let failed = 0;
for (const [name, fn] of ACTIONS) {
  guard.reset();
  fn();
  const writes = guard.writes();
  if (writes.length === 0) {
    console.log('APROVADO:', name);
  } else {
    failed += 1;
    console.log('FALHOU:', name, '—', writes.length, 'escrita(s) fora de transação');
    summarizeWrites(writes).slice(0, 15).forEach(l => console.log('   ' + l));
  }
}

// Rollback: uma ação que falha no meio não deixa rastro nas fatias de economia.
const before = JSON.stringify(vm.runInContext('({ b: state.meta.berries, h: state.meta.hull, w: state.enginesV6.craft.wear })', sb));
const res = W.UVP_TRANSACTION_ENGINE.run({
  name: 'Desgaste seguido de falha',
  engines: ['UVP_CRAFT_ENGINE'],
  execute: () => { W.UVP_CRAFT_ENGINE.applyWear('hull', 20); throw new Error('falha simulada'); }
});
assert.equal(res.ok, false);
assert.equal(JSON.stringify(vm.runInContext('({ b: state.meta.berries, h: state.meta.hull, w: state.enginesV6.craft.wear })', sb)), before);
console.log('APROVADO: desgaste dentro de transação que falha é revertido');

// Espelho não é cópia: escrever no campo antigo grava no dono, e reinstalar os espelhos
// (como depois de carregar um save) não muda a versão nem o histórico.
const v0 = vm.runInContext('state._uvpTxVersion', sb);
const h0 = W.UVP_TRANSACTION_ENGINE.getHistory().length;
vm.runInContext('UVP_SLICES.install(state)', sb);
assert.equal(vm.runInContext('state._uvpTxVersion', sb), v0);
assert.equal(W.UVP_TRANSACTION_ENGINE.getHistory().length, h0);
assert.equal(vm.runInContext('state.meta.hull === state.enginesV6.craft.wear.hull && state.shipParts.casco === state.enginesV6.craft.wear.hull', sb), true);
console.log('APROVADO: espelhos do casco leem do dono e reinstalar não muda a versão do save');

guard.uninstall();
assert.equal(failed, 0, failed + ' ação(ões) escreveram em state fora de transação');
console.log(`\nTodas as ${ACTIONS.length + 2} verificações de transação passaram.`);
