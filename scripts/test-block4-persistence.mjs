#!/usr/bin/env node
/**
 * Bloco 4 — Suíte de Testes de Persistência Resiliente, Migração de Schema,
 * Slots Transacionais e Auto-Recuperação Automática via IndexedDB (VM Node + Chromium CDP real).
 */
import assert from 'node:assert/strict';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const CHROME_PATH = requireChrome();
const MODULES = [
  '00-codex-dados.js',
  'codex/mundo.js',
  'codex/jutsus.js',
  'codex/lore.js',
  '01-state-and-world-catalogs.js',
  '02-rules-and-power-catalogs.js',
  '03-rules-authority.js',
  '04-core-engines.js',
  '05-systemic-engines-v5.js',
  '06-voice-audio-engine.js',
  '07-narrative-engine.js',
  '08-ui-renderers.js',
  '09-hubs-and-architecture.js',
  '10-app-bootstrap.js',
  '11-expansion-engines-v6.js',
  '12-core-infra-v5.js',
  '13-unified-ui-and-aliases.js'
];

// Mock determinístico de IndexedDB em memória para testes de VM Node
function createMockIndexedDb(backingMap = new Map()) {
  return {
    _backing: backingMap,
    open(name, version) {
      const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      const db = {
        name,
        version,
        objectStoreNames: {
          contains: (s) => backingMap.has('__store:' + s)
        },
        createObjectStore(s) {
          backingMap.set('__store:' + s, true);
          return {};
        },
        transaction(storeName) {
          if (!backingMap.has('__store:' + storeName)) {
            throw new Error('NotFoundError: objectStore ' + storeName + ' missing');
          }
          const tx = { oncomplete: null, onerror: null };
          tx.objectStore = () => ({
            put(val, key) {
              backingMap.set(storeName + ':' + key, JSON.parse(JSON.stringify(val)));
              queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
            },
            get(key) {
              const gReq = { result: undefined, onsuccess: null, onerror: null };
              queueMicrotask(() => {
                const raw = backingMap.get(storeName + ':' + key);
                gReq.result = raw !== undefined ? JSON.parse(JSON.stringify(raw)) : undefined;
                if (gReq.onsuccess) gReq.onsuccess();
              });
              return gReq;
            },
            delete(key) {
              backingMap.delete(storeName + ':' + key);
              queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
            }
          });
          return tx;
        },
        close() {}
      };
      req.result = db;
      queueMicrotask(() => {
        if (!backingMap.has('__store:saves') && req.onupgradeneeded) {
          req.onupgradeneeded({ target: req });
        }
        if (req.onsuccess) req.onsuccess({ target: req });
      });
      return req;
    }
  };
}

