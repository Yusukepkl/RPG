#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { canonicalPackageBody, sha256 } from './update-engine.mjs';

const rootDir = process.cwd();
const gamePath = path.join(rootDir, 'public', 'game.html');
const html = fs.readFileSync(gamePath, 'utf8');
const baseHash = sha256(html);

function mustContain(needle, label) {
  if (!html.includes(needle)) {
    throw new Error(`Anchor not found for [${label}]: ${needle.slice(0, 140)}`);
  }
}

// ---------- ANCHORS ----------
const anchorHeadEnd = `</head>`;
const anchorCssClose = `/* === /UVP_CODEX_HUB_CSS === */\n\n</style>`;
const anchorHeaderAndNav = `<!-- Top Header -->
<header class="app-header sticky top-0 z-40">
  <div class="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-3 min-w-0">
      <div class="brand-emblem w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
        <i data-lucide="compass" class="w-5 h-5 text-amber-400"></i>
      </div>
      <div class="min-w-0">
        <div class="font-display text-sm sm:text-base font-bold tracking-wide text-amber-200 truncate">Uma Vida de Pirata</div>
        <div class="text-[11px] text-slate-400 truncate"><span id="hdr-crew">Sem tripulação</span> · <span id="hdr-chapter">Campanha do 0 · Cena 0</span> · Dia Mundial <span id="hdr-day">1</span></div>
      </div>
    </div>

    <div class="flex items-center gap-2 flex-1 sm:flex-none justify-end min-w-[200px]">
      <div class="relative flex-1 sm:w-52 md:w-64">
        <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"></i>
        <input id="global-search" type="text" placeholder="Buscar ilhas, culturas, NPCs..."
          class="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400/70">
      </div>
      <span class="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-amber-200 shrink-0" title="O jogador apenas escolhe a ação do capitão; o narrador controla o mundo">
        <i data-lucide="eye" class="w-3.5 h-3.5 text-amber-400"></i>
        Mundo ditado pelo Narrador
      </span>
      <button id="btn-top-qf" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-semibold hover:bg-amber-500/25 shrink-0" title="Busca Global Rápida (Cmd+K)">⌘K</button>
      <span id="pro-autosave-badge" class="hidden lg:inline-flex items-center px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-slate-400 shrink-0 tabular-nums">Auto-save pronto</span>
      <button id="btn-audit-top" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 flex items-center gap-1 shrink-0" title="Rodar Conferência de Integridade">
        <i data-lucide="shield-check" class="w-3.5 h-3.5"></i>
        <span class="hidden sm:inline" id="hdr-audit-badge">0 erros</span>
      </button>
    </div>
  </div>

  <!-- Navigation Tabs -->
  <div class="max-w-7xl mx-auto px-3 sm:px-5 pb-2.5"><nav class="nav-rail flex items-center gap-1 overflow-x-auto scroll-thin" id="main-nav">
    <button data-tab="jogar" class="tab-btn active px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-200 flex items-center gap-1.5"><i data-lucide="swords" class="w-3.5 h-3.5"></i>Jogar</button>
    <button data-tab="missoes" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="scroll-text" class="w-3.5 h-3.5"></i>Missões</button>
    <button data-tab="mundo" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="globe" class="w-3.5 h-3.5"></i>Mundo Vivo</button>
    <button data-tab="tripulacao" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="anchor" class="w-3.5 h-3.5"></i>Tripulação/Navio</button>
    <button data-tab="codex" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="book-open" class="w-3.5 h-3.5"></i>Códex (2.2k/5k)</button>
    <button data-tab="banco" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="database" class="w-3.5 h-3.5"></i>Banco Geral</button>
    <button data-tab="local" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i>Local Atual</button>
    <button data-tab="mecanicas" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="layers" class="w-3.5 h-3.5"></i>Mecânicas</button>
    <button data-tab="dossie" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="folder-kanban" class="w-3.5 h-3.5"></i>Dossiês</button>
    <button data-tab="mesa" class="tab-btn px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 flex items-center gap-1.5"><i data-lucide="cpu" class="w-3.5 h-3.5"></i>Mesa Mestre</button>
  </nav></div>
</header>`;

const anchorMainEnd = `  <section id="tab-mesa" class="tab-panel hidden scene-fade space-y-4"></section>
</main>`;

const anchorFooter = `<footer class="mt-auto border-t border-slate-800/70 bg-slate-950/70 backdrop-blur-md">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
    <div class="flex items-center gap-2">
      <span class="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
      <span class="font-display text-amber-200/90 font-semibold">Uma Vida de Pirata</span>
      <span>· Mundo Vivo Multiculturas</span>
    </div>
    <div class="flex flex-wrap items-center gap-3 tabular-nums">
      <span>2.200 Ilhas</span>
      <span>·</span>
      <span>606 Tripulações</span>
      <span>·</span>
      <span>10 Abas</span>
      <span>·</span>
      <span>200 Regras/Sistemas</span>
      <span>·</span>
      <span class="text-emerald-300/90">Auto-Save Local</span>
    </div>
  </div>
</footer>`;

const anchorRenderRouter = `const _uvpDirtyTabs = new Set(['jogar','missoes','mundo','tripulacao','codex','banco','local','mecanicas','dossie','mesa']);
function _uvpGetActiveTab() {
  if (typeof document === 'undefined' || !document.querySelector) return 'jogar';
  const btn = document.querySelector('.tab-btn.active');
  return (btn && btn.dataset && btn.dataset.tab) ? btn.dataset.tab : 'jogar';
}
function _uvpRenderTabById(tab) {
  switch (tab) {
    case 'jogar': return renderJogar();
    case 'missoes': return renderMissoes();
    case 'mundo': return renderMundo();
    case 'tripulacao': return renderTripulacaoV2();
    case 'codex': return renderCodex();
    case 'banco': return renderBanco();
    case 'local': return renderLocalV2();
    case 'mecanicas': return renderMecanicas();
    case 'dossie': return renderDossie();
    case 'mesa': return renderMesa();
    default: return null;
  }
}
function renderAll(forceAll = false) {
  hydrateAllProfiles();
  if (forceAll || (typeof window !== 'undefined' && window.UVP_RENDER_FORCE === true)) {
    ['jogar','missoes','mundo','tripulacao','codex','banco','local','mecanicas','dossie','mesa'].forEach(t => {
      _uvpRenderTabById(t);
      _uvpDirtyTabs.delete(t);
    });
  } else {
    ['jogar','missoes','mundo','tripulacao','codex','banco','local','mecanicas','dossie','mesa'].forEach(t => _uvpDirtyTabs.add(t));
    const active = _uvpGetActiveTab();
    _uvpRenderTabById(active);
    _uvpDirtyTabs.delete(active);
  }
  runAudit();
  if (window.lucide) lucide.createIcons();
}`;

const anchorTabClick = `document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== \`tab-\${tab}\`));
    if (typeof _uvpDirtyTabs !== 'undefined' && _uvpDirtyTabs.has(tab)) {
      _uvpRenderTabById(tab);
      _uvpDirtyTabs.delete(tab);
    }
    if (window.UVP_VISUAL_DIRECTOR_V3) window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
    if (window.lucide) lucide.createIcons();
  });
});`;

const anchorJumpToTab = `function jumpToTab(tabId) {
  const btn = document.querySelector(\`.tab-btn[data-tab="\${tabId}"]\`);
  if (btn) btn.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}`;

const anchorQualityMeta = `  const QUALITY_BADGE = Object.freeze({
    version: '3.2.0',
    engineVersion: '3.2.0',
    legacyBatchLabel: 'v4.1.0 · Bateria 52/52 · Stress 25/25',
    label: 'v3.2.0 · Motor 1.054 Vozes PT-BR & Narrador Masculino',
    suitesCount: 16
  });`;

const anchorMesaPanel = `    } else if (ui.mesaTab === 'atualizacoes') {
      inner = '<div id="uvp-mesa-updates-host" class="space-y-3"></div>';
    } else {
      inner = '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-3">' +
        '<div><strong class="text-slate-100">Simulação isolada de 100 cenas</strong><div class="uvp-hub-meta">Testa continuidade, travas e sistemas sem alterar o seu dia real nem o seu save.</div></div>' +
        '<button id="m-sim-100" class="uvp-hub-btn">Simular 100 cenas</button>' +
      '</div><div id="m-sim-out" class="text-xs text-slate-300 mt-2"></div>';
    }

    const box = document.createElement('div');
    box.id = 'uvp-hub-mesa-unified';
    box.className = 'card p-4 mb-4 border-amber-500/40 space-y-3 text-xs';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-base font-bold text-amber-200">Mesa Mestre — Painel Unificado</h3><p class="uvp-hub-meta">Organizado em 5 abas internas · sem caixas repetidas</p></div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          [['tempo','Tempo e Momentos'],['verdade','Verdade do Autor'],['auditoria','Auditoria e Travas'],['testes','Simulação'],['atualizacoes','Atualizações']].map(([kk, lbl]) => '<button data-mm-tab="' + kk + '" class="uvp-hub-btn whitespace-nowrap ' + (ui.mesaTab === kk ? 'active' : '') + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>' + inner;
    el.prepend(box);

    if (ui.mesaTab === 'atualizacoes' && window.UVP_UPDATE_SYSTEM && typeof window.UVP_UPDATE_SYSTEM.renderPanel === 'function') {
      window.UVP_UPDATE_SYSTEM.renderPanel(box.querySelector('#uvp-mesa-updates-host'), () => renderUnifiedMesa(el));
    }`;

