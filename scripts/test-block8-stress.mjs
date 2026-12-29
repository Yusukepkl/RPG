import fs from 'node:fs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const MODULE_FILES = [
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

function createSandbox(sharedStore, opts = {}) {
  const stateFlags = { throwOnSetItem: false };
  const sb = {
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    performance: { now: () => Date.now() },
    localStorage: {
      getItem: (k) => (sharedStore.has(k) ? sharedStore.get(k) : null),
      setItem: (k, v) => {
        if (stateFlags.throwOnSetItem) throw new Error('QuotaExceededError (simulado)');
        sharedStore.set(k, String(v));
      },
      removeItem: (k) => { sharedStore.delete(k); }
    },
    document: {
      body: makeEl(), head: makeEl(), documentElement: makeEl(),
      addEventListener() {}, getElementById: () => makeEl(),
      querySelector: () => null, querySelectorAll: () => [], createElement: makeEl
    },
    location: { href: 'http://localhost:3000/game.html', pathname: '/game.html', search: '' },
    navigator: { userAgent: 'node-test-block8' },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: () => 0,
    addEventListener() {},
    removeEventListener() {}
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  for (const f of MODULE_FILES) {
    vm.runInContext(fs.readFileSync(f, 'utf8'), sb, { filename: f });
  }
  if (!opts.skipInit) {
    vm.runInContext(`
      state = createEmptyState();
      state.meta.berries = 2000000;
      state.meta.hull = 75;
      ensureVideoIntegrationState();
      ensureLongCampaignSystems();
      UVP_SYSTEMIC_ENGINES.ensureState();
      UVP_ENGINES_V6.ensureState();
    `, sb);
  }
  return { sb, stateFlags };
}

const store = new Map();
const { sb, stateFlags } = createSandbox(store);
const results = [];

function check(id, name, fn) {
  fn();
  results.push(id);
  console.log(`APROVADO [${id}]: ${name}`);
}

// =========================================================================
// BLOCO 3 — PERSISTÊNCIA, SLOTS, FALLBACK, CORRUPÇÃO E RELOAD F5
// =========================================================================
check('B3-01', 'listSaveSlots() lê só uvp_slot_*; o legado ${STORAGE_KEY}_slot_* entra pela migração', () => {
  const saved = vm.runInContext('saveToCampaignSlot(1)', sb);
  assert.equal(saved.ok, true);
  assert.ok(store.has('uvp_slot_1'));
  const storageKey = vm.runInContext('STORAGE_KEY', sb);
  assert.equal(store.has(`${storageKey}_slot_1`), false, 'save novo não grava mais a chave legada');

  const slot2Payload = vm.runInContext('JSON.stringify(Object.assign({}, state, { worldDay: 22 }))', sb);
  store.set(`${storageKey}_slot_2`, slot2Payload);
  assert.equal(vm.runInContext('listSaveSlots()', sb).find(x => x.slot === 2).occupied, false, 'legado não é lido fora da migração');

  const report = vm.runInContext('UVP_PERSISTENCE.migrateLegacySaves()', sb);
  assert.equal(report.slots.find(x => x.slot === 2).action, 'migrated');
  assert.equal(store.has(`${storageKey}_slot_2`), false, 'chave legada apagada depois de migrar');
  assert.equal(JSON.parse(store.get('uvp_slot_2')).__uvpSlotEnvelope, true);

  const slots = vm.runInContext('listSaveSlots()', sb);
  const s1 = slots.find(x => x.slot === 1);
  const s2 = slots.find(x => x.slot === 2);
  assert.equal(s1.occupied, true);
  assert.equal(s2.occupied, true);
  assert.equal(s2.info.day, 22);
});

check('B3-02', 'Sanitização e re-hidratação de slot preservam travas canônicas e agesLocked (contrato .bload-btn)', () => {
  const res = vm.runInContext(`(() => {
    const raw = JSON.stringify(UVP_PERSISTENCE.readSlot(2).payload);
    const secRes = window.UVP_SEC.sanitizeImportJson(raw, state.locks);
    if (!secRes || !secRes.ok || !secRes.data) return { ok: false };
    // Simula restauração com adulteração prévia
    secRes.data.locks.noPlotArmor = false;
    secRes.data.timeControl.agesLocked = false;
    const reSec = window.UVP_SEC.sanitizeImportJson(JSON.stringify(secRes.data), state.locks);
    state = reSec.data;
    if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
    if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
    if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
    window.UVP_SYSTEMIC_ENGINES.ensureState();
    window.UVP_ENGINES_V6.ensureState();
    if (typeof enforceLockedAges === 'function') enforceLockedAges();
    const okSave = saveState();
    return {
      ok: true,
      okSave,
      day: state.worldDay,
      locks: Object.keys(state.locks || {}).length,
      noPlotArmor: state.locks.noPlotArmor,
      agesLocked: state.timeControl.agesLocked,
      hasSys5: !!state.sys5Engines,
      hasV6: !!state.enginesV6
    };
  })()`, sb);
  assert.equal(res.ok, true);
  assert.equal(res.okSave, true);
  assert.equal(res.day, 22);
  assert.equal(res.locks, EXPECTED_CANON_LOCKS);
  assert.equal(res.noPlotArmor, true);
  assert.equal(res.agesLocked, true);
  assert.equal(res.hasSys5, true);
  assert.equal(res.hasV6, true);
});

check('B3-03', 'Recarga F5 simulada preserva estado confirmado, dia, berries e txInfra em VM limpa', () => {
  vm.runInContext(`
    state.worldDay = 9;
    state.meta.berries = 1750000;
    state.meta.hull = 81;
    UVP_WORLD_SIM.advanceDays(1, 'pre-f5');
    saveState();
  `, sb);
  const preDay = vm.runInContext('state.worldDay', sb);
  const preBerries = vm.runInContext('state.meta.berries', sb);
  const preTxV = vm.runInContext('state._uvpTxVersion', sb);

  const { sb: sbReload } = createSandbox(store, { skipInit: true });
  const reloaded = vm.runInContext(`(() => {
    const loaded = loadState();
    if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
    UVP_SYSTEMIC_ENGINES.ensureState();
    UVP_ENGINES_V6.ensureState();
    return {
      loaded,
      day: state.worldDay,
      berries: state.meta.berries,
      txV: state._uvpTxVersion,
      locks: Object.keys(state.locks || {}).length,
      agesLocked: ensureTimeControl().agesLocked
    };
  })()`, sbReload);

  assert.equal(reloaded.day, preDay);
  assert.equal(reloaded.berries, preBerries);
  assert.equal(reloaded.txV, preTxV);
  assert.equal(reloaded.locks, EXPECTED_CANON_LOCKS);
  assert.equal(reloaded.agesLocked, true);
});

check('B3-04', 'JSON corrompido no localStorage é recuperado com segurança sem derrubar o boot', () => {
  const corruptStore = new Map();
  const storageKey = vm.runInContext('STORAGE_KEY', sb);
  corruptStore.set(storageKey, '{corrupted_json: [1, 2,');
  const { sb: sbCorrupt } = createSandbox(corruptStore, { skipInit: true });
  const res = vm.runInContext(`(() => {
    try {
      loadState();
      if (!state || !state.meta) state = createEmptyState();
      ensureVideoIntegrationState();
      ensureLongCampaignSystems();
      UVP_SYSTEMIC_ENGINES.ensureState();
      UVP_ENGINES_V6.ensureState();
      return { ok: true, locks: Object.keys(state.locks || {}).length, day: state.worldDay };
    } catch (e) {
      return { ok: false, error: String(e.message || e) };
    }
  })()`, sbCorrupt);
  assert.equal(res.ok, true, res.error || 'Falha na recuperação de JSON corrompido');
  assert.equal(res.locks, EXPECTED_CANON_LOCKS);
  assert.ok(res.day >= 1);
});

check('B3-05', 'QuotaExceededError durante strictPersist aciona rollback completo', () => {
  const beforeBerries = vm.runInContext('state.meta.berries', sb);
  const beforeV = vm.runInContext('state._uvpTxVersion', sb);
  stateFlags.throwOnSetItem = true;
  try {
    const tx = sb.window.UVP_TRANSACTION_ENGINE.run({
      name: 'Stress QuotaExceeded rollback',
      engines: ['UVP_ECON_ENGINE'],
      strictPersist: true,
      execute: () => {
        vm.runInContext('state.meta.berries -= 55555', sb);
        return { ok: true };
      }
    });
    assert.equal(tx.ok, false);
    assert.equal(tx.rolledBack, true);
  } finally {
    stateFlags.throwOnSetItem = false;
  }
  assert.equal(vm.runInContext('state.meta.berries', sb), beforeBerries);
  assert.equal(vm.runInContext('state._uvpTxVersion', sb), beforeV);
});

// =========================================================================
// BLOCO 8 — ESTRESSE, IDEMPOTÊNCIA, CONCORRÊNCIA, VERSÃO & REGRESSÃO GLOBAL
// =========================================================================
check('B8-01', 'Idempotência bloqueia cobrança dupla com mesma idempotencyKey', () => {
  const before = vm.runInContext('state.meta.berries', sb);
  const key = 'IDEM-STRESS-DOUBLE-CHARGE-01';
  const r1 = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Cobrança única idempotente',
    idempotencyKey: key,
    engines: ['UVP_ECON_ENGINE'],
    execute: () => {
      vm.runInContext('state.meta.berries -= 1000', sb);
      return { debited: 1000 };
    }
  });
  const r2 = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Cobrança duplicada',
    idempotencyKey: key,
    engines: ['UVP_ECON_ENGINE'],
    execute: () => {
      vm.runInContext('state.meta.berries -= 1000', sb);
      return { debited: 1000 };
    }
  });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(r2.status, 'DUPLICATE_SKIPPED');
  assert.equal(vm.runInContext('state.meta.berries', sb), before - 1000);
});

