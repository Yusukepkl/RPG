#!/usr/bin/env node
// Pacote D da auditoria: fonte única de estado.
// Cobre o save único (um só IndexedDB e um só formato de slot, com migração dos formatos
// antigos), as fatias com dono único (UVP_SLICES) e as escritas de 04/05 dentro de transação.
// Roda em VM Node, sem servidor. Uso: node scripts/test-pacote-d.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const ROOT = process.cwd();
const MODULES = [
  '01-state-and-world-catalogs.js', '02-rules-and-power-catalogs.js', '03-rules-authority.js',
  '04-core-engines.js', '05-systemic-engines-v5.js', '06-voice-audio-engine.js',
  '07-narrative-engine.js', '08-ui-renderers.js', '09-hubs-and-architecture.js',
  '12-core-infra-v5.js', '11-expansion-engines-v6.js', '13-unified-ui-and-aliases.js',
  '10-app-bootstrap.js'
];
const SOURCES = MODULES.map(m => [m, fs.readFileSync(path.join(ROOT, 'public/js', m), 'utf8')]);
const STORAGE_KEY = 'uma_vida_de_pirata_mundo_vivo_v2';

/**
 * IndexedDB em memória que separa os bancos pelo nome, para provar que só um banco é usado.
 * @param {Map<string, unknown>} backing chave "<banco>|<loja>:<chave>" -> valor
 */
function createNamedMockIndexedDb(backing) {
  const opened = new Set();
  const deleted = [];
  return {
    _opened: opened,
    _deleted: deleted,
    open(name) {
      opened.add(name);
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      const storeKey = (s) => name + '|__store:' + s;
      const db = {
        name,
        objectStoreNames: { contains: (s) => backing.has(storeKey(s)) },
        createObjectStore(s) { backing.set(storeKey(s), true); return {}; },
        transaction(storeName) {
          const tx = { oncomplete: null, onerror: null };
          const k = (key) => name + '|' + storeName + ':' + key;
          tx.objectStore = () => ({
            put(val, key) { backing.set(k(key), JSON.parse(JSON.stringify(val))); queueMicrotask(() => tx.oncomplete && tx.oncomplete()); },
            get(key) {
              const g = { result: undefined, onsuccess: null };
              queueMicrotask(() => { const v = backing.get(k(key)); g.result = v === undefined ? undefined : JSON.parse(JSON.stringify(v)); if (g.onsuccess) g.onsuccess(); });
              return g;
            },
            delete(key) { backing.delete(k(key)); queueMicrotask(() => tx.oncomplete && tx.oncomplete()); }
          });
          return tx;
        },
        close() {}
      };
      req.result = db;
      queueMicrotask(() => {
        if (req.onupgradeneeded) req.onupgradeneeded({ target: req });
        if (req.onsuccess) req.onsuccess({ target: req });
      });
      return req;
    },
    deleteDatabase(name) {
      const req = { onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        for (const key of [...backing.keys()]) if (key.startsWith(name + '|')) backing.delete(key);
        deleted.push(name);
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    }
  };
}

function makeEl() {
  return {
    style: {}, dataset: {}, innerHTML: '', textContent: '', className: '', value: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {}, insertBefore() {}, prepend() {}, remove() {},
    setAttribute() {}, getAttribute() { return ''; }, addEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; }
  };
}

/**
 * Sobe o jogo inteiro numa VM com localStorage e IndexedDB próprios.
 * @param {{ storage?: Map<string,string>, idb?: Map<string,unknown> }} [opts]
 */
function boot(opts = {}) {
  const storage = opts.storage || new Map();
  const idbBacking = opts.idb || new Map();
  const indexedDB = createNamedMockIndexedDb(idbBacking);
  const sb = {
    console, queueMicrotask, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    performance: { now: () => Date.now() },
    localStorage: {
      get length() { return storage.size; },
      key: (i) => [...storage.keys()][i] || null,
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); }
    },
    indexedDB,
    document: { body: makeEl(), head: makeEl(), documentElement: makeEl(), addEventListener() {}, getElementById: () => makeEl(), querySelector: () => null, querySelectorAll: () => [], createElement: makeEl },
    location: { href: 'http://localhost:3000/game.html', pathname: '/game.html', search: '' },
    navigator: { userAgent: 'node-test-pacote-d' },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    showToast() {}
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  for (const [name, code] of SOURCES) vm.runInContext(code, sb, { filename: name });
  const run = (code) => vm.runInContext(code, sb);
  // Mesma hidratação de dados que o boot real faz no DOMContentLoaded (10-app-bootstrap.js).
  run(`
    if (typeof ensureItemsCatalog === 'function') ensureItemsCatalog();
    if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
    if (typeof hydrateAllProfiles === 'function') hydrateAllProfiles();
    ensureVideoIntegrationState();
    ensureLongCampaignSystems();
    UVP_SYSTEMIC_ENGINES.ensureState();
    UVP_ENGINES_V6.ensureState();
    if (window.UVP_WORLD_SYNC && typeof UVP_WORLD_SYNC.reconcileAll === 'function') UVP_WORLD_SYNC.reconcileAll();
  `);
  return { sb, run, storage, idbBacking, indexedDB };
}

