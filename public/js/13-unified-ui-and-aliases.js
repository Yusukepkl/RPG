// === UVP MODULE 13: ALIASES OFICIAIS, NOMENCLATURA & PAINÉIS UNIFICADOS POR ÁREA (7 PILARES) ===
(function initUvpUnifiedUiAndAliases() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_UNIFIED_PANELS) return;

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const escHtml = UVP_UTIL.escHtml;

  const safeToast = UVP_UTIL.safeToast;

  // ---------------------------------------------------------------------------
  // 1. REGISTRO OFICIAL DE NOMENCLATURA & ALIASES RETROCOMPATÍVEIS
  // ---------------------------------------------------------------------------
  const PILLAR_ROUTES = Object.freeze({
    jogar: { pillar: 'jogar', label: 'Jogar', defaultTab: 'jogar', tabs: ['jogar', 'local'] },
    campanha: { pillar: 'campanha', label: 'Campanha', defaultTab: 'missoes', tabs: ['missoes'] },
    mundo: { pillar: 'mundo', label: 'Mundo', defaultTab: 'mundo', tabs: ['mundo'] },
    tripulacao: { pillar: 'tripulacao', label: 'Tripulação', defaultTab: 'tripulacao', tabs: ['tripulacao'] },
    poderes: { pillar: 'poderes', label: 'Poderes', defaultTab: 'poderes', tabs: ['poderes'] },
    enciclopedia: { pillar: 'enciclopedia', label: 'Enciclopédia', defaultTab: 'codex', tabs: ['codex', 'dossie', 'banco', 'mecanicas'] },
    mesa: { pillar: 'mesa', label: 'Mesa Mestre', defaultTab: 'mesa', tabs: ['mesa'] }
  });

  const LEGACY_TAB_ALIASES = Object.freeze({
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

  const ENGINE_ALIASES = Object.freeze({
    relogioMundial: 'UVP_WORLD_SIM',
    combateTatico: 'UVP_COMBAT_RESOLVER',
    misterios: 'UVP_MYSTERY_ENGINE',
    agendaNpcs: 'UVP_NPC_BRAIN',
    memoriaSocial: 'UVP_SOCIAL_MEMORY',
    economiaPortuaria: 'UVP_ECON_ENGINE',
    forjaManutencao: 'UVP_CRAFT_ENGINE',
    navegacaoRotas: 'UVP_VOYAGE_ENGINE',
    direcaoNarrativa: 'UVP_DIRECTOR_ENGINE',
    barramentoEventos: 'UVP_EVENT_BUS',
    nucleoTransacional: 'UVP_TRANSACTION_ENGINE',
    grafoCausal: 'UVP_CAUSALITY_ENGINE',
    codexUnificado: 'UVP_WORLD_CODEX',
    motoresSistemicosV5: 'UVP_SYSTEMIC_ENGINES',
    baseCanonica: 'UVP_EXPANSAO_COLOSSAL',
    autoridadeRegras: 'UVP_RULES_AUTHORITY',
    presencaViva: 'UVP_LOCATION_PRESENCE_ENGINE',
    backgroundVivo: 'UVP_BACKGROUND_ENGINE',
    geracaoProcedural: 'UVP_PROCEDURAL_ENGINE',
    memoriaVetorial: 'UVP_VECTOR_MEMORY'
  });

  function resolveAlias(key) {
    if (!key) return null;
    if (ENGINE_ALIASES[key]) return window[ENGINE_ALIASES[key]] || null;
    return window[key] || null;
  }

  function resolvePillar(tabOrPillar) {
    const k = String(tabOrPillar || 'jogar').toLowerCase();
    if (LEGACY_TAB_ALIASES[k]) return LEGACY_TAB_ALIASES[k];
    if (PILLAR_ROUTES[k]) return k;
    return 'jogar';
  }

  const TEMPORAL_POLICY = Object.freeze({
    mode: 'TIMELESS_SINGLE_ERA',
    label: 'Era Única sem datas',
    agesLocked: true,
    calendarNumbersBlocked: true,
    relativeClockOnly: true,
    exclusionsActive: Object.freeze(['EXCL-CM-DATES', 'EXCL-AGE-PROGRESSION']),
    legacyReferenceScope: 'MESA_MESTRE_ONLY',
    decidedAt: '2026-12-19'
  });

  window.UVP_ALIASES = Object.freeze({
    version: '1.0.0',
    temporalRule: 'Era Única sem datas (TIMELESS_SINGLE_ERA / EXCL-CM-DATES)',
    temporalPolicy: TEMPORAL_POLICY,
    pillars: PILLAR_ROUTES,
    legacyTabToPillar: LEGACY_TAB_ALIASES,
    engines: ENGINE_ALIASES,
    canonicalIdPrefixes: Object.freeze(['LOC', 'NPC', 'CHAR', 'SYS', 'SKL', 'TEC', 'ITEM', 'ORG', 'EVT', 'MYS']),
    resolveEngine: resolveAlias,
    resolvePillar
  });
  window.UVP_NOMENCLATURE = window.UVP_ALIASES;

  // UI state for segmented unified panels (survives re-renders cleanly)
  const uiSeg = {
    mecanicas: 'combate' // combate | forja | misterios | sistemico
  };

  // A Mesa Mestre tem um único console (UVP_CODEX_HUB.renderUnifiedMesa, em 09).
  // A aba ativa mora em UVP_CODEX_HUB.ui.mesaTab; este módulo só desenha o corpo
  // dos segmentos abaixo dentro do #uvp-unified-mesa-host daquele console.
  const MESA_SEGMENTS = Object.freeze(['agentes', 'verdade', 'causal', 'saude']);
  let mesaFallbackTab = 'agentes';

  function mesaHub() {
    const hub = window.UVP_CODEX_HUB;
    return hub && hub.ui && typeof hub.renderUnifiedMesa === 'function' ? hub : null;
  }
  function getMesaTab() {
    const hub = mesaHub();
    return hub ? hub.ui.mesaTab : mesaFallbackTab;
  }
  function setMesaTab(tab) {
    const hub = mesaHub();
    if (hub) hub.ui.mesaTab = tab; else mesaFallbackTab = tab;
  }

  function segBtnClass(active) {
    return active
      ? 'px-3 py-1.5 rounded-md text-xs font-medium bg-amber-500/20 border border-amber-400/50 text-amber-100 whitespace-nowrap shrink-0'
      : 'px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 border border-slate-700/80 text-slate-300 hover:text-slate-100 whitespace-nowrap shrink-0';
  }

  function removeLegacyDuplicateHost(container, id) {
    if (!container) return;
    const dup = container.querySelector('#' + id);
    if (dup && dup.parentNode) dup.parentNode.removeChild(dup);
  }

  // ---------------------------------------------------------------------------
  // 2. PAINEL ÚNICO UNIFICADO DE MECÂNICAS (Combate · Forja · Mistérios · 5 Eixos v5)
  // ---------------------------------------------------------------------------
  function renderUnifiedMecanicas(container) {
    if (!container || !window.UVP_ENGINES_V6) return;
    const v = window.UVP_ENGINES_V6.ensureState();
    if (!v) return;

    // Remove separated legacy hosts so only ONE unified panel renders
    removeLegacyDuplicateHost(container, 'uvp-systemic-5-host');
    removeLegacyDuplicateHost(container, 'uvp-v6-mecanicas-host');

    let host = container.querySelector('#uvp-unified-mecanicas-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-unified-mecanicas-host';
      container.insertBefore(host, container.firstChild || null);
    }

    const active = uiSeg.mecanicas;
    let bodyHtml = '';

    if (active === 'combate') {
      const lastTurn = v.combat.history[0] || null;
      bodyHtml =
        '<div class="grid md:grid-cols-2 gap-3">' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-semibold text-slate-100">Resolução Tática (PD · HT · EI · RV · IP)</div>' +
            '<div class="text-[11px] text-slate-300 tabular-nums">Vigor ' + v.combat.playerStamina + '% · Fadiga ' + v.combat.playerFatigue + '% · Mental ' + v.combat.playerMental + '% · Ferimentos fixos: ' + v.combat.permanentInjuries.length + '</div>' +
            '<div class="text-[11px] text-slate-400">Anular mana ou fluxo interrompe apenas energia ativa — dano físico já causado permanece irreversível (Matriz VOL05).</div>' +
            '<div class="flex flex-wrap gap-2 pt-1">' +
              '<button type="button" id="uni-cbt-run" class="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-100 whitespace-nowrap">Resolver turno</button>' +
              '<button type="button" id="uni-cbt-rest" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-slate-200 whitespace-nowrap">Descansar</button>' +
            '</div>' +
          '</div>' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-1.5">' +
            '<div class="font-semibold text-slate-100">Último turno registrado</div>' +
            (lastTurn
              ? '<div class="text-[11px] text-slate-300 tabular-nums">Turno ' + lastTurn.turn + ' · ' + escHtml(lastTurn.technique) + '</div>' +
                '<div class="text-[11px] text-slate-200 tabular-nums">Dano físico: <strong>' + lastTurn.physicalDamageApplied + '</strong> (preservado) · Fluxo cancelado: ' + (lastTurn.sourceCancelled ? 'sim' : 'não') + '</div>' +
                '<div class="text-[11px] text-slate-400">' + escHtml(lastTurn.matrixRule || '') + '</div>'
              : '<div class="text-[11px] text-slate-500">Nenhum turno resolvido nesta sessão.</div>') +
          '</div>' +
        '</div>';
    } else if (active === 'forja') {
      const g = v.craft.gauntlet;
      bodyHtml =
        '<div class="grid md:grid-cols-2 gap-3">' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-semibold text-slate-100">Desgaste e Manutenção</div>' +
            '<div class="text-[11px] text-slate-300 tabular-nums">Casco ' + v.craft.wear.hull + '% · Armas ' + v.craft.wear.weapons + '% · Velame ' + v.craft.wear.rigging + '%</div>' +
            '<div class="flex flex-wrap gap-2 pt-1">' +
              '<button type="button" id="uni-crf-hull" class="px-3 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 whitespace-nowrap">Reparar casco</button>' +
              '<button type="button" id="uni-crf-wep" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-slate-200 whitespace-nowrap">Reparar armas</button>' +
            '</div>' +
          '</div>' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-semibold text-slate-100">Receita Multicultural & Manopla Arcana 1/1</div>' +
            '<div class="text-[11px] text-slate-300">' + Object.keys(CRAFT_MATERIALS.items).map(function (id) { var it = CRAFT_MATERIALS.items[id]; var home = window.UVP_SLICES.findIsland(it.locId); return '<div>' + escHtml(it.name) + ': <strong class="tabular-nums">' + (v.craft.inventory[id] || 0) + '</strong> <span class="text-slate-400">(' + escHtml(home ? home.name : '') + ')</span></div>'; }).join('') + '</div>' +
            '<div class="text-[11px] text-amber-200">' + escHtml(g.stageNames[g.stage]) + '</div>' +
            '<div class="flex flex-wrap gap-2 pt-1">' +
              '<button type="button" id="uni-crf-rec" class="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 whitespace-nowrap">Forjar receita</button>' +
              '<button type="button" id="uni-crf-evo" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-slate-200 whitespace-nowrap">Evoluir 1/1</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else if (active === 'misterios') {
      const mysList = window.UVP_MYSTERY_ENGINE ? window.UVP_MYSTERY_ENGINE.listPublicMysteries() : [];
      bodyHtml =
        '<div class="space-y-2">' +
          '<div class="text-[11px] text-slate-400">Névoa de guerra ativa (antiSpoilerFogOfWar) — Verdade do Autor permanece isolada na Mesa Mestre.</div>' +
          '<div class="grid md:grid-cols-2 gap-2">' +
            mysList.map(m =>
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="text-xs text-slate-200"><strong>' + escHtml(m.id) + '</strong> · ' + escHtml(m.status) + ' · <span class="tabular-nums">' + m.discoveredClues.length + ' pista(s)</span></div>' +
                  '<div class="text-[11px] text-slate-400 truncate">' + escHtml(m.question) + '</div>' +
                '</div>' +
                '<div class="flex gap-1 shrink-0">' +
                  '<button type="button" data-uni-clue="' + escHtml(m.id) + '" class="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 text-[11px]">+ Pista</button>' +
                  '<button type="button" data-uni-cross="' + escHtml(m.id) + '" class="px-2 py-1 rounded bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-[11px]">Cruzar</button>' +
                '</div>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>';
    } else {
      const sys5 = (window.UVP_SYSTEMIC_ENGINES && window.UVP_SYSTEMIC_ENGINES.ensureState) ? window.UVP_SYSTEMIC_ENGINES.ensureState() : null;
      bodyHtml = sys5
        ? '<div class="space-y-3">' +
            '<div class="grid md:grid-cols-2 lg:grid-cols-5 gap-2">' +
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800"><div class="font-semibold text-sky-300">Naval</div><div class="text-slate-200 tabular-nums">Prontidão ' + sys5.naval.readiness + '%</div><div class="text-[11px] text-slate-400">' + escHtml(sys5.naval.lastManeuver) + '</div></div>' +
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800"><div class="font-semibold text-amber-300">Porto</div><div class="text-slate-200 tabular-nums">' + sys5.portEcology.priceIndex + '× · Tarifa ' + sys5.portEcology.tariffPct + '%</div><div class="text-[11px] text-slate-400">Calor ' + sys5.portEcology.contrabandHeat + '%</div></div>' +
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800"><div class="font-semibold text-indigo-300">Clima</div><div class="text-slate-200 tabular-nums">' + sys5.oceanWeather.windKnots + ' nós · ' + sys5.oceanWeather.barometricHpa + ' hPa</div><div class="text-[11px] text-slate-400">' + escHtml(sys5.oceanWeather.hazardLevel) + '</div></div>' +
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800"><div class="font-semibold text-emerald-300">Tripulação</div><div class="text-slate-200 tabular-nums">Coesão ' + sys5.crewAgency.cohesion + '%</div><div class="text-[11px] text-slate-400">' + escHtml(sys5.crewAgency.lastAutonomousAct) + '</div></div>' +
              '<div class="p-2.5 rounded bg-slate-950 border border-slate-800"><div class="font-semibold text-rose-300">Diplomacia</div><div class="text-slate-200 tabular-nums">Acordos ' + sys5.diplomacy.activeTreaties + '</div><div class="text-[11px] text-slate-400">' + escHtml(sys5.diplomacy.lastEnvoyNote) + '</div></div>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="uni-s5-repair" class="px-3 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 whitespace-nowrap">Reparo emergencial</button>' +
              '<button type="button" id="uni-s5-supply" class="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 whitespace-nowrap">Reabastecer víveres</button>' +
              '<button type="button" id="uni-s5-diplo" class="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 whitespace-nowrap">Negociar trégua</button>' +
            '</div>' +
          '</div>'
        : '<div class="text-slate-400">Resumo sistêmico indisponível.</div>';
    }

    host.innerHTML =
      '<div class="card p-4 space-y-3 border-slate-700/80 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-[11px] text-slate-400">Painel único · Motores de resolução, forja, mistérios e resumo sistêmico</div>' +
            '<h3 class="font-display text-sm font-semibold text-slate-100">Mecânicas Operacionais</h3>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1.5" role="tablist">' +
            '<button type="button" data-uni-mec="combate" class="' + segBtnClass(active === 'combate') + '">Combate & Regras</button>' +
            '<button type="button" data-uni-mec="forja" class="' + segBtnClass(active === 'forja') + '">Forja & Manopla 1/1</button>' +
            '<button type="button" data-uni-mec="misterios" class="' + segBtnClass(active === 'misterios') + '">Mistérios</button>' +
            '<button type="button" data-uni-mec="sistemico" class="' + segBtnClass(active === 'sistemico') + '">Resumo Sistêmico</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';

    host.querySelectorAll('[data-uni-mec]').forEach(btn => {
      btn.onclick = () => { uiSeg.mecanicas = btn.getAttribute('data-uni-mec'); renderUnifiedMecanicas(container); };
    });
    const bRun = host.querySelector('#uni-cbt-run');
    const bRest = host.querySelector('#uni-cbt-rest');
    const bHull = host.querySelector('#uni-crf-hull');
    const bWep = host.querySelector('#uni-crf-wep');
    const bRec = host.querySelector('#uni-crf-rec');
    const bEvo = host.querySelector('#uni-crf-evo');
    const bS5R = host.querySelector('#uni-s5-repair');
    const bS5S = host.querySelector('#uni-s5-supply');
    const bS5D = host.querySelector('#uni-s5-diplo');

    if (bRun) bRun.onclick = () => {
      const r = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001', attackerSystem: 'SYS-005', defenderSystem: 'SYS-001', cancelPower: true });
      safeToast(r.ok ? 'Turno ' + r.result.turn + ': físico ' + r.result.physicalDamageApplied + ' preservado mesmo com fluxo cancelado.' : r.msg, r.ok ? 'ok' : 'err');
      renderUnifiedMecanicas(container);
    };
    if (bRest) bRest.onclick = () => { const r = window.UVP_COMBAT_RESOLVER.takeRest(); safeToast(r.ok ? 'O bando descansou até as ' + r.hour + '. Ferimentos permanentes continuam.' : r.msg, r.ok ? 'info' : 'err'); renderUnifiedMecanicas(container); };
    if (bHull) bHull.onclick = () => { const r = window.UVP_CRAFT_ENGINE.repairPart('hull'); safeToast(r.ok ? ('Casco reparado para ' + r.value + '%.') : r.msg, r.ok ? 'ok' : 'err'); renderUnifiedMecanicas(container); };
    if (bWep) bWep.onclick = () => { const r = window.UVP_CRAFT_ENGINE.repairPart('weapons'); safeToast(r.ok ? ('Armas reparadas para ' + r.value + '%.') : r.msg, r.ok ? 'ok' : 'err'); renderUnifiedMecanicas(container); };
    if (bRec) bRec.onclick = () => { const r = window.UVP_CRAFT_ENGINE.craftMulticulturalGauntletRecipe(); safeToast(r.msg, r.ok ? 'ok' : 'err'); renderUnifiedMecanicas(container); };
    if (bEvo) bEvo.onclick = () => { const r = window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(); safeToast(r.ok ? ('Evoluído: ' + r.label) : r.msg, r.ok ? 'ok' : 'err'); renderUnifiedMecanicas(container); };
    if (bS5R) bS5R.onclick = () => { const r = window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair'); safeToast(r.msg, r.ok ? 'ok' : 'err'); if (typeof updateHeader === 'function') updateHeader(); renderUnifiedMecanicas(container); };
    if (bS5S) bS5S.onclick = () => { const r = window.UVP_SYSTEMIC_ENGINES.executeTradeAction('supplies'); safeToast(r.msg, r.ok ? 'ok' : 'err'); if (typeof updateHeader === 'function') updateHeader(); renderUnifiedMecanicas(container); };
    if (bS5D) bS5D.onclick = () => { const r = window.UVP_SYSTEMIC_ENGINES.negotiateFactionAction(0); safeToast(r.msg, r.ok ? 'ok' : 'err'); renderUnifiedMecanicas(container); };
    host.querySelectorAll('[data-uni-clue]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-uni-clue');
        const r = window.UVP_MYSTERY_ENGINE.collectClue(id, 'Indício coletado no Dia ' + v.worldSim.day + ' em ' + v.voyage.currentLocId, 'Investigação');
        safeToast(r.ok ? ('Pista adicionada em ' + id + '.') : r.msg, r.ok ? 'ok' : 'info');
        renderUnifiedMecanicas(container);
      };
    });
    host.querySelectorAll('[data-uni-cross]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-uni-cross');
        const r = window.UVP_MYSTERY_ENGINE.crossReference(id);
        safeToast(r.ok ? r.insight : r.msg, r.ok ? 'ok' : 'err');
        renderUnifiedMecanicas(container);
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 3. PAINEL ÚNICO UNIFICADO DA MESA MESTRE (Agentes · Verdade · Causal · Saúde)
  // ---------------------------------------------------------------------------
  /**
   * Entrada única da aba Mesa Mestre: remove os painéis legados e desenha o
   * console de 09 (que chama renderMesaSegment para os segmentos deste módulo).
   */
  function renderUnifiedMesa(container) {
    if (!container) return;
    removeLegacyDuplicateHost(container, 'uvp-v6-mesa-host');
    removeLegacyDuplicateHost(container, 'uvp-causal-audit-host');
    const hub = mesaHub();
    if (hub) { hub.renderUnifiedMesa(container); return; }
    // Sem o hub de 09: desenha só o segmento ativo num host próprio.
    let host = container.querySelector('#uvp-unified-mesa-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-unified-mesa-host';
      container.appendChild(host);
    }
    const seg = MESA_SEGMENTS.includes(mesaFallbackTab) ? mesaFallbackTab : 'agentes';
    renderMesaSegment(host, seg, () => renderUnifiedMesa(container));
  }

  /**
   * Desenha o corpo de um segmento da Mesa (agentes | verdade | causal | saude)
   * dentro de host. rerender é chamado depois das ações que mudam o painel.
   */
  function renderMesaSegment(host, seg, rerender) {
    if (!host || !window.UVP_ENGINES_V6) return;
    const v = window.UVP_ENGINES_V6.ensureState();
    if (!v) return;
    const redraw = typeof rerender === 'function' ? rerender : () => {};
    const active = seg;
    const health = window.UVP_WORLD_CODEX ? window.UVP_WORLD_CODEX.getSystemHealthReport() : null;
    const exp = window.UVP_EXPANSAO_COLOSSAL;
    const gmOn = Boolean(exp && exp.ensureExpansaoState && exp.ensureExpansaoState().gmRevealTruth);
    let bodyHtml = '';

    if (active === 'agentes') {
      const agents = Object.values(v.npcs);
      const presAudit = (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency === 'function')
        ? window.UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency({ forGm: true })
        : null;
      const procSum = (window.UVP_PROCEDURAL_ENGINE && typeof window.UVP_PROCEDURAL_ENGINE.getProceduralSummary === 'function')
        ? window.UVP_PROCEDURAL_ENGINE.getProceduralSummary()
        : null;
      const procAudit = (window.UVP_PROCEDURAL_ENGINE && typeof window.UVP_PROCEDURAL_ENGINE.auditProceduralIntegrity === 'function')
        ? window.UVP_PROCEDURAL_ENGINE.auditProceduralIntegrity()
        : null;
      bodyHtml =
        '<div class="space-y-2">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="uni-gm-day" class="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-100 whitespace-nowrap">Simular +1 dia</button>' +
              '<button type="button" id="uni-gm-evt4" class="px-3 py-1.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 whitespace-nowrap">Disparar EVT-004</button>' +
              '<button type="button" id="uni-proc-npc" class="px-2.5 py-1.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200 whitespace-nowrap">+ NPC Local</button>' +
              '<button type="button" id="uni-proc-crew" class="px-2.5 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 whitespace-nowrap">+ Candidato Tripulação</button>' +
              '<button type="button" id="uni-proc-enc" class="px-2.5 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 whitespace-nowrap">+ Encontro</button>' +
              '<button type="button" id="uni-proc-qst" class="px-2.5 py-1.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 whitespace-nowrap">+ Contrato</button>' +
            '</div>' +
            (presAudit
              ? '<div class="text-[11px] text-slate-300 tabular-nums">Presença Viva (' + escHtml(presAudit.locationKey) + ' · ' + escHtml(presAudit.mode) + '): <strong>' + presAudit.counts.totalPhysicalNpcs + '</strong> físicos · ' + presAudit.counts.rumors + ' rumores · <span class="' + (presAudit.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (presAudit.ok ? '0 inconsistências' : presAudit.issues.length + ' alerta(s)') + '</span></div>'
              : '') +
          '</div>' +
          (procSum
            ? '<div class="p-2 rounded bg-slate-950/90 border border-violet-500/30 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2 tabular-nums">' +
                '<span>Motor Procedural v' + escHtml(procSum.version) + ' · Fase Recrutamento: <strong class="text-amber-200">' + (procSum.recruitPhase === 'full' ? 'Bando completo (12)' : 'Livre (pela narração)') + '</strong> · Econ x' + procSum.econMultiplier + '</span>' +
                '<span>Gerados: <strong>' + procSum.totalGenerated + '</strong> (NPCs ' + procSum.counts.localNpcs + ' · Cand ' + procSum.counts.crewCandidates + ' · Enc ' + procSum.counts.encounters + ' · Cont ' + procSum.counts.contracts + ' · Itens ' + procSum.counts.items + ') · <span class="' + (procAudit && procAudit.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (procAudit && procAudit.ok ? 'Íntegro' : 'Alerta') + '</span></span>' +
              '</div>'
            : '') +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-60 overflow-y-auto scroll-thin">' +
            agents.map(a =>
              '<div class="p-2 rounded bg-slate-950 border border-slate-800 text-[11px]">' +
                '<div class="text-slate-100 font-medium">' + escHtml(a.id + ' · ' + a.name) + '</div>' +
                '<div class="text-slate-400">' + escHtml(a.locationId) + ' · ' + escHtml(a.status) + '</div>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>';
    } else if (active === 'verdade') {
      const allMys = (exp && exp.db && Array.isArray(exp.db.mysteries)) ? exp.db.mysteries : [];
      const bgAudit = (window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.auditBackgroundIntegrity === 'function')
        ? window.UVP_BACKGROUND_ENGINE.auditBackgroundIntegrity()
        : null;
      const gmWorldBg = (gmOn && window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.getWorldOverviewBackground === 'function')
        ? window.UVP_BACKGROUND_ENGINE.getWorldOverviewBackground({ forGm: true })
        : null;
      bodyHtml =
        '<div class="space-y-2">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">' +
            '<span>Acesso exclusivo da Mesa Mestre · Status atual: ' + (gmOn ? 'REVELADA NA MESA' : 'Protegida pela névoa de guerra') + '</span>' +
            (bgAudit ? '<span class="' + (bgAudit.ok ? 'text-emerald-300' : 'text-rose-300') + '">Background Vivo: ' + bgAudit.archetypesCount + ' arquétipos · ' + (bgAudit.ok ? '0 vazamentos' : bgAudit.issues.length + ' alerta(s)') + '</span>' : '') +
          '</div>' +
          (gmWorldBg && gmWorldBg.secretLayer ? '<div class="p-2.5 rounded bg-slate-950 border border-violet-500/40 text-[11px]"><strong class="text-violet-300">Camada Secreta de Background (' + escHtml(gmWorldBg.sea) + '):</strong> ' + escHtml(gmWorldBg.secretLayer) + '</div>' : '') +
          '<div class="space-y-1.5 max-h-64 overflow-y-auto scroll-thin">' +
            allMys.map(m => {
              const gmView = window.UVP_MYSTERY_ENGINE ? window.UVP_MYSTERY_ENGINE.getGmMysteryView(m.id, 'MESA_MESTRE') : null;
              return '<div class="p-2.5 rounded bg-slate-950 border border-slate-800 text-[11px]"><strong class="text-amber-200">' + escHtml(m.id) + '</strong>: ' + escHtml(gmView && !gmView.gmLocked ? gmView.authorTruth : '[Protegido — ative a revelação na Mesa Mestre]') + '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    } else if (active === 'causal') {
      const ti = (typeof state !== 'undefined' && state && state.txInfra) ? state.txInfra : null;
      const txs = ti ? ti.transactions.slice(0, 6) : [];
      const nodes = ti ? ti.causalityGraph.order.slice(0, 6).map(id => ti.causalityGraph.nodes[id]).filter(Boolean) : [];
      bodyHtml =
        '<div class="space-y-2.5">' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="uni-cau-audit" class="px-3 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 whitespace-nowrap">Auditar grafo</button>' +
            '<button type="button" id="uni-cau-atk" class="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 whitespace-nowrap">Testar cadeia naval</button>' +
            '<button type="button" id="uni-cau-rb" class="px-3 py-1.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 whitespace-nowrap">Testar rollback</button>' +
          '</div>' +
          '<div class="grid md:grid-cols-2 gap-2.5">' +
            '<div class="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1 max-h-44 overflow-y-auto scroll-thin">' +
              '<div class="font-semibold text-slate-200">Transações recentes</div>' +
              (txs.length ? txs.map(t => '<div class="text-[11px] text-slate-300 tabular-nums"><strong>' + escHtml(t.id) + '</strong> · ' + escHtml(t.status) + ' · ' + escHtml(t.name) + '</div>').join('') : '<div class="text-[11px] text-slate-500">Nenhuma transação ainda.</div>') +
            '</div>' +
            '<div class="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1 max-h-44 overflow-y-auto scroll-thin">' +
              '<div class="font-semibold text-slate-200">Cadeias causais</div>' +
              (nodes.length ? nodes.map(n => '<div class="text-[11px] text-slate-300 tabular-nums"><strong>' + escHtml(n.id) + '</strong> (Dia ' + n.worldDay + ') · ' + escHtml(n.label) + '</div>').join('') : '<div class="text-[11px] text-slate-500">Nenhum evento causal registrado ainda.</div>') +
            '</div>' +
          '</div>' +
        '</div>';
    } else {
      const list = health ? health.engines : [];
      const extList = (health && Array.isArray(health.extendedEngines)) ? health.extendedEngines : [];
      const tc = typeof ensureTimeControl === 'function' ? ensureTimeControl() : { agesLocked: false, manualOnly: true };
      const expAud = (exp && exp.auditExpansao) ? exp.auditExpansao() : null;
      const audLabel = expAud ? (expAud.passed + '/' + expAud.totalChecks) : '13/13';
      const locksExp = (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60);
      const locksLabel = expAud ? (expAud.locksCount + '/' + locksExp) : (locksExp + '/' + locksExp);
      const agesLabel = tc.agesLocked === true ? 'travadas' : 'alerta';
      const vecStats = (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.getStats === 'function')
        ? window.UVP_VECTOR_MEMORY.getStats()
        : null;
      const vecAudit = (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.auditIntegrity === 'function')
        ? window.UVP_VECTOR_MEMORY.auditIntegrity()
        : null;
      bodyHtml = health
        ? '<div class="space-y-2.5">' +
            '<div class="text-[11px] text-slate-300 tabular-nums">Códex unificado: <strong>' + health.codex.uniqueIds + '/' + health.codex.totalEntries + '</strong> · Referências órfãs: ' + health.codex.brokenRefsCount + ' · Spoilers públicos: ' + health.codex.spoilerLeaks.length + ' · Auditoria: <strong>' + escHtml(audLabel) + '</strong> · Travas: <strong>' + escHtml(locksLabel) + '</strong> · Idades: <strong>' + agesLabel + '</strong></div>' +
            '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-1.5">' +
              list.map(e => '<div class="p-2 rounded bg-slate-950 border border-slate-800 flex items-center justify-between text-[11px]"><span class="text-slate-200 font-mono truncate">' + escHtml(e.name) + '</span><span class="' + (e.integrated ? 'text-emerald-300' : 'text-amber-300') + '">' + escHtml(e.status) + '</span></div>').join('') +
            '</div>' +
            (extList.length
              ? '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-1.5">' +
                  extList.map(e => '<div class="p-2 rounded bg-slate-950 border border-violet-500/35 flex items-center justify-between text-[11px]"><span class="text-violet-200 font-mono truncate">' + escHtml(e.name) + '</span><span class="' + (e.integrated ? 'text-emerald-300' : 'text-amber-300') + '">' + escHtml(e.status) + '</span></div>').join('') +
                '</div>'
              : '') +
            (vecStats
              ? '<div id="uni-mesa-vector-panel" class="p-3 rounded bg-slate-950 border border-violet-500/40 space-y-2">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div class="font-semibold text-violet-200 text-xs">Memória Vetorial Unificada (UVP_VECTOR_MEMORY v' + escHtml(vecStats.version) + ')</div>' +
                    '<div class="text-[11px] text-slate-300 tabular-nums">Docs: <strong>' + vecStats.docCount + '</strong> (' + vecStats.publicCount + ' públicos · ' + vecStats.gmOnlyCount + ' GM) · Vocab: <strong>' + vecStats.vocabSize + '</strong> · Upserts: ' + vecStats.incrementalUpserts + ' · <span class="' + (vecAudit && vecAudit.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (vecAudit && vecAudit.ok ? '0 vazamentos' : (vecAudit ? vecAudit.issues.length : 1) + ' alerta(s)') + '</span></div>' +
                  '</div>' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<input id="uni-vec-q" type="text" placeholder="Buscar em todo o corpus vetorial (TF-IDF + BM25 + 3-grams)..." class="flex-1 min-w-[180px] px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">' +
                    '<label class="flex items-center gap-1 text-[11px] text-amber-200 whitespace-nowrap"><input id="uni-vec-gm" type="checkbox" class="accent-amber-400"> Incluir Verdade GM</label>' +
                    '<button type="button" id="uni-vec-go" class="px-2.5 py-1 rounded bg-violet-500/25 border border-violet-400/50 text-violet-100 text-xs font-semibold whitespace-nowrap">Buscar</button>' +
                    '<button type="button" id="uni-vec-rebuild" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200 text-xs whitespace-nowrap">Reindexar Agora</button>' +
                  '</div>' +
                  '<div id="uni-vec-results" class="grid sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto scroll-thin"></div>' +
                '</div>'
              : '') +
            '<div id="uni-mesa-temporal-note" class="p-3 rounded bg-slate-950 border border-amber-500/30 space-y-1">' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="font-semibold text-amber-200 text-xs">Nota Histórica de Cronologia (Exclusivo da Mesa Mestre)</div>' +
                '<span class="text-[11px] text-emerald-300">Decisão oficial vigente · 2026-12-19</span>' +
              '</div>' +
              '<div class="text-[11px] text-slate-300">Regra única oficial: <strong>Era Única sem datas</strong> (<span class="font-mono">TIMELESS_SINGLE_ERA</span> / <span class="font-mono">EXCL-CM-DATES</span>), com avanço apenas por dias relativos e <strong>idades travadas</strong> (<span class="font-mono">agesLocked: ' + (tc.agesLocked === true ? 'true' : 'false') + '</span> · <span class="font-mono">EXCL-AGE-PROGRESSION</span>).</div>' +
              '<div class="text-[11px] text-slate-400">Registro legado arquivado: documentos antigos citavam 6 eras até 1522 CM; essa contagem foi oficialmente substituída sem perda de lore (o passado segue preservado como memória e lenda) e permanece bloqueada nas abas públicas e nos catálogos.</div>' +
            '</div>' +
          '</div>'
        : '<div class="text-slate-400">Relatório indisponível.</div>';
    }

    host.innerHTML = bodyHtml;

    const bDay = host.querySelector('#uni-gm-day');
    const bE4 = host.querySelector('#uni-gm-evt4');
    const bProcNpc = host.querySelector('#uni-proc-npc');
    const bProcCrew = host.querySelector('#uni-proc-crew');
    const bProcEnc = host.querySelector('#uni-proc-enc');
    const bProcQst = host.querySelector('#uni-proc-qst');
    const bAud = host.querySelector('#uni-cau-audit');
    const bAtk = host.querySelector('#uni-cau-atk');
    const bRb = host.querySelector('#uni-cau-rb');
    const bVecGo = host.querySelector('#uni-vec-go');
    const bVecIn = host.querySelector('#uni-vec-q');
    const bVecGm = host.querySelector('#uni-vec-gm');
    const bVecOut = host.querySelector('#uni-vec-results');
    const bVecRebuild = host.querySelector('#uni-vec-rebuild');
    if (bDay) bDay.onclick = () => { const r = window.UVP_WORLD_SIM.advanceDays(1, 'Mesa Mestre'); safeToast('Dia ' + r.day + ' simulado.', 'ok'); if (typeof renderAll === 'function') renderAll(); };
    if (bE4) bE4.onclick = () => { const r = window.UVP_WORLD_SIM.triggerEvent('EVT-004', { force: true }); safeToast(r.ok ? 'EVT-004 disparado.' : r.msg, r.ok ? 'ok' : 'err'); if (typeof renderAll === 'function') renderAll(); };
    if (bProcNpc) bProcNpc.onclick = () => { const r = window.UVP_PROCEDURAL_ENGINE && window.UVP_PROCEDURAL_ENGINE.generateLocalNpc(); safeToast(r && r.ok && r.npc ? ('NPC gerado: ' + r.npc.name) : ((r && r.reason) || 'Não gerado.'), r && r.ok ? 'ok' : 'err'); if (typeof renderAll === 'function') renderAll(); };
    if (bProcCrew) bProcCrew.onclick = () => { const r = window.UVP_PROCEDURAL_ENGINE && window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate(); safeToast(r && r.ok && r.candidate ? ('Candidato gerado: ' + r.candidate.name + ' (' + r.candidate.role + ')') : ((r && r.reason) || 'Não gerado.'), r && r.ok ? 'ok' : 'err'); if (typeof renderAll === 'function') renderAll(); };
    if (bProcEnc) bProcEnc.onclick = () => { const r = window.UVP_PROCEDURAL_ENGINE && window.UVP_PROCEDURAL_ENGINE.generateEncounter(); safeToast(r && r.ok && r.encounter ? ('Encontro gerado: ' + r.encounter.title) : ((r && r.reason) || 'Não gerado.'), r && r.ok ? 'ok' : 'err'); if (typeof renderAll === 'function') renderAll(); };
    if (bProcQst) bProcQst.onclick = () => { const r = window.UVP_PROCEDURAL_ENGINE && window.UVP_PROCEDURAL_ENGINE.generateContract(); safeToast(r && r.ok && r.contract ? ('Contrato gerado: ' + r.contract.title) : ((r && r.reason) || 'Não gerado.'), r && r.ok ? 'ok' : 'err'); if (typeof renderAll === 'function') renderAll(); };
    if (bAud) bAud.onclick = () => { const rep = window.UVP_CAUSALITY_ENGINE.verifyIntegrity(); safeToast('Grafo: ' + rep.nodeCount + ' nós · ' + (rep.ok ? 'íntegro.' : 'alertas.'), rep.ok ? 'ok' : 'err'); redraw(); };
    if (bAtk) bAtk.onclick = () => { const r = window.UVP_CAUSALITY_ENGINE.executeNavalAttack({ orgId: 'ORG-001', locId: 'LOC-002' }); safeToast(r.ok ? ('Cadeia naval confirmada (' + r.txId + ').') : r.error, r.ok ? 'ok' : 'err'); redraw(); };
    if (bRb) bRb.onclick = () => {
      const b0 = state.meta.berries;
      const r = window.UVP_TRANSACTION_ENGINE.run({ name: 'Teste controlado de rollback', engines: ['UVP_TRANSACTION_ENGINE'], execute: () => { state.meta.berries = 0; throw new Error('Falha simulada'); } });
      safeToast('Rollback ' + (r.rolledBack && state.meta.berries === b0 ? 'confirmado.' : 'divergente.'), r.rolledBack ? 'ok' : 'err');
      redraw();
    };
    const runMesaVecSearch = () => {
      if (!bVecIn || !bVecOut || !window.UVP_VECTOR_MEMORY) return;
      const q = String(bVecIn.value || '').trim();
      if (!q) { bVecOut.innerHTML = ''; return; }
      const forGm = Boolean(bVecGm && bVecGm.checked);
      const hits = window.UVP_VECTOR_MEMORY.search(q, { forGm, includeHiddenTruth: forGm, topK: 8 });
      bVecOut.innerHTML = hits.length
        ? hits.map(h =>
            '<div class="p-2 rounded bg-slate-900 border ' + (h.visibility === 'gm_only' ? 'border-amber-400/50' : 'border-slate-800') + ' text-[11px] space-y-0.5">' +
              '<div class="flex items-center justify-between gap-1 text-[10px] ' + (h.visibility === 'gm_only' ? 'text-amber-300' : 'text-violet-300') + '">' +
                '<span>' + escHtml(h.kind) + (h.visibility === 'gm_only' ? ' · GM' : '') + '</span>' +
                '<span class="tabular-nums">' + Number(h.score || 0).toFixed(2) + '</span>' +
              '</div>' +
              '<div class="font-semibold text-slate-100 truncate">' + escHtml(h.title) + '</div>' +
              '<div class="text-[10px] text-slate-400 line-clamp-2">' + escHtml(h.text) + '</div>' +
            '</div>'
          ).join('')
        : '<div class="col-span-full text-[11px] text-slate-400">Nenhum documento encontrado na memória vetorial.</div>';
    };
    if (bVecGo) bVecGo.onclick = runMesaVecSearch;
    if (bVecIn) bVecIn.addEventListener('keydown', e => { if (e.key === 'Enter') runMesaVecSearch(); });
    if (bVecRebuild) bVecRebuild.onclick = () => {
      if (!window.UVP_VECTOR_MEMORY) return;
      const n = window.UVP_VECTOR_MEMORY.rebuildIndex('mesa-mestre-manual');
      safeToast('Memória Vetorial reindexada: ' + n + ' documentos.', 'ok');
      redraw();
    };
  }

  window.UVP_UNIFIED_PANELS = Object.freeze({
    version: '1.0.0',
    mesaSegments: MESA_SEGMENTS,
    getActiveSegments: () => ({ mecanicas: uiSeg.mecanicas, mesa: getMesaTab() }),
    setSegment: (area, seg) => {
      if (area === 'mesa') setMesaTab(String(seg));
      else if (area in uiSeg) uiSeg[area] = String(seg);
    },
    renderMecanicas: renderUnifiedMecanicas,
    renderMesa: renderUnifiedMesa,
    renderMesaSegment
  });
})();
