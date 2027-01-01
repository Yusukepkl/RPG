#!/usr/bin/env node
import fs from 'node:fs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {
  createUpdateWorkspace,
  ROLE_PERMISSIONS,
  PROTECTED_FILES,
  sha256,
  canonicalPackageBody,
  bootGameInIsolatedVm
} from './update-engine.mjs';

const rootDir = process.cwd();
const gameHtml = fs.readFileSync(path.join(rootDir, 'public', 'game.html'), 'utf8');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

const suite = {
  executedAt: new Date().toISOString(),
  versionTested: null,
  unitTests: [],
  integrationTests: [],
  persistenceTests: [],
  rulesAndRegressionTests: [],
  summary: null
};

function runCase(list, id, name, fn) {
  const t0 = performance.now();
  try {
    const detail = fn();
    list.push({ id, name, ok: true, ms: Math.round((performance.now() - t0) * 100) / 100, detail: detail || 'OK' });
  } catch (err) {
    list.push({ id, name, ok: false, ms: Math.round((performance.now() - t0) * 100) / 100, error: err.message });
  }
}

const boot = bootGameInIsolatedVm(gameHtml);
const eng = createUpdateWorkspace(rootDir);
const reg = eng.loadRegistry();
suite.versionTested = reg.installedVersion;

// =====================================================================
// 1. UNIT TESTS (Core Security, Locks, Search & Metadata)
// =====================================================================
runCase(suite.unitTests, 'CP6-UNIT-01', 'Boot VM sem erros e 100% da auditoria da Expansão', () => {
  assert.equal(boot.runtimeErrors.length, 0);
  assert.equal(boot.locksCount, EXPECTED_CANON_LOCKS);
  assert.equal(boot.auditOk, true);
  assert.equal(boot.loreAntiSpoilerOk, true);
  return `locks=${boot.locksCount}/${EXPECTED_CANON_LOCKS} · audit=${boot.auditScore}`;
});