/** Um estado salvo de verdade (com progresso), serializado como os saves antigos gravavam. */
function legacyStateJson(crewName, worldDay) {
  const { run } = boot();
  run(`state.meta.crewName = ${JSON.stringify(crewName)}; state.worldDay = ${worldDay}; state.meta.sceneNumber = 7;`);
  return run('JSON.stringify(state)');
}

const results = [];
async function test(id, name, fn) {
  try {
    await fn();
    results.push({ id, ok: true });
    console.log(`PASS [${id}] ${name}`);
  } catch (err) {
    results.push({ id, ok: false });
    console.error(`FAIL [${id}] ${name}\n  ${err && err.stack ? err.stack : err}`);
  }
}
const flush = (env) => env.run('UVP_PERSISTENCE.flushIdb()');

// ---------------------------------------------------------------------------
// D1. Save único
// ---------------------------------------------------------------------------
await test('D1-01', 'O jogo só abre o banco IndexedDB único e o banco antigo uvp_db_v2 é apagado no boot', async () => {
  const env = boot();
  env.run('state.meta.crewName = "Banco Único"; state.worldDay = 3; saveState({ forceIdb: true }); saveToCampaignSlot(2);');
  await flush(env);
  assert.deepEqual([...env.indexedDB._opened], ['uma-vida-de-pirata-db']);
  assert.ok(env.indexedDB._deleted.includes('uvp_db_v2'));
  const keys = [...env.idbBacking.keys()].filter(k => !k.includes('__store'));
  assert.ok(keys.length > 0 && keys.every(k => k.startsWith('uma-vida-de-pirata-db|saves:')), keys.join(', '));
  assert.ok(keys.includes('uma-vida-de-pirata-db|saves:uvp_slot_2'));
  const desc = env.run('adb50DescribeDb()');
  assert.equal(desc.name, 'uma-vida-de-pirata-db');
  assert.deepEqual([...desc.stores], ['saves']);
  assert.equal(env.run('typeof adb50OpenDbV2'), 'undefined');
});

await test('D1-02', 'Salvar slot grava só uvp_slot_N (envelope com checksum), nunca as chaves antigas', async () => {
  const env = boot();
  env.run('state.meta.crewName = "Formato Único"; saveToCampaignSlot(1);');
  await flush(env);
  const slotKeys = [...env.storage.keys()].filter(k => /slot_\d$/.test(k));
  assert.deepEqual(slotKeys, ['uvp_slot_1']);
  const env1 = JSON.parse(env.storage.get('uvp_slot_1'));
  assert.equal(env1.__uvpSlotEnvelope, true);
  assert.equal(env1.slot, 1);
  assert.equal(env1.payload.meta.crewName, 'Formato Único');
  assert.equal(env.run('UVP_SAVE_KEYS.slot(1)'), 'uvp_slot_1');
  assert.equal(env.run('UVP.storage.keys.main'), STORAGE_KEY);
});

await test('D1-03', 'Boot migra o slot legado <STORAGE_KEY>_slot_N para uvp_slot_N e apaga a chave antiga', async () => {
  const storage = new Map([[STORAGE_KEY + '_slot_2', legacyStateJson('Bando Antigo', 41)]]);
  const env = boot({ storage });
  await flush(env);
  assert.equal(storage.has(STORAGE_KEY + '_slot_2'), false);
  const env2 = JSON.parse(storage.get('uvp_slot_2'));
  assert.equal(env2.__uvpSlotEnvelope, true);
  assert.equal(env2.payload.meta.crewName, 'Bando Antigo');
  const status = env.run('UVP_PERSISTENCE.getStatus().slotMigration');
  assert.equal(status.slots.find(s => s.slot === 2).action, 'migrated');
  const listed = env.run('listSaveSlots()').find(s => s.slot === 2);
  assert.equal(listed.occupied, true);
  assert.equal(listed.info.day, 41);
  const loaded = await env.run('UVP_PERSISTENCE.loadSlot(2)');
  assert.equal(loaded.ok, true);
  assert.equal(env.run('state.meta.crewName'), 'Bando Antigo');
  assert.ok(env.idbBacking.has('uma-vida-de-pirata-db|saves:uvp_slot_2'), 'migração também espelha no IndexedDB');
});