function createSandbox(opts = {}) {
  const storage = new Map(Object.entries(opts.initialStorage || {}));
  const idbBacking = opts.idbBacking || new Map();
  let failSetItem = opts.failSetItem || null;

  const localStorageMock = {
    get length() { return storage.size; },
    key: (i) => Array.from(storage.keys())[i] || null,
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => {
      if (failSetItem && failSetItem(k, String(v))) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      storage.set(k, String(v));
    },
    removeItem: (k) => { storage.delete(k); },
    clear: () => { storage.clear(); }
  };

  const sandbox = {
    console,
    Math, Date, JSON, Object, Array, Map, Set, String, Number, Boolean, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, isFinite,
    setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
    localStorage: localStorageMock,
    indexedDB: createMockIndexedDb(idbBacking),
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {}, remove() {}, setAttribute() {} }),
      addEventListener: () => {}
    },
    window: null,
    navigator: { userAgent: 'node-test' },
    location: { href: 'http://localhost:3000/game.html', origin: 'http://localhost:3000' },
    showToast: () => {},
    updateHeader: () => {},
    renderAll: () => {},
    updateLastSavedBadge: () => {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox._storage = storage;
  sandbox._idbBacking = idbBacking;
  sandbox._setFailSetItem = (fn) => { failSetItem = fn; };

  vm.createContext(sandbox);
  for (const mod of MODULES) {
    const code = fs.readFileSync(path.join(ROOT, 'public/js', mod), 'utf8');
    vm.runInContext(code, sandbox, { filename: mod });
  }
  vm.runInContext(`
    if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
    if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
    if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
    if (window.UVP_SYSTEMIC_ENGINES) window.UVP_SYSTEMIC_ENGINES.ensureState();
    if (window.UVP_ENGINES_V6) window.UVP_ENGINES_V6.ensureState();
    if (window.UVP_WORLD_SYNC) window.UVP_WORLD_SYNC.reconcileAll();
  `, sandbox);
  return sandbox;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error('Browser eval exception: ' + JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function waitForEndpoint(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('Timeout waiting for ' + url);
}

async function launchChrome() {
  const proc = spawn(CHROME_PATH, [
    '--headless=new', '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--disable-gpu', '--remote-debugging-port=0', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsEndpoint = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const port = new URL(wsEndpoint).port;
  const targets = await (await waitForEndpoint(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  return { proc, cdp: new CdpClient(pageTarget.webSocketDebuggerUrl) };
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`FAIL: ${name}\n  -> ${err.stack || err.message}`);
  }
}

// =========================================================================
// PARTE A: TESTES DETERMINÍSTICOS EM VM NODE
// =========================================================================

await test('1. Migração segura de schema legado (v1 -> v3) preserva progresso, travas canônicas e 13 motores', () => {
  const sb = createSandbox();
  const stateRefBefore = vm.runInContext('state', sb);
  const legacyV1Save = {
    schemaVersion: 1,
    worldDay: 9,
    meta: {
      crewName: 'Piratas da Aurora',
      sceneNumber: 4,
      campaignStarted: true,
      berries: 85000
    },
    timeControl: { agesLocked: false }, // adulterado no save legado
    locks: {
      grandLineLockedUntilReady: true, // adulterado no save legado
      sameWorldNoMultiverse: false // adulterado no save legado
    },
    crew: [{ id: 'c1', name: 'Kael', role: 'Navegador', voiceActor: 'Lucas Ferraz' }],
    journal: [{ scene: 1, decision: 'Zarpar', consequence: 'Rota aberta' }]
  };
  const applyRes = sb.window.UVP_PERSISTENCE.applyStateTransactional(legacyV1Save, {
    snapshotName: 'test-v1-migration',
    label: 'Migração v1'
  });
  assert.equal(applyRes.ok, true, 'applyStateTransactional deve aprovar save v1');

  const check = vm.runInContext(`({
    sameRef: state === __ref,
    schemaVersion: state.schemaVersion,
    migratedFrom: state.meta.schemaMigratedFrom,
    worldDay: state.worldDay,
    sceneNumber: state.meta.sceneNumber,
    crewName: state.meta.crewName,
    crewLen: state.crew.length,
    journalLen: state.journal.length,
    hasColdArchive: Array.isArray(state.coldSceneArchive),
    hasEventWitnessMap: typeof state.eventWitnessMap === 'object' && state.eventWitnessMap !== null,
    hasEnginesV6: Boolean(state.enginesV6 && state.enginesV6.voyage),
    hasTxInfra: Boolean(state.txInfra && state.txInfra.causalityGraph),
    agesLocked: state.timeControl.agesLocked,
    grandLineLocked: state.locks.grandLineLockedUntilReady,
    sameWorldNoMultiverse: state.locks.sameWorldNoMultiverse,
    locksCount: Object.keys(state.locks || {}).length,
    enginesHealthCount: window.UVP_WORLD_CODEX.getSystemHealthReport().engines.length
  })`, Object.assign(sb, { __ref: stateRefBefore }));

  assert.equal(check.sameRef, true, 'state deve ser atualizado in-place sem quebrar referências');
  assert.equal(check.schemaVersion, 4, 'schemaVersion deve ser 4');
  assert.equal(check.migratedFrom, 1, 'schemaMigratedFrom deve registrar origem v1');
  assert.equal(check.worldDay, 9);
  assert.equal(check.sceneNumber, 4);
  assert.equal(check.crewName, 'Piratas da Aurora');
  assert.equal(check.crewLen, 1);
  assert.equal(check.journalLen, 1);
  assert.equal(check.hasColdArchive, true);
  assert.equal(check.hasEventWitnessMap, true);
  assert.equal(check.hasEnginesV6, true);
  assert.equal(check.hasTxInfra, true);
  assert.equal(check.agesLocked, true, 'agesLocked deve ser restaurado para true');
  assert.equal(check.grandLineLocked, false, 'grandLineLockedUntilReady deve permanecer false');
  assert.equal(check.sameWorldNoMultiverse, true, 'trava canônica sameWorldNoMultiverse preservada');
  assert.equal(check.locksCount, EXPECTED_CANON_LOCKS, 'todas as travas canônicas preservadas');
  assert.equal(check.enginesHealthCount, 13, 'health.engines.length deve permanecer 13');
});

await test('2. localStorage corrompido gera backup *_corrupted_backup, protege IDB no boot e auto-recupera do IndexedDB', async () => {
  // Sessão 1: cria progresso real e espelha no IndexedDB
  const sharedIdb = new Map();
  const sb1 = createSandbox({ idbBacking: sharedIdb });
  vm.runInContext(`
    state.meta.crewName = 'Frota Maré Viva';
    state.meta.campaignStarted = true;
    state.meta.sceneNumber = 3;
    state.worldDay = 5;
    state.meta.berries = 42000;
    saveState();
  `, sb1);
  await sb1.window.UVP_PERSISTENCE.flushIdb();

  // Sessão 2: localStorage corrompido com JSON quebrado, mesmo IndexedDB
  const brokenRaw = '{"meta":{"crewName":"Quebrado", INVALID_JSON';
  const sb2 = createSandbox({
    initialStorage: { uma_vida_de_pirata_mundo_vivo_v2: brokenRaw },
    idbBacking: sharedIdb
  });

  // Antes do boot auto-recovery, um saveState incidental em estado vazio NÃO pode sobrescrever o IDB!
  const bootBefore = sb2.window.UVP_PERSISTENCE.getStatus();
  assert.equal(bootBefore.source, 'corrupted_storage');
  assert.equal(bootBefore.corruptedBackupSaved, true);
  assert.equal(bootBefore.idbRecoveryPending, true);
  assert.equal(sb2._storage.get('uma_vida_de_pirata_mundo_vivo_v2_corrupted_backup'), brokenRaw);

  // Simula save incidental antes de attemptBootAutoRecovery
  vm.runInContext('saveState();', sb2);
  await sb2.window.UVP_PERSISTENCE.flushIdb();

  // Agora executa boot auto-recovery
  const rec = await sb2.window.UVP_PERSISTENCE.attemptBootAutoRecovery();
  assert.equal(rec.recovered, true, 'deve recuperar automaticamente do IndexedDB');
  assert.equal(rec.sceneNumber, 3);
  assert.equal(rec.worldDay, 5);

  const recovered = vm.runInContext('({ crewName: state.meta.crewName, scene: state.meta.sceneNumber, day: state.worldDay, berries: state.meta.berries, status: window.UVP_PERSISTENCE.getStatus() })', sb2);
  assert.equal(recovered.crewName, 'Frota Maré Viva');
  assert.equal(recovered.scene, 3);
  assert.equal(recovered.day, 5);
  assert.equal(recovered.berries, 42000);
  assert.equal(recovered.status.recoveredFromIdb, true);
  assert.equal(recovered.status.idbRecoveryPending, false);
  // localStorage também foi reparado
  const repairedLs = JSON.parse(sb2._storage.get('uma_vida_de_pirata_mundo_vivo_v2'));
  assert.equal(repairedLs.meta.crewName, 'Frota Maré Viva');
});

await test('3. Envelope IndexedDB primário adulterado cai com segurança no espelho secundário _last_good', async () => {
  const sharedIdb = new Map();
  const sb1 = createSandbox({ idbBacking: sharedIdb });
  vm.runInContext(`
    state.meta.crewName = 'Corsários do Espelho';
    state.meta.campaignStarted = true;
    state.meta.sceneNumber = 6;
    state.worldDay = 11;
    saveState();
  `, sb1);
  await sb1.window.UVP_PERSISTENCE.flushIdb();

  // Adultera o payload do registro primário no IDB mantendo o checksum antigo -> mismatch!
  const primary = sharedIdb.get('saves:uma_vida_de_pirata_mundo_vivo_v2');
  assert.ok(primary && primary.__uvpEnvelope && primary.checksum, 'envelope primário deve ter checksum');
  primary.payload.meta.berries = 999999999; // tamper sem recalcular checksum
  sharedIdb.set('saves:uma_vida_de_pirata_mundo_vivo_v2', primary);

  // Boot com localStorage vazio deve ignorar primário corrompido e restaurar _last_good!
  const sb2 = createSandbox({ idbBacking: sharedIdb });
  const rec = await sb2.window.UVP_PERSISTENCE.attemptBootAutoRecovery();
  assert.equal(rec.recovered, true);
  assert.equal(rec.key, 'uma_vida_de_pirata_mundo_vivo_v2_last_good');
  assert.equal(vm.runInContext('state.meta.crewName', sb2), 'Corsários do Espelho');
  assert.equal(vm.runInContext('state.meta.sceneNumber', sb2), 6);
});

await test('4. Slots transacionais (1-3) com checksum FNV-1a e fallback automático do IndexedDB quando adulterados no localStorage', async () => {
  const sb = createSandbox();
  const refBefore = vm.runInContext('state', sb);
  vm.runInContext(`
    state.meta.crewName = 'Slot Alpha';
    state.meta.sceneNumber = 2;
    state.worldDay = 4;
    state.meta.berries = 15000;
  `, sb);
  const saveRes = sb.saveToCampaignSlot(1);
  assert.equal(saveRes.ok, true);
  assert.ok(saveRes.checksum && saveRes.checksum.startsWith('CHK-'));
  await sb.window.UVP_PERSISTENCE.flushIdb();

  // Avança campanha além do Slot 1
  vm.runInContext(`
    state.meta.crewName = 'Depois do Slot';
    state.meta.sceneNumber = 8;
    state.worldDay = 14;
  `, sb);

  // Corrompe o Slot 1 no localStorage (checksum inválido em ambas as chaves)
  const tampered = JSON.parse(sb._storage.get('uvp_slot_1'));
  tampered.payload.meta.berries = 77777777;
  sb._storage.set('uvp_slot_1', JSON.stringify(tampered));
  sb._storage.set('uma_vida_de_pirata_mundo_vivo_v2_slot_1', '{corrupted_json');

  const slotsList = sb.listSaveSlots();
  assert.equal(slotsList[0].corrupted, true, 'listSaveSlots deve sinalizar slot corrompido sem quebrar');

  const loadRes = await sb.window.UVP_PERSISTENCE.loadSlot(1);
  assert.equal(loadRes.ok, true, 'loadSlot deve recuperar via fallback IndexedDB');
  assert.equal(loadRes.source, 'indexedDB-fallback');
  assert.equal(loadRes.recoveredFromCorruption, true);
  assert.equal(vm.runInContext('state === __r', Object.assign(sb, { __r: refBefore })), true, 'state mantido in-place');
  assert.equal(vm.runInContext('state.meta.crewName', sb), 'Slot Alpha');
  assert.equal(vm.runInContext('state.meta.berries', sb), 15000);
  assert.equal(vm.runInContext('state.meta.sceneNumber', sb), 2);
});

await test('5. Sem espaço no localStorage: o save fica no IndexedDB, a cópia velha sai e o jogo reabre na cena certa', async () => {
  const idb = new Map();
  const sb = createSandbox({ idbBacking: idb });
  vm.runInContext(`state.started = true; state.meta.crewName = 'Campanha Longa'; state.meta.sceneNumber = 2; saveState();`, sb);
  await sb.window.UVP_PERSISTENCE.flushIdb();
  assert.ok(sb._storage.get('uma_vida_de_pirata_mundo_vivo_v2'), 'cena 2 no localStorage');

  sb._setFailSetItem((key) => key === 'uma_vida_de_pirata_mundo_vivo_v2');
  assert.equal(vm.runInContext('state.meta.sceneNumber = 65; saveState()', sb), true, 'o save vai para o IndexedDB');
  await sb.window.UVP_PERSISTENCE.flushIdb();
  assert.equal(sb._storage.get('uma_vida_de_pirata_mundo_vivo_v2') ?? null, null, 'a cópia da cena 2 não fica para trás');
  assert.equal(sb.window.UVP_PERSISTENCE.getStatus().saveHealth, 'indexedDB');

  const sb2 = createSandbox({ idbBacking: idb });
  const rec = await sb2.window.UVP_PERSISTENCE.attemptBootAutoRecovery();
  assert.equal(rec.recovered, true);
  assert.equal(vm.runInContext('state.meta.sceneNumber', sb2), 65);
});

await test('6. Reset intencional salva snapshot pré-reset, limpa _last_good e não ressuscita campanha após reload', async () => {
  const sharedIdb = new Map();
  const sb1 = createSandbox({ idbBacking: sharedIdb });
  vm.runInContext(`
    state.meta.crewName = 'Campanha Antiga';
    state.meta.campaignStarted = true;
    state.meta.sceneNumber = 5;
    state.worldDay = 7;
    saveState();
  `, sb1);
  await sb1.window.UVP_PERSISTENCE.flushIdb();

  // Reset intencional
  const resetRes = sb1.window.UVP_PERSISTENCE.resetCampaignTransactional();
  assert.equal(resetRes.ok, true);
  await sb1.window.UVP_PERSISTENCE.flushIdb();
  assert.equal(vm.runInContext('state.meta.sceneNumber', sb1), 0);
  assert.equal(vm.runInContext('state.worldDay', sb1), 1);
  assert.ok(sb1._storage.get('uvp_pre_reset_backup'), 'snapshot pré-reset salvo no localStorage');

  // Novo boot mesmo limpando localStorage NÃO deve ressuscitar Campanha Antiga
  const sb2 = createSandbox({ idbBacking: sharedIdb });
  const rec = await sb2.window.UVP_PERSISTENCE.attemptBootAutoRecovery();
  assert.equal(rec.recovered, false, 'após reset intencional, reload não deve ressuscitar campanha antiga');
  assert.equal(vm.runInContext('state.meta.sceneNumber', sb2), 0);
  assert.equal(vm.runInContext('state.worldDay', sb2), 1);
});

// =========================================================================
// PARTE B: NAVEGADOR CHROMIUM REAL (IndexedDB nativo + reload real)
// =========================================================================
let chrome = null;
try {
  await waitForEndpoint('http://localhost:3000/game.html', 8000);
  chrome = await launchChrome();
  const { cdp } = chrome;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  const jsErrors = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.method === 'Runtime.exceptionThrown') jsErrors.push(msg.params);
  });

  async function navigateAndWaitReady(url, useReload = false) {
    const loadPromise = new Promise((resolve) => {
      const handler = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.method === 'Page.loadEventFired') {
          cdp.ws.removeEventListener('message', handler);
          resolve();
        }
      };
      cdp.ws.addEventListener('message', handler);
    });
    if (useReload) {
      await cdp.send('Page.reload', { ignoreCache: true });
    } else {
      await cdp.send('Page.navigate', { url });
    }
    await loadPromise;
    for (let i = 0; i < 60; i++) {
      const ready = await cdp.eval(`Boolean(window.UVP_PERSISTENCE && document.getElementById('tab-jogar'))`);
      if (ready) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await cdp.eval(`window.UVP_PERSISTENCE ? window.UVP_PERSISTENCE.readyPromise : null`);
  }

  await test('7. [Chromium Real] Auto-recuperação após localStorage.clear() + reload real usando IndexedDB nativo', async () => {
    await navigateAndWaitReady('http://localhost:3000/game.html');
    // Limpa estado anterior e cria campanha real com progresso
    await cdp.eval(`(async () => {
      window.UVP_PERSISTENCE.resetCampaignTransactional();
      await window.UVP_PERSISTENCE.flushIdb();
      state.meta.crewName = 'Veleiro Indestrutível';
      state.meta.captainName = 'Luan';
      state.meta.campaignStarted = true;
      advanceScene('Zarpar de madrugada', 'A tripulação solta as amarras sob neblina leve.');
      advanceScene('Explorar docas do norte', 'O capitão investiga rumores locais.');
      await window.UVP_PERSISTENCE.flushIdb();
      // Apaga completamente localStorage simulando limpeza do navegador
      localStorage.clear();
      return { cleared: localStorage.getItem(STORAGE_KEY) === null };
    })()`);

    // Reload real do navegador
    await navigateAndWaitReady('http://localhost:3000/game.html', true);
    const after = await cdp.eval(`({
      crewName: state.meta.crewName,
      sceneNumber: state.meta.sceneNumber,
      worldDay: state.worldDay,
      boot: window.UVP_PERSISTENCE.getStatus(),
      lsRestored: Boolean(localStorage.getItem(STORAGE_KEY))
    })`);

    assert.equal(after.boot.recoveredFromIdb, true, 'deve ter recuperado automaticamente do IndexedDB nativo');
    assert.equal(after.crewName, 'Veleiro Indestrutível');
    assert.ok(after.sceneNumber >= 2, 'cenas preservadas após localStorage.clear() + reload');
    assert.equal(after.lsRestored, true, 'localStorage reconstruído após auto-recuperação');
  });

  await test('8. [Chromium Real] Auto-recuperação após corrupção de JSON no localStorage + reload real', async () => {
    await cdp.eval(`(() => {
      localStorage.setItem(STORAGE_KEY, '{JSON_CORROMPIDO_PROPOSITAL');
    })()`);
    await navigateAndWaitReady('http://localhost:3000/game.html', true);
    const after = await cdp.eval(`({
      crewName: state.meta.crewName,
      sceneNumber: state.meta.sceneNumber,
      boot: window.UVP_PERSISTENCE.getStatus(),
      corruptBackup: localStorage.getItem(STORAGE_KEY + '_corrupted_backup')
    })`);
    assert.equal(after.boot.source, 'corrupted_storage');
    assert.equal(after.boot.recoveredFromIdb, true);
    assert.equal(after.corruptBackup, '{JSON_CORROMPIDO_PROPOSITAL');
    assert.equal(after.crewName, 'Veleiro Indestrutível');
    assert.ok(after.sceneNumber >= 2);
  });

  await test('9. [Chromium Real] Slot 2 salvo, corrompido no localStorage e restaurado via IndexedDB nativo sem erros JS', async () => {
    const res = await cdp.eval(`(async () => {
      const sRes = window.UVP_PERSISTENCE.saveSlot(2);
      await window.UVP_PERSISTENCE.flushIdb();
      state.meta.crewName = 'Estado Alterado Temporário';
      localStorage.setItem('uvp_slot_2', '{corrupted_slot_2');
      localStorage.setItem(STORAGE_KEY + '_slot_2', '{corrupted_slot_2');
      const lRes = await window.UVP_PERSISTENCE.loadSlot(2);
      return { sRes, lRes, crewName: state.meta.crewName, sceneNumber: state.meta.sceneNumber };
    })()`);
    assert.equal(res.sRes.ok, true);
    assert.equal(res.lRes.ok, true);
    assert.equal(res.lRes.source, 'indexedDB-fallback');
    assert.equal(res.crewName, 'Veleiro Indestrutível');
    assert.equal(jsErrors.length, 0, 'Zero exceções JS no Chromium: ' + JSON.stringify(jsErrors));
  });
} finally {
  if (chrome) {
    chrome.cdp.close();
    chrome.proc.kill('SIGTERM');
  }
}

const passed = results.filter(r => r.ok).length;
console.log(`\n=== BLOCO 4 PERSISTÊNCIA: ${passed}/${results.length} PASSARAM ===`);
if (passed !== results.length) process.exit(1);