const anchorEndOfFile = `// === /UVP_UPDATE_SYSTEM ===\n\n</script>`;

// Verify all anchors exist before building payload
[
  ['headEnd', anchorHeadEnd],
  ['cssClose', anchorCssClose],
  ['headerAndNav', anchorHeaderAndNav],
  ['mainEnd', anchorMainEnd],
  ['footer', anchorFooter],
  ['renderRouter', anchorRenderRouter],
  ['tabClick', anchorTabClick],
  ['jumpToTab', anchorJumpToTab],
  ['qualityMeta', anchorQualityMeta],
  ['mesaPanel', anchorMesaPanel],
  ['endOfFile', anchorEndOfFile],
].forEach(([label, needle]) => mustContain(needle, label));

// ---------- NEW DESIGN SYSTEM CSS (Atlas Natico Editorial Sombrio) ----------
const v4HeadFonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>`;

const v4DesignCss = `/* === /UVP_CODEX_HUB_CSS === */

/* === UVP_V4_ATLAS_EDITORIAL_THEME === */
:root {
  --uvp-bg: #070c14;
  --uvp-bg-soft: #0b1220;
  --uvp-surface: #0f172a;
  --uvp-surface-elev: #141f33;
  --uvp-border: rgba(148, 163, 184, 0.14);
  --uvp-border-strong: rgba(217, 155, 56, 0.36);
  --uvp-text: #e6edf7;
  --uvp-muted: #93a4bc;
  --uvp-gold: #d99b38;
  --uvp-gold-bright: #f0b85a;
  --uvp-ocean: #38bdf8;
  --uvp-ok: #10b981;
  --uvp-warn: #f59e0b;
  --uvp-err: #ef4444;
  --uvp-font-display: 'Cinzel', Georgia, serif;
  --uvp-font-body: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  --uvp-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
}

html, body {
  background: radial-gradient(1200px 620px at 14% -8%, rgba(56, 189, 248, 0.055), transparent 60%),
              radial-gradient(900px 540px at 88% -4%, rgba(217, 155, 56, 0.065), transparent 62%),
              var(--uvp-bg);
  color: var(--uvp-text);
  font-family: var(--uvp-font-body);
  letter-spacing: 0.008em;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}

.font-display {
  font-family: var(--uvp-font-display);
  text-wrap: balance;
}

.font-mono, .tabular-nums {
  font-family: var(--uvp-font-mono);
  font-variant-numeric: tabular-nums;
}

/* 3-Zone Header & Clean Navigation */
.app-header {
  background: rgba(7, 12, 20, 0.92);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--uvp-border);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.02);
}

.uvp-topbar {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 20px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.uvp-brand {
  font-family: var(--uvp-font-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--uvp-gold-bright);
  white-space: nowrap;
  flex-shrink: 0;
  text-decoration: none;
  background: transparent;
  border: 0;
  cursor: pointer;
  padding: 0;
}

.uvp-pillar-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
  flex: 1 1 auto;
  justify-content: center;
  min-width: 0;
}
.uvp-pillar-nav::-webkit-scrollbar { display: none; }

.uvp-pillar-btn {
  position: relative;
  background: transparent;
  border: 0;
  color: var(--uvp-muted);
  font-family: var(--uvp-font-body);
  font-size: 13px;
  font-weight: 500;
  padding: 10px 12px;
  min-height: 40px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: color 160ms cubic-bezier(0.16, 1, 0.3, 1);
}
.uvp-pillar-btn:hover { color: var(--uvp-text); }
.uvp-pillar-btn.active {
  color: var(--uvp-gold-bright);
  font-weight: 600;
}
.uvp-pillar-btn::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 2px;
  height: 2px;
  border-radius: 1px;
  background: var(--uvp-gold);
  transform: scaleX(0);
  transform-origin: center;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
.uvp-pillar-btn.active::after { transform: scaleX(1); }

.uvp-topbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.uvp-search-inline {
  position: relative;
  width: 196px;
}
@media (max-width: 1120px) {
  .uvp-search-inline { width: 140px; }
}
@media (max-width: 760px) {
  .uvp-topbar { padding: 0 12px; height: 52px; gap: 10px; }
  .uvp-brand { font-size: 14px; }
  .uvp-search-inline { display: none; }
  .uvp-pillar-btn { min-height: 44px; padding: 10px 10px; font-size: 12px; }
}

.uvp-cta-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  min-height: 36px;
  border-radius: 8px;
  background: rgba(217, 155, 56, 0.14);
  border: 1px solid rgba(217, 155, 56, 0.38);
  color: var(--uvp-gold-bright);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, transform 160ms ease;
}
.uvp-cta-primary:hover {
  background: rgba(217, 155, 56, 0.22);
  border-color: rgba(240, 184, 90, 0.55);
}

/* Contextual Sub-Navigation Bar */
.uvp-subnav-bar {
  border-top: 1px solid rgba(148, 163, 184, 0.08);
  background: rgba(11, 18, 32, 0.86);
}
.uvp-subnav-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 6px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  overflow-x: auto;
  scrollbar-width: none;
}
.uvp-subnav-inner::-webkit-scrollbar { display: none; }
.uvp-subnav-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(7, 12, 20, 0.65);
  border: 1px solid var(--uvp-border);
  border-radius: 9px;
  padding: 3px;
}
.uvp-subnav-btn {
  border: 0;
  background: transparent;
  color: var(--uvp-muted);
  font-size: 12px;
  font-weight: 500;
  padding: 5px 12px;
  border-radius: 6px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}
.uvp-subnav-btn:hover { color: var(--uvp-text); }
.uvp-subnav-btn.active {
  background: var(--uvp-surface-elev);
  color: var(--uvp-gold-bright);
  font-weight: 600;
}
.uvp-subnav-context {
  font-size: 12px;
  color: var(--uvp-muted);
  white-space: nowrap;
  flex-shrink: 0;
}
@media (max-width: 760px) {
  .uvp-subnav-inner { padding: 6px 12px; }
  .uvp-subnav-context { display: none; }
  .uvp-subnav-btn { min-height: 36px; padding: 6px 10px; }
}

/* Flat Single-Elevation Surfaces & Anti-Slop Discipline */
.card, .uvp-hub-card, .uvp-pwr-card {
  background: var(--uvp-surface);
  border: 1px solid var(--uvp-border);
  border-radius: 12px;
  box-shadow: none;
}
.card .card, .uvp-hub-card .uvp-hub-card {
  background: rgba(7, 12, 20, 0.45);
  border-color: rgba(148, 163, 184, 0.09);
  border-radius: 8px;
}

/* Eliminate thick left accent bars */
.border-l-4, .border-l-2 {
  border-left-width: 1px !important;
  border-left-color: var(--uvp-border) !important;
}

/* Accessible focus outlines */
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, a:focus-visible {
  outline: 2px solid var(--uvp-gold);
  outline-offset: 2px;
}

/* Power Hub Layouts */
.uvp-pwr-shell { display: flex; flex-direction: column; gap: 18px; }
.uvp-pwr-header {
  display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px;
  padding-bottom: 14px; border-bottom: 1px solid var(--uvp-border);
}
.uvp-pwr-tabs {
  display: flex; flex-wrap: wrap; gap: 4px; padding: 4px;
  background: rgba(7, 12, 20, 0.72); border: 1px solid var(--uvp-border); border-radius: 10px;
}
.uvp-pwr-tab {
  border: 0; background: transparent; color: var(--uvp-muted);
  font-size: 12px; font-weight: 500; padding: 7px 12px; border-radius: 7px;
  white-space: nowrap; flex-shrink: 0; cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}