await test('D1-04', 'Boot migra uvp_v4_slot_N e embrulha estado cru deixado em uvp_slot_N', async () => {
  const storage = new Map([
    ['uvp_v4_slot_3', legacyStateJson('Bando V4', 12)],
    ['uvp_slot_1', legacyStateJson('Estado Cru', 5)]
  ]);
  const env = boot({ storage });
  await flush(env);
  assert.equal(storage.has('uvp_v4_slot_3'), false);
  assert.equal(JSON.parse(storage.get('uvp_slot_3')).payload.meta.crewName, 'Bando V4');
  const s1 = JSON.parse(storage.get('uvp_slot_1'));
  assert.equal(s1.__uvpSlotEnvelope, true);
  assert.equal(s1.payload.meta.crewName, 'Estado Cru');
  const actions = env.run('UVP_PERSISTENCE.getStatus().slotMigration.slots');
  assert.equal(actions.find(s => s.slot === 1).action, 'wrapped');
  assert.equal(actions.find(s => s.slot === 3).action, 'migrated');
});

await test('D1-05', 'Slot novo íntegro vence a cópia antiga, que é apagada; migração é idempotente', async () => {
  const first = boot();
  first.run('state.meta.crewName = "Atual"; saveToCampaignSlot(1);');
  const storage = new Map(first.storage);
  storage.set(STORAGE_KEY + '_slot_1', legacyStateJson('Cópia Velha', 2));
  const env = boot({ storage });
  await flush(env);
  assert.equal(storage.has(STORAGE_KEY + '_slot_1'), false);
  assert.equal(JSON.parse(storage.get('uvp_slot_1')).payload.meta.crewName, 'Atual');
  const before = storage.get('uvp_slot_1');
  const again = env.run('UVP_PERSISTENCE.migrateLegacySaves()');
  assert.equal(again.slots.every(s => s.action === 'none'), true);
  assert.equal(storage.get('uvp_slot_1'), before);
});

await test('D1-06', 'Sem cópia íntegra, a migração não apaga nada (dado corrompido fica para diagnóstico)', async () => {
  const storage = new Map([
    ['uvp_slot_2', '{quebrado'],
    [STORAGE_KEY + '_slot_2', '{também quebrado']
  ]);
  const env = boot({ storage });
  await flush(env);
  assert.equal(storage.get('uvp_slot_2'), '{quebrado');
  assert.equal(storage.get(STORAGE_KEY + '_slot_2'), '{também quebrado');
  assert.equal(env.run('UVP_PERSISTENCE.getStatus().slotMigration.slots').find(s => s.slot === 2).action, 'kept-corrupt');
  const listed = env.run('listSaveSlots()').find(s => s.slot === 2);
  assert.equal(listed.corrupted, true);
  assert.equal(listed.occupied, false);
});

await test('D1-07', 'Fora da migração, estado cru em uvp_slot_N não é aceito; o load cai na cópia do IndexedDB', async () => {
  const env = boot();
  env.run('state.meta.crewName = "No IndexedDB"; saveToCampaignSlot(2);');
  await flush(env);
  env.storage.set('uvp_slot_2', legacyStateJson('Gravado por fora', 9));
  env.run('state.meta.crewName = "Outro"');
  assert.equal(env.run('listSaveSlots()').find(s => s.slot === 2).corrupted, true);
  const res = await env.run('UVP_PERSISTENCE.loadSlot(2)');
  assert.equal(res.ok, true);
  assert.equal(res.source, 'indexedDB-fallback');
  assert.equal(env.run('state.meta.crewName'), 'No IndexedDB');
});

