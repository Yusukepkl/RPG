#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';

/**
 * UVP Official Update Engine — Workspace Layer (CP0)
 * Recebimento, Staging Isolado, Segurança, Compatibilidade, Backup,
 * Migrações Idempotentes/Reversíveis, Aplicação Atômica, Rollback e Saúde.
 */

export const INTENTIONAL_EXCLUSIONS = Object.freeze([
  {
    id: 'EXCL-CM-DATES',
    description: 'Sistema de datas / Calendário Marítimo / CM / 1522 (substituído por Era Única sem datas)',
    patterns: [/\b1522\b/, /\bCalendário Marítimo\b/i, /\bCM\b/]
  },
  {
    id: 'EXCL-FORCED-TIMESKIP',
    description: 'Time skips forçados e prazos fixos de Semana/Mês nos eventos (o salto escolhido pelo jogador na cena não passa por pacote)',
    patterns: [/\bSemana\s+\d+/i, /\bMês\s+\d+/i, /forcedTimeSkip\s*:\s*true/i]
  },
  {
    id: 'EXCL-AGE-PROGRESSION',
    description: 'Envelhecimento automático de personagens (agesLocked: true obrigatório fora do salto escolhido pelo jogador)',
    patterns: [/agesLocked\s*:\s*false/i, /ageProgression\s*:\s*true/i]
  },
  {
    id: 'EXCL-SPOILER-LEAK',
    description: 'Exposição de authorTruth fora da Mesa Mestre',
    patterns: [/exposeAuthorTruthInCodex\s*:\s*true/i]
  },
  {
    id: 'EXCL-DUP-CODEX-PANELS',
    description: 'Painéis duplicados legados ocultados pelo UVP_CODEX_HUB',
    patterns: [/removeCodexHubUnified\s*:\s*true/i]
  }
]);

export const ROLE_PERMISSIONS = Object.freeze({
  development: ['read', 'write', 'create_files', 'update', 'run_tests', 'manage_deps', 'migrate', 'rollback', 'read_logs', 'manage_versions'],
  test: ['read', 'run_tests', 'read_logs'],
  staging: ['read', 'write', 'create_files', 'run_tests', 'migrate', 'read_logs'],
  production: ['read', 'update', 'migrate', 'publish', 'rollback', 'read_logs', 'manage_versions', 'admin']
});

export const PROTECTED_FILES = Object.freeze([
  'public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html',
  'public/assets/aistudio/Paste_December_18__2026_-_2_06PM_b657a89c',
  'public/assets/aistudio/Paste_December_18__2026_-_2_35PM_c0a1211e'
]);

export const ALLOWED_PACKAGE_KINDS = Object.freeze([
  'code-package', 'config', 'new-module', 'module-update', 'ui-component',
  'script', 'dependency', 'data-structure', 'db-migration', 'resource',
  'hotfix', 'architecture', 'security', 'documentation', 'integration', 'full-bundle'
]);