check('B8-02', 'Bloqueio de concorrência (resources lock) e conflito de versão otimista', () => {
  let innerConflict = null;
  const outer = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Transação pai com lock de recurso',
    resources: ['ship:hull'],
    engines: ['UVP_CRAFT_ENGINE'],
    execute: () => {
      innerConflict = sb.window.UVP_TRANSACTION_ENGINE.run({
        name: 'Tentativa concorrente forceRoot',
        forceRoot: true,
        resources: ['ship:hull'],
        engines: ['UVP_CRAFT_ENGINE'],
        execute: () => ({ ok: true })
      });
      return { ok: true };
    }
  });
  assert.equal(outer.ok, true);
  assert.equal(innerConflict.ok, false);
  assert.equal(innerConflict.status, 'CONCURRENCY_CONFLICT');

  const curV = vm.runInContext('state._uvpTxVersion', sb);
  const verConflict = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Versão obsoleta',
    expectedVersion: curV - 1,
    engines: ['UVP_WORLD_SIM'],
    execute: () => ({ ok: true })
  });
  assert.equal(verConflict.ok, false);
  assert.equal(verConflict.status, 'VERSION_CONFLICT');
});

check('B8-03', 'Erro no meio da transação executa rollback integral e preserva consistência', () => {
  const beforeBerries = vm.runInContext('state.meta.berries', sb);
  const beforeHull = vm.runInContext('state.meta.hull', sb);
  const rb0 = sb.window.UVP_TRANSACTION_ENGINE.getStats().rolledBack;
  const tx = sb.window.UVP_TRANSACTION_ENGINE.run({
    name: 'Falha induzida no meio da execução',
    engines: ['UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE'],
    execute: () => {
      vm.runInContext('state.meta.berries -= 99999; state.meta.hull = 1;', sb);
      throw new Error('Falha simulada mid-tx');
    }
  });
  assert.equal(tx.ok, false);
  assert.equal(tx.rolledBack, true);
  assert.equal(vm.runInContext('state.meta.berries', sb), beforeBerries);
  assert.equal(vm.runInContext('state.meta.hull', sb), beforeHull);
  assert.ok(sb.window.UVP_TRANSACTION_ENGINE.getStats().rolledBack >= rb0 + 1);
});