await test('D1-08', 'Duplicar e exportar slot usam o formato único (envelope reescrito com o slot de destino)', async () => {
  const env = boot();
  env.run('state.meta.crewName = "Original"; state.worldDay = 17; saveToCampaignSlot(1); UVP_STORE.setSlotMeta(1, { name: "Campanha A" });');
  await flush(env);
  const dup = await env.run('UVP_STORE.duplicateSlot(1, 3)');
  assert.equal(dup.ok, true);
  const s3 = JSON.parse(env.storage.get('uvp_slot_3'));
  assert.equal(s3.slot, 3);
  assert.equal(s3.payload.meta.crewName, 'Original');
  assert.equal(s3.savedAt, JSON.parse(env.storage.get('uvp_slot_1')).savedAt, 'data do save original preservada');
  assert.ok(env.idbBacking.has('uma-vida-de-pirata-db|saves:uvp_slot_3'));
  assert.equal(env.run('UVP_STORE.getSlotMeta(3).name'), 'Campanha A (Cópia)');
  const bundle = env.run('UVP_STORE.exportSlotBundle(3)');
  assert.equal(bundle.slot, 3);
  assert.equal(bundle.checksum, s3.checksum);
  assert.equal(bundle.payload.worldDay, 17);
  assert.equal(env.run('UVP_STORE.exportAllSlotsBundle().slots.length'), 2);
  const bad = await env.run('UVP_STORE.duplicateSlot(2, 1)');
  assert.equal(bad.ok, false);
});

// ---------------------------------------------------------------------------
// D2. Fatias com dono único sobrevivem ao save único
// ---------------------------------------------------------------------------
await test('D2-01', 'Depois de salvar e carregar o slot, os campos antigos continuam espelhos do dono', async () => {
  const env = boot();
  env.run(`state.meta.hull = 61; state.meta.supplies = 44; state.survivalState.water = 52; saveToCampaignSlot(1);`);
  await flush(env);
  env.run(`state.meta.hull = 99; state.meta.supplies = 99;`);
  const res = await env.run('UVP_PERSISTENCE.loadSlot(1)');
  assert.equal(res.ok, true);
  const snap = env.run(`({
    hull: state.enginesV6.craft.wear.hull, metaHull: state.meta.hull, casco: state.shipParts.casco,
    supplies: state.meta.supplies, rations: state.survivalState.rations, water: state.survivalState.water,
    hullIsMirror: typeof Object.getOwnPropertyDescriptor(state.meta, 'hull').get === 'function'
  })`);
  assert.equal(snap.hull, 61);
  assert.equal(snap.metaHull, 61);
  assert.equal(snap.casco, 61);
  assert.equal(snap.supplies, 44);
  assert.equal(snap.rations, 44);
  assert.equal(snap.water, 52);
  assert.equal(snap.hullIsMirror, true);
  env.run('state.shipParts.casco = 30');
  assert.equal(env.run('state.enginesV6.craft.wear.hull'), 30, 'escrever no espelho grava no dono');
});

await test('D2-02', 'O envelope do slot grava o valor do dono (não o acessor) e o checksum confere', async () => {
  const env = boot();
  env.run('state.meta.hull = 47; saveToCampaignSlot(3);');
  const envl = JSON.parse(env.storage.get('uvp_slot_3'));
  assert.equal(envl.payload.enginesV6.craft.wear.hull, 47);
  assert.equal(envl.payload.meta.hull, 47);
  assert.equal(env.run('_uvpComputeFnv1a')(JSON.stringify(envl.payload)), envl.checksum);
});

await test('D2-03', 'Mapa único: a viagem parte da ilha atual (NOT_HERE) e o arco 1 trava o mar inicial', async () => {
  const env = boot();
  const here = env.run('state.islandCode');
  const res = env.run(`UVP_VOYAGE_ENGINE.startVoyage('LOC-002', 'LOC-012', false)`);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'NOT_HERE');
  assert.equal(env.run('state.islandCode'), here, 'recusa não move o navio');
  const landmarks = env.run('ATLAS_LANDMARKS.map(l => l.locId)');
  assert.ok(landmarks.includes('LOC-001') && landmarks.includes('LOC-012'));
  assert.equal(env.run(`state.enginesV6.voyage.currentLocId === state.islandCode || typeof state.enginesV6.voyage.currentLocId === 'string'`), true);
});

