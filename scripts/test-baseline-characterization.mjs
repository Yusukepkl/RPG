#!/usr/bin/env node
import fs from 'node:fs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm, sha256 } from './update-engine.mjs';

const mode = process.argv[2]; // 'capture' (regrava o baseline versionado) | 'verify' (só compara)
if (mode !== 'capture' && mode !== 'verify') {
  console.error('Uso: node scripts/test-baseline-characterization.mjs <verify|capture>\n  verify  compara o jogo atual com updates/audits/baseline-v410-snapshot.json (seguro)\n  capture REGRAVA o baseline versionado; use só ao mudar o baseline de propósito');
  process.exit(2);
}
const rootDir = process.cwd();
const htmlPath = path.join(rootDir, 'public', 'game.html');
const baselinePath = path.join(rootDir, 'updates', 'audits', 'baseline-v410-snapshot.json');

const html = fs.readFileSync(htmlPath, 'utf8');
const boot = bootGameInIsolatedVm(html);

const characterization = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
  const safeKeys = (o) => (o && typeof o === 'object') ? Object.keys(o).sort() : [];
  const sampleIslands = (ALL_ISLANDS || []).slice(0, 5).map(i => ({ code: i.code, name: i.name, sea: i.sea, danger: i.danger }));
  const sampleItems = (ITEMS_CATALOG || []).slice(0, 5).map(i => ({ id: i.id, name: i.name, unique: i.unique || false }));
  const manopla = (ITEMS_CATALOG || []).find(i => i.kind === 'Manopla');
  const sampleChars = (NPC_BANK || []).slice(0, 5).map(c => ({ id: c.id, name: c.name }));
  const locksSnapshot = { ...state.locks };
  const pillarsSnapshot = window.UVP_ARCH_CORE ? window.UVP_ARCH_CORE.pillars.map(p => ({ id: p.id, defaultTab: p.defaultTab, subtabs: p.subtabs.map(s => s.tab) })) : [];
  const providersSnapshot = window.UVP_POWER_REGISTRY ? window.UVP_POWER_REGISTRY.listProviders().map(p => ({ id: p.id, count: p.count })) : [];

  // Deterministic gameplay characterization: start campaign, advance 2 scenes, run battery
  state.started = true;
  state.meta.captainName = 'LuffyTeste';
  state.currentScene = buildOpeningScene1('LuffyTeste', 'Paramecia — Tekken Tekken no Mi', 'Haki');
  const openOptsCount = state.currentScene.options.length;
  const openTitle = state.currentScene.title;

  const dayBefore = state.worldDay;
  advanceScene('Investigar docas', 'Avança pelas docas observando a movimentação.', { suppliesDelta: -2 });
  const scene2 = {
    id: state.currentScene.id,
    optionsCount: (state.currentScene.options || []).length,
    paragraphsCount: (state.currentScene.paragraphs || []).length,
    hasNoMetaArc1: !JSON.stringify(state.currentScene).includes('Arco 1')
  };
  const bat = run10SceneAuditBattery('baseline-char');
  const audit = runAudit();
  const expAudit = window.UVP_EXPANSAO_COLOSSAL.auditExpansao();

  // v5.0 architectural checks
  const hasRulesAuth = Boolean(window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative === 'function');
  const blockedGate = hasRulesAuth ? window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative({
    label: 'Rolar d20 e usar Armamento avançado no Mar do Leste no ano 1522',
    outcome: 'Teste de bloqueio',
    state
  }) : { ok: true };
  const blockedAdvance = advanceScene('Rolar d20 para virar Yonkou imediatamente', 'Tentativa de bypass');
  const hasSys5 = Boolean(window.UVP_SYSTEMIC_ENGINES && Array.isArray(window.UVP_SYSTEMIC_ENGINES.engines) && window.UVP_SYSTEMIC_ENGINES.engines.length === 5);
  const audioQueue = typeof buildSceneAudioQueue === 'function' ? buildSceneAudioQueue() : [];

  return {
    locksCount: Object.keys(locksSnapshot).length,
    locksKeys: safeKeys(locksSnapshot),
    agesLocked: ensureTimeControl().agesLocked,
    islandsCount: ALL_ISLANDS.length,
    sampleIslands,
    itemsCount: ITEMS_CATALOG.length,
    itemsExpected: itemsCatalogIntegrity().expected,
    itemsIntegrityOk: itemsCatalogIntegrity().ok,
    sampleItems,
    manoplaFound: Boolean(manopla),
    manoplaUnique: Boolean(manopla && (manopla.unique || manopla.oneOfOne || /1\\/1/.test(JSON.stringify(manopla)))),
    charactersCount: NPC_BANK.length,
    npcBankOk: npcBankIntegrity().ok,
    sampleChars,
    fruitsCount: FRUITS_CATALOG.length,
    jutsusCount: JUTSUS_CATALOG_3000.length,
    jujutsuCount: JUJUTSU_CATALOG.length,
    universalCount: UNIVERSAL_POWERS_4.length,
    voicesCount: VOICE_LIBRARY_PTBR.length,
    pillarsSnapshot,
    providersSnapshot,
    openOptsCount,
    openTitle,
    scene2,
    batteryPassed: bat.passed,
    batteryTotal: bat.total,
    auditErrors: audit.errors.length,
    expAuditPassed: expAudit.passed,
    expAuditTotal: expAudit.totalChecks,
    dayAdvanced: state.worldDay >= dayBefore,
    v5Checks: {
      hasRulesAuth,
      rulesBlockedInvalidAction: blockedGate.ok === false && blockedAdvance && blockedAdvance.blockedByRules === true,
      hasSys5,
      audioQueueMultiParagraphs: audioQueue.length >= 2
    }
  };
})()`, boot.sandbox)));

assert.equal(boot.runtimeErrors.length, 0, 'Boot runtime errors: ' + JSON.stringify(boot.runtimeErrors));
assert.equal(characterization.locksCount, EXPECTED_CANON_LOCKS);
assert.equal(characterization.agesLocked, true);
assert.equal(characterization.islandsCount, 2608); // cotas (4 Blues, Grande Linha, Novo Mundo, Homens-Peixe, Inferno) + 11 ilhas de marco + 395 do Atlas, das culturas, das zonas perigosas e dos monumentos de Runeterra
assert.equal(characterization.itemsCount, characterization.itemsExpected);
assert.equal(characterization.itemsIntegrityOk, true, 'Catálogo de itens com rank, preço ou slot fora da regra');
assert.ok(characterization.charactersCount > 150, 'Banco de NPCs (obras e originais) encolheu: ' + characterization.charactersCount);
assert.equal(characterization.npcBankOk, true, 'Banco de NPCs com problemas de integridade');
assert.ok(characterization.batteryPassed >= 49, `Expected >=49 battery checks, got ${characterization.batteryPassed}`);
assert.equal(characterization.expAuditPassed, characterization.expAuditTotal);

if (mode === 'capture') {
  fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
  const payload = {
    capturedAt: new Date().toISOString(),
    sourceHtmlSha256: sha256(html),
    characterization
  };
  fs.writeFileSync(baselinePath, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify({ ok: true, mode: 'capture', baselinePath, summary: { locks: characterization.locksCount, islands: characterization.islandsCount, items: characterization.itemsCount, chars: characterization.charactersCount, fruits: characterization.fruitsCount, jutsus: characterization.jutsusCount, jujutsu: characterization.jujutsuCount, voices: characterization.voicesCount, expAudit: `${characterization.expAuditPassed}/${characterization.expAuditTotal}` } }, null, 2));
} else {
  assert.ok(fs.existsSync(baselinePath), 'Baseline snapshot missing! Run with "capture" first.');
  const base = JSON.parse(fs.readFileSync(baselinePath, 'utf8')).characterization;
  assert.deepEqual(characterization.locksKeys, base.locksKeys, 'Locks keys drifted from baseline!');
  assert.deepEqual(characterization.sampleIslands, base.sampleIslands, 'First 5 islands drifted!');
  assert.deepEqual(characterization.sampleItems, base.sampleItems, 'First 5 items drifted!');
  assert.deepEqual(characterization.sampleChars, base.sampleChars, 'First 5 characters drifted!');
  assert.deepEqual(characterization.pillarsSnapshot, base.pillarsSnapshot, 'Pillars drifted!');
  assert.equal(characterization.islandsCount, base.islandsCount);
  assert.equal(characterization.itemsCount, base.itemsCount);
  assert.equal(characterization.charactersCount, base.charactersCount);
  assert.equal(characterization.fruitsCount, base.fruitsCount);
  assert.equal(characterization.jutsusCount, base.jutsusCount);
  assert.equal(characterization.jujutsuCount, base.jujutsuCount);
  assert.equal(characterization.universalCount, base.universalCount);
  assert.equal(characterization.voicesCount, base.voicesCount);
  assert.equal(characterization.manoplaFound, base.manoplaFound);
  assert.equal(characterization.batteryPassed, characterization.batteryTotal);
  assert.equal(characterization.expAuditPassed, characterization.expAuditTotal);
  assert.equal(characterization.v5Checks.hasRulesAuth, true);
  assert.equal(characterization.v5Checks.rulesBlockedInvalidAction, true);
  assert.equal(characterization.v5Checks.hasSys5, true);
  assert.equal(characterization.v5Checks.audioQueueMultiParagraphs, true);
  console.log(JSON.stringify({ ok: true, mode: 'verify', parity: '100% PRESERVADO contra baseline-v410-snapshot.json', v5Checks: characterization.v5Checks }, null, 2));
}