.uvp-pwr-tab:hover { color: var(--uvp-text); }
.uvp-pwr-tab.active {
  background: rgba(217, 155, 56, 0.16); color: var(--uvp-gold-bright); font-weight: 600;
}
.uvp-pwr-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px;
}
.uvp-pwr-kpi-strip {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px;
}
.uvp-pwr-kpi {
  padding: 14px 16px; border: 1px solid var(--uvp-border); border-radius: 10px; background: var(--uvp-surface);
}
.uvp-pwr-kpi-label { font-size: 11px; color: var(--uvp-muted); }
.uvp-pwr-kpi-value { font-family: var(--uvp-font-mono); font-size: 22px; font-weight: 600; color: var(--uvp-text); font-variant-numeric: tabular-nums; margin-top: 2px; }
.uvp-pwr-card { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
.uvp-pwr-meta { font-size: 11.5px; color: var(--uvp-muted); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.uvp-pwr-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.uvp-pwr-table th { text-align: left; font-weight: 600; color: var(--uvp-muted); padding: 9px 10px; border-bottom: 1px solid var(--uvp-border); }
.uvp-pwr-table td { padding: 9px 10px; border-bottom: 1px solid rgba(148, 163, 184, 0.08); vertical-align: top; color: var(--uvp-text); }
.uvp-pwr-empty { padding: 36px 20px; text-align: center; border: 1px dashed var(--uvp-border); border-radius: 10px; color: var(--uvp-muted); }

/* Keep legacy hidden tab buttons accessible to JS routers cleanly */
#uvp-legacy-tab-proxies { display: none !important; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
/* === /UVP_V4_ATLAS_EDITORIAL_THEME === */

</style>`;

// ---------- NEW 3-ZONE HEADER + 7 PILLARS + SUBTAB BAR ----------
const v4HeaderAndNav = `<!-- Top Header (3-Zone Contract · 7 Pillars) -->
<header class="app-header sticky top-0 z-40">
  <div class="uvp-topbar">
    <!-- Zone 1: Single-line Brand Wordmark -->
    <button type="button" id="uvp-brand-home" class="uvp-brand" title="Uma Vida de Pirata — Mundo Vivo">Uma Vida de Pirata</button>

    <!-- Zone 2: 7 Consolidated Pillars -->
    <nav class="uvp-pillar-nav" id="main-nav" aria-label="Navegação principal">
      <button type="button" data-pillar="jogar" class="uvp-pillar-btn active">Jogar</button>
      <button type="button" data-pillar="campanha" class="uvp-pillar-btn">Campanha</button>
      <button type="button" data-pillar="mundo" class="uvp-pillar-btn">Mundo</button>
      <button type="button" data-pillar="tripulacao" class="uvp-pillar-btn">Tripulação</button>
      <button type="button" data-pillar="poderes" class="uvp-pillar-btn">Poderes</button>
      <button type="button" data-pillar="enciclopedia" class="uvp-pillar-btn">Enciclopédia</button>
      <button type="button" data-pillar="mesa" class="uvp-pillar-btn">Mesa Mestre</button>
    </nav>

    <!-- Zone 3: Search & Primary Integrity Action -->
    <div class="uvp-topbar-actions">
      <div class="uvp-search-inline">
        <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
        <input id="global-search" type="text" placeholder="Buscar no mundo..."
          class="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/70 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400/70">
      </div>
      <button type="button" id="btn-top-qf" class="uvp-cta-primary" title="Busca Rápida Global (Ctrl/Cmd+K)">Busca rápida</button>
    </div>
  </div>

  <!-- Contextual Subtab Strip (Active Pillar Only) -->
  <div class="uvp-subnav-bar" id="uvp-pillar-subnav-wrap">
    <div class="uvp-subnav-inner">
      <div class="uvp-subnav-group" id="uvp-pillar-subnav" role="tablist" aria-label="Subseções do pilar ativo"></div>
      <div class="uvp-subnav-context tabular-nums">
        <span id="hdr-crew">Sem tripulação</span> · <span id="hdr-chapter">Cena 0</span> · Dia <span id="hdr-day">1</span> · <button type="button" id="btn-audit-top" class="hover:text-amber-200 transition-colors cursor-pointer bg-transparent border-0 p-0 text-inherit"><span id="hdr-audit-badge">0 erros</span></button>
        <span id="pro-autosave-badge" class="hidden">Auto-save pronto</span>
      </div>
    </div>
  </div>

  <!-- Hidden Backward-Compatible Tab Proxy Buttons (Preserves Legacy Selectors) -->
  <div id="uvp-legacy-tab-proxies" aria-hidden="true">
    <button type="button" data-tab="jogar" class="tab-btn active">Jogar</button>
    <button type="button" data-tab="missoes" class="tab-btn">Missões</button>
    <button type="button" data-tab="mundo" class="tab-btn">Mundo Vivo</button>
    <button type="button" data-tab="tripulacao" class="tab-btn">Tripulação/Navio</button>
    <button type="button" data-tab="poderes" class="tab-btn">Poderes</button>
    <button type="button" data-tab="codex" class="tab-btn">Códex</button>
    <button type="button" data-tab="banco" class="tab-btn">Banco Geral</button>
    <button type="button" data-tab="local" class="tab-btn">Local Atual</button>
    <button type="button" data-tab="mecanicas" class="tab-btn">Mecânicas</button>
    <button type="button" data-tab="dossie" class="tab-btn">Dossiês</button>
    <button type="button" data-tab="mesa" class="tab-btn">Mesa Mestre</button>
  </div>
</header>`;

const v4MainEnd = `  <section id="tab-mesa" class="tab-panel hidden scene-fade space-y-4"></section>
  <section id="tab-poderes" class="tab-panel hidden scene-fade space-y-4"></section>
</main>`;

const v4Footer = `<footer class="mt-auto border-t border-slate-800/70 bg-slate-950/75">
  <div class="max-w-7xl mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
    <div>
      <span class="font-display text-amber-200/90 font-semibold">Uma Vida de Pirata</span>
      <span aria-hidden="true"> · </span>
      <span>Atlas Narrativo &amp; Mundo Vivo</span>
    </div>
    <div class="flex flex-wrap items-center gap-2 tabular-nums">
      <span>7 Pilares</span>
      <span aria-hidden="true">·</span>
      <span>5 Bancos de Poder</span>
      <span aria-hidden="true">·</span>
      <span>2.200 Ilhas</span>
      <span aria-hidden="true">·</span>
      <span>1.054 Vozes PT-BR</span>
      <span aria-hidden="true">·</span>
      <span>Salvamento local</span>
    </div>
  </div>
</footer>`;

const v4RenderRouter = `const _uvpDirtyTabs = new Set(['jogar','missoes','mundo','tripulacao','poderes','codex','banco','local','mecanicas','dossie','mesa']);
function _uvpGetActiveTab() {
  if (typeof document === 'undefined' || !document.querySelector) return 'jogar';
  const btn = document.querySelector('.tab-btn.active');
  return (btn && btn.dataset && btn.dataset.tab) ? btn.dataset.tab : 'jogar';
}
function _uvpRenderTabById(tab) {
  switch (tab) {
    case 'jogar': return renderJogar();
    case 'missoes': return renderMissoes();
    case 'mundo': return renderMundo();
    case 'tripulacao': return renderTripulacaoV2();
    case 'poderes':
      if (window.UVP_POWER_REGISTRY && typeof window.UVP_POWER_REGISTRY.renderHub === 'function') {
        return window.UVP_POWER_REGISTRY.renderHub();
      }
      return null;
    case 'codex': return renderCodex();
    case 'banco': return renderBanco();
    case 'local': return renderLocalV2();
    case 'mecanicas': return renderMecanicas();
    case 'dossie': return renderDossie();
    case 'mesa': return renderMesa();
    default: return null;
  }
}
function renderAll(forceAll = false) {
  hydrateAllProfiles();
  const allTabs = ['jogar','missoes','mundo','tripulacao','poderes','codex','banco','local','mecanicas','dossie','mesa'];
  if (forceAll || (typeof window !== 'undefined' && window.UVP_RENDER_FORCE === true)) {
    allTabs.forEach(t => {
      _uvpRenderTabById(t);
      _uvpDirtyTabs.delete(t);
    });
  } else {
    allTabs.forEach(t => _uvpDirtyTabs.add(t));
    const active = _uvpGetActiveTab();
    _uvpRenderTabById(active);
    _uvpDirtyTabs.delete(active);
  }
  if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function') {
    window.UVP_ARCH_CORE.syncPillarNav(_uvpGetActiveTab());
  }
  runAudit();
  if (window.lucide) lucide.createIcons();
}`;

const v4TabClick = `function _uvpActivateTab(tab) {
  const safeTab = String(tab || 'jogar');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === safeTab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== \`tab-\${safeTab}\`));
  if (typeof _uvpDirtyTabs !== 'undefined' && _uvpDirtyTabs.has(safeTab)) {
    _uvpRenderTabById(safeTab);
    _uvpDirtyTabs.delete(safeTab);
  }
  if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function') {
    window.UVP_ARCH_CORE.syncPillarNav(safeTab);
  }
  if (window.UVP_VISUAL_DIRECTOR_V3) window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  if (window.lucide) lucide.createIcons();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => _uvpActivateTab(btn.dataset.tab));
});

const _uvpBrandHome = document.getElementById('uvp-brand-home');
if (_uvpBrandHome) _uvpBrandHome.addEventListener('click', () => jumpToTab('jogar'));

document.querySelectorAll('.uvp-pillar-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const pillarId = btn.dataset.pillar;
    const targetTab = (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.getDefaultTabForPillar === 'function')
      ? window.UVP_ARCH_CORE.getDefaultTabForPillar(pillarId)
      : pillarId;
    jumpToTab(targetTab);
  });
});`;

const v4JumpToTab = `function jumpToTab(tabId) {
  const resolved = (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.resolveRoute === 'function')
    ? window.UVP_ARCH_CORE.resolveRoute(tabId).tab
    : tabId;
  if (typeof _uvpActivateTab === 'function') {
    _uvpActivateTab(resolved);
  } else {
    const btn = document.querySelector(\`.tab-btn[data-tab="\${resolved}"]\`);
    if (btn) btn.click();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}`;

const v4QualityMeta = `  const QUALITY_BADGE = Object.freeze({
    version: '4.0.0',
    engineVersion: '4.0.0',
    legacyBatchLabel: 'v4.0.0 · 7 Pilares · Contrato de Poderes',
    label: 'v4.0.0 · Arquitetura Modular (7 Pilares) & Atlas Editorial',
    suitesCount: 20
  });`;

const v4MesaPanel = `    } else if (ui.mesaTab === 'atualizacoes') {
      inner = '<div id="uvp-mesa-updates-host" class="space-y-3"></div>';
    } else if (ui.mesaTab === 'arquitetura') {
      inner = '<div id="uvp-mesa-arch-host" class="space-y-3"></div>';
    } else {
      inner = '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-3">' +
        '<div><strong class="text-slate-100">Simulação isolada de 100 cenas</strong><div class="uvp-hub-meta">Testa continuidade, travas e sistemas sem alterar o seu dia real nem o seu save.</div></div>' +
        '<button id="m-sim-100" class="uvp-hub-btn">Simular 100 cenas</button>' +
      '</div><div id="m-sim-out" class="text-xs text-slate-300 mt-2"></div>';
    }

    const box = document.createElement('div');
    box.id = 'uvp-hub-mesa-unified';
    box.className = 'card p-4 mb-4 space-y-3 text-xs';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-base font-bold text-amber-200">Mesa Mestre — Núcleo Operacional</h3><p class="uvp-hub-meta">6 módulos operacionais · separado do acervo enciclopédico</p></div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          [['tempo','Tempo e Momentos'],['verdade','Verdade do Autor'],['auditoria','Auditoria e Travas'],['testes','Simulação'],['arquitetura','Arquitetura'],['atualizacoes','Atualizações']].map(([kk, lbl]) => '<button data-mm-tab="' + kk + '" class="uvp-hub-btn whitespace-nowrap ' + (ui.mesaTab === kk ? 'active' : '') + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>' + inner;
    el.prepend(box);

    if (ui.mesaTab === 'atualizacoes' && window.UVP_UPDATE_SYSTEM && typeof window.UVP_UPDATE_SYSTEM.renderPanel === 'function') {
      window.UVP_UPDATE_SYSTEM.renderPanel(box.querySelector('#uvp-mesa-updates-host'), () => renderUnifiedMesa(el));
    }
    if (ui.mesaTab === 'arquitetura' && window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.renderArchitecturePanel === 'function') {
      window.UVP_ARCH_CORE.renderArchitecturePanel(box.querySelector('#uvp-mesa-arch-host'), () => renderUnifiedMesa(el));
    }`;

// ---------- NEW MODULES: UVP_POWER_REGISTRY + UVP_ARCH_CORE ----------
const v4ModulesPayload = `// === /UVP_UPDATE_SYSTEM ===

// === UVP_POWER_REGISTRY (DECOUPLED POWER SYSTEMS CONTRACT v1.0) ===
(function initUvpPowerRegistry() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_POWER_REGISTRY) return;

  const providers = new Map();
  const uiState = {
    activeProvider: 'overview',
    q: '',
    filterA: 'Todos',
    filterB: 'Todos',
    page: 1,
    perPage: 12
  };

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function norm(v) {
    return String(v == null ? '' : v)
      .normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();
  }

  function slugId(prefix, val, idx) {
    const clean = norm(val).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36);
    return prefix + '-' + (clean || idx);
  }

  /**
   * Registers an independent power system provider adhering to the integration contract.
   * Each provider retains its own native schema, validation rules, and metadata.
   */
  function registerProvider(spec) {
    if (!spec || typeof spec !== 'object' || !spec.id || !spec.label) {
      return { ok: false, error: 'Provedor inválido: id e label são obrigatórios.' };
    }
    if (typeof spec.getRecords !== 'function') {
      return { ok: false, error: 'Provedor precisa expor getRecords().' };
    }
    const frozen = {
      id: String(spec.id),
      label: String(spec.label),
      shortLabel: String(spec.shortLabel || spec.label),
      domainType: String(spec.domainType || 'independente'),
      energySource: String(spec.energySource || 'Própria'),
      schemaFields: Array.isArray(spec.schemaFields) ? spec.schemaFields.slice() : [],
      rulesSummary: String(spec.rulesSummary || ''),
      filterALabel: String(spec.filterALabel || 'Categoria'),
      filterBLabel: String(spec.filterBLabel || 'Classificação'),
      getFilterAOptions: typeof spec.getFilterAOptions === 'function' ? spec.getFilterAOptions : () => ['Todos'],
      getFilterBOptions: typeof spec.getFilterBOptions === 'function' ? spec.getFilterBOptions : () => ['Todos'],
      matchFilterA: typeof spec.matchFilterA === 'function' ? spec.matchFilterA : () => true,
      matchFilterB: typeof spec.matchFilterB === 'function' ? spec.matchFilterB : () => true,
      getRecords: spec.getRecords,
      toCombatAdapter: typeof spec.toCombatAdapter === 'function' ? spec.toCombatAdapter : (r) => ({
        providerId: spec.id,
        id: r.id || r.name,
        name: r.name,
        cost: r.cost || 'Conforme regras do sistema',
        limit: r.limit || 'Nenhuma limitação registrada',
        category: r.category || r.type || spec.label
      }),
      renderCard: typeof spec.renderCard === 'function' ? spec.renderCard : (r) => {
        const a = toCombatAdapterDefault(spec.id, r);
        return '<div class="uvp-pwr-card">' +
          '<div class="font-semibold text-slate-100">' + escHtml(a.name) + '</div>' +
          '<div class="uvp-pwr-meta">' + escHtml(a.category) + '</div>' +
          '<div class="text-xs text-slate-300">' + escHtml(r.desc || r.summary || '') + '</div>' +
        '</div>';
      },
      isBuiltIn: Boolean(spec.isBuiltIn)
    };
    providers.set(frozen.id, frozen);
    return { ok: true, id: frozen.id };
  }

  function toCombatAdapterDefault(providerId, r) {
    return {
      providerId,
      id: (r && (r.id || r.code || r.name)) || 'sem-id',
      name: (r && (r.name || r.title)) || 'Sem nome',
      cost: (r && r.cost) || 'Não especificado',
      limit: (r && r.limit) || 'Não especificado',
      category: (r && (r.category || r.type || r.system)) || providerId
    };
  }

  function unregisterProvider(id) {
    const p = providers.get(id);
    if (!p || p.isBuiltIn) return { ok: false, error: 'Provedores nativos protegidos contra remoção.' };
    providers.delete(id);
    return { ok: true };
  }

  function listProviders() {
    return Array.from(providers.values()).map(p => {
      const recs = p.getRecords() || [];
      return {
        id: p.id,
        label: p.label,
        shortLabel: p.shortLabel,
        domainType: p.domainType,
        energySource: p.energySource,
        schemaFields: p.schemaFields,
        rulesSummary: p.rulesSummary,
        count: recs.length,
        isBuiltIn: p.isBuiltIn
      };
    });
  }

  function getProvider(id) {
    return providers.get(id) || null;
  }

  function searchAll(rawQuery, limitPerProvider = 6) {
    const q = norm(rawQuery);
    if (!q) return [];
    const out = [];
    providers.forEach(p => {
      const recs = p.getRecords() || [];
      const hits = recs.filter(r => norm(JSON.stringify(r)).includes(q)).slice(0, limitPerProvider);
      hits.forEach(r => out.push(p.toCombatAdapter(r)));
    });
    return out;
  }

  function getRelationshipMatrix() {
    const exp = window.UVP_EXPANSAO_COLOSSAL || null;
    const expMatrix = (exp && exp.db && Array.isArray(exp.db.nullificationMatrix)) ? exp.db.nullificationMatrix : [];
    const expCols = (exp && exp.db && Array.isArray(exp.db.matrixCols)) ? exp.db.matrixCols : [];
    const legacy = (typeof POWER_INTERACTION_MATRIX !== 'undefined' && Array.isArray(POWER_INTERACTION_MATRIX)) ? POWER_INTERACTION_MATRIX : [];
    return { expCols, expMatrix, legacy };
  }

  // ---------- REGISTER 5 INDEPENDENT BUILT-IN PROVIDERS ----------
  registerProvider({
    id: 'fruits',
    label: 'Akuma no Mi (Frutas)',
    shortLabel: 'Frutas',
    domainType: 'Fonte de Poder Biológica/Mística',
    energySource: 'Física / Vigor (fraqueza: água do mar e Kairoseki)',
    schemaFields: ['name', 'type', 'tier', 'origin', 'owner', 'status', 'bmPrice', 'rarity'],
    rulesSummary: 'Uma fruta por usuário (salvo exceção canônica). Não pode ser adicionada manualmente sem evento/origem válida.',
    filterALabel: 'Tipo',
    filterBLabel: 'Origem',
    isBuiltIn: true,
    getRecords: () => (typeof FRUITS_CATALOG !== 'undefined' && Array.isArray(FRUITS_CATALOG)) ? FRUITS_CATALOG : [],
    getFilterAOptions: () => ['Todos', 'Paramecia', 'Logia', 'Zoan', 'Zoan Mítica', 'Zoan Ancestral'],
    getFilterBOptions: () => ['Todos', 'Canônica', 'Mítica', 'Original'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.type).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.origin).includes(norm(val)),
    toCombatAdapter: (r, idx = 0) => ({
      providerId: 'fruits',
      id: r.id || slugId('fruit', r.name, idx),
      name: r.name,
      category: r.type || 'Fruta',
      tier: r.tier || '?',
      cost: 'Vigor físico · perda permanente da natação',
      limit: 'Água do mar, Kairoseki e Haki do Armamento contra Logia',
      owner: r.owner || 'Sem usuário'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          '<span class="font-mono text-xs text-amber-300 shrink-0">' + escHtml(r.tier || '-') + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span>' + escHtml(r.type || 'Tipo indefinido') + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.origin || 'Origem') + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.status || 'Status') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 space-y-1 pt-1 border-t border-slate-800/70">' +
          '<div><span class="text-slate-400">Portador:</span> ' + escHtml(r.owner || 'Livre') + '</div>' +
          '<div><span class="text-slate-400">Raridade:</span> ' + escHtml(r.rarity || 'Padrão') + '</div>' +
          (r.bmPrice ? '<div class="font-mono text-[11px] text-amber-200/90">Mercado negro: ' + Number(r.bmPrice).toLocaleString('pt-BR') + ' B</div>' : '') +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'jutsus',
    label: 'Jutsus (Ninjutsu / Taijutsu / Genjutsu)',
    shortLabel: 'Jutsus',
    domainType: 'Técnica de Chakra',
    energySource: 'Chakra (físico + espiritual)',
    schemaFields: ['id', 'name', 'category', 'rank', 'nature', 'origin', 'cost', 'limit', 'desc'],
    rulesSummary: 'Ranks S/SS/A/B/C/D/E exigem domínio de natureza e reserva compatível de Chakra; selos e limitações preservados.',
    filterALabel: 'Categoria',
    filterBLabel: 'Rank',
    isBuiltIn: true,
    getRecords: () => (typeof JUTSUS_CATALOG_3000 !== 'undefined' && Array.isArray(JUTSUS_CATALOG_3000)) ? JUTSUS_CATALOG_3000 : [],
    getFilterAOptions: () => ['Todos', 'Ninjutsu', 'Taijutsu', 'Genjutsu', 'Fuinjutsu', 'Senjutsu', 'Kinjutsu', 'Shinjutsu', 'Kenjutsu'],
    getFilterBOptions: () => ['Todos', 'SS', 'S', 'A', 'B', 'C', 'D', 'E'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.category).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || String(r.rank || '').toUpperCase() === val.toUpperCase(),
    toCombatAdapter: (r) => ({
      providerId: 'jutsus',
      id: r.id,
      name: r.name,
      category: r.category + ' (' + r.nature + ')',
      tier: r.rank,
      cost: r.cost || 'Chakra variável',
      limit: r.limit || 'Requer domínio de selos/natureza'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          '<span class="font-mono text-xs text-sky-300 shrink-0">Rank ' + escHtml(r.rank || '-') + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.category) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.nature || 'Neutra') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'jujutsu',
    label: 'Jujutsu (Energia Amaldiçoada)',
    shortLabel: 'Jujutsu',
    domainType: 'Feitiçaria & Domínios',
    energySource: 'Energia Amaldiçoada (negativa / reversa)',
    schemaFields: ['id', 'name', 'category', 'grade', 'origin', 'sureHit', 'cost', 'limit', 'desc'],
    rulesSummary: 'Técnicas Inatas, Barreiras, Expansões de Domínio (acerto garantido) e Votos Vinculativos com contrapeso real.',
    filterALabel: 'Categoria',
    filterBLabel: 'Grau',
    isBuiltIn: true,
    getRecords: () => (typeof JUJUTSU_CATALOG !== 'undefined' && Array.isArray(JUJUTSU_CATALOG)) ? JUJUTSU_CATALOG : [],
    getFilterAOptions: () => ['Todos', 'Técnica Inata', 'Expansão de Domínio', 'Barreira', 'Energia Reversa', 'Shikigami', 'Voto Vinculativo'],
    getFilterBOptions: () => ['Todos', 'Grau Especial', 'Grau 1', 'Semi-Grau 1', 'Grau 2', 'Grau 3', 'Grau 4'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.category).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.grade).includes(norm(val)),
    toCombatAdapter: (r) => ({
      providerId: 'jujutsu',
      id: r.id,
      name: r.name,
      category: r.category,
      tier: r.grade,
      cost: r.cost || 'Energia Amaldiçoada',
      limit: r.limit || 'Contrapedida via Domínio Simples ou Amplificação'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          '<span class="font-mono text-xs text-amber-300 shrink-0">' + escHtml(r.grade || '-') + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.category) + '</span><span aria-hidden="true">·</span>' +
          '<span>Acerto garantido: ' + escHtml(r.sureHit || 'Não') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Contrapeso:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'universal_powers',
    label: 'Poderes Universais (Haki, Nen, Ki, Respiração)',
    shortLabel: 'Universais',
    domainType: 'Disciplinas de Vontade & Corpo',
    energySource: 'Vontade / Aura / Vitalidade',
    schemaFields: ['id', 'system', 'sub', 'stage', 'rank', 'cost', 'limit', 'desc'],
    rulesSummary: 'Estágios progressivos independentes de Akuma no Mi, funcionam como ponte tática e contrapeso universal.',
    filterALabel: 'Sistema',
    filterBLabel: 'Rank',
    isBuiltIn: true,
    getRecords: () => (typeof UNIVERSAL_POWERS_4 !== 'undefined' && Array.isArray(UNIVERSAL_POWERS_4)) ? UNIVERSAL_POWERS_4 : [],
    getFilterAOptions: () => ['Todos', 'Haki', 'Nen', 'Ki', 'Respiração'],
    getFilterBOptions: () => ['Todos', 'Básico', 'Intermediário', 'Avançado', 'Mestre'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.system).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.rank).includes(norm(val)),
    toCombatAdapter: (r) => ({
      providerId: 'universal_powers',
      id: r.id,
      name: r.stage || (r.system + ' — ' + r.sub),
      category: r.system + ' · ' + r.sub,
      tier: r.rank,
      cost: r.cost || 'Foco/Fôlego',
      limit: r.limit || 'Exige treino contínuo'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.stage || r.sub) + '</div>' +
          '<span class="font-mono text-xs text-emerald-300 shrink-0">' + escHtml(r.rank || '-') + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.system) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.sub) + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'techniques_styles',
    label: 'Técnicas, Passivas & Motor de Combate',
    shortLabel: 'Técnicas & Passivas',
    domainType: 'Execução Tática & Regras de Resolução',
    energySource: 'Multisistema (conforme origem)',
    schemaFields: ['id', 'kind', 'name', 'group', 'cost', 'limit', 'desc'],
    rulesSummary: 'Separa passivas (efeito contínuo), técnicas ativas (ação tática) e regras do motor de combate (50 módulos).',
    filterALabel: 'Natureza',
    filterBLabel: 'Grupo',
    isBuiltIn: true,
    getRecords: () => {
      const exp = window.UVP_EXPANSAO_COLOSSAL || null;
      const db = (exp && exp.db) ? exp.db : {};
      const out = [];
      (db.techniques || []).forEach((t, i) => out.push(Object.assign({ id: t.id || ('TEC-' + (i + 1)), kind: 'Técnica Ativa', group: t.system || t.type || 'Combate' }, t)));
      (db.passives || []).forEach((p, i) => out.push(Object.assign({ id: p.id || ('PAS-' + (i + 1)), kind: 'Passiva', group: p.system || p.category || 'Atributo' }, p)));
      (db.powerSystems || []).forEach((s, i) => out.push(Object.assign({ id: s.id || ('SYS-' + (i + 1)), kind: 'Sistema', group: s.origin || 'Base', desc: s.summary || s.desc || '' }, s)));
      ((typeof POWER_ENGINE_50 !== 'undefined' && Array.isArray(POWER_ENGINE_50)) ? POWER_ENGINE_50 : []).forEach(e => {
        out.push({ id: 'PE-' + String(e.id).padStart(2, '0'), kind: 'Motor de Combate', name: e.name, group: e.group || 'Resolução', desc: e.desc || '', cost: 'Automático na cena', limit: 'Submetido às 76 travas' });
      });
      return out;
    },
    getFilterAOptions: () => ['Todos', 'Técnica Ativa', 'Passiva', 'Sistema', 'Motor de Combate'],
    getFilterBOptions: () => ['Todos'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.kind) === norm(val),
    matchFilterB: () => true,
    toCombatAdapter: (r) => ({
      providerId: 'techniques_styles',
      id: r.id,
      name: r.name,
      category: r.kind + ' · ' + (r.group || ''),
      tier: r.rank || r.tier || 'Padrão',
      cost: r.cost || 'Conforme técnica',
      limit: r.limit || 'Conforme pré-requisito'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name || r.id) + '</div>' +
          '<span class="text-[11px] text-amber-300 shrink-0">' + escHtml(r.kind) + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.group || 'Geral') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || r.effect || r.summary || '') + '</div>' +
        (r.cost || r.limit ? '<div class="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800/70 space-y-1">' +
          (r.cost ? '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost) + '</div>' : '') +
          (r.limit ? '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit) + '</div>' : '') +
        '</div>' : '') +
      '</div>'
  });

  function renderOverviewHtml(list) {
    const totalRecords = list.reduce((sum, p) => sum + p.count, 0);
    const matrix = getRelationshipMatrix();
    const matrixRows = matrix.expMatrix.map(row => {
      if (Array.isArray(row)) {
        return '<tr>' + row.map(cell => '<td>' + escHtml(cell) + '</td>').join('') + '</tr>';
      }
      const sysName = row.system || row.name || row.from || '-';
      const detail = row.vs || row.summary || row.effect || row.rule || JSON.stringify(row);
      return '<tr><td class="font-semibold text-amber-200 whitespace-nowrap">' + escHtml(sysName) + '</td><td>' + escHtml(detail) + '</td></tr>';
    }).join('');
    const legacyRows = matrix.legacy.map(m =>
      '<tr><td class="font-semibold text-slate-100 whitespace-nowrap">' + escHtml(m.a || m.pair || m.from || '-') + '</td>' +
      '<td class="text-sky-300 whitespace-nowrap">' + escHtml(m.b || m.vs || m.to || '') + '</td>' +
      '<td class="text-slate-300">' + escHtml(m.rule || m.effect || m.desc || '') + '</td></tr>'
    ).join('');

    return '' +
      '<div class="uvp-pwr-kpi-strip">' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Sistemas Independentes</div><div class="uvp-pwr-kpi-value">' + list.length + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Registros Totais</div><div class="uvp-pwr-kpi-value">' + totalRecords.toLocaleString('pt-BR') + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Regras de Anulação</div><div class="uvp-pwr-kpi-value">' + (matrix.expMatrix.length + matrix.legacy.length) + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Contrato Plugável</div><div class="uvp-pwr-kpi-value text-emerald-400">Ativo</div></div>' +
      '</div>' +
      '<div class="space-y-2">' +
        '<h3 class="font-display text-base font-bold text-slate-100">Bancos Independentes Registrados</h3>' +
        '<p class="text-xs text-slate-400">Cada sistema preserva seus próprios campos, custos e limitações. Combate, Fichas e Mesa Mestre consomem os dados através do adaptador comum, pronto para receber novos sistemas sem desmontar o aplicativo.</p>' +
        '<div class="uvp-pwr-grid">' +
          list.map(p =>
            '<button type="button" data-pwr-open="' + escHtml(p.id) + '" class="uvp-pwr-card text-left hover:border-amber-400/50 transition-colors cursor-pointer">' +
              '<div class="flex items-baseline justify-between gap-2">' +
                '<span class="font-semibold text-slate-100">' + escHtml(p.label) + '</span>' +
                '<span class="font-mono text-sm text-amber-300 tabular-nums">' + p.count.toLocaleString('pt-BR') + '</span>' +
              '</div>' +
              '<div class="uvp-pwr-meta">' + escHtml(p.domainType) + '</div>' +
              '<div class="text-xs text-slate-300">' + escHtml(p.rulesSummary) + '</div>' +
              '<div class="text-[11px] text-slate-400 pt-1 border-t border-slate-800/70">Energia: ' + escHtml(p.energySource) + ' · Campos: <span class="font-mono">' + p.schemaFields.length + '</span></div>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<div class="uvp-pwr-card space-y-2 overflow-x-auto">' +
        '<h3 class="font-display text-base font-bold text-slate-100">Matriz de Relações, Anulações e Contrapesos</h3>' +
        '<p class="text-xs text-slate-400">Preserva integralmente as regras estabelecidas entre sistemas (nenhuma relação inventada).</p>' +
        (legacyRows ? '<table class="uvp-pwr-table"><thead><tr><th>Sistema A</th><th>Sistema B / Contrapeso</th><th>Regra de Interação</th></tr></thead><tbody>' + legacyRows + '</tbody></table>' : '') +
        (matrixRows ? '<div class="pt-3 border-t border-slate-800/70"><table class="uvp-pwr-table"><thead><tr>' + (matrix.expCols.length ? matrix.expCols.map(c => '<th>' + escHtml(c) + '</th>').join('') : '<th>Sistema</th><th>Regra / Anulação</th>') + '</tr></thead><tbody>' + matrixRows + '</tbody></table></div>' : '') +
      '</div>';
  }

  function renderHub(targetEl) {
    const el = targetEl || (typeof document !== 'undefined' ? document.getElementById('tab-poderes') : null);
    if (!el) return;
    const list = listProviders();
    const curProv = uiState.activeProvider === 'overview' ? null : getProvider(uiState.activeProvider);

    let bodyHtml = '';
    if (!curProv) {
      bodyHtml = renderOverviewHtml(list);
    } else {
      const all = curProv.getRecords() || [];
      const q = norm(uiState.q);
      const filtered = all.filter(r => {
        if (!curProv.matchFilterA(r, uiState.filterA)) return false;
        if (!curProv.matchFilterB(r, uiState.filterB)) return false;
        if (q && !norm(JSON.stringify(r)).includes(q)) return false;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / uiState.perPage));
      if (uiState.page > totalPages) uiState.page = totalPages;
      const start = (uiState.page - 1) * uiState.perPage;
      const pageItems = filtered.slice(start, start + uiState.perPage);
      const optsA = curProv.getFilterAOptions();
      const optsB = curProv.getFilterBOptions();

      bodyHtml = '' +
        '<div class="uvp-pwr-card space-y-3">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div class="space-y-1">' +
              '<h3 class="font-display text-lg font-bold text-amber-200">' + escHtml(curProv.label) + '</h3>' +
              '<div class="uvp-pwr-meta">' +
                '<span>' + escHtml(curProv.domainType) + '</span><span aria-hidden="true">·</span>' +
                '<span>Energia: ' + escHtml(curProv.energySource) + '</span><span aria-hidden="true">·</span>' +
                '<span class="font-mono tabular-nums">' + filtered.length.toLocaleString('pt-BR') + ' / ' + all.length.toLocaleString('pt-BR') + ' registros</span>' +
              '</div>' +
              '<p class="text-xs text-slate-300">' + escHtml(curProv.rulesSummary) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70">' +
            '<input id="pwr-search" type="text" value="' + escHtml(uiState.q) + '" placeholder="Filtrar por nome, custo, limite, efeito..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500">' +
            (optsA.length > 1 ? '<select id="pwr-filter-a" aria-label="' + escHtml(curProv.filterALabel) + '" class="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">' + optsA.map(o => '<option value="' + escHtml(o) + '"' + (uiState.filterA === o ? ' selected' : '') + '>' + escHtml(curProv.filterALabel) + ': ' + escHtml(o) + '</option>').join('') + '</select>' : '') +
            (optsB.length > 1 ? '<select id="pwr-filter-b" aria-label="' + escHtml(curProv.filterBLabel) + '" class="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">' + optsB.map(o => '<option value="' + escHtml(o) + '"' + (uiState.filterB === o ? ' selected' : '') + '>' + escHtml(curProv.filterBLabel) + ': ' + escHtml(o) + '</option>').join('') + '</select>' : '') +
            '<button type="button" id="pwr-clear" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700">Limpar filtros</button>' +
          '</div>' +
        '</div>' +
        (pageItems.length
          ? '<div class="uvp-pwr-grid">' + pageItems.map(r => curProv.renderCard(r)).join('') + '</div>'
          : '<div class="uvp-pwr-empty space-y-2"><div class="text-slate-200 font-semibold">Nenhum registro encontrado</div><div class="text-xs">Tente ajustar a busca ou limpar os filtros ativos.</div></div>') +
        '<div class="flex items-center justify-between gap-2 text-xs text-slate-400 pt-1">' +
          '<span class="font-mono tabular-nums">Página ' + uiState.page + ' de ' + totalPages + '</span>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" id="pwr-prev" class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40"' + (uiState.page <= 1 ? ' disabled' : '') + '>Anterior</button>' +
            '<button type="button" id="pwr-next" class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40"' + (uiState.page >= totalPages ? ' disabled' : '') + '>Próxima</button>' +
          '</div>' +
        '</div>';
    }

    el.innerHTML = '' +
      '<div class="uvp-pwr-shell">' +
        '<div class="uvp-pwr-header">' +
          '<div>' +
            '<h2 class="font-display text-2xl font-bold text-amber-200">Sistemas de Poder</h2>' +
            '<p class="text-xs text-slate-400 mt-1">Bancos independentes conectados por contrato único ao combate, às fichas e à Mesa Mestre.</p>' +
          '</div>' +
          '<div class="uvp-pwr-tabs" role="tablist">' +
            '<button type="button" data-pwr-tab="overview" class="uvp-pwr-tab' + (uiState.activeProvider === 'overview' ? ' active' : '') + '">Visão Geral</button>' +
            list.map(p => '<button type="button" data-pwr-tab="' + escHtml(p.id) + '" class="uvp-pwr-tab' + (uiState.activeProvider === p.id ? ' active' : '') + '">' + escHtml(p.shortLabel) + ' <span class="font-mono opacity-75">(' + p.count + ')</span></button>').join('') +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';

    el.querySelectorAll('[data-pwr-tab],[data-pwr-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        uiState.activeProvider = btn.getAttribute('data-pwr-tab') || btn.getAttribute('data-pwr-open');
        uiState.q = '';
        uiState.filterA = 'Todos';
        uiState.filterB = 'Todos';
        uiState.page = 1;
        renderHub(el);
      });
    });
    const s = el.querySelector('#pwr-search');
    if (s) s.addEventListener('input', () => { uiState.q = s.value; uiState.page = 1; renderHub(el); });
    const fa = el.querySelector('#pwr-filter-a');
    if (fa) fa.addEventListener('change', () => { uiState.filterA = fa.value; uiState.page = 1; renderHub(el); });
    const fb = el.querySelector('#pwr-filter-b');
    if (fb) fb.addEventListener('change', () => { uiState.filterB = fb.value; uiState.page = 1; renderHub(el); });
    const clr = el.querySelector('#pwr-clear');
    if (clr) clr.addEventListener('click', () => { uiState.q = ''; uiState.filterA = 'Todos'; uiState.filterB = 'Todos'; uiState.page = 1; renderHub(el); });
    const prev = el.querySelector('#pwr-prev');
    if (prev) prev.addEventListener('click', () => { if (uiState.page > 1) { uiState.page--; renderHub(el); } });
    const next = el.querySelector('#pwr-next');
    if (next) next.addEventListener('click', () => { uiState.page++; renderHub(el); });
  }

  window.UVP_POWER_REGISTRY = Object.freeze({
    version: '1.0.0',
    registerProvider,
    unregisterProvider,
    listProviders,
    getProvider,
    searchAll,
    getRelationshipMatrix,
    renderHub
  });
})();
// === /UVP_POWER_REGISTRY ===

// === UVP_ARCH_CORE (5-LAYER MODULAR ARCHITECTURE · 7 PILLARS · CONSISTENCY ENGINE) ===
(function initUvpArchCore() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_ARCH_CORE) return;

  const PILLARS = Object.freeze([
    {
      id: 'jogar',
      label: 'Jogar',
      desc: 'Sessão ativa, narrativa e local atual',
      defaultTab: 'jogar',
      subtabs: [
        { tab: 'jogar', label: 'Cena e Diálogo' },
        { tab: 'local', label: 'Local Atual' }
      ]
    },
    {
      id: 'campanha',
      label: 'Campanha',
      desc: 'Missões, contratos e progressão',
      defaultTab: 'missoes',
      subtabs: [
        { tab: 'missoes', label: 'Missões e Contratos' }
      ]
    },
    {
      id: 'mundo',
      label: 'Mundo',
      desc: 'Atlas, 2.200 ilhas, rotas e facções vivas',
      defaultTab: 'mundo',
      subtabs: [
        { tab: 'mundo', label: 'Atlas, Ilhas e Facções' }
      ]
    },
    {
      id: 'tripulacao',
      label: 'Tripulação',
      desc: 'Capitão, equipe, vozes e navio Lavender',
      defaultTab: 'tripulacao',
      subtabs: [
        { tab: 'tripulacao', label: 'Fichas, Vozes e Navio' }
      ]
    },
    {
      id: 'poderes',
      label: 'Poderes',
      desc: 'Bancos independentes ligados por contrato',
      defaultTab: 'poderes',
      subtabs: [
        { tab: 'poderes', label: 'Sistemas & Matriz de Relações' }
      ]
    },
    {
      id: 'enciclopedia',
      label: 'Enciclopédia',
      desc: 'Acervo unificado, dossiês, vozes e regras',
      defaultTab: 'codex',
      subtabs: [
        { tab: 'codex', label: 'Códex e Relíquias' },
        { tab: 'dossie', label: 'Dossiês e NPCs' },
        { tab: 'banco', label: 'Banco e Vozes PT-BR' },
        { tab: 'mecanicas', label: 'Regras e Mecânicas' }
      ]
    },
    {
      id: 'mesa',
      label: 'Mesa Mestre',
      desc: 'Núcleo operacional e administração',
      defaultTab: 'mesa',
      subtabs: [
        { tab: 'mesa', label: 'Console Operacional' }
      ]
    }
  ]);

  // Backward-compatible route map for all 10 legacy tab IDs + new poderes tab
  const TAB_TO_PILLAR = Object.freeze({
    jogar: 'jogar',
    local: 'jogar',
    missoes: 'campanha',
    mundo: 'mundo',
    tripulacao: 'tripulacao',
    poderes: 'poderes',
    codex: 'enciclopedia',
    dossie: 'enciclopedia',
    banco: 'enciclopedia',
    mecanicas: 'enciclopedia',
    mesa: 'mesa'
  });

  const LAYERS = Object.freeze([
    { id: 'regras', label: 'Regras e Integridade', desc: '76 travas canônicas, idades travadas, exclusões EXCL-001..005 e validadores.' },
    { id: 'dados', label: 'Dados Permanentes', desc: 'Catálogos imutáveis independentes (Ilhas, Itens, Personagens, Vozes e Poderes).' },
    { id: 'estado', label: 'Estado Vivo', desc: 'Campanha, sessão, recursos do Lavender, relações e histórico encadeado.' },
    { id: 'interface', label: 'Interface Modular', desc: '7 pilares claros, subabas contextuais e tema Atlas Náutico Editorial.' },
    { id: 'ia', label: 'Consulta e Áudio Seguro', desc: 'Busca anti-spoiler, motor local de vozes PT-BR (/api/tts) e ganchos narrativos.' }
  ]);

  const STATE_DOMAINS = Object.freeze({
    permanent: ['ALL_ISLANDS', 'ITEMS_5000', 'CHARACTERS_2000', 'FRUITS_CATALOG', 'JUTSUS_CATALOG_3000', 'JUJUTSU_CATALOG', 'UNIVERSAL_POWERS_4', 'VOICE_LIBRARY_PTBR'],
    currentWorld: ['worldDay', 'worldEvents', 'weather', 'currentIsland', 'seaEconomy'],
    campaign: ['missions', 'crew', 'npcs', 'debts', 'shipInventory', 'supernovaCrews', 'otherCrews'],
    session: ['meta', 'activeScene', 'pendingChoices', 'voiceAssignments'],
    history: ['ledger', 'journal', 'sceneArchive', 'newspapers', 'voiceRecastLog'],
    gmInterventions: ['locks', 'timeControl', 'appConfig', 'authorTruth']
  });

  function resolveRoute(tabId) {
    const key = String(tabId || 'jogar').trim().toLowerCase();
    if (TAB_TO_PILLAR[key]) {
      return { tab: key, pillar: TAB_TO_PILLAR[key], isLegacyAlias: key !== TAB_TO_PILLAR[key] };
    }
    const asPillar = PILLARS.find(p => p.id === key);
    if (asPillar) {
      return { tab: asPillar.defaultTab, pillar: asPillar.id, isLegacyAlias: false };
    }
    return { tab: 'jogar', pillar: 'jogar', isLegacyAlias: false };
  }

  function getDefaultTabForPillar(pillarId) {
    const p = PILLARS.find(x => x.id === pillarId);
    return p ? p.defaultTab : 'jogar';
  }

  function syncPillarNav(activeTabId) {
    if (typeof document === 'undefined') return;
    const route = resolveRoute(activeTabId);
    document.querySelectorAll('.uvp-pillar-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pillar === route.pillar);
    });
    const subWrap = document.getElementById('uvp-pillar-subnav-wrap');
    const subHost = document.getElementById('uvp-pillar-subnav');
    const pillar = PILLARS.find(p => p.id === route.pillar);
    if (subHost && pillar) {
      subHost.innerHTML = pillar.subtabs.map(st =>
        '<button type="button" data-subnav-tab="' + st.tab + '" role="tab" aria-selected="' + (st.tab === route.tab) + '" class="uvp-subnav-btn' + (st.tab === route.tab ? ' active' : '') + '">' + st.label + '</button>'
      ).join('');
      subHost.querySelectorAll('[data-subnav-tab]').forEach(b => {
        b.addEventListener('click', () => {
          if (typeof jumpToTab === 'function') jumpToTab(b.getAttribute('data-subnav-tab'));
        });
      });
    }
    if (subWrap) subWrap.classList.remove('hidden');
  }

  function runConsistencyAudit() {
    const issues = [];
    const checks = [];
    const checkUnique = (name, arr, keyFn) => {
      if (!Array.isArray(arr)) { checks.push({ name, ok: false, detail: 'Ausente' }); issues.push(name + ': ausente'); return; }
      const seen = new Set();
      let dups = 0;
      let missing = 0;
      for (const item of arr) {
        const k = keyFn(item);
        if (k == null || String(k).trim() === '') { missing++; continue; }
        if (seen.has(k)) dups++;
        else seen.add(k);
      }
      const ok = dups === 0 && missing === 0;
      checks.push({ name, ok, total: arr.length, unique: seen.size, dups, missing });
      if (!ok) issues.push(name + ': ' + dups + ' duplicados, ' + missing + ' sem ID');
    };

    checkUnique('Ilhas (2.200)', typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : null, x => x && x.code);
    checkUnique('Itens (5.000)', typeof ITEMS_5000 !== 'undefined' ? ITEMS_5000 : null, x => x && x.id);
    checkUnique('Personagens (2.000)', typeof CHARACTERS_2000 !== 'undefined' ? CHARACTERS_2000 : null, x => x && x.id);
    checkUnique('Frutas', typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : null, x => x && x.name);
    checkUnique('Jutsus', typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : null, x => x && x.id);
    checkUnique('Jujutsu', typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : null, x => x && x.id);
    checkUnique('Vozes PT-BR', typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR : null, x => x && x.id);

    // Check locks & agesLocked
    const locksCount = (typeof state !== 'undefined' && state && state.locks) ? Object.keys(state.locks).length : 0;
    const locksOk = locksCount === 76;
    checks.push({ name: 'Travas Canônicas', ok: locksOk, total: locksCount, expected: 76 });
    if (!locksOk) issues.push('Travas canônicas: ' + locksCount + ' != 76');

    // Check voice assignments uniqueness (no duplicated character owner, no orphaned voice ID)
    const vSet = new Set(((typeof VOICE_LIBRARY_PTBR !== 'undefined' && Array.isArray(VOICE_LIBRARY_PTBR)) ? VOICE_LIBRARY_PTBR : []).map(v => v.id));
    const va = (typeof state !== 'undefined' && state && state.voiceAssignments) ? state.voiceAssignments : {};
    const orphanVoices = Object.keys(va).filter(vid => !vSet.has(vid));
    const ownerList = Object.values(va);
    const dupOwners = ownerList.length - new Set(ownerList).size;
    checks.push({ name: 'Vínculos de Voz', ok: orphanVoices.length === 0 && dupOwners === 0, assigned: ownerList.length, orphans: orphanVoices.length, dupOwners });
    if (orphanVoices.length > 0) issues.push('Vozes órfãs em state.voiceAssignments: ' + orphanVoices.length);
    if (dupOwners > 0) issues.push('Personagens com vozes duplicadas: ' + dupOwners);

    // Check Power Registry providers
    const provs = (window.UVP_POWER_REGISTRY && typeof window.UVP_POWER_REGISTRY.listProviders === 'function')
      ? window.UVP_POWER_REGISTRY.listProviders()
      : [];
    const provOk = provs.length >= 5;
    checks.push({ name: 'Contrato de Poderes', ok: provOk, providers: provs.length });
    if (!provOk) issues.push('Menos de 5 provedores registrados em UVP_POWER_REGISTRY');

    return {
      ok: issues.length === 0,
      checkedAt: new Date().toISOString(),
      layersCount: LAYERS.length,
      pillarsCount: PILLARS.length,
      providersCount: provs.length,
      checks,
      issues
    };
  }

  function renderArchitecturePanel(hostEl) {
    if (!hostEl) return;
    const audit = runConsistencyAudit();
    const provs = window.UVP_POWER_REGISTRY ? window.UVP_POWER_REGISTRY.listProviders() : [];
    const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    hostEl.innerHTML = '' +
      '<div class="space-y-4">' +
        '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-3">' +
          '<div>' +
            '<div class="font-semibold text-slate-100">Arquitetura v4.0.0 — ' + (audit.ok ? 'Integridade confirmada' : audit.issues.length + ' alerta(s)') + '</div>' +
            '<div class="uvp-hub-meta">5 camadas · 7 pilares · ' + provs.length + ' provedores de poder · ' + audit.checks.filter(c => c.ok).length + '/' + audit.checks.length + ' verificações aprovadas</div>' +
          '</div>' +
          '<button type="button" id="arch-run-audit" class="uvp-hub-btn active">Reexecutar auditoria</button>' +
        '</div>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
          LAYERS.map((l, i) =>
            '<div class="uvp-hub-card space-y-1">' +
              '<div class="font-semibold text-amber-200">' + (i + 1) + '. ' + esc(l.label) + '</div>' +
              '<div class="text-[11px] text-slate-300">' + esc(l.desc) + '</div>' +
            '</div>'
          ).join('') +
        '</div>' +
        '<div class="uvp-hub-card overflow-x-auto">' +
          '<div class="font-semibold text-slate-100 mb-2">Auditoria de Consistência (IDs, Travas e Contratos)</div>' +
          '<table class="uvp-pwr-table"><thead><tr><th>Verificação</th><th>Status</th><th>Detalhes</th></tr></thead><tbody>' +
            audit.checks.map(c =>
              '<tr><td class="font-medium">' + esc(c.name) + '</td>' +
              '<td class="' + (c.ok ? 'text-emerald-400' : 'text-rose-400') + ' font-mono">' + (c.ok ? 'OK' : 'FALHA') + '</td>' +
              '<td class="font-mono text-[11px] text-slate-400">' + esc(JSON.stringify(c).replace(/[{}"]/g, '').replace(/,/g, ' · ')) + '</td></tr>'
            ).join('') +
          '</tbody></table>' +
        '</div>' +
        '<div class="uvp-hub-card space-y-2">' +
          '<div class="font-semibold text-slate-100">Separação de Domínios do Estado</div>' +
          '<div class="grid sm:grid-cols-2 gap-2 text-[11px]">' +
            Object.entries(STATE_DOMAINS).map(([k, keys]) =>
              '<div class="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">' +
                '<div class="font-semibold text-slate-200">' + esc(k) + '</div>' +
                '<div class="font-mono text-slate-400 mt-0.5">' + esc(keys.join(', ')) + '</div>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';
    const btn = hostEl.querySelector('#arch-run-audit');
    if (btn) btn.addEventListener('click', () => renderArchitecturePanel(hostEl));
  }

  // Initial sync on load if DOM ready
  if (typeof document !== 'undefined') {
    setTimeout(() => syncPillarNav(typeof _uvpGetActiveTab === 'function' ? _uvpGetActiveTab() : 'jogar'), 0);
  }

  window.UVP_ARCH_CORE = Object.freeze({
    version: '4.0.0',
    pillars: PILLARS,
    tabToPillar: TAB_TO_PILLAR,
    layers: LAYERS,
    stateDomains: STATE_DOMAINS,
    resolveRoute,
    getDefaultTabForPillar,
    syncPillarNav,
    runConsistencyAudit,
    renderArchitecturePanel
  });
})();
// === /UVP_ARCH_CORE ===

</script>`;

// ---------- BUILD PACKAGE ----------
const ops = [
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorHeadEnd, replace: v4HeadFonts },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorCssClose, replace: v4DesignCss },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorHeaderAndNav, replace: v4HeaderAndNav },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorMainEnd, replace: v4MainEnd },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorFooter, replace: v4Footer },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorRenderRouter, replace: v4RenderRouter },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorTabClick, replace: v4TabClick },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorJumpToTab, replace: v4JumpToTab },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorQualityMeta, replace: v4QualityMeta },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorMesaPanel, replace: v4MesaPanel },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorEndOfFile, replace: v4ModulesPayload },
];

