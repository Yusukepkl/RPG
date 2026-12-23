#!/usr/bin/env node
import fs from 'node:fs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {
  createUpdateWorkspace,
  sha256,
  canonicalPackageBody,
  bootGameInIsolatedVm
} from './update-engine.mjs';

function signPkg(pkg) {
  const copy = JSON.parse(JSON.stringify(pkg));
  copy.integrityHash = sha256(canonicalPackageBody(copy));
  copy.signature = { signer: 'test-authority', tokenHash: sha256('sig:' + copy.id + ':' + copy.integrityHash).slice(0, 16) };
  return copy;
}

const results = {
  executedAt: new Date().toISOString(),
  acceptanceTests: [],
  runtimeTests: [],
  stressTests: {},
  workspaceHealth: null
};

function record(list, name, fn) {
  const t0 = performance.now();
  try {
    const detail = fn();
    list.push({ name, ok: true, ms: Math.round((performance.now() - t0) * 100) / 100, detail: detail || 'OK' });
  } catch (err) {
    list.push({ name, ok: false, ms: Math.round((performance.now() - t0) * 100) / 100, error: err.message });
  }
}

// Create isolated temporary workspace mirroring protected baseline + sample files for safe destructive/failure tests
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-upd-test-'));
const realRoot = process.cwd();
try {
  // Seed minimal protected baseline & app files in isolated temp workspace
  fs.mkdirSync(path.join(tmpRoot, 'public', 'assets', 'aistudio'), { recursive: true });
  fs.cpSync(path.join(realRoot, 'public', 'vendor'), path.join(tmpRoot, 'public', 'vendor'), { recursive: true });
  fs.writeFileSync(path.join(tmpRoot, 'public', 'game.html'), fs.readFileSync(path.join(realRoot, 'public', 'game.html'), 'utf8'));
  const realJsDir = path.join(realRoot, 'public', 'js');
  if (fs.existsSync(realJsDir)) {
    fs.cpSync(realJsDir, path.join(tmpRoot, 'public', 'js'), { recursive: true });
  }
  for (const rel of [
    'public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html',
    'public/assets/aistudio/Paste_December_18__2026_-_2_06PM_b657a89c',
    'public/assets/aistudio/Paste_December_18__2026_-_2_35PM_c0a1211e'
  ]) {
    fs.writeFileSync(path.join(tmpRoot, rel), 'PROTECTED_TEST_SEED');
  }
  fs.mkdirSync(path.join(tmpRoot, 'config'), { recursive: true });
  const initialCfg = JSON.stringify({ mode: 'live', theme: 'ocean', keepUserChoice: true }, null, 2);
  fs.writeFileSync(path.join(tmpRoot, 'config', 'app-settings.json'), initialCfg);

  const eng = createUpdateWorkspace(tmpRoot);
  eng.ensureDirs();
  // Seed existing user data in dataStore to verify preservation
  const seedReg = eng.loadRegistry();
  seedReg.dataStore.collections.userNotes = [{ id: 'U-1', title: 'Diário do Capitão (Preservar)' }];
  eng.saveRegistry(seedReg);

  // T1: Staging isolation (must not alter app files or version)
  const validPkg = signPkg({
    id: 'PKG-TEST-311',
    name: 'Módulo de Notas + Config + Migração',
    version: '3.1.1',
    date: '2026-12-18',
    description: 'Adiciona componente, ajusta config sem apagar preferências e migra coleção.',
    origin: 'Suite Aceitação CP0',
    kind: 'module-update',
    minCompatibleVersion: '3.0.0',
    targetVersion: '3.1.1',
    dependencies: [],
    affectedComponents: ['notesModule', 'app-settings'],
    filesAdded: ['modules/notes-addon.json'],
    filesModified: ['config/app-settings.json'],
    filesRemoved: [],
    migrations: [
      {
        id: 'MIG-001',
        op: 'upsert-collection-items',
        idempotent: true,
        reversible: true,
        collection: 'userNotes',
        items: [{ id: 'SYS-1', title: 'Nota de Atualização 3.1.1' }]
      },
      {
        id: 'MIG-002',
        op: 'set-meta-defaults',
        idempotent: true,
        reversible: true,
        defaults: { updateInfra: 'v1-ready' }
      }
    ],
    requiredPermissions: ['read', 'write', 'create_files', 'update', 'migrate', 'rollback'],
    payload: {
      fileOps: [
        { op: 'add', path: 'modules/notes-addon.json', content: JSON.stringify({ enabled: true, title: 'Notas Seguras' }) },
        { op: 'patch', path: 'config/app-settings.json', expectedBaseSha256: sha256(initialCfg), search: '"theme": "ocean"', replace: '"theme": "ocean-v2"' }
      ]
    }
  });

  record(results.acceptanceTests, '01. Staging isolado não altera arquivos nem versão ativa', () => {
    const stg = eng.stagePackage(validPkg);
    assert.equal(stg.readyToApply, true);
    assert.equal(fs.existsSync(path.join(tmpRoot, 'modules/notes-addon.json')), false);
    assert.equal(fs.readFileSync(path.join(tmpRoot, 'config/app-settings.json'), 'utf8'), initialCfg);
    assert.equal(eng.loadRegistry().installedVersion, '3.1.0');
    return 'STAGED_READY · 0 mutações no ambiente principal';
  });

  // T2: Controlled failure + separated automatic rollback (code + data)
  record(results.acceptanceTests, '02. Falha provocada no meio da aplicação aciona rollback automático (código + dados)', () => {
    const failRes = eng.applyStagedPackage(validPkg, { simulateFailureAfterFileWrite: true });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.rolledBack, true);
    // File added mid-apply must be gone, patched file must match exact initial config, existing user data preserved
    assert.equal(fs.existsSync(path.join(tmpRoot, 'modules/notes-addon.json')), false);
    assert.equal(fs.readFileSync(path.join(tmpRoot, 'config/app-settings.json'), 'utf8'), initialCfg);
    const regAfter = eng.loadRegistry();
    assert.equal(regAfter.installedVersion, '3.1.0');
    assert.equal(regAfter.dataStore.collections.userNotes.length, 1);
    assert.equal(regAfter.history.some(h => h.action === 'ROLLBACK'), true);
    return `Revertido para v${failRes.rollback.revertedToVersion} · config SHA-256 preservado`;
  });

  // T3: Controlled real apply + non-destructive migration + data preservation
  let appliedRestoreId = null;
  record(results.acceptanceTests, '03. Aplicação controlada (add + patch + config + migração) preserva dados existentes', () => {
    const res = eng.applyStagedPackage(validPkg, { deepHealth: false });
    assert.equal(res.ok, true);
    assert.equal(res.applied, true);
    appliedRestoreId = res.restoreId;
    assert.equal(fs.existsSync(path.join(tmpRoot, 'modules/notes-addon.json')), true);
    const updatedCfg = fs.readFileSync(path.join(tmpRoot, 'config/app-settings.json'), 'utf8');
    assert.ok(updatedCfg.includes('"theme": "ocean-v2"'));
    assert.ok(updatedCfg.includes('"keepUserChoice": true'));
    const regNow = eng.loadRegistry();
    assert.equal(regNow.installedVersion, '3.1.1');
    assert.equal(regNow.dataStore.collections.userNotes.length, 2);
    assert.equal(regNow.dataStore.collections.userNotes[0].id, 'U-1');
    return `Aplicado v3.1.1 (restoreId=${appliedRestoreId}) · dados anteriores intactos`;
  });

  // T4: Migration idempotency check
  record(results.acceptanceTests, '04. Migração idempotente não duplica registros ao reexecutar', () => {
    const regNow = eng.loadRegistry();
    const rerun = eng.applyMigrationList(validPkg.migrations, regNow.dataStore, false);
    assert.equal(rerun.executed.every(x => x.status === 'skipped-idempotent'), true);
    assert.equal(rerun.store.collections.userNotes.length, 2);
    return '2/2 migrações ignoradas por idempotência';
  });

  // T5: Conflict detection (file already exists / wrong base hash)
  record(results.acceptanceTests, '05. Detecção de conflito entre arquivos (evita sobrescrita silenciosa)', () => {
    const confPkg = signPkg({
      id: 'PKG-CONF-312',
      name: 'Pacote com Conflito',
      version: '3.1.2',
      description: 'Tenta adicionar arquivo já existente',
      origin: 'Teste Conflito',
      minCompatibleVersion: '3.0.0',
      targetVersion: '3.1.2',
      filesAdded: ['modules/notes-addon.json'],
      payload: { fileOps: [{ op: 'add', path: 'modules/notes-addon.json', content: '{"overwrite":true}' }] }
    });
    const res = eng.applyStagedPackage(confPkg);
    assert.equal(res.blocked, true);
    assert.ok(res.stageResult.compatCheck.conflicts.some(c => c.type === 'FILE_EXISTS_CONFLICT'));
    return 'Conflito FILE_EXISTS_CONFLICT detectado e isolado';
  });

  // T6: Incompatible version + missing dependency + circular dependency
  record(results.acceptanceTests, '06. Detecção de pacote incompatível, dependência ausente e ciclo', () => {
    const incPkg = signPkg({
      id: 'PKG-INC-999',
      name: 'Pacote Incompatível',
      version: '9.5.0',
      description: 'Exige versão futura e cria ciclo',
      origin: 'Teste Incompatível',
      minCompatibleVersion: '9.0.0',
      targetVersion: '9.5.0',
      dependencies: ['DEP-MISSING', { id: 'DEP-LOOP', requires: ['PKG-INC-999'] }],
      payload: {}
    });
    const stg = eng.stagePackage(incPkg);
    assert.equal(stg.readyToApply, false);
    const types = stg.compatCheck.conflicts.map(c => c.type);
    assert.ok(types.includes('VERSION_INCOMPATIBLE'));
    assert.ok(types.includes('MISSING_DEPENDENCY'));
    assert.ok(types.includes('CIRCULAR_DEPENDENCY'));
    return types.join(', ');
  });

  // T7: Invalid / tampered SHA-256 package rejected
  record(results.acceptanceTests, '07. Pacote inválido/adulterado rejeitado por SHA-256 divergente', () => {
    const badPkg = JSON.parse(JSON.stringify(validPkg));
    badPkg.id = 'PKG-TAMPERED';
    badPkg.payload.fileOps[0].content = '{"tampered":true}';
    const stg = eng.stagePackage(badPkg);
    assert.equal(stg.readyToApply, false);
    assert.ok(stg.manifestCheck.errors.some(e => e.includes('SHA-256 divergente')));
    return 'Adulteração bloqueada pelo hash SHA-256';
  });

  // T8: Security scanner, privilege escalation, secret redaction, intentional exclusions & protected files
  record(results.acceptanceTests, '08. Segurança, redação de segredos, exclusões intencionais (CM/1522) e travas', () => {
    const evilPkg = signPkg({
      id: 'PKG-EVIL-312',
      name: 'Pacote Malicioso + Regressão',
      version: '3.1.2',
      description: 'Contém secret AIzaSyDummySecretValue1234567890ABCD e tenta reintroduzir CM/1522',
      origin: 'Teste Segurança',
      minCompatibleVersion: '3.0.0',
      targetVersion: '3.1.2',
      filesModified: ['public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html'],
      payload: {
        grantPermissions: true,
        script: 'require("child_process").execSync("whoami"); eval("1")',
        lorePatch: 'Ano 1522 CM — agesLocked: false',
        dataChanges: { resetExistingData: true },
        fileOps: [{ op: 'patch', path: 'public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html', search: 'x', replace: 'y' }]
      }
    });
    const stg = eng.stagePackage(evilPkg);
    assert.equal(stg.readyToApply, false);
    assert.equal(stg.securityCheck.ok, false);
    assert.equal(stg.permCheck.ok, false);
    const conflictTypes = stg.compatCheck.conflicts.map(c => c.type);
    assert.ok(conflictTypes.includes('PROTECTED_BASELINE'));
    assert.ok(conflictTypes.includes('INTENTIONAL_EXCLUSION_VIOLATION'));
    assert.ok(conflictTypes.includes('DATA_WIPE_RISK'));
    const rawLogs = fs.readFileSync(path.join(tmpRoot, 'updates', 'update-logs.jsonl'), 'utf8');
    assert.equal(/AIzaSyDummySecretValue/.test(rawLogs), false);
    return `Segurança bloqueou ${stg.securityCheck.findings.length} riscos + ${conflictTypes.length} violações`;
  });

  // T9: Manual rollback back to v3.1.0 + verification of historical log preservation
  record(results.acceptanceTests, '09. Rollback manual comprovado restaura versão v3.1.0, arquivos e dados anteriores mantendo histórico', () => {
    const rb = eng.rollbackUpdate(appliedRestoreId, { reason: 'Aceitação rollback manual' });
    assert.equal(rb.ok, true);
    assert.equal(rb.revertedToVersion, '3.1.0');
    assert.equal(fs.existsSync(path.join(tmpRoot, 'modules/notes-addon.json')), false);
    assert.equal(fs.readFileSync(path.join(tmpRoot, 'config/app-settings.json'), 'utf8'), initialCfg);
    const regFinal = eng.loadRegistry();
    assert.equal(regFinal.installedVersion, '3.1.0');
    assert.equal(regFinal.dataStore.collections.userNotes.length, 1);
    assert.ok(regFinal.history.filter(h => h.action === 'APPLY').length >= 1);
    assert.ok(regFinal.history.filter(h => h.action === 'ROLLBACK').length >= 2);
    return 'Rollback manual comprovado · histórico preservado';
  });

  // T10: Real stress test on Workspace Engine (volume, batch hashing, concurrent staging promises, latency, memory)
  const memBefore = process.memoryUsage().heapUsed;
  const st0 = performance.now();
  let stressErrors = 0;
  let maxBatchMs = 0;
  const stressOpsCount = 250;
  // Run sequential + concurrent Promise.all micro-batches of staging/analysis/hash validation
  const batches = [];
  for (let i = 0; i < stressOpsCount; i++) {
    const pkg = signPkg({
      id: `PKG-STRESS-${i}`,
      name: `Pacote Stress ${i}`,
      version: '3.1.1',
      description: 'Carga e concorrência isolada',
      origin: 'Stress Runner',
      minCompatibleVersion: '3.0.0',
      targetVersion: '3.1.1',
      payload: { dataIndex: i, notes: Array.from({ length: 10 }, (_, k) => `Linha ${i}-${k}`) }
    });
    batches.push(Promise.resolve().then(() => {
      const b0 = performance.now();
      const stg = eng.stagePackage(pkg);
      const dt = performance.now() - b0;
      if (dt > maxBatchMs) maxBatchMs = dt;
      if (!stg.readyToApply || !stg.manifestCheck.ok) stressErrors++;
    }));
  }
  await Promise.all(batches);
  const stressTotalMs = Math.round((performance.now() - st0) * 100) / 100;
  const memAfter = process.memoryUsage().heapUsed;
  const heapDeltaMb = Math.round(((memAfter - memBefore) / (1024 * 1024)) * 100) / 100;
  results.stressTests.workspace = {
    ok: stressErrors === 0,
    operations: stressOpsCount,
    errors: stressErrors,
    totalMs: stressTotalMs,
    avgMsPerOp: Math.round((stressTotalMs / stressOpsCount) * 1000) / 1000,
    maxOpMs: Math.round(maxBatchMs * 100) / 100,
    heapDeltaMb
  };
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