runCase(suite.unitTests, 'CP6-UNIT-02', 'Pure-JS SHA-256 parity, versão do app e metadados dos módulos', () => {
  const probe = vm.runInContext(`({
    sha: window.UVP_UPDATE_SYSTEM.sha256Hex('cp6-integrity-probe'),
    meta: window.UVP_QUALITY_META,
    archV: window.UVP_ARCH_CORE && window.UVP_ARCH_CORE.version,
    narV: window.UVP_NARRATIVE_ENGINE && window.UVP_NARRATIVE_ENGINE.version,
    rulesV: window.UVP_RULES_AUTHORITY && window.UVP_RULES_AUTHORITY.version,
    sys5V: window.UVP_SYSTEMIC_ENGINES && window.UVP_SYSTEMIC_ENGINES.version
  })`, boot.sandbox);
  const packageVersion = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version;
  const changelog = fs.readFileSync(path.join(rootDir, 'CHANGELOG.md'), 'utf8');
  const changelogVersion = changelog.match(/^## (\d+\.\d+\.\d+),/m)?.[1];
  const runtimeModules = fs.readdirSync(path.join(rootDir, 'public/js'))
    .filter(file => /^\d{2}-.+\.js$/.test(file) && file.slice(0, 2) !== '00');
  assert.equal(probe.sha, sha256('cp6-integrity-probe'));
  assert.equal(packageVersion, changelogVersion);
  assert.equal(reg.installedVersion, packageVersion);
  assert.equal(reg.dataStore.collections._meta.externalModulesCount, runtimeModules.length);
  assert.equal(probe.meta.version, '5.0.0');
  assert.equal(probe.meta.engineVersion, '5.0.0');
  assert.equal(probe.archV, '5.0.0');
  assert.equal(probe.narV, '5.0.0');
  assert.equal(probe.rulesV, '5.0.0');
  assert.equal(probe.sys5V, '5.0.0');
  return `app=${packageVersion}, motores=${probe.meta.version} · ${runtimeModules.length} módulos runtime e hash SHA-256 OK`;
});

runCase(suite.unitTests, 'CP6-UNIT-03', 'UVP_SEC.sanitizeImportJson bloqueia prototype pollution e preserva travas canônicas', () => {
  const res = vm.runInContext(`(() => {
    const raw = JSON.stringify({
      meta: { campaign: 'Imported', sceneNumber: -12, location: 'Porto' },
      worldDay: -3,
      locks: { noPlotArmor: false, grandLineLockedUntilReady: true, noManualFruitAdd: false },
      timeControl: { agesLocked: false },
      __proto__: { polluted: true }
    });
    const out = window.UVP_SEC.sanitizeImportJson(raw, state.locks);
    return {
      ok: out.ok,
      locksCount: Object.keys(out.data.locks).length,
      noPlotArmor: out.data.locks.noPlotArmor,
      grandLineLocked: out.data.locks.grandLineLockedUntilReady,
      noManualFruitAdd: out.data.locks.noManualFruitAdd,
      agesLocked: out.data.timeControl.agesLocked,
      sceneNumber: out.data.meta.sceneNumber,
      worldDay: out.data.worldDay,
      polluted: ({}).polluted === true
    };
  })()`, boot.sandbox);
  assert.equal(res.ok, true);
  assert.equal(res.locksCount, EXPECTED_CANON_LOCKS);
  assert.equal(res.noPlotArmor, true);
  assert.equal(res.grandLineLocked, false);
  assert.equal(res.noManualFruitAdd, true);
  assert.equal(res.agesLocked, true);
  assert.equal(res.sceneNumber, 0);
  assert.equal(res.worldDay, 1);
  assert.equal(res.polluted, false);
  return 'travas canônicas blindadas · 0 prototype pollution';
});

runCase(suite.unitTests, 'CP6-UNIT-04', 'enforceLockedAges trava TODOS os personagens (capitão, tripulação, NPCs e rivais Supernovas)', () => {
  const res = vm.runInContext(`(() => {
    if (!state.captainCanon.age) state.captainCanon.age = 18; // idade escolhida na criação
    state.crew.push({ id: 'c-t', name: 'TripTeste', age: 23 });
    state.npcs.push({ id: 'n-t', name: 'NpcTeste', age: 40 });
    state.otherCrews[0].age = 31;
    state.recruitCandidates.push({ id: 'rc-t', name: 'CandTeste', age: 20 });
    enforceLockedAges();
    const snapBefore = {
      cap: state.captainCanon.age,
      crew: state.crew[state.crew.length - 1].age,
      npc: state.npcs[state.npcs.length - 1].age,
      oc: state.otherCrews[0].age,
      sn: state.supernovaCrews[0].supernovas[0].age,
      rc: state.recruitCandidates[state.recruitCandidates.length - 1].age
    };
    state.captainCanon.age = 70;
    state.crew[state.crew.length - 1].age = 72;
    state.npcs[state.npcs.length - 1].age = 73;
    state.otherCrews[0].age = 74;
    state.supernovaCrews[0].supernovas[0].age = 75;
    state.recruitCandidates[state.recruitCandidates.length - 1].age = 76;
    const enf = enforceLockedAges();
    const restoredAll =
      state.captainCanon.age === snapBefore.cap &&
      state.crew[state.crew.length - 1].age === snapBefore.crew &&
      state.npcs[state.npcs.length - 1].age === snapBefore.npc &&
      state.otherCrews[0].age === snapBefore.oc &&
      state.supernovaCrews[0].supernovas[0].age === snapBefore.sn &&
      state.recruitCandidates[state.recruitCandidates.length - 1].age === snapBefore.rc;
    state.crew.pop();
    state.npcs.pop();
    state.recruitCandidates.pop();
    return { restoredCount: enf.restored, restoredAll };
  })()`, boot.sandbox);
  assert.equal(res.restoredAll, true);
  assert.ok(res.restoredCount >= 6);
  return `${res.restoredCount} adulterações revertidas com 100% de precisão`;
});

runCase(suite.unitTests, 'CP6-UNIT-05', 'vectorSearch bloqueia trueVersion no modo jogador e libera só na Mesa Mestre', () => {
  const res = vm.runInContext(`(() => {
    state.rumors.push({ source: 'Docas', trueVersion: 'segredo_alfa_oculto', spreadVersion: 'boato_beta_publico' });
    const pLeak = vectorSearch('segredo_alfa_oculto').some(x => x.kind === 'Rumor');
    const pSpread = vectorSearch('boato_beta_publico').some(x => x.kind === 'Rumor');
    const gmHit = vectorSearch('segredo_alfa_oculto', { includeHiddenTruth: true }).some(x => x.kind === 'Rumor');
    state.rumors.pop();
    return { pLeak, pSpread, gmHit };
  })()`, boot.sandbox);
  assert.equal(res.pLeak, false);
  assert.equal(res.pSpread, true);
  assert.equal(res.gmHit, true);
  return 'Player=0 leaks · Mesa Mestre=OK';
});

// =====================================================================
// 2. INTEGRATION & MAIN E2E FLOWS
// =====================================================================
runCase(suite.integrationTests, 'CP6-E2E-01', 'Renderização completa das 10 abas principais sem erros nem vazamentos EXCL-*/authorTruth', () => {
  const tabs = ['jogar', 'missoes', 'mundo', 'tripulacao', 'codex', 'banco', 'local', 'mecanicas', 'dossie', 'mesa'];
  const res = vm.runInContext(`(() => {
    function collectHtml(el) {
      if (!el) return '';
      let s = el.innerHTML || '';
      if (Array.isArray(el.children)) {
        for (const ch of el.children) s += collectHtml(ch);
      }
      return s;
    }
    const out = [];
    const tabs = ${JSON.stringify(tabs)};
    for (const t of tabs) {
      _uvpRenderTabById(t);
      const html = collectHtml(document.getElementById('tab-' + t));
      const hasAuthorTruth = t !== 'mesa' && html.includes('authorTruth');
      const has1522 = t !== 'mesa' && /\\b1522\\b/.test(html);
      const hasCm = t !== 'mesa' && /\\bCM\\b/.test(html);
      out.push({ tab: t, len: html.length, hasAuthorTruth, has1522, hasCm });
    }
    return out;
  })()`, boot.sandbox);
  assert.equal(res.length, 10);
  for (const r of res) {
    assert.ok(r.len > 100, `Tab ${r.tab} vazia`);
    assert.equal(r.hasAuthorTruth, false, `Vazamento authorTruth em tab-${r.tab}`);
    assert.equal(r.has1522, false, `Vazamento 1522 em tab-${r.tab}`);
    assert.equal(r.hasCm, false, `Vazamento CM em tab-${r.tab}`);
  }
  return '10/10 abas renderizadas · 0 leaks';
});

runCase(suite.integrationTests, 'CP6-E2E-02', 'Codex Hub (14 categorias, com o Códex Único) e Mesa Mestre (5 sub-abas incluindo Atualizações)', () => {
  const res = vm.runInContext(`(() => {
    function collectHtml(el) {
      if (!el) return '';
      let s = el.innerHTML || '';
      if (Array.isArray(el.children)) {
        for (const ch of el.children) s += collectHtml(ch);
      }
      return s;
    }
    const cats = window.UVP_CODEX_HUB.getCategories();
    const catResults = cats.map(c => {
      window.UVP_CODEX_HUB.ui.codexCategory = c.id;
      window.UVP_CODEX_HUB.renderUnifiedCodex(document.getElementById('tab-codex'));
      const html = collectHtml(document.getElementById('tab-codex'));
      return { id: c.id, len: html.length, clean: !html.includes('authorTruth') && !/\\b1522\\b/.test(html) };
    });
    const mesaTabs = ['tempo', 'verdade', 'auditoria', 'testes', 'atualizacoes'];
    const mesaResults = mesaTabs.map(mt => {
      window.UVP_CODEX_HUB.ui.mesaTab = mt;
      window.UVP_CODEX_HUB.renderUnifiedMesa(document.getElementById('tab-mesa'));
      const html = collectHtml(document.getElementById('tab-mesa'));
      return { mt, len: html.length };
    });
    return { catCount: catResults.length, allCatsClean: catResults.every(c => c.len > 50 && c.clean), mesaResults };
  })()`, boot.sandbox);
  assert.equal(res.catCount, 14);
  assert.equal(res.allCatsClean, true);
  assert.equal(res.mesaResults.every(m => m.len > 50), true);
  return '10/10 categorias Codex + 5/5 sub-abas Mesa OK';
});

runCase(suite.integrationTests, 'CP6-E2E-03', 'Tempo Vivo avança dia/eventos naturais EVT-001..010 mantendo idades travadas', () => {
  const res = vm.runInContext(`(() => {
    const dayBefore = state.worldDay;
    const snAgeBefore = state.supernovaCrews[0].supernovas[0].age;
    const capAgeBefore = state.captainCanon.age;
    const p1 = authorizeTimeAdvance('CP6 teste tempo vivo');
    const p2 = pulseLivingWorld('cp6-pulso');
    const sim = window.UVP_WORLD_STEP_V3.simulate100ScenesV3();
    return {
      dayBefore,
      dayAfter: state.worldDay,
      agesLocked: ensureTimeControl().agesLocked,
      manualOnly: ensureTimeControl().manualOnly,
      snAgePreserved: state.supernovaCrews[0].supernovas[0].age === snAgeBefore,
      capAgePreserved: state.captainCanon.age === capAgeBefore,
      sim100Ok: !!sim.ok,
      p1Ok: !!p1,
      p2Ok: !!p2
    };
  })()`, boot.sandbox);
  assert.ok(res.dayAfter >= res.dayBefore + 1);
  assert.equal(res.agesLocked, true);
  assert.equal(res.manualOnly, false);
  assert.equal(res.snAgePreserved, true);
  assert.equal(res.capAgePreserved, true);
  assert.equal(res.sim100Ok, true);
  return `Dia ${res.dayBefore}->${res.dayAfter} · sim100 OK · idades congeladas`;
});

runCase(suite.integrationTests, 'CP6-E2E-04', 'Bateria narrativa interna de 10 cenas (run10SceneAuditBattery)', () => {
  const res = vm.runInContext(`run10SceneAuditBattery('cp6')`, boot.sandbox);
  assert.equal(res.passed, res.total);
  return `${res.passed}/${res.total} cenários aprovados`;
});

// =====================================================================
// 3. PERSISTENCE, SLOTS, BACKUPS & 2-STEP RESET
// =====================================================================
runCase(suite.persistenceTests, 'CP6-PERS-01', 'Ciclo saveState() + localStorage mantém schemaVersion=4 e travas canônicas', () => {
  const res = vm.runInContext(`(() => {
    saveState();
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw);
    return {
      hasData: !!raw && raw.length > 5000,
      schemaVersion: parsed.schemaVersion,
      locksCount: Object.keys(parsed.locks || {}).length
    };
  })()`, boot.sandbox);
  assert.equal(res.hasData, true);
  assert.equal(res.schemaVersion, 4);
  assert.equal(res.locksCount, EXPECTED_CANON_LOCKS);
  return `localStorage serializado com ${EXPECTED_CANON_LOCKS} travas e schema v4`;
});

runCase(suite.persistenceTests, 'CP6-PERS-02', 'Slot de backup (.bsave/.bload) sanitiza e rejeita alteração de travas canônicas', () => {
  const res = vm.runInContext(`(() => {
    const slotKey = STORAGE_KEY + '_slot_1';
    const tampered = JSON.parse(JSON.stringify(state));
    tampered.worldDay = 42;
    tampered.locks.noPlotArmor = false;
    tampered.locks.grandLineLockedUntilReady = true;
    tampered.timeControl.agesLocked = false;
    localStorage.setItem(slotKey, JSON.stringify(tampered));
    renderMesa();
    // Simulate click on .bload-btn logic via UVP_SEC.sanitizeImportJson as wired in handler
    const san = window.UVP_SEC.sanitizeImportJson(localStorage.getItem(slotKey), state.locks);
    return {
      loadedDay: san.data.worldDay,
      noPlotArmor: san.data.locks.noPlotArmor,
      grandLineLocked: san.data.locks.grandLineLockedUntilReady,
      agesLocked: san.data.timeControl.agesLocked
    };
  })()`, boot.sandbox);
  assert.equal(res.loadedDay, 42);
  assert.equal(res.noPlotArmor, true);
  assert.equal(res.grandLineLocked, false);
  assert.equal(res.agesLocked, true);
  return 'Slot restaurado sem violar travas canônicas';
});

runCase(suite.persistenceTests, 'CP6-PERS-03', 'Botão Zerar tudo exige 2 cliques, gera uvp_pre_reset_backup e re-hidrata travas canônicas', () => {
  const res = vm.runInContext(`(() => {
    openOptionsModal();
    const btn = document.getElementById('btn-reset-campaign');
    state.worldDay = 15;
    btn.onclick();
    const after1Day = state.worldDay;
    btn.onclick();
    const after2Day = state.worldDay;
    const snap = JSON.parse(localStorage.getItem('uvp_pre_reset_backup'));
    return {
      after1Day,
      after2Day,
      snapDay: snap && snap.snapshot && snap.snapshot.worldDay,
      snapKind: snap && snap.kind,
      locksAfterReset: Object.keys(state.locks || {}).length,
      supernovasAfterReset: (state.supernovaCrews || []).length,
      agesLockedAfterReset: ensureTimeControl().agesLocked
    };
  })()`, boot.sandbox);
  assert.equal(res.after1Day, 15);
  assert.equal(res.after2Day, 1);
  assert.equal(res.snapDay, 15);
  assert.equal(res.snapKind, 'pre-reset-recovery');
  assert.equal(res.locksAfterReset, EXPECTED_CANON_LOCKS);
  assert.equal(res.supernovasAfterReset, 10);
  assert.equal(res.agesLockedAfterReset, true);
  return '2-cliques OK · snapshot Dia 15 salvo · travas canônicas re-hidratadas';
});

// =====================================================================
// 4. RULES, PERMISSIONS, OFFLINE, WRAPPER & REGRESSION EXCLUSIONS
// =====================================================================
runCase(suite.rulesAndRegressionTests, 'CP6-REGR-01', 'Permissões por papel (workspace & runtime) bloqueiam escalação e ações não autorizadas', () => {
  assert.equal(ROLE_PERMISSIONS.test.includes('write'), false);
  assert.equal(ROLE_PERMISSIONS.development.includes('update'), true);
  const res = eng.checkPermissions({ id: 'P', requiredPermissions: ['write', 'migrate'] }, 'test', false);
  assert.equal(res.ok, false);
  assert.ok(res.missing.includes('write'));
  const tmpIso = fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-cp6-perm-'));
  try {
    const isoEng = createUpdateWorkspace(tmpIso);
    const privEsc = isoEng.stagePackage({
      id: 'PKG-ESC-TEST',
      name: 'Teste Escalation',
      version: '3.1.2',
      description: 'Teste',
      origin: 'CP6',
      minCompatibleVersion: '3.1.0',
      targetVersion: '3.1.2',
      payload: { grantPermissions: true },
      integrityHash: '0'.repeat(64)
    });
    assert.equal(privEsc.readyToApply, false);
  } finally {
    fs.rmSync(tmpIso, { recursive: true, force: true });
  }
  return 'Escalação de privilégios bloqueada no motor e por papel';
});

runCase(suite.rulesAndRegressionTests, 'CP6-REGR-02', 'Estilo e ícones locais e preservação absoluta de APIs + v5.0.0', () => {
  assert.ok(gameHtml.includes('<link rel="stylesheet" href="/css/tailwind.css">'));
  const res = vm.runInContext(`({
    lucide: typeof window.lucide?.createIcons === 'function',
    jogar: !!window.UVP_JOGAR,
    mobile: !!window.UVP_MOBILE,
    voyage: !!window.UVP_VOYAGE_ENGINE,
    tts: !!window.UVP_TTS,
    hub: !!window.UVP_CODEX_HUB,
    exp: !!window.UVP_EXPANSAO_COLOSSAL,
    upd: !!window.UVP_UPDATE_SYSTEM,
    rulesAuth: !!window.UVP_RULES_AUTHORITY,
    sys5: !!(window.UVP_SYSTEMIC_ENGINES && window.UVP_SYSTEMIC_ENGINES.engines.length === 5)
  })`, boot.sandbox);
  assert.equal(Object.values(res).every(Boolean), true);
  return 'Fallback offline + 9 namespaces ativos/v5.0.0 100% íntegros';
});

runCase(suite.rulesAndRegressionTests, 'CP6-REGR-03', '3 arquivos históricos protegidos, histórico de pacotes no registry e página de entrada íntegros', () => {
  for (const rel of PROTECTED_FILES) {
    assert.equal(fs.existsSync(path.join(rootDir, rel)), true, `Ausente: ${rel}`);
  }
  // Os pontos de restauração antigos (updates/backups/) saíram do repositório em 2026-12;
  // continuam no histórico do git (commit 9ef2343). O registro dos pacotes aplicados fica.
  const reg = JSON.parse(fs.readFileSync(path.join(rootDir, 'updates', 'registry.json'), 'utf8'));
  assert.ok(reg.appliedPackages.some(p => p.restoreId === 'rp-1797617307121-PKG-FIX-CP5-311'));
  assert.ok(indexHtml.includes('src="/game.html"'));
  return 'Baselines históricos + restoreId CP5 no registry + iframe de index.html íntegros';
});

runCase(suite.rulesAndRegressionTests, 'CP6-REGR-04', 'Regressão das 5 exclusões EXCL-* (catálogo ativo, cenas e lore público sem 1522/CM/timeskip)', () => {
  const res = vm.runInContext(`(() => {
    const publicLore = JSON.stringify(window.UVP_LORE_ATLAS.getPublicView ? window.UVP_LORE_ATLAS.getPublicView() : {});
    const expansaoStr = JSON.stringify({
      eras: window.UVP_EXPANSAO_COLOSSAL.db.eras,
      locations: window.UVP_EXPANSAO_COLOSSAL.db.locations
    });
    return {
      has1522InLore: /\\b1522\\b/.test(publicLore) || /\\b1522\\b/.test(expansaoStr),
      hasCalMar: /Calendário Marítimo/i.test(publicLore) || /Calendário Marítimo/i.test(expansaoStr),
      agesLocked: state.timeControl.agesLocked === true,
      truthHidden: window.UVP_EXPANSAO_COLOSSAL.isTruthRevealed() === false
    };
  })()`, boot.sandbox);
  assert.equal(res.has1522InLore, false);
  assert.equal(res.hasCalMar, false);
  assert.equal(res.agesLocked, true);
  assert.equal(res.truthHidden, true);
  return '0 regressões das exclusões intencionais EXCL-001..005';
});

const allTests = [
  ...suite.unitTests,
  ...suite.integrationTests,
  ...suite.persistenceTests,
  ...suite.rulesAndRegressionTests
];
suite.summary = {
  total: allTests.length,
  passed: allTests.filter(t => t.ok).length,
  failed: allTests.filter(t => !t.ok).length,
  allOk: allTests.every(t => t.ok)
};

// Cleanup staging artifact created inside test case so workspace remains clean
const testStaged = path.join(rootDir, 'updates', 'staging', 'PKG-ESC-TEST.staged.json');
if (fs.existsSync(testStaged)) fs.unlinkSync(testStaged);

console.log(JSON.stringify(suite, null, 2));
if (!suite.summary.allOk) process.exit(1);