export function redactSecrets(text) {
  return String(text ?? '')
    .replace(/(api[_-]?key|token|secret|password|authorization|bearer)\s*[:=]\s*(['"]?)([A-Za-z0-9._\-+/=]{6,})\2/gi, '$1=[REDACTED]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/sk-[A-Za-z0-9]{16,}/g, '[REDACTED_TOKEN]');
}

export function sha256(input) {
  const raw = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function canonicalPackageBody(pkg) {
  if (!pkg || typeof pkg !== 'object') return '{}';
  const clone = {
    id: pkg.id || '',
    name: pkg.name || '',
    version: pkg.version || '',
    date: pkg.date || '',
    description: pkg.description || '',
    origin: pkg.origin || '',
    kind: pkg.kind || 'code-package',
    minCompatibleVersion: pkg.minCompatibleVersion || '0.0.0',
    targetVersion: pkg.targetVersion || pkg.version || '',
    dependencies: pkg.dependencies || [],
    affectedComponents: pkg.affectedComponents || [],
    filesAdded: pkg.filesAdded || [],
    filesModified: pkg.filesModified || [],
    filesRemoved: pkg.filesRemoved || [],
    migrations: pkg.migrations || [],
    infrastructureReqs: pkg.infrastructureReqs || [],
    requiredPermissions: pkg.requiredPermissions || [],
    installInstructions: pkg.installInstructions || '',
    requiredTests: pkg.requiredTests || [],
    approvalCriteria: pkg.approvalCriteria || [],
    rollbackSupported: pkg.rollbackSupported !== false,
    payload: pkg.payload || {}
  };
  return JSON.stringify(clone);
}

export function parseSemver(v) {
  const m = String(v || '0.0.0').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return NaN;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function createUpdateWorkspace(rootDir = process.cwd()) {
  const updatesDir = path.join(rootDir, 'updates');
  const stagingDir = path.join(updatesDir, 'staging');
  const backupsDir = path.join(updatesDir, 'backups');
  const packagesDir = path.join(updatesDir, 'packages');
  const registryPath = path.join(updatesDir, 'registry.json');
  const logsPath = path.join(updatesDir, 'update-logs.jsonl');

  function ensureDirs() {
    [updatesDir, stagingDir, backupsDir, packagesDir].forEach(d => fs.mkdirSync(d, { recursive: true }));
    if (!fs.existsSync(registryPath)) {
      const gamePath = path.join(rootDir, 'public', 'game.html');
      const initialRegistry = {
        schema: 'uvp-update-registry/v1',
        installedVersion: '3.1.0',
        environment: 'development',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        installedComponents: {
          'public/game.html': fs.existsSync(gamePath) ? { sha256: sha256(fs.readFileSync(gamePath, 'utf8')), size: fs.statSync(gamePath).size } : null
        },
        intentionalExclusions: INTENTIONAL_EXCLUSIONS.map(e => ({ id: e.id, description: e.description })),
        appliedPackages: [],
        history: [],
        dataStore: {
          schemaVersion: 3,
          collections: {},
          migrationsApplied: []
        }
      };
      fs.writeFileSync(registryPath, JSON.stringify(initialRegistry, null, 2), 'utf8');
    }
  }

  function loadRegistry() {
    ensureDirs();
    return JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  }

  function saveRegistry(reg) {
    ensureDirs();
    reg.updatedAt = new Date().toISOString();
    fs.writeFileSync(registryPath, JSON.stringify(reg, null, 2), 'utf8');
  }

  function logEvent(phase, status, message, details = {}) {
    ensureDirs();
    const entry = {
      ts: new Date().toISOString(),
      phase,
      status,
      message: redactSecrets(message),
      details: JSON.parse(redactSecrets(JSON.stringify(details)))
    };
    fs.appendFileSync(logsPath, JSON.stringify(entry) + '\n', 'utf8');
    return entry;
  }

  function readLogs(limit = 100) {
    ensureDirs();
    if (!fs.existsSync(logsPath)) return [];
    const lines = fs.readFileSync(logsPath, 'utf8').trim().split('\n').filter(Boolean);
    return lines.slice(-limit).map(l => JSON.parse(l));
  }

  function resolveSafePath(relPath) {
    const clean = String(relPath || '').replace(/^\/+/, '');
    if (!clean || clean.includes('..') || path.isAbsolute(clean)) {
      throw new Error(`Caminho inválido ou traversal detectado: ${relPath}`);
    }
    const full = path.resolve(rootDir, clean);
    const rootResolved = path.resolve(rootDir);
    if (!full.startsWith(rootResolved + path.sep) && full !== rootResolved) {
      throw new Error(`Caminho fora da raiz do workspace: ${relPath}`);
    }
    return { rel: clean.replace(/\\/g, '/'), full };
  }

  function validateManifest(pkg) {
    const errors = [];
    const warnings = [];
    if (!pkg || typeof pkg !== 'object') {
      return { ok: false, errors: ['Pacote deve ser um objeto JSON válido.'], warnings };
    }
    const required = ['id', 'name', 'version', 'description', 'origin', 'targetVersion'];
    for (const f of required) {
      if (!pkg[f] || String(pkg[f]).trim() === '') errors.push(`Campo obrigatório ausente: ${f}`);
    }
    if (pkg.kind && !ALLOWED_PACKAGE_KINDS.includes(pkg.kind)) {
      warnings.push(`Tipo de pacote não padrão: ${pkg.kind}`);
    }
    if (!parseSemver(pkg.version)) errors.push(`Versão inválida (SemVer esperado): ${pkg.version}`);
    if (!parseSemver(pkg.targetVersion)) errors.push(`targetVersion inválida: ${pkg.targetVersion}`);
    if (pkg.minCompatibleVersion && !parseSemver(pkg.minCompatibleVersion)) {
      errors.push(`minCompatibleVersion inválida: ${pkg.minCompatibleVersion}`);
    }
    if (!pkg.integrityHash) {
      errors.push('Hash de integridade (integrityHash SHA-256) ausente.');
    } else {
      const computed = sha256(canonicalPackageBody(pkg));
      if (computed !== pkg.integrityHash) {
        errors.push(`Falha de integridade: SHA-256 divergente (esperado ${computed}, recebido ${pkg.integrityHash}).`);
      }
    }
    if (!pkg.signature || !pkg.signature.signer || !pkg.signature.tokenHash) {
      warnings.push('Assinatura de autenticidade ausente ou simplificada (exige revisão manual).');
    }
    return { ok: errors.length === 0, errors, warnings };
  }

  function scanSecurity(pkg) {
    const findings = [];
    const serialized = JSON.stringify(pkg.payload || {});
    const dangerousPatterns = [
      { id: 'SEC-SHELL', severity: 'critical', re: /\b(execSync|spawnSync|child_process)\b/i, msg: 'Uso de execução de shell não autorizada no pacote.' },
      { id: 'SEC-EVAL', severity: 'high', re: /\b(eval\s*\(|new\s+Function\s*\()/i, msg: 'Execução dinâmica insegura (eval/Function).' },
      { id: 'SEC-RM', severity: 'critical', re: /rmSync|unlinkSync|rmdirSync/i, msg: 'Operação destrutiva de exclusão de arquivos.' },
      { id: 'SEC-SECRET', severity: 'critical', re: /(AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9]{16,}|process\.env\.[A-Z0-9_]*KEY)/, msg: 'Possível exposição ou leitura de segredo/chave privada.' },
      { id: 'SEC-PRIV-ESC', severity: 'critical', re: /selfGrantPermissions|bypassAuth|disableSecurity|locks\s*=\s*\{\s*\}/i, msg: 'Tentativa de escalonamento de privilégios ou desativação de segurança.' },
      { id: 'SEC-NET', severity: 'high', re: /fetch\s*\(\s*['"]https?:\/\/(?!localhost|127\.0\.0\.1)/i, msg: 'Comunicação externa não justificada detectada.' }
    ];
    for (const rule of dangerousPatterns) {
      if (rule.re.test(serialized)) {
        findings.push({ id: rule.id, severity: rule.severity, message: rule.msg });
      }
    }
    // Check undeclared file touches
    const declaredAdded = new Set(pkg.filesAdded || []);
    const declaredMod = new Set(pkg.filesModified || []);
    const declaredRem = new Set(pkg.filesRemoved || []);
    const ops = Array.isArray(pkg.payload?.fileOps) ? pkg.payload.fileOps : [];
    for (const op of ops) {
      if (op.op === 'add' && !declaredAdded.has(op.path)) {
        findings.push({ id: 'SEC-UNDECLARED-ADD', severity: 'high', message: `Arquivo adicionado sem declaração no manifesto: ${op.path}` });
      }
      if ((op.op === 'modify' || op.op === 'patch') && !declaredMod.has(op.path)) {
        findings.push({ id: 'SEC-UNDECLARED-MOD', severity: 'high', message: `Arquivo modificado sem declaração no manifesto: ${op.path}` });
      }
      if (op.op === 'remove' && !declaredRem.has(op.path)) {
        findings.push({ id: 'SEC-UNDECLARED-REM', severity: 'critical', message: `Arquivo removido sem declaração no manifesto: ${op.path}` });
      }
    }
    // Check secret leakage inside logs/metadata
    const rawPkg = JSON.stringify(pkg);
    if (/(AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9]{16,})/.test(rawPkg)) {
      findings.push({ id: 'SEC-SECRET-META', severity: 'critical', message: 'Segredo detectado no manifesto do pacote.' });
    }
    const criticalOrHigh = findings.filter(f => f.severity === 'critical' || f.severity === 'high');
    return { ok: criticalOrHigh.length === 0, findings };
  }

  function checkPermissions(pkg, actorRole = 'development', explicitApproval = false) {
    const allowed = new Set(ROLE_PERMISSIONS[actorRole] || []);
    const needed = Array.isArray(pkg.requiredPermissions) ? pkg.requiredPermissions : [];
    const missing = needed.filter(p => !allowed.has(p));
    const destructiveOps = [];
    if ((pkg.filesRemoved || []).length > 0) destructiveOps.push('remoção de arquivos');
    if ((pkg.migrations || []).some(m => m.reversible === false)) destructiveOps.push('migração irreversível');
    if (pkg.payload?.grantPermissions) destructiveOps.push('auto-concessão de privilégios');

    const requiresExplicitApproval = destructiveOps.length > 0;
    const ok = missing.length === 0 && !pkg.payload?.grantPermissions && (!requiresExplicitApproval || explicitApproval);
    return {
      ok,
      actorRole,
      allowed: [...allowed],
      needed,
      missing,
      destructiveOps,
      requiresExplicitApproval,
      explicitApproval
    };
  }

  function checkCompatibilityAndConflicts(pkg, reg) {
    const conflicts = [];
    const warnings = [];
    const currentVer = reg.installedVersion;

    // 1. Version compatibility
    const minCmp = compareSemver(currentVer, pkg.minCompatibleVersion || '0.0.0');
    const tgtCmp = compareSemver(pkg.targetVersion, currentVer);
    const versionCompatible = !Number.isNaN(minCmp) && minCmp >= 0 && !Number.isNaN(tgtCmp) && tgtCmp >= 0;
    if (!versionCompatible) {
      conflicts.push({
        type: 'VERSION_INCOMPATIBLE',
        severity: 'blocking',
        message: `Versão instalada (${currentVer}) incompatível com faixa do pacote (min=${pkg.minCompatibleVersion}, target=${pkg.targetVersion}).`
      });
    }

    // 2. Dependencies + circular dependency detection
    const appliedIds = new Set((reg.appliedPackages || []).map(p => p.id));
    const deps = Array.isArray(pkg.dependencies) ? pkg.dependencies : [];
    const visited = new Set([pkg.id]);
    for (const dep of deps) {
      const depId = typeof dep === 'string' ? dep : dep.id;
      if (visited.has(depId)) {
        conflicts.push({ type: 'CIRCULAR_DEPENDENCY', severity: 'blocking', message: `Dependência circular detectada envolvendo ${depId}.` });
      } else if (!appliedIds.has(depId) && !(dep && dep.optional)) {
        conflicts.push({ type: 'MISSING_DEPENDENCY', severity: 'blocking', message: `Dependência obrigatória não instalada: ${depId}.` });
      }
      if (dep && Array.isArray(dep.requires) && dep.requires.includes(pkg.id)) {
        conflicts.push({ type: 'CIRCULAR_DEPENDENCY', severity: 'blocking', message: `Dependência circular mútua entre ${pkg.id} e ${depId}.` });
      }
    }

    // 3. File conflict, missing target, protected backups, destructive empty wipes
    const ops = Array.isArray(pkg.payload?.fileOps) ? pkg.payload.fileOps : [];
    for (const op of ops) {
      const { rel, full } = resolveSafePath(op.path);
      if (PROTECTED_FILES.includes(rel)) {
        conflicts.push({ type: 'PROTECTED_BASELINE', severity: 'blocking', message: `Alteração proibida em arquivo histórico protegido: ${rel}` });
      }
      if (op.op === 'add' && fs.existsSync(full)) {
        conflicts.push({ type: 'FILE_EXISTS_CONFLICT', severity: 'approval-required', target: rel, message: `Arquivo já existe e não pode ser sobrescrito silenciosamente: ${rel}` });
      }
      if ((op.op === 'modify' || op.op === 'patch') && !fs.existsSync(full)) {
        conflicts.push({ type: 'TARGET_MISSING', severity: 'blocking', target: rel, message: `Alvo de modificação não encontrado: ${rel}` });
      }
      if (op.op === 'modify' && typeof op.content === 'string') {
        const curText = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
        if (curText.length > 500 && op.content.trim().length < 50) {
          conflicts.push({ type: 'EMPTY_WIPE_RISK', severity: 'blocking', target: rel, message: `Risco de substituição por arquivo vazio/padrão em ${rel}` });
        }
        if (op.expectedSha256 && sha256(curText) !== op.expectedSha256) {
          conflicts.push({ type: 'BASE_HASH_CONFLICT', severity: 'approval-required', target: rel, message: `Conflito de versão: ${rel} foi modificado desde a geração do patch.` });
        }
      }
      if (op.op === 'patch' && fs.existsSync(full)) {
        const curText = fs.readFileSync(full, 'utf8');
        if (op.expectedBaseSha256 && sha256(curText) !== op.expectedBaseSha256) {
          conflicts.push({ type: 'BASE_HASH_CONFLICT', severity: 'approval-required', target: rel, message: `Hash base divergente em ${rel}; requer revisão manual.` });
        }
        if (op.search && !curText.includes(op.search)) {
          conflicts.push({ type: 'PATCH_ANCHOR_MISSING', severity: 'blocking', target: rel, message: `Trecho esperado não encontrado para patch incremental em ${rel}.` });
        }
      }
      if (op.op === 'remove') {
        conflicts.push({ type: 'REMOVAL_REQUIRES_APPROVAL', severity: 'approval-required', target: rel, message: `Remoção solicitada requer aprovação explícita: ${rel}` });
      }
    }

    // 4. Intentional exclusions & canonical locks guard
    const textToInspect = JSON.stringify(pkg.payload || {});
    for (const excl of INTENTIONAL_EXCLUSIONS) {
      if (excl.patterns.some(re => re.test(textToInspect))) {
        conflicts.push({
          type: 'INTENTIONAL_EXCLUSION_VIOLATION',
          severity: 'blocking',
          exclusionId: excl.id,
          message: `Tentativa de reintroduzir recurso removido intencionalmente (${excl.id}): ${excl.description}`
        });
      }
    }

    // 5. Game locks & data integrity check on patches targeting public/game.html
    for (const op of ops) {
      if (String(op.path || '').endsWith('public/game.html') && op.op === 'patch' && /grandLineLockedUntilReady\s*:\s*true|agesLocked\s*:\s*false|schemaVersion\s*:\s*[12]\b/.test(op.replace || '')) {
        conflicts.push({
          type: 'CANONICAL_RULE_VIOLATION',
          severity: 'blocking',
          message: 'Patch tenta quebrar trava canônica (grandLineLockedUntilReady / agesLocked / schemaVersion).'
        });
      }
    }

    // 6. Data wipe guard
    if (pkg.payload?.resetExistingData === true || pkg.payload?.dataChanges?.resetExistingData === true) {
      conflicts.push({
        type: 'DATA_WIPE_RISK',
        severity: 'blocking',
        message: 'Alteração tenta redefinir dados persistentes existentes para padrão vazio.'
      });
    }

    return {
      ok: conflicts.length === 0,
      versionCompatible,
      conflicts,
      warnings
    };
  }

  function stagePackage(pkgInput, opts = {}) {
    ensureDirs();
    const reg = loadRegistry();
    const pkg = typeof pkgInput === 'string' ? JSON.parse(pkgInput) : pkgInput;
    const pkgIdSafe = String(pkg?.id || `pkg-${Date.now()}`).replace(/[^A-Za-z0-9._-]/g, '_');
    const stagedFile = path.join(stagingDir, `${pkgIdSafe}.staged.json`);

    // Always write isolated in staging first; NEVER alter app files here
    const manifestCheck = validateManifest(pkg);
    const securityCheck = scanSecurity(pkg || {});
    const compatCheck = manifestCheck.ok ? checkCompatibilityAndConflicts(pkg, reg) : { ok: false, versionCompatible: false, conflicts: [], warnings: [] };
    const permCheck = checkPermissions(pkg || {}, opts.role || reg.environment || 'development', !!opts.explicitApproval);

    const ops = Array.isArray(pkg?.payload?.fileOps) ? pkg.payload.fileOps : [];
    const impact = {
      added: ops.filter(o => o.op === 'add').map(o => o.path),
      modified: ops.filter(o => o.op === 'modify' || o.op === 'patch').map(o => o.path),
      removed: ops.filter(o => o.op === 'remove').map(o => o.path),
      migrations: (pkg?.migrations || []).map(m => ({ id: m.id, reversible: m.reversible !== false, idempotent: m.idempotent !== false })),
      affectedComponents: pkg?.affectedComponents || []
    };

    const blockingConflicts = compatCheck.conflicts.filter(c => c.severity === 'blocking');
    const approvalConflicts = compatCheck.conflicts.filter(c => c.severity !== 'blocking');
    const readyToApply = manifestCheck.ok && securityCheck.ok && permCheck.ok && blockingConflicts.length === 0 && (approvalConflicts.length === 0 || !!opts.approveConflicts);

    const stagedRecord = {
      stagedAt: new Date().toISOString(),
      status: readyToApply ? 'STAGED_READY' : (manifestCheck.ok && securityCheck.ok ? 'STAGED_CONFLICT_OR_APPROVAL' : 'STAGED_REJECTED'),
      manifestCheck,
      securityCheck,
      compatCheck,
      permCheck,
      impact,
      readyToApply,
      package: pkg
    };
    fs.writeFileSync(stagedFile, JSON.stringify(stagedRecord, null, 2), 'utf8');
    logEvent('STAGING', stagedRecord.status, `Pacote ${pkgIdSafe} isolado em staging`, {
      version: pkg?.version,
      readyToApply,
      conflicts: compatCheck.conflicts.length,
      securityFindings: securityCheck.findings.length
    });
    return { stagedFile, ...stagedRecord };
  }

  function createRestorePoint(pkgId, affectedRelPaths, reg) {
    ensureDirs();
    const restoreId = `rp-${Date.now()}-${String(pkgId).replace(/[^A-Za-z0-9_-]/g, '_')}`;
    const rpDir = path.join(backupsDir, restoreId);
    const codeDir = path.join(rpDir, 'code');
    fs.mkdirSync(codeDir, { recursive: true });

    const codeFilesMeta = [];
    for (const relPath of affectedRelPaths) {
      const { rel, full } = resolveSafePath(relPath);
      const existed = fs.existsSync(full);
      const backupFile = path.join(codeDir, rel);
      let fileHash = null;
      if (existed) {
        fs.mkdirSync(path.dirname(backupFile), { recursive: true });
        const content = fs.readFileSync(full, 'utf8');
        fs.writeFileSync(backupFile, content, 'utf8');
        fileHash = sha256(content);
      }
      codeFilesMeta.push({ path: rel, existed, sha256: fileHash });
    }

    // Separate DATA backup from CODE backup (0.5 / 0.9)
    const dataSnapshot = {
      savedAt: new Date().toISOString(),
      installedVersion: reg.installedVersion,
      registrySnapshot: JSON.parse(JSON.stringify(reg)),
      dataStoreSnapshot: JSON.parse(JSON.stringify(reg.dataStore || { schemaVersion: 3, collections: {}, migrationsApplied: [] }))
    };
    const dataBackupPath = path.join(rpDir, 'data-backup.json');
    const manifestPath = path.join(rpDir, 'restore-manifest.json');
    fs.writeFileSync(dataBackupPath, JSON.stringify(dataSnapshot, null, 2), 'utf8');
    const manifest = {
      restoreId,
      pkgId,
      createdAt: new Date().toISOString(),
      previousVersion: reg.installedVersion,
      codeFiles: codeFilesMeta,
      dataBackupPath: path.relative(rootDir, dataBackupPath),
      codeBackupSha256: sha256(JSON.stringify(codeFilesMeta)),
      dataBackupSha256: sha256(JSON.stringify(dataSnapshot))
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    logEvent('BACKUP', 'CREATED', `Ponto de restauração separado (código + dados) criado: ${restoreId}`, { files: codeFilesMeta.length });
    return { restoreId, rpDir, manifest };
  }

  function applyMigrationList(migrations, dataStore, dryRun = false) {
    const store = JSON.parse(JSON.stringify(dataStore || { schemaVersion: 3, collections: {}, migrationsApplied: [] }));
    const executed = [];
    for (const mig of (migrations || [])) {
      if (!mig || !mig.id) throw new Error('Migração inválida sem id.');
      // Idempotency check
      if (mig.idempotent !== false && store.migrationsApplied.includes(mig.id)) {
        executed.push({ id: mig.id, status: 'skipped-idempotent' });
        continue;
      }
      if (mig.reversible === false && !mig.authorizedIrreversible) {
        throw new Error(`Migração ${mig.id} não reversível bloqueada sem autorização específica.`);
      }
      const beforeHash = sha256(store.collections);
      if (mig.op === 'upsert-collection-items' && mig.collection) {
        const existing = Array.isArray(store.collections[mig.collection]) ? store.collections[mig.collection] : [];
        const byId = new Map(existing.map(x => [x.id, x]));
        for (const item of (mig.items || [])) {
          if (item && item.id) byId.set(item.id, { ...(byId.get(item.id) || {}), ...item });
        }
        store.collections[mig.collection] = [...byId.values()];
      } else if (mig.op === 'set-meta-defaults' && mig.defaults) {
        store.collections._meta = { ...(store.collections._meta || {}), ...mig.defaults };
      } else if (mig.op === 'noop') {
        // Safe verification step
      } else {
        throw new Error(`Operação de migração não reconhecida: ${mig.op}`);
      }
      store.migrationsApplied.push(mig.id);
      const afterHash = sha256(store.collections);
      executed.push({ id: mig.id, status: dryRun ? 'dry-run-ok' : 'applied', beforeHash, afterHash });
    }
    return { store, executed };
  }

  function rollbackUpdate(restoreId, options = {}) {
    ensureDirs();
    const rpDir = path.join(backupsDir, restoreId);
    const manifestPath = path.join(rpDir, 'restore-manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Ponto de restauração não encontrado: ${restoreId}`);
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const codeDir = path.join(rpDir, 'code');
    const dataBackup = JSON.parse(fs.readFileSync(path.join(rpDir, 'data-backup.json'), 'utf8'));

    // 1. Revert CODE files separately
    const codeRestored = [];
    for (const f of manifest.codeFiles) {
      const { full } = resolveSafePath(f.path);
      if (f.existed) {
        const src = path.join(codeDir, f.path);
        const content = fs.readFileSync(src, 'utf8');
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, content, 'utf8');
        if (sha256(content) !== f.sha256) {
          throw new Error(`Falha de checksum no rollback do arquivo ${f.path}`);
        }
        codeRestored.push({ path: f.path, action: 'restored', sha256: f.sha256 });
      } else {
        if (fs.existsSync(full)) fs.unlinkSync(full);
        codeRestored.push({ path: f.path, action: 'removed-added-file' });
      }
    }

    // 2. Revert DATA separately without erasing update history
    const currentReg = loadRegistry();
    const preservedHistory = [...(currentReg.history || [])];
    const restoredReg = JSON.parse(JSON.stringify(dataBackup.registrySnapshot));
    restoredReg.dataStore = JSON.parse(JSON.stringify(dataBackup.dataStoreSnapshot));
    restoredReg.history = preservedHistory;
    restoredReg.history.push({
      action: 'ROLLBACK',
      restoreId,
      pkgId: manifest.pkgId,
      revertedToVersion: manifest.previousVersion,
      reason: options.reason || 'Rollback solicitado/automático',
      at: new Date().toISOString(),
      codeRestoredCount: codeRestored.length
    });
    saveRegistry(restoredReg);
    logEvent('ROLLBACK', 'OK', `Rollback completo (código e dados separados) para ${restoreId}`, {
      revertedTo: manifest.previousVersion,
      codeRestoredCount: codeRestored.length
    });
    return {
      ok: true,
      restoreId,
      revertedToVersion: manifest.previousVersion,
      codeRestored,
      dataStoreSha256: sha256(restoredReg.dataStore)
    };
  }

  function runHealthCheck(options = {}) {
    ensureDirs();
    const reg = loadRegistry();
    const gamePath = path.join(rootDir, 'public', 'game.html');
    const checks = [];

    // Check 1: game.html existence & JS syntax via vm.Script (inline + local /js/*.js modules)
    let gameHtml = '';
    let allCode = '';
    if (fs.existsSync(gamePath)) {
      gameHtml = fs.readFileSync(gamePath, 'utf8');
      allCode = gameHtml;
      const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
      let m;
      let idx = 0;
      let extCount = 0;
      let syntaxOk = true;
      let syntaxErr = null;
      while ((m = scriptRegex.exec(gameHtml)) !== null) {
        const srcMatch = (m[1] || '').match(/\bsrc\s*=\s*["']([^"']+)["']/i);
        if (!srcMatch) {
          try { new vm.Script(m[2], { filename: `game-inline-${idx++}.js` }); }
          catch (err) { syntaxOk = false; syntaxErr = err.message; break; }
        } else {
          const src = srcMatch[1];
          if (!/^https?:\/\//i.test(src)) {
            const relMod = src.replace(/^\/+/, '');
            const modFull = path.join(rootDir, 'public', relMod);
            if (!fs.existsSync(modFull)) {
              syntaxOk = false;
              syntaxErr = `Módulo externo ausente: public/${relMod}`;
              break;
            }
            try {
              const code = fs.readFileSync(modFull, 'utf8');
              new vm.Script(code, { filename: `public/${relMod}` });
              allCode += '\n' + code;
              extCount++;
            } catch (err) {
              syntaxOk = false;
              syntaxErr = `public/${relMod}: ${err.message}`;
              break;
            }
          }
        }
      }
      checks.push({ id: 'HLTH-SYNTAX', ok: syntaxOk, detail: syntaxOk ? `${idx} blocos inline + ${extCount} módulos externos JS válidos` : syntaxErr });
    } else {
      checks.push({ id: 'HLTH-SYNTAX', ok: false, detail: 'public/game.html ausente' });
    }

    // Check 2: Protected baseline files intact
    const baseOk = PROTECTED_FILES.every(rel => fs.existsSync(path.join(rootDir, rel)));
    checks.push({ id: 'HLTH-BASELINE', ok: baseOk, detail: baseOk ? '3 arquivos históricos protegidos íntegros' : 'Arquivo histórico ausente' });

    // Check 3: Critical locks & Era Única invariants in code
    const locksMatch = /grandLineLockedUntilReady\s*:\s*false/.test(allCode) && /agesLocked\s*:\s*true/.test(allCode);
    checks.push({ id: 'HLTH-LOCKS', ok: locksMatch, detail: locksMatch ? 'Travas canônicas e idades travadas preservadas' : 'Invariante de trava ausente' });

    // Check 4: Update registry persistence
    const regOk = !!(reg && reg.schema === 'uvp-update-registry/v1' && reg.installedVersion);
    checks.push({ id: 'HLTH-REGISTRY', ok: regOk, detail: regOk ? `Versão ${reg.installedVersion} · ${reg.history.length} registros` : 'Registro corrompido' });

    // Check 5: Optional full VM runtime boot check (deep health)
    if (options.deepVm && gameHtml) {
      try {
        const vmRes = bootGameInIsolatedVm(gameHtml, { publicDir: path.join(rootDir, 'public') });
        checks.push({
          id: 'HLTH-VM-BOOT',
          ok: vmRes.runtimeErrors.length === 0 && vmRes.auditOk && vmRes.locksCount === vmRes.locksExpected && vmRes.loreAntiSpoilerOk,
          detail: `runtimeErrors=${vmRes.runtimeErrors.length} · locks=${vmRes.locksCount}/${vmRes.locksExpected} · audit=${vmRes.auditScore}`
        });
      } catch (err) {
        checks.push({ id: 'HLTH-VM-BOOT', ok: false, detail: err.message });
      }
    }

    const ok = checks.every(c => c.ok);
    return { ok, checkedAt: new Date().toISOString(), installedVersion: reg.installedVersion, checks };
  }

  function applyStagedPackage(pkgInput, opts = {}) {
    ensureDirs();
    const staged = stagePackage(pkgInput, opts);
    if (!staged.readyToApply) {
      logEvent('APPLY', 'BLOCKED', `Aplicação bloqueada em staging para ${staged.package?.id}`, { status: staged.status });
      return { ok: false, applied: false, blocked: true, stageResult: staged };
    }

    const reg = loadRegistry();
    const pkg = staged.package;
    const ops = Array.isArray(pkg.payload?.fileOps) ? pkg.payload.fileOps : [];
    const affectedPaths = [...new Set([
      ...(pkg.filesAdded || []),
      ...(pkg.filesModified || []),
      ...(pkg.filesRemoved || []),
      ...ops.map(o => o.path)
    ])];

    // 1. Pre-flight isolated test of migrations (dry-run)
    const dryMig = applyMigrationList(pkg.migrations || [], reg.dataStore, true);

    // 2. Create atomic separated backup (code + data)
    const restorePoint = createRestorePoint(pkg.id, affectedPaths, reg);

    try {
      // 3. Atomic-like staged write using temporary files first
      const appliedFiles = [];
      for (const op of ops) {
        const { rel, full } = resolveSafePath(op.path);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        if (op.op === 'add' || op.op === 'modify') {
          const tmp = `${full}.uvp-tmp-${process.pid}`;
          fs.writeFileSync(tmp, op.content, 'utf8');
          fs.renameSync(tmp, full);
          appliedFiles.push({ path: rel, op: op.op, sha256: sha256(op.content) });
        } else if (op.op === 'patch') {
          const cur = fs.readFileSync(full, 'utf8');
          if (!cur.includes(op.search)) throw new Error(`Âncora perdida durante aplicação em ${rel}`);
          const next = cur.replace(op.search, op.replace);
          const tmp = `${full}.uvp-tmp-${process.pid}`;
          fs.writeFileSync(tmp, next, 'utf8');
          fs.renameSync(tmp, full);
          appliedFiles.push({ path: rel, op: 'patch', sha256: sha256(next) });
        } else if (op.op === 'remove') {
          if (fs.existsSync(full)) fs.unlinkSync(full);
          appliedFiles.push({ path: rel, op: 'remove' });
        }
      }

      // Simulated controlled mid-apply failure for rollback acceptance testing
      if (opts.simulateFailureAfterFileWrite) {
        throw new Error('FALHA_CONTROLADA_POS_ESCRITA: simulando erro crítico no meio da aplicação.');
      }

      // 4. Execute data migrations safely
      const migRes = applyMigrationList(pkg.migrations || [], reg.dataStore, false);
      reg.dataStore = migRes.store;

      // 5. Verify health before declaring completion (0.8 / 0.12)
      const health = runHealthCheck({ deepVm: !!opts.deepHealth });
      if (!health.ok) {
        throw new Error(`Verificação de saúde pós-aplicação falhou: ${JSON.stringify(health.checks.filter(c => !c.ok))}`);
      }

      // 6. Commit registry & immutable history
      const prevVersion = reg.installedVersion;
      reg.installedVersion = pkg.targetVersion;
      for (const af of appliedFiles) {
        if (af.op === 'remove') delete reg.installedComponents[af.path];
        else reg.installedComponents[af.path] = { sha256: af.sha256 };
      }
      const record = {
        action: 'APPLY',
        id: pkg.id,
        name: pkg.name,
        fromVersion: prevVersion,
        toVersion: pkg.targetVersion,
        origin: pkg.origin,
        appliedAt: new Date().toISOString(),
        restoreId: restorePoint.restoreId,
        filesAdded: pkg.filesAdded || [],
        filesModified: pkg.filesModified || [],
        filesRemoved: pkg.filesRemoved || [],
        migrations: migRes.executed,
        testsSummary: opts.testsSummary || { dryMigration: dryMig.executed.length, healthOk: true },
        integrityHash: pkg.integrityHash
      };
      reg.appliedPackages.push({ id: pkg.id, version: pkg.targetVersion, restoreId: restorePoint.restoreId, appliedAt: record.appliedAt });
      reg.history.push(record);
      saveRegistry(reg);

      logEvent('APPLY', 'SUCCESS', `Pacote ${pkg.id} (${pkg.targetVersion}) aplicado com saúde OK`, { restoreId: restorePoint.restoreId });
      return {
        ok: true,
        applied: true,
        fromVersion: prevVersion,
        toVersion: pkg.targetVersion,
        restoreId: restorePoint.restoreId,
        appliedFiles,
        migrations: migRes.executed,
        health
      };
    } catch (err) {
      logEvent('APPLY', 'FAILED_ROLLING_BACK', `Erro ao aplicar ${pkg.id}: ${err.message}`, { restoreId: restorePoint.restoreId });
      const rb = rollbackUpdate(restorePoint.restoreId, { reason: `Auto-rollback após falha: ${err.message}` });
      return {
        ok: false,
        applied: false,
        rolledBack: true,
        error: err.message,
        rollback: rb
      };
    }
  }

  function diffVersions(vA, vB) {
    const reg = loadRegistry();
    return reg.history.filter(h => h.action === 'APPLY' && (!vA || compareSemver(h.toVersion, vA) >= 0) && (!vB || compareSemver(h.toVersion, vB) <= 0));
  }

  return {
    rootDir,
    updatesDir,
    stagingDir,
    backupsDir,
    ensureDirs,
    loadRegistry,
    saveRegistry,
    logEvent,
    readLogs,
    validateManifest,
    scanSecurity,
    checkPermissions,
    checkCompatibilityAndConflicts,
    stagePackage,
    createRestorePoint,
    applyMigrationList,
    applyStagedPackage,
    rollbackUpdate,
    runHealthCheck,
    diffVersions
  };
}

/**
 * Isolated VM boot helper for real end-to-end game.html verification without network.
 */
export function bootGameInIsolatedVm(html, options = {}) {
  const publicDir = options.publicDir || path.join(process.cwd(), 'public');
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  const scripts = [];
  let m;
  while ((m = scriptRegex.exec(html)) !== null) {
    const srcMatch = (m[1] || '').match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) {
      scripts.push({ filename: `inline-${scripts.length}.js`, code: m[2] });
    } else if (!/^https?:\/\//i.test(srcMatch[1])) {
      const rel = srcMatch[1].replace(/^\/+/, '');
      const full = path.join(publicDir, rel);
      if (fs.existsSync(full)) {
        scripts.push({ filename: rel, code: fs.readFileSync(full, 'utf8') });
        // A VM não baixa nada depois: os pacotes do códex entram junto (soAbertura: só o que a primeira tela recebe).
        if (rel === 'js/00-codex-dados.js' && !options.soAbertura) {
          fs.readdirSync(path.join(publicDir, 'js/codex')).filter(f => f !== 'textos.js').map(f => `js/codex/${f}`).forEach(p => scripts.push({ filename: p, code: fs.readFileSync(path.join(publicDir, p), 'utf8') }));
        }
      }
    }
  }
  const elements = new Map();
  function makeEl(tag, id = '') {
    const el = {
      tagName: (tag || 'DIV').toUpperCase(), id, className: '', _innerHTML: '', textContent: '', value: '', checked: false, disabled: false, hidden: false,
      style: { setProperty() {}, removeProperty() {}, cssText: '' }, dataset: {}, attributes: {}, children: [], parentNode: null,
      classList: { _set: new Set(), add(...cs) { cs.forEach(c => c && this._set.add(c)); }, remove(...cs) { cs.forEach(c => this._set.delete(c)); }, toggle(c, f) { if (f === undefined) { if (this._set.has(c)) { this._set.delete(c); return false; } this._set.add(c); return true; } if (f) this._set.add(c); else this._set.delete(c); return !!f; }, contains(c) { return this._set.has(c); } },
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) {
        this._innerHTML = String(v ?? '');
        this.children = [];
        let im; const ire = /\bid\s*=\s*["']([^"']+)["']/gi;
        while ((im = ire.exec(this._innerHTML)) !== null) {
          if (!elements.has(im[1])) makeEl('div', im[1]);
        }
      },
      get firstChild() { return this.children[0] || null; },
      appendChild(child) { if (child) { child.parentNode = this; this.children.push(child); if (child.id) elements.set(child.id, child); } return child; },
      append(...nodes) { nodes.forEach(n => n && typeof n === 'object' && this.appendChild(n)); },
      prepend(...nodes) { nodes.reverse().forEach(n => { if (n && typeof n === 'object') { n.parentNode = this; this.children.unshift(n); if (n.id) elements.set(n.id, n); } }); },
      insertBefore(child, ref) { if (child) { child.parentNode = this; const idx = ref ? this.children.indexOf(ref) : -1; if (idx >= 0) this.children.splice(idx, 0, child); else this.children.unshift(child); if (child.id) elements.set(child.id, child); } return child; },
      removeChild(child) { const idx = this.children.indexOf(child); if (idx >= 0) this.children.splice(idx, 1); return child; },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'id') { this.id = String(v); elements.set(this.id, this); } if (k === 'class') this.className = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; }, removeAttribute(k) { delete this.attributes[k]; },
      addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
      querySelector(sel) {
        if (sel && sel.startsWith('#')) return elements.get(sel.slice(1)) || null;
        return null;
      },
      querySelectorAll() { return []; }, closest() { return null; }, focus() {}, blur() {}, scrollIntoView() {},
      getBoundingClientRect() { return { top: 0, left: 0, width: 1200, height: 800, right: 1200, bottom: 800 }; },
      getContext() { return { save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {}, createLinearGradient() { return { addColorStop() {} }; }, createRadialGradient() { return { addColorStop() {} }; }, translate() {}, rotate() {}, scale() {}, fillText() {}, setLineDash() {} }; }
    };
    if (id) elements.set(id, el);
    return el;
  }
  let idm; const idRe = /\bid\s*=\s*["']([^"']+)["']/gi;
  while ((idm = idRe.exec(html)) !== null) { if (!elements.has(idm[1])) makeEl('div', idm[1]); }
  const docListeners = {}; const winListeners = {};
  const document = {
    readyState: 'loading', body: makeEl('body', 'body'), head: makeEl('head', 'head'), documentElement: makeEl('html', 'html'),
    createElement: (t) => makeEl(t), createElementNS: (_ns, t) => makeEl(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t ?? '') }), createDocumentFragment: () => makeEl('fragment'),
    getElementById: (id) => elements.get(id) || null, querySelector: (sel) => (sel && sel.startsWith('#')) ? (elements.get(sel.slice(1)) || null) : null, querySelectorAll: () => [],
    addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }, removeEventListener: () => {}
  };
  const lsStore = new Map();
  const localStorage = { getItem: (k) => lsStore.has(k) ? lsStore.get(k) : null, setItem: (k, v) => lsStore.set(k, String(v)), removeItem: (k) => lsStore.delete(k), clear: () => lsStore.clear() };
  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    document, localStorage, sessionStorage: localStorage, navigator: { userAgent: 'node-vm' }, location: { href: 'http://localhost:3000/game.html', search: '', hash: '', pathname: '/game.html' },
    history: { replaceState() {}, pushState() {} }, performance: { now: () => Date.now() }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    addEventListener: (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); }, removeEventListener: () => {},
    CustomEvent: function(n, o) { this.type = n; this.detail = o?.detail; }, Event: function(n) { this.type = n; },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }, Blob: function() {}, FileReader: function() {}, crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000001', subtle: null },
    innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1, alert: () => {}, confirm: () => true, prompt: () => '',
    Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, TypeError, Map, Set, Promise, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, setImmediate
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  const runtimeErrors = [];
  scripts.forEach((s, i) => { try { vm.runInContext(s.code, sandbox, { filename: s.filename || `s${i}.js` }); } catch (e) { runtimeErrors.push({ i, file: s.filename, m: e.message }); } });
  document.readyState = 'complete';
  for (const fn of (docListeners['DOMContentLoaded'] || [])) { try { fn(); } catch (e) { runtimeErrors.push({ i: 'doc-DCL', m: e.message }); } }
  for (const fn of (winListeners['DOMContentLoaded'] || [])) { try { fn(); } catch (e) { runtimeErrors.push({ i: 'win-DCL', m: e.message }); } }

  const summary = vm.runInContext(`
    (() => {
      const audit = window.UVP_EXPANSAO_COLOSSAL?.auditExpansao ? window.UVP_EXPANSAO_COLOSSAL.auditExpansao() : { ok: false, passed: 0, totalChecks: 0, pct: 0 };
      return {
        locksCount: Object.keys(state.locks || {}).length,
        locksExpected: typeof canonLocksExpected === 'function' ? canonLocksExpected() : -1,
        auditOk: !!audit.ok,
        auditScore: audit.passed + '/' + audit.totalChecks + ' (' + audit.pct + '%)',
        loreAntiSpoilerOk: !!(window.UVP_LORE_ATLAS?.auditAntiSpoiler?.()?.ok),
        hasUpdateSystem: !!window.UVP_UPDATE_SYSTEM
      };
    })();
  `, sandbox);

  return { runtimeErrors, ...summary, sandbox };
}

