#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const label = process.argv[2] || 'before';
const rootDir = process.cwd();
const htmlPath = path.join(rootDir, 'public', 'game.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const sha256 = crypto.createHash('sha256').update(html).digest('hex');

const jsDir = path.join(rootDir, 'public', 'js');
const jsFiles = fs.existsSync(jsDir)
  ? fs.readdirSync(jsDir).filter(f => /\.js$/i.test(f)).sort()
  : [];
const publicJsModules = jsFiles.map(f => {
  const full = path.join(jsDir, f);
  const txt = fs.readFileSync(full, 'utf8');
  return {
    file: `public/js/${f}`,
    lines: txt.split('\n').length,
    bytes: Buffer.byteLength(txt, 'utf8'),
    sha256: crypto.createHash('sha256').update(txt).digest('hex'),
    code: txt
  };
});
const combinedCode = html + '\n' + publicJsModules.map(m => m.code).join('\n');

const boot = bootGameInIsolatedVm(html, { publicDir: path.join(rootDir, 'public') });

const lineCount = html.split('\n').length;
const totalLinesWithModules = lineCount + publicJsModules.reduce((s, m) => s + m.lines, 0);
const byteCount = Buffer.byteLength(html, 'utf8');
const totalBytesWithModules = byteCount + publicJsModules.reduce((s, m) => s + m.bytes, 0);
const scriptBlocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];

// Main nav buttons in actual HTML <nav>
const navSection = (html.match(/<nav\b[\s\S]*?<\/nav>/i) || [''])[0];
const mainNavButtons = [...navSection.matchAll(/data-tab="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => ({
  id: m[1],
  label: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
}));

// Check pillar nav if present
const pillarButtons = [...navSection.matchAll(/data-pillar="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => ({
  id: m[1],
  label: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
}));