check('B8-04', 'Estresse de 56 operações mistas (comércio→viagem→combate→reparo→mistério→social→mundo)', () => {
  const v0 = vm.runInContext('state._uvpTxVersion', sb);
  const routes = [
    ['LOC-001', 'LOC-002'],
    ['LOC-002', 'LOC-003'],
    ['LOC-003', 'LOC-001']
  ];
  let ops = 0;
  for (let cycle = 0; cycle < 8; cycle++) {
    // 1. Comércio
    const tr = sb.window.UVP_ECON_ENGINE.buyProvisions(['supplies'], false);
    assert.ok(tr && typeof tr.ok === 'boolean');
    ops++;
    // 2. Viagem
    const [from, to] = routes[cycle % routes.length];
    const vy = sb.window.UVP_VOYAGE_ENGINE.startVoyage(null, to, true); // parte da ilha atual
    if (vy && vy.ok) {
      let guard = 0;
      const engState = sb.window.UVP_ENGINES_V6.ensureState();
      while (engState.voyage.active && guard < 12) {
        sb.window.UVP_WORLD_SIM.advanceDays(1, `stress-voy-${cycle}`);
        guard++;
      }
    }
    ops++;
    // 3. Combate
    const cb = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({
      attackerId: 'PLAYER',
      defenderId: 'NPC-004',
      techniqueId: 'TEC-001',
      attackerSystem: 'SYS-005',
      defenderSystem: 'SYS-001',
      defenderNullifier: 'anti_magia'
    });
    assert.equal(cb.ok, true);
    ops++;
    // 4. Reparo
    const rp = sb.window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair');
    assert.ok(rp && typeof rp.ok === 'boolean');
    ops++;
    // 5. Mistério
    const cl = sb.window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', `Indício de estresse #${cycle}`, `stress-${cycle}`);
    assert.equal(cl.ok, true);
    ops++;
    // 6. Social
    const soc = sb.window.UVP_SOCIAL_MEMORY.logSocialEvent({
      kind: 'favor',
      actorId: 'NPC-001',
      locationId: to,
      witnessed: true,
      note: `Ação social #${cycle}`
    });
    assert.equal(soc.ok, true);
    ops++;
    // 7. Mundo
    const wd = sb.window.UVP_WORLD_SIM.advanceDays(1, `stress-world-${cycle}`);
    assert.equal(wd.ok, true);
    ops++;
  }
  assert.equal(ops, 56);
  const v1 = vm.runInContext('state._uvpTxVersion', sb);
  assert.ok(v1 > v0 + 40, `esperava avanço significativo de versão transacional (${v0} -> ${v1})`);
  const integrity = sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
  assert.equal(integrity.ok, true, `Integridade causal falhou: ${JSON.stringify(integrity)}`);
});

