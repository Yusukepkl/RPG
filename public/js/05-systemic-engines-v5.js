// === UVP MODULE 05: 5 MOTORES SISTÊMICOS INTEGRADOS (UVP_SYSTEMIC_ENGINES v5.0.0) ===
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

  /** Valores iniciais das 5 fatias (save novo ou save antigo sem alguma delas). */
  function fillMissingSlices() {
    if (!state.sys5Engines || typeof state.sys5Engines !== 'object') {
      state.sys5Engines = {};
    }
    const e = state.sys5Engines;
    if (!e.naval) e.naval = { readiness: 88, powderReserve: 85, boardingAdvantage: 0, distanceYards: 320, lastManeuver: 'Atracado em revisão preventiva' };
    if (!e.portEcology) e.portEcology = { priceIndex: 1.0, contrabandHeat: 12, tariffPct: 6, scarceGood: 'Pólvora seca', abundantGood: 'Peixe salgado' };
    if (!e.crewAgency) e.crewAgency = { cohesion: 82, watchEfficiency: 90, lastAutonomousAct: 'Vigília revezada sem incidentes', unresolvedTension: 0 };
    if (!e.diplomacy) e.diplomacy = { activeTreaties: 0, bountyHeatTier: 1, regionalInfluence: 8, lastEnvoyNote: 'Nenhuma comitiva formal ainda' };
    return true;
  }

  /**
   * Fatias dos 5 motores (state.sys5Engines). Só escreve quando falta alguma, e então
   * como estado derivado dentro de transação (junta-se à do chamador, se houver).
   * @returns {object|null} state.sys5Engines
   */
  function ensureState() {
    if (typeof state === 'undefined' || !state) return null;
    const cur = state.sys5Engines;
    const complete = cur && typeof cur === 'object' && cur.naval && cur.portEcology && cur.crewAgency && cur.diplomacy;
    if (!complete) {
      const eng = window.UVP_TRANSACTION_ENGINE;
      if (eng && typeof eng.run === 'function') {
        eng.run({ name: 'Motores sistêmicos: fatias iniciais', engines: ['UVP_SYSTEMIC_ENGINES'], derived: true, persist: false, execute: fillMissingSlices });
      } else {
        fillMissingSlices();
      }
    }
    // Calor alfandegário é o mesmo do motor de economia, e oceanWeather é leitura da frente do dia
    // na região do navio (UVP_SLICES, módulo 01).
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);
    return state.sys5Engines;
  }

  /**
   * Roda um passo dos motores dentro de transação: junta-se à do chamador (cena e relógio
   * já abrem uma) ou abre a sua quando chamado sozinho. Devolve o que o passo devolver.
   */
  function runStepTx(name, fn) {
    const eng = window.UVP_TRANSACTION_ENGINE;
    if (!eng || typeof eng.run !== 'function') return fn();
    let out = null;
    eng.run({ name, engines: ['UVP_SYSTEMIC_ENGINES'], execute: () => { out = fn(); return true; } });
    return out;
  }

  /** Passo dos 5 motores por cena (chamado por advanceScene, módulo 07). */
  function stepOnScene(sceneNumber, label, meta) {
    return runStepTx('Motores sistêmicos: cena ' + Number(sceneNumber || 1), () => stepOnSceneInTx(sceneNumber, label, meta));
  }

  function stepOnSceneInTx(sceneNumber, label, meta) {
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

    // 2. Porto: índice, imposto e mercadorias são leitura do mercado da ilha (economia viva, Pacote V).
    // A cena só esquenta o contrabando quando a escolha foi de contrabando; esfriar é do passo do dia.
    if (/contrabando|mercado negro/i.test(lbl)) e.portEcology.contrabandHeat = Math.min(100, (Number(e.portEcology.contrabandHeat) || 0) + 4);

    // 3. Clima: e.oceanWeather é leitura da frente do dia (Pacote V); a cena não sorteia o tempo.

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
    // regionalInfluence é leitura da reputação no mar atual (UVP_SLICES, módulo 01).
    e.diplomacy.bountyHeatTier = (state.marineHeat && state.marineHeat.level) || 1;
    if (/acordo|alian[çc]a|estivador|negociar/i.test(lbl)) {
      e.diplomacy.activeTreaties += 1;
      e.diplomacy.lastEnvoyNote = 'Acordo local firmado na cena ' + n;
    }

    return e;
  }

  /** Passo dos 5 motores por dia (chamado por stepLivingWorldDay, dentro de advanceDays). */
  function stepOnWorldPulse(sourceLabel) {
    return runStepTx('Motores sistêmicos: dia (' + String(sourceLabel || 'mundo') + ')', () => {
      const e = ensureState();
      if (!e) return null;
      // O calor do contrabando esfria no passo diário da economia (dono: UVP_ECON_ENGINE).
      return e;
    });
  }

  function runSysTx(name, engines, fn, opts) {
    if (window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      let lastOut = null;
      const txRes = window.UVP_TRANSACTION_ENGINE.run({
        name,
        engines,
        strictPersist: Boolean(opts && opts.strictPersist),
        throwOnResultFalse: true,
        execute: (tx) => {
          lastOut = fn(tx);
          return lastOut;
        }
      });
      if (txRes && txRes.ok && txRes.result && typeof txRes.result === 'object') return txRes.result;
      if (lastOut && typeof lastOut === 'object' && lastOut.ok === false) return lastOut;
      if (txRes && txRes.ok === false) return { ok: false, msg: txRes.error || 'Transação revertida.' };
    }
    return fn(null);
  }

  function recordSysCause(type, label, engines, entities) {
    if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({ type, label, worldDay: (state && state.worldDay) || 1, entities: entities || [], engines });
    }
  }

  function executeNavalAction(kind) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    const blocked = playerGate(kind === 'repair' ? 'repair_ship' : 'naval_maneuver');
    if (blocked) return blocked;
    return runSysTx('Ação naval (' + kind + ')', ['UVP_SYSTEMIC_ENGINES', 'UVP_CRAFT_ENGINE'], (tx) => {
      if (kind === 'repair') {
        // Reparo de emergência pelo preço do dia no porto (economia viva, Pacote V).
        const mult = window.UVP_ECON_ENGINE ? (window.UVP_ECON_ENGINE.getIslandEconomy() || {}).effectiveMult || 1 : 1;
        const cost = Math.round(2000 * mult);
        if ((state.meta.berries || 0) < cost) return { ok: false, msg: 'Saldo insuficiente (exige ' + cost.toLocaleString('pt-BR') + ' B$).' };
        state.meta.berries -= cost;
        // Casco tem um dono só (enginesV6.craft.wear.hull); meta.hull é espelho dele.
        state.meta.hull = Math.min(100, (state.meta.hull || 80) + 12);
        e.naval.readiness = Math.min(100, e.naval.readiness + 10);
        e.naval.lastManeuver = 'Reparo emergencial de calafetagem (+12% casco)';
      } else {
        e.naval.distanceYards = Math.max(15, e.naval.distanceYards - 45);
        e.naval.lastManeuver = 'Manobra tática de vela (+vantagem de ângulo)';
      }
      if (typeof addLedger === 'function') addLedger('NAVAL-V5', e.naval.lastManeuver);
      recordSysCause('NAVAL_ACTION', e.naval.lastManeuver, ['UVP_SYSTEMIC_ENGINES', 'UVP_CRAFT_ENGINE'], ['PLAYER_SHIP']);
      if (tx) tx.queueEvent('NAVAL_ACTION_EXECUTED', { kind, readiness: e.naval.readiness, hull: state.meta.hull }, { sourceEngine: 'UVP_SYSTEMIC_ENGINES' });
      else if (typeof saveState === 'function') saveState();
      return { ok: true, msg: e.naval.lastManeuver };
    });
  }

  /**
   * Abastecimento no porto: quem vende é o mercado da ilha (UVP_ECON_ENGINE), pelo preço do dia e
   * pelo estoque que o porto tem (economia viva, Pacote V).
   * @param {'water'|'supplies'} kind
   */
  function executeTradeAction(kind) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    if (!window.UVP_ECON_ENGINE) return { ok: false, msg: 'Mercado indisponível.' };
    return window.UVP_ECON_ENGINE.buyProvisions([kind === 'water' ? 'water' : 'supplies'], false);
  }

  function negotiateFactionAction(facIdx) {
    const e = ensureState();
    if (!e) return { ok: false, msg: 'Estado ausente' };
    const fac = (state.factions || [])[Number(facIdx || 0)];
    if (!fac) return { ok: false, msg: 'Facção não encontrada.' };
    // Uma trégua por facção por dia: o último dia de cada uma fica em diplomacy.truceDays.
    const blocked = playerGate('faction_truce', { lastDay: (e.diplomacy.truceDays || {})[fac.id] });
    if (blocked) return blocked;
    return runSysTx('Diplomacia de facção', ['UVP_SYSTEMIC_ENGINES', 'UVP_SOCIAL_MEMORY'], (tx) => {
      e.diplomacy.truceDays = Object.assign({}, e.diplomacy.truceDays, { [fac.id]: state.worldDay });
      // O calor da facção é do mundo vivo (UVP_LIVING_WORLD); a diplomacia esfria 1.
      if (window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.adjustFactionHeat === 'function') window.UVP_LIVING_WORLD.adjustFactionHeat(fac.id, -1, 'Trégua tática negociada pelo bando');
      e.diplomacy.activeTreaties += 1;
      e.diplomacy.lastEnvoyNote = 'Trégua tática negociada com ' + fac.name;
      if (typeof addLedger === 'function') addLedger('DIPLO-V5', e.diplomacy.lastEnvoyNote);
      recordSysCause('DIPLOMACY', e.diplomacy.lastEnvoyNote, ['UVP_SYSTEMIC_ENGINES', 'UVP_SOCIAL_MEMORY'], [fac.name]);
      if (tx) tx.queueEvent('FACTION_TRUCE_NEGOTIATED', { faction: fac.name, activeTreaties: e.diplomacy.activeTreaties }, { sourceEngine: 'UVP_SYSTEMIC_ENGINES' });
      else if (typeof saveState === 'function') saveState();
      return { ok: true, msg: e.diplomacy.lastEnvoyNote };
    });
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
  });
})();