// ---------------------------------------------------------------------------
// D3. Escritas de 04 e 05 dentro de transação
// ---------------------------------------------------------------------------
// A renderização (08/09) ainda cria estado e é o passo 12 da auditoria (PR F); aqui ela
// é desligada para medir só o que 04 e 05 escrevem.
await test('D3-01', 'Pulso, evento vivo, descanso, memória vetorial e passos dos 5 motores só escrevem em transação', async () => {
  const env = boot();
  env.run(`state.meta.berries = 500000; renderAll = function () {}; updateHeader = function () {};`);
  const guard = installTxWriteGuard(vm, env.sb, { ignore: [/^state\._uvpTxVersion$/, /^state\.txInfra(\.|$)/, /^state\.rulesAuditLog(\.|$)/, /^state\.timeControl(\.|$)/] });
  const W = env.sb.window;
  const actions = [
    ['pulso autorizado (x3)', () => { for (let i = 0; i < 3; i++) env.run(`pulseLivingWorld('manual-autorizado')`); }],
    ['pulso automático com a trava de tempo', () => env.run(`pulseLivingWorld('automático')`)],
    ['relógio +5 dias', () => env.run(`UVP_WORLD_SIM.advanceDays(5, 'teste')`)],
    ['evento vivo aleatório', () => env.run(`triggerRandomLivingEvent('teste')`)],
    ['descanso do bando', () => env.run('UVP_COMBAT_RESOLVER.takeRest()')],
    ['memória vetorial', () => env.run('syncVectorMemory()')],
    ['5 motores: save antigo sem as fatias', () => {
      W.UVP_TRANSACTION_ENGINE.run({ name: 'teste: save antigo', engines: ['TEST'], persist: false, execute: () => { env.run('delete state.sys5Engines'); return true; } });
      W.UVP_SYSTEMIC_ENGINES.ensureState();
    }],
    ['5 motores: passo de cena chamado sozinho', () => W.UVP_SYSTEMIC_ENGINES.stepOnScene(3, 'combate no porto', {})],
    ['5 motores: passo de dia chamado sozinho', () => W.UVP_SYSTEMIC_ENGINES.stepOnWorldPulse('teste')],
    ['cena completa', () => env.run(`advanceScene('Teste', 'ok', { silentRender: true })`)]
  ];
  const leaks = [];
  for (const [name, fn] of actions) {
    guard.reset();
    fn();
    const w = guard.writes();
    if (w.length) leaks.push(name + ': ' + summarizeWrites(w).slice(0, 4).join(' | '));
  }
  guard.uninstall();
  assert.deepEqual(leaks, []);
});

await test('D3-02', 'Ensure dos 5 motores sobre save completo não muda a versão nem o histórico', async () => {
  const env = boot();
  env.run('UVP_SYSTEMIC_ENGINES.ensureState()');
  const v0 = env.run('state._uvpTxVersion');
  const h0 = env.run('UVP_TRANSACTION_ENGINE.getHistory().length');
  env.run('UVP_SYSTEMIC_ENGINES.ensureState(); UVP_SYSTEMIC_ENGINES.getCompactBrief();');
  env.run('delete state.sys5Engines.diplomacy; UVP_SYSTEMIC_ENGINES.ensureState();');
  assert.equal(env.run('state._uvpTxVersion'), v0, 'fatia derivada não sobe a versão');
  assert.equal(env.run('UVP_TRANSACTION_ENGINE.getHistory().length'), h0);
  assert.equal(env.run('state.sys5Engines.diplomacy.activeTreaties'), 0);
});

await test('D3-03', 'Sem o relógio único (módulo 11) o pulso recusa, em vez de avançar o dia por fora', async () => {
  const env = boot();
  const day = env.run('state.worldDay');
  env.sb.__sim = env.sb.window.UVP_WORLD_SIM;
  env.run('window.UVP_WORLD_SIM = undefined');
  const res = env.run(`pulseLivingWorld('manual-autorizado')`);
  env.run('window.UVP_WORLD_SIM = __sim');
  assert.equal(res.ok, false);
  assert.equal(env.run('state.worldDay'), day);
});

await test('D3-04', 'Passo de cena dos 5 motores numa transação que falha é revertido', async () => {
  const env = boot();
  const before = env.run('JSON.stringify(state.sys5Engines)');
  const res = env.run(`UVP_TRANSACTION_ENGINE.run({ name: 'teste', engines: ['TEST'], execute: () => { UVP_SYSTEMIC_ENGINES.stepOnScene(9, 'combate e abordagem', {}); throw new Error('falha simulada'); } })`);
  assert.equal(res.ok, false);
  assert.equal(env.run('JSON.stringify(state.sys5Engines)'), before);
});

const failed = results.filter(r => !r.ok);
console.log(`\nPACOTE D: ${results.length - failed.length}/${results.length} aprovados`);
if (failed.length) process.exit(1);
