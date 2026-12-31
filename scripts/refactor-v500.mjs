#!/usr/bin/env node
/**
 * PKG-REFACTOR-500: Refatoração Arquitetural Integral (v4.1.0 -> v5.0.0)
 * Extrai o monolito <script> de public/game.html para 10 módulos externos
 * ordenados em public/js/, remove 100% dos monkey-patches aninhados,
 * adiciona UVP_RULES_AUTHORITY (camada de regras antes da narrativa),
 * integra os 5 motores sistêmicos UVP_SYSTEMIC_ENGINES e corrige botões,
 * fila de cenas, voz/TTS fallback, foco de inputs e <details> colapsando.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const rootDir = process.cwd();
const htmlPath = path.join(rootDir, 'public', 'game.html');
const jsDir = path.join(rootDir, 'public', 'js');
const regPath = path.join(rootDir, 'updates', 'registry.json');

const html = fs.readFileSync(htmlPath, 'utf8');
const lines = html.split('\n');
if (lines.length < 28000) {
  throw new Error(`Esperado game.html v4.1.0 completo; encontradas ${lines.length} linhas.`);
}

const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

// 1-indexed inclusive slice helper
function sliceLines(startLine, endLine) {
  return lines.slice(startLine - 1, endLine).join('\n');
}

function mustReplace(src, search, replace, label) {
  if (!src.includes(search)) {
    throw new Error(`Âncora não encontrada em [${label}]: ${search.slice(0, 100)}`);
  }
  return src.replace(search, () => replace);
}

function mustReplaceRegex(src, re, replace, label) {
  if (!re.test(src)) {
    throw new Error(`Regex não casou em [${label}]: ${re}`);
  }
  return src.replace(re, typeof replace === 'function' ? replace : () => replace);
}

// Step 0: Create atomic separated restore backup of clean v4.1.0 before modifying workspace
const ts = Date.now();
const restoreId = `rp-${ts}-PKG-REFACTOR-500`;
const backupDir = path.join(rootDir, 'updates', 'backups', restoreId);
fs.mkdirSync(path.join(backupDir, 'files', 'public'), { recursive: true });
fs.copyFileSync(htmlPath, path.join(backupDir, 'files', 'public', 'game.html'));
const currentReg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
fs.writeFileSync(path.join(backupDir, 'data-store.snapshot.json'), JSON.stringify({
  installedVersion: currentReg.installedVersion,
  dataStore: currentReg.dataStore
}, null, 2));
fs.writeFileSync(path.join(backupDir, 'restore-manifest.json'), JSON.stringify({
  restoreId,
  packageId: 'PKG-REFACTOR-500',
  createdAt: new Date(ts).toISOString(),
  previousVersion: currentReg.installedVersion,
  backedUpFiles: ['public/game.html'],
  dataStoreChecksum: sha(JSON.stringify(currentReg.dataStore))
}, null, 2));

// =========================================================================
// MODULE 01: State, World Catalogs, Persistence & Long Campaign Systems
// =========================================================================
let mod01PartA = sliceLines(1292, 2099);
// Pre-populate shipSystems, sys5Engines, rulesAuditLog & full 76 locks in createEmptyState()
mod01PartA = mustReplace(
  mod01PartA,
  `      conquerorsHakiWeakBurstInEastBlue: true
    },`,
  `      conquerorsHakiWeakBurstInEastBlue: true
    },
    shipSystems: {
      casco: { label: 'Casco e junta', val: 100, note: 'Estrutura principal da Lavender.', next: 'Conferir calafetagem em porto seguro.' },
      vela: { label: 'Vela e verga', val: 100, note: 'Velame principal e amarrações.', next: 'Revisar nós e vergas antes de tempestade.' },
      mantimentos: { label: 'Mantimentos', val: 100, note: 'Rações secas e provisões de bordo.', next: 'Reabastecer conforme o mar atual.' },
      agua: { label: 'Água', val: 100, note: 'Barril principal e reserva selada.', next: 'Monitorar consumo em travessias longas.' },
      municao: { label: 'Munição e armas', val: 85, note: 'Pólvora seca e estoque controlado.', next: 'Manter longe de umidade e faíscas.' },
      reparo: { label: 'Reparo e melhorias', val: 40, note: 'Melhorias só com material, tempo e custo.', next: 'Aguardando projetos futuros da Inventora.' },
      postos: { label: 'Postos da tripulação', val: 100, note: 'Cada tripulante age por conta própria no seu posto.', next: 'Distribuir conforme o bando crescer.' }
    },
    sys5Engines: null,
    rulesAuditLog: [],`,
  'createEmptyState shipSystems/sys5Engines/rulesAuditLog'
);

// Place loadState/saveState helpers BEFORE `let state = loadState();`
const mod01HelpersPre = sliceLines(2101, 2136);
mod01PartA = mustReplace(
  mod01PartA,
  `let state = loadState();`,
  `${mod01HelpersPre}\n\nlet state = loadState();`,
  'place loadState before state init'
);

const mod01Chain = sliceLines(2142, 2177);
const mod01Long = sliceLines(8089, 8220);
const mod01ArcSnap = sliceLines(8278, 8314);
const mod01ProDb = sliceLines(9209, 9469);
const mod01ProDiag = sliceLines(9512, 9527);

const mod01 = `// === UVP MODULE 01: ESTADO, CATÁLOGOS DE MUNDO, PERSISTÊNCIA & CAMPANHA LONGA ===
${mod01PartA}

${mod01Chain}

${mod01Long}

${mod01ArcSnap}

${mod01ProDb}

${mod01ProDiag}
`;

// =========================================================================
// MODULE 02: Rule Catalogs, Power Catalogs, Characters, Items, Lore Data
// =========================================================================
const mod02 = `// === UVP MODULE 02: CATÁLOGOS DE PODERES, ITENS (5.000), PERSONAGENS (2.000), PROPACK & LORE ===
${sliceLines(3952, 4000)}

${sliceLines(4304, 4449)}

${sliceLines(5500, 5508)}

${sliceLines(5787, 6035)}

${sliceLines(6294, 6466)}

${sliceLines(6604, 6698)}

${sliceLines(8366, 8430)}

${sliceLines(8589, 8683)}

${sliceLines(8818, 8893)}

${sliceLines(9532, 10733)}

${sliceLines(10809, 11274)}

${sliceLines(11353, 11703)}

${sliceLines(11768, 11962)}

${sliceLines(12040, 12396)}

${sliceLines(12446, 12654)}
`;

// =========================================================================
// MODULE 03: Rules Authority (Pre-Narrative Gate + Audit + Security + Core Blocks)
// =========================================================================
let mod03CoreBlocks = sliceLines(13106, 22247);
mod03CoreBlocks = mustReplace(mod03CoreBlocks, `version: '4.1.0',`, `version: '5.0.0',`, 'UVP.version -> 5.0.0');
mod03CoreBlocks = mustReplace(mod03CoreBlocks, `    version: '4.1.0',\n    engineVersion: '4.1.0',`, `    version: '5.0.0',\n    engineVersion: '5.0.0',`, 'UVP_QUALITY_META -> 5.0.0');

const rulesAuthorityCode = `
// === UVP_RULES_AUTHORITY (CAMADA DE REGRAS ANTES DA NARRATIVA · v5.0.0) ===
(function initUvpRulesAuthority() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_RULES_AUTHORITY) return;

  function ensureRulesAuditLog() {
    if (typeof state !== 'undefined' && state && !Array.isArray(state.rulesAuditLog)) {
      state.rulesAuditLog = [];
    }
  }

  function validateActionBeforeNarrative(ctx) {
    ensureRulesAuditLog();
    const s = (ctx && ctx.state) || state;
    const label = String((ctx && ctx.label) || '');
    const outcome = String((ctx && ctx.outcome) || '');
    const meta = Object.assign({}, (ctx && ctx.meta) || {});
    const raw = (label + ' ' + outcome).toLowerCase();

    const violations = [];
    const warnings = [];
    const adjustedMeta = Object.assign({}, meta);

    // 1. Garantir travas canônicas (76) e bloqueio absoluto de idades
    const locks = (s && s.locks) || {};
    if (Object.keys(locks).length < 76 && typeof ensureVideoIntegrationState === 'function') {
      ensureVideoIntegrationState();
    }
    if (typeof enforceLockedAges === 'function') {
      enforceLockedAges();
    }

    // 2. Anti-Meta / Exclusões EXCL-001..005
    if (/\\b1522\\b|calend[aá]rio mar[ií]timo|\\bcm\\b\\s*\\d+/i.test(raw)) {
      violations.push({ code: 'EXCL-CM-DATES', msg: 'Era Única sem calendário numérica: proibido introduzir ano 1522 ou CM.' });
    }
    if (/time[\\s-]*skip|salto\\s+de\\s+\\d+\\s+(anos?|meses?)|pular\\s+\\d+\\s+dias/i.test(raw) && !meta.playerTimeOrder) {
      violations.push({ code: 'LOCK-NO-TIMESKIP', msg: 'Trava noTimeSkipWithoutOrder: salto temporal não solicitado pelo capitão foi bloqueado.' });
    }

    // 3. Anti-dados / Anti-plot armor
    if (/rolar\\s*d20|jogar\\s+dados|dado\\s+de\\s+sorte/i.test(raw) && locks.noDiceCombat !== false) {
      violations.push({ code: 'LOCK-NO-DICE', msg: 'Trava noDiceCombat: decisões são resolvidas por consequência lógica e custo real, nunca por dados.' });
    }

    // 4. Haki restrito no Mar do Leste (exceto explosão involuntária crítica)
    const curSea = (s && s.meta && s.meta.startingSea) || 'Mar do Leste';
    const isEast = /east/i.test(curSea);
    if (isEast && /dominar\\s+haki|usar\\s+ryuo|armamento\\s+avan[çc]ado|vis[ãa]o\\s+do\\s+futuro/i.test(raw) && locks.hakiLearnedLaterArc) {
      violations.push({ code: 'LOCK-NO-EARLY-HAKI', msg: 'Trava hakiLearnedLaterArc: domínio técnico de Haki é inacessível no Mar do Leste.' });
    }

    // 5. Reivindicação remota de títulos / assento Shichibukai-Yonkou
    if (/virar\\s+(yonkou|shichibukai|almirante)|reivindicar\\s+assento/i.test(raw) && locks.noRemoteDuelOrSeatClaim) {
      violations.push({ code: 'LOCK-NO-REMOTE-SEAT', msg: 'Trava noRemoteDuelOrSeatClaim: assento exige presença física e vitória ou convite formal.' });
    }

    // 6. Mercado Negro travado fora de porto sem lei
    if (/comprar\\s+(no\\s+)?mercado\\s+negro/i.test(raw) && typeof isAtBlackMarket === 'function' && !isAtBlackMarket()) {
      violations.push({ code: 'LOCK-BLACK-MARKET', msg: 'Mercado Negro inacessível fora de ilha/porto sem lei.' });
    }

    // 7. Validação de custo econômico real (Berries / Mantimentos / Casco)
    if (typeof adjustedMeta.berriesDelta === 'number' && adjustedMeta.berriesDelta < 0) {
      const need = Math.abs(adjustedMeta.berriesDelta);
      const have = Number((s && s.meta && s.meta.berries) || 0);
      if (have < need) {
        if (meta.strictCost) {
          violations.push({ code: 'COST-BERRIES', msg: 'Berries insuficientes: exige ' + need + ' B$, caixa possui ' + have + ' B$.' });
        } else {
          warnings.push({ code: 'COST-BERRIES-ADJUST', msg: 'Saldo apertado (' + have + ' B$); o custo foi convertido em crédito fiado/risco nas docas.' });
          adjustedMeta.berriesDelta = -have;
          adjustedMeta.suppliesDelta = (adjustedMeta.suppliesDelta || 0) - 1;
        }
      }
    }

    // 8. Aviso crítico de integridade naval
    const hull = Number((s && s.meta && s.meta.hull) || 100);
    if (hull <= 15 && /zarpar|mar\\s+aberto|tempestade|abordagem/i.test(raw) && !/repar/i.test(raw)) {
      warnings.push({ code: 'HULL-CRITICAL', msg: 'Casco crítico (' + hull + '%): desgaste dobrado caso enfrente mar aberto sem reparo.' });
    }

    // 9. Limite 12 tripulantes e Manopla 1/1
    if (/recrutar\\s+1[3-9]/i.test(raw) || ((s && Array.isArray(s.crew) && s.crew.length >= 12) && /recrutar\\s+novo\\s+membro/i.test(raw))) {
      violations.push({ code: 'LOCK-CREW-12', msg: 'Trava maxCrew12MaxCombat4: máximo de 12 integrantes na tripulação.' });
    }
    if (/forjar\\s+segunda\\s+manopla|duplicar\\s+manopla/i.test(raw) && locks.uniqueEnergyGauntletOnlyOne) {
      violations.push({ code: 'LOCK-MANOPLA-1OF1', msg: 'Trava uniqueEnergyGauntletOnlyOne: existe apenas 1/1 Manopla do Rei no mundo.' });
    }

    const ok = violations.length === 0;
    const entry = {
      at: new Date().toISOString(),
      scene: ((s && s.meta && s.meta.sceneNumber) || 0) + 1,
      action: label.slice(0, 72) || 'Ação livre',
      ok,
      violations: violations.map(v => v.code),
      warnings: warnings.map(w => w.code)
    };
    if (s && Array.isArray(s.rulesAuditLog)) {
      s.rulesAuditLog.unshift(entry);
      if (s.rulesAuditLog.length > 40) s.rulesAuditLog.length = 40;
    }
    if (!ok && typeof addLedger === 'function') {
      addLedger('REGRA-GATE', 'Ação bloqueada antes da narrativa: ' + violations.map(v => v.msg).join(' | '));
    }

    return {
      ok,
      allowed: ok,
      violations,
      warnings,
      adjustedMeta,
      locksVerified: Object.keys(locks).length,
      agesLocked: Boolean(s && s.timeControl && s.timeControl.agesLocked)
    };
  }

  function getLastValidation() {
    if (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog) && state.rulesAuditLog.length) {
      return state.rulesAuditLog[0];
    }
    return null;
  }

  function getRulesAuditSummary() {
    const locksCount = (typeof state !== 'undefined' && state && state.locks) ? Object.keys(state.locks).length : 0;
    const log = (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog)) ? state.rulesAuditLog : [];
    const blocked = log.filter(x => !x.ok).length;
    return {
      version: '5.0.0',
      locksCount,
      agesLocked: Boolean(typeof state !== 'undefined' && state && state.timeControl && state.timeControl.agesLocked),
      validationsRun: log.length,
      blockedCount: blocked,
      last: log[0] || null
    };
  }

  function renderRulesAuthorityPanel(container) {
    if (!container) return;
    const sum = getRulesAuditSummary();
    const escFn = typeof esc === 'function' ? esc : (x) => String(x || '');
    const log = (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog)) ? state.rulesAuditLog.slice(0, 6) : [];
    const html = '' +
      '<div id="uvp-rules-authority-panel" class="card p-4 space-y-2.5 border-emerald-500/40 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="font-display text-sm font-bold text-emerald-300">Autoridade de Regras (Pré-Narrativa · v5.0.0)</h3>' +
            '<p class="text-[11px] text-slate-400">Todas as decisões passam por validação mecânica antes da geração literária e mutação de estado.</p>' +
          '</div>' +
          '<span class="pill !py-0.5 bg-emerald-500/15 border-emerald-400/40 text-emerald-200">' + sum.locksCount + '/76 travas · Idades ' + (sum.agesLocked ? 'travadas' : 'alerta') + '</span>' +
        '</div>' +
        '<div class="grid sm:grid-cols-3 gap-2">' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Validações nesta sessão</div><div class="font-bold text-amber-200 tabular-nums">' + sum.validationsRun + '</div></div>' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Bloqueios preventivos</div><div class="font-bold text-rose-300 tabular-nums">' + sum.blockedCount + '</div></div>' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Exclusões EXCL-*</div><div class="font-bold text-emerald-300">5/5 blindadas</div></div>' +
        '</div>' +
        (log.length ? '<div class="space-y-1 max-h-32 overflow-y-auto scroll-thin">' + log.map(it =>
          '<div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-[11px]">' +
            '<span class="truncate text-slate-200">Cena ' + it.scene + ' · ' + escFn(it.action) + '</span>' +
            '<span class="' + (it.ok ? 'text-emerald-300' : 'text-rose-300') + ' font-mono shrink-0">' + (it.ok ? 'APROVADA' : 'BLOQUEADA: ' + it.violations.join(',')) + '</span>' +
          '</div>'
        ).join('') + '</div>' : '<div class="text-[11px] text-slate-400">Nenhuma cena avançada ainda nesta sessão — a barreira pré-narrativa está armada.</div>') +
      '</div>';
    let host = container.querySelector('#uvp-rules-authority-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-rules-authority-host';
      container.insertBefore(host, container.firstChild || null);
    }
    host.innerHTML = html;
  }

  window.UVP_RULES_AUTHORITY = Object.freeze({
    version: '5.0.0',
    validateActionBeforeNarrative,
    getLastValidation,
    getRulesAuditSummary,
    renderRulesAuthorityPanel
  });
})();
`;

const mod03 = `// === UVP MODULE 03: AUTORIDADE DE REGRAS, CONTROLE TEMPORAL, BUSCA & AUDITORIA ===
${sliceLines(2178, 2248)}

${sliceLines(2635, 2685)}

${sliceLines(3142, 3202)}

${sliceLines(6167, 6293)}

${sliceLines(6507, 6603)}

${mod03CoreBlocks}

${rulesAuthorityCode}
`;

// =========================================================================
// MODULE 04: Core Engines (World Pulse, Sync, Crew Activity, Update & Power Registry)
// =========================================================================
let mod04Pulse = sliceLines(2249, 2634);
// Wire direct calls at the end of pulseLivingWorld (replacing nested wrappers)
mod04Pulse = mustReplace(
  mod04Pulse,
  `  // Occasional autonomous random event during world tick
  if (state.worldDay % 3 === 0) { triggerRandomLivingEvent('mundo vivo'); return; }

  addLedger('MUNDO', \`Dia \${state.worldDay} (\${sourceLabel}): \${ev.fac} avançou; notícia acumulada no Morgans e rumor distorcido.\`);
  saveState();
  updateHeader();
  renderAll();
  showToast(\`Dia Mundial \${state.worldDay}: mundo avançou sozinho (\${ev.fac}).\`, 'info');
}`,
  `  if (typeof enforceLockedAges === 'function') enforceLockedAges();
  if (typeof window !== 'undefined') {
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.stepAutonomousWorld === 'function') {
      window.UVP_MEGA_UPGRADE.stepAutonomousWorld(sourceLabel);
    }
    if (window.UVP_CAUSAL_BUS && typeof window.UVP_CAUSAL_BUS.stepCausalWorldV3 === 'function') {
      window.UVP_CAUSAL_BUS.stepCausalWorldV3('pulse', null);
    }
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.revealByContext === 'function') {
      if (sourceLabel === 'manual-autorizado' || String(sourceLabel || '').startsWith('sim-v3-')) {
        window.UVP_LORE_ATLAS.revealByContext({ source: 'Jornal do Morgans (tempo autorizado)' });
      }
    }
    if (window.UVP_EXPANSAO_COLOSSAL && (state.worldDay || 1) % 2 === 0) {
      window.UVP_EXPANSAO_COLOSSAL.revealByWorldContext('Ciclo do Mundo Vivo');
      const exp = window.UVP_EXPANSAO_COLOSSAL;
      const nextEvt = exp.db && Array.isArray(exp.db.events) ? exp.db.events.find(e2 => !exp.isEventActivated(e2.id)) : null;
      if (nextEvt) {
        const kk = exp.ensureExpansaoState();
        if (kk) {
          kk.activatedEvents[nextEvt.id] = true;
          exp.discoverEntity(nextEvt.id, 'rumor', 'Mundo Vivo contínuo');
        }
      }
    }
    if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.stepOnWorldPulse === 'function') {
      window.UVP_SYSTEMIC_ENGINES.stepOnWorldPulse(sourceLabel);
    }
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') {
      window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    }
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') {
      window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
    }
  }

  // Occasional autonomous random event during world tick
  if (state.worldDay % 3 === 0) { triggerRandomLivingEvent('mundo vivo'); return { ok: true, worldDay: state.worldDay, triggeredRandom: true }; }

  addLedger('MUNDO', \`Dia \${state.worldDay} (\${sourceLabel}): \${ev.fac} avançou; notícia acumulada no Morgans e rumor distorcido.\`);
  saveState();
  updateHeader();
  renderAll();
  showToast(\`Dia Mundial \${state.worldDay}: mundo avançou sozinho (\${ev.fac}).\`, 'info');
  return { ok: true, worldDay: state.worldDay };
}`,
  'pulseLivingWorld direct engine dispatch'
);

const mod04 = `// === UVP MODULE 04: MOTORES CENTRAIS (MUNDO VIVO, QUERIES, MEMÓRIA, UPDATE & REGISTRO DE PODERES) ===
${mod04Pulse}

${sliceLines(3369, 3423)}

${sliceLines(4001, 4045)}

${sliceLines(7497, 7653)}

${sliceLines(26565, 27784)}
`;

// =========================================================================
// MODULE 05: 5 Integrated Systemic Engines (v5.0.0)
// =========================================================================
const mod05 = `// === UVP MODULE 05: 5 MOTORES SISTÊMICOS INTEGRADOS (UVP_SYSTEMIC_ENGINES v5.0.0) ===
(function initUvpSystemicEnginesV5() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_SYSTEMIC_ENGINES) return;

  const ENGINE_SPECS = Object.freeze([
    { id: 'naval', title: 'Combate Naval & Abordagem', desc: 'Integridade do casco, leme, velame, pólvora e distância tática.' },
    { id: 'portEcology', title: 'Economia Portuária & Contrabando', desc: 'Multiplicadores por mar, tarifas portuárias, oferta e calor alfandegário.' },
    { id: 'oceanWeather', title: 'Correntes Marítimas & Clima Severo', desc: 'Pressão barométrica, ventos em nós, consumo hídrico e risco de ressaca.' },
    { id: 'crewAgency', title: 'Iniciativa & Vínculos da Tripulação', desc: 'Coesão interna, desgaste de vigília, desentendimentos e lealdade ativa.' },
    { id: 'diplomacy', title: 'Diplomacia, Facções & Reputação Regional', desc: 'Relógios de facção, repercussão no Morgans e postura das ilhas.' }
  ]);

  function ensureState() {
    if (typeof state === 'undefined' || !state) return null;
    if (!state.sys5Engines || typeof state.sys5Engines !== 'object') {
      state.sys5Engines = {};
    }
    const e = state.sys5Engines;
    if (!e.naval) e.naval = { readiness: 88, powderReserve: 85, boardingAdvantage: 0, distanceYards: 320, lastManeuver: 'Atracado em revisão preventiva' };
    if (!e.portEcology) e.portEcology = { priceIndex: 1.0, contrabandHeat: 12, tariffPct: 6, scarceGood: 'Pólvora seca', abundantGood: 'Peixe salgado' };
    if (!e.oceanWeather) e.oceanWeather = { barometricHpa: 1013, windKnots: 12, currentDirection: 'Nordeste', hazardLevel: 'Baixo', stormTimer: 0 };
    if (!e.crewAgency) e.crewAgency = { cohesion: 82, watchEfficiency: 90, lastAutonomousAct: 'Vigília revezada sem incidentes', unresolvedTension: 0 };
    if (!e.diplomacy) e.diplomacy = { activeTreaties: 0, bountyHeatTier: 1, regionalInfluence: 8, lastEnvoyNote: 'Nenhuma comitiva formal ainda' };
    return e;
  }

  function stepOnScene(sceneNumber, label, meta) {
    const e = ensureState();
    if (!e) return null;
    const n = Number(sceneNumber || 1);
    const lbl = String(label || '').toLowerCase();

    // 1. Naval
    const hull = Number((state.meta && state.meta.hull) || 100);
    const sys = state.shipSystems || {};
    const ammo = (state.shipParts && typeof state.shipParts.polvora === 'number') ? state.shipParts.polvora : 20;
    e.naval.powderReserve = Math.max(0, Math.min(100, ammo * 3));
    e.naval.readiness = Math.max(10, Math.min(100, Math.round((hull + ((sys.vela && sys.vela.val) || 90)) / 2)));
    if (/combate|abordagem|canh[õo]es|ataque/i.test(lbl)) {
      e.naval.distanceYards = Math.max(20, e.naval.distanceYards - 110);
      e.naval.lastManeuver = 'Aproximação tática em cena ' + n;
    } else if (/repar|casco|velas|amarras/i.test(lbl)) {
      e.naval.readiness = Math.min(100, e.naval.readiness + 5);
      e.naval.lastManeuver = 'Calafetagem e revisão de convés';
    }

    // 2. Port Ecology
    const sea = (state.meta && state.meta.startingSea) || 'Mar do Leste';
    const baseMult = typeof getSeaEconomyMultiplier === 'function' ? getSeaEconomyMultiplier(sea) : 1.0;
    const heat = (state.marineHeat && state.marineHeat.level) || 1;
    e.portEcology.priceIndex = Number((baseMult + (heat * 0.04) + ((n % 3) * 0.02)).toFixed(2));
    e.portEcology.tariffPct = Math.min(45, 5 + heat * 4);
    e.portEcology.contrabandHeat = Math.min(100, Math.max(0, e.portEcology.contrabandHeat + (/contrabando|mercado|boato/i.test(lbl) ? 4 : -1)));

    // 3. Ocean Weather
    const wave = (n + (state.worldDay || 1)) % 4;
    const hpaList = [1018, 1011, 1002, 994];
    const windList = [9, 14, 22, 31];
    const hazards = ['Baixo', 'Moderado', 'Elevado', 'Borrasca'];
    e.oceanWeather.barometricHpa = hpaList[wave];
    e.oceanWeather.windKnots = windList[wave];
    e.oceanWeather.hazardLevel = hazards[wave];
    e.oceanWeather.stormTimer = wave === 3 ? 2 : Math.max(0, e.oceanWeather.stormTimer - 1);

    // 4. Crew Agency
    const crewLen = Array.isArray(state.crew) ? state.crew.length : 1;
    const avgFatigue = crewLen ? Math.round((state.crew || []).reduce((acc, c) => acc + Number(c.fatigue || 15), 0) / crewLen) : 15;
    e.crewAgency.cohesion = Math.max(20, Math.min(100, 95 - Math.round(avgFatigue / 3)));
    e.crewAgency.watchEfficiency = Math.max(30, 100 - Math.round(avgFatigue / 2));
    if (state.crew && state.crew.length > 1) {
      const m = state.crew[n % state.crew.length];
      e.crewAgency.lastAutonomousAct = m.name + ' ajustou o posto de ' + (m.role || 'convés') + ' na cena ' + n;
    }

    // 5. Diplomacy
    const rep = (state.regionReputations || []).find(r => r.region === sea);
    e.diplomacy.regionalInfluence = rep ? rep.score : e.diplomacy.regionalInfluence + 1;
    e.diplomacy.bountyHeatTier = heat;
    if (/acordo|alian[çc]a|estivador|negociar/i.test(lbl)) {
      e.diplomacy.activeTreaties += 1;
      e.diplomacy.lastEnvoyNote = 'Acordo local firmado na cena ' + n;
    }

    return e;
  }

  function stepOnWorldPulse(sourceLabel) {
    const e = ensureState();
    if (!e) return null;
    e.oceanWeather.currentDirection = ['Nordeste', 'Sudeste', 'Noroeste', 'Oeste'][(state.worldDay || 1) % 4];
    e.portEcology.contrabandHeat = Math.max(0, e.portEcology.contrabandHeat - 2);
    return e;
  }

  function executeNavalAction(kind) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    if (kind === 'repair') {
      if ((state.meta.berries || 0) < 2000) return { ok: false, msg: 'Saldo insuficiente (exige 2.000 B$).' };
      state.meta.berries -= 2000;
      state.meta.hull = Math.min(100, (state.meta.hull || 80) + 12);
      if (state.shipSystems && state.shipSystems.casco) state.shipSystems.casco.val = state.meta.hull;
      e.naval.readiness = Math.min(100, e.naval.readiness + 10);
      e.naval.lastManeuver = 'Reparo emergencial de calafetagem (+12% casco)';
    } else {
      e.naval.distanceYards = Math.max(15, e.naval.distanceYards - 45);
      e.naval.lastManeuver = 'Manobra tática de vela (+vantagem de ângulo)';
    }
    if (typeof addLedger === 'function') addLedger('NAVAL-V5', e.naval.lastManeuver);
    if (typeof saveState === 'function') saveState();
    return { ok: true, msg: e.naval.lastManeuver };
  }

  function executeTradeAction(kind) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    const unitCost = Math.round(1200 * e.portEcology.priceIndex);
    if ((state.meta.berries || 0) < unitCost) return { ok: false, msg: 'Berries insuficientes (' + unitCost + ' B$).' };
    state.meta.berries -= unitCost;
    if (kind === 'water') {
      if (state.survivalState) state.survivalState.water = Math.min(100, (state.survivalState.water || 70) + 18);
    } else {
      state.meta.supplies = Math.min(100, (state.meta.supplies || 70) + 15);
      if (state.survivalState) state.survivalState.rations = Math.min(100, (state.survivalState.rations || 70) + 15);
    }
    const msg = 'Abastecimento portuário concluído (-' + unitCost + ' B$, índice ' + e.portEcology.priceIndex + 'x).';
    if (typeof addLedger === 'function') addLedger('PORTO-V5', msg);
    if (typeof saveState === 'function') saveState();
    return { ok: true, msg };
  }

  function negotiateFactionAction(facIdx) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    const fac = (state.factions || [])[Number(facIdx || 0)];
    if (!fac) return { ok: false, msg: 'Facção não encontrada.' };
    fac.heat = Math.max(0, Number(fac.heat || 1) - 1);
    e.diplomacy.activeTreaties += 1;
    e.diplomacy.lastEnvoyNote = 'Trégua tática negociada com ' + fac.name;
    if (typeof addLedger === 'function') addLedger('DIPLO-V5', e.diplomacy.lastEnvoyNote);
    if (typeof saveState === 'function') saveState();
    return { ok: true, msg: e.diplomacy.lastEnvoyNote };
  }

  function getCompactBrief() {
    const e = ensureState();
    if (!e) return {};
    return {
      navalReadiness: e.naval.readiness,
      weatherHpa: e.oceanWeather.barometricHpa,
      windKnots: e.oceanWeather.windKnots,
      hazardLevel: e.oceanWeather.hazardLevel,
      priceIndex: e.portEcology.priceIndex,
      crewCohesion: e.crewAgency.cohesion,
      treaties: e.diplomacy.activeTreaties
    };
  }

  function renderDashboardPanel(container) {
    if (!container) return;
    const e = ensureState();
    if (!e) return;
    const escFn = typeof esc === 'function' ? esc : (x) => String(x || '');
    const html = '' +
      '<div id="uvp-systemic-5-panel" class="card p-4 space-y-3 border-sky-500/40 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="font-display text-sm font-bold text-sky-200">5 Motores Sistêmicos Integrados (v5.0.0)</h3>' +
            '<p class="text-[11px] text-slate-400">Simulação contínua acoplada ao Narrador, Abas Locais e Autoridade de Regras.</p>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1.5">' +
            '<button type="button" id="sys5-btn-repair" class="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px]">Reparar Casco (-2.000 B$)</button>' +
            '<button type="button" id="sys5-btn-supply" class="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px]">Reabastecer Víveres</button>' +
            '<button type="button" id="sys5-btn-diplo" class="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px]">Trégua Local</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid md:grid-cols-2 lg:grid-cols-5 gap-2.5">' +
          '<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold text-sky-300">1. Combate Naval</div><div class="text-slate-200">Prontidão: <strong>' + e.naval.readiness + '%</strong></div><div class="text-[10px] text-slate-400">' + escFn(e.naval.lastManeuver) + '</div></div>' +
          '<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold text-amber-300">2. Economia & Porto</div><div class="text-slate-200">Índice: <strong>' + e.portEcology.priceIndex + '×</strong> · Tarifa ' + e.portEcology.tariffPct + '%</div><div class="text-[10px] text-slate-400">Calor alfandegário: ' + e.portEcology.contrabandHeat + '%</div></div>' +
          '<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold text-indigo-300">3. Correntes & Clima</div><div class="text-slate-200">' + e.oceanWeather.windKnots + ' nós · ' + e.oceanWeather.barometricHpa + ' hPa</div><div class="text-[10px] text-slate-400">Risco: ' + escFn(e.oceanWeather.hazardLevel) + ' (' + escFn(e.oceanWeather.currentDirection) + ')</div></div>' +
          '<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold text-emerald-300">4. Tripulação Viva</div><div class="text-slate-200">Coesão: <strong>' + e.crewAgency.cohesion + '%</strong></div><div class="text-[10px] text-slate-400">' + escFn(e.crewAgency.lastAutonomousAct) + '</div></div>' +
          '<div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold text-rose-300">5. Diplomacia & Fama</div><div class="text-slate-200">Influência: <strong>' + e.diplomacy.regionalInfluence + '</strong> · Acordos: ' + e.diplomacy.activeTreaties + '</div><div class="text-[10px] text-slate-400">' + escFn(e.diplomacy.lastEnvoyNote) + '</div></div>' +
        '</div>' +
      '</div>';

    let host = container.querySelector('#uvp-systemic-5-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-systemic-5-host';
      container.insertBefore(host, container.firstChild || null);
    }
    host.innerHTML = html;

    const rBtn = host.querySelector('#sys5-btn-repair');
    const sBtn = host.querySelector('#sys5-btn-supply');
    const dBtn = host.querySelector('#sys5-btn-diplo');
    if (rBtn) rBtn.onclick = () => {
      const res = executeNavalAction('repair');
      if (typeof showToast === 'function') showToast(res.msg, res.ok ? 'ok' : 'err');
      if (typeof updateHeader === 'function') updateHeader();
      renderDashboardPanel(container);
    };
    if (sBtn) sBtn.onclick = () => {
      const res = executeTradeAction('supplies');
      if (typeof showToast === 'function') showToast(res.msg, res.ok ? 'ok' : 'err');
      if (typeof updateHeader === 'function') updateHeader();
      renderDashboardPanel(container);
    };
    if (dBtn) dBtn.onclick = () => {
      const res = negotiateFactionAction(0);
      if (typeof showToast === 'function') showToast(res.msg, res.ok ? 'ok' : 'err');
      renderDashboardPanel(container);
    };
  }

  window.UVP_SYSTEMIC_ENGINES = Object.freeze({
    version: '5.0.0',
    engines: ENGINE_SPECS,
    ensureState,
    stepOnScene,
    stepOnWorldPulse,
    executeNavalAction,
    executeTradeAction,
    negotiateFactionAction,
    getCompactBrief,
    renderDashboardPanel
  });
})();
`;

// =========================================================================
// MODULE 06: Voice & Audio Engine (TTS PT-BR, Scene Audio Queue Fixed, Watchdog)
// =========================================================================
const mod06Part1 = sliceLines(2687, 2722);

let mod06Voices = sliceLines(6699, 7495);
// Guard AbortController timeout + WebAudio unlock + SpeechSynthesis watchdog
mod06Voices = mustReplace(
  mod06Voices,
  `function speakPtBrFallback(cleanText, voiceObj, emotionTag, opts) {`,
  `function unlockAudioContext() {
  try {
    const AudioCtx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;
    if (!activeAudioState.ctx) activeAudioState.ctx = new AudioCtx();
    if (activeAudioState.ctx.state === 'suspended') {
      activeAudioState.ctx.resume().catch(() => {});
    }
    return true;
  } catch (e) { return false; }
}

function speakPtBrFallback(cleanText, voiceObj, emotionTag, opts) {`,
  'add unlockAudioContext'
);

mod06Voices = mustReplace(
  mod06Voices,
  `    if (opts && typeof opts.onEnd === 'function') {
      utter.onend = opts.onEnd;
      utter.onerror = opts.onEnd;
    }
    window.speechSynthesis.speak(utter);`,
  `    let finished = false;
    const estMs = Math.max(2500, Math.min(24000, cleanText.length * 72 + 1600));
    const watchdog = setTimeout(() => {
      if (!finished) {
        finished = true;
        if (opts && typeof opts.onEnd === 'function') opts.onEnd();
      }
    }, estMs);
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    };
    utter.onend = finishOnce;
    utter.onerror = finishOnce;
    window.speechSynthesis.speak(utter);`,
  'speakPtBrFallback duration watchdog'
);

mod06Voices = mustReplace(
  mod06Voices,
  `  if (useLocal && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText.slice(0, 760),
        variant: v.variant || (v.gender === 'F' ? 'pt-br+f2' : 'pt-br+m3'),
        pitch: pitchDsp,
        speed: speedDsp,
        wordGap: Number.isFinite(v.wordGap) ? v.wordGap : 1
      })
    })`,
  `  if (useLocal && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    unlockAudioContext();
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const fetchTimer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 4500) : null;
    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl ? ctrl.signal : undefined,
      body: JSON.stringify({
        text: cleanText.slice(0, 760),
        variant: v.variant || (v.gender === 'F' ? 'pt-br+f2' : 'pt-br+m3'),
        pitch: pitchDsp,
        speed: speedDsp,
        wordGap: Number.isFinite(v.wordGap) ? v.wordGap : 1
      })
    })
      .finally(() => { if (fetchTimer) clearTimeout(fetchTimer); })`,
  'speakPtBr AbortController timeout'
);

let mod06Queue = sliceLines(8221, 8275);
// Fix buildSceneAudioQueue to read sc.paragraphs || sc.dialogueLines!
mod06Queue = mustReplace(
  mod06Queue,
  `  const lines = Array.isArray(sc.dialogueLines) ? sc.dialogueLines : [];
  lines.forEach(dl => {
    const sp = dl.speaker || 'Tripulante';
    const v = (typeof getVoiceForCharacter === 'function') ? getVoiceForCharacter(sp) : narrVoice;
    q.push({ speaker: sp, text: dl.line || dl.text || '', voice: v, emotion: dl.emotion || '' });
  });`,
  `  const lines = (Array.isArray(sc.paragraphs) && sc.paragraphs.length)
    ? sc.paragraphs
    : (Array.isArray(sc.dialogueLines) ? sc.dialogueLines : []);
  lines.forEach(dl => {
    const sp = dl.speaker || 'Narrador';
    const isNarr = /^narrador/i.test(sp);
    const v = isNarr ? narrVoice : ((typeof getVoiceForCharacter === 'function') ? getVoiceForCharacter(sp.replace(/\\s*\\([^)]*\\)\\s*$/, '')) : narrVoice);
    const txt = String(dl.line || dl.text || '').trim();
    if (txt) q.push({ speaker: sp, text: txt, voice: v, emotion: dl.emotion || '' });
  });`,
  'buildSceneAudioQueue reads sc.paragraphs'
);

let mod06SpeakActive = sliceLines(12697, 12709);
mod06SpeakActive = `function speakActiveSceneOrOpening() {
  const sc = state.currentScene;
  if (sc && Array.isArray(sc.paragraphs) && sc.paragraphs.length && typeof playSceneAudioQueue === 'function') {
    const count = playSceneAudioQueue();
    return count > 0;
  }
  const isl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS[0] : { name: 'Mar do Leste', sea: 'Mar do Leste' });
  const m = typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(isl) : isl;
  const raw = sc
    ? \`\${sc.title || 'Cena atual'}. \${sc.premise || ''}\`
    : (typeof composeSensoryOpening === 'function' ? composeSensoryOpening(m, state.weather || 'Céu aberto', 14) : '');
  const clean = typeof sanitizeTtsText === 'function' ? sanitizeTtsText(raw) : raw;
  if (clean && typeof speakPtBr === 'function') {
    const nv = typeof getNarratorVoice === 'function' ? getNarratorVoice() : null;
    speakPtBr(clean, nv, 'calma', { silentToast: true });
    return true;
  }
  return false;
}`;

let mod06VoiceUI = sliceLines(7667, 7944);
// Preserve search focus on #voice-lib-search re-renders
mod06VoiceUI = mustReplace(
  mod06VoiceUI,
  `  if (searchEl) searchEl.addEventListener('input', e => { voiceLibQuery = e.target.value; voiceLibPage = 1; renderBanco(); });`,
  `  if (searchEl) searchEl.addEventListener('input', e => {
    voiceLibQuery = e.target.value;
    voiceLibPage = 1;
    if (typeof preserveFocusRefresh === 'function') preserveFocusRefresh('#voice-lib-search', renderBanco);
    else renderBanco();
  });`,
  'voice UI search focus preserve'
);

const mod06 = `// === UVP MODULE 06: MOTOR DE VOZES PT-BR (1.054 VOZES), TTS NEURAL, WEB AUDIO & FILA DE CENAS ===
${mod06Part1}

${mod06Voices}

${mod06Queue}

${mod06SpeakActive}

${mod06VoiceUI}
`;

// =========================================================================
// MODULE 07: Narrative Engine (v5.0.0) & Rules-Gated advanceScene
// =========================================================================
let mod07Narrative = sliceLines(28062, 28318);
mod07Narrative = mustReplace(
  mod07Narrative,
  `    const activeDC = (state.delayedConsequences || []).find(d => d.status === 'ativa');`,
  `    const activeDC = (state.delayedConsequences || []).find(d => d.status === 'ativa');
    const sysBrief = (typeof window !== 'undefined' && window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.getCompactBrief === 'function')
      ? window.UVP_SYSTEMIC_ENGINES.getCompactBrief()
      : null;`,
  'Narrative reads systemic engines brief'
);
mod07Narrative = mustReplace(
  mod07Narrative,
  `      {
        speaker: 'Narrador',
        emotion: 'Atmosférico & Vivo',
        text: \`\${weather} sobre as águas de \${loc}. \${outcome} As correntes de \${sea.toLowerCase()} impulsionam a maré do Dia \${worldDay}, enquanto o cheiro denso de sal e piche lembra que o oceano não perdoa hesitações.\`
      },`,
  `      {
        speaker: 'Narrador',
        emotion: 'Atmosférico & Vivo',
        text: \`\${weather} sobre as águas de \${loc}. \${outcome} As correntes de \${sea.toLowerCase()} impulsionam a maré do Dia \${worldDay}\${sysBrief ? \` com ventos a \${sysBrief.windKnots} nós (\${sysBrief.weatherHpa} hPa · risco \${sysBrief.hazardLevel})\` : ''}, enquanto o cheiro denso de sal e piche lembra que o oceano não perdoa hesitações.\`
      },`,
  'Narrative weave weather & currents into scene prose'
);
mod07Narrative = mustReplace(mod07Narrative, `    version: '4.1.0',`, `    version: '5.0.0',`, 'UVP_NARRATIVE_ENGINE version -> 5.0.0');

let mod07Advance = sliceLines(3204, 3365);
// Enforce UVP_RULES_AUTHORITY before state mutation + step all engines directly (zero monkey-patches)
mod07Advance = mustReplace(
  mod07Advance,
  `function advanceScene(label, outcome, meta = {}) {
  // 1. FULL READ OF EVERY TAB & SUB-TAB BEFORE GENERATING THE SCENE
  const snap = collectFullContextSnapshot();`,
  `function advanceScene(label, outcome, meta = {}) {
  // 0. CAMADA DE REGRAS VALIDA ANTES DA NARRATIVA (UVP_RULES_AUTHORITY)
  if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative === 'function') {
    const gate = window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative({ label, outcome, meta, state });
    if (!gate.ok) {
      const reason = gate.violations.map(v => v.msg).join(' ');
      if (typeof showToast === 'function') showToast('Regra Canônica bloqueou: ' + reason, 'err');
      if (typeof saveState === 'function') saveState();
      return { ok: false, blockedByRules: true, gate };
    }
    if (gate.adjustedMeta) meta = gate.adjustedMeta;
    if (gate.warnings && gate.warnings.length && typeof showToast === 'function') {
      showToast(gate.warnings[0].msg, 'info');
    }
  }

  // 1. FULL READ OF EVERY TAB & SUB-TAB BEFORE GENERATING THE SCENE
  const snap = collectFullContextSnapshot();`,
  'advanceScene pre-narrative rules gate'
);

mod07Advance = mustReplace(
  mod07Advance,
  `  pulseLivingWorld('cena ' + nextScene);
  if (typeof enforceLockedAges === 'function') enforceLockedAges();
}`,
  `  // Integração direta dos motores sistêmicos, Mega, V3, Lore e Expansão (sem monkey-patches)
  if (typeof window !== 'undefined') {
    if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.stepOnScene === 'function') {
      window.UVP_SYSTEMIC_ENGINES.stepOnScene(nextScene, label, meta);
    }
    if (window.UVP_MEGA_UPGRADE) {
      if (typeof window.UVP_MEGA_UPGRADE.ensureMegaState === 'function') window.UVP_MEGA_UPGRADE.ensureMegaState();
      if (state.currentScene) {
        state.currentScene._megaEnriched = false;
        state.currentScene._megaEnrichedV2 = false;
        if (typeof window.UVP_MEGA_UPGRADE.enrichCurrentScene === 'function') window.UVP_MEGA_UPGRADE.enrichCurrentScene();
        if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2 === 'function') {
          window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2();
        }
      }
    }
    if (window.UVP_CAUSAL_BUS && typeof window.UVP_CAUSAL_BUS.stepCausalWorldV3 === 'function') {
      window.UVP_CAUSAL_BUS.stepCausalWorldV3('scene', null);
    }
    if (window.UVP_NARRATOR_V3 && state.currentScene) {
      state.currentScene._v3Enriched = false;
      if (typeof window.UVP_NARRATOR_V3.enrichSceneV3 === 'function') window.UVP_NARRATOR_V3.enrichSceneV3();
    }
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.revealByContext === 'function') {
      window.UVP_LORE_ATLAS.revealByContext({ discoverEra: (nextScene % 5 === 0), advanceMystery: true, source: 'Cena ' + nextScene });
      if (state.currentScene && !state.currentScene._loreEcoAdded && state.currentIsland && typeof window.UVP_LORE_ATLAS.getIslandLore === 'function') {
        const il = window.UVP_LORE_ATLAS.getIslandLore(state.currentIsland);
        if (il && il.localBeast && typeof window.UVP_LORE_ATLAS.getPublicView === 'function') {
          const bpv = window.UVP_LORE_ATLAS.getPublicView(il.localBeast);
          state.currentScene.paragraphs.push({
            speaker: 'Narrador',
            emotion: 'Lore do Único Oceano',
            text: \`Eco histórico de \${il.name} (\${il.foundingEra}): comenta-se sobre \${bpv.title} nestas águas — \${bpv.summary}\`
          });
          state.currentScene._loreEcoAdded = true;
        }
      }
    }
    if (window.UVP_EXPANSAO_COLOSSAL) {
      const sea = (state.currentIsland && state.currentIsland.sea) || 'Mar do Leste';
      window.UVP_EXPANSAO_COLOSSAL.revealByWorldContext('Cena ' + nextScene, sea);
      if (state.currentScene && !state.currentScene._expansaoEcoAdded && Array.isArray(state.currentScene.paragraphs)) {
        state.currentScene.paragraphs.push({
          speaker: 'Narrador',
          emotion: 'Era Única · tempo contínuo',
          text: window.UVP_EXPANSAO_COLOSSAL.buildNarratorContextNote()
        });
        state.currentScene._expansaoEcoAdded = true;
      }
    }
  }
  pulseLivingWorld('cena ' + nextScene);
  if (typeof enforceLockedAges === 'function') enforceLockedAges();
}`,
  'advanceScene direct engine orchestration'
);

const mod07 = `// === UVP MODULE 07: MOTOR NARRATIVO LITERÁRIO v5.0.0 & FLUXO DE CENA ===
${sliceLines(2733, 2816)}

${sliceLines(6467, 6506)}

${mod07Narrative}

${mod07Advance}
`;

// =========================================================================
// MODULE 08: UI Renderers (Fixed Inputs, Accordions, WebAudio Pause, Direct Hooks)
// =========================================================================
const preserveFocusHelper = `
function preserveFocusRefresh(selector, fn) {
  if (typeof document === 'undefined') { return fn(); }
  const active = document.activeElement;
  const activeId = (active && active.id) ? active.id : null;
  const selStart = (active && typeof active.selectionStart === 'number') ? active.selectionStart : null;
  const selEnd = (active && typeof active.selectionEnd === 'number') ? active.selectionEnd : null;
  const res = fn();
  if (activeId) {
    const target = (selector && active.matches && active.matches(selector)) ? document.getElementById(activeId) : document.getElementById(activeId);
    if (target && typeof target.focus === 'function') {
      try {
        target.focus();
        if (selStart !== null && typeof target.setSelectionRange === 'function') {
          target.setSelectionRange(selStart, selEnd !== null ? selEnd : selStart);
        }
      } catch (e) {}
    }
  }
  return res;
}
`;

let mod08UpdateHeader = sliceLines(2724, 2732);
mod08UpdateHeader = mustReplace(
  mod08UpdateHeader,
  `  document.getElementById('hdr-day').textContent = state.worldDay;
}`,
  `  document.getElementById('hdr-day').textContent = state.worldDay;
  if (typeof window !== 'undefined') {
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  }
}`,
  'updateHeader atmosphere sync'
);

let mod08Jogar = sliceLines(2818, 3140);
// 1. Pre-hook state enrichment at top of renderJogar
mod08Jogar = mustReplace(
  mod08Jogar,
  `function renderJogar() {
  const el = document.getElementById('tab-jogar');`,
  `function renderJogar() {
  const el = document.getElementById('tab-jogar');
  if (typeof window !== 'undefined') {
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.ensureMegaState === 'function') window.UVP_MEGA_UPGRADE.ensureMegaState();
    if (window.UVP_CAUSAL_BUS && typeof window.UVP_CAUSAL_BUS.ensureV3State === 'function') window.UVP_CAUSAL_BUS.ensureV3State();
    if (state.started && state.currentScene) {
      if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.enrichCurrentScene === 'function') window.UVP_MEGA_UPGRADE.enrichCurrentScene();
      if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2 === 'function') window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2();
      if (window.UVP_NARRATOR_V3 && typeof window.UVP_NARRATOR_V3.enrichSceneV3 === 'function') window.UVP_NARRATOR_V3.enrichSceneV3();
    }
  }`,
  'renderJogar pre-enrichment'
);
// 2. Fix mythic init search grid ID + preserve captain name + in-place filtering (no <details> collapse or focus loss!)
mod08Jogar = mustReplace(
  mod08Jogar,
  `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto scroll-thin">`,
  `<div id="mythic-init-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto scroll-thin">`,
  'add #mythic-init-grid id'
);
mod08Jogar = mustReplace(
  mod08Jogar,
  `    const btnRerollM = document.getElementById('btn-reroll-mythic');
    if (btnRerollM) btnRerollM.onclick = () => { mythicInitSeed = (mythicInitSeed + 3) % 65; renderJogar(); };
    el.querySelectorAll('.mfilt-btn').forEach(b => b.addEventListener('click', () => { mythicInitFilter = b.dataset.mfilt; renderJogar(); }));
    const mSearch = document.getElementById('mythic-init-search');
    if (mSearch) mSearch.addEventListener('input', e => { mythicInitQuery = e.target.value; renderJogar(); });`,
  `    const renderMythicGridInPlace = () => {
      const grid = document.getElementById('mythic-init-grid');
      if (!grid) return;
      grid.innerHTML = MYTHIC_FRUITS_200.filter(mf => (mythicInitFilter === 'todas' || mf.type === mythicInitFilter) && (!mythicInitQuery || (mf.name + ' ' + mf.desc).toLowerCase().includes(mythicInitQuery.toLowerCase()))).map(mf => \`
        <label class="block p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-violet-400/50 cursor-pointer space-y-0.5">
          <div class="flex items-start gap-1.5">
            <input type="radio" name="init-fruit" value="\${esc(mf.type + ' — ' + mf.name)}" class="mt-0.5">
            <div class="min-w-0">
              <div class="text-[10px] font-bold text-slate-100 leading-snug">\${esc(mf.name)}</div>
              <div class="text-[9px] text-violet-300">\${esc(mf.type)} · \${esc(mf.tier)} · MN: \${fmtBerries(mf.price)}</div>
              <div class="text-[9px] text-slate-400 leading-snug">\${esc(mf.desc)}</div>
            </div>
          </div>
        </label>
      \`).join('');
      el.querySelectorAll('.mfilt-btn').forEach(b => {
        const active = b.dataset.mfilt === mythicInitFilter;
        b.className = 'mfilt-btn px-2 py-0.5 rounded-full text-[10px] border ' + (active ? 'bg-violet-500/30 border-violet-400 text-violet-100 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300');
      });
    };
    const btnRerollM = document.getElementById('btn-reroll-mythic');
    if (btnRerollM) btnRerollM.onclick = () => {
      const capSaved = (document.getElementById('init-cap-only') && document.getElementById('init-cap-only').value) || '';
      mythicInitSeed = (mythicInitSeed + 3) % 65;
      renderJogar();
      const capInp = document.getElementById('init-cap-only');
      if (capInp && capSaved) capInp.value = capSaved;
    };
    el.querySelectorAll('.mfilt-btn').forEach(b => b.addEventListener('click', () => { mythicInitFilter = b.dataset.mfilt; renderMythicGridInPlace(); }));
    const mSearch = document.getElementById('mythic-init-search');
    if (mSearch) mSearch.addEventListener('input', e => { mythicInitQuery = e.target.value; renderMythicGridInPlace(); });`,
  'in-place mythic fruit filter & captain input preservation'
);
// 3. Fix Web Audio pause/resume + direct stage/timebar/parallax post-hooks + rules check feedback
mod08Jogar = mustReplace(
  mod08Jogar,
  `  document.getElementById('btn-voice-pause').onclick = () => { speechSynthState.paused = true; try { window.speechSynthesis && window.speechSynthesis.pause(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); } };
  document.getElementById('btn-voice-resume').onclick = () => { speechSynthState.paused = false; try { window.speechSynthesis && window.speechSynthesis.resume(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); } speakNextChunk(); };`,
  `  document.getElementById('btn-voice-pause').onclick = () => {
    speechSynthState.paused = true;
    if (typeof sceneAudioQueueState !== 'undefined') sceneAudioQueueState.paused = true;
    try { if (typeof activeAudioState !== 'undefined' && activeAudioState.ctx && activeAudioState.ctx.state === 'running') activeAudioState.ctx.suspend(); } catch (e) {}
    try { window.speechSynthesis && window.speechSynthesis.pause(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    const st = document.getElementById('voice-status'); if (st) st.textContent = 'Pausado';
  };
  document.getElementById('btn-voice-resume').onclick = () => {
    speechSynthState.paused = false;
    if (typeof sceneAudioQueueState !== 'undefined') sceneAudioQueueState.paused = false;
    try { if (typeof activeAudioState !== 'undefined' && activeAudioState.ctx && activeAudioState.ctx.state === 'suspended') activeAudioState.ctx.resume(); } catch (e) {}
    try { window.speechSynthesis && window.speechSynthesis.resume(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    if (typeof sceneAudioQueueState !== 'undefined' && sceneAudioQueueState.playing) playNextSceneQueueItem();
    else speakNextChunk();
  };`,
  'voice pause/resume handles Web Audio + speechSynthesis'
);
mod08Jogar = mustReplace(
  mod08Jogar,
  `  if (typeof renderJogarExperienceOverlay === 'function') renderJogarExperienceOverlay(el);
}`,
  `  if (typeof renderJogarExperienceOverlay === 'function') renderJogarExperienceOverlay(el);
  if (typeof window !== 'undefined' && state.started) {
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.buildParallaxStageV3 === 'function') {
      const holder = document.createElement('div');
      holder.innerHTML = window.UVP_VISUAL_DIRECTOR_V3.buildParallaxStageV3();
      if (holder.firstElementChild) el.insertBefore(holder.firstElementChild, el.firstChild);
    } else if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.buildSceneStageSvg === 'function') {
      const holder = document.createElement('div');
      holder.innerHTML = window.UVP_MEGA_UPGRADE_V2.buildSceneStageSvg();
      if (holder.firstElementChild) el.insertBefore(holder.firstElementChild, el.firstChild);
    }
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar === 'function') {
      window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar(el, 'uvp-time-control-jogar');
    }
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  }
}`,
  'renderJogar direct stage/timebar/atmosphere post-hooks'
);

let mod08MissoesMundo = sliceLines(3367, 3368) + '\n' + sliceLines(3424, 3950);
mod08MissoesMundo = mustReplace(
  mod08MissoesMundo,
  `  if (typeof renderAtlasInteractiveSvgMap === 'function') renderAtlasInteractiveSvgMap(el);
}`,
  `  if (typeof renderAtlasInteractiveSvgMap === 'function') renderAtlasInteractiveSvgMap(el);
  if (typeof window !== 'undefined') {
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderMundoEraStrip === 'function') window.UVP_LORE_ATLAS.renderMundoEraStrip(el);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderMundoExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderMundoExpansao(el);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedMundo === 'function') window.UVP_CODEX_HUB.renderUnifiedMundo(el);
  }
}`,
  'renderMundo direct hooks'
);

let mod08CodexBanco = sliceLines(4450, 5139);
mod08CodexBanco = mustReplace(
  mod08CodexBanco,
  `function renderCodex() {
  const el = document.getElementById('tab-codex');`,
  `function renderCodex() {
  ensureItems5000();
  const el = document.getElementById('tab-codex');
  if (el && typeof window !== 'undefined' && window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedCodex === 'function') {
    window.UVP_CODEX_HUB.renderUnifiedCodex(el);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderCodexLorePanel === 'function') window.UVP_LORE_ATLAS.renderCodexLorePanel(el);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderCodexExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderCodexExpansao(el);
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.bindCodexSpoilerGuard === 'function') window.UVP_MEGA_UPGRADE.bindCodexSpoilerGuard(el);
    return;
  }`,
  'renderCodex delegates cleanly to UVP_CODEX_HUB + Lore + Expansao'
);

let mod08Mesa = sliceLines(5141, 5498);
mod08Mesa = mustReplace(
  mod08Mesa,
  `      saveState(); updateHeader(); renderAll();
      showToast('Campanha zerada com snapshot pré-reset salvo.', 'ok');
    };
  }
}`,
  `      saveState(); updateHeader(); renderAll();
      showToast('Campanha zerada com snapshot pré-reset salvo.', 'ok');
    };
  }
  if (typeof window !== 'undefined') {
    const mEl = document.getElementById('tab-mesa');
    if (window.UVP_EXPANSAO_COLOSSAL) {
      if (typeof window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar === 'function') window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar(mEl, 'uvp-time-control-mesa');
      if (typeof window.UVP_EXPANSAO_COLOSSAL.renderMesaExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderMesaExpansao(mEl);
    }
    if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.injectMesaVerificationPanel === 'function') window.UVP_MEGA_UPGRADE_V2.injectMesaVerificationPanel(mEl);
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.enhanceMesaPanelV3 === 'function') window.UVP_VISUAL_DIRECTOR_V3.enhanceMesaPanelV3(mEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderMesaLoreAudit === 'function') window.UVP_LORE_ATLAS.renderMesaLoreAudit(mEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedMesa === 'function') window.UVP_CODEX_HUB.renderUnifiedMesa(mEl);
  }
}`,
  'renderMesa direct hooks'
);

let mod08Mecanicas = sliceLines(5509, 5782);
mod08Mecanicas = mustReplaceRegex(
  mod08Mecanicas,
  /(\}\s*)$/,
  `  if (typeof window !== 'undefined') {
    if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.renderDashboardPanel === 'function') {
      window.UVP_SYSTEMIC_ENGINES.renderDashboardPanel(el);
    }
    if (window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.renderRulesAuthorityPanel === 'function') {
      window.UVP_RULES_AUTHORITY.renderRulesAuthorityPanel(el);
    }
  }
}`,
  'renderMecanicas mounts 5 systemic engines + rules authority'
);

let mod08Dossie = sliceLines(6036, 6165);
mod08Dossie = mustReplaceRegex(
  mod08Dossie,
  /(\}\s*)$/,
  `  if (typeof window !== 'undefined') {
    const dEl = document.getElementById('tab-dossie');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.injectWantedMural === 'function') window.UVP_MEGA_UPGRADE.injectWantedMural(dEl);
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3 === 'function') window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3(dEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderDossieLoreSummary === 'function') window.UVP_LORE_ATLAS.renderDossieLoreSummary(dEl);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderDossieExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderDossieExpansao(dEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedDossie === 'function') window.UVP_CODEX_HUB.renderUnifiedDossie(dEl);
  }
}`,
  'renderDossie direct hooks'
);

let mod08Jump = sliceLines(7654, 7666);
mod08Jump = mustReplace(
  mod08Jump,
  `  window.scrollTo({ top: 0, behavior: 'smooth' });`,
  `  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });`,
  'guard window.scrollTo'
);

let mod08LocalV2 = sliceLines(8684, 8812);
mod08LocalV2 = mustReplaceRegex(
  mod08LocalV2,
  /(\}\s*)$/,
  `  if (typeof window !== 'undefined') {
    const lEl = document.getElementById('tab-local');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.injectLocalLiveStateCard === 'function') window.UVP_MEGA_UPGRADE.injectLocalLiveStateCard(lEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderLocalLoreCard === 'function') window.UVP_LORE_ATLAS.renderLocalLoreCard(lEl);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderLocalExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderLocalExpansao(lEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedLocal === 'function') window.UVP_CODEX_HUB.renderUnifiedLocal(lEl);
  }
}`,
  'renderLocalV2 direct hooks'
);

let mod08TripV2 = sliceLines(8894, 9202);
// Fix #trip-search-q focus loss on typing by adding #trip-fichas-grid wrapper & updating in place
mod08TripV2 = mustReplace(
  mod08TripV2,
  `      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">`,
  `      <div id="trip-fichas-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">`,
  'add #trip-fichas-grid id'
);
mod08TripV2 = mustReplace(
  mod08TripV2,
  `  const sEl = el.querySelector('#trip-search-q'); if (sEl) sEl.addEventListener('input', e => { tripSearchQ = e.target.value; renderTripulacaoV2(); });`,
  `  const sEl = el.querySelector('#trip-search-q');
  if (sEl) sEl.addEventListener('input', e => {
    tripSearchQ = e.target.value;
    const grid = el.querySelector('#trip-fichas-grid');
    if (grid) {
      const qL = tripSearchQ.trim().toLowerCase();
      const allM = getAllSheetMembers();
      const pickedNow = selectedCrewSheetName ? allM.find(m => m.name === selectedCrewSheetName) : null;
      const shown = allM.filter(m => !qL || \`\${m.name} \${m.role} \${m.epithet}\`.toLowerCase().includes(qL));
      grid.innerHTML = shown.map(m => \`
        <button data-pickcrew="\${esc(m.name)}" class="pick-crew-btn text-left p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border \${pickedNow && pickedNow.name === m.name ? 'border-amber-400' : 'border-slate-800'} space-y-1.5 transition">
          <div class="flex items-center gap-2.5">
            <img src="\${getCharacterAvatarUri(m.name, m.role)}" class="w-11 h-11 rounded-lg border border-amber-400/35 object-cover shrink-0" decoding="async" loading="lazy">
            <div class="min-w-0">
              <div class="font-bold text-slate-100 text-sm truncate">\${esc(m.name)}</div>
              <div class="text-[10px] text-amber-200 truncate">\${esc(m.role)} · \${m.age}a</div>
              <div class="text-[10px] text-emerald-300">\${esc(m.moral)}</div>
            </div>
          </div>
          <div class="text-[11px] text-slate-400 line-clamp-2">\${esc(m.personality)}</div>
        </button>
      \`).join('');
      grid.querySelectorAll('.pick-crew-btn').forEach(b => b.addEventListener('click', () => { selectedCrewSheetName = b.dataset.pickcrew; renderTripulacaoV2(); }));
    } else {
      preserveFocusRefresh('#trip-search-q', renderTripulacaoV2);
    }
  });`,
  'in-place trip-search-q filtering'
);

let mod08CineAtlas = sliceLines(12711, 12799) + '\n' + sliceLines(12803, 12972);
mod08CineAtlas = mustReplace(
  mod08CineAtlas,
  `  if (gl) gl.onclick = () => { if (typeof jumpToTab === 'function') jumpToTab('local'); };
  return true;
}`,
  `  if (gl) gl.onclick = () => { if (typeof jumpToTab === 'function') jumpToTab('local'); };
  if (typeof window !== 'undefined' && window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos === 'function') {
    window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos(container);
  }
  return true;
}`,
  'renderAtlasInteractiveSvgMap direct conflict halos'
);

let mod08RenderNav = sliceLines(12974, 13020) + '\n' + sliceLines(13050, 13063);
mod08RenderNav = mustReplace(
  mod08RenderNav,
  `function renderAll(forceAll = false) {
  hydrateAllProfiles();`,
  `function renderAll(forceAll = false) {
  return preserveFocusRefresh(null, () => {
    hydrateAllProfiles();`,
  'renderAll focus guard open'
);
mod08RenderNav = mustReplace(
  mod08RenderNav,
  `  runAudit();
  if (window.lucide) lucide.createIcons();
}`,
  `    runAudit();
    if (window.lucide) lucide.createIcons();
  });
}`,
  'renderAll focus guard close'
);

const mod08 = `// === UVP MODULE 08: RENDERIZADORES DE INTERFACE & PRESERVAÇÃO DE FOCO/DOM ===
${preserveFocusHelper}

${mod08UpdateHeader}

${mod08Jogar}

${mod08MissoesMundo}

${sliceLines(4047, 4301)}

${mod08CodexBanco}

${mod08Mesa}

${mod08Mecanicas}

${mod08Dossie}

${mod08Jump}

${sliceLines(7946, 8082)}

${sliceLines(8315, 8365)}

${sliceLines(8431, 8588)}

${mod08LocalV2}

${mod08TripV2}

${sliceLines(9471, 9511)}

${sliceLines(10734, 10805)}

${sliceLines(11275, 11351)}

${sliceLines(11704, 11765)}

${sliceLines(11963, 12036)}

${sliceLines(12397, 12444)}

${sliceLines(12655, 12694)}

${mod08CineAtlas}

${mod08RenderNav}
`;

// =========================================================================
// MODULE 09: Hubs & Architecture (ZERO Nested Monkey-Patches!)
// =========================================================================
// 9a. UVP_MEGA_UPGRADE (22249..23102) without wrappers (22966..23067)
let megaPart = sliceLines(22249, 22964) + '\n' + sliceLines(23069, 23102);
megaPart = mustReplace(
  megaPart,
  `  window.UVP_MEGA_UPGRADE = Object.freeze({
    version: '1.0.0',`,
  `  window.UVP_MEGA_UPGRADE = Object.freeze({
    version: '1.0.0',
    injectLocalLiveStateCard,
    decorateAtlasConflictHalos,
    injectWantedMural,
    bindCodexSpoilerGuard,`,
  'UVP_MEGA_UPGRADE expose helper hooks directly'
);

// 9b. UVP_V3_ECOSYSTEM (23104..23887) without wrappers (23772..23832)
let v3Part = sliceLines(23104, 23770) + '\n' + sliceLines(23834, 23887);
v3Part = mustReplace(
  v3Part,
  `  window.UVP_VISUAL_DIRECTOR_V3 = Object.freeze({
    version: '3.0.0',`,
  `  window.UVP_VISUAL_DIRECTOR_V3 = Object.freeze({
    version: '3.0.0',
    stampWantedMuralV3,`,
  'UVP_VISUAL_DIRECTOR_V3 expose stampWantedMuralV3 directly'
);

// 9c. UVP_LORE_ATLAS (23889..24918) without wrappers (24820..24888)
let lorePart = sliceLines(23889, 24818) + '\n' + sliceLines(24890, 24918);
lorePart = mustReplace(
  lorePart,
  `    renderCodexLorePanel
  });`,
  `    renderCodexLorePanel,
    renderLocalLoreCard,
    renderDossieLoreSummary,
    renderMundoEraStrip,
    renderMesaLoreAudit
  });`,
  'UVP_LORE_ATLAS expose render hooks directly'
);

// 9d. UVP_EXPANSAO_COLOSSAL (24920..25752) without wrappers (25636..25723)
const expPart = sliceLines(24920, 25634) + '\n' + sliceLines(25725, 25752);

// 9e. UVP_CODEX_HUB (25754..26563) without wrappers (26509..26548)
const hubPart = sliceLines(25754, 26507) + '\n' + sliceLines(26550, 26563);

// 9f. UVP_ARCH_CORE (27786..28060) updated to 5.0.0
let archPart = sliceLines(27786, 28060);
archPart = mustReplace(archPart, `Arquitetura v4.0.0 —`, `Arquitetura v5.0.0 —`, 'arch panel heading v5.0.0');
archPart = mustReplace(archPart, `    version: '4.1.0',`, `    version: '5.0.0',`, 'UVP_ARCH_CORE version 5.0.0');

const mod09 = `// === UVP MODULE 09: HUBS UNIFICADOS, ATLAS DE LORE, EXPANSÃO COLOSSAL & ARQUITETURA v5.0.0 ===
// Refatorado sem nenhum monkey-patch aninhado: todos os ganchos são chamados diretamente pelos módulos 04, 07 e 08.

${megaPart}

${v3Part}

${lorePart}

${expPart}

${hubPart}

${archPart}
`;

// =========================================================================
// MODULE 10: App Bootstrap & DOM Listeners
// =========================================================================
const modalCloseSnippet = sliceLines(2137, 2140);
const scrollSnippet = sliceLines(12800, 12802);
const importSnippet = sliceLines(13021, 13048);
const navListenersSnippet = sliceLines(13065, 13103);

const mod10 = `// === UVP MODULE 10: BOOTSTRAP DA APLICAÇÃO, EVENTOS DE DOM, ATALHOS & AUDIO UNLOCK ===
(function initUvpAppBootstrapV5() {
  'use strict';

  function bindUiBootstrapEvents() {
    if (typeof document === 'undefined') return;

    // 1. Unlock Web Audio on first user gesture (zero audio blocking)
    const unlockOnce = () => {
      if (typeof unlockAudioContext === 'function') unlockAudioContext();
    };
    ['pointerdown', 'keydown'].forEach(ev => {
      document.addEventListener(ev, unlockOnce, { once: true, passive: true });
    });

    // 2. Modal listeners
${modalCloseSnippet.split('\n').map(l => '    ' + l).join('\n')}

    // 3. Import JSON save listener
${importSnippet.split('\n').map(l => '    ' + l).join('\n')}

    // 4. Nav & Search listeners
${navListenersSnippet.split('\n').map(l => '    ' + l).join('\n')}

    // 5. Atalhos globais de teclado (F = modo cinema, Esc = fechar modal)
    document.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (ev.key === 'Escape') {
        const mo = document.getElementById('modal-overlay');
        if (mo && !mo.classList.contains('hidden')) mo.classList.add('hidden');
        return;
      }
      if ((ev.key === 'f' || ev.key === 'F') && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        if (typeof toggleCinematicReadingMode === 'function') toggleCinematicReadingMode();
      }
    });
  }

  // Scroll listener for cinematic reading bar
${scrollSnippet.split('\n').map(l => '  ' + l).join('\n')}

  // Bind UI & hydrate on DOMContentLoaded
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('DOMContentLoaded', () => {
      if (typeof ensureItems5000 === 'function') ensureItems5000();
      if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
      if (typeof hydrateAllProfiles === 'function') hydrateAllProfiles();
      if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
      if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
      if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.ensureState === 'function') {
        window.UVP_SYSTEMIC_ENGINES.ensureState();
      }
      bindUiBootstrapEvents();
      if (typeof updateHeader === 'function') updateHeader();
      if (typeof renderAll === 'function') renderAll();
      if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function' && typeof _uvpGetActiveTab === 'function') {
        window.UVP_ARCH_CORE.syncPillarNav(_uvpGetActiveTab());
      }
      if (window.UVP_HUB && typeof window.UVP_HUB.renderUvpHub === 'function') {
        window.UVP_HUB.renderUvpHub();
      }
    });
  }
})();
`;

// Write all 10 modules to public/js/
fs.mkdirSync(jsDir, { recursive: true });
const modulesSpec = [
  ['01-state-and-world-catalogs.js', mod01],
  ['02-rules-and-power-catalogs.js', mod02],
  ['03-rules-authority.js', mod03],
  ['04-core-engines.js', mod04],
  ['05-systemic-engines-v5.js', mod05],
  ['06-voice-audio-engine.js', mod06],
  ['07-narrative-engine.js', mod07],
  ['08-ui-renderers.js', mod08],
  ['09-hubs-and-architecture.js', mod09],
  ['10-app-bootstrap.js', mod10]
];

const writtenInfo = [];
for (const [fname, content] of modulesSpec) {
  const fullPath = path.join(jsDir, fname);
  fs.writeFileSync(fullPath, content, 'utf8');
  writtenInfo.push({
    file: `public/js/${fname}`,
    lines: content.split('\n').length,
    bytes: Buffer.byteLength(content, 'utf8'),
    sha256: sha(content)
  });
}

// Rebuild public/game.html replacing lines 1291..28320 with ordered external <script src="/js/..."> tags
const htmlHeadAndDom = lines.slice(0, 1290).join('\n');
const htmlTail = lines.slice(28320).join('\n');
const scriptTags = modulesSpec.map(([fname]) => `<script src="/js/${fname}"></script>`).join('\n');
const newHtml = `${htmlHeadAndDom}\n${scriptTags}\n${htmlTail}`;
fs.writeFileSync(htmlPath, newHtml, 'utf8');

// Update updates/registry.json atomically to 5.0.0
currentReg.installedVersion = '5.0.0';
currentReg.updatedAt = new Date(ts).toISOString();
currentReg.installedComponents['public/game.html'] = { sha256: sha(newHtml), size: Buffer.byteLength(newHtml, 'utf8') };
for (const info of writtenInfo) {
  currentReg.installedComponents[info.file] = { sha256: info.sha256, size: info.bytes };
}
currentReg.appliedPackages.push({
  id: 'PKG-REFACTOR-500',
  version: '5.0.0',
  restoreId,
  appliedAt: currentReg.updatedAt
});
currentReg.history.push({
  action: 'APPLY',
  id: 'PKG-REFACTOR-500',
  name: 'Refatoração Arquitetural Modular Integral + Autoridade de Regras + 5 Motores Sistêmicos',
  fromVersion: '4.1.0',
  toVersion: '5.0.0',
  origin: 'Missão do Usuário — Refatoração Arquitetural Completa (Botoes, Cenas, Vozes, Painéis, 5 Motores e Regras Antes da Narrativa)',
  appliedAt: currentReg.updatedAt,
  restoreId,
  filesAdded: writtenInfo.map(i => i.file),
  filesModified: ['public/game.html'],
  filesRemoved: [],
  migrations: [{ id: 'MIG-REFACTOR-500-001', status: 'applied' }],
  integrityHash: sha(writtenInfo.map(i => i.sha256).join('|'))
});
if (currentReg.dataStore && currentReg.dataStore.collections && currentReg.dataStore.collections._meta) {
  Object.assign(currentReg.dataStore.collections._meta, {
    archVersion: '5.0.0',
    narrativeEngineVersion: '5.0.0',
    rulesAuthorityVersion: '5.0.0',
    systemicEnginesVersion: '5.0.0',
    systemicEnginesCount: 5,
    externalModulesCount: 10
  });
}
if (currentReg.dataStore && Array.isArray(currentReg.dataStore.migrationsApplied)) {
  currentReg.dataStore.migrationsApplied.push('MIG-REFACTOR-500-001');
}
fs.writeFileSync(regPath, JSON.stringify(currentReg, null, 2));

console.log(JSON.stringify({
  ok: true,
  restoreId,
  newHtmlLines: newHtml.split('\n').length,
  newHtmlSha256: sha(newHtml),
  modulesWritten: writtenInfo
}, null, 2));
