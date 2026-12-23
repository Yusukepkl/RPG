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

    if (!state.meta) state.meta = {};
    // Ilha, nome do local e mar atual são leituras de state.islandCode (UVP_SLICES, Pacote D).

    // Clima: state.weather, meta.weather e survivalState.weather são leituras da frente do dia na
    // região do navio (UVP_SLICES, Pacote V); não há o que unificar aqui.
    if (!state.survivalState) state.survivalState = { water: 85, rations: 80, log: [] };
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);

    // Normalize delayedConsequences dual schema without dropping pending consequences
    const normalizedDelayed = safeArray(state.delayedConsequences).map((dc, idx) => {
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

    if (JSON.stringify(normalizedDelayed) !== JSON.stringify(state.delayedConsequences)) state.delayedConsequences = normalizedDelayed;

    if (!state.islandStates || typeof state.islandStates !== 'object') state.islandStates = {};
    if (state.currentIsland && state.currentIsland.name) touchIslandLiveState(state.currentIsland.name);

    if (!Array.isArray(state.worldTimeline)) state.worldTimeline = [];
    // As metas das pessoas moram no registro de cada uma (UVP_NPC_ENGINE, Pacote V): sai o caderno à parte.
    if (state.npcAgendas !== undefined) delete state.npcAgendas;
    if (!Array.isArray(state.captainKnowledge)) state.captainKnowledge = [];
    if (!Array.isArray(state.promises)) state.promises = [];
    return state;
  }

  /** Ficha do estado vivo de uma ilha em que ainda não aconteceu nada. */
  function calmIslandState(key) {
    const base = (typeof ALL_ISLANDS !== 'undefined') ? ALL_ISLANDS.find(i => i.name === key) : null;
    return {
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
  function liveStateKey(islandName) {
    return islandName || (state.currentIsland && state.currentIsland.name) || (state.meta && state.meta.location) || 'Ilha Inicial';
  }

  /** Estado vivo de uma ilha, só leitura: ilha sem registro devolve a ficha calma, sem gravar. */
  function getIslandLiveState(islandName) {
    const key = liveStateKey(islandName);
    return (state.islandStates && state.islandStates[key]) || calmIslandState(key);
  }

  /** Registro do estado vivo para escrever nele (eventos do mundo): cria se ainda não existe. */
  function touchIslandLiveState(islandName) {
    const key = liveStateKey(islandName);
    if (!state.islandStates[key]) state.islandStates[key] = calmIslandState(key);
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
    const islSt = touchIslandLiveState(islandName);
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

    // A ilha guarda o que aconteceu nela (histórico do UVP_LIVING_WORLD).
    if (ev.code && !ev.regionWide && window.UVP_LIVING_WORLD) window.UVP_LIVING_WORLD.noteIsland(ev.code, { text: title, ref: ev.step || null });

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
    // Na crise e na fuga dos arcos a cena já é toda sobre a ilha; no mar, a ilha ficou para trás.
    const onIsland = !s.arcMoment && !(s.liveContext && s.liveContext.voyageActive);
    const say = list => window.UVP_NARRATIVE_ENGINE.freshLine(list, s.id);
    const envBits = !onIsland ? [] : [
      brief.tension >= 60 ? say([
        { key: 'tensa-1', text: `${brief.islandName} tá a um empurrão da briga; até as crianças andam em grupo.` },
        { key: 'tensa-2', text: 'Tem barricada de mesa virada na esquina, e o dono do bar serve por cima dela.' },
        { key: 'tensa-3', text: 'Ninguém deixa ninguém passar pelas costas hoje.' }
      ]) : brief.tension >= 30 ? say([
        { key: 'nervosa-1', text: `Tem gente nervosa demais no cais de ${brief.islandName}, e os portões fecham mais cedo.` },
        { key: 'nervosa-2', text: 'Uma discussão por causa de troco junta gente demais em volta.' },
        { key: 'nervosa-3', text: 'As lanternas da guarda passam duas vezes onde passavam uma.' }
      ]) : '',
      brief.destructionLevel >= 40 ? say(['Metade da rua ainda tá sem telhado desde a última briga.', 'Uma família janta no meio da rua, onde antes era a sala.', 'O entulho virou atalho, e já tem quem cobre passagem.'])
        : brief.destructionLevel > 0 ? say(['Ainda tem tábua nova remendando parede velha pela rua do porto.', 'Um pedreiro assobia em cima do que sobrou de um muro.', 'Tem cal fresca numa parede só, e todo mundo sabe por quê.']) : ''
    ].filter(Boolean);
    if (envBits.length) {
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
      const who = others.join(' e ');
      const many = others.length > 1;
      const seen = window.UVP_NARRATIVE_ENGINE.freshLine([
        { key: 'na-ilha-1', text: `${who} também ${many ? 'andam' : 'anda'} pela ilha; alguém viu passar pela rua do mercado hoje cedo.` },
        { key: 'na-ilha-2', text: `Na taverna, a cadeira de ${who} ainda tá quente.` },
        { key: 'na-ilha-3', text: `${who} ${many ? 'compraram' : 'comprou'} corda e fósforo hoje, e não ${many ? 'disseram' : 'disse'} para quê.` }
      ], s.id);
      if (seen) s.paragraphs.push({ speaker: 'Narrador', emotion: 'Na ilha', text: seen });
    }
    // Overdue promises echo
    if (brief.overduePromises.length && !s.arcMoment) {
      const owed = window.UVP_NARRATIVE_ENGINE.freshLine(brief.overduePromises.map(p => ({ key: 'promessa|' + p, text: `Uma promessa em aberto pesa no ambiente: ${p}.` })), s.id);
      if (owed) s.paragraphs.push({ speaker: 'Narrador', emotion: 'Dívida de Palavra', text: owed });
    }
    // Ensure 4 tactical situational choices anchored to tracked quest / island war state
    // Na crise e na fuga valem só as saídas que o diretor dos arcos deu.
    if (s.options.length < 4 && !s.arcMoment && !(s.liveContext && s.liveContext.voyageActive)) {
      const jq = safeArray(state.quests).find(q => q.id === state.trackedQuestId) || safeArray(state.quests).find(q => q.isMain);
      const atWar = brief.warStatus === 'conflito ativo';
      const isl = brief.islandName;
      const cap = state.meta.captainName;
      const ways = atWar ? [
        { label: `Avançar pelas sombras para contornar o conflito em ${isl}`, outcome: `${cap} dá a volta pelos fundos de ${isl}, de muro em muro, enquanto a briga come a rua da frente.` },
        { label: 'Passar pelo porão das casas enquanto a rua briga', outcome: `${cap} atravessa três porões e uma cozinha, e ninguém na rua percebe.` }
      ] : jq ? [
        { label: `Inspecionar pistas discretas ligadas a "${jq.title}"`, outcome: `${cap} pergunta pouco, olha muito, e volta com um detalhe que não batia.` },
        { label: `Rever com calma o que já se sabe sobre "${jq.title}"`, outcome: `${cap} espalha papel, moeda e migalha na mesa e refaz o caminho até a parte que não encaixa.` }
      ] : [
        { label: `Seguir de longe quem parece conhecer cada beco de ${isl}`, outcome: `${cap} segue o passo de um carregador por meia ${isl} e aprende dois atalhos e uma porta que não abre.` },
        { label: `Subir no telhado mais alto e olhar ${isl} de cima`, outcome: `Do telhado, ${cap} vê o que a rua esconde: quem anda em dupla, quem anda depressa e qual janela nunca abre.` },
        { label: 'Puxar conversa com quem tá sozinho no balcão', outcome: `${cap} paga uma rodada e ouve a história errada primeiro. A certa vem na segunda caneca.` }
      ];
      const label = window.UVP_NARRATIVE_ENGINE.freshLine(ways.map(w => w.label), s.id, { always: true });
      s.options.push({
        id: 'opt-mega-tatico',
        label,
        rumo: 'Olhos na ilha',
        prioridade: atWar ? 'Alta: evita desgaste desnecessário' : 'Média: prepara o próximo passo',
        risco: brief.tension >= 60 ? 'Alto: patrulhas e rivais em alerta' : 'Baixo: observação sem exposição',
        preco: 'Tempo e atenção redobrada',
        outcome: ways.find(w => w.label === label).outcome,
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

  function runVerificationSuite() {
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

  window.UVP_MEGA_UPGRADE = Object.freeze({
    version: '1.0.0',
    injectLocalLiveStateCard,
    decorateAtlasConflictHalos,
    injectWantedMural,
    bindCodexSpoilerGuard,
    ensureMegaState,
    getIslandLiveState,
    touchIslandLiveState,
    propagateWorldEvent,
    stepAutonomousWorld,
    buildNarratorBrief,
    validateSceneCoherence,
    enrichCurrentScene,
    applyVisualAtmosphere,
    areBaselineLocksIntact,
    baselineLocksJson: BASELINE_LOCKS_JSON
  });

  window.UVP_MEGA_UPGRADE_V2 = Object.freeze({
    version: '2.0.0',
    enrichSceneDeepV2,
    buildSceneStageSvg,
    runVerificationSuiteV2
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

    // O balcão clandestino recebe mercadoria nova (UVP_PROCEDURAL_ENGINE, peças do catálogo).
    if (source === 'pulse' && window.UVP_PROCEDURAL_ENGINE) window.UVP_PROCEDURAL_ENGINE.restockBlackMarket(day);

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
        // Convivência com o capitão: a afinidade só sobe (relationNeverRegresses).
        touchCrewRelation(capName, member.name, { affinity: 1 });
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
      const islSt = mega1.touchIslandLiveState(ev.island);
      applyTerritoryTransition(islSt, ev.kind, Number(ev.severity) || 3, ev.faction, day);
      escalateMarineHeatAndBounties(ev, day);
    }
    syncAuxiliarySystemsV3(source, day, ev);
    // Quem entrou no mundo neste passo ganha ficha, e as pendências viram consequência aqui, não na tela.
    syncStoryQuestsFromWorld();
    hydrateAllProfiles();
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
    const discInfo = isl ? islandPlacesView(isl) : null;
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
    // Prosa do mundo andando (guia do narrador): sem nível, sem "x/5", sem rótulo de sistema.
    const inSea = `${/^Grand Line/.test(b.sea) ? 'Pela' : 'Pelo'} ${b.sea}`;
    const notes = b.nearbySupernovas.map((name, k) => ({
      key: 'bando|' + name,
      text: k % 2 ? `Um barqueiro jura que viu a bandeira de ${name} passar ao largo.` : `${inSea}, corre o nome de ${name}: outro bando que também tá subindo.`
    }));
    if (b.marineHeatLevel >= 4) notes.push({ key: 'patrulha-4', text: 'Patrulha dobrada no porto, e os soldados olham rosto por rosto.' });
    else if (b.marineHeatLevel >= 3) notes.push({ key: 'patrulha-3', text: 'Os cartazes da Marinha no cais são novos, e a tinta ainda borra.' });
    b.activeOaths.forEach(o => notes.push({ key: 'palavra|' + o, text: `A palavra dada ainda pesa: ${o}.` }));
    b.overdueDeadlines.forEach(d => notes.push({ key: 'prazo|' + d, text: `Tem prazo vencendo: ${d}.` }));
    b.openMysteries.forEach(m => notes.push({
      key: 'misterio|' + m,
      text: /\?$/.test(m) ? `Numa mesa de canto, a pergunta volta: ${m.charAt(0).toLowerCase() + m.slice(1)}` : `Por aqui, ninguém esqueceu ${m}.`
    }));
    if (!s.arcMoment) {
      // Uma notícia por cena, e nenhuma volta antes de o porto ter tempo de esquecer.
      const news = window.UVP_NARRATIVE_ENGINE.freshLine(notes, s.id, { rest: 15 });
      if (news) s.paragraphs.push({ speaker: 'Narrador', emotion: 'Notícia do mar', text: news });
    }
    s._v3Enriched = true;
    return s;
  }

  /**
   * Fecha a cena atual com o que o mundo acrescenta a ela (humor da ilha, quem anda por perto, saída
   * tática, notícia do mar). Faz parte do nascimento da cena: criação e avanço chamam uma vez, na
   * transação deles. As telas só leem.
   */
  function enrichScene() {
    const s = state.currentScene;
    if (!s) return null;
    s._megaEnriched = s._megaEnrichedV2 = s._v3Enriched = false;
    mega1.enrichCurrentScene();
    mega2.enrichSceneDeepV2();
    return enrichSceneV3();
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
        <div class="relative w-full">
          <svg viewBox="0 0 1120 160" class="absolute inset-0 w-full h-full block" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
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
          <div class="relative min-h-28 sm:min-h-36 px-4 py-3 flex flex-wrap items-end content-end justify-between gap-2 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent">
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
      // O dia e os campos espelhados são leituras do dono: sem isto viram cópias soltas.
      UVP_CLOCK.install(state);
      UVP_SLICES.install(state);
    }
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
    simulate100ScenesV3
  });
  // Nome antigo, mantido por compatibilidade (não é um barramento).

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
    buildNarratorBriefV3,
    enrichScene
  });

  window.UVP_VISUAL_DIRECTOR_V3 = Object.freeze({
    version: '3.0.0',
    stampWantedMuralV3,
    syncAtmosphere,
    buildParallaxStageV3,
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
  const LORE_ERAS_7 = Object.freeze(codexColecao('LORE_ERAS_7'));

  const BESTIARY_CATALOG_60 = Object.freeze(codexColecao('BESTIARY_CATALOG_60').map(b => Object.freeze(b)));

  // -------------------- 3. LENDAS & MITOS (30) --------------------
  const LEGENDS_MYTHS_30 = Object.freeze(codexColecao('LEGENDS_MYTHS_30').map(x => Object.freeze(x)));

  // -------------------- 4. RELÍQUIAS & ITENS COM HISTÓRIA (40) --------------------
  const RELIC_CHRONICLES_40 = Object.freeze(codexColecao('RELIC_CHRONICLES_40').map(x => Object.freeze(x)));

  // -------------------- 5. CRÔNICAS DE FACÇÕES & POTÊNCIAS --------------------
  const FACTION_CHRONICLES = Object.freeze(Object.fromEntries(codexColecao('FACTION_CHRONICLES').map(f => [f._k, f._v])));

  // -------------------- 6. GLOSSÁRIO EXPANDIDO (60+ VERBETES) --------------------
  const GLOSSARY_EXT_60 = Object.freeze(codexColecao('GLOSSARY_EXT_60').map(x => Object.freeze(x)));

  // -------------------- 7. MISTÉRIOS (18), JURAMENTOS (12) & SEGREDOS (20) --------------------
  const MYSTERIES_SEED_18 = Object.freeze(codexColecao('MYSTERIES_SEED_18').map(x => Object.freeze(x)));

  const OATHS_SEED_12 = Object.freeze(codexColecao('OATHS_SEED_12').map(x => Object.freeze(x)));

  const SECRETS_SEED_20 = Object.freeze(codexColecao('SECRETS_SEED_20').map(x => Object.freeze(x)));

  // -------------------- 8. ENRIQUECEDORES DETERMINÍSTICOS (100% COBERTURA) --------------------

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
    getIslandLore,
    getFactionChronicle,
    getPublicView,
    revealByContext,
    getStats,
    auditAntiSpoiler,
    ensureLoreExpansionState
  });

  try { ensureLoreExpansionState(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('boot:lore', e); }
})();
// === /UVP_LORE_ATLAS ===

// === UVP_EXPANSAO_COLOSSAL ===
(function () {
  'use strict';
  if (window.UVP_EXPANSAO_COLOSSAL) return;

  const DB = codexBaseCanonica();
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
        activatedEvents: {}
      };
    }
    delete state.expansaoKnowledge.lastAudit; // resultado de conferência que saves antigos guardavam à toa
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

  /** A Mesa Mestre está mostrando a Verdade do Autor? (só leitura) */
  function isTruthRevealed() {
    return Boolean(state.expansaoKnowledge && state.expansaoKnowledge.gmRevealTruth);
  }
  function toggleTruthRevealed() {
    const res = window.UVP_TRANSACTION_ENGINE.run({
      name: 'Verdade do Autor na Mesa Mestre', engines: ['UVP_WORLD_CODEX'],
      execute: () => { const k = ensureExpansaoState(); k.gmRevealTruth = !k.gmRevealTruth; return { ok: true }; }
    });
    return Boolean(res && res.ok) && isTruthRevealed();
  }

  function isEventActivated(evtId) {
    const k = state.expansaoKnowledge;
    return !!(k && k.activatedEvents && k.activatedEvents[evtId]);
  }
  function toggleNarrativeMoment(evtId) {
    window.UVP_TRANSACTION_ENGINE.run({
      name: 'Momento narrativo ' + evtId, engines: ['UVP_WORLD_CODEX'],
      execute: () => {
        const k = ensureExpansaoState();
        k.activatedEvents[evtId] = !k.activatedEvents[evtId];
        if (k.activatedEvents[evtId]) discoverEntity(evtId, 'confirmed', 'Momento autorizado pelo jogador');
        return { ok: true };
      }
    });
    return isEventActivated(evtId);
  }
  function renderTimeControlBar(hostEl, prefixId) {
    if (!hostEl) return;
    const old = document.getElementById(prefixId);
    if (old) old.remove();
    const tc = (typeof ensureTimeControl === 'function') ? ensureTimeControl() : { manualOnly: true };
    const bar = document.createElement('div');
    bar.id = prefixId;
    bar.className = 'card p-3 mb-3 border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs';
    bar.innerHTML =
      '<div><strong class="text-slate-100">Era Única · Tempo vivo contínuo</strong>' +
      '<div class="uvp-exp-meta">' + (tc.manualOnly ? 'Pausado manualmente' : 'Avança a cada cena') + ' · Idades travadas (' + Object.keys(tc.ageSnapshot || {}).length + ' protegidos) · Sem time skip</div></div>' +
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
    const k = state.expansaoKnowledge;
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

    const discoveredCount = all.filter(x => getEntityStatus(x.id) !== 'hidden').length;

    const checks = [
      { id: 'VOL01', label: 'VOL01 — Travas canônicas & baseline', ok: locksCount >= (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60) && grandLineOk, detail: locksCount + ' travas · grandLineLockedUntilReady=' + String(locksObj.grandLineLockedUntilReady) },
      { id: 'VOL02', label: 'VOL02 — Era Única (6 memórias unificadas), religiões & propaganda', ok: erasOk && DB.religions.length >= 4 && DB.propaganda.length === 3, detail: DB.eras.length + ' eras · ' + DB.religions.length + ' tradições · ' + DB.propaganda.length + ' mitos' },
      { id: 'VOL03', label: 'VOL03 — 14 Ilhas-Âncora (LOC-001..014, com Homens-Peixe e Inferno) & rotas', ok: DB.locations.length === 14 && DB.routes.length >= 8, detail: DB.locations.length + ' LOC · ' + DB.routes.length + ' rotas' },
      { id: 'VOL04', label: 'VOL04 — 14 NPCs + 2 CHAR (Helena mentora -> Mina 19a; Haruki != Gojo)', ok: DB.npcs.length === 14 && DB.chars.length === 2 && helenaOk && harukiOk, detail: DB.npcs.length + ' NPC · ' + DB.chars.length + ' CHAR' },
      { id: 'VOL05', label: 'VOL05 — 8 Sistemas, 5 eixos PD/HT/EI/RV/IP & regras de ouro', ok: DB.powerSystems.length === 8 && DB.goldenRules.length === 3 && DB.scalingAxes.length >= 5, detail: DB.powerSystems.length + ' SYS · ' + DB.goldenRules.length + ' regras de ouro' },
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
    return {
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

  // ---------- MODAL SEGURA ANTI-SPOILER ----------
  const favLabel = (id) => (window.UVP_CODEX.isFavorite(id) ? '★ Favorita' : '☆ Favoritar');
  function closeModal() {
    const old = document.getElementById('uvp-exp-modal-root');
    if (old) closeDialog(old);
  }

  /** Ficha de uma ilha do atlas (ALL_ISLANDS, códex único) pelo código, no formato das fichas do hub. */
  function islandEntity(code) {
    const isl = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS.find(i => i.code === code) : null;
    if (!isl) return null;
    const fields = {};
    [['Cultura', isl.culture], ['Tipo', isl.islandType], ['Rank', isl.tier], ['Região', isl.region], ['Autoridade', isl.authority], ['Economia', isl.economy], ['Conflito', isl.currentConflict], ['Fundo', isl.background], ['Boato', isl.rumorHook]]
      .forEach(([k, v]) => { if (v) fields[k] = v; });
    return { _kind: 'ILHA', id: isl.code, name: isl.name, sea: isl.sea, fields };
  }
  /** Botão "Ver ilha" do atlas: abre a ficha da ilha com a lore do códex. */
  function openIslandModal(code) { openEntityModal(code); }

  /** Lore livre do códex único (vozes, atlas, história) para um ID, pronta para a ficha. Nunca traz texto de mestre. */
  function codexLoreHtml(id) {
    const cu = window.UVP_CODEX_UNICO;
    const txt = cu && typeof cu.loreDe === 'function' ? cu.loreDe(id) : '';
    if (!txt) return '';
    const linhas = String(txt).replace(/\*\*/g, '').replace(/`/g, '').split(/\n+/).map(l => l.trim()).filter(Boolean);
    return '<div class="mt-3 p-3 rounded-lg border border-slate-800 bg-slate-950 text-xs leading-relaxed space-y-1.5">' +
      '<div class="text-amber-300 font-semibold">Do códex</div>' +
      linhas.map(l => '<p class="text-slate-200">' + esc(l) + '</p>').join('') +
    '</div>';
  }

  /** Tipo e dados da imagem de uma ficha. Só entra o que a ficha pública mostra, nunca o segredo. */
  function entityPicture(ent) {
    const name = ent.name || ent.title || ent.question || ent.id;
    const id = String(ent.id);
    const kind = ent._kind || id.split('-')[0];
    if (kind === 'ILHA') return { kind: 'ilha', data: ALL_ISLANDS.find(i => i.code === id) };
    if (kind === 'LOC' || ent.code) return { kind: 'ilha', data: { name, code: ent.code || id, sea: ent.sea, culture: ent.culture, background: ent.summary || ent.background } };
    if (kind === 'NPC' || kind === 'CHAR') return { kind: 'pessoa', data: ent };
    if (kind === 'ITEM' || kind === 'ITM') return { kind: 'item', data: { name, bg: ent.summary } };
    if (kind === 'ORG') return { kind: 'bandeira', data: { name, look: ent.ideology } };
    if (['SYS', 'SKL', 'TEC'].includes(kind)) return { kind: 'poder', data: { name, look: ent.description || ent.effect || ent.summary } };
    const look = kind === 'MYS' ? getPublicMystery(ent).knowledge : ent.summary || ent.consequences || name;
    return { kind: 'cena', data: { name, look, sea: ent.sea } };
  }

  function openEntityModal(id, allowGmTruth) {
    const all = getAllEntities();
    // Entrada criada na partida (camada dinâmica do códex) entra pelo códex, já sem a verdade escondida.
    const dyn = window.UVP_WORLD_CODEX ? window.UVP_WORLD_CODEX.getEntry(id, allowGmTruth ? 'MESA_MESTRE' : undefined) : null;
    const ent = all.find(x => x.id === id) || (dyn && dyn.dynamic ? Object.assign({ _kind: 'DYN' }, dyn) : null) || islandEntity(id);
    if (!ent) return;
    closeModal();
    const showTruth = Boolean(allowGmTruth) && isTruthRevealed();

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

    const pic = entityPicture(ent);
    bodyHtml = '<div class="mb-3">' + illustrationButton(pic.kind, pic.data, ILLUSTRATION_WIDE.includes(pic.kind) ? 'w-full aspect-video max-h-56 rounded-lg border border-slate-700 object-cover' : 'w-32 h-32 rounded-lg border border-slate-700 object-cover', { wide: ILLUSTRATION_WIDE.includes(pic.kind) }) + '</div>' + bodyHtml;
    bodyHtml += codexLoreHtml(ent.id);

    const wrap = document.createElement('div');
    wrap.id = 'uvp-exp-modal-root';
    wrap.className = 'uvp-exp-modal-bg';
    wrap.innerHTML =
      '<div class="uvp-exp-modal">' +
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
    document.body.appendChild(wrap);
    const btn = document.getElementById('uvp-exp-modal-close');
    btn.addEventListener('click', closeModal);
    openDialog(wrap, { label: title, hide: () => wrap.remove(), focus: btn });
    const fav = document.getElementById('uvp-exp-modal-fav');
    if (fav) fav.addEventListener('click', () => {
      window.UVP_CODEX.toggleFavorite(ent.id);
      fav.textContent = favLabel(ent.id);
      fav.setAttribute('aria-pressed', String(window.UVP_CODEX.isFavorite(ent.id)));
      const codexEl = document.getElementById('tab-codex');
      if (codexEl && !codexEl.classList.contains('hidden')) window.UVP_CODEX_HUB.renderUnifiedCodex(codexEl);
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
    auditExpansao,
    openEntityModal,
    entityPicture,
    ensureExpansaoState,
    isTruthRevealed,
    toggleTruthRevealed,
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
    mesaTab: 'agentes',
    unicoCat: 'todas',
    unicoCult: 'Todas',
    unicoQ: '',
    unicoPage: 1
  };
  let lastCodexEl = null;

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const esc = UVP_UTIL.escHtml;

  function getSources() {
    const exp = window.UVP_EXPANSAO_COLOSSAL || null;
    const lore = window.UVP_LORE_ATLAS || null;
    const db = exp && exp.db ? exp.db : {
      eras: [], religions: [], propaganda: [], lostTech: [], locations: [], routes: [],
      npcs: [], chars: [], powerSystems: [],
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
      { id: 'unico',     label: 'Códex Único (tudo)',  count: (window.UVP_CODEX_UNICO && window.UVP_CODEX_UNICO.estado().total) || '' },
      { id: 'islands',   label: 'Ilhas e Rotas',       count: db.locations.length + islands.length },
      { id: 'people',    label: 'Personagens e NPCs',  count: coreChars.length + metOriginals.length },
      { id: 'bestiary',  label: 'Bestiário',           count: bestCount },
      { id: 'factions',  label: 'Facções e Orgs',      count: facCount },
      { id: 'cultures',  label: 'Culturas',            count: CULTURES.length },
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

    const cultHits = window.UVP_CULTURE_ENGINE.view().flatMap(c => (hit(c.name) ? [{ kind: 'Cultura', id: 'cultura-' + c.index, title: c.name, meta: c.bondLabel, text: c.milestones[0] ? c.milestones[0].title + ', em ' + c.milestones[0].islandName + '.' : 'Nenhuma história dela chegou ao navio ainda.' }] : [])
      .concat(c.milestones.filter(m => hit(m.title + ' ' + m.islandName + ' ' + m.text)).map(m => ({ kind: 'História', id: c.index + m.title, title: m.title, meta: c.name + ' · ' + m.islandName, text: m.text }))));
    if (cultHits.length) groups.push({ cat: 'cultures', title: 'Culturas', items: cultHits.slice(0, 12) });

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

    if (window.UVP_CODEX_UNICO) {
      const uHits = window.UVP_CODEX_UNICO.buscar(rawQuery, { mar: sea === 'Todos' ? '' : sea, topK: 12 })
        .map(h => ({ kind: 'Códex Único · ' + h.cat, id: h.id, title: h.nome, meta: [h.cultura, h.mar, h.rank].filter(Boolean).join(' · '), text: plainCodex(h.texto) }));
      if (uHits.length) groups.push({ cat: 'unico', title: 'Códex Único (toda a lore)', items: uHits });
    }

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

  function plainCodex(t) { return String(t || '').replace(/\*\*/g, '').replace(/`/g, '').replace(/\s*\n\s*/g, ' ').trim(); }

  /** Que tipo de imagem cada parte do códex pede; o que falta aqui é cena. */
  const UNICO_CAT_IMAGE = { ilhas: 'ilha', personagens: 'pessoa', itens: 'item', poderes: 'poder', bestiario: 'criatura', faccoes: 'bandeira', tripulacoes: 'bandeira' };
  const HIT_CAT_IMAGE = { islands: 'ilha', people: 'pessoa', bestiary: 'criatura', factions: 'bandeira', powers: 'poder', items: 'item' };

  const anchorPicture = (l) => ({ name: l.name, code: l.id, sea: l.sea, culture: l.culture, background: l.summary });
  const entityPicture = (ent) => window.UVP_EXPANSAO_COLOSSAL.entityPicture(ent);
  function culturePicture(name) {
    const t = codexColecao('ISLAND_TRADITIONS').find(x => illustrationPlainName(x.culture) === illustrationPlainName(name));
    return { name: illustrationPlainName(name), look: (t && t.flavor) || name };
  }

  const UNICO_CAT_LABELS = { todas: 'Todas as categorias', ilhas: 'Ilhas', personagens: 'Personagens', itens: 'Itens e relíquias', poderes: 'Poderes e técnicas', culturas: 'Culturas', bestiario: 'Bestiário', misterios: 'Mistérios', faccoes: 'Facções', tripulacoes: 'Tripulações', eventos: 'Eventos', mundo: 'Mundo' };
  const UNICO_CULTURAS = ['Corsários (One Piece)', 'Clãs de Selos (Naruto)', 'Conventos de Barreiras (Jujutsu)', 'Reinos de Grimórios (Black Clover)', 'Dojôs da Lâmina Espiritual (Bleach)', 'Guildas de Caçadores (Hunter x Hunter)', 'Serras da Respiração (Demon Slayer)', 'Ilhas-Templo de Ki (Dragon Ball)', 'Fortalezas do Ferro Negro (Berserk)', 'Oficinas da Troca (Fullmetal Alchemist)', 'Atóis dos Despertos (X-Men / Marvel)', 'Portos de Detetives (DC / Vertigo)'];

  function renderUnicoBody() {
    const cu = window.UVP_CODEX_UNICO;
    const st = cu ? cu.estado() : { disponivel: false, total: 0, categorias: {}, entradasCarregadas: 0 };
    const cats = ['todas'].concat(Object.keys(st.categorias || {}));
    const res = cu ? cu.listar({ cat: ui.unicoCat, cultura: ui.unicoCult === 'Todas' ? '' : ui.unicoCult, mar: ui.sea === 'Todos' ? '' : ui.sea, texto: ui.unicoQ, pagina: ui.unicoPage, porPagina: 24 }) : { total: 0, pagina: 1, paginas: 1, itens: [] };
    const head =
      '<div class="uvp-hub-card mb-3 space-y-2">' +
        '<div class="text-xs font-bold text-slate-100">Códex Único: toda a lore do mundo num lugar só</div>' +
        '<div class="uvp-hub-meta">' + (st.disponivel ? (st.total + ' entradas no códex · ' + st.colecoes + ' catálogos do jogo lidos daqui') : 'O códex único não foi carregado (public/js/00-codex-dados.js).') + '</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<select id="hub-unico-cat" aria-label="Categoria do códex único" class="px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
            cats.map(c => '<option value="' + esc(c) + '" ' + (ui.unicoCat === c ? 'selected' : '') + '>' + esc(UNICO_CAT_LABELS[c] || c) + (st.categorias && st.categorias[c] ? ' (' + st.categorias[c] + ')' : '') + '</option>').join('') +
          '</select>' +
          '<select id="hub-unico-cult" aria-label="Cultura" class="px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
            ['Todas'].concat(UNICO_CULTURAS).map(c => '<option ' + (ui.unicoCult === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') +
          '</select>' +
          '<input id="hub-unico-q" type="text" value="' + esc(ui.unicoQ) + '" aria-label="Buscar no códex único" placeholder="Buscar nome, lugar, poder..." class="flex-1 min-w-[160px] px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
        '</div>' +
      '</div>';
    if (!res.itens.length) {
      return head + '<div class="py-8 text-center text-xs text-slate-400">' + 'Nada encontrado com esses filtros.' + '</div>';
    }
    return head +
      '<div class="uvp-hub-meta mb-2">' + res.total + ' resultado(s) · página ' + res.pagina + ' de ' + res.paginas + '</div>' +
      '<div class="grid sm:grid-cols-2 gap-2.5">' +
        res.itens.map(it =>
          '<div class="uvp-hub-card space-y-1">' + illustrationThumb(UNICO_CAT_IMAGE[it.cat] || 'cena', { name: it.nome, look: plainCodex(it.texto), sea: it.mar, culture: it.cultura, bg: plainCodex(it.texto), background: plainCodex(it.texto) }) + '' +
            '<div class="uvp-hub-meta">' + esc([UNICO_CAT_LABELS[it.cat] || it.cat, it.cultura, it.mar, it.rank].filter(Boolean).join(' · ')) + '</div>' +
            '<div class="text-xs font-bold text-slate-100">' + esc(it.nome) + '</div>' +
            '<div class="text-[11px] text-slate-300 line-clamp-4">' + esc(plainCodex(it.texto).slice(0, 420)) + '</div>' +
          '</div>'
        ).join('') +
      '</div>' +
      '<div class="flex justify-between mt-3">' +
        '<button id="hub-unico-prev" class="uvp-hub-btn" ' + (res.pagina <= 1 ? 'disabled' : '') + '>Anterior</button>' +
        '<button id="hub-unico-next" class="uvp-hub-btn" ' + (res.pagina >= res.paginas ? 'disabled' : '') + '>Próxima</button>' +
      '</div>';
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
                '<div class="uvp-hub-card space-y-1">' + illustrationThumb(HIT_CAT_IMAGE[g.cat] || 'cena', { name: it.title, look: it.text, code: it.islCode || (g.cat === 'islands' ? it.openId : ''), bg: it.text, background: it.text }) + '' +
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

    if (ui.cat === 'unico') return renderUnicoBody();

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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('ilha', anchorPicture(l)) + '' +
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
              '<select id="hub-isl-tier" aria-label="Rank da ilha" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option>Todos</option>' + tiers.map(t => '<option ' + (ui.islandTier === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
              '<select id="hub-isl-kind" aria-label="Tipo da ilha" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option value="Todas">Todos tipos</option>' + kinds.map(k => '<option value="' + esc(k.key) + '" ' + (ui.islandKind === k.key ? 'selected' : '') + '>' + esc(k.label) + '</option>').join('') + '</select>' +
              '<select id="hub-isl-cult" aria-label="Cultura da ilha" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100"><option value="Todas">Todas culturas</option>' + cults.map(c => '<option ' + (ui.islandCult === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
            '</div>' +
          '</div>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">' +
            slice.map(i =>
              '<div class="uvp-hub-card space-y-0.5">' + illustrationThumb('ilha', i) +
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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('pessoa', { id: c.id, name: c.name }) + '' +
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
              return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('pessoa', n) + '' +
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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('criatura', { name: pv.title, look: pv.summary, sea: b.sea }) + '' +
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
            '<div class="uvp-hub-card space-y-1">' + illustrationThumb('bandeira', { name: f.name, look: [f.symbol, f.publicDoctrine].filter(Boolean).join('. ') }) + '' +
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
              '<div class="uvp-hub-card space-y-1">' + illustrationThumb('bandeira', { name: o.name, look: o.ideology }) + '' +
                '<div class="uvp-hub-meta">' + esc(o.id) + ' · Econômico: ' + esc(o.econPower || '—') + ' · Militar: ' + esc(o.milPower || '—') + '</div>' +
                '<div class="text-xs font-bold text-slate-100">' + esc(o.name) + '</div>' +
                '<div class="text-[11px] text-slate-300">' + esc(o.ideology) + '</div>' +
                '<button data-hub-open="' + esc(o.id) + '" class="uvp-hub-btn mt-1">Abrir ficha</button>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'cultures') {
      const known = { ajudar: 'O bando ajudou.', atrapalhar: 'O bando atrapalhou.', lucrar: 'O bando lucrou.', assistir: 'O bando assistiu.', entregar: 'O bando contou à Marinha.' };
      const tones = [['a', 'Alianças'], ['x', 'Rixas'], ['d', 'Desconfiança'], ['e', 'Respeito'], ['c', 'Comércio']];
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-1">As culturas do mar (' + CULTURES.length + ')</h3>' +
        '<div class="uvp-hub-meta mb-3">Um mundo só. Aqui fica o que o bando já soube de cada uma, e como ela vê o bando.</div>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          window.UVP_CULTURE_ENGINE.view().map(c =>
            '<article class="uvp-hub-card space-y-2" data-culture="' + c.index + '">' + illustrationThumb('cena', culturePicture(c.name)) +
              '<div class="flex flex-wrap items-center justify-between gap-2"><h4 class="text-xs font-bold text-slate-100">' + esc(c.name) + '</h4><span class="uvp-hub-meta">' + esc(c.bondLabel) + '</span></div>' +
              '<div class="text-[11px] text-slate-400">' + tones.map(([k, label]) => { const list = c.ties.filter(t => t.tone === k).map(t => t.name); return list.length ? '<div><strong class="text-slate-300">' + label + ':</strong> ' + esc(list.join(', ')) + '.</div>' : ''; }).join('') + '</div>' +
              (c.milestones.length
                ? c.milestones.map(m => '<div class="text-[11px] text-slate-300"><strong class="text-slate-100">' + esc(m.title) + '</strong> · ' + esc(m.islandName) + ', dia ' + m.day + '. ' + esc(m.text) + (known[m.act] ? ' <span class="text-amber-200">' + known[m.act] + '</span>' : '') + '</div>').join('')
                : '<div class="text-[11px] text-slate-400">Nenhuma história dela chegou ao navio ainda.</div>') +
            '</article>'
          ).join('') +
        '</div>';
    }

    if (ui.cat === 'powers') {
      return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Sistemas de poder (' + db.powerSystems.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 gap-2.5">' +
          db.powerSystems.map(s =>
            '<div class="uvp-hub-card space-y-1">' + illustrationThumb('poder', { name: s.name, look: s.summary }) + '' +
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
            db.passives.map(s => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('poder', { name: s.name, look: s.effect }) + '<div class="uvp-hub-meta">' + esc(s.id) + ' · ' + esc(s.systemRef) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(s.name) + '</div><button data-hub-open="' + esc(s.id) + '" class="uvp-hub-btn">Ver</button></div>').join('') +
          '</div>' +
          '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
            db.techniques.map(t => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('poder', { name: t.name, look: t.description }) + '<div class="uvp-hub-meta">' + esc(t.id) + ' · ' + esc(t.systemRef) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(t.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(t.description) + '</div><button data-hub-open="' + esc(t.id) + '" class="uvp-hub-btn">Ver</button></div>').join('') +
          '</div>' +
        '</div>' +
        '<div class="uvp-hub-divider">' +
          interactionRulesHtml() +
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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('item', { name: it.name, bg: it.summary }) + '' +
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
          catalogItems.map(it => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('item', it) + '' +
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
              return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('item', { name: pv.title, kind: r.category, bg: pv.summary }) + '<div class="uvp-hub-meta">' + esc(r.id) + ' · ' + esc(r.category) + ' · ' + esc(r.sea) + '</div><div class="text-xs font-bold text-slate-100">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div>' + (rbg ? '<div class="text-[10px] text-violet-300"><strong>Linhagem:</strong> ' + esc(rbg.popInspiration) + '</div>' : '') + '</div>';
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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: pv.question, look: pv.knowledge }) + '' +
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
              return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: pv.title, look: pv.summary, sea: x.sea }) + '<div class="uvp-hub-meta">' + esc(kind) + ' · ' + esc(x.sea) + ' · ' + (pv.unlocked ? 'Descoberto' : 'Rumor') + '</div><div class="text-xs font-bold text-slate-100 truncate">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div></div>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    if (ui.cat === 'scenes') {
      const list = window.UVP_JOGAR.searchSceneArchive(ui.sceneQ, ui.sceneMarked);
      return '<div class="flex flex-wrap items-center gap-2 mb-3">' +
          '<input id="hub-scene-q" type="text" value="' + esc(ui.sceneQ) + '" aria-label="Buscar nas cenas vividas" placeholder="Buscar nas cenas vividas..." class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
          '<button id="hub-scene-marked" class="uvp-hub-btn ' + (ui.sceneMarked ? 'active' : '') + '" aria-pressed="' + ui.sceneMarked + '">Só as marcadas</button>' +
        '</div>' +
        (list.length
          ? '<div class="space-y-2.5">' + list.slice(0, 60).map(sc => {
              const on = window.UVP_JOGAR.isSceneMarked(sc.id);
              return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: sc.title, look: sc.premise }) + '' +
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
            '<div class="uvp-hub-card space-y-1">' + illustrationThumb(entityPicture(c).kind, entityPicture(c).data) + '' +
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
            return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: e.title, look: e.consequences, sea: e.sea }) + '' +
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
            db.antagonists.map(a => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('pessoa', { name: illustrationPlainName(a.title), role: 'antagonista do mar' }) + '<div class="uvp-hub-meta">' + esc(a.id) + '</div><div class="text-xs font-bold text-slate-100">' + esc(a.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-3">' + esc(a.details.join(' ')) + '</div></div>').join('') +
          '</div>' +
        '</div>';
    }

    // ui.cat === 'lore' (Era Única + Lendas + Religiões + Propaganda anti-spoiler + Economia + Glossário único)
    const gl = getMergedGlossary();
    const legends = lore && lore.legends ? lore.legends.filter(l => seaOk(l.sea)) : [];
    return '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Memórias da Era Única (sem datas)</h3>' +
      '<div class="grid md:grid-cols-2 gap-2.5">' +
        db.eras.map(e => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: e.title, look: e.summary }) + '<div class="uvp-hub-meta">' + esc(e.span) + '</div><div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-3">' + esc(e.details.slice(0, 2).join(' ')) + '</div></div>').join('') +
      '</div>' +
      '<div class="uvp-hub-divider">' +
        '<h3 class="font-display text-sm font-bold text-slate-100 mb-2">Tradições, mitos oficiais (anti-spoiler) e lendas (' + legends.length + ')</h3>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3">' +
          db.religions.map(r => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: r.name, look: r.doctrine }) + '<div class="uvp-hub-meta">' + esc(r.region) + '</div><div class="text-xs font-semibold text-amber-200">' + esc(r.name) + '</div><div class="text-[11px] text-slate-300">' + esc(r.doctrine) + '</div></div>').join('') +
          db.propaganda.map(p => { const pv = exp.getPublicPropaganda(p); return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: pv.officialMyth, look: pv.officialMyth }) + '<div class="uvp-hub-meta">Mito oficial · Verdade protegida</div><div class="text-xs font-semibold text-slate-100">"' + esc(pv.officialMyth) + '"</div><div class="text-[11px] text-slate-400">' + esc(pv.publicHint) + '</div></div>'; }).join('') +
        '</div>' +
        '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
          legends.slice(0, 12).map(l => { const pv = lore.getPublicView(l); return '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: pv.title, look: pv.summary, sea: l.sea }) + '<div class="uvp-hub-meta">' + esc(l.id) + ' · ' + esc(l.sea) + '</div><div class="text-xs font-semibold text-slate-100">' + esc(pv.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(pv.summary) + '</div></div>'; }).join('') +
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
          '<input id="hub-global-q" type="text" value="' + esc(ui.q) + '" aria-label="Buscar em todo o Códex (nome, ID ou tema)" placeholder="Buscar em todo o Códex (nome, ID ou tema)..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
          '<select id="hub-global-sea" aria-label="Mar" class="px-2.5 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100">' +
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
    lastCodexEl = el;

    const ucat = root.querySelector('#hub-unico-cat');
    if (ucat) ucat.addEventListener('change', () => { ui.unicoCat = ucat.value; ui.unicoPage = 1; renderUnifiedCodex(el); });
    const ucult = root.querySelector('#hub-unico-cult');
    if (ucult) ucult.addEventListener('change', () => { ui.unicoCult = ucult.value; ui.unicoPage = 1; renderUnifiedCodex(el); });
    const uq = root.querySelector('#hub-unico-q');
    if (uq) uq.addEventListener('change', () => { ui.unicoQ = uq.value; ui.unicoPage = 1; renderUnifiedCodex(el); });
    const uprev = root.querySelector('#hub-unico-prev');
    if (uprev) uprev.addEventListener('click', () => { ui.unicoPage = Math.max(1, ui.unicoPage - 1); renderUnifiedCodex(el); });
    const unext = root.querySelector('#hub-unico-next');
    if (unext) unext.addEventListener('click', () => { ui.unicoPage += 1; renderUnifiedCodex(el); });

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
        db.eras.map(e => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('cena', { name: e.title, look: e.summary }) + '<div class="uvp-hub-meta">' + esc(e.span) + '</div><div class="text-xs font-bold text-slate-100">' + esc(e.title) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(e.summary) + '</div></div>').join('') +
      '</div>';
    } else if (ui.mundoTab === 'ancoras') {
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">' +
        db.locations.map(l => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('ilha', anchorPicture(l)) + '<div class="uvp-hub-meta">' + esc(l.id) + ' · ' + esc(l.sea) + ' · Tier ' + esc(l.tier) + '</div><div class="text-xs font-bold text-slate-100">' + esc(l.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(l.summary) + '</div><button data-m-open="' + esc(l.id) + '" class="uvp-hub-btn mt-1">Ver ilha</button></div>').join('') +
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
        db.organizations.map(o => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('bandeira', { name: o.name, look: o.ideology }) + '<div class="uvp-hub-meta">' + esc(o.id) + ' · ' + esc(o.econPower || '—') + '</div><div class="text-xs font-bold text-slate-100">' + esc(o.name) + '</div><button data-d-open="' + esc(o.id) + '" class="uvp-hub-btn">Abrir</button></div>').join('') +
      '</div>';
    } else {
      const facs = getFactionsList(lore);
      inner = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">' +
        facs.map(f => '<div class="uvp-hub-card space-y-1">' + illustrationThumb('bandeira', { name: f.name, look: [f.symbol, f.publicDoctrine].filter(Boolean).join('. ') }) + '<div class="uvp-hub-meta">' + esc(f.symbol || 'Facção') + '</div><div class="text-xs font-bold text-slate-100">' + esc(f.name) + '</div><div class="text-[11px] text-slate-300 line-clamp-2">' + esc(f.publicDoctrine) + '</div></div>').join('') +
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
    const showTruth = Boolean(exp && exp.isTruthRevealed());
    const loreSp = lore ? lore.auditAntiSpoiler() : { ok: true, leaks: [] };

    let inner = '';
    if (ui.mesaTab === 'tempo') {
      inner = '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-2 mb-3">' +
        '<div><strong class="text-slate-100">Tempo Vivo e Idades Travadas (Era Única)</strong><div class="uvp-hub-meta">' + (tc.manualOnly ? 'Avanço pausado manualmente' : 'Tempo avança automaticamente nas cenas') + ' · Todas as idades travadas (' + Object.keys(tc.ageSnapshot || {}).length + ' protegidos)</div></div>' +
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
        aud.checks.concat(window.UVP_MEGA_UPGRADE_V2.runVerificationSuiteV2().checks.map(c => ({ label: c.name, detail: 'Mundo vivo e catálogos', ok: c.ok }))).map(c => '<tr><td class="text-slate-200">' + esc(c.label) + '</td><td class="text-slate-400">' + esc(c.detail) + '</td><td class="font-semibold whitespace-nowrap ' + (c.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (c.ok ? 'OK · 100%' : 'Pendente') + '</td></tr>').join('') +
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
      if (exp) exp.toggleTruthRevealed();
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

  /**
   * Rola só a própria linha de abas até a aba ativa aparecer inteira (no celular a linha é maior que a tela).
   * @param {Element|null} row
   * @param {string} selector
   */
  function showActiveInRow(row, selector) {
    const active = row && typeof row.querySelector === 'function' ? row.querySelector(selector) : null;
    if (!active || typeof active.getBoundingClientRect !== 'function') return;
    const box = row.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < box.left) row.scrollLeft -= box.left - item.left;
    else if (item.right > box.right) row.scrollLeft += item.right - box.right;
  }

  function syncPillarNav(activeTabId) {
    if (typeof document === 'undefined') return;
    const route = resolveRoute(activeTabId);
    document.querySelectorAll('.uvp-pillar-btn').forEach(btn => {
      const on = btn.dataset.pillar === route.pillar;
      btn.classList.toggle('active', on);
      if (on) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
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
    showActiveInRow(document.getElementById('main-nav'), '.uvp-pillar-btn.active');
    showActiveInRow(subHost && subHost.parentElement, '.uvp-subnav-btn.active');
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
    renderArchitecturePanel
  });
})();
// === /UVP_ARCH_CORE ===