// Runtime VM tests directly on real public/game.html
const realGameHtml = fs.readFileSync(path.join(realRoot, 'public', 'game.html'), 'utf8');
const boot = bootGameInIsolatedVm(realGameHtml);
assert.equal(boot.runtimeErrors.length, 0, 'Zero runtime errors booting game.html');
assert.equal(boot.hasUpdateSystem, true, 'UVP_UPDATE_SYSTEM present');

const vmReport = vm.runInContext(`
(() => {
  const sys = window.UVP_UPDATE_SYSTEM;
  const out = {};

  // 1. Sample package & SHA-256 parity
  const sample = sys.buildSamplePackage();
  const r1 = sys.receivePackage(sample);
  out.stageOk = !!(r1.ok && r1.staging.analysis.readyToApply);

  // 2. Tampered hash rejection
  const tampered = JSON.parse(JSON.stringify(sample));
  tampered.payload.runtimeConfig.safeNotesEnabled = false;
  const aTampered = sys.analyzePackage(tampered, sys.loadStore());
  out.tamperedRejected = !aTampered.ok && aTampered.errors.length > 0;

  // 3. Exclusion + data wipe + privilege escalation blocking
  const bad = sys.buildSamplePackage();
  bad.payload.lorePatch = '1522 CM agesLocked: false';
  bad.payload.resetExistingData = true;
  bad.payload.grantPermissions = true;
  bad.integrityHash = sys.sha256Hex(sys.canonicalBody(bad));
  const aBad = sys.analyzePackage(bad, sys.loadStore());
  out.evilBlocked = !aBad.ok && aBad.securityFindings.length > 0 && aBad.conflicts.length >= 2;

  // 4. Isolated tests + simulated mid-apply failure auto-rollback + real apply + manual rollback
  sys.receivePackage(sample);
  const testRep = sys.runIsolatedTests();
  out.isolatedTestsOk = !!(testRep && testRep.ok && testRep.tests.length === 6);

  const hashPreFail = sys.sha256Hex(state);
  const failRes = sys.applyStagedPackage({ simulateMidApplyFailure: true });
  out.runtimeAutoRollbackOk = (failRes.rolledBack === true && failRes.rollback && failRes.rollback.exactMatch === true && failRes.rollback.dataSha256 === hashPreFail && sys.loadStore().installedVersion === '3.1.0');

  // Re-stage & apply cleanly
  sys.receivePackage(sample);
  sys.runIsolatedTests();
  const hashPreApply = sys.sha256Hex(state);
  const applyRes = sys.applyStagedPackage();
  const noteAfterApply = state.meta.updateChannelNote;
  out.runtimeApplyOk = !!(applyRes.ok && applyRes.toVersion === '3.1.1' && noteAfterApply === 'Era Única · Sem time skip');

  // Rollback back to v3.1.0
  const rbRes = sys.rollbackToBackup(applyRes.backupId, 'Teste aceitação VM');
  out.runtimeManualRollbackOk = !!(rbRes.ok && rbRes.revertedToVersion === '3.1.0' && rbRes.exactMatch === true && rbRes.dataSha256 === hashPreApply && state.meta.updateChannelNote === undefined);

  // 5. Render Mesa Mestre -> Atualizações sub-tab (empty staging + active staging)
  window.UVP_CODEX_HUB.ui.mesaTab = 'atualizacoes';
  window.UVP_CODEX_HUB.renderUnifiedMesa(document.getElementById('tab-mesa') || document.body);
  const boxHtml = document.getElementById('uvp-hub-mesa-unified')?.innerHTML || '';
  const hostEmptyHtml = document.getElementById('uvp-mesa-updates-host')?.innerHTML || '';
  sys.receivePackage(sample);
  window.UVP_CODEX_HUB.renderUnifiedMesa(document.getElementById('tab-mesa') || document.body);
  const hostStagedHtml = document.getElementById('uvp-mesa-updates-host')?.innerHTML || '';
  out.mesaTabRendered = boxHtml.includes('Atualizações') &&
    hostEmptyHtml.includes('Infraestrutura Oficial de Atualizações Futuras') &&
    hostEmptyHtml.includes('up-stage-btn') &&
    hostEmptyHtml.includes('up-stress-btn') &&
    hostStagedHtml.includes('up-apply-btn') &&
    hostStagedHtml.includes('up-run-tests');

  // 6. Runtime stress test (300 cycles + sim100)
  out.runtimeStress = sys.runRuntimeStressTest(300);

  // 7. Health & canonical invariants after all operations
  out.healthAfter = sys.runHealthCheck();
  out.locksCount = Object.keys(state.locks || {}).length;
  out.expAudit = window.UVP_EXPANSAO_COLOSSAL.auditExpansao();

  return out;
})();
`, boot.sandbox);