// Top-level functions & render functions across HTML + /public/js/*.js
const topLevelFns = [...combinedCode.matchAll(/^function\s+([a-zA-Z0-9_]+)\s*\(/gm)].map((m) => m[1]);
const renderFns = topLevelFns.filter((n) => /^render/i.test(n));

// Count real references (excluding the definition itself) for render functions
const fnRefCounts = {};
for (const fn of renderFns) {
  const re = new RegExp(`\\b${fn}\\b`, 'g');
  const matches = combinedCode.match(re) || [];
  fnRefCounts[fn] = matches.length;
}
const disconnectedRenderFns = renderFns.filter((fn) => fnRefCounts[fn] <= 1);

// Duplicated legacy/V2 pairs
const potentialDupPairs = [
  ['renderTripulacao', 'renderTripulacaoV2'],
  ['renderLocal', 'renderLocalV2'],
  ['renderMundo', 'renderMundoAtlasSection'],
  ['renderJogar', 'renderJogarExperienceOverlay'],
  ['renderCodex', 'UVP_CODEX_HUB'],
  ['renderMesa', 'renderVideoMesaUpgradeBlocks'],
].filter(([a, b]) => combinedCode.includes(a) && combinedCode.includes(b));

// Count UVP_* namespaces
const uvpNamespaces = [...new Set([...combinedCode.matchAll(/window\.(UVP_[A-Z0-9_]+)\s*=/g)].map((m) => m[1]))].sort();

// Runtime VM metrics
const vmMetrics = vm.runInContext(`(() => {
  const safeLen = (v) => Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0);
  const exp = window.UVP_EXPANSAO_COLOSSAL || null;
  const expDb = exp && exp.db ? exp.db : {};
  const lore = window.UVP_LORE_ATLAS || null;
  const hub = window.UVP_CODEX_HUB || null;
  const arch = window.UVP_ARCH_CORE || null;
  const pr = window.UVP_POWER_REGISTRY || null;

  // Duplicate ID checks across key catalogs
  const dupCheck = (arr, idKey = 'id') => {
    if (!Array.isArray(arr)) return { total: 0, unique: 0, dups: 0 };
    const seen = new Set();
    let dups = 0;
    for (const item of arr) {
      const k = item && (item[idKey] ?? item.code ?? item.name);
      if (k == null) continue;
      if (seen.has(k)) dups++;
      else seen.add(k);
    }
    return { total: arr.length, unique: seen.size, dups };
  };

  // Subtabs count
  const tripSubtabs = 7; // fichas, recap, relacoes, treinos, vida, inventario, lavender
  const localSubtabs = 3; // locais/servicos/npcs
  const mundoSubtabs = 3; // memorias, ancoras, rotas
  const dossieSubtabs = 3; // people, orgs, facs
  const mesaSubtabs = arch ? (arch.pillars.find(p => p.id === 'mesa')?.subtabs?.length || 0) : 5; // tempo, verdade, auditoria, testes, atualizacoes
  const codexHubCats = 10; // overview, islands, people, bestiary, factions, powers, items, mysteries, moments, lore
  const archPillars = arch ? arch.pillars.map(p => ({ id: p.id, label: p.label, subtabs: p.subtabs.length })) : [];
  const archTotalSubtabs = arch ? arch.pillars.reduce((sum, p) => sum + p.subtabs.length, 0) : (tripSubtabs + localSubtabs + mundoSubtabs + dossieSubtabs + mesaSubtabs + codexHubCats);

  // Power systems counts
  const fruitsAll = typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : [];
  const mythicFruits = typeof MYTHIC_FRUITS_200 !== 'undefined' ? MYTHIC_FRUITS_200 : [];
  const canonFruits = typeof CANON_FRUITS_140 !== 'undefined' ? CANON_FRUITS_140 : [];
  const jutsusAll = typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : [];
  const jutsusCore = typeof JUTSUS_CANON_CORE !== 'undefined' ? JUTSUS_CANON_CORE : [];
  const jujutsuAll = typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : [];
  const universalAll = typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : [];
  const powerEngine50 = typeof POWER_ENGINE_50 !== 'undefined' ? POWER_ENGINE_50 : [];
  const expPassives = expDb.passives || [];
  const expTechniques = expDb.techniques || [];
  const expPowerSystems = expDb.powerSystems || [];
  const expMatrix = expDb.nullificationMatrix || [];
  const legacyMatrix = typeof POWER_INTERACTION_MATRIX !== 'undefined' ? POWER_INTERACTION_MATRIX : [];

  // Dossiers & docs
  const coreChars = typeof CANON_CORE_CHARACTERS !== 'undefined' ? CANON_CORE_CHARACTERS : [];
  const chars2000 = typeof CHARACTERS_2000 !== 'undefined' ? CHARACTERS_2000 : [];
  const npcsState = state.npcs || [];
  const expChars = expDb.chars || [];
  const expNpcs = expDb.npcs || [];
  const expOrgs = expDb.organizations || [];
  const expEvents = expDb.events || [];
  const expAntagonists = expDb.antagonists || [];
  const expMysteries = expDb.mysteries || [];
  const expLocations = expDb.locations || [];
  const expRoutes = expDb.routes || [];
  const expEras = expDb.eras || [];
  const expGlossary = expDb.glossary || [];
  const expItems = expDb.items || [];
  const itemsCatalog = typeof ITEMS_CATALOG !== 'undefined' ? ITEMS_CATALOG : [];
  const iconicItems = typeof CURATED_ICONIC_ITEMS !== 'undefined' ? CURATED_ICONIC_ITEMS : [];
  const islands = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : [];
  const livingCrews = typeof LIVING_CREWS_600 !== 'undefined' ? LIVING_CREWS_600 : [];
  const voices = typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR : [];
  const bestiary = lore && lore.bestiary ? lore.bestiary : [];
  const relics = lore && lore.relics ? lore.relics : [];
  const loreMysteries = lore ? (safeLen(lore.mysteriesSeed) + safeLen(lore.oathsSeed) + safeLen(lore.secretsSeed)) : 0;

  // Registered power providers
  const powerProviders = pr && typeof pr.listProviders === 'function' ? pr.listProviders().map(p => ({ id: p.id, label: p.label, count: p.count })) : [];

  // Incomplete / placeholder check
  const hasPlaceholderStrings = /TODO|FIXME|em breve|placeholder/i.test(JSON.stringify(typeof SYSTEMS_BASE_24 !== 'undefined' ? SYSTEMS_BASE_24 : []));
  const systemsBase = typeof SYSTEMS_BASE_24 !== 'undefined' ? SYSTEMS_BASE_24 : [];
  const systemsActive = systemsBase.filter(s => /em uso|ativo|pronto/i.test(s.status || '')).length;
  const systemsPartial = systemsBase.filter(s => /parcial|pendente|planejad/i.test(s.status || '')).length;

  return {
    version: window.UVP_QUALITY_META && window.UVP_QUALITY_META.version,
    locksCount: safeLen(state.locks),
    agesLocked: Boolean(state.timeControl && state.timeControl.agesLocked),
    stateKeysCount: Object.keys(state).length,
    archInstalled: Boolean(arch),
    archPillars,
    archTotalSubtabs,
    subtabsMeasured: { tripSubtabs, localSubtabs, mundoSubtabs, dossieSubtabs, mesaSubtabs, codexHubCats, total: archTotalSubtabs },
    powerRegistryInstalled: Boolean(pr),
    powerProviders,
    powerSystems: {
      fruitsTotal: fruitsAll.length,
      mythicFruits200: mythicFruits.length,
      canonFruits140: canonFruits.length,
      jutsusCatalog3000: jutsusAll.length,
      jutsusCanonCore: jutsusCore.length,
      jujutsuCatalog: jujutsuAll.length,
      universalPowers: universalAll.length,
      powerEngine50: powerEngine50.length,
      expPowerSystems: expPowerSystems.length,
      expPassives: expPassives.length,
      expTechniques: expTechniques.length,
      expNullificationRows: expMatrix.length,
      legacyInteractionMatrix: legacyMatrix.length,
      dupFruits: dupCheck(fruitsAll, 'id'),
      dupJutsus: dupCheck(jutsusAll, 'id'),
      dupJujutsu: dupCheck(jujutsuAll, 'id'),
      dupItemsCatalog: dupCheck(itemsCatalog, 'id'),
      dupChars2000: dupCheck(chars2000, 'id'),
      dupVoices: dupCheck(voices, 'id'),
      dupIslands: dupCheck(islands, 'code'),
    },
    entities: {
      islands: islands.length,
      anchorLocations: expLocations.length,
      routes: expRoutes.length,
      itemsCatalog: itemsCatalog.length,
      iconicItems: iconicItems.length,
      expItems: expItems.length,
      relics: relics.length,
      characters2000: chars2000.length,
      canonCoreChars: coreChars.length,
      expChars: expChars.length,
      npcsState: npcsState.length,
      expNpcs: expNpcs.length,
      livingCrews: livingCrews.length,
      supernovaCrews: safeLen(state.supernovaCrews),
      organizations: expOrgs.length,
      events: expEvents.length,
      antagonists: expAntagonists.length,
      mysteries: expMysteries.length + loreMysteries,
      eras: expEras.length,
      glossary: expGlossary.length,
      bestiary: bestiary.length,
      voicesPtBr: voices.length,
      adventureRules33: safeLen(typeof ADVENTURE_RULES_33 !== 'undefined' ? ADVENTURE_RULES_33 : []),
      systemsBase24: systemsBase.length,
      systemsActive,
      systemsPartial,
      projectsIntegrated16: safeLen(typeof PROJECTS_INTEGRATED_16 !== 'undefined' ? PROJECTS_INTEGRATED_16 : []),
      appFunctions9: safeLen(typeof APP_FUNCTIONS_9 !== 'undefined' ? APP_FUNCTIONS_9 : []),
      rpg100: safeLen(typeof RPG_100_CATALOG !== 'undefined' ? RPG_100_CATALOG : []),
      improvements50: safeLen(typeof IMPROVEMENTS_50_CATALOG !== 'undefined' ? IMPROVEMENTS_50_CATALOG : []),
      proPack50: safeLen(typeof PRO_PACK_50 !== 'undefined' ? PRO_PACK_50 : []),
      appDb50: safeLen(typeof APP_DB_50 !== 'undefined' ? APP_DB_50 : []),
      mobilePro100: safeLen(typeof MOBILE_PRO_100 !== 'undefined' ? MOBILE_PRO_100 : []),
      roadmap500: safeLen(typeof ROADMAP_500_BLOCKS !== 'undefined' ? ROADMAP_500_BLOCKS : []),
      chronicle500: safeLen(typeof CHRONICLE_500_BLOCKS !== 'undefined' ? CHRONICLE_500_BLOCKS : []),
    },
    hasPlaceholderStrings,
    consistency: arch && typeof arch.runConsistencyAudit === 'function' ? arch.runConsistencyAudit() : null
  };
})()`, boot.sandbox);

// Count React/TS files and scripts
const srcFiles = fs.existsSync(path.join(rootDir, 'src')) ? fs.readdirSync(path.join(rootDir, 'src'), { recursive: true }).filter(f => /\.(ts|tsx|css)$/.test(String(f))) : [];
const scriptFiles = fs.existsSync(path.join(rootDir, 'scripts')) ? fs.readdirSync(path.join(rootDir, 'scripts')).filter(f => /\.(mjs|js)$/.test(f)) : [];

const report = {
  label,
  measuredAt: new Date().toISOString(),
  publicGameHtml: {
    sha256,
    lines: lineCount,
    bytes: byteCount,
    scriptBlocks: scriptBlocks.length,
    externalModulesCount: publicJsModules.length,
    totalLinesWithModules,
    totalBytesWithModules
  },
  publicJsModules: publicJsModules.map(({ code, ...rest }) => rest),
  navigation: {
    mainNavCount: pillarButtons.length || mainNavButtons.length,
    mainNavTabs: pillarButtons.length ? pillarButtons : mainNavButtons,
    legacyTabsInDom: mainNavButtons.length,
    pillarTabsInDom: pillarButtons.length,
    navigationLevels: vmMetrics.archInstalled ? 3 : 3,
    subtabsMeasured: vmMetrics.subtabsMeasured,
  },
  codeStructure: {
    topLevelFunctions: topLevelFns.length,
    renderFunctions: renderFns.length,
    disconnectedRenderFunctions: disconnectedRenderFns,
    potentialDuplicatePairs: potentialDupPairs,
    uvpNamespacesCount: uvpNamespaces.length,
    uvpNamespaces,
    srcFilesCount: srcFiles.length,
    scriptFilesCount: scriptFiles.length,
    hasServerTs: fs.existsSync(path.join(rootDir, 'server.ts')),
  },
  runtimeBoot: {
    runtimeErrors: boot.runtimeErrors.length,
    locksCount: boot.locksCount,
    auditOk: boot.auditOk,
    auditScore: boot.auditScore,
    loreAntiSpoilerOk: boot.loreAntiSpoilerOk,
  },
  vmMetrics,
};

const outDir = path.join(rootDir, 'updates', 'audits');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `inventory-${label}.json`);
fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: true, outFile, version: vmMetrics.version, sha256, htmlLines: lineCount, externalModules: publicJsModules.length, totalLinesWithModules, mainNavCount: report.navigation.mainNavCount, renderFunctions: renderFns.length, uvpNamespacesCount: uvpNamespaces.length, locks: boot.locksCount, auditScore: boot.auditScore, entities: vmMetrics.entities, powerSystems: vmMetrics.powerSystems, disconnectedRenderFunctions: disconnectedRenderFns, potentialDuplicatePairs: potentialDupPairs }, null, 2));