check('B8-05', 'Invariantes canônicos globais após estresse (13/13, travas canônicas, agesLocked, 0 leaks)', () => {
  const res = vm.runInContext(`(() => {
    const audit = window.UVP_EXPANSAO_COLOSSAL.auditExpansao();
    const tabs = ['jogar', 'missoes', 'mundo', 'tripulacao', 'codex', 'banco', 'local', 'mecanicas', 'dossie'];
    function collect(el) {
      if (!el) return '';
      let s = el.innerHTML || '';
      if (Array.isArray(el.children)) for (const ch of el.children) s += collect(ch);
      return s;
    }
    let leaks = [];
    for (const t of tabs) {
      if (typeof _uvpRenderTabById === 'function') _uvpRenderTabById(t);
      const html = collect(document.getElementById('tab-' + t));
      if (html.includes('authorTruth')) leaks.push(t + ':authorTruth');
      if (/\\b1522\\b/.test(html)) leaks.push(t + ':1522');
      if (/\\bCM\\b/.test(html)) leaks.push(t + ':CM');
    }
    return {
      auditOk: audit.ok,
      auditPassed: audit.passed,
      auditTotal: audit.totalChecks,
      auditPct: audit.pct,
      locksCount: Object.keys(state.locks || {}).length,
      agesLocked: ensureTimeControl().agesLocked,
      temporalMode: window.UVP_ALIASES && window.UVP_ALIASES.temporalPolicy && window.UVP_ALIASES.temporalPolicy.mode,
      leaks
    };
  })()`, sb);

  assert.equal(res.auditOk, true);
  assert.equal(res.auditPassed, 13);
  assert.equal(res.auditTotal, 13);
  assert.equal(res.auditPct, 100);
  assert.equal(res.locksCount, EXPECTED_CANON_LOCKS);
  assert.equal(res.agesLocked, true);
  assert.equal(res.temporalMode, 'TIMELESS_SINGLE_ERA');
  assert.equal(res.leaks.length, 0, `Vazamentos encontrados: ${res.leaks.join(', ')}`);
});

check('B8-06', 'Higiene estática: 0 catch {} vazios em 04/06/08/09/11/12/13 e 0 eval()', () => {
  const checked = [
    'public/js/04-core-engines.js',
    'public/js/06-voice-audio-engine.js',
    'public/js/08-ui-renderers.js',
    'public/js/09-hubs-and-architecture.js',
    'public/js/11-expansion-engines-v6.js',
    'public/js/12-core-infra-v5.js',
    'public/js/13-unified-ui-and-aliases.js'
  ];
  const emptyCatchRe = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/g;
  const evalRe = /(?<!Zero\s)\beval\s*\(/g;
  for (const f of checked) {
    const src = fs.readFileSync(f, 'utf8');
    assert.equal((src.match(emptyCatchRe) || []).length, 0, `catch vazio encontrado em ${f}`);
    assert.equal((src.match(evalRe) || []).length, 0, `eval() encontrado em ${f}`);
  }
});

console.log(`\nRESULTADO BLOCOS 3 & 8: ${results.length}/11 APROVADOS`);