record(results.runtimeTests, 'VM 01. Pure-JS SHA-256 parity com Node crypto', () => {
  const sampleFromVm = vm.runInContext('JSON.stringify(window.UVP_UPDATE_SYSTEM.buildSamplePackage())', boot.sandbox);
  const parsed = JSON.parse(sampleFromVm);
  assert.equal(parsed.integrityHash, sha256(canonicalPackageBody(parsed)));
  return `SHA-256 idêntico (${parsed.integrityHash.slice(0, 16)}...)`;
});
record(results.runtimeTests, 'VM 02. Staging, testes isolados (6/6) e bloqueio de pacote adulterado/malicioso', () => {
  assert.equal(vmReport.stageOk, true);
  assert.equal(vmReport.tamperedRejected, true);
  assert.equal(vmReport.evilBlocked, true);
  assert.equal(vmReport.isolatedTestsOk, true);
  return '6/6 testes isolados OK';
});
record(results.runtimeTests, 'VM 03. Falha simulada + rollback automático e aplicação real + rollback manual', () => {
  assert.equal(vmReport.runtimeAutoRollbackOk, true);
  assert.equal(vmReport.runtimeApplyOk, true);
  assert.equal(vmReport.runtimeManualRollbackOk, true);
  return 'Checksums do estado 100% restaurados antes e depois';
});
record(results.runtimeTests, 'VM 04. Sub-aba Atualizações na Mesa Mestre + saúde e travas canônicas intactas', () => {
  assert.equal(vmReport.mesaTabRendered, true);
  assert.equal(vmReport.healthAfter.ok, true);
  assert.equal(vmReport.locksCount, EXPECTED_CANON_LOCKS);
  assert.equal(vmReport.expAudit.ok, true);
  return `${EXPECTED_CANON_LOCKS}/${EXPECTED_CANON_LOCKS} travas · ${vmReport.expAudit.passed}/${vmReport.expAudit.totalChecks} auditoria`;
});

results.stressTests.runtime = vmReport.runtimeStress;

// Run real workspace health check on real rootDir (non-destructive)
const realEng = createUpdateWorkspace(realRoot);
results.workspaceHealth = realEng.runHealthCheck({ deepVm: true });

console.log(JSON.stringify(results, null, 2));

const allOk =
  results.acceptanceTests.every(t => t.ok) &&
  results.runtimeTests.every(t => t.ok) &&
  results.stressTests.workspace.ok &&
  results.stressTests.runtime.ok &&
  results.workspaceHealth.ok;

if (!allOk) process.exit(1);
