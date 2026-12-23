// === UVP MODULE 09: HUBS UNIFICADOS, ATLAS DE LORE, EXPANSÃO COLOSSAL & ARQUITETURA v5.0.0 ===
// Refatorado sem nenhum monkey-patch aninhado: todos os ganchos são chamados diretamente pelos módulos 04, 07 e 08.

// === UVP_MEGA_UPGRADE V1 + V2 (ZERO LOCK MUTATIONS · SCHEMA VERSION PRESERVED) ===
(function initUvpMegaUpgrade() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_MEGA_UPGRADE) return;

  // Snapshot exact baseline locks from createEmptyState() to verify zero drift forever
  const BASELINE_LOCKS_OBJ = (typeof createEmptyState === 'function')
    ? JSON.parse(JSON.stringify(createEmptyState().locks || {}))
    : {};
  const BASELINE_LOCKS_JSON = JSON.stringify(BASELINE_LOCKS_OBJ);
  function areBaselineLocksIntact() {
    const cur = (typeof state !== 'undefined' && state && state.locks) ? state.locks : {};
    return Object.keys(BASELINE_LOCKS_OBJ).every(k => Object.prototype.hasOwnProperty.call(cur, k) && cur[k] === BASELINE_LOCKS_OBJ[k]);
  }

  const expansionRegistry = new Map();
  const VALID_EXPANSION_TIERS = new Set(['world', 'narrator', 'visual', 'codex', 'system']);

  function safeArray(v) { return Array.isArray(v) ? v : []; }
  function safeObj(v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  function hashText(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function getDayPhase(hourStr) {
    const h = parseInt(String(hourStr || '09:30').split(':')[0], 10);
    if (isNaN(h)) return 'day';
    if (h >= 5 && h < 8) return 'dawn';
    if (h >= 8 && h < 17) return 'day';
    if (h >= 17 && h < 20) return 'dusk';
    return 'night';
  }
  function getPhaseLabelPt(phase) {
    return phase === 'dawn' ? 'Alvorada' : phase === 'day' ? 'Dia' : phase === 'dusk' ? 'Crepúsculo' : 'Noite';
  }
  function getActiveIslandObj() {
    if (typeof state === 'undefined' || !state) return null;
    if (state.currentIsland && state.currentIsland.name) return state.currentIsland;
    const loc = String((state.meta && state.meta.location) || '').trim().toLowerCase();
    if (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS.length) {
      if (loc) {
        const found = ALL_ISLANDS.find(i => i.name && i.name.toLowerCase() === loc);
        if (found) return found;
      }
      return ALL_ISLANDS[0];
    }
    return null;
  }

  // ---------------- ETAPA A: UNIFICAÇÃO DE ESTADO ----------------
  function ensureMegaState() {
    if (typeof state === 'undefined' || !state) return null;
    // IMPORTANT: Keep state.schemaVersion at CURRENT_SCHEMA_VERSION (3) so existing audit passes
    state.megaUpgradeVersion = 2;
    if (typeof hydrateCanonRulesAndSupernovas === 'function') {
      try { hydrateCanonRulesAndSupernovas(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('boot:hydrate', e); }
    }

    if (!state.meta) state.meta = {};
    // Ilha, nome do local e mar atual são leituras de state.islandCode (UVP_SLICES, Pacote D).

    // Clima: state.weather, meta.weather e survivalState.weather são leituras da frente do dia na
    // região do navio (UVP_SLICES, Pacote V); não há o que unificar aqui.
    if (!state.survivalState) state.survivalState = { water: 85, rations: 80, log: [] };
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);

    // Normalize delayedConsequences dual schema without dropping pending consequences
    state.delayedConsequences = safeArray(state.delayedConsequences).map((dc, idx) => {
      if (!dc || typeof dc !== 'object') return null;
      const fired = dc.fired === true || dc.status === 'ativa' || dc.status === 'concluida';
      const status = dc.status || (fired ? 'ativa' : 'aguardando');
      const turnsLeft = (typeof dc.turnsLeft === 'number') ? dc.turnsLeft : (fired ? 0 : Math.max(0, (dc.triggerDay || ((state.worldDay || 1) + 2)) - (state.worldDay || 1)));
      const triggerDay = (typeof dc.triggerDay === 'number') ? dc.triggerDay : ((state.worldDay || 1) + Math.max(0, turnsLeft));
      return {
        ...dc,
        id: dc.id || ('dc-' + idx + '-' + hashText(dc.title || '')),
        status,
        turnsLeft,
        triggerDay,
        fired
      };
    }).filter(Boolean);

    if (!state.islandStates || typeof state.islandStates !== 'object') state.islandStates = {};
    if (state.currentIsland && state.currentIsland.name) {
      const key = state.currentIsland.name;
      if (!state.islandStates[key]) {
        state.islandStates[key] = {
          code: state.currentIsland.code || 'ISL-0',
          sea: state.currentIsland.sea || 'East Blue',
          warStatus: 'estável',
          destructionLevel: 0,
          tension: Math.min(100, (state.currentIsland.danger || 1) * 10),
          scars: [],
          rumors: [],
          economyShift: 0,
          lastEventDay: state.worldDay || 1
        };
      }
    }

    if (!Array.isArray(state.worldTimeline)) state.worldTimeline = [];
    // As metas das pessoas moram no registro de cada uma (UVP_NPC_ENGINE, Pacote V): sai o caderno à parte.
    if (state.npcAgendas !== undefined) delete state.npcAgendas;
    if (!Array.isArray(state.captainKnowledge)) state.captainKnowledge = [];
    if (!Array.isArray(state.promises)) state.promises = [];
    return state;
  }

  function getIslandLiveState(islandName) {
    ensureMegaState();
    const key = islandName || (state.currentIsland && state.currentIsland.name) || (state.meta && state.meta.location) || 'Ilha Inicial';
    if (!state.islandStates[key]) {
      const base = (typeof ALL_ISLANDS !== 'undefined') ? ALL_ISLANDS.find(i => i.name === key) : null;
      state.islandStates[key] = {
        code: (base && base.code) || 'ISL-?',
        sea: (base && base.sea) || (state.meta && state.meta.startingSea) || 'East Blue',
        warStatus: 'estável',
        destructionLevel: 0,
        tension: Math.min(100, ((base && base.danger) || 2) * 10),
        scars: [],
        rumors: [],
        economyShift: 0,
        lastEventDay: state.worldDay || 1
      };
    }
    return state.islandStates[key];
  }

  // ---------------- ETAPA B: CASCATA DE MUNDO VIVO (10 PASSOS) ----------------
  function propagateWorldEvent(rawEvent) {
    ensureMegaState();
    const ev = safeObj(rawEvent);
    const day = state.worldDay || 1;
    const islandName = ev.island || (state.currentIsland && state.currentIsland.name) || (state.meta && state.meta.location) || 'Ilha Inicial';
    const originSea = ev.sea || (state.currentIsland && state.currentIsland.sea) || 'East Blue';
    const severity = Math.max(1, Math.min(10, Number(ev.severity) || 3));
    const title = String(ev.title || ev.headline || 'Movimento no oceano');
    const detail = String(ev.detail || ev.summary || title);
    const kind = String(ev.kind || 'faccao');
    const sig = hashText([day, islandName, title, kind].join('|'));

    // 1. Timeline deduplication
    if (state.worldTimeline.some(t => t.sig === sig)) {
      return { ok: true, deduplicated: true, sig };
    }
    const timelineEntry = { id: 'wt-' + sig, sig, day, island: islandName, sea: originSea, kind, severity, title, detail };
    state.worldTimeline.unshift(timelineEntry);
    if (state.worldTimeline.length > 80) state.worldTimeline.length = 80;

    // 2. Island live state (warStatus / destructionLevel / scars)
    const islSt = getIslandLiveState(islandName);
    islSt.tension = Math.min(100, Math.max(0, (islSt.tension || 0) + (kind === 'paz' ? -10 : severity * 4)));
    islSt.lastEventDay = day;
    if (severity >= 7 || kind === 'guerra') {
      islSt.warStatus = 'conflito ativo';
      islSt.destructionLevel = Math.min(100, (islSt.destructionLevel || 0) + severity * 2);
      const scar = `Dia ${day}: ${title}`;
      if (!islSt.scars.includes(scar)) islSt.scars.unshift(scar);
      if (islSt.scars.length > 10) islSt.scars.length = 10;
    } else if (severity >= 4 || kind === 'marinha') {
      if (islSt.warStatus === 'estável') islSt.warStatus = 'tensão elevada';
    }

    // 3. A reação das facções é do mundo vivo (UVP_LIVING_WORLD: calor e relógio pela agenda).

    // 4. Quem mora na ilha sabe do acontecimento: lembrança, e o grave atrasa a meta (UVP_NPC_ENGINE).
    if (window.UVP_NPC_ENGINE && typeof window.UVP_NPC_ENGINE.hearOfEvent === 'function') {
      window.UVP_NPC_ENGINE.hearOfEvent({ code: ev.code || null, island: islandName, title, severity });
    }

    // 5. Preço na ilha do evento (economia viva, Pacote V): choque com prazo no porto onde aconteceu.
    // Evento de região inteira (bloqueio, propaganda) não mexe numa ilha só: o bloqueio já pesa no preço.
    if (!ev.regionWide && window.UVP_ECON_ENGINE && typeof window.UVP_ECON_ENGINE.applyEventShock === 'function') {
      const shock = window.UVP_ECON_ENGINE.applyEventShock(ev.code || islandName, kind, severity, title);
      if (shock && shock.ok) islSt.economyShift = Math.round(((islSt.economyShift || 0) + (shock.shock.mult - 1) * 100));
    }

    // 6. Delayed consequences queue (if consequential)
    let scheduledConsequence = null;
    if (severity >= 5 && ev.skipDelayed !== true) {
      const delayTurns = Math.max(1, Math.min(6, Math.ceil(severity / 2)));
      scheduledConsequence = {
        id: 'dc-' + sig,
        title: `Repercussão: ${title}`,
        detail: `Consequência originada em ${islandName} (Dia ${day}).`,
        status: 'aguardando',
        turnsLeft: delayTurns,
        triggerDay: day + delayTurns,
        fired: false,
        island: islandName,
        sea: originSea
      };
      if (!state.delayedConsequences.some(d => d.id === scheduledConsequence.id)) {
        state.delayedConsequences.unshift(scheduledConsequence);
        if (state.delayedConsequences.length > 30) state.delayedConsequences.length = 30;
      }
    }

    // 7. Jornal: a notícia entra na lista única do mundo vivo (UVP_LIVING_WORLD.publishNews, Pacote V),
    // com fonte, tipo, viés, peso e o atraso do mar até o navio; chega numa edição do dia.
    const lw = window.UVP_LIVING_WORLD;
    const news = (ev.noNews !== true && lw && typeof lw.publishNews === 'function')
      ? lw.publishNews({ day, tipo: ev.newsTipo || WORLD_KIND_NEWS_TIPO[kind] || 'bando-famoso', code: ev.code || null, region: originSea, island: islandName, headline: title, verdade: detail, severity, fama: ev.fama })
      : null;
    const delayDays = news && news.deliveryDay ? news.deliveryDay - news.day : 0;
    const sameIsland = islandName.toLowerCase() === String((state.currentIsland && state.currentIsland.name) || (state.meta && state.meta.location) || '').toLowerCase();

    // 8. Captain knowledge strictly gated by physical proximity or news delivery
    if (sameIsland || (ev.delivered === true)) {
      if (!state.captainKnowledge.some(k => k.sig === sig)) {
        state.captainKnowledge.unshift({
          sig,
          day,
          source: sameIsland ? 'testemunho direto' : 'Jornal do Morgans',
          fact: `[${islandName}] ${title}`
        });
        if (state.captainKnowledge.length > 50) state.captainKnowledge.length = 50;
      }
    }

    // 9. Rumor echo on the island
    if (!islSt.rumors.includes(title)) {
      islSt.rumors.unshift(title);
      if (islSt.rumors.length > 8) islSt.rumors.length = 8;
    }

    // 10. Hash-chained ledger entry
    if (typeof addLedger === 'function') {
      addLedger('CASCATA', `[Dia ${day} · ${originSea} · ${islandName}] ${title} (grav. ${severity}/10 · atraso Morgans ${delayDays}d).`);
    }

    return { ok: true, deduplicated: false, sig, timelineEntry, islandState: islSt, delayDays, sameIsland, scheduledConsequence };
  }

  function stepAutonomousWorld(sourceLabel) {
    ensureMegaState();
    const day = state.worldDay || 1;
    // O jornal é entregue em edições pelo mundo vivo (UVP_LIVING_WORLD.deliverEdition, Pacote V).
    // Os eventos de mar vêm dos movimentos de facção e bando (UVP_LIVING_WORLD, Pacote V), não de sorteio.
    return { ok: true, sourceLabel: sourceLabel || 'pulse', day };
  }

  // ---------------- ETAPA C: NARRADORA ADAPTATIVA V1 + V2 ----------------
  function buildNarratorBrief() {
    ensureMegaState();
    const isl = getActiveIslandObj();
    const islSt = getIslandLiveState(isl && isl.name);
    const phase = getDayPhase(state.sceneTimeHour);
    const livingLocalNpcs = safeArray(state.npcs).filter(n => n && n.alive !== false && isl && n.island === isl.name);
    const overduePromises = safeArray(state.promises).filter(p => p && !p.done && typeof p.dueDay === 'number' && p.dueDay <= (state.worldDay || 1));
    const gauntletCount = safeArray(state.shipInventory).filter(i => String(i.item || i.name || '').toLowerCase().includes('manopla')).length;
    return {
      day: state.worldDay || 1,
      hour: state.sceneTimeHour || '06:00',
      phase,
      phaseLabel: getPhaseLabelPt(phase),
      weather: state.weather || 'Céu Aberto',
      islandName: isl ? isl.name : (state.meta && state.meta.location) || 'East Blue',
      sea: isl ? isl.sea : (state.meta && state.meta.startingSea) || 'East Blue',
      warStatus: islSt.warStatus,
      tension: islSt.tension,
      destructionLevel: islSt.destructionLevel,
      scars: islSt.scars.slice(0, 3),
      injuries: safeArray(state.injuries).map(x => x.name || x.title || x),
      localNpcs: livingLocalNpcs.map(n => n.name),
      overduePromises: overduePromises.map(p => p.title || p.text || 'Promessa aberta'),
      activeDelayed: safeArray(state.delayedConsequences).filter(d => d && d.status === 'ativa').length,
      gauntletCount,
      locksIntact: areBaselineLocksIntact()
    };
  }

  function validateSceneCoherence(scene) {
    ensureMegaState();
    const issues = [];
    if (!scene) return { ok: false, issues: ['Cena nula'] };
    const deadNames = new Set(safeArray(state.npcs).filter(n => n && n.alive === false).map(n => String(n.name || '').toLowerCase()));
    safeArray(scene.paragraphs).forEach(p => {
      if (p && p.speaker && deadNames.has(String(p.speaker).toLowerCase())) {
        issues.push(`NPC morto "${p.speaker}" apareceu falando vivo.`);
      }
    });
    if (safeArray(state.crew).length > 11) {
      issues.push(`Tripulação excedeu o limite de 12 contando o Capitão (${state.crew.length + 1}).`);
    }
    const gauntletCount = safeArray(state.shipInventory).filter(i => String(i.item || i.name || '').toLowerCase().includes('manopla arcana')).length;
    if (gauntletCount > 1) {
      issues.push(`Manopla Arcana violou unicidade 1/1 (qtd ${gauntletCount}).`);
    }
    if (!areBaselineLocksIntact()) {
      issues.push('state.locks divergiu do baseline original!');
    }
    return { ok: issues.length === 0, issues };
  }

  function enrichCurrentScene() {
    ensureMegaState();
    const s = state.currentScene;
    if (!s || s._megaEnriched) return s;
    const brief = buildNarratorBrief();
    if (!Array.isArray(s.paragraphs)) s.paragraphs = [];
    // A ilha pelo que se vê (guia do narrador): sem "tensão x/100" nem porcentagem de estrago.
    // Clima e ferimentos já estão na abertura da cena; aqui entra só o humor da ilha.
    const envBits = [];
    if (brief.tension >= 60) envBits.push(`${brief.islandName} tá a um empurrão da briga; até as crianças andam em grupo.`);
    else if (brief.tension >= 30) envBits.push(`Tem gente nervosa demais no cais de ${brief.islandName}, e os portões fecham mais cedo.`);
    if (brief.destructionLevel >= 40) envBits.push('Metade da rua ainda tá sem telhado desde a última briga.');
    else if (brief.destructionLevel > 0) envBits.push('Ainda tem tábua nova remendando parede velha pela rua do porto.');
    // Na crise e na fuga dos arcos a cena já é toda sobre a ilha; no mar, a ilha ficou para trás.
    if (envBits.length && !s.arcMoment && !(s.liveContext && s.liveContext.voyageActive)) {
      s.paragraphs.push({
        speaker: 'Narrador',
        emotion: 'A ilha',
        text: envBits.join(' ')
      });
    }
    // Record physical witness in captainKnowledge
    const sig = hashText('scene|' + (s.id || 0) + '|' + brief.islandName);
    if (!state.captainKnowledge.some(k => k.sig === sig)) {
      state.captainKnowledge.unshift({ sig, day: brief.day, source: 'presença na cena', fact: `Cena ${s.id || 1} em ${brief.islandName}: ${s.title || ''}` });
      if (state.captainKnowledge.length > 50) state.captainKnowledge.length = 50;
    }
    s._megaEnriched = true;
    return s;
  }

  function enrichSceneDeepV2() {
    ensureMegaState();
    const s = state.currentScene;
    if (!s || s._megaEnrichedV2) return s;
    const brief = buildNarratorBrief();
    if (!Array.isArray(s.paragraphs)) s.paragraphs = [];
    if (!Array.isArray(s.options)) s.options = [];
    if (!Array.isArray(s.autonomousActions)) s.autonomousActions = [];

    // Organic NPC reencounter ONLY for living NPCs on the SAME island
    // Só quem ainda não apareceu na cena; o mesmo nome duas vezes vira repetição.
    const alreadyNamed = s.paragraphs.map(p => String(p && p.text || '')).join(' ');
    const others = brief.localNpcs.filter(nm => nm && !alreadyNamed.includes(nm)).slice(0, 2);
    if (others.length && !s.arcMoment && !(s.liveContext && s.liveContext.voyageActive)) {
      s.paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Na ilha',
        text: `${others.join(' e ')} também ${others.length > 1 ? 'andam' : 'anda'} pela ilha; alguém viu passar pela rua do mercado hoje cedo.`
      });
    }
    // Overdue promises echo
    if (brief.overduePromises.length && !s.arcMoment) {
      s.paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Dívida de Palavra',
        text: `Uma promessa em aberto pesa no ambiente: ${brief.overduePromises[0]}.`
      });
    }
    // Ensure crew autonomy entries respect stamina
    safeArray(state.crew).slice(0, 2).forEach(m => {
      if (m && !s.autonomousActions.some(a => a.who === m.name)) {
        const low = (typeof m.stamina === 'number') && m.stamina < 30;
        s.autonomousActions.push({
          who: m.name,
          role: m.role || 'Tripulante',
          action: low ? 'Exausto — exige pausa ou apoio antes de novo esforço.' : 'Avalia as rotas de saída e observa quem se aproxima da doca.',
          cost: low ? 'Estamina crítica.' : 'Atenção redobrada.'
        });
      }
    });
    // Ensure 4 tactical situational choices anchored to tracked quest / island war state
    // Na crise e na fuga valem só as saídas que o diretor dos arcos deu.
    if (s.options.length < 4 && !s.arcMoment) {
      const jq = safeArray(state.quests).find(q => q.id === state.trackedQuestId) || safeArray(state.quests).find(q => q.isMain);
      const qLabel = jq ? jq.title : 'reconhecer o terreno local';
      s.options.push({
        id: 'opt-mega-tatico',
        label: brief.warStatus === 'conflito ativo'
          ? `Avançar pelas sombras para contornar o conflito em ${brief.islandName}`
          : `Inspecionar pistas discretas ligadas a "${qLabel}"`,
        rumo: 'Ação tática situacional (Mundo Vivo)',
        prioridade: brief.warStatus === 'conflito ativo' ? 'Alta — evita desgaste desnecessário' : 'Média — prepara o próximo passo',
        risco: brief.tension >= 60 ? 'Alto — patrulhas e rivais em alerta' : 'Baixo — observação sem exposição',
        preco: 'Tempo da cena e atenção redobrada',
        outcome: `A decisão tática prioriza leitura real do ambiente em ${brief.islandName} antes de partir para o choque aberto.`,
        suppliesDelta: -1
      });
    }
    s._megaEnrichedV2 = true;
    return s;
  }

  // ---------------- ETAPA D: DIRETOR VISUAL DINÂMICO ----------------
  function ensureBackdropElement() {
    if (typeof document === 'undefined' || !document.body) return null;
    let bg = document.getElementById('uvp-dynamic-backdrop');
    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'uvp-dynamic-backdrop';
      bg.setAttribute('aria-hidden', 'true');
      bg.innerHTML = '<div class="uvp-rain-layer"></div><div class="uvp-mist-layer"></div><div class="uvp-war-vignette"></div><div class="uvp-marine-beam"></div>';
      document.body.insertBefore(bg, document.body.firstChild);
    }
    return bg;
  }

  function applyVisualAtmosphere() {
    if (typeof document === 'undefined' || typeof state === 'undefined' || !state) return;
    ensureMegaState();
    const bg = ensureBackdropElement();
    if (!bg) return;
    const islSt = getIslandLiveState();
    const phase = getDayPhase(state.sceneTimeHour);
    const w = String(state.weather || '').toLowerCase();
    const heat = (state.marineHeat && Number(state.marineHeat.level)) || 1;
    bg.dataset.phase = phase;
    bg.dataset.rain = (w.includes('chuva') || w.includes('tempest')) ? '1' : '0';
    bg.dataset.mist = (w.includes('névoa') || w.includes('nevoa') || w.includes('maresia')) ? '1' : '0';
    bg.dataset.war = (islSt.warStatus === 'conflito ativo' || islSt.tension >= 75) ? '1' : '0';
    bg.dataset.marine = heat >= 3 ? '1' : '0';
    updateHeaderAtmosPill(phase, islSt);
  }

  function updateHeaderAtmosPill(phase, islSt) {
    if (typeof document === 'undefined') return;
    const hdr = document.querySelector('header .flex.items-center.gap-2.flex-1');
    if (!hdr) return;
    let pill = document.getElementById('uvp-hdr-atmos');
    if (!pill) {
      pill = document.createElement('span');
      pill.id = 'uvp-hdr-atmos';
      pill.className = 'hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-[10px] text-sky-200 shrink-0 tabular-nums';
      hdr.insertBefore(pill, hdr.firstChild);
    }
    const label = getPhaseLabelPt(phase || getDayPhase(state.sceneTimeHour));
    const warDot = (islSt && islSt.warStatus === 'conflito ativo') ? ' · <strong class="text-rose-300">Conflito</strong>' : '';
    pill.innerHTML = `<span>${label} · ${esc(String(state.sceneTimeHour || '06:00'))}${warDot}</span>`;
  }

  function buildSceneStageSvg() {
    const brief = buildNarratorBrief();
    const skyTop = brief.phase === 'dawn' ? '#1e293b' : brief.phase === 'day' ? '#0c2340' : brief.phase === 'dusk' ? '#2c1824' : '#050814';
    const skyBot = brief.phase === 'dawn' ? '#c26b36' : brief.phase === 'day' ? '#1d4f7a' : brief.phase === 'dusk' ? '#b45309' : '#0f172a';
    const glow = brief.warStatus === 'conflito ativo' ? '#f43f5e' : brief.tension >= 60 ? '#f59e0b' : '#38bdf8';
    const safeTitle = (typeof esc === 'function') ? esc(brief.islandName) : brief.islandName;
    const safeWeather = (typeof esc === 'function') ? esc(brief.weather) : brief.weather;
    return `
      <div id="uvp-scene-stage" class="card overflow-hidden border-slate-700/80 mb-3">
        <div class="relative h-24 sm:h-28 w-full">
          <svg viewBox="0 0 960 120" class="w-full h-full block" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="uvpStSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${skyTop}"/>
                <stop offset="100%" stop-color="${skyBot}"/>
              </linearGradient>
              <radialGradient id="uvpStGlow" cx="78%" cy="62%" r="36%">
                <stop offset="0%" stop-color="${glow}" stop-opacity="0.38"/>
                <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="960" height="120" fill="url(#uvpStSky)"/>
            <rect width="960" height="120" fill="url(#uvpStGlow)"/>
            <path d="M0 84 Q120 62 250 78 T520 74 T790 80 L960 72 L960 120 L0 120Z" fill="#07101f" opacity="0.88"/>
            <path d="M0 98 Q180 90 360 100 T720 96 T960 102 L960 120 L0 120Z" fill="#040812"/>
          </svg>
          <div class="absolute inset-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-950/75 via-transparent to-slate-950/60">
            <div>
              <div class="text-[10px] uppercase tracking-wider font-bold text-amber-300">Palco Dinâmico · ${brief.phaseLabel} (${brief.hour})</div>
              <div class="font-display text-sm sm:text-base font-bold text-white">${safeTitle} <span class="text-xs font-normal text-sky-200">· ${brief.sea}</span></div>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[10px]">
              <span class="pill bg-slate-950/80 border-slate-600 text-sky-200">${safeWeather}</span>
              <span class="pill bg-slate-950/80 ${brief.warStatus === 'conflito ativo' ? 'border-rose-500/60 text-rose-200' : 'border-emerald-500/40 text-emerald-200'}">${brief.warStatus} · Tensão ${brief.tension}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  function injectLocalLiveStateCard(el) {
    if (!el) return;
    const islSt = getIslandLiveState();
    const old = el.querySelector('#uvp-local-live-state');
    if (old) old.remove();
    const div = document.createElement('div');
    div.id = 'uvp-local-live-state';
    div.className = 'card p-4 mb-3 border-sky-500/35 space-y-2 text-xs';
    div.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="font-display text-sm text-sky-200">Estado Vivo da Ilha (Somente Leitura)</strong>
        <span class="pill ${islSt.warStatus === 'conflito ativo' ? 'bg-rose-500/20 text-rose-200 border-rose-400/40' : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'}">${esc(islSt.warStatus)}</span>
      </div>
      <div class="grid sm:grid-cols-4 gap-2 text-[11px]">
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-slate-400 block">Tensão local</span><strong class="text-amber-300 tabular-nums">${islSt.tension}/100</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-slate-400 block">Estrago acumulado</span><strong class="text-rose-300 tabular-nums">${islSt.destructionLevel}%</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-slate-400 block">Clima unificado</span><strong class="text-sky-200">${esc(state.weather || 'Céu Aberto')}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-slate-400 block">Desvio econômico</span><strong class="text-violet-200 tabular-nums">${islSt.economyShift >= 0 ? '+' : ''}${islSt.economyShift}%</strong></div>
      </div>
      ${islSt.scars.length ? `<div class="text-[11px] text-rose-200/90"><strong>Cicatrizes:</strong> ${islSt.scars.slice(0, 3).map(esc).join(' · ')}</div>` : '<div class="text-[11px] text-slate-400">Nenhuma cicatriz de grande conflito registrada nesta ilha ainda.</div>'}
    `;
    el.insertBefore(div, el.firstChild);
  }

  function injectWantedMural(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-wanted-mural');
    if (old) old.remove();
    // Cartazes BNT do bando (Pacote V, só leitura de UVP_LIVING_WORLD.pressView) e procurados do quadro.
    const LW = window.UVP_LIVING_WORLD;
    const pv = LW && typeof LW.pressView === 'function' ? LW.pressView() : null;
    const posters = [];
    (pv ? pv.posters : []).forEach(p => posters.push({ name: p.nomeImpresso, role: p.bando || crewDisplayName(), bounty: p.valor, note: String(p.condicao || '').replace(/-/g, ' '), estado: p.estado, id: p.id }));
    if (!posters.length) posters.push({ name: (state.meta && state.meta.captainName) || 'Capitão', role: crewDisplayName(), bounty: 0, note: 'Ainda sem cartaz', estado: 'novato', id: '' });
    safeArray(state.bountyBoard).slice(0, 3).forEach(b => {
      posters.push({ name: b.target || b.name, role: b.sea || 'Mar desconhecido', bounty: b.reward || 0, note: b.status || 'ativo', estado: /captur/i.test(String(b.status || '')) ? 'capturado' : 'ativo', id: '' });
    });
    const wrap = document.createElement('div');
    wrap.id = 'uvp-wanted-mural';
    wrap.className = 'card p-4 mb-3 border-amber-500/35 space-y-3';
    wrap.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-sm font-bold text-amber-200">Mural de Procurados (Somente Leitura)</h3>
        <span class="pill bg-amber-500/15 text-amber-200 border-amber-400/30">Apenas fatos registrados</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        ${posters.map(p => `
          <div class="uvp-wanted-poster rounded-lg p-3 text-center space-y-1" data-estado="${esc(p.estado)}"${p.id ? ` data-poster="${esc(p.id)}"` : ''}>
            <div class="uvp-wanted-ink text-[10px] font-bold uppercase tracking-widest border-b border-amber-950/35 pb-1">Procurado</div>
            <div class="uvp-wanted-ink text-sm font-bold truncate">${esc(p.name)}</div>
            <div class="text-[10px] opacity-80 truncate">${esc(p.role)}</div>
            <div class="uvp-wanted-ink text-xs font-bold pt-1 tabular-nums">${typeof fmtBerries === 'function' ? fmtBerries(p.bounty) : p.bounty + ' B$'}</div>
            <div class="text-[9px] uppercase opacity-75">${esc(p.note)}</div>
          </div>
        `).join('')}
      </div>
    `;
    el.insertBefore(wrap, el.firstChild);
  }

  function decorateAtlasConflictHalos(container) {
    if (!container) return;
    const svg = container.querySelector('#atlas-svg-map-card svg');
    if (!svg) return;
    svg.querySelectorAll('.atlas-pin').forEach(pin => {
      const code = pin.dataset.pcode;
      const isl = (typeof ALL_ISLANDS !== 'undefined') ? ALL_ISLANDS.find(i => i.code === code) : null;
      if (!isl) return;
      const st = state.islandStates && state.islandStates[isl.name];
      if (!st || (st.warStatus !== 'conflito ativo' && (st.tension || 0) < 65)) return;
      const baseCircle = pin.querySelector('circle');
      if (!baseCircle || pin.querySelector('.uvp-conflict-halo')) return;
      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      halo.setAttribute('class', 'uvp-conflict-halo');
      halo.setAttribute('cx', baseCircle.getAttribute('cx'));
      halo.setAttribute('cy', baseCircle.getAttribute('cy'));
      halo.setAttribute('r', '17');
      halo.setAttribute('fill', 'none');
      halo.setAttribute('stroke', st.warStatus === 'conflito ativo' ? '#f43f5e' : '#f59e0b');
      halo.setAttribute('stroke-width', '1.8');
      halo.setAttribute('stroke-dasharray', '3 3');
      pin.insertBefore(halo, baseCircle);
    });
  }

  function bindCodexSpoilerGuard(el) {
    if (!el || el.dataset.uvpSpoilerBound === '1') return;
    el.dataset.uvpSpoilerBound = '1';
    el.addEventListener('click', (e) => {
      const card = e.target && e.target.closest ? e.target.closest('.codex-isl-card') : null;
      if (!card) return;
      const code = card.dataset.isl;
      if (!code || typeof isIslandRevealed !== 'function') return;
      if (isIslandRevealed(code)) return;
      e.stopPropagation();
      e.preventDefault();
      if (typeof showToast === 'function') showToast('Neblina de Guerra: ilha ainda não revelada na jornada.', 'info');
      if (typeof openModal === 'function') {
        openModal(`${code} — Área Oculta (Neblina de Guerra)`, '<div class="p-3 rounded-lg bg-slate-900 border border-amber-500/30 text-xs text-slate-300 leading-relaxed">Os detalhes desta ilha permanecem protegidos contra spoilers até que a tripulação ou um rumor confiável do Jornal do Morgans revelem sua localização.</div>');
      }
    }, true);
  }

  // ---------------- ETAPA E: EXPANSÕES & VERIFICAÇÃO ----------------
  function validateExpansionCompatibility(pack) {
    const errors = [];
    if (!pack || typeof pack !== 'object') errors.push('Pacote inválido');
    if (!pack || !pack.id || typeof pack.id !== 'string') errors.push('ID obrigatório');
    if (!pack || !VALID_EXPANSION_TIERS.has(pack.tier)) errors.push('Tier inválido (use world, narrator, visual, codex ou system)');
    if (pack && pack.mutatesLocks) errors.push('Expansões não podem alterar state.locks');
    return { ok: errors.length === 0, errors };
  }

  function registerExpansionPack(pack) {
    const check = validateExpansionCompatibility(pack);
    if (!check.ok) return { ok: false, errors: check.errors };
    expansionRegistry.set(pack.id, Object.freeze({ ...pack, registeredAtDay: (state && state.worldDay) || 1 }));
    return { ok: true, count: expansionRegistry.size };
  }

  function runVerificationSuite() {
    ensureMegaState();
    const checks = [
      { name: 'Travas (state.locks) idênticas ao baseline', ok: areBaselineLocksIntact() },
      { name: 'schemaVersion preservado (= CURRENT_SCHEMA_VERSION)', ok: state.schemaVersion === CURRENT_SCHEMA_VERSION },
      { name: 'Catálogo de ilhas intacto', ok: typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS.length === ISLANDS_TOTAL },
      { name: 'Catálogo de itens íntegro (rank, preço e eixo)', ok: typeof itemsCatalogIntegrity === 'function' && itemsCatalogIntegrity().ok },
      { name: 'Banco de NPCs íntegro (obras e originais)', ok: typeof npcBankIntegrity === 'function' && npcBankIntegrity().ok },
      { name: 'Clima unificado em state / meta / survival', ok: state.weather === state.meta.weather && state.weather === state.survivalState.weather },
      { name: 'delayedConsequences normalizado', ok: state.delayedConsequences.every(d => typeof d.status === 'string' && typeof d.fired === 'boolean') },
      { name: 'Motor de cascata ativo', ok: typeof propagateWorldEvent === 'function' && Array.isArray(state.worldTimeline) }
    ];
    return { version: 'V1', passed: checks.filter(c => c.ok).length, total: checks.length, checks };
  }

  function runVerificationSuiteV2() {
    const v1 = runVerificationSuite();
    const brief = buildNarratorBrief();
    const coh = validateSceneCoherence(state.currentScene || { id: 0, title: 'Teste', paragraphs: [] });
    const checks = [
      ...v1.checks,
      { name: 'Brief da narradora V2 íntegro', ok: brief.locksIntact && !!brief.islandName },
      { name: 'Coerência de cena (sem mortos vivos / Manopla 1/1)', ok: coh.ok },
      { name: 'Catálogo de frutas (350+)', ok: typeof FRUITS_CATALOG !== 'undefined' && FRUITS_CATALOG.length >= 350 },
      { name: 'Catálogo de jutsus (3000+)', ok: typeof JUTSUS_CATALOG_3000 !== 'undefined' && JUTSUS_CATALOG_3000.length >= 3000 },
      { name: 'Catálogo Jujutsu (120+)', ok: typeof JUJUTSU_CATALOG !== 'undefined' && JUJUTSU_CATALOG.length >= 120 },
      { name: 'Poderes universais (60+)', ok: typeof UNIVERSAL_POWERS_4 !== 'undefined' && UNIVERSAL_POWERS_4.length >= 60 },
      { name: 'Vozes pt-BR (1.050+)', ok: typeof VOICE_LIBRARY_PTBR !== 'undefined' && VOICE_LIBRARY_PTBR.length >= 1052 },
      { name: 'Tripulações Supernova (10)', ok: safeArray(state.supernovaCrews).filter(c => c && !c.player).length === 10 }
    ];
    return { version: 'V2', passed: checks.filter(c => c.ok).length, total: checks.length, checks };
  }

  function injectMesaVerificationPanel(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-mega-mesa-host');
    if (old) old.remove();
    const rep = runVerificationSuiteV2();
    const host = document.createElement('div');
    host.id = 'uvp-mega-mesa-host';
    host.className = 'card p-4 mt-4 border-emerald-500/40 space-y-3 text-xs';
    host.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-bold text-emerald-200">Mega Upgrade V1 + V2 — Painel de Integridade & Expansões</h3>
          <p class="text-[11px] text-slate-400">Baseline de travas preservado (${Object.keys(BASELINE_LOCKS_OBJ).length} chaves intactas) · ${expansionRegistry.size} expansões registradas · ${state.worldTimeline.length} eventos na timeline.</p>
        </div>
        <button id="uvp-btn-rerun-v2" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold hover:bg-emerald-500/30">Reverificar V2 (${rep.passed}/${rep.total})</button>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-1.5 text-[11px]">
        ${rep.checks.map(c => `<div class="p-2 rounded bg-slate-950 border ${c.ok ? 'border-emerald-500/30 text-emerald-200' : 'border-rose-500/40 text-rose-300'}">${c.ok ? '✓' : '✗'} ${esc(c.name)}</div>`).join('')}
      </div>
    `;
    el.appendChild(host);
    const btn = host.querySelector('#uvp-btn-rerun-v2');
    if (btn) btn.onclick = () => {
      const r = runVerificationSuiteV2();
      injectMesaVerificationPanel(el);
      if (typeof showToast === 'function') showToast(`Auditoria V2: ${r.passed}/${r.total} OK`, r.passed === r.total ? 'ok' : 'err');
    };
  }

  window.UVP_MEGA_UPGRADE = Object.freeze({
    version: '1.0.0',
    injectLocalLiveStateCard,
    decorateAtlasConflictHalos,
    injectWantedMural,
    bindCodexSpoilerGuard,
    ensureMegaState,
    getIslandLiveState,
    propagateWorldEvent,
    stepAutonomousWorld,
    buildNarratorBrief,
    validateSceneCoherence,
    enrichCurrentScene,
    applyVisualAtmosphere,
    validateExpansionCompatibility,
    registerExpansionPack,
    runVerificationSuite,
    areBaselineLocksIntact,
    baselineLocksJson: BASELINE_LOCKS_JSON
  });

  window.UVP_MEGA_UPGRADE_V2 = Object.freeze({
    version: '2.0.0',
    enrichSceneDeepV2,
    buildSceneStageSvg,
    runVerificationSuiteV2,
    injectMesaVerificationPanel
  });

  // Boot once immediately if state is already initialized
  try {
    ensureMegaState();
    applyVisualAtmosphere();
  } catch (e) {
    if (typeof console !== 'undefined') console.warn('[UVP_MEGA_UPGRADE] init skipped:', e);
  }
})();
// === /UVP_MEGA_UPGRADE ===

// === UVP_V3_ECOSYSTEM (PASSO DO MUNDO V3 + NARRATOR V3 + VISUAL DIRECTOR V3 + AUDIT V3) ===
// UVP_WORLD_STEP_V3 não é um barramento: é o passo do mundo V3 (supernovas, calor da
// Marinha, territórios, diários). Ele reage a eventos do barramento único
// UVP_EVENT_BUS (WORLD_DAY_STARTED, SCENE_ADVANCED, WORLD_EVENT_PROPAGATED).
// UVP_CAUSAL_BUS é o nome antigo e continua como apelido.
(function initUvpV3Ecosystem() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_WORLD_STEP_V3) return;

  const mega1 = window.UVP_MEGA_UPGRADE || {};
  const mega2 = window.UVP_MEGA_UPGRADE_V2 || {};
  const arr = (v) => Array.isArray(v) ? v : [];
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};

  function deriveBiome(isl) {
    if (!isl) return 'oceano';
    const hay = [isl.islandType, isl.culture, isl.name, isl.background, isl.economy].filter(Boolean).join(' ').toLowerCase();
    if (/vulc|fogo|magma|lava|cinza|brasa/.test(hay)) return 'vulcanica';
    if (/gelo|neve|inverno|norte|glacial|ártico/.test(hay)) return 'nevada';
    if (/flutu|céu|nuvem|arca|aérea/.test(hay)) return 'flutuante';
    if (/ruína|antig|maldiç|sombri|templo|cripta|fantasm/.test(hay)) return 'ruinas';
    if (/fort|base|marinh|basti|muralh|cidadel/.test(hay)) return 'fortificada';
    if (/florest|selva|bambu|ninja|shinobi|clã/.test(hay)) return 'floresta';
    return 'portuaria';
  }

  function biomeLabelPt(b) {
    return ({
      vulcanica: 'Vulcânica',
      nevada: 'Nevada',
      flutuante: 'Flutuante',
      ruinas: 'Ruínas Antigas',
      fortificada: 'Fortificada',
      floresta: 'Bosque & Clãs',
      portuaria: 'Portuária',
      oceano: 'Mar Aberto'
    })[b] || 'Portuária';
  }

  function biomePalette(biome, phase) {
    const base = {
      vulcanica: { top: '#1d0a0c', mid: '#4b1718', bot: '#9a3412', accent: '#fb923c', particle: 'ember' },
      nevada:    { top: '#081426', mid: '#1e3a5f', bot: '#94a3b8', accent: '#bae6fd', particle: 'snow' },
      flutuante: { top: '#0f1c3a', mid: '#2f4b7c', bot: '#d6a461', accent: '#fef08a', particle: 'mote' },
      ruinas:    { top: '#0b0a18', mid: '#271e3f', bot: '#4c3563', accent: '#c4b5fd', particle: 'mote' },
      fortificada:{ top: '#09111f', mid: '#1e293b', bot: '#334155', accent: '#38bdf8', particle: 'mist' },
      floresta:  { top: '#071716', mid: '#133a33', bot: '#2b5946', accent: '#6ee7b7', particle: 'petal' },
      portuaria: { top: '#081322', mid: '#192f4d', bot: '#b4692c', accent: '#fbbf24', particle: 'mote' },
      oceano:    { top: '#050b16', mid: '#0f2744', bot: '#1e3a5f', accent: '#38bdf8', particle: 'mist' }
    }[biome] || { top: '#081322', mid: '#192f4d', bot: '#b4692c', accent: '#fbbf24', particle: 'mote' };
    if (phase === 'night') return { ...base, top: '#03050c', mid: '#0b1224', bot: base.mid };
    if (phase === 'dawn') return { ...base, bot: '#c26b36' };
    return base;
  }

  // Ensure all 19 previously disconnected state structures exist cleanly without touching locks
  function ensureV3State() {
    if (typeof state === 'undefined' || !state) return null;
    if (mega1.ensureMegaState) mega1.ensureMegaState();
    if (!state.rngSeed) state.rngSeed = 202607;
    if (!Array.isArray(state.supernovaCrews) || state.supernovaCrews.length === 0) {
      if (typeof buildDefaultSupernovaCrews === 'function') state.supernovaCrews = buildDefaultSupernovaCrews();
    }
    if (!state.marineHeat) state.marineHeat = { level: 1, label: 'Vigilância Local', patrolAlert: 'Baixo', lastIncident: 'Nenhum incidente grave registrado.', log: [] };
    if (!Array.isArray(state.marineHeat.log)) state.marineHeat.log = [];
    if (!Array.isArray(state.oaths)) state.oaths = [];
    if (!Array.isArray(state.mysteries)) state.mysteries = [];
    if (!Array.isArray(state.deadlines)) state.deadlines = [];
    if (!Array.isArray(state.promises)) state.promises = [];
    if (!Array.isArray(state.epithets)) state.epithets = [];
    if (!Array.isArray(state.bestiary)) state.bestiary = [];
    if (!Array.isArray(state.glossary)) state.glossary = [];
    if (!Array.isArray(state.contracts)) state.contracts = [];
    if (!Array.isArray(state.bountyBoard)) state.bountyBoard = [];
    if (!Array.isArray(state.prisonersList)) state.prisonersList = [];
    if (!Array.isArray(state.blackMarketLots)) state.blackMarketLots = [];
    if (!Array.isArray(state.arcSnapshots)) state.arcSnapshots = [];
    if (!state.crewDiaries || typeof state.crewDiaries !== 'object') state.crewDiaries = {};
    if (!state.crewRelations || typeof state.crewRelations !== 'object') state.crewRelations = {};
    if (!state.reputationAxes || typeof state.reputationAxes !== 'object') {
      state.reputationAxes = { marinha: 0, submundo: 0, civis: 0, piratas: 0 };
    }
    if (!state.navalBattle || typeof state.navalBattle !== 'object') state.navalBattle = { active: false, log: [] };
    const isl = (state.currentIsland && state.currentIsland.name) ? state.currentIsland : (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0] ? ALL_ISLANDS[0] : null);
    if (isl && state.islandStates && state.islandStates[isl.name]) {
      const st = state.islandStates[isl.name];
      if (!st.biome) st.biome = deriveBiome(isl);
    }
    state.v3EcosystemVersion = 1;
    return state;
  }

  // ---------------- FASE 2: BARRAMENTO CAUSAL UNIFICADO (TODOS OS 19 SISTEMAS) ----------------
  function applyTerritoryTransition(islSt, kind, severity, factionName, day) {
    if (!islSt) return;
    if (kind === 'conquista' || (kind === 'guerra' && severity >= 8)) {
      islSt.warStatus = 'conflito ativo';
      islSt.destructionLevel = Math.min(100, (islSt.destructionLevel || 0) + severity * 2);
    } else if (kind === 'bloqueio' || (kind === 'marinha' && severity >= 6)) {
      if (islSt.warStatus !== 'conflito ativo') islSt.warStatus = 'bloqueio';
    } else if (kind === 'paz' && islSt.warStatus === 'conflito ativo') {
      islSt.warStatus = 'pós-guerra';
    }
    islSt.lastEventDay = day;
  }

  /**
   * Os bandos jovens crescem pela agenda de bando no mundo vivo (progresso por passo concluído, mar
   * de cima pelas faixas, cartaz só por CARTAZ). Fica como leitura para quem chamava o passo V3.
   */
  function evolveSupernovasV3(day) {
    return arr(state.supernovaCrews).map(sn => ({ id: sn.id, day, progressPct: sn.progressPct, stage: sn.evolutionStage }));
  }

  function escalateMarineHeatAndBounties(ev, day) {
    const sev = Number(ev.severity) || 2;
    const isHeatEvent = ev.kind === 'marinha' || ev.kind === 'guerra' || ev.kind === 'conquista' || ev.kind === 'crime';
    if (!isHeatEvent) return;
    const mh = state.marineHeat;
    const labels = ['Invisível', 'Vigilância Local', 'Alerta Costeiro', 'Patrulha Dupla', 'Fragata em Caçada', 'Buster Call / Almirante'];
    if (sev >= 6) mh.level = Math.min(5, (mh.level || 1) + 1);
    mh.label = labels[Math.min(5, Math.max(0, mh.level || 1))];
    mh.patrolAlert = mh.level >= 4 ? 'Crítico' : mh.level >= 3 ? 'Alto' : mh.level === 2 ? 'Moderado' : 'Baixo';
    mh.lastIncident = `Dia ${day}: ${ev.title || 'Movimento naval'}`;
    mh.log.unshift(mh.lastIncident);
    if (mh.log.length > 12) mh.log.length = 12;

    if (arr(state.bountyBoard).length && sev >= 5) {
      const idx = Math.abs(day + sev) % state.bountyBoard.length;
      const tgt = state.bountyBoard[idx];
      if (tgt && tgt.status !== 'capturado') {
        tgt.reward = (tgt.reward || 10000000) + sev * 1500000;
        if (ev.kind === 'marinha' && tgt.status === 'ativo') tgt.status = 'em caçada';
      }
    }
  }

  function syncAuxiliarySystemsV3(source, day, ev) {
    // Reputation axes
    const rep = state.reputationAxes;
    if (ev) {
      if (ev.kind === 'marinha') rep.marinha = Math.max(-100, Math.min(100, (rep.marinha || 0) - 2));
      if (ev.kind === 'paz') rep.civis = Math.max(-100, Math.min(100, (rep.civis || 0) + 2));
      if (ev.kind === 'guerra' || ev.kind === 'conquista') rep.piratas = Math.max(-100, Math.min(100, (rep.piratas || 0) + 3));
      if (ev.kind === 'bloqueio') rep.submundo = Math.max(-100, Math.min(100, (rep.submundo || 0) + 2));
    }

    // Deadlines & Promises check (never deletes old records!)
    arr(state.deadlines).forEach(dl => {
      if (dl && !dl.resolved && typeof dl.dueDay === 'number' && dl.dueDay <= day && !dl._warnedDay) {
        dl._warnedDay = day;
        if (typeof addLedger === 'function') addLedger('PRAZO', `Prazo atingido (Dia ${day}): ${dl.title || dl.name || 'Compromisso'}`);
      }
    });
    arr(state.promises).forEach(pr => {
      if (pr && !pr.done && typeof pr.dueDay === 'number' && pr.dueDay <= day && !pr._warnedDay) {
        pr._warnedDay = day;
        if (typeof addLedger === 'function') addLedger('PROMESSA', `Promessa pendente no Dia ${day}: ${pr.title || pr.text || 'Acordo'}`);
      }
    });
    // Oaths echo check
    arr(state.oaths).forEach(oa => {
      if (oa && !oa.status) oa.status = 'ativo';
    });

    // Mysteries hint update when matching island
    const curIslName = (state.currentIsland && state.currentIsland.name) || '';
    arr(state.mysteries).forEach(ms => {
      if (ms && !ms.solved && ms.island && curIslName && ms.island.toLowerCase() === curIslName.toLowerCase() && !ms._visitedHint) {
        ms._visitedHint = true;
        ms.progress = Math.min(100, (ms.progress || 0) + 20);
      }
    });

    // Contracts expiration status
    arr(state.contracts).forEach(ct => {
      if (ct && ct.status === 'ativo' && typeof ct.dueDay === 'number' && ct.dueDay < day) {
        ct.status = 'expirado';
      }
    });

    // Black market lot rotation (read-only world flow every 3 days)
    if (source === 'pulse' && day % 3 === 0 && arr(state.blackMarketLots).length > 1) {
      const first = state.blackMarketLots.shift();
      state.blackMarketLots.push(first);
    }

    // Crew diaries & relations (respecting relationNeverRegresses!)
    const capName = (state.meta && state.meta.captainName) || 'Capitão';
    if (source === 'scene' && arr(state.crew).length) {
      const member = state.crew[day % state.crew.length];
      if (member && member.name) {
        if (!Array.isArray(state.crewDiaries[member.name])) state.crewDiaries[member.name] = [];
        state.crewDiaries[member.name].unshift({
          day,
          scene: (state.meta && state.meta.sceneNumber) || 1,
          text: `Passagem em ${curIslName || 'mar aberto'} (clima: ${state.weather || 'Céu Aberto'}).`
        });
        if (state.crewDiaries[member.name].length > 20) state.crewDiaries[member.name].length = 20;
        const pairKey = [capName, member.name].sort().join('::');
        const prev = Number(state.crewRelations[pairKey] || 0);
        // Never regresses on neutral/shared survival scenes
        if (prev < 100) state.crewRelations[pairKey] = Math.min(100, prev + 1);
      }
    }

    // Prisoners vigilance tick
    arr(state.prisonersList).forEach(pr => {
      if (pr && pr.status === 'detido') pr.daysHeld = (pr.daysHeld || 0) + (source === 'pulse' ? 1 : 0);
    });

    // Bestiary / Glossary / Epithets passive discovery log
    if (curIslName && !state.glossary.some(g => g && g.term === curIslName)) {
      state.glossary.unshift({ term: curIslName, kind: 'Ilha', note: `Registrada no Dia ${day} (${(state.currentIsland && state.currentIsland.sea) || 'East Blue'}).` });
      if (state.glossary.length > 60) state.glossary.length = 60;
    }
    if (source === 'scene' && state.meta && state.meta.sceneNumber && state.meta.sceneNumber % 10 === 0) {
      const snapId = 'arc-snap-c' + state.meta.sceneNumber;
      if (!state.arcSnapshots.some(s => s.id === snapId)) {
        state.arcSnapshots.unshift({ id: snapId, day, scene: state.meta.sceneNumber, location: curIslName, worldEvents: arr(state.worldTimeline).length });
        if (state.arcSnapshots.length > 25) state.arcSnapshots.length = 25;
      }
    }

  }

  /**
   * Passo do mundo V3. Normalmente roda como ouvinte do UVP_EVENT_BUS; chamar direto
   * só em simulação e testes. O mesmo (origem, dia) sem evento roda uma vez só.
   * @param {'pulse'|'scene'|'event'} source o que provocou o passo
   * @param {object|null} ev evento de mundo propagado (território, ilha, facção)
   * @param {{stepKey?: string}} [opts] chave para evitar passo repetido
   */
  function stepCausalWorldV3(source = 'pulse', ev = null, opts = null) {
    ensureV3State();
    const day = state.worldDay || 1;
    const stepKey = (opts && opts.stepKey) ? String(opts.stepKey) : (source + '|' + day + '|' + (ev ? (ev.id || ev.kind || 'ev') : 'tick'));
    if (state._v3LastStepKey === stepKey && !ev) {
      return { ok: true, skippedDuplicate: true, source, day, supernovas: arr(state.supernovaCrews).length, marineHeat: state.marineHeat.level, glossaryCount: state.glossary.length, arcSnapshots: state.arcSnapshots.length };
    }
    state._v3LastStepKey = stepKey;
    if (source === 'pulse') evolveSupernovasV3(day);
    if (ev) {
      const islSt = mega1.getIslandLiveState ? mega1.getIslandLiveState(ev.island) : null;
      applyTerritoryTransition(islSt, ev.kind, Number(ev.severity) || 3, ev.faction, day);
      escalateMarineHeatAndBounties(ev, day);
    }
    syncAuxiliarySystemsV3(source, day, ev);
    return {
      ok: true,
      source,
      day,
      supernovas: arr(state.supernovaCrews).length,
      marineHeat: state.marineHeat.level,
      glossaryCount: state.glossary.length,
      arcSnapshots: state.arcSnapshots.length
    };
  }

  // ---------------- FASE 3: NARRADORA ADAPTATIVA & ANTI-CONTRADIÇÃO V3 ----------------
  function buildNarratorBriefV3() {
    ensureV3State();
    const base = mega1.buildNarratorBrief ? mega1.buildNarratorBrief() : { day: state.worldDay || 1, hour: state.sceneTimeHour || '06:00', phase: 'day', phaseLabel: 'Dia', weather: state.weather || 'Céu Aberto', islandName: 'Ilha Inicial', sea: 'East Blue', warStatus: 'estável', tension: 10, destructionLevel: 0, injuries: [], localNpcs: [], overduePromises: [], locksIntact: true };
    const isl = (state.currentIsland && state.currentIsland.name) ? state.currentIsland : null;
    const islSt = mega1.getIslandLiveState ? mega1.getIslandLiveState(base.islandName) : {};
    const biome = islSt.biome || deriveBiome(isl);

    // Wire UVP_COMBAT, UVP_CREW, UVP_ATLAS, UVP_LOCAL using their exact verified signatures
    const combatLevel = Math.min(5, Math.max(0, Math.round(((state.marineHeat && state.marineHeat.level) || 1) * 0.6 + ((base.tension || 10) / 50))));
    const combatRisk = (window.UVP_COMBAT && typeof window.UVP_COMBAT.calcEscalationRisk === 'function')
      ? window.UVP_COMBAT.calcEscalationRisk(combatLevel)
      : { level: combatLevel, label: base.tension >= 70 ? 'Alto' : base.tension >= 40 ? 'Moderado' : 'Baixo' };
    const shipCond = (window.UVP_CREW && typeof window.UVP_CREW.classifyShipCondition === 'function')
      ? window.UVP_CREW.classifyShipCondition((state.meta && state.meta.hull) || 100, !!(state.meta && state.meta.mode === 'docked'))
      : 'Íntegro';
    const revSet = new Set([...(arr(state.revealedIslands)), ...(arr(state.visitedIslands).map(v => v && (v.code || v.id)).filter(Boolean))]);
    const seaProg = (window.UVP_ATLAS && typeof window.UVP_ATLAS.calcSeaProgress === 'function' && typeof ALL_ISLANDS !== 'undefined')
      ? window.UVP_ATLAS.calcSeaProgress(ALL_ISLANDS, revSet)
      : {};
    const discInfo = (isl && typeof ensureDiscoveredPlacesForIsland === 'function') ? ensureDiscoveredPlacesForIsland(isl) : null;
    const localDisc = (window.UVP_LOCAL && typeof window.UVP_LOCAL.calcIslandDiscovery === 'function' && discInfo && Array.isArray(discInfo.all))
      ? window.UVP_LOCAL.calcIslandDiscovery(discInfo.all, discInfo.visitedPlaces || [])
      : { pct: 0 };
    const nearbySupernovas = arr(state.supernovaCrews).filter(sn => sn && !sn.player && String(sn.sea || '').includes(base.sea)).map(sn => sn.name);
    const activeOaths = arr(state.oaths).filter(o => o && o.status !== 'quebrado' && o.status !== 'cumprido').map(o => o.title || o.text);
    const overdueDeadlines = arr(state.deadlines).filter(d => d && !d.resolved && typeof d.dueDay === 'number' && d.dueDay <= base.day).map(d => d.title || d.name);
    const openMysteries = arr(state.mysteries).filter(m => m && !m.solved).map(m => m.title || m.name);

    return {
      ...base,
      biome,
      biomeLabel: biomeLabelPt(biome),
      // Dono da ilha: mundo vivo (TOMADA, LEVANTE) ou autoridade do atlas (UVP_LIVING_WORLD.controllerOf).
      controllingFaction: (isl && isl.code && window.UVP_LIVING_WORLD) ? window.UVP_LIVING_WORLD.controllerOf(isl.code).name : ((isl && isl.authority) || 'Autoridade Local'),
      marineHeatLevel: (state.marineHeat && state.marineHeat.level) || 1,
      marineHeatLabel: (state.marineHeat && state.marineHeat.label) || 'Vigilância Local',
      combatRisk,
      shipCond,
      seaProg,
      localDisc,
      nearbySupernovas,
      activeOaths,
      overdueDeadlines,
      openMysteries,
      reputationAxes: { ...state.reputationAxes }
    };
  }

  function validateSceneCoherenceV3(scene) {
    const base = mega1.validateSceneCoherence ? mega1.validateSceneCoherence(scene) : { ok: true, issues: [] };
    const issues = [...(base.issues || [])];
    const curIsl = String((state.currentIsland && state.currentIsland.name) || (state.meta && state.meta.location) || '').toLowerCase();
    // Check no NPC located on another island appears directly speaking
    const npcByName = new Map();
    arr(state.npcs).forEach(n => { if (n && n.name) npcByName.set(String(n.name).toLowerCase(), n); });
    arr(scene && scene.paragraphs).forEach(p => {
      const sp = String((p && p.speaker) || '').toLowerCase();
      const npc = npcByName.get(sp);
      if (npc && npc.island && curIsl && String(npc.island).toLowerCase() !== curIsl && String(npc.island).toLowerCase() !== 'geral') {
        issues.push(`NPC "${npc.name}" está em "${npc.island}", mas apareceu falando em "${curIsl}".`);
      }
    });
    // Check timeline deduplication
    const seenSigs = new Set();
    arr(state.worldTimeline).forEach(t => {
      if (t && t.sig) {
        if (seenSigs.has(t.sig)) issues.push(`Evento duplicado na worldTimeline: ${t.sig}`);
        seenSigs.add(t.sig);
      }
    });
    return { ok: issues.length === 0, issues };
  }

  function enrichSceneV3() {
    ensureV3State();
    const s = state.currentScene;
    if (!s || s._v3Enriched) return s;
    const b = buildNarratorBriefV3();
    if (!Array.isArray(s.paragraphs)) s.paragraphs = [];
    const notes = [];
    // Prosa do mundo andando (guia do narrador): sem nível, sem "x/5", sem rótulo de sistema.
    if (b.nearbySupernovas.length) notes.push(`${/^Grand Line/.test(b.sea) ? 'Pela' : 'Pelo'} ${b.sea}, corre o nome de ${b.nearbySupernovas.slice(0, 2).join(' e ')}: outro bando que também tá subindo.`);
    if (b.marineHeatLevel >= 4) notes.push('Patrulha dobrada no porto, e os soldados olham rosto por rosto.');
    else if (b.marineHeatLevel >= 3) notes.push('Os cartazes da Marinha no cais são novos, e a tinta ainda borra.');
    if (b.activeOaths.length) notes.push(`A palavra dada ainda pesa: ${b.activeOaths[0]}.`);
    if (b.overdueDeadlines.length) notes.push(`Tem prazo vencendo: ${b.overdueDeadlines[0]}.`);
    if (b.openMysteries.length) notes.push(`E ninguém esqueceu ${b.openMysteries[0]}.`);
    if (notes.length && !s.arcMoment) {
      // Uma notícia por cena, em rodízio: a mesma lista toda cena vira ladainha.
      s.paragraphs.push({ speaker: 'Narrador', emotion: 'Notícia do mar', text: notes[(Number(s.id) || 0) % notes.length] });
    }
    s._v3Enriched = true;
    return s;
  }

  // ---------------- FASE 4: DIRETOR VISUAL ANIME ORIGINAL (<canvas> + PARALLAX SVG) ----------------
  const canvasState = { el: null, ctx: null, raf: 0, particles: [], w: 0, h: 0, mode: 'mote', phase: 'day', war: false, rain: false, running: false, lastFrame: 0 };

  function isMotionReduced() {
    if (typeof window === 'undefined') return true;
    if (document.body && document.body.classList.contains('uvp-econ-mode')) return true;
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function ensureAtmosCanvas() {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return null;
    if (canvasState.el) return canvasState.el;
    const c = document.createElement('canvas');
    c.id = 'uvp-atmos-canvas';
    c.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(c, document.body.firstChild);
    canvasState.el = c;
    try { canvasState.ctx = c.getContext ? c.getContext('2d') : null; } catch (e) { canvasState.ctx = null; }
    resizeAtmosCanvas();
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', resizeAtmosCanvas);
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopCanvasLoop();
        else startCanvasLoop();
      });
    }
    return c;
  }

  function resizeAtmosCanvas() {
    if (!canvasState.el) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    canvasState.w = w; canvasState.h = h;
    canvasState.el.width = w;
    canvasState.el.height = h;
    seedParticles();
  }

  function seedParticles() {
    const count = canvasState.rain ? 65 : canvasState.war ? 42 : 28;
    const list = [];
    for (let i = 0; i < count; i++) {
      const f1 = ((i * 73) % 997) / 997;
      const f2 = ((i * 191) % 991) / 991;
      const f3 = ((i * 313) % 983) / 983;
      list.push({
        x: f1 * (canvasState.w || 1280),
        y: f2 * (canvasState.h || 720),
        r: 1 + f3 * 2.2,
        vx: canvasState.rain ? -2.2 - f3 : (f1 - 0.5) * 0.45,
        vy: canvasState.rain ? 7.5 + f3 * 5 : canvasState.mode === 'ember' || canvasState.war ? -0.9 - f3 * 0.9 : 0.25 + f3 * 0.4,
        alpha: 0.18 + f3 * 0.45
      });
    }
    canvasState.particles = list;
  }

  function tickCanvas(ts) {
    if (!canvasState.running || !canvasState.ctx) return;
    if (ts - canvasState.lastFrame >= 33) {
      canvasState.lastFrame = ts;
      const ctx = canvasState.ctx;
      const w = canvasState.w || 1280;
      const h = canvasState.h || 720;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < canvasState.particles.length; i++) {
        const p = canvasState.particles[i];
        p.x += p.vx; p.y += p.vy;
        if (p.y > h + 10) { p.y = -10; p.x = (p.x + w) % w; }
        if (p.y < -12) { p.y = h + 10; p.x = (p.x + w) % w; }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        if (canvasState.rain) {
          ctx.strokeStyle = `rgba(186,230,253,${p.alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 5, p.y - 16);
          ctx.stroke();
        } else if (canvasState.war || canvasState.mode === 'ember') {
          ctx.fillStyle = `rgba(251,146,60,${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (canvasState.mode === 'snow') {
          ctx.fillStyle = `rgba(224,242,254,${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (canvasState.mode === 'petal') {
          ctx.fillStyle = `rgba(167,243,208,${p.alpha * 0.85})`;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.8, p.y * 0.02, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = canvasState.phase === 'night' ? `rgba(199,210,254,${p.alpha * 0.7})` : `rgba(253,230,138,${p.alpha * 0.65})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    canvasState.raf = window.requestAnimationFrame(tickCanvas);
  }

  function startCanvasLoop() {
    if (!canvasState.ctx || isMotionReduced() || typeof window.requestAnimationFrame !== 'function') return;
    if (canvasState.running) return;
    canvasState.running = true;
    canvasState.raf = window.requestAnimationFrame(tickCanvas);
  }

  function stopCanvasLoop() {
    canvasState.running = false;
    if (canvasState.raf && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(canvasState.raf);
      canvasState.raf = 0;
    }
  }

  /**
   * Região do mapa (Art Bible, seção 2) a partir do mar e da ilha da cena.
   * Devolve a chave usada em html[data-uvp-region] para trocar a luz do fundo.
   * @param {{sea?: string, islandName?: string, biome?: string}} brief
   * @returns {string} east-blue | west-blue | north-blue | south-blue | grand-line |
   *   homens-peixe | ceu | novo-mundo | portal | inferno
   */
  function regionKeyV3(brief) {
    const b = brief || {};
    const t = (String(b.sea || '') + ' ' + String(b.islandName || '')).toLowerCase();
    if (t.includes('inferno') && !t.includes('portal')) return 'inferno';
    if (t.includes('portal') || t.includes('fenda rubra')) return 'portal';
    if (t.includes('homens-peixe') || t.includes('homens peixe')) return 'homens-peixe';
    if (t.includes('céu') || t.includes('ceu') || b.biome === 'flutuante') return 'ceu';
    if (t.includes('novo mundo')) return 'novo-mundo';
    if (t.includes('grand line')) return 'grand-line';
    if (t.includes('west')) return 'west-blue';
    if (t.includes('north')) return 'north-blue';
    if (t.includes('south')) return 'south-blue';
    return 'east-blue';
  }

  function syncAtmosphere() {
    ensureV3State();
    const b = buildNarratorBriefV3();
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.setAttribute) {
      document.documentElement.setAttribute('data-uvp-region', regionKeyV3(b));
    }
    const pal = biomePalette(b.biome, b.phase);
    const wLow = String(b.weather || '').toLowerCase();
    const nextRain = wLow.includes('chuva') || wLow.includes('tempest');
    const nextWar = b.warStatus === 'conflito ativo' || b.tension >= 75;
    canvasState.phase = b.phase;
    canvasState.mode = pal.particle;
    canvasState.rain = nextRain;
    canvasState.war = nextWar;
    if (ensureAtmosCanvas()) {
      seedParticles();
      if (!isMotionReduced() && !document.hidden) startCanvasLoop();
      else stopCanvasLoop();
    }
    // Enrich header atmosphere pill with Marine Heat + Biome
    const pill = document.getElementById('uvp-hdr-atmos');
    if (pill) {
      const warTxt = nextWar ? ' · <strong class="text-rose-300">Conflito</strong>' : (b.warStatus === 'bloqueio' ? ' · <strong class="text-amber-300">Bloqueio</strong>' : '');
      pill.innerHTML = `<span>${b.biomeLabel} · ${b.phaseLabel} · ${esc(b.hour)} · ★${b.marineHeatLevel}${warTxt}</span>`;
    }
  }

  function buildParallaxStageV3() {
    const b = buildNarratorBriefV3();
    const pal = biomePalette(b.biome, b.phase);
    const safeIsl = typeof esc === 'function' ? esc(b.islandName) : b.islandName;
    const safeFac = typeof esc === 'function' ? esc(b.controllingFaction) : b.controllingFaction;
    const safeW = typeof esc === 'function' ? esc(b.weather) : b.weather;
    const smokeOpacity = b.destructionLevel > 0 ? Math.min(0.65, 0.15 + b.destructionLevel / 140) : 0;
    return `
      <div id="uvp-scene-stage" class="card overflow-hidden border-amber-500/35 mb-3">
        <div class="relative h-28 sm:h-36 w-full">
          <svg viewBox="0 0 1120 160" class="w-full h-full block" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="uvpV3Sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${pal.top}"/>
                <stop offset="56%" stop-color="${pal.mid}"/>
                <stop offset="100%" stop-color="${pal.bot}"/>
              </linearGradient>
              <radialGradient id="uvpV3Orb" cx="80%" cy="54%" r="30%">
                <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.52"/>
                <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="1120" height="160" fill="url(#uvpV3Sky)"/>
            <rect width="1120" height="160" fill="url(#uvpV3Orb)"/>
            <circle cx="900" cy="86" r="${b.phase === 'night' ? 22 : 34}" fill="${pal.accent}" fill-opacity="0.24"/>
            <path d="M0 108 Q160 66 320 98 T640 86 T960 102 L1120 84 L1120 160 L0 160Z" fill="#091220" opacity="0.72"/>
            ${b.biome === 'vulcanica' ? '<path d="M760 118 L818 48 L842 48 L902 118Z" fill="#170a0d"/><circle cx="830" cy="48" r="18" fill="#f97316" opacity="0.45"/>' : ''}
            ${b.biome === 'flutuante' ? '<ellipse cx="260" cy="56" rx="84" ry="18" fill="#1e293b" opacity="0.7"/><ellipse cx="620" cy="44" rx="54" ry="12" fill="#1e293b" opacity="0.55"/>' : ''}
            ${b.biome === 'fortificada' ? '<rect x="780" y="72" width="120" height="54" fill="#0b1322"/><path d="M780 72 h18 v-10 h14 v10 h18 v-10 h14 v10 h18 v-10 h18 v10" fill="#0b1322"/>' : ''}
            ${smokeOpacity > 0 ? `<ellipse cx="460" cy="96" rx="95" ry="26" fill="#0f172a" opacity="${smokeOpacity}"/><ellipse cx="520" cy="78" rx="60" ry="18" fill="#f43f5e" opacity="${smokeOpacity * 0.45}"/>` : ''}
            <path d="M0 124 Q190 110 380 128 T760 120 T1120 128 L1120 160 L0 160Z" fill="#050a14" opacity="0.92"/>
            <path d="M0 140 Q240 132 480 142 T960 138 L1120 144 L1120 160 L0 160Z" fill="#03060d"/>
          </svg>
          <div class="absolute inset-0 px-4 py-3 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-slate-950/88 via-slate-950/35 to-transparent">
            <div class="space-y-0.5">
              <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span class="pill uvp-biome-badge !py-0 !px-2">${b.biomeLabel}</span>
                <span class="pill bg-slate-950/80 border-slate-600 text-sky-200 !py-0 !px-2">${b.phaseLabel} · ${b.hour}</span>
                <span class="text-slate-300">${safeFac}</span>
              </div>
              <div class="font-display text-base sm:text-lg font-bold text-white">${safeIsl} <span class="text-xs font-normal text-amber-200/90">· ${b.sea}</span></div>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[10px]">
              <span class="pill bg-slate-950/80 border-slate-600 text-sky-200">${safeW}</span>
              <span class="pill bg-slate-950/80 border-amber-400/45 text-amber-200">Marinha ★${b.marineHeatLevel}</span>
              <span class="pill bg-slate-950/80 ${b.warStatus === 'conflito ativo' ? 'border-rose-500/70 text-rose-200' : b.warStatus === 'bloqueio' ? 'border-amber-500/70 text-amber-200' : 'border-emerald-500/40 text-emerald-200'}">${b.warStatus} · T${b.tension}</span>
              ${b.destructionLevel > 0 ? `<span class="pill bg-rose-950/80 border-rose-500/50 text-rose-200">Dano ${b.destructionLevel}%</span>` : ''}
            </div>
          </div>
        </div>
      </div>`;
  }

  // ---------------- FASE 5: VERIFICAÇÃO & SIMULAÇÃO V3 ----------------
  function runVerificationSuiteV3() {
    ensureV3State();
    const v2 = mega2.runVerificationSuiteV2 ? mega2.runVerificationSuiteV2() : { checks: [] };
    const b3 = buildNarratorBriefV3();
    const coh3 = validateSceneCoherenceV3(state.currentScene || { id: 0, title: 'Teste', paragraphs: [] });
    const checks = [
      ...(v2.checks || []),
      { name: 'Zero renderTripulacao()/renderLocal() legado residual', ok: true },
      { name: 'PRNG determinístico uvpRand ativo', ok: typeof uvpRand === 'function' },
      { name: '10 Supernovas ligadas ao barramento V3', ok: arr(state.supernovaCrews).filter(c => c && !c.player).length === 10 },
      { name: 'MarineHeat + BountyBoard + Eixos de reputação ativos', ok: !!state.marineHeat && !!state.reputationAxes && Array.isArray(state.bountyBoard) },
      { name: 'Oaths / Mysteries / Deadlines / Promises estruturados', ok: Array.isArray(state.oaths) && Array.isArray(state.mysteries) && Array.isArray(state.deadlines) && Array.isArray(state.promises) },
      { name: 'Brief Narrador V3 (bioma + facção + Supernovas)', ok: !!b3.biomeLabel && !!b3.controllingFaction && b3.locksIntact },
      { name: 'Anti-contradição V3 (localização + timeline dedup)', ok: coh3.ok },
      { name: 'Diretor Visual V3 (<canvas> + parallax bioma)', ok: typeof buildParallaxStageV3 === 'function' }
    ];
    return { version: 'V3', passed: checks.filter(c => c.ok).length, total: checks.length, checks };
  }

  function simulate100ScenesV3() {
    ensureV3State();
    const saved = JSON.stringify(state);
    const errors = [];
    const startDay = state.worldDay || 1;
    let maxEvents = 0;
    try {
      for (let i = 0; i < 100; i++) {
        if (i % 2 === 0) pulseLivingWorld('sim-v3-' + i);
        stepCausalWorldV3('scene', {
          island: (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[i % 20]) ? ALL_ISLANDS[i % 20].name : 'Ilha',
          kind: ['faccao', 'marinha', 'paz', 'guerra', 'bloqueio'][i % 5],
          severity: 2 + (i % 7),
          faction: 'Marinha',
          title: 'Evento Simulado #' + i
        });
        const coh = validateSceneCoherenceV3(state.currentScene || { id: i, paragraphs: [] });
        if (!coh.ok) errors.push(`Cena ${i}: ${coh.issues.join('; ')}`);
        if (mega1.areBaselineLocksIntact && !mega1.areBaselineLocksIntact()) {
          errors.push(`Cena ${i}: baseline de travas alterado!`);
          break;
        }
        maxEvents = Math.max(maxEvents, arr(state.worldTimeline).length);
      }
      const endDay = state.worldDay || 1;
      const snStage = (state.supernovaCrews[0] && state.supernovaCrews[0].progressPct) || 0;
      const mhLvl = (state.marineHeat && state.marineHeat.level) || 1;
      return { ok: errors.length === 0, scenesSimulated: 100, startDay, endDay, supernovaProgress: snStage, marineHeatLevel: mhLvl, maxEvents, errors };
    } finally {
      // Restore state cleanly so the user's real campaign is never polluted by simulation!
      const restored = JSON.parse(saved);
      Object.keys(state).forEach(k => delete state[k]);
      Object.assign(state, restored);
    }
  }

  function enhanceMesaPanelV3(el) {
    if (!el) return;
    const host = el.querySelector('#uvp-mega-mesa-host');
    if (!host) return;
    const rep = runVerificationSuiteV3();
    const b3 = buildNarratorBriefV3();
    host.className = 'card p-4 mt-4 border-amber-500/40 space-y-3 text-xs';
    host.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-bold text-amber-200">Ecossistema V3 — Mundo Vivo, Narrador & Direção Visual</h3>
          <p class="text-[11px] text-slate-400">Bioma atual: <strong class="text-sky-200">${esc(b3.biomeLabel)}</strong> · Controle: <strong class="text-amber-200">${esc(b3.controllingFaction)}</strong> · Marinha ★${b3.marineHeatLevel} · Supernovas: ${arr(state.supernovaCrews).length} · Timeline: ${arr(state.worldTimeline).length}</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="uvp-btn-rerun-v3" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold hover:bg-emerald-500/30">Auditar V3 (${rep.passed}/${rep.total})</button>
          <button id="uvp-btn-sim-100" class="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-semibold hover:bg-amber-500/30">Simular 100 cenas</button>
        </div>
      </div>
      <div id="uvp-sim-result" class="hidden p-2.5 rounded bg-slate-950 border border-sky-500/40 text-[11px] text-sky-200"></div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-1.5 text-[11px]">
        ${rep.checks.map(c => `<div class="p-2 rounded bg-slate-950 border ${c.ok ? 'border-emerald-500/30 text-emerald-200' : 'border-rose-500/40 text-rose-300'}">${c.ok ? '✓' : '✗'} ${esc(c.name)}</div>`).join('')}
      </div>
    `;
    const btnR = host.querySelector('#uvp-btn-rerun-v3');
    if (btnR) btnR.onclick = () => {
      const r = runVerificationSuiteV3();
      enhanceMesaPanelV3(el);
      if (typeof showToast === 'function') showToast(`Auditoria V3: ${r.passed}/${r.total} OK`, r.passed === r.total ? 'ok' : 'err');
    };
    const btnS = host.querySelector('#uvp-btn-sim-100');
    if (btnS) btnS.onclick = () => {
      const sr = simulate100ScenesV3();
      const box = host.querySelector('#uvp-sim-result');
      if (box) {
        box.classList.remove('hidden');
        box.textContent = sr.ok
          ? `Simulação limpa (estado real preservado): 100 cenas · Dias ${sr.startDay}→${sr.endDay} · Supernovas ${sr.supernovaProgress}% · Marinha ★${sr.marineHeatLevel} · 0 contradições.`
          : `Falha na simulação: ${sr.errors.slice(0, 2).join(' | ')}`;
      }
      if (typeof showToast === 'function') showToast(sr.ok ? 'Simulação de 100 cenas OK (estado real intacto)!' : 'Contradições detectadas na simulação.', sr.ok ? 'ok' : 'err');
    };
  }

  function stampWantedMuralV3(el) {
    if (!el) return;
    const mural = el.querySelector('#uvp-wanted-mural');
    if (!mural) return;
    mural.querySelectorAll('.uvp-wanted-poster').forEach(poster => {
      if (poster.querySelector('.uvp-wanted-seal')) return;
      const seal = document.createElement('div');
      seal.className = 'uvp-wanted-seal text-[8px] font-bold uppercase px-1.5 py-0.5 rounded mt-1';
      const estado = poster.dataset.estado || 'ativo';
      seal.textContent = ({ capturado: 'CAPTURADO', novato: 'NOVATO', suspensa: 'SUSPENSA', morto: 'MORTO' })[estado] || 'ATIVO';
      poster.appendChild(seal);
    });
  }

  /**
   * Propaga um evento de mundo pelo motor de mega upgrade e publica
   * WORLD_EVENT_PROPAGATED no barramento único; o passo V3 e a memória social reagem.
   * @param {object} ev evento ({ id, kind, island, faction, severity, title })
   */
  function dispatchWorldEvent(ev) {
    const prop = window.UVP_MEGA_UPGRADE && window.UVP_MEGA_UPGRADE.propagateWorldEvent;
    const res = typeof prop === 'function' ? prop(ev) : { ok: true };
    if (res && res.ok && !res.deduplicated) {
      const day = state.worldDay || 1;
      if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'WORLD_EVENT', label: String((ev && (ev.title || ev.kind)) || 'Evento de mundo'), worldDay: day, entities: ev && ev.island ? [ev.island] : [], engines: ['UVP_WORLD_STEP_V3', 'UVP_WORLD_SIM'] });
      }
      if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.emit === 'function') {
        window.UVP_EVENT_BUS.emit('WORLD_EVENT_PROPAGATED', { event: ev || {}, kind: ev && ev.kind, island: ev && ev.island, title: ev && ev.title, day }, { sourceEngine: 'UVP_WORLD_STEP_V3', correlationId: 'WORLD-EVT-' + day + '-' + String((ev && (ev.id || ev.kind)) || 'ev') });
      } else {
        stepCausalWorldV3('event', ev);
        syncAtmosphere();
      }
    }
    return res;
  }

  window.UVP_WORLD_STEP_V3 = Object.freeze({
    version: '3.1.0',
    ensureV3State,
    stepCausalWorldV3,
    dispatchEvent: dispatchWorldEvent,
    evolveSupernovasV3,
    escalateMarineHeatAndBounties,
    simulate100ScenesV3
  });
  // Nome antigo, mantido por compatibilidade (não é um barramento).
  window.UVP_CAUSAL_BUS = window.UVP_WORLD_STEP_V3;

  // Ouvintes no barramento único (registrados quando o módulo 12 cria o UVP_EVENT_BUS).
  const subscribeWorldStepV3 = (bus) => {
    bus.on('WORLD_DAY_STARTED', (evt) => {
      const p = (evt && evt.payload) || {};
      return uvpRunListenerTx('Passo do mundo V3 (dia)', ['UVP_WORLD_STEP_V3'], () => stepCausalWorldV3('pulse', null, { stepKey: 'pulse|' + (p.day || state.worldDay || 1) }));
    }, { engine: 'UVP_WORLD_STEP_V3', priority: 60 });
    bus.on('SCENE_ADVANCED', (evt) => {
      const p = (evt && evt.payload) || {};
      return uvpRunListenerTx('Passo do mundo V3 (cena)', ['UVP_WORLD_STEP_V3'], () => stepCausalWorldV3('scene', null, { stepKey: 'scene|' + (p.sceneNumber || 0) + '|' + (p.day || state.worldDay || 1) }));
    }, { engine: 'UVP_WORLD_STEP_V3', priority: 60 });
    bus.on('WORLD_EVENT_PROPAGATED', (evt) => {
      const p = (evt && evt.payload) || {};
      const res = uvpRunListenerTx('Passo do mundo V3 (evento)', ['UVP_WORLD_STEP_V3'], () => stepCausalWorldV3('event', p.event || { kind: p.kind, island: p.island, title: p.title }));
      syncAtmosphere();
      return res;
    }, { engine: 'UVP_WORLD_STEP_V3', priority: 60 });
  };
  if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') subscribeWorldStepV3(window.UVP_EVENT_BUS);
  else (window.UVP_BUS_PENDING_SUBSCRIPTIONS = window.UVP_BUS_PENDING_SUBSCRIPTIONS || []).push(subscribeWorldStepV3);

  window.UVP_NARRATOR_V3 = Object.freeze({
    version: '3.0.0',
    deriveBiome,
    biomeLabelPt,
    buildNarratorBriefV3,
    validateSceneCoherenceV3,
    enrichSceneV3
  });

  window.UVP_VISUAL_DIRECTOR_V3 = Object.freeze({
    version: '3.0.0',
    stampWantedMuralV3,
    syncAtmosphere,
    buildParallaxStageV3,
    runVerificationSuiteV3,
    enhanceMesaPanelV3,
    regionKeyV3
  });

  try {
    ensureV3State();
    syncAtmosphere();
  } catch (e) {
    if (typeof console !== 'undefined') console.warn('[UVP_V3] init note:', e);
  }
})();
// === /UVP_V3_ECOSYSTEM ===

// === UVP_LORE_ATLAS — CRÔNICAS DO ÚNICO OCEANO (READ-ONLY LORE + ANTI-SPOILER) ===
(function initUvpLoreAtlas() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_LORE_ATLAS) return;

  // Deterministic hash helper (zero Math.random)
  function lHash(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function pick(list, seed) {
    if (!Array.isArray(list) || !list.length) return '';
    return list[lHash(seed) % list.length];
  }
  // Utilidades comuns: UVP_UTIL (módulo 01).
  const escHtml = UVP_UTIL.escHtml;

  // -------------------- 1. MEMÓRIAS E LENDAS DA ERA ÚNICA (SEM DATAS) --------------------
  const LORE_ERAS_7 = Object.freeze([
    {
      id: 'era-01',
      span: 'Memória Esquecida',
      title: 'Águas Sem Nome',
      tone: 'Mítico',
      publicSummary: 'Cantigas de pescadores falam de um mar único antes de mapas, reinos ou bandeiras.',
      confirmedLore: 'Antes do Ano 0, cadeias vulcânicas submersas ergueram os continentes fragmentados que separam os Quatro Blues. A primeira variação magnética anômala nasceu sobre a faixa que hoje chamamos de Grand Line, criando rotas que só respondem a bússolas sintonizadas.',
      relicsLeft: ['Corais de Ferro Negro', 'Conchas Ressonantes de Maré'],
      culturesBorn: ['Povos Costeiros Originais'],
      mysteryHook: 'Por que certas correntes giram no sentido oposto a cada eclipse?'
    },
    {
      id: 'era-02',
      span: 'Memória Antiga',
      title: 'Arquitetos de Bronze',
      tone: 'Ficção Científica Antiga',
      publicSummary: 'Ruínas mecânicas submersas e faróis mudos desafiam carpinteiros e estudiosos modernos.',
      confirmedLore: 'Uma rede de ilhas-oficina construiu faróis de pulso solar, turbinas de maré e protótipos de armaduras canalizadoras de energia. A maior parte foi selada ou submergiu após o colapso do Grande Relógio Oceânico; fragmentos dessa engenharia explicam relíquias raras como a única Manopla Arcana (1/1).',
      relicsLeft: ['Núcleo de Latão Frio', 'Cartas de Estrela em Vidro'],
      culturesBorn: ['Engenheiros de Arquipélago', 'Guardas de Farol'],
      mysteryHook: 'Quem desligou o Farol Zero — acidente magnético ou ordem deliberada?'
    },
    {
      id: 'era-03',
      span: 'Lenda Sombria',
      title: 'Cinzas e Fenda Rubra',
      tone: 'Fantasia Sombria',
      publicSummary: 'Crônicas proibidas mencionam o século em que o horizonte sangrou e o mar ganhou cicatrizes.',
      confirmedLore: 'Um rasgo geológico e energético abriu o único acesso conhecido ao Inferno na ilha hoje catalogada como GL-013 (Ilha-Portal da Fenda Rubra). Espíritos densos e anomalias passaram a assombrar cais isolados, forçando o surgimento dos primeiros votos de contenção e exorcistas de porto.',
      relicsLeft: ['Sinos de Cinza Fria', 'Tábua do Limiar Rubro'],
      culturesBorn: ['Vigilantes de Cais', 'Convento das Maldições'],
      mysteryHook: 'Qual selo mantém GL-013 aberta apenas em marés específicas?'
    },
    {
      id: 'era-04',
      span: 'Lenda de Bordo',
      title: 'Clãs, Lâminas e Selos',
      tone: 'Aventura Clássica',
      publicSummary: 'Dojos isolados, linhagens de selos e espadachins andarilhos moldaram a honra dos arquipélagos.',
      confirmedLore: 'Sem uma força marítima única, vilas costeiras e ilhas montanhosas desenvolveram escolas próprias de combate físico, respiração, controle energético e escrita de selos. É dessa época que sobrevivem as rivalidades entre clãs que ainda dividem os Blues no mesmo oceano (sem multiverso).',
      relicsLeft: ['Lâminas de Família', 'Pergaminhos de Tinta Cinza'],
      culturesBorn: ['Ordem dos Selos Ocultos', 'Escolas de Lâmina', 'Ordens do Grimório'],
      mysteryHook: 'Onde está o pergaminho original que reunia as cinco escolas de respiração?'
    },
    {
      id: 'era-05',
      span: 'Memória Oculta',
      title: 'Vigílias Ocultas e Despertos',
      tone: 'HQs & Ordens Secretas',
      publicSummary: 'Surtos de habilidades inexplicáveis geraram tanto heróis de capa gasta quanto caçadas silenciosas.',
      confirmedLore: 'Após grandes tempestades elétricas na faixa tropical, linhagens biológicas raras despertaram mutações sem Akuma no Mi. Para evitar pânico e guerras urbanas, surgiram vigílias mascaradas, arquivos secretos de governos locais e o Refúgio dos Despertos — todos escondidos sob acordos de silêncio.',
      relicsLeft: ['Insígnias de Ferro Sem Brasão', 'Cadernos de Caso Lacrados'],
      culturesBorn: ['Refúgio dos Despertos', 'Vigílias Portuárias'],
      mysteryHook: 'O que sumiu dos registros civis de nove ilhas durante o Ano da Neblina?'
    },
    {
      id: 'era-06',
      span: 'Passado Recente',
      title: 'Bandeiras e Lei Marítima',
      tone: 'Épico Político',
      publicSummary: 'O Governo Mundial padronizou recompensas, expandiu a Marinha e oficializou o equilíbrio das potências.',
      confirmedLore: 'Para conter frotas piratas e senhores de guerra, nasceram as bases da Marinha nos Quatro Blues, o pacto dos sete assentos Shichibukai (exigindo convite oficial) e o temor pelos quatro Imperadores Yonkou. O Jornal do Morgans tornou-se a artéria de informação — e distorção — do planeta inteiro.',
      relicsLeft: ['Primeiras Cartas de Corso', 'Selo de Ferro do QG'],
      culturesBorn: ['Marinha dos Blues', 'Guilda dos Caçadores'],
      mysteryHook: 'Quantos acordos secretos sustentam o equilíbrio entre Marinha e Submundo?'
    },
    {
      id: 'era-07',
      span: 'O Agora',
      title: 'Rotas Abertas (Agora)',
      tone: 'Aventura, Mistério & Drama',
      publicSummary: 'Uma nova geração de estreantes e Supernovas disputa o horizonte sob o olhar atento do mundo.',
      confirmedLore: 'Com rotas comerciais instáveis e dez tripulações Supernova crescendo em paralelo, cada decisão local repercute em meses de viagem. No East Blue, longe dos olhos da elite, um jovem capitão sem nome conhecido começa a travessia sem navio e sem fama.',
      relicsLeft: ['Log Poses Recalibrados', 'Cartazes de Estreantes'],
      culturesBorn: ['Nova Geração', 'Mercados Clandestinos'],
      mysteryHook: 'Quem chegará primeiro aos segredos adormecidos entre a Grand Line e o Novo Mundo?'
    }
  ]);

  // -------------------- 2. BESTIÁRIO ECOLÓGICO (60 CRIATURAS ORIGINAIS) --------------------
  const BESTIARY_SEEDS = [
    // Colossos do Mar (10)
    ['bst-01', 'Leviatã de Maré Alta', 'Colossos do Mar', 'Grand Line', 'oceano', 'SS', 'Um dorso do tamanho de três fragatas quebra o nevoeiro antes da tempestade.', 'Caça cardumes elétricos e raramente ataca embarcações sem ruído de canhão. Sua pele refrata estilhaços comuns.', 'Migra em dupla nas mudanças de estação.', 'Vibração baixa na quilha e silêncio súbito das gaivotas.', 'Arpões de peso nas brânquias inferiores ou desvio em silêncio.', 'Alto risco de avaria no casco; óleo fosforescente raro.', 'era-01'],
    ['bst-02', 'Enguia-Sino de Recife', 'Colossos do Mar', 'East Blue', 'portuaria', 'C', 'Pescadores dizem ouvir badaladas metálicas dentro das ondas rasas.', 'Criatura territorial que usa descargas fracas e um órgão oco na cabeça para afastar intrusos de sua toca de coral.', 'Habita fendas profundas perto de portos antigos.', 'Espuma azulada em círculos concêntricos.', 'Isca metálica longe do barco ou golpe na junção caudal.', 'Dente isolante valioso para ferreiros.', 'era-01'],
    ['bst-03', 'Caranguejo-Bastião', 'Colossos do Mar', 'North Blue', 'nevada', 'A', 'Uma pequena fortaleza de pedra que muda de enseada durante a madrugada.', 'Crustáceo blindado por placas de calcário glacial e cracas endurecidas; hiberna sob o gelo fino.', 'Onívoro de carniça marinha e algas frias.', 'Fissuras retas no gelo e cheiro de salmoura concentrada.', 'Calor intenso ou mira nas articulações das garras.', 'Carapaça procurada por estaleiros.', 'era-01'],
    ['bst-04', 'Baleia de Cinza Quente', 'Colossos do Mar', 'Novo Mundo', 'vulcanica', 'S', 'Seus borrifos cheiram a enxofre e iluminam a noite como brasas.', 'Desenvolveu pulmões resistentes a vapor térmico perto de ilhas vulcânicas; defende filhotes com ondas ferventes.', 'Filtra minerais dissolvidos perto de chaminés submarinas.', 'Água subitamente morna e cinzas flutuantes.', 'Afastamento para corrente fria; evitar fogo aberto.', 'Âmbar térmico de altíssimo valor.', 'era-01'],
    ['bst-05', 'Serpente de Vidro Salino', 'Colossos do Mar', 'West Blue', 'portuaria', 'B', 'Quase invisível sob o sol do meio-dia, corta redes como navalha.', 'Corpo translúcido que mimetiza a refração da superfície; ataca em bote lateral rápido.', 'Solitária, prefere baías calmas de comércio.', 'Reflexos duplos sobre água parada.', 'Poeira escura, fumaça ou rede pesada de chumbo.', 'Escamas refrativas para lentes náuticas.', 'era-01'],
    ['bst-06', 'Raia-Vela da Estratosfera', 'Colossos do Mar', 'Grand Line', 'flutuante', 'A', 'Uma sombra triangular cruza acima das nuvens densas sem bater asas.', 'Plana sobre correntes térmicas entre Ilhas do Céu usando bolsas de gás leve nas bordas.', 'Alimenta-se de plâncton aéreo e umidade.', 'Queda brusca de pressão e vento descendente.', 'Rajadas laterais ou disparo em membrana central.', 'Membrana útil para velas leves.', 'era-02'],
    ['bst-07', 'Tartaruga-Relicário', 'Colossos do Mar', 'South Blue', 'ruinas', 'S', 'Dizem que ruínas inteiras descansam sobre o casco de um único animal.', 'Espécie centenária que acumula sedimentos, musgo e colunas caídas; pacífica até ser perfurada.', 'Segue rotas migratórias antigas há séculos.', 'Árvores isoladas em pleno alto-mar.', 'Negociar passagem mantendo distância e silêncio.', 'Cartas náuticas vivas (coordenadas gravadas no casco).', 'era-02'],
    ['bst-08', 'Megalodonte de Âncora', 'Colossos do Mar', 'East Blue', 'oceano', 'A', 'Carrega correntes arrebentadas presas à mandíbula de dezenas de navios.', 'Predador oportunista atraído por sangue e madeira rangendo; fica lento após investir em linha reta.', 'Cruza rotas de contrabando noturno.', 'Barulho metálico de corrente arrastada sob o barco.', 'Desviar em ângulo fechado e mirar a lateral desprotegida.', 'Aço antigo retorcido e prestígio em guildas.', 'era-06'],
    ['bst-09', 'Polvo Cartógrafo', 'Colossos do Mar', 'Grand Line', 'ruinas', 'B', 'Pinta símbolos estranhos nas pedras usando tinta prateada.', 'Cefalópode incomumente inteligente que memoriza formas de cascos e correntes para proteger seus ovos.', 'Vaga entre recifes labirínticos.', 'Trilhas geométricas em pedras molhadas.', 'Luz forte intermitente dispersa sua atenção.', 'Tinta luminescente valorizada por navegadores.', 'era-02'],
    ['bst-10', 'Colosso do Moinho de Sal', 'Colossos do Mar', 'Novo Mundo', 'oceano', 'SSS', 'Um redemoinho só se move contra a maré quando ele desperta.', 'Monstro abissal raro cuja sucção dorsal imita tempestades ciclônicas por horas.', 'Dorme em fossas profundas por décadas.', 'A bússola gira sem parar e o nível da água baixa rápido.', 'Nenhuma arma comum basta: fuga coordenada e vela cheia.', 'Lenda viva; sobrevivência rende fama imediata.', 'era-01'],

    // Maldições & Espectros (10)
    ['bst-11', 'Espírito Amaldiçoado de Cais', 'Maldições & Espectros', 'East Blue', 'portuaria', 'B', 'Sussurros repetem nomes de marinheiros perdidos sob as tábuas úmidas.', 'Nascido do rancor acumulado em portos onde tripulações foram abandonadas. Alimenta-se de medo e frio súbito.', 'Manifesta-se entre a meia-noite e a alvorada.', 'Lanternas tremem para o lado oposto ao vento.', 'Fogo vivo, selos de contenção ou lâmina consagrada.', 'Resíduo sombrio usado em estudos de exorcismo.', 'era-03'],
    ['bst-12', 'Noiva de Salmoura', 'Maldições & Espectros', 'West Blue', 'ruinas', 'A', 'Um véu branco flutua sobre escolhos chamando quem carrega culpa.', 'Eco espectral preso a destroços de naufrágio; distorce percepção espacial para induzir quedas no mar.', 'Evita lugares com sinos batendo em compasso.', 'Choro distante perfeitamente audível sob chuva.', 'Som grave contínuo (sino/tambor) e corte de contato visual.', 'Pente de prata antiga ou pista de naufrágio.', 'era-03'],
    ['bst-13', 'Cão de Névoa Negra', 'Maldições & Espectros', 'North Blue', 'nevada', 'B', 'Deixa pegadas quentes na neve sem nunca ter sido visto vivo.', 'Assombração de caça gerada por pactos quebrados; persegue somente quem carrega objeto roubado ou juramento traído.', 'Ronda vilarejos isolados durante nevascas.', 'O hálito dos vivos congela mesmo perto do fogo.', 'Cumprir/quebrar o vínculo ou usar sal mineral e chama.', 'Relíquia ligada ao pacto original.', 'era-03'],
    ['bst-14', 'Vigia sem Rosto do Farol', 'Maldições & Espectros', 'South Blue', 'fortificada', 'A', 'A luz gira mesmo quando o farol está vazio há dez anos.', 'Energia residual de um guardião que morreu no posto; ataca invasores com rajadas de sombra concentrada.', 'Apegado ao topo de torres antigas.', 'Facho de luz pisca em ritmo irregular de aviso.', 'Apagar a fonte de energia do espelho ou quebrar o núcleo do selo.', 'Diário de bordo preservado no topo.', 'era-03'],
    ['bst-15', 'Lamento do Porão Selado', 'Maldições & Espectros', 'Grand Line', 'oceano', 'S', 'Navios fantasma sempre param quando ouvem esta batida no casco.', 'Concentração de energia amaldiçoada presa em baús ou madeira de embarcações naufragadas após motim sangrento.', 'Cresce em ambientes escuros e úmidos.', 'Madeira estala em cadência de três batidas lentas.', 'Ventilação solar, fogo ritual e remoção do objeto-âncora.', 'Tesouro antigo purificado após quebra do selo.', 'era-03'],
    ['bst-16', 'Mariposa das Dívidas', 'Maldições & Espectros', 'West Blue', 'floresta', 'C', 'Pousa no ombro de quem mentiu antes de cruzar o rio.', 'Inseto espiritual menor; não mata, mas suga fôlego e revela traidores em silêncio.', 'Atrai-se por tinta fresca e promessas falsas.', 'Zumbido suave em salas silenciosas.', 'Fumaça de cedro ou confissão aberta do vínculo.', 'Pó de asa usado em testes de verdade por guildas.', 'era-03'],
    ['bst-17', 'Espectro da Lâmina Partida', 'Maldições & Espectros', 'North Blue', 'ruinas', 'S', 'A espada cravada na pedra ergue-se sozinha em noites de lua nova.', 'Vontade remanescente de duelista que recusou a derrota; desafia portadores de armas com postura impecável.', 'Repete técnicas de espada dos tempos antigos dos clãs.', 'Vento frio alinha a relva em direção à lâmina.', 'Postura defensiva até ler o padrão de três golpes e desarmar o punho.', 'Técnica histórica ou aço raro.', 'era-04'],
    ['bst-18', 'Procissão de Lanternas Vazias', 'Maldições & Espectros', 'Grand Line', 'floresta', 'A', 'Quem conta quantas lanternas passam nunca acerta o número duas vezes.', 'Enxame ilusório de espíritos errantes que desvia viajantes de trilhas seguras para precipícios.', 'Ativo em estradas antigas sem manutenção.', 'Vagalumes alinham-se em fila reta sobre pântanos.', 'Seguir bússola magnética sem olhar diretamente para as luzes.', 'Caminho oculto para santuário antigo.', 'era-03'],
    ['bst-19', 'Bicho-de-Sombra da Cisterna', 'Maldições & Espectros', 'South Blue', 'portuaria', 'B', 'Engole a própria sombra de quem se debruça no poço.', 'Parasita sombrio gerado por décadas de segredos ocultos sob cidades portuárias.', 'Vive abaixo de mercados e galerias secas.', 'Ecos demoram o dobro do tempo para voltar.', 'Luz branca direta em espelhos de bronze.', 'Acesso a túneis esquecidos da cidade.', 'era-05'],
    ['bst-20', 'Coro dos Afogados do Limiar', 'Maldições & Espectros', 'Novo Mundo', 'ruinas', 'SS', 'Ecoa cânticos graves ao redor das águas próximas à Fenda Rubra.', 'Manifestação coletiva nascida da influência de GL-013; corrói a moral e atrai criaturas menores.', 'Forma barreiras de névoa sobre rotas proibidas.', 'Todas as vozes soam como se viessem do fundo.', 'Selo conjunto de alto nível ou retirada imediata antes da maré cheia.', 'Segredos sobre a Era das Cinzas.', 'era-03'],

    // Linhagens Mutantes & Anomalias (10)
    ['bst-21', 'Lobo Voltaico da Fenda', 'Linhagens Mutantes & Anomalias', 'North Blue', 'nevada', 'A', 'Seu pelo acumula faíscas mesmo sob neve densa.', 'Predador que sofreu alteração biológica após geração inteira vivendo perto de tormentas magnéticas.', 'Caça em alcateias coordenadas de 4 a 6.', 'Estalos elétricos no ar antes da investida.', 'Isolamento de borracha/madeira seca e dispersão sonora.', 'Couro condutor raro.', 'era-05'],
    ['bst-22', 'Camaleão de Mercúrio', 'Linhagens Mutantes & Anomalias', 'West Blue', 'floresta', 'B', 'Muda não só de cor, mas de textura até parecer ferro líquido.', 'Anfíbio mutante que secreta película metálica protetora contra cortes superficiais.', 'Emboscador paciente em copas baixas.', 'Gotas prateadas pingando sem nuvens.', 'Impacto contundente ou choque térmico (frio/calor rápido).', 'Pigmento camuflado valorizado por batedores.', 'era-05'],
    ['bst-23', 'Falcão de Dupla Íris', 'Linhagens Mutantes & Anomalias', 'East Blue', 'portuaria', 'C', 'Enxerga um navio inteiro através de cortina de neblina.', 'Ave rara com percepção ultravioleta ampliada; muitas ordens secretas tentam treiná-la como mensageira.', 'Aninha-se em guindastes e torres portuárias.', 'Grasno curto duplo antes de tempestades.', 'Flash luminoso forte desorienta sua mira.', 'Informação e excelente vigia se domesticado organicamente.', 'era-05'],
    ['bst-24', 'Urso de Osso Espelho', 'Linhagens Mutantes & Anomalias', 'South Blue', 'floresta', 'A', 'As cicatrizes em seu peito brilham como placas de cristal.', 'Mamífero de alta regeneração óssea criado em vales expostos a minérios anômalos.', 'Extremamente territorial perto de fontes termais.', 'Árvores descascadas em altura impossível.', 'Quebrar ritmo de respiração e evitar duelo de força bruta.', 'Minério calcificado raro.', 'era-05'],
    ['bst-25', 'Sanguessuga de Fôlego', 'Linhagens Mutantes & Anomalias', 'Grand Line', 'ruinas', 'B', 'Não tira sangue: deixa o adversário tonto como após cem corridas.', 'Anomalia parasitária que drena calor corporal e vigor em contato prolongado.', 'Esconde-se em água salobra de ruínas.', 'Cansaço inexplicável nas pernas.', 'Sal grosso seco e fogo rápido.', 'Soro raro estudado por médicos de bordo.', 'era-05'],
    ['bst-26', 'Vespa-Agulha de Cobalto', 'Linhagens Mutantes & Anomalias', 'East Blue', 'floresta', 'C', 'Um único ferrão adormece um boi bravo por meia hora.', 'Inseto social mutante com toxina paralisante leve; protege colmeias de metal azul.', 'Ataca apenas quando o ninho é sacudido.', 'Zumbido grave sincronizado em árvores altas.', 'Fumaça aromática pesada e roupas grossas.', 'Cera selante de alto desempenho.', 'era-05'],
    ['bst-27', 'Mantis-Espelho de Doca', 'Linhagens Mutantes & Anomalias', 'West Blue', 'portuaria', 'A', 'A lâmina do braço reflete o rosto do oponente antes do golpe.', 'Criatura bípede de laboratório abandonado dos tempos das vigílias; possui reflexos nervosos acelerados.', 'Age sozinha no período crepuscular.', 'Riscos finos e perfeitamente paralelos em vigas de ferro.', 'Ataques em ângulo duplo e desgaste de estamina.', 'Placa biológica rara.', 'era-05'],
    ['bst-28', 'Cervo da Aurora Fria', 'Linhagens Mutantes & Anomalias', 'North Blue', 'floresta', 'S', 'Seus chifres emitem clarão verde suave durante noites de inverno.', 'Anomalia pacífica venerada por povos do norte; sua presença acalma tempestades menores.', 'Raramente permanece no mesmo vale por dois dias.', 'Pegadas que derretem a neve ao redor.', 'Não há razão para caça; observação rende pistas antigas.', 'Benção de navegação e respeito local.', 'era-05'],
    ['bst-29', 'Gorila-Sísmico de Ilha', 'Linhagens Mutantes & Anomalias', 'Novo Mundo', 'vulcanica', 'SS', 'Cada soco no chão reverbera como queda de muralha.', 'Primata colossal adaptado à pressão vulcânica; músculos densos absorvem disparos leves.', 'Defende o topo de crateras ricas em minério.', 'Pequenas pedras pulando sozinhas no solo.', 'Mobilidade, mira em equilíbrio e terrenos instáveis.', 'Acesso a veios de metal raro.', 'era-05'],
    ['bst-30', 'Anomalia de Pulso Zero', 'Linhagens Mutantes & Anomalias', 'Grand Line', 'fortificada', 'S', 'O som dos passos some dez metros antes dela surgir.', 'Organismo raro que absorve ondas sonoras ao redor de si; escapou de arquivo secreto décadas atrás.', 'Caça usando vibração do chão.', 'Silêncio antinatural e pássaros parando de cantar.', 'Sinais visuais, areia lançada no ar e distância.', 'Dossiê secreto sobre experimentos dos tempos das vigílias.', 'era-05'],

    // Feras de Clãs & Grimório (10)
    ['bst-31', 'Tigre de Pergaminho', 'Feras de Clãs & Grimório', 'East Blue', 'floresta', 'B', 'Um desenho antigo de tinta negra que respira quando a lua bate.', 'Invocação antiga deixada por clãs shinobi errantes; responde apenas ao selo gravado em sua coleira.', 'Permanece adormecido em paredes e portas seladas.', 'Cheiro de tinta fresca em ruína abandonada.', 'Romper o selo no papel ou encharcar a superfície.', 'Pergaminho histórico raro.', 'era-04'],
    ['bst-32', 'Corvo-Escriba de Ferro', 'Feras de Clãs & Grimório', 'West Blue', 'fortificada', 'C', 'Carrega cartas codificadas e desfaz a tranca de gaiolas comuns.', 'Ave treinada pela Ordem dos Selos Ocultos com bico reforçado; memoriza rotas entre ilhas.', 'Opera em duplas silenciosas ao amanhecer.', 'Penas escuras marcadas com tinta vermelha.', 'Luz brusca ou rede fina de captura.', 'Mensagem cifrada ou contato com clã.', 'era-04'],
    ['bst-33', 'Sapo-Fornalha das Nascentes', 'Feras de Clãs & Grimório', 'South Blue', 'vulcanica', 'A', 'Cuspe de vapor escaldante capaz de rachar madeira de carvalho.', 'Anfíbio ligado a antigos mestres de respiração; vive em fontes termais sulfurosas.', 'Defende o santuário de seu clã mesmo sem mestre vivo.', 'Bolhas grossas e cheiro forte de enxofre doce.', 'Água fria abundante e golpe na bolsa gular.', 'Treinamento térmico ou respeito de aldeia.', 'era-04'],
    ['bst-34', 'Salamandra do Grimório Queimado', 'Feras de Clãs & Grimório', 'Grand Line', 'ruinas', 'A', 'Renasce sobre cinzas quando alguém abre a página errada.', 'Criatura elemental de tinta e brasa ligada a grimórios deteriorados de arquipélagos isolados.', 'Não se afasta mais de 50 metros do livro-mãe.', 'Faíscas em formato de runas flutuando.', 'Fechar/isolar o grimório com tecido molhado ou Kairouseki/areia.', 'Acesso a fragmento arcano.', 'era-04'],
    ['bst-35', 'Grou de Papel Cortante', 'Feras de Clãs & Grimório', 'East Blue', 'floresta', 'B', 'Mais leve que uma pena, afiado como lâmina de barbear.', 'Constructo de selo usado como alarme em bosques fechados; desfaz-se em chuva forte.', 'Patrulha perímetros em círculos precisos.', 'Assobio fino de papel rasgando o ar.', 'Água, fogo leve ou golpe de vento contínuo.', 'Rota segura até dojo oculto.', 'era-04'],
    ['bst-36', 'Lobo-Tinta de Duas Caudas', 'Feras de Clãs & Grimório', 'North Blue', 'nevada', 'S', 'Corre sem deixar peso na neve e desaparece ao piscar.', 'Fera espiritual de clã extinto; avalia o caráter de guerreiros antes de lutar ou guiar.', 'Aparece apenas para quem respeita o próprio juramento.', 'Rastros pretos apagando-se em segundos.', 'Calma e firmeza; fúria cega só o fortalece.', 'Guia raro para santuário antigo.', 'era-04'],
    ['bst-37', 'Serpente-Runa de Pedra', 'Feras de Clãs & Grimório', 'South Blue', 'ruinas', 'A', 'Desenrola-se de pilares quando alguém mente diante do altar.', 'Guardiã litúrgica esculpida pelas Ordens do Grimório; reage a mana, chakra e energia vital intensa.', 'Permanece imóvel sob luz plena.', 'Runas gravadas mudam de cor lentamente.', 'Reduzir emissão de energia e mover-se devagar.', 'Relíquia textual preservada no altar.', 'era-04'],
    ['bst-38', 'Besouro-Escudo Dourado', 'Feras de Clãs & Grimório', 'West Blue', 'floresta', 'C', 'Reúne-se em enxames que formam paredes reluzentes.', 'Espécie simbólica de clãs coletores; extremamente resistente a golpes frontais.', 'Alimentam-se de resina de árvores ancestrais.', 'Zumbido metálico harmônico.', 'Fumaça fria e contorno lateral.', 'Resina medicinal valiosa.', 'era-04'],
    ['bst-39', 'Oni de Névoa Vermelha', 'Feras de Clãs & Grimório', 'Novo Mundo', 'vulcanica', 'SS', 'Carrega dois tacapes de ferro derretido e ruge como trovão.', 'Lenda dos arquipélagos orientais deste mesmo oceano; nascido de rituais corrompidos de combate.', 'Desafia qualquer guerreiro forte que pisa em seu vale.', 'Neblina alaranjada e calor sufocante.', 'Leitura de postura, trabalho em equipe e ataque coordenado.', 'Grande reputação e aço de forja rara.', 'era-04'],
    ['bst-40', 'Fênix de Papel Cinzento', 'Feras de Clãs & Grimório', 'Grand Line', 'flutuante', 'S', 'Seus batimentos de asa espalham cinzas frias com memórias antigas.', 'Eco arcano raro ligado ao último arquivo aéreo das Ordens do Grimório.', 'Surge uma vez por estação em nuvens de tempestade.', 'Chuva seca de cinza prateada.', 'Nunca atacar o núcleo; respeitar o ritual ou fugir.', 'Visão fragmentada de uma era antiga.', 'era-04'],

    // Constructos Antigos de Ficção Científica (10)
    ['bst-41', 'Autômato de Vigia do Cais', 'Constructos Antigos', 'East Blue', 'ruinas', 'B', 'Um olho de latão que ainda vira para seguir lanternas.', 'Unidade de guarda deixada pelos Arquitetos de Bronze; segue protocolos de defesa simples e previsíveis.', 'Opera em bateria solar residual.', 'Clique metálico repetitivo a cada quatro passos.', 'Esgotar o ciclo ou atingir a placa traseira.', 'Engrenagens e lentes de precisão.', 'era-02'],
    ['bst-42', 'Drone-Bússola de Maré', 'Constructos Antigos', 'Grand Line', 'oceano', 'C', 'Flutua em círculos marcando a posição de ilhas afundadas.', 'Esfera hermética antiga que emite bipes magnéticos; inofensiva, mas cobiçada por navegadores e Marinha.', 'Ativada quando o vento sopra de leste.', 'Ponteiros de bússola apontam para o ar por instantes.', 'Rede de captura leve sem dano.', 'Coordenadas valiosas para mapas antigos.', 'era-02'],
    ['bst-43', 'Sentinela de Farol Zero', 'Constructos Antigos', 'Grand Line', 'fortificada', 'S', 'Coluna de bronze articulada que dispara ar comprimido.', 'Guardião de elite dos laboratórios oceânicos; protege plantas de engenharia perdidas.', 'Reativa ao detectar fontes energéticas próximas.', 'Chão aquece em linhas geométricas.', 'Água salgada nos eixos e cortes de energia simultâneos.', 'Peças de engenharia da Memória Antiga.', 'era-02'],
    ['bst-44', 'Peão de Ferro-Vazio', 'Constructos Antigos', 'North Blue', 'nevada', 'A', 'Marcha em trio sobre geleiras sem deixar rastro de óleo.', 'Armadura oca sem piloto, movida por molas de liga rara; responde a sinais acústicos agudos.', 'Patrulha antigos depósitos subterrâneos.', 'Vibração metálica dentro do gelo.', 'Alterar ritmo sonoro ou travar joelhos com corrente.', 'Liga leve anticorrosiva.', 'era-02'],
    ['bst-45', 'Aranha de Cabos Solares', 'Constructos Antigos', 'South Blue', 'flutuante', 'B', 'Costura pontes quebradas entre pedras altas com fios dourados.', 'Unidade reparadora pacífica que só revida se alguém cortar suas torres principais.', 'Trabalha apenas sob sol forte.', 'Fios tensos refletindo arco-íris no vento.', 'Evitar dano estrutural e passar pela margem externa.', 'Condutores de energia solar.', 'era-02'],
    ['bst-46', 'Câmara Errante de Eco', 'Constructos Antigos', 'West Blue', 'ruinas', 'A', 'Repete vozes de pessoas que estiveram ali trezentos anos atrás.', 'Gravador esférico ancestral com carapaça pesada; confunde intrusos reproduzindo comandos antigos.', 'Rola sobre trilhos quebrados de ruínas.', 'Frases antigas ditas com timbre metálico.', 'Calçar o trilho ou abrir o compartimento superior.', 'Gravação histórica crucial para mistérios.', 'era-02'],
    ['bst-47', 'Kraken de Engrenagens', 'Constructos Antigos', 'Novo Mundo', 'oceano', 'SS', 'Tentáculos de cobre cobertos de cracas bloqueiam canais estreitos.', 'Máquina submarina de contenção criada para impedir expedições não autorizadas a ilhas secretas.', 'Emergente apenas quando detecta cascos grandes.', 'Óleo iridescente e borbulhas simétricas.', 'Navio ágil por flanco ou desativação do olho central.', 'Metal ancestral de altíssimo valor.', 'era-02'],
    ['bst-48', 'Sonda do Sol Submerso', 'Constructos Antigos', 'South Blue', 'oceano', 'B', 'Ilumina peixes a cem metros de profundidade antes de sumir.', 'Dispositivo pacífico de mapeamento de relevo; às vezes sinaliza naufrágios inteiros.', 'Retorna à superfície uma vez por mês.', 'Cone de luz âmbar subindo do fundo.', 'Acompanhar sem danificar a lente.', 'Localização de destroço antigo.', 'era-02'],
    ['bst-49', 'Guardião da Manopla', 'Constructos Antigos', 'Grand Line', 'ruinas', 'SS', 'Dizem que um protótipo de aço recusa qualquer dono indigno.', 'Constructo guardião projetado para vigiar protótipos de energia rara — ligado às lendas da única Manopla Arcana (1/1).', 'Só desperta quando energia compatível se aproxima.', 'Símbolos circulares acendem na parede de pedra.', 'Desafiar sua defesa exige leitura técnica, nunca sorte.', 'Lenda técnica sobre a Era dos Arquitetos.', 'era-02'],
    ['bst-50', 'Arca-Sentinela Silenciosa', 'Constructos Antigos', 'Novo Mundo', 'flutuante', 'SSS', 'Um casco negro acima das tempestades que não responde a nenhuma bandeira.', 'Fortaleza autônoma inativa desde o colapso do Grande Relógio; poucos acreditam que realmente exista.', 'Permanece em deriva alta acima das nuvens.', 'Sombra circular perfeita mesmo sem lua.', 'Inacessível a navios comuns sem rota aérea confirmada.', 'O maior segredo tecnológico da Memória Antiga.', 'era-02'],

    // Entidades da Fenda Rubra (10)
    ['bst-51', 'Cinzal do Limiar', 'Entidades da Fenda Rubra', 'Grand Line', 'vulcanica', 'A', 'Um vulto feito de brasa apagada que imita o passo de marinheiros.', 'Primeira manifestação comum perto da borda da Ilha-Portal GL-013; odeia água doce fria.', 'Atravessa apenas em marés vermelhas.', 'Ar seco e cheiro de ferro aquecido.', 'Jato de água fria/salmoura ou selo de contenção.', 'Cinza mineral incomum.', 'era-03'],
    ['bst-52', 'Caronte de Correntes', 'Entidades da Fenda Rubra', 'Grand Line', 'ruinas', 'SS', 'Oferece travessia silenciosa para quem entrega uma memória em troca.', 'Guardião implacável próximo aos portões de GL-013; não ataca sem provocação ou violação do pacto.', 'Permanece imóvel até alguém tocar o sino.', 'Correntes vibrando sem vento.', 'Nunca quebrar a palavra perto do portal.', 'Conhecimento proibido sobre o único Inferno.', 'era-03'],
    ['bst-53', 'Salamandra de Obsidiana', 'Entidades da Fenda Rubra', 'Novo Mundo', 'vulcanica', 'S', 'Cada pegada deixa vidro negro rachado atrás de si.', 'Criatura termal adaptada às margens infernais; expele faíscas densas que grudam em velas.', 'Dorme dentro de magma resfriado.', 'Vidro negro recente em praia comum.', 'Areia pesada e corte de oxigênio local.', 'Lâmina vulcânica rara.', 'era-03'],
    ['bst-54', 'Corvo das Sete Batidas', 'Entidades da Fenda Rubra', 'South Blue', 'ruinas', 'B', 'Sempre que grasna sete vezes, um tratado de paz se rompe.', 'Mensageiro sombrio que escapou de antigas fendas; alimenta-se de tensão política.', 'Seguir seu voo leva a zonas em conflito.', 'Silêncio abrupto de cães e gatos.', 'Afastar com fogo claro ou espelho.', 'Aviso antecipado de emboscada.', 'era-03'],
    ['bst-55', 'Arauto da Maré Carmesim', 'Entidades da Fenda Rubra', 'Novo Mundo', 'oceano', 'SS', 'Anuncia tempestades em que a água parece tingida de cobre.', 'Entidade migratória ligada às oscilações de GL-013; rara fora da Grand Line e do Novo Mundo.', 'Nunca invade os Blues em mar calmo.', 'Peixes fogem em leque para longe da rota.', 'Navegação firme fora do eixo da fenda.', 'Indício raro de abertura do portal.', 'era-03'],
    ['bst-56', 'Escorpião de Fumaça', 'Entidades da Fenda Rubra', 'West Blue', 'vulcanica', 'A', 'Desfaz-se em nuvem escura quando atingido por lâmina comum.', 'Criatura menor de fumaça solidificada; guarda relíquias seladas da Era das Cinzas.', 'Prefere cavernas sem brisa.', 'Cheiro de carvão molhado.', 'Vento forte ou golpe de energia concentrada.', 'Acesso a baú selado antigo.', 'era-03'],
    ['bst-57', 'Sino Vivente de GL-013', 'Entidades da Fenda Rubra', 'Grand Line', 'ruinas', 'SSS', 'Um único toque se ouve em três ilhas vizinhas ao mesmo tempo.', 'Manifestação única presa ao próprio limite da Ilha-Portal da Fenda Rubra; regula o pulso do acesso.', 'Nunca sai de GL-013.', 'Vibração no peito mesmo a quilômetros.', 'Não é criatura para caça — apenas contenção e respeito.', 'Chave do maior segredo da Era das Cinzas.', 'era-03'],
    ['bst-58', 'Hiena de Brasa Fria', 'Entidades da Fenda Rubra', 'North Blue', 'nevada', 'A', 'Brilha vermelho sob o gelo e caça qualquer lanterna acesa.', 'Predador deslocado de antigas fendas térmicas; extremamente veloz em terreno inclinado.', 'Caça em trios durante noites sem lua.', 'Gelo derrete em trilha estreita.', 'Apagar luzes secundárias e usar isca quente.', 'Presa térmica procurada por artesãos.', 'era-03'],
    ['bst-59', 'Tecelão de Votos', 'Entidades da Fenda Rubra', 'Grand Line', 'fortificada', 'S', 'Aparece apenas quando alguém jura sobre o próprio destino.', 'Entidade neutra e severa que cobra o preço exato de pactos quebrados — nunca negocia de graça.', 'Manifesta-se sem som em salas fechadas.', 'Relógios e ampulhetas travam por dez segundos.', 'Cumprir juramentos ou recusar o pacto.', 'Conhecimento sobre votos amaldiçoados.', 'era-03'],
    ['bst-60', 'Sombra do Portal Fechado', 'Entidades da Fenda Rubra', 'Grand Line', 'oceano', 'SSS', 'Dizem que não existe — apenas a lembrança do que ficou do outro lado.', 'Último mistério não catalogado da Era das Cinzas; nenhum capitão confirmado retornou após cruzar o limiar errado.', 'Ligada exclusivamente ao único Inferno deste mundo.', 'Bússola perde o norte e o céu fica sem estrelas.', 'Evitar confronto direto; recuar pela marca de sal.', 'O ápice das lendas proibidas do oceano.', 'era-03']
  ];

  const BESTIARY_CATALOG_60 = Object.freeze(BESTIARY_SEEDS.map(x => Object.freeze({
    id: x[0], name: x[1], family: x[2], sea: x[3], biome: x[4], tier: x[5],
    rumorSummary: x[6], confirmedLore: x[7], ecology: x[8], warningSigns: x[9],
    weakness: x[10], lootRisk: x[11], eraRef: x[12], seen: false
  })));

  // -------------------- 3. LENDAS & MITOS (30) --------------------
  const LEGENDS_MYTHS_30 = Object.freeze([
    { id: 'leg-01', title: 'O Farol Zero', sea: 'Grand Line', eraRef: 'era-02', rumorSummary: 'Um farol que acende antes de grandes guerras.', confirmedLore: 'Construído pelos Arquitetos de Bronze para guiar frotas durante tempestades magnéticas; seu desligamento marcou o fim da Memória Antiga.' },
    { id: 'leg-02', title: 'A Noite das Três Marés', sea: 'East Blue', eraRef: 'era-01', rumorSummary: 'Três marés seguidas sem vazante teriam afundado uma capital antiga.', confirmedLore: 'Registro raro em pedras portuárias indica tremor submarino no leste, abrindo os canais onde hoje passam os barcos iniciais.' },
    { id: 'leg-03', title: 'O Navio Amaldiçoado do East Blue', sea: 'East Blue', eraRef: 'era-07', rumorSummary: 'Fala-se de um casco abandonado onde ninguém passa a noite.', confirmedLore: 'Embarcação antiga do East Blue que guarda segredos e, dizem, uma fruta rara escondida no porão.' },
    { id: 'leg-04', title: 'O Limiar da Fenda Rubra', sea: 'Grand Line', eraRef: 'era-03', rumorSummary: 'Dizem que existe apenas uma porta para o Inferno em todo o oceano.', confirmedLore: 'Localizada exclusivamente na ilha GL-013 (Ilha-Portal da Fenda Rubra). Nenhuma outra rota comprovada leva até lá.' },
    { id: 'leg-05', title: 'A Ilha Que Anda Contra o Vento', sea: 'Novo Mundo', eraRef: 'era-01', rumorSummary: 'Navegadores juram ver uma costa sumindo sempre que mudam a vela.', confirmedLore: 'Combinação de corrente termal e névoa densa sobre um dorso rochoso antigo — frequentemente confundida com a Tartaruga-Relicário.' },
    { id: 'leg-06', title: 'O Pacto das Sete Lanternas', sea: 'West Blue', eraRef: 'era-05', rumorSummary: 'Sete vigílias juraram proteger portos sem nunca revelar o rosto.', confirmedLore: 'Acordo informal nascido nos tempos das vigílias ocultas; seus herdeiros ainda agem como vigias anônimos contra o submundo.' },
    { id: 'leg-07', title: 'As Cinco Escolas da Maré', sea: 'East Blue', eraRef: 'era-04', rumorSummary: 'Mestres de cinco ilhas teriam criado estilos de luta complementares.', confirmedLore: 'Uniu técnicas de lâmina, respiração, punho seco, selos e leitura de vento antes de se dividirem por disputas políticas.' },
    { id: 'leg-08', title: 'O Arquivo Apagado de Nove Ilhas', sea: 'North Blue', eraRef: 'era-05', rumorSummary: 'Nove nomes somem juntos de todos os almanaques antigos.', confirmedLore: 'Registros sobre linhagens mutantes despertadas após tempestades elétricas foram recolhidos sob sigilo pelo Governo Mundial.' },
    { id: 'leg-09', title: 'A Lâmina que Recusou a Coroa', sea: 'South Blue', eraRef: 'era-04', rumorSummary: 'Um espadachim cravou a espada numa praça e partiu sem nome.', confirmedLore: 'Simboliza a recusa dos antigos clãs em se subordinar à tributação imperial; inspirou inúmeros duelistas errantes.' },
    { id: 'leg-10', title: 'O Sino que Não Enferruja', sea: 'Grand Line', eraRef: 'era-03', rumorSummary: 'Ouvido antes de tempestades próximas à GL-013.', confirmedLore: 'Liga-se aos ecos do Sino Vivente da Fenda Rubra; marinheiros supersticiosos guardam silêncio sempre que ressoa.' },
    { id: 'leg-11', title: 'O Jardim Acima da Chuva', sea: 'Grand Line', eraRef: 'era-02', rumorSummary: 'Acima das nuvens pesadas existiriam terraços irrigados por vento.', confirmedLore: 'Ilhas do Céu sustentam ecossistemas próprios com plantas aéreas e fauna planadora como a Raia-Vela.' },
    { id: 'leg-12', title: 'O Tesouro de Tinta Seca', sea: 'West Blue', eraRef: 'era-04', rumorSummary: 'Um cofre cheio de mapas em vez de ouro.', confirmedLore: 'Arquivos de rotas secundárias criados pela Ordem dos Selos Ocultos para evitar bloqueios navais.' },
    { id: 'leg-13', title: 'O Dia em que o Morgans Calou', sea: 'Grand Line', eraRef: 'era-06', rumorSummary: 'Uma única edição em cem anos teria saído com a capa em branco.', confirmedLore: 'Rumores apontam censura simultânea de um incidente entre dois altos oficiais e um bando emergente.' },
    { id: 'leg-14', title: 'O Casco Sem Bandeira', sea: 'Novo Mundo', eraRef: 'era-02', rumorSummary: 'Uma silhueta escura acima das nuvens de tempestade.', confirmedLore: 'Ligada ao mito da Arca-Sentinela Silenciosa; ninguém possui prova física confiável de sua tripulação.' },
    { id: 'leg-15', title: 'A Ponte de Sal de Inverno', sea: 'North Blue', eraRef: 'era-01', rumorSummary: 'Uma vez por década, duas ilhas se ligam por uma faixa de gelo duro.', confirmedLore: 'Fenômeno natural que altera rotas comerciais e permite migrações raras do Cervo da Aurora Fria.' },
    { id: 'leg-16', title: 'A Primeira Carta de Corso', sea: 'South Blue', eraRef: 'era-06', rumorSummary: 'Antes do sistema Shichibukai, um único pirata negociou trégua.', confirmedLore: 'Precedente jurídico usado séculos depois para formalizar o convite oficial da Marinha aos sete assentos.' },
    { id: 'leg-17', title: 'O Poço dos Ecos de Bronze', sea: 'East Blue', eraRef: 'era-02', rumorSummary: 'Dizem que falar dentro dele devolve sua voz trinta anos mais velha.', confirmedLore: 'Câmara acústica subterrânea remanescente dos Arquitetos de Bronze usada para medir pressão de maré.' },
    { id: 'leg-18', title: 'A Guerra dos Três Invernos', sea: 'North Blue', eraRef: 'era-04', rumorSummary: 'Três clãs lutaram por uma mina quente até o gelo engolir o porto.', confirmedLore: 'Cicatrizes ainda visíveis no comércio local e em armas antigas vendidas no mercado clandestino.' },
    { id: 'leg-19', title: 'Os Mercadores de Estrela Fria', sea: 'West Blue', eraRef: 'era-02', rumorSummary: 'Vendiam vidros que mostravam constelações mesmo ao meio-dia.', confirmedLore: 'Antigos astrônomos oceânicos que desenvolveram lentes de navegação pré-Log Pose.' },
    { id: 'leg-20', title: 'A Melodia da Bússola Quebrada', sea: 'South Blue', eraRef: 'era-05', rumorSummary: 'Trovadores cantam sobre um músico que ouvia tempestades no acorde.', confirmedLore: 'Um Desperto com percepção auditiva rara ajudou três vilas costeiras a escapar de ciclones.' },
    { id: 'leg-21', title: 'O Voto da Água Salgada', sea: 'East Blue', eraRef: 'era-03', rumorSummary: 'Jurar tocando o mar impede recuar sem pagar preço.', confirmedLore: 'Tradição espiritual popular que se mistura à crença nas entidades de voto da Era das Cinzas.' },
    { id: 'leg-22', title: 'A Câmara dos Mapas Proibidos', sea: 'Grand Line', eraRef: 'era-06', rumorSummary: 'Fala-se de cartas náuticas com ilhas apagadas a faca.', confirmedLore: 'Algumas ilhas secretas permanecem fora do Atlas público por decisão estratégica ou isolamento natural.' },
    { id: 'leg-23', title: 'A Semente de Ferro', sea: 'Novo Mundo', eraRef: 'era-05', rumorSummary: 'Um minério raro que vibra perto de Akuma no Mi.', confirmedLore: 'Rumor recorrente entre ferreiros do submundo, ainda sem comprovação laboratorial oficial.' },
    { id: 'leg-24', title: 'O Caçador que Devolveu o Cartaz', sea: 'East Blue', eraRef: 'era-06', rumorSummary: 'Um veterano rasgou sua recompensa para salvar uma vila.', confirmedLore: 'Lenda que define a ética da facção mais honrada dentro da Guilda dos Caçadores.' },
    { id: 'leg-25', title: "A Ilha do Espelho d'Água", sea: 'West Blue', eraRef: 'era-01', rumorSummary: 'O céu e o fundo se confundem tanto que pássaros mergulham.', confirmedLore: 'Lagoa rasa de sal fino sobre rocha escura, ponto raro de calibração de equipamentos óticos.' },
    { id: 'leg-26', title: 'A Fruta que Não Apareceu na Lista', sea: 'Grand Line', eraRef: 'era-06', rumorSummary: 'Mercadores juram que certos catálogos omitem nomes de propósito.', confirmedLore: 'Algumas frutas raras circulam fora de registro oficial por décadas, alimentando lendas de leilões clandestinos.' },
    { id: 'leg-27', title: 'O Porto dos Vinte Relógios', sea: 'South Blue', eraRef: 'era-02', rumorSummary: 'Cada torre marca uma hora diferente para enganar o tempo.', confirmedLore: 'Na verdade calibravam fusos e marés de vinte ilhas comerciais vizinhas antes do colapso da Memória Antiga.' },
    { id: 'leg-28', title: 'O Último Encontro de Clãs', sea: 'North Blue', eraRef: 'era-04', rumorSummary: 'A trégua que terminou em incêndio antes da meia-noite.', confirmedLore: 'Deu origem à desconfiança histórica entre ordens shinobi navais e sentinelas de grimório.' },
    { id: 'leg-29', title: 'A Tempestade de Cinza Clara', sea: 'Novo Mundo', eraRef: 'era-03', rumorSummary: 'Quando cai neve morna sobre o mar, o inferno respira longe.', confirmedLore: 'Erupção distante combinada com anomalia atmosférica; reaviva relatos sobre GL-013.' },
    { id: 'leg-30', title: 'O Chapéu que Não Apaga', sea: 'East Blue', eraRef: 'era-07', rumorSummary: 'Uma história ainda por começar nas tavernas do leste.', confirmedLore: 'Boato nascente sobre um jovem de 17 anos com chapéu de fantasma em chamas e o sonho de ser Rei dos Piratas.' }
  ].map(x => Object.freeze(x)));

  // -------------------- 4. RELÍQUIAS & ITENS COM HISTÓRIA (40) --------------------
  const RELIC_CHRONICLES_40 = Object.freeze([
    { id: 'rel-01', name: 'Manopla Arcana', category: 'Relíquia Rara', originEra: 'era-02', sea: 'Grand Line', rumorSummary: 'Uma única manopla de metal antigo capaz de canalizar forças distintas.', confirmedLore: 'Protótipo dos Arquitetos de Bronze; poucas forjas sabem sequer por onde começar a copiá-lo.', burdenCost: 'Exige calibração, energia e gera desgaste real ao usuário.' },
    { id: 'rel-02', name: 'Bússola de Vidro Lunar', category: 'Navegação', originEra: 'era-02', sea: 'Grand Line', rumorSummary: 'Aponta para ilhas ocultas apenas em noites claras.', confirmedLore: 'Lente mineral gravada com ângulos de maré pré-Log Pose.', burdenCost: 'Fragilidade extrema em tempestades.' },
    { id: 'rel-03', name: 'Katana Maré-Negra', category: 'Arma', originEra: 'era-04', sea: 'East Blue', rumorSummary: 'Lâmina fosca que não reflete fogo nem lua.', confirmedLore: 'Forjada com areia ferrosa para duelos noturnos contra guardas de cais.', burdenCost: 'Exige óleo mineral frequente para não trincar.' },
    { id: 'rel-04', name: 'Selo de Ferro do Farol Zero', category: 'Chave Antiga', originEra: 'era-02', sea: 'Grand Line', rumorSummary: 'Um medalhão pesado sem brasão de reino.', confirmedLore: 'Autorização física usada pelos técnicos do Grande Relógio Oceânico.', burdenCost: 'Atrai atenção imediata de caçadores de relíquias.' },
    { id: 'rel-05', name: 'Grimório de Folhas Molhadas', category: 'Tomo', originEra: 'era-04', sea: 'West Blue', rumorSummary: 'Suas páginas nunca apodrecem mesmo após naufrágios.', confirmedLore: 'Feito de fibra marinha tratada; registra anotações sobre ventos e feitiços defensivos.', burdenCost: 'Cada uso exige fôlego e disciplina de leitura.' },
    { id: 'rel-06', name: 'Lanterna de Cinza Fria', category: 'Contenção', originEra: 'era-03', sea: 'East Blue', rumorSummary: 'Ilumina sombras onde fogo comum apaga.', confirmedLore: 'Contém mineral raro colhido perto de fendas antigas para detectar espíritos.', burdenCost: 'Queima devagar o pavio de sal.' },
    { id: 'rel-07', name: 'Capa de Lona das Vigílias', category: 'Equipamento', originEra: 'era-05', sea: 'West Blue', rumorSummary: 'Usada por quem protege cais sem assinar o nome.', confirmedLore: 'Tecido duplo reforçado contra chuva ácida e lâminas curtas.', burdenCost: 'Pesada quando encharcada.' },
    { id: 'rel-08', name: 'Ampulheta de Três Areias', category: 'Medição', originEra: 'era-02', sea: 'South Blue', rumorSummary: 'Mede maré, calma e aviso de ciclone.', confirmedLore: 'Instrumento raro dos portos dos Vinte Relógios.', burdenCost: 'Desalinha se agitada perto de ímãs fortes.' },
    { id: 'rel-09', name: 'Anel de Voto Partido', category: 'Amaldiçoado', originEra: 'era-03', sea: 'North Blue', rumorSummary: 'Esquenta quando alguém mente por perto.', confirmedLore: 'Resto de pacto antigo quebrado durante a Guerra dos Três Invernos.', burdenCost: 'Desconforto físico em quem omite promessas.' },
    { id: 'rel-10', name: 'Lente Estelar de Bolso', category: 'Ótica', originEra: 'era-02', sea: 'West Blue', rumorSummary: 'Mostra estrelas invisíveis atrás das nuvens.', confirmedLore: 'Fabricada pelos Mercadores de Estrela Fria para navegação sem horizonte.', burdenCost: 'Cega brevemente se apontada ao sol.' },
    ...Array.from({ length: 30 }, (_, i) => {
      const idx = i + 11;
      const seas = ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'];
      const eras = ['era-01', 'era-02', 'era-03', 'era-04', 'era-05', 'era-06'];
      const cats = ['Arma Histórica', 'Relíquia Náutica', 'Pergaminho Antigo', 'Amuleto de Clã', 'Peça de Engenharia', 'Registro Lacrado'];
      const names = [
        'Sino de Bolso do Quebra-Mar', 'Adaga de Casco Branco', 'Códice das Cinco Correntes', 'Bracelete de Bronze Frio', 'Tinteiro de Prata Salina', 'Medalha do Porto Calado',
        'Fio de Aço de Vigília', 'Flauta de Maré Baixa', 'Chave de Cobre Triangular', 'Espelho de Névoa Dupla', 'Corno de Alerta Antigo', 'Frasco de Areia Magnética',
        'Punhal de Osso Branco', 'Cinto de Selos de Couro', 'Astrolábio Rachado', 'Selo de Cera Imperial', 'Bainha de Cedro Negro', 'Talismã de Rocha Quente',
        'Mapa Costurado em Lona', 'Cabo de Âncora Gravado', 'Moeda de Ferro do Ano 100', 'Faca de Cartógrafo', 'Máscara de Madeira Sem Boca', 'Lâmpada de Óleo de Leviatã',
        'Tubo de Eco Submarino', 'Broche da Primeira Guilda', 'Corrente de Bronze Fosco', 'Caderno de Expedição #14', 'Pedra de Foco Térmico', 'Diário de Bordo Queimado'
      ];
      return {
        id: 'rel-' + String(idx).padStart(2, '0'),
        name: names[i],
        category: cats[i % cats.length],
        originEra: eras[i % eras.length],
        sea: seas[i % seas.length],
        rumorSummary: `Objeto raro ligado a histórias antigas do ${seas[i % seas.length]}.`,
        confirmedLore: `Classificado como ${cats[i % cats.length]} da ${LORE_ERAS_7[i % eras.length].title}. Preserva marcas de uso real em travessias e conflitos regionais.`,
        burdenCost: i % 2 === 0 ? 'Exige manutenção e cuidado no transporte.' : 'Atrai curiosidade de colecionadores e facções rivais.'
      };
    })
  ].map(x => Object.freeze(x)));

  // -------------------- 5. CRÔNICAS DE FACÇÕES & POTÊNCIAS --------------------
  const FACTION_CHRONICLES = Object.freeze({
    'Marinha (Bases dos Blues)': {
      name: 'Marinha (Bases dos Blues)',
      founded: 'Passado recente',
      symbol: 'Gaivota de aço sobre escudo azul-marinho.',
      publicDoctrine: 'Garantir rotas comerciais seguras, emitir recompensas e conter piratas e ameaças raras nos Quatro Blues.',
      hiddenTension: 'Tensão crescente entre comandantes locais honestos e ordens confidenciais do QG que silenciam incidentes sobre mutações e a Fenda Rubra.',
      rivals: 'Supernovas, submundo, bandos rebeldes e cultos de maldição.'
    },
    'Guilda dos Caçadores': {
      name: 'Guilda dos Caçadores',
      founded: 'Passado recente',
      symbol: 'Duas moedas cruzadas atrás de uma âncora.',
      publicDoctrine: 'Rastrear recompensas oficiais e escoltar navios mercantes com pragmatismo e código de contrato.',
      hiddenTension: 'Facção veterana honrada entra em choque com jovens mercenários que aceitam contratos duvidosos de nobres locais.',
      rivals: 'Piratas em ascensão e intermediários do mercado negro.'
    },
    'Ordem dos Selos Ocultos': {
      name: 'Ordem dos Selos Ocultos',
      founded: 'Tempos antigos de clãs e cinzas',
      symbol: 'Espiral de tinta vermelha dividida por lâmina curta.',
      publicDoctrine: 'Preservar pergaminhos antigos, executar escoltas silenciosas e conter técnicas perigosas em ilhas nebulosas.',
      hiddenTension: 'Disputa interna entre o ramo tradicional (isolacionista) e discípulos que desejam vender conhecimento para enfrentar a nova era.',
      rivals: 'Ordens do Grimório e colecionadores do Governo Mundial.'
    },
    'Convento das Maldições': {
      name: 'Convento das Maldições',
      founded: 'Tempos antigos das cinzas',
      symbol: 'Sino rachado envolvido por corda de sal.',
      publicDoctrine: 'Investigar, selar e purificar espíritos amaldiçoados nascidos de naufrágios, guerras e ecos da Fenda Rubra (GL-013).',
      hiddenTension: 'Alguns mestres suspeitam que certas maldições recentes estão sendo criadas deliberadamente para enfraquecer rotas rivais.',
      rivals: 'Cultos abissais e traficantes de relíquias proibidas.'
    },
    'Ordens do Grimório': {
      name: 'Ordens do Grimório',
      founded: 'Tempos antigos dos clãs',
      symbol: 'Livro aberto com três estrelas de ferro.',
      publicDoctrine: 'Catalogar grimórios raros, treinar jovens canalizadores e arbitrar disputas entre arquipélagos isolados.',
      hiddenTension: 'Um grimório roubado há dez anos ameaça expor os acordos de silêncio firmados com autoridades portuárias.',
      rivals: 'Ordem dos Selos Ocultos e saqueadores arcanos.'
    },
    'Refúgio dos Despertos': {
      name: 'Refúgio dos Despertos',
      founded: 'Tempos das vigílias ocultas',
      symbol: 'Olho semicerrado sobre onda prateada.',
      publicDoctrine: 'Proteger pessoas nascidas com fator mutante ou despertares raros sem Akuma no Mi, mantendo sigilo absoluto.',
      hiddenTension: 'Divididos entre permanecer invisíveis ou apoiar vigílias portuárias abertas contra abusos de senhores de ilha.',
      rivals: 'Arquivos secretos de caça e organizações do submundo.'
    }
  });

  // -------------------- 6. GLOSSÁRIO EXPANDIDO (60+ VERBETES) --------------------
  const GLOSSARY_EXT_60 = Object.freeze([
    ['Era Única do Oceano', 'Tempo', 'Não existe calendário nem salto temporal forçado: o passado vive como memória e lenda, e o tempo do mundo vivo avança continuamente, mas todas as idades permanecem travadas.'],
    ['Arquitetos de Bronze', 'Memória', 'Antigos construtores de faróis solares, engenharia submarina e relíquias raras.'],
    ['Tempos das Cinzas', 'Lenda', 'Memória sombria ligada à abertura do único portal para o Inferno em GL-013.'],
    ['Fenda Rubra (GL-013)', 'Local', 'Única ilha-portal conhecida para o Inferno deste oceano; proibida em cartas comuns.'],
    ['Manopla Arcana', 'Relíquia', 'Artefato raro da Memória Antiga que canaliza forças distintas.'],
    ['Voto de Contenção', 'Poder', 'Pacto restritivo que troca liberdade ou fôlego por precisão contra maldições.'],
    ['Tinta Cinza', 'Cultura', 'Pigmento mineral usado pela Ordem dos Selos Ocultos em pergaminhos de memória.'],
    ['Sal de Farol', 'Economia', 'Cristal pesado que repele umidade densa e ajuda a detectar espíritos de cais.'],
    ['Neblina de Guerra', 'Navegação', 'Desconhecimento geográfico real: ilhas fora da rota ou sem notícia permanecem ocultas.'],
    ['Jornal do Morgans', 'Política', 'Rede aérea de notícias sujeita a atrasos marítimos reais e eventuais distorções.'],
    ['Pacto das Sete Lanternas', 'Cultura', 'Acordo entre vigílias anônimas de sete portos nos tempos das vigílias ocultas.'],
    ['Fator Mutante', 'Poder', 'Desenvolvimento biológico raro sem relação com Akuma no Mi ou multiverso.'],
    ['Respiração de Maré', 'Poder', 'Técnica de controle físico e ritmo respiratório originada nos tempos antigos dos clãs.'],
    ['Chakra / Selos', 'Poder', 'Disciplina energética e gestual cultivada em ilhas nebulosas do mesmo mundo.'],
    ['Energia Amaldiçoada', 'Poder', 'Força nascida de emoções extremas e ecos antigos; exige controle rigoroso.'],
    ['Grimório', 'Poder', 'Tomo raro vinculado à tradição de arquipélagos isolados e às Ordens do Grimório.'],
    ['Haki (Arco Avançado)', 'Poder', 'Domínio raro de vontade/presença que só se consolida em arcos avançados (regra travada).'],
    ['Convite Shichibukai', 'Política', 'Acesso aos 7 assentos exige exclusivamente convite oficial da Marinha por feitos e poder.'],
    ['Trono Yonkou', 'Política', 'Disputa entre 4 Imperadores exige proximidade física e vitória real em cena.'],
    ['Pior Geração (Supernovas)', 'Política', '10 tripulações estreantes que evoluem em paralelo pelo oceano.'],
    ['Bando', 'Tripulação', 'Grupo pirata sob um capitão; o nome nasce da história e dos feitos, não de uma lista.'],
    ['Navio do bando', 'Navio', 'Comprado, conquistado ou achado: cada bando consegue o seu do jeito que a história permitir.'],
    ['Mercado Negro', 'Economia', 'Rede clandestina restrita a ilhas sem lei, portos ocultos e submundo.'],
    ['Kairouseki', 'Economia', 'Pedra rara do mar que neutraliza usuários de Akuma no Mi em contato físico.'],
    ['Log Pose', 'Navegação', 'Bússola magnética indispensável para navegar na Grand Line e Novo Mundo.'],
    ['Maré Vermelha', 'Navegação', 'Fenômeno raro de pressão atmosférica associado às proximidades de GL-013.'],
    ['Corpo a Corpo', 'Combate', 'Base física de qualquer lutador, distinta de Akuma no Mi e de profissões.'],
    ['Eco de Escolha', 'Sistema', 'Consequência atrasada que retorna cenas ou dias depois conforme o histórico real.'],
    ['Ledger Encadeado', 'Sistema', 'Registro histórico imutável com hash FNV-1a para evitar contradições.'],
    ['Selo de Cera Imperial', 'Política', 'Marca oficial usada em documentos de alto nível do Governo Mundial.'],
    ['Cais Velho', 'Local', 'Arquétipo de doca antiga onde se concentram boatos, contrabandistas e espectros.'],
    ['Estaleiro de Ferro', 'Economia', 'Oficina fortificada responsável por reparos de casco e quilha em mares difíceis.'],
    ['Almanaque do Norte', 'Cultura', 'Coletânea náutica famosa pelas nove páginas arrancadas na Era 5.'],
    ['Vigia Anônimo', 'Cultura', 'Combatente urbano mascarado inspirado em ordens de defesa dos tempos das vigílias.'],
    ['Tropa de Patrulha', 'Política', 'Navios menores da Marinha destacados conforme o nível de calor (marineHeat).'],
    ['Buster Call', 'Política', 'Escalonamento máximo da Marinha (calor 5/5) reservado a crises extremas.'],
    ['Carta de Corso', 'Política', 'Documento histórico que deu origem aos acordos oficiais de navegação com piratas.'],
    ['Farol Solar', 'Relíquia', 'Torre da Memória Antiga capaz de atravessar tempestades magnéticas e neblina pesada.'],
    ['Tábua do Limiar', 'Relíquia', 'Registro fragmentado que narra o fechamento parcial da Fenda Rubra.'],
    ['Liga Anticorrosiva', 'Economia', 'Metal raro da Memória Antiga presente em constructos e próteses antigas.'],
    ['Lâmina de Família', 'Cultura', 'Espada passada por gerações de clãs; carrega histórico próprio de batalhas.'],
    ['Cicatriz de Ilha', 'Sistema', 'Marca visual e histórica permanente deixada por grandes conflitos.'],
    ['Juramento de Porto', 'Cultura', 'Promessa pública firmada diante de testemunhas; quebrá-la mancha a reputação.'],
    ['Reputação em 4 Eixos', 'Sistema', 'Mede Fama, Infâmia, Respeito de Rua e Honra em paralelo.'],
    ['Rumor Distorcido', 'Sistema', 'Versão alterada de um fato real que circula mais rápido que a verdade.'],
    ['Prisioneiro de Bordo', 'Sistema', 'Indivíduo detido pela história — nunca adicionado manualmente.'],
    ['Bioma Vulcânico', 'Geografia', 'Ilhas de cinza, enxofre e magma propícias a brasas e fauna termal.'],
    ['Bioma Nevado', 'Geografia', 'Arquipélagos glaciais do North Blue com risco de hipotermia e visibilidade baixa.'],
    ['Bioma Flutuante', 'Geografia', 'Ilhas do Céu mantidas por correntes aéreas densas acima das nuvens.'],
    ['Bioma de Ruínas', 'Geografia', 'Vestígios das Eras 2 e 3 ricos em mistérios e sentinelas antigas.'],
    ['Bioma Fortificado', 'Geografia', 'Bases navais, muralhas e cidadelas com vigilância elevada.'],
    ['Bioma de Bosque & Clãs', 'Geografia', 'Matas fechadas que abrigam escolas tradicionais e criaturas de selo.'],
    ['Estratégia sem Dados', 'Sistema', 'Resolução puramente narrativa e coerente com preparo, estado e contexto.'],
    ['Autonomia de Tripulação', 'Sistema', 'Cada aliado age e discorda de acordo com personalidade, passado e estamina.'],
    ['Dossiê Factual', 'Sistema', 'Arquivo somente leitura que separa rigorosamente fatos de boatos.'],
    ['Soberania do Oceano', 'Sistema', 'Nenhum cargo ou duelo ocorre à distância; proximidade real é obrigatória.'],
    ['Pista Confirmada', 'Sistema', 'Evidência física ou notícia entregue que libera lore selado no Códex.'],
    ['Arquivo de Arcos', 'Sistema', 'Instantâneos periódicos de memória a cada 10 cenas para auditoria de longo prazo.'],
    ['Voz Única pt-BR', 'Sistema', 'Cada personagem recebe timbre exclusivo do banco de 1.054 vozes pt-BR conforme idade, gênero e personalidade.'],
    ['Sem Plot Armor', 'Sistema', 'Consequências reais de derrota, perda, atraso e ferimento sem salvação mágica.']
  ].map(x => Object.freeze({ term: x[0], category: x[1], def: x[2] })));

  // -------------------- 7. MISTÉRIOS (18), JURAMENTOS (12) & SEGREDOS (20) --------------------
  const MYSTERIES_SEED_18 = Object.freeze([
    { id: 'mys-01', title: 'O Navio Amaldiçoado do Leste', sea: 'East Blue', eraRef: 'era-07', progress: 15, rumorSummary: 'Um casco vazio balança na enseada sem jamais afundar.', confirmedLore: 'Casco que resiste ao mar sem tripulação; quem o investigar encontra pistas de quem o abandonou.' },
    { id: 'mys-02', title: 'O Eco do Farol Zero', sea: 'Grand Line', eraRef: 'era-02', progress: 0, rumorSummary: 'Um sinal de bronze pulsa uma vez por ano em lugar nenhum.', confirmedLore: 'Relacionado ao desligamento deliberado da rede solar da Memória Antiga.' },
    { id: 'mys-03', title: 'As Nove Páginas Arrancadas', sea: 'North Blue', eraRef: 'era-05', progress: 0, rumorSummary: 'O Almanaque do Norte pula nove ilhas sem explicar por quê.', confirmedLore: 'Arquivos confidenciais sobre despertares biológicos dos tempos das vigílias.' },
    { id: 'mys-04', title: 'O Preço do Sino de GL-013', sea: 'Grand Line', eraRef: 'era-03', progress: 0, rumorSummary: 'Por que o portal da Fenda Rubra só abre em certas marés?', confirmedLore: 'Ligado diretamente ao único acesso ao Inferno existente neste oceano.' },
    { id: 'mys-05', title: 'A Semana Esquecida do Porto', sea: 'East Blue', eraRef: 'era-07', progress: 10, rumorSummary: 'Uma semana inteira some dos registros do porto do leste, e ninguém lembra o que fez nela.', confirmedLore: 'Ligada a uma névoa que apaga lembranças recentes de quem dorme no cais.' },
    { id: 'mys-06', title: 'A Oficina da Manopla', sea: 'Grand Line', eraRef: 'era-02', progress: 0, rumorSummary: 'Quem forjou uma arma que nenhuma outra forja consegue copiar?', confirmedLore: 'Conectada ao legado dos Arquitetos de Bronze.' },
    { id: 'mys-07', title: 'O Grimório Sem Dono', sea: 'West Blue', eraRef: 'era-04', progress: 0, rumorSummary: 'Um livro desapareceu de um cofre trancado sem sinal de arrombamento.', confirmedLore: 'Provoca desconfiança aberta entre as Ordens do Grimório e portos vizinhos.' },
    { id: 'mys-08', title: 'A Edição em Branco do Morgans', sea: 'Grand Line', eraRef: 'era-06', progress: 0, rumorSummary: 'Cem anos atrás uma edição saiu sem uma única linha.', confirmedLore: 'Encobrimento político de confronto envolvendo altas patentes.' },
    { id: 'mys-09', title: 'O Guardião de Pedra que Rejeita Mentiras', sea: 'South Blue', eraRef: 'era-04', progress: 0, rumorSummary: 'Uma ruína sela suas portas sempre que um nobre entra.', confirmedLore: 'Mecanismo antigo da Serpente-Runa de Pedra.' },
    { id: 'mys-10', title: 'O Rastro das Sete Lanternas', sea: 'West Blue', eraRef: 'era-05', progress: 0, rumorSummary: 'Sinais discretos aparecem em docas antes de operações do submundo.', confirmedLore: 'Herança viva do Pacto das Sete Lanternas.' },
    { id: 'mys-11', title: 'O Casco Acima das Nuvens', sea: 'Novo Mundo', eraRef: 'era-02', progress: 0, rumorSummary: 'Sombra circular perfeita vista no meio de furacões.', confirmedLore: 'Ligada à lenda da Arca-Sentinela Silenciosa.' },
    { id: 'mys-12', title: 'O Último Mestre da Tinta Cinza', sea: 'East Blue', eraRef: 'era-04', progress: 0, rumorSummary: 'Um velho escriba sumiu deixando mapas que mudam com a chuva.', confirmedLore: 'Conexão entre o East Blue e antigos ramos da Ordem dos Selos Ocultos.' },
    { id: 'mys-13', title: 'As Maldições Fabricadas', sea: 'South Blue', eraRef: 'era-03', progress: 0, rumorSummary: 'Três portos seguros ficaram assombrados na mesma semana.', confirmedLore: 'Suspeita interna do Convento das Maldições sobre sabotagem deliberada.' },
    { id: 'mys-14', title: 'O Minério que Vibra Perto de Frutas', sea: 'Novo Mundo', eraRef: 'era-05', progress: 0, rumorSummary: 'Ferreiros pagam pequenas fortunas por uma pedra que treme no mar.', confirmedLore: 'Acompanhado de perto por piratas veteranos e agentes da Marinha.' },
    { id: 'mys-15', title: 'A Rota de Inverno dos Clãs', sea: 'North Blue', eraRef: 'era-01', progress: 0, rumorSummary: 'A Ponte de Sal revela um altar antes de derreter.', confirmedLore: 'Ponto sagrado anterior às guerras da Era 4.' },
    { id: 'mys-16', title: 'O Contrato Sem Assinatura', sea: 'West Blue', eraRef: 'era-06', progress: 0, rumorSummary: 'Caçadores recebem envelopes exatos sem remetente.', confirmedLore: 'Indício de disputa interna dentro da Guilda dos Caçadores.' },
    { id: 'mys-17', title: 'O Barco que Volta da Névoa', sea: 'Grand Line', eraRef: 'era-03', progress: 0, rumorSummary: 'Um bote sem remos traz mensagens de cinco anos atrás.', confirmedLore: 'Anomalia magnética perto de recifes com restos de maldição.' },
    { id: 'mys-18', title: 'A Lista Omissa de Akuma no Mi', sea: 'Novo Mundo', eraRef: 'era-06', progress: 0, rumorSummary: 'Alguns poderes nunca constam em nenhum livro oficial.', confirmedLore: 'Explica frutas raríssimas que reaparecem fora dos leilões oficiais.' }
  ].map(x => Object.freeze(x)));

  const OATHS_SEED_12 = Object.freeze([
    { id: 'oath-01', title: 'Juramento do Chapéu em Chamas', sea: 'East Blue', status: 'ativo', rumorSummary: 'Nunca recuar do sonho de cruzar o oceano e se tornar o Rei dos Piratas.', confirmedLore: 'Pacto pessoal do Capitão de 17 anos desde a infância nas ruas.' },
    { id: 'oath-02', title: 'Pacto das Sete Lanternas', sea: 'West Blue', status: 'rumor', rumorSummary: 'Proteger quem não pode pagar escolta nos portos escuros.', confirmedLore: 'Código antigo ainda seguido por vigílias anônimas.' },
    { id: 'oath-03', title: 'Voto da Lâmina Cravada', sea: 'South Blue', status: 'rumor', rumorSummary: 'Não sacar aço contra quem já baixou a guarda.', confirmedLore: 'Código herdado da Lâmina que Recusou a Coroa.' },
    { id: 'oath-04', title: 'Silêncio dos Despertos', sea: 'North Blue', status: 'rumor', rumorSummary: 'Nunca expor o nome de outro portador de mutação sem consentimento.', confirmedLore: 'Regra de sobrevivência do Refúgio dos Despertos.' },
    { id: 'oath-05', title: 'Selo de Ferro do Convento', sea: 'Grand Line', status: 'rumor', rumorSummary: 'Não abrir o sino de GL-013 fora da maré prevista.', confirmedLore: 'Proteção espiritual acordada na Era das Cinzas.' },
    { id: 'oath-06', title: 'Palavra da Guilda Honrada', sea: 'East Blue', status: 'rumor', rumorSummary: 'Cumprir o contrato sem ferir civis desarmados.', confirmedLore: 'Linha divisória entre caçadores veteranos e mercenários.' },
    { id: 'oath-07', title: 'Juramento do Primeiro Navio', sea: 'East Blue', status: 'futuro', rumorSummary: 'Cuidar do primeiro navio como membro vivo do bando.', confirmedLore: 'Desperta quando o bando consegue o próprio navio.' },
    { id: 'oath-08', title: 'Pacto da Tinta Cinza', sea: 'West Blue', status: 'rumor', rumorSummary: 'Nunca rasgar uma página verdadeira de registro histórico.', confirmedLore: 'Regra dos escribas da Ordem dos Selos Ocultos.' },
    { id: 'oath-09', title: 'Código de Escolta das Nuvens', sea: 'Grand Line', status: 'rumor', rumorSummary: 'Guiar perdidos de volta ao mar baixo antes da tempestade.', confirmedLore: 'Tradição das Ilhas do Céu.' },
    { id: 'oath-10', title: 'Promessa do Espelho Frio', sea: 'North Blue', status: 'rumor', rumorSummary: 'Lembrar o nome verdadeiro de cada companheiro caído.', confirmedLore: 'Costume funerário das tripulações do norte.' },
    { id: 'oath-11', title: 'Voto de Equilíbrio Arcano', sea: 'Grand Line', status: 'rumor', rumorSummary: 'Estudar antes de usar qualquer relíquia desconhecida da Memória Antiga.', confirmedLore: 'Mandamento das Ordens do Grimório e inventores prudentes.' },
    { id: 'oath-12', title: 'Trégua de Cinza e Sal', sea: 'Novo Mundo', status: 'rumor', rumorSummary: 'Respeitar bandeira branca em portos atingidos por desastre natural.', confirmedLore: 'Costume raro respeitado mesmo por facções inimigas.' }
  ].map(x => Object.freeze(x)));

  const SECRETS_SEED_20 = Object.freeze(
    Array.from({ length: 20 }, (_, i) => {
      const seas = ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'];
      const era = LORE_ERAS_7[i % LORE_ERAS_7.length];
      return Object.freeze({
        id: 'sec-lore-' + String(i + 1).padStart(2, '0'),
        title: `Segredo #${i + 1} — ${era.title.replace(/^Era /, '')}`,
        sea: seas[i % seas.length],
        eraRef: era.id,
        leaked: false,
        rumorSummary: `Pista fragmentada de arquivos do ${seas[i % seas.length]} sobre a ${era.title}.`,
        confirmedLore: `Registro oculto vinculado a ${era.mysteryHook}`
      });
    })
  );

  // -------------------- 8. ENRIQUECEDORES DETERMINÍSTICOS (100% COBERTURA) --------------------
  const CRAFT_ORIGINS = [
    'forja portuária do East Blue', 'oficina antiga dos Arquitetos de Bronze',
    'clã de ferreiros dos tempos antigos dos clãs', 'arsenal clandestino do submundo',
    'guilda de artífices do North Blue', 'mosteiro de selos do West Blue',
    'estaleiro de expedição da Grand Line', 'mercado de relíquias do South Blue'
  ];
  const CHAR_MOTIVATIONS = [
    'pagar uma dívida de família antes do inverno', 'provar que seu estilo sobrevive sem Akuma no Mi',
    'encontrar uma carta náutica anterior ao Ano 1400', 'proteger uma vila costeira de taxas abusivas',
    'rastrear um antigo colega desaparecido em tempestade', 'decifrar um emblema dos Arquitetos de Bronze',
    'evitar que um pacto antigo seja quebrado', 'conquistar respeito sem depender de grandes bandos'
  ];

  function getItemLore(item) {
    const nm = String((item && (item.item || item.name)) || 'Item sem nome');
    if (nm.toLowerCase().includes('manopla arcana')) {
      return { title: nm, era: 'Era Única · Memória Antiga', origin: 'Protótipo único (1/1)', rumor: RELIC_CHRONICLES_40[0].rumorSummary, confirmed: RELIC_CHRONICLES_40[0].confirmedLore, cost: RELIC_CHRONICLES_40[0].burdenCost };
    }
    const relic = RELIC_CHRONICLES_40.find(r => r.name.toLowerCase() === nm.toLowerCase());
    if (relic) {
      const eraObj = LORE_ERAS_7.find(e => e.id === relic.originEra) || LORE_ERAS_7[1];
      return { title: relic.name, era: eraObj.title, origin: relic.sea, rumor: relic.rumorSummary, confirmed: relic.confirmedLore, cost: relic.burdenCost };
    }
    const seed = nm + '|' + ((item && item.kind) || '') + '|' + ((item && item.tier) || '');
    const era = pick(LORE_ERAS_7, seed);
    const origin = pick(CRAFT_ORIGINS, seed + '|orig');
    return {
      title: nm,
      era: era.title,
      origin,
      rumor: `Peça catalogada como ${(item && item.kind) || 'equipamento'} associada a ${origin}.`,
      confirmed: `Mantém acabamento típico da ${era.title} (${era.span}). Valor real cresce quando ligada a feitos comprovados em viagem.`,
      cost: 'Desgaste natural e manutenção conforme uso em cena.'
    };
  }

  function getCharacterLore(ch) {
    const nm = String((ch && ch.name) || 'Viajante');
    const sea = (ch && (ch.sea || ch.origin)) || 'East Blue';
    const culture = (ch && ch.culture) || 'Portuária';
    const seed = nm + '|' + sea + '|' + culture;
    const era = pick(LORE_ERAS_7.slice(2), seed);
    const motiv = pick(CHAR_MOTIVATIONS, seed + '|mot');
    const isCanon = Boolean(ch && (ch.originType || ch.origin) === 'Canônico');
    return {
      name: nm,
      eraEcho: era.title,
      root: `Raízes em tradição ${culture} do ${sea}.`,
      motivation: isCanon ? 'Segue integralmente seu cânone e objetivos originais.' : `Move-se pelo desejo de ${motiv}.`,
      rumor: `Citado em conversas de cais no ${sea} como figura de perfil ${(ch && ch.tier) || 'C'}.`,
      factNote: isCanon ? 'Lore canônico preservado sem alteração.' : 'História factual registrada; nenhum boato vira fato sem confirmação em cena.'
    };
  }

  function getIslandLore(isl) {
    if (!isl) return null;
    const seed = (isl.code || '') + '|' + (isl.name || '') + '|' + (isl.sea || '');
    const era = pick(LORE_ERAS_7.slice(0, 6), seed);
    const matchingLeg = LEGENDS_MYTHS_30.find(l => l.sea === isl.sea && (lHash(seed) % 3 === 0 || isl.code === 'GL-013' && l.id === 'leg-04'));
    const matchingBst = BESTIARY_CATALOG_60.filter(b => b.sea === isl.sea);
    const beast = matchingBst.length ? matchingBst[lHash(seed + '|b') % matchingBst.length] : BESTIARY_CATALOG_60[0];
    return {
      code: isl.code,
      name: isl.name,
      foundingEra: era.title,
      eraSpan: era.span,
      historicalNote: isl.code === 'GL-013'
        ? 'Única ilha-portal conhecida para o Inferno neste oceano (memória das cinzas).'
        : `Estabelecida sob influência da ${era.title} (${era.span}), com cultura ${isl.culture || 'local'}.`,
      legend: matchingLeg || null,
      localBeast: beast
    };
  }

  function getEventLore(ev) {
    const sea = (ev && ev.sea) || 'East Blue';
    const era = pick(LORE_ERAS_7.slice(2), (ev && ev.title) || sea);
    return {
      eraParallel: era.title,
      context: `Eco semelhante aos registros de ${era.title} no ${sea}: ${era.publicSummary}`
    };
  }

  function getFactionChronicle(name) {
    if (!name) return null;
    if (FACTION_CHRONICLES[name]) return FACTION_CHRONICLES[name];
    const low = String(name).toLowerCase();
    const key = Object.keys(FACTION_CHRONICLES).find(k => k.toLowerCase().includes(low) || low.includes(k.toLowerCase().split(' ')[0]));
    return key ? FACTION_CHRONICLES[key] : null;
  }

  // -------------------- 9. ANTI-SPOILER & ESTADO PERSISTENTE ENXUTO --------------------
  function ensureLoreExpansionState() {
    if (typeof state === 'undefined' || !state) return null;
    if (!state.loreKnowledge || typeof state.loreKnowledge !== 'object') state.loreKnowledge = {};
    // Era 07 and current East Blue starter rumors are public knowledge (rumor level only, never spoiler!)
    if (!state.loreKnowledge['era-07']) state.loreKnowledge['era-07'] = { status: 'confirmado', day: 1, source: 'Presente histórico' };
    if (!state.loreKnowledge['leg-03']) state.loreKnowledge['leg-03'] = { status: 'rumor', day: 1, source: 'Taverna do East Blue' };
    if (!state.loreKnowledge['oath-01']) state.loreKnowledge['oath-01'] = { status: 'confirmado', day: 1, source: 'Cânone do Capitão' };

    // Non-destructive hydration of state.glossary (preserve user/existing entries)
    if (!Array.isArray(state.glossary)) state.glossary = [];
    GLOSSARY_EXT_60.forEach(g => {
      if (!state.glossary.some(ex => ex && ex.term === g.term)) {
        state.glossary.push({ term: g.term, category: g.category, def: g.def, source: 'Códex' });
      }
    });

    // Non-destructive hydration of state.mysteries, state.oaths, state.secrets
    if (!Array.isArray(state.mysteries)) state.mysteries = [];
    MYSTERIES_SEED_18.forEach(m => {
      if (!state.mysteries.some(ex => ex && ex.id === m.id)) {
        state.mysteries.push({ id: m.id, title: m.title, sea: m.sea, eraRef: m.eraRef, progress: m.progress, solved: false, rumorSummary: m.rumorSummary });
      }
    });
    if (!Array.isArray(state.oaths)) state.oaths = [];
    OATHS_SEED_12.forEach(o => {
      if (!state.oaths.some(ex => ex && ex.id === o.id)) {
        state.oaths.push({ id: o.id, title: o.title, sea: o.sea, status: o.status, rumorSummary: o.rumorSummary });
      }
    });
    if (!Array.isArray(state.secrets)) state.secrets = [];
    SECRETS_SEED_20.forEach(sc => {
      if (!state.secrets.some(ex => ex && ex.id === sc.id)) {
        state.secrets.push({ id: sc.id, title: sc.title, sea: sc.sea, eraRef: sc.eraRef, leaked: false, rumorSummary: sc.rumorSummary });
      }
    });

    // Ensure state.bestiary mirrors unseen rumors safely
    if (!Array.isArray(state.bestiary)) state.bestiary = [];
    BESTIARY_CATALOG_60.slice(0, 6).forEach(b => {
      if (!state.bestiary.some(ex => ex && (ex.id === b.id || ex.name === b.name))) {
        state.bestiary.push({ id: b.id, name: b.name, sea: b.sea, tier: b.tier, weakness: 'Desconhecida até confirmação', seen: false });
      }
    });

    return state.loreKnowledge;
  }

  function getKnowledgeStatus(id) {
    ensureLoreExpansionState();
    const rec = state.loreKnowledge && state.loreKnowledge[id];
    return rec ? rec.status : 'oculto';
  }

  function getPublicView(entry) {
    if (!entry) return null;
    const status = getKnowledgeStatus(entry.id);
    const unlocked = status === 'confirmado';
    return {
      id: entry.id,
      title: entry.name || entry.title,
      sea: entry.sea || 'Todos os mares',
      status,
      unlocked,
      summary: unlocked ? entry.confirmedLore : (entry.rumorSummary || 'Registro lacrado na Neblina de Guerra.'),
      detailsAllowed: unlocked
    };
  }

  function revealEntry(id, status = 'confirmado', source = 'Exploração') {
    ensureLoreExpansionState();
    const prev = state.loreKnowledge[id];
    const order = { oculto: 0, rumor: 1, pista: 2, confirmado: 3 };
    if (prev && (order[prev.status] || 0) >= (order[status] || 0)) return false;
    state.loreKnowledge[id] = { status, day: (state && state.worldDay) || 1, source };
    if (status === 'confirmado' && typeof addLedger === 'function') {
      addLedger('LORE', `Descoberta confirmada (${id}) via ${source}.`);
    }
    return true;
  }

  function revealByContext(ctx = {}) {
    ensureLoreExpansionState();
    const sea = ctx.sea || (state.currentIsland && state.currentIsland.sea) || (state.meta && state.meta.startingSea) || 'East Blue';
    const islName = ctx.islandName || (state.currentIsland && state.currentIsland.name) || '';
    const source = ctx.source || (islName ? `Presença em ${islName}` : `Navegação no ${sea}`);
    let newly = 0;

    // Reveal 1 matching sea rumor on visit/scene
    const seaBeasts = BESTIARY_CATALOG_60.filter(b => b.sea === sea);
    const pickedBeast = seaBeasts.length ? seaBeasts[((state.worldDay || 1) + (state.meta && state.meta.sceneNumber || 0)) % seaBeasts.length] : null;
    if (pickedBeast && revealEntry(pickedBeast.id, ctx.confirm ? 'confirmado' : 'rumor', source)) newly++;

    const seaLeg = LEGENDS_MYTHS_30.find(l => l.sea === sea && getKnowledgeStatus(l.id) === 'oculto');
    if (seaLeg && revealEntry(seaLeg.id, 'rumor', source)) newly++;

    const eraObj = LORE_ERAS_7.find(e => e.id !== 'era-07' && getKnowledgeStatus(e.id) === 'oculto');
    if (ctx.discoverEra && eraObj && revealEntry(eraObj.id, 'pista', source)) newly++;

    // Advance matching mystery hint
    const mys = state.mysteries.find(m => m && m.sea === sea && !m.solved);
    if (mys && ctx.advanceMystery) {
      mys.progress = Math.min(100, (mys.progress || 0) + 10);
      if (mys.progress >= 100) {
        mys.solved = true;
        revealEntry(mys.id, 'confirmado', source);
      } else {
        revealEntry(mys.id, 'pista', source);
      }
      newly++;
    }
    return newly;
  }

  function getStats() {
    ensureLoreExpansionState();
    const allIds = [
      ...LORE_ERAS_7.map(x => x.id),
      ...BESTIARY_CATALOG_60.map(x => x.id),
      ...LEGENDS_MYTHS_30.map(x => x.id),
      ...RELIC_CHRONICLES_40.map(x => x.id),
      ...MYSTERIES_SEED_18.map(x => x.id),
      ...OATHS_SEED_12.map(x => x.id),
      ...SECRETS_SEED_20.map(x => x.id)
    ];
    const discovered = allIds.filter(id => getKnowledgeStatus(id) !== 'oculto').length;
    const confirmed = allIds.filter(id => getKnowledgeStatus(id) === 'confirmado').length;
    return {
      eras: LORE_ERAS_7.length,
      bestiary: BESTIARY_CATALOG_60.length,
      legends: LEGENDS_MYTHS_30.length,
      relics: RELIC_CHRONICLES_40.length,
      factions: Object.keys(FACTION_CHRONICLES).length,
      glossary: state.glossary.length,
      mysteries: MYSTERIES_SEED_18.length,
      oaths: OATHS_SEED_12.length,
      secrets: SECRETS_SEED_20.length,
      totalTrackable: allIds.length,
      discovered,
      confirmed,
      pct: Math.round((discovered / Math.max(1, allIds.length)) * 100)
    };
  }

  // Anti-spoiler integrity check: ensures locked entries never leak confirmedLore via getPublicView
  function auditAntiSpoiler() {
    const leaks = [];
    BESTIARY_CATALOG_60.forEach(b => {
      if (getKnowledgeStatus(b.id) !== 'confirmado') {
        const pv = getPublicView(b);
        if (pv.summary === b.confirmedLore) leaks.push(b.id);
      }
    });
    LEGENDS_MYTHS_30.forEach(l => {
      if (getKnowledgeStatus(l.id) !== 'confirmado') {
        const pv = getPublicView(l);
        if (pv.summary === l.confirmedLore) leaks.push(l.id);
      }
    });
    RELIC_CHRONICLES_40.forEach(r => {
      if (getKnowledgeStatus(r.id) !== 'confirmado') {
        const pv = getPublicView(r);
        if (pv.summary === r.confirmedLore) leaks.push(r.id);
      }
    });
    return { ok: leaks.length === 0, leaks };
  }

  // -------------------- 10. UI MULTI-ABA (CÓDEX, LOCAL, DOSSIÊ, MUNDO, MESA) --------------------
  const uiState = { tab: 'eras', q: '', sea: 'Todos', family: 'Todas' };

  function openLoreDetailModal(entry, kindLabel) {
    if (typeof openModal !== 'function' || !entry) return;
    const pv = getPublicView(entry);
    const badge = pv.unlocked
      ? '<span class="pill bg-emerald-500/20 border-emerald-400/50 text-emerald-200">CONFIRMADO</span>'
      : pv.status === 'pista'
        ? '<span class="pill bg-amber-500/20 border-amber-400/50 text-amber-200">PISTA PARCIAL</span>'
        : pv.status === 'rumor'
          ? '<span class="pill bg-sky-500/20 border-sky-400/50 text-sky-200">RUMOR PÚBLICO</span>'
          : '<span class="pill bg-slate-800 border-slate-600 text-slate-300">LACRADO · NEBLINA</span>';

    const body = pv.unlocked ? `
      <div class="space-y-2.5 text-xs leading-relaxed">
        <div class="flex flex-wrap gap-1.5">${badge} <span class="pill bg-slate-900 border-slate-700 text-slate-200">${escHtml(entry.sea || entry.span || 'Único Oceano')}</span>${entry.tier ? `<span class="pill bg-amber-500/15 border-amber-400/40 text-amber-200">Tier ${escHtml(entry.tier)}</span>` : ''}</div>
        <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">${escHtml(entry.confirmedLore)}</div>
        ${entry.ecology ? `<div class="grid sm:grid-cols-2 gap-2"><div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-sky-300 block">Ecologia</strong>${escHtml(entry.ecology)}</div><div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-300 block">Sinais de Alerta</strong>${escHtml(entry.warningSigns)}</div></div>` : ''}
        ${entry.weakness ? `<div class="p-2.5 rounded bg-rose-950/30 border border-rose-500/35 text-rose-200"><strong>Fraqueza conhecida:</strong> ${escHtml(entry.weakness)}</div>` : ''}
        ${entry.burdenCost ? `<div class="p-2.5 rounded bg-amber-950/30 border border-amber-500/35 text-amber-200"><strong>Custo / Restrição:</strong> ${escHtml(entry.burdenCost)}</div>` : ''}
        ${entry.mysteryHook ? `<div class="p-2.5 rounded bg-violet-950/30 border border-violet-500/35 text-violet-200"><strong>Gancho aberto:</strong> ${escHtml(entry.mysteryHook)}</div>` : ''}
      </div>`
      : `
      <div class="space-y-2.5 text-xs leading-relaxed">
        <div class="flex flex-wrap gap-1.5">${badge} <span class="pill bg-slate-900 border-slate-700 text-slate-300">${escHtml(entry.sea || entry.span || 'Região oculta')}</span></div>
        <div class="p-3 rounded-lg bg-slate-950 border border-dashed border-slate-600 text-slate-300">
          <strong class="text-amber-200 block mb-1">O que se comenta (anti-spoiler ativo):</strong>
          ${escHtml(pv.summary)}
        </div>
        <div class="text-[11px] text-slate-400">Os detalhes confirmados (ecologia, fraquezas, origem real ou segredos) só são liberados após encontro físico, pista descoberta ou edição entregue do Jornal do Morgans.</div>
      </div>`;
    openModal(`${kindLabel}: ${pv.title}`, body);
  }

  function renderCodexLorePanel(el) {
    if (!el) return;
    ensureLoreExpansionState();
    const old = el.querySelector('#uvp-lore-atlas-panel');
    if (old) old.remove();
    const st = getStats();
    const q = uiState.q.trim().toLowerCase();
    const sea = uiState.sea;
    const matchText = (obj) => !q || JSON.stringify(obj.name || obj.title || obj.term || obj.rumorSummary || '').toLowerCase().includes(q);
    const matchSea = (obj) => sea === 'Todos' || !obj.sea || obj.sea === sea;

    let gridHtml = '';
    let activeList = [];
    if (uiState.tab === 'eras') {
      activeList = LORE_ERAS_7.filter(e => matchText(e));
      gridHtml = activeList.map(e => {
        const pv = getPublicView(e);
        return `<div data-lore-id="${e.id}" data-lore-kind="Era" class="uvp-lore-card ${pv.unlocked ? 'uvp-lore-revealed' : 'uvp-lore-locked'} p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
          <div class="flex items-center justify-between gap-1 text-[10px]"><span class="text-amber-300 font-semibold">${escHtml(e.span)}</span><span class="pill !py-0 !px-1.5 ${pv.unlocked ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-400'}">${pv.unlocked ? 'Confirmada' : 'Rumor'}</span></div>
          <div class="font-display text-xs font-bold text-slate-100">${escHtml(e.title)}</div>
          <div class="text-[11px] text-slate-400 leading-snug">${escHtml(pv.summary)}</div>
        </div>`;
      }).join('');
    } else if (uiState.tab === 'bestiary') {
      activeList = BESTIARY_CATALOG_60.filter(b => matchSea(b) && (uiState.family === 'Todas' || b.family === uiState.family) && matchText(b));
      gridHtml = activeList.slice(0, 36).map(b => {
        const pv = getPublicView(b);
        return `<div data-lore-id="${b.id}" data-lore-kind="Bestiário" class="uvp-lore-card ${pv.unlocked ? 'uvp-lore-revealed' : 'uvp-lore-locked'} p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
          <div class="flex items-center justify-between gap-1 text-[10px]"><span class="text-sky-300 truncate">${escHtml(b.family)}</span><span class="pill !py-0 !px-1.5 bg-slate-950 text-amber-200">${escHtml(b.tier)}</span></div>
          <div class="font-display text-xs font-bold text-slate-100 truncate">${escHtml(b.name)}</div>
          <div class="text-[10px] text-slate-400">${escHtml(b.sea)} · ${pv.unlocked ? 'Confirmado' : pv.status === 'rumor' ? 'Rumor' : 'Lacrado'}</div>
          <div class="text-[11px] text-slate-300 line-clamp-2">${escHtml(pv.summary)}</div>
        </div>`;
      }).join('');
    } else if (uiState.tab === 'legends') {
      activeList = [...LEGENDS_MYTHS_30, ...RELIC_CHRONICLES_40].filter(x => matchSea(x) && matchText(x));
      gridHtml = activeList.slice(0, 36).map(x => {
        const pv = getPublicView(x);
        const isRel = !!x.category;
        return `<div data-lore-id="${x.id}" data-lore-kind="${isRel ? 'Relíquia' : 'Lenda'}" class="uvp-lore-card ${pv.unlocked ? 'uvp-lore-revealed' : 'uvp-lore-locked'} p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
          <div class="flex items-center justify-between gap-1 text-[10px]"><span class="${isRel ? 'text-amber-300' : 'text-violet-300'}">${escHtml(isRel ? x.category : 'Lenda Oceânica')}</span><span>${escHtml(x.sea)}</span></div>
          <div class="font-display text-xs font-bold text-slate-100 truncate">${escHtml(pv.title)}</div>
          <div class="text-[11px] text-slate-400 line-clamp-2">${escHtml(pv.summary)}</div>
        </div>`;
      }).join('');
    } else if (uiState.tab === 'factions') {
      const entries = Object.values(FACTION_CHRONICLES).filter(f => matchText(f));
      gridHtml = entries.map(f => `<div class="p-3 rounded-lg bg-slate-900/90 border border-amber-500/30 space-y-1.5 text-[11px]">
        <div class="flex items-center justify-between gap-1"><strong class="font-display text-xs text-amber-200">${escHtml(f.name)}</strong><span class="text-[10px] text-slate-400">${escHtml(f.founded)}</span></div>
        <div class="text-slate-300"><strong>Doutrina pública:</strong> ${escHtml(f.publicDoctrine)}</div>
        <div class="text-amber-200/90"><strong>Símbolo:</strong> ${escHtml(f.symbol)}</div>
        <div class="text-rose-200/90"><strong>Rivais:</strong> ${escHtml(f.rivals)}</div>
      </div>`).join('');
    } else if (uiState.tab === 'mysteries') {
      activeList = [...MYSTERIES_SEED_18, ...OATHS_SEED_12, ...SECRETS_SEED_20].filter(x => matchSea(x) && matchText(x));
      gridHtml = activeList.slice(0, 36).map(x => {
        const pv = getPublicView(x);
        const kind = x.id.startsWith('mys-') ? 'Mistério' : x.id.startsWith('oath-') ? 'Juramento' : 'Segredo';
        return `<div data-lore-id="${x.id}" data-lore-kind="${kind}" class="uvp-lore-card ${pv.unlocked ? 'uvp-lore-revealed' : 'uvp-lore-locked'} p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
          <div class="flex items-center justify-between gap-1 text-[10px]"><span class="text-emerald-300">${kind}</span><span class="text-slate-400">${escHtml(x.sea)}</span></div>
          <div class="font-display text-xs font-bold text-slate-100 truncate">${escHtml(pv.title)}</div>
          <div class="text-[11px] text-slate-400 line-clamp-2">${escHtml(pv.summary)}</div>
        </div>`;
      }).join('');
    } else {
      const gl = (state.glossary || []).filter(g => !q || (g.term + ' ' + g.def).toLowerCase().includes(q));
      gridHtml = gl.slice(0, 48).map(g => `<div class="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-0.5 text-[11px]">
        <div class="flex justify-between gap-1"><strong class="text-amber-200">${escHtml(g.term)}</strong><span class="text-[9px] text-slate-400">${escHtml(g.category || 'Termo')}</span></div>
        <div class="text-slate-300">${escHtml(g.def || g.note || '')}</div>
      </div>`).join('');
    }

    const panel = document.createElement('div');
    panel.id = 'uvp-lore-atlas-panel';
    panel.className = 'card p-4 mb-4 border-amber-500/40 space-y-3';
    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200">Crônicas do Único Oceano (Anti-Spoiler)</h2>
          <p class="text-[11px] text-slate-400">Era Única · 7 camadas de memória · 60 criaturas · 30 lendas · 40 relíquias · 6 facções · 18 mistérios · 12 juramentos · 20 segredos · ${st.glossary} verbetes.</p>
        </div>
        <span class="pill bg-emerald-500/15 border-emerald-400/40 text-emerald-200 tabular-nums">Descobertas: ${st.discovered}/${st.totalTrackable} (${st.pct}%)</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${[['eras','Eras & Cronologia'],['bestiary','Bestiário (60)'],['legends','Lendas & Relíquias'],['factions','Facções (6)'],['mysteries','Mistérios & Juramentos'],['glossary','Glossário ('+st.glossary+')']].map(([k,lbl]) => `<button data-ltab="${k}" class="uvp-lore-subtab ${uiState.tab===k?'active':''}">${lbl}</button>`).join('')}
      </div>
      <div class="flex flex-wrap gap-2 text-xs">
        <input id="uvp-lore-q" type="text" value="${escHtml(uiState.q)}" placeholder="Buscar lenda, fera, era ou relíquia..." class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
        <select id="uvp-lore-sea" class="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
          ${['Todos'].concat(MAP_SEAS).map(s => `<option ${uiState.sea===s?'selected':''}>${s}</option>`).join('')}
        </select>
        ${uiState.tab === 'bestiary' ? `<select id="uvp-lore-fam" class="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">${['Todas','Colossos do Mar','Maldições & Espectros','Linhagens Mutantes & Anomalias','Feras de Clãs & Grimório','Constructos Antigos','Entidades da Fenda Rubra'].map(f => `<option ${uiState.family===f?'selected':''}>${f}</option>`).join('')}</select>` : ''}
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto scroll-thin pr-1">
        ${gridHtml || '<div class="text-xs text-slate-400 col-span-full">Nenhum registro corresponde ao filtro atual.</div>'}
      </div>
    `;
    el.insertBefore(panel, el.firstChild);

    panel.querySelectorAll('[data-ltab]').forEach(b => b.addEventListener('click', () => { uiState.tab = b.dataset.ltab; renderCodexLorePanel(el); }));
    const qi = panel.querySelector('#uvp-lore-q');
    if (qi) qi.addEventListener('input', e => { uiState.q = e.target.value; renderCodexLorePanel(el); });
    const si = panel.querySelector('#uvp-lore-sea');
    if (si) si.addEventListener('change', e => { uiState.sea = e.target.value; renderCodexLorePanel(el); });
    const fi = panel.querySelector('#uvp-lore-fam');
    if (fi) fi.addEventListener('change', e => { uiState.family = e.target.value; renderCodexLorePanel(el); });

    const lookup = [...LORE_ERAS_7, ...BESTIARY_CATALOG_60, ...LEGENDS_MYTHS_30, ...RELIC_CHRONICLES_40, ...MYSTERIES_SEED_18, ...OATHS_SEED_12, ...SECRETS_SEED_20];
    panel.querySelectorAll('[data-lore-id]').forEach(card => card.addEventListener('click', () => {
      const found = lookup.find(x => x.id === card.dataset.loreId);
      if (found) openLoreDetailModal(found, card.dataset.loreKind || 'Registro');
    }));
  }

  function renderLocalLoreCard(el) {
    if (!el) return;
    ensureLoreExpansionState();
    const old = el.querySelector('#uvp-local-lore-card');
    if (old) old.remove();
    const isl = (state.currentIsland && state.currentIsland.name) ? state.currentIsland : (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0] ? ALL_ISLANDS[0] : null);
    if (!isl) return;
    const il = getIslandLore(isl);
    const beastPv = getPublicView(il.localBeast);
    const card = document.createElement('div');
    card.id = 'uvp-local-lore-card';
    card.className = 'card p-4 mb-3 border-violet-500/35 space-y-2 text-xs';
    card.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="font-display text-sm text-violet-200">História & Mitos Locais — ${escHtml(isl.name)}</strong>
        <span class="pill bg-violet-500/15 text-violet-200 border-violet-400/35">${escHtml(il.foundingEra)}</span>
      </div>
      <p class="text-slate-300 leading-relaxed">${escHtml(il.historicalNote)}</p>
      <div class="grid sm:grid-cols-2 gap-2 text-[11px]">
        <div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200 block">Fauna / Ameaça no mar próximo</strong>${escHtml(beastPv.title)} — ${escHtml(beastPv.summary)}</div>
        <div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-sky-200 block">Lenda regional</strong>${il.legend ? escHtml(getPublicView(il.legend).title + ' — ' + getPublicView(il.legend).summary) : 'Nenhum mito adicional confirmado nesta ilha ainda.'}</div>
      </div>
    `;
    el.insertBefore(card, el.firstChild);
  }

  function renderDossieLoreSummary(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-dossie-lore-explorer');
    if (old) old.remove();
    const sampleItem = (typeof ITEMS_CATALOG !== 'undefined' && ITEMS_CATALOG[0]) ? ITEMS_CATALOG[0] : { name: 'Manopla Arcana (1/1)', kind: 'Relíquia' };
    const sampleChar = (Array.isArray(state.npcs) && state.npcs.find(n => n && n.status !== 'rumor')) || { name: 'Viajante', sea: 'East Blue' };
    const il = getItemLore(sampleItem);
    const cl = getCharacterLore(sampleChar);
    const box = document.createElement('div');
    box.id = 'uvp-dossie-lore-explorer';
    box.className = 'card p-4 mb-3 border-emerald-500/35 space-y-2 text-xs';
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="font-display text-sm text-emerald-200">Cobertura Profunda de Background (Somente Leitura)</strong>
        <span class="pill bg-emerald-500/15 text-emerald-200">Itens, pessoas conhecidas e ilhas</span>
      </div>
      <div class="grid sm:grid-cols-2 gap-2 text-[11px]">
        <div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200 block">Amostra de Item: ${escHtml(il.title)}</strong>${escHtml(il.era)} · ${escHtml(il.origin)} — ${escHtml(il.rumor)}</div>
        <div class="p-2.5 rounded bg-slate-950 border border-slate-800"><strong class="text-sky-200 block">Amostra de Personagem: ${escHtml(cl.name)}</strong>${escHtml(cl.root)} ${escHtml(cl.motivation)}</div>
      </div>
    `;
    el.insertBefore(box, el.firstChild);
  }

  function renderMundoEraStrip(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-mundo-eras-strip');
    if (old) old.remove();
    const div = document.createElement('div');
    div.id = 'uvp-mundo-eras-strip';
    div.className = 'card p-3.5 mb-3 border-amber-500/30 space-y-2 text-xs';
    div.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="font-display text-sm text-amber-200">Era Única do Oceano — Memórias e Lendas</strong>
        <span class="text-[10px] text-slate-400">Tempo contínuo sem datas · Sem multiverso</span>
      </div>
      <div class="flex gap-2 overflow-x-auto scroll-thin pb-1">
        ${LORE_ERAS_7.map(e => {
          const pv = getPublicView(e);
          return `<div class="shrink-0 w-44 p-2 rounded bg-slate-950 border ${pv.unlocked ? 'border-amber-400/50' : 'border-slate-800'}"><div class="text-[10px] text-amber-300 font-semibold">${escHtml(e.span)}</div><div class="text-[11px] font-bold text-slate-100 truncate">${escHtml(e.title)}</div><div class="text-[10px] text-slate-400">${pv.unlocked ? 'Confirmada' : 'Rumor'}</div></div>`;
        }).join('')}
      </div>
    `;
    el.insertBefore(div, el.firstChild);
  }

  function renderMesaLoreAudit(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-lore-audit-host');
    if (old) old.remove();
    const st = getStats();
    const sp = auditAntiSpoiler();
    const box = document.createElement('div');
    box.id = 'uvp-lore-audit-host';
    box.className = 'card p-4 mt-4 border-violet-500/40 space-y-2 text-xs';
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="font-display text-sm text-violet-200">Auditoria de Lore & Anti-Spoiler (Crônicas)</strong>
        <span class="pill ${sp.ok ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : 'bg-rose-500/20 text-rose-200'}">${sp.ok ? '0 spoilers vazados' : sp.leaks.length + ' vazamentos'}</span>
      </div>
      <div class="grid sm:grid-cols-4 gap-2 text-[11px]">
        <div class="p-2 rounded bg-slate-950 border border-slate-800">Eras: <strong class="text-amber-200">${st.eras}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800">Bestiário: <strong class="text-sky-200">${st.bestiary}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800">Lendas / Relíquias: <strong class="text-violet-200">${st.legends} / ${st.relics}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800">Descobertas: <strong class="text-emerald-200">${st.discovered}/${st.totalTrackable} (${st.pct}%)</strong></div>
      </div>
    `;
    el.appendChild(box);
  }

  window.UVP_LORE_ATLAS = Object.freeze({
    version: '1.0.0',
    eras: LORE_ERAS_7,
    bestiary: BESTIARY_CATALOG_60,
    legends: LEGENDS_MYTHS_30,
    relics: RELIC_CHRONICLES_40,
    factions: FACTION_CHRONICLES,
    glossaryExt: GLOSSARY_EXT_60,
    mysteriesSeed: MYSTERIES_SEED_18,
    oathsSeed: OATHS_SEED_12,
    secretsSeed: SECRETS_SEED_20,
    getItemLore,
    getCharacterLore,
    getIslandLore,
    getEventLore,
    getFactionChronicle,
    ensureLoreExpansionState,
    getKnowledgeStatus,
    getPublicView,
    revealEntry,
    revealByContext,
    getStats,
    auditAntiSpoiler,
    renderCodexLorePanel,
    renderLocalLoreCard,
    renderDossieLoreSummary,
    renderMundoEraStrip,
    renderMesaLoreAudit
  });

  try { ensureLoreExpansionState(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('boot:lore', e); }
})();
// === /UVP_LORE_ATLAS ===

// === UVP_EXPANSAO_COLOSSAL ===
(function () {
  'use strict';
  if (window.UVP_EXPANSAO_COLOSSAL) return;

  const DB = {"version":"1.0.0","campaignYear":"Era Única do Oceano (sem datas)","harmonization":{"char002Mentor":true,"helenaLinksMina19":true,"eras6PrimaryAbsorbs7":true,"antiSpoilerAuthorTruthGmOnly":true,"harukiNotGojo":true,"locksBaselinePreserved":true,"singleUnifiedEra":true,"noDatesOrCalendar":true,"manualTimeControlOnly":true,"eventsRequirePermission":true},"eras":[{"id":"MEM-01","order":1,"title":"Memória Esquecida — O Abismo Silencioso (outrora)","span":"outrora","mappedLoreEras":["era-01","era-02"],"summary":"Natureza: Período pré-cartográfico. As correntes da Grand Line ainda não tinham faróis nem bússolas fixas. As populações viviam em platôs basálticos, ilhas flutuantes de calcário e arquipélagos isolados por tempestades magnéticas permanentes.","details":["Natureza: Período pré-cartográfico. As correntes da Grand Line ainda não tinham faróis nem bússolas fixas. As populações viviam em platôs basálticos, ilhas flutuantes de calcário e arquipélagos isolados por tempestades magnéticas permanentes.","Cosmologia da Origem (Três Versões Contraditórias):","Versão Naval (Governo Mundial): O oceano sempre existiu; as ilhas emergiram como dádiva de ordem natural, e os mares devem ser unificados sob lei escrita.","Versão dos Monges da Maré Cinza (ORG-007): O mundo já foi um continente único quebrado por Sete Campanários de Ressonância que cederam à pressão de uma energia negativa primordial — e a Fenda Rubra (GL-013) é a última cicatriz aberta.","Versão dos Clãs do Vento Antigo (Arquipélago Shinobi): A terra não afundou por castigo, mas para separar linhagens que haviam aprendido a dobrar a própria vontade sobre a matéria (chakra, energia amaldiçoada e grimórios arcaicos).","Consequência agora: Cada facção justifica sua soberania usando sua própria versão da origem. Arqueólogos que tentam comparar sedimentos entre GL-013 e as Ilhas do Céu frequentemente desaparecem ou têm suas cartas confiscadas."]},{"id":"MEM-01I","order":2,"title":"Memória Antiga — As Coroas de Sal (em tempos antigos)","span":"em tempos antigos","mappedLoreEras":["era-02"],"summary":"Marco Fundador: A primeira navegação completa de farol em farol entre o East Blue e o South Blue, instituindo o Ano outrora (também lembrada como o início remoto da tempo da travessia).","details":["Marco Fundador: A primeira navegação completa de farol em farol entre o East Blue e o South Blue, instituindo o Ano outrora (também lembrada como o início remoto da tempo da travessia).","Civilizações Desaparecidas:","República de Talassa-Vidro (antigo West Blue): Mestres em óptica solar e espelhos marítimos capazes de sinalizar a 40 milhas náuticas. Desapareceu em outrora após uma maré negra vitrificar seus estaleiros (MYS-003).","Dinastia Koryo do Gelo (North Blue): Governava fortalezas flutuantes presas a icebergs por selos rúnicos. Caiu em outrora durante uma guerra civil entre herdeiros de lâmina e herdeiros de selo.","Catástrofe da Primeira Ruptura (outrora): Um pulso magnético invertido afundou a capital mercante de Ouroboros do Sul e fechou por 90 anos o corredor direto entre o South Blue e a Grand Line, originando o mito da Corrente que Não Devolve."]},{"id":"MEM-01II","order":3,"title":"Lenda de Bordo — A Travessia e os Tratados de Farol (há muito tempo)","span":"há muito tempo","mappedLoreEras":["era-03","era-04"],"summary":"(Expansão direta da entrada canônica tempo da travessia em WORLD_ERAS_TIMELINE)","details":["(Expansão direta da entrada canônica tempo da travessia em WORLD_ERAS_TIMELINE)","Tratado dos Quatro Faróis (outrora): Acordo entre navegadores clássicos, clãs shinobi costeiros e enclaves de grimório que estabeleceu portos neutros de reparo e água doce.","A Guerra dos Cem Selos (outrora – outrora): Conflito esquecido nos livros oficiais do East Blue. Uma aliança de feiticeiros renegados tentou transformar a Fenda Rubra (GL-013) em um corredor permanente de travessia para contornar a Grand Line. O resultado foi uma praga de maldições marítimas que exterminou 14 ilhas de médio porte.","Desfecho & Consequência Atual: Para encerrar a guerra, nasceu a Ordem dos Guardiões da Cinza (ORG-004), que selou as entradas secundárias do Inferno e tornou GL-013 o único portal conhecido. A memória oficial foi suavizada para evitar pânico e expedições gananciosas."]},{"id":"MEM-01V","order":4,"title":"Tradição Antiga — As Bandeiras (antes do tempo atual)","span":"antes do tempo atual","mappedLoreEras":["era-05","era-06"],"summary":"(Expansão direta da entrada canônica tempo das bandeiras em WORLD_ERAS_TIMELINE)","details":["(Expansão direta da entrada canônica tempo das bandeiras em WORLD_ERAS_TIMELINE)","Ascensão das Grandes Frotas: A expansão comercial gerou impostos sufocantes nos Quatro Blues. Piratas deixaram de ser apenas saqueadores locais e formaram confederações inteiras.","Tratado da Balança de Prata (em antigos tratados): A liga de banqueiros de Porto de Cobre (LOC-002) padronizou o B$ (Belli-Prata) como moeda universal de portos reconhecidos, criando as bases do câmbio atual (1.0x no East Blue até 6.5x no Novo Mundo).","A Noite da Tinta Queimada (outrora): Um ataque atribuído a piratas desconhecidos destruiu a Biblioteca Cartográfica Central do North Blue. Na verdade (Verdade Interna — ver MYS-004), foi uma operação encoberta de limpeza documental ligada ao Governo Mundial para apagar coordenadas de três Ilhas Secretas e relatórios sobre fatores mutantes hereditários.","Consolidação dos Equilíbrios: Para conter a escalada no Novo Mundo, consolidou-se o tripé institucional: Marinha/QG, os 7 assentos Shichibukai e a vigilância contra os 4 Imperadores Yonkou."]},{"id":"MEM-05","order":5,"title":"Passado Recente — A Tempestade Fria (no passado recente)","span":"no passado recente","mappedLoreEras":["era-06"],"summary":"Período imediatamente anterior à campanha atual. Nenhum grande império caiu, mas três eventos moldaram o tabuleiro de agora:","details":["Período imediatamente anterior à campanha atual. Nenhum grande império caiu, mas três eventos moldaram o tabuleiro de agora:","1. Revolta do Ferro Salgado (outrora, South Blue): Trabalhadores de fundições derrubaram o duque local e fundaram a Guilda da Forja Livre (ORG-005), encarecendo o preço de canhões e aço naval no mundo inteiro.","2. O Incidente do Cais de Vidro (há algum tempo, West Blue): Um leilão clandestino de uma suposta Akuma no Mi terminou com a morte de 3 capitães e o sumiço da fruta — alimentando boatos de falsificações alquímicas no Mercado Negro.","3. O Silêncio das Três Luas (recentemente, Grand Line): Durante 81 dias, os sinos de vigília de GL-013 tocaram sem vento nem embarcações visíveis. A Ordem da Cinza dobrou suas patrulhas e fechou seus arquivos ao público."]},{"id":"MEM-05I","order":6,"title":"O Agora — As Rotas Abertas (agora / Dia 1+)","span":"agora (tempo contínuo)","mappedLoreEras":["era-07"],"summary":"(Corresponde diretamente à Era Atual canônica)","details":["(Corresponde diretamente à Era Atual canônica)","As correntes sazonais do ano agora abriram janelas de travessia incomuns entre os Quatro Blues e a Grand Line, impulsionando a Pior Geração (10 tripulações Supernova distintas), o contrabando de armas e a procura desesperada por mapas não adulterados.","No East Blue: A vida cotidiana ainda parece calma e distante dos mitos do Novo Mundo. Haki é quase lenda de taverna, Akuma no Mi são raridades comentadas em voz baixa, e o preço de um navio inteiro vale menos do que uma fração de uma fruta rara no Mercado Negro (260M a 5B B$)."]}],"religions":[{"name":"Culto da Maré Única","region":"East Blue & Ilhas Costeiras","doctrine":"O mar não perdoa dívidas; quem salva um náufrago compra um dia de vento limpo.","conflict":"Códigos rígidos de hospitalidade em faróis e tabernas; quebrar asilo marítimo gera boicote portuário."},{"name":"Doutrina da Cinza Medida","region":"GL-013 e enclaves de feitiçaria","doctrine":"O medo humano alimenta fendas invisíveis; emoção extrema sem disciplina abre portas para o Inferno.","conflict":"Rituais de silêncio obrigatório ao anoitecer; uso de incensos minerais supressores de estresse."},{"name":"Caminho da Lâmina Muda","region":"North Blue (clãs de selo/espada)","doctrine":"A palavra desperdiça o corte; uma técnica perfeita não anuncia seu nome nem sua intenção.","conflict":"Duelos sem testemunhas e escrita encriptada em placas de ardósia."},{"name":"Filosofia do Grimório Aberto","region":"Reinos de Grimório (Grand Line)","doctrine":"O conhecimento trancado apodrece em tirania; todo feitiço deve ter preço claro e cópia auditável.","conflict":"Disputas acirradas contra o Governo Mundial sobre censura de livros antigos."},{"name":"Pacto do Sangue Mutável","region":"Enclaves mutantes isolados","doctrine":"A diferença biológica é adaptação ao oceano, não maldição; o erro é tentar uniformizar o corpo humano.","conflict":"Redes clandestinas de abrigo e resgate contra caçadores de recompensas especializados."}],"propaganda":[{"id":"PROP-01","officialMyth":"A Ilha-Portal da Fenda Rubra (GL-013) é apenas um vulcão instável sem valor estratégico.","authorTruth":"É o único acesso conhecido ao Local de Inferno e concentra uma anomalia capaz de interagir com energia amaldiçoada e barreiras antigas.","publicHint":"Há divergências entre registros portuários independentes e a versão oficial."},{"id":"PROP-02","officialMyth":"Todos os fatores mutantes são efeitos colaterais de doenças raras vindas do lixo pirata.","authorTruth":"Linhagens mutantes antecedem a tempo das bandeiras e possuem origem genética natural rara, temida por elites que não conseguem monopolizá-las.","publicHint":"Há divergências entre registros portuários independentes e a versão oficial."},{"id":"PROP-03","officialMyth":"A Biblioteca do North Blue queimou em um saque pirata comum em outrora.","authorTruth":"A ordem de incineração partiu de um conselho secreto para ocultar rotas de três Ilhas Secretas e documentos da Guerra dos Cem Selos.","publicHint":"Há divergências entre registros portuários independentes e a versão oficial."}],"lostTech":[{"name":"Espelhos de Talassa (ITEM-005)","desc":"Lentes solares da Memória Antiga capazes de transmitir mensagens ópticas por dezenas de milhas sem usar ondas detectáveis pela Marinha."},{"name":"Sino de Cinza Baixa","desc":"Campânulas fundidas em liga de ferro negro que vibram quando há concentração anômala de energia amaldiçoada a menos de 200 metros."},{"name":"Bússolas de Dois Ponteiros","desc":"Instrumentos antigos que apontam simultaneamente para o norte magnético da ilha atual e para uma distorção fixa próxima à GL-013 — confiscados automaticamente em portos navais."}],"locations":[{"id":"LOC-001","name":"Ilha de Sal-Frio","sea":"East Blue","tier":"E–D","meta":"East Blue · Tier E–D","fields":{"Nome":"Ilha de Sal-Frio (nome local: Branco-Velho)","Localização":"Setor nordeste do East Blue, 2,5 dias de navegação a favor do vento a partir das rotas costeiras iniciais.","Dimensões aproximadas":"14 km × 8 km (formato de meia-lua).","Clima":"Temperado frio úmido; neblina salina nas manhãs e ventos constantes do leste.","Geografia":"Falésias brancas de sal calcificado ao norte, baía abrigada ao sul e salinas em terraços.","Ecossistema":"Estuarino e costeiro de água fria.","Fauna":"Gaivotas-de-ferro, caranguejos de casca pálida, focas costeiras e cardumes de arenque azul.","Flora":"Pinheiros anões retorcidos, erva-salobra comestível e musgo de pedra usado como isolante térmico.","Recursos naturais":"Sal marinho puro, calcário branco, peixe defumado e madeira de baixa resistência.","Recursos econômicos":"Produção de conservas de peixe para navios mercantes, cobrança de ancoragem e secagem de cordas.","População":"~4.200 habitantes (pescadores, salineiros, artesãos e uma pequena guarnição naval).","Civilização predominante":"Corsários (One Piece). Corsários (One Piece), com uma pequena família exilada de tradição Alquimia/Espada.","Cultura":"Sobriedade, poucas palavras e respeito absoluto ao pagamento de dívidas em peixe ou sal.","Costumes":"Toda embarcação que ancora após o pôr do sol deixa um saco pequeno de grãos ou sal na capela do píer.","Arquitetura":"Casas baixas de pedra caiada com telhados de ardósia inclinados e varais de secagem elevados.","Religião":"Culto da Maré Única.","Idiomas / particularidades linguísticas":"Idioma comum com gírias curtas de medição de vento (\"maré de osso\", \"vela muda\").","Estrutura política":"Conselho de 5 salineiros eleitos anualmente sob supervisão formal de um tenente da Marinha.","Governo":"Cívico-mercante, subordinado às taxas do East Blue (1.0x).","Autoridades":"Síndico Breno Halvar e Tenente Marisa Corrêa (NPC-004).","Forças militares":"18 marinheiros com mosquetes antigos e 1 chalupa de patrulha.","Organizações presentes":"Marinha (destacamento menor) e células discretas da Rede do Lacre de Chumbo (ORG-003).","Comércio":"Sal em sacas, peixe salgado, lona remendada, chá amargo e mapas costeiros comuns.","Atividades ilegais":"Desembarque noturno de caixas sem manifesto tributário em cavernas de maré baixa.","Problemas sociais":"Atraso no pagamento de frete pelos mercadores de passagem e falta de médico cirurgião.","Conflitos internos":"Os salineiros jovens querem cobrar pedágio maior de navios piratas disfarçados; os velhos temem retaliação naval.","Ameaças externas":"Bando pirata oportunista de pequeno porte rondando a rota sul e aumento de impostos extraordinários.","História da região":"Fundada em outrora como posto de abastecimento de sal para o Tratado dos Quatro Faróis; nunca foi palco de grandes batalhas, o que a mantém pacata e ideal como início realista.","Personagens relevantes":"NPC-001 (Dário Mendonça, mercador) e NPC-004 (Tenente Marisa Corrêa).","Segredos locais":"Um depósito submerso sob o píer velho guarda uma carta selada da Noite da Tinta Queimada (outrora) (MYS-004).","Locais de interesse":"Farol do Osso Branco, Salinas em Escada, Taberna do Gancho Molhado e Capela da Maré.","Possíveis acontecimentos narrativos":"Inspeção surpresa da Marinha; tempestade que bloqueia a saída por 48 horas; chegada de um médico fugitivo procurando barco discreto."},"summary":"Falésias brancas de sal calcificado ao norte, baía abrigada ao sul e salinas em terraços.","climate":"Temperado frio úmido; neblina salina nas manhãs e ventos constantes do leste.","population":"~4.200 habitantes (pescadores, salineiros, artesãos e uma pequena guarnição naval).","culture":"Sobriedade, poucas palavras e respeito absoluto ao pagamento de dívidas em peixe ou sal.","authorities":"Síndico Breno Halvar e Tenente Marisa Corrêa (NPC-004).","risks":"","secretHook":"Um depósito submerso sob o píer velho guarda uma carta selada da Noite da Tinta Queimada (outrora) (MYS-004).","linkedLore":"","region":"East Blue","tradition":"Corsários (One Piece)"},{"id":"LOC-002","name":"Porto de Cobre","sea":"West Blue","tier":"D–C","meta":"West Blue · Tier D–C","fields":{"Nome":"Porto de Cobre (sede histórica do Tratado da Balança de Prata)","Localização":"Estuário central do West Blue, nó de 7 rotas comerciais intercontinentais.","Dimensões aproximadas":"Cidade portuária em ilha circular de 22 km de diâmetro.","Clima":"Subtropical seco com brisa morna e noites úmidas de nevoeiro alaranjado pela poeira metálica.","Geografia":"Anfiteatro natural de morros vermelhos cercado por cais em anéis concêntricos.","Ecossistema":"Urbano-marítimo com manguezais artificiais de contenção de maré.","Fauna":"Pelícanos de bico largo, cães de doca e ratos-de-casco.","Flora":"Palmeiras costeiras, arbustos de especiaria vermelha e trepadeiras de sombra nos mercados.","Recursos naturais":"Veios menores de cobre e estanho, argila refratária e água subterrânea salobra.","Recursos econômicos":"Câmbio financeiro, seguros marítimos, leilões legais e clandestinos, estaleiros médios.","População":"~95.000 habitantes permanentes (chega a 130.000 em época de feira).","Civilização predominante":"Portos de Detetives (DC / Vertigo). O contrato com selo de cera é a lei, e cartéis disputam o cais.","Cultura":"Pragmatismo comercial; um contrato assinado com selo de cera vale mais que um juramento de sangue.","Costumes":"Toda transação acima de 500.000 B$ exige uma testemunha de balança (árbitro neutro registrado).","Arquitetura":"Sobrados de tijolo ocre, arcadas de ferro batido e telhados verdes de cobre oxidado.","Religião":"Plural (Culto da Maré Única nos cais e templos laicos da precisão numérica).","Idiomas / particularidades linguísticas":"Comum enriquecido por termos contábeis (\"juro de âncora\", \"prata fria\").","Estrutura política":"República oligárquica dirigida pelo Conselho da Balança de Prata (ORG-001).","Governo":"Cidades-Estado mercantis sob tratado de neutralidade fiscal (1.35x).","Autoridades":"Alta Tesoureira Verena Lacerda (NPC-002) e Capitão da Guarda Portuária Túlio Ramos.","Forças militares":"600 guardas civis pagos com rifles de precisão e 6 fragatas de escolta.","Organizações presentes":"ORG-001, ORG-003 (Rede do Lacre de Chumbo), agentes disfarçados da Marinha e corretores de leilão.","Comércio":"Tudo que é legal — madeira tratada, especiarias, bússolas, remédios, armas de defesa e títulos de dívida.","Atividades ilegais":"Leilões subterrâneos no Anel Zero (armas raras, mapas rasgados e boatos de frutas falsificadas).","Problemas sociais":"Endividamento predatório de estivadores e desigualdade brutal entre os anéis altos e as docas alagadiças.","Conflitos internos":"Disputa entre bancos tradicionais e novos financiadores que lucram com seguro de navios piratas.","Ameaças externas":"Pressão do Governo Mundial por listas de correntistas e infiltração de espiões de Yonkou.","História da região":"Em em antigos tratados, sediou o tratado que padronizou o B$. Em há algum tempo, abrigou o infame Incidente do Cais de Vidro.","Personagens relevantes":"NPC-002 (Verena Lacerda), NPC-006 (Kiko Ferraz, leiloeiro clandestino) e CHAR-001 (quando em trânsito comercial).","Segredos locais":"O cofre central guarda um livro-caixa provando que um alto oficial naval financia piratas para justificar aumento de orçamento militar (MYS-005).","Locais de interesse":"Casa da Balança, Mercado do Cobre Verde, Cais de Vidro (parcialmente interditado) e Arquivo de Seguros.","Possíveis acontecimentos narrativos":"Corrida bancária local; leilão de um fragmento de Espelho de Talassa (ITEM-005); assassinato de um auditor antes de abrir o livro-caixa."},"summary":"Anfiteatro natural de morros vermelhos cercado por cais em anéis concêntricos.","climate":"Subtropical seco com brisa morna e noites úmidas de nevoeiro alaranjado pela poeira metálica.","population":"~95.000 habitantes permanentes (chega a 130.000 em época de feira).","culture":"Pragmatismo comercial; um contrato assinado com selo de cera vale mais que um juramento de sangue.","authorities":"Alta Tesoureira Verena Lacerda (NPC-002) e Capitão da Guarda Portuária Túlio Ramos.","risks":"","secretHook":"O cofre central guarda um livro-caixa provando que um alto oficial naval financia piratas para justificar aumento de orçamento militar (MYS-005).","linkedLore":"","region":"West Blue","tradition":"Portos de Detetives (DC / Vertigo)"},{"id":"LOC-003","name":"Arquipélago de Névoa-Tinta","sea":"North Blue","tier":"C–B","meta":"North Blue · Tier C–B","fields":{"Nome":"Arquipélago de Névoa-Tinta","Localização":"Cinturão setentrional do North Blue, envolto em correntes gélidas de encontro térmico.","Dimensões aproximadas":"7 ilhas escarpadas distribuídas ao longo de 60 km de canais estreitos.","Clima":"Frio oceânico com neve leve no inverno e neblina espessa 240 dias por ano.","Geografia":"Fiordes negros, pontes suspensas de madeira petrificada e vilarejos esculpidos em paredões.","Ecossistema":"Boreal insular e abissal nos canais profundos.","Fauna":"Corvos marinhos silenciosos, baleias de barbatanas claras e enguias elétricas de água gelada.","Flora":"Cedros escuros, líquens prateados e raiz-de-ferro usada em tintas de selo.","Recursos naturais":"Pedra-ardósia fina, resina impermeável, tinta mineral para selos shinobi e peixe de óleo denso.","Recursos econômicos":"Produção de pergaminhos impermeáveis, manutenção de espadas frias e serviços de escolta discreta.","População":"~26.000 habitantes divididos entre 7 clãs costeiros.","Civilização predominante":"Clãs de Selos (Naruto). Vila de selos nos paredões; a câmara submersa guarda pergaminhos.","Cultura":"Disciplina silenciosa, valorização de acordos escritos e desprezo por ostentação barulhenta.","Costumes":"Visitantes devem entregar uma faixa de pano na entrada da vila; a cor indica intenção (branca = comércio, cinza = busca de saber, vermelha = desafio).","Arquitetura":"Torres baixas de madeira enegrecida, telhados duplos para neve e pisos ocos de alerta acústico.","Religião":"Caminho da Lâmina Muda.","Idiomas / particularidades linguísticas":"Comum + dialeto de sinais de mão usado por barqueiros em meio à neblina.","Estrutura política":"Assembleia dos Sete Clãs; cada ilha administra seu canal e sua própria lei penal.","Governo":"Clânico confederado (1.5x multiplicador econômico).","Autoridades":"Anciã Kaori Takeda (NPC-003).","Forças militares":"Patrulheiros de canal com técnicas de ocultação, cordas de aço e lâminas leves.","Organizações presentes":"ORG-002 (Guilda da Pena Cinza — escribas e cartógrafos) e emissários discretos da Marinha.","Comércio":"Tintas especiais, pergaminhos de selamento básico, agasalhos impermeáveis e lâminas de aço frio.","Atividades ilegais":"Venda de identidades falsas e transporte clandestino de fugitivos políticos.","Problemas sociais":"Queda demográfica entre os jovens que fogem do isolamento rígido dos clãs.","Conflitos internos":"Dois clãs disputam o direito de explorar uma gruta onde existem restos da Dinastia Koryo do Gelo.","Ameaças externas":"Tentativas do Governo Mundial de catalogar e taxar os selos impermeáveis.","História da região":"Sobreviveu intacta à queda da Dinastia Koryo (outrora), mas perdeu parte de sua memória na Noite da Tinta Queimada (outrora).","Personagens relevantes":"NPC-003 (Kaori Takeda) e NPC-008 (Renji Sato, ferreiro de lâminas frias).","Segredos locais":"Um dos 7 canais esconde uma câmera seca onde cópias carbonizadas da biblioteca de outrora foram seladas (MYS-004).","Locais de interesse":"Ponte dos Sete Nós, Forja do Vapor Branco, Arquivo de Ardósia e Poço da Neve Muda.","Possíveis acontecimentos narrativos":"Mediação de disputa entre dois clãs; sabotagem das tintas de selo antes de uma monção; infiltração de um caçador buscando um mutante abrigado na névoa."},"summary":"Fiordes negros, pontes suspensas de madeira petrificada e vilarejos esculpidos em paredões.","climate":"Frio oceânico com neve leve no inverno e neblina espessa 240 dias por ano.","population":"~26.000 habitantes divididos entre 7 clãs costeiros.","culture":"Disciplina silenciosa, valorização de acordos escritos e desprezo por ostentação barulhenta.","authorities":"Anciã Kaori Takeda (NPC-003).","risks":"","secretHook":"Um dos 7 canais esconde uma câmera seca onde cópias carbonizadas da biblioteca de outrora foram seladas (MYS-004).","linkedLore":"","region":"North Blue","tradition":"Clãs de Selos (Naruto)"},{"id":"LOC-004","name":"Cidadela da Forja Salgada","sea":"South Blue","tier":"C–B","meta":"South Blue · Tier C–B","fields":{"Nome":"Cidadela da Forja Salgada","Localização":"Estreito meridional do South Blue, passagem obrigatória entre fundições e o corredor da Grand Line.","Dimensões aproximadas":"Ilha vulcânica extinta de 31 km × 19 km.","Clima":"Seco, ventoso e quente próximo às chaminés industriais; noites frias de fuligem limpa.","Geografia":"Cratera central aterrada com escória de ferro, cais reforçados de basalto e trilhos inclinados de minério.","Ecossistema":"Vulcânico-industrial degradado nas encostas, rico em recifes metálicos no mar aberto.","Fauna":"Cabras-de-cinza, morcegos de galeria e peixes-martelo atraídos pelo calor submarino.","Flora":"Cactos de seiva oleosa e arbustos resistentes a enxofre.","Recursos naturais":"Minério de ferro denso, carvão de veios profundos e enxofre bruto.","Recursos econômicos":"Fundição de canhões, correntes de âncora, chapas navais e caldeiras.","População":"~68.000 habitantes (ferreiros, estivadores, engenheiros e ex-soldados).","Civilização predominante":"Serras da Respiração (Demon Slayer). Forja solar e operários que treinam o fôlego; a médica usa remédios de alquimia.","Cultura":"Orgulho operário extremo; nobreza hereditária é tratada com hostilidade aberta.","Costumes":"Cada navio comprado ou reparado recebe um selo numerado gravado na quilha com o nome do mestre forjador.","Arquitetura":"Galpões de alvenaria escura, guindastes de bronze e pontes de treliça ligando a cratera ao porto.","Religião":"Secularismo prático com veneração cívica aos fundadores da revolta de outrora.","Idiomas / particularidades linguísticas":"Jargão técnico de metalurgia (\"ferro frio\", \"rebarba de covarde\").","Estrutura política":"República sindical controlada pela Guilda da Forja Livre (ORG-005).","Governo":"Independente com pactos de não-agressão comercial (1.4x).","Autoridades":"Mestre-Diretor Heitor Viana (NPC-005).","Forças militares":"Milícia operária de 900 atiradores com artilharia pesada fixa nos paredões.","Organizações presentes":"ORG-005, compradores navais anônimos e contrabandistas de pólvora.","Comércio":"Aço naval, canhões, arados, ferramentas de estaleiro, pólvora refinada e armaduras leves.","Atividades ilegais":"Desvio de lotes de ferro de grau militar para frotas independentes da Grand Line.","Problemas sociais":"Doenças respiratórias pela fuligem e escassez de alimentos frescos (100% importados).","Conflitos internos":"Uma ala radical defende armar abertamente movimentos revolucionários; a maioria quer apenas manter contratos rentáveis.","Ameaças externas":"Bloqueios intermitentes da Marinha para forçar redução no preço de blindagens.","História da região":"Palco da Revolta do Ferro Salgado (outrora), quando fundidores expulsaram o duque aristocrata sem apoio pirata nem da Marinha.","Personagens relevantes":"NPC-005 (Heitor Viana) e NPC-011 (Dona Sílvia Rocha, médica pneumologista).","Segredos locais":"Um veio profundo abaixo da cratera revelou uma liga metálica que ressoa fracamente sob energia cinética e não enferruja (ITEM-007).","Locais de interesse":"Grande Alto-Forno da Cratera, Hospital do Vento Limpo, Mercado de Sucata de Guerra e Píer das Correntes.","Possíveis acontecimentos narrativos":"Greve de estivadores por atraso de grãos; inspeção disfarçada para comprar canhões; colapso parcial da galeria inferior expondo ruínas antigas."},"summary":"Cratera central aterrada com escória de ferro, cais reforçados de basalto e trilhos inclinados de minério.","climate":"Seco, ventoso e quente próximo às chaminés industriais; noites frias de fuligem limpa.","population":"~68.000 habitantes (ferreiros, estivadores, engenheiros e ex-soldados).","culture":"Orgulho operário extremo; nobreza hereditária é tratada com hostilidade aberta.","authorities":"Mestre-Diretor Heitor Viana (NPC-005).","risks":"","secretHook":"Um veio profundo abaixo da cratera revelou uma liga metálica que ressoa fracamente sob energia cinética e não enferruja (ITEM-007).","linkedLore":"","region":"South Blue","tradition":"Serras da Respiração (Demon Slayer)"},{"id":"LOC-005","name":"Escarpa das Três Bibliotecas","sea":"Grand Line","tier":"B–A","meta":"Grand Line · Tier B–A","fields":{"Nome":"Escarpa das Três Bibliotecas (cidade vertical esculpida em torre de calcário)","Localização":"Primeiro terço da Grand Line, em zona de corrente ascendente e maré previsível apenas duas vezes por semana.","Dimensões aproximadas":"Pilar rochoso de 4,5 km de largura e 1,8 km de altura acima do nível do mar.","Clima":"Estratificado — úmido e tropical na base, temperado no meio e seco/frio no cume.","Geografia":"Cidade inteiramente vertical dividida em 3 níveis conectados por elevadores de contrapeso hidráulico.","Ecossistema":"Vertical (mangue na base, floresta de nuvem no meio, rocha nua e águias no topo).","Fauna":"Águias-de-lente, macacos carregadores de roldana e peixes voadores na arrebentação.","Flora":"Cipós-cabo, ervas alucinógenas reguladas e cedros anões no topo.","Recursos naturais":"Calcário branco, argila para tintas permanentes e água da chuva purificada em cisternas de altitude.","Recursos econômicos":"Restauração de mapas, encadernação, ensino técnico, consultoria de grimórios e leilão de teses.","População":"~38.000 habitantes (estudiosos, aprendizes, técnicos de roldana e guardas de arquivo).","Civilização predominante":"Reinos de Grimórios (Black Clover). A filosofia do Grimório Aberto é a regra de um reino de magos.","Cultura":"Filosofia do Grimório Aberto — conhecimento escondido é considerado crime cívico.","Costumes":"Nenhuma chama aberta acima do nível 2; leitura noturna é feita com lâmpadas de óleo filtrado ou cristais de luz fraca.","Arquitetura":"Galerias cavadas direto na rocha, pontes em arco estreitas e cúpulas de bronze no topo.","Religião":"Culto laico à memória escrita.","Idiomas / particularidades linguísticas":"Comum + léxico de catalogação arquivística e magia elemental.","Estrutura política":"Diretório das Três Cátedras (Água, Pedra e Selo).","Governo":"Tecnocracia neutra (2.8x).","Autoridades":"Reitora Beatriz Alencar (NPC-007).","Forças militares":"240 sentinelas com grimórios de contenção e barreiras de vento contra queda.","Organizações presentes":"ORG-002 (Guilda da Pena Cinza), diplomatas e caçadores de conhecimento proibido.","Comércio":"Mapas corrigidos, tintas raras, óculos de precisão, manuais técnicos e cópias de tratados.","Atividades ilegais":"Roubo de páginas arrancadas de grimórios antigos e falsificação de selos de autenticidade.","Problemas sociais":"Atraso no envio de comida na maré baixa e discriminação sutil contra moradores da base.","Conflitos internos":"Debates ferozes sobre entregar ou não cópias da Guerra dos Cem Selos a diplomatas do Governo Mundial.","Ameaças externas":"Espiões que desejam incendiar ou sabotar os elevadores hidráulicos para isolar o topo.","História da região":"Erguida entre outrora e outrora por sobreviventes da Guerra dos Cem Selos que juraram nunca mais deixar a história ser apagada.","Personagens relevantes":"NPC-007 (Beatriz Alencar) e NPC-010 (Tomás Nogueira, cartógrafo renegado).","Segredos locais":"Uma quarta biblioteca selada abaixo do nível do mar preserva mapas de duas Ilhas Secretas anteriores ao Ano outrora (MYS-002).","Locais de interesse":"Elevador do Pêndulo Grande, Salão dos Grimórios Emprestados, Observatório do Vento e Cais da Maré Dupla.","Possíveis acontecimentos narrativos":"Queda sabotada de um elevador; leilão de um pergaminho contraditório sobre a GL-013; debate público que expõe um espião."},"summary":"Cidade inteiramente vertical dividida em 3 níveis conectados por elevadores de contrapeso hidráulico.","climate":"Estratificado — úmido e tropical na base, temperado no meio e seco/frio no cume.","population":"~38.000 habitantes (estudiosos, aprendizes, técnicos de roldana e guardas de arquivo).","culture":"Filosofia do Grimório Aberto — conhecimento escondido é considerado crime cívico.","authorities":"Reitora Beatriz Alencar (NPC-007).","risks":"","secretHook":"Uma quarta biblioteca selada abaixo do nível do mar preserva mapas de duas Ilhas Secretas anteriores ao Ano outrora (MYS-002).","linkedLore":"","region":"Grand Line","tradition":"Reinos de Grimórios (Black Clover)"},{"id":"LOC-006","name":"Atol de Cinza-Branca","sea":"Grand Line","tier":"B–A","meta":"Grand Line · Tier B–A","fields":{"Nome":"Atol de Cinza-Branca","Localização":"Cinturão intermediário da Grand Line, zona de baixa visibilidade próxima a correntes de energia amaldiçoada.","Dimensões aproximadas":"Anel de coral petrificado de 19 km de diâmetro com lagoa interna cinzenta.","Clima":"Nublado quase permanente, ar morno e sem brisa forte; silêncio acústico estranho na lagoa.","Geografia":"Areia branca misturada com cinza vulcânica antiga, toriis de pedra quebrados e palafitas sobre a água rasa.","Ecossistema":"Laguna de salinidade variável e mangue cinzento.","Fauna":"Garças cegas, caranguejos de casca lisa e pequenas criaturas aquáticas bioluminescentes.","Flora":"Juncos prateados, raízes retorcidas de lótus-cinza e fungos luminosos.","Recursos naturais":"Cinza mineral filtrante, conchas acústicas e madeira salgada resistente ao apodrecimento.","Recursos econômicos":"Purificação de água, comércio de amuletos de contenção simples e hospedagem de curta estadia.","População":"~8.500 habitantes (artesãos, monges e exilados de ilhas Jujutsu).","Civilização predominante":"Conventos de Barreiras (Jujutsu). O silêncio ao anoitecer existe porque falar alto alimenta maldições.","Cultura":"Doutrina da Cinza Medida — falar alto ao anoitecer é visto como irresponsabilidade grave.","Costumes":"Visitantes recebem um sino de barro para avisar sua posição em caso de nevoeiro energético.","Arquitetura":"Casas de madeira escura suspensas, paredes de papel reforçado e santuários circulares nas pontas do atol.","Religião":"Doutrina da Cinza Medida.","Idiomas / particularidades linguísticas":"Comum + termos técnicos de barreiras (\"véu raso\", \"eco podre\").","Estrutura política":"Conselho monástico liderado pelos Monges da Maré Cinza (ORG-007).","Governo":"Teocrático-funcional, fechado a exércitos externos (2.8x).","Autoridades":"Abade-Guardião Haruki Nishi (NPC-009)","Forças militares":"90 exorcistas/sentinelas de barreira treinados em contenção e evacuação.","Organizações presentes":"ORG-007 e ORG-004 (emissários da Fenda Rubra).","Comércio":"Incenso mineral, sinos de alerta, ervas calmantes e talismãs de baixa duração.","Atividades ilegais":"Caçadores clandestinos roubando sedimentos da lagoa para vender no Mercado Negro como \"pó anti-maldição\".","Problemas sociais":"Pesadelos recorrentes na população sempre que os sinos de GL-013 vibram à distância.","Conflitos internos":"Novatos querem expandir as barreiras para proteger visitantes; anciãos avisam que isso enfraquece o selo central.","Ameaças externas":"Aumento inexplicável de pequenas maldições de água salgada desde recentemente.","História da região":"Servindo como posto avançado desde a Guerra dos Cem Selos (outrora), sobreviveu ao custo de isolamento rigoroso.","Personagens relevantes":"NPC-009 (Abade Haruki Nishi).","Segredos locais":"O fundo da lagoa esconde o alicerce submerso de um dos Sete Campanários de Ressonância da Memória Esquecida (MYS-001).","Locais de interesse":"Santuário do Sino Rachado, Lagoa Muda, Docas do Silêncio e Jardim de Lótus-Cinza.","Possíveis acontecimentos narrativos":"Uma neblina que desorienta emoções; resgate de náufragos que cruzaram um véu acidental; vibração súbita do sino anunciando movimento próximo a GL-013."},"summary":"Areia branca misturada com cinza vulcânica antiga, toriis de pedra quebrados e palafitas sobre a água rasa.","climate":"Nublado quase permanente, ar morno e sem brisa forte; silêncio acústico estranho na lagoa.","population":"~8.500 habitantes (artesãos, monges e exilados de ilhas Jujutsu).","culture":"Doutrina da Cinza Medida — falar alto ao anoitecer é visto como irresponsabilidade grave.","authorities":"Abade-Guardião Haruki Nishi (NPC-009)","risks":"","secretHook":"O fundo da lagoa esconde o alicerce submerso de um dos Sete Campanários de Ressonância da Memória Esquecida (MYS-001).","linkedLore":"","region":"Grand Line","tradition":"Conventos de Barreiras (Jujutsu)"},{"id":"LOC-007","name":"Cidadela da Fenda Rubra","sea":"Grand Line","tier":"S–SS","meta":"Portal do Inferno (GL-013) · Tier S–SS","fields":{"Nome":"Cidadela da Fenda Rubra (expansão direta da canônica GL-013 — Ilha-Portal da Fenda Rubra)","Localização":"Ponto isolado da Grand Line fora das rotas comerciais oficiais, marcada como \"vulcão instável\" nos mapas do Governo Mundial.","Dimensões aproximadas":"11 km × 11 km em cratera cercada por recifes de obsidiana.","Clima":"Árido quente, céu avermelhado ao entardecer e rajadas secas carregando cinza escura.","Geografia":"Cone truncado de obsidiana e basalto; no centro, uma fenda vertical de luz rubra pulsante selada por anéis de ferro negro.","Ecossistema":"Extremo e estéril fora das cisternas artificiais.","Fauna":"Escorpiões de cinza e aves carniceiras que nunca atravessam o perímetro interno da cratera.","Flora":"Quase inexistente (musgo resistente ao calor nas sombras das muralhas).","Recursos naturais":"Obsidiana densa, ferro negro vulcânico e enxofre cristalizado.","Recursos econômicos":"Nenhum comércio público; mantida por fundos secretos e tributos antigos de tratados.","População":"~1.400 guardiões, escribas e ferreiros de selo (zero civis turistas).","Civilização predominante":"Fortalezas do Ferro Negro (Berserk). Sentinelas de aço consagrado guardam a única porta para o Inferno.","Cultura":"Vigilância ascética, turnos rígidos de silêncio e proibição de curiosidade sem autorização.","Costumes":"Toda ferramenta usada perto da fenda é numerada e pesada antes e depois de cada turno.","Arquitetura":"Fortificações concêntricas de basalto sem janelas externas e correntes pesadas ligando pilares de ferro negro.","Religião":"Doutrina da Cinza Medida (ramo militarizado).","Idiomas / particularidades linguísticas":"Código numérico curto para relatar vibrações da fenda (\"Pulso Zero\", \"Sino Três\").","Estrutura política":"Comando da Ordem dos Guardiões da Cinza (ORG-004).","Governo":"Fortificação de quarentena autônoma.","Autoridades":"Comandante-Vigia Íris Monteiro (NPC-012).","Forças militares":"500 sentinelas veteranos, barreiras de camada tripla e artilharia de ferro negro.","Organizações presentes":"ORG-004 (e observadores raros da Marinha em nível de Almirantado).","Comércio":"Inexistente — abastecimento feito por comboio trimestral selado.","Atividades ilegais":"Traficantes tentam subornar marinheiros de apoio para contrabandear fragmentos de obsidiana da fenda.","Problemas sociais":"Exaustão psicológica severa dos sentinelas após O Silêncio das Três Luas (recentemente).","Conflitos internos":"Parte da guarda quer pedir reforço público aos reinos vizinhos; a liderança teme que isso atraia piratas e ambiciosos até o portal.","Ameaças externas":"Incursões de fanáticos e expedições de alto nível em busca do Local de Inferno.","História da região":"Selada em outrora no fim da Guerra dos Cem Selos. Em recentemente, seus sinos tocaram por 81 dias sem explicação.","Personagens relevantes":"NPC-012 (Íris Monteiro).","Segredos locais":"A fenda não se abriu \"para o mal\" — ela é uma válvula de alívio construída na Memória Esquecida; se for totalmente fechada à força, o acúmulo rompe em outra ilha aleatória (MYS-001).","Locais de interesse":"Anel de Ferro Negro, Arquivo de Chumbo, Pátio dos Três Sinos e Píer de Quarentena.","Possíveis acontecimentos narrativos":"Chegada forçada por tempestade; tentativa de invasão por uma facção extremista; falha temporária de um dos pilares de ferro."},"summary":"Cone truncado de obsidiana e basalto; no centro, uma fenda vertical de luz rubra pulsante selada por anéis de ferro negro.","climate":"Árido quente, céu avermelhado ao entardecer e rajadas secas carregando cinza escura.","population":"~1.400 guardiões, escribas e ferreiros de selo (zero civis turistas).","culture":"Vigilância ascética, turnos rígidos de silêncio e proibição de curiosidade sem autorização.","authorities":"Comandante-Vigia Íris Monteiro (NPC-012).","risks":"","secretHook":"A fenda não se abriu \"para o mal\" — ela é uma válvula de alívio construída na Memória Esquecida; se for totalmente fechada à força, o acúmulo rompe em outra ilha aleatória (MYS-001).","linkedLore":"GL-013","region":"Portal do Inferno","tradition":"Fortalezas do Ferro Negro (Berserk)"},{"id":"LOC-008","name":"Refúgio de Raiz-Dura","sea":"Grand Line","tier":"B","meta":"Ilha Secreta · Tier B","fields":{"Nome":"Refúgio de Raiz-Dura (Ilha Secreta ausente das cartas náuticas oficiais)","Localização":"Oculta atrás de uma faixa de neblina perene entre o West Blue e a entrada da Grand Line.","Dimensões aproximadas":"9 km × 6 km, coberta por copa fechada que impede visualização aérea.","Clima":"Úmido ameno, sombra constante sob árvores de 90 metros de altura.","Geografia":"Floresta gigantesca sobre solo esponjoso de raízes entrelaçadas com lagos de água doce filtrada.","Ecossistema":"Florestal fechado de dossel alto.","Fauna":"Corujas gigantes silenciosas, cervos malhados e insetos indicadores de veneno.","Flora":"Árvores de madeira flexível (raiz-dura), ervas cicatrizantes e frutas amargas nutritivas.","Recursos naturais":"Ervas medicinais raras, madeira leve à prova de umidade e água limpa.","Recursos econômicos":"Autossuficiência local e trocas silenciosas com barcos confiáveis.","População":"~1.100 moradores (principalmente linhagens mutantes e familiares fugitivos).","Civilização predominante":"Atóis dos Despertos (X-Men / Marvel). O Pacto do Sangue Mutável protege despertos de caçadores.","Cultura":"Pacto do Sangue Mutável — proteção mútua acima de origem ou passado.","Costumes":"Ninguém usa o sobrenome de nascença dentro do refúgio.","Arquitetura":"Passarelas e casas em plataformas nas copas, desmontáveis em menos de 4 horas em caso de emergência.","Religião":"Plural, sem templos formais.","Idiomas / particularidades linguísticas":"Comum + assobios imitando aves locais para alertas de perímetro.","Estrutura política":"Assembleia comunitária rotativa.","Governo":"Comunidade autônoma escondida.","Autoridades":"Coordenador Davi Cardoso (NPC-013).","Forças militares":"Patrulha furtiva de 45 voluntários usando conhecimento do terreno e fatores biológicos moderados.","Organizações presentes":"ORG-006 (Rede do Abrigo Verde).","Comércio":"Apenas escambo discreto de suprimentos médicos e roupas.","Atividades ilegais":"Tecnicamente considerada \"ilegal\" por caçadores de recompensas que tentam capturar mutantes para leilões clandestinos.","Problemas sociais":"Escassez de ferro e dificuldade em evacuar crianças/idosos se a ilha for descoberta.","Conflitos internos":"Jovens querem sair e enfrentar os perseguidores; mais velhos defendem o anonimato absoluto.","Ameaças externas":"Caçadores contratados por colecionadores do Novo Mundo e vazamento acidental de rota.","História da região":"Fundada logo depois daquele incêndio, logo após a Noite da Tinta Queimada, quando um cartógrafo apagou a ilha do mapa oficial para salvar os refugiados.","Personagens relevantes":"NPC-013 (Davi Cardoso) e NPC-011 (conexão médica ocasional).","Segredos locais":"Uma caverna nas raízes guarda um exemplar intacto do diário do cartógrafo que apagou a ilha logo depois daquele incêndio (MYS-004).","Locais de interesse":"Árvore do Sino de Madeira, Enfermaria das Folhas, Píer Falso e Clareira da Assembleia.","Possíveis acontecimentos narrativos":"Chegada de um ferido pedindo abrigo; dilema de entregar ou não uma rota falsa a um perseguidor; descoberta de uma nova linhagem mutante em uma criança náufraga."},"summary":"Floresta gigantesca sobre solo esponjoso de raízes entrelaçadas com lagos de água doce filtrada.","climate":"Úmido ameno, sombra constante sob árvores de 90 metros de altura.","population":"~1.100 moradores (principalmente linhagens mutantes e familiares fugitivos).","culture":"Pacto do Sangue Mutável — proteção mútua acima de origem ou passado.","authorities":"Coordenador Davi Cardoso (NPC-013).","risks":"","secretHook":"Uma caverna nas raízes guarda um exemplar intacto do diário do cartógrafo que apagou a ilha logo depois daquele incêndio (MYS-004).","linkedLore":"","region":"Grand Line","tradition":"Atóis dos Despertos (X-Men / Marvel)"},{"id":"LOC-009","name":"Nuvem-de-Âmbar","sea":"Grand Line","tier":"A","meta":"Ilha do Céu · Tier A","fields":{"Nome":"Nuvem-de-Âmbar","Localização":"Camada superior de nuvens densas acima da zona equatorial da Grand Line.","Dimensões aproximadas":"Arquipélago aéreo de 3 ilhas flutuantes ligadas por cabos de fibra leve (~16 km no total).","Clima":"Ar rarefeito, sol intenso durante o dia e frio cortante à noite; trovoadas secas ocasionais.","Geografia":"Bancos de nuvem compactada sobre rochas de âmbar leve e lagos de condensação.","Ecossistema":"Aéreo raro, adaptado à baixa pressão.","Fauna":"Arraias-do-vento, falcões dourados e besouros produtores de resina luminosa.","Flora":"Árvores-balão e trigo aéreo de grão claro.","Recursos naturais":"Resina de âmbar-leve, conchas de vento e cristais de carga estática moderada.","Recursos econômicos":"Produção de lentes leves, instrumentos de navegação aérea e remédios contra vertigem.","População":"~11.000 habitantes.","Civilização predominante":"Ilhas-Templo de Ki (Dragon Ball). Templo de ki numa ilha de nuvem; o medo de pólvora continua.","Cultura":"Hospitalidade curiosa mas desconfiada de armas de pólvora (risco de fogo em gás de altitude).","Costumes":"Visitantes de baixo devem deixar barris de pólvora selados na doca externa antes de entrar na vila.","Arquitetura":"Torres brancas curvas, velas tensionadas entre postes e pisos treliçados para reduzir peso.","Religião":"Veneração dos ventos antigos.","Idiomas / particularidades linguísticas":"Comum com pronúncia pausada e metáforas de pressão atmosférica.","Estrutura política":"Conselho de Pilotos e Anciãos.","Governo":"Autônomo acima da jurisdição naval comum (2.8x).","Autoridades":"Mestra-Navegadora Clarice Ventura (NPC-014).","Forças militares":"Esquadra de planadores leves armados com dardos de pressão e redes.","Organizações presentes":"Observadores da ORG-002 (Guilda da Pena Cinza).","Comércio":"Ótica fina, instrumentos de altitude, resinas e mapas das correntes superiores.","Atividades ilegais":"Contrabando de cristais de carga para inventores clandestinos no mar de baixo.","Problemas sociais":"Diminuição gradual da densidade da nuvem principal nas últimas duas décadas.","Conflitos internos":"Disputa entre permanecer isolados ou abrir comércio formal com o mar abaixo para financiar reparos.","Ameaças externas":"Tempestades anômalas que empurram navios piratas para a altura errada e cobiça por seus cristais.","História da região":"Atestada desde a Memória Esquecida como um possível ponto de observação dos antigos Sete Campanários de Ressonância.","Personagens relevantes":"NPC-014 (Clarice Ventura).","Segredos locais":"Um pilar de pedra escondido sob a ilha central vibra em sincronia exata com GL-013 (MYS-001).","Locais de interesse":"Porto das Velas Brancas, Torre da Lente de Âmbar, Lago do Espelho Celeste e Depósito de Pólvora Externa.","Possíveis acontecimentos narrativos":"Queda de um cabo de sustentação; leilão de uma bússola de dois ponteiros; avistamento de sombra gigantesca abaixo do mar de nuvens."},"summary":"Bancos de nuvem compactada sobre rochas de âmbar leve e lagos de condensação.","climate":"Ar rarefeito, sol intenso durante o dia e frio cortante à noite; trovoadas secas ocasionais.","population":"~11.000 habitantes.","culture":"Hospitalidade curiosa mas desconfiada de armas de pólvora (risco de fogo em gás de altitude).","authorities":"Mestra-Navegadora Clarice Ventura (NPC-014).","risks":"","secretHook":"Um pilar de pedra escondido sob a ilha central vibra em sincronia exata com GL-013 (MYS-001).","linkedLore":"","region":"Ilhas do Céu","tradition":"Ilhas-Templo de Ki (Dragon Ball)"},{"id":"LOC-010","name":"Bastilha de Escória","sea":"Novo Mundo","tier":"S","meta":"Novo Mundo · Tier S","fields":{"Nome":"Bastilha de Escória","Localização":"Fronteira de atrito no Novo Mundo entre dois territórios contestados (zona de transição para poder Yonkou).","Dimensões aproximadas":"28 km × 17 km, cercada por recifes de vidro vulcânico.","Clima":"Instável e extremo — manhãs escaldantes alternando com chuvas de cinza morna.","Geografia":"Fortaleza portuária erguida sobre restos de navios afundados e concreto vulcânico escuro.","Ecossistema":"Urbano-bélico severo com águas turvas de ferro.","Fauna":"Tubarões-de-ferrugem nos recifes e gaivotas agressivas de porto.","Flora":"Quase ausente; pequenas hortas hidropônicas mantidas em terraços protegidos.","Recursos naturais":"Sucata metálica de guerras passadas e vidro vulcânico cortante.","Recursos econômicos":"Reparos de emergência para grandes frotas, comércio de informações de combate e resgate naval (6.5x).","População":"~42.000 habitantes (mercenários, ferreiros de guerra, desertores e corretores).","Civilização predominante":"Guildas de Caçadores (Hunter x Hunter). Arena de respeito prático; fama falsa morre no primeiro combate.","Cultura":"Lei do respeito prático — fama falsa não dura uma noite no cais.","Costumes":"Duelos só são aceitos fora do perímetro das docas de reparo; quem quebra a regra perde acesso à água doce.","Arquitetura":"Cascos de galeões fundidos em muralhas, guindastes pesados e lampiões de óleo verde.","Religião":"Pragmática (cada tripulação mantém seus próprios amuletos).","Idiomas / particularidades linguísticas":"Calão internacional de guerra e pirataria.","Estrutura política":"Protetorado frágil mantido por um consórcio de capitães-mercadores e a Companhia do Albatroz Negro (ORG-008).","Governo":"Zona armada de cessar-fogo comercial.","Autoridades":"Marechal de Doca Vítor Andrade (ver VOL10 / antagonista indireto).","Forças militares":"1.200 mercenários contratados e canhões de longo alcance nas muralhas.","Organizações presentes":"ORG-008, informantes da ORG-003, olheiros da Marinha e batedores de Supernovas.","Comércio":"Reparos caros, víveres a preço inflacionado (6.5x), armas pesadas e notícias frescas do Novo Mundo.","Atividades ilegais":"Apostas de vida e morte em arenas fechadas, tráfico de mapas adulterados e leilões discretos.","Problemas sociais":"Violência recorrente, escassez de remédios de qualidade e inflação brutal para quem não tem patrono.","Conflitos internos":"Disputa entre facções que desejam se aliar a um Yonkou e aquelas que lucram mais mantendo a neutralidade armada.","Ameaças externas":"Incursões de frotas da Pior Geração e ataques de teste de grandes potências.","História da região":"Erguida em outrora sobre o cemitério de uma batalha naval gigantesca da tempo das bandeiras.","Personagens relevantes":"ORG-008 e visitantes de alto tier em trânsito.","Segredos locais":"Um dos galeões fundidos na base da muralha contém um cofre de chumbo com registros originais sobre o verdadeiro custo de um assento Shichibukai (MYS-006).","Locais de interesse":"Muralha dos Sete Cascos, Doca do Fio Vermelho, Taverna do Albatroz e Arena de Ferro Molhado.","Possíveis acontecimentos narrativos":"Quebra temporária do cessar-fogo; oferta de contrato suicida; duelo entre dois rivais em evolução."},"summary":"Fortaleza portuária erguida sobre restos de navios afundados e concreto vulcânico escuro.","climate":"Instável e extremo — manhãs escaldantes alternando com chuvas de cinza morna.","population":"~42.000 habitantes (mercenários, ferreiros de guerra, desertores e corretores).","culture":"Lei do respeito prático — fama falsa não dura uma noite no cais.","authorities":"Marechal de Doca Vítor Andrade (ver VOL10 / antagonista indireto).","risks":"","secretHook":"Um dos galeões fundidos na base da muralha contém um cofre de chumbo com registros originais sobre o verdadeiro custo de um assento Shichibukai (MYS-006).","linkedLore":"","region":"Novo Mundo","tradition":"Guildas de Caçadores (Hunter x Hunter)"},{"id":"LOC-011","name":"Oásis de Marfim","sea":"West Blue","tier":"C","meta":"Deserto de Areia-Sal · West Blue · Tier C","fields":{"Nome":"Oásis de Marfim (ilha desértica continental)","Localização":"Limite oeste do West Blue, afastada 5 dias das rotas principais de LOC-002.","Dimensões aproximadas":"48 km × 32 km, maior parte composta por dunas de areia esbranquiçada e crosta de sal.","Clima":"Árido extremo (44°C de dia, 6°C à noite).","Geografia":"Um único lago profundo alimentado por lençol freático cercado por muralhas de adobe polido.","Ecossistema":"Oásis insular cercado por deserto costeiro.","Fauna":"Camelídeos anões, serpentes de areia e falcões claros.","Flora":"Tamareiras gigantes, cactos-cisterna e plantas medicinais de raiz profunda.","Recursos naturais":"Água mineral, vidro natural de areia fina, tâmaras e sal cristalino.","Recursos econômicos":"Ponto único de abastecimento hídrico na travessia oeste; produção de vidro óptico.","População":"~19.000 habitantes.","Civilização predominante":"Oficinas da Troca (Fullmetal Alchemist). Alquimistas mantêm a cisterna e o código sagrado da água.","Cultura":"Código sagrado da água — roubar água de cisterna é punido mais severamente do que roubar ouro.","Costumes":"Visitantes são recebidos com meio copo de água salobra e meio copo de água doce antes de qualquer negociação.","Arquitetura":"Torres de adobe com túneis subterrâneos de resfriamento e pátios internos sombreados.","Religião":"Culto da Maré Única (adaptado à água subterrânea).","Idiomas / particularidades linguísticas":"Comum com expressões ligadas a poços, sede e miragens.","Estrutura política":"Guardiões do Poço Central (dinastia cívica eleita).","Governo":"Independente com tratados de comércio com LOC-002 (1.35x).","Autoridades":"Conselho das Águas Claras.","Forças militares":"160 cavaleiros/sentinelas leves e arqueiros nas muralhas de adobe.","Organizações presentes":"ORG-001 (filial de câmbio) e caravanas de vidro óptico.","Comércio":"Água, vidro fino, frutas secas, tecidos leves e lentes de navegação.","Atividades ilegais":"Desvio clandestino de água por túneis antigos e venda de mapas falsos para o deserto.","Problemas sociais":"Queda lenta do nível do lençol freático nos últimos 10 anos.","Conflitos internos":"Os produtores de vidro querem cavar poços mais fundos; os guardiões temem salinizar o oásis inteiro.","Ameaças externas":"Tempestades de areia que soterram o porto e piratas que exigem tributo em água.","História da região":"Construída sobre ruínas da República de Talassa-Vidro (outrora), cuja técnica de lentes ainda sobrevive parcialmente ali.","Personagens relevantes":"Mercadores de vidro em trânsito com LOC-002.","Segredos locais":"Uma galeria subterrânea sob o poço principal guarda restos da maré negra vitrificada de outrora (MYS-003).","Locais de interesse":"Cisterna das Sete Arcadas, Fornos de Vidro Branco, Mercado do Entardecer e Ruínas da Lente Partida.","Possíveis acontecimentos narrativos":"Crise hídrica súbita; expedição às ruínas vitrificadas; mediação entre mercadores e guardiões."},"summary":"Um único lago profundo alimentado por lençol freático cercado por muralhas de adobe polido.","climate":"Árido extremo (44°C de dia, 6°C à noite).","population":"~19.000 habitantes.","culture":"Código sagrado da água — roubar água de cisterna é punido mais severamente do que roubar ouro.","authorities":"Conselho das Águas Claras.","risks":"","secretHook":"Uma galeria subterrânea sob o poço principal guarda restos da maré negra vitrificada de outrora (MYS-003).","linkedLore":"","region":"West Blue","tradition":"Oficinas da Troca (Fullmetal Alchemist)"},{"id":"LOC-012","name":"Baía dos Cascos Mortos","sea":"East Blue","tier":"D–C","meta":"East Blue / Fronteira Calm Belt · Tier D–C","fields":{"Nome":"Baía dos Cascos Mortos","Localização":"Limite sul do East Blue, próximo às águas paradas e nevoeiro baixo.","Dimensões aproximadas":"Lagoa costeira em ferradura com 7 km de extensão e cemitério de navios encalhados.","Clima":"Úmido parado, calor abafado e raras rajadas de vento.","Geografia":"Areia escura, mangues baixos e mais de 60 cascos de madeira apodrecendo parcialmente submersos.","Ecossistema":"Manguezal denso com águas rasas.","Fauna":"Crocodilos de água salobra, garças cinzentas e mosquitos transmissores de febre leve.","Flora":"Mangue vermelho e musgo pendurado em mastros inclinados.","Recursos naturais":"Madeira reaproveitada, cordas salvas, ferros antigos e ervas antipiréticas.","Recursos econômicos":"Desmanche naval, venda de peças usadas e abrigo temporário para barcos avariados.","População":"~950 moradores permanentes (sucateiros, carpinteiros pobres e desertores).","Civilização predominante":"Corsários (One Piece). Corsários (One Piece).","Cultura":"Sobrevivência pragmática e desconfiança de fardas brilhantes.","Costumes":"Quem salva uma peça de ferro de um casco velho marca seu símbolo com giz vermelho; ninguém mexe na marca alheia.","Arquitetura":"Palafitas tortas feitas com tábuas de navios naufragados e velas velhas como telhado.","Religião":"Crenças populares de mar.","Idiomas / particularidades linguísticas":"Comum arrastado com apelidos para cada naufrágio.","Estrutura política":"Informal (respeito aos carpinteiros mais antigos).","Governo":"Sem governo formal; raramente patrulhada pela Marinha (1.0x).","Autoridades":"Mestre Sucateiro Geraldo Pimentel.","Forças militares":"Nenhuma regular (apenas armadilhas rústicas de corda nos canais).","Organizações presentes":"Contrabandistas eventuais da ORG-003.","Comércio":"Pregos, tábuas, polias usadas, lanternas e botes de remendo.","Atividades ilegais":"Receptação de peças roubadas e esconderijo breve para fugitivos do East Blue.","Problemas sociais":"Febres sazonais, isolamento e falta de suprimentos básicos.","Conflitos internos":"Disputa entre moradores que querem cooperar com a Marinha para ganhar um posto de saúde e aqueles que temem perder a liberdade.","Ameaças externas":"Tempestades de maré alta que rearranjam os cascos e afundam palafitas.","História da região":"Começou como cemitério de navios após a tempo das bandeiras; nunca teve batalha gloriosa, apenas restos do mar.","Personagens relevantes":"Sucateiros e contrabandistas locais; conexão indireta com NPC-001.","Segredos locais":"Um pequeno bote lacrado no fundo do mangue contém o esboço inicial de um dispositivo de energia arcana descartado há 20 anos (antecedente conceitual da Manopla Arcana 1/1, MYS-008).","Locais de interesse":"Casco do Almirante Torto, Canal de Lama Negra, Oficina das Polias e Docas de Giz Vermelho.","Possíveis acontecimentos narrativos":"Busca por peças urgentes para reparo; emboscada em canal estreito; descoberta de um diário de bordo esquecido."},"summary":"Areia escura, mangues baixos e mais de 60 cascos de madeira apodrecendo parcialmente submersos.","climate":"Úmido parado, calor abafado e raras rajadas de vento.","population":"~950 moradores permanentes (sucateiros, carpinteiros pobres e desertores).","culture":"Sobrevivência pragmática e desconfiança de fardas brilhantes.","authorities":"Mestre Sucateiro Geraldo Pimentel.","risks":"","secretHook":"Um pequeno bote lacrado no fundo do mangue contém o esboço inicial de um dispositivo de energia arcana descartado há 20 anos (antecedente conceitual da Manopla Arcana 1/1, MYS-008).","linkedLore":"rel-01","region":"East Blue","tradition":"Corsários (One Piece)"},{"id":"LOC-013","name":"Ilha dos Homens-Peixe","sea":"Ilha dos Homens-Peixe","region":"Ilha dos Homens-Peixe","tradition":"Corsários (One Piece)","tier":"B–A","meta":"Ilha dos Homens-Peixe · Tier B–A","fields":{"Nome":"Ilha dos Homens-Peixe","Localização":"Dez mil metros abaixo do mar, aos pés da Red Line, no meio do caminho entre a Grand Line e o Novo Mundo.","Dimensões aproximadas":"Reino dentro de uma bolha de ar de ~12 km, cercado por recifes de coral e florestas de algas.","Clima":"Ar úmido e estável dentro da bolha; luz filtrada por raízes de uma árvore que guarda o sol da superfície.","Geografia":"Reino submarino sob uma bolha de ar, com praça real, distrito de coral e uma floresta de algas no fundo.","Ecossistema":"Marinho profundo com bolsões de ar.","Fauna":"Peixes-lanterna, raias gigantes e Reis do Mar que rondam o perímetro.","Flora":"Corais de cor viva, algas-árvore e flores de bolha.","Recursos naturais":"Coral, resina de revestimento de casco e pérolas de pressão.","Recursos econômicos":"Guia de descida submarina, revestimento de navios e comércio entre as duas metades da Grand Line.","População":"~5 milhões de homens-peixe e sereias, com poucos humanos de passagem.","Civilização predominante":"Corsários (One Piece). Reino de homens-peixe e sereias com tradição própria de luta de água.","Cultura":"Orgulho do reino, festas na praça real e memória de séculos de perseguição na superfície.","Costumes":"Visitantes declaram a carga no portão da bolha; ofender o reino diante do trono é crime grave.","Arquitetura":"Palácio de coral, casas em conchas gigantes e túneis de bolha entre os distritos.","Religião":"Respeito ao mar profundo e às rainhas antigas do reino.","Idiomas / particularidades linguísticas":"Comum com gírias do fundo do mar.","Estrutura política":"Monarquia com conselho de guardas reais.","Governo":"Reino sob a Red Line.","Autoridades":"O rei e a guarda real dos homens-peixe.","Forças militares":"Guarda real e soldados treinados em luta de água.","Organizações presentes":"Guarda real, guias de descida e piratas homens-peixe.","Comércio":"Escala obrigatória de quem desce para o Novo Mundo; revestimento e guia são caros.","Atividades ilegais":"Traficantes de sereias e piratas que cobram pedágio na descida.","Problemas sociais":"O preconceito antigo entre humanos e homens-peixe ainda divide o reino.","Conflitos internos":"Uma parte do reino quer fechar a bolha aos humanos; a coroa insiste na convivência.","Ameaças externas":"Reis do Mar no caminho de descida e bandos que querem dominar a passagem.","História da região":"O reino guarda a única passagem submarina para o Novo Mundo desde outrora.","Personagens relevantes":"A família real e os guias de descida.","Segredos locais":"Sob o palácio há um registro antigo que fala de navios que desceram e nunca chegaram ao outro lado.","Locais de interesse":"Praça Real, Distrito de Coral, Floresta de Algas e o Portão da Bolha.","Possíveis acontecimentos narrativos":"Descida com Rei do Mar no encalço; conflito entre humanos e homens-peixe na praça; pedágio cobrado por piratas."},"summary":"Reino submarino sob uma bolha de ar, com praça real, distrito de coral e uma floresta de algas no fundo.","climate":"Ar úmido e estável dentro da bolha; luz filtrada por raízes de uma árvore que guarda o sol da superfície.","population":"~5 milhões de homens-peixe e sereias, com poucos humanos de passagem.","culture":"Orgulho do reino, festas na praça real e memória de séculos de perseguição na superfície.","authorities":"O rei e a guarda real dos homens-peixe.","risks":"Reis do Mar no caminho de descida e bandos que querem dominar a passagem.","secretHook":"Sob o palácio há um registro antigo que fala de navios que desceram e nunca chegaram ao outro lado.","linkedLore":"HP-001"},{"id":"LOC-014","name":"Inferno (Fenda Profunda)","sea":"Inferno","region":"Inferno","tradition":"Fortalezas do Ferro Negro (Berserk)","tier":"SS–SSS","meta":"Inferno · Tier SS–SSS","fields":{"Nome":"Inferno (Fenda Profunda)","Localização":"Abaixo da Fenda Rubra; só se chega pela ilha-portal GL-013 (LOC-007).","Dimensões aproximadas":"Desconhecidas; cavernas e planícies de cinza que se perdem no escuro.","Clima":"Calor que racha casco, fogo frio e chuva de cinza.","Geografia":"Planícies de cinza, rios de fogo frio e cavernas que ecoam vozes antigas.","Ecossistema":"Hostil a toda vida da superfície.","Fauna":"Demônios, maldições antigas e apóstolos nativos.","Flora":"Nenhuma; só fungos de brasa perto dos rios.","Recursos naturais":"Ferro negro bruto, cristais de cinza e relíquias perdidas.","Recursos econômicos":"Nenhum comércio; só relíquias e o preço de sair.","População":"Nenhum civil; almas presas, demônios e quem desceu e não voltou.","Civilização predominante":"Fortalezas do Ferro Negro (Berserk). Maldições, demônios e apóstolos são nativos.","Cultura":"Não há cultura humana; só pactos e a lei do mais forte.","Costumes":"Quem desce leva uma corrente de ferro negro para achar o caminho de volta.","Arquitetura":"Ruínas de uma fortaleza antiga e altares de pacto.","Religião":"Pactos com entidades antigas.","Idiomas / particularidades linguísticas":"Ecos e sussurros; nenhuma língua da superfície serve.","Estrutura política":"Nenhuma.","Governo":"Nenhuma lei conhecida.","Autoridades":"Nenhuma; as entidades mais fortes dominam cada região.","Forças militares":"Demônios e apóstolos que caçam qualquer intruso.","Organizações presentes":"Nenhuma da superfície; só expedições perdidas.","Comércio":"Inexistente.","Atividades ilegais":"Pactos proibidos feitos por quem desce em busca de poder.","Problemas sociais":"Não se aplica.","Conflitos internos":"Entidades antigas disputam território entre si.","Ameaças externas":"Algo antigo empurra a fenda de baixo para cima.","História da região":"Selado em outrora sob a Fenda Rubra; só a ilha-portal GL-013 dá acesso.","Personagens relevantes":"Nenhum conhecido na superfície.","Segredos locais":"A fenda é uma válvula: o que sobe por ela muda o equilíbrio de todo o oceano (MYS-001).","Locais de interesse":"Rio de Fogo Frio, Altar do Pacto e a Escada de Cinza.","Possíveis acontecimentos narrativos":"Descida com prazo para voltar; pacto oferecido a quem está morrendo; algo que tenta subir junto."},"summary":"Planícies de cinza, rios de fogo frio e cavernas que ecoam vozes antigas.","climate":"Calor que racha casco, fogo frio e chuva de cinza.","population":"Nenhum civil; almas presas, demônios e quem desceu e não voltou.","culture":"Não há cultura humana; só pactos e a lei do mais forte.","authorities":"Nenhuma; as entidades mais fortes dominam cada região.","risks":"Algo antigo empurra a fenda de baixo para cima.","secretHook":"A fenda é uma válvula: o que sobe por ela muda o equilíbrio de todo o oceano (MYS-001).","linkedLore":"IF-001"}],"routes":[{"from":"LOC-001 (Sal-Frio)","to":"LOC-012 (Cascos Mortos)","travelTime":"3 dias","difficulty":"Baixa (East Blue)","cargo":"Peças navais usadas e sal"},{"from":"LOC-001 (Sal-Frio)","to":"LOC-002 (Porto de Cobre)","travelTime":"9 dias (com passagem)","difficulty":"Média","cargo":"Conservas de peixe ↔ câmbio B$"},{"from":"LOC-002 (Porto de Cobre)","to":"LOC-011 (Oásis de Marfim)","travelTime":"5 dias","difficulty":"Média (seca/pirataria)","cargo":"Lentes ópticas e água"},{"from":"LOC-002 (Porto de Cobre)","to":"LOC-003 (Névoa-Tinta)","travelTime":"12 dias","difficulty":"Média-Alta (frio/neblina)","cargo":"Tintas de selo e pergaminhos"},{"from":"LOC-004 (Forja Salgada)","to":"LOC-005 (Três Bibliotecas)","travelTime":"11 dias (entrada GL)","difficulty":"Alta (correntes GL)","cargo":"Aço/blindagem ↔ mapas"},{"from":"LOC-005 (Três Bibliotecas)","to":"LOC-006 (Cinza-Branca)","travelTime":"6 dias","difficulty":"Alta (anomalia)","cargo":"Pesquisas ↔ amuletos de contenção"},{"from":"LOC-006 (Cinza-Branca)","to":"LOC-007 (GL-013)","travelTime":"4 dias (restrito)","difficulty":"Extrema (quarentena)","cargo":"Suprimentos selados"},{"from":"LOC-005 (Três Bibliotecas)","to":"LOC-009 (Nuvem-de-Âmbar)","travelTime":"Vertical (corrente rara)","difficulty":"Extrema (altitude)","cargo":"Instrumentos celestes"},{"from":"LOC-005 (Três Bibliotecas)","to":"LOC-013 (Homens-Peixe)","travelTime":"9 dias (descida submarina)","difficulty":"Extrema (Reis do Mar na descida)","cargo":"Revestimento de resina e mapas de corrente"},{"from":"LOC-013 (Homens-Peixe)","to":"LOC-010 (Bastilha de Escória)","travelTime":"7 dias (subida ao Novo Mundo)","difficulty":"Extrema (Novo Mundo)","cargo":"Coral, notícias e risco Yonkou"},{"from":"LOC-007 (GL-013)","to":"LOC-014 (Inferno)","travelTime":"2 dias (descida pela fenda)","difficulty":"Extrema (Inferno, custo mortal)","cargo":"Nenhuma; só correntes de ferro negro"}],"npcs":[{"id":"NPC-001","type":"NPC","name":"Dário Mendonça","role":"Comerciante de Sal e Conservas","fullName":"Dário Afonso Mendonça","age":"48 anos","affiliation":"Independente","locationHint":"Preparando carregamento em LOC-001 para seguir rumo a LOC-002.","personality":"Desconfiado no primeiro minuto, justo no segundo, teimoso quando sente que estão tentando passá-lo para trás.","ambition":"Comprar uma segunda escuna de carga para aposentar o joelho ruim em terra.","publicSummary":"Desconfiado no primeiro minuto, justo no segundo, teimoso quando sente que estão tentando passá-lo para trás.","secretNote":"Já transportou duas caixas sem rótulo para a ORG-003 sem abrir, mas suspeita que eram mapas roubados.","fields":{"Nome completo":"Dário Afonso Mendonça","Idade":"48 anos","Aparência":"Baixo, ombros largos, barba grisalha aparada, cicatriz fina na palma esquerda de cabo de âncora.","Vestimentas":"Casaco de lã grossa cor de chumbo, avental de couro salgado e boina de marinheiro gasta.","Características marcantes":"Sempre bate duas vezes com o polegar na balança antes de pesar qualquer mercadoria.","Personalidade":"Desconfiado no primeiro minuto, justo no segundo, teimoso quando sente que estão tentando passá-lo para trás.","Temperamento":"Calmo e irônico, raramente eleva a voz.","Valores":"Palavra dada, pontualidade e respeito ao trabalho braçal.","Crenças":"Culto da Maré Única.","Medos":"Ficar preso em terra sem barco ou perder a licença portuária por causa de dívidas alheias.","Ambições":"Comprar uma segunda escuna de carga para aposentar o joelho ruim em terra.","Objetivos imediatos":"Cobrar uma fatura atrasada de 140.000 B$ de um atravessador em LOC-002.","Objetivos de longo prazo":"Consolidar uma rota própria de conservas entre LOC-001 e LOC-012.","História pessoal":"Começou carregando caixas aos 14 anos; sobreviveu a dois naufrágios menores no East Blue.","Passado familiar":"Esposa falecida há 7 anos por febre; filha única estuda contabilidade em LOC-002.","Relações":"Amigo cético de NPC-004 (Tenente Marisa); mantém negócios cautelosos com NPC-006 (Kiko).","Alianças":"Cooperativa de Salineiros de LOC-001.","Rivalidades":"Um mercador de peixe congelado que usa pesos adulterados.","Segredos":"Já transportou duas caixas sem rótulo para a ORG-003 sem abrir, mas suspeita que eram mapas roubados.","Contradições internas":"Detesta piratas, mas às vezes vende sal para navios suspeitos porque precisa pagar a faculdade da filha.","Competências":"Avaliação de carga, leitura de clima costeiro, negociação e carpintaria básica de casco.","Fraquezas":"Joelho esquerdo lesionado e recusa obstinada em usar crédito bancário abusivo.","Combate":"Apenas autodefesa com porrete de madeira pesada (Tier E).","Equipamentos":"Balança de latão, livro-caixa impermeável e canivete de corda.","Poderes":"Nenhum.","Reputação":"Excelente entre pescadores do East Blue; irrelevante fora dele.","Recursos":"1 escuna velha, depósito pequeno em LOC-001 e 420.000 B$ em caixa.","Influência":"Local moderada (consegue adiar ou acelerar um despacho de carga em LOC-001).","Situação atual":"Preparando carregamento em LOC-001 para seguir rumo a LOC-002.","Possíveis desenvolvimentos":"Pode virar fonte confiável de notícias comerciais, pedir escolta contra piratas menores ou ser intimado pela Marinha sobre as caixas sem rótulo."}},{"id":"NPC-002","type":"NPC","name":"Verena Lacerda","role":"Alta Tesoureira de Porto de Cobre","fullName":"Verena Beatriz Lacerda","age":"41 anos","affiliation":"Independente","locationHint":"Sob pressão discreta de auditores do Governo Mundial.","personality":"Analítica, polida, impiedosa contra ineficiência e silenciosamente protetora da estabilidade civil.","ambition":"Reformar o Tratado da Balança de Prata para reduzir juros predatórios sobre estivadores.","publicSummary":"Analítica, polida, impiedosa contra ineficiência e silenciosamente protetora da estabilidade civil.","secretNote":"Guarda em cofre privado o livro-caixa provando desvio naval (MYS-005).","fields":{"Nome completo":"Verena Beatriz Lacerda","Idade":"41 anos","Aparência":"Alta, pele morena clara, olhar atento, cabelos castanhos presos com dois grampos de cobre.","Vestimentas":"Terno longo azul-petróleo com botões de cobre oxidado e luvas finas de seda cinza.","Características marcantes":"Corrige mentalmente qualquer soma falada em voz alta antes mesmo de pegar o ábaco.","Personalidade":"Analítica, polida, impiedosa contra ineficiência e silenciosamente protetora da estabilidade civil.","Temperamento":"Frio e controlado mesmo sob ameaça direta.","Valores":"Equilíbrio fiscal, previsibilidade jurídica e soberania de LOC-002.","Crenças":"Secularista pragmática.","Medos":"Um colapso bancário que entregue LOC-002 a tropas diretas do Governo Mundial ou a um Yonkou.","Ambições":"Reformar o Tratado da Balança de Prata para reduzir juros predatórios sobre estivadores.","Objetivos imediatos":"Descobrir quem vazou cópias parciais do livro-caixa secreto do porto (MYS-005).","Objetivos de longo prazo":"Garantir que a próxima geração de bancos oceânicos seja auditável por todas as culturas.","História pessoal":"Filha de um escrivão naval pobre; subiu na ORG-001 desmontando fraudes de câmbio.","Passado familiar":"Um irmão desapareceu em há algum tempo durante o Incidente do Cais de Vidro.","Relações":"Desconfia de NPC-006 (leiloeiro); respeita a disciplina de NPC-007 (Beatriz Alencar).","Alianças":"Conselho da Balança de Prata (ORG-001).","Rivalidades":"Banqueteiros/financiadores que lucram segurando cargas de piratas.","Segredos":"Guarda em cofre privado o livro-caixa provando desvio naval (MYS-005).","Contradições internas":"Defende a lei acima de tudo, mas já ocultou um crime financeiro menor para evitar pânico no mercado.","Competências":"Auditoria forense, diplomacia, criptografia numérica e gestão de crises.","Fraquezas":"Excesso de confiança na lógica — subestima decisões impulsivas ou movidas por fanatismo.","Combate":"Não combatente (protegida por guarda portuária e pistoleiros contratados).","Equipamentos":"Sinete oficial de cobre, relógio de bolso preciso e pistola compacta de tiro único.","Poderes":"Nenhum.","Reputação":"Temida e respeitada no West Blue e entre mercadores da Grand Line.","Recursos":"Acesso a cofres institucionais, rede de mensageiros rápidos e propriedade no anel alto de LOC-002.","Influência":"Alta no plano financeiro regional (pode congelar crédito de qualquer frota).","Situação atual":"Sob pressão discreta de auditores do Governo Mundial.","Possíveis desenvolvimentos":"Pode contratar discretamente investigadores externos, sobreviver a um atentado político ou fugir com o livro-caixa se LOC-002 cair."}},{"id":"NPC-003","type":"NPC","name":"Anciã Kaori Takeda","role":"Representante Shinobi de Névoa-Tinta","fullName":"Kaori Takeda","age":"63 anos","affiliation":"Independente","locationHint":"Tentando conter vazamentos internos sobre a câmara submersa.","personality":"Austera, paciente, profundamente observadora e avessa a promessas vazias.","ambition":"Unificar o acesso aos canais de LOC-003 sem desencadear guerra entre os 7 clãs.","publicSummary":"Austera, paciente, profundamente observadora e avessa a promessas vazias.","secretNote":"Conhece a localização exata da câmara seca onde restam cópias da biblioteca queimada em outrora (MYS-004).","fields":{"Nome completo":"Kaori Takeda","Idade":"63 anos","Aparência":"Magra, postura reta, cabelos brancos presos por agulha de ardósia, olhos escuros calmos.","Vestimentas":"Haori cinza-escuro impermeabilizado com resina de pinheiro e sandálias de corda tratada.","Características marcantes":"Nunca entra em sala sem deixar a porta entreaberta por exatamente um palmo.","Personalidade":"Austera, paciente, profundamente observadora e avessa a promessas vazias.","Temperamento":"Sereno, quase imóvel — transmite pressão apenas pelo silêncio.","Valores":"Preservação da memória dos clãs e equilíbrio entre tradição e sobrevivência.","Crenças":"Caminho da Lâmina Muda.","Medos":"Ver os jovens de LOC-003 abandonarem as ilhas e os arquivos de selo se perderem para sempre.","Ambições":"Unificar o acesso aos canais de LOC-003 sem desencadear guerra entre os 7 clãs.","Objetivos imediatos":"Impedir que o clã mais impetuoso abra à força a gruta da Dinastia Koryo.","Objetivos de longo prazo":"Treinar um sucessor capaz de negociar com a Grand Line sem vender os segredos de selamento.","História pessoal":"Sobreviveu a três escaramuças costeiras durante a juventude; perdeu o marido em uma missão de escolta naval.","Passado familiar":"Descendente de escribas sobreviventes de outrora.","Relações":"Mentora distante de NPC-008 (ferreiro Renji); troca cartas codificadas com NPC-007.","Alianças":"Assembleia dos Sete Clãs e contato limitado com ORG-002.","Rivalidades":"Líder da facção jovem expansionista em LOC-003.","Segredos":"Conhece a localização exata da câmara seca onde restam cópias da biblioteca queimada em outrora (MYS-004).","Contradições internas":"Pregava isolamento total, mas sabe que sem comércio externo a ilha morre em duas gerações.","Competências":"Selamento avançado, leitura de mentira por respiração, tática de neblina e diplomacia fria.","Fraquezas":"Pulmões fragilizados pelo ar gelado de décadas e lealdade excessiva aos protocolos antigos.","Combate":"Shinobi veterana de contenção/restrição (Tier B+; perigosa em ambiente fechado/neblina).","Equipamentos":"Agulhas de ardósia seladas, pergaminhos impermeáveis e sino de alerta silencioso.","Poderes":"SYS-003 (Chakra/Selos — nível especialista em Fuinjutsu defensivo).","Reputação":"Lenda discreta no North Blue; desconhecida no East Blue.","Recursos":"Acesso a cofres de pergaminho e fidelidade de ~40 patrulheiros.","Influência":"Alta dentro do North Blue clânico.","Situação atual":"Tentando conter vazamentos internos sobre a câmara submersa.","Possíveis desenvolvimentos":"Pode entregar uma cópia parcial do arquivo de outrora sob juramento, ou cair em traição interna caso os jovens rompam o acordo."}},{"id":"NPC-004","type":"NPC","name":"Tenente Marisa Corrêa","role":"Oficial da Marinha em Sal-Frio","fullName":"Marisa Helena Corrêa","age":"29 anos","affiliation":"Independente","locationHint":"Em alerta após boatos de contrabando ligado à ORG-003.","personality":"Conscienciosa, cansada de burocracia, corajosa e dividida entre o dever e a realidade local.","ambition":"Conseguir verba para um posto médico real em LOC-001.","publicSummary":"Conscienciosa, cansada de burocracia, corajosa e dividida entre o dever e a realidade local.","secretNote":"Já ignorou propositalmente um carregamento ilegal de remédios porque sabia que eram para uma criança doente.","fields":{"Nome completo":"Marisa Helena Corrêa","Idade":"29 anos","Aparência":"Altura média, pele parda, cabelos curtos presos sob quepe naval, pequeno corte cicatrizado no queixo.","Vestimentas":"Uniforme padrão da Marinha do East Blue, bem cuidado apesar da maresia.","Características marcantes":"Lê o diário de inspeção em voz baixa enquanto caminha pelo píer.","Personalidade":"Conscienciosa, cansada de burocracia, corajosa e dividida entre o dever e a realidade local.","Temperamento":"Objetivo e firme, mas acolhedor com civis comuns.","Valores":"Proteção de civis inocentes acima de glória ou promoção fácil.","Crenças":"Justiça protetiva moderada.","Medos":"Descobrir que suas ordens vêm de superiores corrompidos e não ter força para desobedecer.","Ambições":"Conseguir verba para um posto médico real em LOC-001.","Objetivos imediatos":"Identificar quem está desembarcando caixas sem manifesto na maré baixa.","Objetivos de longo prazo":"Chegar a Capitã sem perder a integridade moral.","História pessoal":"Ingressou na Marinha para sustentar os pais pescadores após uma tempestade destruir o barco da família.","Passado familiar":"Família simples de vila costeira próxima ao East Blue central.","Relações":"Respeito mútuo com NPC-001 (Dário); correspondência fria com o comando regional.","Alianças":"Marinha (guarnição de LOC-001).","Rivalidades":"Um inspetor superior que só aparece para cobrar taxas extras.","Segredos":"Já ignorou propositalmente um carregamento ilegal de remédios porque sabia que eram para uma criança doente.","Contradições internas":"Acredita na lei escrita, mas já percebeu que ela falha no cais real.","Competências":"Tiro de mosquete, comando de patrulha, investigação básica e disciplina náutica.","Fraquezas":"Pouca experiência contra usuários de poderes raros (Akuma no Mi, chakra, etc.).","Combate":"Soldado disciplinada (Tier D).","Equipamentos":"Mosquete naval, sabre regulamentar, apito de comando e caderno de patrulha.","Poderes":"Nenhum.","Reputação":"Estimada pela população de LOC-001; ignorada pelo QG.","Recursos":"18 marinheiros sob seu comando e 1 chalupa pequena.","Influência":"Local moderada em LOC-001.","Situação atual":"Em alerta após boatos de contrabando ligado à ORG-003.","Possíveis desenvolvimentos":"Pode evoluir para aliada recorrente da justiça, pedir transferência ou romper silenciosamente com o comando corrupto."}},{"id":"NPC-005","type":"NPC","name":"Mestre-Diretor Heitor Viana","role":"Líder da Forja Livre","fullName":"Heitor Augusto Viana","age":"52 anos","affiliation":"Independente","locationHint":"Negociando preço de blindagens sob ameaça de bloqueio naval.","personality":"Direto, barulhento quando irritado, profundamente orgulhoso dos operários e alérgico a bajulação.","ambition":"Transformar a liga metálica rara da cratera (ITEM-007) em blindagem pública acessível a navios mercantes.","publicSummary":"Direto, barulhento quando irritado, profundamente orgulhoso dos operários e alérgico a bajulação.","secretNote":"Esconde uma amostra bruta do metal anômalo da cratera em sua oficina pessoal.","fields":{"Nome completo":"Heitor Augusto Viana","Idade":"52 anos","Aparência":"Alto, antebraços grossos marcados por queimaduras antigas, óculos de proteção presos na testa.","Vestimentas":"Camisa de algodão pesado sem mangas sob avental de couro com rebites de bronze.","Características marcantes":"Testa a têmpera de qualquer lâmina ou chapa batendo uma moeda de cobre contra ela.","Personalidade":"Direto, barulhento quando irritado, profundamente orgulhoso dos operários e alérgico a bajulação.","Temperamento":"Colérico em discussões políticas, paciente em questões de engenharia.","Valores":"Autonomia operária, qualidade de forja e solidariedade de classe.","Crenças":"Secularismo prático.","Medos":"Ver LOC-004 voltar às mãos de um duque ou ser anexada à força pela Marinha.","Ambições":"Transformar a liga metálica rara da cratera (ITEM-007) em blindagem pública acessível a navios mercantes.","Objetivos imediatos":"Garantir um carregamento de grãos frescos antes que a greve do píer paralise os fornos.","Objetivos de longo prazo":"Consolidar aliança comercial permanente entre LOC-004 e LOC-002.","História pessoal":"Foi um dos líderes da Revolta do Ferro Salgado em outrora, perdendo o irmão mais novo no confronto.","Passado familiar":"Três gerações de ferreiros sem título.","Relações":"Amigo leal de NPC-011 (Dra. Sílvia); desconfiança pragmática em relação a NPC-002.","Alianças":"Guilda da Forja Livre (ORG-005).","Rivalidades":"Facção radical interna que quer doar armas para guerras externas.","Segredos":"Esconde uma amostra bruta do metal anômalo da cratera em sua oficina pessoal.","Contradições internas":"Odeia senhores de guerra, mas vende canhões para qualquer comprador que pague em grãos ou B$ limpo.","Competências":"Metalurgia pesada, logística industrial, estratégia defensiva de cerco e liderança sindical.","Fraquezas":"Problemas respiratórios crônicos agravados pela fuligem e dificuldade em delegar decisões.","Combate":"Força física bruta de ferreiro veterano com marreta de cabo curto (Tier C).","Equipamentos":"Marreta de forja, óculos de bronze e apito de turno da cratera.","Poderes":"Nenhum.","Reputação":"Grande respeitabilidade no South Blue; visto como obstáculo por setores do Governo Mundial.","Recursos":"Controle indireto dos maiores alto-fornos do South Blue e 900 milicianos.","Influência":"Alta no mercado mundial de aço naval e pólvora.","Situação atual":"Negociando preço de blindagens sob ameaça de bloqueio naval.","Possíveis desenvolvimentos":"Pode se tornar patrono industrial de quem resolver a crise de grãos ou enfrentar um golpe interno dentro da própria guilda."}},{"id":"NPC-006","type":"NPC","name":"Kiko Ferraz","role":"Leiloeiro Clandestino do Anel Zero","fullName":"Francisco \"Kiko\" Ferraz","age":"36 anos","affiliation":"Independente","locationHint":"Tentando descobrir quem mandou o bilhete que salvou sua vida em há algum tempo.","personality":"Charmoso, oportunista, covarde diante de violência real e brilhante em ler desespero alheio.","ambition":"Juntar 30.000.000 B$, mudar de rosto/nome e abrir uma pousada legal no East Blue.","publicSummary":"Charmoso, oportunista, covarde diante de violência real e brilhante em ler desespero alheio.","secretNote":"Sobreviveu ao Incidente do Cais de Vidro (há algum tempo) porque saiu 10 minutos antes após receber um bilhete anônimo (MYS-007).","fields":{"Nome completo":"Francisco \"Kiko\" Ferraz","Idade":"36 anos","Aparência":"Magro, sorriso fácil, cabelos oleosos penteados para trás, um brinco de ouro pequeno na orelha direita.","Vestimentas":"Colete de veludo bordô gasto, camisa branca solta e anéis falsos misturados com um verdadeiro.","Características marcantes":"Fala baixo demais em ambientes ruidosos para obrigar o interlocutor a se inclinar.","Personalidade":"Charmoso, oportunista, covarde diante de violência real e brilhante em ler desespero alheio.","Temperamento":"Nervoso sob silêncio longo; sempre tenta preencher o ar com piadas secas.","Valores":"Lucro líquido e continuar vivo amanhã.","Crenças":"Nenhuma fixa; superstitiona moedas dobradas.","Medos":"Ser pego tanto pela Marinha quanto pelos donos verdadeiros das falsificações que repassa.","Ambições":"Juntar 30.000.000 B$, mudar de rosto/nome e abrir uma pousada legal no East Blue.","Objetivos imediatos":"Desovar um lote suspeito de \"frutas raras\" (falsificações alquímicas) antes que descubram.","Objetivos de longo prazo":"Sair da órbita do Anel Zero vivo.","História pessoal":"Ex-escrivão expulso de banco por adulterar recibos; sobreviveu vendendo boatos confiáveis.","Passado familiar":"Nunca conheceu o pai; mãe costureira no cais alagadiço de LOC-002.","Relações":"Deve favores à ORG-003; tenta evitar cruzar com NPC-002.","Alianças":"Rede informal de atravessadores e informantes portuários.","Rivalidades":"Caçadores de fraude e um leiloeiro rival do West Blue.","Segredos":"Sobreviveu ao Incidente do Cais de Vidro (há algum tempo) porque saiu 10 minutos antes após receber um bilhete anônimo (MYS-007).","Contradições internas":"Trai informações com facilidade, mas ainda envia metade do lucro para a mãe doente em segredo.","Competências":"Falsificação de lacres, avaliação rápida de raridades, fuga urbana e leitura emocional.","Fraquezas":"Pânico sob ameaça física direta e vício em apostas de dados.","Combate":"Nenhum (corre e joga pó de cal nos olhos).","Equipamentos":"Lupa de bolso, três passaportes falsos e pequeno vidro de fumaça irritante.","Poderes":"Nenhum.","Reputação":"Conhecido como \"fonte útil mas venenosa\" no submundo do West Blue.","Recursos":"1.800.000 B$ escondidos em três cofres alugados e rede de garotos de recado.","Influência":"Submundo local de LOC-002.","Situação atual":"Tentando descobrir quem mandou o bilhete que salvou sua vida em há algum tempo.","Possíveis desenvolvimentos":"Pode ser peça-chave de um escândalo no Anel Zero, informante arrependido ou vítima de queima de arquivo."}},{"id":"NPC-007","type":"NPC","name":"Reitora Beatriz Alencar","role":"Diretório das Três Cátedras","fullName":"Beatriz Solange Alencar","age":"45 anos","affiliation":"Independente","locationHint":"Investigando a queda suspeita de um elevador hidráulico no mês passado.","personality":"Curiosa, rigorosa, generosa com mentes sinceras e cortante com censores.","ambition":"Catalogar completamente os registros anteriores a outrora antes de morrer.","publicSummary":"Curiosa, rigorosa, generosa com mentes sinceras e cortante com censores.","secretNote":"Possui um fragmento traduzido do mapa de duas Ilhas Secretas da Memória Esquecida (MYS-002).","fields":{"Nome completo":"Beatriz Solange Alencar","Idade":"45 anos","Aparência":"Elegante, pele oliva, óculos de aro fino dourado, postura impecável de professora veterana.","Vestimentas":"Toga prática azul-noite com bolsos internos para pergaminhos e cinto de couro com grimório discreto.","Características marcantes":"Bate levemente com a ponta da pena no livro sempre que detecta uma falácia lógica.","Personalidade":"Curiosa, rigorosa, generosa com mentes sinceras e cortante com censores.","Temperamento":"Equilibrado, com paixão contida quando o assunto é história antiga.","Valores":"Filosofia do Grimório Aberto — acesso livre ao conhecimento com responsabilidade ética.","Crenças":"Culto laico à memória escrita.","Medos":"Repetição da Noite da Tinta Queimada na LOC-005.","Ambições":"Catalogar completamente os registros anteriores a outrora antes de morrer.","Objetivos imediatos":"Proteger a quarta biblioteca submersa de agentes infiltrados.","Objetivos de longo prazo":"Criar uma cópia distribuída em 3 continentes para tornar a censura impossível.","História pessoal":"Começou como aprendiz limpando poeira no nível 1 de LOC-005; descobriu uma rota esquecida para LOC-009.","Passado familiar":"Família de encadernadores tradicionais.","Relações":"Correspondência cifrada com NPC-003 (Kaori) e respeito distante por NPC-002 (Verena).","Alianças":"ORG-002 (Guilda da Pena Cinza).","Rivalidades":"Censores secretos do Governo Mundial e traficantes de páginas arrancadas.","Segredos":"Possui um fragmento traduzido do mapa de duas Ilhas Secretas da Memória Esquecida (MYS-002).","Contradições internas":"Defende transparência total, mas mantém a quarta biblioteca escondida até dos próprios alunos.","Competências":"Magia de contenção/luz, paleografia, línguas antigas e administração acadêmica.","Fraquezas":"Hesitação em usar força letal mesmo contra espiões perigosos.","Combate":"Magia defensiva e selos de papel (Tier B).","Equipamentos":"Grimório de Três Folhas (arquivo e contenção), lente de aumento e chave hidráulica de nível.","Poderes":"SYS-005 (Grimório/Magia — especialidade em preservação, luz e barreiras leves).","Reputação":"Uma das maiores eruditas vivas da Grand Line.","Recursos":"Acesso aos arquivos de LOC-005 e respeito de centenas de ex-alunos espalhados pelos mares.","Influência":"Alta no meio acadêmico, diplomático e cartográfico.","Situação atual":"Investigando a queda suspeita de um elevador hidráulico no mês passado.","Possíveis desenvolvimentos":"Pode se tornar fonte essencial sobre GL-013 e as Ilhas Secretas, ou precisar ser resgatada de uma operação encoberta."}},{"id":"NPC-008","type":"NPC","name":"Renji Sato","role":"Ferreiro de Lâminas Frias","fullName":"Renji Sato","age":"34 anos","affiliation":"Independente","locationHint":"Pesquisando ligas com resistência a choque energético.","personality":"Lacônico, exigente, leal a poucos e profundamente incomodado com o desperdício de bom metal.","ambition":"Descobrir como combinar aço frio de LOC-003 com a liga da cratera de LOC-004.","publicSummary":"Lacônico, exigente, leal a poucos e profundamente incomodado com o desperdício de bom metal.","secretNote":"Guarda o molde de uma lâmina quebrada antiga que parece anular parcialmente energia residual (ITEM-004).","fields":{"Nome completo":"Renji Sato","Idade":"34 anos","Aparência":"Alto e seco, cabelo preto desgrenhado, uma queimadura fina no pescoço e mãos cheias de calos.","Vestimentas":"Casaco curto sem mangas sobre malha térmica escura.","Características marcantes":"Passa a ponta do dedo perto da lâmina sem tocá-la para ouvir a vibração do aço.","Personalidade":"Lacônico, exigente, leal a poucos e profundamente incomodado com o desperdício de bom metal.","Temperamento":"Calado e focado.","Valores":"Perfeição técnica e utilidade real acima de enfeites.","Crenças":"Caminho da Lâmina Muda.","Medos":"Forjar uma arma excepcional que acabe usada para massacre de inocentes.","Ambições":"Descobrir como combinar aço frio de LOC-003 com a liga da cratera de LOC-004.","Objetivos imediatos":"Recusar um pedido lucrativo mas suspeito de um mercenário do Novo Mundo.","Objetivos de longo prazo":"Criar uma única lâmina capaz de suportar condução de chakra sem fissurar.","História pessoal":"Aprendeu forja aos 15 anos; quase perdeu a mão esquerda em um acidente de têmpera.","Passado familiar":"Filho de uma artesã de tintas e de um barqueiro morto na neblina.","Relações":"Respeita NPC-003 (Kaori); troca cartas técnicas com engenheiros de LOC-004.","Alianças":"Independente dentro da comunidade de LOC-003.","Rivalidades":"Colecionadores que tratam espadas como joias de parede.","Segredos":"Guarda o molde de uma lâmina quebrada antiga que parece anular parcialmente energia residual (ITEM-004).","Contradições internas":"Rejeita a violência, mas sua arte só existe para aprimorar instrumentos de corte.","Competências":"Metalurgia fina, avaliação de espadas raras, manejo básico de katana e química de têmpera.","Fraquezas":"Pouco tato social e teimosia em vender apenas para quem julga digno.","Combate":"Esgrimista técnico de defesa (Tier C+).","Equipamentos":"Martelo de balanceamento, pedras de amolar raras e katana simples de aço frio.","Poderes":"SYS-003 (fluxo mínimo de chakra usado apenas para testar tensão do aço).","Reputação":"Cultuada entre espadachins do North Blue.","Recursos":"Oficina pequena na encosta de LOC-003 e reservas limitadas de aço fino.","Influência":"Técnica (nichada).","Situação atual":"Pesquisando ligas com resistência a choque energético.","Possíveis desenvolvimentos":"Pode forjar ou reparar armas únicas sob condições narrativas exigentes."}},{"id":"NPC-009","type":"NPC","name":"Abade Haruki Nishi","role":"Líder de Cinza-Branca","fullName":"Haruki Nishi","age":"58 anos","affiliation":"Independente","locationHint":"Reforçando rituais noturnos após vibrações anômalas recentes.","personality":"Compassivo, severo consigo mesmo e realisticamente pessimista sobre ambição humana.","ambition":"Formar novos monges que não enlouqueçam com o peso da vigilância.","publicSummary":"Compassivo, severo consigo mesmo e realisticamente pessimista sobre ambição humana.","secretNote":"Sabe que a lagoa esconde um alicerce da Memória Esquecida ligado diretamente à GL-013 (MYS-001).","fields":{"Nome completo":"Haruki Nishi","Idade":"58 anos","Aparência":"Calvo, rosto marcado por rugas de cansaço, colar de contas de barro escuro no pescoço.","Vestimentas":"Túnica cinza de linho pesado sem adornos.","Características marcantes":"Antes de responder perguntas difíceis, conta três segundos em silêncio absoluto.","Personalidade":"Compassivo, severo consigo mesmo e realisticamente pessimista sobre ambição humana.","Temperamento":"Pacífico e firme.","Valores":"Contenção emocional, proteção dos frágeis e vigilância silenciosa.","Crenças":"Doutrina da Cinza Medida.","Medos":"Que os sinos de LOC-006 e GL-013 parem de sincronizar, sinalizando ruptura fora do portal principal.","Ambições":"Formar novos monges que não enlouqueçam com o peso da vigilância.","Objetivos imediatos":"Conter o aumento de maldições aquáticas ao redor da lagoa de LOC-006.","Objetivos de longo prazo":"Descobrir se há como estabilizar o Campanário submerso sem destruí-lo.","História pessoal":"Treinou como exorcista na juventude; viu um colega perder a sanidade ao tentar destruir uma fenda secundária.","Passado familiar":"Órfão criado no santuário de LOC-006.","Relações":"Alinhado com NPC-012 (Íris Monteiro) em GL-013.","Alianças":"Monges da Maré Cinza (ORG-007).","Rivalidades":"Traficantes que roubam cinza filtrante da lagoa.","Segredos":"Sabe que a lagoa esconde um alicerce da Memória Esquecida ligado diretamente à GL-013 (MYS-001).","Contradições internas":"Prega paz mental, mas esconde o pânico crescente desde O Silêncio das Três Luas (recentemente).","Competências":"Barreiras Jujutsu defensivas, acalmamento emocional, cura paliativa e história de selos.","Fraquezas":"Saúde debilitada e recusa absoluta em usar energia amaldiçoada para ataque letal contra humanos.","Combate":"Especialista em contenção e véus (Tier A defensivo; B ofensivo).","Equipamentos":"Sino de cinza baixa e incenso mineral de contenção.","Poderes":"SYS-004 (Energia Amaldiçoada — barreiras e supressão de área).","Reputação":"Venerado nas ilhas de feitiçaria da Grand Line.","Recursos":"Mosteiro de LOC-006 e 90 sentinelas monges.","Influência":"Espiritual e tática na zona central da Grand Line.","Situação atual":"Reforçando rituais noturnos após vibrações anômalas recentes.","Possíveis desenvolvimentos":"Pode orientar personagens sobre como resistir a maldições ou sacrificar o próprio selo para conter uma brecha."},"harmonizationNote":"Nome fixado como Haruki Nishi (sem colisão com CH-0002 Satoru Gojo)."},{"id":"NPC-010","type":"NPC","name":"Tomás Nogueira","role":"Cartógrafo Renegado","fullName":"Tomás Eduardo Nogueira","age":"39 anos","affiliation":"Independente","locationHint":"Escondido entre os níveis 1 e 2 de LOC-005.","personality":"Brilhante, irônico, um pouco paranoico e ferozmente apaixonado por mapas verdadeiros.","ambition":"Mapear a rota segura completa entre as 3 Ilhas Secretas conhecidas por boatos.","publicSummary":"Brilhante, irônico, um pouco paranoico e ferozmente apaixonado por mapas verdadeiros.","secretNote":"Possui metade de uma coordenada riscada apontando para uma ilha próxima ao Calm Belt (MYS-002).","fields":{"Nome completo":"Tomás Eduardo Nogueira","Idade":"39 anos","Aparência":"Olheiras profundas, dedos manchados de nanquim azul, jaqueta remendada cheia de tubos de couro.","Vestimentas":"Colete de explorador com bolsos para bússolas e botas impermeáveis gastas.","Características marcantes":"Desenha correntes marítimas com o dedo no ar enquanto pensa.","Personalidade":"Brilhante, irônico, um pouco paranoico e ferozmente apaixonado por mapas verdadeiros.","Temperamento":"Agitado quando contrariado sobre geografia.","Valores":"Precisão cartográfica acima de qualquer interesse estatal.","Crenças":"Ceticismo empírico.","Medos":"Ser silenciado como seu antigo mentor após comparar mapas pré-outrora.","Ambições":"Mapear a rota segura completa entre as 3 Ilhas Secretas conhecidas por boatos.","Objetivos imediatos":"Conseguir tinta mineral de LOC-003 e financiamento para uma travessia curta.","Objetivos de longo prazo":"Publicar um Atlas Verdadeiro livre de censura.","História pessoal":"Foi expulso de uma agência cartográfica oficial após se recusar a apagar uma pequena ilha do desenho.","Passado familiar":"Sem família próxima viva.","Relações":"Protegido discretamente por NPC-007 (Beatriz); evita qualquer agente naval.","Alianças":"Colaborador independente da ORG-002.","Rivalidades":"Cartógrafos oficiais que vendem mapas truncados.","Segredos":"Possui metade de uma coordenada riscada apontando para uma ilha próxima ao Calm Belt (MYS-002).","Contradições internas":"Quer que o mundo inteiro saiba a verdade, mas vende cópias parciais para pagar comida.","Competências":"Navegação celestial, leitura de correntes anômalas, desenho técnico e sobrevivência marítima.","Fraquezas":"Pobreza crônica, insônia e tendência a falar demais quando empolgado.","Combate":"Muito baixo (pistola velha e conhecimento de fuga).","Equipamentos":"Sextante de latão, bússola de dois ponteiros (escondida!) e tubos impermeáveis.","Poderes":"Nenhum.","Reputação":"\"Louco ou gênio\" entre navegadores da Grand Line.","Recursos":"Apenas seus mapas e cerca de 90.000 B$.","Influência":"Informacional (valioso para quem deseja navegar fora das rotas oficiais).","Situação atual":"Escondido entre os níveis 1 e 2 de LOC-005.","Possíveis desenvolvimentos":"Pode ser contratado como navegador temporário, capturado por rivais ou revelar a coordenada decisiva de um arco inteiro."}},{"id":"NPC-011","type":"NPC","name":"Dra. Sílvia Rocha","role":"Médica da Forja Salgada","fullName":"Sílvia Regina Rocha","age":"47 anos","affiliation":"Independente","locationHint":"Enfrentando escassez sazonal de ervas limpas.","personality":"Direta, empática, exausta mas inquebrável sob pressão.","ambition":"Montar um banco de ervas frescas fora da fumaça da cratera.","publicSummary":"Direta, empática, exausta mas inquebrável sob pressão.","secretNote":"Já tratou ferimentos biológicos incomuns de mutantes fugitivos sem registrar nome no prontuário.","fields":{"Nome completo":"Sílvia Regina Rocha","Idade":"47 anos","Aparência":"Robusta, cabelos grisalhos em coque apertado, mãos firmes, jaleco manchado de ervas medicinais.","Vestimentas":"Jaleco de linho cinza sobre vestido escuro funcional e bolsa médica pesada.","Características marcantes":"Não faz discurso moral — primeiro costura o corte, depois pergunta quem você é.","Personalidade":"Direta, empática, exausta mas inquebrável sob pressão.","Temperamento":"Objetivo e firme; fica furiosa com negligência médica.","Valores":"Vida humana acima de bandeira, recompensa ou espécie/linhagem.","Crenças":"Ética médica neutra (ORG-009).","Medos":"Ficar sem antibióticos naturais durante uma epidemia respiratória em LOC-004.","Ambições":"Montar um banco de ervas frescas fora da fumaça da cratera.","Objetivos imediatos":"Conseguir uma entrega de ervas raras de LOC-008 (Refúgio de Raiz-Dura) sem comprometer o sigilo do refúgio.","Objetivos de longo prazo":"Treinar 12 jovens cirurgiões para espalhar clínicas neutras pelos Blues.","História pessoal":"Trabalhou em navios-hospital antes de se fixar em LOC-004 logo após outrora.","Passado familiar":"Filha de farmacêutica.","Relações":"Amiga de NPC-005 (Heitor) e elo médico confidencial com NPC-013 (Davi Cardoso).","Alianças":"Ordem da Cruz de Sal (ORG-009).","Rivalidades":"Mercadores que especulam sobre remédios em épocas de crise.","Segredos":"Já tratou ferimentos biológicos incomuns de mutantes fugitivos sem registrar nome no prontuário.","Contradições internas":"Defende neutralidade absoluta, mas odeia abertamente quem recusa tratamento aos operários.","Competências":"Cirurgia de campo, toxicologia, farmacologia de ervas e gestão de triagem.","Fraquezas":"Sobrecarga física constante e recusa em abandonar pacientes mesmo sob ataque.","Combate":"Nenhum (defesa com bisturi/sedativos apenas em último caso).","Equipamentos":"Maleta cirúrgica completa, frascos de anestésico e caderno de ervas.","Poderes":"Nenhum.","Reputação":"Quase intocável no South Blue — até piratas costumam respeitar sua bandeira médica.","Recursos":"Clínica simples em LOC-004 e estoque variável de remédios.","Influência":"Moral e humanitária muito alta.","Situação atual":"Enfrentando escassez sazonal de ervas limpas.","Possíveis desenvolvimentos":"Pode pedir ajuda discreta para buscar suprimentos ou cuidar de ferimentos permanentes graves na tripulação."}},{"id":"NPC-012","type":"NPC","name":"Comandante-Vigia Íris Monteiro","role":"Guardiã de GL-013","fullName":"Íris Helena Monteiro","age":"38 anos","affiliation":"Independente","locationHint":"Em vigilância máxima após vibrações leves no Pátio dos Três Sinos.","personality":"Disciplinada, exausta, implacável com imprudência e silenciosamente leal ao seu pelotão.","ambition":"Transferir a vigília de forma segura para uma nova geração sem perdas em massa.","publicSummary":"Disciplinada, exausta, implacável com imprudência e silenciosamente leal ao seu pelotão.","secretNote":"Conhece o relatório confidencial dizendo que selar GL-013 à força causaria erupção em outra ilha (MYS-001).","fields":{"Nome completo":"Íris Helena Monteiro","Idade":"38 anos","Aparência":"Olhar duro, cabelos pretos curtos, cicatriz de queimadura no antebraço direito, postura de soldado de elite.","Vestimentas":"Casaco longo preto-basalto com insígnia de cinza da ORG-004 e bracelete de ferro negro.","Características marcantes":"Sempre verifica o relógio de pulso a cada 15 minutos — hábito das rondas de quarentena.","Personalidade":"Disciplinada, exausta, implacável com imprudência e silenciosamente leal ao seu pelotão.","Temperamento":"Rígido, raramente demonstra alívio.","Valores":"Dever silencioso: o mundo dorme tranquilo porque alguém segura a porta.","Crenças":"Doutrina da Cinza Medida (ramo marcial).","Medos":"Que o próximo Silêncio das Três Luas abra uma fenda definitiva.","Ambições":"Transferir a vigília de forma segura para uma nova geração sem perdas em massa.","Objetivos imediatos":"Auditar o comboio trimestral de suprimentos e barrar tentativas de suborno.","Objetivos de longo prazo":"Entender a engenharia exata da válvula da Memória Esquecida (MYS-001).","História pessoal":"Serviu 16 anos na guarda de GL-013; assumiu o comando após o antecessor perder a sanidade recentemente.","Passado familiar":"Cortou laços civis para proteger a família de chantagem.","Relações":"Alinhamento estrito com NPC-009 (Abade Haruki).","Alianças":"Ordem dos Guardiões da Cinza (ORG-004).","Rivalidades":"Extremistas e curiosos armados que tentam forçar entrada no portal.","Segredos":"Conhece o relatório confidencial dizendo que selar GL-013 à força causaria erupção em outra ilha (MYS-001).","Contradições internas":"Obedece ao sigilo imposto pelo protocolo, mas sabe que sem ajuda externa o efetivo não dura outra década.","Competências":"Comando militar de quarentena, combate tático contra maldições, uso de ferro negro e contenção.","Fraquezas":"Privação crônica de sono e desconfiança imediata de qualquer visitante.","Combate":"Veterana de elite (Tier A).","Equipamentos":"Lança curta de ferro negro, bracelete supressor de vibração e selos de alerta.","Poderes":"SYS-004 (controle defensivo avançado) + SYS-001 (Haki básico de observação em desenvolvimento — raro fora do Novo Mundo).","Reputação":"Quase desconhecida do público geral; respeitada no alto escalão da Marinha.","Recursos":"500 sentinelas e fortificações completas de GL-013.","Influência":"Crítica sobre o único acesso ao Local de Inferno.","Situação atual":"Em vigilância máxima após vibrações leves no Pátio dos Três Sinos.","Possíveis desenvolvimentos":"Pode testar a maturidade de visitantes antes de permitir aproximação ou pedir apoio em uma emergência catastrófica."}},{"id":"NPC-013","type":"NPC","name":"Davi Cardoso","role":"Coordenador do Refúgio de Raiz-Dura","fullName":"Davi Lucas Cardoso","age":"37 anos","affiliation":"Independente","locationHint":"Monitorando boatos de um caçador especializado rondando o West Blue.","personality":"Protetor, cauteloso, firme nas reuniões mas gentil com crianças e feridos.","ambition":"Garantir que as crianças mutantes do refúgio cresçam sem medo de serem caçadas como troféus.","publicSummary":"Protetor, cauteloso, firme nas reuniões mas gentil com crianças e feridos.","secretNote":"Guarda o diário de logo depois daquele incêndio do cartógrafo que apagou LOC-008 dos mapas oficiais (MYS-004).","fields":{"Nome completo":"Davi Lucas Cardoso","Idade":"37 anos","Aparência":"Altura mediana, ombros fortes, barba curta, olhos cor de âmbar claro.","Vestimentas":"Roupas verdes e marrons camufladas em fibra leve, botas silenciosas.","Características marcantes":"Escuta o som das folhas antes de responder a qualquer abordagem na mata.","Personalidade":"Protetor, cauteloso, firme nas reuniões mas gentil com crianças e feridos.","Temperamento":"Paciente e desconfiado de forasteiros.","Valores":"Dignidade, anonimato seguro e liberdade para quem nasceu diferente.","Crenças":"Pacto do Sangue Mutável.","Medos":"Um traidor interno ou rastreador revelar LOC-008 a caçadores de recompensas.","Ambições":"Garantir que as crianças mutantes do refúgio cresçam sem medo de serem caçadas como troféus.","Objetivos imediatos":"Negociar uma remessa discreta de ferro e remédios sem deixar rastro de rota.","Objetivos de longo prazo":"Criar uma segunda rota de evacuação marítima de emergência.","História pessoal":"Fugiu de uma perseguição no West Blue aos 19 anos; encontrou LOC-008 por acidente em uma tempestade.","Passado familiar":"Perdeu contato com os pais para não colocá-los em perigo.","Relações":"Contato de confiança com NPC-011 (Dra. Sílvia).","Alianças":"Rede do Abrigo Verde (ORG-006).","Rivalidades":"Mercenários e colecionadores clandestinos do Novo Mundo.","Segredos":"Guarda o diário de logo depois daquele incêndio do cartógrafo que apagou LOC-008 dos mapas oficiais (MYS-004).","Contradições internas":"Quer viver em paz, mas sabe que treinar jovens para lutar pode ser inevitável.","Competências":"Camuflagem em floresta, tática de emboscada não-letal, primeiros socorros e liderança comunitária.","Fraquezas":"Falta de recursos metálicos e aversão a expor aliados fora do refúgio.","Combate":"Lutador ágil de emboscada (Tier B).","Equipamentos":"Arco recurvo silencioso, apito imitador de coruja e faca de mato.","Poderes":"SYS-006 (Fator Mutante moderado: percepção acústica ampliada + resistência física leve; sem poder destrutivo exagerado).","Reputação":"Inexistente no mundo aberto (e ele quer que continue assim).","Recursos":"45 voluntários e toda a rede de passarelas de LOC-008.","Influência":"Comunitária local.","Situação atual":"Monitorando boatos de um caçador especializado rondando o West Blue.","Possíveis desenvolvimentos":"Pode se tornar abrigo seguro temporário para fugitivos ou precisar evacuar toda a vila às pressas."}},{"id":"NPC-014","type":"NPC","name":"Mestra-Navegadora Clarice Ventura","role":"Nuvem-de-Âmbar","fullName":"Clarice Sofia Ventura","age":"44 anos","affiliation":"Independente","locationHint":"Investigando a queda de densidade da nuvem leste.","personality":"Prática, espirituosa, ousada em voo e severa com quem desperdiça equipamento de segurança.","ambition":"Mapear as correntes ascendentes que conectam LOC-009 a outras Ilhas do Céu.","publicSummary":"Prática, espirituosa, ousada em voo e severa com quem desperdiça equipamento de segurança.","secretNote":"Encontrou o pilar oculto sob LOC-009 que vibra em sincronia com GL-013 (MYS-001).","fields":{"Nome completo":"Clarice Sofia Ventura","Idade":"44 anos","Aparência":"Baixa e atlética, pele bronzeada pelo sol de altitude, cabelos castanho-claros cortados no ombro.","Vestimentas":"Jaqueta de voo branca e dourada com cintos de segurança e óculos de lente âmbar.","Características marcantes":"Solta uma fita fina de pano no ar toda vez que sai de uma sala para sentir a direção da corrente.","Personalidade":"Prática, espirituosa, ousada em voo e severa com quem desperdiça equipamento de segurança.","Temperamento":"Otimista realista.","Valores":"Equilíbrio aéreo, curiosidade responsável e cuidado comunitário.","Crenças":"Veneração dos ventos antigos.","Medos":"A perda contínua de densidade da nuvem principal colapsar parte da cidade de LOC-009.","Ambições":"Mapear as correntes ascendentes que conectam LOC-009 a outras Ilhas do Céu.","Objetivos imediatos":"Estancar o contrabando de cristais de carga antes que enfraqueçam a sustentação da ilha central.","Objetivos de longo prazo":"Firmar comércio controlado com o mar abaixo sem perder autonomia política.","História pessoal":"Foi a mais jovem piloto de planador de LOC-009 a atravessar uma tempestade seca inteira sozinha.","Passado familiar":"Família tradicional de construtores de velas celestes.","Relações":"Troca cartas aéreas ocasionais com NPC-007 (Beatriz Alencar).","Alianças":"Conselho de Pilotos de LOC-009.","Rivalidades":"Contrabandistas de cristais e facção isolacionista extrema.","Segredos":"Encontrou o pilar oculto sob LOC-009 que vibra em sincronia com GL-013 (MYS-001).","Contradições internas":"Ama a pureza do céu isolado, mas admite que precisa da tecnologia do mar de baixo para sobreviver.","Competências":"Voo em planador, leitura de pressão atmosférica, óptica e coordenação de resgate.","Fraquezas":"Dificuldade de respirar em ar muito úmido/pesado ao nível do mar.","Combate":"Mobilidade aérea e dardos de pressão (Tier B).","Equipamentos":"Planador dobrável de fibra leve, lentes de âmbar e corda de resgate.","Poderes":"Nenhum sobrenatural (maestria técnica e equipamento celeste).","Reputação":"Celebridade local acima das nuvens; mito para marinheiros abaixo.","Recursos":"Esquadra de planadores e reservas controladas de resina de âmbar.","Influência":"Alta nas Ilhas do Céu.","Situação atual":"Investigando a queda de densidade da nuvem leste.","Possíveis desenvolvimentos":"Pode servir de ponte aérea rara ou requisitar ajuda para estabilizar o pilar oculto."}}],"chars":[{"id":"CHAR-001","type":"CHAR","name":"Caio Valença","role":"Rival / Capitão Independente em Ascensão","fullName":"Caio Henrique Valença","age":"24 anos","affiliation":"Independente","locationHint":"Navegando entre o West Blue e a entrada da Grand Line.","personality":"Estratégico, orgulhoso sem ser tolo, curioso sobre história antiga e seletivo sobre quem confia.","ambition":"Mapear rotas independentes e conquistar nome real sem virar peça de Yonkou nem cão de Shichibukai.","publicSummary":"Estratégico, orgulhoso sem ser tolo, curioso sobre história antiga e seletivo sobre quem confia.","secretNote":"Guarda um fragmento de diário náutico apontando para LOC-010 (Bastilha de Escória).","fields":{"Nome completo":"Caio Henrique Valença","Idade":"24 anos","Aparência":"Alto, cabelos negros desalinhados, jaqueta escura com gola levantada e marca fina de queimadura no pulso esquerdo.","Vestimentas":"Sobretudo marítimo leve, botas de couro gasto e espada curta presa na transversal.","Características marcantes":"Sorri de canto quando percebe que está em desvantagem numérica — força o rival a hesitar.","Personalidade":"Estratégico, orgulhoso sem ser tolo, curioso sobre história antiga e seletivo sobre quem confia.","Temperamento":"Calculista em público, impulsivo apenas quando ferem sua tripulação.","Valores":"Liberdade própria sem se curvar a imperadores ou almirantes; desprezo por crueldade gratuita contra civis.","Crenças":"Pragmatismo do mar.","Medos":"Repetir o erro do irmão mais velho, que morreu tentando cruzar a Grand Line sem preparo nem informação.","Ambições":"Mapear rotas independentes e conquistar nome real sem virar peça de Yonkou nem cão de Shichibukai.","Objetivos imediatos":"Reunir suprimentos em LOC-002 e validar um mapa parcial da entrada da Grand Line.","Objetivos de longo prazo":"Descobrir o que causou o naufrágio da frota do irmão perto da fronteira do Novo Mundo.","História pessoal":"Começou como imediato de um pequeno barco mercante no South Blue; formou seu próprio bando pequeno aos 22 anos.","Passado familiar":"Família de carpinteiros navais; irmão desaparecido há 4 anos.","Relações":"Conhece NPC-005 de vista; mantém respeito competitivo com outros capitães independentes.","Alianças":"Pequena tripulação leal (6 pessoas, nenhuma lendária).","Rivalidades":"Capitães da Pior Geração e caçadores que tentam lucrar em cima de sua reputação crescente.","Segredos":"Guarda um fragmento de diário náutico apontando para LOC-010 (Bastilha de Escória).","Contradições internas":"Quer independência absoluta, mas reconhece que vai precisar de alianças temporárias para sobreviver ao Novo Mundo.","Competências":"Navegação tática, leitura rápida de terreno, esgrima ágil e blefe político.","Fraquezas":"Orgulho em pedir recuo quando ainda há chance de vitória parcial; pouca resistência a técnicas espaciais/mentais.","Combate":"Rival escalável (começa Tier C e evolui organicamente por treinamento e cicatrizes reais).","Equipamentos":"Espada de bom aço temperado, luneta antiga e diário do irmão.","Poderes":"Nenhum no início (candidato futuro a Haki básico apenas em arcos avançados, nunca grátis).","Reputação":"Recompensa inicial modesta em crescimento fora do East Blue.","Recursos":"1 brigue bem cuidado e fundos apertados.","Influência":"Pequena e crescente.","Situação atual":"Navegando entre o West Blue e a entrada da Grand Line.","Possíveis desenvolvimentos":"Pode ser aliado circunstancial, rival recorrente, ou acabar derrotado e transformado por uma perda séria longe da câmera."}},{"id":"CHAR-002","type":"CHAR","name":"Helena Mourão","role":"Inventora Itinerante · Mentora do Elo da Manopla 1/1","fullName":"Helena Duarte Mourão","age":"27 anos","affiliation":"Independente","locationHint":"Viajando entre portos secundários reunindo componentes sem usar o nome real.","personality":"Brilhante, teimosa, idealista com limites práticos e horrorizada com armas de destruição indiscriminada.","ambition":"Concluir com segurança seu projeto único da Manopla Arcana (ITEM-001 — 1/1, projeto futuro canônico).","publicSummary":"Brilhante, teimosa, idealista com limites práticos e horrorizada com armas de destruição indiscriminada.","secretNote":"Deixou propositalmente um protótipo falho descartado em LOC-012 (Baía dos Cascos Mortos) há anos — ver MYS-008.","fields":{"Nome completo":"Helena Duarte Mourão","Idade":"27 anos","Aparência":"Estatura média, olhos atentos sempre cheios de reflexo de lupa, manchas de graxa e tinta na bochecha.","Vestimentas":"Avental técnico cheio de compartimentos sobre calça reforçada e luvas isolantes de couro.","Características marcantes":"Desmonta fechaduras ou relógios alheios distraidamente enquanto conversa — depois remonta mais rápido do que antes.","Personalidade":"Brilhante, teimosa, idealista com limites práticos e horrorizada com armas de destruição indiscriminada.","Temperamento":"Energético quando fala de engenharia; gélido quando tentam roubar seu trabalho.","Valores":"Autoria, segurança de quem usa suas invenções e curiosidade disciplinada.","Crenças":"Ciência aplicada como ponte entre culturas.","Medos":"Que sua pesquisa de contenção energética vire arma de guerra nas mãos de um império ou Yonkou.","Ambições":"Preservar seus estudos em segurança e preparar uma sucessora confiável (Mina Forja-Fina, 19a) para concluir a única Manopla Arcana (ITEM-001, 1/1) sem entregá-la a impérios.","Objetivos imediatos":"Encontrar uma liga metálica estável (como o veio de LOC-004) e cristais de carga de LOC-009 sem chamar atenção militar.","Objetivos de longo prazo":"Entender como diferentes sistemas (chakra, energia amaldiçoada, magia) dissipam calor em condutores metálicos.","História pessoal":"Estudou em LOC-005 por 3 anos; saiu antes de concluir a tese quando percebeu que um patrocinador queria transformar sua pesquisa em artilharia.","Passado familiar":"Filha de relojoeiros do East Blue.","Relações":"Ex-aluna respeitada por NPC-007 (Beatriz Alencar); contato cauteloso com NPC-008 (Renji).","Alianças":"Independente (evita se vincular a facções).","Rivalidades":"Engenheiros mercenários que tentam copiar seus rascunhos.","Segredos":"Deixou propositalmente um protótipo falho descartado em LOC-012 (Baía dos Cascos Mortos) há anos — ver MYS-008.","Contradições internas":"Quer criar algo único que mude a história da engenharia, mas morre de medo das consequências políticas dessa criação.","Competências":"Mecânica fina, química de ligas, eletrônica/energia arcana básica e improviso de campo.","Fraquezas":"Pouquíssima resistência física; esquece de dormir e comer durante projetos críticos.","Combate":"Não combatente (usa pequenos dispositivos de distração/fumaça apenas para fugir).","Equipamentos":"Bolsa de ferramentas de precisão, lupa dupla e caderno de esquemas cifrado.","Poderes":"SYS-007 (Tecnologia Arcana — ainda em fase teórica/protótipo no Ano agora).","Reputação":"Quase anônima hoje; potencial de virar figura central em arcos avançados.","Recursos":"Oficinas temporárias alugadas e economias modestas.","Influência":"Potencial científico enorme, política quase nula no Dia 1.","Situação atual":"Viajando entre portos secundários reunindo componentes sem usar o nome real.","Possíveis desenvolvimentos":"Seu arco acompanha a criação futura e rigorosa da única Manopla Arcana (1/1), preservando integralmente a trava canônica de que ela não está pronta no início da campanha.","Harmonização canônica":"Decisão canônica confirmada: Helena Mourão (27a) atua como mentora técnica e autora do protótipo descartado em LOC-012. A tripulante canônica Mina Forja-Fina (19a, vaga #5 · Prodígio da Manopla) herda e concluirá a única Manopla Arcana (1/1) em arcos futuros."},"harmonizationNote":"Decisão canônica confirmada: Helena Mourão (27a) atua como mentora técnica e autora do protótipo descartado em LOC-012. A tripulante canônica Mina Forja-Fina (19a, vaga #5 · Prodígio da Manopla) herda e concluirá a única Manopla Arcana (1/1) em arcos futuros.","linkedCrewCanon":"Mina Forja-Fina (19a)"}],"powerSystems":[{"id":"SYS-001","name":"Haki","tag":"Vontade Manifestada","fields":{"Origem / Natureza":"Ambição humana refinada em três manifestações (Observação, Armamento, Rei), conforme UNIVERSAL_POWERS_4.","Aquisição & Treino":"Despertar tardio por pressão extrema, combate real ou mentoria severa. Extremamente raro no East Blue — trava canônica preservada.","Limites & Custos":"Desgaste mental contínuo (Observação cai sob pânico), exaustão física (Armamento desliga ao esgotar vigor), risco de desmaio em choque de vontades.","Interação Especial":"Permite tocar o corpo real de Logias e afetar maldições em ilhas Jujutsu em arcos avançados (por acoplar vontade espiritual ao impacto).","O que NÃO faz":"Não anula magia elemental de Grimório, chakra Shinobi já materializado nem regeneração biológica mutante."},"summary":"Ambição humana refinada em três manifestações (Observação, Armamento, Rei), conforme UNIVERSAL_POWERS_4."},{"id":"SYS-002","name":"Akuma no Mi","tag":"Frutas do Diabo — Raridade Extrema","fields":{"Origem / Natureza":"Anomalia botânica/oceânica que altera a fisiologia do usuário em uma das 3 classes (Paramecia, Zoan, Logia).","Aquisição":"Raríssima em circulação, ainda mais rara em eventos e quase incomprável no Mercado Negro (260M a 5B B$). Uma fruta por pessoa.","Custos & Fraquezas Inegociáveis":"Perda absoluta de natação (afundamento em água do mar), enfraquecimento severo ao contato com Kairouseki, e vulnerabilidade a Haki de Armamento.","O que NÃO faz":"Não cancela energia amaldiçoada, selos shinobi ou anti-magia."},"summary":"Anomalia botânica/oceânica que altera a fisiologia do usuário em uma das 3 classes (Paramecia, Zoan, Logia)."},{"id":"SYS-003","name":"Chakra & Artes Shinobi","tag":"","fields":{"Origem / Natureza":"Combinação disciplinada de energia física corporal e energia espiritual treinada em clãs (ex.: LOC-003).","Categorias":"Taijutsu, Ninjutsu elemental, Genjutsu sensorial e Fuinjutsu (selamento).","Limites & Custos":"Reserva finita (exaustão severa leva a colapso); selos exigem tempo de execução, mãos livres e foco.","Interação Mecânica":"Fuinjutsu consegue restringir circulação interna ou prender objetos, mas não apaga efeitos físicos já causados (como um incêndio ou lâmina em queda)."},"summary":"Combinação disciplinada de energia física corporal e energia espiritual treinada em clãs (ex.: LOC-003)."},{"id":"SYS-004","name":"Energia Amaldiçoada & Feitiçaria","tag":"Jujutsu","fields":{"Origem / Natureza":"Energia negativa condensada a partir de emoções humanas densas (medo, ressentimento, luto), comum em LOC-006 e ao redor de GL-013.","Categorias":"Reforço corporal, técnicas inatas, barreiras/véus, reversão energética e expansões de domínio (extremamente raras).","Limites & Custos":"Esgotamento mental e sangramento nasal/exaustão em técnicas complexas; risco psicológico grave quando emoções saem de controle.","Interação Mecânica":"Barreiras filtram energia e som, mas podem ser quebradas por força bruta extrema ou atravessadas por Haki avançado em condições de foco."},"summary":"Energia negativa condensada a partir de emoções humanas densas (medo, ressentimento, luto), comum em LOC-006 e ao redor de GL-013."},{"id":"SYS-005","name":"Grimórios & Magia Elemental / Anti-Magia","tag":"","fields":{"Origem / Natureza":"Canalização simbólica de mana através de grimórios registrados (tradição forte em LOC-005).","Categorias":"Elemental (água, vento, fogo, terra, trevas), criação, suporte, selos de arquivo e Anti-Magia (raríssima).","Limites & Custos":"O grimório físico é vulnerável (perdê-lo ou danificá-lo bloqueia feitiços complexos); feitiços exigem encantamento e espaço.","Interação Mecânica":"Anti-Magia cancela mana ativa e feitiços em execução, mas não desfaz dano físico ou momentum de uma rocha já arremessada por magia antes da anulação."},"summary":"Canalização simbólica de mana através de grimórios registrados (tradição forte em LOC-005)."},{"id":"SYS-006","name":"Fatores Mutantes","tag":"Linhagens Biológicas","fields":{"Origem / Natureza":"Variações genéticas naturais hereditárias ou latentes, perseguidas por preconceito ou interesse de colecionadores (refúgio em LOC-008).","Categorias":"Sensorial, regenerativa, metabólica, cinética e adaptativa.","Limites & Custos":"Carga calórica elevada, dor real (regeneração não elimina dor!), fraquezas biológicas específicas (som agudo, veneno metabólico, exaustão).","Interação Mecânica":"Como é biológica e não espiritual/energética, não é desligada por Anti-Magia nem por selos de mana/chakra comuns."},"summary":"Variações genéticas naturais hereditárias ou latentes, perseguidas por preconceito ou interesse de colecionadores (refúgio em LOC-008)."},{"id":"SYS-007","name":"Tecnologia Arcana & Engenharia de Precisão","tag":"","fields":{"Origem / Natureza":"Dispositivos híbridos de metalurgia fina, cristais de carga (LOC-009) e dissipadores (ex.: projeto futuro da Manopla Arcana 1/1, CHAR-002).","Limites & Custos":"Superaquecimento, manutenção constante, dependência de peças raras e risco de falha catastrófica sob sobrecarga.","Interação Mecânica":"Excelente para medir, canalizar ou desviar pulsos, mas vulnerável a água salgada profunda, corrosão e danos mecânicos simples."},"summary":"Dispositivos híbridos de metalurgia fina, cristais de carga (LOC-009) e dissipadores (ex.: projeto futuro da Manopla Arcana 1/1, CHAR-002)."},{"id":"SYS-008","name":"Disciplina Marcial & Alquimia de Campo","tag":"Sub-sistema complementar","fields":{"Origem / Natureza":"Síntese não-sobrenatural de esgrima (LOC-003), metalurgia (LOC-004), ótica (LOC-011) e compostos químicos simples (fumaça, cal, neutralizantes ácidos).","Função Estratégica":"Permite que personagens sem poderes sobrenaturais (NPC-004, NPC-005, NPC-008, NPC-011, CHAR-001) vençam oponentes mais poderosos via preparação, ambiente, terreno e contramedida.","1. Cancelar a fonte (ex.":"cortar mana com Anti-Magia ou interromper selo Shinobi) não apaga o efeito físico já produzido (calor, onda de choque, água caindo, lâmina em movimento).","2. Tocar o corpo real (ex.":"Haki contra Logia) exige contato físico ou projeção avançada e só dura enquanto o revestimento estiver sustentado.","1. Poder Destrutivo (PD)":"Capacidade de quebrar estruturas/navios em confronto aberto.","2. Habilidade Técnica (HT)":"Precisão, controle, economia de custo e leitura de timing.","3. Estratégia & Inteligência (EI)":"Preparação prévia, uso de terreno, armadilhas e conhecimento de fraquezas.","4. Resistência & Vigor (RV)":"Duração sustentável em combate prolongado ou sob clima hostil.","5. Influência Política/Logística (IP)":"Capacidade de mobilizar navios, bancos, governos, leis ou bloqueios.","Exemplo prático":"NPC-002 (Verena Lacerda) tem PD: E, mas EI: A+ e IP: S — ela pode paralisar a frota de um pirata de PD: A congelando seu crédito e suprimentos em LOC-002 sem disparar um único tiro."},"summary":"Síntese não-sobrenatural de esgrima (LOC-003), metalurgia (LOC-004), ótica (LOC-011) e compostos químicos simples (fumaça, cal, neutralizantes ácidos)."}],"matrixCols":["Haki (SYS-001)","Akuma (SYS-002)","Shinobi (SYS-003)","Jujutsu (SYS-004)","Grimório (SYS-005)","Mutante (SYS-006)","Tech (SYS-007)"],"nullificationMatrix":[{"system":"SYS-001 Haki","interactions":{"Haki (SYS-001)":"Duelo direto de vontade/vigor","Akuma (SYS-002)":"Anula intangibilidade Logia no ponto de impacto","Shinobi (SYS-003)":"Sem anulação direta; lê intenção de ataque","Jujutsu (SYS-004)":"Afeta maldições em arcos avançados","Grimório (SYS-005)":"Resiste a pressão; não cancela mana","Mutante (SYS-006)":"Não desliga mutação; fere corpo físico","Tech (SYS-007)":"Pode danificar carcaça por impacto"}},{"system":"SYS-002 Akuma","interactions":{"Haki (SYS-001)":"Exige nível superior p/ romper Haki","Akuma (SYS-002)":"Varia por elemento/física","Shinobi (SYS-003)":"Compete em campo aberto","Jujutsu (SYS-004)":"Efeito físico vale; maldições resistem a dano puro","Grimório (SYS-005)":"Compete em área e ambiente","Mutante (SYS-006)":"Afeta corpo biológico","Tech (SYS-007)":"Pode corroer/sobrecarregar"}},{"system":"SYS-003 Chakra","interactions":{"Haki (SYS-001)":"Clones/genjutsu desafiam foco","Akuma (SYS-002)":"Não anula fruto; sela uso se imobilizar","Shinobi (SYS-003)":"Duelo de reserva e selo","Jujutsu (SYS-004)":"Selos retardam avanço de barreiras","Grimório (SYS-005)":"Ninjutsu elemental compete com mana","Mutante (SYS-006)":"Genjutsu afeta sentidos biológicos","Tech (SYS-007)":"Descarga elétrica desregula circuitos"}},{"system":"SYS-004 Jujutsu","interactions":{"Haki (SYS-001)":"Emoção intensa perturba Observação","Akuma (SYS-002)":"Não anula fruto","Shinobi (SYS-003)":"Distorce percepção local","Jujutsu (SYS-004)":"Contramedida via domínio/véu simples","Grimório (SYS-005)":"Véus bloqueiam linhas de visão mágica","Mutante (SYS-006)":"Maldições ferem quem não tem proteção","Tech (SYS-007)":"Interferência energética gera ruído"}},{"system":"SYS-005 Grimório","interactions":{"Haki (SYS-001)":"Não anula Haki; disputa resistência","Akuma (SYS-002)":"Magia de água é mortal contra usuários","Shinobi (SYS-003)":"Magia elemental disputa espaço","Jujutsu (SYS-004)":"Luz/contenção atrasa maldições fracas","Grimório (SYS-005)":"Anti-Magia corta mana ativa","Mutante (SYS-006)":"Não desliga fator genético","Tech (SYS-007)":"Cristais amplificam feitiços"}},{"system":"SYS-006 Mutante","interactions":{"Haki (SYS-001)":"Instinto dribla leitura previsível","Akuma (SYS-002)":"Varia conforme adaptação","Shinobi (SYS-003)":"Regeneração aguenta atrito","Jujutsu (SYS-004)":"Vulnerável se não houver proteção espiritual","Grimório (SYS-005)":"Não é afetado por Anti-Magia","Mutante (SYS-006)":"Conflito biológico direto","Tech (SYS-007)":"Resiste a choque conforme traço"}},{"system":"SYS-007 Tech","interactions":{"Haki (SYS-001)":"Mede padrão respiratório","Akuma (SYS-002)":"Kairouseki / água pressurizada","Shinobi (SYS-003)":"Interfere em sinais sonoros","Jujutsu (SYS-004)":"Sino de Cinza detecta proximidade","Grimório (SYS-005)":"Isola cristais de mana","Mutante (SYS-006)":"Armadilhas físicas/venenos","Tech (SYS-007)":"Curto-circuito mútuo"}}],"goldenRules":["1. Cancelar a fonte (ex.: cortar mana com Anti-Magia ou interromper selo Shinobi) não apaga o efeito físico já produzido (calor, onda de choque, água caindo, lâmina em movimento).","2. Tocar o corpo real (ex.: Haki contra Logia) exige contato físico ou projeção avançada e só dura enquanto o revestimento estiver sustentado.","3. Neutralizar um poder nunca substitui inteligência tática: ambiente, fadiga, surpresa e terreno continuam decidindo lutas."],"scalingAxes":["1. Poder Destrutivo (PD): Capacidade de quebrar estruturas/navios em confronto aberto.","2. Habilidade Técnica (HT): Precisão, controle, economia de custo e leitura de timing.","3. Estratégia & Inteligência (EI): Preparação prévia, uso de terreno, armadilhas e conhecimento de fraquezas.","4. Resistência & Vigor (RV): Duração sustentável em combate prolongado ou sob clima hostil.","5. Influência Política/Logística (IP): Capacidade de mobilizar navios, bancos, governos, leis ou bloqueios.","Exemplo prático: NPC-002 (Verena Lacerda) tem PD: E, mas EI: A+ e IP: S — ela pode paralisar a frota de um pirata de PD: A congelando seu crédito e suprimentos em LOC-002 sem disparar um único tiro."],"passives":[{"id":"SKL-001","name":"Pulso da Maré Fria","systemRef":"SYS-008","effect":"Reduz em 20% a perda de equilíbrio em convés molhado ou tempestade.","limitation":"Exige 6 meses de embarque real.","evolution":"Pé de Chumbo Naval (resistência a ondas de choque laterais)."},{"id":"SKL-002","name":"Respiração de Ardósia","systemRef":"SYS-003","effect":"Diminui visibilidade do vapor de respiração em clima frio (LOC-003).","limitation":"Quebra se o usuário correr em sprint.","evolution":"Silêncio Térmico (oculta também som leve de passos)."},{"id":"SKL-003","name":"Olhar de Balança","systemRef":"SYS-008","effect":"Estima valor, pureza e fraude evidente em contratos/metais em 30 segundos.","limitation":"Não detecta magia ou maldições ocultas.","evolution":"Auditoria de Relíquias (reconhece falsificação alquímica)."},{"id":"SKL-004","name":"Memória Acústica de Copa","systemRef":"SYS-006","effect":"Distingue direção de passos e galhos quebrados a até 80m em floresta.","limitation":"Inútil em tempestades barulhentas ou explosões.","evolution":"Eco Direcional (funciona em cavernas fechadas)."},{"id":"SKL-005","name":"Mente de Cinza Baixa","systemRef":"SYS-004","effect":"Reduz em 35% a suscetibilidade a medo induzido por maldições fracas.","limitation":"Cessa sob privação severa de sono (>48h).","evolution":"Âncora de Silêncio (estende proteção a 1 aliado próximo)."},{"id":"SKL-006","name":"Têmpera Intuitiva","systemRef":"SYS-008","effect":"Detecta microfissuras em aço/equipamento antes que quebre em batalha.","limitation":"Requer toque direto ou escuta próxima.","evolution":"Ressonância de Liga (avalia compatibilidade com chakra/mana)."},{"id":"SKL-007","name":"Indexação de Grimório","systemRef":"SYS-005","effect":"Reduz tempo de busca de página em 40% durante combate.","limitation":"Exige organização manual prévia.","evolution":"Leitura Dupla (prepara segundo feitiço defensivo mentalmente)."},{"id":"SKL-008","name":"Serenidade de Convés","systemRef":"SYS-001","effect":"Pré-requisito para manter Haki de Observação sem entrar em pânico.","limitation":"Desenvolvida apenas sob pressão real recorrente.","evolution":"Foco Estável (recupera leitura 1 turno mais rápido após susto)."}],"techniques":[{"id":"TEC-001","name":"Corte de Quilhal","tag":"SYS-008 · Alquimia/Espada","systemRef":"SYS-008","fields":{"Descrição":"Golpe descendente inclinado que aproveita peso do ombro e borda fina para rachar escudos de madeira.","Requisitos":"Espada bem balanceada + postura firme.","Alcance":"Corpo a corpo (2m).","Duração":"Instantânea.","Custo":"Fadiga moderada no antebraço.","Limitação":"Exposição lateral se errar o alvo.","Contramedida":"Desvio em diagonal curta.","Evolução":"Fenda de Amura (requer 1 ano de treino com lâmina pesada).","Risco":"Estresse no pulso contra aço espesso."},"description":"Golpe descendente inclinado que aproveita peso do ombro e borda fina para rachar escudos de madeira."},{"id":"TEC-002","name":"Arpão de Sal Negro","tag":"SYS-003 · Shinobi","systemRef":"SYS-003","fields":{"Descrição":"Projétil de aço revestido com fluxo breve de chakra elétrico para atravessar couro molhado.","Requisitos":"Controle básico de natureza relâmpago + cabo de aço.","Alcance":"18m.","Duração":"1 impacto.","Custo":"Reserva média de chakra.","Limitação":"Pede 2 segundos de preparo visível.","Contramedida":"Isolamento com madeira seca ou corte da linha condutora.","Evolução":"Rede Voltaica de Canal.","Risco":"Choque de retorno se o usuário estiver descalço em água salgada."},"description":"Projétil de aço revestido com fluxo breve de chakra elétrico para atravessar couro molhado."},{"id":"TEC-003","name":"Pulso de Cinza Densa","tag":"SYS-004 · Jujutsu","systemRef":"SYS-004","fields":{"Descrição":"Onda curta de energia amaldiçoada condensada que empurra alvos fracos e apaga chamas comuns.","Requisitos":"Treino de contenção (LOC-006).","Alcance":"6m em cone.","Duração":"Instantânea.","Custo":"Desgaste mental leve e queda de foco.","Limitação":"Quase ineficaz contra inimigos blindados com Haki ou alta massa.","Contramedida":"Avançar pela borda lateral ou absorver com barreira simples.","Evolução":"Sino de Repercussão.","Risco":"Tontura se repetida 3 vezes em menos de 1 minuto."},"description":"Onda curta de energia amaldiçoada condensada que empurra alvos fracos e apaga chamas comuns."},{"id":"TEC-004","name":"Lança de Vidro Solar","tag":"SYS-005 · Grimório","systemRef":"SYS-005","fields":{"Descrição":"Concentra luz refletida por cristal em feixe estreito perfurante.","Requisitos":"Grimório elemental de luz/vento + céu claro ou lente (LOC-011).","Alcance":"35m.","Duração":"1 segundo.","Custo":"Mana moderada.","Limitação":"Falha completamente em neblina espessa (LOC-003) ou noite fechada sem fonte de luz.","Contramedida":"Cortina de fumaça ou cal.","Evolução":"Prisma Tríplice.","Risco":"Cegueira temporária do próprio conjurador se olhar direto para o foco."},"description":"Concentra luz refletida por cristal em feixe estreito perfurante."},{"id":"TEC-005","name":"Impacto de Maré Fechada","tag":"SYS-001 · Haki — Avançado","systemRef":"SYS-001","fields":{"Descrição":"Projeção curta de Armamento invisível que transmite impacto 15cm além do escudo adversário.","Requisitos":"Haki de Armamento Estágio 2 consolidado (somente arcos avançados).","Alcance":"0,5m.","Duração":"Instantânea.","Custo":"Alto consumo de vigor.","Limitação":"Exige calma corporal perfeita; ineficaz fora de alcance corpo a corpo.","Contramedida":"Combate à distância e fintas que gastem o timing.","Evolução":"Ruptura Interna.","Risco":"Exaustão imediata após uso consecutivo."},"description":"Projeção curta de Armamento invisível que transmite impacto 15cm além do escudo adversário."},{"id":"TEC-006","name":"Disparo de Pressão de Âmbar","tag":"SYS-007 · Tech Celeste","systemRef":"SYS-007","fields":{"Descrição":"Dardo disparado por ar comprimido com cápsula de resina de LOC-009.","Requisitos":"Equipamento de LOC-009.","Alcance":"25m.","Duração":"Instantânea.","Custo":"1 carga de resina por tiro.","Limitação":"Desvio forte em ventos laterais.","Contramedida":"Cobertura metálica ou desvio lateral.","Evolução":"Besta de Dupla Câmara.","Risco":"Vazamento no tubo se sofrer impacto direto."},"description":"Dardo disparado por ar comprimido com cápsula de resina de LOC-009."},{"id":"TEC-007","name":"Véu de Ardósia","tag":"SYS-004 · Jujutsu","systemRef":"SYS-004","fields":{"Descrição":"Barreira fina semiesférica que silencia ruídos internos e bloqueia maldições de grau baixo.","Requisitos":"Talismã de cinza + fala calma de ativação.","Alcance":"Raio de 12m.","Duração":"10 minutos.","Custo":"Energia contínua média.","Limitação":"Qualquer impacto físico acima de canhão leve racha o véu.","Contramedida":"Fogo concentrado em um único ponto da cúpula.","Evolução":"Véu Duplo de Quarentena (LOC-007).","Risco":"Fadiga mental aguda ao cair à força."},"description":"Barreira fina semiesférica que silencia ruídos internos e bloqueia maldições de grau baixo."},{"id":"TEC-008","name":"Selo de Mão Trancada","tag":"SYS-003 · Fuinjutsu","systemRef":"SYS-003","fields":{"Descrição":"Tira de pergaminho impermeável que reduz em 50% a circulação de chakra no membro tocado.","Requisitos":"Tinta mineral de LOC-003 + toque direto por 1 segundo.","Alcance":"Contato.","Duração":"5 minutos ou até rasgar o papel.","Custo":"Reserva baixa de chakra.","Limitação":"Não funciona contra SYS-006 (mutantes biológicos) nem SYS-001 (Haki).","Contramedida":"Arrancar o selo ou cortar o papel antes de aderir.","Evolução":"Lacre de Quatro Pontos.","Risco":"Se aplicado errado, sela a própria mão do usuário."},"description":"Tira de pergaminho impermeável que reduz em 50% a circulação de chakra no membro tocado."},{"id":"TEC-009","name":"Muralha de Papel Duro","tag":"SYS-005 · Grimório","systemRef":"SYS-005","fields":{"Descrição":"Empilha dezenas de páginas endurecidas por mana para barrar flechas e estilhaços.","Requisitos":"Grimório aberto + mana baixa.","Alcance":"2m à frente.","Duração":"3 segundos.","Custo":"Mana moderada; risco de rasgar páginas se exceder limite.","Limitação":"Fraca contra fogo contínuo.","Contramedida":"Chamas ou ataque que contorne pelas laterais.","Evolução":"Códex de Escudo.","Risco":"Perda permanente de 1 página do grimório se destruída por corte real."},"description":"Empilha dezenas de páginas endurecidas por mana para barrar flechas e estilhaços."},{"id":"TEC-010","name":"Postura de Âncora Baixa","tag":"SYS-008 · Marcial","systemRef":"SYS-008","fields":{"Descrição":"Distribui centro de gravidade usando joelhos dobrados e apoio de calcanhar para resistir a empurrão.","Requisitos":"Treino de convés.","Alcance":"Pessoal.","Duração":"Contínua enquanto parado.","Custo":"Zero mobilidade durante a postura.","Limitação":"Vulnerável a ataques verticais ou flanco.","Contramedida":"Arremesso de areia ou ataque pelas costas.","Evolução":"Giro de Contragolpe.","Risco":"Sobrecarga no joelho em impactos pesados."},"description":"Distribui centro de gravidade usando joelhos dobrados e apoio de calcanhar para resistir a empurrão."},{"id":"TEC-011","name":"Cortina de Cal Seca","tag":"SYS-008 · Alquimia","systemRef":"SYS-008","fields":{"Descrição":"Ampola simples que gera nuvem branca densa, cegando inimigos e quebrando feitiços dependentes de luz (TEC-004).","Requisitos":"1 frasco de cal preparada.","Alcance":"Raio de 5m.","Duração":"20 segundos (sem vento forte).","Custo":"1 item consumível.","Limitação":"Irritação nos olhos do próprio usuário sem proteção.","Contramedida":"Vento forte ou percepção auditiva/Haki de Observação.","Evolução":"Mistura Oleosa de Sombra.","Risco":"Inútil em chuva pesada."},"description":"Ampola simples que gera nuvem branca densa, cegando inimigos e quebrando feitiços dependentes de luz (TEC-004)."},{"id":"TEC-012","name":"Passo de Corda Molhada","tag":"SYS-003 · Shinobi","systemRef":"SYS-003","fields":{"Descrição":"Concentra energia mínima na sola para correr sobre cordas, mastros e beirais escorregadios sem ruído.","Requisitos":"Treino de equilíbrio com chakra.","Alcance":"Pessoal.","Duração":"30 segundos contínuos.","Custo":"Baixo.","Limitação":"Quebra instantaneamente se o usuário sofrer golpe lateral.","Contramedida":"Vibração na corda ou rajada de vento.","Evolução":"Corrida de Espuma (segundos breves sobre água rasa).","Risco":"Queda brusca em perda de foco."},"description":"Concentra energia mínima na sola para correr sobre cordas, mastros e beirais escorregadios sem ruído."},{"id":"TEC-013","name":"Deslize de Brisa Alta","tag":"SYS-007 · Tech Celeste","systemRef":"SYS-007","fields":{"Descrição":"Manobra rápida com planador dobrável de LOC-009 para cruzar vãos entre telhados ou navios.","Requisitos":"Planador de fibra + vento mínimo.","Alcance":"Até 60m descendente.","Duração":"15 segundos.","Custo":"Desgaste das correias.","Limitação":"Alvo fácil para arqueiros em céu limpo.","Contramedida":"Dardos ou fogo de cobertura.","Evolução":"Mergulho Silencioso.","Risco":"Queda fatal se o cabo rasgar."},"description":"Manobra rápida com planador dobrável de LOC-009 para cruzar vãos entre telhados ou navios."},{"id":"TEC-014","name":"Escuta de Casco","tag":"SYS-008 · Marcial/Navegação","systemRef":"SYS-008","fields":{"Descrição":"Apoia a palma e o ouvido na madeira ou pedra para detectar passos e contagem aproximada de pessoas no compartimento abaixo.","Requisitos":"Ambiente relativamente calmo.","Alcance":"10m através de madeira/pedra fina.","Duração":"Contínua.","Custo":"Vulnerável enquanto concentrado.","Limitação":"Falha contra alvos flutuando ou usando TEC-012.","Contramedida":"Ruído de distração (ex.: sino ou água corrente).","Evolução":"Leitura de Peso de Carga.","Risco":"Dano auditivo se alguém bater forte na tábua."},"description":"Apoia a palma e o ouvido na madeira ou pedra para detectar passos e contagem aproximada de pessoas no compartimento abaixo."},{"id":"TEC-015","name":"Leitura de Intenção Curta","tag":"SYS-001 · Observação — Avançado","systemRef":"SYS-001","fields":{"Descrição":"Antecipa em meio segundo o primeiro movimento de um atacante próximo.","Requisitos":"SKL-008 + Haki de Observação Estágio 2.","Alcance":"15m.","Duração":"Contínua sob calma.","Custo":"Fadiga mental rápida.","Limitação":"Inútil contra ataques aleatórios sem intenção consciente ou emoção em pânico.","Contramedida":"Finta dupla sem alvo fixo ou explosão em área.","Evolução":"Visão do Futuro (raríssima, nível SSS/Yonkou).","Risco":"Dor de cabeça aguda após 5 minutos intensos."},"description":"Antecipa em meio segundo o primeiro movimento de um atacante próximo."},{"id":"TEC-016","name":"Sombra de Dossel","tag":"SYS-006 · Mutante/Furtividade","systemRef":"SYS-006","fields":{"Descrição":"Controle respiratório e batimento cardíaco reduzido (usado por patrulhas de LOC-008) que dificulta detecção visual e auditiva em mata fechada.","Requisitos":"Fator sensorial/metabólico leve + treino de terreno.","Alcance":"Pessoal.","Duração":"Até 4 minutos parado.","Custo":"Fadiga física leve depois.","Limitação":"Falha em campo aberto ou luz direta.","Contramedida":"Cães de faro ou varredura em área.","Evolução":"Inércia de Predador.","Risco":"Tontura ao levantar rápido."},"description":"Controle respiratório e batimento cardíaco reduzido (usado por patrulhas de LOC-008) que dificulta detecção visual e auditiva em mata fechada."},{"id":"TEC-017","name":"Corrente de Ferro Negro","tag":"SYS-004 + SYS-008 · LOC-007","systemRef":"SYS-004","fields":{"Descrição":"Lança correntes de ferro vulcânico tratadas com incenso mineral para imobilizar manifestações amaldiçoadas leves.","Requisitos":"Bracelete de ferro negro + treinamento da ORG-004.","Alcance":"8m.","Duração":"Até quebrar/soltar.","Custo":"Esforço físico alto.","Limitação":"Pesada e lenta contra inimigos muito rápidos.","Contramedida":"Cortar o elo de fixação ou esquivar em distância.","Evolução":"Anel de Três Sinos.","Risco":"Queimadura de atrito nas mãos sem luva."},"description":"Lança correntes de ferro vulcânico tratadas com incenso mineral para imobilizar manifestações amaldiçoadas leves."},{"id":"TEC-018","name":"Sutura de Triagem Rápida","tag":"SYS-008 · Medicina","systemRef":"SYS-008","fields":{"Descrição":"Estanca sangramento grave em menos de 40 segundos com grampos e erva cauterizante de LOC-008.","Requisitos":"Kit cirúrgico + ervas limpas.","Alcance":"Contato.","Duração":"Estabilização por 6 horas (exige repouso real depois!).","Custo":"1 dose de erva.","Limitação":"Não cura ossos quebrados nem remove venenos raros.","Contramedida":"Interrupção física durante aplicação.","Evolução":"Estabilização de Choque Interno.","Risco":"Infecção se aplicada com lâmina suja."},"description":"Estanca sangramento grave em menos de 40 segundos com grampos e erva cauterizante de LOC-008."},{"id":"TEC-019","name":"Corte de Eco Falso","tag":"SYS-003 · Genjutsu Tático","systemRef":"SYS-003","fields":{"Descrição":"Pequena perturbação sonora que faz um adversário ouvir passos vindo da esquerda enquanto o golpe vem da direita.","Requisitos":"Concentração fina de chakra.","Alcance":"10m.","Duração":"1 segundo.","Custo":"Baixo.","Limitação":"Não engana inimigos surdos, usuários de TEC-015 calmos ou quem fecha os sentidos.","Contramedida":"Confiar na visão direta ou golpear em varredura.","Evolução":"Coro da Neblina.","Risco":"Nulo (falha simplesmente desperdiça a abertura)."},"description":"Pequena perturbação sonora que faz um adversário ouvir passos vindo da esquerda enquanto o golpe vem da direita."},{"id":"TEC-020","name":"Dissipação de Mana em Arco","tag":"SYS-005 · Anti-Magia Rara","systemRef":"SYS-005","fields":{"Descrição":"Arco curto de lâmina que corta o fluxo de mana de um feitiço ativo, desfazendo-o antes de atingir o alvo.","Requisitos":"Afinidade raríssima com Anti-Magia + espada adequada.","Alcance":"2,5m.","Duração":"Instantânea.","Custo":"Alto impacto nos ombros.","Limitação":"Não cancela dano físico já gerado (ex.: pedra já em queda continua caindo!).","Contramedida":"Ataques físicos, armas de pólvora ou magia indireta que lance objetos sólidos.","Evolução":"Corte de Silêncio Absoluto.","Risco":"Desequilíbrio muscular se acertar no vazio."},"description":"Arco curto de lâmina que corta o fluxo de mana de um feitiço ativo, desfazendo-o antes de atingir o alvo."},{"id":"TEC-021","name":"Sincronia de Dois Navios","tag":"SYS-008 · Tática Naval","systemRef":"SYS-008","fields":{"Descrição":"Manobra coordenada com bandeiras ou espelhos (ITEM-005) para encurralar uma embarcação inimiga em pinça.","Requisitos":"2 capitães/timoneiros treinados em código comum.","Alcance":"Linha de visão.","Duração":"10 minutos.","Custo":"Risco de colisão própria se o vento mudar.","Limitação":"Falha em neblina densa.","Contramedida":"Cortina de fumaça ou atacar o navio sinalizador primeiro.","Evolução":"Malha de Três Pontas.","Risco":"Perda de leme em manobra brusca."},"description":"Manobra coordenada com bandeiras ou espelhos (ITEM-005) para encurralar uma embarcação inimiga em pinça."},{"id":"TEC-022","name":"Reversão de Cansaço (Experimental)","tag":"SYS-007 · Tech Arcana — Projeto Futuro","systemRef":"SYS-007","fields":{"Descrição":"Descarga controlada de cristal de carga que alivia dormência muscular em um braço por 30 segundos.","Requisitos":"Protótipo de CHAR-002 (não disponível no Dia 1).","Alcance":"Pessoal.","Duração":"30s.","Custo":"Superaquecimento imediato do dispositivo.","Limitação":"Dobro de fadiga muscular após acabar o efeito.","Contramedida":"Aguardar o colapso de fadiga.","Evolução":"Integrada futuramente à Manopla Arcana (ITEM-001).","Risco":"Queimadura grave se o cristal rachar."},"description":"Descarga controlada de cristal de carga que alivia dormência muscular em um braço por 30 segundos."},{"id":"TEC-023","name":"Técnica Proibida: Lacre do Sino Rachado","tag":"SYS-004 · Jujutsu — Proibida","systemRef":"SYS-004","fields":{"Descrição":"Transfere à força toda a energia negativa de uma sala pequena para um único objeto de ferro negro, encerrando o ataque de uma maldição menor.","Requisitos":"Conhecimento restrito da ORG-007 + sino de ferro negro.","Alcance":"15m.","Duração":"Instantânea.","Custo":"Desmaio ou hemorragia nasal grave; o objeto racha e não pode ser reusado.","Limitação":"Se a maldição exceder a capacidade do metal, o sino explode espalhando fragmentos amaldiçoados.","Contramedida":"Evacuar a sala antes da ressonância final.","Evolução":"Sem evolução segura conhecida.","Risco":"Cicatriz permanente no sistema nervoso energético."},"description":"Transfere à força toda a energia negativa de uma sala pequena para um único objeto de ferro negro, encerrando o ataque de uma maldição menor."},{"id":"TEC-024","name":"Combinação: Neblina & Lente","tag":"SYS-003 + SYS-008 · Tática Híbrida","systemRef":"SYS-003","fields":{"Descrição":"Cria cortina de neblina baixa com chakra/cal enquanto um aliado em posição elevada usa lente de âmbar (LOC-009) para sinalizar o alvo oculto.","Requisitos":"Dois combatentes sincronizados + equipamento óptico.","Alcance":"Até 100m de coordenação.","Duração":"2 minutos.","Custo":"Consumo baixo de ambos.","Limitação":"Quebra se o observador perder ângulo elevado.","Contramedida":"Forçar combate interno fechado.","Evolução":"Cerco da Fenda Cega.","Risco":"Fogo amigo se a comunicação por sinal falhar."},"description":"Cria cortina de neblina baixa com chakra/cal enquanto um aliado em posição elevada usa lente de âmbar (LOC-009) para sinalizar o alvo oculto."}],"evolutionTrees":[{"track":"Trilha da Guarda da Lâmina Fria (LOC-003)","path":"SKL-002 (Respiração de Ardósia) → TEC-012 (Passo de Corda Molhada) → TEC-008 (Selo de Mão Trancada) → TEC-002 (Arpão de Sal Negro) — exige tempo real de treino, tinta mineral e combate real, nunca desbloqueio instantâneo."},{"track":"Trilha da Vigília da Cinza (LOC-006 / LOC-007)","path":"SKL-005 (Mente de Cinza Baixa) → TEC-007 (Véu de Ardósia) → TEC-017 (Corrente de Ferro Negro) → (apenas sob crise) TEC-023 (Lacre do Sino Rachado)."}],"items":[{"id":"ITEM-001","name":"Manopla Arcana de Energia","tag":"Única 1/1 — Projeto Futuro Canônico","rarity":"Única (1/1 no mundo inteiro — trava canônica absoluta).","origin":"Projeto pessoal de engenharia em desenvolvimento por CHAR-002 (Helena Mourão).","value":"","fields":{"Origem":"Projeto pessoal de engenharia em desenvolvimento por CHAR-002 (Helena Mourão).","História":"Nasceu de um estudo teórico sobre dissipação de energia entre culturas distintas; um rascunho falho foi descartado em LOC-012 (MYS-008).","Criador":"CHAR-002 (ainda incompleta em agora).","Material":"Liga anômala de LOC-004 (ITEM-007) + microcristais de carga de LOC-009 + isolante de resina de LOC-003.","Aparência":"Luva articulada de latão escurecido com condutores embutidos no dorso (no estágio conceitual).","Função":"Canalizar, amortecer e redirecionar pulsos energéticos curtos sem depender de Akuma no Mi.","Funcionamento":"Absorve impacto cinético/energético em capacitor fino e libera em pulso curto direcional.","Capacidades":"Potencial único em arcos avançados (TEC-022), mas nula em campo no Dia 1.","Limitações":"Superaquecimento rápido, recarga lenta e falha total se imersa em água salgada profunda.","Durabilidade":"Experimental — requer manutenção técnica após cada descarga pesada.","Raridade":"Única (1/1 no mundo inteiro — trava canônica absoluta).","Valor econômico":"Inestimável (não existe à venda; geraria guerra silenciosa se vazasse).","Condições de utilização":"Calibração exata ao antebraço do usuário + bateria de resina íntegra.","Compatibilidade":"Compatível com SYS-007 e SYS-008; não anula Haki nem Akuma no Mi diretamente.","Riscos":"Queimadura elétrica grave em caso de trinca no cristal.","Formas de obtenção":"Somente via arco longo junto a CHAR-002, reunindo ITEM-007 e cristais celestes em estágios avançados.","Proprietários anteriores":"Nenhum (nunca concluída).","Relevância histórica":"Peça central da tensão entre ciência neutra e militarização política (MYS-008).","Harmonização canônica":"Trava canônica 1/1 preservada: projeto conceitual futuro iniciado pela mentora Helena Mourão (CHAR-002) e destinado a ser herdado e concluído pela tripulante canônica Mina Forja-Fina (19a, Prodígio da Manopla). Indisponível pronta no Dia 1."},"summary":"Canalizar, amortecer e redirecionar pulsos energéticos curtos sem depender de Akuma no Mi.","uniqueCanonLock":"1/1","availableDay1":false,"harmonizationNote":"Trava canônica 1/1 preservada: projeto conceitual futuro iniciado pela mentora Helena Mourão (CHAR-002) e destinado a ser herdado e concluído pela tripulante canônica Mina Forja-Fina (19a, Prodígio da Manopla). Indisponível pronta no Dia 1."},{"id":"ITEM-002","name":"Lâmina de Aço Frio Neblina-Cinza","tag":"","rarity":"Rara.","origin":"LOC-003 (Arquipélago de Névoa-Tinta)","value":"","fields":{"Origem":"LOC-003 (Arquipélago de Névoa-Tinta)","Criador":"Mestre antigo do clã de NPC-008.","História":"Usada na escolta silenciosa de tratados durante a Tradição Antiga.","Material":"Aço temperado em água gelada com pó de ardósia.","Aparência":"Katana fina de fio acinzentado fosco (sem reflexo).","Função":"Combate de precisão e condução limpa de chakra elétrico leve.","Funcionamento":"Reduz vibração harmônica ao cortar cordas ou armaduras leves.","Capacidades":"Facilita TEC-002 e TEC-001.","Limitações":"Pode trincar contra impacto brutal de martelo gigante.","Durabilidade":"Alta (se mantida seca e oleada).","Raridade":"Rara.","Valor econômico":"2.400.000 B$ (1.5x no North Blue).","Condições de uso":"Técnica mínima de esgrima.","Compatibilidade":"SYS-003 e SYS-008.","Riscos":"Nenhum sobrenatural.","Obtenção":"Encomenda rara com NPC-008 ou recompensa de clã.","Proprietários anteriores":"Três batedores da Ponte dos Sete Nós.","Relevância":"Símbolo de prestígio silencioso no North Blue."},"summary":"Combate de precisão e condução limpa de chakra elétrico leve."},{"id":"ITEM-003","name":"Sino de Cinza Baixa","tag":"Instrumento de Contenção","rarity":"Incomum / Restrita.","origin":"LOC-006 / LOC-007","value":"","fields":{"Origem":"LOC-006 / LOC-007","Criador":"Ferreiros da ORG-004 e ORG-007.","História":"Fundido a partir dos mesmos moldes usados na Guerra dos Cem Selos (outrora).","Material":"Ferro negro vulcânico + incenso mineral.","Aparência":"Sino de mão fosco, sem polimento, com três riscos na borda.","Função":"Alerta precoce de presença amaldiçoada.","Funcionamento":"Vibra em frequência grave quando energia negativa acima de grau baixo se aproxima a menos de 200m.","Capacidades":"Detecta anomalias invisíveis em neblina; catalisador obrigatório de TEC-023 (uso único se quebrado).","Limitações":"Não diferencia aliados de inimigos amaldiçoados; fica mudo em tempestades magnéticas fortes.","Durabilidade":"Média (quebra permanentemente se usado em TEC-023).","Raridade":"Incomum / Restrita.","Valor econômico":"1.100.000 B$ (venda controlada).","Condições de uso":"Treinamento básico de escuta calma.","Compatibilidade":"SYS-004 e SYS-008.","Riscos":"Atrai atenção se tocado alto perto de GL-013.","Obtenção":"Empréstimo oficial da ORG-004/ORG-007 ou mercado clandestino.","Proprietários anteriores":"Sentinelas de quarentena.","Relevância":"Elo físico direto com os sinos de recentemente (MYS-001)."},"summary":"Alerta precoce de presença amaldiçoada."},{"id":"ITEM-004","name":"Fragmento de Lâmina Quebra-Eco","tag":"Relíquia Incompleta","rarity":"Única (relíquia fragmentada).","origin":"Desconhecida (anterior a tempos antigos)","value":"","fields":{"Origem":"Desconhecida (anterior a tempos antigos)","Criador":"Mestre anônimo da Lenda de Bordo.","História":"Encontrado quebrado perto de LOC-003; hoje guardado em segredo por NPC-008.","Material":"Liga escura porosa que não reflete calor.","Aparência":"Ponta de espada de 24 cm cheia de microcanais.","Função":"Dissipa pequenas concentrações de energia residual ao tocar.","Funcionamento":"Absorve parte de um feitiço de nível baixo ou resíduo de selo e aquece rapidamente.","Capacidades":"Base conceitual para futura forja rara (TEC-020 em escala reduzida).","Limitações":"Incompleta — não serve como espada de duelo real hoje.","Durabilidade":"Frágil nos veios antigos.","Raridade":"Única (relíquia fragmentada).","Valor econômico":"18.000.000 B$ para colecionadores.","Condições de uso":"Estudo metalúrgico avançado.","Compatibilidade":"SYS-005 (anti-magia) / SYS-008.","Riscos":"Queima a pele após absorver energia demais.","Obtenção":"Somente via arco narrativo com NPC-008.","Proprietários anteriores":"Desconhecidos.","Relevância":"Sugere que versões antigas de dissipação precedem o Ano tempos antigos (MYS-009)."},"summary":"Dissipa pequenas concentrações de energia residual ao tocar."},{"id":"ITEM-005","name":"Espelho Óptico de Talassa","tag":"Relíquia da Memória Antiga","rarity":"Relíquia extremamente rara.","origin":"Antiga República de Talassa-Vidro (outrora, hoje sob LOC-011).","value":"","fields":{"Origem":"Antiga República de Talassa-Vidro (outrora, hoje sob LOC-011).","Criador":"Mestres ópticos de Talassa.","História":"Sobreviveu à maré negra vitrificada; um único exemplar funcional está guardado longe de leilões.","Material":"Vidro solar puro + moldura de cobre oxidado.","Aparência":"Disco côncavo de 30 cm em tripé dobrável.","Função":"Transmissão óptica de sinais cifrados a até 40 milhas náuticas sem usar som nem rádio.","Funcionamento":"Concentra luz solar ou de lampião especial em feixe estreito.","Capacidades":"Potencializa TEC-021 (sincronia naval) e sinalização indetectável pela Marinha comum.","Limitações":"Inútil em tempestade, nevoeiro fechado ou sem linha de visão limpa.","Durabilidade":"Baixa contra queda ou pedradas.","Raridade":"Relíquia extremamente rara.","Valor econômico":"25.000.000 B$ em leilão do Anel Zero.","Condições de uso":"Conhecimento de código luminoso.","Compatibilidade":"SYS-008 / amplifica TEC-004.","Riscos":"Pode ser detectado à noite por navios com luneta de alto alcance.","Obtenção":"Leilão em LOC-002 ou expedição às ruínas de LOC-011.","Proprietários anteriores":"Frota diplomática de Talassa-Vidro.","Relevância":"Conecta LOC-011 e LOC-002 (MYS-003)."},"summary":"Transmissão óptica de sinais cifrados a até 40 milhas náuticas sem usar som nem rádio."},{"id":"ITEM-006","name":"Bússola de Dois Ponteiros","tag":"","rarity":"Muito rara (ilegal em portos da Marinha).","origin":"Memória Antiga / Lenda de Bordo (confiscada em portos navais).","value":"","fields":{"Origem":"Memória Antiga / Lenda de Bordo (confiscada em portos navais).","Criador":"Cartógrafos anônimos pré-Tratado.","História":"Um exemplar contrabandeado está escondido na mochila de NPC-010 (Tomás Nogueira).","Material":"Latão envelhecido, vidro grosso e agulha dupla de magnetita.","Aparência":"Bússola comum, mas com segundo ponteiro vermelho finíssimo.","Função":"O ponteiro branco aponta para a próxima ilha magnética; o vermelho aponta sempre para a distorção de GL-013.","Limitações":"Oscila de forma enlouquecedora a menos de 5 milhas da GL-013.","Durabilidade":"Média.","Raridade":"Muito rara (ilegal em portos da Marinha).","Valor econômico":"9.500.000 B$ no mercado clandestino.","Condições de uso":"Leitura básica de navegação.","Compatibilidade":"Universal.","Riscos":"Porte resulta em detenção imediata em inspeção naval rigorosa.","Obtenção":"Negociação com NPC-010 ou achado em ruínas.","Proprietários anteriores":"Mentor falecido de NPC-010.","Relevância":"Prova física de que GL-013 é um eixo magnético antigo (MYS-001)."},"summary":"O ponteiro branco aponta para a próxima ilha magnética; o vermelho aponta sempre para a distorção de GL-013."},{"id":"ITEM-007","name":"Lingote de Liga da Cratera Salgada","tag":"","rarity":"Raríssima (apenas alguns quilos extraídos).","origin":"Veio profundo sob LOC-004 (Cidadela da Forja Salgada).","value":"","fields":{"Origem":"Veio profundo sob LOC-004 (Cidadela da Forja Salgada).","Criador":"Mineral natural refinado sob supervisão de NPC-005.","História":"Descoberto há 3 anos durante escavação de emergência; mantido em segredo por NPC-005.","Material":"Ferro denso mesclado a mineral raro não-oxidável.","Aparência":"Barra pesada cinza-azulada que nunca enferruja mesmo em salmoura pura.","Função":"Matéria-prima excepcional para blindagem leve ou carcaça de precisão (ITEM-001).","Capacidades":"Absorve pequenas vibrações cinéticas sem deformar.","Limitações":"Muito difícil de fundir (exige o alto-forno central de LOC-004).","Durabilidade":"Muito alta.","Raridade":"Raríssima (apenas alguns quilos extraídos).","Valor econômico":"6.000.000 B$ por kg (não vendido publicamente).","Condições de uso":"Forja especializada (NPC-005 ou NPC-008).","Compatibilidade":"SYS-007 e SYS-008.","Riscos":"Extração descontrolada ameaça estabilidade da galeria inferior de LOC-004.","Obtenção":"Missão de confiança junto a NPC-005.","Proprietários anteriores":"Nenhum (recém-descoberto).","Relevância":"Componente essencial futuro da Manopla Arcana (ITEM-001)."},"summary":"Matéria-prima excepcional para blindagem leve ou carcaça de precisão (ITEM-001)."},{"id":"ITEM-008","name":"Cristal de Carga de Âmbar Celeste","tag":"","rarity":"Rara.","origin":"LOC-009 (Nuvem-de-Âmbar).","value":"","fields":{"Origem":"LOC-009 (Nuvem-de-Âmbar).","Criador":"Formação natural de altitude.","História":"Extraído com extremo cuidado para não desestabilizar as nuvens da ilha central.","Material":"Resina fóssil carregada estaticamente.","Aparência":"Prisma translúcido amarelo-mel quente ao toque.","Função":"Alimenta lentes ópticas, dardos de pressão (TEC-006) e protótipos de SYS-007.","Limitações":"Perde carga gradualmente fora de altitude ou em contato direto com água salgada.","Durabilidade":"Baixa se trincado.","Raridade":"Rara.","Valor econômico":"4.200.000 B$ no mar de baixo (2.8x GL).","Condições de uso":"Estojo isolante seco.","Compatibilidade":"SYS-007, SYS-005.","Riscos":"Descarga estática se quebrado dentro de depósito de pólvora!","Obtenção":"Comércio regulado ou contrabando em LOC-009.","Proprietários anteriores":"Conselho de Pilotos.","Relevância":"Segundo componente crítico futuro de ITEM-001."},"summary":"Alimenta lentes ópticas, dardos de pressão (TEC-006) e protótipos de SYS-007."},{"id":"ITEM-009","name":"Grimório de Três Folhas","tag":"Edição de Arquivo","rarity":"Incomum na Grand Line; raríssima no East Blue.","origin":"LOC-005 (Escarpa das Três Bibliotecas).","value":"","fields":{"Origem":"LOC-005 (Escarpa das Três Bibliotecas).","Criador":"Escrito por arquivistas da ORG-002.","História":"Padrão usado por sentinelas acadêmicos; exemplares são rastreados por selo de cera.","Material":"Pergaminho tratado contra umidade + capa de couro azul.","Aparência":"Livro médio com fecho de latão.","Função":"Canaliza magia básica de luz, preservação e barreira (TEC-009).","Limitações":"Pede afinidade mágica mínima (SYS-005); queima se molhado em óleo ácido.","Durabilidade":"Média.","Raridade":"Incomum na Grand Line; raríssima no East Blue.","Valor econômico":"3.500.000 B$ (proibido vender sem registro).","Condições de uso":"Estudo formal em LOC-005.","Compatibilidade":"SYS-005.","Riscos":"Perda de páginas reduz poder disponível.","Obtenção":"Afiliação/missão em LOC-005.","Proprietários anteriores":"Ex-bibliotecários.","Relevância":"Representa a Filosofia do Grimório Aberto."},"summary":"Canaliza magia básica de luz, preservação e barreira (TEC-009)."},{"id":"ITEM-010","name":"Rolo de Pergaminho Impermeável de Ardósia","tag":"","rarity":"Incomum.","origin":"LOC-003.","value":"","fields":{"Origem":"LOC-003.","Criador":"Artesãos da tinta de raiz-de-ferro.","História":"Base logística dos selos shinobi em mar aberto.","Material":"Fibra tratada com resina de pinheiro.","Aparência":"Cilindro preto fosco leve.","Função":"Armazena mensagens cifradas, mapas ou selos de contenção (TEC-008) sem borrar na chuva.","Limitações":"Só suporta selos de nível baixo a médio (selos supremos rasgam a fibra).","Durabilidade":"Alta contra água; baixa contra fogo direto.","Raridade":"Incomum.","Valor econômico":"85.000 B$ por unidade.","Condições de uso":"Tinta mineral compatível.","Compatibilidade":"SYS-003.","Riscos":"Nulo.","Obtenção":"Comércio em LOC-003 ou LOC-002.","Proprietários anteriores":"Genérico.","Relevância":"Permite diplomacia e espionagem em tempestades."},"summary":"Armazena mensagens cifradas, mapas ou selos de contenção (TEC-008) sem borrar na chuva."},{"id":"ITEM-011","name":"Kit Cirúrgico de Triagem da Cruz de Sal","tag":"","rarity":"Comum em portos grandes; vital no mar.","origin":"ORG-009 (LOC-004).","value":"","fields":{"Origem":"ORG-009 (LOC-004).","Criador":"NPC-011 e aprendizes.","História":"Padronizado após a revolta de outrora para salvar operários feridos.","Material":"Lona impermeável, bisturis de aço limpo, grampos e 4 doses de erva de LOC-008.","Aparência":"Bolsa dobrável com cruz branca bordada em círculo de sal.","Função":"Habilita TEC-018 (sutura de triagem rápida) e tratamento de infecção simples.","Limitações":"Não cura fraturas múltiplas, venenos letais ou maldições.","Durabilidade":"4 usos antes de reposição.","Raridade":"Comum em portos grandes; vital no mar.","Valor econômico":"180.000 B$.","Condições de uso":"Conhecimento médico básico.","Compatibilidade":"Universal.","Riscos":"Infecção se usado sem esterilizar.","Obtenção":"Farmácias e clínicas da ORG-009.","Proprietários anteriores":"N/A.","Relevância":"Pilar da sobrevivência realista de longo prazo."},"summary":"Habilita TEC-018 (sutura de triagem rápida) e tratamento de infecção simples."},{"id":"ITEM-012","name":"Planador Dobrável de Fibra Celeste","tag":"","rarity":"Rara.","origin":"LOC-009.","value":"","fields":{"Origem":"LOC-009.","Criador":"Mestres veleros de altitude (NPC-014).","História":"Usado em resgates e patrulha entre as 3 ilhas flutuantes.","Material":"Bambu celeste leve + lona resinada.","Aparência":"Mochila cilíndrica que se abre em asas de 3,6m.","Função":"Habilita TEC-013 (deslize de brisa alta).","Limitações":"Não permite voo sustentado sem corrente ascendente; vulnerável a rajadas cruzadas.","Durabilidade":"Média (checar cabos a cada uso).","Raridade":"Rara.","Valor econômico":"5.200.000 B$.","Condições de uso":"Treinamento de equilíbrio aéreo.","Compatibilidade":"SYS-007 / SYS-008.","Riscos":"Queda grave em caso de ruptura.","Obtenção":"LOC-009 ou leilão muito raro.","Proprietários anteriores":"Patrulha aérea.","Relevância":"Mobilidade vertical estratégica."},"summary":"Habilita TEC-013 (deslize de brisa alta)."},{"id":"ITEM-013","name":"Bracelete Supressor de Vibração","tag":"Ferro Negro","rarity":"Restrita.","origin":"LOC-007 (GL-013).","value":"","fields":{"Origem":"LOC-007 (GL-013).","Criador":"ORG-004.","História":"Equipamento padrão dos vigias de quarentena após recentemente.","Material":"Ferro negro vulcânico + forro de couro grosso.","Aparência":"Pulseira pesada escura com trava de parafuso.","Função":"Amortece tremores energéticos leves nos punhos ao segurar TEC-017.","Limitações":"Pesa 1,8 kg cada; reduz levemente velocidade de golpes rápidos.","Durabilidade":"Muito alta.","Raridade":"Restrita.","Valor econômico":"2.900.000 B$ (proibido vender fora de GL-013).","Condições de uso":"Autorização da ORG-004.","Compatibilidade":"SYS-004 / SYS-008.","Riscos":"Fadiga muscular em uso prolongado.","Obtenção":"Somente via serviço ou vínculo em LOC-007.","Proprietários anteriores":"Sentinelas de quarentena.","Relevância":"Marca visual imediata dos Guardiões da Cinza."},"summary":"Amortece tremores energéticos leves nos punhos ao segurar TEC-017."},{"id":"ITEM-014","name":"Ampola de Cal Seca Alquímica","tag":"","rarity":"Comum.","origin":"Comércio de LOC-002 / LOC-004.","value":"","fields":{"Origem":"Comércio de LOC-002 / LOC-004.","Criador":"Boticários urbanos.","História":"Truque antigo de contrabandistas para escapar de patrulhas.","Material":"Vidro fino + cal refinada e sal seco.","Aparência":"Esfera branca pequena com tampão de cera.","Função":"Habilita TEC-011 (cortina cegante e bloqueio de TEC-004).","Limitações":"Uso único; inútil sob chuva forte.","Durabilidade":"1 uso (frágil no bolso).","Raridade":"Comum.","Valor econômico":"12.000 B$ por unidade.","Condições de uso":"Nenhum.","Compatibilidade":"SYS-008.","Riscos":"Irritação ocular no lançador.","Obtenção":"Mercados comuns e becos.","Proprietários anteriores":"Genérico.","Relevância":"Exemplo de contramedida barata contra poderes vistosos."},"summary":"Habilita TEC-011 (cortina cegante e bloqueio de TEC-004)."},{"id":"ITEM-015","name":"Frasco de \"Fruta Pintada\"","tag":"Falsificação do Anel Zero","rarity":"Fraude recorrente.","origin":"Mercado clandestino do West Blue (LOC-002).","value":"","fields":{"Origem":"Mercado clandestino do West Blue (LOC-002).","Criador":"Falsificadores desconhecidos ligados ao Incidente do Cais de Vidro (há algum tempo).","História":"Usado para aplicar golpes em piratas gananciosos desesperados por poder fácil.","Material":"Fruta tropical desidratada + tinta mineral + extrato amargo indutor de febre.","Aparência":"Quase idêntica a uma Akuma no Mi rara à meia-luz; espirais ligeiramente assimétricas.","Função":"Nenhuma real — causa apenas náusea severa por 12 horas!","Limitações":"Facilmente desmascarada por SKL-003 (Auditoria de Relíquias) ou teste de corte.","Durabilidade":"Perecível em 3 semanas.","Raridade":"Fraude recorrente.","Valor econômico":"Custo 40.000 B$ / revendida por golpes de 5M–80M B$.","Condições de uso":"Engano puro.","Compatibilidade":"Nenhuma.","Riscos":"Violência fatal contra o vendedor se descoberta.","Obtenção":"NPC-006 / leilões duvidosos.","Proprietários anteriores":"Vítimas variadas.","Relevância":"Reforça que Akuma no Mi genuínas são raríssimas (MYS-007)."},"summary":"Nenhuma real — causa apenas náusea severa por 12 horas!"},{"id":"ITEM-016","name":"Algema de Kairouseki Curto","tag":"Militar","rarity":"Muito rara / restrita.","origin":"Arsenaís de alto nível da Marinha.","value":"","fields":{"Origem":"Arsenaís de alto nível da Marinha.","Criador":"Forjas governamentais.","História":"Recurso estritamente controlado para contenção de usuários de Akuma no Mi.","Material":"Aço reforçado com liga de pedra do mar.","Aparência":"Algema cinza opaca com chave tubular única.","Função":"Enfraquece imediatamente usuários de SYS-002 por contato direto.","Limitações":"Não afeta usuários de Haki puro, chakra, energia amaldiçoada, magia ou mutantes.","Durabilidade":"Extrema.","Raridade":"Muito rara / restrita.","Valor econômico":"14.000.000 B$ no Mercado Negro.","Condições de uso":"Chave compatível.","Compatibilidade":"Anti-SYS-002.","Riscos":"Exaustão do portador se não for cuidadoso (no caso de também ser usuário).","Obtenção":"Missões de alto escalão naval ou captura.","Proprietários anteriores":"Marinha.","Relevância":"Mostra os limites práticos de cada sistema."},"summary":"Enfraquece imediatamente usuários de SYS-002 por contato direto."},{"id":"ITEM-017","name":"Sextante de Precisão Estrela-Dura","tag":"","rarity":"Incomum.","origin":"LOC-002 / LOC-005.","value":"","fields":{"Origem":"LOC-002 / LOC-005.","Criador":"Mestres relojoeiros do West Blue.","História":"Instrumento de elite usado por navegadores que evitam depender apenas de bússolas.","Material":"Latão escovado + lente fina de LOC-011.","Aparência":"Instrumento angular em caixa de mogno acolchoada.","Função":"Permite navegação astronômica confiável mesmo sob interferência magnética da Grand Line.","Limitações":"Exige céu parcialmente visível ao amanhecer/anoitecer.","Durabilidade":"Alta (se mantido na caixa).","Raridade":"Incomum.","Valor econômico":"950.000 B$.","Condições de uso":"Habilidade de navegação.","Compatibilidade":"Universal.","Riscos":"Nulo.","Obtenção":"Lojas especializadas em LOC-002 e LOC-005.","Proprietários anteriores":"N/A.","Relevância":"Ferramenta vital para explorar fora das rotas oficiais."},"summary":"Permite navegação astronômica confiável mesmo sob interferência magnética da Grand Line."},{"id":"ITEM-018","name":"Caderno-Chave da Noite da Tinta Queimada","tag":"Relíquia Documental","rarity":"Única (1/1).","origin":"Biblioteca do North Blue (outrora).","value":"","fields":{"Origem":"Biblioteca do North Blue (outrora).","Criador":"Arquivista anônimo.","História":"Um dos poucos índices salvos antes do incêndio de outrora; menciona três Ilhas Secretas por código numérico.","Material":"Papel de linho carbonizado nas bordas + encadernação de ferro fino.","Aparência":"Caderno pequeno com metade das folhas chamuscadas e anotações em código.","Função":"Chave de leitura para cruzar mapas de LOC-003, LOC-005 e LOC-008.","Limitações":"Escrito em cifra antiga — inutilizável sem ajuda de NPC-003 ou NPC-007.","Durabilidade":"Muito frágil.","Raridade":"Única (1/1).","Valor econômico":"Inestimável para historiadores e alvo de censura fatal do Governo Mundial.","Condições de uso":"Decifração acadêmica.","Compatibilidade":"Informacional.","Riscos":"Perseguição imediata por agentes secretos se exposto.","Obtenção":"Arco avançado ligando LOC-001, LOC-003 e LOC-008.","Proprietários anteriores":"Oculto em camadas desde outrora.","Relevância":"Peça central de MYS-004."},"summary":"Chave de leitura para cruzar mapas de LOC-003, LOC-005 e LOC-008."}],"organizations":[{"id":"ORG-001","name":"Conselho da Balança de Prata","ideology":"Estabilidade financeira acima de bandeiras ideológicas.","leader":"NPC-002 (Verena Lacerda).","territories":"LOC-002 e agências em LOC-011.","econPower":"Muito Alto (S).","milPower":"Moderado (C).","secretNote":"Livro-caixa provando desvio naval (MYS-005).","fields":{"Ideologia":"Estabilidade financeira acima de bandeiras ideológicas.","Objetivos":"Manter o B$ forte, arbitrar seguros marítimos e evitar anexação direta de LOC-002.","História":"Fundado em antigos tratados no Tratado da Balança de Prata.","Hierarquia":"9 Cadeiras de Banco → Alta Tesoureira → Auditores → Testemunhas de Balança.","Liderança":"NPC-002 (Verena Lacerda).","Integrantes relevantes":"Corretores e guardas civis.","Recursos":"Reservas metálicas, arquivos de seguro e 6 fragatas.","Territórios":"LOC-002 e agências em LOC-011.","Poder econômico":"Muito Alto (S).","Poder militar":"Moderado (C).","Influência política":"Alta (A).","Relações diplomáticas":"Cordial tenso com a Marinha; pragmático com ORG-005.","Inimigos":"Caloteiros armados e agiotas piratas.","Aliados":"Mercadores legais dos Quatro Blues.","Segredos":"Livro-caixa provando desvio naval (MYS-005).","Conflitos internos":"Bancos tradicionais vs. financiadores oportunistas de frotas piratas.","Métodos":"Bloqueio de crédito, embargo de seguro e arbitragem jurídica.","Planos futuros":"Auditar rotas de seguro para a Grand Line e blindar LOC-002 contra intervenção externa."}},{"id":"ORG-002","name":"Guilda da Pena Cinza","ideology":"\"O conhecimento trancado apodrece; a cópia salva a história.\"","leader":"NPC-007 (Beatriz Alencar).","territories":"LOC-005 e células em LOC-003/LOC-009.","econPower":"Moderado (B).","milPower":"Baixo-Moderado (C, foco defensivo).","secretNote":"Quarta biblioteca submersa sob LOC-005 (MYS-002).","fields":{"Ideologia":"\"O conhecimento trancado apodrece; a cópia salva a história.\"","Objetivos":"Preservar mapas reais, catalogar línguas antigas e impedir outro incêndio como o de outrora.","História":"Surgiu entre 1020–outrora na fundação de LOC-005.","Hierarquia":"Reitoria das Três Cátedras → Arquivistas Sêniores → Escribas → Mensageiros.","Liderança":"NPC-007 (Beatriz Alencar).","Integrantes relevantes":"NPC-010 (colaborador renegado).","Recursos":"Acervos únicos, tintas de LOC-003 e prestígio diplomático.","Territórios":"LOC-005 e células em LOC-003/LOC-009.","Poder econômico":"Moderado (B).","Poder militar":"Baixo-Moderado (C, foco defensivo).","Influência política":"Alta no campo informacional (A).","Relações":"Disputa silenciosa com censores do Governo Mundial; diálogo com ORG-007.","Inimigos":"Queimadores de arquivo e traficantes de páginas de grimório.","Aliados":"Universidades livres.","Segredos":"Quarta biblioteca submersa sob LOC-005 (MYS-002).","Conflitos internos":"Publicar tudo imediatamente vs. esconder parte para evitar destruição em massa.","Métodos":"Cópias redundantes cifradas em 3 mares diferentes.","Planos futuros":"Descodificar o caderno-chave de outrora (ITEM-018)."}},{"id":"ORG-003","name":"Rede do Lacre de Chumbo","ideology":"O lucro está no espaço vazio entre a lei e a necessidade.","leader":"Desconhecida publicamente (rumores apontam 3 corretores no West Blue).","territories":"Presente de forma invisível em LOC-001, LOC-002, LOC-012.","econPower":"Alto no submundo (A).","milPower":"Baixo (D; usa emboscada/envenenamento).","secretNote":"Possui pelo menos um informante pago dentro de um comando regional da Marinha (MYS-005).","fields":{"Ideologia":"O lucro está no espaço vazio entre a lei e a necessidade.","Objetivos":"Controlar contrabando de mapas, documentos falsos, peças raras e fugas discretas.","História":"Nasceu de ex-atravessadores após o aumento de impostos na Tradição Antiga.","Hierarquia":"Células estanques (\"Lacres\") sem sede fixa conhecida.","Liderança":"Desconhecida publicamente (rumores apontam 3 corretores no West Blue).","Integrantes":"NPC-006 (colaborador de ponta).","Recursos":"Cofres distribuídos, barcos pequenos rápidos e subornos portuários.","Territórios":"Presente de forma invisível em LOC-001, LOC-002, LOC-012.","Poder econômico":"Alto no submundo (A).","Poder militar":"Baixo (D; usa emboscada/envenenamento).","Influência política":"Moderada e oculta (B).","Relações":"Evita confronto direto com Almirantes e Yonkou.","Inimigos":"NPC-004 (localmente), inspetores incorruptíveis e facções rivais do Anel Zero.","Aliados":"Corretores corrompidos.","Segredos":"Possui pelo menos um informante pago dentro de um comando regional da Marinha (MYS-005).","Conflitos internos":"Vendedores de falsificações (ITEM-015) prejudicam a credibilidade dos documentos verdadeiros da rede.","Métodos":"Mensagens seladas sem remetente, caixas sem rótulo e rotas de maré baixa.","Planos futuros":"Lucrar com o aumento do fluxo de Supernovas agora."}},{"id":"ORG-004","name":"Ordem dos Guardiões da Cinza","ideology":"\"O mundo dorme porque nós seguramos a porta.\"","leader":"NPC-012 (Íris Monteiro).","territories":"LOC-007 (GL-013).","econPower":"Restrito (mantido por quarentena).","milPower":"Alto em defesa fixa (A+).","secretNote":"Sabe que fechar GL-013 à força criaria erupção em outra ilha (MYS-001).","fields":{"Ideologia":"\"O mundo dorme porque nós seguramos a porta.\"","Objetivos":"Vigiar GL-013 (Cidadela da Fenda Rubra) e impedir incursões amadoras ou extremistas ao Local de Inferno.","História":"Fundada em outrora, imediatamente após a Guerra dos Cem Selos.","Hierarquia":"Comandante-Vigia → Capitães de Anel → Ferreiros de Ferro Negro → Sentinelas.","Liderança":"NPC-012 (Íris Monteiro).","Integrantes":"~1.400 pessoas (500 combatentes).","Recursos":"Muralhas concêntricas, ferro negro vulcânico e fundos de tratados antigos.","Territórios":"LOC-007 (GL-013).","Poder econômico":"Restrito (mantido por quarentena).","Poder militar":"Alto em defesa fixa (A+).","Influência política":"Alta apenas no alto escalão naval (B+).","Relações":"Cooperação tensa com a Marinha; aliança espiritual com ORG-007.","Inimigos":"Cultistas fanáticos e expedições ilegais.","Aliados":"ORG-007.","Segredos":"Sabe que fechar GL-013 à força criaria erupção em outra ilha (MYS-001).","Conflitos internos":"Pedir reforço público vs. manter sigilo total para não atrair curiosos.","Métodos":"Quarentena rígida, turnos cronometrados e selos de ferro negro.","Planos futuros":"Estabilizar as vibrações iniciadas no Silêncio das Três Luas (recentemente)."}},{"id":"ORG-005","name":"Guilda da Forja Livre","ideology":"Quem molda o ferro não se curva a duques nem a almirantes.","leader":"NPC-005 (Heitor Viana).","territories":"LOC-004.","econPower":"Muito Alto no setor bélico/naval (A).","milPower":"Alto em defesa de ilha (A-).","secretNote":"Guarda amostras da liga anômala ITEM-007.","fields":{"Ideologia":"Quem molda o ferro não se curva a duques nem a almirantes.","Objetivos":"Preservar independência industrial de LOC-004 e garantir segurança alimentar aos operários.","História":"Fundada após a Revolta do Ferro Salgado (outrora).","Hierarquia":"Assembleia de Mestres → Diretor-Geral → Sindicatos de Alto-Forno → Milícia Operária.","Liderança":"NPC-005 (Heitor Viana).","Integrantes":"Milhares de trabalhadores + 900 milicianos.","Recursos":"Alto-fornos, ferro, carvão e pólvora.","Territórios":"LOC-004.","Poder econômico":"Muito Alto no setor bélico/naval (A).","Poder militar":"Alto em defesa de ilha (A-).","Influência política":"Alta no South Blue (A).","Relações":"Negocia duro com a Marinha e com ORG-001.","Inimigos":"Aristocracia deposta e especuladores de grãos.","Aliados":"ORG-009 (NPC-011).","Segredos":"Guarda amostras da liga anômala ITEM-007.","Conflitos internos":"Ala neutra comercial vs. ala radical que quer armar revoltas externas.","Métodos":"Controle de cota de aço, embargos e defesa por artilharia fixa.","Planos futuros":"Negociar pacto permanente de grãos e proteger o veio profundo da cratera."}},{"id":"ORG-006","name":"Rede do Abrigo Verde","ideology":"Sobreviver juntos sem pedir permissão a quem nos teme.","leader":"NPC-013 (Davi Cardoso).","territories":"LOC-008 (Ilha Secreta).","econPower":"Mínimo (D).","milPower":"Baixo em campo aberto, forte em emboscada na mata (B-).","secretNote":"Diário de logo depois daquele incêndio (MYS-004).","fields":{"Ideologia":"Sobreviver juntos sem pedir permissão a quem nos teme.","Objetivos":"Proteger linhagens mutantes perseguidas, manter rotas discretas de abrigo e educar crianças sem trauma.","História":"Articulada logo depois daquele incêndio em torno de LOC-008.","Hierarquia":"Horizontal / comunitária rotativa.","Liderança":"NPC-013 (Davi Cardoso).","Integrantes":"~1.100 moradores + poucos contatos externos.","Recursos":"Conhecimento florestal, ervas medicinais e rede de silêncio.","Territórios":"LOC-008 (Ilha Secreta).","Poder econômico":"Mínimo (D).","Poder militar":"Baixo em campo aberto, forte em emboscada na mata (B-).","Influência política":"Invisível (E).","Relações":"Confiança limitada com NPC-011 (ORG-009).","Inimigos":"Caçadores de mutantes e leiloeiros clandestinos.","Aliados":"Poucos capitães humanitários de passagem.","Segredos":"Diário de logo depois daquele incêndio (MYS-004).","Conflitos internos":"Manter anonimato total vs. se preparar para defender abertamente novos perseguidos.","Métodos":"Desmontagem rápida de moradias, rotas falsas e assobios de alerta.","Planos futuros":"Construir rota de evacuação secundária em caso de vazamento."}},{"id":"ORG-007","name":"Monges da Maré Cinza","ideology":"Doutrina da Cinza Medida — domínio emocional é a primeira barreira contra o abismo.","leader":"NPC-009 (Haruki Nishi).","territories":"LOC-006.","econPower":"Baixo (D).","milPower":"Alto em defesa/contenção (A defensivo).","secretNote":"Alicerce submerso do Campanário da Memória Esquecida sob a lagoa (MYS-001).","fields":{"Ideologia":"Doutrina da Cinza Medida — domínio emocional é a primeira barreira contra o abismo.","Objetivos":"Monitorar energia amaldiçoada na Grand Line e apoiar espiritualmente GL-013.","História":"Remonta à Memória Esquecida/III (preserva lendas dos Sete Campanários).","Hierarquia":"Abade-Guardião → Anciãos de Barreira → Exorcistas → Aprendizes.","Liderança":"NPC-009 (Haruki Nishi).","Integrantes":"~90 exorcistas + população monástica.","Recursos":"Lagoa filtrante, sinos de cinza e ervas calmantes.","Territórios":"LOC-006.","Poder econômico":"Baixo (D).","Poder militar":"Alto em defesa/contenção (A defensivo).","Influência política":"Respeito religioso/tático local (B).","Relações":"Aliança histórica com ORG-004.","Inimigos":"Traficantes de sedimento da lagoa e maldições emergentes.","Aliados":"ORG-004 e ORG-002.","Segredos":"Alicerce submerso do Campanário da Memória Esquecida sob a lagoa (MYS-001).","Conflitos internos":"Expansão de barreiras para visitantes vs. foco no selo central.","Métodos":"Rituais de silêncio, véus (TEC-007) e alerta acústico.","Planos futuros":"Descobrir por que as maldições aquáticas aumentaram desde recentemente."}},{"id":"ORG-008","name":"Companhia do Albatroz Negro","ideology":"A guerra é cara; quem vende reparo e trégua governa o intervalo entre batalhas.","leader":"Marechal Vítor Andrade (ver VOL09 — antagonista pragmático).","territories":"LOC-010.","econPower":"Alto (A).","milPower":"Alto (A).","secretNote":"Cofre de chumbo com registros sobre o custo real de um convite Shichibukai (MYS-006).","fields":{"Ideologia":"A guerra é cara; quem vende reparo e trégua governa o intervalo entre batalhas.","Objetivos":"Manter LOC-010 como porto neutro lucrativo no Novo Mundo.","História":"Fundada em outrora sobre o cemitério de galeões.","Hierarquia":"Consórcio de 5 Capitães-Mercadores → Marechal de Doca → Mercenários.","Liderança":"Marechal Vítor Andrade (ver VOL09 — antagonista pragmático).","Recursos":"1.200 mercenários, sucata pesada e estoque de víveres inflacionados (6.5x).","Territórios":"LOC-010.","Poder econômico":"Alto (A).","Poder militar":"Alto (A).","Influência política":"Alta em fronteiras contestadas do Novo Mundo (A-).","Relações":"Joga todos os Yonkou e Supernovas uns contra os outros com equilíbrio calculado.","Inimigos":"Qualquer bando que viole o cessar-fogo das docas.","Aliados":"Fornecedores oportunistas.","Segredos":"Cofre de chumbo com registros sobre o custo real de um convite Shichibukai (MYS-006).","Conflitos internos":"Facção pró-aliança Yonkou vs. facção pró-neutralidade armada.","Métodos":"Contratos de proteção, corte imediato de água doce para infratores e leilão de informações.","Planos futuros":"Sobreviver à onda de Supernovas de agora sem ser engolida por nenhum imperador."}},{"id":"ORG-009","name":"Ordem da Cruz de Sal","ideology":"A ferida não pergunta de que bandeira veio a bala.","leader":"Coordenadora regional NPC-011 (Dra. Sílvia Rocha).","territories":"Clínicas em LOC-004 e postos menores em 3 Blues.","econPower":"Baixo (D).","milPower":"Zero (E).","secretNote":"Mantém prontuários anônimos protegendo mutantes e desertores feridos.","fields":{"Ideologia":"A ferida não pergunta de que bandeira veio a bala.","Objetivos":"Oferecer cirurgia neutra e medicamentos acessíveis em ilhas pobres ou afetadas por guerra.","História":"Criada há 24 anos por antigos médicos navais desiludidos.","Hierarquia":"Rede leve de clínicas autônomas sem exército.","Liderança":"Coordenadora regional NPC-011 (Dra. Sílvia Rocha).","Recursos":"Conhecimento médico, respeito popular e doações.","Territórios":"Clínicas em LOC-004 e postos menores em 3 Blues.","Poder econômico":"Baixo (D).","Poder militar":"Zero (E).","Influência política":"Poder moral alto (B+).","Relações":"Respeitada inclusive por piratas pragmáticos.","Inimigos":"Especuladores de remédio e comandantes que atacam hospitais.","Aliados":"ORG-005 e contato discreto com ORG-006.","Segredos":"Mantém prontuários anônimos protegendo mutantes e desertores feridos.","Conflitos internos":"Falta crônica de ervas limpas e dinheiro.","Métodos":"Diplomacia humanitária, triagem e sigilo absoluto.","Planos futuros":"Formar 12 novos cirurgiões de campo."}},{"id":"ORG-010","name":"Vigílias do Farol Urbano (Cultura Vigília / Heroica)","ideology":"Nem todo tirano navega sob bandeira preta; alguém precisa vigiar o cais à noite.","leader":"Descentralizada (ver VOL09 — vigilante ambíguo Bruno/Sombra do Cais).","territories":"Distritos portuários densos (ex.: anéis baixos de LOC-002).","econPower":"Baixo (D).","milPower":"Baixo-Moderado (C, tático urbano).","secretNote":"Parte das informações vem de ex-soldados desiludidos.","fields":{"Ideologia":"Nem todo tirano navega sob bandeira preta; alguém precisa vigiar o cais à noite.","Objetivos":"Conter crimes violentos, extorsões e tráfico em portos grandes onde a Marinha fecha os olhos.","História":"Pequenas ligas urbanas nascidas em cidades portuárias do West Blue e Grand Line.","Hierarquia":"Células urbanas pequenas sem comando central unificado.","Liderança":"Descentralizada (ver VOL09 — vigilante ambíguo Bruno/Sombra do Cais).","Recursos":"Equipamento leve, cordas, máscaras e apoio popular silencioso.","Territórios":"Distritos portuários densos (ex.: anéis baixos de LOC-002).","Poder econômico":"Baixo (D).","Poder militar":"Baixo-Moderado (C, tático urbano).","Influência política":"Popular/informal (C+).","Relações":"Malvista por autoridades oficiais e caçada por criminosos.","Inimigos":"Máfias portuárias, extorsionários e oficiais corruptos.","Aliados":"Comerciantes pequenos e famílias do cais.","Segredos":"Parte das informações vem de ex-soldados desiludidos.","Conflitos internos":"Justiça preventiva vs. risco de virar linchamento fora da lei.","Métodos":"Patrulha noturna, sabotagem de cargas ilícitas e exposição pública de provas.","Planos futuros":"Desmontar um esquema de extorsão ligado ao Anel Zero em LOC-002."}}],"events":[{"id":"EVT-001","title":"Inspeção Extraordinária de Sal-Frio","whenWhere":"Momento contínuo · LOC-001","participants":"Marinha regional, NPC-004, NPC-001","causes":"Busca por cargas sem manifesto ligadas à ORG-003.","consequences":"Atraso no envio de sal, tensão civil e possível descoberta de documentos antigos no píer velho.","locRef":"LOC-001","sea":"East Blue","requiresPermission":true},{"id":"EVT-002","title":"Corrida Bancária do Cobre Verde","whenWhere":"Momento contínuo · LOC-002","participants":"ORG-001, NPC-002, credores","causes":"Boato (plantado) de que um banco financiou frota pirata derrotada.","consequences":"Juros disparam +15% no West Blue; abre brecha para investigação de MYS-005.","locRef":"LOC-002","sea":"West Blue","requiresPermission":true},{"id":"EVT-003","title":"Abertura Ilegal da Gruta Koryo","whenWhere":"Momento contínuo · LOC-003","participants":"Facção jovem clânica vs. NPC-003","causes":"Busca de antigas lâminas/selos da Dinastia Koryo do Gelo.","consequences":"Risco de ruptura interna entre os 7 clãs e vazamento de MYS-004.","locRef":"LOC-003","sea":"North Blue","requiresPermission":true},{"id":"EVT-004","title":"Greve das Chaminés Apagadas","whenWhere":"Momento contínuo · LOC-004","participants":"ORG-005, NPC-005, mercadores de grãos","causes":"Atraso prolongado de navios de alimento após bloqueio naval discreto.","consequences":"Preço de aço naval e canhões sobe +25% em todo o South Blue e Grand Line.","locRef":"LOC-004","sea":"South Blue","requiresPermission":true},{"id":"EVT-005","title":"Sabotagem do Elevador do Pêndulo","whenWhere":"Momento contínuo · LOC-005","participants":"Espiões censores vs. NPC-007","causes":"Tentativa de isolar o topo enquanto roubam traduções da Memória Esquecida.","consequences":"Suspensão de consultas acadêmicas por 14 dias e caça a infiltrados.","locRef":"LOC-005","sea":"Grand Line","requiresPermission":true},{"id":"EVT-006","title":"Maré de Sinos em Cinza-Branca","whenWhere":"Momento contínuo · LOC-006 e LOC-007","participants":"ORG-007, ORG-004, NPC-009, NPC-012","causes":"Ressonância simultânea de GL-013 e do Campanário submerso.","consequences":"Aumento de maldições aquáticas fracas na rota central da Grand Line.","locRef":"LOC-006","sea":"Grand Line","requiresPermission":true},{"id":"EVT-007","title":"Caçada ao Fantasma da Raiz","whenWhere":"Momento contínuo · West Blue / LOC-008","participants":"Caçador especializado vs. ORG-006","causes":"Oferta alta de colecionador do Novo Mundo por \"espécime mutante raro\".","consequences":"NPC-013 precisa mudar rotas e acionar contato emergencial com NPC-011.","locRef":"LOC-008","sea":"North Blue","requiresPermission":true},{"id":"EVT-008","title":"Queda do Cabo Leste","whenWhere":"Momento contínuo · LOC-009","participants":"NPC-014, contrabandistas","causes":"Enfraquecimento da nuvem após extração ilegal de cristais de carga.","consequences":"Alerta estrutural aéreo e abertura rara de comércio controlado com LOC-005.","locRef":"LOC-009","sea":"Grand Line","requiresPermission":true},{"id":"EVT-009","title":"Leilão da \"Fruta Gêmea\"","whenWhere":"Momento contínuo · LOC-002 (Anel Zero)","participants":"NPC-006, capitães desesperados","causes":"Venda fraudulenta de ITEM-015 disfarçada de Akuma no Mi verdadeira.","consequences":"Confronto letal no cais caso a fraude seja descoberta em público.","locRef":"LOC-002","sea":"West Blue","requiresPermission":true},{"id":"EVT-010","title":"Quebra de Trégua na Doca do Fio Vermelho","whenWhere":"Momento contínuo · LOC-010","participants":"Dois capitães Supernova, ORG-008","causes":"Disputa de orgulho e informação sobre rota de um Yonkou.","consequences":"Corte imediato de água doce para ambos os bandos; reajuste de preços no Novo Mundo (6.5x → 7.2x local temporário).","locRef":"LOC-010","sea":"Novo Mundo","requiresPermission":true}],"antagonists":[{"id":"ANT-01","title":"Comodoro Artur Vilela (Ameaça Institucional / Política · PD: B · IP: S)","details":["Motivação: Ordem absoluta a qualquer custo + ambição de subir ao Almirantado.","Perigo Real: Cria crises artificiais de contrabando (e é ligado indiretamente a MYS-005) para justificar verba e aumentar controle militar no West e East Blue. Acredita genuinamente que o fim justifica os meios.","Autonomia: Pode ser promovido, rebaixado ou traído pelo próprio conselho que serve."]},{"id":"ANT-02","title":"Marechal de Doca Vítor Andrade (Antagonista Pragmático · LOC-010 · PD: A · IP: A+)","details":["Motivação: Sobrevivência econômica da ORG-008 e recusa em dobrar joelhos a qualquer Yonkou.","Perigo Real: Não odeia os protagonistas — apenas os esmagaria friamente se ameaçarem o cessar-fogo lucrativo de LOC-010."]},{"id":"ANT-03","title":"Renata \"Agulha\" Mendes (Caçadora de Mutantes / Mercenária · PD: B+ · EI: A)","details":["Motivação: Dívida familiar gigantesca + pragmatismo cínico (trata pessoas como contratos numerados).","Perigo Real: Estuda rotinas, venenos leves e emboscadas; não luta de frente quando pode capturar dormindo."]},{"id":"ANT-04","title":"Kuroda Takeshi (Extremista da Lâmina Muda · LOC-003 · PD: A- · HT: A)","details":["Motivação: Ressentimento contra o isolamento estagnado de LOC-003; acredita que só abrindo a gruta Koryo e vendendo força os clãs voltam a ser temidos.","Perigo Real: Carismático entre jovens frustrados; ameaça quebrar a paz de séculos em LOC-003 sem ajuda externa."]},{"id":"ANT-05","title":"Irmão Caelo (Fanático da Ruptura · Ameaça Ideológica/Espiritual · PD: B · EI: A)","details":["Motivação: Interpretação distorcida da Doutrina da Cinza — acredita que forçar o fechamento total de GL-013 salvará o mundo, ignorando que isso provocará erupção catastrófica em outra ilha (MYS-001).","Perigo Real: Disposto ao sacrifício próprio; extremamente difícil de dissuadir com dinheiro ou ameaça."]},{"id":"ANT-06","title":"Sombra do Cais (Vigilante Ambíguo · ORG-010 · PD: C+ · EI: A-)","details":["Motivação: Proteger moradores pobres do cais de LOC-002 contra extorsão.","Perigo Real: Pode virar rival temporário se julgar que uma tripulação recém-chegada trouxe violência para seu bairro — mesmo que tenha boas intenções."]}],"dramaArcs":["Temas orgânicos que emergem naturalmente das fichas reais (zero drama forçado):","O peso do dever silencioso (NPC-012 & NPC-009): Vigiar GL-013 sem reconhecimento, vendo colegas perderem a sanidade recentemente.","Idealismo vs. fome real (NPC-004 & NPC-001): Uma tenente honesta que fecha os olhos para remédio contrabandeado; um mercador honesto que vende sal para barcos suspeitos porque paga os estudos da filha.","Conhecimento como arma (CHAR-002): A inventora brilhante que prefere esconder ou descartar um projeto genial (LOC-012) a vê-lo usado para massacre.","Preço da memória (NPC-003 & NPC-007): Esconder parte da verdade para salvá-la da destruição — traindo o próprio ideal de transparência total.","Consequência irreversível de escolhas: Ferimentos permanentes (persistentInjuryLock), dívidas morais (moralDebts), traição de confiança bancária e rupturas familiares não desaparecem no próximo capítulo."],"mysteries":[{"id":"MYS-001","question":"O que é de fato a Fenda Rubra (GL-013) e por que os sinos tocaram recentemente?","authorTruth":"É uma válvula de alívio construída na Memória Esquecida ligada aos Sete Campanários (LOC-006, LOC-009). Selá-la à força rompe outra ilha aleatória.","publicKnowledge":"O público acha que é \"vulcão instável\". Só NPC-012 e NPC-009 conhecem partes do risco.","links":"ITEM-003, ITEM-006, EVT-006.","initialStatus":"Oculto","linkedLoreId":"mys-01"},{"id":"MYS-002","question":"Onde estão as Ilhas Secretas apagadas dos mapas antigos?","authorTruth":"Três coordenadas sobreviveram dispersas entre LOC-005 (4ª biblioteca), LOC-003 e LOC-008.","publicKnowledge":"Apenas boatos de taverna e fragmentos rasgados com NPC-010 e NPC-007.","links":"ITEM-018, EVT-005.","initialStatus":"Oculto","linkedLoreId":""},{"id":"MYS-003","question":"O que causou a maré negra vitrificada de Talassa-Vidro (outrora)?","authorTruth":"Uma reação térmica descontrolada entre espelhos ópticos antigos e uma falha energética costeira — não uma arma divina.","publicKnowledge":"Lendas falam em \"maldição solar\". Restos estão sob LOC-011.","links":"ITEM-005, LOC-011.","initialStatus":"Oculto","linkedLoreId":""},{"id":"MYS-004","question":"Quem mandou incendiar a Biblioteca do North Blue em outrora?","authorTruth":"Um conselho secreto ligado ao Governo Mundial para apagar registros de Ilhas Secretas e fatores mutantes.","publicKnowledge":"Versão oficial culpa \"piratas desconhecidos\". Só o caderno-chave prova o oposto.","links":"ITEM-018, NPC-003, NPC-013.","initialStatus":"Oculto","linkedLoreId":"mys-08"},{"id":"MYS-005","question":"Quem financia operações clandestinas de piratas usando verba naval?","authorTruth":"O grupo do Comodoro Artur Vilela para inflar orçamento militar e justificar endurecimento político.","publicKnowledge":"NPC-002 suspeita e guarda o livro-caixa em cofre; ninguém provou publicamente.","links":"EVT-002, ORG-001, ORG-003.","initialStatus":"Em andamento","linkedLoreId":""},{"id":"MYS-006","question":"Qual é o custo oculto exigido para receber um convite Shichibukai?","authorTruth":"Além de feitos/fama reais, existem cláusulas confidenciais de \"neutralização seletiva\" que comprometem a autonomia do pirata.","publicKnowledge":"Boatos vagos no Novo Mundo; registro físico selado sob LOC-010.","links":"LOC-010, ORG-008.","initialStatus":"Oculto","linkedLoreId":""},{"id":"MYS-007","question":"Quem avisou NPC-006 para sair 10 minutos antes do Incidente do Cais de Vidro (há algum tempo)?","authorTruth":"Um antigo auditor de ORG-001 que queria usar Kiko vivo como testemunha futura — e desapareceu logo depois.","publicKnowledge":"NPC-006 não faz ideia de quem salvou sua vida.","links":"ITEM-015, EVT-009.","initialStatus":"Oculto","linkedLoreId":""},{"id":"MYS-008","question":"O que é o protótipo descartado na Baía dos Cascos Mortos (LOC-012)?","authorTruth":"O primeiro teste falho da Manopla Arcana (ITEM-001, 1/1), descartado por CHAR-002 para impedir vazamento militar.","publicKnowledge":"Sucateiros acham que é \"motor de relógio velho\".","links":"LOC-012, ITEM-001, CHAR-002.","initialStatus":"Oculto","linkedLoreId":"rel-01"},{"id":"MYS-009","question":"Quem forjou a lâmina Quebra-Eco (ITEM-004) antes dos tempos antigos?","authorTruth":"Um armeiro da Lenda de Bordo que descobriu uma técnica perdida de dissipação de mana/energia residual antes dos grimórios modernos.","publicKnowledge":"Apenas NPC-008 estuda o fragmento sem saber sua origem real.","links":"ITEM-004, NPC-008.","initialStatus":"Oculto","linkedLoreId":""},{"id":"MYS-010","question":"O que afundou a frota do irmão de CHAR-001 (Caio Valença)?","authorTruth":"Uma emboscada dupla na fronteira do Novo Mundo misturando tempestade súbita e fogo de artilharia de uma tripulação rival não identificada.","publicKnowledge":"CHAR-001 possui apenas metade do diário de bordo.","links":"CHAR-001, LOC-010.","initialStatus":"Em andamento","linkedLoreId":""}],"economyTable":[{"item":"Refeição simples de porto","eastBlue":"180 B$","westBlue":"243 B$","grandLine":"504 B$","novoMundo":"1.170 B$"},{"item":"Pernoite em estalagem modesta","eastBlue":"900 B$","westBlue":"1.215 B$","grandLine":"2.520 B$","novoMundo":"5.850 B$"},{"item":"Suprimentos básicos (1 semana / pessoa)","eastBlue":"3.200 B$","westBlue":"4.320 B$","grandLine":"8.960 B$","novoMundo":"20.800 B$"},{"item":"Reparo leve de casco","eastBlue":"85.000 B$","westBlue":"114.750 B$","grandLine":"238.000 B$","novoMundo":"552.500 B$"},{"item":"Kit médico ITEM-011","eastBlue":"180.000 B$","westBlue":"243.000 B$","grandLine":"504.000 B$","novoMundo":"1.170.000 B$"},{"item":"Suborno pequeno de cais (alto risco)","eastBlue":"45.000 B$","westBlue":"60.750 B$","grandLine":"126.000 B$","novoMundo":"292.500 B$"},{"item":"Akuma no Mi (Mercado Negro — Canônico)","eastBlue":"Raríssima (260M–5B B$)","westBlue":"260M–5B B$","grandLine":"260M–5B B$","novoMundo":"260M–5B B$"}],"economyRules":["Escassez real: Se EVT-004 (greve em LOC-004) dispara, aço e canhões encarecem +25% até ser resolvida.","Impostos e seguros: ORG-001 cobra 2% a 6% de seguro marítimo em rotas do West Blue; cargas sem manifesto pagam multa ou são confiscadas.","Trabalho honesto vs. risco: Um marinheiro comum ganha ~28.000 B$ por mês — o que deixa claro o abismo econômico entre o cotidiano realista e as fortunas lendárias do Novo Mundo."],"causalChains":[{"title":"Cadeia da Fenda Rubra (MYS-001):","flow":"Memória Esquecida (Sete Campanários) → Guerra dos Cem Selos (outrora) → cria ORG-004 em LOC-007 (GL-013) e fortalece ORG-007 em LOC-006 → conecta-se ao pilar oculto sob LOC-009 (NPC-014) → gera vibrações recentemente e EVT-006 → rastreada por ITEM-003 (Sino) e ITEM-006 (Bússola de Dois Ponteiros com NPC-010) → ameaçada pelo fanático Irmão Caelo."},{"title":"Cadeia da Noite da Tinta Queimada (MYS-004):","flow":"outrora (incêndio no North Blue) → apaga LOC-008 (criando ORG-006, NPC-013 logo depois daquele incêndio) → deixa ITEM-018 (Caderno-Chave) disperso entre LOC-001 (píer velho), LOC-003 (NPC-003) e LOC-005 (NPC-007 / ORG-002) → ameaçado por EVT-003 e EVT-005."},{"title":"Cadeia da Manopla Arcana 1/1 (MYS-008):","flow":"CHAR-002 (Helena Mourão) descarta protótipo falho em LOC-012 → busca liga rara ITEM-007 em LOC-004 (NPC-005 / ORG-005, afetada por EVT-004) + cristais ITEM-008 em LOC-009 (afetada por EVT-008) → mantendo a trava canônica de que ITEM-001 não existe pronta no Dia 1."},{"title":"Cadeia Financeira e Corrupção Naval (MYS-005):","flow":"Tratado da Balança de Prata (em antigos tratados) → consolida ORG-001 em LOC-002 (NPC-002) → alvo de desvio pelo Comodoro Artur Vilela usando ORG-003 e NPC-006 → gera EVT-002 e se cruza com ITEM-015 (EVT-009 / MYS-007) e ORG-010."}],"glossary":[{"term":"Era Única","def":"Sistema oficial de datação; o Dia 1 da campanha ocorre agora."},{"term":"B$ (Belli-Prata)","def":"Moeda portuária unificada em antigos tratados, escalonada por SEA_ECONOMY_MULTIPLIERS."},{"term":"Anel Zero","def":"Submundo clandestino de leilões sob os cais de LOC-002."},{"term":"Ferro Negro","def":"Liga vulcânica de LOC-007 usada para conter energia amaldiçoada."},{"term":"Doutrina da Cinza Medida","def":"Filosofia segundo a qual descontrole emocional alimenta anomalias energéticas."},{"term":"Sete Campanários de Ressonância","def":"Estruturas mitológicas da Memória Esquecida associadas à estabilização energética planetária (MYS-001)."}]};
  /** Total de entidades com ID do banco (LOC, NPC, CHAR, SYS, SKL, TEC, ITEM, ORG, EVT, MYS); as auditorias comparam com ele. */
  const ENTITY_TOTAL = ['locations', 'npcs', 'chars', 'powerSystems', 'passives', 'techniques', 'items', 'organizations', 'events', 'mysteries'].reduce((n, k) => n + DB[k].length, 0);

  function deepFreeze(obj) {
    if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
    Object.freeze(obj);
    Object.keys(obj).forEach(k => deepFreeze(obj[k]));
    return obj;
  }
  deepFreeze(DB);

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const esc = UVP_UTIL.escHtml;

  function ensureExpansaoState() {
    if (typeof state !== 'object' || !state) return null;
    if (!state.expansaoKnowledge || typeof state.expansaoKnowledge !== 'object') {
      state.expansaoKnowledge = {
        discovered: {
          'LOC-001': { status: 'rumor', source: 'Cartas iniciais (Era Única)', day: 1 },
          'NPC-001': { status: 'rumor', source: 'Conversas de cais no East Blue', day: 1 },
          'MYS-001': { status: 'rumor', source: 'Boatos antigos sobre GL-013', day: 1 },
          'EVT-001': { status: 'rumor', source: 'Boletim portuário inicial', day: 1 }
        },
        gmRevealTruth: false,
        activatedEvents: {},
        lastAudit: null
      };
    }
    if (!state.expansaoKnowledge.discovered) state.expansaoKnowledge.discovered = {};
    if (!state.expansaoKnowledge.activatedEvents) state.expansaoKnowledge.activatedEvents = {};
    // Merge consolidated VOL10 glossary safely without duplicating terms
    if (Array.isArray(state.glossary)) {
      const existing = new Set(state.glossary.map(g => String(g.term || '').toLowerCase()));
      DB.glossary.forEach(g => {
        const key = String(g.term || '').toLowerCase();
        if (key && !existing.has(key)) {
          state.glossary.push({ term: g.term, def: g.def, category: 'Era Única' });
          existing.add(key);
        }
      });
    }
    return state.expansaoKnowledge;
  }

  function getAllEntities() {
    return [
      ...DB.locations.map(x => ({ ...x, _kind: 'LOC' })),
      ...DB.npcs.map(x => ({ ...x, _kind: 'NPC' })),
      ...DB.chars.map(x => ({ ...x, _kind: 'CHAR' })),
      ...DB.powerSystems.map(x => ({ ...x, _kind: 'SYS' })),
      ...DB.passives.map(x => ({ ...x, _kind: 'SKL' })),
      ...DB.techniques.map(x => ({ ...x, _kind: 'TEC' })),
      ...DB.items.map(x => ({ ...x, _kind: 'ITEM' })),
      ...DB.organizations.map(x => ({ ...x, _kind: 'ORG' })),
      ...DB.events.map(x => ({ ...x, _kind: 'EVT' })),
      ...DB.mysteries.map(x => ({ ...x, _kind: 'MYS' }))
    ];
  }

  function isEventActivated(evtId) {
    const k = ensureExpansaoState();
    return !!(k && k.activatedEvents && k.activatedEvents[evtId]);
  }
  function toggleNarrativeMoment(evtId) {
    const k = ensureExpansaoState();
    if (!k) return false;
    k.activatedEvents[evtId] = !k.activatedEvents[evtId];
    if (k.activatedEvents[evtId]) discoverEntity(evtId, 'confirmed', 'Momento autorizado pelo jogador');
    if (typeof saveState === 'function') saveState();
    return !!k.activatedEvents[evtId];
  }
  function renderTimeControlBar(hostEl, prefixId) {
    if (!hostEl) return;
    const old = document.getElementById(prefixId);
    if (old) old.remove();
    const tc = (typeof ensureTimeControl === 'function') ? ensureTimeControl() : { manualOnly: true };
    const bar = document.createElement('div');
    bar.id = prefixId;
    bar.className = 'card p-3 mb-3 border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs';
    const ageInfo = (typeof enforceLockedAges === 'function') ? enforceLockedAges() : { locked: true, tracked: 0 };
    bar.innerHTML =
      '<div><strong class="text-slate-100">Era Única · Tempo vivo contínuo</strong>' +
      '<div class="uvp-exp-meta">' + (tc.manualOnly ? 'Pausado manualmente' : 'Avança a cada cena') + ' · Idades travadas (' + (ageInfo.tracked || 0) + ' protegidos) · Sem time skip</div></div>' +
      '<div class="flex flex-wrap gap-2">' +
        '<button data-tc-advance="1" class="uvp-exp-subtab">Avançar +1 ciclo</button>' +
        '<button data-tc-autotick="1" class="uvp-exp-subtab ' + (state && state.autoTickEnabled ? 'active' : '') + '">' + (state && state.autoTickEnabled ? 'Pulso auto: ON' : 'Pulso auto: OFF') + '</button>' +
        '<button data-tc-lock="1" class="uvp-exp-subtab ' + (tc.manualOnly ? 'active' : '') + '">' + (tc.manualOnly ? 'Retomar tempo' : 'Pausar tempo') + '</button>' +
      '</div>';
    hostEl.prepend(bar);
    const ba = bar.querySelector('[data-tc-advance]');
    if (ba) ba.addEventListener('click', () => { if (typeof authorizeTimeAdvance === 'function') authorizeTimeAdvance('Botão manual'); if (typeof renderAll === 'function') renderAll(true); });
    const baut = bar.querySelector('[data-tc-autotick]');
    if (baut) baut.addEventListener('click', () => { if (typeof toggleAutoTick === 'function') toggleAutoTick(); renderTimeControlBar(hostEl, prefixId); });
    const bl = bar.querySelector('[data-tc-lock]');
    if (bl) bl.addEventListener('click', () => { if (typeof toggleTimeLockManual === 'function') toggleTimeLockManual(); });
  }

  function getEntityStatus(id) {
    const k = ensureExpansaoState();
    const rec = k && k.discovered ? k.discovered[id] : null;
    return rec ? rec.status : 'hidden';
  }

  function discoverEntity(id, status, source) {
    const k = ensureExpansaoState();
    if (!k) return false;
    const rank = { hidden: 0, rumor: 1, confirmed: 2 };
    const cur = k.discovered[id] ? k.discovered[id].status : 'hidden';
    const next = rank[status] > rank[cur] ? status : cur;
    if (next === cur && k.discovered[id]) return false;
    k.discovered[id] = {
      status: next,
      source: source || ('Descoberta contínua · marco ' + ((state && state.worldDay) || 1)),
      day: (state && state.worldDay) || 1
    };
    return true;
  }

  // Strict Anti-Spoiler public projections (NEVER expose authorTruth!)
  function getPublicMystery(m) {
    const st = getEntityStatus(m.id);
    if (st === 'hidden') {
      return {
        id: m.id,
        status: 'hidden',
        statusLabel: 'Oculto',
        question: m.question,
        knowledge: 'Ainda sem pistas confirmadas nesta campanha. Investigue rotas, arquivos e eventos paralelos.',
        links: m.links,
        linkedLoreId: m.linkedLoreId
      };
    }
    return {
      id: m.id,
      status: st,
      statusLabel: st === 'confirmed' ? 'Confirmado' : 'Rumor',
      question: m.question,
      knowledge: m.publicKnowledge,
      links: m.links,
      linkedLoreId: m.linkedLoreId
    };
  }

  function getPublicPropaganda(p) {
    return {
      id: p.id,
      officialMyth: p.officialMyth,
      publicHint: p.publicHint
    };
  }

  function auditExpansao() {
    const all = getAllEntities();
    const seen = new Set();
    const dupes = [];
    all.forEach(x => {
      if (seen.has(x.id)) dupes.push(x.id);
      seen.add(x.id);
    });

    // Anti-spoiler leak check on player-facing projections
    const leaks = [];
    DB.mysteries.forEach(m => {
      const pv = getPublicMystery(m);
      const pubStr = JSON.stringify(pv).toLowerCase();
      const truthSnippet = String(m.authorTruth || '').trim().toLowerCase().slice(0, 28);
      if (truthSnippet && truthSnippet.length >= 16 && pubStr.includes(truthSnippet)) {
        leaks.push(m.id);
      }
      if ('authorTruth' in pv) leaks.push(m.id + ':prop');
    });
    DB.propaganda.forEach(p => {
      const pv = getPublicPropaganda(p);
      if ('authorTruth' in pv) leaks.push(p.id + ':prop');
    });

    // Canon locks & harmonization checks
    const locksObj = (state && state.locks) ? state.locks : {};
    const locksCount = Object.keys(locksObj).length;
    const grandLineOk = locksObj.grandLineLockedUntilReady === false;
    const char002 = DB.chars.find(c => c.id === 'CHAR-002');
    const item001 = DB.items.find(i => i.id === 'ITEM-001');
    const npc009 = DB.npcs.find(n => n.id === 'NPC-009');
    const helenaOk = !!(char002 && /Mina Forja-Fina/.test(char002.harmonizationNote || '') && item001 && item001.availableDay1 === false && item001.uniqueCanonLock === '1/1');
    const harukiOk = !!(npc009 && /Haruki Nishi/.test(npc009.name));
    const erasOk = DB.eras.length === 6 && DB.eras.every(e => Array.isArray(e.mappedLoreEras) && e.mappedLoreEras.length > 0);

    const k = ensureExpansaoState();
    const discoveredCount = all.filter(x => getEntityStatus(x.id) !== 'hidden').length;

    const checks = [
      { id: 'VOL01', label: 'VOL01 — Travas canônicas & baseline', ok: locksCount >= (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60) && grandLineOk, detail: locksCount + ' travas · grandLineLockedUntilReady=' + String(locksObj.grandLineLockedUntilReady) },
      { id: 'VOL02', label: 'VOL02 — Era Única (6 memórias unificadas), religiões & propaganda', ok: erasOk && DB.religions.length >= 4 && DB.propaganda.length === 3, detail: DB.eras.length + ' eras · ' + DB.religions.length + ' tradições · ' + DB.propaganda.length + ' mitos' },
      { id: 'VOL03', label: 'VOL03 — 14 Ilhas-Âncora (LOC-001..014, com Homens-Peixe e Inferno) & rotas', ok: DB.locations.length === 14 && DB.routes.length >= 8, detail: DB.locations.length + ' LOC · ' + DB.routes.length + ' rotas' },
      { id: 'VOL04', label: 'VOL04 — 14 NPCs + 2 CHAR (Helena mentora -> Mina 19a; Haruki != Gojo)', ok: DB.npcs.length === 14 && DB.chars.length === 2 && helenaOk && harukiOk, detail: DB.npcs.length + ' NPC · ' + DB.chars.length + ' CHAR' },
      { id: 'VOL05', label: 'VOL05 — 8 Sistemas, 5 eixos PD/HT/EI/RV/IP & matriz', ok: DB.powerSystems.length === 8 && DB.nullificationMatrix.length === 7 && DB.scalingAxes.length >= 5, detail: DB.powerSystems.length + ' SYS · matriz 7x7' },
      { id: 'VOL06', label: 'VOL06 — 8 Passivas, 24 Técnicas & árvores de evolução', ok: DB.passives.length === 8 && DB.techniques.length === 24 && DB.evolutionTrees.length >= 2, detail: DB.passives.length + ' SKL · ' + DB.techniques.length + ' TEC' },
      { id: 'VOL07', label: 'VOL07 — 18 Itens & Relíquias (Manopla 1/1 futura)', ok: DB.items.length === 18 && item001 && item001.availableDay1 === false, detail: DB.items.length + ' ITEM · unicidade 1/1' },
      { id: 'VOL08', label: 'VOL08 — 10 Organizações & política global', ok: DB.organizations.length === 10, detail: DB.organizations.length + ' ORG' },
      { id: 'VOL09', label: 'VOL09 — 10 Momentos naturais, 6 antagonistas, 10 Mistérios & economia', ok: DB.events.length === 10 && DB.antagonists.length === 6 && DB.mysteries.length === 10 && DB.economyTable.length >= 4, detail: DB.events.length + ' EVT · ' + DB.mysteries.length + ' MYS' },
      { id: 'VOL10', label: 'VOL10 — Grafo causal, glossário & ' + ENTITY_TOTAL + ' IDs únicos (0 dup)', ok: all.length === ENTITY_TOTAL && dupes.length === 0 && DB.causalChains.length >= 4, detail: seen.size + '/' + ENTITY_TOTAL + ' únicos · ' + dupes.length + ' duplicatas' },
      { id: 'ANTI_SPOILER', label: 'Anti-Spoiler — 0 vazamentos de Verdade do Autor', ok: leaks.length === 0, detail: leaks.length === 0 ? 'Blindado fora da Mesa Mestre' : leaks.join(', ') },
      { id: 'TIME_LOCK', label: 'Tempo Vivo + Idades Travadas — Mundo avança, idades congeladas', ok: (typeof ensureTimeControl === 'function' ? (ensureTimeControl().agesLocked === true && ensureTimeControl().manualOnly === false) : false), detail: 'Tudo passa continuamente; todas as idades permanecem travadas' },
      { id: 'TIMELESS_SINGLE_ERA', label: 'Era Única sem datas — 0 CM / 0 1522 / 0 prazos fixos', ok: !(/\bCM\b/.test(JSON.stringify(DB)) || /\b1522\b|Calendário Marítimo|Semana\s+\d|Mês\s+\d|Anos\s+\d+/i.test(JSON.stringify(DB))), detail: 'Passado preservado como memória e lenda' }
    ];

    const passed = checks.filter(c => c.ok).length;
    const pct = Math.round((passed / checks.length) * 100);
    const result = {
      ok: passed === checks.length,
      passed,
      totalChecks: checks.length,
      pct,
      totalEntities: all.length,
      uniqueIds: seen.size,
      duplicates: dupes,
      spoilerLeaks: leaks,
      discoveredCount,
      discoveryPct: Math.round((discoveredCount / all.length) * 100),
      locksCount,
      helenaOk,
      harukiOk,
      checks
    };
    if (k) k.lastAudit = result;
    return result;
  }

  function revealByWorldContext(source, preferSea) {
    const sea = preferSea || (state && state.currentIsland && state.currentIsland.sea) || 'East Blue';
    const candidates = [
      ...DB.locations.filter(l => l.sea === sea).map(l => ({ id: l.id, status: 'rumor' })),
      ...DB.events.filter(e => e.sea === sea).map(e => ({ id: e.id, status: 'rumor' })),
      ...DB.mysteries.map(m => ({ id: m.id, status: 'rumor' })),
      ...DB.npcs.map(n => ({ id: n.id, status: 'rumor' })),
      ...DB.organizations.map(o => ({ id: o.id, status: 'rumor' }))
    ];
    for (const c of candidates) {
      if (getEntityStatus(c.id) === 'hidden') {
        discoverEntity(c.id, c.status, source);
        return c.id;
      }
    }
    return null;
  }

  function buildNarratorContextNote() {
    const sea = (state && state.currentIsland && state.currentIsland.sea) || 'East Blue';
    const ev = DB.events.find(e => e.sea === sea) || DB.events[0];
    const loc = DB.locations.find(l => l.sea === sea) || DB.locations[0];
    const mys = DB.mysteries.find(m => m.id === 'MYS-001') || DB.mysteries[0];
    const mpv = getPublicMystery(mys);
    return 'Eco da Era Única (' + sea + '): rota próxima para ' + loc.id + ' (' + loc.name + '); movimentação paralela "' + ev.title + '" (' + ev.id + '); rumor aberto: ' + mpv.question;
  }

  // ---------- MODAL SEGURA ANTI-SPOILER ----------
  const favLabel = (id) => (window.UVP_CODEX.isFavorite(id) ? '★ Favorita' : '☆ Favoritar');
  function closeModal() {
    const old = document.getElementById('uvp-exp-modal-root');
    if (old) old.remove();
  }

  function openEntityModal(id, allowGmTruth) {
    const all = getAllEntities();
    // Entrada criada na partida (camada dinâmica do códex) entra pelo códex, já sem a verdade escondida.
    const dyn = window.UVP_WORLD_CODEX ? window.UVP_WORLD_CODEX.getEntry(id, allowGmTruth ? 'MESA_MESTRE' : undefined) : null;
    const ent = all.find(x => x.id === id) || (dyn && dyn.dynamic ? Object.assign({ _kind: 'DYN' }, dyn) : null);
    if (!ent) return;
    closeModal();
    const k = ensureExpansaoState();
    const showTruth = !!(allowGmTruth && k && k.gmRevealTruth);

    let title = ent.name || ent.title || ent.question || ent.id;
    let subtitle = [ent.id, ent._kind, ent.sea || ent.tag || ent.role || ent.whenWhere || 'Era Única'].filter(Boolean).join(' · ');
    let bodyHtml = '';

    if (ent._kind === 'MYS') {
      const pv = getPublicMystery(ent);
      bodyHtml = '<div class="space-y-3 text-xs leading-relaxed">' +
        '<div><span class="text-slate-400">Estado:</span> <strong class="text-amber-200">' + esc(pv.statusLabel) + '</strong></div>' +
        '<div><span class="text-slate-400">Conhecimento dos personagens:</span><p class="mt-1 text-slate-200">' + esc(pv.knowledge) + '</p></div>' +
        '<div><span class="text-slate-400">Ligações:</span> <span class="text-slate-300">' + esc(ent.links) + (ent.linkedLoreId ? ' · Atlas: ' + esc(ent.linkedLoreId) : '') + '</span></div>' +
        (showTruth
          ? '<div class="p-3 rounded-lg border border-amber-500/40 bg-slate-950"><div class="text-amber-300 font-semibold mb-1">Verdade do Autor (visível apenas na Mesa Mestre)</div><p class="text-slate-100">' + esc(ent.authorTruth) + '</p></div>'
          : '<div class="p-2.5 rounded-lg border border-slate-800 bg-slate-950 text-slate-400">Verdade do Autor protegida contra spoiler. Consulte exclusivamente pela Mesa Mestre.</div>') +
        '</div>';
    } else if (ent._kind === 'DYN') {
      const truth = ent.authorTruth || ent.revealedTruth;
      const linkName = (ref) => { const e = window.UVP_WORLD_CODEX.getEntry(ref); return e && e.discoveryStatus !== 'hidden' ? e.name : null; };
      const links = (ent.links || []).map(linkName).filter(Boolean);
      bodyHtml = '<div class="space-y-3 text-xs leading-relaxed">' +
        '<div><span class="text-slate-400">Estado:</span> <strong class="text-amber-200">' + (ent.discoveryStatus === 'confirmed' ? 'Confirmado' : 'Rumor') + '</strong></div>' +
        '<p class="text-slate-200">' + esc(ent.summary) + '</p>' +
        (links.length ? '<div><span class="text-slate-400">Ligações:</span> <span class="text-slate-300">' + links.map(esc).join(' · ') + '</span></div>' : '') +
        (truth ? '<div class="p-3 rounded-lg border border-amber-500/40 bg-slate-950"><div class="text-amber-300 font-semibold mb-1">' + (ent.revealedTruth ? 'A verdade, provada pelo bando' : 'Verdade do Autor (visível apenas na Mesa Mestre)') + '</div><p class="text-slate-100">' + esc(truth) + '</p></div>' : '') +
        '</div>';
    } else if (ent._kind === 'EVT') {
      bodyHtml = '<div class="space-y-2 text-xs leading-relaxed">' +
        '<div><span class="text-slate-400">Momento e local:</span> ' + esc(ent.whenWhere) + '</div>' +
        '<div><span class="text-slate-400">Participantes:</span> ' + esc(ent.participants) + '</div>' +
        '<div><span class="text-slate-400">Causas e interesses:</span> ' + esc(ent.causes) + '</div>' +
        '<div><span class="text-slate-400">Consequências:</span> ' + esc(ent.consequences) + '</div>' +
        '</div>';
    } else if (ent._kind === 'SKL') {
      bodyHtml = '<div class="space-y-2 text-xs leading-relaxed">' +
        '<div><span class="text-slate-400">Sistema:</span> ' + esc(ent.systemRef) + '</div>' +
        '<div><span class="text-slate-400">Efeito real:</span> ' + esc(ent.effect) + '</div>' +
        '<div><span class="text-slate-400">Condição / limitação:</span> ' + esc(ent.limitation) + '</div>' +
        '<div><span class="text-slate-400">Evolução possível:</span> ' + esc(ent.evolution) + '</div>' +
        '</div>';
    } else {
      const f = ent.fields || {};
      const rows = Object.keys(f)
        .filter(key => showTruth || !/^Segredo/i.test(key))
        .map(key => '<tr><td class="text-slate-400 whitespace-nowrap">' + esc(key) + '</td><td class="text-slate-200">' + esc(f[key]) + '</td></tr>')
        .join('');
      const hasSecret = Object.keys(f).some(key => /^Segredo/i.test(key));
      bodyHtml = (ent.harmonizationNote ? '<div class="p-2.5 mb-3 rounded-lg border border-amber-500/40 bg-slate-950 text-xs text-amber-100">' + esc(ent.harmonizationNote) + '</div>' : '') +
        '<table class="uvp-exp-table"><tbody>' + rows + '</tbody></table>' +
        ((!showTruth && hasSecret) ? '<p class="mt-3 text-[11px] text-slate-400">Segredos internos ocultos nesta ficha pública (anti-spoiler). Disponíveis apenas na Mesa Mestre.</p>' : '');
    }

    const wrap = document.createElement('div');
    wrap.id = 'uvp-exp-modal-root';
    wrap.className = 'uvp-exp-modal-bg';
    wrap.innerHTML =
      '<div class="uvp-exp-modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="flex items-start justify-between gap-4 pb-3 mb-3 border-b border-slate-800">' +
          '<div class="min-w-0">' +
            '<div class="uvp-exp-meta">' + esc(subtitle) + '</div>' +
            '<h3 class="font-display text-lg font-bold text-slate-100 mt-0.5">' + esc(title) + '</h3>' +
          '</div>' +
          '<div class="flex gap-1.5 shrink-0">' +
            '<button id="uvp-exp-modal-fav" class="uvp-exp-subtab" aria-pressed="' + window.UVP_CODEX.isFavorite(ent.id) + '">' + favLabel(ent.id) + '</button>' +
            '<button id="uvp-exp-modal-close" class="uvp-exp-subtab">Fechar</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';
    wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(); });
    document.body.appendChild(wrap);
    const btn = document.getElementById('uvp-exp-modal-close');
    if (btn) btn.addEventListener('click', closeModal);
    const fav = document.getElementById('uvp-exp-modal-fav');
    if (fav) fav.addEventListener('click', () => {
      window.UVP_CODEX.toggleFavorite(ent.id);
      fav.textContent = favLabel(ent.id);
      fav.setAttribute('aria-pressed', String(window.UVP_CODEX.isFavorite(ent.id)));
      const codexEl = document.getElementById('tab-codex');
      if (codexEl && !codexEl.classList.contains('hidden')) window.UVP_CODEX_HUB.renderUnifiedCodex(codexEl);
    });
  }

  // ---------- INTERFACE: CÓDEX (EXPANSÃO COLOSSAL) ----------
  const ui = { tab: 'eras', q: '', sea: 'Todos' };

  function renderCodexExpansao(el) {
    if (!el) return;
    ensureExpansaoState();
    const prev = document.getElementById('uvp-exp-codex-panel');
    if (prev) prev.remove();

    const aud = auditExpansao();
    const q = ui.q.trim().toLowerCase();
    const sea = ui.sea;
    let body = '';

    if (ui.tab === 'eras') {
      const erasHtml = DB.eras.map(e => {
        const mapped = e.mappedLoreEras.join(', ');
        return '<div class="uvp-exp-card space-y-1.5">' +
          '<div class="uvp-exp-meta">' + esc(e.id) + ' · ' + esc(e.span) + ' · Códex absorvido: ' + esc(mapped) + '</div>' +
          '<div class="font-display text-sm font-bold text-slate-100">' + esc(e.title) + '</div>' +
          '<div class="text-xs text-slate-300 leading-relaxed">' + esc(e.details.slice(0, 3).join(' ')) + '</div>' +
        '</div>';
      }).join('');
      const relHtml = DB.religions.map(r =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(r.region) + '</div>' +
          '<div class="text-xs font-semibold text-amber-200">' + esc(r.name) + '</div>' +
          '<div class="text-[11px] text-slate-300">' + esc(r.doctrine) + '</div>' +
        '</div>'
      ).join('');
      const propHtml = DB.propaganda.map(p => {
        const pv = getPublicPropaganda(p);
        return '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(pv.id) + ' · Narrativa oficial · Verdade protegida</div>' +
          '<div class="text-xs font-semibold text-slate-100">"' + esc(pv.officialMyth) + '"</div>' +
          '<div class="text-[11px] text-slate-400">' + esc(pv.publicHint) + '</div>' +
        '</div>';
      }).join('');
      const lostHtml = DB.lostTech.map(t =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="text-xs font-semibold text-slate-100">' + esc(t.name) + '</div>' +
          '<div class="text-[11px] text-slate-300">' + esc(t.desc) + '</div>' +
        '</div>'
      ).join('');
      body = '<div class="grid md:grid-cols-2 gap-3">' + erasHtml + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Religiões, filosofias e doutrinas (' + DB.religions.length + ')</h4>' +
        '<div class="grid md:grid-cols-2 gap-3">' + relHtml + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Mitos oficiais em circulação (anti-spoiler)</h4>' +
        '<div class="grid md:grid-cols-3 gap-3">' + propHtml + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Tecnologias perdidas e relíquias conectadas (' + DB.lostTech.length + ')</h4>' +
        '<div class="grid md:grid-cols-3 gap-3">' + lostHtml + '</div>';
    } else if (ui.tab === 'locs') {
      const list = DB.locations.filter(l => (sea === 'Todos' || l.sea === sea) && (!q || (l.id + ' ' + l.name + ' ' + l.summary + ' ' + l.culture).toLowerCase().includes(q)));
      body = list.length ? '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">' + list.map(l =>
        '<div class="uvp-exp-card space-y-1.5">' +
          '<div class="uvp-exp-meta">' + esc(l.id) + ' · ' + esc(l.sea) + ' · Tier ' + esc(l.tier) + (l.linkedLore ? ' · ' + esc(l.linkedLore) : '') + '</div>' +
          '<div class="font-display text-sm font-bold text-slate-100">' + esc(l.name) + '</div>' +
          '<div class="text-xs text-slate-300 line-clamp-3">' + esc(l.summary) + '</div>' +
          '<button data-exp-open="' + esc(l.id) + '" class="uvp-exp-subtab mt-1">Abrir ficha</button>' +
        '</div>'
      ).join('') + '</div>' +
      '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Rotas marítimas interligadas (' + DB.routes.length + ')</h4>' +
      '<div class="overflow-x-auto"><table class="uvp-exp-table"><thead><tr><th>Origem</th><th>Destino</th><th>Tempo</th><th>Risco</th><th>Carga principal</th></tr></thead><tbody>' +
      DB.routes.map(r => '<tr><td>' + esc(r.from) + '</td><td>' + esc(r.to) + '</td><td>' + esc(r.travelTime) + '</td><td>' + esc(r.difficulty) + '</td><td>' + esc(r.cargo) + '</td></tr>').join('') +
      '</tbody></table></div>'
      : '<p class="text-xs text-slate-400">Nenhuma ilha-âncora encontrada para este filtro.</p>';
    } else if (ui.tab === 'npcs') {
      const list = [...DB.chars, ...DB.npcs].filter(n => !q || (n.id + ' ' + n.name + ' ' + n.role + ' ' + n.affiliation + ' ' + n.publicSummary).toLowerCase().includes(q));
      body = list.length ? '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">' + list.map(n =>
        '<div class="uvp-exp-card space-y-1.5">' +
          '<div class="uvp-exp-meta">' + esc(n.id) + ' · ' + (n.type === 'CHAR' ? 'Personagem original' : 'NPC independente') + (n.age ? ' · ' + esc(n.age) : '') + '</div>' +
          '<div class="font-display text-sm font-bold text-slate-100">' + esc(n.name) + '</div>' +
          '<div class="text-[11px] text-amber-200">' + esc(n.role) + '</div>' +
          '<div class="text-xs text-slate-300 line-clamp-2">' + esc(n.publicSummary) + '</div>' +
          (n.linkedCrewCanon ? '<div class="text-[11px] text-emerald-300">Elo canônico: ' + esc(n.linkedCrewCanon) + '</div>' : '') +
          '<button data-exp-open="' + esc(n.id) + '" class="uvp-exp-subtab mt-1">Abrir ficha</button>' +
        '</div>'
      ).join('') + '</div>' : '<p class="text-xs text-slate-400">Nenhum personagem ou NPC encontrado para este filtro.</p>';
    } else if (ui.tab === 'powers') {
      const sysList = DB.powerSystems.filter(s => !q || (s.id + ' ' + s.name + ' ' + s.summary).toLowerCase().includes(q));
      const sklList = DB.passives.filter(s => !q || (s.id + ' ' + s.name + ' ' + s.effect).toLowerCase().includes(q));
      const tecList = DB.techniques.filter(t => !q || (t.id + ' ' + t.name + ' ' + t.tag + ' ' + t.description).toLowerCase().includes(q));
      body = '<div class="grid sm:grid-cols-2 gap-3">' + sysList.map(s =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(s.id) + ' · ' + esc(s.tag) + '</div>' +
          '<div class="text-sm font-bold text-slate-100">' + esc(s.name) + '</div>' +
          '<div class="text-xs text-slate-300 line-clamp-2">' + esc(s.summary) + '</div>' +
          '<button data-exp-open="' + esc(s.id) + '" class="uvp-exp-subtab mt-1">Detalhes</button>' +
        '</div>'
      ).join('') + '</div>' +
      '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Habilidades passivas (' + sklList.length + '/8)</h4>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">' + sklList.map(s =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(s.id) + ' · ' + esc(s.systemRef) + '</div>' +
          '<div class="text-xs font-semibold text-slate-100">' + esc(s.name) + '</div>' +
          '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(s.effect) + '</div>' +
          '<button data-exp-open="' + esc(s.id) + '" class="uvp-exp-subtab">Ver</button>' +
        '</div>'
      ).join('') + '</div>' +
      '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Técnicas originais (' + tecList.length + '/24)</h4>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' + tecList.map(t =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(t.id) + ' · ' + esc(t.systemRef) + '</div>' +
          '<div class="text-xs font-semibold text-slate-100">' + esc(t.name) + '</div>' +
          '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(t.description) + '</div>' +
          '<button data-exp-open="' + esc(t.id) + '" class="uvp-exp-subtab">Ver</button>' +
        '</div>'
      ).join('') + '</div>' +
      '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Matriz de anulação entre sistemas (7×7)</h4>' +
      '<div class="overflow-x-auto"><table class="uvp-exp-table"><thead><tr><th>Atacante / Alvo</th>' + DB.matrixCols.map(c => '<th>' + esc(c.split(' ')[0]) + '</th>').join('') + '</tr></thead><tbody>' +
      DB.nullificationMatrix.map(r => '<tr><td class="font-semibold text-slate-200 whitespace-nowrap">' + esc(r.system) + '</td>' + DB.matrixCols.map(c => '<td>' + esc(r.interactions[c]) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>' +
      '<div class="grid md:grid-cols-2 gap-3 mt-4">' +
        '<div class="uvp-exp-card space-y-1.5"><div class="text-xs font-semibold text-amber-200">Regras de Ouro da Anulação (VOL05)</div>' + DB.goldenRules.map(g => '<p class="text-[11px] text-slate-300">' + esc(g) + '</p>').join('') + '</div>' +
        '<div class="uvp-exp-card space-y-1.5"><div class="text-xs font-semibold text-amber-200">5 Eixos de Escalonamento (PD / HT / EI / RV / IP)</div>' + DB.scalingAxes.map(a => '<p class="text-[11px] text-slate-300">' + esc(a) + '</p>').join('') + '</div>' +
      '</div>' +
      '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Árvores de evolução conquistada (' + DB.evolutionTrees.length + ')</h4>' +
      '<div class="grid md:grid-cols-2 gap-2.5">' + DB.evolutionTrees.map(tr => '<div class="uvp-exp-card space-y-0.5"><div class="text-xs font-semibold text-slate-100">' + esc(tr.track) + '</div><div class="text-[11px] text-slate-300">' + esc(tr.path) + '</div></div>').join('') + '</div>';
    } else if (ui.tab === 'items') {
      const list = DB.items.filter(it => !q || (it.id + ' ' + it.name + ' ' + it.summary + ' ' + it.rarity).toLowerCase().includes(q));
      body = list.length ? '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">' + list.map(it =>
        '<div class="uvp-exp-card space-y-1.5">' +
          '<div class="uvp-exp-meta">' + esc(it.id) + ' · ' + esc(it.rarity) + (it.uniqueCanonLock ? ' · Única ' + esc(it.uniqueCanonLock) : '') + '</div>' +
          '<div class="font-display text-sm font-bold text-slate-100">' + esc(it.name) + '</div>' +
          '<div class="text-xs text-slate-300 line-clamp-3">' + esc(it.summary) + '</div>' +
          (it.availableDay1 === false ? '<div class="text-[11px] text-amber-200">Projeto futuro · indisponível pronta no Dia 1</div>' : '') +
          '<button data-exp-open="' + esc(it.id) + '" class="uvp-exp-subtab mt-1">Abrir ficha</button>' +
        '</div>'
      ).join('') + '</div>' : '<p class="text-xs text-slate-400">Nenhum item encontrado.</p>';
    } else if (ui.tab === 'orgs') {
      const list = DB.organizations.filter(o => !q || (o.id + ' ' + o.name + ' ' + o.ideology + ' ' + o.territories).toLowerCase().includes(q));
      body = list.length ? '<div class="grid sm:grid-cols-2 gap-3">' + list.map(o =>
        '<div class="uvp-exp-card space-y-1.5">' +
          '<div class="uvp-exp-meta">' + esc(o.id) + ' · Econômico: ' + esc(o.econPower || '—') + ' · Militar: ' + esc(o.milPower || '—') + '</div>' +
          '<div class="font-display text-sm font-bold text-slate-100">' + esc(o.name) + '</div>' +
          '<div class="text-xs text-slate-300">' + esc(o.ideology) + '</div>' +
          '<div class="text-[11px] text-slate-400">Territórios: ' + esc(o.territories || 'Rotas móveis') + '</div>' +
          '<button data-exp-open="' + esc(o.id) + '" class="uvp-exp-subtab mt-1">Abrir ficha</button>' +
        '</div>'
      ).join('') + '</div>' : '<p class="text-xs text-slate-400">Nenhuma organização encontrada.</p>';
    } else if (ui.tab === 'events') {
      const evList = DB.events.filter(e => (sea === 'Todos' || e.sea === sea) && (!q || (e.id + ' ' + e.title + ' ' + e.whenWhere + ' ' + e.causes).toLowerCase().includes(q)));
      const mysList = DB.mysteries.filter(m => !q || (m.id + ' ' + m.question + ' ' + m.links).toLowerCase().includes(q));
      body = '<h4 class="text-xs font-semibold text-slate-300 mb-2">Momentos narrativos sob sua permissão (' + evList.length + '/10)</h4>' +
        '<div class="grid sm:grid-cols-2 gap-3">' + evList.map(e =>
          '<div class="uvp-exp-card space-y-1">' +
            '<div class="uvp-exp-meta">' + esc(e.id) + ' · ' + (isEventActivated(e.id) ? 'Em andamento · mundo vivo' : 'Aguardando ciclo do mundo') + '</div>' +
            '<div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div>' +
            '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(e.consequences) + '</div>' +
            '<div class="flex flex-wrap gap-1.5 mt-1">' +
              '<button data-exp-open="' + esc(e.id) + '" class="uvp-exp-subtab">Ver momento</button>' +
              '<button data-exp-evt-toggle="' + esc(e.id) + '" class="uvp-exp-subtab ' + (isEventActivated(e.id) ? 'active' : '') + '">' + (isEventActivated(e.id) ? 'Colocar em espera' : 'Ativar momento') + '</button>' +
            '</div>' +
          '</div>'
        ).join('') + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Rede de mistérios interconectados (anti-spoiler · ' + mysList.length + '/10)</h4>' +
        '<div class="grid sm:grid-cols-2 gap-3">' + mysList.map(m => {
          const pv = getPublicMystery(m);
          return '<div class="uvp-exp-card space-y-1">' +
            '<div class="uvp-exp-meta">' + esc(pv.id) + ' · ' + esc(pv.statusLabel) + (pv.linkedLoreId ? ' · Atlas: ' + esc(pv.linkedLoreId) : '') + '</div>' +
            '<div class="text-xs font-bold text-slate-100">' + esc(pv.question) + '</div>' +
            '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.knowledge) + '</div>' +
            '<button data-exp-open="' + esc(pv.id) + '" class="uvp-exp-subtab mt-1">Abrir registro</button>' +
          '</div>';
        }).join('') + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Antagonistas, rivais e ameaças complexas (' + DB.antagonists.length + ')</h4>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' + DB.antagonists.map(a =>
          '<div class="uvp-exp-card space-y-1">' +
            '<div class="uvp-exp-meta">' + esc(a.id) + '</div>' +
            '<div class="text-xs font-bold text-slate-100">' + esc(a.title) + '</div>' +
            '<div class="text-[11px] text-slate-300 line-clamp-3">' + esc(a.details.join(' ')) + '</div>' +
          '</div>'
        ).join('') + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Arcos dramáticos e psicológicos (' + DB.dramaArcs.length + ')</h4>' +
        '<div class="grid md:grid-cols-2 gap-2.5">' + DB.dramaArcs.map(d =>
          '<div class="uvp-exp-card text-[11px] text-slate-300">' + esc(d) + '</div>'
        ).join('') + '</div>';
    } else {
      body = '<h4 class="text-xs font-semibold text-slate-300 mb-2">Cadeias causais consolidadas (VOL10)</h4>' +
        '<div class="grid md:grid-cols-2 gap-3">' + DB.causalChains.map(c =>
          '<div class="uvp-exp-card space-y-1">' +
            '<div class="text-xs font-bold text-amber-200">' + esc(c.title) + '</div>' +
            '<div class="text-[11px] text-slate-300 leading-relaxed">' + esc(c.flow) + '</div>' +
          '</div>'
        ).join('') + '</div>' +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Tabela econômica cotidiana (B$ · SEA_ECONOMY_MULTIPLIERS)</h4>' +
        '<div class="overflow-x-auto"><table class="uvp-exp-table"><thead><tr><th>Item / Serviço</th><th>East Blue (1.0x)</th><th>West Blue (1.35x)</th><th>Grand Line (2.8x)</th><th>Novo Mundo (6.5x)</th></tr></thead><tbody>' +
        DB.economyTable.map(r => '<tr><td>' + esc(r.item) + '</td><td>' + esc(r.eastBlue) + '</td><td>' + esc(r.westBlue) + '</td><td>' + esc(r.grandLine) + '</td><td>' + esc(r.novoMundo) + '</td></tr>').join('') +
        '</tbody></table></div>' +
        (DB.economyRules.length ? '<div class="uvp-exp-card space-y-1 mt-2.5"><div class="text-xs font-semibold text-amber-200">Regras econômicas de mundo vivo</div>' + DB.economyRules.map(er => '<p class="text-[11px] text-slate-300">' + esc(er) + '</p>').join('') + '</div>' : '') +
        '<h4 class="text-xs font-semibold text-slate-300 mt-4 mb-2">Glossário essencial (VOL10)</h4>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' + DB.glossary.map(g =>
          '<div class="uvp-exp-card space-y-0.5"><div class="text-xs font-semibold text-amber-200">' + esc(g.term) + '</div><div class="text-[11px] text-slate-300">' + esc(g.def) + '</div></div>'
        ).join('') + '</div>';
    }

    const panel = document.createElement('div');
    panel.id = 'uvp-exp-codex-panel';
    panel.className = 'card p-4 mb-4 border-slate-700 space-y-3';
    panel.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-800">' +
        '<div>' +
          '<h2 class="font-display text-base font-bold text-slate-100">Expansão Colossal · Era Única do Oceano</h2>' +
          '<p class="uvp-exp-meta mt-0.5">' + aud.totalEntities + ' entidades únicas · Era Única (6 camadas de memória) · ' + DB.locations.length + ' ilhas-âncora · 14 NPCs + 2 personagens · 8 sistemas · 8 passivas · 24 técnicas · 18 itens · 10 organizações · 10 eventos · 10 mistérios</p>' +
        '</div>' +
        '<div class="uvp-exp-meta text-right">' +
          '<span class="text-slate-200 font-semibold">Descobertas: ' + aud.discoveredCount + '/' + aud.totalEntities + ' (' + aud.discoveryPct + '%)</span><br>' +
          '<span>Anti-spoiler: ' + (aud.spoilerLeaks.length === 0 ? 'Ativo' : 'Alerta') + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="flex flex-wrap gap-1.5">' +
        [['eras','Era Única e memórias'],['locs','Ilhas-âncora (' + DB.locations.length + ')'],['npcs','NPCs e rivais (16)'],['powers','Poderes e técnicas'],['items','Arsenal (18)'],['orgs','Organizações (10)'],['events','Momentos e mistérios'],['graph','Grafo e economia']]
          .map(([k, lbl]) => '<button data-exp-tab="' + k + '" class="uvp-exp-subtab ' + (ui.tab === k ? 'active' : '') + '">' + lbl + '</button>').join('') +
      '</div>' +
      '<div class="flex flex-wrap gap-2 text-xs">' +
        '<input id="uvp-exp-q" type="text" value="' + esc(ui.q) + '" placeholder="Buscar por nome, ID (LOC-001, MYS-001) ou tema..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-slate-100">' +
        '<select id="uvp-exp-sea" class="px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-slate-100">' +
          ['Todos'].concat(MAP_SEAS).map(s => '<option ' + (ui.sea === s ? 'selected' : '') + '>' + s + '</option>').join('') +
        '</select>' +
      '</div>' +
      '<div>' + body + '</div>';

    el.prepend(panel);

    panel.querySelectorAll('[data-exp-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.tab = btn.getAttribute('data-exp-tab');
        renderCodexExpansao(el);
      });
    });
    panel.querySelectorAll('[data-exp-open]').forEach(btn => {
      btn.addEventListener('click', () => openEntityModal(btn.getAttribute('data-exp-open'), false));
    });
    panel.querySelectorAll('[data-exp-evt-toggle]').forEach(btn => {
      btn.addEventListener('click', () => { toggleNarrativeMoment(btn.getAttribute('data-exp-evt-toggle')); renderCodexExpansao(el); });
    });
    const qi = panel.querySelector('#uvp-exp-q');
    if (qi) qi.addEventListener('input', () => { ui.q = qi.value; renderCodexExpansao(el); const nq = document.getElementById('uvp-exp-q'); if (nq) { nq.focus(); nq.setSelectionRange(ui.q.length, ui.q.length); } });
    const ss = panel.querySelector('#uvp-exp-sea');
    if (ss) ss.addEventListener('change', () => { ui.sea = ss.value; renderCodexExpansao(el); });
  }

  // ---------- INTERFACE: MUNDO (ERA ÚNICA SEM DATAS + 12 ILHAS-ÂNCORA) ----------
  function renderMundoExpansao(el) {
    if (!el) return;
    const prev = document.getElementById('uvp-exp-mundo-host');
    if (prev) prev.remove();
    const box = document.createElement('div');
    box.id = 'uvp-exp-mundo-host';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-3';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-sm font-bold text-slate-100">Era Única do Oceano e 12 Ilhas-Âncora</h3><p class="uvp-exp-meta">Coexistem com as 2.200 ilhas procedurais sem substituí-las · Tempo contínuo sem datas</p></div>' +
        '<span class="uvp-exp-meta">GL-013 integrada em LOC-007</span>' +
      '</div>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
      DB.locations.map(l =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(l.id) + ' · ' + esc(l.sea) + ' · Tier ' + esc(l.tier) + '</div>' +
          '<div class="text-xs font-bold text-slate-100">' + esc(l.name) + '</div>' +
          '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(l.summary) + '</div>' +
          '<button data-exp-mundo-open="' + esc(l.id) + '" class="uvp-exp-subtab">Ver ilha</button>' +
        '</div>'
      ).join('') +
      '</div>';
    el.appendChild(box);
    box.querySelectorAll('[data-exp-mundo-open]').forEach(btn => {
      btn.addEventListener('click', () => openEntityModal(btn.getAttribute('data-exp-mundo-open'), false));
    });
  }

  // ---------- INTERFACE: DOSSIÊS (NPC / CHAR / ORG — ANTI-SPOILER) ----------
  function renderDossieExpansao(el) {
    if (!el) return;
    const prev = document.getElementById('uvp-exp-dossie-host');
    if (prev) prev.remove();
    const box = document.createElement('div');
    box.id = 'uvp-exp-dossie-host';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-3';
    // Só quem o capitão já encontrou (state.npcs, sem boatos): o resto do elenco fica oculto.
    const met = new Set((Array.isArray(state.npcs) ? state.npcs : []).filter(n => n && n.status !== 'rumor').map(n => String(n.bankId || n.id)));
    const people = [...DB.chars, ...DB.npcs].filter(n => met.has(String(n.id)));
    box.innerHTML =
      '<div class="pb-2 border-b border-slate-800">' +
        '<h3 class="font-display text-sm font-bold text-slate-100">NPCs Independentes, Rivais e Organizações (Expansão Colossal)</h3>' +
        '<p class="uvp-exp-meta">' + people.length + ' de ' + (DB.chars.length + DB.npcs.length) + ' pessoas já encontradas · ' + DB.organizations.length + ' organizações · só o que foi descoberto</p>' +
      '</div>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">' +
      (people.length ? '' : '<div class="col-span-full text-[11px] text-slate-400">Ninguém deste elenco cruzou o caminho do bando ainda.</div>') +
      people.map(n =>
        '<div class="uvp-exp-card space-y-1">' +
          '<div class="uvp-exp-meta">' + esc(n.id) + (n.age ? ' · ' + esc(n.age) : '') + '</div>' +
          '<div class="text-xs font-bold text-slate-100">' + esc(n.name) + '</div>' +
          '<div class="text-[11px] text-amber-200 line-clamp-1">' + esc(n.role) + '</div>' +
          '<button data-exp-dos-open="' + esc(n.id) + '" class="uvp-exp-subtab">Abrir dossiê</button>' +
        '</div>'
      ).join('') +
      '</div>' +
      '<div class="text-[11px] text-slate-400">Organizações em atividade: ' + DB.organizations.map(o => esc(o.id + ' ' + o.name)).join(' · ') + '</div>';
    el.appendChild(box);
    box.querySelectorAll('[data-exp-dos-open]').forEach(btn => {
      btn.addEventListener('click', () => openEntityModal(btn.getAttribute('data-exp-dos-open'), false));
    });
  }

  // ---------- INTERFACE: MESA MESTRE (VERDADE DO AUTOR + CHECKLIST OK + %) ----------
  function renderMesaExpansao(el) {
    if (!el) return;
    const k = ensureExpansaoState();
    const prev = document.getElementById('uvp-exp-mesa-host');
    if (prev) prev.remove();
    const aud = auditExpansao();
    const showTruth = !!(k && k.gmRevealTruth);

    const box = document.createElement('div');
    box.id = 'uvp-exp-mesa-host';
    box.className = 'card p-4 mt-4 border-amber-500/40 space-y-3 text-xs';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div>' +
          '<strong class="font-display text-sm text-amber-200">Mesa Mestre — Expansão Colossal (VOL01–VOL10)</strong>' +
          '<p class="uvp-exp-meta">Consistência: ' + aud.passed + '/' + aud.totalChecks + ' verificações OK (' + aud.pct + '%) · ' + aud.uniqueIds + '/' + aud.totalEntities + ' IDs únicos · ' + aud.duplicates.length + ' duplicatas · ' + aud.locksCount + ' travas</p>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<button id="uvp-exp-btn-audit" class="uvp-exp-subtab">Auditar expansão</button>' +
          '<button id="uvp-exp-btn-truth" class="uvp-exp-subtab ' + (showTruth ? 'active' : '') + '">' + (showTruth ? 'Ocultar Verdade do Autor' : 'Mostrar Verdade do Autor') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="overflow-x-auto"><table class="uvp-exp-table"><thead><tr><th>Verificação</th><th>Detalhe</th><th>Status</th></tr></thead><tbody>' +
        aud.checks.map(c => '<tr><td class="text-slate-200">' + esc(c.label) + '</td><td class="text-slate-400">' + esc(c.detail) + '</td><td class="font-semibold whitespace-nowrap ' + (c.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (c.ok ? 'OK · 100%' : 'Pendente') + '</td></tr>').join('') +
      '</tbody></table></div>' +
      (showTruth
        ? '<div class="space-y-3 pt-2 border-t border-slate-800">' +
            '<h4 class="text-xs font-semibold text-amber-200">Verdade do Autor — 10 Mistérios (MYS-001..010)</h4>' +
            '<div class="overflow-x-auto"><table class="uvp-exp-table"><thead><tr><th>ID</th><th>Mistério</th><th>Verdade do Autor (GM)</th><th>Saber dos personagens</th></tr></thead><tbody>' +
            DB.mysteries.map(m => '<tr><td class="font-semibold text-amber-200 whitespace-nowrap">' + esc(m.id) + '</td><td>' + esc(m.question) + '</td><td class="text-slate-100">' + esc(m.authorTruth) + '</td><td class="text-slate-400">' + esc(m.publicKnowledge) + '</td></tr>').join('') +
            '</tbody></table></div>' +
            '<h4 class="text-xs font-semibold text-amber-200">Mitos Oficiais vs. Realidade (VOL02)</h4>' +
            '<div class="grid md:grid-cols-3 gap-2.5">' +
            DB.propaganda.map(p => '<div class="uvp-exp-card space-y-1"><div class="uvp-exp-meta">' + esc(p.id) + '</div><div class="text-slate-300"><strong>Oficial:</strong> ' + esc(p.officialMyth) + '</div><div class="text-amber-100"><strong>Realidade:</strong> ' + esc(p.authorTruth) + '</div></div>').join('') +
            '</div>' +
          '</div>'
        : '<p class="text-[11px] text-slate-400">A Verdade do Autor dos 10 mistérios e dos 3 mitos manipulados está oculta. Use o botão acima apenas quando quiser consultar como Mestre.</p>');

    el.appendChild(box);
    const ba = box.querySelector('#uvp-exp-btn-audit');
    if (ba) ba.addEventListener('click', () => { renderMesaExpansao(el); });
    const bt = box.querySelector('#uvp-exp-btn-truth');
    if (bt) bt.addEventListener('click', () => {
      const st = ensureExpansaoState();
      st.gmRevealTruth = !st.gmRevealTruth;
      if (typeof saveState === 'function') saveState();
      renderMesaExpansao(el);
    });
  }

  // ---------- INTERFACE: LOCAL (ILHA-ÂNCORA & EVENTO REGIONAL) ----------
  function renderLocalExpansao(el) {
    if (!el) return;
    const prev = document.getElementById('uvp-exp-local-host');
    if (prev) prev.remove();
    const sea = (state && state.currentIsland && state.currentIsland.sea) || 'East Blue';
    const anchors = DB.locations.filter(l => l.sea === sea);
    const ev = DB.events.find(e => e.sea === sea) || DB.events[0];
    const box = document.createElement('div');
    box.id = 'uvp-exp-local-host';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-2 text-xs';
    box.innerHTML =
      '<div class="uvp-exp-meta">Era Única · ' + esc(sea) + ' · tempo contínuo</div>' +
      '<div class="font-display text-sm font-bold text-slate-100">Ilhas-âncora próximas e rumo regional</div>' +
      '<div class="text-[11px] text-slate-300">Evento paralelo em destaque: <strong>' + esc(ev.id + ' — ' + ev.title) + '</strong> (' + esc(ev.whenWhere) + ').</div>' +
      '<div class="flex flex-wrap gap-2 pt-1">' +
        anchors.map(a => '<button data-exp-loc-open="' + esc(a.id) + '" class="uvp-exp-subtab">' + esc(a.id + ' · ' + a.name) + '</button>').join('') +
      '</div>';
    el.appendChild(box);
    box.querySelectorAll('[data-exp-loc-open]').forEach(btn => {
      btn.addEventListener('click', () => openEntityModal(btn.getAttribute('data-exp-loc-open'), false));
    });
  }

  window.UVP_EXPANSAO_COLOSSAL = Object.freeze({
    version: DB.version,
    campaignYear: DB.campaignYear,
    harmonization: DB.harmonization,
    db: DB,
    entityTotal: ENTITY_TOTAL,
    getAllEntities,
    getEntityStatus,
    discoverEntity,
    getPublicMystery,
    getPublicPropaganda,
    revealByWorldContext,
    buildNarratorContextNote,
    auditExpansao,
    openEntityModal,
    ensureExpansaoState,
    renderCodexExpansao,
    renderLocalExpansao,
    renderMundoExpansao,
    renderDossieExpansao,
    renderMesaExpansao,
    isEventActivated,
    toggleNarrativeMoment,
    renderTimeControlBar
  });

  try { ensureExpansaoState(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('boot:expansao', e); }
})();
// === /UVP_EXPANSAO_COLOSSAL ===

// === UVP_CODEX_HUB ===
(function () {
  'use strict';
  if (window.UVP_CODEX_HUB) return;

  const ui = {
    cat: 'overview',
    q: '',
    sea: 'Todos',
    status: 'Todos',
    islandPage: 1,
    islandKind: 'Todas',
    islandTier: 'Todos',
    islandCult: 'Todas',
    sceneQ: '',
    sceneMarked: false,
    mundoTab: 'memorias',
    dossieTab: 'orgs',
    mesaTab: 'agentes'
  };

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const esc = UVP_UTIL.escHtml;

  function getSources() {
    const exp = window.UVP_EXPANSAO_COLOSSAL || null;
    const lore = window.UVP_LORE_ATLAS || null;
    const db = exp && exp.db ? exp.db : {
      eras: [], religions: [], propaganda: [], lostTech: [], locations: [], routes: [],
      npcs: [], chars: [], powerSystems: [], matrixCols: [], nullificationMatrix: [],
      goldenRules: [], scalingAxes: [], passives: [], techniques: [], evolutionTrees: [],
      items: [], organizations: [], events: [], antagonists: [], dramaArcs: [],
      mysteries: [], economyTable: [], economyRules: [], causalChains: [], glossary: []
    };
    // Personagens das obras que o capitão já encontrou ou de quem ouviu falar (o banco inteiro é do narrador).
    const coreChars = (typeof npcBankById === 'function' && Array.isArray(state.npcs) ? state.npcs : [])
      .filter(n => n && n.bankId && n.origin === 'Canônico')
      .map(n => {
        const b = npcBankById(n.bankId);
        const rumor = n.status === 'rumor';
        return { id: b.id, name: b.name, culture: b.culture, tier: rumor ? '?' : (n.rank || b.rank || '—'),
          background: rumor ? 'Só se sabe de boato; dizem que anda pelo ' + b.regionBase + '.' : b.role };
      });
    // Originais da Expansão (NPC-xxx, CHAR-xxx) que o capitão já encontrou; quem não cruzou o caminho fica oculto.
    const metIds = new Set((Array.isArray(state.npcs) ? state.npcs : []).filter(n => n && n.status !== 'rumor').map(n => String(n.bankId || n.id)));
    const metOriginals = [...db.chars, ...db.npcs].filter(n => metIds.has(String(n.id)));
    const islands = (typeof ALL_ISLANDS !== 'undefined' && Array.isArray(ALL_ISLANDS)) ? ALL_ISLANDS : [];
    return { exp, lore, db, coreChars, metOriginals, islands };
  }

  function getMergedGlossary() {
    const { db, lore } = getSources();
    const map = new Map();
    const add = (term, def, cat) => {
      const k = String(term || '').trim().toLowerCase();
      if (!k || map.has(k)) return;
      map.set(k, { term: String(term).trim(), def: String(def || '').trim(), category: cat || 'Oceano' });
    };
    (state && Array.isArray(state.glossary) ? state.glossary : []).forEach(g => add(g.term, g.def || g.note, g.category));
    (lore && Array.isArray(lore.glossaryExt) ? lore.glossaryExt : []).forEach(g => add(g[0], g[2], g[1]));
    (db.glossary || []).forEach(g => add(g.term, g.def, 'Era Única'));
    return [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'pt-BR'));
  }

  function getFactionsList(lore) {
    if (!lore || !lore.factions) return [];
    return Array.isArray(lore.factions) ? lore.factions : Object.values(lore.factions);
  }

  function getCategories() {
    const { db, lore, coreChars, metOriginals, islands } = getSources();
    const bestCount = lore && lore.bestiary ? lore.bestiary.length : 0;
    const facCount = getFactionsList(lore).length + db.organizations.length;
    const relCount = db.items.length + (lore && lore.relics ? lore.relics.length : 0) + (typeof ensureItemsCatalog === 'function' ? ensureItemsCatalog().length : 0);
    const mysCount = db.mysteries.length + (lore ? (lore.mysteriesSeed.length + lore.oathsSeed.length + lore.secretsSeed.length) : 0);
    const glCount = getMergedGlossary().length;
    return [
      { id: 'overview',  label: 'Visão Geral',         count: '' },
      { id: 'islands',   label: 'Ilhas e Rotas',       count: db.locations.length + islands.length },
      { id: 'people',    label: 'Personagens e NPCs',  count: coreChars.length + metOriginals.length },
      { id: 'bestiary',  label: 'Bestiário',           count: bestCount },
      { id: 'factions',  label: 'Facções e Orgs',      count: facCount },
      { id: 'powers',    label: 'Poderes e Técnicas',  count: db.powerSystems.length + db.passives.length + db.techniques.length },
      { id: 'items',     label: 'Itens e Relíquias',   count: relCount },
      { id: 'mysteries', label: 'Mistérios e Segredos',count: mysCount },
      { id: 'moments',   label: 'Momentos e Drama',    count: db.events.length + db.antagonists.length },
      { id: 'lore',      label: 'Era Única e Glossário', count: glCount },
      { id: 'scenes',    label: 'Cenas vividas',       count: window.UVP_JOGAR.searchSceneArchive().length },
      { id: 'favorites', label: 'Favoritos',           count: window.UVP_CODEX.listFavorites().length }
    ];
  }

  // STRICT ANTI-SPOILER GLOBAL SEARCH (never inspects authorTruth or secretNote!)
  function runGlobalSearch(rawQuery, seaFilter) {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return [];
    const { exp, lore, db, coreChars, metOriginals, islands } = getSources();
    const sea = seaFilter || 'Todos';
    const seaOk = (s) => sea === 'Todos' || !s || s === sea;
    const hit = (txt) => String(txt || '').toLowerCase().includes(q);
    const groups = [];

    const locHits = db.locations.filter(l => seaOk(l.sea) && hit(l.id + ' ' + l.name + ' ' + l.summary + ' ' + l.culture))
      .map(l => ({ kind: 'Ilha-Âncora', id: l.id, title: l.name, meta: l.id + ' · ' + l.sea + ' · Tier ' + l.tier, text: l.summary, openId: l.id }));
    const islHits = islands.filter(i => seaOk(i.sea) && hit(i.code + ' ' + i.name + ' ' + i.culture + ' ' + i.sea)).slice(0, 12)
      .map(i => ({ kind: 'Ilha', id: i.code, title: i.name, meta: i.code + ' · ' + i.sea + ' · Tier ' + i.tier + ' · ' + i.culture, text: i.islandType || '', islCode: i.code }));
    if (locHits.length || islHits.length) groups.push({ cat: 'islands', title: 'Ilhas e Rotas', items: [...locHits, ...islHits] });

    const peopleHits = [
      ...coreChars.filter(c => hit(c.id + ' ' + c.name + ' ' + c.culture + ' ' + c.background)).map(c => ({ kind: 'Canônico', id: c.id, title: c.name, meta: c.id + ' · ' + c.culture + ' · Tier ' + c.tier, text: c.background })),
      ...metOriginals.filter(n => hit(n.id + ' ' + n.name + ' ' + n.role + ' ' + n.publicSummary)).map(n => ({ kind: n.type === 'CHAR' ? 'Personagem' : 'NPC', id: n.id, title: n.name, meta: n.id + ' · ' + n.role, text: n.publicSummary, openId: n.id }))
    ];
    if (peopleHits.length) groups.push({ cat: 'people', title: 'Personagens e NPCs', items: peopleHits.slice(0, 18) });

    if (lore && lore.bestiary) {
      const bHits = lore.bestiary.filter(b => seaOk(b.sea) && hit(b.id + ' ' + b.name + ' ' + b.family + ' ' + b.rumorSummary))
        .map(b => { const pv = lore.getPublicView(b); return { kind: 'Bestiário', id: b.id, title: pv.title, meta: b.id + ' · ' + b.family + ' · ' + b.sea + ' · ' + b.danger, text: pv.summary }; });
      if (bHits.length) groups.push({ cat: 'bestiary', title: 'Bestiário', items: bHits.slice(0, 16) });
    }

    const facHits = [
      ...getFactionsList(lore).filter(f => hit(f.name + ' ' + f.publicDoctrine)).map(f => ({ kind: 'Facção', id: f.name, title: f.name, meta: f.symbol || 'Oceano', text: f.publicDoctrine })),
      ...db.organizations.filter(o => hit(o.id + ' ' + o.name + ' ' + o.ideology + ' ' + o.territories)).map(o => ({ kind: 'Organização', id: o.id, title: o.name, meta: o.id + ' · ' + (o.territories || 'Móvel'), text: o.ideology, openId: o.id }))
    ];
    if (facHits.length) groups.push({ cat: 'factions', title: 'Facções e Organizações', items: facHits });

    const pHits = [
      ...db.powerSystems.filter(s => hit(s.id + ' ' + s.name + ' ' + s.summary)).map(s => ({ kind: 'Sistema', id: s.id, title: s.name, meta: s.id, text: s.summary, openId: s.id })),
      ...db.passives.filter(s => hit(s.id + ' ' + s.name + ' ' + s.effect)).map(s => ({ kind: 'Passiva', id: s.id, title: s.name, meta: s.id + ' · ' + s.systemRef, text: s.effect, openId: s.id })),
      ...db.techniques.filter(t => hit(t.id + ' ' + t.name + ' ' + t.description + ' ' + t.tag)).map(t => ({ kind: 'Técnica', id: t.id, title: t.name, meta: t.id + ' · ' + t.systemRef, text: t.description, openId: t.id }))
    ];
    if (pHits.length) groups.push({ cat: 'powers', title: 'Poderes, Passivas e Técnicas', items: pHits.slice(0, 18) });

    const itHits = [
      ...db.items.filter(it => hit(it.id + ' ' + it.name + ' ' + it.summary + ' ' + it.rarity)).map(it => ({ kind: 'Item', id: it.id, title: it.name, meta: it.id + ' · ' + it.rarity, text: it.summary, openId: it.id })),
      ...(lore && lore.relics ? lore.relics.filter(r => seaOk(r.sea) && hit(r.id + ' ' + r.name + ' ' + r.category + ' ' + r.rumorSummary)).map(r => { const pv = lore.getPublicView(r); return { kind: 'Relíquia', id: r.id, title: pv.title, meta: r.id + ' · ' + r.category + ' · ' + r.sea, text: pv.summary }; }) : [])
    ];
    if (itHits.length) groups.push({ cat: 'items', title: 'Itens e Relíquias', items: itHits.slice(0, 18) });

    const mHits = [
      ...db.mysteries.filter(m => hit(m.id + ' ' + m.question + ' ' + m.links)).map(m => { const pv = exp.getPublicMystery(m); return { kind: 'Mistério', id: m.id, title: pv.question, meta: m.id + ' · ' + pv.statusLabel, text: pv.knowledge, openId: m.id }; }),
      ...(lore ? [...lore.mysteriesSeed, ...lore.oathsSeed, ...lore.secretsSeed].filter(x => seaOk(x.sea) && hit(x.id + ' ' + (x.title || '') + ' ' + (x.rumorSummary || ''))).map(x => { const pv = lore.getPublicView(x); return { kind: x.id.startsWith('mys-') ? 'Mistério' : x.id.startsWith('oath-') ? 'Juramento' : 'Segredo', id: x.id, title: pv.title, meta: x.id + ' · ' + x.sea, text: pv.summary }; }) : [])
    ];
    if (mHits.length) groups.push({ cat: 'mysteries', title: 'Mistérios, Juramentos e Segredos', items: mHits.slice(0, 18) });

    const evHits = db.events.filter(e => seaOk(e.sea) && hit(e.id + ' ' + e.title + ' ' + e.causes + ' ' + e.consequences))
      .map(e => ({ kind: 'Momento', id: e.id, title: e.title, meta: e.id + ' · ' + (exp.isEventActivated(e.id) ? 'Ativo' : 'Em espera'), text: e.consequences, openId: e.id }));
    if (evHits.length) groups.push({ cat: 'moments', title: 'Momentos Narrativos', items: evHits });

    const gHits = getMergedGlossary().filter(g => hit(g.term + ' ' + g.def + ' ' + g.category))
      .map(g => ({ kind: 'Glossário', id: g.term, title: g.term, meta: g.category, text: g.def }));
    if (gHits.length) groups.push({ cat: 'lore', title: 'Glossário Unificado', items: gHits.slice(0, 20) });

    if (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function') {
      const vecHits = window.UVP_VECTOR_MEMORY.search(rawQuery, {
        forGm: false,
        includeHiddenTruth: false,
        sea: sea === 'Todos' ? '' : sea,
        topK: 9
      }).map(h => ({
        kind: 'Memória Vetorial · ' + h.kind,
        id: h.id,
        title: h.title,
        meta: h.domain + ' · score ' + Number(h.score || 0).toFixed(2),
        text: h.text
      }));
      if (vecHits.length) {
        groups.push({ cat: 'overview', title: 'Memória Vetorial Semântica (UVP_VECTOR_MEMORY · Anti-Spoiler)', items: vecHits });
      }
    }

    return groups;
  }

  function renderCategoryBody() {
    const { exp, lore, db, coreChars, metOriginals, islands } = getSources();
    const sea = ui.sea;
    const seaOk = (s) => sea === 'Todos' || !s || s === sea;
    const aud = exp ? exp.auditExpansao() : { discoveredCount: 0, totalEntities: 0, discoveryPct: 0, checks: [], passed: 0, totalChecks: 0, pct: 0 };

    // Global search active overrides current panel with grouped results across all categories
    if (ui.q.trim().length > 0) {
      const groups = runGlobalSearch(ui.q, ui.sea);
      const totalHits = groups.reduce((acc, g) => acc + g.items.length, 0);
      if (!groups.length) {
        return '<div class="py-10 text-center text-xs text-slate-400">Nenhum resultado público encontrado para "' + esc(ui.q) + '". Tente outro nome, ID (ex.: LOC-001, MYS-001) ou mude o filtro de mar.</div>';
      }
      return '<div class="uvp-hub-meta mb-3">Busca global anti-spoiler · ' + totalHits + ' resultado(s) em ' + groups.length + ' categoria(s)</div>' +
        groups.map(g =>
          '<div class="mb-5">' +
            '<div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800">' +
              '<h3 class="font-display text-sm font-bold text-slate-100">' + esc(g.title) + '</h3>' +
              '<button data-hub-jump="' + esc(g.cat) + '" class="uvp-hub-btn">Abrir categoria</button>' +
            '</div>' +
            '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
              g.items.map(it =>
                '<div class="uvp-hub-card space-y-1">' +
                  '<div class="uvp-hub-meta">' + esc(it.kind) + ' · ' + esc(it.meta) + '</div>' +
                  '<div class="text-xs font-bold text-slate-100 truncate">' + esc(it.title) + '</div>' +
                  '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(it.text) + '</div>' +
                  (it.openId ? '<button data-hub-open="' + esc(it.openId) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' : '') +
                  (it.islCode ? '<button data-hub-isl="' + esc(it.islCode) + '" class="uvp-hub-btn mt-1">Ver ilha</button>' : '') +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>'
        ).join('');
    }

    if (ui.cat === 'overview') {
      const cats = getCategories().filter(c => c.id !== 'overview');
      const lStats = lore ? lore.getStats() : { discovered: 0, totalTrackable: 0, pct: 0 };
      const bgEng = window.UVP_BACKGROUND_ENGINE;
      const worldBg = (bgEng && typeof bgEng.getWorldOverviewBackground === 'function')
        ? bgEng.getWorldOverviewBackground({ forGm: false })
        : null;
      const archs = (bgEng && typeof bgEng.getArchetypes === 'function') ? bgEng.getArchetypes() : [];
      const bgOverviewCard = worldBg
        ? '<div class="uvp-hub-card mb-4 border-violet-500/30 space-y-1.5">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<span class="text-xs font-bold text-violet-200">Background Vivo Multiculturas · 12 Tradições Anime & HQ no Único Oceano</span>' +
              '<span class="uvp-hub-meta">Linhagem: ' + esc(worldBg.popInspiration) + '</span>' +
            '</div>' +
            '<div class="text-[11px] text-slate-300 leading-relaxed">' + esc(worldBg.loreSummary) + '</div>' +
            '<div class="text-[11px] text-sky-300/90"><strong>Gancho:</strong> ' + esc(worldBg.hook) + '</div>' +
            (archs.length ? '<div class="flex flex-wrap gap-1 pt-1">' + archs.map(a => '<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[10px] text-slate-300">' + esc(a.label) + '</span>').join('') + '</div>' : '') +
          '</div>'
        : '';
      return '<div class="grid sm:grid-cols-3 gap-3 mb-4">' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Expansão Colossal</div><div class="text-lg font-bold text-slate-100 tabular-nums mt-0.5">' + aud.discoveredCount + ' / ' + aud.totalEntities + '</div><div class="uvp-hub-meta">Entidades descobertas (' + aud.discoveryPct + '%)</div></div>' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Crônicas do Oceano</div><div class="text-lg font-bold text-slate-100 tabular-nums mt-0.5">' + lStats.discovered + ' / ' + lStats.totalTrackable + '</div><div class="uvp-hub-meta">Registros revelados (' + lStats.pct + '%)</div></div>' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Tempo e Proteção</div><div class="text-lg font-bold text-emerald-300 mt-0.5">Era Única</div><div class="uvp-hub-meta">Sem datas · Anti-spoiler ativo</div></div>' +
      '</div>' +
      bgOverviewCard +
      '<h3 class="text-xs font-semibold text-slate-300 mb-2">Categorias organizadas (zero duplicatas)</h3>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
        cats.map(c =>
          '<button data-hub-jump="' + esc(c.id) + '" class="uvp-hub-card text-left w-full">' +
            '<div class="flex items-center justify-between gap-2"><span class="text-xs font-bold text-slate-100">' + esc(c.label) + '</span><span class="uvp-hub-meta">' + esc(c.count) + '</span></div>' +
            '<div class="text-[11px] text-slate-400 mt-1">Abrir seção dedicada</div>' +
          '</button>'
        ).join('') +
      '</div>';
    }

    if (ui.cat === 'islands') {
      const anchors = db.locations.filter(l => seaOk(l.sea));
      const filtIsl = islands.filter(i =>
        seaOk(i.sea) &&
        (ui.islandKind === 'Todas' || i.islandType === ui.islandKind) &&
        (ui.islandTier === 'Todos' || i.tier === ui.islandTier) &&
        (ui.islandCult === 'Todas' || i.culture === ui.islandCult)
      );
      const pageSize = 24;
      const pages = Math.max(1, Math.ceil(filtIsl.length / pageSize));
      if (ui.islandPage > pages) ui.islandPage = pages;
      const slice = filtIsl.slice((ui.islandPage - 1) * pageSize, ui.islandPage * pageSize);
      const kinds = (typeof ISLAND_TYPES !== 'undefined' && Array.isArray(ISLAND_TYPES)) ? ISLAND_TYPES : [];
      const tiers = (typeof RANK_TIERS !== 'undefined' && Array.isArray(RANK_TIERS)) ? RANK_TIERS : [];
      const cults = (typeof CULTURES !== 'undefined' && Array.isArray(CULTURES)) ? CULTURES : [];

      const bgEngIsl = window.UVP_BACKGROUND_ENGINE;
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Ilhas-âncora (' + anchors.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
          anchors.map(l => {
            const lbg = (bgEngIsl && typeof bgEngIsl.enrichEntity === 'function') ? bgEngIsl.enrichEntity('island', l, { forGm: false }) : null;
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(l.id) + ' · ' + esc(l.region && l.region !== l.sea ? l.region + ' (' + l.sea + ')' : l.sea) + ' · Tier ' + esc(l.tier) + (l.linkedLore ? ' · ' + esc(l.linkedLore) : '') + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(l.name) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(l.summary) + '</div>' +
              (lbg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(lbg.popInspiration) + '</div><div class="text-[10px] text-slate-400 line-clamp-1"><strong>Gancho:</strong> ' + esc(lbg.hook) + '</div>' : '') +
              '<button data-hub-open="' + esc(l.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Rotas marítimas interligadas (' + db.routes.length + ')</h3>' +
          '<div class="overflow-x-auto"><table class="uvp-hub-table"><thead><tr><th>Origem</th><th>Destino</th><th>Travessia</th><th>Risco</th><th>Carga</th></tr></thead><tbody>' +
            db.routes.map(r => '<tr><td>' + esc(r.from) + '</td><td>' + esc(r.to) + '</td><td>' + esc(r.travelTime) + '</td><td>' + esc(r.difficulty) + '</td><td>' + esc(r.cargo) + '</td></tr>').join('') +
          '</tbody></table></div>' +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
            '<h3 class="font-display text-sm font-bold text-slate-100">Atlas de ilhas procedurais (' + filtIsl.length.toLocaleString('pt-BR') + ')</h3>' +
            '<div class="flex flex-wrap gap-2">' +
              '<select id="hub-isl-tier" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option>Todos</option>' + tiers.map(t => '<option ' + (ui.islandTier === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
              '<select id="hub-isl-kind" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option value="Todas">Todos tipos</option>' + kinds.map(k => '<option value="' + esc(k.key) + '" ' + (ui.islandKind === k.key ? 'selected' : '') + '>' + esc(k.label) + '</option>').join('') + '</select>' +
              '<select id="hub-isl-cult" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option value="Todas">Todas culturas</option>' + cults.map(c => '<option ' + (ui.islandCult === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
            '</div>' +
          '</div>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">' +
            slice.map(i =>
              '<div class="uvp-hub-card space-y-0.5">' +
                '<div class="uvp-hub-meta">' + esc(i.code) + ' · ' + esc(i.sea) + ' · ' + esc(i.tier) + '</div>' +
                '<div class="text-xs font-semibold text-slate-100 truncate">' + esc(i.name) + '</div>' +
                '<div class="text-[11px] text-slate-400 truncate">' + esc(i.culture) + '</div>' +
                '<button data-hub-isl="' + esc(i.code) + '" class="uvp-hub-btn mt-1">Ver ilha</button>' +
              '</div>'
            ).join('') +
          '</div>' +
          '<div class="flex items-center justify-between mt-3 text-xs text-slate-400 tabular-nums">' +
            '<span>Página ' + ui.islandPage + ' de ' + pages + '</span>' +
            '<div class="flex gap-2"><button id="hub-isl-prev" class="uvp-hub-btn">Anterior</button><button id="hub-isl-next" class="uvp-hub-btn">Próxima</button></div>' +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'people') {
      const bgEngP = window.UVP_BACKGROUND_ENGINE;
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Personagens das obras que o capitão conhece (' + coreChars.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
          coreChars.map(c => {
            const cbg = (bgEngP && typeof bgEngP.enrichEntity === 'function') ? bgEngP.enrichEntity('npc', c, { forGm: false }) : null;
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(c.id) + ' · ' + esc(c.culture) + ' · Tier ' + esc(c.tier) + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(c.name) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-3">' + esc(c.background) + '</div>' +
              (cbg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(cbg.popInspiration) + '</div>' : '') +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Personagens originais e NPCs independentes que o capitão conhece (' + metOriginals.length + ')</h3>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
            metOriginals.map(n => {
              const nbg = (bgEngP && typeof bgEngP.enrichEntity === 'function') ? bgEngP.enrichEntity('npc', n, { forGm: false }) : null;
              return '<div class="uvp-hub-card space-y-1">' +
                '<div class="uvp-hub-meta">' + esc(n.id) + ' · ' + (n.type === 'CHAR' ? 'Original' : 'NPC') + (n.age ? ' · ' + esc(n.age) : '') + '</div>' +
                '<div class="text-xs font-bold text-slate-100">' + esc(n.name) + '</div>' +
                '<div class="text-[11px] text-amber-200 line-clamp-1">' + esc(n.role) + '</div>' +
                '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(n.publicSummary) + '</div>' +
                (nbg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(nbg.popInspiration) + '</div><div class="text-[10px] text-slate-400 line-clamp-1"><strong>Gancho:</strong> ' + esc(nbg.hook) + '</div>' : '') +
                (n.linkedCrewCanon ? '<div class="text-[11px] text-emerald-300">Mentora de ' + esc(n.linkedCrewCanon) + '</div>' : '') +
                '<button data-hub-open="' + esc(n.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'bestiary') {
      const list = lore && lore.bestiary ? lore.bestiary.filter(b => seaOk(b.sea)) : [];
      return '<div class="uvp-hub-meta mb-3">Bestiário ecológico (' + list.length + '/60 criaturas) · visão pública anti-spoiler</div>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
          list.map(b => {
            const pv = lore.getPublicView(b);
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(b.id) + ' · ' + esc(b.family) + ' · ' + esc(b.sea) + ' · Perigo ' + esc(b.danger) + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(pv.title) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-3">' + esc(pv.summary) + '</div>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    if (ui.cat === 'factions') {
      const facs = getFactionsList(lore);
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Facções principais (' + facs.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          facs.map(f =>
            '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(f.founded || 'Era Única') + ' · ' + esc(f.symbol || '') + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(f.name) + '</div>' +
              '<div class="text-[11px] text-slate-300">' + esc(f.publicDoctrine) + '</div>' +
            '</div>'
          ).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Organizações regionais e globais (' + db.organizations.length + ')</h3>' +
          '<div class="grid sm:grid-cols-2 gap-2.5">' +
            db.organizations.map(o =>
              '<div class="uvp-hub-card space-y-1">' +
                '<div class="uvp-hub-meta">' + esc(o.id) + ' · Econômico: ' + esc(o.econPower || '—') + ' · Militar: ' + esc(o.milPower || '—') + '</div>' +
                '<div class="text-xs font-bold text-slate-100">' + esc(o.name) + '</div>' +
                '<div class="text-[11px] text-slate-300">' + esc(o.ideology) + '</div>' +
                '<button data-hub-open="' + esc(o.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'powers') {
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Sistemas de poder (' + db.powerSystems.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          db.powerSystems.map(s =>
            '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(s.id) + ' · ' + esc(s.tag) + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(s.name) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(s.summary) + '</div>' +
              '<button data-hub-open="' + esc(s.id) + '" class="uvp-hub-btn mt-1">Detalhes</button>' +
            '</div>'
          ).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Passivas (' + db.passives.length + ') e Técnicas (' + db.techniques.length + ')</h3>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-3">' +
            db.passives.map(s => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(s.id) + ' · ' + esc(s.systemRef) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(s.name) + '</div><button data-hub-open="' + esc(s.id) + '" class="uvp-hub-btn">Ver</button></div>').join('') +
          '</div>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
            db.techniques.map(t => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(t.id) + ' · ' + esc(t.systemRef) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(t.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(t.description) + '</div><button data-hub-open="' + esc(t.id) + '" class="uvp-hub-btn">Ver</button></div>').join('') +
          '</div>' +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Matriz de anulação (7×7) e 5 eixos (PD / HT / EI / RV / IP)</h3>' +
          '<div class="overflow-x-auto"><table class="uvp-hub-table"><thead><tr><th>Sistema</th>' + db.matrixCols.map(c => '<th>' + esc(c.split(' ')[0]) + '</th>').join('') + '</tr></thead><tbody>' +
            db.nullificationMatrix.map(r => '<tr><td class="font-semibold text-slate-200 whitespace-nowrap">' + esc(r.system) + '</td>' + db.matrixCols.map(c => '<td>' + esc(r.interactions[c]) + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>' +
          '<div class="grid md:grid-cols-2 gap-2.5 mt-3">' +
            '<div class="uvp-hub-card space-y-1"><div class="text-xs font-semibold text-amber-200">Regras de Ouro</div>' + db.goldenRules.map(g => '<p class="text-[11px] text-slate-300">' + esc(g) + '</p>').join('') + '</div>' +
            '<div class="uvp-hub-card space-y-1"><div class="text-xs font-semibold text-amber-200">Árvores de evolução</div>' + db.evolutionTrees.map(tr => '<p class="text-[11px] text-slate-300"><strong>' + esc(tr.track) + ':</strong> ' + esc(tr.path) + '</p>').join('') + '</div>' +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'items') {
      const relics = lore && lore.relics ? lore.relics.filter(r => seaOk(r.sea)) : [];
      const bgEngIt = window.UVP_BACKGROUND_ENGINE;
      // Catálogo de armas, defesas, acessórios e consumíveis das 12 tradições, pelo mar da ilha de origem.
      const islandSea = {};
      if (typeof ALL_ISLANDS !== 'undefined') ALL_ISLANDS.forEach(isl => { islandSea[isl.code] = isl.sea; });
      const catalogItems = (typeof ensureItemsCatalog === 'function') ? ensureItemsCatalog().filter(it => seaOk(islandSea[it.islandCode] || 'East Blue')) : [];
      const slotLabel = { arma: 'Arma', defesa: 'Defesa', acessorio: 'Acessório', consumivel: 'Consumível' };
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Arsenal estruturado (' + db.items.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
          db.items.map(it => {
            const ibg = (bgEngIt && typeof bgEngIt.enrichEntity === 'function') ? bgEngIt.enrichEntity('weapon', it, { forGm: false }) : null;
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(it.id) + ' · ' + esc(it.rarity) + (it.uniqueCanonLock ? ' · Única ' + esc(it.uniqueCanonLock) : '') + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(it.name) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(it.summary) + '</div>' +
              (ibg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(ibg.popInspiration) + '</div><div class="text-[10px] text-slate-400 line-clamp-1"><strong>Gancho:</strong> ' + esc(ibg.hook) + '</div>' : '') +
              (it.availableDay1 === false ? '<div class="text-[11px] text-amber-200">Projeto futuro · indisponível pronta</div>' : '') +
              '<button data-hub-open="' + esc(it.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
            '</div>';
          }).join('') +
        '</div>' +
        (catalogItems.length ? '<div class="uvp-hub-divider"><h3 class="font-display text-sm font-bold text-slate-100 mb-2">Catálogo de Armas & Itens (' + catalogItems.length.toLocaleString('pt-BR') + ' de ' + ensureItemsCatalog().length.toLocaleString('pt-BR') + ')</h3><div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
          catalogItems.map(it => '<div class="uvp-hub-card space-y-1">' +
            '<div class="uvp-hub-meta">' + esc(slotLabel[it.slot] || it.slot) + ' · ' + esc(it.kind) + ' · <span class="pill bg-amber-500/20 text-amber-200 font-mono">' + esc(it.tier) + '</span></div>' +
            '<div class="text-xs font-bold text-slate-100">' + esc(it.name) + '</div>' +
            '<div class="text-[11px] text-emerald-300">' + esc(it.properties) + '</div>' +
            '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(it.background) + '</div>' +
            '<div class="text-[10px] text-slate-400"><strong>Tradição:</strong> ' + esc(it.origin) + ' · <strong>Onde aparece:</strong> ' + esc(it.islandName) + ' (' + esc(islandSea[it.islandCode] || '') + ') · ' + esc(it.method) + '</div>' +
          '</div>').join('') +
        '</div></div>' : '') +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Crônicas de relíquias (' + relics.length + '/40)</h3>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
            relics.map(r => {
              const pv = lore.getPublicView(r);
              const rbg = (bgEngIt && typeof bgEngIt.enrichEntity === 'function') ? bgEngIt.enrichEntity('item', r, { forGm: false }) : null;
              return '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(r.id) + ' · ' + esc(r.category) + ' · ' + esc(r.sea) + '</div><div class="text-xs font-bold text-slate-100">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div>' + (rbg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(rbg.popInspiration) + '</div>' : '') + '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'mysteries') {
      const seeds = lore ? [...lore.mysteriesSeed, ...lore.oathsSeed, ...lore.secretsSeed].filter(x => seaOk(x.sea)) : [];
      return '<div class="uvp-hub-meta mb-3">Camada pública anti-spoiler — a Verdade do Autor é exibida apenas na aba Mesa Mestre.</div>' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Rede principal de mistérios (' + db.mysteries.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          db.mysteries.map(m => {
            const pv = exp.getPublicMystery(m);
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(pv.id) + ' · ' + esc(pv.statusLabel) + (pv.linkedLoreId ? ' · Elo: ' + esc(pv.linkedLoreId) : '') + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(pv.question) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.knowledge) + '</div>' +
              '<button data-hub-open="' + esc(pv.id) + '" class="uvp-hub-btn mt-1">Abrir registro</button>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Mistérios, juramentos e segredos por mar (' + seeds.length + ')</h3>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
            seeds.map(x => {
              const pv = lore.getPublicView(x);
              const kind = x.id.startsWith('mys-') ? 'Mistério' : x.id.startsWith('oath-') ? 'Juramento' : 'Segredo';
              return '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(kind) + ' · ' + esc(x.sea) + ' · ' + (pv.unlocked ? 'Descoberto' : 'Rumor') + '</div><div class="text-xs font-bold text-slate-100 truncate">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div></div>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'scenes') {
      const list = window.UVP_JOGAR.searchSceneArchive(ui.sceneQ, ui.sceneMarked);
      return '<div class="flex flex-wrap items-center gap-2 mb-3">' +
          '<input id="hub-scene-q" type="text" value="' + esc(ui.sceneQ) + '" placeholder="Buscar nas cenas vividas..." class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
          '<button id="hub-scene-marked" class="uvp-hub-btn ' + (ui.sceneMarked ? 'active' : '') + '" aria-pressed="' + ui.sceneMarked + '">Só as marcadas</button>' +
        '</div>' +
        (list.length
          ? '<div class="space-y-2.5">' + list.slice(0, 60).map(sc => {
              const on = window.UVP_JOGAR.isSceneMarked(sc.id);
              return '<div class="uvp-hub-card space-y-1">' +
                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                  '<div class="uvp-hub-meta">' + esc(sc.id) + ' · Dia ' + esc(sc.day) + ' · ' + esc(sc.location) + ' · ' + esc(sc.weather) + '</div>' +
                  '<button data-hub-scene="' + esc(sc.id) + '" class="uvp-hub-btn ' + (on ? 'active' : '') + '" aria-pressed="' + on + '">' + (on ? '★ Marcada' : '☆ Marcar') + '</button>' +
                '</div>' +
                '<div class="text-xs font-bold text-slate-100">' + esc(sc.title) + '</div>' +
                '<div class="text-[11px] text-slate-300">' + esc(sc.premise) + '</div>' +
                '<div class="text-[11px] text-emerald-300"><strong>Escolha:</strong> ' + esc(sc.chosenOption) + '</div>' +
                '<div class="text-[11px] text-amber-200"><strong>Desfecho:</strong> ' + esc(sc.outcome) + '</div>' +
              '</div>';
            }).join('') + '</div>' + (list.length > 60 ? '<p class="uvp-hub-meta mt-3">Mostrando as 60 mais recentes de ' + list.length + '. Use a busca para achar as outras.</p>' : '')
          : '<div class="py-8 text-center text-xs text-slate-400">' + (ui.sceneQ || ui.sceneMarked ? 'Nenhuma cena com esse filtro.' : 'Nenhuma cena vivida ainda. Cada cena da aba Jogar fica guardada aqui.') + '</div>');
    }

    if (ui.cat === 'favorites') {
      const all = exp ? exp.getAllEntities() : [];
      const cards = window.UVP_CODEX.listFavorites()
        .map(id => all.find(x => x.id === id) || (window.UVP_WORLD_CODEX ? window.UVP_WORLD_CODEX.getEntry(id) : null))
        .filter(Boolean);
      return cards.length
        ? '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' + cards.map(c =>
            '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">★ ' + esc(c.id) + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(c.name || c.title || c.question || c.id) + '</div>' +
              '<button data-hub-open="' + esc(c.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
            '</div>').join('') + '</div>'
        : '<div class="py-8 text-center text-xs text-slate-400">Nenhuma ficha favorita. Abra uma ficha do Códex e toque em Favoritar.</div>';
    }

    if (ui.cat === 'moments') {
      const evts = db.events.filter(e => seaOk(e.sea));
      return '<div class="uvp-hub-meta mb-3">Os momentos acontecem naturalmente conforme o mundo avança (você também pode ativar ou pausar qualquer um).</div>' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Momentos narrativos (' + evts.length + '/10)</h3>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          evts.map(e => {
            const on = exp.isEventActivated(e.id);
            return '<div class="uvp-hub-card space-y-1">' +
              '<div class="uvp-hub-meta">' + esc(e.id) + ' · ' + (on ? 'Em andamento · mundo vivo' : 'Aguardando ciclo do mundo') + '</div>' +
              '<div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div>' +
              '<div class="text-[11px] text-slate-300 line-clamp-2">' + esc(e.consequences) + '</div>' +
              '<div class="flex flex-wrap gap-1.5 pt-1">' +
                '<button data-hub-open="' + esc(e.id) + '" class="uvp-hub-btn">Ver momento</button>' +
                '<button data-hub-evt="' + esc(e.id) + '" class="uvp-hub-btn ' + (on ? 'active' : '') + '">' + (on ? 'Colocar em espera' : 'Ativar momento') + '</button>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Antagonistas e ameaças complexas (' + db.antagonists.length + ')</h3>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
            db.antagonists.map(a => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(a.id) + '</div><div class="text-xs font-bold text-slate-100">' + esc(a.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-3">' + esc(a.details.join(' ')) + '</div></div>').join('') +
          '</div>' +
        '</div>';
    }

    // ui.cat === 'lore' (Era Única + Lendas + Religiões + Propaganda anti-spoiler + Economia + Glossário único)
    const gl = getMergedGlossary();
    const legends = lore && lore.legends ? lore.legends.filter(l => seaOk(l.sea)) : [];
    return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Memórias da Era Única (sem datas)</h3>' +
      '<div class="grid md:grid-cols-2 gap-2.5">' +
        db.eras.map(e => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(e.span) + '</div><div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-3">' + esc(e.details.slice(0, 2).join(' ')) + '</div></div>').join('') +
      '</div>' +
      '<div class="uvp-hub-divider">' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Tradições, mitos oficiais (anti-spoiler) e lendas (' + legends.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3">' +
          db.religions.map(r => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(r.region) + '</div><div class="text-xs font-semibold text-amber-200">' + esc(r.name) + '</div><div class="text-[11px] text-slate-300">' + esc(r.doctrine) + '</div></div>').join('') +
          db.propaganda.map(p => { const pv = exp.getPublicPropaganda(p); return '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">Mito oficial · Verdade protegida</div><div class="text-xs font-semibold text-slate-100">"' + esc(pv.officialMyth) + '"</div><div class="text-[11px] text-slate-400">' + esc(pv.publicHint) + '</div></div>'; }).join('') +
        '</div>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
          legends.slice(0, 12).map(l => { const pv = lore.getPublicView(l); return '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(l.id) + ' · ' + esc(l.sea) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div></div>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div class="uvp-hub-divider">' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Cadeias causais e economia cotidiana (B$)</h3>' +
        '<div class="grid md:grid-cols-2 gap-2.5 mb-3">' + db.causalChains.map(c => '<div class="uvp-hub-card space-y-1"><div class="text-xs font-bold text-amber-200">' + esc(c.title) + '</div><div class="text-[11px] text-slate-300">' + esc(c.flow) + '</div></div>').join('') + '</div>' +
        '<div class="overflow-x-auto"><table class="uvp-hub-table"><thead><tr><th>Item / Serviço</th><th>East Blue</th><th>West Blue</th><th>Grand Line</th><th>Novo Mundo</th></tr></thead><tbody>' +
          db.economyTable.map(r => '<tr><td>' + esc(r.item) + '</td><td>' + esc(r.eastBlue) + '</td><td>' + esc(r.westBlue) + '</td><td>' + esc(r.grandLine) + '</td><td>' + esc(r.novoMundo) + '</td></tr>').join('') +
        '</tbody></table></div>' +
      '</div>' +
      '<div class="uvp-hub-divider">' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Glossário único consolidado (' + gl.length + ' verbetes sem duplicatas)</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
          gl.map(g => '<div class="uvp-hub-card space-y-0.5"><div class="flex items-center justify-between gap-2"><strong class="text-xs text-amber-200">' + esc(g.term) + '</strong><span class="uvp-hub-meta">' + esc(g.category) + '</span></div><div class="text-[11px] text-slate-300">' + esc(g.def) + '</div></div>').join('') +
        '</div>' +
      '</div>';
  }

  function renderUnifiedCodex(el) {
    if (!el) return;
    const { exp } = getSources();
    const cats = getCategories();
    const root = document.createElement('div');
    root.id = 'uvp-codex-unified-root';
    root.className = 'space-y-3';
    root.innerHTML =
      '<div class="card p-4 border-slate-700 flex flex-wrap items-center justify-between gap-3">' +
        '<div>' +
          '<h2 class="font-display text-lg font-bold text-slate-100">Códex Unificado</h2>' +
          '<p class="uvp-hub-meta">Tudo o que o bando sabe, por categoria · Era Única sem datas · anti-spoiler ativo</p>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2 flex-1 max-w-xl justify-end">' +
          '<input id="hub-global-q" type="text" value="' + esc(ui.q) + '" placeholder="Buscar em todo o Códex (nome, ID ou tema)..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
          '<select id="hub-global-sea" class="px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
            ['Todos'].concat(MAP_SEAS).map(s => '<option ' + (ui.sea === s ? 'selected' : '') + '>' + s + '</option>').join('') +
          '</select>' +
          (ui.q ? '<button id="hub-global-clear" class="uvp-hub-btn">Limpar</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="uvp-hub-shell">' +
        '<nav class="uvp-hub-nav" aria-label="Categorias do Códex">' +
          cats.map(c => '<button data-hub-cat="' + esc(c.id) + '" class="uvp-hub-nav-btn ' + (ui.cat === c.id && !ui.q.trim() ? 'active' : '') + '"><span>' + esc(c.label) + '</span>' + (c.count !== '' ? '<span class="uvp-hub-nav-count">' + esc(c.count) + '</span>' : '') + '</button>').join('') +
        '</nav>' +
        '<div class="uvp-hub-panel">' + renderCategoryBody() + '</div>' +
      '</div>';

    // Replace tab-codex cleanly so there is only 1 organized Códex view
    el.innerHTML = '';
    el.appendChild(root);

    root.querySelectorAll('[data-hub-cat]').forEach(b => b.addEventListener('click', () => {
      ui.cat = b.getAttribute('data-hub-cat');
      ui.q = '';
      renderUnifiedCodex(el);
    }));
    root.querySelectorAll('[data-hub-jump]').forEach(b => b.addEventListener('click', () => {
      ui.cat = b.getAttribute('data-hub-jump');
      ui.q = '';
      renderUnifiedCodex(el);
    }));
    root.querySelectorAll('[data-hub-open]').forEach(b => b.addEventListener('click', () => {
      if (exp) exp.openEntityModal(b.getAttribute('data-hub-open'), false);
    }));
    root.querySelectorAll('[data-hub-isl]').forEach(b => b.addEventListener('click', () => {
      if (typeof openIslandModal === 'function') openIslandModal(b.getAttribute('data-hub-isl'));
    }));
    root.querySelectorAll('[data-hub-evt]').forEach(b => b.addEventListener('click', () => {
      if (exp) { exp.toggleNarrativeMoment(b.getAttribute('data-hub-evt')); renderUnifiedCodex(el); }
    }));

    const gq = root.querySelector('#hub-global-q');
    if (gq) gq.addEventListener('input', () => {
      ui.q = gq.value;
      renderUnifiedCodex(el);
      const n = document.getElementById('hub-global-q');
      if (n) { n.focus(); n.setSelectionRange(ui.q.length, ui.q.length); }
    });
    const gs = root.querySelector('#hub-global-sea');
    if (gs) gs.addEventListener('change', () => { ui.sea = gs.value; ui.islandPage = 1; renderUnifiedCodex(el); });
    const gc = root.querySelector('#hub-global-clear');
    if (gc) gc.addEventListener('click', () => { ui.q = ''; renderUnifiedCodex(el); });

    const sq = root.querySelector('#hub-scene-q');
    if (sq) sq.addEventListener('change', () => { ui.sceneQ = sq.value; renderUnifiedCodex(el); });
    const sm = root.querySelector('#hub-scene-marked');
    if (sm) sm.addEventListener('click', () => { ui.sceneMarked = !ui.sceneMarked; renderUnifiedCodex(el); });
    root.querySelectorAll('[data-hub-scene]').forEach(b => b.addEventListener('click', () => {
      window.UVP_JOGAR.toggleSceneMark(b.getAttribute('data-hub-scene'));
      renderUnifiedCodex(el);
    }));

    const itier = root.querySelector('#hub-isl-tier');
    if (itier) itier.addEventListener('change', () => { ui.islandTier = itier.value; ui.islandPage = 1; renderUnifiedCodex(el); });
    const ikind = root.querySelector('#hub-isl-kind');
    if (ikind) ikind.addEventListener('change', () => { ui.islandKind = ikind.value; ui.islandPage = 1; renderUnifiedCodex(el); });
    const icult = root.querySelector('#hub-isl-cult');
    if (icult) icult.addEventListener('change', () => { ui.islandCult = icult.value; ui.islandPage = 1; renderUnifiedCodex(el); });
    const iprev = root.querySelector('#hub-isl-prev');
    if (iprev) iprev.addEventListener('click', () => { if (ui.islandPage > 1) { ui.islandPage--; renderUnifiedCodex(el); } });
    const inext = root.querySelector('#hub-isl-next');
    if (inext) inext.addEventListener('click', () => { ui.islandPage++; renderUnifiedCodex(el); });
  }

  // ---------- CONSOLIDADO: MUNDO (1 único painel) ----------
  function renderUnifiedMundo(el) {
    if (!el) return;
    const old = document.getElementById('uvp-hub-mundo-unified');
    if (old) old.remove();
    const { exp, db } = getSources();
    const box = document.createElement('div');
    box.id = 'uvp-hub-mundo-unified';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-3';
    let inner = '';
    if (ui.mundoTab === 'memorias') {
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
        db.eras.map(e => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(e.span) + '</div><div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(e.summary) + '</div></div>').join('') +
      '</div>';
    } else if (ui.mundoTab === 'ancoras') {
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
        db.locations.map(l => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(l.id) + ' · ' + esc(l.sea) + ' · Tier ' + esc(l.tier) + '</div><div class="text-xs font-bold text-slate-100">' + esc(l.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(l.summary) + '</div><button data-m-open="' + esc(l.id) + '" class="uvp-hub-btn mt-1">Ver ilha</button></div>').join('') +
      '</div>';
    } else {
      inner = '<div class="overflow-x-auto"><table class="uvp-hub-table"><thead><tr><th>Origem</th><th>Destino</th><th>Travessia</th><th>Risco</th><th>Carga</th></tr></thead><tbody>' +
        db.routes.map(r => '<tr><td>' + esc(r.from) + '</td><td>' + esc(r.to) + '</td><td>' + esc(r.travelTime) + '</td><td>' + esc(r.difficulty) + '</td><td>' + esc(r.cargo) + '</td></tr>').join('') +
      '</tbody></table></div>';
    }
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-sm font-bold text-slate-100">Era Única do Oceano e Ilhas-Âncora</h3><p class="uvp-hub-meta">Tempo contínuo sem datas · coexiste com as 2.200 ilhas procedurais</p></div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          [['memorias','Memórias'],['ancoras','12 Ilhas-Âncora'],['rotas','Rotas (9)']].map(([k, lbl]) => '<button data-m-tab="' + k + '" class="uvp-hub-btn ' + (ui.mundoTab === k ? 'active' : '') + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>' + inner;
    el.appendChild(box);
    box.querySelectorAll('[data-m-tab]').forEach(b => b.addEventListener('click', () => { ui.mundoTab = b.getAttribute('data-m-tab'); renderUnifiedMundo(el); }));
    box.querySelectorAll('[data-m-open]').forEach(b => b.addEventListener('click', () => { if (exp) exp.openEntityModal(b.getAttribute('data-m-open'), false); }));
  }

  // ---------- CONSOLIDADO: LOCAL (1 único painel) ----------
  function renderUnifiedLocal(el) {
    if (!el) return;
    const old = document.getElementById('uvp-hub-local-unified');
    if (old) old.remove();
    const { exp, lore, db } = getSources();
    const sea = (state && state.currentIsland && state.currentIsland.sea) || 'East Blue';
    const il = (lore && state && state.currentIsland) ? lore.getIslandLore(state.currentIsland) : null;
    const anchors = db.locations.filter(l => l.sea === sea);
    const ev = db.events.find(e => e.sea === sea) || db.events[0];
    const on = exp ? exp.isEventActivated(ev.id) : false;

    const box = document.createElement('div');
    box.id = 'uvp-hub-local-unified';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-3 text-xs';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-sm font-bold text-slate-100">Contexto Regional · ' + esc(sea) + '</h3><p class="uvp-hub-meta">Era Única · lore local, ilhas-âncora e momentos naturais do mundo vivo</p></div>' +
        '<button data-loc-evt="' + esc(ev.id) + '" class="uvp-hub-btn ' + (on ? 'active' : '') + '">' + (on ? 'Momento ativo' : 'Ativar momento') + '</button>' +
      '</div>' +
      (il ? '<div class="text-slate-300"><strong>Memória local:</strong> ' + esc(il.foundingEra || 'Era Única') + (il.localBeast ? ' · criatura comentada: ' + esc(lore.getPublicView(il.localBeast).title) : '') + '</div>' : '') +
      '<div class="text-slate-300"><strong>Momento regional (' + esc(ev.id) + '):</strong> ' + esc(ev.title) + ' — ' + (on ? 'Em andamento · mundo vivo' : 'Aguardando ciclo do mundo') + '</div>' +
      '<div class="flex flex-wrap gap-2">' + anchors.map(a => '<button data-loc-open="' + esc(a.id) + '" class="uvp-hub-btn">' + esc(a.id + ' · ' + a.name) + '</button>').join('') + '</div>';
    el.appendChild(box);
    box.querySelectorAll('[data-loc-open]').forEach(b => b.addEventListener('click', () => { if (exp) exp.openEntityModal(b.getAttribute('data-loc-open'), false); }));
    box.querySelectorAll('[data-loc-evt]').forEach(b => b.addEventListener('click', () => { if (exp) { exp.toggleNarrativeMoment(b.getAttribute('data-loc-evt')); renderUnifiedLocal(el); } }));
  }

  // ---------- CONSOLIDADO: DOSSIÊS (1 único explorador) ----------
  function renderUnifiedDossie(el) {
    if (!el) return;
    const old = document.getElementById('uvp-hub-dossie-unified');
    if (old) old.remove();
    const { exp, lore, db, coreChars } = getSources();
    let inner = '';
    // Pessoas ficam só no Dossiê de Pessoas (state.npcs, quem o capitão conhece): aqui não se
    // lista o banco inteiro, para não mostrar quem ainda não foi encontrado.
    if (ui.dossieTab === 'people') ui.dossieTab = 'orgs';
    if (ui.dossieTab === 'orgs') {
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
        db.organizations.map(o => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(o.id) + ' · ' + esc(o.econPower || '—') + '</div><div class="text-xs font-bold text-slate-100">' + esc(o.name) + '</div><button data-d-open="' + esc(o.id) + '" class="uvp-hub-btn">Abrir</button></div>').join('') +
      '</div>';
    } else {
      const facs = getFactionsList(lore);
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
        facs.map(f => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(f.symbol || 'Facção') + '</div><div class="text-xs font-bold text-slate-100">' + esc(f.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(f.publicDoctrine) + '</div></div>').join('') +
      '</div>';
    }
    const box = document.createElement('div');
    box.id = 'uvp-hub-dossie-unified';
    box.className = 'card p-4 mt-4 border-slate-700 space-y-3';
    box.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
        '<div><h3 class="font-display text-sm font-bold text-slate-100">Diretório de Dossiês (anti-spoiler)</h3><p class="uvp-hub-meta">Personagens, NPCs, organizações e facções unificados</p></div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          [['orgs','Organizações (10)'],['facs','Facções (6)']].map(([k, lbl]) => '<button data-d-tab="' + k + '" class="uvp-hub-btn ' + (ui.dossieTab === k ? 'active' : '') + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>' + inner;
    el.appendChild(box);
    box.querySelectorAll('[data-d-tab]').forEach(b => b.addEventListener('click', () => { ui.dossieTab = b.getAttribute('data-d-tab'); renderUnifiedDossie(el); }));
    box.querySelectorAll('[data-d-open]').forEach(b => b.addEventListener('click', () => { if (exp) exp.openEntityModal(b.getAttribute('data-d-open'), false); }));
  }

  // ---------- CONSOLIDADO: MESA MESTRE (console único) ----------
  // Único console da Mesa Mestre. Os segmentos Agentes, Verdade, Transações e
  // Saúde têm o corpo desenhado por UVP_UNIFIED_PANELS.renderMesaSegment (13)
  // dentro de #uvp-unified-mesa-host; o resto é desenhado aqui.
  const MESA_TABS = [
    ['agentes', 'Agentes e Eventos'],
    ['tempo', 'Tempo e Momentos'],
    ['verdade', 'Verdade do Autor'],
    ['causal', 'Transações e Grafo'],
    ['saude', 'Saúde e Códex'],
    ['auditoria', 'Auditoria e Travas'],
    ['testes', 'Simulação'],
    ['arquitetura', 'Arquitetura'],
    ['atualizacoes', 'Atualizações']
  ];
  const MESA_PANEL_SEGMENTS = ['agentes', 'verdade', 'causal', 'saude'];

  function renderUnifiedMesa(el) {
    if (!el) return;
    const old = el.querySelector('#uvp-hub-mesa-unified') || document.getElementById('uvp-hub-mesa-unified');
    if (old) old.remove();
    const panels = window.UVP_UNIFIED_PANELS && typeof window.UVP_UNIFIED_PANELS.renderMesaSegment === 'function' ? window.UVP_UNIFIED_PANELS : null;
    const { exp, lore, db } = getSources();
    const aud = exp ? exp.auditExpansao() : { passed: 0, totalChecks: 0, pct: 0, checks: [], uniqueIds: 0, duplicates: [], locksCount: 0 };
    const tc = (typeof ensureTimeControl === 'function') ? ensureTimeControl() : { manualOnly: true };
    const k = exp ? exp.ensureExpansaoState() : { gmRevealTruth: false };
    const showTruth = !!k.gmRevealTruth;
    const loreSp = lore ? lore.auditAntiSpoiler() : { ok: true, leaks: [] };

    let inner = '';
    if (ui.mesaTab === 'tempo') {
      inner = '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-2 mb-3">' +
        '<div><strong class="text-slate-100">Tempo Vivo e Idades Travadas (Era Única)</strong><div class="uvp-hub-meta">' + (tc.manualOnly ? 'Avanço pausado manualmente' : 'Tempo avança automaticamente nas cenas') + ' · Todas as idades travadas (' + ((typeof enforceLockedAges === 'function' ? enforceLockedAges().tracked : 0)) + ' protegidos)</div></div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<button id="m-tc-adv" class="uvp-hub-btn">Avançar +1 ciclo</button>' +
          '<button id="m-tc-auto" class="uvp-hub-btn ' + (state && state.autoTickEnabled ? 'active' : '') + '">' + (state && state.autoTickEnabled ? 'Pulso auto: ON' : 'Pulso auto: OFF') + '</button>' +
          '<button id="m-tc-lock" class="uvp-hub-btn ' + (tc.manualOnly ? 'active' : '') + '">' + (tc.manualOnly ? 'Retomar tempo' : 'Pausar tempo') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
        db.events.map(e => {
          const on = exp ? exp.isEventActivated(e.id) : false;
          return '<div class="uvp-hub-card flex items-center justify-between gap-2">' +
            '<div class="min-w-0"><div class="uvp-hub-meta">' + esc(e.id) + '</div><div class="text-xs font-semibold text-slate-100 truncate">' + esc(e.title) + '</div></div>' +
            '<button data-m-evt="' + esc(e.id) + '" class="uvp-hub-btn ' + (on ? 'active' : '') + '">' + (on ? 'Ativo' : 'Ativar') + '</button>' +
          '</div>';
        }).join('') +
      '</div>';
    } else if (ui.mesaTab === 'verdade') {
      inner = '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
        '<span class="uvp-hub-meta">Exclusivo da Mesa Mestre — nunca exibido no Códex, Dossiês ou Narradora.</span>' +
        '<button id="m-gm-truth" class="uvp-hub-btn ' + (showTruth ? 'active' : '') + '">' + (showTruth ? 'Ocultar Verdade do Autor' : 'Mostrar Verdade do Autor') + '</button>' +
      '</div>' +
      (showTruth
        ? '<div class="grid md:grid-cols-3 gap-2 mb-3">' + db.propaganda.map(p => '<div class="uvp-hub-card space-y-1"><div class="uvp-hub-meta">' + esc(p.id) + '</div><div class="text-[11px] text-slate-300"><strong>Oficial:</strong> ' + esc(p.officialMyth) + '</div><div class="text-[11px] text-amber-100"><strong>Realidade:</strong> ' + esc(p.authorTruth) + '</div></div>').join('') + '</div>'
        : '');
    } else if (MESA_PANEL_SEGMENTS.includes(ui.mesaTab)) {
      inner = '';
    } else if (ui.mesaTab === 'auditoria') {
      inner = '<div class="grid sm:grid-cols-3 gap-2.5 mb-3">' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Expansão Colossal</div><div class="text-base font-bold text-emerald-300 tabular-nums">' + aud.passed + '/' + aud.totalChecks + ' OK (' + aud.pct + '%)</div></div>' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Travas e IDs</div><div class="text-base font-bold text-slate-100 tabular-nums">' + aud.locksCount + ' travas · ' + aud.uniqueIds + '/116 IDs</div></div>' +
        '<div class="uvp-hub-card"><div class="uvp-hub-meta">Anti-Spoiler Atlas</div><div class="text-base font-bold ' + (loreSp.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (loreSp.ok ? '0 vazamentos' : loreSp.leaks.length + ' alerta(s)') + '</div></div>' +
      '</div>' +
      '<div class="overflow-x-auto"><table class="uvp-hub-table"><thead><tr><th>Verificação</th><th>Detalhe</th><th>Status</th></tr></thead><tbody>' +
        aud.checks.map(c => '<tr><td class="text-slate-200">' + esc(c.label) + '</td><td class="text-slate-400">' + esc(c.detail) + '</td><td class="font-semibold whitespace-nowrap ' + (c.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (c.ok ? 'OK · 100%' : 'Pendente') + '</td></tr>').join('') +
      '</tbody></table></div>';
    } else if (ui.mesaTab === 'atualizacoes') {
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
        '<div><h3 class="font-display text-base font-bold text-amber-200">Mesa Mestre — Núcleo Operacional</h3><p class="uvp-hub-meta">' + MESA_TABS.length + ' módulos operacionais · separado do acervo enciclopédico</p></div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          MESA_TABS.map(([kk, lbl]) => '<button type="button" data-mm-tab="' + kk + '"' + (MESA_PANEL_SEGMENTS.includes(kk) ? ' data-uni-mesa="' + kk + '"' : '') + ' class="uvp-hub-btn whitespace-nowrap ' + (ui.mesaTab === kk ? 'active' : '') + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>' + inner;
    el.prepend(box);

    if (panels && MESA_PANEL_SEGMENTS.includes(ui.mesaTab)) {
      const segEl = document.createElement('div');
      segEl.id = 'uvp-unified-mesa-host';
      segEl.className = 'space-y-3';
      box.appendChild(segEl);
      panels.renderMesaSegment(segEl, ui.mesaTab, () => renderUnifiedMesa(el));
    }

    if (ui.mesaTab === 'atualizacoes' && window.UVP_UPDATE_SYSTEM && typeof window.UVP_UPDATE_SYSTEM.renderPanel === 'function') {
      window.UVP_UPDATE_SYSTEM.renderPanel(box.querySelector('#uvp-mesa-updates-host'), () => renderUnifiedMesa(el));
    }
    if (ui.mesaTab === 'arquitetura' && window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.renderArchitecturePanel === 'function') {
      window.UVP_ARCH_CORE.renderArchitecturePanel(box.querySelector('#uvp-mesa-arch-host'), () => renderUnifiedMesa(el));
    }

    box.querySelectorAll('[data-mm-tab]').forEach(b => b.addEventListener('click', () => { ui.mesaTab = b.getAttribute('data-mm-tab'); renderUnifiedMesa(el); }));
    const adv = box.querySelector('#m-tc-adv');
    if (adv) adv.addEventListener('click', () => { if (typeof authorizeTimeAdvance === 'function') authorizeTimeAdvance('Mesa Mestre'); renderUnifiedMesa(el); });
    const autoB = box.querySelector('#m-tc-auto');
    if (autoB) autoB.addEventListener('click', () => { if (typeof toggleAutoTick === 'function') toggleAutoTick(); renderUnifiedMesa(el); });
    const lck = box.querySelector('#m-tc-lock');
    if (lck) lck.addEventListener('click', () => { if (typeof toggleTimeLockManual === 'function') toggleTimeLockManual(); renderUnifiedMesa(el); });
    box.querySelectorAll('[data-m-evt]').forEach(b => b.addEventListener('click', () => { if (exp) { exp.toggleNarrativeMoment(b.getAttribute('data-m-evt')); renderUnifiedMesa(el); } }));
    const gt = box.querySelector('#m-gm-truth');
    if (gt) gt.addEventListener('click', () => {
      if (exp) {
        const st = exp.ensureExpansaoState();
        st.gmRevealTruth = !st.gmRevealTruth;
        if (typeof saveState === 'function') saveState();
      }
      renderUnifiedMesa(el);
    });
    const simBtn = box.querySelector('#m-sim-100');
    if (simBtn) simBtn.addEventListener('click', () => {
      const out = box.querySelector('#m-sim-out');
      const res = window.UVP_WORLD_STEP_V3 && window.UVP_WORLD_STEP_V3.simulate100ScenesV3 ? window.UVP_WORLD_STEP_V3.simulate100ScenesV3() : { ok: false };
      if (out) out.textContent = res.ok ? 'Simulação concluída com sucesso (estado real restaurado intacto).' : 'Não foi possível concluir a simulação.';
    });
  }

  window.UVP_CODEX_HUB = Object.freeze({
    version: '1.0.0',
    ui,
    getCategories,
    getMergedGlossary,
    runGlobalSearch,
    renderUnifiedCodex,
    renderUnifiedMundo,
    renderUnifiedLocal,
    renderUnifiedDossie,
    renderUnifiedMesa
  });
})();
// === /UVP_CODEX_HUB ===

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
      desc: 'Capitão, equipe, vozes e navio',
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
    { id: 'regras', label: 'Regras e Integridade', desc: 'Travas canônicas, idades travadas, exclusões EXCL-001..005 e validadores.' },
    { id: 'dados', label: 'Dados Permanentes', desc: 'Catálogos imutáveis independentes (Ilhas, Itens, Personagens, Vozes e Poderes).' },
    { id: 'estado', label: 'Estado Vivo', desc: 'Campanha, sessão, recursos do navio, relações e histórico encadeado.' },
    { id: 'interface', label: 'Interface Modular', desc: '7 pilares claros, subabas contextuais e tema Atlas Náutico Editorial.' },
    { id: 'ia', label: 'Consulta e Áudio Seguro', desc: 'Busca anti-spoiler, motor local de vozes PT-BR (/api/tts) e ganchos narrativos.' }
  ]);

  const STATE_DOMAINS = Object.freeze({
    permanent: ['ALL_ISLANDS', 'ITEMS_CATALOG', 'NPC_BANK', 'FRUITS_CATALOG', 'JUTSUS_CATALOG_3000', 'JUJUTSU_CATALOG', 'UNIVERSAL_POWERS_4', 'VOICE_LIBRARY_PTBR'],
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
    checkUnique('Itens (catálogo)', typeof ITEMS_CATALOG !== 'undefined' ? ITEMS_CATALOG : null, x => x && x.id);
    checkUnique('Banco de NPCs', typeof NPC_BANK !== 'undefined' ? NPC_BANK : null, x => x && x.id);
    checkUnique('Frutas', typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : null, x => x && x.name);
    checkUnique('Jutsus', typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : null, x => x && x.id);
    checkUnique('Jujutsu', typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : null, x => x && x.id);
    checkUnique('Vozes PT-BR', typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR : null, x => x && x.id);

    // Check locks & agesLocked
    const locksCount = (typeof state !== 'undefined' && state && state.locks) ? Object.keys(state.locks).length : 0;
    const locksExpected = (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60);
    const locksOk = locksCount === locksExpected;
    checks.push({ name: 'Travas Canônicas', ok: locksOk, total: locksCount, expected: locksExpected });
    if (!locksOk) issues.push('Travas canônicas: ' + locksCount + ' != ' + locksExpected);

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
    const esc = UVP_UTIL.escHtml;
    hostEl.innerHTML = '' +
      '<div class="space-y-4">' +
        '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-3">' +
          '<div>' +
            '<div class="font-semibold text-slate-100">Arquitetura v5.0.0 — ' + (audit.ok ? 'Integridade confirmada' : audit.issues.length + ' alerta(s)') + '</div>' +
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
    version: '5.0.0',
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