// CLI mode
if (process.argv[1] && process.argv[1].endsWith('update-engine.mjs')) {
  const cmd = process.argv[2] || 'health';
  const eng = createUpdateWorkspace(process.cwd());
  if (cmd === 'health') {
    console.log(JSON.stringify(eng.runHealthCheck({ deepVm: process.argv.includes('--deep') }), null, 2));
  } else if (cmd === 'stage' && process.argv[3]) {
    const pkg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
    console.log(JSON.stringify(eng.stagePackage(pkg, { approveConflicts: process.argv.includes('--approve-conflicts'), explicitApproval: process.argv.includes('--explicit') }), null, 2));
  } else if (cmd === 'apply' && process.argv[3]) {
    const pkg = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
    console.log(JSON.stringify(eng.applyStagedPackage(pkg, { approveConflicts: process.argv.includes('--approve-conflicts'), explicitApproval: process.argv.includes('--explicit'), deepHealth: true }), null, 2));
  } else if (cmd === 'rollback' && process.argv[3]) {
    console.log(JSON.stringify(eng.rollbackUpdate(process.argv[3]), null, 2));
  } else if (cmd === 'history') {
    console.log(JSON.stringify(eng.loadRegistry().history, null, 2));
  } else {
    console.log('Uso: node scripts/update-engine.mjs [health [--deep] | stage <pkg.json> | apply <pkg.json> | rollback <restoreId> | history]');
  }
}