const pkg = {
  id: 'PKG-ARCH-400',
  name: 'Reestruturação Arquitetural Integral (7 Pilares · Contrato de Poderes · Atlas Editorial)',
  version: '4.0.0',
  date: '2026-12-18',
  description: 'Consolida a navegação em 7 pilares com subabas contextuais e compatibilidade total com as 10 rotas legadas, cria UVP_POWER_REGISTRY desacoplado com 5 provedores independentes e matriz de relações, adiciona UVP_ARCH_CORE em 5 camadas com auditoria de consistência e aplica redesign visual Atlas Náutico Editorial Sombrio.',
  origin: 'Missão do Usuário — Auditoria, Reestruturação e Organização Arquitetural Integral',
  kind: 'feature-update',
  minCompatibleVersion: '3.2.0',
  targetVersion: '4.0.0',
  dependencies: ['PKG-VOICES-320'],
  affectedComponents: [
    'UVP_ARCH_CORE',
    'UVP_POWER_REGISTRY',
    'main-nav',
    'uvp-pillar-subnav',
    'tab-poderes',
    'renderUnifiedMesa',
    'renderAll',
    'jumpToTab',
    'UVP_QUALITY_META',
  ],
  filesAdded: [],
  filesModified: ['public/game.html'],
  filesRemoved: [],
  migrations: [
    {
      id: 'MIG-ARCH-400-001',
      op: 'set-meta-defaults',
      reversible: true,
      idempotent: true,
      defaults: {
        archVersion: '4.0.0',
        pillarsCount: 7,
        powerContractVersion: '1.0.0',
      },
    },
  ],
  infrastructureReqs: ['update-engine.mjs', 'server.ts:/api/tts'],
  requiredPermissions: ['read', 'write', 'update', 'migrate', 'run_tests', 'rollback'],
  installInstructions: 'Staging isolado -> validação segurança/exclusões -> restore point separado -> aplicação atômica -> health --deep + suíte CP6 + auditoria de consistência.',
  requiredTests: [
    'seven-pillars-navigation-and-legacy-aliases',
    'power-registry-5-independent-providers',
    'consistency-audit-zero-dups-zero-orphans',
    'zero-regression-76-locks-and-1054-voices',
  ],
  approvalCriteria: [
    '0 erros de runtime em bootGameInIsolatedVm',
    '76/76 travas canônicas preservadas',
    '5 provedores independentes de poder e 0 violações EXCL-*',
  ],
  rollbackSupported: true,
  payload: {
    fileOps: ops,
  },
};

const bodyStr = canonicalPackageBody(pkg);
const integrityHash = sha256(bodyStr);
const tokenHash = crypto.createHash('sha256').update(`uvp-arch-400-authority:${integrityHash}`).digest('hex').slice(0, 16);

const signedPkg = {
  ...pkg,
  integrityHash,
  signature: {
    signer: 'uvp-arch-400-authority',
    tokenHash,
  },
};

const outDir = path.join(rootDir, 'updates', 'packages');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'pkg-arch-400.json');
fs.writeFileSync(outPath, JSON.stringify(signedPkg, null, 2));

console.log(JSON.stringify({
  ok: true,
  outPath,
  baseHash,
  patches: ops.length,
  integrityHash,
}, null, 2));
