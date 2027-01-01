// === UVP MODULE 11: 9 MOTORES ESPECIALIZADOS (P0–P3) SOBRE UVP_EXPANSAO_COLOSSAL (v6.0.0) ===
(function initUvpExpansionEnginesV6() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_ENGINES_V6) return;

  // --------
  // 0. UTILIDADES, DETERMINISMO & ACESSO SOMENTE-LEITURA A UVP_EXPANSAO_COLOSSAL
  // --------
  const SEA_MULT = Object.freeze({
    'Mar do Leste': 1,
    'Mar do Oeste': 1.35,
    'Mar do Sul': 1.4,
    'Mar do Norte': 1.5,
    'Grande Linha': 2.8,
    'Ilha dos Homens-Peixe': 3.4,
    'Novo Mundo': 6.5,
    'Inferno': 9
  });

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const escHtml = UVP_UTIL.escHtml;

  function deepFreezeCheck(obj, seen) {
    if (!obj || typeof obj !== 'object') return obj;
    const s = seen || new WeakSet();
    if (s.has(obj)) return obj;
    s.add(obj);
    if (!Object.isFrozen(obj)) Object.freeze(obj);
    Object.keys(obj).forEach(k => deepFreezeCheck(obj[k], s));
    return obj;
  }

  function getExp() {
    return (typeof window !== 'undefined' && window.UVP_EXPANSAO_COLOSSAL) ? window.UVP_EXPANSAO_COLOSSAL : null;
  }

  function getDb() {
    const exp = getExp();
    if (!exp || !exp.db) return null;
    if (!Object.isFrozen(exp.db)) deepFreezeCheck(exp.db);
    return exp.db;
  }

  function getEntityReadOnly(id) {
    const db = getDb();
    if (!db || !id) return null;
    const key = String(id).trim().toUpperCase();
    // Mistério criado na partida (camada dinâmica do códex), no formato dos mistérios do banco.
    if (/^MYS-D\d{3}$/.test(key)) {
      const rec = window.UVP_WORLD_CODEX ? window.UVP_WORLD_CODEX.getDynamicRecord(key) : null;
      return rec ? { id: rec.id, question: rec.name, publicKnowledge: rec.summary, authorTruth: rec.authorTruth || '', links: (rec.links || []).join(', '), initialStatus: 'Em andamento', linkedLoreId: '' } : null;
    }
    const groups = [
      db.locations, db.npcs, db.chars, db.powerSystems, db.passives,
      db.techniques, db.items, db.organizations, db.events, db.mysteries
    ];
    for (let i = 0; i < groups.length; i++) {
      const list = groups[i];
      if (!Array.isArray(list)) continue;
      const found = list.find(item => String(item.id || '').toUpperCase() === key);
      if (found) return found;
    }
    return null;
  }

  function detHash(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h >>> 0) / 4294967296;
  }

  function detRand(salt) {
    if (typeof uvpRand === 'function') return uvpRand(String(salt || 'v6'));
    const day = (typeof state !== 'undefined' && state && state.worldDay) || 1;
    const sc = (typeof state !== 'undefined' && state && state.sceneCount) || 1;
    return detHash('uvp-v6|' + day + '|' + sc + '|' + String(salt || ''));
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
  }

  function getSeaMult(sea) {
    if (typeof getSeaEconomyMultiplier === 'function') {
      const m = Number(getSeaEconomyMultiplier(sea));
      if (Number.isFinite(m) && m > 0) return m;
    }
    return SEA_MULT[sea] || 1;
  }

  function parseLocId(raw) {
    const m = String(raw || '').match(/LOC-\d{3}/i);
    return m ? m[0].toUpperCase() : 'LOC-001';
  }

  function safeSave() {
    if (typeof saveState === 'function') return saveState();
    return true;
  }

  function recordCauseSafe(type, label, worldDay, entities, engines) {
    if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({ type, label, worldDay, entities: entities || [], engines: engines || [] });
    }
  }

  function runTx(name, engines, fn, opts) {
    if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      let lastOut = null;
      const cfg = opts || {};
      const txRes = window.UVP_TRANSACTION_ENGINE.run({
        name,
        engines,
        idempotencyKey: cfg.idempotencyKey || null,
        correlationId: cfg.correlationId || null,
        strictPersist: cfg.strictPersist === true,
        persist: cfg.persist !== false,
        throwOnResultFalse: true,
        execute: (tx) => {
          lastOut = fn(tx);
          return lastOut;
        }
      });
      if (txRes && txRes.ok) {
        return txRes.result !== undefined ? txRes.result : lastOut;
      }
      if (lastOut && typeof lastOut === 'object' && lastOut.ok === false) return lastOut;
      return { ok: false, msg: (txRes && txRes.error) || 'Transação revertida.', rolledBack: true, txId: txRes && txRes.txId };
    }
    return fn(null);
  }

  function safeLedger(tag, msg) {
    if (typeof addLedger === 'function') addLedger(tag, msg);
  }

  const safeToast = UVP_UTIL.safeToast;

  function safeUpdateHeader() {
    if (typeof updateHeader === 'function') updateHeader();
  }

  function rulesGateCheck(actionLabel, meta) {
    if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateAction === 'function') {
      const res = window.UVP_RULES_AUTHORITY.validateAction(actionLabel, meta || {});
      if (res && res.allowed === false) return res;
    }
    return { allowed: true };
  }

  // Canonical 5-axis ratings for NPC-001..014 & CHAR-001..002 (PD, HT, EI, RV, IP)
  const AXIS_SCORE = Object.freeze({ 'E': 18, 'E+': 25, 'D': 34, 'D+': 42, 'C': 50, 'C+': 58, 'B': 68, 'B+': 75, 'A': 84, 'A+': 90, 'S': 97 });
  const ACTOR_AXES = Object.freeze({
    'PLAYER': { PD: 'D', HT: 'D+', EI: 'C', RV: 'C', IP: 'E+' },
    'NPC-001': { PD: 'E', HT: 'D', EI: 'B', RV: 'D', IP: 'C' },
    'NPC-002': { PD: 'E', HT: 'D', EI: 'A+', RV: 'D+', IP: 'S' },
    'NPC-003': { PD: 'C+', HT: 'A', EI: 'A', RV: 'C+', IP: 'B+' },
    'NPC-004': { PD: 'D+', HT: 'C', EI: 'C+', RV: 'C', IP: 'C' },
    'NPC-005': { PD: 'C', HT: 'B', EI: 'B+', RV: 'B', IP: 'A' },
    'NPC-006': { PD: 'E+', HT: 'C', EI: 'B+', RV: 'D', IP: 'B' },
    'NPC-007': { PD: 'D', HT: 'B+', EI: 'A+', RV: 'C', IP: 'A' },
    'NPC-008': { PD: 'C+', HT: 'A', EI: 'B', RV: 'B', IP: 'D+' },
    'NPC-009': { PD: 'B', HT: 'A', EI: 'A', RV: 'B+', IP: 'B' },
    'NPC-010': { PD: 'D', HT: 'B', EI: 'A', RV: 'C+', IP: 'C' },
    'NPC-011': { PD: 'E', HT: 'A', EI: 'B+', RV: 'C', IP: 'C+' },
    'NPC-012': { PD: 'B+', HT: 'A', EI: 'A', RV: 'A', IP: 'A' },
    'NPC-013': { PD: 'C', HT: 'C+', EI: 'B+', RV: 'B', IP: 'C+' },
    'NPC-014': { PD: 'C', HT: 'A', EI: 'A', RV: 'C+', IP: 'B+' },
    'CHAR-001': { PD: 'C', HT: 'B', EI: 'B', RV: 'C+', IP: 'C' },
    'CHAR-002': { PD: 'D+', HT: 'A+', EI: 'A+', RV: 'C', IP: 'C+' }
  });

  const INITIAL_ACTOR_STATE = Object.freeze([
    { id: 'NPC-001', loc: 'LOC-001', goal: 'Manter rotas de salga e evitar penhora' },
    { id: 'NPC-002', loc: 'LOC-002', goal: 'Auditar desvios de ORG-001 e conter ORG-003' },
    { id: 'NPC-003', loc: 'LOC-003', goal: 'Proteger os pergaminhos selados da Noite da Tinta' },
    { id: 'NPC-004', loc: 'LOC-001', goal: 'Cumprir inspeção extraordinária sem deflagrar revolta' },
    { id: 'NPC-005', loc: 'LOC-004', goal: 'Negociar fim da greve da forja e proteger ITEM-007' },
    { id: 'NPC-006', loc: 'LOC-002', goal: 'Sobreviver após o Cais de Vidro e liquidar estoques do Anel Zero' },
    { id: 'NPC-007', loc: 'LOC-005', goal: 'Impedir censura aos arquivos das Três Bibliotecas' },
    { id: 'NPC-008', loc: 'LOC-003', goal: 'Decifrar a liga da lâmina Quebra-Eco (ITEM-004)' },
    { id: 'NPC-009', loc: 'LOC-006', goal: 'Manter equilíbrio da Doutrina da Cinza Medida' },
    { id: 'NPC-010', loc: 'LOC-005', goal: 'Rastrear anomalia da bússola de dois ponteiros (ITEM-006)' },
    { id: 'NPC-011', loc: 'LOC-004', goal: 'Obter filtros pulmonares e ervas medicinais' },
    { id: 'NPC-012', loc: 'LOC-007', goal: 'Sustentar a quarentena da Fenda Rubra (GL-013)' },
    { id: 'NPC-013', loc: 'LOC-008', goal: 'Preservar sigilo do Refúgio de Raiz-Dura' },
    { id: 'NPC-014', loc: 'LOC-009', goal: 'Vigiar cristais de carga (ITEM-008) contra contrabandistas' },
    { id: 'CHAR-001', loc: 'LOC-002', goal: 'Reunir a outra metade do diário da frota do irmão' },
    { id: 'CHAR-002', loc: 'LOC-012', goal: 'Ocultar o protótipo da Manopla 1/1 e orientar Mina Forja-Fina' }
  ]);

  // --------
  // ESTADO MUTÁVEL ISOLADO: state.enginesV6
  // --------
  function buildDefaultV6State() {
    const db = getDb();
    const locations = (db && Array.isArray(db.locations)) ? db.locations : [];
    const mysteries = (db && Array.isArray(db.mysteries)) ? db.mysteries : [];
    const events = (db && Array.isArray(db.events)) ? db.events : [];

    // Stocks per island LOC-001..012
    const islandStocks = {};
    locations.forEach((loc, idx) => {
      const sea = loc.sea || 'Mar do Leste';
      islandStocks[loc.id] = {
        locId: loc.id,
        name: loc.name,
        sea: sea,
        tariffPct: loc.sea === 'Mar do Oeste' ? 6 : loc.sea === 'Mar do Leste' ? 5 : loc.sea === 'Novo Mundo' ? 14 : loc.sea === 'Inferno' ? 0 : 9,
        inspectionRiskPct: loc.id === 'LOC-001' ? 28 : loc.id === 'LOC-007' ? 85 : 20 + ((idx * 7) % 35),
        org003Presence: ['LOC-001', 'LOC-002', 'LOC-004', 'LOC-012'].includes(loc.id) ? 35 + ((idx * 11) % 30) : 10,
        stocks: {
          water: 80 - ((idx * 5) % 25),
          rations: 75 - ((idx * 7) % 25),
          steel: loc.id === 'LOC-004' ? 95 : 55 - ((idx * 3) % 20),
          powder: 60 - ((idx * 6) % 25),
          resin: loc.id === 'LOC-003' ? 90 : 12,
          medicine: loc.id === 'LOC-008' ? 85 : 42,
          alloy: loc.id === 'LOC-004' ? 3 : 0,
          crystal: loc.id === 'LOC-009' ? 3 : 0
        },
        shocks: []
      };
      // O estoque de partida é o equilíbrio para onde o porto volta (Pacote V, etapa 3).
      islandStocks[loc.id].eq = Object.assign({}, islandStocks[loc.id].stocks);
    });

    // NPC/CHAR autonomous state
    const actors = {};
    INITIAL_ACTOR_STATE.forEach(a => {
      const ent = getEntityReadOnly(a.id);
      actors[a.id] = {
        id: a.id,
        name: ent ? ent.name : a.id,
        locationId: a.loc,
        destinationId: null,
        travelDaysLeft: 0,
        goal: a.goal,
        powerLevel: AXIS_SCORE[(ACTOR_AXES[a.id] && ACTOR_AXES[a.id].PD) || 'D'] || 35,
        evolutions: [],
        defeats: [],
        status: 'em campo',
        lastAction: 'Posição inicial estabelecida no Dia 1.',
        lastDay: 1
      };
    });

    // Mystery knowledge (zero authorTruth stored here!)
    const mysteryState = {};
    mysteries.forEach(m => {
      const requiredRefs = String(m.links || '').match(/[A-Z]+-\d{3}/g) || [];
      mysteryState[m.id] = {
        id: m.id,
        question: m.question,
        requiredLinks: requiredRefs,
        discoveredClues: m.id === 'MYS-005'
          ? [{ text: 'Rumores de divergência contábil em LOC-002 (NPC-002 mantém o cofre fechado).', source: 'Balança de Prata', day: 1 }]
          : [],
        linkedInsights: [],
        status: m.initialStatus || 'Oculto',
        crossReferenced: false
      };
    });

    // Events schedule
    const eventState = {};
    events.forEach((ev, idx) => {
      eventState[ev.id] = {
        id: ev.id,
        title: ev.title,
        sea: ev.sea || 'Mar do Leste',
        locRef: ev.locRef || 'LOC-001',
        status: 'pendente',
        triggerDay: 2 + (idx * 2),
        firedDay: null,
        offScreen: false,
        resolutionNote: ''
      };
    });

    return {
      version: '6.0.0',
      worldSim: {
        day: (typeof state !== 'undefined' && state && state.worldDay) ? Number(state.worldDay) : 1,
        minute: (typeof UVP_CLOCK !== 'undefined') ? UVP_CLOCK.getMinute() : 360,
        tickCount: 0,
        lastReason: 'Inicialização Era Única',
        events: eventState,
        steelSurchargeActive: false
      },
      combat: {
        turnCount: 0,
        playerStamina: 100,
        playerFatigue: 0,
        playerMental: 100,
        permanentInjuries: [],
        actorVitals: {},
        history: []
      },
      mysteries: mysteryState,
      npcs: actors,
      social: {
        records: [],
        localReputation: { 'LOC-001': 5 },
        globalReputation: { 'Mar do Leste': 2, 'Mar do Oeste': 0, 'Mar do Sul': 0, 'Mar do Norte': 0, 'Grande Linha': 0, 'Novo Mundo': 0 },
        worldAwarenessPct: 3
      },
      econ: {
        islands: islandStocks,
        insurancePolicies: [],
        contrabandHeat: 8,
        inspections: [],
        counterfeitChecks: [],
        strikeActiveEvt004: false,
        regionShocks: [],
        rev: 2
      },
      craft: {
        wear: { hull: 96, weapons: 92, rigging: 95 },
        inventory: { 'ITEM-007': 0, 'ITEM-008': 0, 'RESINA-LOC-003': 0, 'ITEM-015': 1 },
        crafted: [],
        gauntlet: {
          id: 'ITEM-001',
          uniqueCount: 1,
          maxInstances: 1,
          stage: 0,
          stageNames: [
            '0 — Protótipo descartado em LOC-012',
            '1 — Núcleo estabilizado (ITEM-007)',
            '2 — Revestimento vedado (Resina de LOC-003)',
            '3 — Carga ressonante (ITEM-008)',
            '4 — Manopla Arcana 1/1 Ativa'
          ],
          unlockedBlueprint: false,
          history: []
        }
      },
      gear: emptyGearState(),
      crewLife: { acts: [], training: {}, watchUntilScene: 0 },
      npcWorld: { strawHat: { relation: 'neutro', history: [] }, rareAppearances: [] },
      voyage: {
        // currentLocId é leitura do local atual (state.islandCode, UVP_SLICES); não mora aqui.
        active: null,
        completed: [],
        crewFatigue: 10,
        // Navegação (NAV_RULES): Poses Eternas a bordo (códigos), casco revestido e partes de ilha já exploradas.
        nav: { eternal: [], coated: false, parts: {} }
      },
      director: {
        recentBeats: ['exploracao'],
        tension: 28,
        sceneCountSynced: 0
      }
    };
  }

  function ensureState() {
    if (typeof state === 'undefined' || !state) return null;
    if (!state.enginesV6 || typeof state.enginesV6 !== 'object') {
      state.enginesV6 = buildDefaultV6State();
    }
    const v = state.enginesV6;
    const def = buildDefaultV6State();
    ['worldSim', 'combat', 'mysteries', 'npcs', 'npcWorld', 'social', 'econ', 'craft', 'gear', 'crewLife', 'voyage', 'director'].forEach(k => {
      if (!v[k] || typeof v[k] !== 'object') v[k] = def[k];
    });
    if (!v.econ.islands || !Object.keys(v.econ.islands).length) v.econ.islands = def.econ.islands;
    if (v.econ.rev !== 2) migrateEconRev2(v, def);
    if (!v.npcs || !Object.keys(v.npcs).length) v.npcs = def.npcs;
    if (!v.mysteries || !Object.keys(v.mysteries).length) v.mysteries = def.mysteries;
    if (!v.worldSim.events || !Object.keys(v.worldSim.events).length) v.worldSim.events = def.worldSim.events;
    if (!v.craft.gauntlet) v.craft.gauntlet = def.craft.gauntlet;
    // Relógio único: state.worldDay é apelido de v.worldSim.day (UVP_CLOCK, módulo 01).
    // Reinstalar é idempotente e alinha saves antigos em que os dois dias divergiam.
    if (typeof UVP_CLOCK !== 'undefined') UVP_CLOCK.install(state);
    // Fatias duplicadas: o campo antigo vira espelho do dono (UVP_SLICES, módulo 01).
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);
    // Mundo vivo: fatia, fichas das facções, assentos e bandos (idempotente; Pacote V).
    ensureLivingSlice(v);
    ensureCulturesSlice(v);
    ensureFactions();
    ensureSeats(v.living);
    ensureCrews(v.living);
    return v;
  }

  // --------
  // 1. UVP_WORLD_SIM (P0 — Relógio Mundial & Simulação Off-Screen)
  // --------
  /**
   * Nome antigo de "pôr no jornal". Agora toda notícia vai para a lista única pelo mundo vivo
   * (publishNews: fonte, tipo, viés, peso e atraso do mar). `scope` é o lugar (código de ilha, local do
   * Códex ou região); `opts.tipo` diz o tipo da seção 3 (padrão: 'bando-famoso').
   */
  function pushHeadline(day, scope, source, text, opts) {
    const o = opts || {};
    return publishNews({ day, code: o.code || (scope && islandByCode(scope) ? scope : null), region: o.region || scope, tipo: o.tipo || 'bando-famoso', fonte: o.fonte || (JOURNAL_MODELS.fontes[source] ? source : undefined), headline: text, verdade: o.verdade, severity: o.severity, fama: o.fama, aboutPlayer: o.aboutPlayer === true, island: o.island });
  }

  function triggerEvent(evtId, opts) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const options = opts || {};
    const ent = getEntityReadOnly(evtId);
    const evState = v.worldSim.events[evtId];
    if (!ent || !evState) return { ok: false, msg: 'Evento não encontrado: ' + evtId };
    if (evState.status === 'concluido' && !options.force) {
      return { ok: false, msg: evtId + ' já foi concluído.' };
    }
    const playerPresent = v.voyage.currentLocId === ent.locRef;
    evState.status = 'ativo';
    evState.firedDay = v.worldSim.day;
    evState.offScreen = !playerPresent;
    evState.resolutionNote = playerPresent ? 'Ocorreu com o jogador no local.' : 'Ocorreu fora de tela (simulação autônoma).';

    // Synchronize legacy expansion state safely
    const exp = getExp();
    if (exp && typeof exp.ensureExpansaoState === 'function') {
      const k = exp.ensureExpansaoState();
      if (k) {
        k.activatedEvents[evtId] = true;
        if (typeof exp.discoverEntity === 'function') {
          exp.discoverEntity(evtId, 'rumor', playerPresent ? 'Presenciado em porto' : 'Boletim do Relógio Mundial');
        }
      }
    }

    // Real systemic ripples from events
    if (evtId === 'EVT-004') {
      // Greve da forja: o aço do porto cai e encarece enquanto a greve durar (choque com prazo).
      v.econ.strikeActiveEvt004 = true;
      v.worldSim.steelSurchargeActive = true;
      if (v.econ.islands['LOC-004']) {
        v.econ.islands['LOC-004'].stocks.steel = Math.max(15, v.econ.islands['LOC-004'].stocks.steel - 35);
        addIslandShock(v.econ.islands['LOC-004'], { id: 'greve-evt004', reason: 'Greve da forja', mult: 1.25, goods: ['steel'], fromDay: v.worldSim.day, untilDay: v.worldSim.day + 19 });
      }
    } else if (evtId === 'EVT-001' && v.econ.islands['LOC-001']) {
      v.econ.islands['LOC-001'].inspectionRiskPct = Math.min(90, v.econ.islands['LOC-001'].inspectionRiskPct + 25);
      v.econ.contrabandHeat = Math.min(100, v.econ.contrabandHeat + 10);
    } else if (evtId === 'EVT-002' && v.econ.islands['LOC-002']) {
      v.econ.islands['LOC-002'].tariffPct = Math.min(20, v.econ.islands['LOC-002'].tariffPct + 4);
    } else if (evtId === 'EVT-008' && v.econ.islands['LOC-009']) {
      v.econ.islands['LOC-009'].stocks.crystal = Math.max(1, v.econ.islands['LOC-009'].stocks.crystal - 1);
    } else if (evtId === 'EVT-009') {
      v.econ.contrabandHeat = Math.min(100, v.econ.contrabandHeat + 14);
    }

    const modeTxt = playerPresent ? 'NO LOCAL' : 'FORA DE TELA';
    const place = ent.locRef ? newsNameOf(ent.locRef) : '';
    // "Greve em Porto de Cobre", mas não "Inspeção de Sal-Frio em Ilha de Sal-Frio".
    const named = place && place.split(/\s+/).some(w => w.length > 4 && /^[A-ZÀ-Ú]/.test(w) && ent.title.indexOf(w) >= 0);
    const news = pushHeadline(v.worldSim.day, ent.locRef || ent.sea, 'Relógio Mundial', ent.title + (place && !named ? ' em ' + place : ''), { tipo: CODEX_EVENT_NEWS_TIPO[ent.id] || 'crime-comum', region: ent.sea, island: place || null, verdade: ent.consequences || null, severity: 4 });
    if (window.UVP_EVENT_BUS) {
      window.UVP_EVENT_BUS.emit('WORLD_EVENT_FIRED', { evtId, sea: ent.sea, locRef: ent.locRef, offScreen: !playerPresent, day: v.worldSim.day }, { sourceEngine: 'UVP_WORLD_SIM' });
    }
    if (window.UVP_CAUSALITY_ENGINE) {
      window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'WORLD_EVENT', label: ent.id + ' — ' + ent.title, worldDay: v.worldSim.day, entities: [evtId, ent.locRef].filter(Boolean), engines: ['UVP_WORLD_SIM', 'UVP_ECON_ENGINE'] });
    }
    safeLedger('WORLD-SIM', `Dia ${v.worldSim.day}: ${ent.id} disparado (${modeTxt}).`);
    return { ok: true, eventId: evtId, offScreen: !playerPresent, headline: news ? news.headline : ent.title };
  }

  /**
   * Único comando de tempo do jogo: avança o relógio mundial em `days` dias.
   * Cada dia roda, nesta ordem: eventos EVT-xxx do motor v6, NPCs autônomos,
   * economia, viagem e os efeitos do mundo vivo (facções, bandos rivais, assentos
   * de título, notícias; stepLivingWorldDay do módulo 04). No fim, um único
   * WORLD_DAYS_ADVANCED { days, day } sai no UVP_EVENT_BUS; ouvintes (sincronização,
   * passo do mundo V3, recuperação) reagem a ele.
   * @param {number} days quantos dias (1 a 30)
   * @param {string} reason motivo, também usado como rótulo de origem
   * @param {{skipVoyageIfSceneAdvanced?: boolean}} [opts] opções; o pulso de cena
   *   pula o passo de viagem se a cena já moveu o navio
   * @returns {{ok: boolean, day: number, daysAdvanced: number}} resultado
   */
  function advanceDays(days, reason, opts) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const gate = rulesGateCheck('Avançar dias no relógio mundial', { reason: reason || 'world-sim' });
    if (!gate.allowed) return { ok: false, msg: gate.reason || 'Bloqueado pelas regras.' };

    const cfg = opts || {};
    const count = clamp(parseInt(days, 10) || 1, 1, 30);
    const label = String(reason || 'Avanço autônomo');
    const eventsTriggered = [];
    const voyageNotes = [];
    const npcNotes = [];
    const livingDays = [];

    return runTx('Avançar relógio mundial (+' + count + 'd)', ['UVP_WORLD_SIM', 'UVP_NPC_BRAIN', 'UVP_NPC_ENGINE', 'UVP_ECON_ENGINE', 'UVP_VOYAGE_ENGINE', 'UVP_SYSTEMIC_ENGINES'], (tx) => {
      for (let i = 0; i < count; i++) {
        v.worldSim.day += 1;
        v.worldSim.tickCount += 1;
        v.worldSim.lastReason = label;
        // Preserve locked ages invariant strictly
        if (typeof enforceLockedAges === 'function') enforceLockedAges();

        // 0. Mundo vivo no começo do dia: a frente de tempo que chegou (Pacote V)
        const lwStart = stepLivingDayStart(v.worldSim.day, tx);
        if (lwStart && lwStart.weather && lwStart.weather.length) voyageNotes.push.apply(voyageNotes, lwStart.weather);

        // 1. Trigger eligible EVT-001..010 autonomously
        Object.keys(v.worldSim.events).forEach(evId => {
          const es = v.worldSim.events[evId];
          if (es.status === 'pendente' && v.worldSim.day >= es.triggerDay) {
            const r = triggerEvent(evId, {});
            if (r.ok) eventsTriggered.push(r);
          } else if (es.status === 'ativo' && v.worldSim.day - es.firedDay >= WORLD_EVENT_DAYS) {
            es.status = 'concluido';
            es.resolutionNote = 'Acabou no dia ' + v.worldSim.day + '.';
          }
        });

        // 2. Agentes antigos pela agenda e a vida de quem o capitão conhece (metas do dia, Pacote V)
        const nRes = window.UVP_NPC_BRAIN.stepDay(v.worldSim.day);
        if (nRes && nRes.notes && nRes.notes.length) npcNotes.push.apply(npcNotes, nRes.notes);
        const lifeEnded = window.UVP_NPC_ENGINE.stepDay(v.worldSim.day, tx);
        if (lifeEnded && lifeEnded.length) npcNotes.push.apply(npcNotes, lifeEnded.map(e => e.text));

        // 3. Shift island stocks & prices
        window.UVP_ECON_ENGINE.stepDay(v.worldSim.day);

        // 4. Advance active voyage if sailing (o pulso de cena não move o navio duas vezes)
        const curSceneNum = (typeof state !== 'undefined' && state && state.meta) ? state.meta.sceneNumber : -1;
        const sceneAlreadyMoved = cfg.skipVoyageIfSceneAdvanced && i === 0 && v.voyage && v.voyage._lastSceneAdvanced === curSceneNum;
        if (v.voyage.active && !sceneAlreadyMoved) {
          const vr = window.UVP_VOYAGE_ENGINE.advanceVoyageDay();
          if (vr && vr.msg) voyageNotes.push(vr.msg);
        }

        // O dia de quem está a bordo: aula, prova e mar (ADR 0023)
        const crewDay = window.UVP_CREW_ENGINE.stepDay(v.worldSim.day, tx);
        if (crewDay.length) voyageNotes.push.apply(voyageNotes, crewDay);

        // 5. Mundo vivo: facções, bandos rivais, assentos de título, motores sistêmicos
        if (typeof stepLivingWorldDay === 'function') {
          livingDays.push(stepLivingWorldDay(label, tx));
        }
      }

      // Dias inteiros passados direto (viagem, descanso longo) também devolvem o corpo do capitão;
      // advanceHours já recupera as horas dele e avisa para não contar duas vezes.
      if (!cfg._bodyRecoveredByHours) recoverBodyByHours(count * 24);

      recordCauseSafe('WORLD_DAYS_ADVANCED', `Relógio mundial avançou +${count}d (Dia ${v.worldSim.day})`, v.worldSim.day, [], ['UVP_WORLD_SIM', 'UVP_NPC_BRAIN', 'UVP_ECON_ENGINE', 'UVP_VOYAGE_ENGINE']);
      const evtPayload = { days: count, day: v.worldSim.day, eventsCount: eventsTriggered.length, reason: label };
      if (tx) tx.queueEvent('WORLD_DAYS_ADVANCED', evtPayload, { sourceEngine: 'UVP_WORLD_SIM' });
      else {
        if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.emit === 'function') {
          window.UVP_EVENT_BUS.emit('WORLD_DAYS_ADVANCED', evtPayload, { sourceEngine: 'UVP_WORLD_SIM' });
        }
        safeSave();
      }
      safeUpdateHeader();
      return {
        ok: true,
        day: v.worldSim.day,
        daysAdvanced: count,
        eventsTriggered,
        npcNotes: npcNotes.slice(0, 6),
        voyageNotes,
        livingWorld: livingDays.filter(Boolean)
      };
    });
  }

  /**
   * Devolve fadiga, vigor e foco mental ao capitão pelas horas passadas (COMBAT_RECOVERY_TUNING).
   * Chamado só dentro de transações do relógio. Retorna o quanto mudou.
   */
  function recoverBodyByHours(hours) {
    const v = ensureState();
    const t = (typeof COMBAT_RECOVERY_TUNING !== 'undefined') ? COMBAT_RECOVERY_TUNING : null;
    if (!v || !v.combat || !t || !(hours > 0)) return { fatigue: 0, stamina: 0, mental: 0 };
    const c = v.combat;
    const before = { f: c.playerFatigue, s: c.playerStamina, m: c.playerMental };
    c.playerFatigue = clamp(Math.round(c.playerFatigue - t.fatiguePerHour * hours), 0, 100);
    c.playerStamina = clamp(Math.round(c.playerStamina + t.staminaPerHour * hours), 0, 100);
    c.playerMental = clamp(Math.round(c.playerMental + t.mentalPerHour * hours), 0, 100);
    return { fatigue: c.playerFatigue - before.f, stamina: c.playerStamina - before.s, mental: c.playerMental - before.m };
  }


  /**
   * Passa horas no relógio único. Ao cruzar a meia-noite, o dia vira por advanceDays (uma vez por
   * dia cruzado), com todos os passos diários do mundo. Tudo numa transação só.
   * @param {number} hours horas (0,25 a 72; frações viram minutos)
   * @param {string} reason motivo (rótulo de origem)
   * @param {{skipVoyageIfSceneAdvanced?: boolean}} [opts] repassado ao advanceDays
   * @returns {{ok: boolean, day: number, minute: number, hour: string, daysAdvanced: number, msg?: string}}
   */
  function advanceHours(hours, reason, opts) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const minutes = Math.round(clamp(Number(hours) || 0, 0.25, 72) * 60);
    const label = String(reason || 'Horas passando');
    return runTx('Avançar relógio (+' + minutes + 'min)', ['UVP_WORLD_SIM'], () => {
      const total = UVP_CLOCK.getMinute() + minutes;
      const days = Math.floor(total / 1440);
      let dayRes = null;
      if (days > 0) {
        dayRes = advanceDays(days, label, Object.assign({}, opts || {}, { _bodyRecoveredByHours: true }));
        if (!dayRes || !dayRes.ok) throw new Error((dayRes && dayRes.msg) || 'O dia não pôde virar.');
      }
      UVP_CLOCK.setMinute(total % 1440);
      recoverBodyByHours(minutes / 60);
      v.worldSim.lastReason = label;
      return { ok: true, day: v.worldSim.day, minute: v.worldSim.minute, hour: UVP_CLOCK.formatMinute(v.worldSim.minute), daysAdvanced: days, dayResult: dayRes };
    });
  }

  /** Maré agora, pelo relógio único (tideAt, módulo 02). */
  function currentTide() {
    const v = ensureState();
    return tideAt(v ? v.worldSim.day : 1, UVP_CLOCK.getMinute());
  }

  function renderMundoWorldSimPanel(container) {
    if (!container) return;
    const v = ensureState();
    if (!v) return;
    const activeEvts = Object.values(v.worldSim.events).filter(e => e.status === 'ativo');
    const pendingEvts = Object.values(v.worldSim.events).filter(e => e.status === 'pendente');
    const econBrief = window.UVP_ECON_ENGINE.getIslandEconomy(v.voyage.currentLocId);
    const activeNpcTrips = Object.values(v.npcs).filter(a => a.status === 'em viagem').slice(0, 4);

    let host = container.querySelector('#uvp-v6-worldsim-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-v6-worldsim-host';
      container.insertBefore(host, container.firstChild || null);
    }

    host.innerHTML =
      '<div class="card p-4 space-y-3 border-slate-700/80 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div>' +
            '' +
            '<h3 class="font-display text-base font-semibold text-amber-200">Notícias do mundo</h3>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span class="font-mono tabular-nums text-slate-200 px-2 py-1 border border-slate-700 rounded">Dia ' + v.worldSim.day + '</span>' +
            '<button type="button" id="v6-ws-day1" class="gm-only px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-100 whitespace-nowrap">Avançar 1 dia</button>' +
            '<button type="button" id="v6-ws-day3" class="gm-only px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-slate-200 whitespace-nowrap">Avançar 3 dias</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid md:grid-cols-3 gap-3">' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-1.5">' +
            '<div class="font-semibold text-slate-200">Manchetes recentes</div>' +
            v.worldSim.headlines.slice(0, 4).map(h =>
              '<div class="text-[11px] text-slate-300 border-b border-slate-800/70 pb-1 last:border-0">' +
                '<span class="font-mono text-amber-300/90 tabular-nums">Dia ' + h.day + '</span> · ' +
                '<span class="text-slate-400">' + escHtml(h.scope) + '</span><br>' + escHtml(h.text) +
              '</div>'
            ).join('') +
          '</div>' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-1.5">' +
            '<div class="font-semibold text-slate-200">Acontecendo agora (' + activeEvts.length + ')<span class="gm-only"> · Próximos (' + pendingEvts.length + ')</span></div>' +
            (activeEvts.length
              ? activeEvts.slice(0, 4).map(e =>
                  '<div class="text-[11px] text-slate-300">' +
                    '<strong>' + escHtml(e.title) + '</strong>' +
                    '<div class="text-slate-400">' + escHtml(e.sea) + ' · ' + (e.offScreen ? 'Longe daqui' : 'Aqui perto') + ' · Dia ' + e.firedDay + '</div>' +
                  '</div>'
                ).join('')
              : '<div class="text-[11px] text-slate-400">Nada grande no mar por enquanto.</div>') +
          '</div>' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-1.5">' +
            '<div class="font-semibold text-slate-200">Preços e viajantes</div>' +
            '<div class="text-[11px] text-slate-300 tabular-nums">Porto atual: <strong>' + escHtml(econBrief ? econBrief.name : (state.meta.location || '')) + '</strong> · preços ' + (econBrief && econBrief.effectiveMult !== 1 ? econBrief.effectiveMult + '×' : 'normais') + (v.econ.strikeActiveEvt004 ? ' · Aço 25% mais caro pela greve' : '') + '</div>' +
            (activeNpcTrips.length
              ? activeNpcTrips.map(a => '<div class="text-[11px] text-slate-400">' + escHtml(a.name) + ': de ' + escHtml(a.locationId) + ' para ' + escHtml(a.destinationId) + ', ' + a.travelDaysLeft + (a.travelDaysLeft === 1 ? ' dia' : ' dias') + '</div>').join('')
              : '<div class="text-[11px] text-slate-400">Nenhum conhecido viajando agora.</div>') +
          '</div>' +
        '</div>' +
      '</div>';

    const b1 = host.querySelector('#v6-ws-day1');
    const b3 = host.querySelector('#v6-ws-day3');
    if (b1) b1.onclick = () => {
      const res = advanceDays(1, 'Ação na aba Mundo');
      safeToast(res.ok ? ('Relógio avançou para o Dia ' + res.day + (res.eventsTriggered.length ? ' · ' + res.eventsTriggered.length + ' evento(s) disparado(s)' : '')) : res.msg, res.ok ? 'ok' : 'err');
      if (typeof renderAll === 'function') renderAll();
    };
    if (b3) b3.onclick = () => {
      const res = advanceDays(3, 'Simulação 3 dias (aba Mundo)');
      safeToast(res.ok ? ('Dia ' + res.day + ' · ' + res.eventsTriggered.length + ' evento(s) · ' + res.npcNotes.length + ' movimento(s) de NPC.') : res.msg, res.ok ? 'ok' : 'err');
      if (typeof renderAll === 'function') renderAll();
    };
  }

  window.UVP_WORLD_SIM = Object.freeze({
    version: '6.0.0',
    priority: 'P0',
    advanceDays,
    advanceHours,
    currentTide,
    triggerEvent,
    pushHeadline,
    getState: () => { const v = ensureState(); return v ? v.worldSim : null; },
    getHeadlines: () => { const v = ensureState(); return v ? v.worldSim.headlines.slice() : []; },
  });

  // --------
  // 2. UVP_COMBAT_RESOLVER (P0 — 5 Eixos PD/HT/EI/RV/IP & Matriz VOL05)
  // --------
  function getActorAxes(actorId, extraBoost) {
    const id = String(actorId || 'PLAYER').toUpperCase();
    // Atores fixos do Códex primeiro; depois quem o capitão conhece ou o banco (nota pelo rank).
    let letters = ACTOR_AXES[id] || (id !== 'PLAYER' && npcActorLetters(id)) || ACTOR_AXES.PLAYER;
    if (id === 'PLAYER') {
      // Equipamento + reforço da técnica somam passos de letra; com ficha de poder, a base vem da
      // ficha (afinidade, fruta, estágio); sem ficha, da base fixa do capitão.
      const boost = { PD: 0, HT: 0, EI: 0, RV: 0, IP: 0 };
      const addSteps = (obj) => Object.keys(obj || {}).forEach(k => { if (k in boost) boost[k] += Number(obj[k] || 0); });
      addSteps(extraBoost);
      addSteps(getGearBoost().steps);
      const fromSheet = computePlayerAxes(boost);
      if (fromSheet) letters = fromSheet;
      else {
        letters = {};
        Object.keys(ACTOR_AXES.PLAYER).forEach(k => { letters[k] = stepLetter(ACTOR_AXES.PLAYER[k], boost[k]); });
      }
    }
    return {
      id,
      letters: Object.assign({}, letters),
      scores: {
        PD: AXIS_SCORE[letters.PD] || 40,
        HT: AXIS_SCORE[letters.HT] || 40,
        EI: AXIS_SCORE[letters.EI] || 40,
        RV: AXIS_SCORE[letters.RV] || 40,
        IP: AXIS_SCORE[letters.IP] || 40
      }
    };
  }

  /** Vida cheia de alguém pelos eixos. Só o corpo do capitão tem raça na conta. */
  function fullHp(actorId, scores) {
    const pct = actorId === 'PLAYER' ? captainRace().rules.hp : 0;
    return Math.max(80, Math.round(scores.RV * 2.2 * (1 + pct / 100)));
  }

  function getActorVitals(actorId) {
    const v = ensureState();
    const id = String(actorId || 'PLAYER').toUpperCase();
    if (!v) return { id, hp: 100, maxHp: 100, status: 'ativo' };
    if (!v.combat.actorVitals || typeof v.combat.actorVitals !== 'object') v.combat.actorVitals = {};
    if (!v.combat.actorVitals[id]) {
      const axes = getActorAxes(id);
      const maxHp = fullHp(id, axes.scores);
      const isDead = Boolean(window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isActorDead(id));
      v.combat.actorVitals[id] = {
        hp: isDead ? 0 : maxHp,
        maxHp,
        status: isDead ? 'morto' : 'ativo'
      };
    }
    return Object.assign({ id }, v.combat.actorVitals[id]);
  }

  function resolveTurn(input) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const p = input || {};
    // Técnica da ficha de poder (ex.: CHK-03). Sem ela, segue o fluxo legado por SYS-xxx.
    const powerTech = p.powerTechniqueId ? findTechnique(p.powerTechniqueId) : null;
    if (p.powerTechniqueId && !powerTech) return { ok: false, msg: 'Técnica desconhecida: ' + p.powerTechniqueId };
    const atkBoost = powerTech && String(p.attackerId || 'PLAYER').toUpperCase() === 'PLAYER' ? (powerTech.tech.axesBoost || null) : null;
    const atk = getActorAxes(p.attackerId || 'PLAYER', atkBoost);
    const def = getActorAxes(p.defenderId || 'NPC-004');
    const tech = powerTech ? null : getEntityReadOnly(p.techniqueId || 'TEC-001');
    const atkSys = String(p.attackerSystem || (tech && tech.systemRef) || 'SYS-008').toUpperCase();
    const defSys = String(p.defenderSystem || 'SYS-005').toUpperCase();
    // Quem chama sem dizer nada do alvo deixa o dossiê responder (sistemas, corpo, elemento, anulação).
    const told = ['defenderSystem', 'defenderPower', 'defenderNature', 'defenderBody', 'defenderElement', 'defenderFruitType', 'defenderNullifier'].some(k => p[k]);
    const prof = told ? null : defenderProfile(def.id);
    // Briga na água parada: a fruta dos dois lados se cala.
    const inWater = Boolean(p.inWater);
    const defSystems = prof ? prof.systems.filter(x => !(inWater && x === 'akuma_no_mi')) : [];
    const defBody = p.defenderBody || (prof ? prof.body : null);
    const target = {
      defenderSystem: prof ? (defSystems[0] || null) : (p.defenderPower ? String(p.defenderPower).toLowerCase() : LEGACY_SYS_TO_POWER[defSys] || null),
      defenderSystems: defSystems,
      defenderNature: p.defenderNature || (prof ? (inWater && !defSystems.length && prof.body !== 'maldito' ? 'FISICO' : prof.nature) : null),
      defenderBody: inWater && defBody === 'intangivel' ? null : defBody,
      defenderElement: inWater ? null : p.defenderElement || (prof ? prof.element : null),
      defenderFruit: p.defenderFruitType || (prof && prof.fruitType) ? { type: p.defenderFruitType || prof.fruitType } : null
    };
    const byPlayer = atk.id === 'PLAYER';
    const blade = byPlayer ? weaponPowerTraits() : { seaStone: false, solar: false, blessed: false };
    // O que o alvo usa para cortar o poder de quem ataca (chave de POWER_NULLIFIERS).
    const defenderNullifier = p.defenderNullifier || (prof ? prof.nullifier : null);
    const environmentBonus = clamp(p.environmentBonus || 0, -10, 20);
    const surpriseBonus = p.surprise ? 14 : 0;
    const baseFatigueCost = (tech || powerTech) ? 12 : 8;

    // 0. Gate real na Autoridade de Regras (bloqueia atores mortos, travas canônicas e estamina estrita)
    const gate = rulesGateCheck('Turno de combate: ' + atk.id + ' vs ' + def.id, {
      attackerId: atk.id,
      defenderId: def.id,
      staminaCost: atk.id === 'PLAYER' ? baseFatigueCost : 0,
      strictStamina: Boolean(p.strictStamina)
    });
    if (gate && gate.allowed === false) {
      return {
        ok: false,
        blockedByRule: gate.blockedByRule || 'RULES_GATE',
        msg: gate.reason || 'Ação de combate bloqueada pela Autoridade de Regras.'
      };
    }

    return runTx('Turno de combate (' + atk.id + '→' + def.id + ')', ['UVP_COMBAT_RESOLVER', 'UVP_CRAFT_ENGINE', 'UVP_EQUIPMENT_ENGINE', 'UVP_DIRECTOR_ENGINE'], (tx) => {
      if (!v.combat.actorVitals || typeof v.combat.actorVitals !== 'object') v.combat.actorVitals = {};
      if (!v.combat.actorVitals[def.id]) {
        const defMaxHp = fullHp(def.id, def.scores);
        v.combat.actorVitals[def.id] = { hp: defMaxHp, maxHp: defMaxHp, status: 'ativo' };
      }

      // 0a. O que o códex cobra do que cada lado carrega, neste golpe.
      const strikeSystem = powerTech ? powerTech.systemId : p.reply ? (p.foeSystem || LEGACY_SYS_TO_POWER[atkSys] || null) : null;
      const strikeElement = byPlayer ? techElement(p.powerTechniqueId) : (defenderProfile(atk.id) || {}).element || null;
      const special = specialsOf(atk.id, def.id, { system: strikeSystem, element: strikeElement, bodyElement: byPlayer ? null : strikeElement, foeSystem: target.defenderFruit ? 'akuma_no_mi' : target.defenderSystem, body: target.defenderBody });
      const sp = special || { phys: 1, power: 1, mute: false, cutsFoe: false };
      if (sp.cutsFoe) blade.seaStone = true;

      // 0b. Técnica de poder: gasta energia e valida estágio antes de qualquer dano.
      let powerUse = null;
      let interaction = null;
      // Lesão ativa do capitão tira força do golpe (a maior penalidade da parte usada, não a soma).
      // Medida antes da técnica: a lesão de forçar além do limite pesa a partir do próximo golpe.
      const penaltyOf = (stat) => (atk.id === 'PLAYER' && typeof getInjuryPenalty === 'function') ? getInjuryPenalty('Capitão', stat).multiplier : 1;
      const injuryPenalty = { forca: penaltyOf('forca') };
      const ovrParts = (powerData().tuning.overexertion || {}).partByKind || {};
      if (powerTech) {
        const techStat = (typeof INJURY_RULES !== 'undefined' && INJURY_RULES.statByPart[ovrParts[powerTech.tech.kind] || 'corpo']) || 'resistencia';
        injuryPenalty[techStat] = penaltyOf(techStat);
        injuryPenalty._techStat = techStat;
        powerUse = useTechnique(powerTech.tech.id, { fruitSuppressed: Boolean(p.fruitSuppressed) || inWater, overexert: Boolean(p.overexert) });
        if (!powerUse || !powerUse.ok) return powerUse || { ok: false, msg: 'Técnica recusada.' };
        const used = powerUse.technique;
        const captainFruit = powerUse.systemId === 'akuma_no_mi' ? (ensurePowerSheet() || {}).fruit : null;
        const darkTouch = captainFruit && used.kind === 'ataque' && POWER_SCENE_RULES.darkFruit.test(captainFruit.name) ? 'trevas' : null;
        interaction = resolveInteraction(Object.assign({
          attackerNature: powerUse.nature,
          attackerSystem: powerUse.systemId,
          element: powerUse.element,
          solarForge: blade.solar,
          nullifier: (used.selfOnly ? null : used.nullifier) || darkTouch || (blade.seaStone ? 'kairouseki' : null)
        }, target));
      } else if (target.defenderBody || (blade.seaStone && target.defenderFruit)) {
        const known = LEGACY_SYS_TO_POWER[atkSys] || null;
        interaction = resolveInteraction(Object.assign({
          attackerSystem: known, attackerNature: !known && blade.blessed ? 'VITAL' : null,
          solarForge: blade.solar, nullifier: blade.seaStone ? 'kairouseki' : null
        }, target));
      }
      // Técnica que abriu a guarda do alvo rende no próximo golpe do capitão nele (POWER_KIND_EFFECTS).
      const kindEffect = powerUse ? (POWER_KIND_EFFECTS[powerUse.technique.kind] || null) : null;
      const openingBefore = byPlayer && v.combat.opening && v.combat.opening.targetId === def.id ? v.combat.opening.mult : 1;
      if (byPlayer) {
        // Prender exige alcançar o alvo; anular exige que ele tenha o poder que a técnica corta.
        const reaches = { controle: () => interaction.touches, anulacao: () => interaction.cancelsDefenderPower }[powerUse ? powerUse.technique.kind : ''];
        v.combat.opening = kindEffect && kindEffect.opening && (!reaches || reaches()) ? { targetId: def.id, mult: kindEffect.opening } : null;
        if (powerUse && powerUse.technique.kind === 'cura') applyHealing(powerUse.technique, (state.injuries || []).find(i => i && i.target === 'Capitão' && !i.permanent && Number(i.daysRemaining) > 1) || null);
        if (powerUse && powerUse.technique.repair) v.craft.wear.weapons = clamp(v.craft.wear.weapons + powerUse.technique.repair, 0, 100);
      }

      // 1. Physiological cost applied FIRST
      const mentalCost = (atkSys === 'SYS-001' || atkSys === 'SYS-004' || atkSys === 'SYS-005') ? 10 : 4;
      // Peça acima do estágio de domínio cansa mais a cada golpe (ITEM_TUNING.overStage).
      const gearOverStageFatigue = (atk.id === 'PLAYER' && getGearBoost().overStage && gearTuning()) ? gearTuning().overStage.fatiguePerTurn : 0;
      if (atk.id === 'PLAYER') {
        const saved = kindEffect ? Number(kindEffect.fatigueSaved) || 0 : 0;
        v.combat.playerFatigue = clamp(v.combat.playerFatigue + Math.max(0, baseFatigueCost - saved) + gearOverStageFatigue + (Number(p.extraFatigue) || 0), 0, 100);
        v.combat.playerStamina = clamp(v.combat.playerStamina - baseFatigueCost - (Number(p.extraBreath) || 0), 0, 100);
        v.combat.playerMental = clamp(v.combat.playerMental - mentalCost, 0, 100);
      }

      // 2. PHASE 1 — Compute & commit PHYSICAL/STRUCTURAL damage (IRREVERSIBLE)
      const rawOffense = (atk.scores.PD * 0.40) + (atk.scores.HT * 0.30) + (atk.scores.EI * 0.20) + environmentBonus + surpriseBonus;
      const rawDefense = (def.scores.RV * 0.45) + (def.scores.HT * 0.30) + (def.scores.EI * 0.25);
      const fatiguePenalty = atk.id === 'PLAYER' ? Math.round(v.combat.playerFatigue * 0.15) : 0;
      // Corpo que o golpe não toca (Logia sem Haki, maldição sem espírito) não recebe dano físico.
      // Combatentes, atiradores e inventores do bando abrem espaço e cobrem o capitão (teto em CREW_CLASS_TUNING).
      const crewMods = (atk.id === 'PLAYER' && window.UVP_CREW_ENGINE) ? window.UVP_CREW_ENGINE.getCrewModifiers() : null;
      // Na rodada, quem está no bando age por si (planCrew): o apoio não conta duas vezes.
      const crewSupport = crewMods && !p.crewActs ? crewMods.crewSupportPct : 0;
      const crewSupportMult = 1 + crewSupport / 100;
      // Arma do capitão soma dano físico; a defesa do capitão corta o físico que ele recebe (ITEM_TUNING).
      const atkGear = atk.id === 'PLAYER' ? getGearBoost() : null;
      const defGear = def.id === 'PLAYER' ? getGearBoost() : null;
      const weaponPower = atkGear ? atkGear.weaponPower : 0;
      const armorMult = defGear ? armorDamageMult(defGear.armor) : 1;
      // Quem responde ao capitão sempre pesa: o piso vem do rank, varia a cada golpe e cresce com o cansaço dele.
      const replyDamage = p.reply && def.id === 'PLAYER'
        ? Math.max(1, Math.round((COMBAT_FLOW.replyByRank[actorRankFromScores(atk.scores)] || COMBAT_FLOW.replyByRank.E)
          * (1 - COMBAT_FLOW.replySwing + 2 * COMBAT_FLOW.replySwing * npcRng('revide|' + livingSeed() + '|' + atk.id + '|' + v.worldSim.day + '|' + v.combat.turnCount)())
          * (1 + v.combat.playerFatigue * COMBAT_FLOW.replyPerFatigue) * (p.retreating ? COMBAT_FLOW.retreatMult : 1) * (Number(p.replyMult) || 1) * armorMult
          * (1 + (1 - getInjuryPenalty('Capitão', 'resistencia').multiplier) * COMBAT_FLOW.hurtTaken)))
        : 0;
      // O que a rodada pesa no golpe do capitão: fôlego, golpe forte, hábito, lugar, guarda e ponto fraco (exchange).
      const strikeMult = (Number(p.strikeMult) || 1) * (inWater && byPlayer ? RACE_RULES.swim[captainSwim()] : 1);
      const physicalDamageApplied = (interaction && interaction.touches === false)
        ? 0
        : replyDamage ? Math.max(1, Math.round(replyDamage * sp.phys)) : Math.max(4, Math.round((12 + (rawOffense - rawDefense) * 0.45 - fatiguePenalty + weaponPower) * injuryPenalty.forca * crewSupportMult * armorMult * openingBefore * strikeMult * sp.phys));

      // Equipamento do capitão: a arma gasta a cada golpe dado; a defesa, a cada golpe que entra (mais no golpe pesado).
      const gearWear = {};
      const gt = gearTuning();
      if (gt && atk.id === 'PLAYER') gearWear.attackerWeapon = wearSlot('arma', gt.wear.weaponPerAttack);
      if (gt && def.id === 'PLAYER' && physicalDamageApplied > 0) {
        const heavyAt = (typeof COMBAT_INJURY_TUNING !== 'undefined') ? COMBAT_INJURY_TUNING.temporaryAt : 34;
        gearWear.defenderArmor = wearSlot('defesa', gt.wear.armorPerHit + (physicalDamageApplied >= heavyAt ? gt.wear.armorHeavyHitExtra : 0));
      }

      // Ferimentos: quem apanha forte se machuca por alguns dias; só golpe extremo deixa sequela permanente.
      // Atacar com o capitão exausto distende o corpo (lesão leve/moderada, nunca permanente).
      const injTune = (typeof COMBAT_INJURY_TUNING !== 'undefined') ? COMBAT_INJURY_TUNING : { temporaryAt: 34, graveAt: 50, permanentAt: 70, exhaustionAt: 85 };
      const victimName = def.id === 'PLAYER' ? 'Capitão' : def.id;
      let newInjury = null;
      const injuries = [];
      if (typeof addInjury === 'function') {
        if (physicalDamageApplied >= injTune.permanentAt) {
          const label = 'Sequela de golpe extremo (' + (tech ? tech.name : 'combate físico') + ')';
          injuries.push(addInjury(victimName, label, { part: 'tronco', severity: 'permanente', cause: 'COMBAT_EXTREME' }));
          if (def.id === 'PLAYER') {
            newInjury = label + ' · Dia ' + v.worldSim.day;
            if (window.UVP_DIRECTOR_ENGINE) window.UVP_DIRECTOR_ENGINE.syncInjury(newInjury);
          }
        } else if (physicalDamageApplied >= injTune.temporaryAt) {
          const sev = physicalDamageApplied >= injTune.graveAt ? 'grave' : 'moderada';
          injuries.push(addInjury(victimName, 'Golpe pesado (' + (tech ? tech.name : 'combate físico') + ')', { part: 'tronco', severity: sev, cause: 'COMBAT_HIT' }));
        }
        if (atk.id === 'PLAYER' && v.combat.playerFatigue >= injTune.exhaustionAt) {
          injuries.push(addInjury('Capitão', 'Distensão por exaustão', { part: 'braço', severity: 'moderada', cause: 'COMBAT_EXHAUSTION' }));
        }
      }

      // 3. PHASE 2 — quem afeta quem (POWER_NATURE_MATRIX + POWER_NULLIFIERS): cortar um poder só para a energia ativa; NUNCA desfaz o dano da fase 1.
      const atkPowerSys = powerUse ? powerUse.systemId : (LEGACY_SYS_TO_POWER[atkSys] || null);
      const defenceRule = defenderNullifier
        ? resolveInteraction({ attackerSystem: LEGACY_SYS_TO_POWER[defSys] || null, defenderSystem: atkPowerSys, defenderNature: powerUse ? powerUse.nature : null, nullifier: defenderNullifier })
        : null;
      const natureRule = interaction || resolveInteraction(Object.assign({ attackerSystem: atkPowerSys }, target));
      const interactionRule = (defenceRule ? defenceRule : natureRule).reasons.join(' · ');
      let sourceCancelled = false;
      let residualEnergyDamage = 0;
      let rankClash = null;
      const isEnergySys = ['SYS-002', 'SYS-003', 'SYS-004', 'SYS-005'].includes(atkSys);

      if (defenceRule && defenceRule.cancelsDefenderPower) {
        sourceCancelled = true; // o alvo cortou a energia ativa: sobra só o golpe físico
      } else if (powerUse) {
        // Dano de energia da técnica × regra de natureza; o estágio soma 10% por nível acima de 1.
        const stageMult = 1 + (Math.max(1, powerUse.stage) - 1) * 0.1;
        // Choque de ranks (RANK_RULES.clash): técnica muito abaixo do defensor quase não o fere; muito acima, fere mais.
        rankClash = (typeof rankClashMult === 'function')
          ? { technique: techniqueRank(powerUse.technique), defender: actorRankFromScores(def.scores) }
          : null;
        if (rankClash) rankClash.multiplier = powerUse.technique.sureHit ? 1 : rankClashMult(rankClash.technique, rankClash.defender);
        residualEnergyDamage = Math.max(0, Math.round((powerUse.technique.power || 0) * stageMult * interaction.multiplier * injuryPenalty[injuryPenalty._techStat] * (rankClash ? rankClash.multiplier : 1) * openingBefore * strikeMult * (Number(p.elementMult) || 1) * sp.power));
        sourceCancelled = Boolean(interaction.cancelsDefenderPower);
      } else if (isEnergySys) {
        residualEnergyDamage = sp.mute ? 0 : Math.max(2, Math.round(physicalDamageApplied * 0.35 * (interaction ? interaction.multiplier : 1) * sp.power / (sp.phys || 1)));
      }

      const totalDamage = physicalDamageApplied + residualEnergyDamage; // physicalDamageApplied strictly preserved!

      // 4. Commit real HP reduction and defeat / lethal outcome on defender
      const defVital = v.combat.actorVitals[def.id];
      const hpBefore = defVital.hp;
      defVital.hp = Math.max(0, defVital.hp - totalDamage);
      if (special) paySpecials(atk.id, special);
      const defenderDefeated = defVital.hp === 0;
      const down = defenderDefeated
        ? markFallen(def.id, atk.id, { lethal: Boolean(p.lethal), how: tech ? tech.name : 'golpe letal' })
        : { killed: false };
      const defenderKilled = down.killed;
      // Muro de estágio: ir além do limite, ou derrubar alguém forte numa luta em que aquele poder entrou.
      if (byPlayer) {
        const foeRank = actorRankFromScores(def.scores);
        if (powerUse && powerUse.overexert) noteFightFeat(powerUse.systemId, 'limite', foeRank, tx);
        if (defenderDefeated) {
          const used = v.combat.history.slice(0, 12).filter(h => h.defenderId === def.id && h.powerSystemId).map(h => h.powerSystemId);
          new Set(powerUse ? used.concat(powerUse.systemId) : used).forEach(id => noteFightFeat(id, 'vitoria', foeRank, tx));
        }
      }
      if (byPlayer && def.id !== 'PLAYER') applyDeedToRelation(def.id, 'golpe');
      const won = defenderDefeated && byPlayer && def.id !== 'PLAYER' ? crewWins(def.id, actorRankFromScores(def.scores), p, tx) : { deed: null, loot: null };
      const deed = won.deed;
      const loot = won.loot;

      v.combat.turnCount += 1;
      const record = {
        turn: v.combat.turnCount,
        day: v.worldSim.day,
        attackerId: atk.id,
        defenderId: def.id,
        technique: powerUse ? (powerUse.technique.id + ' · ' + powerUse.technique.name) : (tech ? (tech.id + ' · ' + tech.name) : 'Golpe básico'),
        powerSystemId: powerUse ? powerUse.systemId : null,
        opening: openingBefore,
        openedGuard: Boolean(byPlayer && v.combat.opening),
        inWater,
        rankClash,
        powerInteraction: interaction ? { multiplier: interaction.multiplier, touches: interaction.touches, cancelsDefenderPower: interaction.cancelsDefenderPower, attackerNature: interaction.attackerNature, defenderNature: interaction.defenderNature, reasons: interaction.reasons.slice() } : null,
        axesUsed: ['PD', 'HT', 'EI', 'RV', 'IP'],
        attackerAxes: atk.letters,
        defenderAxes: def.letters,
        physiologicalCost: { fatigue: baseFatigueCost, mental: mentalCost },
        physicalDamageApplied,
        residualEnergyDamage,
        totalDamage,
        defenderHpBefore: hpBefore,
        defenderHpAfter: defVital.hp,
        defenderMaxHp: defVital.maxHp,
        playerFatigueAfter: v.combat.playerFatigue,
        defenderDefeated,
        defenderKilled,
        deed: deed && deed.ok && deed.deed ? { id: deed.deed.id, kind: deed.deed.kind, witnessed: deed.deed.witnessed } : null,
        sourceCancelled,
        physicalDamagePreserved: true,
        undoPhysicalAttempted: false,
        interactionRule,
        special,
        newInjury,
        crewSupportPct: crewSupport,
        gear: {
          attacker: atk.id === 'PLAYER' ? getGearBoost().pieces : null,
          defender: def.id === 'PLAYER' ? getGearBoost().pieces : null,
          weaponPower,
          armorMult: Number(armorMult.toFixed(3)),
          overStageFatigue: gearOverStageFatigue,
          wear: gearWear,
          loot
        },
        injuries: injuries.map(inj => ({ target: inj.target, label: inj.label, part: inj.part, severity: inj.severity, daysRemaining: inj.daysRemaining })),
        injuryPenalty: Object.keys(injuryPenalty).filter(k => k !== '_techStat').reduce((o, k) => { o[k] = injuryPenalty[k]; return o; }, {})
      };
      v.combat.history.unshift(record);
      if (v.combat.history.length > 20) v.combat.history.length = 20;

      // O revide faz parte da mesma troca: o ritmo da história conta a troca uma vez só.
      if (window.UVP_DIRECTOR_ENGINE && !p.reply) window.UVP_DIRECTOR_ENGINE.recordBeat('combate', 18);
      safeLedger('COMBATE-V6', `Turno ${record.turn}: ${atk.id}→${def.id} (${record.technique}) · físico=${physicalDamageApplied} (preservado) · HP alvo=${defVital.hp}/${defVital.maxHp} · fluxo cancelado=${sourceCancelled ? 'sim' : 'não'}.`);
      recordCauseSafe('COMBAT_TURN', `Turno ${record.turn}: ${atk.id}→${def.id} (físico ${physicalDamageApplied}, HP ${defVital.hp}/${defVital.maxHp})`, v.worldSim.day, [atk.id, def.id, tech && tech.id].filter(Boolean), ['UVP_COMBAT_RESOLVER', 'UVP_CRAFT_ENGINE', 'UVP_DIRECTOR_ENGINE']);
      if (tx) tx.queueEvent('COMBAT_TURN_RESOLVED', { turn: record.turn, attackerId: atk.id, defenderId: def.id, physicalDamageApplied, totalDamage, defenderHpAfter: defVital.hp, defenderDefeated, defenderKilled, sourceCancelled }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      else safeSave();
      return { ok: true, result: record };
    });
  }

  /** Alguém chegou a zero: a queda fica no corpo, na cabeça e na rua dele. Vale para os dois lados da luta. */
  function markFallen(defId, atkId, opts) {
    const v = ensureState();
    const lethal = Boolean(opts.lethal);
    v.combat.actorVitals[defId].status = lethal ? 'morto' : 'derrotado';
    if (v.npcs && v.npcs[defId]) {
      if (!Array.isArray(v.npcs[defId].defeats)) v.npcs[defId].defeats = [];
      v.npcs[defId].defeats.unshift({ day: v.worldSim.day, by: atkId, lethal });
      v.npcs[defId].lastAction = (lethal ? 'Abatido' : 'Derrotado') + ' em combate por ' + atkId + ' no Dia ' + v.worldSim.day + '.';
    }
    if (defId === 'PLAYER') return { killed: false };
    if (!lethal) { leavesStreet(defId); return { killed: false }; }
    const death = window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: defId, killerId: atkId, causeText: 'Abatido em combate (' + opts.how + ')', worldDay: v.worldSim.day });
    return { killed: Boolean(death && death.ok) };
  }

  /** Quem perdeu, se rendeu ou foi pago passa uns dias longe da rua (COMBAT_FLOW.beatenDays). */
  function leavesStreet(actorId) {
    const v = ensureState();
    const brain = v.npcs ? v.npcs[actorId] : null;
    if (brain) { brain.status = 'recuperação'; brain.recoverUntil = v.worldSim.day + COMBAT_FLOW.beatenDays; }
    const rec = findKnownNpc(actorId);
    if (rec) rec.beatenUntil = v.worldSim.day + COMBAT_FLOW.beatenDays;
  }

  /**
   * O bando venceu, por golpe do capitão, de um tripulante ou por rendição: marco do arco 1, relação, ato
   * público (quem viu, facções, cartaz, jornal), assento e saque. Acontece uma vez por luta.
   * @param {{lethal?: boolean, memberId?: string|null, yielded?: boolean, noLoot?: boolean}} p memberId = quem deu o último golpe; noLoot = quem perdeu correu com tudo
   */
  function crewWins(foeId, foeRank, p, tx) {
    const v = ensureState();
    arc1OnDefeat(foeId, Boolean(p.lethal), tx);
    // No duelo ninguém guarda mágoa nem revista bolso: a relação muda pelo jeito de lutar (settleFight).
    const duel = oneOnOne(foeId);
    if (!p.yielded && !duel) applyDeedToRelation(foeId, 'derrota');
    const deed = deedFromDefeat(foeId, foeRank, p, tx);
    seatFromDefeat(foeId, tx);
    return { deed, loot: p.noLoot || duel ? null : lootFrom(foeId, foeRank, v.worldSim.day + '|' + (v.combat.turnCount + 1)) };
  }

  /** Golpe de quem enfrenta o capitão, com o poder que ele tem no dossiê. */
  function foeStrikes(foeId, retreating, replyMult) {
    const prof = defenderProfile(foeId);
    const own = prof ? prof.systems.find(x => x !== 'akuma_no_mi') || prof.systems[0] : null;
    const sys = Object.keys(LEGACY_SYS_TO_POWER).find(k => own && LEGACY_SYS_TO_POWER[k] === own) || 'SYS-008';
    return resolveTurn({ attackerId: foeId, defenderId: 'PLAYER', techniqueId: 'TEC-001', attackerSystem: sys, reply: true, retreating: Boolean(retreating), replyMult: replyMult || 1 });
  }

  /**
   * O capitão cai (COMBAT_FLOW.defeat): perde parte do dinheiro, fica ferido por dias e pode perder uma
   * peça, um tripulante (preso, com resgate) e parte da fama. A história não acaba aqui; quem conta as
   * horas é a cena. Os sorteios saem da semente da campanha.
   */
  function captainFalls(foeId, tx) {
    const D = COMBAT_FLOW.defeat;
    const v = ensureState();
    const vit = v.combat.actorVitals.PLAYER;
    const purse = Math.max(0, Number(state.meta.berries) || 0);
    // Quem veio cobrar leva até onde a dívida vai, e a conta diminui.
    const debt = debtOfCollector(foeId);
    // Quem perde um duelo limpo perde o duelo: fica a ferida, e ninguém é roubado, preso ou esquecido.
    const duel = oneOnOne(foeId);
    const lost = duel ? 0 : debt ? Math.min(purse, debt.amount) : Math.round(purse * D.berriesLossPct / 100);
    vit.hp = Math.max(1, Math.round(vit.maxHp * D.wakeHpPct / 100));
    vit.status = 'ativo';
    v.combat.opening = null;
    state.meta.berries = purse - lost;
    const foe = findKnownNpc(foeId);
    const foeName = foe ? foe.name : String(foeId);
    const salt = 'queda|' + livingSeed() + '|' + String(foeId) + '|' + v.worldSim.day + '|' + v.combat.turnCount;
    const rnd = npcRng(salt);
    const who = defenderSide(foeId);
    const wound = defeatWound(rnd());
    // Uma coisa grande por vez: quem perde a liberdade, a carga ou o navio não perde também a peça e o companheiro.
    const bigKind = duel ? null : bigDefeatKind(foeId, who.side, npcRng(salt + '|grande'));
    const gearLost = !bigKind && !debt && !duel && who.side !== 'civil' && rnd() * 100 < D.stealPct ? stealGear(foeId, rnd(), tx) : null;
    const taken = !bigKind && !duel && (who.side === 'marinha' || who.side === 'cacador') && rnd() * 100 < D.capturePct ? arcsCaptureInDefeat(rnd(), salt, tx) : null;
    // No mar ninguém de fora viu a queda.
    const fame = v.voyage.active || duel || watchOf(foeId) === 0 ? null : fameAfterDefeat(foeName, tx);
    const big = bigKind ? bigDefeat(bigKind, foeId, who.side, tx) : null;
    if (debt) { debt.amount -= lost; if (debt.amount <= 0) closeDebt(debt, 'tomada à força', tx); }
    if (foe) npcHistory(foe, v.worldSim.day, 'Derrubou ' + captainDisplayName() + ' numa briga.');
    safeLedger('DERROTA', foeName + ' derrubou o capitão' + (lost ? ': -' + formatBerries(lost) : '') + '.');
    recordCauseSafe('CAPTAIN_DEFEATED', foeName + ' derrubou o capitão', v.worldSim.day, ['PLAYER', String(foeId)], ['UVP_COMBAT_RESOLVER']);
    if (tx) tx.queueEvent('CAPTAIN_DEFEATED', { foeId: String(foeId), berriesLost: lost, hpAfter: vit.hp, gearLost: gearLost ? gearLost.instId : null, memberTaken: taken ? taken.id : null, bounty: fame ? fame.to : null }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    return { foeId: String(foeId), foeName, berriesLost: lost, hours: D.hours, hpAfter: vit.hp, maxHp: vit.maxHp, wound: { label: wound.label, part: wound.part, days: wound.daysRemaining }, gearLost, taken, fame, big, debt: debt ? { lender: debt.lender, left: Math.max(0, debt.amount) } : null };
  }

  /** Ferida de quem caiu: uma só. Cair de novo com ela aberta reabre a mesma, com o prazo inteiro. */
  function defeatWound(roll) {
    const list = COMBAT_FLOW.defeat.wounds;
    const open = (state.injuries || []).find(i => i && i.cause === 'COMBAT_DEFEAT' && i.target === 'Capitão' && !i.permanent);
    const w = (open && list.find(x => x.part === open.part)) || list[Math.min(list.length - 1, Math.floor(roll * list.length))];
    if (open) state.injuries = state.injuries.filter(i => i !== open);
    return addInjury('Capitão', w.label, { part: w.part, severity: w.severity, days: w.days, cause: 'COMBAT_DEFEAT' });
  }

  // --- A rodada: capitão, bando e inimigo agem juntos (COMBAT_ROUND) ---

  /** A luta em andamento com esta pessoa, só leitura (null = a rodada que vem é a primeira). */
  function fightWith(foeId) {
    const f = ensureState().combat.fight;
    const scene = Number(state.meta.sceneNumber) || 0;
    return f && f.foeId === String(foeId).toUpperCase() && scene - f.scene <= 1 ? f : null;
  }

  /** Quem veio atrás do cartaz é este? */
  function isPursuer(foeId) {
    const L = ensureState().living;
    return Boolean(L && L.pursuit && L.pursuit.npcId && String(L.pursuit.npcId).toUpperCase() === String(foeId).toUpperCase());
  }

  /** Civil conhecido desta ilha que pode estar no meio da briga. */
  function bystanderFor(foeId, rnd) {
    const near = (state.npcs || []).filter(n => n && n.kind === 'civil' && n.alive !== false && n.islandCode === state.islandCode && String(n.id).toUpperCase() !== foeId && !npcIsDead(n.id) && !window.UVP_CREW_ENGINE.isCrewMember(n.name));
    return near.length ? pickOne(near, rnd) : null;
  }

  /**
   * Onde esta luta acontece e o que mais há nela para ganhar (BATTLE_GOALS). O mundo decide pela semente e pelo dia: antes da
   * primeira rodada a resposta é sempre a mesma; depois dela, vale o que ficou na luta. Só leitura.
   * @returns {{ground: string, goal: {id: string, step: number, need: number, limit: number, who: {id: string, name: string}|null}|null}}
   */
  function battleSetting(foeId) {
    const id = String(foeId || '').toUpperCase();
    const v = ensureState();
    const on = fightWith(id);
    if (on) return { ground: BATTLE_GROUNDS[on.ground] ? on.ground : v.voyage.active ? 'conves' : 'porto', goal: on.goal || null };
    // Quem já caiu, fugiu ou nunca foi inimigo não guarda carga nem refém.
    const rnd = npcRng('lugar|' + livingSeed() + '|' + id + '|' + v.worldSim.day);
    const boss = isPortBoss(id);
    const chased = isPursuer(id);
    const caves = !v.voyage.active && window.UVP_VOYAGE_ENGINE.partsHere().some(p => p.kind === 'ruina' || p.kind === 'gruta');
    const ground = v.voyage.active ? 'conves' : boss || chased || chiefIs(id) ? 'porto' : npcPickWeighted(rnd, { porto: 50, conves: hasOwnShip() ? 25 : 0, mata: 25, ruina: caves ? 25 : 0 });
    if (isChief(id) || challengeWith(id) || streetDuel(id) || !canFace(id)) return { ground, goal: null };
    const make = (kind, who) => ({ id: kind, step: 0, need: BATTLE_GOALS[kind].need, limit: BATTLE_GOALS[kind].limit, who: who ? { id: who.id, name: who.name } : null });
    if (chased) return { ground, goal: rnd() * 100 < BATTLE_GOALS.pursuitDoor && standingCrew(null).length ? make('porta') : null };
    const who = v.voyage.active ? null : bystanderFor(id, rnd);
    const kind = npcPickWeighted(rnd, {
      plain: BATTLE_GOALS.plain, salvar: who ? BATTLE_GOALS.salvar.weight : 0, carga: ground === 'porto' ? BATTLE_GOALS.carga.weight : 0,
      lider: rankIndex(actorRankFromScores(getActorAxes(id).scores)) >= rankIndex('C') ? BATTLE_GOALS.lider.weight : 0
    });
    return { ground, goal: kind === 'plain' ? null : make(kind, kind === 'salvar' ? who : null) };
  }

  /** O jeito de lutar e o ponto fraco desta pessoa: sempre os mesmos, para quem a encontrar de novo. */
  function foeHabits(foeId) {
    const rnd = npcRng('jeito|' + livingSeed() + '|' + foeId);
    return { style: pickOne(Object.keys(FOE_STYLES), rnd), weak: pickOne(Object.keys(FOE_WEAK_POINTS), rnd) };
  }

  /** Abre ou continua a luta. Save antigo não tem este campo, ou tem só metade dele: o que falta nasce aqui. */
  function openFight(foeId) {
    const set = battleSetting(foeId);
    const f = fightWith(foeId) || { foeId, scene: 0, round: 0, order: null, deaf: [], said: {}, heals: 0, heart: 0, hurt: [], out: {}, lines: [] };
    const G = COMBAT_ROUND.guard;
    const first = !f.round;
    const fresh = { ground: set.ground, goal: set.goal, habit: {}, guard: G.full, open: false, foeGuard: G.full, foeBreath: 100, breaks: 0, beat: 1, intent: 'golpe', call: 0, helped: false, read: 0, used: [], taken: 0, fought: {} };
    Object.keys(fresh).forEach(k => { if (f[k] === undefined || f[k] === null) f[k] = fresh[k]; });
    if (first && isChief(foeId)) chiefOpens(f);
    if (first) {
      f.crowd = crowdAt(foeId, f.ground);
      f.kit = foeKit(foeId);
      const back = (ensureState().combat.rivais || {})[foeId];
      // Quem voltou já viu este golpe antes.
      if (back && back.here && back.habit) f.habit = { [back.habit]: 1 };
    }
    f.scene = Number(state.meta.sceneNumber) || 0;
    f.round += 1;
    if (!f.sea && onOwnDeck()) f.sea = foeShip(foeId);
    ensureState().combat.fight = f;
    return f;
  }

  /** Lugar, tempo e corpo do capitão, agora. */
  function fightMods(groundId, skies) {
    return battleMods(groundId, skies || skiesNow(), captainRace().rules);
  }

  /** O que o elemento do golpe do inimigo faz com o capitão: a tabela, o corpo da raça, o lugar e o tempo. */
  function foeElementMult(foeEl, env) {
    if (!foeEl) return 1;
    return elementEdge(foeEl, state.captainCanon.element) * (captainRace().rules.elem[foeEl] || 1) * (env.elements[foeEl] || 1);
  }

  /** O tempo e a hora de agora, para a luta. */
  function skiesNow() {
    return battleSkies(weatherViewFor(state).kind, dayPhaseOf(UVP_CLOCK.getMinute()));
  }

  const hpPct = (vit) => (Number(vit.hp) / Math.max(1, Number(vit.maxHp))) * 100;

  /** Quem do bando ainda está nesta luta. */
  function standingCrew(fight) {
    if (fight && oneOnOne(fight.foeId)) return [];
    const team = fight && fight.team;
    return arcsFreeCrew().filter(m => memberWeight(m) > 0 && !(fight && fight.out[m.id]) && (!team || team.includes(m.id)));
  }

  /** Ordem gritada no meio da luta: quem é teimoso ou está de mal com o capitão pode não obedecer. */
  function giveOrder(fight, order, rnd) {
    const O = COMBAT_ROUND.crew.obey;
    const cap = captainDisplayName();
    fight.order = order;
    const voice = fightMods(fight.ground).voz;
    fight.deaf = standingCrew(fight).filter(m => rnd() * 100 >= O.base + voice + (O.temperament[crewTemperament(m).id] || 0) + O.perTension * crewRelationOf(cap, m.name).tension + COMBAT_ROUND.crew.trust.obeyPer * (crewRelationOf(cap, m.name).affinity - COMBAT_ROUND.crew.trust.neutral)).map(m => m.id);
    fight.deaf.forEach(id => { const m = state.crew.find(x => x.id === id); touchCrewRelation(cap, m.name, { tension: O.defianceTension, note: crewTemperament(m).disagree }); });
    return { kind: 'ordem', order, ok: fight.deaf.length < standingCrew(fight).length, deaf: fight.deaf.slice() };
  }

  /**
   * O que cada tripulante decide, sozinho, com a luta como ela está no começo da rodada. Ninguém age aqui.
   * @returns {Array<{m: object, act: string, why: string, defies: boolean, rank: string, part: string}>}
   */
  function planCrew(fight, foeRank, fleeing, rnd) {
    const C = COMBAT_ROUND.crew;
    const prof = defenderProfile(fight.foeId);
    const me = getActorVitals('PLAYER');
    const foe = getActorVitals(fight.foeId);
    const morale = (state.crewMorale ? Number(state.crewMorale.morale) || 0 : 50) - PROVISION_RULES.nerve * wantsAboard().length;
    let healsLeft = C.healsPerFight - fight.heals;
    const king = standingCrew(fight).some(m => hasHaki(m, 'conquistador')) ? CREW_GROWTH.haki.kingFear : 1;
    const bodyAway = Boolean(prof && ['intangivel', 'maldito'].includes(prof.body));
    return standingCrew(fight).map(m => {
      const cls = memberClass(m);
      const sub = findCrewClass(cls.subclass);
      const temper = crewTemperament(m);
      const part = crewRoundPart(cls.classId, sub ? sub.id : '');
      const rank = arcsMemberRank(m);
      const deaf = fight.deaf.includes(m.id);
      const order = deaf ? null : fight.order;
      const trust = trustInCaptain(m);
      const plan = (act, why) => ({ m, act, why, defies: Boolean(deaf && fight.order), rank, part });
      const rolls = [rnd(), rnd(), rnd()];
      if ((Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) < C.restBelow) return plan('hesitar', 'Não sobrou fôlego.');
      const dread = crewDread({ part, temperament: temper.id, rankGap: rankIndex(foeRank) - rankIndex(rank), hurt: fight.hurt.includes(m.id) || memberWeight(m) < 1, captainLow: hpPct(me) < COMBAT_ROUND.lowPct, foeLow: hpPct(foe) < COMBAT_ROUND.lowPct, fallen: Object.keys(fight.out).length, morale, heart: fight.heart, order, trust }) * king;
      if (order === 'recuar') return plan('recuar', 'O capitão mandou.');
      if (rolls[0] * 100 < dread) return dread >= C.fear.runAt && rolls[1] * 100 < C.fear.runPct ? plan('fugir', 'O medo ganhou.') : plan('hesitar', 'Medo.');
      if (order === 'proteger') return plan('cobrir', 'O capitão mandou.');
      if (fleeing) return plan('recuar', 'O capitão está saindo.');
      const reaches = !bodyAway || (prof.body === 'intangivel' && hasHaki(m, 'armamento'));
      if (order === 'avancar' && part !== 'cura' && reaches) return plan('golpe', 'O capitão mandou.');
      // Sem ordem gritada, a confiança decide: quem confia vê o capitão mal e entra na frente; quem não confia espera para ver.
      if (!order && part !== 'cura' && trust >= C.trust.high && hpPct(me) < C.trust.coverBelowPct && rolls[1] * 100 < C.trust.coverPct) return plan('cobrir', 'Confia no capitão.');
      if (!order && trust < C.trust.low && rolls[1] * 100 < C.trust.doubtPct) return plan('hesitar', 'Não confia no capitão.');
      const act = crewRoundChoice({ part, temperament: temper.id, captainPct: hpPct(me), healsLeft, reaches }, rolls[2]);
      if (act === 'tratar') healsLeft -= 1;
      return plan(act, deaf ? 'Ouviu a ordem e fez outra coisa.' : '');
    });
  }

  /**
   * Dois que decidiram bater e se conhecem de verdade batem juntos. Ninguém pede: sai do laço (afinidade menos tensão) que o
   * convívio criou, e descansa algumas rodadas. null = cada um por si.
   * @returns {{a: object, b: object}|null} planos dos dois
   */
  function pairUp(fight, plans, rnd) {
    const P = COMBAT_ROUND.crew.pair;
    if (Number.isFinite(fight.duo) && fight.round - fight.duo < P.restRounds) return null;
    const able = plans.filter(x => x.act === 'golpe');
    const best = able.flatMap((a, i) => able.slice(i + 1).map(b => { const r = crewRelationOf(a.m.name, b.m.name); return { a, b, bond: r.affinity - r.tension }; }))
      .filter(x => x.bond >= P.bond).sort((x, y) => y.bond - x.bond)[0];
    if (!best || rnd() * 100 >= Math.min(P.maxPct, P.basePct + (best.bond - P.bond) * P.perBond)) return null;
    fight.duo = fight.round;
    return best;
  }

  /**
   * O elemento de quem do bando bate e o que a peça que essa pessoa leva faz com o golpe (regras do códex).
   * @returns {{mult: number, cost: number}} cost = fôlego a mais que a peça cobra
   */
  function crewElement(p, ctx) {
    const arms = memberGear(p.m.id).pieces.filter(x => x.condition !== 'quebrado').map(x => catalogItem(x.itemId)).filter(x => (x.specialRules || []).length);
    const ask = (more) => window.UVP_POWER_ENGINE.evaluateSpecialRules(Object.assign({ attackerRules: arms, attackerStage: NPC_TUNING.stageByRank[p.rank] || 1, defenderRules: ctx.foeItems, defenderBody: ctx.foeBody }, more));
    const base = arms.length || ctx.foeItems.length ? ask({}) : null;
    const plain = base ? base.damageMult : 1;
    // Quem tem mais de um elemento usa o que serve melhor; poder calado deixa só o braço.
    const all = growthElements(p.m).map(el => {
      const r = base ? ask({ attackerElement: el, attackerSystem: growthSystem(p.m, el) }) : null;
      return r && r.cancelsAttackerPower ? plain : elementEdge(el, ctx.foeElement) * (ctx.elements[el] || 1) * (r ? r.damageMult : 1);
    });
    return { mult: all.length ? Math.max(...all) : plain, cost: base ? base.attackerFatigue + base.attackerSelfDamage : 0 };
  }

  /**
   * Um tripulante usa a vez dele. `room` é o que ainda cabe no teto do bando nesta rodada.
   * @param {{foeRank: string, room: number, mult: number, foeElement: string|null, elements: object}} ctx mult = lugar, tempo e guarda do inimigo
   * @returns {object} o ato, para a cena e para o placar
   */
  function crewActs(fight, p, ctx, rnd) {
    const C = COMBAT_ROUND.crew;
    const v = ensureState();
    const foe = v.combat.actorVitals[fight.foeId];
    const me = v.combat.actorVitals.PLAYER;
    const def = CREW_ROUND_ACTS[p.act];
    const place = placeNow();
    const fits = def.lines.filter(x => placeFits(x, place) && groundFits(x, fight.ground));
    const lines = fits.length ? fits : def.lines;
    // A mesma frase não volta enquanto houver outra para o mesmo ato.
    const unsaid = lines.filter(x => !(fight.lines || []).includes(x));
    const picked = pickOne(unsaid.length ? unsaid : lines, rnd);
    fight.lines = (fight.lines || []).filter(x => unsaid.length || !lines.includes(x)).concat(picked);
    const line = picked.replace('{foe}', fighterName(fight.foeId)).replace('{cap}', captainDisplayName());
    if (!['hesitar', 'recuar', 'fugir'].includes(p.act)) fight.fought[p.m.id] = (fight.fought[p.m.id] || 0) + 1;
    const rec = { memberId: p.m.id, who: p.m.name, act: p.act, line, why: p.why, defies: p.defies, damage: 0, healed: 0 };
    let cost = C.stamina;
    if (p.act === 'golpe') {
      const el = crewElement(p, ctx);
      cost += el.cost;
      const raw = C.strikeByRank[p.rank] * (p.part === 'frente' ? C.front : C.other) * memberWeight(p.m) * (1 - C.swing + 2 * C.swing * rnd())
        * rankClashMult(p.rank, ctx.foeRank) * el.mult * growthStrikeMult(p.m, fight.ground) * (p.why === 'O capitão mandou.' ? C.orderedMult : 1) * ctx.mult
        * memberGear(p.m.id).strikeMult; // arma e acessório que o tripulante leva do baú
      rec.damage = Math.min(ctx.room, foe.hp, Math.max(1, Math.round(raw)));
      ctx.room -= rec.damage;
      foe.hp -= rec.damage;
    } else if (p.act === 'tratar') {
      const before = me.hp;
      me.hp = clamp(before + Math.round(me.maxHp * C.healPct / 100 * memberWeight(p.m) * (useMedicine() ? 1 : PROVISION_RULES.heal)), 0, me.maxHp);
      rec.healed = me.hp - before;
      fight.heals += 1;
    } else if (p.act === 'animar') fight.heart = Math.min(C.cheerMax, fight.heart + C.cheer);
    else if (p.act === 'fugir') fight.out[p.m.id] = 'fugiu';
    if (!['hesitar', 'recuar', 'fugir'].includes(p.act)) p.m.stamina = clamp((Number.isFinite(Number(p.m.stamina)) ? Number(p.m.stamina) : 100) - cost, 0, 100);
    return rec;
  }

  /** O golpe do inimigo pegou num tripulante: ferida de dias, e quem se machuca feio sai da luta. */
  function woundMember(fight, m, foeRank, rnd) {
    const again = fight.hurt.includes(m.id);
    // Quem sente o golpe chegando não leva a primeira pancada em cheio.
    let bad = again || (rankIndex(foeRank) > rankIndex(arcsMemberRank(m)) && !hasHaki(m, 'observacao'));
    // Defesa do baú segura o primeiro golpe feio: quanto mais armadura, mais vezes ele vira só um corte.
    const armor = memberGear(m.id).armor;
    if (bad && !again && armor > 0 && rnd() < 1 - armorDamageMult(armor)) bad = false;
    const wound = addInjury(m.name, bad ? 'Golpe feio na briga' : 'Corte de briga', { part: pickOne(['braço', 'costelas', 'perna'], rnd), severity: bad ? 'grave' : 'moderada', cause: 'COMBAT_CREW_HIT' });
    if (!again) fight.hurt.push(m.id);
    if (bad) fight.out[m.id] = 'caido';
    return { memberId: m.id, name: m.name, bad, days: wound.daysRemaining, part: wound.part };
  }

  /**
   * O inimigo age: escolhe entre o capitão e quem do bando se expôs. Quem protege o capitão corta o golpe e
   * pode levar o resto dele. Quem distrai só ajuda se agiu antes do inimigo.
   * @param {Array<object>} plans o que o bando decidiu; @param {Array<object>} acts o que já fez nesta rodada
   * @returns {{reply: object|null, wounded: object|null}}
   */
  function foeAnswers(fight, plans, acts, foeRank, opts, rnd) {
    const R = COMBAT_ROUND;
    const did = (act) => plans.filter(a => a.act === act);
    const exposed = plans.filter(a => ['golpe', 'distrair', 'tratar', 'animar'].includes(a.act));
    const covers = did('cobrir');
    const memberOf = (a) => a.m;
    if (!opts.onlyCaptain && !covers.length && exposed.length && rnd() * 100 < R.foe.aimCrewPct) {
      // Quem bateu chama mais atenção do que quem ajudou.
      const pool = exposed.concat(did('golpe'));
      return { reply: null, wounded: woundMember(fight, memberOf(pickOne(pool, rnd)), foeRank, rnd) };
    }
    const guard = Math.max(R.crew.minGuardMult, (covers.length ? R.crew.coverMult : 1) * Math.pow(R.crew.distractMult, acts.filter(a => a.act === 'distrair').length));
    const back = foeStrikes(fight.foeId, opts.retreating, opts.mult * guard);
    if (!back || !back.ok) throw new Error((back && back.msg) || 'O inimigo não agiu.');
    const wounded = covers.length && rnd() * 100 < R.foe.coverHitPct ? woundMember(fight, memberOf(pickOne(covers, rnd)), foeRank, rnd) : null;
    return { reply: back.result, wounded };
  }

  /** O chefe do cais do arco 1 tem o próprio preço (UVP_ARC1.dealWithAntagonist). */
  function isPortBoss(foeId) {
    const a = arc1State();
    return Boolean(a && a.antagonist && !a.milestones.antagonista && String(a.antagonist.npcId).toUpperCase() === String(foeId).toUpperCase());
  }

  /** Quanto esta pessoa pede para parar a briga. Caçador faz a conta pelo cartaz. */
  function trucePrice(foeId, foeRank) {
    const N = COMBAT_ROUND.talk.negociar;
    const debt = debtOfCollector(foeId);
    if (debt) return debt.amount;
    const poster = defenderSide(foeId).side === 'cacador' ? captainPoster(ensureLiving()) : null;
    const byPoster = poster && poster.estado === 'ativo' ? Number(poster.valor) * N.hunterPosterPct / 100 : 0;
    return Math.max(100, Math.round(Math.max(getScaledPrice(N.priceByRank[foeRank] || N.priceByRank.E), byPoster) / 100) * 100);
  }

  /** A força desta conversa agora (talkForce), sem gastar nada: a luta pode ainda nem ter começado. */
  function talkStrength(foeId, fight, kind, env) {
    // Quem veio pelo dinheiro para quando vê o dinheiro.
    if (kind === 'negociar' && debtOfCollector(foeId)) return 100;
    const mine = getActorAxes('PLAYER').scores;
    const theirs = getActorAxes(foeId).scores;
    return talkForce(kind, {
      said: (fight && Number(fight.said[kind])) || 0, side: defenderSide(foeId).side, place: env.voz, foeHurt: 1 - hpPct(getActorVitals(foeId)) / 100, standing: oneOnOne(foeId) ? 0 : standingCrew(fight).length,
      wit: mine.EI + mine.IP - theirs.EI - theirs.IP, rankOver: rankIndex(actorRankFromScores(mine)) - rankIndex(actorRankFromScores(theirs))
    });
  }

  /**
   * Conversa no meio da luta. Provocar põe o inimigo em cima do capitão e abre a guarda dele; rendição e
   * acordo acabam com a luta. Sem sorteio: a força da conversa chega em COMBAT_ROUND.needs ou não.
   * @returns {{kind: string, ok: boolean, force: number, price?: number}}
   */
  function talkInFight(fight, kind, foeRank, env) {
    const force = talkStrength(fight.foeId, fight, kind, env);
    fight.said[kind] = (Number(fight.said[kind]) || 0) + 1;
    const ok = force >= COMBAT_ROUND.needs;
    if (kind !== 'negociar') return { kind, ok, force };
    const price = trucePrice(fight.foeId, foeRank);
    if (ok) {
      state.meta.berries -= price;
      safeLedger('ACORDO', 'Trégua com ' + fighterName(fight.foeId) + ': -' + formatBerries(price) + '.');
    }
    return { kind, ok, force, price };
  }

  function fighterName(actorId) {
    const rec = findKnownNpc(actorId);
    const ent = rec ? null : getEntityReadOnly(actorId);
    return (rec && rec.name) || (ent && ent.name) || String(actorId);
  }

  /** O que fugir custa agora, sem cobrar nada. */
  function flightPrice(foeId) {
    const F = COMBAT_ROUND.flee;
    const fight = fightWith(foeId);
    const side = defenderSide(foeId).side;
    const down = fight && fight.order !== 'recuar' ? arcsFreeCrew().filter(m => fight.out[m.id] === 'caido') : [];
    if (down.length && (side === 'marinha' || side === 'cacador') && arcsCanCapture()) return { kind: 'gente', memberId: down[0].id, name: down[0].name };
    const purse = Number(state.meta.berries) || 0;
    if (purse >= F.minPurse) return { kind: 'bolsa', berries: Math.round(purse * F.pursePct / 100) };
    const g = ensureGear();
    return Object.keys(g.equipped).some(slot => g.items[g.equipped[slot]]) ? { kind: 'peca' } : { kind: 'nome' };
  }

  /** Cobra a fuga: alguém, dinheiro ou uma peça fica para trás, e quem viu conta. */
  function payFlight(foeId, tx, rnd) {
    const v = ensureState();
    const price = flightPrice(foeId);
    const out = { kind: price.kind, berriesLost: 0, taken: null, gearLost: null, fame: null };
    if (price.kind === 'gente') out.taken = arcsCapture(arcsState(), state.crew.find(m => m.id === price.memberId), tx, 'fuga|' + livingSeed() + '|' + foeId + '|' + v.worldSim.day + '|' + v.combat.turnCount);
    if (price.kind === 'bolsa') { out.berriesLost = price.berries; state.meta.berries -= price.berries; safeLedger('FUGA', 'Bolsa largada na fuga: -' + formatBerries(price.berries) + '.'); }
    if (price.kind === 'peca') out.gearLost = stealGear(foeId, rnd(), tx);
    if (!v.voyage.active && watchOf(foeId) !== 0) {
      out.fame = fameAfterDefeat(fighterName(foeId), tx, true);
      noteIslandStanding(state.islandCode, COMBAT_ROUND.flee.islandWeight, captainDisplayName() + ' fugiu de ' + fighterName(foeId) + ' à vista do porto.', 'fuga');
    }
    const foe = findKnownNpc(foeId);
    if (foe) npcHistory(foe, v.worldSim.day, 'Viu ' + captainDisplayName() + ' fugir de uma briga.');
    recordCauseSafe('CAPTAIN_FLED', captainDisplayName() + ' fugiu de ' + fighterName(foeId), v.worldSim.day, ['PLAYER', foeId], ['UVP_COMBAT_RESOLVER']);
    if (tx) tx.queueEvent('CAPTAIN_FLED', { foeId, kind: out.kind, berriesLost: out.berriesLost, memberTaken: out.taken ? out.taken.id : null, gearLost: out.gearLost ? out.gearLost.instId : null, bounty: out.fame ? out.fame.to : null }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    return out;
  }

  /**
   * O que o capitão pode dizer, usar e pagar nesta luta. Só leitura, para as escolhas da cena e para a ação livre.
   * @returns {{crew: number, boss: boolean, foePct: number, captainPct: number, price: number, canPay: boolean, items: Array<{instId: string, name: string, restores: string}>, flight: object,
   *   ground: string, goal: object|null, canPursueGoal: boolean, works: object, props: object[], canHeavy: boolean, skies: string[], breath: number, captainOpen: boolean, guard: number, sight: object}} sight = o que já se sabe do inimigo; works = que conversa daria certo agora
   */
  function roundChoices(foeId) {
    const id = String(foeId || '').toUpperCase();
    const price = trucePrice(id, actorRankFromScores(getActorAxes(id).scores));
    const g = ensureGear();
    const items = Object.keys(g.items).map(instId => ({ instId, item: catalogItem(g.items[instId].itemId) })).filter(x => x.item && x.item.slot === 'consumivel')
      .map(x => ({ instId: x.instId, name: x.item.name, restores: x.item.restores }));
    const fight = fightWith(id);
    const set = battleSetting(id);
    const used = (fight && fight.used) || [];
    const env = fightMods(set.ground);
    const works = Object.fromEntries(Object.keys(COMBAT_ROUND.talk).map(k => [k, talkStrength(id, fight, k, env) >= COMBAT_ROUND.needs]));
    return { works, debt: Boolean(debtOfCollector(id)), dying: fight && fight.dying ? Object.assign({}, fight.dying) : null, ground: set.ground, goal: liveGoal(set.goal), canPursueGoal: canPursue(set.goal), props: BATTLE_GROUNDS[set.ground].props.filter(x => !used.includes(x.id)), canHeavy: canHeavy(env), skies: skiesNow(), breath: Number(ensureState().combat.playerStamina), captainOpen: Boolean(fight && fight.open), guard: fight && Number.isFinite(fight.guard) ? fight.guard : COMBAT_ROUND.guard.full, sight: foeSight(id, fight),
      crew: oneOnOne(id) ? 0 : standingCrew(fight).length, someoneDown: Boolean(fight && fight.hurt.length), order: fight ? fight.order : null, boss: isPortBoss(id), foePct: hpPct(getActorVitals(id)), captainPct: hpPct(getActorVitals('PLAYER')), price, canPay: (Number(state.meta.berries) || 0) >= price, items, flight: flightPrice(id) };
  }

  /** Como cada pessoa do bando está na luta, para o placar da cena. */
  function crewInFight(fight, acts) {
    if (oneOnOne(fight.foeId)) return [];
    return arcsFreeCrew().filter(m => !fight.team || fight.team.includes(m.id) || fight.out[m.id]).concat((state.crew || []).filter(m => m.captured && fight.out[m.id])).map(m => {
      const a = acts.find(x => x.memberId === m.id);
      const how = m.captured ? 'preso' : fight.out[m.id] || (fight.hurt.includes(m.id) ? 'ferido' : a && a.act === 'hesitar' ? 'medo' : a && a.act === 'recuar' ? 'longe' : 'luta');
      return { name: m.name, how };
    });
  }

  /** O objetivo que ainda dá para cumprir nesta luta (null quando não há, já foi ou se perdeu). */
  function liveGoal(goal) {
    return goal && !goal.lost && !goal.done ? goal : null;
  }

  /** Ainda cabe gastar a vez no objetivo? Com o caminho até o líder aberto, o resto é no golpe. */
  function canPursue(goal) {
    return Boolean(liveGoal(goal)) && !(goal.id === 'lider' && goal.step >= goal.need);
  }

  /** Sobra fôlego para um golpe forte neste tempo? */
  function canHeavy(env) {
    const B = COMBAT_ROUND.breath;
    return Number(ensureState().combat.playerStamina) >= 12 + B.heavyExtra + lessonGain('folego', 'heavyExtra') + env.breath;
  }

  /** O elemento do inimigo, para quem já o leu: o que o fere mais, o que ele aguenta e o quanto o dele pega no capitão agora. */
  function elementSight(foeId, env) {
    const prof = defenderProfile(foeId);
    const id = prof ? prof.element : null;
    return Object.assign({ id, onMe: Math.round(foeElementMult(id, env) * 100) / 100 }, id ? elementMatchups(id) : { weakTo: [], resists: [] });
  }

  /**
   * O que o capitão já sabe do inimigo nesta luta. Sem observar, só o que qualquer um vê: o ânimo dele.
   * element: null enquanto não foi lido; depois {id: null quando ele não tem elemento, weakTo, resists, onMe}. here: o que o lugar e o tempo
   * fazem com cada elemento, que qualquer um vê.
   * @returns {{mood: string, style: string|null, next: string|null, weak: string|null, gain: string|null, call: number, helped: boolean, element: object|null, here: Object<string, number>}}
   */
  function foeSight(foeId, fight) {
    const W = COMBAT_ROUND.watch;
    const read = (fight && Number(fight.read)) || 0;
    const h = foeHabits(foeId);
    const nerve = fight && Number.isFinite(fight.nerve) ? fight.nerve : 100;
    const mood = nerve < COMBAT_ROUND.nerve.leaveBelow ? 'por um fio' : nerve < COMBAT_ROUND.nerve.callBelow ? 'abalado' : 'firme';
    const weak = read >= W.weak ? FOE_WEAK_POINTS[h.weak] : null;
    const env = fightMods(fight ? fight.ground : battleSetting(foeId).ground);
    return { mood, style: read >= W.pattern ? FOE_STYLES[h.style].label : null, next: read >= W.pattern || (fight && fight.intent === 'forte' && isChief(foeId)) ? fight.intent : null, weak: weak ? weak.label : null, gain: weak ? weak.gain : null, call: (fight && fight.call) || 0, helped: Boolean(fight && fight.helped), element: read >= W.pattern ? elementSight(foeId, env) : null, here: env.elements };
  }

  /** O mesmo golpe de novo ensina o inimigo; qualquer outra coisa faz ele esquecer um pouco. */
  function noteHabit(fight, key) {
    Object.keys(fight.habit).forEach(k => { if (k !== key) { fight.habit[k] -= 1; if (fight.habit[k] <= 0) delete fight.habit[k]; } });
    if (key) fight.habit[key] = Math.min(COMBAT_ROUND.habit.mult.length - 1, (fight.habit[key] || 0) + 1);
  }

  /** Quem age antes de quem nesta rodada (roundSpeed). Fala e postura de defesa valem desde o começo. */
  function roundOrder(fight, p, plans, foe, foeRank, intent, weak) {
    const S = COMBAT_ROUND.speed;
    const v = ensureState();
    const stance = p.act === 'falar' || p.act === 'guarda' || (p.act === 'tentar' && p.tryKind === 'esquiva') || (p.act === 'objetivo' && fight.goal.id === 'porta');
    const capAct = p.act === 'golpe' ? (p.powerTechniqueId ? 'tecnica' : p.heavy ? 'forte' : 'golpe') : p.act;
    const legs = getInjuryPenalty('Capitão', 'velocidade').multiplier;
    const turns = [{ kind: 'capitao', who: captainDisplayName(), act: capAct, first: stance, speed: roundSpeed({ base: getActorAxes('PLAYER').scores.HT, act: capAct, legs, breath: v.combat.playerStamina }) }];
    plans.forEach(plan => {
      const extra = (plan.part === 'frente' ? S.front : 0) + (S.temperament[crewTemperament(plan.m).id] || 0);
      turns.push({ kind: 'bando', who: plan.m.name, act: plan.act, plan, first: plan.act === 'cobrir', speed: roundSpeed({ base: S.byRank[plan.rank] || S.byRank.D, act: plan.act, legs: fight.hurt.includes(plan.m.id) ? 0.8 : 1, breath: Number.isFinite(Number(plan.m.stamina)) ? Number(plan.m.stamina) : 100, extra }) });
    });
    turns.push({ kind: 'inimigo', who: fighterName(fight.foeId), act: intent, first: false, speed: roundSpeed({ base: foe.scores.HT, act: intent, breath: fight.foeBreath, extra: (weak ? weak.speed || 0 : 0) + ((chiefMode(fight) || {}).speed || 0) }) });
    const rankOf = { capitao: 0, bando: 1, inimigo: 2 };
    return turns.sort((a, b) => Number(b.first) - Number(a.first) || b.speed - a.speed || rankOf[a.kind] - rankOf[b.kind]);
  }

  /** O que o inimigo prepara para a rodada que vem: a moral decide primeiro (foeNerve), depois o jeito de lutar dele. */
  function planFoe(fight, foeRank) {
    const N = COMBAT_ROUND.nerve;
    const side = defenderSide(fight.foeId).side;
    const hurt = 1 - hpPct(getActorVitals(fight.foeId)) / 100;
    fight.nerve = foeNerve({ side, rankOver: rankIndex(foeRank) - rankIndex(actorRankFromScores(getActorAxes('PLAYER').scores)), hurt, crew: standingCrew(fight).length, captainLow: hpPct(getActorVitals('PLAYER')) < COMBAT_ROUND.lowPct, helped: fight.helped, breaks: fight.breaks });
    // Chefe não corre, não chama ninguém e não larga a arma: ele muda de jeito (chiefPhase).
    if (!isChief(fight.foeId)) {
      // A Marinha recua, mas não entrega a arma.
      if (fight.nerve < N.leaveBelow) return side !== 'marinha' && hurt >= N.yieldHurt ? 'render' : 'fugir';
      if (fight.nerve < N.callBelow && hurt >= N.callHurt && side !== 'civil' && !isDuel(fight.foeId) && !(oneOnOne(fight.foeId) && keepsWord(fight.foeId, side)) && !fight.call && !fight.helped) return 'chamar';
    }
    const turns = (chiefMode(fight) || FOE_STYLES[foeHabits(fight.foeId).style]).turns;
    const act = turns[fight.beat % turns.length];
    fight.beat += 1;
    return act === 'forte' && fight.foeBreath < -COMBAT_ROUND.breath.foe.forte ? 'guarda' : act;
  }

  /**
   * A luta deixa marca: quem perdeu muita vida nela sai com uma dor de poucos dias. Uma marca só por vez, e nenhuma outra ferida é
   * tocada: a grave continua com o prazo e a gravidade que tinha (LOCK-51).
   */
  function leaveMark(fight, rnd) {
    const me = getActorVitals('PLAYER');
    const pct = fight.taken / Math.max(1, me.maxHp) * 100;
    const M = COMBAT_ROUND.marks.find(x => pct >= x.fromPct);
    if (!M) return null;
    const part = pickOne(Object.keys(M.labels), rnd);
    const weight = INJURY_RULES.penaltyBySeverity;
    const mine = (state.injuries || []).filter(i => i && i.target === 'Capitão');
    const old = mine.find(i => i.cause === 'COMBAT_MARK');
    if (old && weight[old.severity] > weight[M.severity]) return null;
    // Quem já tem coisa pior no mesmo lugar não sente a marca nova.
    if (mine.some(i => i !== old && i.part === part && weight[i.severity] >= weight[M.severity])) return null;
    if (old) state.injuries = state.injuries.filter(i => i !== old);
    const w = addInjury('Capitão', M.labels[part], { part, severity: M.severity, cause: 'COMBAT_MARK' });
    return { label: w.label, part: w.part, severity: w.severity, days: w.daysRemaining };
  }

  /** O objetivo se fecha: o que ele rende, uma vez só. */
  function winGoal(goal, foeId, foeRank, day) {
    goal.done = true;
    const out = { id: goal.id, won: true, who: goal.who, berries: 0 };
    if (goal.id === 'carga') {
      out.berries = getScaledPrice(BATTLE_GOALS.carga.prizeByRank[foeRank] || BATTLE_GOALS.carga.prizeByRank.E);
      state.meta.berries = (Number(state.meta.berries) || 0) + out.berries;
      safeLedger('CARGA', 'Carga tomada de ' + fighterName(foeId) + ': +' + formatBerries(out.berries) + '.');
    }
    if (goal.id === 'salvar') {
      logSocialEvent({ kind: 'favor', actorId: goal.who.id, weight: 14, witnessed: true, note: 'Tirado do meio de uma briga por ' + captainDisplayName() + '.' });
      const rec = findKnownNpc(goal.who.id);
      if (rec) npcHistory(rec, day, captainDisplayName() + ' tirou ' + rec.name + ' do meio de uma briga.');
    }
    return out;
  }

  /** O objetivo se perde. Quem esperava ajuda se machuca, e lembra. */
  function loseGoal(goal, day) {
    goal.lost = true;
    if (goal.id === 'salvar') {
      const rec = findKnownNpc(goal.who.id);
      addInjury(goal.who.name, 'Pancada de briga alheia', { part: 'costelas', severity: 'moderada', cause: 'COMBAT_BYSTANDER' });
      logSocialEvent({ kind: 'divida', actorId: goal.who.id, weight: -6, witnessed: true, note: 'Machucado numa briga de ' + captainDisplayName() + '.' });
      if (rec) npcHistory(rec, day, 'Saiu machucado de uma briga de ' + captainDisplayName() + '.');
    }
    return { id: goal.id, won: false, who: goal.who, berries: 0 };
  }

  /**
   * Uma rodada de luta. O jogador escolhe só pelo capitão; o bando e o inimigo decidem com a luta como ela
   * está no começo da rodada, e o motor resolve as vezes pela velocidade de cada um (roundOrder), numa transação. Quem cai antes de
   * agir não age; guarda aberta tira a vez do inimigo. Nada do que o capitão tenta é sorteado: a semente só decide pelos outros.
   * @param {object} input defenderId e act: 'golpe' (padrão, com os campos de resolveTurn e `heavy`), 'tentar' {tryKind,
   *   strike, prop}, 'guarda', 'observar', 'objetivo', 'falar' {talk, order}, 'item' {instId}, 'fugir' ou 'parado'
   * @returns {{ok: boolean, act: string, result: object|null, reply: object|null, fallen: object|null, crew: object[], crewState: object[],
   *   wounded: object|null, talk: object|null, attempt: object|null, item: object|null, flight: object|null, finisher: string|null,
   *   loot: object|null, foe: object, foeLost: number, ended: string|null, order: object[], foeTurn: string, broke: object, goal: object|null,
   *   goalEnd: object|null, mark: object|null, element: object|null, foeElement: object|null, msg?: string}}
   *   element: o do golpe do capitão {id, edge, place}; foeElement: o do golpe que entrou nele {id, mult}
   *   ended: vitoria, rendicao, acordo, fuga_inimigo, objetivo, derrota, recuo. foeTurn: o que o inimigo fez da vez ('aberto' = perdeu a vez,
   *   'nenhuma' = a luta acabou antes)
   */
  function exchange(input) {
    const p = Object.assign({ act: 'golpe' }, input, { attackerId: 'PLAYER', crewActs: true });
    const foeId = String(p.defenderId || 'NPC-004').toUpperCase();
    const blocked = playerGate(p.act === 'fugir' ? 'combat_retreat' : 'combat_turn');
    if (blocked) return blocked;
    if (p.act === 'falar' && p.talk === 'negociar') {
      const c = roundChoices(foeId);
      if (c.boss) return { ok: false, msg: 'Quem manda no cais tem o próprio preço.' };
      if (!c.canPay) return { ok: false, msg: fighterName(foeId) + ' quer ' + formatBerries(c.price) + ', e a bolsa tem ' + formatBerries(state.meta.berries) + '.' };
    }
    if (p.act === 'tentar' && !COMBAT_ROUND.tryOut.kinds[p.tryKind]) return { ok: false, msg: 'Tentativa desconhecida: ' + p.tryKind };
    const set = battleSetting(foeId);
    if (p.act === 'objetivo' && !liveGoal(set.goal)) return { ok: false, msg: 'Esta luta não tem outro jeito de ser vencida.' };
    if (p.act === 'objetivo' && !canPursue(set.goal)) return { ok: false, msg: 'O caminho já está aberto. Agora é com ' + fighterName(foeId) + '.' };
    if (p.act === 'salvar' && !(fightWith(foeId) || {}).dying) return { ok: false, msg: 'Ninguém do bando corre esse risco agora.' };
    const prop = p.act === 'tentar' && p.prop ? BATTLE_GROUNDS[set.ground].props.find(x => x.id === p.prop) : null;
    if (p.act === 'tentar' && p.prop && (!prop || ((fightWith(foeId) || {}).used || []).includes(p.prop))) return { ok: false, msg: 'Isso não está mais ao alcance do capitão.' };
    if (p.act === 'falar' && p.talk === 'canhoes' && (!onOwnDeck() || oneOnOne(foeId) || !SEA_AIMS[p.aim])) return { ok: false, msg: 'Não há canhão para comandar aqui.' };
    if (p.act === 'falar' && p.talk === 'duelo' && duelAsk(foeId).why) return { ok: false, msg: duelAsk(foeId).why };
    return runTx('Rodada de luta', ['UVP_COMBAT_RESOLVER', 'UVP_CREW_ENGINE'], (tx) => {
      const R = COMBAT_ROUND;
      const v = ensureState();
      getActorVitals('PLAYER');
      const foeBefore = getActorVitals(foeId).hp;
      // Duelo é até alguém cair, não até alguém morrer.
      if (oneOnOne(foeId)) p.lethal = false;
      const foe = getActorAxes(foeId);
      const foeRank = actorRankFromScores(foe.scores);
      const fight = openFight(foeId);
      const vitals = v.combat.actorVitals;
      const day = v.worldSim.day;
      const rnd = npcRng('rodada|' + livingSeed() + '|' + foeId + '|' + day + '|' + fight.scene + '|' + fight.round + '|' + v.combat.turnCount);
      const skies = skiesNow();
      const env = fightMods(fight.ground, skies);
      const spent = wantsAboard().length ? PROVISION_RULES.strike : 1;
      const weak = fight.read >= R.watch.weak ? FOE_WEAK_POINTS[foeHabits(foeId).weak] : null;
      const goal = liveGoal(fight.goal);
      const fleeing = p.act === 'fugir';
      // Quem vê o capitão dar as costas larga o que ia fazer e bate.
      const intent = fleeing ? 'golpe' : fight.intent;
      const wasOpen = fight.open;
      fight.open = false;
      const out = { ok: true, act: p.act, result: null, reply: null, fallen: null, crew: [], wounded: null, talk: null, attempt: null, item: null, flight: null, finisher: null, loot: null, ended: null,
        order: [], foeTurn: 'nenhuma', broke: { captain: false, foe: false }, heavy: false, outOfBreath: false, habit: null, watched: null, goalStep: false, goalEnd: null, mark: null, helpCame: false, wasOpen, element: null, foeElement: null };
      if (p.act === 'golpe' && p.heavy) { out.heavy = canHeavy(env); out.outOfBreath = !out.heavy; p.heavy = out.heavy; }
      // Só o golpe aproveita a guarda aberta; qualquer outra coisa gasta a brecha, e o inimigo não bate nela.
      let foeOpen = p.act !== 'golpe' && Boolean(v.combat.opening && v.combat.opening.targetId === foeId);
      if (p.act !== 'golpe') v.combat.opening = null;
      let foeActed = false;
      let nextOpening = null;
      let replyMult = p.act === 'observar' ? R.foeTurn.watchedMult : 1;
      const holdsDoor = p.act === 'objetivo' && goal.id === 'porta';
      const guarding = p.act === 'guarda' || holdsDoor;
      // Quem se planta na frente chama o golpe para si.
      let onlyCaptain = fleeing || guarding;

      // O que a rodada tem para contar além dos golpes: a cena lê isto junto com o que mudou no bando.
      const told = [];
      const street = streetDuel(foeId);
      const chief = isChief(foeId);
      const mode = (chief && chiefMode(fight)) || { hit: 1, taken: 1 };
      const big = chief && intent === 'forte';
      // Golpe forte contra golpe forte: os dois se encontram no meio, e o choque decide quanto cada um vale.
      const clash = big && p.act === 'golpe' && (p.heavy || p.powerTechniqueId) ? chiefClash(fight, foeId) : null;
      const K = clash ? CHIEF_RULES.clash[clash.how] : { mine: 1, foe: 1 };
      if (big || mode.onlyCaptain) onlyCaptain = true;
      if (clash) {
        fight.clashed = true;
        if (clash.how === 'draw') { fight.foeBreath = clamp(fight.foeBreath + CHIEF_RULES.clash.breath, 0, 100); v.combat.playerStamina = clamp(v.combat.playerStamina + CHIEF_RULES.clash.breath, 0, 100); }
        if (clash.how === 'win') nextOpening = R.guard.openMult;
        told.push(chiefTold(CHIEF_LINES.clash[clash.how], foeId, `Choque de golpes: ${clash.mine} contra ${clash.his}. ${{ win: captainDisplayName() + ' passou por cima.', draw: 'Ninguém passou.', lose: fighterName(foeId) + ' passou por cima.' }[clash.how]}`));
      }
      // Chamar o bando ou correr no meio de um duelo quebra a palavra na hora, na frente de todo mundo.
      if (street && !street.broken && (fleeing || (p.act === 'falar' && p.talk === 'ordem'))) {
        street.broken = 'capitao';
        told.push(duelTold('broke', foeId, 'Duelo quebrado pelo capitão.'));
      }

      // O capitão fala antes de todos decidirem: a ordem vale já nesta rodada.
      if (p.act === 'falar' && p.talk === 'duelo') askDuel(fight, foeId, told);
      else if (p.act === 'falar' && p.talk === 'canhoes') fight.sea.aim = p.aim;
      else if (p.act === 'falar') {
        out.talk = p.talk === 'ordem' ? giveOrder(fight, p.order, rnd) : talkInFight(fight, p.talk, foeRank, env);
        if (out.talk.ok && p.talk === 'provocar') { onlyCaptain = true; replyMult = R.talk.provocar.replyMult; nextOpening = R.talk.provocar.opening; }
        if (out.talk.ok && p.talk === 'render') out.ended = 'rendicao';
        if (out.talk.ok && p.talk === 'negociar') out.ended = 'acordo';
      }
      const plans = out.ended ? [] : planCrew(fight, foeRank, fleeing, rnd);
      const turns = roundOrder(fight, p, plans, foe, foeRank, intent, weak);
      const duo = pairUp(fight, plans, rnd);
      const crewCtx = { foeRank, room: Math.max(1, Math.round(vitals[foeId].maxHp * R.crew.capPct / 100)), mult: 1, spent, foeElement: (defenderProfile(foeId) || {}).element || null, elements: env.elements, foeItems: ruleItems(foeId), foeBody: (defenderProfile(foeId) || {}).body || null };

      /** A guarda do inimigo cede com o golpe que ela segura; no zero, ele fica aberto. */
      const hitFoeGuard = (kind) => {
        if (intent !== 'guarda' || out.broke.foe || out.ended) return;
        fight.foeGuard -= R.guard.onFoe[kind];
        if (fight.foeGuard > 0) return;
        fight.foeGuard = R.guard.full;
        fight.breaks += 1;
        out.broke.foe = true;
        nextOpening = R.guard.openMult;
        if (!foeActed) foeOpen = true;
      };
      const wall = () => (goal && goal.id === 'lider' && goal.step < goal.need ? BATTLE_GOALS.lider.wallMult : 1);
      const shut = () => (intent === 'guarda' && !out.broke.foe ? R.guard.foeBlockMult : 1);
      /** Com o caminho aberto, a gente do líder larga tudo antes de ele cair de vez. */
      const leaderDown = () => goal && goal.id === 'lider' && goal.step >= goal.need && vitals[foeId].hp > 0 && hpPct(vitals[foeId]) <= BATTLE_GOALS.lider.leaderPct;

      const captainTurn = () => {
        if (p.act === 'tentar') {
          const T = R.tryOut;
          const K = T.kinds[p.tryKind];
          const key = 'tentar:' + p.tryKind;
          const place = env[p.tryKind] + (prop ? T.propBonus : 0) + (weak && weak[p.tryKind] ? weak[p.tryKind] : 0);
          const force = tryForce(p.tryKind, getActorAxes('PLAYER').scores, foe.scores, v.combat.playerFatigue, fight.habit[key] || 0, place);
          const ok = force >= R.needs;
          noteHabit(fight, key);
          v.combat.playerFatigue = clamp(v.combat.playerFatigue + T.fatigue, 0, 100);
          out.attempt = { kind: p.tryKind, ok, force, strike: Boolean(p.strike), prop: prop ? prop.id : null, effect: prop && ok ? prop.effect : null, damage: 0 };
          replyMult = ok ? K.replyMult || 1 : K.failMult || T.failMult;
          if (prop) fight.used.push(prop.id);
          if (ok && prop && prop.effect === 'fere') {
            const hurt = Math.min(vitals[foeId].hp - 1, Math.max(1, Math.round(vitals[foeId].maxHp * prop.hurtPct / 100)));
            vitals[foeId].hp -= hurt;
            out.attempt.damage = hurt;
          }
          if (ok && prop && prop.effect === 'cobre') replyMult = T.kinds.esquiva.replyMult;
          else if (ok && p.tryKind !== 'esquiva') foeOpen = true;
          if (ok && (!prop || prop.effect === 'abre') && (!p.strike || foeActed)) nextOpening = K.opening;
        } else if (p.act === 'item') {
          out.item = useConsumable(p.instId);
          if (!out.item.ok) return out.item;
        } else if (p.act === 'observar') {
          const mine = getActorAxes('PLAYER').scores;
          fight.read += (R.watch.base + lessonGain('leitura', 'watch') + (mine.EI >= foe.scores.EI ? R.watch.sharp : 0)) * (env.slowWatch ? 0.5 : 1);
          out.watched = { slow: env.slowWatch };
        } else if (p.act === 'salvar') {
          out.saved = { name: fight.dying.name, by: 'capitao' };
        } else if (p.act === 'objetivo' && !holdsDoor) {
          goal.step += 1;
          out.goalStep = true;
          if (goal.id !== 'lider' && goal.step >= goal.need) out.ended = 'objetivo';
        }
        if (p.act !== 'golpe' && !(out.attempt && out.attempt.ok && p.strike)) { if (p.act !== 'tentar') noteHabit(fight, null); return null; }
        const B = R.breath;
        const key = p.powerTechniqueId ? 'tecnica:' + p.powerTechniqueId : p.heavy ? 'forte' : 'golpe';
        const seen = fight.habit[key] || 0;
        if (p.act === 'golpe') noteHabit(fight, key);
        out.habit = { key, seen, mult: habitMult(seen) };
        const short = breathMult(v.combat.playerStamina);
        out.shortBreath = short < 1;
        const strikeMult = (p.heavy ? B.heavyMult : 1) * short * out.habit.mult * env.mine * spent * (weak ? R.watch.weakMult : 1) * shut() * wall() * K.mine * mode.taken * (1 + CHIEF_RULES.train.strike * chiefPrep(foeId).train);
        const hit = resolveTurn(Object.assign({}, p, { defenderId: foeId, surprise: Boolean(p.surprise || out.attempt), strikeMult, elementMult: env.elements[techElement(p.powerTechniqueId)] || 1, extraBreath: (p.heavy ? B.heavyExtra + lessonGain('folego', 'heavyExtra') : 0) + env.breath, extraFatigue: p.heavy ? B.heavyFatigue : 0 }));
        if (!hit || !hit.ok) return hit || { ok: false, msg: 'O golpe não saiu.' };
        out.result = hit.result;
        out.element = elementNote(p.powerTechniqueId, foeId, env, hit.result);
        out.loot = hit.result.gear.loot;
        specialTold(fight, hit.result, told);
        if (hit.result.openedGuard) { if (foeActed) nextOpening = v.combat.opening.mult; else foeOpen = true; }
        if (hit.result.defenderDefeated) out.ended = 'vitoria';
        else if (hit.result.totalDamage > 0) hitFoeGuard(p.powerTechniqueId ? 'tecnica' : p.heavy ? 'forte' : 'golpe');
        return null;
      };

      const crewTurn = (plan) => {
        // Quem o inimigo derrubou antes não chega a agir.
        if (fight.out[plan.m.id]) return;
        const mate = duo && (duo.a === plan ? duo.b : duo.b === plan ? duo.a : null);
        const first = mate ? out.crew.find(x => x.memberId === mate.m.id && x.damage) : null;
        crewCtx.mult = env.crew * spent * shut() * wall() * mode.taken * (first ? R.crew.pair.mult : 1);
        const rec = crewActs(fight, plan, crewCtx, rnd);
        out.crew.push(rec);
        if (!rec.damage) return;
        if (first) {
          rec.duo = mate.m.name;
          told.push({ lines: CREW_DUO_LINES.map(x => x.replace('{a}', mate.m.name).replace('{b}', plan.m.name).replace('{foe}', fighterName(foeId))), note: 'Ataque em dupla: ' + mate.m.name + ' e ' + plan.m.name + '.' });
        }
        if (vitals[foeId].hp > 0) { hitFoeGuard('bando'); return; }
        // Quem do bando derruba o inimigo leva o nome no jornal.
        out.ended = 'vitoria';
        out.finisher = plan.m.name;
        markFallen(foeId, plan.m.id, { lethal: false });
        out.loot = crewWins(foeId, foeRank, { memberId: plan.m.id }, tx).loot;
      };

      const foeTurn = () => {
        foeActed = true;
        if (foeOpen) { out.foeTurn = 'aberto'; return; }
        out.foeTurn = intent;
        const tired = breathMult(fight.foeBreath);
        fight.foeBreath = clamp(fight.foeBreath + (R.breath.foe[intent] || 0), 0, 100);
        if (intent === 'fugir') { out.ended = 'fuga_inimigo'; return; }
        if (intent === 'render') { out.ended = 'rendicao'; return; }
        if (intent === 'chamar') {
          fight.call = R.nerve.callRounds;
          if (street && !street.broken) { street.broken = 'inimigo'; told.push(duelTold('betrayed', foeId, 'Duelo quebrado por ' + fighterName(foeId) + '. O bando já pode entrar.')); }
          return;
        }
        // Alguém que tinha ficado de fora entra na frente, sem ninguém mandar.
        const brave = fleeing ? null : chiefStepIn(fight, foeId, rnd);
        if (brave) {
          fight.stepIn = brave.id;
          if (fight.team) fight.team.push(brave.id);
          if (street && !street.broken) { street.broken = 'capitao'; told.push(duelTold('broke', foeId, 'Duelo quebrado: ' + brave.name + ' entrou na luta por conta própria.')); }
          fight.fought[brave.id] = (fight.fought[brave.id] || 0) + 1;
          out.wounded = woundMember(fight, brave, foeRank, rnd);
          touchCrewRelation(captainDisplayName(), brave.name, { affinity: 1, tension: 0, note: 'Entrou na frente de um golpe pelo capitão.' });
          told.push(chiefTold(CHIEF_LINES.stepIn, foeId, brave.name + ' entrou na luta por conta própria e levou o golpe no lugar do capitão.', brave.name));
          return;
        }
        let block = 1;
        if (clash && clash.how === 'lose') { fight.guard += K.guard; if (fight.guard <= 0) out.broke.captain = true; }
        if (guarding) {
          fight.guard -= R.guard.onCaptain[intent] * (lessonGain('guarda', 'guardCost') || 1);
          out.broke.captain = fight.guard <= 0;
          block = out.broke.captain || wasOpen ? R.guard.brokenMult : R.guard.blockMult;
        }
        const foeEl = (defenderProfile(foeId) || {}).element || null;
        const mult = Math.min(R.foeTurn.maxMult, (big ? CHIEF_RULES.tell : R.foeTurn[intent]) * mode.hit * K.foe * foeElementMult(foeEl, env) * tired * (fight.helped ? R.foeTurn.helpedMult : 1) * env.foe * (weak && weak.hit ? weak.hit : 1) * (wasOpen ? R.guard.openMult : 1) * replyMult * (fleeing ? env.flee : 1)) * block;
        const ans = foeAnswers(fight, plans.filter(x => !fight.out[x.m.id]), out.crew, foeRank, { onlyCaptain, retreating: fleeing, mult }, rnd);
        out.reply = ans.reply;
        out.wounded = ans.wounded;
        if (out.reply) fight.taken += Number(out.reply.totalDamage) || 0;
        specialTold(fight, out.reply, told);
        if (out.reply && foeEl) out.foeElement = { id: foeEl, mult: foeElementMult(foeEl, env) };
        // O golpe que quebraria a guarda foi para outra pessoa: a guarda aguenta.
        if (out.broke.captain) { fight.guard = R.guard.afterBreak; fight.open = true; }
        if (out.reply && out.reply.defenderDefeated && !holdOn(fight, foeId, out.reply, told)) { out.ended = 'derrota'; out.fallen = captainFalls(foeId, tx); }
      };

      for (const t of turns) {
        if (out.ended) break;
        if (t.kind === 'capitao') { const bad = captainTurn(); if (bad) return bad; } else if (t.kind === 'bando') crewTurn(t.plan); else foeTurn();
        t.acted = true;
        if (!out.ended && leaderDown()) out.ended = 'objetivo';
      }
      out.clash = clash;
      out.order = turns.map(t => ({ who: t.who, kind: t.kind, act: t.act, speed: t.speed, first: t.first, acted: Boolean(t.acted) }));

      // Com os dois navios lado a lado, os canhões também têm a vez deles.
      if (fight.sea && !out.ended && !oneOnOne(foeId)) out.ended = seaExchange(fight, foeRank, fleeing, rnd, told, tx);
      // Fim da rodada: fôlego, guarda, objetivo, reforço e o que o inimigo prepara.
      v.combat.playerStamina = clamp(v.combat.playerStamina + (R.breath.act[p.act] || 0), 0, 100);
      if (fleeing && !out.ended) { out.ended = 'recuo'; out.flight = payFlight(foeId, tx, rnd); }
      if (!out.ended) {
        if (!guarding && !out.broke.captain) fight.guard = clamp(fight.guard + R.guard.recover, 0, R.guard.full);
        if (intent !== 'guarda') fight.foeGuard = clamp(fight.foeGuard + R.guard.recover, 0, R.guard.full);
        fight.foeBreath = clamp(fight.foeBreath + R.breath.foePerRound, 0, 100);
        if (goal && goal.id === 'porta' && guarding && !out.broke.captain) {
          goal.step += 1;
          out.goalStep = true;
          if (goal.step >= goal.need) out.ended = 'objetivo';
        }
        if (fight.call && out.foeTurn !== 'chamar') {
          fight.call -= 1;
          if (!fight.call) { fight.helped = true; out.helpCame = true; }
        }
      }
      if (!out.ended) {
        if (goal && goal.limit && fight.round >= goal.limit) out.goalEnd = loseGoal(goal, day);
        if (chief) chiefPhase(fight, foeId, told);
        fight.intent = planFoe(fight, foeRank);
        if (chief && fight.intent === 'forte') told.push(chiefTold(CHIEF_LINES.tell, foeId, `Golpe forte de ${fighterName(foeId)} a caminho: dá para defender, sair da frente ou bater forte junto.`));
        if (nextOpening) v.combat.opening = { targetId: foeId, mult: nextOpening };
      }
      if (['rendicao', 'fuga_inimigo', 'acordo', 'objetivo'].includes(out.ended)) {
        leavesStreet(foeId);
        if (out.ended === 'rendicao' || (out.ended === 'objetivo' && goal.id === 'lider')) out.loot = crewWins(foeId, foeRank, { yielded: true }, tx).loot;
        if (out.ended === 'fuga_inimigo') crewWins(foeId, foeRank, { yielded: true, noLoot: true }, tx);
        const rec = findKnownNpc(foeId);
        const cap = captainDisplayName();
        if (rec) npcHistory(rec, day, { acordo: 'Recebeu de ' + cap + ' para largar a briga.', rendicao: 'Largou a arma diante de ' + cap + '.', fuga_inimigo: 'Fugiu de uma briga com ' + cap + '.', objetivo: 'Perdeu para ' + cap + ' o que tinha ido buscar.' }[out.ended]);
      }
      // Quem ficou de pé com a rua livre também cumpriu o que tinha ido fazer.
      if (goal && out.ended) out.goalEnd = ['derrota', 'recuo'].includes(out.ended) ? loseGoal(goal, day) : winGoal(goal, foeId, foeRank, day);
      if (out.ended && out.ended !== 'derrota') out.mark = leaveMark(fight, rnd);
      stepDying(fight, out, tx);
      if (out.ended && chief) settleChief(fight, foeId, out.ended, told, tx);
      out.growth = told.concat(out.ended ? crewAfterFight(fight, out, foeId, foeRank, tx) : []);
      if (out.ended) witnessTalk(fight, foeId, out, out.growth, tx);
      const clean = out.ended && oneOnOne(foeId);
      if (out.ended) out.accounts = settleFight(foeId, out.ended, foeRank, tx);
      if (out.ended) afterTheFall(fight, foeId, foeRank, out);
      if (out.ended && !clean) settleRival(fight, foeId, out.ended);
      if (out.ended && streetDuel(foeId)) out.growth.push(settleStreetDuel(foeId, out.ended, tx));
      if (out.ended) out.port = portAfterFight(foeId, out.ended, foeRank, out.fallen, tx);

      out.foe = getActorVitals(foeId);
      out.foeLost = Math.max(0, foeBefore - out.foe.hp);
      out.opened = Boolean(!out.ended && v.combat.opening);
      out.crewState = crewInFight(fight, out.crew);
      out.ground = fight.ground;
      out.skies = skies;
      out.goal = fight.goal ? Object.assign({}, fight.goal) : null;
      out.breath = v.combat.playerStamina;
      out.guard = fight.guard;
      out.captainOpen = fight.open;
      out.sight = foeSight(foeId, fight);
      out.round = fight.round;
      out.hurtCrew = fight.hurt.map(id => (state.crew.find(m => m.id === id) || {}).name).filter(Boolean);
      if (out.ended) { v.combat.fight = null; v.combat.opening = null; }
      if (tx) tx.queueEvent('COMBAT_ROUND_RESOLVED', { foeId, act: p.act, round: fight.round, ended: out.ended }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      return out;
    });
  }

  // --- Duelo de rua: um contra um, aceito ou recusado (STREET_DUEL) ---

  /** O duelo combinado com esta pessoa, honrado ou já quebrado. null = briga comum. */
  function streetDuel(foeId) {
    const d = ensureState().combat.duelo;
    return d && d.npcId === String(foeId || '').toUpperCase() && livingDay() - d.day <= DUEL_RULES.openDays ? d : null;
  }
  /** Só os dois, com a regra ainda de pé: o do bando rival ou o de rua. */
  function oneOnOne(foeId) { const d = streetDuel(foeId); return isDuel(foeId) || Boolean(d && !d.broken); }
  /** Esta pessoa segura a palavra mesmo perdendo? É do jeito dela: a resposta é sempre a mesma. */
  function keepsWord(foeId, side) { return npcRng('palavra|' + livingSeed() + '|' + String(foeId).toUpperCase())() * 100 >= (STREET_DUEL.betrayPct[side] || STREET_DUEL.betrayPct.outro); }

  function duelLines(key, foeId) { return STREET_DUEL[key].map(x => x.split('{foe}').join(fighterName(foeId)).split('{cap}').join(captainDisplayName())); }
  function duelTold(key, foeId, note) { return { lines: duelLines(key, foeId), note }; }

  /**
   * O convite para resolver só entre os dois, no meio da luta. Sem sorteio: quem está inteiro e em menor número aceita.
   * @returns {{force: number, ok: boolean, why: string}} why = por que não dá para pedir agora
   */
  function duelAsk(foeId) {
    const A = STREET_DUEL.ask;
    const id = String(foeId || '').toUpperCase();
    const fight = fightWith(id);
    const side = defenderSide(id).side;
    const standing = standingCrew(fight).length;
    const gap = rankIndex(actorRankFromScores(getActorAxes(id).scores)) - rankIndex(captainRankNow());
    const force = Math.max(0, Math.min(100, Math.round((A.bySide[side] || 0) + A.perRank * gap + A.perHurt * (1 - hpPct(getActorVitals(id)) / 100) + Math.min(A.maxCrew, A.perMember * standing))));
    const why = !fight ? 'A luta ainda nem começou.' : challengeWith(id) || streetDuel(id) ? 'Isso já foi combinado uma vez.' : isPortBoss(id) || isPursuer(id) ? 'Quem veio fazer serviço não aceita conversa de honra.'
      : liveGoal(fight.goal) || fight.helped || fight.call ? 'Tem gente demais nesta briga para isso.' : (fight.said || {}).duelo ? fighterName(id) + ' já respondeu.' : !standing ? 'Já são só os dois.' : '';
    return { force, ok: force >= COMBAT_ROUND.needs, why };
  }

  function askDuel(fight, foeId, told) {
    const { ok, force } = duelAsk(foeId);
    fight.said.duelo = 1;
    if (ok) ensureState().combat.duelo = { npcId: fight.foeId, day: livingDay(), by: 'capitao', broken: null };
    told.push(duelTold(ok ? 'askYes' : 'askNo', foeId, (ok ? 'Duelo aceito: só os dois, até alguém cair.' : 'Duelo recusado') + (ok ? '' : ': força ' + force + ' de ' + COMBAT_ROUND.needs + ' pedidos.')));
  }

  /** Quem está nesta ilha e chama o capitão para um duelo hoje. Sai da semente, da ilha e do dia. Só leitura. */
  function challengerHere() {
    const R = STREET_DUEL;
    const v = ensureState();
    if (!inPort() || !arcOneOver() || !quietDays() || hpPct(getActorVitals('PLAYER')) < R.minHpPct) return null;
    const key = state.islandCode + '|' + Math.floor(livingDay() / R.everyDays);
    if (v.combat.dueloKey === key) return null;
    const rnd = npcRng('desafio|' + livingSeed() + '|' + key);
    if (rnd() * 100 >= R.pct) return null;
    const mine = rankIndex(captainRankNow());
    const near = (state.npcs || []).filter(n => n && n.islandCode === state.islandCode && n.kind === 'combatente' && n.status !== 'rumor' && Number(n.relationScore) < 0 && defenderSide(n.id).side !== 'civil'
      && Math.abs(rankIndex(actorRankFromScores(getActorAxes(n.id).scores)) - mine) <= R.rankGap && !isPursuer(n.id) && canFace(n.id));
    const npc = pickOne(near, rnd);
    return npc ? { npc, key, sign: duelLines('signs', npc.id)[npcHash32(key) % R.signs.length] } : null;
  }

  /** A resposta do capitão ao desafio: 'aceitar' põe os dois frente a frente; 'recusar' também tem preço. */
  function answerDuel(choice) {
    const c = challengerHere();
    if (!c) return { ok: false, msg: 'Ninguém espera o capitão para um duelo.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Duelo: ' + choice, ['UVP_COMBAT_RESOLVER', 'UVP_CREW_ENGINE'], (tx) => {
      const C = ensureState().combat;
      C.dueloKey = c.key;
      if (choice !== 'aceitar') {
        const r = duelOutcome('recusou', c.npc.id, tx);
        return { ok: true, hours: 1, lines: duelLines('no', c.npc.id), note: r.note };
      }
      C.duelo = { npcId: String(c.npc.id).toUpperCase(), day: livingDay(), by: 'inimigo', broken: null };
      const vit = getActorVitals(c.npc.id);
      return { ok: true, npc: c.npc, vitals: { hp: vit.hp, maxHp: vit.maxHp }, hours: 1, lines: duelLines('yes', c.npc.id), note: 'Duelo com ' + c.npc.name + ', rank ' + c.npc.rank + ': só os dois, até alguém cair. Chamar o bando ou correr quebra a palavra.' };
    });
  }

  /** O que cada fim de duelo muda na fama, na ilha, em quem lutou e no bando. Dentro de transação. */
  function duelOutcome(how, foeId, tx) {
    const S = STREET_DUEL.settle[how];
    const cap = captainDisplayName();
    const name = fighterName(foeId);
    const said = { ganhou: cap + ' venceu ' + name + ' num duelo limpo.', perdeu: cap + ' perdeu um duelo limpo para ' + name + '.', quebrou: cap + ' quebrou a palavra num duelo com ' + name + '.', traido: name + ' quebrou a palavra num duelo com ' + cap + '.', recusou: cap + ' recusou o duelo de ' + name + '.' }[how];
    ['honor', 'fame', 'infamy'].forEach(k => { if (S[k]) moveAxis(k, S[k]); });
    if (S.standing && !ensureState().voyage.active) noteIslandStanding(state.islandCode, S.standing, said, 'duelo');
    const rec = findKnownNpc(foeId);
    if (S.relation) adjustNpcRelation(foeId, S.relation, said);
    if (rec) npcHistory(rec, livingDay(), said);
    const felt = crewFeels(S.likes, said);
    safeLedger('DUELO', said);
    recordCauseSafe('STREET_DUEL', said, livingDay(), ['PLAYER', String(foeId)], ['UVP_COMBAT_RESOLVER']);
    if (tx) tx.queueEvent('STREET_DUEL_SETTLED', { npcId: String(foeId), how, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    return { how, note: said + (felt ? ' ' + felt : '') };
  }

  function settleStreetDuel(foeId, ended, tx) {
    const d = streetDuel(foeId);
    ensureState().combat.duelo = null;
    const how = d.broken === 'capitao' || ended === 'acordo' ? 'quebrou' : d.broken ? 'traido' : CREW_FIGHT_WON.includes(ended) ? 'ganhou' : 'perdeu';
    const lines = { ganhou: ['A roda se desfaz devagar. Vai ter gente contando isso direito, para variar.', 'Alguém começa a bater palma e para, sem saber se pode.'], perdeu: ['Ninguém encosta em {cap} no chão. Era esse o trato.', '{foe} estende a mão. Trato é trato, até para quem perdeu.'],
      quebrou: ['Quem assistia vai embora sem olhar para {cap}. A palavra ficou no chão, junto com o sangue.', 'O bando não comenta. Isso é pior do que se comentasse.'], traido: ['Todo mundo viu quem chamou gente primeiro, e não foi {cap}.', 'Quem estava na roda balança a cabeça para {foe}, não para {cap}.'] }[how];
    return { lines: lines.map(x => x.split('{foe}').join(fighterName(foeId)).split('{cap}').join(captainDisplayName())), note: duelOutcome(how, foeId, tx).note };
  }

  /**
   * O que o bando acha de uma decisão do capitão, pelo temperamento de cada um: positivo aproxima, negativo pesa. Dentro de transação.
   * @param {Object<string, number>} likes temperamento → gosto @returns {string} quem mais sentiu, para a nota ('' = ninguém)
   */
  function crewFeels(likes, note) {
    const felt = arcsFreeCrew().map(m => ({ m, n: Number(likes[crewTemperament(m).id]) || 0 })).filter(x => x.n);
    felt.forEach(({ m, n }) => touchCrewRelation(captainDisplayName(), m.name, { affinity: n > 0 ? 1 : 0, tension: -n, note }));
    const names = (sign) => felt.filter(x => x.n * sign > 0).map(x => x.m.name).join(', ');
    return [names(1) ? 'Aprovou: ' + names(1) + '.' : '', names(-1) ? 'Não gostou: ' + names(-1) + '.' : ''].filter(Boolean).join(' ');
  }

  // --- Duelo contra chefão (CHIEF_RULES, ADR 0028) ---

  /** O chefe de quem o capitão já ouviu falar, com a ficha dele. null = nenhum. Só leitura. */
  function chiefNow() {
    const c = ensureState().combat.chefe;
    const npc = c && c.heard ? findKnownNpc(c.npcId) : null;
    return npc && !npcIsDead(npc.id) ? Object.assign({ npc }, c) : null;
  }
  function chiefIs(foeId) { const c = ensureState().combat.chefe; return Boolean(c && c.npcId && c.npcId === String(foeId || '').toUpperCase()); }
  /** Quem luta como chefe: o que chegou ao mar, o dono de assento desafiado e quem manda no cais do arco 1. */
  function isChief(foeId) { const d = challengeWith(foeId); return chiefIs(foeId) || Boolean(d && d.kind === 'assento') || isPortBoss(foeId) || Boolean((((ensureState().combat.rivais || {})[String(foeId || '').toUpperCase()] || {}).here) && /^CHEFE-/i.test(foeId)); }
  /** O preparo que vale contra esta pessoa. */
  function chiefPrep(foeId) { const c = chiefIs(foeId) ? ensureState().combat.chefe : {}; return { train: Number(c.train) || 0, info: Number(c.info) || 0 }; }
  /** O que o capitão já aprendeu com um chefe (0 quando ainda não). */
  function lessonGain(kind, field) { const got = ensureState().combat.licoes || {}; return got[kind] ? CHIEF_RULES.lesson.kinds[kind][field] : 0; }

  function chiefSay(list, foeName, who) {
    const c = ensureState().combat.chefe || {};
    const put = { '{foe}': foeName, '{cap}': captainDisplayName(), '{who}': who || '', '{crew}': c.crew || '', '{ilha}': c.island || '' };
    return (Array.isArray(list) ? list : [list]).map(x => Object.keys(put).reduce((t, k) => t.split(k).join(put[k]), x));
  }
  function chiefTold(list, foeId, note, who) { return { lines: chiefSay(list, fighterName(foeId), who), note }; }
  function chiefMoved(how, tx) {
    const c = ensureState().combat.chefe;
    if (tx) tx.queueEvent('CHIEF_MOVED', { npcId: c.npcId, code: c.code, how, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
  }
  /** O códex guarda o nome do capitão com ponto no fim e o do bando com o número da ficha. */
  function chiefName(crew) { return String(crew.captain).replace(/[.\s]+$/, ''); }
  function chiefId(crew) { return ('CHEFE-' + crew.id).toUpperCase(); }
  function chiefSpan(range, roll) { return range[0] + Math.floor(roll * (range[1] - range[0] + 1)); }

  /**
   * Quem do códex é o próximo chefe: um capitão original dos 600 bandos, do mesmo mar e um rank acima do capitão do jogo (ou o mais perto
   * disso que o mar tiver, nunca abaixo), numa ilha próxima. null = ninguém serve hoje.
   */
  function chiefPick(day) {
    const from = atlasIsland(state.islandCode);
    const region = hereRegion();
    const mine = rankIndex(captainRankNow());
    const fresh = livingCrewsView(state).filter(c => c.origin === 'Original' && c.sea === region && !findKnownNpc(chiefId(c)) && !findKnownNpc(chiefName(c)));
    const pool = [1, 0, 2].map(over => fresh.filter(c => rankIndex(c.tier) === mine + over)).find(list => list.length);
    const near = baseIslandsOfRegion(region).filter(i => !i.rumorOnly && i.code !== state.islandCode && !(window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(i.code)));
    if (from) near.sort((a, b) => Math.abs(atlasPos(a) - atlasPos(from)) - Math.abs(atlasPos(b) - atlasPos(from)) || String(a.code).localeCompare(String(b.code)));
    if (!pool || !near.length) return null;
    const rnd = npcRng('chefe|' + livingSeed() + '|' + day);
    return { crew: pickOne(pool, rnd), isl: pickOne(near.slice(0, CHIEF_RULES.nearIslands), rnd), region, stay: chiefSpan(CHIEF_RULES.stayDays, rnd()) };
  }

  /**
   * O dia dos chefões: um chega, o boato corre, ele se recupera e vai embora na data dele. O capitão pode ignorar tudo isso. Dentro de transação.
   * @returns {string[]} notas do dia
   */
  function stepChief(day, tx) {
    const C = ensureState().combat;
    const R = CHIEF_RULES;
    const c = C.chefe;
    if (c && c.npcId) {
      if (C.fight && chiefIs(C.fight.foeId)) return [];
      const rec = findKnownNpc(c.npcId);
      if (c.fallen || npcIsDead(c.npcId) || (c.heard && !rec)) { chiefEnds(day); return []; }
      const vit = C.actorVitals && C.actorVitals[c.npcId];
      if (vit && vit.status === 'ativo') vit.hp = Math.min(vit.maxHp, vit.hp + Math.round(vit.maxHp * R.healPct / 100));
      if (day >= c.untilDay) {
        const text = chiefSay(CHIEF_LINES.gone, c.name)[0];
        chiefMoved('partiu', tx);
        if (rec) { rec.islandCode = null; npcHistory(rec, day, 'Foi embora de ' + c.island + '.'); }
        // Quem derrubou o capitão pode cruzar com ele de novo: é a revanche.
        if (rec && (C.quedas || {})[c.npcId] >= c.day) rivalLeft(c.npcId, 'derrubou');
        chiefEnds(day);
        if (!rec) return [];
        arcsJournal(day, text);
        return [text];
      }
      return !c.heard && inPort() && hereRegion() === c.region && day - c.day >= R.hearDays ? [chiefRumor(c, day, tx)] : [];
    }
    if (!arcOneOver() || !quietDays() || (ensureState().arcs && ensureState().arcs.phase) || !inPort()) return [];
    // Save antigo, ou o arco 1 que acabou de fechar: a folga começa a contar hoje.
    if (!c) { chiefEnds(day); return []; }
    if (day < c.nextDay) return [];
    const p = chiefPick(day);
    if (!p) { c.nextDay = day + R.gapDays[0]; return []; }
    const rnd = npcRng('chefe-jeito|' + livingSeed() + '|' + p.crew.id);
    const modes = Object.keys(R.modes);
    const one = Math.floor(rnd() * modes.length);
    const two = (one + 1 + Math.floor(rnd() * (modes.length - 1))) % modes.length;
    C.chefe = { npcId: chiefId(p.crew), crewId: p.crew.id, name: chiefName(p.crew), crew: String(p.crew.name).replace(/\s*#\d+$/, ''), rank: p.crew.tier, code: p.isl.code, island: p.isl.name, region: p.region,
      day, untilDay: day + p.stay, heard: 0, train: 0, info: 0, first: null, team: null, modes: [modes[one], modes[two]] };
    chiefMoved('chegou', tx);
    return [];
  }

  /** Acabou para este chefe: conta a folga até o próximo. */
  function chiefEnds(day) {
    ensureState().combat.chefe = { npcId: null, nextDay: day + chiefSpan(CHIEF_RULES.gapDays, npcRng('chefe-folga|' + livingSeed() + '|' + day)()) };
  }

  /** O boato chega ao cais. Só agora a pessoa entra na ficha, na lista de boatos e no diário. @returns {string} nota do dia */
  function chiefRumor(c, day, tx) {
    c.heard = day;
    const text = chiefSay(CHIEF_LINES.rumor, c.name)[0];
    const crew = LIVING_CREWS_600.find(x => x.id === c.crewId) || {};
    const rnd = npcRng('chefe-quem|' + livingSeed() + '|' + c.crewId);
    const who = Object.assign(rollProceduralNpc(rnd, { place: c.region, forceKind: 'combatente', classId: 'capitao', ageGroup: 'adulto', rankMin: c.rank, rankMax: c.rank }), { name: c.name, culture: crew.culture || '' });
    const rec = npcRecordFrom(who, { id: c.npcId, status: 'rumor', day, island: c.island, islandCode: c.code, sea: c.region, memoryNote: String(crew.background || '') || text });
    const band = BOUNTY_BANDS[c.rank] || BOUNTY_BANDS.E;
    Object.assign(rec, { role: 'À frente de ' + c.crew, bounty: roundBounty(band[0] * (1 + rnd())), relationScore: -1, relation: npcRelationLabel(-1) });
    state.npcs.push(rec);
    npcHistory(rec, day, 'O capitão ouviu falar: recompensa de ' + formatBerries(rec.bounty) + '.');
    if (!Array.isArray(state.rumors)) state.rumors = [];
    state.rumors.unshift({ day, source: 'Conversa de cais', trueVersion: text, spreadVersion: text, state: 'fresco', region: c.region, islandCode: null, deliveryDay: day, npcId: rec.id });
    if (state.rumors.length > 30) state.rumors.length = 30;
    arcsJournal(day, text);
    chiefMoved('boato', tx);
    return text;
  }

  /** O capitão está na ilha do chefe, e o chefe está de pé? */
  function chiefHere() { const c = chiefNow(); return c && inPort() && state.islandCode === c.code && !isBeaten(c.npc.id) ? c : null; }

  /** A força do encontro antes da luta, sem gastar nada: eixos dos dois lados e o preparo. */
  function chiefFirstForce(c, how) {
    const F = CHIEF_RULES.first[how];
    const mine = getActorAxes('PLAYER').scores, his = getActorAxes(c.npc.id).scores;
    const gap = F.axes.reduce((n, k) => n + mine[k] - his[k], 0) / F.axes.length;
    return clamp(Math.round(F.base + F.perAxis * gap + F.trainSum * c.train + F.infoSum * c.info), 0, 100);
  }

  /** Quem iria com o capitão. Quem não confia nele fica, a não ser que seja leal. */
  function chiefTeam(kind) {
    const T = COMBAT_ROUND.crew.trust;
    const able = arcsFreeCrew().filter(m => memberWeight(m) > 0);
    const asked = kind === 'so' ? [] : able.filter(m => { const cls = memberClass(m); return kind === 'todos' || crewRoundPart(cls.classId, cls.subclass) === 'frente'; });
    const no = asked.filter(m => trustInCaptain(m) < T.low && crewTemperament(m).id !== 'leal');
    return { asked, go: asked.filter(m => !no.includes(m)), no, able };
  }

  /** O que dá para fazer com o chefe agora: preparo em qualquer porto; encontro e luta só na ilha dele. Só leitura. */
  function chiefOffers(op, cap) {
    const c = chiefNow();
    if (!c || !inPort() || isBeaten(c.npc.id)) return [];
    const R = CHIEF_RULES;
    const n = c.name;
    const list = [];
    const here = chiefHere();
    const h = npcHash32(c.npcId + '|' + livingDay());
    const o = { rest: 3, rumo: 'Um nome no cartaz', signTitle: here ? 'Quem manda no cais' : 'O que se fala no porto', sign: chiefSay(!here ? CHIEF_LINES.poster : c.first ? CHIEF_LINES.back : CHIEF_LINES.here, n)[h % 2] };
    // Cada parte descansa por conta própria: ter visto o preparo não esconde a luta.
    const add = (choice, x) => list.push(op(R.first[choice] ? 'chefe-encontro' : ['treinar', 'informar'].includes(choice) ? 'chefe-preparo' : 'chefe-luta', 'chefe-' + choice, 'chefe', choice, Object.assign({}, o, x)));
    if (here && !c.first) {
      const odds = (how) => (chiefFirstForce(c, how) >= R.first.needs ? 'Do jeito que está, dá para sustentar' : `Do jeito que está, ${n} leva a melhor`);
      add('conversa', { label: `Procurar ${n} e falar olho no olho`, prioridade: 'Medir a pessoa antes da luta', risco: odds('conversa'), preco: 'O bando vai estar ouvindo', outcome: `${cap} atravessa o cais.` });
      add('choque', { label: `Trocar um golpe com ${n}, um só`, prioridade: 'Saber com o corpo', risco: odds('choque'), preco: 'Sangue, talvez', outcome: `${cap} atravessa o cais sem dizer nada.` });
    } else if (here && !(c.first.how === 'choque' && !c.first.won && c.first.day === livingDay())) {
      const T = { todos: chiefTeam('todos'), frente: chiefTeam('frente') };
      if (T.todos.asked.length) add('todos', { label: `Enfrentar ${n} com o bando inteiro`, prioridade: 'Acabar com isso juntos', risco: hasOwnShip() ? 'O navio fica sozinho no cais' : 'Todo mundo na mira', preco: 'O sangue de quem for', outcome: `${cap} olha para trás, e ninguém precisa perguntar.` });
      if (T.frente.asked.length && T.frente.asked.length < T.todos.asked.length) add('frente', { label: `Enfrentar ${n} só com quem é de briga`, prioridade: 'Quem fica cuida do navio', risco: 'Menos gente para tirar alguém de lá', preco: 'O sangue de quem for', outcome: `${cap} aponta para alguns e balança a cabeça para os outros.` });
      add('so', { label: `Enfrentar ${n} sem levar ninguém`, prioridade: 'Ninguém se machuca por isso', risco: 'Não haver ninguém por perto', preco: 'O sangue do capitão', outcome: `${cap} manda todo mundo ficar.` });
    }
    const price = getScaledPrice(R.info.price);
    if (c.train < R.train.max) add('treinar', { label: `Passar o dia treinando para encarar ${n}`, prioridade: 'Bater melhor nessa pessoa', risco: `${n} não vai esperar para sempre`, preco: 'Um dia inteiro', outcome: `${cap} acorda antes do sol.` });
    if (c.info < R.info.max && Number(state.meta.berries) >= price) add('informar', { label: `Procurar quem já lutou com ${n}`, prioridade: ['Saber como luta', 'Saber onde dói', 'Saber do que é capaz quando está perdendo'][c.info], risco: `${n} não vai esperar para sempre`, preco: 'Um dia inteiro e ' + formatBerries(price), outcome: `${cap} começa pela taverna.` });
    return list;
  }

  /** Uma escolha sobre o chefe: um dia de preparo, o encontro ou a luta. */
  function chiefAct(choice) {
    const c = chiefNow();
    if (!c || !chiefOffers((key, id, act, ch) => ({ ch }), '').some(x => x.ch === choice)) return { ok: false, msg: 'Isso não dá mais para fazer.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    const R = CHIEF_RULES;
    const id = c.npc.id;
    return runTx('Chefe: ' + choice, ['UVP_COMBAT_RESOLVER', 'UVP_CREW_ENGINE', 'UVP_ECON_ENGINE', 'UVP_NPC_ENGINE'], (tx) => {
      const live = ensureState().combat.chefe;
      const say = (key) => chiefSay(CHIEF_LINES[key], c.name);
      if (choice === 'treinar') {
        live.train += 1;
        return { ok: true, hours: R.train.hours, lines: say('train'), note: `Preparo contra ${c.name}: treino ${live.train} de ${R.train.max}.` };
      }
      if (choice === 'informar') {
        const price = getScaledPrice(R.info.price);
        state.meta.berries -= price;
        live.info += 1;
        const hab = foeHabits(id);
        const found = [`${c.name} ${FOE_STYLES[hab.style].label}`, `${c.name} ${FOE_WEAK_POINTS[hab.weak].label}`, `quando está perdendo, ${c.name} primeiro ${R.modes[c.modes[0]].label}, depois ${R.modes[c.modes[1]].label}`][live.info - 1];
        npcHistory(c.npc, livingDay(), 'O capitão descobriu: ' + found + '.');
        return { ok: true, hours: R.info.hours, lines: say('info'), note: `Preparo contra ${c.name}: informação ${live.info} de ${R.info.max} (-${formatBerries(price)}). O que se soube: ${found}.` };
      }
      const met = meetNpc(c.npc, { id, island: c.island, islandCode: c.code, sea: c.region });
      if (!met || !met.ok) return met || { ok: false, msg: c.name + ' não está mais aqui.' };
      return R.first[choice] ? chiefFirst(c, live, choice, tx) : chiefFight(c, live, choice, tx);
    });
  }

  /** O encontro antes da luta. O capitão pode perder, e perder muda como a luta começa. Dentro de transação. */
  function chiefFirst(c, live, how, tx) {
    const F = CHIEF_RULES.first[how];
    const N = CHIEF_RULES.first.needs;
    const force = chiefFirstForce(c, how);
    const won = force >= N;
    const C = ensureState().combat;
    live.first = { how, won, day: livingDay() };
    let more = '';
    if (how === 'conversa' && !won) { moodMove('morale', F.morale); more = ` Moral do bando ${F.morale}. ${c.name} já sabe como o capitão bate.`; }
    if (how === 'conversa' && won) more = ` ${c.name} entra na luta sem fôlego inteiro e com a guarda baixa.`;
    getActorVitals(c.npc.id); getActorVitals('PLAYER');
    const his = C.actorVitals[c.npc.id], me = C.actorVitals.PLAYER;
    if (how === 'choque' && won) { his.hp = Math.min(his.hp, Math.round(his.maxHp * F.foeHpPct / 100)); more = ` ${c.name} saiu com uma ferida: vida ${his.hp}/${his.maxHp}.`; }
    if (how === 'choque' && !won) {
      me.hp = Math.max(1, me.hp - Math.round(me.maxHp * F.hpPct / 100));
      C.playerFatigue = clamp(C.playerFatigue + F.fatigue, 0, 100);
      more = ` Vida do capitão ${me.hp}/${me.maxHp}. Hoje não dá para insistir.`;
    }
    const said = captainDisplayName() + (won ? ' levou a melhor no primeiro encontro com ' : ' levou a pior no primeiro encontro com ') + c.name + '.';
    npcHistory(c.npc, livingDay(), said);
    if (!won) crewTell('chefe|' + livingDay(), `Ninguém a bordo fala de ${c.name} perto do capitão.`);
    safeLedger('CHEFE', said);
    chiefMoved(won ? 'cedeu' : 'mediu', tx);
    const key = how === 'conversa' ? (won ? 'talkWon' : 'talkLost') : won ? 'clashWon' : 'clashLost';
    return { ok: true, hours: CHIEF_RULES.first.hours, lines: chiefSay(CHIEF_LINES[key], c.name), note: `${how === 'conversa' ? 'Conversa' : 'Primeiro choque'} com ${c.name}: força ${force}, precisava de ${N}.${more}` };
  }

  /** A luta começa, com quem o capitão chamou e quem aceitou ir. Dentro de transação. */
  function chiefFight(c, live, kind, tx) {
    const t = chiefTeam(kind);
    const C = ensureState().combat;
    live.team = t.go.map(m => m.id);
    // Navio sem ninguém de vigia é convite.
    const alone = kind === 'todos' && hasOwnShip() && !t.no.length && t.asked.length === t.able.length;
    const S = CHIEF_RULES.shipAlone;
    const gone = alone && npcRng('navio-so|' + livingSeed() + '|' + c.npcId + '|' + livingDay())() * 100 < S.pct ? loseHold(S.hold, 'Levado do navio sem vigia', tx) : 0;
    if (gone) crewTell('navio-so|' + livingDay(), CHIEF_LINES.shipRobbed);
    C.opening = null;
    const vit = getActorVitals(c.npc.id);
    chiefMoved('encarado', tx);
    return { ok: true, npc: c.npc, vitals: { hp: vit.hp, maxHp: vit.maxHp }, hours: 1, lines: chiefSay(CHIEF_LINES.go, c.name),
      note: `Duelo contra ${c.name}, rank ${c.npc.rank}. Com o capitão: ${t.go.length ? t.go.map(m => m.name).join(', ') : 'ninguém'}.${t.no.length ? ' Não quis ir: ' + t.no.map(m => m.name).join(', ') + '.' : ''}${gone ? ` Levaram ${gone} volumes do navio sem vigia.` : ''}` };
  }

  /** A luta com um chefe abre com o que o preparo e o encontro deixaram. */
  function chiefOpens(f) {
    f.phase = 0;
    f.mode = null;
    if (!chiefIs(f.foeId)) return;
    const c = ensureState().combat.chefe;
    const F = CHIEF_RULES.first.conversa;
    f.team = Array.isArray(c.team) ? c.team.slice() : null;
    f.read = c.info >= 2 ? COMBAT_ROUND.watch.weak : c.info ? COMBAT_ROUND.watch.pattern : 0;
    if (c.first && c.first.how === 'conversa') {
      if (c.first.won) { f.foeBreath = F.breath; f.foeGuard = F.guard; } else f.habit = { golpe: F.habit, forte: F.habit };
    }
  }

  /** Como o chefe luta agora (null = do jeito de sempre). */
  function chiefMode(fight) { return (fight && fight.mode && CHIEF_RULES.modes[fight.mode]) || null; }

  /** Os jeitos que este chefe guarda para quando está perdendo: os do códex vêm com ele; os outros, da semente. */
  function chiefModes(foeId) {
    if (chiefIs(foeId)) return ensureState().combat.chefe.modes;
    const all = Object.keys(CHIEF_RULES.modes);
    const h = npcHash32('fases|' + livingSeed() + '|' + String(foeId).toUpperCase());
    return [all[h % all.length], all[(h + 1 + (h >>> 8) % (all.length - 1)) % all.length]];
  }

  /** Caiu a certa vida: o chefe muda de jeito. Um golpe que passa por duas marcas leva direto à segunda. */
  function chiefPhase(fight, foeId, told) {
    const at = CHIEF_RULES.phases.filter(x => hpPct(getActorVitals(foeId)) <= x).length;
    if (at <= (Number(fight.phase) || 0)) return;
    fight.phase = at;
    fight.mode = chiefModes(foeId)[at - 1];
    fight.beat = 0;
    fight.foeGuard = COMBAT_ROUND.guard.full;
    fight.foeBreath = clamp(fight.foeBreath + CHIEF_RULES.phaseBreath, 0, 100);
    told.push(chiefTold(CHIEF_LINES[fight.mode], foeId, `${fighterName(foeId)} mudou de jeito: agora ${chiefMode(fight).label}.`));
  }

  /** Os dois golpes fortes se encontram: quem passa sai da força, do fôlego e do preparo de cada um. Sem sorteio. */
  function chiefClash(fight, foeId) {
    const K = CHIEF_RULES.clash;
    const power = (s) => (s.PD + s.RV) / 2;
    const C = ensureState().combat;
    const mine = Math.round(power(getActorAxes('PLAYER').scores) * breathMult(C.playerStamina) * getInjuryPenalty('Capitão', 'forca').multiplier + chiefPrep(foeId).train * CHIEF_RULES.train.clash + lessonGain('choque', 'clash'));
    const his = Math.round(power(getActorAxes(foeId).scores) * breathMult(fight.foeBreath) * (chiefMode(fight) || { hit: 1 }).hit);
    return { mine, his, how: mine - his >= K.edge ? 'win' : his - mine >= K.edge ? 'lose' : 'draw' };
  }

  /**
   * O que segura o capitão de pé quando o corpo já desistiu: alguém do bando em perigo, a volta contra quem já o derrubou, ou o sonho que ele
   * contou e foi atrás. null = nada forte o bastante.
   * @returns {{id: string, who: string}|null}
   */
  function captainMotive(fight, foeId) {
    const W = CHIEF_RULES.will;
    if (fight.dying) return { id: 'alguem', who: fight.dying.name };
    const near = (state.crew || []).filter(m => m && m.alive !== false && !m.captured && fight.hurt.includes(m.id) && trustInCaptain(m) >= W.bond).sort((a, b) => trustInCaptain(b) - trustInCaptain(a))[0];
    if (near) return { id: 'alguem', who: near.name };
    const lost = (ensureState().combat.quedas || {})[String(foeId).toUpperCase()];
    // Cair de novo no mesmo dia é teimosia; a revanche pede que a derrota tenha tido tempo de doer.
    if (lost && livingDay() > lost && livingDay() - lost <= W.lostDays) return { id: 'revanche', who: '' };
    const s = captainStory();
    return s.dream && s.step > 0 ? { id: 'sonho', who: '' } : null;
  }

  /** Vontade: o golpe que derrubaria o capitão não derruba, uma vez por luta. @returns {boolean} ficou de pé? */
  function holdOn(fight, foeId, reply, told) {
    const m = isChief(foeId) && !fight.will ? captainMotive(fight, foeId) : null;
    if (!m) return false;
    const me = ensureState().combat.actorVitals.PLAYER;
    me.hp = Math.max(1, Math.round(me.maxHp * CHIEF_RULES.will.hpPct / 100));
    me.status = 'ativo';
    fight.will = m.id;
    reply.defenderDefeated = false;
    reply.defenderHpAfter = me.hp;
    told.push(chiefTold(CHIEF_LINES.will[m.id], foeId, `Vontade: ${captainDisplayName()} fica de pé com ${me.hp} de vida. Só acontece uma vez por luta, e o corpo cobra depois.`, m.who));
    return true;
  }

  /** Quem ficou de fora e não aguenta ver: entra na frente do golpe, pela confiança e pelo laço. Ninguém pede. @returns {object|null} o tripulante */
  function chiefStepIn(fight, foeId, rnd) {
    const S = CHIEF_RULES.stepIn;
    if (!isChief(foeId) || fight.stepIn || hpPct(getActorVitals('PLAYER')) >= S.belowPct) return null;
    const inside = standingCrew(fight).map(m => m.id);
    const m = arcsFreeCrew().filter(x => memberWeight(x) > 0 && !fight.out[x.id] && !inside.includes(x.id) && trustInCaptain(x) >= S.trust).sort((a, b) => trustInCaptain(b) - trustInCaptain(a))[0];
    return m && rnd() * 100 < S.basePct + S.perTrust * (trustInCaptain(m) - S.trust) ? m : null;
  }

  /** O fim da luta com um chefe: o que muda para ele, o que o corpo cobra e o que se aprendeu. Dentro de transação. */
  function settleChief(fight, foeId, ended, told, tx) {
    const C = ensureState().combat;
    const day = livingDay();
    const cap = captainDisplayName();
    if (fight.will) {
      const w = addInjury('Capitão', 'Corpo no limite', { part: 'tronco', severity: 'grave', days: CHIEF_RULES.will.days, cause: 'COMBAT_WILL' });
      C.playerFatigue = 100;
      C.playerStamina = 0;
      told.push({ lines: [`Quando tudo para, ${cap} tenta andar e não consegue. O corpo mandou a conta.`, `Só depois ${cap} sente o que fez. As mãos não fecham.`], note: `O preço da vontade: ${w.label.toLowerCase()} por ${w.daysRemaining} dias e fadiga no máximo.` });
    }
    if (ended === 'derrota') C.quedas = Object.assign({}, C.quedas, { [String(foeId).toUpperCase()]: day });
    if (chiefIs(foeId)) {
      const c = C.chefe;
      if (CREW_FIGHT_WON.includes(ended)) {
        c.fallen = true;
        if (inPort()) noteIslandStanding(state.islandCode, CHIEF_RULES.standing, cap + ' derrubou ' + c.name + ', que mandava no cais.', 'chefe');
        chiefMoved('caiu', tx);
      } else {
        if (ended === 'acordo') c.untilDay = Math.min(c.untilDay, day + 1);
        chiefMoved(ended === 'derrota' ? 'venceu' : 'ficou', tx);
      }
    }
    const L = CHIEF_RULES.lesson;
    const kinds = [fight.clashed ? 'choque' : '', { furia: 'folego', muralha: 'guarda', caca: 'leitura' }[fight.mode] || 'leitura', 'folego', 'guarda', 'leitura'];
    const kind = kinds.find(k => k && !(C.licoes || {})[k]);
    if (fight.round < L.minRounds || C.licao || !kind) return;
    C.licao = { kind, from: fighterName(foeId), steps: 0, lastDay: day };
    if (tx) tx.queueEvent('CHIEF_LESSON', { kind, step: 0, done: false, day }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    told.push(chiefTold(CHIEF_LINES.lesson, foeId, `Lição a tirar de ${fighterName(foeId)}: ${L.kinds[kind].label}. Pede ${L.sessions} sessões, com dias entre uma e outra.`));
  }

  /** A lição que o capitão pode praticar hoje. null = nenhuma, ou o corpo ainda está digerindo a última sessão. */
  function lessonToday() {
    const l = ensureState().combat.licao;
    return l && CHIEF_RULES.lesson.kinds[l.kind] && livingDay() - l.lastDay >= CHIEF_RULES.lesson.restDays && quietDays() ? l : null;
  }

  /** Uma sessão da lição. Na última, vira um costume do capitão: pequeno, e dele. */
  function practiceLesson() {
    if (!lessonToday()) return { ok: false, msg: 'O corpo ainda não digeriu a última sessão.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Lição de chefão', ['UVP_COMBAT_RESOLVER'], (tx) => {
      const C = ensureState().combat;
      const L = CHIEF_RULES.lesson;
      const l = C.licao;
      l.steps += 1;
      l.lastDay = livingDay();
      const done = l.steps >= L.sessions;
      const label = L.kinds[l.kind].label;
      if (done) {
        C.licoes = Object.assign({}, C.licoes, { [l.kind]: { from: l.from, day: livingDay() } });
        C.licao = null;
        safeLedger('LIÇÃO', captainDisplayName() + ' aprendeu a ' + label + '.');
      }
      if (tx) tx.queueEvent('CHIEF_LESSON', { kind: l.kind, step: l.steps, done, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      return { ok: true, hours: L.hours, lines: chiefSay(CHIEF_LINES[done ? 'learned' : 'practice'], l.from), note: done ? `Lição aprendida: ${label}.` : `Lição de ${l.from}, ${label}: sessão ${l.steps} de ${L.sessions}.` };
    });
  }

  /** O que o cartão da luta mostra de um chefe: jeito, golpe anunciado e no que cada resposta daria. null = inimigo comum. Só leitura. */
  function chiefView(foeId) {
    const id = String(foeId || '').toUpperCase();
    const fight = fightWith(id);
    if (!fight || !isChief(id)) return null;
    const big = fight.intent === 'forte';
    const env = fightMods(fight.ground);
    const force = tryForce('esquiva', getActorAxes('PLAYER').scores, getActorAxes(id).scores, ensureState().combat.playerFatigue, (fight.habit || {})['tentar:esquiva'] || 0, env.esquiva);
    return { phase: Number(fight.phase) || 0, mode: chiefMode(fight) ? chiefMode(fight).label : null, big, needs: COMBAT_ROUND.needs, dodge: { force, ok: force >= COMBAT_ROUND.needs },
      clash: canHeavy(env) ? chiefClash(fight, id) : null, will: Boolean(fight.will), next: chiefPrep(id).info >= CHIEF_RULES.info.max && fight.phase < CHIEF_RULES.phases.length ? CHIEF_RULES.modes[chiefModes(id)[Number(fight.phase) || 0]].label : null };
  }

  // --- Quem vê a luta (WITNESS_RULES, ADR 0029) ---

  /** Quanta gente vê esta luta: 0 ninguém, 1 pouca, 2 lugar cheio. Sai do lugar, da parte do dia e da semente. Só leitura. */
  function crowdAt(foeId, ground) {
    const W = WITNESS_RULES;
    const roll = npcRng('olhares|' + livingSeed() + '|' + foeId + '|' + livingDay())() * 100;
    if (ensureState().voyage.active) return raidWith(foeId) || roll < W.seaPct ? 1 : 0;
    if (!inPort() || !['porto', 'conves'].includes(ground)) return roll < W.wildPct ? 1 : 0;
    return roll < W.fullPct[dayPartOf(UVP_CLOCK.getMinute()).id] ? 2 : 1;
  }
  /** Lotação da luta em andamento com esta pessoa. undefined = briga fora da rodada ou save antigo: vale a conta de antes. */
  function watchOf(foeId) { return (fightWith(foeId) || {}).crowd; }

  /** Testemunha que pesa: alguém conhecido da ilha com esse ofício ou, se não houver, gente nova. null = ninguém assim hoje. */
  function bigWitness(foeId, day, rnd) {
    const V = WITNESS_RULES.vip;
    const C = ensureState().combat;
    if (!arcOneOver() || !inPort() || day - (Number(C.vipDay) || -99) < V.restDays || rnd() * 100 >= V.pct) return null;
    const near = presenceIn(weatherHere().region);
    const boss = near.find(f => !['fac-mar', 'fac-gov'].includes(f.id) && f.people > 0);
    const kind = pickOne(['reporter', near.some(f => f.id === 'fac-mar') ? 'oficial' : '', boss ? 'chefe' : ''].filter(Boolean), rnd);
    const role = V.roles[kind] + (kind === 'chefe' ? ' · ' + boss.name : '');
    const known = knownNpcs().find(n => n.role === role && n.islandCode === state.islandCode && npcLives(n) && String(n.id).toUpperCase() !== foeId);
    const made = known ? null : window.UVP_PROCEDURAL_ENGINE.generateLocalNpc({ salt: 'testemunha-' + day, forceKind: kind === 'reporter' ? 'civil' : 'combatente' });
    const npc = known || (made && made.ok ? made.npc : null);
    if (!npc) return null;
    npc.role = role;
    C.vipDay = day;
    return { npc, kind, facId: kind === 'chefe' ? boss.id : null };
  }

  /** A luta acabou: quem viu conta o bem e o mal, pode chamar a Marinha, e alguém importante pode guardar o rosto do capitão. Dentro de transação. */
  function witnessTalk(fight, foeId, out, told, tx) {
    const W = WITNESS_RULES;
    const n = fight.crowd;
    if (n === undefined) return;
    const day = livingDay();
    const region = weatherHere().region;
    const won = CREW_FIGHT_WON.includes(out.ended);
    const street = streetDuel(foeId);
    const dead = npcIsDead(foeId);
    const saved = won && fight.goal && fight.goal.id === 'salvar' && fight.goal.done ? fight.goal.who : null;
    const put = (t, who) => t.split('{cap}').join(captainDisplayName()).split('{foe}').join(fighterName(foeId)).split('{who}').join(who || '');
    const say = (key, who) => W.lines[key].map(x => put(x, who));
    if (!n) { if (won) told.push({ lines: say('ninguem'), note: 'Ninguém viu a luta: o cartaz sobe menos.' }); return; }
    const bad = dead ? 'matou' : street && street.broken === 'capitao' ? 'quebrou' : { recuo: 'correu', derrota: 'caiu' }[out.ended];
    const good = saved ? 'salvou' : ['rendicao', 'acordo'].includes(out.ended) ? 'poupou' : won && !bad ? 'venceu' : null;
    const seen = [bad, good].filter(Boolean);
    seen.forEach(k => {
      const T = W.tell[k];
      if (T.axis && n > 1) moveAxis(T.axis, T.n);
      if (!T.text) return;
      const text = put(T.text, saved && saved.name);
      if (T.povo && state.islandCode) noteIslandStanding(state.islandCode, Math.round(T.povo * n / 2), text, 'testemunha');
      if (!Array.isArray(state.rumors)) state.rumors = [];
      state.rumors.unshift({ day, source: 'Quem viu a luta', trueVersion: text, spreadVersion: pro50DistortRumor(text, 1), state: 'fresco', region, islandCode: null, deliveryDay: day });
      if (state.rumors.length > 30) state.rumors.length = 30;
    });
    const L = ensureLiving();
    const rnd = npcRng('testemunha|' + livingSeed() + '|' + foeId + '|' + day);
    const crime = dead || ['marinha', 'civil'].includes(defenderSide(foeId).side);
    const called = won && inPort() && !raidAlarm(L, day, region) && presenceIn(region).some(f => f.id === 'fac-mar') && rnd() * 100 < W.callPct[n] + (crime ? W.callCrime : 0);
    if (called) { L.alarm = { day, region }; addRegionHeat('fac-mar', region, W.heat); }
    const vip = n > 1 ? bigWitness(foeId, day, rnd) : null;
    if (vip) {
      const what = seen.map(k => put(W.tell[k].text || '{cap} venceu {foe}.', saved && saved.name)).join(' ');
      if (!Array.isArray(vip.npc.witnessed)) vip.npc.witnessed = [];
      const deed = won ? L.deeds.find(d => d.day === day && d.key.endsWith('|' + foeId)) : null;
      vip.npc.witnessed.unshift({ deedId: deed ? deed.id : null, day, kind: 'luta', text: what });
      npcHistory(vip.npc, day, 'Viu de perto: ' + what);
      adjustNpcRelation(vip.npc.id, bad && bad !== 'caiu' || (vip.kind === 'oficial' && won) ? -1 : 1, 'Viu o capitão lutar.');
      if (vip.kind === 'reporter' && deed) deed.watch = 3;
      if (vip.kind === 'oficial' && won) addRegionHeat('fac-mar', region, W.heat);
      if (vip.facId && won) changePlayerRep(vip.facId, dead ? -W.vip.rep : W.vip.rep, what);
    }
    if (tx) tx.queueEvent('FIGHT_WITNESSED', { foeId, crowd: n, seen, called, witnessId: vip ? vip.npc.id : null, day }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    told.push({ lines: vip ? say('vip', vip.npc.name) : say(called ? 'marinha' : 'viram'), note: `Quem viu: ${W.labels[n]}.${called ? ' Chamaram a Marinha.' : ''}${vip ? ` ${vip.npc.name} (${vip.npc.role}) vai lembrar.` : ''}` });
  }

  // --- Quem perdeu e volta (RIVAL_RULES, ADR 0029) ---

  /** Gente com história própria nunca vira rival de rua: canônicos, o dono do cais do arco 1 e quem comanda o bando rival. */
  function storyFoe(id) {
    const rec = findKnownNpc(id);
    const known = npcBankById(id);
    return (rec && rec.origin === 'Canônico') || (known && known.origin === 'Canônico') || isPortBoss(id) || Boolean(state.rivalCrew && String(state.rivalCrew.captainNpcId).toUpperCase() === id);
  }

  /** O que o capitão fez com esta pessoa pode trazê-la de volta. A chance e o prazo saem disso. how: chave de RIVAL_RULES.by. Dentro de transação. */
  function rivalLeft(foeId, how, habit) {
    const C = ensureState().combat;
    const R = RIVAL_RULES;
    const id = String(foeId).toUpperCase();
    const rec = findKnownNpc(id);
    const old = (C.rivais || {})[id];
    const count = old ? old.count : 0;
    C.rivais = Object.assign({}, C.rivais);
    delete C.rivais[id];
    if (!rec || rec.kind === 'civil' || rec.ageGroup === 'crianca' || npcIsDead(id) || storyFoe(id) || count >= R.maxTimes) return;
    const rnd = npcRng('rival|' + livingSeed() + '|' + id + '|' + livingDay());
    if (rnd() * 100 < R.by[how].pct - R.again * count) C.rivais[id] = { how, due: livingDay() + chiefSpan(R.by[how].days, rnd()), count, tries: 0, habit: habit || null, here: null };
  }
  /** O golpe que o capitão mais repetiu nesta luta: é disso que a pessoa vai lembrar. */
  function topHabit(fight) { const h = fight.habit || {}; return Object.keys(h).sort((a, b) => h[b] - h[a])[0] || null; }
  function dropRival(id) { const C = ensureState().combat; if (C.rivais && C.rivais[id]) { C.rivais = Object.assign({}, C.rivais); delete C.rivais[id]; } }
  function rivalMoved(id, how, tx) { if (tx) tx.queueEvent('RIVAL_MOVED', { npcId: id, how, code: state.islandCode || null, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' }); }

  /** Quem voltou e espera o capitão nesta ilha. null = ninguém. Só leitura. */
  function rivalNow() {
    const list = ensureState().combat.rivais || {};
    const id = Object.keys(list).find(k => list[k].here);
    const npc = id ? findKnownNpc(id) : null;
    return npc && !npcIsDead(id) ? Object.assign({ id, npc }, list[id]) : null;
  }

  /** O dia de quem perdeu: um por vez chega, espera e cansa de esperar. Dentro de transação. */
  function stepRivals(day, tx) {
    const C = ensureState().combat;
    const R = RIVAL_RULES;
    const b = C.beaten;
    // Ninguém decidiu nada: a pessoa se levantou e foi embora.
    if (b && day - b.day > FOE_FATE.days) { C.beaten = null; rivalLeft(b.npcId, b.mocked ? 'humilhou' : 'largou', b.habit); }
    const list = C.rivais;
    if (!list) return [];
    const now = Object.keys(list).find(k => list[k].here);
    if (now) {
      const r = list[now];
      if (day < r.here.untilDay || (C.fight && C.fight.foeId === now)) return [];
      const rec = findKnownNpc(now);
      if (rec) { rec.islandCode = null; npcHistory(rec, day, 'Cansou de esperar pelo capitão e foi embora.'); }
      r.tries += 1;
      r.here = null;
      r.due = day + R.late;
      if (r.tries > 1 || npcRng('rival-cansou|' + livingSeed() + '|' + now + '|' + day)() * 100 >= R.keep) dropRival(now);
      rivalMoved(now, 'partiu', tx);
      return [];
    }
    const c = C.chefe;
    if (!inPort() || !shipMaySink() || !quietDays() || C.fight || (c && c.npcId && c.code === state.islandCode) || (state.injuries || []).some(i => i && i.cause === 'COMBAT_DEFEAT' && day - Number(i.startedDay) < COMBAT_FLOW.defeat.bedDays)) return [];
    const id = Object.keys(list).filter(k => list[k].due && list[k].due <= day).sort((x, y) => list[x].due - list[y].due || (x < y ? -1 : 1))[0];
    if (!id) return [];
    const r = list[id];
    const rec = findKnownNpc(id);
    if (!rec || npcIsDead(id) || window.UVP_CREW_ENGINE.isCrewMember(rec.name) || (state.prisonersList || []).some(p => p && p.npcId === id)) { dropRival(id); return []; }
    const isl = atlasIsland(state.islandCode);
    const grew = r.how !== 'derrubou';
    if (!r.tries) {
      r.count += 1;
      const at = rankIndex(rec.rank);
      if (grew && at <= rankIndex(captainRankNow()) && RANK_TIERS[at + 1]) rec.rank = RANK_TIERS[at + 1];
    }
    Object.assign(rec, { beatenUntil: 0, islandCode: isl.code, island: isl.name, sea: isl.sea });
    if (ensureState().npcs[id]) ensureState().npcs[id].status = 'ativo';
    delete C.actorVitals[id];
    getActorVitals(id);
    const vit = C.actorVitals[id];
    if (grew) vit.hp = vit.maxHp = Math.round(vit.maxHp * (1 + R.hpPct * r.count / 100));
    const thanks = r.how === 'poupou' && r.count < 2 && npcRng('rival-grato|' + livingSeed() + '|' + id + '|' + day)() * 100 < R.thanks;
    if (!thanks && !(Number(rec.relationScore) < 0)) { rec.relationScore = -1; rec.relation = npcRelationLabel(-1); }
    r.here = { code: isl.code, untilDay: day + R.stay, thanks };
    npcHistory(rec, day, 'Voltou atrás do capitão em ' + isl.name + '.');
    rivalMoved(id, 'voltou', tx);
    return [];
  }

  function rivalSay(key, r) { return RIVAL_RULES.lines[key].map(x => x.split('{foe}').join(r.npc.name).split('{cap}').join(captainDisplayName())); }
  /** A conversa com quem voltou: o que o capitão fez pesa mais do que a voz dele. */
  function rivalTalk(r) { return clamp(Math.round(RIVAL_RULES.by[r.how].talk + RIVAL_RULES.talkAxis * (getActorAxes('PLAYER').scores.EI - getActorAxes(r.id).scores.EI)), 0, 100); }

  function rivalOffers(op, cap) {
    const r = rivalNow();
    if (!r || !inPort() || r.here.code !== state.islandCode || r.here.avoided || !quietDays() || (!r.here.thanks && !canFace(r.id))) return [];
    const n = r.npc.name;
    const o = { first: true, rest: 1, rumo: 'Alguém do passado', signTitle: 'Quem volta', sign: rivalSay(r.here.thanks ? 'grato' : r.how, r)[npcHash32(r.id + r.count) % 2] };
    const add = (choice, x) => op('rival', 'rival-' + choice, 'rival', choice, Object.assign({}, o, x));
    const out = add('evitar', { label: `Evitar ${n}`, prioridade: 'Hoje não', risco: 'O cais repara, e a pessoa pode tentar de novo', preco: 'Um pouco do nome', outcome: `${cap} muda de rumo.` });
    if (r.here.thanks) return [add('ouvir', { label: `Ouvir o que ${n} veio dizer`, prioridade: 'Fechar uma conta antiga', risco: 'Nenhum à vista', preco: 'Um pouco de tempo', outcome: `${cap} chega perto.` }), out];
    return [add('encarar', { label: `Encarar ${n} de novo`, prioridade: 'Resolver isso', risco: r.how === 'derrubou' ? 'Essa pessoa já venceu uma vez' : 'Essa pessoa voltou mais forte e lembra da última luta', preco: 'Sangue', outcome: `${cap} tira o casaco.` }),
      add('falar', { label: `Falar com ${n} antes que vire briga`, prioridade: 'Ninguém se machucar', risco: rivalTalk(r) >= COMBAT_ROUND.needs ? 'Do jeito que está, dá para convencer' : 'Do jeito que está, acaba em briga', preco: 'Engolir o orgulho', outcome: `${cap} levanta a mão vazia.` }), out];
  }

  /** O que o capitão faz com quem voltou. 'encarar' e a conversa que falha abrem a luta. */
  function rivalAct(choice) {
    const r = rivalNow();
    if (!r || !rivalOffers((key, id, act, ch) => ({ ch }), '').some(x => x.ch === choice)) return { ok: false, msg: 'Essa pessoa não está mais aqui.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Quem volta: ' + choice, ['UVP_COMBAT_RESOLVER', 'UVP_CREW_ENGINE', 'UVP_NPC_ENGINE', 'UVP_LIVING_WORLD'], (tx) => {
      const R = RIVAL_RULES;
      const cap = captainDisplayName();
      const n = r.npc.name;
      const why = `${n} ${R.why[r.how].split('{cap}').join(cap)}.`;
      if (choice === 'evitar') {
        Object.assign(ensureState().combat.rivais[r.id].here, { avoided: true, untilDay: livingDay() + 1 });
        moveAxis('streetCred', R.avoid);
        const felt = crewFeels({ orgulhoso: -1, impulsivo: -1, prudente: 1 }, cap + ' evitou ' + n + '.');
        return { ok: true, hours: 1, lines: rivalSay('avoid', r), note: `${cap} evitou ${n}. Respeito nas ruas ${R.avoid}.${felt ? ' ' + felt : ''}` };
      }
      const talk = choice === 'falar' ? rivalTalk(r) : 0;
      if (choice === 'ouvir' || (choice === 'falar' && talk >= COMBAT_ROUND.needs)) {
        const region = weatherHere().region;
        const L = ensureLiving();
        adjustNpcRelation(r.id, R.thanksRelation, 'Acertou as contas com o capitão sem briga.');
        if (choice === 'ouvir') { addRegionHeat('fac-mar', region, -R.lessHeat); if (raidAlarm(L, livingDay(), region)) L.alarm = null; }
        dropRival(r.id);
        rivalMoved(r.id, choice === 'ouvir' ? 'pagou' : 'desistiu', tx);
        return { ok: true, hours: 1, lines: rivalSay(choice === 'ouvir' ? 'thanks' : 'talkYes', r), note: choice === 'ouvir' ? `${why} Veio pagar: a Marinha procura menos por aqui.` : `${why} Conversa: força ${talk} de ${COMBAT_ROUND.needs}. Foi embora sem luta.` };
      }
      ensureState().combat.opening = null;
      const vit = getActorVitals(r.id);
      rivalMoved(r.id, 'encarado', tx);
      return { ok: true, npc: r.npc, vitals: { hp: vit.hp, maxHp: vit.maxHp }, hours: 1, lines: rivalSay(choice === 'falar' ? 'talkNo' : 'go', r),
        note: `${why} Agora rank ${r.npc.rank}, vida ${vit.hp}.${choice === 'falar' ? ` Conversa: força ${talk} de ${COMBAT_ROUND.needs} pedidos.` : ''}` };
    });
  }

  /** O fim da luta mexe na lista de quem volta. Dentro de transação. */
  function settleRival(fight, foeId, ended) {
    const C = ensureState().combat;
    const r = (C.rivais || {})[foeId];
    const mocked = Boolean((fight.said || {}).provocar);
    if (C.beaten && C.beaten.npcId === foeId) Object.assign(C.beaten, { mocked, habit: topHabit(fight) });
    if (ended === 'fuga_inimigo') rivalLeft(foeId, mocked ? 'humilhou' : 'fugiu', topHabit(fight));
    else if (['derrota', 'acordo'].includes(ended)) dropRival(foeId);
    else if (r && ended !== 'recuo') { r.here = null; r.due = null; }
  }

  // --- O que o códex cobra de quem bate (UVP_POWER_ENGINE.evaluateSpecialRules, ADR 0029) ---

  /** As peças com regra especial que esta pessoa tem consigo: as do capitão, a rara do inimigo e a que ele tomou do capitão. */
  function ruleItems(id) {
    if (id === 'PLAYER') return bearerItems();
    const f = ensureState().combat.fight;
    const ids = (f && f.foeId === id && f.kit ? [f.kit] : []).concat(((ensureGear().stolen || {})[id] || []).map(x => x.itemId));
    return ids.map(catalogItem).filter(x => x && (x.specialRules || []).length);
  }

  /** Uma peça com regra especial na mão do inimigo, dentro do que o saque dele permitiria. Sempre a mesma, pela semente. null = nada assim. */
  function foeKit(foeId) {
    const rnd = npcRng('peca|' + livingSeed() + '|' + foeId);
    if (!window.UVP_LORE_MOTOR || rnd() * 100 >= (isChief(foeId) ? SPECIAL_RULES.chiefKitPct : SPECIAL_RULES.kitPct)) return null;
    const top = rankIndex(actorRankFromScores(getActorAxes(foeId).scores)) - gearTuning().loot.ranksBelowDefender;
    const mutes = ['petricita', 'kairouseki'];
    const pool = window.UVP_LORE_MOTOR.codexItemsPool({ excludeCurated: true }).filter(x => (x.specialRules || []).length && x.slot !== 'consumivel' && rankIndex(x.tier) <= top
      && !((defenderProfile(foeId) || {}).systems || []).some(y => ['mana', 'akuma_no_mi'].includes(y) && x.specialRules.some(z => mutes.includes(z))));
    return pool.length ? pickOne(pool, rnd).id : null;
  }

  /**
   * O que as regras especiais fazem com este golpe. O corpo e o poder contam separados: Petricita não segura um soco. null = ninguém carrega nada assim.
   * @param {{system: string|null, element: string|null, bodyElement: string|null, foeSystem: string|null, body: string|null}} c
   * @returns {null|{phys: number, power: number, mute: boolean, cutsFoe: boolean, fatigue: number, self: number, drain: number, rot: number, keys: string[]}}
   */
  function specialsOf(atkId, defId, c) {
    const mine = ruleItems(atkId), his = ruleItems(defId);
    const stageOf = (id) => (id === 'PLAYER' ? captainTopStage() : NPC_TUNING.stageByRank[actorRankFromScores(getActorAxes(id).scores)] || 1);
    const ask = (more) => window.UVP_POWER_ENGINE.evaluateSpecialRules(Object.assign({ attackerRules: mine, defenderRules: his, attackerStage: stageOf(atkId), defenderStage: stageOf(defId), defenderSystem: c.foeSystem, defenderBody: c.body }, more));
    const full = ask({ attackerSystem: c.system, attackerElement: c.element });
    if (!full || !(mine.length || his.length)) return null;
    const a = full.attackerEffects.ruleIds, d = full.defenderEffects.ruleIds;
    const keys = [full.cancelsAttackerPower ? 'calado' : d.includes('petricita') && ['mana', 'akuma_no_mi'].includes(c.system) ? 'petricita' : '', full.cancelsDefenderPower ? 'kairouseki' : '',
      full.attackerEffects.solarForge && c.body === 'maldito' ? 'forja_solar' : '', d.includes('gelo_verdadeiro') && c.element === 'fogo' ? 'gelo_fogo' : '',
      a.includes('gelo_verdadeiro') && full.attackerSelfDamage ? 'gelo_verdadeiro' : '', a.includes('darkin') ? 'darkin' : '', a.includes('vazio') || d.includes('vazio') ? 'vazio' : '', a.includes('hextec') || a.includes('quimtec') ? 'hextec' : ''].filter(Boolean);
    return { phys: ask({ attackerElement: c.bodyElement }).damageMult, power: full.damageMult, mute: full.cancelsAttackerPower, cutsFoe: full.cancelsDefenderPower, fatigue: full.attackerFatigue, self: full.attackerSelfDamage,
      drain: full.energyDrain, rot: full.hullWear, keys, voidFoe: !a.includes('vazio') };
  }

  /** Quem bate paga: cansaço, ferida e energia. A conta nunca derruba ninguém sozinha. Dentro de transação. */
  function paySpecials(atkId, sp) {
    const C = ensureState().combat;
    const vit = C.actorVitals[atkId];
    const before = vit ? vit.hp : 0;
    if (vit && vit.hp > 0) vit.hp = Math.max(1, vit.hp - sp.self);
    sp.hurt = vit ? before - vit.hp : 0;
    const f = C.fight;
    if (atkId === 'PLAYER') {
      C.playerFatigue = clamp(C.playerFatigue + sp.fatigue, 0, 100);
      const ps = sp.drain ? ensurePowerSheet() : null;
      if (ps) activeSystemIds(ps).forEach(id => { ps.energy[id] = Math.max(0, Number(ps.energy[id] || 0) - sp.drain); });
    } else if (f && f.foeId === atkId) f.foeBreath = clamp(f.foeBreath - sp.fatigue - sp.drain, 0, 100);
    // O casco sente uma vez por luta, e só quando a briga é em cima dele.
    if (sp.rot && f && !f.rotted && ensureState().voyage.active && hasOwnShip()) { f.rotted = true; hitShip('hull', sp.rot); } else sp.rot = 0;
  }

  /** A frase e a conta da regra nesta rodada. A prosa de cada regra sai duas vezes por luta; a conta sai sempre. */
  function specialTold(fight, res, told) {
    const sp = res && res.special;
    if (!sp || !sp.keys.length) return;
    const name = (id) => (id === 'PLAYER' ? captainDisplayName() : fighterName(id));
    const count = fight.rules = fight.rules || {};
    const key = sp.keys.find(k => !count[k]) || sp.keys[0];
    count[key] = (count[key] || 0) + 1;
    const flip = key === 'vazio' && sp.voidFoe;
    const who = name(flip ? res.defenderId : res.attackerId), alvo = name(flip ? res.attackerId : res.defenderId);
    const x = (v) => '×' + String(v).replace('.', ',');
    const bits = [sp.mute ? 'poder calado' : res.residualEnergyDamage && sp.power !== 1 ? 'poder ' + x(sp.power) : '', sp.phys !== 1 ? 'golpe ' + x(sp.phys) : '', sp.fatigue ? 'cansaço +' + sp.fatigue : '', sp.hurt ? 'vida -' + sp.hurt : '', sp.drain ? 'energia -' + sp.drain : '', sp.rot ? 'casco -' + sp.rot : ''].filter(Boolean);
    const rule = sp.keys.map(k => SPECIAL_RULES.names[k]).join(', ');
    told.push({ lines: count[key] > 2 ? [] : SPECIAL_RULES.lines[key].map(t => t.split('{who}').join(who).split('{alvo}').join(alvo)), note: `${rule} (${name(res.attackerId)} bate)${bits.length ? ': ' + bits.join(', ') : ''}.` });
  }

  // --- Depois da luta: quem caiu e o que o navio dele levava (FOE_FATE, SPOILS_RULES) ---

  /** Guarda o que o capitão ainda precisa decidir. Quem venceu num duelo honrado não leva ninguém. Dentro de transação. */
  function afterTheFall(fight, foeId, foeRank, out) {
    const C = ensureState().combat;
    const lead = out.ended === 'objetivo' && fight.goal && fight.goal.id === 'lider';
    if (!(['vitoria', 'rendicao'].includes(out.ended) || lead) || !shipMaySink() || !quietDays()) return;
    const day = livingDay();
    const id = String(foeId).toUpperCase();
    if (fight.sea) C.spoils = { npcId: id, rank: foeRank, day, pick: null, fought: Object.assign({}, fight.fought) };
    const rec = findKnownNpc(id);
    if (!rec || rec.kind === 'civil' || npcIsDead(id) || storyFoe(id) || isPursuer(id) || oneOnOne(id)) return;
    C.beaten = { npcId: id, rank: foeRank, side: defenderSide(id).side, day, robbed: Boolean(out.loot) };
  }

  /** Quem caiu e ainda está ali, esperando. null = ninguém. */
  function beatenNow() {
    const b = ensureState().combat.beaten;
    const npc = b && livingDay() - b.day <= FOE_FATE.days ? findKnownNpc(b.npcId) : null;
    return npc && !npcIsDead(npc.id) ? Object.assign({ npc }, b) : null;
  }

  function fateLines(key, name) { return FOE_FATE.lines[key].map(x => x.split('{foe}').join(name).split('{cap}').join(captainDisplayName())); }

  /** O que dá para fazer com quem caiu, aqui e agora. */
  function fateChoices(b) {
    const cls = memberClass(b.npc);
    const reward = prisonerReward({ bounty: b.npc.bounty, rank: b.rank });
    const port = inPort() && !portClosedIn(weatherHere().region);
    const free = (state.prisonersList || []).length < FOE_FATE.maxHeld && hasOwnShip();
    const joins = b.side !== 'marinha' && b.side !== 'cacador' && rankIndex(b.rank) <= rankIndex(captainRankNow()) && canJoin(cls.classId, cls.subclass).ok;
    return ['soltar', free ? 'prender' : '', joins ? 'recrutar' : '', b.side !== 'marinha' && port && reward && presenceIn(weatherHere().region).some(p => p.id === 'fac-mar') ? 'entregar' : ''].filter(Boolean);
  }

  /** O capitão decide o que fazer com quem caiu. Cada saída muda o cartaz, a pessoa e o bando. */
  function decideFate(choice) {
    const b = beatenNow();
    if (!b || !fateChoices(b).includes(choice)) return { ok: false, msg: 'Isso não dá mais para fazer.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    const F = FOE_FATE[choice];
    const id = b.npcId;
    const name = b.npc.name;
    const said = captainDisplayName() + ' ' + F.said + ' ' + name + '.';
    return runTx('Destino de quem caiu: ' + choice, ['UVP_COMBAT_RESOLVER', 'UVP_CREW_ENGINE', 'UVP_LIVING_WORLD', 'UVP_ECON_ENGINE', 'UVP_SOCIAL_MEMORY'], (tx) => {
      const C = ensureState().combat;
      C.beaten = null;
      // Quem foi poupado, preso ou vendido lembra: a decisão fica guardada com o dia.
      C.fates = Object.assign({}, C.fates, { [id]: { how: choice, day: livingDay() } });
      let extra = '';
      const hold = () => {
        state.prisonersList = [{ id: 'pr-' + id, npcId: id, name, role: b.npc.role || 'Prisioneiro', rank: b.rank, bounty: Number(b.npc.bounty) || 0, sea: weatherHere().region, capturedDay: livingDay(), reason: 'Caiu numa luta com o bando.', status: 'A bordo desde o dia ' + livingDay() + ' (-1 comida/dia)' }].concat(state.prisonersList || []);
      };
      if (choice === 'soltar') rivalLeft(id, b.mocked ? 'humilhou' : b.robbed ? 'roubou' : 'poupou', b.habit);
      else dropRival(id);
      if (choice === 'prender') {
        hold();
        if (b.side === 'marinha') { addRegionHeat('fac-mar', weatherHere().region, FOE_FATE.heat); extra = ' A Marinha procura mais por aqui.'; }
      } else if (choice === 'entregar') {
        hold();
        const paid = deliverPrisoner('pr-' + id);
        if (!paid || !paid.ok) return paid || { ok: false, msg: 'A Marinha não recebeu.' };
        extra = ' Recompensa: ' + formatBerries(paid.reward) + '.';
      } else if (choice === 'recrutar') {
        extra = ' ' + offerSeat(b, tx);
      }
      ['honor', 'infamy', 'streetCred'].forEach(k => { if (F[k]) moveAxis(k, F[k]); });
      adjustNpcRelation(id, F.relation, said);
      const felt = crewFeels(F.likes, said);
      safeLedger('DERROTADO', said);
      recordCauseSafe('FOE_FATE', said, livingDay(), ['PLAYER', id], ['UVP_COMBAT_RESOLVER']);
      if (tx) tx.queueEvent('FOE_FATE_DECIDED', { npcId: id, how: choice, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      return { ok: true, hours: choice === 'entregar' ? 2 : 1, lines: fateLines(choice, name), note: said + extra + (felt ? ' ' + felt : '') };
    });
  }

  /** Quem caiu entra na lista de convites, com uma prova para cumprir antes (ADR 0024). Dentro de transação. @returns {string} nota */
  function offerSeat(b, tx) {
    const n = b.npc;
    const cls = memberClass(n);
    const kind = pickOne(['trabalho', 'vitoria'], npcRng('prova-derrotado|' + livingSeed() + '|' + b.npcId));
    const voice = nextUniqueVoice({ name: n.name, role: n.role, age: n.age, gender: n.gender === 'f' ? 'F' : 'M', personality: '' });
    if (Number(n.relationScore) < 0) { n.relationScore = 0; n.relation = npcRelationLabel(0); }
    if (!Array.isArray(state.recruitCandidates)) state.recruitCandidates = [];
    if (!state.recruitCandidates.some(c => c.id === n.id)) state.recruitCandidates.unshift({ id: n.id, name: n.name, role: (findCrewClass(cls.classId) || {}).label || n.role, age: n.age, lockedAge: n.age, gender: n.gender, combatant: true, orderLocked: false, fixedOrder: false, hasFruit: Boolean(n.akumaType),
      classId: cls.classId, subclass: cls.subclass, affinityId: n.affinityId || null, rank: b.rank, voiceActor: voice.actor, timbre: voice.timbre, cost: 0, culture: n.culture || '', islandCode: '', islandName: '', source: 'derrotado', procedural: true, popInspiration: '', generatedDay: livingDay() });
    const cl = crewLifeState();
    if (!cl.trials) cl.trials = {};
    cl.trials[String(n.id)] = { kind, day: livingDay(), days: 0, done: false, rank: RANK_TIERS[Math.max(0, rankIndex(b.rank) - 1)], code: state.islandCode };
    if (tx) tx.queueEvent('CREW_TRIAL_ASKED', { candidateId: n.id, kind, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return 'Antes de entrar, ' + n.name + ' quer uma prova. O convite fica em Bando.';
  }

  function spoilsNow() {
    const s = ensureState().combat.spoils;
    return s && hasOwnShip() && livingDay() - s.day <= SPOILS_RULES.days ? s : null;
  }

  /** O que dá para levar, já cortado pelo espaço do porão. */
  function spoilsChoices(s) {
    const S = SPOILS_RULES;
    const room = holdView().free;
    const units = S.units[s.rank];
    const herbs = Math.min(room, Math.ceil(units * S.medicine));
    const heavy = Math.min(room, units);
    const purse = Math.round(getScaledPrice(RAID_RULES.berries[s.rank] || RAID_RULES.berries.S, weatherHere().region) / 100) * 100;
    return [{ id: 'comida', goods: { medicine: herbs }, what: 'Comida e água para o bando' + (herbs ? ', e ' + herbs + ' de remédio' : ', e nenhum espaço para o remédio') },
      heavy ? { id: 'carga', goods: { steel: Math.ceil(heavy / 2), powder: Math.floor(heavy / 2) }, what: heavy + (heavy < units ? ' de ' + units : '') + ' volumes no porão' } : null,
      { id: 'cofre', berries: purse, goods: {}, what: formatBerries(purse) }].filter(Boolean);
  }

  function spoilsLines(key) { return SPOILS_RULES.lines[key].map(x => x.split('{ship}').join(state.meta.shipName).split('{cap}').join(captainDisplayName())); }

  function pickSpoils(id) {
    const s = spoilsNow();
    const c = s && !s.pick ? spoilsChoices(s).find(x => x.id === id) : null;
    if (!c) return { ok: false, msg: 'Esse saque já foi decidido.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Saque: ' + id, ['UVP_COMBAT_RESOLVER', 'UVP_ECON_ENGINE'], () => {
      ensureState().combat.spoils.pick = { id, goods: c.goods, berries: c.berries || 0 };
      return { ok: true, hours: 1, lines: spoilsLines(id), note: 'Do outro navio: ' + c.what + '. Falta dividir.' };
    });
  }

  /** A divisão: o que fica com o navio e o que vai para o bolso de cada um, e o que o bando acha. */
  function shareSpoils(how) {
    const s = spoilsNow();
    const R = SPOILS_RULES.share[how];
    if (!s || !s.pick || !R) return { ok: false, msg: 'Não tem saque para dividir.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Divisão do saque: ' + how, ['UVP_COMBAT_RESOLVER', 'UVP_ECON_ENGINE', 'UVP_CREW_ENGINE'], (tx) => {
      const got = [];
      const { id, goods, berries } = s.pick;
      const kept = (n) => Math.ceil(n * R.keep);
      Object.keys(goods).forEach(k => { const n = Math.min(holdView().free, kept(goods[k])); if (n > 0) { holdMove(k, n, 0); got.push(n + ' de ' + ECONOMY_GOODS.find(g => g.key === k).item.toLowerCase()); } });
      if (id === 'comida') {
        state.meta.supplies = clamp((Number(state.meta.supplies) || 0) + kept(SPOILS_RULES.supplies), 0, 100);
        const water = clamp((Number(state.survivalState.water) || 0) + kept(SPOILS_RULES.water), 0, 100);
        state.survivalState.water = water;
        const vg = ensureState().voyage.active;
        if (vg && Number.isFinite(vg.waterLeft)) vg.waterLeft = water;
        got.push('comida +' + kept(SPOILS_RULES.supplies) + '%', 'água +' + kept(SPOILS_RULES.water) + '%');
      }
      if (berries) { state.meta.berries = (Number(state.meta.berries) || 0) + kept(berries); got.push(formatBerries(kept(berries))); }
      moodMove('morale', R.morale);
      const note = 'O saque dividido no dia ' + livingDay() + '.';
      let felt = crewFeels(R.likes, note);
      if (R.fought) {
        const top = Math.max(1, ...Object.values(s.fought).map(Number));
        const front = (m) => Number(s.fought[m.id] || 0) >= top;
        const cap = captainDisplayName();
        arcsFreeCrew().forEach(m => touchCrewRelation(cap, m.name, { affinity: front(m) ? 1 : 0, tension: front(m) ? -R.fought : -R.idle, note }));
        const names = (yes) => arcsFreeCrew().filter(m => front(m) === yes).map(m => m.name).join(', ');
        felt = [names(true) ? 'Aprovou: ' + names(true) + '.' : '', names(false) ? 'Não gostou: ' + names(false) + '.' : ''].filter(Boolean).join(' ');
      }
      ensureState().combat.spoils = null;
      safeLedger('SAQUE', 'Ficou com o navio: ' + (got.join(', ') || 'nada') + '.');
      if (tx) tx.queueEvent('SPOILS_SHARED', { pick: id, share: how, day: livingDay() }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      return { ok: true, hours: 1, lines: spoilsLines(how), note: 'Ficou com o navio: ' + (got.join(', ') || 'nada') + '. ' + felt };
    });
  }

  // --- Navio contra navio (SEA_FIGHT_RULES) ---

  /** O que o capitão pode mandar os canhões acertarem, e a parte do outro navio que isso é. */
  const SEA_AIMS = Object.freeze({ casco: 'hull', velas: 'sails', canhoes: 'guns' });

  /** O bando está no próprio navio, em alto-mar? Carona e navio parado no porto não contam. */
  function onOwnDeck() { const vg = ensureState().voyage.active; return Boolean(vg && !vg.passage && hasOwnShip()); }

  function foeShip(foeId) {
    const hull = SEA_FIGHT_RULES.foeHull[actorRankFromScores(getActorAxes(foeId).scores)];
    return { hull, maxHull: hull, sails: 100, guns: 100, aim: null };
  }

  /** O navio do bando pode mesmo afundar? Nunca antes de o arco 1 acabar, nem na crise de um arco: ali a história tem o próprio custo. */
  function shipMaySink() { const v = ensureState(); return arcOneOver() && !(v.arcs && v.arcs.phase); }

  /** Dano de verdade numa parte do navio do bando, com o reforço do casco. Devolve o que saiu. Dentro de transação. */
  function hitShip(part, n) {
    const w = ensureState().craft.wear;
    const before = Number(w[part]);
    const guard = Math.pow(SHIP_CRAFT.parts.casco.per, shipNow().parts.casco);
    w[part] = clamp(before - Math.max(1, Math.round(n * guard)), part === 'hull' && !shipMaySink() ? Math.min(before, SEA_FIGHT_RULES.keepHull) : 0, 100);
    return before - w[part];
  }

  /** Velas rasgadas andam menos: 1 = inteiro. */
  function sailSpeed() {
    const R = SEA_FIGHT_RULES;
    const w = Number(ensureState().craft.wear.rigging);
    return w >= R.slowBelow ? 1 : Number((R.slowMin + (1 - R.slowMin) * Math.max(0, w) / R.slowBelow).toFixed(2));
  }

  /**
   * A salva dos dois lados, depois que todo mundo agiu. Sem ninguém mandar, os canhões miram o casco; com o capitão neles, acertam o que
   * ele escolheu, e melhor. @returns {string|null} como a luta acabou, se acabou
   */
  function seaExchange(fight, foeRank, fleeing, rnd, told, tx) {
    const R = SEA_FIGHT_RULES;
    const sea = fight.sea;
    const wear = ensureState().craft.wear;
    const ship = state.meta.shipName;
    const swing = () => 1 - R.swing + 2 * R.swing * rnd();
    const say = (key) => SEA_FIGHT_LINES[key].map(x => x.replace('{ship}', ship).replace('{foe}', fighterName(fight.foeId)));
    const aim = sea.aim;
    sea.aim = null;
    if (!fleeing && Number(wear.weapons) > R.mute) {
      const gunner = crewHas('artilheiro');
      const shot = (R.ours.base + R.ours.perLevel * shipNow().parts.canhoes) * wear.weapons / 100 * (gunner ? R.ours.gunner : 1) * (aim ? R.aimMult : 1) * swing();
      const part = SEA_AIMS[aim] || 'hull';
      sea[part] = Math.max(0, Math.round(sea[part] - shot * (part === 'hull' ? 1 : R.partMult)));
      wear.weapons = clamp(wear.weapons - R.ours.ownWear * getCrewModifiers().weaponWearMult, 0, 100);
      if (aim || sea.hull <= 0) told.push({ lines: say(sea.hull <= 0 ? 'yield' : aim), note: 'Navio inimigo: casco ' + sea.hull + ' de ' + sea.maxHull + ', velas ' + sea.sails + '%, canhões ' + sea.guns + '%.' });
      if (sea.hull <= 0) return 'rendicao';
    }
    // Quem corre leva a salva de despedida, a não ser que o outro navio já não tenha vela para seguir.
    if (sea.guns <= R.mute || (fleeing && sea.sails <= R.tornAt)) return null;
    const chase = fleeing ? 1 + Math.max(0, sea.sails - Number(wear.rigging)) / 100 : 1;
    const part = npcPickWeighted(rnd, R.aim);
    const lost = hitShip(part, R.foeShot[foeRank] * sea.guns / 100 * swing() * chase);
    if (!lost) { if (part === 'hull') told.push({ lines: say('keel'), note: ship + ': casco por um fio.' }); return null; }
    if (wear.hull > 0) { told.push({ lines: say(part), note: ship + ': casco ' + Math.round(wear.hull) + '%, velas ' + Math.round(wear.rigging) + '%, canhões ' + Math.round(wear.weapons) + '%.' }); return null; }
    told.push({ lines: say('sunk'), note: sinkShip('afundou numa luta com ' + fighterName(fight.foeId), fight.foeId, tx) });
    return 'derrota';
  }

  /** O navio vai para o fundo: obra, carga e parte do cofre vão junto, e o bando segue de carona. Dentro de transação. @returns {string} nota */
  function sinkShip(how, foeId, tx) {
    const v = ensureState();
    const S = SEA_FIGHT_RULES.sink;
    const name = state.meta.shipName;
    const berries = Math.round((Number(state.meta.berries) || 0) * S.pursePct / 100);
    const cargo = loseHold(1, 'Foi ao fundo com o ' + name, tx);
    state.meta.berries -= berries;
    if (v.craft.ships) delete v.craft.ships[name];
    ['hull', 'rigging', 'weapons'].forEach(k => { v.craft.wear[k] = SEA_FIGHT_RULES.fresh; });
    voyageNav().coated = false;
    state.meta.shipName = '';
    if (v.voyage.active) Object.assign(v.voyage.active, { passage: { work: true, price: 0 }, waterPerDay: 0, foodPerDay: 0, hail: null });
    moodMove('morale', -S.morale);
    crewTell('naufragio|' + livingDay(), 'Ninguém fala do ' + name + ' pelo nome. Dizem "o barco", e olham para a água.');
    safeLedger('NAVIO', name + ' ' + how + '.');
    recordCauseSafe('SHIP_LOST', name + ' ' + how, livingDay(), ['PLAYER', String(foeId || 'mar')], ['UVP_VOYAGE_ENGINE']);
    if (tx) tx.queueEvent('SHIP_LOST', { name, foeId: foeId ? String(foeId) : null, how: 'afundado', atSea: true }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
    return name + ' afundou: -' + formatBerries(berries) + (cargo ? ', -' + cargo + ' volumes' : '') + '. O bando segue de carona, no trabalho.';
  }

  /**
   * Quem o capitão pode encarar numa briga de rua: gente que luta, viva e de pé, que não é candidata ao
   * bando, amiga nem do bando rival (esse tem os próprios atos).
   */
  function canFace(actorId) {
    const rec = findKnownNpc(actorId);
    if (npcIsDead(actorId) || isBeaten(actorId)) return false;
    // Duelo combinado ou assento desafiado: os dois lados já disseram sim.
    if (challengeWith(actorId)) return true;
    // Gente das obras tem história própria: só vira inimigo pelos marcos dela, nunca numa briga de rua.
    const bank = npcBankById(actorId);
    if ((rec && rec.origin === 'Canônico') || (bank && bank.origin === 'Canônico')) return false;
    const id = String(actorId || '').toUpperCase();
    if (id === 'PLAYER' || window.UVP_CREW_ENGINE.isCrewMember(id) || (rec && window.UVP_CREW_ENGINE.isCrewMember(rec.name))) return false;
    if ((state.recruitCandidates || []).some(c => c && (String(c.id).toUpperCase() === id || (rec && c.name === rec.name)))) return false;
    const rc = state.rivalCrew;
    if (rc && String(rc.captainNpcId).toUpperCase() === id && rc.estado !== 'inimiga') return false;
    return !rec || (rec.kind !== 'civil' && rec.ageGroup !== 'crianca' && !(Number(rec.relationScore) > 0));
  }

  /** Caiu numa luta e ainda não voltou à rua. */
  function isBeaten(actorId) {
    const v = ensureState();
    const id = String(actorId || '').toUpperCase();
    const vit = v && v.combat.actorVitals ? v.combat.actorVitals[id] : null;
    const brain = v && v.npcs ? v.npcs[id] : null;
    const rec = findKnownNpc(id);
    return Boolean((vit && (vit.status === 'derrotado' || vit.hp <= 0)) || (brain && brain.status === 'recuperação') || (rec && Number(rec.beatenUntil) > Number(state.worldDay)));
  }

  function restPlayer() {
    const v = ensureState();
    if (!v) return;
    runTx('Descanso do capitão', ['UVP_COMBAT_RESOLVER', 'UVP_DIRECTOR_ENGINE'], (tx) => {
      const vit = v.combat.actorVitals && v.combat.actorVitals.PLAYER;
      if (vit && vit.status !== 'morto') vit.hp = clamp(vit.hp + Math.round(vit.maxHp * dayPartOf(UVP_CLOCK.getMinute()).restHpPct / 100), 0, vit.maxHp);
      v.combat.playerFatigue = clamp(v.combat.playerFatigue - 30, 0, 100);
      v.combat.playerStamina = clamp(v.combat.playerStamina + 30, 0, 100);
      v.combat.playerMental = clamp(v.combat.playerMental + 25, 0, 100);
      if (window.UVP_DIRECTOR_ENGINE) window.UVP_DIRECTOR_ENGINE.recordBeat('respiro', -16);
      if (tx) tx.queueEvent('PLAYER_RESTED', { fatigue: v.combat.playerFatigue, stamina: v.combat.playerStamina }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
      else safeSave();
      return { ok: true };
    });
  }

  /** Descanso pedido pelo capitão fora da cena: as mesmas 8 horas da cena passam no relógio único. */
  function takeRest() {
    const blocked = playerGate('rest');
    if (blocked) return blocked;
    return runTx('Descanso no convés', ['UVP_COMBAT_RESOLVER', 'UVP_WORLD_SIM'], () => {
      restPlayer();
      return advanceHours(ARC1_RULES.hoursByAction.rest_respiro, 'Descanso do bando');
    });
  }

  window.UVP_COMBAT_RESOLVER = Object.freeze({
    version: '6.0.0',
    priority: 'P0',
    axes: ['PD', 'HT', 'EI', 'RV', 'IP'],
    getActorAxes,
    getActorVitals,
    resolveTurn,
    exchange,
    duelAsk,
    chiefView,
    roundChoices,
    battleSetting,
    canFace,
    isBeaten,
    restPlayer,
    takeRest,
    getHistory: () => { const v = ensureState(); return v ? v.combat.history.slice() : []; }
  });

  // ---------------------------------------------------------------------------
  // 3. UVP_MYSTERY_ENGINE (P1 — Epistêmico, Verdade do Autor vs. Jogador)
  // ---------------------------------------------------------------------------
  function getPublicMysteryView(mysId) {
    const v = ensureState();
    const ent = getEntityReadOnly(mysId);
    if (!v) return null;
    if (!ent && window.UVP_LORE_MOTOR) {
      return window.UVP_LORE_MOTOR.publicMysteryView(mysId, v.mysteries, livingSeed(), islandsOfRegion);
    }
    if (!ent) return null;
    const ms = v.mysteries[mysId] || { discoveredClues: [], linkedInsights: [], status: ent.initialStatus || 'Oculto', crossReferenced: false };
    // STRICT ANTI-SPOILER: never include authorTruth!
    return {
      id: ent.id,
      question: ent.question,
      publicKnowledge: ent.publicKnowledge,
      status: ms.status,
      discoveredClues: ms.discoveredClues.slice(),
      linkedInsights: ms.linkedInsights.slice(),
      crossReferenced: ms.crossReferenced,
      // Só um mistério da partida já provado pelo bando mostra a verdade.
      revealedTruth: ms.status === 'Confirmado' ? ent.authorTruth : null,
      hasAuthorTruth: false
    };
  }

  /**
   * Abre um mistério da partida (MYS-D...): entrada no códex dinâmico e ficha de pistas.
   * @param {{question: string, publicKnowledge: string, authorTruth: string, links?: string[], sea?: string}} input
   */
  function openMystery(input) {
    const p = input || {};
    if (!String(p.question || '').trim() || !String(p.authorTruth || '').trim()) return { ok: false, msg: 'Mistério sem pergunta ou sem verdade.' };
    return runTx('Mistério da partida', ['UVP_MYSTERY_ENGINE', 'UVP_WORLD_CODEX'], () => {
      const w = window.UVP_WORLD_CODEX.writeDynamic({ kind: 'MYS', name: p.question, summary: p.publicKnowledge || '', authorTruth: p.authorTruth, links: p.links || [], sea: p.sea }, { discover: 'rumor', source: 'História do bando' });
      if (!w.ok) return { ok: false, msg: w.error };
      ensureState().mysteries[w.id] = { discoveredClues: [], linkedInsights: [], status: 'Em andamento', crossReferenced: false };
      return { ok: true, mysId: w.id };
    });
  }

  /** O bando prova um mistério da partida: precisa das pistas já cruzadas. A verdade vira pública. */
  function confirmMystery(mysId, source) {
    const v = ensureState();
    const ms = v && v.mysteries[mysId];
    if (!ms || !/^MYS-D/.test(String(mysId))) return { ok: false, msg: 'Só um mistério da partida pode ser provado pelo bando.' };
    if (ms.status === 'Confirmado') return { ok: true, already: true };
    if (!ms.crossReferenced) return { ok: false, msg: 'As pistas ainda não foram cruzadas.' };
    const blocked = playerGate('confirm_mystery');
    if (blocked) return blocked;
    return runTx('Mistério provado (' + mysId + ')', ['UVP_MYSTERY_ENGINE'], (tx) => {
      ms.status = 'Confirmado';
      const exp = getExp();
      if (exp && typeof exp.discoverEntity === 'function') exp.discoverEntity(mysId, 'confirmed', source || 'Prova reunida pelo bando');
      recordCauseSafe('MYSTERY_CONFIRMED', 'Verdade provada: ' + getEntityReadOnly(mysId).question, v.worldSim.day, [mysId], ['UVP_MYSTERY_ENGINE']);
      if (tx) tx.queueEvent('MYSTERY_CONFIRMED', { mysId, day: v.worldSim.day }, { sourceEngine: 'UVP_MYSTERY_ENGINE' });
      return { ok: true, truth: getEntityReadOnly(mysId).authorTruth };
    });
  }

  function getGmMysteryView(mysId, contextTag) {
    const v = ensureState();
    const exp = getExp();
    const gmFlag = Boolean(exp && exp.isTruthRevealed());
    const ent = getEntityReadOnly(mysId);
    if (!ent && v && window.UVP_LORE_MOTOR) {
      return window.UVP_LORE_MOTOR.gmMysteryView(mysId, v.mysteries, contextTag, gmFlag, livingSeed(), islandsOfRegion);
    }
    const pub = getPublicMysteryView(mysId);
    if (!pub) return null;
    if (contextTag !== 'MESA_MESTRE' || !gmFlag) {
      return Object.assign({}, pub, { authorTruth: null, gmLocked: true });
    }
    return Object.assign({}, pub, { authorTruth: ent ? ent.authorTruth : null, gmLocked: false, hasAuthorTruth: true });
  }

  function ensureCodexMysterySlot(v, mysId) {
    if (!v || v.mysteries[mysId]) return Boolean(v && v.mysteries[mysId]);
    if (window.UVP_LORE_MOTOR && window.UVP_LORE_MOTOR.mysteryById(mysId)) {
      v.mysteries[mysId] = { discoveredClues: [], linkedInsights: [], status: 'Oculto', crossReferenced: false };
      return true;
    }
    return false;
  }

  function collectClue(mysId, clueText, source) {
    const v = ensureState();
    if (!ensureCodexMysterySlot(v, mysId)) return { ok: false, msg: 'Mistério inválido: ' + mysId };
    const blocked = playerGate('collect_clue');
    if (blocked) return blocked;
    return runTx('Coleta de pista (' + mysId + ')', ['UVP_MYSTERY_ENGINE'], (tx) => {
      const ms = v.mysteries[mysId];
      const clean = String(clueText || '').trim();
      if (!clean) return { ok: false, msg: 'Texto de pista vazio.' };
      if (ms.discoveredClues.some(c => c.text === clean)) {
        return { ok: false, msg: 'Pista já registrada em ' + mysId + '.' };
      }
      if (ms.status === 'Confirmado') return { ok: false, msg: 'Este mistério já tem resposta.' };
      ms.discoveredClues.push({ text: clean, source: String(source || 'Investigação'), day: v.worldSim.day });
      // Especialista a bordo (arqueólogo, detetive...) tira uma pista a mais da mesma investigação.
      const cmClue = (window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function') ? window.UVP_CREW_ENGINE.getCrewModifiers().clueBonus : 0;
      for (let b = 1; b <= cmClue; b++) {
        ms.discoveredClues.push({ text: clean + ' (detalhe notado pelo especialista do bando)', source: 'Especialista a bordo', day: v.worldSim.day });
      }
      if (ms.status === 'Oculto') ms.status = 'Em andamento';
      const exp = getExp();
      if (exp && typeof exp.discoverEntity === 'function') exp.discoverEntity(mysId, 'rumor', source || 'Pista coletada');
      safeLedger('MISTERIO-V6', `Pista reunida em ${mysId}: ${clean}`);
      recordCauseSafe('CLUE_COLLECTED', `Pista reunida em ${mysId}`, v.worldSim.day, [mysId], ['UVP_MYSTERY_ENGINE']);
      if (tx) tx.queueEvent('CLUE_COLLECTED', { mysId, cluesCount: ms.discoveredClues.length }, { sourceEngine: 'UVP_MYSTERY_ENGINE' });
      else safeSave();
      return { ok: true, cluesCount: ms.discoveredClues.length };
    });
  }

  /**
   * O que falta no mistério da ilha: a próxima pista do códex ou, com todas na mão, ir ver a resposta.
   * @returns {{clue: string|null, step: number, need: number}|null} null quando não há mais nada a fazer
   */
  function nextStep(mysId) {
    const v = ensureState();
    const view = v && window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.publicMysteryView(mysId, v.mysteries, livingSeed(), islandsOfRegion) : null;
    if (!view || view.status === 'Confirmado') return null;
    const clue = window.UVP_LORE_MOTOR.nextPublicClue(view.id, v.mysteries);
    return { clue, step: Math.min(view.discoveredClues.length, view.cluesTotal), need: view.cluesTotal };
  }

  /** Com todas as pistas, o bando vai ver com os próprios olhos: o mistério da ilha ganha resposta e some da fila. */
  function solveMystery(mysId, source) {
    const step = nextStep(mysId);
    if (!step) return { ok: false, msg: 'Não há mais o que descobrir aí.' };
    if (step.clue) return { ok: false, msg: 'Ainda falta ouvir mais gente.' };
    const blocked = playerGate('confirm_mystery');
    if (blocked) return blocked;
    return runTx('Mistério resolvido (' + mysId + ')', ['UVP_MYSTERY_ENGINE'], (tx) => {
      const v = ensureState();
      const ms = v.mysteries[mysId];
      const m = window.UVP_LORE_MOTOR.mysteryById(mysId);
      ms.crossReferenced = true;
      ms.status = 'Confirmado';
      noteIslandStanding(state.islandCode, 4, 'O bando descobriu: ' + m.question);
      safeLedger('MISTERIO-V6', 'Mistério resolvido: ' + m.question + ' (' + (source || 'o bando foi ver') + ').');
      recordCauseSafe('MYSTERY_CONFIRMED', 'Mistério resolvido: ' + m.question, v.worldSim.day, [mysId], ['UVP_MYSTERY_ENGINE']);
      if (tx) tx.queueEvent('MYSTERY_CONFIRMED', { mysId, day: v.worldSim.day }, { sourceEngine: 'UVP_MYSTERY_ENGINE' });
      return { ok: true, question: m.question, truth: m.authorTruth };
    });
  }

  function crossReference(mysId) {
    const v = ensureState();
    if (!ensureCodexMysterySlot(v, mysId)) return { ok: false, msg: 'Mistério inválido.' };
    const blocked = playerGate('cross_clues');
    if (blocked) return blocked;
    return runTx('Cruzamento epistêmico (' + mysId + ')', ['UVP_MYSTERY_ENGINE'], (tx) => {
      const ms = v.mysteries[mysId];
      if (ms.discoveredClues.length < 2) {
        return { ok: false, msg: 'Pistas insuficientes para cruzar (' + ms.discoveredClues.length + '/2). Névoa de guerra preservada.' };
      }
      const ent = getEntityReadOnly(mysId);
      const insight = 'Conexão confirmada entre ' + ms.discoveredClues.length + ' pistas (vínculos: ' + ((ent && ent.links) || 'arquivos locais') + '). A verdade final permanece velada até verificação direta.';
      if (!ms.linkedInsights.includes(insight)) ms.linkedInsights.push(insight);
      ms.crossReferenced = true;
      if (ms.status !== 'Confirmado') ms.status = 'Cruzado';
      safeLedger('MISTERIO-V6', `Cruzamento seguro realizado em ${mysId} (antiSpoilerFogOfWar preservado).`);
      recordCauseSafe('MYSTERY_CROSSED', `Cruzamento seguro em ${mysId}`, v.worldSim.day, [mysId], ['UVP_MYSTERY_ENGINE']);
      if (tx) tx.queueEvent('MYSTERY_CROSSED', { mysId, status: ms.status }, { sourceEngine: 'UVP_MYSTERY_ENGINE' });
      else safeSave();
      return { ok: true, insight, hasAuthorTruth: false };
    });
  }

  function listPublicMysteries() {
    const db = getDb();
    if (!db || !Array.isArray(db.mysteries)) return [];
    // Os mistérios da partida vêm antes: são os que o bando está vivendo.
    const own = Object.keys((ensureState() || {}).mysteries || {}).filter(id => /^MYS-D/.test(id));
    return own.concat(db.mysteries.map(m => m.id)).map(getPublicMysteryView).filter(Boolean);
  }

  function islandMysteries(code, sea) {
    const v = ensureState();
    if (!v || !window.UVP_LORE_MOTOR) return [];
    return window.UVP_LORE_MOTOR.islandMysteries(code || state.islandCode, sea || hereRegion(), livingSeed(), islandsOfRegion, v.mysteries);
  }

  function drawIslandClue(code, sea, source) {
    const v = ensureState();
    if (!v || !window.UVP_LORE_MOTOR) return { ok: false, msg: 'Mistérios do códex indisponíveis.' };
    const list = islandMysteries(code, sea);
    for (let i = 0; i < list.length; i++) {
      const clue = window.UVP_LORE_MOTOR.nextPublicClue(list[i].id, v.mysteries);
      if (clue) {
        const res = collectClue(list[i].id, clue, source || ('Investigação em ' + (code || state.islandCode || 'porto')));
        return Object.assign({}, res, { mysId: list[i].id, clue });
      }
    }
    return { ok: false, msg: 'Nenhuma pista nova nesta ilha.' };
  }

  window.UVP_MYSTERY_ENGINE = Object.freeze({
    version: '6.0.0',
    priority: 'P1',
    antiSpoilerFogOfWar: true,
    getPublicMysteryView,
    getGmMysteryView,
    listPublicMysteries,
    islandMysteries,
    drawIslandClue,
    nextStep,
    solveMystery,
    collectClue,
    crossReference,
    openMystery,
    confirmMystery
  });

  // ---------------------------------------------------------------------------
  // 4. UVP_NPC_BRAIN (P1 — Agenda Autônoma de NPC-001..014, CHAR-001 e CHAR-002)
  // ---------------------------------------------------------------------------
  // Cada agente segue a rota da própria agenda (AGENT_AGENDAS, módulo 02) e anda na meta pela regra
  // das pessoas (NPC_GOALS.missao). Não há sorteio de viagem, de evolução nem de revés (Pacote V).

  /** Região de um local do Códex (LOC-xxx). */
  function locRegion(locId) {
    const l = ((getDb() && Array.isArray(getDb().locations)) ? getDb().locations : []).find(x => x.id === locId);
    return l ? l.region : null;
  }

  function stepNpcDay(day) {
    const v = ensureState();
    if (!v) return { ok: false, notes: [] };
    const notes = [];
    const ids = Object.keys(v.npcs);

    ids.forEach((id) => {
      const a = v.npcs[id];
      // Dead actors never move or act again (temporal/causal consistency)
      if (a.status === 'morto' || (state.txInfra && state.txInfra.deadActors && state.txInfra.deadActors[id])) {
        a.status = 'morto';
        a.travelDaysLeft = 0;
        a.destinationId = null;
        return;
      }
      const isLocDestroyed = (loc) => {
        const k = String(loc || '').toUpperCase();
        if (!k) return false;
        if (state.txInfra && state.txInfra.destroyedLocations && state.txInfra.destroyedLocations[k]) return true;
        if (window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.isLocationDestroyed === 'function' && window.UVP_WORLD_SYNC.isLocationDestroyed(k)) return true;
        return false;
      };
      if (a.travelDaysLeft > 0) {
        if (a.destinationId && isLocDestroyed(a.destinationId)) {
          a.destinationId = null;
          a.travelDaysLeft = 0;
          a.status = 'em campo';
          a.lastAction = 'Cancelou viagem: destino interditado/destruído.';
          a.lastDay = day;
          return;
        }
        a.travelDaysLeft -= 1;
        if (a.travelDaysLeft === 0 && a.destinationId) {
          a.locationId = a.destinationId;
          a.destinationId = null;
          a.status = 'em campo';
          a.lastAction = 'Chegou em ' + a.locationId + ' no Dia ' + day + '.';
          notes.push(id + ' (' + a.name + ') chegou em ' + a.locationId);
        }
        a.lastDay = day;
        return;
      }

      // Recuperação de uma derrota em combate termina no prazo (sem sorteio).
      if (a.status === 'recuperação') {
        if (Number(a.recoverUntil) > day) { a.lastDay = day; return; }
        a.status = 'em campo';
        a.recoverUntil = null;
      }

      // Meta pela regra das pessoas (NPC_GOALS.missao): passo, recuo ou nada; ao concluir, um marco.
      const gp = (a.goalProgress && typeof a.goalProgress === 'object') ? a.goalProgress : { id: 'missao', startDay: day, progress: 0, setbacks: 0 };
      const region = locRegion(a.locationId);
      const gr = npcGoalDay(gp, { id, bankId: id, kind: 'civil' }, { seed: livingSeed(), day, badWeather: false, islandShock: false });
      gp.progress = gr.progress;
      gp.setbacks = gr.setbacks;
      a.goalProgress = gp;
      if (gr.outcome === 'concluida') {
        a.milestones = (Number(a.milestones) || 0) + 1;
        a.evolutions.push('Dia ' + day + ': passo decisivo na meta (' + a.goal + ').');
        if (a.evolutions.length > 12) a.evolutions.splice(0, a.evolutions.length - 12);
        a.lastAction = 'Deu um passo decisivo em ' + a.locationId + ': ' + a.goal + '.';
        a.goalProgress = { id: 'missao', startDay: day, progress: 0, setbacks: 0 };
        notes.push(id + ' avançou a meta');
      } else {
        a.lastAction = (gr.change === 'avanço' ? 'Avançou' : gr.change === 'recuo' ? 'Teve um contratempo em' : 'Seguiu') + ' a meta em ' + a.locationId + ': ' + a.goal;
      }
      a.status = 'em campo';

      // Rota da agenda (AGENT_AGENDAS): fica o tempo da estadia e segue para a próxima parada.
      const ag = (typeof AGENT_AGENDAS !== 'undefined') ? AGENT_AGENDAS[id] : null;
      // Quem a história tirou da rota fica uns dias onde está e depois volta para ela.
      const here = ag ? ag.route.indexOf(a.locationId) : -1;
      if (ag && (ag.route.length > 1 || here === -1)) {
        a.stayDays = (Number(a.stayDays) || 0) + 1;
        const wait = here === -1 ? Math.max(ag.stay, 3) : ag.stay;
        if (a.stayDays >= wait) {
          let next = null;
          for (let k = 1; k <= ag.route.length; k++) {
            const cand = here === -1 ? ag.route[k - 1] : ag.route[(here + k) % ag.route.length];
            if (cand !== a.locationId && !isLocDestroyed(cand)) { next = cand; break; }
          }
          if (next && region && portClosedIn(region)) {
            a.lastAction = 'Esperou o porto de ' + a.locationId + ' abrir para seguir viagem.';
          } else if (next) {
            a.destinationId = next;
            a.travelDaysLeft = agentTravelDays(region, locRegion(next));
            a.stayDays = 0;
            a.status = 'em viagem';
            a.lastAction = 'Partiu de ' + a.locationId + ' rumo a ' + next + ' (' + a.travelDaysLeft + 'd), pela própria agenda.';
            notes.push(id + ' zarpou para ' + next);
          }
        }
      }
      a.lastDay = day;
    });

    return { ok: true, notes };
  }

  function getAgentsAtLocation(locId) {
    const v = ensureState();
    if (!v) return [];
    const target = String(locId || '').toUpperCase();
    return Object.values(v.npcs).filter(a => a.locationId === target);
  }

  window.UVP_NPC_BRAIN = Object.freeze({
    version: '6.0.0',
    priority: 'P1',
    stepDay: stepNpcDay,
    getAgentsAtLocation,
    getAllAgents: () => { const v = ensureState(); return v ? Object.values(v.npcs) : []; },
    getAgent: (id) => { const v = ensureState(); return (v && v.npcs[id]) ? v.npcs[id] : null; }
  });

  // --------
  // 5. UVP_SOCIAL_MEMORY (P1 — Favores, Dívidas, Traições, Promessas & Rep Local/Global)
  // --------
  function logSocialEvent(input) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const p = input || {};
    const validTypes = ['favor', 'divida', 'traicao', 'promessa'];
    const kind = validTypes.includes(p.kind) ? p.kind : 'favor';
    const locId = String(p.locationId || v.voyage.currentLocId || 'LOC-001').toUpperCase();
    const locEnt = getEntityReadOnly(locId) || atlasIsland(locId);
    const sea = String(p.sea || (locEnt && locEnt.sea) || 'Mar do Leste');
    const witnessed = p.witnessed !== false;
    const weight = clamp(p.weight || (kind === 'traicao' ? -18 : kind === 'favor' ? 12 : kind === 'divida' ? -8 : 6), -40, 40);

    return runTx('Registro social (' + kind + ')', ['UVP_SOCIAL_MEMORY'], (tx) => {
      const rec = {
        id: 'SOC-' + (v.social.records.length + 1),
        day: v.worldSim.day,
        kind,
        actorId: String(p.actorId || 'NPC-001').toUpperCase(),
        locationId: locId,
        sea,
        weight,
        witnessed,
        scope: 'local', // NEVER jumps directly to global without propagation!
        note: String(p.note || (kind + ' registrado em ' + locId)),
        resolved: false
      };
      v.social.records.unshift(rec);
      if (v.social.records.length > 60) v.social.records.length = 60;

      v.social.localReputation[locId] = clamp((v.social.localReputation[locId] || 0) + weight, -100, 100);
      if (witnessed) {
        v.social.worldAwarenessPct = clamp(v.social.worldAwarenessPct + 1, 0, 100);
      }

      safeLedger('SOCIAL-V6', `${rec.id} (${kind}) em ${locId} · ${witnessed ? 'testemunhado' : 'secreto'} · escopo=${rec.scope}.`);
      recordCauseSafe('SOCIAL_EVENT', `${rec.id} (${kind}) em ${locId}`, v.worldSim.day, [rec.actorId, locId], ['UVP_SOCIAL_MEMORY']);
      if (tx) tx.queueEvent('SOCIAL_EVENT_LOGGED', { id: rec.id, kind, locId, witnessed, scope: rec.scope }, { sourceEngine: 'UVP_SOCIAL_MEMORY' });
      else safeSave();
      const relation = applyDeedToRelation(rec.actorId, kind);
      return { ok: true, record: rec, relation, localRep: v.social.localReputation[locId], worldAwarenessPct: v.social.worldAwarenessPct };
    });
  }

  function propagateRumor(recordId) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    return runTx('Propagação de rumor (' + recordId + ')', ['UVP_SOCIAL_MEMORY'], (tx) => {
      const rec = v.social.records.find(r => r.id === recordId);
      if (!rec) return { ok: false, msg: 'Registro social não encontrado.' };
      if (!rec.witnessed) {
        return { ok: false, localOnly: true, msg: 'Sem testemunhas — o ato permanece estritamente local.' };
      }
      rec.scope = 'global';
      const decayed = Math.round(rec.weight * 0.45);
      v.social.globalReputation[rec.sea] = clamp((v.social.globalReputation[rec.sea] || 0) + decayed, -100, 100);
      v.social.worldAwarenessPct = clamp(v.social.worldAwarenessPct + 3, 0, 100);
      recordCauseSafe('RUMOR_PROPAGATED', `Rumor ${rec.id} alcançou ${rec.sea}`, v.worldSim.day, [rec.actorId, rec.locationId], ['UVP_SOCIAL_MEMORY']);
      if (tx) tx.queueEvent('RUMOR_PROPAGATED', { id: rec.id, sea: rec.sea, globalRep: v.social.globalReputation[rec.sea] }, { sourceEngine: 'UVP_SOCIAL_MEMORY' });
      else safeSave();
      return { ok: true, scope: 'global', sea: rec.sea, globalRep: v.social.globalReputation[rec.sea] };
    });
  }

  window.UVP_SOCIAL_MEMORY = Object.freeze({
    version: '6.0.0',
    priority: 'P1',
    logSocialEvent,
    propagateRumor,
    getReputationView: (locId, sea) => {
      const v = ensureState();
      if (!v) return { local: 0, global: 0, worldAwarenessPct: 0, records: [] };
      const lId = String(locId || v.voyage.currentLocId || 'LOC-001').toUpperCase();
      const ent = getEntityReadOnly(lId) || atlasIsland(lId);
      const s = sea || (ent && ent.sea) || 'Mar do Leste';
      return {
        locationId: lId,
        sea: s,
        local: v.social.localReputation[lId] || 0,
        global: v.social.globalReputation[s] || 0,
        worldAwarenessPct: v.social.worldAwarenessPct,
        records: v.social.records.slice(0, 12)
      };
    }
  });

  // --------
  // 6. UVP_ECON_ENGINE (P2 — SEA_ECONOMY_MULTIPLIERS, ORG-001, ORG-003, ITEM-015)
  // --------
  /**
   * Passo diário da economia: o porto volta aos poucos para o estoque de equilíbrio (a carga chega),
   * menos quando a região está bloqueada ou com tempestade e ciclone; choques vencidos saem; o calor do
   * contrabando esfria. Nada de sorteio: o preço sai de islandMarketView (módulo 02).
   * Dentro de `advanceDays` entra na transação do dia; chamado sozinho abre a sua.
   * @param {number} day dia do mundo
   */
  function stepEconDay(day) {
    const v = ensureState();
    if (!v) return;
    return runTx('Passo diário da economia (dia ' + day + ')', ['UVP_ECON_ENGINE'], () => stepEconDayBody(v, day), { persist: false });
  }

  function importsStoppedIn(region, day) {
    if (blockadeOn(region, day)) return 'bloqueio';
    const f = weatherFrontAt(region, day, livingSeed());
    return ECONOMY_TUNING.importsStopWeather.includes(f.kind) ? f.kind : null;
  }

  function stepEconDayBody(v, day) {
    const rate = ECONOMY_TUNING.recoverPerDay;
    const stopped = [];
    Object.keys(v.econ.islands).forEach(k => {
      const isl = v.econ.islands[k];
      if (!isl || !isl.stocks) return;
      isl.prevStocks = Object.assign({}, isl.stocks);
      if (Array.isArray(isl.shocks)) isl.shocks = isl.shocks.filter(x => x.untilDay === null || x.untilDay === undefined || x.untilDay >= day);
      if (isl.closed) return;
      const atlasIsl = window.UVP_SLICES ? window.UVP_SLICES.findIsland(isl.code || isl.locId || k) : null;
      const region = atlasIsl && typeof regionOfPlace === 'function' ? regionOfPlace(atlasIsl) : (isl.sea || 'Mar do Leste');
      const why = importsStoppedIn(region, day);
      const eq = isl.eq || isl.stocks;
      Object.keys(eq).forEach(g => {
        const cur = Number(isl.stocks[g]) || 0;
        const gap = (Number(eq[g]) || 0) - cur;
        if (!gap) return;
        // Sem carga chegando, o porto não repõe (mas a sobra continua a sair).
        if (gap > 0 && why) return;
        const stepAmt = Math.max(1, Math.round(Math.abs(gap) * rate));
        isl.stocks[g] = cur + Math.sign(gap) * Math.min(Math.abs(gap), stepAmt);
      });
      if (why) stopped.push(k);
    });
    v.econ.regionShocks = (v.econ.regionShocks || []).filter(x => x.untilDay === null || x.untilDay === undefined || x.untilDay >= day);
    const strike = v.econ.islands['LOC-004'] && (v.econ.islands['LOC-004'].shocks || []).some(x => x.id === 'greve-evt004');
    v.econ.strikeActiveEvt004 = Boolean(strike);
    v.worldSim.steelSurchargeActive = Boolean(strike);
    v.econ.contrabandHeat = clamp(v.econ.contrabandHeat - 1, 0, 100);
    return { ok: true, day, importsStopped: stopped };
  }

  /** Save antigo: equilíbrio por ilha, choques no lugar do priceMod solto, greve com prazo. */
  function migrateEconRev2(v, def) {
    const day = v.worldSim && v.worldSim.day ? v.worldSim.day : 1;
    Object.keys(v.econ.islands).forEach(k => {
      const isl = v.econ.islands[k];
      if (!isl || !isl.stocks) return;
      if (!isl.eq) {
        const d = def.econ.islands[k];
        const atlasIsl = window.UVP_SLICES ? window.UVP_SLICES.findIsland(isl.code || k) : null;
        isl.eq = Object.assign({}, d ? d.stocks : atlasIsl ? econDefaultsFor(atlasIsl).stocks : isl.stocks);
      }
      if (!Array.isArray(isl.shocks)) isl.shocks = [];
      if (isl.closed && !isl.shocks.some(x => x.id === 'destruida')) isl.shocks.push({ id: 'destruida', reason: 'Ilha destruída', mult: ECONOMY_TUNING.destroyedMult, fromDay: 1, untilDay: null });
      delete isl.priceMod;
      delete isl.baseMult;
    });
    if (v.econ.strikeActiveEvt004 && v.econ.islands['LOC-004'] && !v.econ.islands['LOC-004'].shocks.some(x => x.id === 'greve-evt004')) {
      addIslandShock(v.econ.islands['LOC-004'], { id: 'greve-evt004', reason: 'Greve da forja', mult: 1.25, goods: ['steel'], fromDay: day, untilDay: day + 19 });
    }
    if (!Array.isArray(v.econ.regionShocks)) v.econ.regionShocks = [];
    v.econ.rev = 2;
  }

  /** Põe um choque na ilha; o mesmo id substitui o anterior (não empilha a mesma causa). */
  function addIslandShock(isl, shock) {
    if (!Array.isArray(isl.shocks)) isl.shocks = [];
    const sh = Object.assign({ id: 'chq-' + shock.fromDay + '-' + isl.shocks.length, goods: null, untilDay: null }, shock);
    isl.shocks = isl.shocks.filter(x => x.id !== sh.id);
    isl.shocks.unshift(sh);
    if (isl.shocks.length > 12) isl.shocks.length = 12;
    return sh;
  }

  /**
   * Registro de economia de um lugar (LOC-xxx ou código do atlas). Ler não grava nada;
   * create=true grava o registro quando uma ação precisa mudar estoque, risco ou choque.
   * @param {string} key LOC-xxx, código ou nome
   * @param {boolean} [create]
   */
  function islandEconRecord(key, create) {
    const v = ensureState();
    if (!v) return null;
    const atlasIsl = window.UVP_SLICES ? window.UVP_SLICES.findIsland(key) : null;
    const k = atlasIsl ? String(atlasIsl.locId || atlasIsl.code).toUpperCase() : String(key || '').toUpperCase();
    if (v.econ.islands[k]) return v.econ.islands[k];
    if (!atlasIsl) return null;
    const rec = econDefaultsFor(atlasIsl);
    if (create) {
      // O estoque de ontem é o de equilíbrio (a tendência de hoje compara com ele).
      rec.prevStocks = Object.assign({}, rec.stocks);
      v.econ.islands[k] = rec;
    }
    return rec;
  }

  /**
   * Economia de um porto com o preço do dia aberto em partes (islandMarketView, módulo 02).
   * Mantém os campos de antes (baseMult, effectiveMult, priceMod, insuranceRatePct, steelPriceExample).
   */
  function getIslandEconomy(locId) {
    const v = ensureState();
    if (!v) return null;
    const m = islandMarketWithTrend(state, locId || v.voyage.currentLocId);
    if (!m) return null;
    const baseMult = m.baseMult;
    const insuranceRatePct = clamp(Math.round(2 + (baseMult >= 2.8 ? 4 : baseMult >= 1.5 ? 2 : baseMult > 1 ? 1 : 0)), 2, 6);
    const steel = m.goods.find(g => g.key === 'steel');
    return Object.assign(m, {
      priceMod: Number((m.effectiveMult / baseMult).toFixed(2)),
      insuranceRatePct,
      steelPriceExample: Math.round(85000 * m.effectiveMult * (steel ? steel.shock : 1))
    });
  }

  /** Preço de hoje de uma mercadoria num porto (padrão: o porto atual). */
  function priceOfGood(goodKey, locId) {
    const m = islandMarketView(state, locId || undefined);
    const g = m ? m.goods.find(x => x.key === goodKey) : null;
    return g ? g.price : null;
  }

  /**
   * Orçamento de abastecimento no porto atual: quantas unidades a compra leva, o preço do dia e o
   * que o porto tem. kind: 'water' ou 'supplies'; full=true enche até 100%.
   */
  function provisionQuote(kind, full) {
    const spec = ECONOMY_TUNING.provisions[kind];
    if (!spec) return { ok: false, msg: 'Mercadoria desconhecida.' };
    const m = islandMarketView(state);
    if (!m) return { ok: false, msg: 'Porto desconhecido.' };
    if (m.closed) return { ok: false, msg: m.name + ' está destruída; o porto não vende nada.' };
    const cur = kind === 'water' ? Number((state.survivalState || {}).water) || 0 : Number(state.meta.supplies) || 0;
    const wantPct = full ? Math.max(0, 100 - cur) : Math.min(spec.gainPct, Math.max(0, 100 - cur));
    const g = m.goods.find(x => x.key === spec.good);
    const units = Math.min(g.stock, Math.ceil(wantPct / spec.pctPerUnit));
    const gainPct = Math.min(wantPct, Math.round(units * spec.pctPerUnit));
    return { ok: true, kind, good: spec.good, item: g.item, unitPrice: g.price, units, gainPct, cost: units * g.price, stock: g.stock, port: m.name, code: m.code, short: units * spec.pctPerUnit < wantPct };
  }

  /** Compra no porto: tira do estoque da ilha e cobra pelo preço do dia (dentro da transação de quem chama). */
  function applyProvision(q) {
    const rec = islandEconRecord(q.code, true);
    rec.stocks[q.good] = Math.max(0, (Number(rec.stocks[q.good]) || 0) - q.units);
    state.meta.berries -= q.cost;
    if (q.kind === 'water') {
      if (state.survivalState) state.survivalState.water = Math.min(100, (Number(state.survivalState.water) || 0) + q.gainPct);
    } else {
      state.meta.supplies = Math.min(100, (Number(state.meta.supplies) || 0) + q.gainPct);
    }
  }

  /**
   * Abastece o navio no porto atual pelo preço do dia. kinds: ['water'], ['supplies'] ou os dois;
   * full=true enche até 100% (o porto vende só o que tem).
   */
  function buyProvisions(kinds, full) {
    const list = (Array.isArray(kinds) ? kinds : [kinds]).filter(k => ECONOMY_TUNING.provisions[k]);
    if (!list.length) return { ok: false, msg: 'Nada para comprar.' };
    const blocked = playerGate('buy_provisions');
    if (blocked) return blocked;
    return runTx('Abastecimento no porto (' + list.join(' e ') + ')', ['UVP_ECON_ENGINE', 'UVP_SYSTEMIC_ENGINES'], (tx) => {
      const quotes = list.map(k => provisionQuote(k, full));
      const bad = quotes.find(q => !q.ok);
      if (bad) return bad;
      const buy = quotes.filter(q => q.units > 0);
      if (!buy.length) return { ok: false, msg: quotes.every(q => q.stock === 0) ? 'O porto está sem estoque.' : 'Não cabe mais nada na despensa.' };
      const cost = buy.reduce((a, q) => a + q.cost, 0);
      if ((Number(state.meta.berries) || 0) < cost) return { ok: false, msg: 'Berries insuficientes (' + cost.toLocaleString('pt-BR') + ' B$).', cost };
      buy.forEach(applyProvision);
      const parts = buy.map(q => q.item + ' ×' + q.units + ' a ' + q.unitPrice.toLocaleString('pt-BR') + ' B$ (+' + q.gainPct + '%)');
      const msg = 'Abastecimento em ' + buy[0].port + ': ' + parts.join(', ') + '; total ' + cost.toLocaleString('pt-BR') + ' B$.' + (buy.some(q => q.short) ? ' O porto não tinha o bastante para encher.' : '');
      safeLedger('PORTO', msg);
      recordCauseSafe('PORT_TRADE', msg, ensureState().worldSim.day, [buy[0].code], ['UVP_ECON_ENGINE']);
      const priceIndex = islandMarketView(state).effectiveMult;
      if (tx) buy.forEach(q => tx.queueEvent('PORT_TRADE_EXECUTED', { kind: q.kind, unitCost: q.cost, units: q.units, unitPrice: q.unitPrice, priceIndex, code: q.code }, { sourceEngine: 'UVP_ECON_ENGINE' }));
      return { ok: true, msg, cost, quotes: buy };
    });
  }

  /**
   * Choque de evento numa ilha (chamado pela propagação de eventos do mundo, módulo 09): alta de
   * preço por alguns dias pela gravidade; luta na ilha gasta aço, pólvora e remédio do porto.
   */
  function applyEventShock(ref, kind, severity, reason) {
    const atlasIsl = window.UVP_SLICES ? window.UVP_SLICES.findIsland(ref) : null;
    if (!atlasIsl) return null;
    const v = ensureState();
    const day = v.worldSim.day;
    const sh = eventShockFor(kind, severity, day);
    if (!sh) return null;
    return runTx('Choque de preço em ' + atlasIsl.name, ['UVP_ECON_ENGINE'], () => {
      const rec = islandEconRecord(atlasIsl.code, true);
      const label = (sh.war ? 'Luta' : kind === 'paz' ? 'Paz' : 'Abalo') + ': ' + String(reason || kind).slice(0, 60);
      const out = addIslandShock(rec, { id: 'evt-' + day + '-' + npcHash32(String(reason || kind)), reason: label, mult: sh.mult, fromDay: sh.fromDay, untilDay: sh.untilDay, war: sh.war });
      if (sh.war) Object.keys(ECONOMY_TUNING.conflictDrain).forEach(g => { rec.stocks[g] = Math.max(0, (Number(rec.stocks[g]) || 0) - ECONOMY_TUNING.conflictDrain[g]); });
      return { ok: true, shock: out, code: atlasIsl.code };
    }, { persist: false });
  }

  /** Choque de uma região inteira (refugiados de ilha destruída). */
  function addRegionShock(region, reason, mult, days) {
    const v = ensureState();
    const day = v.worldSim.day;
    if (!Array.isArray(v.econ.regionShocks)) v.econ.regionShocks = [];
    v.econ.regionShocks.unshift({ region, reason, mult, fromDay: day, untilDay: day + days - 1 });
    if (v.econ.regionShocks.length > 12) v.econ.regionShocks.length = 12;
  }

  /** Ilha destruída (módulo 12): porto fechado, estoque zerado, o mar em volta encarece. */
  function destroyPort(ref) {
    const rec = islandEconRecord(ref, true);
    if (!rec) return null;
    rec.stocks.water = 0;
    rec.stocks.rations = 0;
    rec.closed = true;
    addIslandShock(rec, { id: 'destruida', reason: 'Ilha destruída', mult: ECONOMY_TUNING.destroyedMult, fromDay: ensureState().worldSim.day, untilDay: null });
    const atlasIsl = window.UVP_SLICES ? window.UVP_SLICES.findIsland(rec.code || ref) : null;
    const region = atlasIsl && typeof regionOfPlace === 'function' ? regionOfPlace(atlasIsl) : rec.sea;
    const t = ECONOMY_TUNING.refugeeShock;
    addRegionShock(region, 'Refugiados de ' + rec.name, t.mult, t.days);
    return rec;
  }

  function buyInsuranceOrg001(locId, cargoValueBerries) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('buy_insurance');
    if (blocked) return blocked;
    return runTx('Seguro marítimo ORG-001', ['UVP_ECON_ENGINE'], (tx) => {
      const econ = getIslandEconomy(locId);
      if (!econ) return { ok: false, msg: 'Porto inválido.' };
      const val = Math.max(10000, Number(cargoValueBerries || 100000));
      const ratePct = econ.insuranceRatePct; // strictly 2%..6%
      const premium = Math.round(val * (ratePct / 100));
      if ((state.meta.berries || 0) < premium) return { ok: false, msg: 'Falta dinheiro para o seguro (' + premium.toLocaleString('pt-BR') + ' B$).' };
      state.meta.berries -= premium;
      const policy = {
        id: 'SEG-' + (v.econ.insurancePolicies.length + 1),
        issuer: 'ORG-001',
        locId: econ.locId,
        insuredValue: val,
        ratePct,
        premium,
        day: v.worldSim.day,
        active: true
      };
      v.econ.insurancePolicies.unshift(policy);
      safeLedger('ECON-ORG001', `Apólice ${policy.id} (${ratePct}% · prêmio ${premium.toLocaleString('pt-BR')} B$) emitida em ${econ.locId}.`);
      recordCauseSafe('ECON_INSURANCE', `Apólice ${policy.id} emitida em ${econ.locId}`, v.worldSim.day, ['ORG-001', econ.locId], ['UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('ECON_INSURANCE_BOUGHT', { policyId: policy.id, locId: econ.locId, premium }, { sourceEngine: 'UVP_ECON_ENGINE' });
      else safeSave();
      safeUpdateHeader();
      return { ok: true, policy };
    });
  }

  function runNavalInspection(locId, manifestDeclared) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('naval_inspection');
    if (blocked) return blocked;
    return runTx('Inspeção naval portuária', ['UVP_ECON_ENGINE'], (tx) => {
      const econ = getIslandEconomy(locId);
      if (!econ) return { ok: false, msg: 'Porto inválido.' };
      const risk = clamp(econ.inspectionRiskPct + (manifestDeclared ? -20 : 25) + Math.round(v.econ.contrabandHeat * 0.3), 5, 98);
      const rollPct = Math.floor(detRand('insp|' + econ.locId + '|' + v.worldSim.day) * 100);
      const caught = !manifestDeclared && rollPct < risk;
      const fine = caught ? Math.round(45000 * econ.effectiveMult) : 0;
      if (caught && state.meta && typeof state.meta.berries === 'number') {
        state.meta.berries = Math.max(0, state.meta.berries - fine);
        v.econ.contrabandHeat = clamp(v.econ.contrabandHeat + 15, 0, 100);
      }
      const result = { day: v.worldSim.day, locId: econ.locId, manifestDeclared: Boolean(manifestDeclared), riskPct: risk, caught, fine };
      v.econ.inspections.unshift(result);
      safeLedger('ADUANA-V6', `${econ.locId}: inspeção naval (${caught ? 'MULTADA em ' + fine.toLocaleString('pt-BR') + ' B$' : 'liberada'}).`);
      recordCauseSafe('ECON_INSPECTION', `${econ.locId}: inspeção (${caught ? 'multa' : 'liberada'})`, v.worldSim.day, [econ.locId], ['UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('ECON_INSPECTION_RUN', result, { sourceEngine: 'UVP_ECON_ENGINE' });
      else safeSave();
      safeUpdateHeader();
      return { ok: true, result };
    });
  }

  function inspectItemForCounterfeit(itemId, useExpert) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('authenticate_item');
    if (blocked) return blocked;
    return runTx('Perícia de falsificação', ['UVP_ECON_ENGINE', 'UVP_MYSTERY_ENGINE'], (tx) => {
      const key = String(itemId || 'ITEM-015').toUpperCase();
      const isFake = key === 'ITEM-015';
      const detected = isFake && (useExpert !== false || detRand('fake|' + v.worldSim.day) > 0.35);
      const msg = isFake
        ? (detected
            ? 'Fruta pintada: o lacre não bate, e a cera é de contrabandista.'
            : 'Sem um perito, não dá para ter certeza. Num porto maior, alguém saberia dizer.')
        : 'O lacre confere. Nada de falso aqui.';
      const rec = { day: v.worldSim.day, itemId: key, isFake, detected, msg };
      v.econ.counterfeitChecks.unshift(rec);
      if (detected && window.UVP_MYSTERY_ENGINE) {
        window.UVP_MYSTERY_ENGINE.collectClue('MYS-007', 'Vestígio de lacre falso (ITEM-015) ligado à ORG-003.', 'Autenticação portuária');
      }
      safeLedger('ORG003-CHECK', msg);
      recordCauseSafe('ITEM_AUTHENTICATED', msg, v.worldSim.day, [key, 'ORG-003'], ['UVP_ECON_ENGINE', 'UVP_MYSTERY_ENGINE']);
      if (tx) tx.queueEvent('ITEM_AUTHENTICATED', rec, { sourceEngine: 'UVP_ECON_ENGINE' });
      else safeSave();
      return { ok: true, result: rec };
    });
  }

  window.UVP_ECON_ENGINE = Object.freeze({
    version: '6.1.0',
    priority: 'P2',
    seaMultipliers: SEA_MULT,
    stepDay: stepEconDay,
    getIslandEconomy,
    market: (ref) => islandMarketWithTrend(state, ref),
    priceOfGood,
    provisionQuote,
    buyProvisions,
    applyEventShock,
    destroyPort,
    ensureIslandRecord: (key) => islandEconRecord(key, true),
    tradeGoods,
    buyInsuranceOrg001,
    runNavalInspection,
    inspectItemForCounterfeit,
    codexItemPrice: (itemId, locId) => {
      const it = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.findCodexItem(itemId) : null;
      if (!it) return null;
      const econ = getIslandEconomy(locId || (ensureState() && ensureState().voyage.currentLocId) || 'LOC-001');
      const mult = econ ? econ.effectiveMult : 1;
      return { itemId: it.id, name: it.name, rank: it.tier, basePrice: it.price, price: Math.round(it.price * mult), mult };
    }
  });

  // --------
  // 7. UVP_CRAFT_ENGINE (P2 — Desgaste, Receitas Multiculturais & Manopla 1/1)
  // --------
  /**
   * Desgasta uma parte do navio. Roda dentro de transação: chamada solta abre
   * a sua; chamada de dentro de outra (combate, viagem) entra na transação dela.
   * @param {'hull'|'weapons'|'rigging'} part
   * @param {number} amount pontos de desgaste (mínimo 1)
   */
  function applyWear(part, amount) {
    const v = ensureState();
    if (!v) return;
    const key = ['hull', 'weapons', 'rigging'].includes(part) ? part : 'hull';
    return runTx('Desgaste de ' + key, ['UVP_CRAFT_ENGINE'], () => {
      // wear.hull é o dono do casco: meta.hull, shipParts.casco e o painel leem daqui (UVP_SLICES).
      v.craft.wear[key] = clamp(v.craft.wear[key] - Math.max(1, Number(amount || 3)), 10, 100);
      return { ok: true, part: key, wear: v.craft.wear[key] };
    }, { persist: false });
  }

  /** Preço e ganho do conserto na ilha de agora (porto e carpinteiro contam). @returns {{cost: number, gain: number}} */
  function repairQuote() {
    const econ = window.UVP_ECON_ENGINE.getIslandEconomy(ensureState().voyage.currentLocId);
    const cm = window.UVP_CREW_ENGINE.getCrewModifiers();
    return { cost: Math.round(18000 * (econ ? econ.effectiveMult : 1) * (cm ? cm.repairCostMult : 1)), gain: 20 + (cm ? Math.round(cm.repairGain) : 0) };
  }

  function repairPart(part) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('repair_ship');
    if (blocked) return blocked;
    return runTx('Reparo de ' + String(part || 'hull'), ['UVP_CRAFT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const key = ['hull', 'weapons', 'rigging'].includes(part) ? part : 'hull';
      const { cost, gain } = repairQuote();
      if ((state.meta.berries || 0) < cost) return { ok: false, msg: 'Saldo insuficiente para reparo (' + cost.toLocaleString('pt-BR') + ' B$).' };
      state.meta.berries -= cost;
      v.craft.wear[key] = clamp(v.craft.wear[key] + gain, 0, 100);
      safeLedger('FORJA-V6', `Manutenção de ${key} (+${gain}%, custo ${cost.toLocaleString('pt-BR')} B$).`);
      recordCauseSafe('CRAFT_REPAIR', `Manutenção de ${key} (-${cost} B$)`, v.worldSim.day, [v.voyage.currentLocId], ['UVP_CRAFT_ENGINE', 'UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('CRAFT_REPAIRED', { part: key, value: v.craft.wear[key], cost }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      else safeSave();
      safeUpdateHeader();
      return { ok: true, part: key, value: v.craft.wear[key], cost, gain };
    });
  }

  function craftMulticulturalGauntletRecipe() {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('craft_gauntlet');
    if (blocked) return blocked;
    return runTx('Forja multicultural da Manopla 1/1', ['UVP_CRAFT_ENGINE'], (tx) => {
      const inv = v.craft.inventory;
      const has7 = (inv['ITEM-007'] || 0) >= 1;
      const has8 = (inv['ITEM-008'] || 0) >= 1;
      const hasRes = (inv['RESINA-LOC-003'] || 0) >= 1;
      if (!has7 || !has8 || !hasRes) {
        return {
          ok: false,
          missing: { 'ITEM-007': !has7, 'ITEM-008': !has8, 'RESINA-LOC-003': !hasRes },
          msg: 'A receita pede ' + Object.values(CRAFT_MATERIALS.items).map(m => m.name.toLowerCase() + ' (' + atlasIsland(m.locId).name + ')').join(', ') + '.'
        };
      }
      inv['ITEM-007'] -= 1;
      inv['ITEM-008'] -= 1;
      inv['RESINA-LOC-003'] -= 1;
      v.craft.gauntlet.unlockedBlueprint = true;
      v.craft.crafted.unshift({ day: v.worldSim.day, recipe: 'Liga ITEM-007 + Cristal ITEM-008 + Resina LOC-003', output: 'Componente de Manopla (1/1)' });
      safeLedger('FORJA-V6', 'Receita multicultural concluída — pronto para evoluir estágio da ITEM-001 (1/1).');
      recordCauseSafe('CRAFT_RECIPE', 'Receita multicultural concluída (ITEM-001 1/1)', v.worldSim.day, ['ITEM-001', 'ITEM-007', 'ITEM-008', 'LOC-003'], ['UVP_CRAFT_ENGINE']);
      if (tx) tx.queueEvent('CRAFT_RECIPE_DONE', { itemId: 'ITEM-001' }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      else safeSave();
      return { ok: true, msg: 'Receita multicultural concluída! Estágio seguinte da Manopla 1/1 liberado.' };
    });
  }

  function evolveGauntlet1of1(targetStage) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const blocked = playerGate('evolve_gauntlet');
    if (blocked) return blocked;
    return runTx('Evolução da Manopla 1/1', ['UVP_CRAFT_ENGINE'], (tx) => {
      const g = v.craft.gauntlet;
      // Enforce absolute 1/1 canon lock
      g.uniqueCount = 1;
      g.maxInstances = 1;
      const wanted = (typeof targetStage === 'number') ? targetStage : g.stage + 1;
      if (wanted > g.stage + 1) {
        return { ok: false, blockedByLock: true, msg: 'Evolução travada: não é permitido pular estágios da Manopla Arcana 1/1.' };
      }
      if (wanted <= g.stage) {
        return { ok: false, msg: 'Manopla já atingiu esse estágio.' };
      }
      if (g.stage >= 4) {
        return { ok: false, msg: 'ITEM-001 (1/1) já está no estágio máximo.' };
      }
      if (wanted === 4 && !g.unlockedBlueprint) {
        return { ok: false, blockedByLock: true, msg: 'Estágio final exige concluir a receita ITEM-007 + ITEM-008 + resina de LOC-003.' };
      }
      g.stage = wanted;
      g.history.unshift({ day: v.worldSim.day, stage: g.stage, label: g.stageNames[g.stage] });
      safeLedger('MANOPLA-1/1', `ITEM-001 evoluiu para estágio ${g.stage}: ${g.stageNames[g.stage]} (unicidade 1/1 preservada).`);
      recordCauseSafe('GAUNTLET_EVOLVED', `ITEM-001 estágio ${g.stage}`, v.worldSim.day, ['ITEM-001'], ['UVP_CRAFT_ENGINE']);
      if (tx) tx.queueEvent('GAUNTLET_EVOLVED', { stage: g.stage, uniqueCount: 1 }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      else safeSave();
      return { ok: true, stage: g.stage, uniqueCount: 1, label: g.stageNames[g.stage] };
    });
  }

  /** A ilha já pode ceder outro material deste? (CRAFT_MATERIALS.everyDays) */
  function materialReady(v, matId) {
    const last = Number((v.craft.collectedDay || {})[matId]) || 0;
    return !last || v.worldSim.day - last >= CRAFT_MATERIALS.everyDays;
  }

  /** Material raro que dá para tirar da ilha do capitão agora, ou null. Só leitura. */
  function materialHere() {
    const v = ensureState();
    const here = v && !v.voyage.active ? atlasIsland(state.islandCode) : null;
    if (!here || !here.locId) return null;
    const id = Object.keys(CRAFT_MATERIALS.items).find(k => CRAFT_MATERIALS.items[k].locId === here.locId && materialReady(v, k));
    return id ? { id, ...CRAFT_MATERIALS.items[id] } : null;
  }

  function collectMaterial(matId) {
    const v = ensureState();
    if (!v) return { ok: false };
    const blocked = playerGate('collect_material');
    if (blocked) return blocked;
    return runTx('Coleta de material (' + matId + ')', ['UVP_CRAFT_ENGINE'], (tx) => {
      const def = CRAFT_MATERIALS.items[matId];
      if (!def) return { ok: false, msg: 'Material inválido.' };
      const here = atlasIsland(state.islandCode);
      if (!here || here.locId !== def.locId) return { ok: false, code: 'NOT_HERE', msg: def.name + ' só existe em ' + atlasIsland(def.locId).name + '.' };
      if (!materialReady(v, matId)) return { ok: false, code: 'TOO_SOON', msg: 'Ainda não há outro ' + def.name.toLowerCase() + ' para tirar daqui.' };
      v.craft.inventory[matId] = (v.craft.inventory[matId] || 0) + 1;
      if (!v.craft.collectedDay) v.craft.collectedDay = {};
      v.craft.collectedDay[matId] = v.worldSim.day;
      if (tx) tx.queueEvent('MATERIAL_COLLECTED', { matId, qty: v.craft.inventory[matId] }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      else safeSave();
      return { ok: true, matId, name: def.name, qty: v.craft.inventory[matId] };
    });
  }

  window.UVP_CRAFT_ENGINE = Object.freeze({
    version: '6.0.0',
    priority: 'P2',
    applyWear,
    repairPart,
    repairQuote,
    collectMaterial,
    materialHere,
    upgradeShip,
    orderForge,
    takeForgeOrder,
    portView,
    portOffers,
    portAct,
    beastLore,
    beastsOf: (sea) => beastsOf(sea),
    codexBeasts: (sea, opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.codexBeastsOf(sea, opts) : []),
    craftMulticulturalGauntletRecipe,
    evolveGauntlet1of1,
    getState: () => { const v = ensureState(); return v ? v.craft : null; }
  });

  // --------
  // 8. UVP_VOYAGE_ENGINE (P2 — Logística, Consumo Água/Comida, Fadiga & Rotas)
  // --------
  /** Ilha do atlas por código, LOC-xxx, nome ou objeto (mapa único). */
  function atlasIsland(ref) {
    return window.UVP_SLICES ? window.UVP_SLICES.findIsland(ref) : null;
  }
  /** Chave de lugar usada por economia, NPCs e eventos: o LOC da ilha de marco ou o código. */
  function placeKey(isl) {
    return isl ? String(isl.locId || isl.code).toUpperCase() : '';
  }

  /**
   * Rotas conhecidas do banco colossal (lore), com dias e riscos recalculados pelo atlas.
   * Servem de sugestão; a viagem aceita qualquer par de ilhas do atlas (planVoyage).
   */
  function getStructuredRoutes() {
    const db = getDb();
    const raw = (db && Array.isArray(db.routes)) ? db.routes : [];
    const list = [];
    raw.forEach((r, idx) => {
      const from = atlasIsland(parseLocId(r.from));
      const to = atlasIsland(parseLocId(r.to));
      if (!from || !to) return;
      const leg = voyageLegBetween(from, to);
      if (!leg.ok) return;
      const base = { days: leg.days, difficulty: leg.difficulty, cargo: r.cargo, weatherRiskPct: leg.weatherRiskPct, ambushRiskPct: leg.ambushRiskPct };
      list.push(Object.assign({ id: 'RT-' + (idx + 1), fromId: placeKey(from), toId: placeKey(to), fromName: from.name, toName: to.name }, base));
      list.push(Object.assign({ id: 'RT-' + (idx + 1) + 'R', fromId: placeKey(to), toId: placeKey(from), fromName: to.name, toName: from.name }, base));
    });
    return list;
  }

  /** Preço de um lugar no barco dos outros. Sem dinheiro para pagar, o capitão trabalha no convés. */
  function passageFor(days) {
    const price = Math.round(days) * SHIP_RULES.passagePerDay;
    return { price, work: (Number(state.meta.berries) || 0) < price };
  }

  /** Entrega um navio a quem não tem (dentro da transação de quem chama). Devolve o nome, ou null. */
  function gainShip(how, hull, tx) {
    if (hasOwnShip()) return null;
    const v = ensureState();
    const name = SHIP_RULES.names[Math.floor(detRand('navio|' + (state.meta.campaignSeed || state.meta.captainName || '')) * SHIP_RULES.names.length)];
    state.meta.shipName = name;
    // Barco novo com o nome de um antigo não herda a obra dele.
    if (v.craft.ships) delete v.craft.ships[name];
    v.craft.wear.hull = hull;
    safeLedger('NAVIO', 'O bando tem navio: ' + name + ' (' + how + ', casco ' + hull + '%).');
    recordCauseSafe('SHIP_GAINED', name + ': ' + how, v.worldSim.day, [state.islandCode || ''], ['UVP_VOYAGE_ENGINE']);
    if (tx) tx.queueEvent('SHIP_GAINED', { name, how, hull }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
    return name;
  }

  /** Compra um barco usado no porto. */
  function buyBoat() {
    const blocked = playerGate('buy_boat');
    if (blocked) return blocked;
    if (hasOwnShip()) return { ok: false, code: 'HAS_SHIP', msg: 'O bando já tem navio: ' + shipDisplayName() + '.' };
    if ((Number(state.meta.berries) || 0) < SHIP_RULES.boatPrice) {
      return { ok: false, code: 'COST-BERRIES', msg: 'O barco mais barato do porto sai por ' + formatBerries(SHIP_RULES.boatPrice) + ', e a bolsa tem ' + formatBerries(Number(state.meta.berries) || 0) + '.' };
    }
    return runTx('Compra de barco', ['UVP_VOYAGE_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      state.meta.berries -= SHIP_RULES.boatPrice;
      const name = gainShip('comprado no porto', SHIP_RULES.boughtHull, tx);
      if (!tx) safeSave();
      return { ok: true, name, cost: SHIP_RULES.boatPrice, prose: 'O vendedor jura que o ' + name + ' boia. Boia mesmo, um pouco torto para a esquerda.', note: 'Navio: ' + name + ' (-' + formatBerries(SHIP_RULES.boatPrice) + ', casco ' + SHIP_RULES.boughtHull + '%).' };
    });
  }

  /** Save de antes desta regra: quem já navegou ou já fechou o arco 1 tinha navio, só faltava o nome. */
  function grantOldSaveShip() {
    const v = ensureState();
    if (!v || !state.started || hasOwnShip()) return false;
    // Viagem gravada sem passage é de antes da regra: agora toda viagem diz se foi de carona (objeto) ou não (null).
    const sailed = [v.voyage.active].concat(v.voyage.completed).some(t => t && t.passage === undefined);
    const arc = v.arc1 && v.arc1.milestones;
    if (!sailed && !(arc && (arc.gancho || arc.tesouro))) return false;
    state.meta.shipName = SHIP_RULES.names[Math.floor(detRand('navio|' + (state.meta.campaignSeed || state.meta.captainName || '')) * SHIP_RULES.names.length)];
    return true;
  }

  // ---- Navegação: agulha, Agulha Eterna e revestimento (NAV_RULES) ----

  /** Save de antes desta regra não tem `nav`: grantOldSaveNeedle completa ao carregar. */
  function voyageNav() {
    const v = ensureState();
    if (!v.voyage.nav) v.voyage.nav = { eternal: [], coated: false, parts: {} };
    return v.voyage.nav;
  }

  /** O que o bando tem para navegar, no formato de voyageBlockFor. */
  function navGear() {
    const v = ensureState();
    const nav = v.voyage.nav || { eternal: [], coated: false };
    return { logPose: String(state.logPose || 'Nenhum'), eternal: nav.eternal.slice(), coated: Boolean(nav.coated), hull: Number(v.craft.wear.hull) || 0 };
  }

  /** Save antigo que já estava na Grande Linha, no fundo ou no Novo Mundo chegou lá com o equipamento certo. */
  function grantOldSaveNeedle() {
    const v = ensureState();
    if (!v || !state.started || v.voyage.nav) return false;
    const nav = voyageNav();
    const seas = [atlasIsland(state.islandCode), v.voyage.active && atlasIsland(v.voyage.active.toCode)].filter(Boolean).map(i => i.sea);
    const deep = seas.includes('Ilha dos Homens-Peixe');
    if (seas.includes('Novo Mundo')) state.logPose = NAV_RULES.needleBySea['Novo Mundo'];
    else if (deep || seas.includes('Grande Linha')) state.logPose = NAV_RULES.needleBySea['Grande Linha'];
    nav.coated = deep;
    return true;
  }

  /** Preço no porto: o valor de base ajustado pelo mar, arredondado para a centena. */
  function navPrice(kind, sea) {
    return Math.round(NAV_RULES.prices[kind] * getSeaMult(sea) / 100) * 100;
  }

  /**
   * O que o porto vende para navegar (só leitura): só aparece o que serve daqui para a frente e o bando não tem.
   * @returns {Array<{id: string, kind: string, code?: string, name: string, price: number, hint: string}>}
   */
  function navShop() {
    const v = ensureState();
    const here = v && !v.voyage.active ? atlasIsland(state.islandCode) : null;
    if (!here || !hasOwnShip()) return [];
    const region = regionOfPlace(here);
    if (region === 'Inferno' || (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(here))) return [];
    const gear = navGear();
    const out = [];
    const add = (id, kind, name, hint, code) => out.push(Object.assign({ id, kind, name, hint, price: navPrice(kind, here.sea) }, code ? { code } : {}));
    const deep = region === 'Ilha dos Homens-Peixe';
    const strange = Boolean(NAV_RULES.needleBySea[here.sea]);
    if (gear.logPose === 'Nenhum' && here.sea !== 'Novo Mundo') add('log-pose', 'logPose', 'Ponteiro de Rota', 'Segue a Grande Linha de ilha em ilha.');
    if (gear.logPose !== 'Ponteiro de Rota do Novo Mundo' && (deep || here.sea === 'Novo Mundo')) add('log-pose-nm', 'logPoseNovoMundo', 'Ponteiro de Rota do Novo Mundo', 'Três agulhas: a que treme mais é a ilha mais perigosa.');
    const pos = atlasPos(here);
    const diveDoor = deep || (region === 'Grande Linha' && pos >= NAV_RULES.diveFromPos) || (region === 'Novo Mundo' && pos <= NAV_RULES.diveToPos);
    if (!gear.coated && diveDoor) add('revestimento', 'revestimento', 'Revestimento do casco', 'Uma descida à Ilha dos Homens-Peixe e a volta à superfície.');
    if (!strange && !deep) return out;
    // Poses prontas: ilhas do mesmo mar sorteadas pelo porto (do fundo, ilhas do Novo Mundo), mais a que a história pede.
    const seaFor = deep ? 'Novo Mundo' : here.sea;
    const pool = baseIslandsOfRegion(seaFor).filter(i => !i.rumorOnly && i.code !== here.code);
    const codes = [];
    for (let k = 0; k < NAV_RULES.eternalPerPort && pool.length; k++) codes.push(pool[npcHash32('pose|' + here.code + '|' + k) % pool.length].code);
    const a = v.arcs;
    const wanted = a && a.current && arcsHere() ? arcsNextDestination(a) : null;
    if (wanted) {
      const block = planVoyage(null, wanted.code).block;
      if (block && block.code === 'NEEDLE_FAR') codes.unshift(wanted.code);
    }
    Array.from(new Set(codes)).filter(c => !gear.eternal.includes(c) && !(window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(c)))
      .forEach(c => add('pose-' + c, 'poseEterna', 'Agulha Eterna de ' + atlasIsland(c).name, 'Aponta sempre para lá, de qualquer distância.', c));
    if (strange && !gear.eternal.includes(here.code)) add('gravar', 'gravarPose', 'Gravar uma Agulha Eterna daqui', 'Para poder voltar direto a esta ilha.', here.code);
    return out;
  }

  /** Compra uma linha de navShop: cobra e entrega na mesma transação. */
  function buyNavGear(id) {
    const blocked = playerGate('buy_nav_gear');
    if (blocked) return blocked;
    const it = navShop().find(x => x.id === id);
    if (!it) return { ok: false, code: 'NOT_FOR_SALE', msg: 'Este porto não vende isso para o bando agora.' };
    const have = Number(state.meta.berries) || 0;
    if (have < it.price) return { ok: false, code: 'COST-BERRIES', msg: it.name + ' custa ' + formatBerries(it.price) + ', e a bolsa tem ' + formatBerries(have) + '.' };
    return runTx('Compra de navegação: ' + it.name, ['UVP_VOYAGE_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const nav = voyageNav();
      state.meta.berries -= it.price;
      if (it.kind === 'logPose' || it.kind === 'logPoseNovoMundo') state.logPose = it.name;
      else if (it.kind === 'revestimento') nav.coated = true;
      else nav.eternal.push(it.code);
      safeLedger('NAVEGAÇÃO', it.name + ' comprado por ' + formatBerries(it.price) + '.');
      if (tx) tx.queueEvent('NAV_GEAR_BOUGHT', { id: it.id, kind: it.kind, code: it.code || null, price: it.price }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
      else safeSave();
      const prose = {
        logPose: 'A agulha treme dentro do vidro, escolhe um lado e não discute mais.',
        logPoseNovoMundo: 'São três agulhas, e as três discordam. O vendedor diz que é assim mesmo.',
        revestimento: 'Uma bolha de resina engole o casco inteiro, e o navio parece dormir dentro dela.',
        poseEterna: 'O vidro traz um nome gravado, e a agulha aponta para ele como cachorro que ouviu o dono.',
        gravarPose: 'O relojoeiro do porto prende a agulha nesta ilha para sempre.'
      }[it.kind];
      return { ok: true, id: it.id, kind: it.kind, name: it.name, cost: it.price, prose, note: it.name + ' (-' + formatBerries(it.price) + ').' };
    });
  }

  // ---- Partes da ilha: ruína, gruta e vila escondida (ISLAND_PART_KINDS) ----

  /** As partes da ilha onde o bando está e o dia em que cada uma foi explorada (só leitura). */
  function partsHere() {
    const v = ensureState();
    const here = v && !v.voyage.active ? atlasIsland(state.islandCode) : null;
    if (!here) return [];
    const done = ((v.voyage.nav && v.voyage.nav.parts) || {})[here.code] || {};
    return islandParts(here).map(p => Object.assign({}, p, { exploredDay: Number(done[p.id]) || 0 }));
  }

  /**
   * Explora uma parte da ilha: gasta dias e mantimentos e paga uma vez só.
   * @param {string} id parte (ISLAND_PART_KINDS)
   * @param {{inScene?: boolean}} [opts] na cena, quem passa as horas é a própria cena (`hours` no resultado)
   */
  function explorePart(id, opts) {
    const blocked = playerGate('explore_part');
    if (blocked) return blocked;
    const part = partsHere().find(p => p.id === id);
    if (!part) return { ok: false, code: 'NO_PART', msg: 'Esta ilha não tem esse lugar.' };
    if (part.exploredDay) return { ok: false, code: 'ALREADY_DONE', msg: part.name + ' já foi vista de ponta a ponta.' };
    const food = Number(state.meta.supplies) || 0;
    if (food < part.supplies) return { ok: false, code: 'COST-SUPPLIES', msg: 'Ir até lá gasta ' + part.supplies + '% dos mantimentos, e o bando tem ' + food + '%.' };
    const here = atlasIsland(state.islandCode);
    const K = ISLAND_PART_KINDS[part.kind];
    return runTx('Exploração: ' + part.name, ['UVP_VOYAGE_ENGINE', 'UVP_WORLD_SIM', 'UVP_PROCEDURAL_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const nav = voyageNav();
      if (!nav.parts[here.code]) nav.parts[here.code] = {};
      nav.parts[here.code][part.id] = livingDay();
      state.meta.supplies = food - part.supplies;
      const got = [];
      const roll = npcRng(livingSeed() + '|parte|' + here.code + '|' + part.id);
      const [lo, hi] = K.berries;
      const money = Math.round((lo + roll() * (hi - lo)) * getSeaMult(here.sea) / 100) * 100;
      if (money) { state.meta.berries = (Number(state.meta.berries) || 0) + money; got.push('+' + formatBerries(money)); }
      if (K.finds === 'peca') {
        const it = window.UVP_PROCEDURAL_ENGINE.generateProceduralItem({ salt: 'parte-' + here.code, toChest: true });
        if (it.ok) got.push('no baú: ' + it.item.name + ', rank ' + it.item.tier);
      }
      if (K.finds === 'agua' && state.survivalState) { state.survivalState.water = 100; got.push('barris de água cheios'); }
      const fruit = K.finds === 'peca' ? findFruit('ruina', here.code + '|' + part.id, tx) : null;
      if (fruit) got.push('uma Fruta do Diabo: ' + fruit.name + ', rank ' + fruit.rank);
      let who = null;
      if (K.finds === 'gente') {
        const n = window.UVP_PROCEDURAL_ENGINE.generateLocalNpc({ salt: 'parte-' + here.code });
        if (n.ok) { who = n.npc.name; got.push('conheceu ' + who + ', ' + n.npc.role); }
        noteIslandStanding(here.code, 5, 'O bando dividiu a mesa em ' + part.name + '.');
        got.push('a ilha gosta mais do bando');
      }
      if (!opts || !opts.inScene) {
        const t = advanceDays(part.days, 'Explorando ' + part.name);
        if (!t.ok) return t;
      }
      const note = part.name + ' explorada em ' + part.days + ' dia(s), mantimentos -' + part.supplies + '%' + (got.length ? ': ' + got.join('; ') : '') + '.';
      safeLedger('EXPLORAÇÃO', note);
      if (tx) tx.queueEvent('ISLAND_PART_EXPLORED', { code: here.code, part: part.id, days: part.days }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
      else safeSave();
      return { ok: true, part: part.id, name: part.name, days: part.days, hours: part.days * 24, found: got, who, prose: K.go + ' ' + K.after, note };
    });
  }

  // ---- Rota: tempo no caminho, perigo e próxima parada ----

  /**
   * O tempo que dá para ver no caminho (só leitura): os próximos dias de cada região da rota. Sem Navegador,
   * só hoje; com ele, WEATHER_TUNING.forecastDaysWithNavigator dias.
   */
  function seaOutlook(path, days, route) {
    const sight = ((state.crew || []).some(m => (memberClass(m) || {}).classId === 'navegador' && !m.captured)) ? WEATHER_TUNING.forecastDaysWithNavigator : 1;
    const mult = route === 'contorno' ? NAV_RULES.detourWeatherMult : 1;
    const seen = [];
    let late = 0;
    for (let i = 0; i < Math.min(sight, days); i++) {
      const region = voyageRegionNow({ path, totalDays: days, daysRemaining: days - i });
      const f = weatherIn(region, livingDay() + i);
      seen.push({ day: livingDay() + i, region, kind: f.kind, label: f.label, bad: Boolean(f.bad), slow: f.speed < 1 });
      if (f.speed < 1) late += (1 - f.speed) * mult;
    }
    return { seen, lateDays: Math.round(late), rough: seen.some(d => d.bad) };
  }

  /**
   * Uma região do mapa vista daqui (só leitura): regra, faixa de rank, tempo de hoje e o que falta ao bando.
   * @param {string} region chave de REGION_DIFFICULTY.regions
   */
  function seaReport(region) {
    const r = REGION_DIFFICULTY.regions[region];
    const here = atlasIsland(state.islandCode);
    if (!r || !here) return null;
    const from = regionOfPlace(here);
    const gear = navGear();
    const own = hasOwnShip();
    const inside = from === region;
    const needs = [];
    const need = (label, ok) => needs.push({ label, ok: Boolean(ok) });
    if (!inside) need('Navio próprio', own);
    if (own && (region === 'Ilha dos Homens-Peixe' || region === 'Novo Mundo') && !inside) need('Revestimento do casco', gear.coated || (region === 'Novo Mundo' && from === 'Ilhas do Céu' && here.sea === region));
    if (own && NAV_RULES.needleBySea[region]) need(NAV_RULES.needleBySea[region], needleWorksIn(gear.logPose, region));
    if (own && region === 'Ilhas do Céu' && !inside) need('Casco em ' + NAV_RULES.skyHullMin + '% ou mais', gear.hull >= NAV_RULES.skyHullMin);
    if (own && region === 'Portal do Inferno' && !inside) need('Ponteiro de Rota', needleWorksIn(gear.logPose, 'Grande Linha'));
    if (region === 'Inferno' && !inside) need('Estar no Portal do Inferno', from === 'Portal do Inferno');
    const w = weatherIn(region);
    const effects = [];
    if (w.speed < 1) effects.push('atrasa a viagem');
    if (w.speed > 1) effects.push('empurra o navio');
    if (NAV_RULES.driftPct[w.kind]) effects.push('pode tirar o navio do rumo');
    if (w.hullWear > 0) effects.push('castiga o casco');
    if (w.closesPort) effects.push('fecha o porto');
    return {
      region, label: r.label, min: r.min, max: r.max, rule: REGION_SEA_RULES[region], here: inside, needs,
      islands: islandsOfRegion(region).length,
      weather: { kind: w.kind, label: w.label, bad: Boolean(w.bad) || w.speed < 1, effects }
    };
  }

  /** Perigo de uma rota em palavra, pelos riscos do plano e pelo tempo que já se vê. */
  /** De quem é o mar de um caminho: a força com mais gente na região do meio. */
  function seaOwner(path) { return presenceIn(path[Math.floor(path.length / 2)])[0] || null; }

  /** O atalho pedido entre duas ilhas, se ele existir. É da carta, não do dia: o mesmo par de ilhas responde sempre igual. */
  function shortcutBetween(from, to, path, id) {
    const S = SEA_ROUTES[id];
    if (!S || !S.label || (id === 'dono' && !seaOwner(path))) return null;
    return npcHash32(['atalho', livingSeed(), id].concat([from.code, to.code].sort()).join('|')) % 100 < S.pct ? S : null;
  }

  /** Os atalhos perigosos até uma ilha, com os dias e o risco de cada um. Só leitura. @returns {Array<{id: string, label: string, hint: string, plan: object}>} */
  function routesFor(toRef) {
    const straight = planVoyage(null, toRef);
    if (!straight.ok || straight.block || !hasOwnShip() || straight.days < SEA_ROUTES.minDays) return [];
    return ['tempestade', 'recife', 'dono'].map(id => ({ id, label: SEA_ROUTES[id].label, hint: SEA_ROUTES[id].hint, plan: planVoyage(null, toRef, { route: id }) }))
      .filter(r => r.plan.route === r.id && r.plan.days < straight.days);
  }

  /** Para quantos dias de mar dá o que está no barril e na despensa. */
  function provisionDays(waterPerDay, foodPerDay) {
    const s = state.survivalState || {};
    return { water: Math.floor((Number(s.water) || 0) / waterPerDay), food: Math.floor((Number(state.meta.supplies) || 0) / foodPerDay) };
  }

  /** O que já acabou a bordo do próprio navio em alto-mar, em palavras. [] = não falta nada. */
  function wantsAboard() {
    const vg = ensureState().voyage.active;
    if (!vg || vg.passage || !hasOwnShip()) return [];
    const water = Math.min(Number((state.survivalState || {}).water) || 0, Number.isFinite(vg.waterLeft) ? vg.waterLeft : 100);
    return [water <= PROVISION_RULES.dry ? 'Sem água' : '', (Number(state.meta.supplies) || 0) <= PROVISION_RULES.dry ? 'Sem comida' : ''].filter(Boolean);
  }

  /** Remédio no porão, usado em alto-mar: tira um e diz se tinha. Em terra ninguém fica sem curativo. Dentro de transação. */
  function useMedicine() {
    if (!onOwnDeck()) return true;
    if (!holdView().goods.medicine) return false;
    holdMove('medicine', -1);
    return true;
  }

  /** O que o caminho escolhido e o casco cobram num dia de mar. Dentro de transação. @returns {string[]} incidentes */
  function hardSeaDay(vg, region, cm, wearOf, tx) {
    const v = ensureState();
    const day = v.worldSim.day;
    const S = SEA_ROUTES[vg.route];
    const out = [];
    // Quem foi barrado e não respondeu leva a resposta dos outros.
    if (vg.hail && vg.hail.day < day) {
      vg.hail = null;
      out.push('O navio barrado não parou nem correu: uma salva pegou o casco (-' + hitShip('hull', SEA_FIGHT_RULES.hail.ignored) + '%)');
    }
    if (vg.route === 'tempestade') {
      window.UVP_CRAFT_ENGINE.applyWear('hull', wearOf(S.hull));
      window.UVP_CRAFT_ENGINE.applyWear('rigging', wearOf(S.rigging));
      v.voyage.crewFatigue = clamp(v.voyage.crewFatigue + S.fatigue, 0, 100);
      out.push('Por dentro da tempestade (-' + wearOf(S.hull) + '% casco, -' + wearOf(S.rigging) + '% velame)');
    }
    if (vg.route === 'recife' && detRand('recife|' + vg.toLocId + '|' + day) * 100 < S.hitPct * (cm ? cm.weatherRiskMult : 1)) out.push('Um recife raspou o casco (-' + hitShip('hull', S.hit) + '%)');
    if (vg.route === 'dono' && mayHail(vg) && detRand('dono|' + vg.toLocId + '|' + day) * 100 < S.hailPct) out.push(raiseHail(vg, 'dono', region));
    const L = SEA_FIGHT_RULES.leak;
    if (v.craft.wear.hull < L.below && !crewHas('carpinteiro')) {
      const lost = hitShip('hull', L.perDay);
      if (lost) out.push('O casco faz água (-' + lost + '%)');
    }
    if (v.craft.wear.hull <= 0) out.push(sinkShip('afundou em alto-mar', null, tx));
    return out;
  }

  /** Barram o navio uma vez por viagem, e nunca no arco 1, na crise de um arco, com o bando preso ou com o capitão de cama, que não teria como responder. */
  function mayHail(vg) {
    const inBed = (state.injuries || []).some(i => i && i.target === 'Capitão' && i.cause !== 'COMBAT_MARK' && !i.permanent);
    return !vg.passage && !vg.hailed && !inBed && shipMaySink() && quietDays();
  }

  /** Alguém corta a proa. O capitão responde na cena (hailNow, answerHail). Dentro de transação. @returns {string} incidente */
  function raiseHail(vg, kind, region) {
    vg.hailed = true;
    const day = livingDay();
    const ranks = RAID_RULES.guard[region] || RAID_RULES.guard.calmo;
    const fac = kind === 'dono' ? seaOwner([region]) || { name: 'quem manda aqui' } : null;
    const npc = hireFighter('cerco|' + livingSeed() + '|' + day, ranks, fac ? 'Patrulha, a serviço de ' + fac.name : 'Pirata de emboscada', { allowAtSea: true });
    if (!npc) return '';
    vg.hail = { kind, npcId: npc.id, day, toll: SEA_FIGHT_RULES.hail.toll[npc.rank] || SEA_FIGHT_RULES.hail.toll.D, fac: fac ? fac.name : '' };
    return npc.name + ' barrou o navio';
  }

  /** Quem está barrando o navio agora. null = caminho livre. */
  function hailNow() {
    const vg = ensureState().voyage.active;
    const npc = vg && vg.hail && !vg.passage ? findKnownNpc(vg.hail.npcId) : null;
    return npc && canFace(npc.id) ? Object.assign({ npc }, vg.hail) : null;
  }

  function hailLines(key, h) { return SEA_HAIL_LINES[key].map(x => x.split('{foe}').join(h.npc.name).split('{ship}').join(state.meta.shipName).split('{cap}').join(captainDisplayName()).split('{fac}').join(h.fac)); }

  /** Lutar, pagar ou fugir de quem barrou o navio. Fugir depende das velas, não da sorte. */
  function answerHail(choice) {
    const h = hailNow();
    if (!h) return { ok: false, msg: 'Ninguém está no caminho do navio.' };
    const R = SEA_FIGHT_RULES.hail;
    if (choice === 'pagar' && Number(state.meta.berries) < h.toll) return { ok: false, msg: h.npc.name + ' quer ' + formatBerries(h.toll) + ', e a bolsa não tem.' };
    const blocked = playerGate('port_act');
    if (blocked) return blocked;
    return runTx('Navio barrado: ' + choice, ['UVP_VOYAGE_ENGINE', 'UVP_CRAFT_ENGINE', 'UVP_CREW_ENGINE'], (tx) => {
      const v = ensureState();
      v.voyage.active.hail = null;
      if (tx) tx.queueEvent('SHIP_HAILED', { kind: h.kind, how: choice, day: livingDay() }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
      if (choice === 'lutar') return Object.assign(openChallenge(h.npc, 'cerco'), { hours: 1, lines: hailLines(h.kind, h).slice(0, 1).concat(captainDisplayName() + ' não paga e não corre. Do outro lado, ' + h.npc.name + ' suspira e manda abrir as portinholas.'), note: 'Combate no mar com ' + h.npc.name + ', rank ' + h.npc.rank + '. O navio também apanha.' });
      if (choice === 'pagar') {
        state.meta.berries -= h.toll;
        const felt = crewFeels({ prudente: 1, orgulhoso: -2, impulsivo: -2 }, 'O capitão pagou para passar.');
        return { ok: true, hours: 1, lines: hailLines('pagar', h), note: 'Passagem paga: ' + formatBerries(h.toll) + '. ' + felt };
      }
      const clean = Number(v.craft.wear.rigging) >= R.fleeRigging;
      const lost = hitShip(clean ? 'rigging' : 'hull', clean ? R.fleeWear : R.volley);
      if (v.craft.wear.hull <= 0) return { ok: true, hours: 2, lines: SEA_FIGHT_LINES.sunk.map(x => x.split('{ship}').join(state.meta.shipName)), note: sinkShip('afundou fugindo de ' + h.npc.name, h.npc.id, tx) };
      return { ok: true, hours: 2, lines: hailLines(clean ? 'fugiu' : 'varado', h), note: clean ? 'Fuga limpa: velas -' + lost + '%.' : 'Com as velas abaixo de ' + R.fleeRigging + '%, a salva pegou: casco -' + lost + '%.' };
    });
  }

  function dangerWord(weatherPct, ambushPct, rough) {
    const n = weatherPct + ambushPct + (rough ? 15 : 0);
    return n < 35 ? 'Baixo' : n < 60 ? 'Médio' : n < 95 ? 'Alto' : 'Extremo';
  }

  /**
   * A próxima parada no rumo de uma ilha (só leitura): ela mesma, se já dá para ir, ou a ilha que a agulha
   * alcança mais perto dela. null = falta equipamento ou navio, e nenhuma parada resolve.
   */
  function nextStopToward(ref) {
    const here = atlasIsland(state.islandCode);
    const dest = atlasIsland(ref);
    if (!here || !dest || here.code === dest.code) return null;
    const gear = navGear();
    const own = hasOwnShip();
    const open = (isl) => {
      const leg = voyageLegBetween(here, isl);
      return leg.ok && !voyageBlockFor(leg, own, gear) && !(window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(isl));
    };
    if (open(dest)) return { code: dest.code, name: dest.name, final: true };
    const deep = (isl) => isl.sea === 'Ilha dos Homens-Peixe';
    let sea = dest.sea;
    let pos = atlasPos(dest);
    if (here.sea === 'Grande Linha' && (dest.sea === 'Novo Mundo' || deep(dest))) { sea = 'Grande Linha'; pos = 400; }
    else if (here.sea === 'Novo Mundo' && dest.sea !== 'Novo Mundo') { sea = 'Novo Mundo'; pos = 1; }
    else if (!NAV_RULES.needleBySea[here.sea] && !deep(here) && (dest.sea === 'Novo Mundo' || deep(dest))) { sea = 'Grande Linha'; pos = 400; }
    else if (dest.sea === 'Inferno') { sea = 'Grande Linha'; pos = 13; }
    if (!NAV_RULES.needleBySea[sea]) return null;
    // Sem navio, dá para seguir de carona, mas nenhum barco de passagem muda de mar.
    if (!own && here.sea !== sea) return null;
    // No fim do mar, a parada seguinte é a descida.
    const down = atlasIsland('HP-001');
    if (sea !== dest.sea && !deep(here) && down.code !== here.code && open(down)) return { code: down.code, name: down.name, final: false };
    const far = here.sea === sea ? Math.abs(atlasPos(here) - pos) : Infinity;
    const best = islandsOfRegion(sea).filter(i => !i.rumorOnly && i.code !== here.code && Math.abs(atlasPos(i) - pos) < far)
      .sort((a, b) => Math.abs(atlasPos(a) - pos) - Math.abs(atlasPos(b) - pos) || a.code.localeCompare(b.code)).find(open);
    return best ? { code: best.code, name: best.name, final: false } : null;
  }

  /**
   * Plano de viagem entre duas ilhas do atlas (dias e riscos por região, VOYAGE_TUNING),
   * ajustado pelas funções a bordo (CREW_CLASSES).
   * @param {string|object} [fromRef] origem (padrão: ilha atual)
   * @param {string|object} toRef destino: código (EB-012), LOC-xxx, nome ou ilha
   * @param {{route?: 'direta'|'contorno', guide?: boolean}} [opts] contorno: mais dias, metade do tempo ruim;
   *   guide: quem convidou mandou uma Agulha Eterna, e a agulha deixa de ser problema
   */
  function planVoyage(fromRef, toRef, opts) {
    const from = atlasIsland(fromRef || state.islandCode);
    const to = atlasIsland(toRef);
    if (!from || !to) return { ok: false, msg: 'Destino fora do atlas: ' + String(toRef || '?') + '.' };
    const leg = voyageLegBetween(from, to);
    if (!leg.ok) return { ok: false, msg: leg.msg };
    const cargoRoute = getStructuredRoutes().find(r => r.fromId === placeKey(from) && r.toId === placeKey(to));
    // Funções a bordo mudam a travessia: navegador encurta e evita tempo ruim, vigia e timoneiro
    // evitam emboscadas, cozinheiro faz a comida render (CREW_CLASSES, módulo 02).
    const cm = (window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function') ? window.UVP_CREW_ENGINE.getCrewModifiers() : null;
    const minDays = (typeof CREW_CLASS_TUNING !== 'undefined') ? CREW_CLASS_TUNING.minVoyageDays : 1;
    const baseDays = leg.days;
    // Bloqueio de facção numa região do caminho alonga a rota (seção 14.3, BLOQUEIO).
    const blockadeDays = blockadeExtraDays(leg.path, livingDay());
    const own = hasOwnShip();
    const cut = opts && own ? shortcutBetween(from, to, leg.path, opts.route) : null;
    const route = opts && opts.route === 'contorno' ? 'contorno' : cut ? opts.route : 'direta';
    const detour = route === 'contorno';
    // Vela rasgada anda menos: a conta já sai do porto com ela.
    const straight = Math.max(minDays, Math.round(baseDays * (cm ? cm.voyageDaysMult : 1) / (own ? sailSpeed() : 1)));
    const detourDays = detour ? Math.max(1, Math.round(straight * NAV_RULES.detourDaysPct / 100)) : 0;
    const days = (cut ? Math.max(minDays, Math.round(straight * (1 - cut.cut / 100))) : straight) + detourDays + blockadeDays;
    const gear = navGear();
    if (opts && opts.guide) gear.eternal.push(to.code);
    const weatherRiskPct = Math.round(leg.weatherRiskPct * (cm ? cm.weatherRiskMult : 1) * (detour ? NAV_RULES.detourWeatherMult : 1)) + (cut ? cut.weather : 0);
    const ambushRiskPct = Math.round(leg.ambushRiskPct * (cm ? cm.ambushRiskMult : 1)) + (cut ? cut.ambush : 0);
    const outlook = seaOutlook(leg.path, days, route);
    const crewCount = Math.max(1, Array.isArray(state.crew) ? state.crew.length : 1);
    const waterNeeded = days * Math.max(4, Math.round(crewCount * 3));
    const foodNeeded = Math.round(days * Math.max(4, Math.round(crewCount * 3)) * (cm ? cm.foodMult : 1)) + days * captainRace().rules.food;
    const econ = window.UVP_ECON_ENGINE.getIslandEconomy(placeKey(to));
    // Tempo de hoje na saída e no destino (frentes do mundo vivo, Pacote V).
    const wFrom = weatherIn(regionOfPlace(from));
    const wTo = weatherIn(regionOfPlace(to));
    return {
      ok: true,
      weatherAtOrigin: { kind: wFrom.kind, label: wFrom.label, closesPort: wFrom.closesPort, untilDay: wFrom.untilDay },
      weatherAtDestination: { kind: wTo.kind, label: wTo.label, closesPort: wTo.closesPort, untilDay: wTo.untilDay },
      fromLocId: placeKey(from),
      toLocId: placeKey(to),
      fromCode: from.code,
      toCode: to.code,
      fromName: from.name,
      toName: to.name,
      path: leg.path,
      days,
      difficulty: leg.difficulty,
      cargo: cargoRoute ? cargoRoute.cargo : 'Carga mista',
      waterNeeded,
      foodNeeded,
      baseDays,
      blockadeDays,
      blockades: blockadesActive(livingDay()).filter(bq => leg.path.includes(bq.region)).map(bq => ({ region: bq.region, fac: bq.fac, untilDay: bq.untilDay })),
      fatigueEstimate: days * Math.max(0, 6 + (cm ? cm.fatiguePerDay : 0)),
      weatherRiskPct,
      ambushRiskPct,
      route,
      owner: cut && route === 'dono' ? seaOwner(leg.path).name : null,
      lasts: own ? provisionDays(waterNeeded / days, foodNeeded / days) : null,
      detourDays,
      outlook,
      danger: dangerWord(weatherRiskPct, ambushRiskPct, outlook.rough),
      crewEffects: cm ? cm.activeClasses.map(a => a.label) : [],
      block: voyageBlockFor(leg, hasOwnShip(), gear),
      passage: hasOwnShip() ? null : passageFor(days),
      suggestedInsurancePct: econ ? econ.insuranceRatePct : 3
    };
  }

  /**
   * Zarpa para uma ilha do atlas. O navio fica no mar até advanceVoyageDay zerar os dias.
   * @param {string|object} [fromRef] origem (padrão: ilha atual)
   * @param {string|object} toRef destino
   * @param {boolean} withInsurance contrata seguro ORG-001
   * @param {{route?: 'direta'|'contorno', guide?: boolean}} [opts] ver planVoyage
   */
  function startVoyage(fromRef, toRef, withInsurance, opts) {
    const v = ensureState();
    if (!v) return { ok: false, msg: 'Estado indisponível.' };
    const dest = atlasIsland(toRef);
    const destKey = dest ? placeKey(dest) : String(toRef || '').toUpperCase();
    const gate = rulesGateCheck('Partida de viagem para ' + (dest ? dest.name : destKey), { toLocId: destKey, islandCode: dest ? dest.code : '', fromLocId: placeKey(atlasIsland(fromRef || state.islandCode)) });
    if (gate && gate.allowed === false) {
      return {
        ok: false,
        blockedByCausality: gate.blockedByRule === 'CAUSALITY-LOC-DESTROYED',
        blockedByRule: gate.blockedByRule || 'RULES_GATE',
        msg: gate.reason || ('Destino interditado: ' + destKey)
      };
    }
    // Mapa único: o navio parte de onde está. Origem diferente da ilha atual seria teletransporte.
    const here = atlasIsland(state.islandCode);
    const asked = fromRef ? atlasIsland(fromRef) : here;
    if (!asked || !here || asked.code !== here.code) {
      return { ok: false, code: 'NOT_HERE', msg: 'O capitão está em ' + (here ? here.name : 'lugar desconhecido') + '; a viagem parte daqui.' };
    }
    // Frente extrema fecha o porto de saída enquanto durar (o mundo decide o tempo, Pacote V).
    const wOut = weatherIn(regionOfPlace(here));
    if (wOut.closesPort && !arcsRunsStorm()) {
      return { ok: false, code: 'PORT_CLOSED', msg: wOut.label + ' ' + emRegiao(regionOfPlace(here)) + ': nenhum navio sai do porto até o dia ' + (wOut.untilDay + 1) + '.' };
    }
    return runTx('Partida de viagem', ['UVP_VOYAGE_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      if (v.voyage.active) return { ok: false, msg: 'Já existe uma viagem em andamento para ' + (v.voyage.active.toName || v.voyage.active.toLocId) + '.' };
      if (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(dest || destKey)) {
        return { ok: false, blockedByCausality: true, msg: 'Destino interditado: ' + (dest ? dest.name : destKey) + ' foi destruída.' };
      }
      const plan = planVoyage(fromRef, toRef, opts);
      if (!plan.ok) return plan;
      if (plan.block) return { ok: false, code: plan.block.code, msg: plan.block.msg };
      if (plan.passage && !plan.passage.work) state.meta.berries -= plan.passage.price;
      // O seguro é pago no porto, antes de soltar as amarras.
      if (withInsurance) {
        const insRes = window.UVP_ECON_ENGINE.buyInsuranceOrg001(plan.fromLocId, 120000);
        if (insRes && insRes.ok === false) return insRes;
      }
      arcsOnDepart(plan.toCode, tx);
      v.voyage.active = {
        fromLocId: plan.fromLocId,
        toLocId: plan.toLocId,
        fromCode: plan.fromCode,
        toCode: plan.toCode,
        fromName: plan.fromName,
        toName: plan.toName,
        path: plan.path,
        totalDays: plan.days,
        daysRemaining: plan.days,
        // Passageiro come a comida do barco que o leva.
        waterPerDay: plan.passage ? 0 : Math.max(3, Math.round(plan.waterNeeded / plan.days)),
        foodPerDay: plan.passage ? 0 : Math.max(3, Math.round(plan.foodNeeded / plan.days)),
        passage: plan.passage,
        weatherRiskPct: plan.weatherRiskPct,
        ambushRiskPct: plan.ambushRiskPct,
        route: plan.route,
        sail0: sailSpeed(),
        driftDays: 0,
        insured: Boolean(withInsurance),
        incidents: [],
        startedDay: v.worldSim.day
      };
      safeLedger('VIAGEM-V6', `Partida: ${plan.fromName} → ${plan.toName} (${plan.days} dias · risco clima ${plan.weatherRiskPct}%${plan.passage ? (plan.passage.work ? ' · passagem paga com trabalho no convés' : ' · passagem ' + formatBerries(plan.passage.price)) : ''}).`);
      recordCauseSafe('VOYAGE_DEPARTED', `Partida ${plan.fromName} → ${plan.toName}`, v.worldSim.day, [plan.fromLocId, plan.toLocId], ['UVP_VOYAGE_ENGINE', 'UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('VOYAGE_DEPARTED', { fromLocId: plan.fromLocId, toLocId: plan.toLocId, fromCode: plan.fromCode, toCode: plan.toCode, days: plan.days }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
      else safeSave();
      return { ok: true, voyage: v.voyage.active };
    });
  }

  function advanceVoyageDay() {
    const v = ensureState();
    if (!v || !v.voyage.active) return { ok: false, msg: 'Nenhuma viagem ativa.' };
    return runTx('Avanço diário de viagem', ['UVP_VOYAGE_ENGINE', 'UVP_CRAFT_ENGINE'], (tx) => {
      const vg = v.voyage.active;
      const toName = vg.toName || vg.toLocId;
      // Água e comida têm um dono cada (survivalState.water e meta.supplies; UVP_SLICES).
      // Barril vazio não enche sozinho: em alto-mar vale o que sobrou ontem (waterLeft), a não ser que chova.
      const num = (x, d) => (Number.isFinite(Number(x)) && x !== null ? Number(x) : d);
      if (state.survivalState) state.survivalState.water = clamp(Math.min(num(state.survivalState.water, 100), num(vg.waterLeft, 100)) - vg.waterPerDay, 0, 100);
      if (state.meta) state.meta.supplies = clamp(num(state.meta.supplies, 100) - vg.foodPerDay, 0, 100);
      const cm = (window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function') ? window.UVP_CREW_ENGINE.getCrewModifiers() : null;
      // Tempo do dia no trecho em que o navio está (frente da região; Navegador e Vigia aliviam).
      const region = voyageRegionNow(vg);
      // Quem contorna pega só a beirada do tempo ruim.
      const soft = vg.route === 'contorno' ? NAV_RULES.detourWeatherMult : 1;
      const wx = weatherSeaEffect(weatherFrontAt(region, v.worldSim.day, livingSeed()).kind, soft === 1 ? cm : Object.assign({}, cm, { weatherRiskMult: (cm ? cm.weatherRiskMult : 1) * soft }));
      v.voyage.crewFatigue = clamp(v.voyage.crewFatigue + Math.max(0, 6 + (cm ? cm.fatiguePerDay : 0)) + wx.fatigue + (vg.passage && vg.passage.work ? SHIP_RULES.workFatigue : 0), 0, 100);
      // A chuva enche o barril do navio próprio; passageiro bebe do barco que o leva.
      if (wx.water && state.survivalState && !vg.passage) state.survivalState.water = clamp(state.survivalState.water + wx.water, 0, 100);
      if (wx.spoil && state.meta && !vg.passage) state.meta.supplies = clamp((Number(state.meta.supplies) || 0) - wx.spoil, 0, 100);
      const wearOf = (n) => Math.max(1, Math.round(n * (cm ? cm.incidentWearMult : 1)));

      const incidents = [];
      // No barco dos outros, casco e velame são problema do dono.
      if (vg.passage && (wx.hullWear > 0 || wx.riggingWear > 0)) incidents.push(wx.label);
      if (wx.hullWear > 0 && !vg.passage) {
        window.UVP_CRAFT_ENGINE.applyWear('hull', wearOf(wx.hullWear));
        incidents.push(wx.label + ' (-' + wearOf(wx.hullWear) + '% casco)');
      }
      if (wx.riggingWear > 0 && !vg.passage) {
        window.UVP_CRAFT_ENGINE.applyWear('rigging', wearOf(wx.riggingWear));
        incidents.push(wx.label + ' (-' + wearOf(wx.riggingWear) + '% velame)');
      }
      // Emboscada: risco da rota mais o que a frente esconde (nevoeiro), com o Vigia de olho.
      const aRoll = Math.floor(detRand('va|' + vg.toLocId + '|' + v.worldSim.day) * 100);
      if (aRoll < Math.round(vg.ambushRiskPct + wx.ambushAdd)) {
        if (mayHail(vg) && detRand('cerco|' + vg.toLocId + '|' + v.worldSim.day) * 100 < SEA_FIGHT_RULES.hail.pct) incidents.push(raiseHail(vg, 'emboscada', region));
        else {
          incidents.push('Tentativa de emboscada' + (vg.passage ? '' : ' (-' + wearOf(3) + '% velame)'));
          if (!vg.passage) window.UVP_CRAFT_ENGINE.applyWear('rigging', wearOf(3));
        }
      }
      if (!vg.passage) incidents.push(...hardSeaDay(vg, region, cm, wearOf, tx));
      // Tempestade e neblina tiram o navio do rumo: o Navegador e a agulha certa seguram a proa.
      const driftMax = Number(vg.driftDays) || 0;
      if (NAV_RULES.driftPct[wx.kind] && driftMax < NAV_RULES.driftMaxDays) {
        const needle = Boolean(NAV_RULES.needleBySea[region]) && needleWorksIn(state.logPose, region);
        const pct = NAV_RULES.driftPct[wx.kind] * (cm ? cm.weatherRiskMult : 1) * soft * (needle || vg.passage ? 0.5 : 1);
        if (detRand('rumo|' + vg.toLocId + '|' + v.worldSim.day) * 100 < pct) {
          vg.driftDays = driftMax + 1;
          vg.daysRemaining += 1;
          incidents.push('Fora do rumo (+1 dia)');
        }
      }
      if (wantsAboard().length) incidents.push(wantsAboard().join(' e '));
      const incident = incidents.filter(Boolean).join(' · ');
      if (incident) vg.incidents.push({ day: v.worldSim.day, text: incident, weather: wx.kind, region });

      // O dia de mar anda o quanto o tempo deixa (calmaria e tempestade rendem meio dia).
      // Vela que rasgou depois da partida atrasa; a que já saiu rasgada entrou na conta dos dias.
      const pace = vg.passage ? 1 : Math.min(1, sailSpeed() / (vg.sail0 || 1));
      vg.daysRemaining = Math.max(0, Number((vg.daysRemaining - wx.speed * pace).toFixed(2)));
      if (state.survivalState && !vg.passage) vg.waterLeft = state.survivalState.water;
      vg.lastSeaDay = { day: v.worldSim.day, region, weather: wx.kind, advanced: wx.speed };
      if (vg.daysRemaining < 0.05) vg.daysRemaining = 0;
      let msg = `Viagem para ${toName}: ${Math.ceil(vg.daysRemaining)}d restante(s) · ${wx.label}` + (incident ? ' · ' + incident : '');
      const arrived = vg.daysRemaining === 0;
      let diverted = false;
      if (arrived) {
        const done = Object.assign({}, vg, { arrivedDay: v.worldSim.day });
        v.voyage.active = null;
        // Chegada é um passo só: o dono do local (state.islandCode) muda em setCurrentIsland.
        const landed = typeof setCurrentIsland === 'function' ? setCurrentIsland(vg.toCode || vg.toLocId) : { ok: false, msg: 'Chegada indisponível.' };
        if (landed && landed.ok) {
          v.voyage.completed.unshift(done);
          msg = `Chegada confirmada em ${toName} (Dia ${v.worldSim.day})!`;
          // O revestimento vale uma descida: estoura quando o navio volta à superfície.
          const under = 'Ilha dos Homens-Peixe';
          if (Array.isArray(vg.path) && vg.path.includes(under) && vg.path[vg.path.length - 1] !== under && voyageNav().coated) {
            voyageNav().coated = false;
            msg += ' O revestimento do casco estourou na subida.';
          }
          recordCauseSafe('VOYAGE_ARRIVED', msg, v.worldSim.day, [done.fromLocId, done.toLocId], ['UVP_VOYAGE_ENGINE']);
        } else {
          diverted = true;
          done.diverted = true;
          v.voyage.completed.unshift(done);
          msg = `${toName} não recebe o navio (${(landed && landed.msg) || 'destino interditado'}). A tripulação volta a ${vg.fromName || vg.fromLocId}.`;
        }
        safeLedger('DIÁRIO DE BORDO', msg);
      }
      if (tx) tx.queueEvent(arrived && !diverted ? 'VOYAGE_ARRIVED' : 'VOYAGE_DAY_PASSED', { fromLocId: vg.fromLocId, toLocId: vg.toLocId, toCode: vg.toCode || null, arrived: arrived && !diverted, diverted, incident }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
      else safeSave();
      return { ok: true, msg, arrived: arrived && !diverted, diverted, seaDay: vg.lastSeaDay };
    });
  }

  /**
   * Destinos sugeridos para o seletor de viagem: as ilhas vizinhas no mesmo mar, as ilhas de marco
   * e as já visitadas, sem a ilha atual, as destruídas nem as que o capitão não alcança hoje
   * (voyageBlockFor), em ordem de dias de viagem.
   * @param {number} [nearCount] quantas vizinhas do mesmo mar entram (padrão 8)
   * @returns {{code:string, name:string, sea:string, days:number, landmark:boolean, visited:boolean}[]}
   */
  function suggestDestinations(nearCount) {
    const here = atlasIsland(state.islandCode);
    if (!here || typeof ALL_ISLANDS === 'undefined') return [];
    const pos = atlasPos;
    const gear = navGear();
    const own = hasOwnShip();
    const visited = new Set((state.visitedIslands || []).map(vi => String((vi && vi.code) || '').toUpperCase()));
    const near = ALL_ISLANDS.filter(isl => isl.sea === here.sea && isl.code !== here.code && !isl.rumorOnly)
      .sort((a, b) => Math.abs(pos(a) - pos(here)) - Math.abs(pos(b) - pos(here)))
      .slice(0, Math.max(0, nearCount === undefined ? 8 : nearCount));
    const pool = new Map();
    // As próximas paradas que a agulha alcança, a porta dos outros mares e as ilhas das Poses Eternas.
    const steps = NAV_RULES.needleBySea[here.sea]
      ? [30, 60, 90, -60].map(d => islandsOfRegion(here.sea).filter(i => !i.rumorOnly && pos(i) * Math.sign(d) <= (pos(here) + d) * Math.sign(d)).sort((a, b) => Math.abs(pos(a) - pos(here) - d) - Math.abs(pos(b) - pos(here) - d))[0]).filter(Boolean) : [];
    const doors = Object.keys(NAV_RULES.needleBySea).filter(s => s !== here.sea).flatMap(s => islandsOfRegion(s).filter(i => !i.rumorOnly && pos(i) <= 3).slice(0, 3))
      .concat(islandsOfRegion('Ilhas do Céu').filter(i => i.sea === here.sea));
    near.concat(steps, doors, gear.eternal.map(atlasIsland).filter(Boolean), ALL_ISLANDS.filter(isl => isl.locId), ALL_ISLANDS.filter(isl => visited.has(isl.code))).forEach(isl => {
      if (isl.code === here.code || pool.has(isl.code)) return;
      if (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(isl)) return;
      const leg = voyageLegBetween(here, isl);
      if (!leg.ok || voyageBlockFor(leg, own, gear)) return;
      pool.set(isl.code, { code: isl.code, name: isl.name, sea: isl.sea, region: isl.region, days: leg.days, landmark: Boolean(isl.locId), visited: visited.has(isl.code) });
    });
    return Array.from(pool.values()).sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
  }

  window.UVP_VOYAGE_ENGINE = Object.freeze({
    version: '6.0.0',
    priority: 'P2',
    suggestDestinations,
    planVoyage,
    routesFor,
    startVoyage,
    advanceVoyageDay,
    buyBoat,
    grantOldSaveShip,
    grantOldSaveNeedle,
    navGear,
    navShop,
    buyNavGear,
    nextStopToward,
    seaReport,
    partsHere,
    explorePart,
    getState: () => { const v = ensureState(); return v ? v.voyage : null; }
  });

  // ---------------------------------------------------------------------------
  // 9. UVP_DIRECTOR_ENGINE (P3 — Direção Narrativa, Pacing & Ferimentos Fixos)
  // ---------------------------------------------------------------------------
  const BEATS = ['exploracao', 'politica', 'respiro', 'combate'];

  function classifyBeatFromLabel(label) {
    const s = String(label || '').toLowerCase();
    if (/atac|combate|luta|golpe|duelo|canh[õo]es|emboscad/i.test(s)) return 'combate';
    if (/negoci|acordo|almirante|conselho|suborn|imposto|tratado|lei|pol[íi]tica/i.test(s)) return 'politica';
    if (/descans|taverna|dormir|curar|respiro|conversa calma|reparar/i.test(s)) return 'respiro';
    return 'exploracao';
  }

  function recordBeat(beat, tensionDelta) {
    const v = ensureState();
    if (!v) return null;
    const b = BEATS.includes(beat) ? beat : 'exploracao';
    v.director.recentBeats.push(b);
    if (v.director.recentBeats.length > 8) v.director.recentBeats.shift();
    v.director.tension = clamp(v.director.tension + Number(tensionDelta || 0), 0, 100);
    return recommendNextBeat();
  }

  /**
   * Avisa o diretor de uma sequela nova. A sequela já está no registro único (state.injuries,
   * via addInjury); combat.permanentInjuries só lê de lá (UVP_SLICES).
   */
  function syncInjury() {
    const v = ensureState();
    if (!v) return;
    recommendNextBeat();
  }

  /** Próximo ritmo sugerido pelo diretor. Só lê: a cena, a tela e o pedido da IA consultam à vontade. */
  function recommendNextBeat() {
    const v = ensureState();
    if (!v) return null;
    const recent = v.director.recentBeats;
    const last = recent[recent.length - 1] || '';
    const lastTwoSame = recent.length >= 2 && recent[recent.length - 1] === recent[recent.length - 2];
    const hasInjuries = v.combat.permanentInjuries.length > 0;

    let chosen = 'exploracao';
    let reason = 'Equilíbrio padrão entre descoberta e ritmo.';

    if (hasInjuries && v.director.tension >= 60) {
      chosen = 'respiro';
      reason = 'Tensão elevada com ferimentos permanentes ativos — priorizar respiro tático sem apagar cicatrizes.';
    } else if (v.director.tension >= 75) {
      chosen = 'respiro';
      reason = 'Alívio de pacing após sequência intensa.';
    } else {
      // Anti-repetition pick
      const candidates = BEATS.filter(b => b !== last && !(lastTwoSame && b === last));
      if (hasInjuries) {
        const safeCands = candidates.filter(b => b !== 'combate');
        chosen = safeCands[0] || 'politica';
        reason = 'Evitando repetição e reduzindo combate direto por causa de ferimentos permanentes.';
      } else {
        chosen = candidates[v.director.sceneCountSynced % candidates.length] || 'politica';
        reason = 'Alternância automática após "' + (last || 'abertura') + '" para evitar repetição.';
      }
    }

    const rec = {
      beat: chosen,
      tension: v.director.tension,
      respectInjuries: hasInjuries,
      injuriesCount: v.combat.permanentInjuries.length,
      reason
    };
    return rec;
  }

  window.UVP_DIRECTOR_ENGINE = Object.freeze({
    version: '6.0.0',
    priority: 'P3',
    beats: BEATS.slice(),
    recordBeat,
    syncInjury,
    recommendNextBeat,
    getState: () => { const v = ensureState(); return v ? v.director : null; }
  });

  // ---------------------------------------------------------------------------
  // PAINÉIS INTEGRADOS NAS ABAS (LOCAL, MECÂNICAS, JOGAR, MESA MESTRE)
  // ---------------------------------------------------------------------------
  function renderLocalV6Panel(container) {
    if (!container) return;
    const v = ensureState();
    if (!v) return;
    const econ = window.UVP_ECON_ENGINE.getIslandEconomy(v.voyage.currentLocId);
    const destinations = suggestDestinations();
    const activeV = v.voyage.active;

    let host = container.querySelector('#uvp-v6-local-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-v6-local-host';
      container.appendChild(host);
    }

    const routeOpts = destinations.map(d => '<option value="' + escHtml(d.code) + '">' + escHtml(d.name + ' · ' + d.region + ' (' + d.days + (d.days === 1 ? ' dia)' : ' dias)')) + '</option>').join('');

    host.innerHTML =
      '<div class="card p-4 mt-4 border-slate-700/80 space-y-3 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '' +
            '<h3 class="font-display text-sm font-semibold text-amber-200">Porto ' + escHtml(econ.name) + '</h3>' +
          '</div>' +
          '<div class="font-mono tabular-nums text-[11px] text-slate-300">' + escHtml(econ.sea) + ' · ' + 'preços ' + econ.effectiveMult + '× · Seguro ' + econ.insuranceRatePct + '% · Imposto ' + econ.tariffPct + '%</div>' +
        '</div>' +
        '<div class="grid md:grid-cols-2 gap-3">' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-semibold text-slate-200">Estoque e alfândega</div>' +
            '<div class="text-[11px] text-slate-300 tabular-nums">Água ' + econ.stocks.water + ' · Rações ' + econ.stocks.rations + ' · Aço ' + econ.stocks.steel + ' · Pólvora ' + econ.stocks.powder + ' · Resina ' + econ.stocks.resin + '</div>' +
            '<div class="text-[11px] text-slate-400">Chance de inspeção: ' + econ.inspectionRiskPct + '% · Contrabandistas no cais: ' + econ.org003Presence + '% · Suspeita sobre o bando: ' + v.econ.contrabandHeat + '%</div>' +
            '<div class="flex flex-wrap gap-1.5">' +
              '<button type="button" id="v6-econ-ins" class="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200">Fazer seguro da carga (' + econ.insuranceRatePct + '%)</button>' +
              '<button type="button" id="v6-econ-insp" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200">Passar inspeção</button>' +
              '<button type="button" id="v6-econ-fake" class="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200">Conferir o lacre de uma fruta à venda</button>' +
            '</div>' +
          '</div>' +
          '<div class="p-3 rounded bg-slate-950 border border-slate-800 space-y-2">' +
            '<div class="font-semibold text-slate-200">Viagem</div>' +
            (activeV
              ? '<div class="text-[11px] text-emerald-200">Em viagem: ' + escHtml((activeV.fromName || activeV.fromLocId) + ' → ' + (activeV.toName || activeV.toLocId)) + ' (' + Math.ceil(activeV.daysRemaining) + 'd restantes · ' + escHtml(weatherHere().label) + ' · fadiga ' + v.voyage.crewFatigue + '%)</div>' +
                '<button type="button" id="v6-voy-step" class="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">Avançar 1 dia de viagem</button>'
              : !hasOwnShip()
              ? '<div class="text-[11px] text-slate-400">Sem navio, o bando viaja de passagem. O cais oferece as saídas na Aventura.</div>'
              : '<div class="flex flex-wrap items-center gap-2">' +
                  '<select id="v6-voy-dest" aria-label="Destino da viagem" class="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200">' + routeOpts + '</select>' +
                  '<button type="button" id="v6-voy-start" class="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">Iniciar viagem</button>' +
                '</div>' +
                '<div class="text-[11px] text-slate-400">Fadiga da tripulação: ' + v.voyage.crewFatigue + '% · Últimas rotas: ' + v.voyage.completed.length + '</div>') +
          '</div>' +
        '</div>' +
      '</div>';

    const bIns = host.querySelector('#v6-econ-ins');
    const bInsp = host.querySelector('#v6-econ-insp');
    const bFake = host.querySelector('#v6-econ-fake');
    const bStart = host.querySelector('#v6-voy-start');
    const bStep = host.querySelector('#v6-voy-step');
    if (bIns) bIns.onclick = () => { const r = buyInsuranceOrg001(econ.locId, 120000); safeToast(r.ok ? ('Carga segurada a ' + r.policy.ratePct + '%.') : r.msg, r.ok ? 'ok' : 'err'); renderLocalV6Panel(container); };
    if (bInsp) bInsp.onclick = () => { const r = runNavalInspection(econ.locId, true); safeToast(r.ok ? 'Inspeção: ' + (r.result.caught ? 'multa aplicada.' : 'carga liberada.') : r.msg, r.ok && !r.result.caught ? 'ok' : 'err'); renderLocalV6Panel(container); };
    if (bFake) bFake.onclick = () => { const r = inspectItemForCounterfeit('ITEM-015', true); safeToast(r.ok ? r.result.msg : r.msg, r.ok && r.result.detected ? 'ok' : 'info'); renderLocalV6Panel(container); };
    if (bStart) bStart.onclick = () => {
      const sel = host.querySelector('#v6-voy-dest');
      if (!sel || !sel.value) return;
      sailByScene(sel.value);
    };
    if (bStep) bStep.onclick = () => {
      seaDayByScene();
      renderLocalV6Panel(container);
    };
  }

  function renderJogarV6Strip(container) {
    if (!container) return;
    const v = ensureState();
    if (!v) return;
    const rec = recommendNextBeat();
    const rep = window.UVP_SOCIAL_MEMORY.getReputationView(v.voyage.currentLocId);

    let host = container.querySelector('#uvp-v6-jogar-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-v6-jogar-host';
      container.appendChild(host);
    }

    host.innerHTML =
      '<div class="card p-3 border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">' +
        '<div class="text-slate-300">' +
          '<strong class="text-amber-200">Direção de cena:</strong> ' + escHtml(rec.beat) + ' · tensão ' + rec.tension + '% · ' +
          '<span class="text-slate-400">Reputação local (' + escHtml(rep.locationId) + '): ' + rep.local + ' · global (' + escHtml(rep.sea) + '): ' + rep.global + ' · conhecimento mundial ' + rep.worldAwarenessPct + '%</span>' +
        '</div>' +
        '<div class="text-[11px] text-slate-400">' +
          (rec.respectInjuries ? ('Ferimentos permanentes ativos: ' + rec.injuriesCount + ' · ') : '') + escHtml(rec.reason) +
        '</div>' +
      '</div>';
  }

  // --------
  // UVP_POWER_ENGINE (Sistemas de poder dos 12 universos + Fruta do Diabo)
  // Ficha de poder do jogador, estágios de domínio, energia, técnicas e a regra
  // de interação por natureza de energia (quem afeta quem). Dados em 02.
  // --------
  const AXIS_LETTERS = Object.freeze(['E', 'E+', 'D', 'D+', 'C', 'C+', 'B', 'B+', 'A', 'A+', 'S']);
  const LEGACY_AFFINITY_TO_SYSTEM = Object.freeze({
    'haki': 'haki', 'chakra': 'chakra', 'ki': 'ki', 'energia amaldiçoada': 'energia_amaldicoada',
    'magia / grimório': 'mana', 'magia/grimório': 'mana', 'fator mutante': 'fator_mutante',
    // Nomes em português (31/12): o save antigo traduzido ao abrir continua achando o sistema.
    'alento': 'chakra', 'alento / artes furtivas': 'chakra', 'energia vital': 'ki', 'aura': 'nen', 'lâmina espiritual': 'reiatsu'
  });
  const LEGACY_SYS_TO_POWER = Object.freeze({
    'SYS-001': 'haki', 'SYS-002': 'akuma_no_mi', 'SYS-003': 'chakra', 'SYS-004': 'energia_amaldicoada',
    'SYS-005': 'mana', 'SYS-006': 'fator_mutante', 'SYS-007': 'arsenal_vigilante', 'SYS-008': null
  });

  function powerData() {
    return {
      systems: (typeof POWER_SYSTEMS_12 !== 'undefined' && Array.isArray(POWER_SYSTEMS_12)) ? POWER_SYSTEMS_12 : [],
      akuma: (typeof AKUMA_POWER_SYSTEM !== 'undefined') ? AKUMA_POWER_SYSTEM : null,
      natures: (typeof POWER_NATURES !== 'undefined') ? POWER_NATURES : {},
      matrix: (typeof POWER_NATURE_MATRIX !== 'undefined') ? POWER_NATURE_MATRIX : {},
      bodies: (typeof POWER_BODY_RULES !== 'undefined') ? POWER_BODY_RULES : {},
      nullifiers: (typeof POWER_NULLIFIERS !== 'undefined') ? POWER_NULLIFIERS : {},
      stages: (typeof POWER_STAGES !== 'undefined') ? POWER_STAGES : [{ stage: 1, label: 'Desperto', xp: 0, energy: 40 }],
      tuning: (typeof POWER_TUNING !== 'undefined') ? POWER_TUNING : { xpPerTechniqueUse: 2, xpPerTrainingScene: 5, energyRegenPerDay: 35, energyRegenOnRest: 20, axisStepScore: 8, playerAxesBase: { PD: 'D', HT: 'D+', EI: 'C', RV: 'C', IP: 'E+' } }
    };
  }

  /** Lê o tipo (Logia/Paramecia/Zoan) e o nome a partir do texto salvo da fruta. */
  function parseFruit(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    const typeMatch = s.match(/\b(Logia|Paramecia|Zoan)\b/i);
    const type = typeMatch ? (typeMatch[1].charAt(0).toUpperCase() + typeMatch[1].slice(1).toLowerCase()) : 'Paramecia';
    const name = s.includes('—') ? s.split('—').slice(1).join('—').trim() : s;
    return { raw: s, type, name, element: fruitElement(name), rank: fruitRankByName(name) };
  }

  /** Rank da fruta pelo catálogo (FRUITS_CATALOG/MYTHIC_FRUITS_200); fruta fora do catálogo conta como A. */
  function fruitRankByName(name) {
    const key = String(name || '').trim().toLowerCase();
    const lists = [typeof MYTHIC_FRUITS_200 !== 'undefined' ? MYTHIC_FRUITS_200 : [], typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []];
    for (const list of lists) {
      const f = list.find(x => String(x.name || '').toLowerCase() === key);
      if (f && typeof normalizeRankLabel === 'function') return normalizeRankLabel(f.tier) || 'A';
    }
    return 'A';
  }

  function getSystem(id) {
    const d = powerData();
    const key = String(id || '').toLowerCase();
    if (key === 'akuma_no_mi') return d.akuma;
    return d.systems.find(s => s.id === key) || null;
  }

  function stageForXp(xp) {
    const d = powerData();
    let cur = d.stages[0];
    d.stages.forEach(st => { if (Number(xp || 0) >= st.xp) cur = st; });
    return cur;
  }

  /** Versão 2: via, segunda via, talento, dom de nascença, pacto e feitos da virada (ADR 0012). */
  const SHEET_VERSION = 2;
  /** aulas: dias de lição com um mestre desde que o domínio bateu no muro. */
  const noFeats = () => ({ vitoria: false, limite: false, mestre: false, aulas: 0 });

  /** Campos da via numa ficha. Ninguém nasce com talento nem dom (ADR 0021). */
  function pathFields(path) {
    return { path: path ? path.id : null, secondPath: null, potential: 'comum', birthright: null, birthrightAwake: false, pact: null, feats: noFeats() };
  }

  /** Feitos que contam para o muro daquele poder: a afinidade e a fruta crescem cada uma com a própria história. */
  function featsOf(ps, sysId) {
    return sysId === 'akuma_no_mi' ? ps.fruitFeats : ps.feats;
  }

  /**
   * Técnicas a que a ficha dá acesso num sistema, com estágio e custo já ajustados (segunda via chega
   * depois e custa mais). `learnedExtra` guarda o que um save antigo já usava.
   * @returns {object[]}
   */
  function sheetTechniques(ps, sysId) {
    if (sysId === 'akuma_no_mi') return techniquesFor(sysId, ps.fruit);
    const out = new Map();
    const add = (list, change) => list.forEach(t => { if (!out.has(t.id)) out.set(t.id, change ? Object.assign({}, t, change(t)) : t); });
    const path = powerPathById(ps.path);
    add(coreTechniquesFor(sysId, path));
    add(pathTechniques(path));
    add(pathCultureTechniques(path));
    if (window.UVP_LORE_MOTOR && path) add(window.UVP_LORE_MOTOR.codexTechsForPath(path));
    if (ps.birthrightAwake) {
      add(pathTechniques(powerPathById(ps.birthright)));
      add(pathCultureTechniques(powerPathById(ps.birthright), { fromStage: POWER_BIRTHRIGHT.awakensAt }));
    }
    if (ps.pact) add(pathTechniques(powerPactOf(sysId)));
    const second = POWER_PATH_RULES.second;
    add(pathTechniques(powerPathById(ps.secondPath)), t => ({ stage: t.stage + second.stageDelay, cost: Math.round(t.cost * second.costMult), secondPath: true }));
    add(pathCultureTechniques(powerPathById(ps.secondPath), second), () => ({ secondPath: true }));
    if (window.UVP_LORE_MOTOR && ps.secondPath) add(window.UVP_LORE_MOTOR.codexTechsForPath(powerPathById(ps.secondPath), second), () => ({ secondPath: true }));
    add(allSystemTechniques(sysId).filter(t => ps.learnedExtra.includes(t.id)));
    // Técnicas de selo e de feitiçaria aprendidas com mestre (módulo 16).
    if (window.UVP_TECNICAS_MESTRE) add(window.UVP_TECNICAS_MESTRE.learnedFor(ps, sysId));
    return Array.from(out.values()).sort((a, b) => a.stage - b.stage);
  }

  /** O capitão já sabe fazer a técnica? Pelo estágio e, nas da cultura, pelo domínio em que ela se abre. */
  function knowsTechnique(ps, sysId, t) {
    if (ps.learnedExtra.includes(t.id)) return true;
    return t.stage <= stageForXp(ps.mastery[sysId]).stage && !(Number(t.opensAt) > Number(ps.mastery[sysId]));
  }

  /** Reserva máxima de energia do sistema: a do estágio, menos o que o pacto levou. */
  function maxEnergyFor(ps, sysId) {
    const full = stageForXp(ps.mastery[sysId]).energy;
    return ps.pact && sysId !== 'akuma_no_mi' ? Math.round(full * (1 - POWER_PACT_RULES.energyCut)) : full;
  }

  /** Ficha já normalizada? (só leitura) */
  function sheetIsNormalized(ps) {
    if (!ps || typeof ps !== 'object') return false;
    if (!ps.mastery || typeof ps.mastery !== 'object' || !ps.energy || typeof ps.energy !== 'object' || !Array.isArray(ps.learnedExtra)) return false;
    if (ps.version !== SHEET_VERSION || (ps.affinityId && !powerPathById(ps.path)) || !ps.feats || (ps.fruit && !ps.fruitFeats)) return false;
    return activeSystemIds(ps).every(id => typeof ps.mastery[id] === 'number' && typeof ps.energy[id] === 'number');
  }

  /** Escreve na ficha sempre dentro de uma transação (junta-se à transação aberta, se houver). */
  function sheetWrite(name, fn, opts) {
    const o = opts || {};
    const txEng = (typeof window !== 'undefined') ? window.UVP_TRANSACTION_ENGINE : null;
    if (txEng && typeof txEng.run === 'function' && o.derived && !(typeof txEng.isInTransaction === 'function' && txEng.isInTransaction())) {
      // Migração e normalização são derivadas do próprio save: revertem em erro, mas não contam como ação nova.
      let out = null;
      const res = txEng.run({ name, engines: ['UVP_POWER_ENGINE'], derived: true, persist: false, throwOnResultFalse: false, execute: () => { out = fn(null); return out; } });
      return res && res.ok ? out : null;
    }
    return runTx(name, ['UVP_POWER_ENGINE'], fn, o.persist === false ? { persist: false } : undefined);
  }

  /**
   * Ficha de poder do jogador, sem criar nada: devolve null quando o capitão ainda não tem poder.
   * Um save antigo com afinidade ou fruta em texto é migrado uma vez (escrita derivada em transação).
   */
  function ensurePowerSheet() {
    if (typeof state === 'undefined' || !state) return null;
    const cc = (state.captainCanon && typeof state.captainCanon === 'object') ? state.captainCanon : null;
    const existing = cc && cc.powerSheet && typeof cc.powerSheet === 'object' ? cc.powerSheet : null;
    if (existing && sheetIsNormalized(existing)) return existing;
    const legacyAff = cc ? (LEGACY_AFFINITY_TO_SYSTEM[String(cc.affinity || '').trim().toLowerCase()] || null) : null;
    const legacyFruit = cc ? parseFruit(cc.chosenArc1Fruit) : null;
    if (!existing && !legacyAff && !legacyFruit) return null;
    sheetWrite('Ficha de poder: migração', () => {
      if (!state.captainCanon || typeof state.captainCanon !== 'object') state.captainCanon = {};
      const c = state.captainCanon;
      if (!c.powerSheet || typeof c.powerSheet !== 'object') {
        c.powerSheet = { version: 0, affinityId: legacyAff, fruit: legacyFruit, mastery: {}, energy: {}, learnedExtra: [], lastTechnique: null };
      }
      const ps = c.powerSheet;
      if (!ps.mastery || typeof ps.mastery !== 'object') ps.mastery = {};
      if (!ps.energy || typeof ps.energy !== 'object') ps.energy = {};
      if (!Array.isArray(ps.learnedExtra)) ps.learnedExtra = [];
      activeSystemIds(ps).forEach(sysId => {
        if (typeof ps.mastery[sysId] !== 'number') ps.mastery[sysId] = 0;
        if (typeof ps.energy[sysId] !== 'number') ps.energy[sysId] = stageForXp(ps.mastery[sysId]).energy;
      });
      if (ps.affinityId && !powerPathById(ps.path)) {
        // Save de antes das vias: fica com a via comum e com tudo o que já sabia usar.
        Object.assign(ps, pathFields(defaultPowerPath(ps.affinityId)));
        const stage = stageForXp(ps.mastery[ps.affinityId]).stage;
        const now = sheetTechniques(ps, ps.affinityId).map(t => t.id);
        getSystem(ps.affinityId).techniques.forEach(t => {
          if (t.stage <= stage && !now.includes(t.id) && !ps.learnedExtra.includes(t.id)) ps.learnedExtra.push(t.id);
        });
      }
      if (!ps.feats) ps.feats = noFeats();
      if (ps.fruit && !ps.fruitFeats) ps.fruitFeats = noFeats();
      ps.version = SHEET_VERSION;
      return true;
    }, { derived: true });
    return (state.captainCanon && state.captainCanon.powerSheet) || null;
  }

  function activeSystemIds(ps) {
    const ids = [];
    if (ps && ps.affinityId && getSystem(ps.affinityId)) ids.push(ps.affinityId);
    if (ps && ps.fruit) ids.push('akuma_no_mi');
    return ids;
  }

  /**
   * Define a ficha na criação do personagem: uma afinidade (obrigatória) e no máximo uma fruta.
   * @param {{affinityId:string, fruit?:string|null, path?:string|null}} input path: via escolhida; sem ela, a via comum
   */
  function setupPowerSheet(input) {
    const p = input || {};
    const sys = getSystem(p.affinityId);
    if (!sys || sys.id === 'akuma_no_mi') return { ok: false, msg: 'Afinidade inválida: escolha um dos 12 sistemas de poder.' };
    if (typeof state === 'undefined' || !state) return { ok: false, msg: 'Estado indisponível.' };
    const path = p.path ? powerPathById(p.path) : defaultPowerPath(sys.id);
    if (!path || path.systemId !== sys.id || path.rarity === 'lendaria') return { ok: false, msg: 'Via inválida para essa afinidade.' };
    const fruit = parseFruit(p.fruit || '');
    sheetWrite('Ficha de poder: criação', (tx) => {
      if (!state.captainCanon || typeof state.captainCanon !== 'object') state.captainCanon = {};
      const mastery = {}, energy = {};
      mastery[sys.id] = 0;
      energy[sys.id] = stageForXp(0).energy;
      // A fruta escolhida na criação só é comida no fim do arco 1 (eatPendingFruit): até lá o
      // capitão luta só com a afinidade.
      state.captainCanon.powerSheet = Object.assign({ version: SHEET_VERSION, affinityId: sys.id, fruit: null, pendingFruit: fruit, mastery, energy, learnedExtra: [], lastTechnique: null }, pathFields(path));
      state.captainCanon.affinity = sys.label;
      state.captainCanon.element = elementOf(path.element);
      state.captainCanon.chosenArc1Fruit = p.fruit ? String(p.fruit) : '';
      if (tx) tx.queueEvent('POWER_SHEET_CREATED', { affinityId: sys.id, fruitType: fruit ? fruit.type : null }, { sourceEngine: 'UVP_POWER_ENGINE' });
      return { ok: true };
    });
    ensurePowerSheet();
    return { ok: true, sheet: getPowerSheet() };
  }

  /**
   * O capitão come a Fruta do Diabo escolhida na criação (marco do tesouro do arco 1). Uma vez só.
   * @param {string} reason o que aconteceu na história
   * @returns {{ok: boolean, fruit?: object, msg?: string}}
   */
  function eatPendingFruit(reason) {
    const ps = ensurePowerSheet();
    if (!ps) return { ok: false, msg: 'O capitão ainda não tem ficha de poder.' };
    if (ps.fruit) return { ok: false, msg: 'O capitão já comeu uma Fruta do Diabo.' };
    if (!ps.pendingFruit) return { ok: false, msg: 'Nenhuma fruta escolhida na criação.' };
    const why = String(reason || '').trim();
    if (!why) return { ok: false, msg: 'Comer a fruta precisa de um motivo na história.' };
    const blocked = playerGate('eat_fruit');
    if (blocked) return blocked;
    return sheetWrite('Ficha de poder: Fruta do Diabo', (tx) => {
      ps.fruit = ps.pendingFruit;
      ps.pendingFruit = null;
      ps.fruitFeats = noFeats();
      ps.mastery.akuma_no_mi = 0;
      ps.energy.akuma_no_mi = stageForXp(0).energy;
      ps.fruitEatenDay = Number(state.worldDay) || 1;
      // Corpo que vira elemento passa a apanhar como o elemento.
      if (ps.fruit.type === 'Logia') state.captainCanon.element = fruitElement(ps.fruit.name);
      if (tx) tx.queueEvent('FRUIT_EATEN', { fruit: ps.fruit.name, type: ps.fruit.type, reason: why.slice(0, 120) }, { sourceEngine: 'UVP_POWER_ENGINE' });
      return { ok: true, fruit: Object.assign({}, ps.fruit) };
    });
  }

  function systemNature(sysId, fruit) {
    if (sysId === 'akuma_no_mi') {
      const ak = powerData().akuma;
      return (ak && fruit && ak.natureByType[fruit.type]) || 'MATERIA';
    }
    const sys = getSystem(sysId);
    return sys ? sys.nature : 'FISICO';
  }

  function techniquesFor(sysId, fruit) {
    if (sysId === 'akuma_no_mi') {
      const ak = powerData().akuma;
      const type = (fruit && fruit.type) || 'Paramecia';
      return (ak && ak.techniquesByType[type]) ? ak.techniquesByType[type] : [];
    }
    const sys = getSystem(sysId);
    return sys ? sys.techniques : [];
  }

  function findTechnique(techId) {
    const id = String(techId || '').toUpperCase();
    const d = powerData();
    for (const sys of d.systems) {
      const t = allSystemTechniques(sys.id).find(x => x.id === id) || systemCultureTechniques(sys.id).find(x => x.id === id);
      if (t) return { tech: t, systemId: sys.id };
    }
    if (d.akuma) {
      for (const type of Object.keys(d.akuma.techniquesByType)) {
        const t = d.akuma.techniquesByType[type].find(x => x.id === id);
        if (t) return { tech: t, systemId: 'akuma_no_mi', fruitType: type };
      }
    }
    if (window.UVP_LORE_MOTOR) {
      const ct = window.UVP_LORE_MOTOR.findCodexTech(id);
      if (ct && ct.system) return { tech: ct, systemId: ct.system };
    }
    const mt = window.UVP_TECNICAS_MESTRE ? window.UVP_TECNICAS_MESTRE.byId(id) : null;
    if (mt) return { tech: mt, systemId: mt.systemId };
    return null;
  }

  /** Ficha legível: sistemas ativos, estágio, energia e técnicas disponíveis. */
  function getPowerSheet() {
    const ps = ensurePowerSheet();
    if (!ps) return null;
    const systems = activeSystemIds(ps).map(sysId => {
      const sys = getSystem(sysId);
      const st = stageForXp(ps.mastery[sysId]);
      const nextSt = powerData().stages.find(s => s.stage === st.stage + 1) || null;
      return {
        id: sysId,
        label: sysId === 'akuma_no_mi' ? ('Fruta do Diabo · ' + (ps.fruit ? ps.fruit.name : '')) : sys.label,
        universe: sys ? sys.universe : '',
        nature: systemNature(sysId, ps.fruit),
        resource: sys ? sys.resource : 'Energia',
        stage: st.stage,
        stageLabel: st.label,
        stageName: sysId === 'akuma_no_mi' ? st.label : powerStageName(sysId, st.stage),
        gate: gateView(ps, sysId, st.stage),
        xp: Math.floor(ps.mastery[sysId]),
        nextStageXp: nextSt ? nextSt.xp : null,
        energy: ps.energy[sysId],
        maxEnergy: maxEnergyFor(ps, sysId),
        weakness: sys ? sys.weakness : '',
        techniques: sheetTechniques(ps, sysId).map(t => Object.assign({ unlocked: knowsTechnique(ps, sysId, t), rank: techniqueRank(t) }, t))
      };
    });
    const fruit = ps.fruit ? Object.assign({}, ps.fruit, { rank: ps.fruit.rank || fruitRankByName(ps.fruit.name) }) : null;
    const pendingFruit = ps.pendingFruit ? Object.assign({}, ps.pendingFruit, { rank: ps.pendingFruit.rank || fruitRankByName(ps.pendingFruit.name) }) : null;
    const pathView = (id) => { const x = powerPathById(id); return x ? { id: x.id, name: x.name, rarity: x.rarity, summary: x.summary, limit: x.limit } : null; };
    const pact = ps.pact ? powerPactOf(ps.affinityId) : null;
    return {
      affinityId: ps.affinityId, fruit, pendingFruit, systems, lastTechnique: ps.lastTechnique,
      trainedToday: Number.isFinite(ps.lastTrainDay) && ps.lastTrainDay === livingDay(),
      path: pathView(ps.path), secondPath: pathView(ps.secondPath),
      birthright: ps.birthrightAwake ? pathView(ps.birthright) : null,
      pact: pact ? { id: pact.id, name: pact.name, price: pact.price, day: ps.pact.day } : null
    };
  }

  /** O muro do próximo estágio: o que ele pede e quanto das aulas já foi. null quando não há ou já está aberto. */
  function gateView(ps, sysId, stage) {
    const gate = POWER_GATES[stage + 1];
    if (!gate || gateOpen(ps, sysId, stage + 1)) return null;
    return { stage: stage + 1, held: atWall(ps, sysId), text: powerGateText(sysId, stage + 1), minRank: gate.minRank, lessons: Number(featsOf(ps, sysId).aulas) || 0, lessonsNeeded: gateLessons(stage + 1) };
  }

  /** O domínio já chegou ao topo do estágio? */
  function atWall(ps, sysId) {
    const next = powerData().stages.find(s => s.stage === stageForXp(ps.mastery[sysId]).stage + 1);
    return Boolean(next) && Number(ps.mastery[sysId]) >= next.xp - 1;
  }

  /** O muro para o estágio está aberto? Só um feito ou um mestre abre; treino sozinho, nunca. */
  function gateOpen(ps, sysId, stage) {
    const gate = POWER_GATES[stage];
    return !gate || gate.feats.some(f => featsOf(ps, sysId)[f]);
  }

  /** Marca um feito do poder. Se o domínio já esperava no muro, o estágio sobe na hora. */
  function noteFeat(ps, sysId, feat, tx) {
    const next = stageForXp(ps.mastery[sysId]).stage + 1;
    const gate = POWER_GATES[next];
    if (!gate || !gate.feats.includes(feat)) return false;
    const feats = featsOf(ps, sysId);
    if (feat === 'mestre') {
      if (!atWall(ps, sysId)) return false;
      feats.aulas = (Number(feats.aulas) || 0) + 1;
      if (feats.aulas < gateLessons(next)) return false;
    }
    feats[feat] = true;
    if (!atWall(ps, sysId)) return false;
    raiseStage(ps, sysId, powerData().stages.find(s => s.stage === next).xp, tx);
    if (tx) tx.queueEvent('POWER_BREAKTHROUGH', { systemId: sysId, stage: next, feat }, { sourceEngine: 'UVP_POWER_ENGINE' });
    return true;
  }

  /** Feitos de luta: só contam diante de alguém do rank que o muro pede. */
  function noteFightFeat(sysId, feat, foeRank, tx) {
    const ps = ensurePowerSheet();
    if (!ps || !activeSystemIds(ps).includes(sysId)) return false;
    const gate = POWER_GATES[stageForXp(ps.mastery[sysId]).stage + 1];
    return Boolean(gate) && rankIndex(foeRank) >= rankIndex(gate.minRank) && noteFeat(ps, sysId, feat, tx);
  }

  /** Leva o domínio a `xp` e, se o estágio subiu, enche a energia, zera os feitos e acorda o dom. */
  function raiseStage(ps, sysId, xp, tx) {
    const before = stageForXp(ps.mastery[sysId]).stage;
    ps.mastery[sysId] = xp;
    const after = stageForXp(xp);
    if (after.stage <= before) return after.stage;
    ps.energy[sysId] = maxEnergyFor(ps, sysId);
    ps[sysId === 'akuma_no_mi' ? 'fruitFeats' : 'feats'] = noFeats();
    const label = sysId === 'akuma_no_mi' ? after.label : powerStageName(sysId, after.stage);
    if (tx) tx.queueEvent('POWER_STAGE_UP', { systemId: sysId, stage: after.stage, label }, { sourceEngine: 'UVP_POWER_ENGINE' });
    safeLedger('PODER', 'Domínio de ' + sysId + ' subiu para o estágio ' + after.stage + ' (' + label + ').');
    if (sysId !== 'akuma_no_mi' && ps.birthright && !ps.birthrightAwake && after.stage >= POWER_BIRTHRIGHT.awakensAt) {
      ps.birthrightAwake = true;
      const legend = powerPathById(ps.birthright);
      if (tx) tx.queueEvent('POWER_BIRTHRIGHT_AWAKENED', { systemId: sysId, pathId: legend.id }, { sourceEngine: 'UVP_POWER_ENGINE' });
      safeLedger('PODER', 'Dom de nascença desperto: ' + legend.name + '.');
    }
    return after.stage;
  }

  function stepLetter(letter, steps) {
    const idx = AXIS_LETTERS.indexOf(letter);
    const base = idx >= 0 ? idx : 2;
    return AXIS_LETTERS[clamp(base + Math.round(steps), 0, AXIS_LETTERS.length - 1)];
  }

  /**
   * Eixos do jogador a partir da ficha: base + passos da afinidade + passos da fruta
   * + 1 passo no eixo principal por estágio acima de 1 + reforços ativos.
   * Retorna null quando o jogador ainda não tem ficha de poder.
   */
  function computePlayerAxes(extraBoost) {
    const ps = ensurePowerSheet();
    if (!ps || (!ps.affinityId && !ps.fruit)) return null;
    const d = powerData();
    const steps = { PD: 0, HT: 0, EI: 0, RV: 0, IP: 0 };
    const add = (obj, mult) => Object.keys(obj || {}).forEach(k => { if (k in steps) steps[k] += Number(obj[k] || 0) * (mult || 1); });
    activeSystemIds(ps).forEach(sysId => {
      const sys = getSystem(sysId);
      const st = stageForXp(ps.mastery[sysId]).stage;
      if (sysId === 'akuma_no_mi') {
        add(d.akuma && ps.fruit ? d.akuma.axesByType[ps.fruit.type] : null);
        if (d.akuma) steps[d.akuma.mainAxis] += (st - 1);
      } else if (sys) {
        add(sys.axes);
        steps[sys.mainAxis] += (st - 1);
        if (ps.pact) { const ax = POWER_PACT_RULES.axes[sysId]; steps[ax.up] += 1; steps[ax.down] -= 1; }
      }
    });
    add(extraBoost);
    const base = d.tuning.playerAxesBase;
    const letters = {};
    Object.keys(steps).forEach(k => { letters[k] = stepLetter(base[k] || 'D', steps[k]); });
    return letters;
  }

  /**
   * Regra de interação entre poderes (quem afeta quem).
   * @param {{attackerNature?:string, attackerSystem?:string, element?:string|null, defenderNature?:string, defenderSystem?:string, defenderBody?:string|null, defenderElement?:string|null, nullifier?:string|null, defenderFruit?:object|null}} input
   * @returns {{multiplier:number, touches:boolean, cancelsDefenderPower:boolean, reasons:string[]}}
   */
  function resolveInteraction(input) {
    const p = input || {};
    const d = powerData();
    const atkNature = String(p.attackerNature || systemNature(p.attackerSystem, null) || 'FISICO').toUpperCase();
    const defSystem = p.defenderSystem ? String(p.defenderSystem).toLowerCase() : null;
    const defNature = String(p.defenderNature || (defSystem ? systemNature(defSystem, p.defenderFruit || null) : 'FISICO')).toUpperCase();
    const defSystems = (Array.isArray(p.defenderSystems) && p.defenderSystems.length ? p.defenderSystems : [defSystem]).filter(Boolean);
    const reasons = [];
    let multiplier = 1;
    let touches = true;
    const nul = p.nullifier ? d.nullifiers[p.nullifier] : null;
    const nulHits = (sysId) => Boolean(nul) && nul.cancelsSystems.includes(sysId);
    const cancelsDefenderPower = Boolean(nul) && (defSystems.some(nulHits) || nul.cancelsNatures.includes(defNature));

    const row = d.matrix[atkNature] || {};
    if (typeof row[defNature] === 'number') {
      multiplier *= row[defNature];
      reasons.push((d.natures[atkNature] ? d.natures[atkNature].label : atkNature) + ' → ' + (d.natures[defNature] ? d.natures[defNature].label : defNature) + ': ×' + row[defNature]);
    }

    // Fruta calada (Pedra do Mar, Trevas) devolve o corpo de carne à Logia.
    const bodyId = p.defenderBody === 'intangivel' && nulHits('akuma_no_mi') ? null : p.defenderBody;
    const body = bodyId ? d.bodies[bodyId] : null;
    if (body && body.natureFloor && multiplier < body.natureFloor) {
      multiplier = body.natureFloor;
      reasons.push(body.label + ': o corpo sente o golpe em parte.');
    }
    if (body && body.solarSystems && (p.solarForge || body.solarSystems.includes(String(p.attackerSystem || '').toLowerCase()))) {
      multiplier = Math.max(1, multiplier * body.solarMult);
      reasons.push('Forja solar fere a entidade por inteiro.');
    }
    if (body && bodyId === 'intangivel') {
      const touchedByNature = body.touchedBy.includes(atkNature);
      const counter = body.elementCounter && elementEdge(p.element, p.defenderElement) > 1;
      if (!touchedByNature && !counter) {
        touches = false;
        multiplier = 0;
        reasons.push(body.label + ': só espírito/vontade ou um elemento que vence o dela toca o corpo.');
      } else if (counter && !touchedByNature) {
        reasons.push(body.label + ': o elemento atacante vence o elemento da Logia.');
      }
    }
    if (multiplier === 0) touches = false;

    const edge = elementEdge(p.element, p.defenderElement);
    if (touches && edge !== 1) {
      multiplier *= edge;
      reasons.push(ELEMENT_TABLE[p.element].label + ' contra ' + ELEMENT_TABLE[p.defenderElement].label.toLowerCase() + ': ×' + edge);
    }

    if (nul) {
      reasons.push(nul.label + (cancelsDefenderPower ? ' corta o poder ativo do alvo (dano físico já aplicado não volta).' : ' não tem efeito sobre esse poder.'));
    }
    if (!reasons.length) reasons.push('Sem vantagem nem bloqueio: o golpe vale pelo que é.');
    return { multiplier: Math.round(multiplier * 100) / 100, touches, cancelsDefenderPower, attackerNature: atkNature, defenderNature: defNature, reasons };
  }

  /**
   * O elemento de uma técnica na mão do capitão: o da ficha dela; o da fruta, nas técnicas da fruta; o do caminho, nas técnicas que são
   * o próprio elemento do mago (ELEMENT_BY_PATH). Save antigo guardou um palpite na fruta: quem manda é o catálogo.
   * @param {string|object|null} ref código ou técnica com systemId
   * @returns {string|null}
   */
  function techElement(ref) {
    const found = ref && typeof ref === 'object' ? { tech: ref, systemId: ref.systemId } : ref ? findTechnique(ref) : null;
    if (!found) return null;
    const ps = ensurePowerSheet();
    if (found.systemId === 'akuma_no_mi') return ps && ps.fruit ? fruitElement(ps.fruit.name) : null;
    const path = ELEMENT_BY_PATH.includes(found.tech.id) && ps && ps.affinityId === found.systemId ? powerPathById(ps.path) : null;
    return elementOf(found.tech.element || (path && path.element));
  }

  /** O que o elemento fez no golpe do capitão, para a cena. null quando a técnica não tem elemento ou o poder dela não feriu. */
  function elementNote(techId, foeId, env, result) {
    const id = techElement(techId);
    const prof = id && result.residualEnergyDamage > 0 ? defenderProfile(foeId) : null;
    return prof ? { id, edge: elementEdge(id, prof.element), foe: prof.element, place: env.elements[id] || 1 } : null;
  }

  /**
   * Domínio ganho = base × ritmo da campanha × rank da fruta (× talento, só em save antigo). No muro, para um ponto antes.
   */
  function gainMastery(ps, sysId, amount, tx) {
    const isFruit = sysId === 'akuma_no_mi';
    // Fruta de rank alto se domina mais devagar (RANK_RULES.fruitMasteryMult).
    const fruitRank = (isFruit && ps.fruit) ? (ps.fruit.rank || fruitRankByName(ps.fruit.name)) : null;
    const talent = isFruit ? null : POWER_POTENTIAL[ps.potential];
    const mult = isFruit ? ((fruitRank && RANK_RULES.fruitMasteryMult[fruitRank]) || 1) : (talent ? talent.mult : 1);
    const now = Math.max(0, Number(ps.mastery[sysId] || 0));
    // Uma casa decimal: com ganhos pequenos, o talento e o mestre sumiriam no arredondamento.
    let goal = Math.round((now + amount * mult * paceRule().xpMult) * 10) / 10;
    const next = powerData().stages.find(s => s.stage === stageForXp(now).stage + 1);
    if (next && goal >= next.xp && !gateOpen(ps, sysId, next.stage)) goal = Math.max(now, next.xp - 1);
    return raiseStage(ps, sysId, goal, tx);
  }

  /**
   * Confere, sem alterar estado, se o capitão pode usar a técnica agora:
   * dono do poder, tipo de fruta, fruta desligada, estágio e energia.
   * @returns {{ok:boolean, msg?:string, blockedByRule?:string}}
   */
  function checkTechnique(techId, opts) {
    const o = opts || {};
    const found = findTechnique(techId);
    if (!found) return { ok: false, msg: 'Técnica desconhecida: ' + techId, blockedByRule: 'POWER-UNKNOWN' };
    const ps = ensurePowerSheet();
    if (!ps || !activeSystemIds(ps).includes(found.systemId)) return { ok: false, msg: 'Essa técnica não pertence aos poderes do capitão.', blockedByRule: 'POWER-NOT-OWNED' };
    if (found.systemId === 'akuma_no_mi' && ps.fruit && found.fruitType !== ps.fruit.type) return { ok: false, msg: 'Essa técnica é de outro tipo de fruta.', blockedByRule: 'POWER-NOT-OWNED' };
    if (o.fruitSuppressed && found.systemId === 'akuma_no_mi') return { ok: false, msg: 'A fruta está desligada (Pedra do Mar ou água parada).', blockedByRule: 'NULL-KAIROUSEKI' };
    const bearerFx = window.UVP_EQUIPMENT_ENGINE && typeof window.UVP_EQUIPMENT_ENGINE.bearerSpecialEffects === 'function' ? window.UVP_EQUIPMENT_ENGINE.bearerSpecialEffects() : null;
    if (bearerFx && bearerFx.suppressedSystems && bearerFx.suppressedSystems.includes(found.systemId)) {
      const viaPet = bearerFx.ruleIds && bearerFx.ruleIds.includes('petricita');
      return {
        ok: false,
        msg: viaPet
          ? 'Petricita carregada pelo capitão cala ' + (found.systemId === 'akuma_no_mi' ? 'a Fruta do Diabo' : 'a mana') + ' enquanto estiver com ele.'
          : 'A fruta está desligada (Kairouseki carregado pelo capitão).',
        blockedByRule: viaPet ? 'SPECIAL-PETRICITA' : 'NULL-KAIROUSEKI'
      };
    }
    const own = sheetTechniques(ps, found.systemId).find(t => t.id === found.tech.id);
    if (!own) return { ok: false, msg: found.tech.name + ' é de um caminho que o capitão não segue.', blockedByRule: 'POWER-PATH' };
    found.tech = own;
    const st = stageForXp(ps.mastery[found.systemId]);
    if (found.tech.stage > st.stage && !ps.learnedExtra.includes(found.tech.id)) {
      return { ok: false, msg: found.tech.name + ' exige estágio ' + found.tech.stage + '; o capitão está no estágio ' + st.stage + ' (' + st.label + ').', blockedByRule: 'POWER-STAGE' };
    }
    if (!knowsTechnique(ps, found.systemId, found.tech)) return { ok: false, msg: found.tech.name + ' ainda não sai: falta treino.', blockedByRule: 'POWER-LEARNING' };
    const energy = Number(ps.energy[found.systemId] || 0);
    const overexert = energy < found.tech.cost;
    if (overexert && !o.overexert) {
      return { ok: false, msg: 'Energia insuficiente para ' + found.tech.name + ' (' + energy + '/' + found.tech.cost + '). Forçar além do limite causa uma lesão de alguns dias.', blockedByRule: 'POWER-ENERGY' };
    }
    return { ok: true, found, ps, energy, overexert };
  }

  /**
   * Usa uma técnica da ficha: confere estágio, energia e regras; gasta energia e dá maestria.
   * Não aplica dano: o combate (resolveTurn) chama esta função e aplica o resultado.
   * A Autoridade de Regras (03) chama checkTechnique para a ação POWER_USE.
   */
  function useTechnique(techId, opts) {
    const chk = checkTechnique(techId, opts);
    if (!chk.ok) return chk;
    const { found, ps, energy, overexert } = chk;
    const gate = rulesGateCheck('Usar técnica ' + found.tech.name, { actionType: 'POWER_USE', techniqueId: found.tech.id, systemId: found.systemId, fruitSuppressed: Boolean(opts && opts.fruitSuppressed), overexert: Boolean(opts && opts.overexert) });
    if (gate && gate.allowed === false) return { ok: false, msg: gate.reason || 'Bloqueado pela Autoridade de Regras.', blockedByRule: gate.blockedByRule || 'RULES_GATE' };
    return runTx('Técnica: ' + found.tech.name, ['UVP_POWER_ENGINE'], (tx) => {
      ps.energy[found.systemId] = Math.max(0, energy - found.tech.cost);
      const ovr = powerData().tuning.overexertion || {};
      const part = (ovr.partByKind && ovr.partByKind[found.tech.kind]) || 'corpo';
      let injury = null;
      if (typeof addInjury === 'function') {
        if (overexert) {
          injury = addInjury('Capitão', 'Esforço além do limite: ' + found.tech.name, { part, severity: ovr.severity || 'moderada', cause: 'POWER_OVEREXERT' });
        } else if ((found.tech.selfDamage || 0) >= (ovr.selfInjuryAt || 10)) {
          injury = addInjury('Capitão', 'Custo de ' + found.tech.name, { part, severity: ovr.selfInjurySeverity || 'leve', cause: 'POWER_SELF_DAMAGE' });
        }
      }
      gainMastery(ps, found.systemId, powerData().tuning.xpPerTechniqueUse, tx);
      const stage = stageForXp(ps.mastery[found.systemId]).stage;
      ps.lastTechnique = { id: found.tech.id, name: found.tech.name, systemId: found.systemId, day: (state && state.worldDay) || 1 };
      if (found.tech.selfDamage && window.UVP_ENGINES_V6) {
        const v = ensureState();
        if (v) v.combat.playerFatigue = clamp(v.combat.playerFatigue + found.tech.selfDamage, 0, 100);
      }
      if (tx) tx.queueEvent('POWER_TECHNIQUE_USED', { techniqueId: found.tech.id, systemId: found.systemId, cost: found.tech.cost, stage }, { sourceEngine: 'UVP_POWER_ENGINE' });
      else safeSave();
      return {
        ok: true,
        technique: found.tech,
        systemId: found.systemId,
        nature: found.tech.natureOverride || systemNature(found.systemId, ps.fruit),
        element: techElement(found.tech.id),
        stage,
        energyLeft: ps.energy[found.systemId],
        overexert: Boolean(overexert),
        injury
      };
    });
  }

  /**
   * Quem pode ensinar o capitão agora: alguém do bando ou um amigo vivo na ilha, com o mesmo poder e
   * estágio acima do dele; ou a gente de uma cultura amiga, na ilha dela. Fruta só se aprende com quem comeu uma.
   * @param {string} [systemId] o poder; sem ele, a afinidade
   * @returns {{id: (string|null), name: string}|null}
   */
  function masterHere(systemId) {
    const ps = ensurePowerSheet();
    const sysId = systemId || (ps && ps.affinityId);
    if (!ps || !activeSystemIds(ps).includes(sysId)) return null;
    const isFruit = sysId === 'akuma_no_mi';
    const R = POWER_MASTER_RULES;
    const need = stageForXp(ps.mastery[sysId]).stage + R.minStageAbove;
    const fits = (n) => Boolean(n) && (isFruit ? Boolean(n.akumaType) : n.affinityId === sysId) && n.alive !== false && Number(n.stage) >= need;
    const mate = arcsFreeCrew().find(m => fits(findKnownNpc(m.id) || m));
    if (mate) return { id: mate.id, name: mate.name };
    const friend = knownNpcs().find(n => fits(n) && npcLives(n) && n.islandCode && n.islandCode === state.islandCode && Number(n.relationScore) >= R.minRelation);
    if (friend) return { id: friend.id, name: friend.name };
    if (isFruit) return null;
    const isl = arcsHere();
    const own = isl ? cultureIndexOf(isl) : -1;
    const tradition = own >= 0 ? traditionOf(CULTURES[own]) : null;
    return tradition && tradition.systemId === sysId && cultureBond(own) >= R.minCultureBond ? { id: null, name: '' } : null;
  }

  /**
   * Cena de treino, uma por dia: maestria sem gastar energia em combate. Com mestre rende mais. No muro, só o
   * dia com mestre conta (wall.lessons); sozinho o domínio não anda.
   */
  function trainSystem(sysId, reason) {
    const ps = ensurePowerSheet();
    const id = String(sysId || (ps && ps.affinityId) || '').toLowerCase();
    if (!ps || !activeSystemIds(ps).includes(id)) return { ok: false, msg: 'O capitão não tem esse poder.' };
    const blocked = playerGate('train_power', { lastDay: ps.lastTrainDay });
    if (blocked) return blocked;
    return runTx('Treino de poder (' + id + ')', ['UVP_POWER_ENGINE'], (tx) => {
      ps.lastTrainDay = livingDay();
      const master = masterHere(id);
      const before = stageForXp(ps.mastery[id]).stage;
      const wasHeld = atWall(ps, id);
      gainMastery(ps, id, powerData().tuning.xpPerTrainingScene * (master ? POWER_MASTER_RULES.xpMult : 1), tx);
      if (master && wasHeld) noteFeat(ps, id, 'mestre', tx);
      const stage = stageForXp(ps.mastery[id]).stage;
      if (tx) tx.queueEvent('POWER_TRAINED', { systemId: id, stage, reason: String(reason || 'Treino') }, { sourceEngine: 'UVP_POWER_ENGINE' });
      else safeSave();
      const wall = stage === before ? gateView(ps, id, stage) : null;
      return { ok: true, systemId: id, stage, xp: Math.floor(ps.mastery[id]), stageUp: stage > before, master, wall: wall && wall.held ? wall : null };
    });
  }

  /** Vias que o capitão ainda pode aprender como segunda (vazio quando não é a hora ou o poder é de nascença). */
  function secondPathOptions() {
    const ps = ensurePowerSheet();
    if (!ps || !ps.affinityId || ps.secondPath || !POWER_PATH_RULES.learnable.includes(ps.affinityId)) return [];
    if (stageForXp(ps.mastery[ps.affinityId]).stage < POWER_PATH_RULES.second.fromStage) return [];
    return powerPathsOf(ps.affinityId).filter(p => POWER_PATH_RULES.drawWeight[p.rarity] && p.id !== ps.path)
      .map(p => ({ id: p.id, name: p.name, rarity: p.rarity, summary: p.summary }));
  }

  /** O capitão começa uma segunda via. Uma vez na vida. */
  function chooseSecondPath(pathId) {
    const pick = secondPathOptions().find(p => p.id === pathId);
    if (!pick) return { ok: false, msg: 'Esse caminho não está aberto para o capitão.' };
    const blocked = playerGate('learn_second_path');
    if (blocked) return blocked;
    const ps = ensurePowerSheet();
    return sheetWrite('Segunda via: ' + pick.name, (tx) => {
      ps.secondPath = pick.id;
      if (tx) tx.queueEvent('POWER_SECOND_PATH', { systemId: ps.affinityId, pathId: pick.id }, { sourceEngine: 'UVP_POWER_ENGINE' });
      return { ok: true, path: pick };
    });
  }

  /**
   * O pacto que se oferece nesta cena, ou null. Raro, só no desespero e tirado da semente: a mesma
   * cena dá sempre a mesma resposta.
   * @param {number} scene
   */
  function pactOffer(scene) {
    const ps = ensurePowerSheet();
    const v = ensureState();
    const R = POWER_PACT_RULES;
    if (!ps || !v || !ps.affinityId || ps.pact || stageForXp(ps.mastery[ps.affinityId]).stage < R.minStage) return null;
    const hurt = (state.injuries || []).some(i => i && i.target === 'Capitão' && (i.permanent || Number(i.daysRemaining) > 0));
    if (!hurt && Number(v.combat.playerFatigue) < R.fatigueAt) return null;
    if (npcRng('pacto|' + ((state.meta && state.meta.campaignSeed) || '') + '|' + Number(scene))() * 100 >= R.scenePct) return null;
    const pact = powerPactOf(ps.affinityId);
    return { id: pact.id, name: pact.name, offer: pact.offer, price: pact.price };
  }

  /** O capitão aceita o pacto oferecido na cena. Para sempre e um só. */
  function sealPact(scene) {
    const offer = pactOffer(scene);
    if (!offer) return { ok: false, msg: 'Não há pacto nenhum na mesa.' };
    const blocked = playerGate('seal_pact');
    if (blocked) return blocked;
    const ps = ensurePowerSheet();
    return sheetWrite('Pacto: ' + offer.name, (tx) => {
      ps.pact = { id: offer.id, day: Number(state.worldDay) || 1 };
      ps.energy[ps.affinityId] = Math.min(ps.energy[ps.affinityId], maxEnergyFor(ps, ps.affinityId));
      if (tx) tx.queueEvent('POWER_PACT_SEALED', { systemId: ps.affinityId, pactId: offer.id }, { sourceEngine: 'UVP_POWER_ENGINE' });
      safeLedger('PODER', 'Pacto selado: ' + offer.name + '.');
      return { ok: true, name: offer.name, sealed: powerPactOf(ps.affinityId).sealed };
    });
  }

  /** Técnica de cura que o capitão pode usar em alguém agora, ou null. */
  function healingAvailable() {
    const ps = ensurePowerSheet();
    if (!ps || !curableInjury()) return null;
    const list = activeSystemIds(ps).flatMap(id => sheetTechniques(ps, id)).filter(t => t.kind === 'cura' && checkTechnique(t.id).ok);
    const best = list.sort((a, b) => b.stage - a.stage)[0];
    return best ? { id: best.id, name: best.name, target: curableInjury().target } : null;
  }

  /** O capitão gasta uma técnica de cura fora de luta: um ferimento que sara, sara antes. */
  function healWithTechnique(techId) {
    const ready = healingAvailable();
    if (!ready || ready.id !== techId) return { ok: false, msg: 'O capitão não tem como curar ninguém agora.' };
    const blocked = playerGate('heal_power');
    if (blocked) return blocked;
    return runTx('Cura: ' + ready.name, ['UVP_POWER_ENGINE'], () => {
      const inj = curableInjury();
      const used = useTechnique(ready.id);
      if (!used.ok) return used;
      return Object.assign({ ok: true, name: ready.name, target: inj.target }, applyHealing(used.technique, inj));
    });
  }

  /** Efeito de uma técnica de cura: baixa a fadiga do capitão e adianta um ferimento que não é permanente. */
  function applyHealing(tech, injury) {
    const E = POWER_KIND_EFFECTS.cura;
    const v = ensureState();
    v.combat.playerFatigue = clamp(v.combat.playerFatigue - Math.round((tech.heal || 0) * E.healFatiguePerPoint), 0, 100);
    if (injury) injury.daysRemaining = Math.max(1, injury.daysRemaining - E.healInjury);
    return { injuryDays: injury ? injury.daysRemaining : null };
  }

  /**
   * O que o alvo traz para a luta: sistemas, natureza, corpo, elemento e o que corta poder.
   * Vem do dossiê ou do banco; quem não tem poder devolve o corpo comum.
   */
  function defenderProfile(actorId) {
    const n = npcCombatProfile(actorId);
    if (!n) return null;
    const bank = n.bankId ? npcBankById(n.bankId) : npcBankById(n.id);
    const systems = [n.affinityId, n.akumaType ? 'akuma_no_mi' : null].filter(Boolean);
    const sys = getSystem(n.affinityId);
    const cursed = n.body === 'maldito';
    const logia = n.akumaType === 'Logia';
    return {
      systems,
      nature: cursed ? 'MALDICAO' : sys ? sys.nature : n.akumaType ? powerData().akuma.natureByType[n.akumaType] : 'FISICO',
      body: cursed ? 'maldito' : logia ? 'intangivel' : (sys && sys.nature === 'MALDICAO') ? 'humano' : null,
      element: elementOf((logia && POWER_SCENE_RULES.logiaElement[String(n.bankId || n.id).toUpperCase()]) || (npcPathOf(n) || {}).element),
      fruitType: n.akumaType || null,
      nullifier: (bank && bank.nullifier) || null
    };
  }

  /** O que as peças do capitão fazem com o corpo do alvo (pelo nome da peça da mão). */
  function weaponPowerTraits() {
    const arm = getGearBoost().pieces.find(x => x.slot === 'arma');
    const name = arm ? arm.name : '';
    const S = POWER_SCENE_RULES;
    return { seaStone: S.seaStoneGear.test(name), solar: S.solarGear.test(name) || Boolean(arm && ((catalogItem(arm.itemId) || {}).specialRules || []).includes('forja_solar')), blessed: S.blessedGear.test(name) };
  }

  /** Técnicas de luta que o capitão pode usar agora, da mais forte para a mais fraca. */
  function combatTechniques(opts) {
    const ps = ensurePowerSheet();
    if (!ps) return [];
    return activeSystemIds(ps).flatMap(sysId => sheetTechniques(ps, sysId).map(t => Object.assign({ systemId: sysId }, t)))
      .filter(t => checkTechnique(t.id, opts).ok);
  }

  /**
   * O que o capitão tem contra este alvo agora: a técnica que mais fere, uma que abre a guarda, se o
   * aço comum encontra o corpo e se a água parada resolve. Só leitura; a cena monta as opções.
   * Com a cena, reveza entre as técnicas que ferem quase igual (POWER_SCENE_RULES.nearBest) e entre as que abrem a guarda.
   * @param {string} defenderId
   * @param {number} [scene]
   */
  function fightChoices(defenderId, scene) {
    const prof = defenderProfile(defenderId) || { systems: [], nature: 'FISICO', body: null, element: null, fruitType: null, nullifier: null };
    const v = ensureState();
    const ps = ensurePowerSheet();
    const blade = weaponPowerTraits();
    const nature = (t) => t.natureOverride || systemNature(t.systemId, ps.fruit);
    const reach = (t) => resolveInteraction({
      attackerNature: nature(t), attackerSystem: t.systemId, solarForge: blade.solar, nullifier: (t.selfOnly ? null : t.nullifier) || (blade.seaStone ? 'kairouseki' : null),
      element: techElement(t),
      defenderSystem: prof.systems[0], defenderSystems: prof.systems, defenderNature: prof.nature, defenderBody: prof.body, defenderElement: prof.element,
      defenderFruit: prof.fruitType ? { type: prof.fruitType } : null
    });
    const turn = Math.max(0, Math.floor(Number(scene) || 0));
    const best = (list) => {
      const sorted = list.map(t => ({ t, worth: t.power * reach(t).multiplier })).filter(x => x.worth > 0).sort((a, b) => b.worth - a.worth);
      const near = sorted.filter(x => x.worth >= sorted[0].worth * POWER_SCENE_RULES.nearBest);
      return near.length ? near[turn % near.length] : null;
    };
    const hits = (opts) => combatTechniques(opts).filter(t => t.kind === 'ataque');
    const ready = best(hits());
    const forced = ready ? null : best(hits({ overexert: true }));
    const pick = ready || forced;
    const opened = v && v.combat.opening && v.combat.opening.targetId === String(defenderId).toUpperCase();
    const opens = (t) => (t.kind === 'controle' ? reach(t).touches : t.kind === 'anulacao' ? reach(t).cancelsDefenderPower : true);
    const setups = opened ? [] : combatTechniques().filter(t => (POWER_KIND_EFFECTS[t.kind] || {}).opening && !t.selfOnly && opens(t)).reverse();
    // As opções de guarda só aparecem em cena par: o revezamento anda de duas em duas.
    const latest = setups.filter(t => t.stage >= setups[0].stage - 1);
    const setup = latest.length ? latest[Math.floor(turn / 2) % latest.length] : null;
    const steel = resolveInteraction({ attackerNature: blade.blessed ? 'VITAL' : 'FISICO', solarForge: blade.solar, nullifier: blade.seaStone ? 'kairouseki' : null, defenderSystem: prof.systems[0], defenderSystems: prof.systems, defenderNature: prof.nature, defenderBody: prof.body });
    return {
      technique: pick ? { id: pick.t.id, name: pick.t.name, note: pick.t.note, overexert: !ready, element: techElement(pick.t), edge: elementEdge(techElement(pick.t), prof.element) } : null,
      setup: setup ? { id: setup.id, name: setup.name, note: setup.note, kind: setup.kind } : null,
      steelTouches: !['intangivel', 'maldito'].includes(prof.body) || steel.touches,
      water: prof.body === 'intangivel',
      ownFruit: Boolean(ps && ps.fruit)
    };
  }

  /** Sinais do que nasceu com o capitão, em prosa; nada aqui diz número nem nome de talento. */
  function birthSigns() {
    const ps = ensurePowerSheet();
    if (!ps || !ps.affinityId) return [];
    const lore = POWER_STAGE_LORE.find(l => l.id === ps.affinityId);
    return [POWER_POTENTIAL[ps.potential] && POWER_POTENTIAL[ps.potential].sign, ps.birthright && !ps.birthrightAwake && lore ? lore.birthSign : ''].filter(Boolean);
  }

  function regenEnergy(amount) {
    const ps = ensurePowerSheet();
    if (!ps) return;
    const ids = activeSystemIds(ps).filter(sysId => Number(ps.energy[sysId] || 0) < maxEnergyFor(ps, sysId));
    if (!ids.length) return;
    sheetWrite('Energia de poder recuperada', () => {
      ids.forEach(sysId => {
        const max = maxEnergyFor(ps, sysId);
        ps.energy[sysId] = clamp(Number(ps.energy[sysId] || 0) + amount, 0, max);
      });
      return { ok: true };
    });
  }


  /** Resumo curto para o contexto do narrador (só texto; números não vão para a IA mudar). */
  function getNarrativeSummary() {
    const sheet = getPowerSheet();
    if (!sheet || !sheet.systems.length) return null;
    return {
      powers: sheet.systems.map(s => s.label + ' (' + s.universe + ', estágio ' + s.stageLabel + ')' + (s.id !== 'akuma_no_mi' && sheet.path ? ', ' + sheet.path.name : '')),
      lastTechnique: sheet.lastTechnique ? sheet.lastTechnique.name : null,
      weaknesses: sheet.systems.map(s => s.weakness).filter(Boolean)
    };
  }

  /**
   * O que o códex conta de uma técnica da cultura, para a cena e para o pedido à IA. null nas outras técnicas.
   * @param {string} techId
   * @returns {{name: string, sign: string, effect: string, limit: string}|null}
   */
  function techniqueLore(techId) {
    const found = findTechnique(techId);
    return found && (found.tech.culture || found.tech.codexTech) ? { name: found.tech.name, sign: found.tech.sign, effect: found.tech.effect, limit: found.tech.limit } : null;
  }

  /** Texto legível da regra de interação, para telas e Códex. */
  function describeInteractionRules() {
    const d = powerData();
    const rows = d.systems.map(sys => {
      const nat = sys.nature;
      const row = d.matrix[nat] || {};
      const affects = Object.keys(d.natures).filter(n => (typeof row[n] === 'number' ? row[n] : 1) > 0);
      const blocked = Object.keys(d.natures).filter(n => row[n] === 0);
      return {
        systemId: sys.id,
        system: sys.label + ' (' + sys.universe + ')',
        nature: d.natures[nat] ? d.natures[nat].label : nat,
        affects: affects.map(n => d.natures[n].label).join(', '),
        doesNotAffect: blocked.length ? blocked.map(n => d.natures[n].label).join(', ') : 'nada, alcança todas as naturezas',
        weakness: sys.weakness
      };
    });
    const ak = d.akuma;
    if (ak) {
      Object.keys(ak.natureByType).forEach(type => {
        const nat = ak.natureByType[type];
        const row = d.matrix[nat] || {};
        const names = (pick) => Object.keys(d.natures).filter(n => pick(typeof row[n] === 'number' ? row[n] : 1)).map(n => d.natures[n].label).join(', ');
        rows.push({
          systemId: ak.id,
          system: ak.label + ', ' + type + ' (' + ak.universe + ')',
          nature: d.natures[nat].label,
          affects: names(v => v > 0),
          doesNotAffect: names(v => v === 0) || 'nada, alcança todas as naturezas',
          weakness: ak.weakness
        });
      });
    }
    return {
      natures: d.natures,
      elements: ELEMENT_IDS.map(id => Object.assign({ id, label: ELEMENT_TABLE[id].label }, elementMatchups(id))),
      rows,
      bodies: d.bodies,
      nullifiers: d.nullifiers,
      principle: 'Quem afeta quem depende da natureza da energia. Nenhum poder anula todos os outros; anulações são específicas e nunca desfazem dano físico. Elemento só faz o golpe render mais ou menos, nunca zera.'
    };
  }

  if (typeof window !== 'undefined' && window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') {
    window.UVP_EVENT_BUS.on('WORLD_DAYS_ADVANCED', (evt) => {
      const days = Math.max(1, Number((evt && evt.payload && evt.payload.days) || 1));
      regenEnergy(powerData().tuning.energyRegenPerDay * days);
    }, { engine: 'UVP_POWER_ENGINE', priority: 60 });
    window.UVP_EVENT_BUS.on('PLAYER_RESTED', () => {
      regenEnergy(powerData().tuning.energyRegenOnRest);
    }, { engine: 'UVP_POWER_ENGINE', priority: 60 });
  }

  window.UVP_POWER_ENGINE = Object.freeze({
    version: '1.0.0',
    getSystem,
    setupPowerSheet,
    eatPendingFruit,
    getPowerSheet,
    computePlayerAxes,
    resolveInteraction,
    elementEdge,
    useTechnique,
    trainSystem,
    masterHere,
    secondPathOptions,
    chooseSecondPath,
    pactOffer,
    sealPact,
    healingAvailable,
    healWithTechnique,
    combatTechniques,
    fightChoices,
    birthSigns,
    defenderProfile,
    regenEnergy,
    checkTechnique: (techId, opts) => { const r = checkTechnique(techId, opts); return r.ok ? { ok: true, techniqueId: r.found.tech.id, systemId: r.found.systemId } : r; },
    getNarrativeSummary,
    techniqueLore,
    describeInteractionRules,
    codexTechniquesForPath: (pathId, late) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.codexTechsForPath(typeof pathId === 'string' ? powerPathById(pathId) : pathId, late) : []),
    specialRuleById: (id) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.specialRuleById(id) : null),
    cultureRuleFor: (sysId) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.cultureRuleBySystem(sysId) : null),
    evaluateSpecialRules: (ctx) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.evaluateCombatSpecialRules(ctx) : null),
  });

  // --------
  // CRIAÇÃO RÁPIDA DE PERSONAGEM (UVP_CHARACTER_CREATION)
  // Nome, idade, descrição curta e poder (1 afinidade, ou 1 fruta + 1 afinidade).
  // Sem bando, navio, capítulo ou recrutas prontos: tudo isso vem da narração.
  // --------
  function creationRules() {
    return (typeof CREATION_RULES !== 'undefined') ? CREATION_RULES : {
      nameMax: 40, ageMin: 14, ageMax: 60, ageDefault: 18, descriptionMax: 280, fruitDrawPerType: 3,
      fruitTypes: ['Logia', 'Paramecia', 'Zoan'],
      powerModes: { fruta_e_afinidade: { fruit: true }, so_afinidade: { fruit: false } }, paceDefault: 'lento'
    };
  }

  /** Número aleatório em [0, 1) com a fonte de entropia do navegador quando houver. */
  function secureRandom() {
    const c = (typeof window !== 'undefined' && window.crypto) || (typeof crypto !== 'undefined' ? crypto : null);
    if (c && typeof c.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      c.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  }

  function fruitPoolByType(type) {
    // Frutas míticas do códex único (MYTHIC_FRUITS_200), sem a linha de custo que o catálogo acrescenta.
    const tipo = type === 'Logia' ? 'Logia Mítica' : (type === 'Zoan' ? 'Zoan Mítica' : 'Paramecia Mítica');
    const src = typeof MYTHIC_FRUITS_200 !== 'undefined' ? MYTHIC_FRUITS_200 : [];
    return src.filter(f => f.type === tipo).map(f => ({ name: f.name, desc: String(f.desc || '').replace(/\s*Custo: [^]*$/, ''), type }));
  }

  /**
   * Sorteia as frutas oferecidas na criação: fruitDrawPerType de cada tipo, sem repetir.
   * @param {() => number} [rand] gerador em [0,1) (testes passam um fixo); padrão: crypto.
   * @returns {{Logia: object[], Paramecia: object[], Zoan: object[]}}
   */
  function drawFruitOptions(rand) {
    const rnd = typeof rand === 'function' ? rand : secureRandom;
    const rules = creationRules();
    const out = {};
    rules.fruitTypes.forEach(type => {
      const pool = fruitPoolByType(type).map(f => Object.assign(f, { rank: fruitRankByName(f.name) }));
      const picked = [];
      // Sorteio com peso do rank (RANK_RULES.lootWeight): fruta mais forte aparece menos.
      const weightOf = (f) => (typeof RANK_RULES !== 'undefined' ? RANK_RULES.lootWeight[f.rank] : 1) || 1;
      while (picked.length < rules.fruitDrawPerType && pool.length) {
        const total = pool.reduce((sum, f) => sum + weightOf(f), 0);
        let x = rnd() * total;
        let idx = pool.length - 1;
        for (let i = 0; i < pool.length; i++) { x -= weightOf(pool[i]); if (x < 0) { idx = i; break; } }
        picked.push(pool.splice(idx, 1)[0]);
      }
      out[type] = picked.map(f => ({ name: f.name, desc: f.desc, type: f.type, rank: f.rank, value: f.type + ' — ' + f.name }));
    });
    return out;
  }

  /**
   * Vias oferecidas em cada afinidade, sorteadas uma vez por criação (drawPowerPaths, módulo 02).
   * @param {() => number} [rand] gerador em [0,1); padrão: crypto.
   * @returns {Object<string, object[]>}
   */
  function drawPathOptions(rand) {
    const rnd = typeof rand === 'function' ? rand : secureRandom;
    return Object.fromEntries(powerData().systems.map(s => [s.id, drawPowerPaths(s.id, rnd).map(p => ({ id: p.id, name: p.name, rarity: p.rarity, summary: p.summary, limit: p.limit }))]));
  }

  /**
   * Confere os dados da criação. A fruta, se houver, e a via têm de estar entre as sorteadas.
   * @returns {{ok:true, data:object}|{ok:false, errors:string[]}}
   */
  function validateCreation(input, draw, pathDraw) {
    const rules = creationRules();
    const p = input || {};
    const errors = [];
    const name = String(p.name || '').replace(/[<>]/g, '').trim().slice(0, rules.nameMax);
    if (!name) errors.push('Digite o nome do capitão.');
    const age = Math.round(Number(p.age));
    if (!Number.isFinite(age) || age < rules.ageMin || age > rules.ageMax) errors.push('Idade entre ' + rules.ageMin + ' e ' + rules.ageMax + ' anos.');
    const description = String(p.description || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
    if (description.length > rules.descriptionMax) errors.push('Descrição com no máximo ' + rules.descriptionMax + ' caracteres.');
    const classes = (typeof CREW_CLASSES !== 'undefined') ? CREW_CLASSES : [];
    const cls = classes.find(c => c.id === String(p.classId || '') && !c.captainOnly) || null;
    let subclass = String(p.subclass || '').trim();
    if (!cls) errors.push('Escolha a classe do capitão (uma das 11; Capitão é o cargo, não a classe).');
    else if (subclass && !cls.subclasses.includes(subclass)) errors.push('Subclasse inválida para ' + cls.label + '.');
    else if (!subclass && (rules.subclassRequiredFor || []).includes(cls.id)) errors.push(cls.label + ' precisa de uma subclasse (' + cls.subclasses.join(', ') + ').');
    const mode = rules.powerModes[p.mode] ? p.mode : 'so_afinidade';
    const sys = getSystem(p.affinityId);
    if (!sys || sys.id === 'akuma_no_mi') errors.push('Escolha uma afinidade entre os 12 sistemas de poder.');
    const path = sys && sys.id !== 'akuma_no_mi' ? (p.path ? powerPathById(p.path) : pathDraw ? null : defaultPowerPath(sys.id)) : null;
    if (sys && sys.id !== 'akuma_no_mi') {
      const offeredPaths = pathDraw ? (pathDraw[sys.id] || []).map(x => x.id) : null;
      if (!path) errors.push('Escolha o caminho do poder.');
      else if (path.systemId !== sys.id || path.rarity === 'lendaria' || (offeredPaths && !offeredPaths.includes(path.id))) errors.push('Esse caminho não está entre os sorteados.');
    }
    let fruit = null;
    if (rules.powerModes[mode].fruit) {
      const offered = draw ? Object.values(draw).flat().map(f => f.value) : null;
      if (!p.fruit) errors.push('Escolha uma das Frutas do Diabo sorteadas, ou mude para "só afinidade".');
      else if (offered && !offered.includes(String(p.fruit))) errors.push('Essa fruta não está entre as sorteadas.');
      else fruit = String(p.fruit);
    }
    // Sem raça escolhida, o capitão é humano; código que não existe é erro de quem chamou.
    const race = raceById(p.race);
    if (p.race && race.id !== String(p.race).toUpperCase()) errors.push('Raça desconhecida.');
    const pace = p.pace || rules.paceDefault;
    if (!PACE_RULES[pace]) errors.push('Ritmo desconhecido.');
    if (errors.length) return { ok: false, errors };
    return { ok: true, data: { pace, crewDeath: p.crewDeath === true, name, age, race: race.id, description, mode, affinityId: sys.id, affinityLabel: sys.label, path: path.id, pathName: path.name, fruit, classId: cls.id, classLabel: cls.label, subclass, seed: (typeof p.seed === 'string' && p.seed.trim()) ? p.seed.trim().slice(0, 64) : null } };
  }

  /** Semente nova de campanha (aleatória do navegador; o nome só entra como sal). */
  function newCampaignSeed(name) {
    let rnd = '';
    try {
      const c = (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') ? crypto : null;
      if (c) rnd = Array.from(c.getRandomValues(new Uint32Array(2))).map(n => n.toString(36)).join('');
    } catch (e) { rnd = ''; }
    if (!rnd) rnd = Math.floor(Math.random() * 0x7fffffff).toString(36) + Date.now().toString(36);
    return String(name || '').slice(0, 16) + '#' + rnd;
  }

  /**
   * Começa a campanha com a ficha criada. Uma transação só (idempotente: duplo clique não duplica).
   * @param {object} input {name, age, race?, description, mode, affinityId, fruit, classId, subclass, pace?, crewDeath?, seed?}
   *   seed (opcional) fixa a semente da campanha; sem ela, cada campanha nova sorteia a sua.
   * @param {object} [draw] frutas sorteadas mostradas ao jogador (para conferir a escolha)
   * @param {object} [pathDraw] vias sorteadas mostradas ao jogador (para conferir a escolha)
   */
  function startCampaign(input, draw, pathDraw) {
    const v = validateCreation(input, draw, pathDraw);
    if (!v.ok) return { ok: false, msg: v.errors[0], errors: v.errors };
    const d = v.data;
    if (typeof state === 'undefined' || !state) return { ok: false, msg: 'Estado indisponível.' };
    // Semente da campanha: duas campanhas com o mesmo nome não encontram as mesmas pessoas.
    const campaignSeed = d.seed || newCampaignSeed(d.name);
    const execStart = (tx) => {
      state.started = true;
      state.meta.campaignSeed = campaignSeed;
      state.meta.pace = d.pace;
      state.meta.crewDeath = d.crewDeath;
      state.meta.captainName = d.name;
      state.meta.captainAge = d.age;
      state.meta.crewName = '';
      state.meta.shipName = '';
      const openingIsland = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : null;
      // Local atual tem um dono só (state.islandCode); ilha, nome e mar são leituras dele.
      if (openingIsland) {
        state.islandCode = openingIsland.code;
        if (!Array.isArray(state.visitedIslands)) state.visitedIslands = [];
        if (!state.visitedIslands.some(x => x.name && x.name.toLowerCase() === openingIsland.name.toLowerCase())) {
          state.visitedIslands.unshift({ code: openingIsland.code, name: openingIsland.name, sea: openingIsland.sea, culture: openingIsland.culture, danger: openingIsland.danger, stance: openingIsland.stance, note: 'Ilha inicial (Dia 1).' });
        }
      }
      if (openingIsland) recordIslandArrival(openingIsland);
      if (state.arc) { state.arc.name = 'Começo da jornada'; state.arc.activePoint = 1; }
      state.meta.sceneNumber = 1;
      state.meta.objective = 'Livre: a história segue as escolhas do capitão.';

      if (!state.captainCanon || typeof state.captainCanon !== 'object') state.captainCanon = {};
      const cc = state.captainCanon;
      cc.name = d.name;
      cc.age = d.age;
      cc.race = d.race;
      cc.appearance = d.description;
      cc.description = d.description;
      cc.powerMode = d.mode;
      cc.classId = d.classId;
      cc.subclass = d.subclass;
      cc.crewClass = d.classLabel + (d.subclass ? '/' + d.subclass : '');
      cc.fruitDraw = draw ? JSON.parse(JSON.stringify(draw)) : null;
      // A idade é escolhida aqui e fica travada daqui em diante (enforceLockedAges).
      if (state.timeControl && state.timeControl.ageSnapshot) {
        state.timeControl.ageSnapshot['captainCanon:age'] = d.age;
        state.timeControl.ageSnapshot['meta:captainAge'] = d.age;
      }
      const sheet = setupPowerSheet({ affinityId: d.affinityId, fruit: d.fruit, path: d.path });
      if (!sheet || !sheet.ok) throw new Error((sheet && sheet.msg) || 'Ficha de poder recusada.');

      // A fruta escolhida fica guardada para o fim do arco 1; o diário fala só do que o capitão tem.
      const powerText = 'afinidade ' + d.affinityLabel + ' (' + d.pathName + '), classe ' + cc.crewClass;
      if (!state.crewDiaries || typeof state.crewDiaries !== 'object') state.crewDiaries = {};
      state.crewDiaries[d.name] = [{ day: state.worldDay || 1, scene: 1, text: 'Dia 1: ' + d.name + ' (' + d.age + ' anos) começa a jornada: ' + powerText + '.' }];
      if (typeof ensureVoicePriorityCasting === 'function') ensureVoicePriorityCasting(true);
      const arcRes = arc1Begin(tx);
      if (!arcRes || !arcRes.ok) throw new Error((arcRes && arcRes.msg) || 'O arco 1 não começou.');
      state.currentScene = buildOpeningScene1(d.name, '', d.affinityLabel, { age: d.age, description: d.description });
      window.UVP_NARRATOR_V3.enrichScene();
      if (!Array.isArray(state.journal)) state.journal = [];
      state.journal.unshift({ day: state.worldDay || 1, scene: 1, text: 'Início de ' + d.name + ' (' + d.age + ' anos): ' + powerText + '.' });
      if (typeof addLedger === 'function') addLedger('INÍCIO', d.name + ' iniciou a jornada (' + powerText + ').');
      if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'CAMPAIGN_STARTED', label: 'Início da campanha: ' + d.name, worldDay: state.worldDay || 1, entities: ['PLAYER', state.meta.location || 'Mar do Leste'], engines: ['UVP_NARRATOR', 'UVP_WORLD_SYNC'] });
      }
      if (tx) tx.queueEvent('CAMPAIGN_STARTED', { captain: d.name, age: d.age, race: d.race, affinity: d.affinityId, classId: d.classId, subclass: d.subclass, pendingFruit: d.fruit, location: state.meta.location }, { sourceEngine: 'UVP_NARRATOR' });
      else if (typeof saveState === 'function') saveState();
      return { ok: true };
    };
    const txEng = window.UVP_TRANSACTION_ENGINE;
    if (txEng && typeof txEng.run === 'function') {
      const res = txEng.run({ name: 'Início da campanha (' + d.name + ')', idempotencyKey: 'campaign-start-scene-1', engines: ['UVP_NARRATOR', 'UVP_WORLD_SYNC', 'UVP_POWER_ENGINE'], resources: ['campaign:start'], execute: execStart });
      if (res && res.duplicate) return { ok: true, duplicate: true, data: d };
      if (!res || !res.ok) return { ok: false, msg: 'Falha ao iniciar campanha: ' + ((res && res.error) || 'revertido') };
      return { ok: true, data: d };
    }
    execStart(null);
    return { ok: true, data: d };
  }

  window.UVP_CHARACTER_CREATION = Object.freeze({
    version: '1.0.0',
    rules: () => creationRules(),
    drawFruitOptions,
    drawPathOptions,
    validateCreation,
    startCampaign,
    listRaces: () => RACES.map(r => ({ id: r.id, name: r.name, culture: r.culture, look: r.look, good: r.good, bad: r.bad })),
    listAffinities: () => powerData().systems.map(s => ({ id: s.id, label: s.label, universe: s.universe, nature: s.nature, summary: s.summary, weakness: s.weakness })),
    /** As 11 classes que o jogador pode ter (Capitão é o cargo dele, não a classe). */
    listClasses: () => ((typeof CREW_CLASSES !== 'undefined') ? CREW_CLASSES : []).filter(c => !c.captainOnly).map(c => ({
      id: c.id, label: c.label, duty: c.duty, subclasses: c.subclasses.slice(),
      subclassRequired: (creationRules().subclassRequiredFor || []).includes(c.id)
    }))
  });

  // --------
  // TRIPULAÇÃO: CLASSES, RECRUTAMENTO E EFEITOS (UVP_CREW_ENGINE)
  // Classe/Subclasse de cada tripulante (dados em CREW_CLASSES, módulo 02) e o efeito delas
  // na viagem, no reparo, na cura, no combate e no moral. Entrar no bando acontece pela cena
  // (engineAction 'recruit'), sempre dentro de uma transação.
  // --------
  function crewClassData() {
    return {
      classes: (typeof CREW_CLASSES !== 'undefined') ? CREW_CLASSES : [],
      tuning: (typeof CREW_CLASS_TUNING !== 'undefined') ? CREW_CLASS_TUNING : { maxCrewSupportPct: 24, subclassAsClassWeight: 0.5, badlyInjuredWeight: 0.5, minVoyageDays: 1 }
    };
  }

  function findCrewClass(idOrLabel) {
    const key = String(idOrLabel || '').trim().toLowerCase();
    if (!key) return null;
    return crewClassData().classes.find(c => c.id === key || c.label.toLowerCase() === key) || null;
  }

  /**
   * Lê "Classe/Subclasse" ou uma função livre ("Navegadora", "Médico / Boticário") e devolve a classe.
   * @param {string} text função escrita
   * @returns {{classId: string, classLabel: string, subclass: string}}
   */
  function classifyRole(text) {
    const raw = String(text || '').trim();
    const parts = raw.split(/\s*\/\s*/).filter(Boolean);
    const classes = crewClassData().classes.filter(c => !c.captainOnly);
    const direct = findCrewClass(parts[0]);
    const main = (direct && !direct.captainOnly) ? direct
      : classes.find(c => c.match.test(parts[0] || '')) || classes.find(c => c.match.test(raw)) || findCrewClass('especialista');
    let subclass = parts.length > 1 ? parts.slice(1).join(' / ') : '';
    // Função livre vira subclasse só quando diz algo a mais ("Mestre-cuca"); "Timoneira" ou "Navegadora" é a própria classe.
    const stem = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().slice(0, 6);
    if (!subclass && main && !direct && parts[0] && stem(parts[0]) !== stem(main.label)) subclass = parts[0];
    return { classId: main.id, classLabel: main.label, subclass };
  }

  /** Classe guardada no tripulante, ou a lida da função dele (sem gravar nada). */
  function memberClass(m) {
    if (!m) return null;
    const stored = findCrewClass(m.classId);
    if (stored) return { classId: stored.id, classLabel: stored.label, subclass: String(m.subclass || '') };
    return classifyRole(m.role);
  }

  function crewClassText(m) {
    const c = memberClass(m);
    if (!c) return '';
    const known = m.gender ? null : findKnownNpc(m.id) || findKnownNpc(m.name);
    return classWordFor(c.classLabel + (c.subclass ? '/' + c.subclass : ''), m.gender || (known && known.gender));
  }

  /** A pessoa já é do bando? Vale pelo id ou pelo nome, porque o save antigo guarda só um deles. */
  function isCrewMember(idOrName) {
    const key = String(idOrName || '').trim().toUpperCase();
    return Boolean(key) && (state.crew || []).some(m => m && (String(m.id).toUpperCase() === key || String(m.name).toUpperCase() === key));
  }

  function memberWeight(m) {
    const tuning = crewClassData().tuning;
    if (!m || m.alive === false || m.captured || /morto|falecid/i.test(String(m.status || ''))) return 0;
    if (!m.isCaptain && atSchool(m)) return 0;
    const injuries = (typeof state !== 'undefined' && state && Array.isArray(state.injuries)) ? state.injuries : [];
    const who = m.isCaptain ? ['Capitão', String(m.name || '')] : [String(m.name || '')];
    const bad = injuries.some(inj => inj && who.includes(String(inj.target || '')) && (inj.severity === 'grave' || inj.permanent));
    const trained = m.isCaptain ? 1 : trainingOf(m.id).mult;
    return (bad ? tuning.badlyInjuredWeight : 1) * trained;
  }

  /** O capitão como membro do bando, pela classe escolhida na criação (null em save sem classe). */
  function captainMember() {
    const cc = (typeof state !== 'undefined' && state && state.captainCanon) || null;
    if (!cc || !findCrewClass(cc.classId)) return null;
    return { id: 'PLAYER', name: (state.meta && state.meta.captainName) || cc.name || 'Capitão', classId: cc.classId, subclass: String(cc.subclass || ''), isCaptain: true };
  }

  /** Classe/Subclasse de quem está no bando, capitão incluído (para a regra de composição). */
  function crewRoster() {
    const crew = (typeof state !== 'undefined' && state && Array.isArray(state.crew)) ? state.crew : [];
    const alive = crew.filter(m => m && m.alive !== false && !/morto|falecid/i.test(String(m.status || '')));
    return [captainMember()].concat(alive).filter(Boolean).map(m => {
      const c = memberClass(m);
      return { id: m.id, name: m.name, classId: c.classId, subclass: c.subclass, isCaptain: Boolean(m.isCaptain) };
    });
  }

  /**
   * Pode alguém com essa Classe/Subclasse entrar no bando agora? (regra de CREW_COMPOSITION_RULES)
   * @returns {{ok: boolean, code?: string, reason?: string}}
   */
  function canJoin(classId, subclass) {
    if (typeof crewCompositionCheck !== 'function') return { ok: true };
    return crewCompositionCheck(crewRoster(), { classId: String(classId || ''), subclass: String(subclass || '') });
  }

  /** Classes e subclasses que ainda cabem no bando. */
  function openClassSlots() {
    return (typeof crewOpenClassSlots === 'function') ? crewOpenClassSlots(crewRoster()) : [];
  }

  /**
   * Soma os efeitos das classes de quem está a bordo e vivo.
   * Multiplicadores e bônus de uma classe valem uma vez (o melhor tripulante dela); o apoio
   * de combate soma por tripulante até o teto. Subclasse que é outra classe conta pela metade.
   * @returns {object} efeitos prontos para os motores, com `sources` para explicar na tela
   */
  function getCrewModifiers() {
    const { classes, tuning } = crewClassData();
    const crew = (typeof state !== 'undefined' && state && Array.isArray(state.crew)) ? state.crew : [];
    const best = {}; // classId -> maior peso
    let support = 0;
    const sources = [];
    // A classe do capitão também rende a bordo (navegar, curar, cozinhar), mas ele não "cobre" a si mesmo
    // no combate: o apoio (crewSupportPct) vem só dos outros.
    [captainMember()].concat(crew).filter(Boolean).forEach(m => {
      const w = memberWeight(m);
      if (!w) return;
      const c = memberClass(m);
      const contrib = [[c.classId, w]];
      const subAsClass = c.subclass ? findCrewClass(c.subclass) : null;
      if (subAsClass && !subAsClass.captainOnly && subAsClass.id !== c.classId) contrib.push([subAsClass.id, w * tuning.subclassAsClassWeight]);
      contrib.forEach(([cid, weight]) => {
        const cls = findCrewClass(cid);
        if (!cls) return;
        best[cid] = Math.max(best[cid] || 0, weight);
        if (cls.effects.crewSupportPct && !m.isCaptain) support += cls.effects.crewSupportPct * weight;
      });
      sources.push({ name: m.name, crewClass: crewClassText(m), weight: w });
    });
    const mods = {
      voyageDaysMult: 1, weatherRiskMult: 1, ambushRiskMult: 1, foodMult: 1, incidentWearMult: 1,
      repairCostMult: 1, weaponWearMult: 1, fatiguePerDay: 0, repairGain: 0, injuryHealBonusPerDay: 0,
      moraleBonus: 0, clueBonus: 0, crewSupportPct: Math.round(Math.min(tuning.maxCrewSupportPct, support)),
      activeClasses: [], sources
    };
    Object.keys(best).forEach(cid => {
      const cls = classes.find(c => c.id === cid);
      const w = best[cid];
      mods.activeClasses.push({ id: cid, label: cls.label, weight: w });
      Object.entries(cls.effects).forEach(([k, val]) => {
        if (k === 'crewSupportPct') return;
        if (/Mult$/.test(k)) mods[k] = Number((mods[k] * (1 - (1 - val) * w)).toFixed(3));
        else mods[k] = Number((mods[k] + val * w).toFixed(2));
      });
    });
    mods.injuryHealBonusPerDay = Math.floor(mods.injuryHealBonusPerDay);
    mods.clueBonus = Math.floor(mods.clueBonus);
    applyShipParts(mods);
    return mods;
  }

  /**
   * Leva um candidato que o capitão conheceu na história para o bando (uma transação).
   * Passa pela Autoridade de Regras (máx. 12, duplicata, custo, ator morto).
   * @param {string} candidateId id em state.recruitCandidates
   * @param {{source?: string, classId?: string, subclass?: string}} [opts]
   */
  function recruitCandidate(candidateId, opts) {
    const o = opts || {};
    const list = (typeof state !== 'undefined' && state && Array.isArray(state.recruitCandidates)) ? state.recruitCandidates : [];
    const cand = list.find(x => String(x.id) === String(candidateId));
    if (!cand) return { ok: false, msg: 'Essa pessoa não está entre os encontros da história.' };
    const rawCost = typeof cand.cost === 'number' ? cand.cost : (Number(String(cand.cost || '0').replace(/[^\d]/g, '')) || 0);
    const gate = rulesGateCheck('Recrutar ' + cand.name, { actionType: 'RECRUIT', actorId: cand.id, candidate: cand, berriesDelta: rawCost > 0 ? -rawCost : 0, strictCost: rawCost > 0 });
    if (gate && gate.allowed === false) return { ok: false, msg: gate.reason || 'Recrutamento bloqueado pelas regras.', blockedByRule: gate.blockedByRule || 'RULES_GATE' };
    const joinAs = memberClass(cand);
    const trial = canJoin(joinAs.classId, joinAs.subclass).ok ? trialGate(cand) : null;
    if (trial) return trial;
    return runTx('Recrutamento (' + cand.name + ')', ['UVP_CREW_ENGINE', 'UVP_WORLD_SYNC'], (tx) => {
      const maxCrew = Number((state.captainCanon && state.captainCanon.maxCrewIncludingCaptain) || 12) - 1;
      if (state.crew.length >= maxCrew) return { ok: false, msg: 'Tripulação completa (12 contando o capitão).' };
      const idx = state.recruitCandidates.findIndex(x => String(x.id) === String(candidateId));
      if (idx === -1) return { ok: false, msg: 'Candidato não encontrado.' };
      if (rawCost > 0 && (state.meta.berries || 0) < rawCost) return { ok: false, msg: 'Berries insuficientes (' + rawCost + ' B$).' };
      const rc = state.recruitCandidates[idx];
      const picked = o.classId ? { classId: (findCrewClass(o.classId) || {}).id, subclass: o.subclass || '' } : null;
      const lore = (typeof knownAllyLoreClass === 'function') ? knownAllyLoreClass(rc.name) : null;
      const cls = (picked && picked.classId) ? picked
        : rc.classId ? { classId: rc.classId, subclass: rc.subclass || '' }
          : lore ? { classId: lore.classId, subclass: lore.subclass }
            : classifyRole(rc.role);
      // Regra do bando: Classe/Subclasse única e no máximo 2 da mesma classe (capitão conta).
      const fit = canJoin(cls.classId, cls.subclass);
      if (!fit.ok) return { ok: false, msg: fit.reason, blockedByRule: fit.code };
      closeTrial(candidateId);
      state.recruitCandidates.splice(idx, 1);
      if (rawCost > 0) state.meta.berries -= rawCost;
      const age = Number(rc.age || 20);
      const member = {
        id: rc.id, name: rc.name, role: rc.role, classId: cls.classId, subclass: cls.subclass || '',
        affinityId: rc.affinityId || (lore ? lore.affinityId : null), age, lockedAge: age, combatant: Boolean(rc.combatant),
        gender: rc.gender || (findKnownNpc(rc.id) || {}).gender || 'x',
        voiceActor: rc.voiceActor, timbre: rc.timbre, culture: rc.culture || '', popInspiration: rc.popInspiration || '',
        joinedDay: (state.worldDay || 1), stamina: 100
      };
      state.crew.push(member);
      growthSheet(member);
      if (typeof enforceLockedAges === 'function') enforceLockedAges();
      if (!Array.isArray(state.playerCrewHistory)) state.playerCrewHistory = [];
      const label = crewClassText(member);
      state.playerCrewHistory.unshift({ day: state.worldDay, who: rc.name, event: 'Entrada', detail: 'Entrou no bando como ' + label + (o.source ? ' (' + o.source + ')' : '') + '.' });
      safeLedger('TRIPULAÇÃO', rc.name + ' entrou no bando como ' + label + (rawCost > 0 ? ' · -' + rawCost + ' B$' : '') + '.');
      recordCauseSafe('CREW_RECRUITED', 'Recrutamento de ' + rc.name + ' (' + label + ')', state.worldDay || 1, [String(rc.id)], ['UVP_CREW_ENGINE', 'UVP_WORLD_SYNC']);
      if (tx) tx.queueEvent('CREW_RECRUITED', { id: rc.id, name: rc.name, role: rc.role, classId: member.classId, subclass: member.subclass, cost: rawCost }, { sourceEngine: 'UVP_CREW_ENGINE' });
      else safeSave();
      if (typeof arc1OnRecruit === 'function') arc1OnRecruit(member, tx);
      return { ok: true, member: JSON.parse(JSON.stringify(member)), crewClass: label };
    }, { idempotencyKey: 'recruit-' + candidateId });
  }

  /**
   * Troca a classe de um tripulante. Exige um motivo da história (treino, perda, ferimento).
   * @param {string} memberId id do tripulante
   * @param {string} classId classe nova
   * @param {string} subclass subclasse (pode ser outra classe)
   * @param {string} reason motivo narrativo
   */
  function setMemberClass(memberId, classId, subclass, reason) {
    const why = String(reason || '').trim();
    if (!why) return { ok: false, msg: 'Trocar de classe precisa de um motivo na história.' };
    const cls = findCrewClass(classId);
    if (!cls || cls.captainOnly) return { ok: false, msg: 'Classe inválida: ' + classId };
    const m = (state.crew || []).find(x => String(x.id) === String(memberId));
    if (!m) return { ok: false, msg: 'Tripulante não encontrado.' };
    const sub = String(subclass || '').replace(/[<>]/g, '').trim().slice(0, 40);
    if (typeof crewCompositionCheck === 'function') {
      const fit = crewCompositionCheck(crewRoster().filter(r => String(r.id) !== String(m.id)), { classId: cls.id, subclass: sub });
      if (!fit.ok) return { ok: false, msg: fit.reason, blockedByRule: fit.code };
    }
    const blocked = playerGate('set_member_class', { actorId: m.id });
    if (blocked) return blocked;
    return runTx('Classe de ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const before = crewClassText(m);
      m.classId = cls.id;
      m.subclass = String(subclass || '').replace(/[<>]/g, '').trim().slice(0, 40);
      const after = crewClassText(m);
      if (!Array.isArray(state.playerCrewHistory)) state.playerCrewHistory = [];
      state.playerCrewHistory.unshift({ day: state.worldDay, who: m.name, event: 'Nova função', detail: before + ' → ' + after + ': ' + why.slice(0, 160) });
      safeLedger('TRIPULAÇÃO', m.name + ': ' + before + ' → ' + after + '.');
      if (tx) tx.queueEvent('CREW_CLASS_CHANGED', { id: m.id, from: before, to: after }, { sourceEngine: 'UVP_CREW_ENGINE' });
      else safeSave();
      return { ok: true, from: before, to: after };
    });
  }

  /** Funções livres no bando, sem contar o tripulante que vai trocar (memberId opcional). */
  function openClassSlotsFor(memberId) {
    return crewOpenClassSlots(crewRoster().filter(r => String(r.id) !== String(memberId)));
  }

  /** Candidatos que o capitão já conheceu e que estão onde ele está (ou sem lugar marcado). */
  function candidatesHere() {
    const v = ensureState();
    const here = v ? String(v.voyage.currentLocId || '').toUpperCase() : '';
    const islandCode = (state.currentIsland && (state.currentIsland.code || state.currentIsland.locId)) || '';
    return (state.recruitCandidates || []).filter(c => c && !candidateRefused(c.id) && (!c.islandCode || String(c.islandCode).toUpperCase() === here || String(c.islandCode) === String(islandCode)));
  }

  /** Resumo curto para a narração e para o prompt (só texto; não muda estado). */
  function describeForNarration() {
    const mods = getCrewModifiers();
    return {
      members: (state.crew || []).map(m => ({ name: m.name, crewClass: crewClassText(m), affinityId: m.affinityId || null })),
      missingRoles: crewClassData().classes.filter(c => !c.captainOnly && !mods.activeClasses.some(a => a.id === c.id)).map(c => c.label),
      crewSupportPct: mods.crewSupportPct
    };
  }

  // ---- Vontade própria: quem não recebeu tarefa age sozinho (CREW_FREE_ACTS, módulo 02) ----
  // Estado em enginesV6.crewLife: acts (o que cada um fez, com custo e resultado reais), training
  // (treinos por tripulante) e watchUntilScene (até quando a vigia protege o navio da ronda).

  function crewLifeState() {
    const v = ensureState();
    return v ? v.crewLife : null;
  }

  /** Treino de um tripulante: quantos fez, o nível e quanto a função dele rende. */
  function trainingOf(memberId) {
    const cl = crewLifeState();
    return crewTrainingLevel(cl && cl.training[String(memberId)]);
  }

  /** Quem pode agir por conta própria agora: vivo, livre, sem tarefa pedida e sem ter descansado. */
  function freeMembers() {
    return (state.crew || []).filter(m => m && memberWeight(m) > 0 && !m.lastActivity && !m.restedThisScene);
  }

  /** Ferimento temporário de alguém a bordo que ainda tem o que encurtar. */
  function curableInjury() {
    const aboard = new Set(['Capitão'].concat((state.crew || []).filter(m => memberWeight(m) > 0).map(m => m.name)));
    return (state.injuries || []).find(i => i && !i.permanent && Number(i.daysRemaining) > 1 && aboard.has(String(i.target))) || null;
  }

  /** O marco do arco 5 está no auge: ninguém sai para pescar. */
  function crewHeldByArc() {
    const a = arcsState();
    return Boolean(a && (a.phase === 'crise' || a.phase === 'fuga'));
  }

  function pickWeighted(list, roll) {
    let x = roll * list.reduce((s, e) => s + e.weight, 0);
    for (const e of list) { x -= e.weight; if (x < 0) return e.act; }
    return list[list.length - 1].act;
  }

  /** Aplica o ganho e o custo de um ato. Devolve o que mudou em texto de registro. */
  function applyCrewAct(member, act, ctx, roll) {
    const g = act.gain;
    const got = [];
    const paid = [];
    const names = { ferido: '', peca: '' };
    const move = (cur, delta, set) => { const to = clamp(cur + delta, 0, 100); set(to); return to - cur; };
    const note = (n, what) => { if (n > 0) got.push('+' + n + ' ' + what); else if (n < 0) paid.push(-n + ' ' + what); };
    if (g.hull) note(move(Number(state.meta.hull) || 0, g.hull, x => { state.meta.hull = x; }), 'de casco');
    if (g.supplies) note(move(Number(state.meta.supplies) || 0, g.supplies, x => { state.meta.supplies = x; }), 'de mantimentos');
    if (g.morale && state.crewMorale) note(move(Number(state.crewMorale.morale) || 0, g.morale, x => { state.crewMorale.morale = x; }), 'de moral');
    if (g.fatigue && state.crewMorale) { const d = move(Number(state.crewMorale.fatigue) || 0, g.fatigue, x => { state.crewMorale.fatigue = x; }); if (d) got.push(d + ' de cansaço do bando'); }
    if (g.heal) {
      const inj = curableInjury();
      inj.daysRemaining -= g.heal;
      names.ferido = inj.target === 'Capitão' ? ((state.meta && state.meta.captainName) || 'quem comanda') : inj.target;
      got.push('ferimento de ' + names.ferido + ' sara um dia antes');
    }
    if (g.watch) { crewLifeState().watchUntilScene = ctx.scene + 1; got.push('a ronda perde a pista do bando até a próxima cena'); }
    if (g.training) {
      const cl = crewLifeState();
      const key = String(member.id);
      const before = trainingOf(key);
      cl.training[key] = before.points + g.training;
      const after = trainingOf(key);
      got.push(after.level > before.level ? 'função sobe para ' + after.label : 'treino ' + after.points + (after.next ? '/' + after.next : ''));
      const grown = trainMember(member, ctx.tx);
      if (grown) { names.lesson = grown.lesson; got.push(...grown.told); }
      state.crewTrainings.unshift({ day: livingDay(), scene: ctx.scene, who: member.name, memberId: member.id, text: after.level > before.level ? 'Chegou ao nível ' + after.label + ' na função.' : 'Treinou por conta própria.', level: after.label, points: after.points });
      if (state.crewTrainings.length > CREW_ACT_TUNING.listKept) state.crewTrainings.length = CREW_ACT_TUNING.listKept;
    }
    if (g.study) {
      const piece = unknownPiece();
      const done = confirmProvenance(piece.instId, member.name);
      names.peca = done.name;
      got.push('procedência de ' + done.name + ' confirmada');
    }
    if (g.rumor) {
      const region = hereRegion();
      const pool = NPC_BANK.filter(e => e.regionBase === region && !e.strawHat && !e.common && !findKnownNpc(e.id) && !npcIsDead(e.id) && !cultureFigureAway(e.id));
      const pick = pool.length ? pool[Math.floor(roll * pool.length)] : null;
      const heard = pick ? hearRumor(pick.id, member.name + ' ouviu esse nome numa taverna no dia ' + livingDay() + '.') : null;
      got.push(heard && heard.ok ? 'um nome novo no dossiê: ' + heard.npc.name : 'nenhum nome novo');
    }
    if (g.rep) {
      noteIslandStanding(state.islandCode, g.rep, member.name + (act.id === 'dar_comida' ? ' repartiu a comida do bando no cais.' : ' ajudou moradores perto do cais.'));
      got.push('a ilha vê o bando com olhos melhores');
    }
    if (g.berries) {
      const value = g.berries === 'bet' ? ctx.bet : ctx.tip;
      const won = g.berries === 'bet' && roll * 100 < CREW_ACT_TUNING.betWinPct;
      state.meta.berries = Math.max(0, (Number(state.meta.berries) || 0) + (won ? value : -value));
      if (won) got.push('+' + formatBerries(value)); else paid.push(formatBerries(value));
      safeLedger('TRIPULAÇÃO', member.name + (g.berries === 'bet' ? (won ? ' ganhou ' : ' perdeu ') + 'nos dados: ' : ' gastou na taverna: ') + formatBerries(value) + '.');
    }
    return { got, paid, names };
  }

  /**
   * A tripulação age por conta própria nesta cena: até CREW_ACT_TUNING.actsPerScene pessoas, quem está
   * há mais tempo sem agir primeiro. Quem está no fim das forças descansa. Roda na transação da cena.
   * @param {number} scene número da cena que começa
   * @returns {object[]} atos feitos (os mesmos que a cena e o Local mostram)
   */
  function runFreeWill(scene) {
    const cl = crewLifeState();
    if (!cl || cl.acts.some(a => a.scene === scene)) return [];
    return runTx('Vontade própria da tripulação', ['UVP_CREW_ENGINE', 'UVP_NPC_ENGINE', 'UVP_SOCIAL_MEMORY'], (tx) => {
      const T = CREW_ACT_TUNING;
      const capName = (state.meta && state.meta.captainName) || 'Capitão';
      (state.crew || []).forEach(m => { const r = crewRelationOf(capName, m.name); if (r.tension > 0) touchCrewRelation(capName, m.name, { tension: -T.tensionCalm }); });
      if (crewHeldByArc()) return { ok: true, acts: [] };
      const atSea = !state.islandCode || Boolean(ensureState().voyage.active);
      const free = freeMembers();
      const lastOf = (m) => cl.acts.find(a => a.memberId === m.id) || null;
      const order = free.slice().sort((a, b) => ((lastOf(a) || { scene: -1 }).scene - (lastOf(b) || { scene: -1 }).scene)
        || npcHash32(livingSeed() + '|vez|' + a.id + '|' + scene) - npcHash32(livingSeed() + '|vez|' + b.id + '|' + scene));
      const region = atSea ? null : hereRegion();
      const made = [];
      for (const m of order) {
        if (made.length >= T.actsPerScene) break;
        const rnd = npcRng(livingSeed() + '|vontade|' + m.id + '|' + scene);
        const cls = memberClass(m);
        const sub = findCrewClass(cls.subclass);
        const temperament = crewTemperament(m);
        const stamina = Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100;
        const base = { scene, day: livingDay(), memberId: m.id, who: m.name, role: crewClassText(m) || m.role || 'Tripulante', code: atSea ? null : state.islandCode };
        if (stamina < T.restBelow) {
          m.stamina = Math.min(100, stamina + T.restGain);
          m.restedThisScene = true;
          made.push(Object.assign(base, { actId: 'descansar', mark: 'Descanso', defies: false, action: 'Largou o serviço e dormiu até perder a hora.', why: 'O corpo decidiu primeiro.', result: '+' + (m.stamina - stamina) + '% de estamina', cost: 'fora do serviço nesta cena' }));
          continue;
        }
        const ctx = {
          scene, hasShip: hasOwnShip(), hull: Number(state.meta.hull) || 0, supplies: Number(state.meta.supplies) || 0, berries: Number(state.meta.berries) || 0,
          morale: state.crewMorale ? Number(state.crewMorale.morale) || 0 : 100, fatigue: state.crewMorale ? Number(state.crewMorale.fatigue) || 0 : 0,
          heat: region ? presenceIn(region).reduce((s, p) => s + p.heat, 0) : 0,
          tip: getScaledPrice(T.tipBerries), bet: getScaledPrice(T.betBerries),
          hurt: Boolean(curableInjury()), trained: growthOf(m).lastTrainDay === livingDay(), tx, unknownPiece: Boolean(unknownPiece()),
          tension: crewRelationOf(capName, m.name).tension
        };
        const last = lastOf(m);
        const options = crewFreeActWeights({ classId: cls.classId, subClassId: sub ? sub.id : null, temperament, lastAct: last ? last.actId : null, atSea, stamina, taken: made.map(x => x.actId) }, ctx);
        // Quem comeu a fruta não pesca, e todo mundo treina de vez em quando, seja qual for o ofício.
        const dry = growthOf(m).fruit ? options.filter(x => x.act.id !== 'pescar') : options;
        const drill = CREW_FREE_ACTS.find(a => a.id === 'treinar');
        if (!ctx.trained && stamina > crewActStamina(drill) && !dry.some(x => x.act === drill) && !made.some(x => x.actId === drill.id)) dry.push({ act: drill, weight: 0.5 });
        if (!dry.length) continue;
        const act = pickWeighted(dry, rnd());
        const out = applyCrewAct(m, act, ctx, rnd());
        const spent = crewActStamina(act);
        m.stamina = Math.max(0, stamina - spent);
        if (act.gain.calm) (state.crew || []).forEach(x => { if (x !== m && crewRelationOf(capName, x.name).tension > 0) touchCrewRelation(capName, x.name, { tension: -act.gain.calm }); });
        if (act.defies) touchCrewRelation(capName, m.name, { tension: T.tensionPerDefiance, note: temperament.disagree });
        const fill = (t) => t.replace('{ferido}', out.names.ferido).replace('{peca}', out.names.peca);
        const cost = (spent ? [spent + '% de estamina'] : []).concat(out.paid, act.defies ? ['mais tensão com o capitão'] : []);
        const place = placeNow();
        const ways = act.action.filter(x => placeFits(x, place));
        const said = ways.length ? ways : act.action;
        const taught = out.names.lesson;
        const rec = Object.assign(base, { actId: act.id, mark: act.mark, defies: act.defies, action: taught ? pickOne([`Pediu ajuda a ${taught.teacher.name} e passou a tarde repetindo o que ouviu.`, `Treinou com ${taught.teacher.name}, que corrigiu quase tudo.`, `Apanhou de ${taught.teacher.name} até entender o motivo.`], rnd) : fill(said[Math.floor(rnd() * said.length)]), why: act.why, result: out.got.join('; ') || (act.id === 'reclamar' ? 'o bando inteiro ouviu' : 'nada ganho'), cost: cost.join(', ') });
        made.push(rec);
        if (!Array.isArray(m.historyLog)) m.historyLog = [];
        m.historyLog.unshift({ day: rec.day, text: 'Por conta própria: ' + rec.action });
        if (m.historyLog.length > 20) m.historyLog.length = 20;
        if (tx) tx.queueEvent('CREW_ACTED_ALONE', { memberId: m.id, actId: act.id, scene, defies: act.defies }, { sourceEngine: 'UVP_CREW_ENGINE' });
      }
      cl.acts.unshift(...made);
      if (cl.acts.length > T.actsKept) cl.acts.length = T.actsKept;
      crewLifeMoment(scene, tx);
      return { ok: true, acts: made };
    }).acts || [];
  }

  /** O que a tripulação fez por conta própria numa cena. Só leitura. */
  function actsOfScene(scene) {
    const cl = crewLifeState();
    return cl ? cl.acts.filter(a => a.scene === scene) : [];
  }

  /** A vigia de alguém do bando ainda cobre o navio nesta cena? */
  function watchActive() {
    const cl = crewLifeState();
    return Boolean(cl && cl.watchUntilScene && Number(state.meta && state.meta.sceneNumber) <= cl.watchUntilScene);
  }

  // ---- Quem cresce: rank, caminho, estágio, fruta e Haki de cada tripulante (ADR 0023) ----
  // Ficha em enginesV6.crewLife.growth[id]. Save antigo não tem a ficha: ela sai do registro da pessoa, sem perder nada.

  /**
   * Regras do crescimento do tripulante. Tudo anda devagar e passa pelo ritmo da campanha (paceRule).
   * rankNeed: pontos para sair daquele rank; o último passo pede ainda um feito (vencer, ao lado do bando, alguém do próprio rank para cima).
   * points/mastery: o que cada coisa rende. even = luta ganha contra alguém do mesmo rank; above = contra alguém acima; below = um rank abaixo.
   */
  const CREW_GROWTH = freezeDeep({
    rankNeed: { E: 12, D: 30, C: 70, B: 150, A: 300, S: 600, SS: 1200 },
    points: { train: 1, lesson: 2, below: 1, even: 3, above: 5, lost: 1 },
    mastery: { train: 4, lesson: 7, below: 0, even: 3, above: 6, lost: 1 },
    stagePct: 0.05, secondPct: 0.03, fruitPct: 0.05, armamentPct: 0.05, maxBonus: 1.25,
    lessonStamina: 10, lessonAffinity: 1,
    fruit: {
      afterDays: 150, pct: { saque: 8, forte: 3, ruina: 3 }, strongRank: 'A',
      weight: { E: 8, D: 8, C: 7, B: 6, A: 4, S: 2, SS: 1, SSS: 1 },
      price: { E: 8000, D: 15000, C: 30000, B: 60000, A: 120000, S: 250000, SS: 500000, SSS: 900000 },
      trust: { impulsivo: 35, curioso: 35, orgulhoso: 45, prudente: 70, reservado: 65 }, trustBase: 55,
      deckMult: 0.85, overboardPct: 6, saleHeat: 8, envyTension: 5
    },
    school: { days: 21, retryDays: 10, minStage: 3 },
    haki: { need: { observacao: 3, armamento: 4, conquistador: 6 }, restDays: 7, minRank: 'C', kingRank: 'A', kingFoe: 'S', kingFear: 0.6, minRounds: 3 },
    trial: { minRank: 'C', refuseGap: 2, refusePct: 20, retryDays: 30, workDays: 3, supplies: 15 }
  });
  const HAKI_KINDS = freezeDeep({
    observacao: { label: 'Observação', via: ['VIA-HAK-OBSERVACAO', 'VIA-HAK-DUAS-CORES'], effect: 'Quase nunca leva o golpe em cheio.' },
    armamento: { label: 'Armamento', via: ['VIA-HAK-ARMAMENTO', 'VIA-HAK-DUAS-CORES'], effect: 'O golpe alcança até corpo que não se deixa tocar.' },
    conquistador: { label: 'Haki do Rei', via: ['VIA-HAK-CONQUISTADOR'], effect: 'Com essa pessoa de pé, o resto do bando treme menos.' }
  });
  const CREW_FIGHT_WON = Object.freeze(['vitoria', 'rendicao', 'fuga_inimigo', 'objetivo']);

  function crewMemberById(id) { return (state.crew || []).find(m => m && String(m.id) === String(id)) || null; }

  /** A ficha de quem ainda não tem uma, tirada do registro da pessoa. Só leitura. */
  function growthDefault(m) {
    const rec = findKnownNpc(m.id) || {};
    const rank = normalizeRankLabel(rec.rank) || 'D';
    const affinityId = m.affinityId || rec.affinityId || null;
    const path = affinityId ? npcPathOf(rec.affinityId ? rec : m) : null;
    const mastery = {};
    const stage = Number(rec.stage) || npcStageForRank(rank, Boolean(affinityId));
    if (affinityId) mastery[affinityId] = POWER_STAGES[clamp(stage, 1, POWER_STAGES.length) - 1].xp;
    const fruit = rec.akumaType ? { name: '', type: rec.akumaType, element: null, rank: null, day: null } : null;
    if (fruit) mastery.akuma_no_mi = affinityId ? 0 : POWER_STAGES[clamp(stage, 1, POWER_STAGES.length) - 1].xp;
    const haki = {};
    Object.keys(HAKI_KINDS).forEach(k => { haki[k] = { marks: 0, lastDay: null, day: path && HAKI_KINDS[k].via.includes(path.id) ? Number(m.joinedDay) || 1 : null }; });
    return { v: 1, rank, rankXp: 0, rankFeat: false, affinityId, path: path ? path.id : null, second: null, mastery, feats: {}, fruit, haki, school: null, lastTrainDay: null, lastFightDay: null };
  }

  /** Ficha de crescimento de um tripulante (a guardada ou a que ele teria). Só leitura. */
  function growthOf(m) {
    const cl = crewLifeState();
    const kept = cl && cl.growth && cl.growth[String(m.id)];
    return kept || growthDefault(m);
  }

  /** A ficha para escrever: guarda a de quem ainda não tinha. Só dentro de transação. */
  function growthSheet(m) {
    const cl = crewLifeState();
    if (!cl.growth || typeof cl.growth !== 'object') cl.growth = {};
    const key = String(m.id);
    if (!cl.growth[key]) cl.growth[key] = growthDefault(m);
    return cl.growth[key];
  }

  /** O dossiê da pessoa acompanha a ficha do bando. */
  function mirrorGrowth(m, g) {
    const rec = findKnownNpc(m.id);
    if (!rec) return;
    const main = g.affinityId || (g.fruit ? 'akuma_no_mi' : null);
    const stage = main ? stageForXp(g.mastery[main]).stage : 0;
    if (rec.rank === g.rank && Number(rec.stage || 0) === stage && (rec.akumaType || null) === (g.fruit ? g.fruit.type : null) && (rec.affinityId || null) === g.affinityId) return;
    Object.assign(rec, { rank: g.rank, tier: g.rank, stage, affinityId: g.affinityId, akumaType: g.fruit ? g.fruit.type : null, promoted: true });
  }

  function growthSystems(g) { return [g.affinityId, g.second ? g.second.systemId : null, g.fruit ? 'akuma_no_mi' : null].filter((x, i, l) => x && l.indexOf(x) === i); }
  function growthSystemName(g, id) { return id === 'akuma_no_mi' ? (g.fruit && g.fruit.name) || 'Fruta do Diabo' : (getSystem(id) || {}).label || id; }

  /** O muro no topo do estágio: o que falta para passar (null quando não está nele). */
  function growthWall(g, id) {
    const next = powerData().stages[stageForXp(g.mastery[id]).stage];
    if (!next || Number(g.mastery[id]) < next.xp - 1) return null;
    return { stage: next.stage, minRank: POWER_GATES[next.stage].minRank, lessons: (g.feats[id] || {}).aulas || 0, need: gateLessons(next.stage) };
  }

  /** Domínio de um poder: anda até o muro, e o muro só abre com feito ou com dias de aula. @returns {number|null} estágio novo */
  function growMastery(g, id, amount, opened) {
    const before = stageForXp(g.mastery[id]).stage;
    const wall = growthWall(g, id);
    if (wall) {
      if (!opened) return null;
      g.mastery[id] = powerData().stages[wall.stage - 1].xp;
      delete g.feats[id];
      return wall.stage;
    }
    const next = powerData().stages[before];
    const to = (Number(g.mastery[id]) || 0) + amount * paceRule().xpMult;
    g.mastery[id] = next ? Math.min(to, next.xp - 1) : to;
    return null;
  }

  /** O rank anda por pontos e, no fim, por um feito; o mar onde o bando está põe o teto. @returns {string|null} rank novo */
  function growRank(g, points, feat) {
    const need = CREW_GROWTH.rankNeed[g.rank];
    if (!need) return null;
    const full = g.rankXp >= need;
    if (full && feat) g.rankFeat = true;
    g.rankXp = Math.min(need, g.rankXp + points * paceRule().xpMult);
    if (!full || !g.rankFeat) return null;
    const next = RANK_TIERS[rankIndex(g.rank) + 1];
    if (rankIndex(clampRankToRegion(next, hereRegion())) < rankIndex(next)) return null;
    Object.assign(g, { rank: next, rankXp: 0, rankFeat: false });
    return next;
  }

  /** Guarda e conta uma mudança grande de alguém do bando. */
  function growthNews(m, kind, text, data, tx) {
    const day = livingDay();
    if (!Array.isArray(m.historyLog)) m.historyLog = [];
    m.historyLog.unshift({ day, text });
    if (m.historyLog.length > 20) m.historyLog.length = 20;
    if (!Array.isArray(state.playerCrewHistory)) state.playerCrewHistory = [];
    state.playerCrewHistory.unshift({ day, who: m.name, event: 'Crescimento', detail: text });
    safeLedger('TRIPULAÇÃO', m.name + ': ' + text);
    if (tx) tx.queueEvent('CREW_MEMBER_GREW', Object.assign({ memberId: m.id, kind, day }, data), { sourceEngine: 'UVP_CREW_ENGINE' });
  }

  /** Quem pode ensinar esta pessoa agora, e o quê: um poder que os dois têm, ou a briga mesmo. Só leitura. */
  function teacherFor(pupil) {
    const g = growthOf(pupil);
    const others = freeMembers().filter(m => m !== pupil && (Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) > CREW_ACT_TUNING.restBelow);
    const mine = growthSystems(g);
    const held = mine.filter(id => growthWall(g, id));
    for (const id of held.concat(mine.filter(x => !held.includes(x)))) {
      const t = others.find(m => { const o = growthOf(m); return growthSystems(o).includes(id) && stageForXp(o.mastery[id]).stage > stageForXp(g.mastery[id]).stage; });
      if (t) return { teacher: t, systemId: id, what: growthSystemName(g, id) };
    }
    const better = others.filter(m => rankIndex(growthOf(m).rank) > rankIndex(g.rank)).sort((a, b) => rankIndex(growthOf(b).rank) - rankIndex(growthOf(a).rank))[0];
    return better ? { teacher: better, systemId: null, what: 'a briga de verdade' } : null;
  }

  /** Um dia de treino de um tripulante, sozinho ou com quem sabe mais. Um por dia. Só dentro de transação. */
  function trainMember(m, tx) {
    const g = growthSheet(m);
    const day = livingDay();
    if (g.lastTrainDay === day) return null;
    const lesson = teacherFor(m);
    const R = CREW_GROWTH;
    const kind = lesson ? 'lesson' : 'train';
    g.lastTrainDay = day;
    const told = [];
    const rankUp = growRank(g, R.points[kind], false);
    if (rankUp) { told.push('rank ' + rankUp); growthNews(m, 'rank', 'Chegou ao rank ' + rankUp + '.', { rank: rankUp }, tx); }
    const mine = growthSystems(g);
    const id = lesson ? lesson.systemId : mine.find(x => !growthWall(g, x));
    if (id) {
      const wall = growthWall(g, id);
      if (wall) g.feats[id] = { aulas: wall.lessons + 1 };
      const up = growMastery(g, id, R.mastery[kind], Boolean(wall) && wall.lessons + 1 >= wall.need);
      if (up) { told.push(growthSystemName(g, id) + ': ' + powerStageName(id, up)); growthNews(m, 'estagio', growthSystemName(g, id) + ' chegou ao estágio ' + powerStageName(id, up) + '.', { systemId: id, stage: up }, tx); }
      else if (wall) told.push('aula ' + (wall.lessons + 1) + ' de ' + wall.need);
    }
    if (lesson) {
      lesson.teacher.stamina = Math.max(0, (Number.isFinite(Number(lesson.teacher.stamina)) ? Number(lesson.teacher.stamina) : 100) - R.lessonStamina);
      touchCrewRelation(lesson.teacher.name, m.name, { affinity: R.lessonAffinity, note: lesson.teacher.name + ' ensinou o que sabe a ' + m.name + '.' });
      if (tx) tx.queueEvent('CREW_LESSON_GIVEN', { teacherId: lesson.teacher.id, pupilId: m.id, systemId: id || null, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
    }
    mirrorGrowth(m, g);
    return { lesson, told, rankXp: Math.floor(g.rankXp), rankNeed: R.rankNeed[g.rank] || null, rank: g.rank };
  }

  /** Quem poderia aprender hoje com alguém do bando, na cena. Uma dupla por vez. Só leitura. */
  function lessonPair() {
    const day = livingDay();
    const list = freeMembers().filter(m => growthOf(m).lastTrainDay !== day).map(m => ({ pupil: m, lesson: teacherFor(m) })).filter(x => x.lesson);
    return list.length ? list[npcHash32(livingSeed() + '|aula|' + day) % list.length] : null;
  }

  /** O capitão pede: um ensina o outro. */
  function askLesson(pupilId) {
    const m = crewMemberById(pupilId);
    if (!m || !freeMembers().includes(m)) return { ok: false, msg: 'Essa pessoa não pode treinar agora.' };
    const blocked = playerGate('crew_lesson', { lastDay: growthOf(m).lastTrainDay });
    if (blocked) return blocked;
    const lesson = teacherFor(m);
    if (!lesson) return { ok: false, msg: 'Ninguém a bordo sabe mais do que ' + m.name + '.' };
    return runTx('Aula a bordo: ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const r = trainMember(m, tx);
      const t = lesson.teacher.name;
      return { ok: true, lines: [
        `${t} manda ${m.name} repetir a mesma coisa até a sombra mudar de lado. No fim, a mão já não treme.`,
        `${m.name} erra, ${t} mostra de novo. Ninguém levanta a voz, e isso é novidade.`,
        `${t} ensina do jeito que aprendeu: apanhando devagar. ${m.name} reclama e volta no dia seguinte.`,
        `"De novo", diz ${t}. ${m.name} já perdeu a conta de quantos "de novo" foram.`
      ], note: `Aula: ${t} ensinou ${lesson.what} a ${m.name}${r.told.length ? ' (' + r.told.join('; ') + ')' : ''}. Rank ${r.rank}${r.rankNeed ? ', ' + r.rankXp + ' de ' + r.rankNeed : ''}.` };
    });
  }

  // ---- Depois da luta ----

  /** O quanto uma pessoa do bando bate com o que aprendeu. Quem está no estágio esperado do rank rende 1. */
  function growthStrikeMult(m, ground) {
    const R = CREW_GROWTH;
    const g = growthOf(m);
    const main = g.affinityId;
    let x = main ? 1 + R.stagePct * (stageForXp(g.mastery[main]).stage - npcStageForRank(g.rank, true)) : 1;
    if (g.second) x += R.secondPct * stageForXp(g.mastery[g.second.systemId]).stage;
    if (g.fruit) x += R.fruitPct;
    if (g.haki.armamento.day) x += R.armamentPct;
    x = clamp(x, 0.9, R.maxBonus);
    // Quem comeu a fruta luta com um olho na borda.
    return g.fruit && ground === 'conves' ? x * R.fruit.deckMult : x;
  }

  /** Os elementos que a pessoa tem: do caminho, do segundo caminho e da fruta. */
  function growthElements(m) {
    const g = growthOf(m);
    const ways = [g.path, g.second && g.second.path].map(id => (id ? powerPathById(id) : null)).filter(Boolean).map(p => elementOf(p.element));
    return ways.concat(g.fruit ? g.fruit.element : null).filter((x, i, l) => x && l.indexOf(x) === i);
  }

  /** De que poder vem este elemento do tripulante: o caminho ou a fruta. */
  function growthSystem(m, el) {
    const g = growthOf(m);
    const way = [g.path, g.second && g.second.path].map(id => (id ? powerPathById(id) : null)).find(p => p && elementOf(p.element) === el);
    return way ? way.systemId : 'akuma_no_mi';
  }

  function hasHaki(m, kind) { return Boolean(growthOf(m).haki[kind].day); }

  /** Pressão de verdade deixa marca, uma por luta e por tipo; depois de várias, em lutas longe uma da outra, o Haki acorda. */
  function pressMember(m, g, fight, foeRank) {
    const H = CREW_GROWTH.haki;
    const day = livingDay();
    const mine = rankIndex(g.rank);
    const foe = rankIndex(foeRank);
    if (mine < rankIndex(H.minRank) || foe <= mine) return null;
    const strikes = (fight.fought && fight.fought[m.id]) || 0;
    const captainLow = hpPct(getActorVitals('PLAYER')) < COMBAT_ROUND.lowPct;
    const felt = {
      observacao: fight.hurt.includes(m.id),
      armamento: strikes >= H.minRounds && fight.round >= H.minRounds,
      conquistador: mine >= rankIndex(H.kingRank) && foe >= rankIndex(H.kingFoe) && !fight.out[m.id] && (captainLow || Object.keys(fight.out).length > 0)
    };
    let woke = null;
    Object.keys(HAKI_KINDS).forEach(k => {
      const x = g.haki[k];
      if (!felt[k] || x.day || (x.lastDay !== null && day - x.lastDay < H.restDays)) return;
      x.marks += 1;
      x.lastDay = day;
      if (!woke && x.marks >= H.need[k]) { x.day = day; woke = k; }
    });
    return woke;
  }

  /** Fim de uma luta: quem lutou cresce, a pressão cobra, e o que estava com o inimigo às vezes muda tudo. */
  function crewAfterFight(fight, out, foeId, foeRank, tx) {
    const R = CREW_GROWTH;
    const day = livingDay();
    const won = CREW_FIGHT_WON.includes(out.ended);
    const told = [];
    if (out.ended === 'derrota') moodMove('morale', -ABOARD.mood.defeat);
    if (won) {
      if ((state.crew || []).some(m => rankIndex(growthOf(m).rank) <= rankIndex(foeRank))) moodMove('morale', ABOARD.mood.victory);
      witnessTrial(foeRank);
      const how = raidWith(foeId) ? 'saque' : rankIndex(foeRank) >= rankIndex(R.fruit.strongRank) ? 'forte' : null;
      const f = how ? findFruit(how, foeId + '|' + day, tx) : null;
      if (f) told.push({ lines: [`No fundo de um baú que ninguém lembrava, uma fruta de casca enrolada. Ninguém do bando estende a mão.`, `Entre as coisas de quem caiu tem uma fruta que não parece de árvore nenhuma. O silêncio dura.`], note: 'Achado: ' + f.name + ', ' + f.type + ', rank ' + f.rank + '.' });
    }
    const side = (state.crew || []).filter(m => m && fight.fought && fight.fought[m.id] && m.alive !== false);
    // Vencer lado a lado aproxima, uma vez por dia e só até certo ponto: o resto do laço vem do convívio.
    const P = COMBAT_ROUND.crew.pair;
    const cl = crewLifeState();
    if (won && side.length > 1 && cl.bondDay !== day) {
      cl.bondDay = day;
      side.forEach((a, i) => side.slice(i + 1).forEach(b => { if (crewRelationOf(a.name, b.name).affinity < P.winTo) touchCrewRelation(a.name, b.name, { affinity: P.winAffinity, note: 'Lutaram lado a lado no dia ' + day + '.' }); }));
    }
    side.forEach(m => {
      const g = growthSheet(m);
      const gap = rankIndex(foeRank) - rankIndex(g.rank);
      if (won && gap >= 0) storySheet(m).wins += 1;
      const kind = won ? (gap > 0 ? 'above' : gap === 0 ? 'even' : gap === -1 ? 'below' : null) : out.ended === 'derrota' && gap >= 0 ? 'lost' : null;
      if (kind && g.lastFightDay !== day) {
        g.lastFightDay = day;
        const rank = growRank(g, R.points[kind], won && gap >= 0);
        if (rank) {
          growthNews(m, 'rank', 'Chegou ao rank ' + rank + '.', { rank }, tx);
          told.push({ lines: [`${m.name} olha para as próprias mãos quando acaba. Não são as mãos de quem embarcou.`, `Alguém repara primeiro: ${m.name} já não luta como antes.`, `${m.name} nem percebeu. Quem estava atrás percebeu.`], note: m.name + ' chega ao rank ' + rank + '.' });
        }
        growthSystems(g).forEach(id => {
          const wall = growthWall(g, id);
          const up = growMastery(g, id, R.mastery[kind], Boolean(wall) && won && rankIndex(foeRank) >= rankIndex(wall.minRank));
          if (!up) return;
          growthNews(m, 'estagio', growthSystemName(g, id) + ' chegou ao estágio ' + powerStageName(id, up) + '.', { systemId: id, stage: up }, tx);
          told.push({ lines: [`O que ${m.name} fez no fim da briga não tinha sido ensinado por ninguém.`, `${m.name} acerta, enfim, a coisa que vinha errando fazia semanas.`], note: m.name + ': ' + growthSystemName(g, id) + ', estágio ' + powerStageName(id, up) + '.' });
        });
      }
      const woke = pressMember(m, g, fight, foeRank);
      if (woke) {
        growthNews(m, 'haki', 'Haki: ' + HAKI_KINDS[woke].label + '.', { haki: woke }, tx);
        told.push({ lines: { observacao: [`${m.name} desvia antes de o golpe sair. Depois para no lugar, tentando entender como soube.`, `Por um instante ${m.name} ouve tudo: o passo, o fôlego, a intenção. Depois o barulho do mundo volta.`],
          armamento: [`O punho de ${m.name} fica escuro como ferro molhado, e volta ao normal antes de alguém perguntar.`, `${m.name} acerta onde nada tinha acertado, e sente que acertou.`],
          conquistador: [`${m.name} grita, e por um segundo ninguém na rua respira.`, `${m.name} olha em volta. Quem ainda estava de pé deu um passo para trás sem querer.`] }[woke], note: m.name + ' despertou o Haki: ' + HAKI_KINDS[woke].label + '.' });
      }
      mirrorGrowth(m, g);
    });
    return told;
  }

  // ---- Fruta do Diabo achada na história ----

  /** As frutas que ainda não são de ninguém. */
  function freeFruits(region) {
    const cl = crewLifeState();
    const ps = ensurePowerSheet();
    const used = [ps && ps.fruit, ps && ps.pendingFruit].filter(Boolean).map(f => f.name)
      .concat(Object.values(cl.growth || {}).map(g => g.fruit && g.fruit.name), cl.fruitsGone || []).filter(Boolean).map(x => String(x).toLowerCase());
    return FRUITS_CATALOG.filter(f => !f.user && !/usu[aá]rio original|com usu[aá]rio/i.test(String(f.owner) + ' ' + String(f.status)) && !used.includes(String(f.name).toLowerCase())
      && rankIndex(clampRankToRegion(normalizeRankLabel(f.tier) || 'A', region)) === rankIndex(normalizeRankLabel(f.tier) || 'A'));
  }

  /** Raro de verdade: só em ocasião da história, longe uma da outra, e nunca antes de o arco 1 acabar. Dentro de transação. */
  function findFruit(how, salt, tx) {
    const F = CREW_GROWTH.fruit;
    const cl = crewLifeState();
    const a = arc1State();
    const day = livingDay();
    if (cl.foundFruit || !a || a.status !== 'concluido' || (cl.lastFruitDay && day - cl.lastFruitDay < F.afterDays)) return null;
    const rnd = npcRng(livingSeed() + '|fruta|' + how + '|' + salt);
    if (rnd() * 100 >= F.pct[how]) return null;
    const pool = freeFruits(hereRegion());
    if (!pool.length) return null;
    const weights = {};
    pool.forEach((f, i) => { weights[i] = F.weight[normalizeRankLabel(f.tier) || 'A']; });
    const pick = pool[Number(npcPickWeighted(rnd, weights))];
    const f = parseFruit(pick.type + ' — ' + pick.name);
    cl.foundFruit = { name: f.name, type: f.type, element: f.element, rank: f.rank, day, how, refused: [] };
    cl.lastFruitDay = day;
    safeLedger('TRIPULAÇÃO', 'Achada uma Fruta do Diabo: ' + f.name + '.');
    if (tx) tx.queueEvent('CREW_FRUIT_FOUND', { fruit: f.name, rank: f.rank, how, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return cl.foundFruit;
  }

  function trustInCaptain(m) {
    const r = crewRelationOf(captainDisplayName(), m.name);
    return r.affinity - r.tension;
  }

  /** Quem ainda pode comer a fruta achada: uma por pessoa, e quem disse não já respondeu. */
  function fruitTakers() {
    const f = (crewLifeState() || {}).foundFruit;
    return f ? freeMembers().filter(m => !growthOf(m).fruit && !f.refused.includes(m.id)).sort((a, b) => trustInCaptain(b) - trustInCaptain(a)) : [];
  }

  /** A escolha da fruta: oferecer a alguém (que pode recusar), vender em porto sem lei ou jogar no mar. */
  function decideFruit(choice, memberId) {
    const F = CREW_GROWTH.fruit;
    const f = (crewLifeState() || {}).foundFruit;
    if (!f) return { ok: false, msg: 'Não há fruta nenhuma com o bando.' };
    const blocked = playerGate('crew_fruit');
    if (blocked) return blocked;
    if (choice === 'vender' && !(state.currentIsland && state.currentIsland.blackMarket && !ensureState().voyage.active)) return { ok: false, msg: 'Aqui ninguém compra uma coisa dessas.' };
    const m = choice === 'oferecer' ? fruitTakers().find(x => String(x.id) === String(memberId)) : null;
    if (choice === 'oferecer' && !m) return { ok: false, msg: 'Essa pessoa não pode comer a fruta.' };
    return runTx('Fruta achada: ' + choice, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      const cap = captainDisplayName();
      const gone = () => { cl.fruitsGone = (cl.fruitsGone || []).concat(f.name); cl.foundFruit = null; };
      if (choice === 'mar') {
        gone();
        if (tx) tx.queueEvent('CREW_FRUIT_LEFT', { fruit: f.name, how: 'mar', day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
        return { ok: true, lines: [`${cap} joga a fruta o mais longe que consegue. Ela boia um pouco, como se esperasse alguém mudar de ideia.`, `A fruta some na água escura. Alguém diz que foi o certo, e ninguém pergunta como sabe.`], note: f.name + ' foi para o fundo do mar.' };
      }
      if (choice === 'vender') {
        const price = Math.round(getScaledPrice(F.price[f.rank] || F.price.A) / 100) * 100;
        gone();
        state.meta.berries = (Number(state.meta.berries) || 0) + price;
        addRegionHeat('fac-hun', hereRegion(), F.saleHeat);
        safeLedger('TRIPULAÇÃO', 'Fruta vendida: +' + formatBerries(price) + '.');
        if (tx) tx.queueEvent('CREW_FRUIT_LEFT', { fruit: f.name, how: 'venda', day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
        return { ok: true, lines: [`O comprador não regateia, e isso é mau sinal. Quando ${cap} olha para trás, já tem gente contando a história.`, `A caixa troca de mão debaixo da mesa. Antes do fim do dia, metade do porto sabe quem vendeu.`], note: f.name + ' vendida por ' + formatBerries(price) + '. Os caçadores daqui ficaram sabendo.' };
      }
      const temper = crewTemperament(m);
      if (trustInCaptain(m) < (F.trust[temper.id] || F.trustBase)) {
        f.refused.push(m.id);
        return { ok: true, lines: [`${m.name} olha a fruta, olha o mar e devolve. "Eu gosto de nadar."`, `"Isso não tem volta", diz ${m.name}, e empurra a fruta de volta com um dedo.`, `${m.name} pensa por muito tempo. A resposta é não.`], note: m.name + ' recusou a fruta.' };
      }
      const g = growthSheet(m);
      g.fruit = { name: f.name, type: f.type, element: f.element, rank: f.rank, day: livingDay() };
      g.mastery.akuma_no_mi = 0;
      m.hasFruit = true;
      cl.foundFruit = null;
      mirrorGrowth(m, g);
      growthNews(m, 'fruta', 'Comeu a ' + f.name + ' e nunca mais vai nadar.', { fruit: f.name }, tx);
      // Quem também queria não esquece rápido.
      (state.crew || []).filter(x => x !== m && ['orgulhoso', 'impulsivo'].includes(crewTemperament(x).id) && !growthOf(x).fruit && memberWeight(x) > 0).forEach(x => touchCrewRelation(m.name, x.name, { tension: F.envyTension, note: x.name + ' também queria a fruta.' }));
      return { ok: true, lines: [`${m.name} come tudo, até o caroço, fazendo cara de quem mastiga sola de bota. Depois senta longe da borda, sem ninguém mandar.`, `A primeira mordida quase volta. ${m.name} termina assim mesmo, e a água lá embaixo parece mais funda.`], note: m.name + ' comeu a ' + f.name + ' (' + f.type + ', rank ' + f.rank + '). Não nada mais, e não há como desfazer.' };
    });
  }

  // ---- Escola de afinidade: um segundo caminho numa ilha da cultura ----

  /** A escola desta ilha: o poder que se aprende aqui e quem ensina. Haki não se ensina assim: ele só vem da pressão. */
  function schoolHere() {
    const isl = arcsHere();
    const own = isl ? cultureIndexOf(isl) : -1;
    const tradition = own >= 0 ? traditionOf(CULTURES[own]) : null;
    if (!tradition || tradition.systemId === 'haki' || !POWER_PATH_RULES.learnable.includes(tradition.systemId)) return null;
    const known = knownNpcs().filter(n => n && n.affinityId === tradition.systemId && n.islandCode === isl.code && npcLives(n) && !isCrewMember(n.id) && Number(n.stage) >= CREW_GROWTH.school.minStage)
      .sort((a, b) => Number(b.relationScore || 0) - Number(a.relationScore || 0))[0] || null;
    const relation = known ? Number(known.relationScore) || 0 : 0;
    const bond = cultureBond(own);
    const closed = ISLAND_WELCOME[islandPosture(islandReputationIn(state, isl)).posture].closed;
    return { code: isl.code, systemId: tradition.systemId, label: getSystem(tradition.systemId).label, master: known ? { id: known.id, name: known.name } : null, bond, relation,
      accepts: !closed && (relation >= POWER_MASTER_RULES.minRelation || (relation >= 0 && bond >= POWER_MASTER_RULES.minCultureBond)) };
  }

  /** Está em aula nesta ilha? Quem estuda fica fora do serviço de bordo. */
  function atSchool(m) {
    const cl = crewLifeState();
    const g = cl && cl.growth && cl.growth[String(m.id)];
    return Boolean(g && g.school && g.school.code === state.islandCode && !ensureState().voyage.active);
  }

  /** Quem do bando poderia começar a escola daqui hoje. */
  function schoolPupil(school) {
    const cl = crewLifeState();
    const day = livingDay();
    const no = (cl.schoolNo || {})[school.code];
    if (no && day - no < CREW_GROWTH.school.retryDays) return null;
    const list = freeMembers().filter(m => { const g = growthOf(m); return !g.second && !g.school && !growthSystems(g).includes(school.systemId); });
    return list.length ? list[npcHash32(livingSeed() + '|escola|' + school.code + '|' + Math.floor(day / 7)) % list.length] : null;
  }

  /** Pedir a um mestre da ilha que aceite alguém do bando. */
  function askSchool(memberId) {
    const school = schoolHere();
    const m = crewMemberById(memberId);
    if (!school || !m || growthOf(m).second || growthOf(m).school || growthSystems(growthOf(m)).includes(school.systemId) || !freeMembers().includes(m)) return { ok: false, msg: 'Não há quem ensine isso a essa pessoa aqui.' };
    const blocked = playerGate('crew_school');
    if (blocked) return blocked;
    const who = school.master ? school.master.name : 'Quem ensina';
    return runTx('Escola: ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      if (!school.accepts) {
        if (!cl.schoolNo) cl.schoolNo = {};
        cl.schoolNo[school.code] = livingDay();
        return { ok: true, lines: [`${who} ouve o pedido até o fim e fecha a porta sem bater.`, `"Vocês chegaram ontem", diz ${who === 'Quem ensina' ? 'quem ensina ali' : who}. "Volte quando eu souber o nome de vocês por um motivo bom."`, `${who} olha para ${m.name}, olha para a bandeira e balança a cabeça.`], note: 'Mestre recusou ' + m.name + ': falta amizade com quem ensina (' + school.relation + ' de ' + POWER_MASTER_RULES.minRelation + ') ou laço com a cultura (' + school.bond + ' de ' + POWER_MASTER_RULES.minCultureBond + ').' };
      }
      const g = growthSheet(m);
      g.school = { code: school.code, systemId: school.systemId, days: 0, need: Math.ceil(CREW_GROWTH.school.days * paceRule().lessonMult), master: school.master ? school.master.name : '', from: livingDay() };
      if (tx) tx.queueEvent('CREW_SCHOOL_STARTED', { memberId: m.id, systemId: school.systemId, code: school.code, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
      return { ok: true, lines: [`${who} aceita com uma condição: ${m.name} varre o chão antes de fazer qualquer pergunta.`, `${m.name} recebe um balde, uma esteira e nenhuma explicação. É assim que começa.`], note: m.name + ' começou a aprender ' + school.label + ': ' + g.school.need + ' dias de aula, contados só nesta ilha. Fica fora do serviço enquanto isso.' };
    });
  }

  /** Guarda uma novidade do bando para a próxima cena contar. Só dentro de transação. */
  function crewTell(key, text) {
    const cl = crewLifeState();
    cl.tell = (cl.tell || []).concat({ key, day: livingDay(), text }).slice(-4);
  }

  /** Novidades do bando nos últimos dias, para a cena contar uma vez cada. Só leitura. */
  function crewNews() { return ((crewLifeState() || {}).tell || []).filter(x => livingDay() - x.day <= 3).map(x => ({ key: x.key + '|' + x.day, text: x.text })); }

  /** Mais um dia de aula; no último, o segundo caminho se abre. */
  function stepSchool(m, g, tx) {
    const s = g.school;
    s.days += 1;
    if (s.days < s.need) return;
    const paths = powerPathsOf(s.systemId).filter(p => POWER_PATH_RULES.drawWeight[p.rarity]);
    const weights = paths.reduce((o, p) => { o[p.id] = POWER_PATH_RULES.drawWeight[p.rarity]; return o; }, {});
    const pathId = npcPickWeighted(npcRng(livingSeed() + '|segundo|' + m.id + '|' + s.systemId), weights);
    g.mastery[s.systemId] = 0;
    // Quem não tinha caminho nenhum ganha o primeiro; quem tinha, o segundo.
    if (g.affinityId) g.second = { systemId: s.systemId, path: pathId, day: livingDay() };
    else { g.affinityId = s.systemId; g.path = pathId; m.affinityId = s.systemId; }
    g.school = null;
    growthNews(m, 'caminho', 'Terminou os estudos e abriu um caminho novo: ' + powerPathById(pathId).name + '.', { systemId: s.systemId, pathId }, tx);
    crewTell('escola|' + m.id, `${m.name} volta da última aula com o balde na mão e um jeito diferente de pisar.`);
  }

  // ---- Prova para entrar no bando ----

  function trialOf(candidateId) {
    const cl = crewLifeState();
    return (cl && cl.trials && cl.trials[String(candidateId)]) || null;
  }

  /** Disse não e ainda não passou tempo bastante para perguntar de novo. */
  function candidateRefused(candidateId) {
    const t = trialOf(candidateId);
    return Boolean(t && t.kind === 'recusa' && livingDay() < t.until);
  }

  /** O que falta para a prova (null = cumprida). */
  function trialMissing(t) {
    const T = CREW_GROWTH.trial;
    if (t.kind === 'vitoria') return t.done ? null : 'vencer alguém de rank ' + t.rank + ' ou mais';
    if (t.kind === 'trabalho') return t.days >= T.workDays ? null : 'ajudar na ilha por mais ' + (T.workDays - t.days) + ' dia(s)';
    return (Number(state.meta.supplies) || 0) >= T.supplies + 5 ? null : 'levar mantimentos (' + T.supplies + '%)';
  }

  /** Gente forte não segue qualquer um: pede uma prova ou diz não. No arco 1 e em quem já é da história, vale o convite. */
  function trialKind(cand) {
    const T = CREW_GROWTH.trial;
    const a = arc1State();
    const rec = findKnownNpc(cand.id) || {};
    const rank = normalizeRankLabel(cand.rank || rec.rank);
    if (!rank || !a || a.status !== 'concluido' || cand.source === 'procedural-canon-free' || knownAllyLoreClass(cand.name)) return null;
    // Quem veio sozinho atrás do cartaz, quando o bando ficou pequeno demais, já decidiu.
    const arcs = arcsState();
    if (arcs && arcs.arcs && arcs.arcs.arc5 && arcs.arcs.arc5.status === 'esperando' && !arcsCrewReady()) return null;
    const cap = rankIndex(actorRankFromScores(getActorAxes('PLAYER').scores));
    const gap = rankIndex(rank) - cap;
    if (rankIndex(rank) < rankIndex(T.minRank) || gap < 0) return null;
    const rnd = npcRng(livingSeed() + '|prova|' + cand.id + '|' + Math.floor(livingDay() / T.retryDays));
    const sour = Number(rec.relationScore) < 0 || ISLAND_WELCOME[islandPosture(islandReputationIn(state, state.currentIsland)).posture].priceMult > 1.2;
    if (gap >= T.refuseGap || sour || rnd() * 100 < T.refusePct) return { kind: 'recusa', why: gap >= T.refuseGap ? 'forte' : sour ? 'fama' : 'vida', until: livingDay() + T.retryDays };
    const kind = pickOne(['vitoria', 'favor', 'trabalho'], rnd);
    return { kind, day: livingDay(), days: 0, done: false, rank: RANK_TIERS[Math.max(0, rankIndex(rank) - 1)], code: state.islandCode };
  }

  const TRIAL_LINES = freezeDeep({
    recusa: {
      forte: ['{n} ri, mas sem maldade. "Volta quando souber por que eu ri."', '{n} mede o bando de cima a baixo e pede outra bebida. Para si.'],
      fama: ['"Eu ouvi o que falam de vocês por aqui", diz {n}, e vira as costas.', '{n} não quer o nome perto do nome do bando. Não hoje.'],
      vida: ['{n} tem uma casa, um cachorro e um motivo. Fica.', '"Bonito convite", diz {n}. "Mas eu não estou procurando ninguém."']
    },
    vitoria: ['"Palavra eu já ouvi muita", diz {n}. "Quero ver vocês de pé depois de uma briga que valha."', '{n} aceita conversar depois que o bando derrubar alguém que o cais respeite.'],
    favor: ['{n} aponta para uma casa de janela quebrada. "Tem gente ali que não janta. Resolve isso e a gente fala."', '"Enche a despensa de quem me criou", diz {n}. "Depois eu subo em qualquer barco."'],
    trabalho: ['"Fica uns dias. Carrega peso comigo", diz {n}. "Eu conheço gente pelo jeito de carregar peso."', '{n} não quer discurso, quer ajuda até a obra acabar.'],
    falta: ['{n} balança a cabeça. Ainda falta o combinado.', '"A gente tinha um trato", lembra {n}.']
  });

  /** O convite a gente forte: na primeira vez ouve a prova; depois, só entra com ela cumprida. null = pode entrar. */
  function trialGate(cand) {
    const known = trialOf(cand.id);
    const old = known && known.kind === 'recusa' && !candidateRefused(cand.id) ? null : known;
    const t = old || trialKind(cand);
    if (!t) return null;
    const say = (list) => list.map(x => x.split('{n}').join(cand.name));
    const missing = t.kind === 'recusa' ? null : trialMissing(t);
    if (old && t.kind !== 'recusa' && !missing) return null;
    if (!old) runTx('Prova de ' + cand.name, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      if (!cl.trials) cl.trials = {};
      cl.trials[String(cand.id)] = t;
      if (tx) tx.queueEvent('CREW_TRIAL_ASKED', { candidateId: cand.id, kind: t.kind, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
      return { ok: true };
    });
    return { ok: false, trial: t.kind, lines: say(t.kind === 'recusa' ? TRIAL_LINES.recusa[t.why] : old ? TRIAL_LINES.falta : TRIAL_LINES[t.kind]),
      msg: t.kind === 'recusa' ? cand.name + ' recusou o convite. Dá para perguntar de novo daqui a ' + (t.until - livingDay()) + ' dia(s).' : 'Para entrar, ' + cand.name + ' pede: ' + (missing || 'levar mantimentos (' + CREW_GROWTH.trial.supplies + '%)') + '.' };
  }

  /** Vitória que serve de prova para quem pediu uma. */
  function witnessTrial(foeRank) {
    Object.values(crewLifeState().trials || {}).forEach(t => { if (t.kind === 'vitoria' && rankIndex(foeRank) >= rankIndex(t.rank)) t.done = true; });
  }

  /** A prova acabou: o favor é pago na hora. */
  function closeTrial(candidateId) {
    const t = trialOf(candidateId);
    if (!t) return;
    if (t.kind === 'favor') state.meta.supplies = clamp((Number(state.meta.supplies) || 0) - CREW_GROWTH.trial.supplies, 0, 100);
    delete crewLifeState().trials[String(candidateId)];
  }

  // ---- Vida a bordo: sonho, passado, convívio, fogueira, moral, despedida e escala (ADR 0024) ----
  // Estado em enginesV6.crewLife: stories[id], captain, romances[par], fire, mood, mutiny, leaving, left, shifts.
  // Tudo opcional: save antigo abre sem nada disso, e a história de cada um nasce quando faz falta.

  /**
   * Regras da vida a bordo. "Confiança" é sempre afinidade menos tensão com o capitão.
   * open: o que é preciso para a pessoa contar a parte seguinte (dias juntos no bando e afinidade).
   * clash: sonho do capitão que bate de frente com o da pessoa; kin: o que puxa para o mesmo lado.
   */
  const ABOARD = freezeDeep({
    open: [{ affinity: 54, days: 4 }, { affinity: 62, days: 20 }, { affinity: 72, days: 45 }],
    talk: { affinity: 2, tension: -3, hours: 2, seats: 2, askAfter: 2 },
    dream: { steps: 3, restDays: 20, affinity: 8, tension: -10, bond: 14, morale: 6, kin: 4, clash: 10 },
    captain: { morale: 5, affinity: 2 },
    romance: { pairPct: 30, minAge: 18, maxTension: 20, breakTension: 45, captain: { open: [1, 1, 2, 2, 3], clashFrom: 4, askAgain: 60, asks: 2, moreTime: 20, hours: 2, endTension: 15, endMorale: 2, leftMorale: 4 }, steps: [{ affinity: 62, days: 0 }, { affinity: 68, days: 12 }, { affinity: 75, days: 18 }, { affinity: 82, days: 25 }, { affinity: 90, days: 45 }] },
    mood: { hungerAt: 5, hunger: 4, tiredAt: 90, tired: 2, fedAt: 30, calmTo: 66, easeDays: 3, portRest: 25, seaRest: 4, defeat: 6, victory: 2, sourAt: 35, sour: 2, warmAt: 65, warmTo: 80 },
    brawl: { below: 45, restDays: 4, tension: 12, stamina: 30, morale: 2 },
    desert: { below: 28, trust: 40, base: 2, pct: 0.5, supplies: 8, purse: 0.05 },
    mutiny: { morale: 18, loyalty: 15, days: 4, trust: 45, deadline: 3, minCrew: 3, talkForce: 35, perBond: 10, share: 0.5, shareMorale: 45, winMorale: 10, loseBerries: 0.6, loseSupplies: 0.5, after: 30 },
    leave: { minDays: 30, trust: 15, dreamDays: 40, dreamTrust: 60, everyDays: 10, wait: 3, stayTrust: 55, graceDays: 60, calmed: 15, morale: 5, coldMorale: 10, share: 0.03, supplies: 5 },
    comeBack: { days: 60, dreamDays: 120, morale: 60, tension: -20 },
    shift: { stamina: 6, troublePct: 12, luckPct: 8, spoil: 5, wear: 4, find: 3, rest: 2, halfDay: 0.5 },
    craft: { cookTo: 75, cookSupplies: 15, everyDays: 2, patch: 1, sickAt: 75, sickPct: 4 }
  });

  /** Uma coleção do códex único, ou as poucas frases neutras daqui enquanto ele não tem a dela. */
  function codexOr(name, fallback) {
    const data = window.UVP_CODEX_DADOS && window.UVP_CODEX_DADOS.colecoes;
    const list = data ? data[name] : null;
    return Array.isArray(list) && list.length ? list : fallback;
  }

  /** O que alguém do bando pode querer do mar, e o que o jogo confere em cada passo (dreamMissing). */
  const DREAM_KINDS = freezeDeep({
    mapa: { label: 'Desenhar uma carta que ninguém tem', clash: 'lar', kin: 'livre', help: 'Levar {n} para desenhar esta costa', risk: 'O dia inteiro longe do navio', price: 'Um dia de caminhada', hours: 8 },
    casa: { label: 'Mandar dinheiro para quem ficou', clash: 'justica', kin: 'fortuna', help: 'Ajudar {n} a mandar dinheiro para casa', risk: 'Dinheiro que não volta', price: 'Parte do cofre', hours: 2, berries: 40000 },
    oficio: { label: 'Ser a melhor pessoa do mar no que faz', clash: null, kin: 'trono', help: 'Ver de perto o que {n} aprendeu', risk: 'Ouvir o que não presta também', price: 'Uma tarde de atenção', hours: 4 },
    acerto: { label: 'Provar que não foge mais', clash: null, kin: 'justica', help: 'Conversar com {n} sobre a última luta', risk: 'Mexer no que dói', price: 'Uma conversa sem pressa', hours: 2 },
    mesa: { label: 'Encher a mesa de quem não tem', clash: 'fortuna', kin: 'justica', help: 'Repartir a despensa com {n} neste porto', risk: 'O bando come menos', price: 'Mantimentos do porão', hours: 4, supplies: 20 },
    mares: { label: 'Molhar os pés em todos os mares', clash: 'lar', kin: 'livre', help: 'Descer à água com {n} neste mar', risk: 'O serviço de hoje fica para amanhã', price: 'Uma tarde', hours: 4 },
    terra: { label: 'Um pedaço de chão sossegado', clash: 'trono', kin: 'lar', help: 'Procurar terra com {n} nesta ilha', risk: 'Dinheiro parado em terra', price: 'Parte do cofre', hours: 6, berries: 60000 }
  });

  /** O que o capitão pode querer. steps: até onde a medida (captainMeasure) precisa chegar em cada passo. */
  const CAPTAIN_DREAMS = freezeDeep({
    livre: { label: 'Ir até onde o mapa acaba', say: '"Quero ver o fim do mapa"', steps: [3, 5, 8], unit: 'mares e regiões vistos' },
    trono: { label: 'Ter o nome que ninguém ignora', say: '"Quero que saibam meu nome"', steps: [50000000, 300000000, 1000000000], unit: 'de recompensa' },
    justica: { label: 'Fazer o Governo Mundial responder', say: '"Quero que o Governo responda"', steps: [20, 50, 80], unit: 'de ódio do Governo e da Marinha' },
    lar: { label: 'Ter um porto que abra a porta', say: '"Quero um lugar para voltar"', steps: [1, 3, 6], unit: 'ilhas amigas' },
    fortuna: { label: 'Nunca mais contar moeda', say: '"Quero ficar rico, e pronto"', steps: [2000000, 20000000, 200000000], unit: 'no cofre' }
  });

  /** Passados neutros: a primeira parte sai cedo, a segunda só para quem fica. {n} = a pessoa. */
  const PASTS = freezeDeep([
    { id: 'balsa', parts: ['{n} cresceu numa balsa que cruzava sempre o mesmo canal, ida e volta, até decorar cada pedra.', 'No último inverno a balsa virou, e {n} foi quem soltou a corda. Até hoje não sabe se soltou cedo demais.'] },
    { id: 'loja', parts: ['{n} varria a loja de um tio que pesava tudo duas vezes, menos o salário.', 'Quando a loja pegou fogo, {n} viu quem foi. Nunca contou, e o tio foi preso no lugar da pessoa.'] },
    { id: 'irma', parts: ['{n} tem uma irmã mais nova que escreve cartas compridas e erra o porto em todas.', 'As cartas pararam faz tempo. {n} ainda pergunta em todo correio, e finge que perguntou outra coisa.'] },
    { id: 'uniforme', parts: ['{n} já usou uniforme. Diz que o tecido coçava e muda de assunto.', 'O uniforme saiu do corpo na noite em que mandaram fechar um porto com gente dentro. {n} abriu o portão e correu.'] },
    { id: 'circo', parts: ['{n} viajou com uma trupe de feira e sabe cair de qualquer altura sem fazer barulho.', 'A trupe foi embora sem {n}, de madrugada, com a bagagem de todo mundo. {n} ainda guarda a chave da carroça.'] },
    { id: 'pedreira', parts: ['{n} quebrou pedra dos oito aos quinze anos e ainda acorda antes do sol.', 'Teve um desabamento. {n} saiu porque um desconhecido empurrou, e nunca soube o nome dele.'] },
    { id: 'professora', parts: ['{n} aprendeu a ler com uma velha que cobrava em peixe.', 'A velha deixou uma carta lacrada para {n}. Está no fundo do baú, fechada, e {n} sabe por quê.'] },
    { id: 'promessa', parts: ['{n} prometeu voltar para casa em um ano. Isso já faz bem mais de um ano.', 'Voltou uma vez, de longe, e viu outra família na janela. Não bateu na porta.'] },
    { id: 'naufragio', parts: ['{n} já embarcou antes, num navio de que ninguém aqui ouviu falar.', 'Daquele navio só {n} chegou à praia. O capitão era teimoso, e {n} viu a pedra antes dele e não gritou.'] },
    { id: 'aposta', parts: ['{n} perdeu numa mesa de dados uma coisa que não era sua.', 'Era o barco do pai. {n} passa a mão no bolso toda vez que ouve dado rolar.'] },
    { id: 'aprendiz', parts: ['{n} teve um mestre no ofício, e fala dele sempre no passado.', 'O mestre pediu que {n} ficasse. {n} saiu mesmo assim, e a notícia da morte chegou antes do primeiro salário.'] },
    { id: 'estrada', parts: ['{n} não sabe em que ilha nasceu. Diz isso rindo, como quem conta vantagem.', 'Alguém deixou {n} num cais com um nome escrito num papel. O papel molhou. O nome, {n} acha que é esse.'] }
  ]);

  const CAPTAIN_PASTS = freezeDeep([
    { id: 'cais', label: 'Contar do cais onde você cresceu', text: '{n} conta do cais, do frio e das caixas mais pesadas do que gente. Ninguém tinha perguntado antes.' },
    { id: 'casa', label: 'Contar da casa que você deixou', text: '{n} fala da casa, da porta que rangia e de quem ficou do lado de dentro. O fogo estala no lugar da resposta.' },
    { id: 'erro', label: 'Contar do erro que você não esquece', text: '{n} conta um erro antigo do começo ao fim, sem arrumar desculpa no meio. Alguém empurra a caneca na sua direção.' },
    { id: 'nada', label: 'Dizer que não havia nada para contar', text: '"Era uma vida igual às outras", diz {n}. "Por isso eu saí." E essa também é uma resposta.' }
  ]);

  /** O que cada sonho diz na fogueira, em cada ajuda e no fim. */
  const DREAM_LINES = freezeDeep({
    mapa: { tell: '{n} desenha no chão com um graveto. "Tem costa que ninguém pôs no papel. Eu queria pôr uma, com o meu nome no canto."', step: ['{n} anda o dia todo com o papel na prancheta e volta com lama até o joelho e um sorriso que não esconde.', '{n} risca, apaga e risca de novo. A curva da praia, enfim, parece a curva da praia.'], done: '{n} abre a carta inteira na mesa. Falta uma beirada. "Essa eu deixo para o próximo", diz, e assina no canto.' },
    casa: { tell: '"Tem gente contando comigo", diz {n}, olhando a brasa. "Eu só queria que um dia eles parassem de contar moeda."', step: ['{n} lacra o envelope duas vezes e pede para conferir o endereço. Depois pede de novo.', 'O barco do correio leva o pacote. {n} fica no cais até não dar mais para ver.'], done: 'A resposta chega numa folha dobrada em quatro. {n} lê, ri, enxuga o rosto e não mostra a ninguém.' },
    oficio: { tell: '"Todo mundo aqui faz alguma coisa bem", diz {n}. "Eu quero fazer uma só, e que ninguém faça melhor."', step: ['{n} mostra devagar, explica o porquê e, pela primeira vez, não pede desculpa por saber.', 'Quem entende do ofício ia parar para olhar. {n} percebe, e faz de novo só para ver.'], done: 'Um velho do mesmo ofício assiste calado e, no fim, tira o chapéu para {n}. Nenhum dos dois sabe o que dizer.' },
    acerto: { tell: '"Uma vez eu corri", diz {n}. "Não vou contar de quê. Só vou dizer que não corro mais."', step: ['{n} conta a luta de trás para a frente, até o momento em que as pernas quiseram ir embora e não foram.', '"Eu fiquei", diz {n}, como quem confere se é verdade.'], done: '{n} dorme a noite toda, sem a mão na faca. Ninguém comenta, mas todo mundo viu.' },
    mesa: { tell: '"Fome tem cheiro", diz {n}. "Eu queria uma mesa comprida, na rua, e ninguém perguntando quem paga."', step: ['A fila dá a volta na esquina. {n} serve o último prato e só então lembra de comer.', 'Uma criança pede para repetir e olha em volta com medo. {n} enche o prato até a borda.'], done: 'Quando o bando chega, a mesa já está na rua, e desta vez foi a rua que pôs. {n} tem um lugar guardado.' },
    mares: { tell: '"Dizem que a água muda de gosto", diz {n}. "Eu queria provar todas. É bobo. Eu sei que é bobo."', step: ['{n} entra na água até o joelho, prova, faz careta e anota alguma coisa numa tira de pano.', '{n} enche um vidrinho, arrolha e põe do lado dos outros.'], done: 'Os vidrinhos estão em fila no parapeito, cada um de um azul. {n} fica olhando a luz passar por eles.' },
    terra: { tell: '"Eu não quero isso para sempre", diz {n}. "Um dia quero um chão que não balance, e uma porta minha."', step: ['{n} anda pelo terreno, mede com os passos e fica um tempo parado no lugar onde seria a janela.', 'O dono da terra guarda o sinal e aperta a mão de {n}. É a primeira vez que alguém o chama de vizinhança.'], done: 'A escritura tem três carimbos e o nome de {n}. Volta para o navio dobrada dentro da camisa.' }
  });

  function storyDefault(m, others) {
    const pool = codexOr('CREW_PASTS', PASTS);
    const kinds = Object.keys(DREAM_KINDS);
    const at = npcHash32(livingSeed() + '|historia|' + m.id);
    const used = others || [];
    const spin = (list, start, taken) => { for (let i = 0; i < list.length; i++) { const x = list[(start + i) % list.length]; if (!taken.includes(x)) return x; } return list[start % list.length]; };
    return { v: 1, past: spin(pool.map(p => p.id), at, used.map(s => s.past)), dream: spin(kinds, at >>> 5, used.map(s => s.dream)), open: 0, helped: 0, helpedDay: null, places: [], mark: null, wins: 0, winsUsed: 0, promised: null, bound: false };
  }

  /** A história de alguém do bando. Só leitura: quem não tem ficha recebe a de partida. */
  function storyOf(m) {
    const cl = crewLifeState();
    const list = (cl && cl.stories) || {};
    return list[String(m.id)] || storyDefault(m, Object.values(list));
  }

  /** A história para escrever. Só dentro de transação. */
  function storySheet(m) {
    const cl = crewLifeState();
    if (!cl.stories) cl.stories = {};
    const key = String(m.id);
    if (!cl.stories[key]) cl.stories[key] = storyDefault(m, Object.values(cl.stories));
    return cl.stories[key];
  }

  function captainStory() { return Object.assign({ dream: null, day: null, step: 0, past: null }, (crewLifeState() || {}).captain); }
  function captainSheet() { const cl = crewLifeState(); cl.captain = captainStory(); return cl.captain; }
  function daysAboard(m) { return Math.max(0, livingDay() - (Number(m.joinedDay) || 1)); }
  function named(text, m) { return String(text).split('{n}').join(m.name); }
  function moodMove(key, delta) { const mood = state.crewMorale; if (mood) mood[key] = clamp((Number(mood[key]) || 0) + delta, 0, 100); }

  /** Pode contar a parte seguinte agora? 0 = passado, 1 = sonho, 2 = o que não conta a ninguém. */
  function readyToOpen(m) {
    const need = ABOARD.open[storyOf(m).open];
    return Boolean(need && daysAboard(m) >= need.days && crewRelationOf(captainDisplayName(), m.name).affinity >= need.affinity);
  }

  /** O quanto a pessoa cresceu, num número só, para o sonho do ofício comparar. */
  function growthScore(m) { const g = growthOf(m); return rankIndex(g.rank) * 100 + growthSystems(g).reduce((s, id) => s + stageForXp(g.mastery[id]).stage, 0); }

  /** O que falta para ajudar o sonho de alguém hoje (null = dá para ajudar agora). */
  function dreamMissing(m) {
    const s = storyOf(m);
    const D = ABOARD.dream;
    const k = DREAM_KINDS[s.dream];
    if (s.open < 2) return 'ainda não contou';
    if (s.helped >= D.steps) return 'já se cumpriu';
    const wait = s.helpedDay === null ? 0 : s.helpedDay + D.restDays - livingDay();
    if (wait > 0) return 'dar tempo ao tempo';
    if (['mapa', 'casa', 'mesa', 'terra'].includes(s.dream) && ensureState().voyage.active) return 'chegar a um porto';
    if (['mapa', 'mesa', 'terra'].includes(s.dream) && s.places.includes(state.islandCode)) return 'chegar a outra ilha';
    if (s.dream === 'mares' && s.places.includes(hereRegion())) return 'chegar a outro mar';
    if (s.dream === 'terra' && islandReputationIn(state, state.currentIsland) < 15) return 'uma ilha que goste do bando';
    if (k.berries && (Number(state.meta.berries) || 0) < getScaledPrice(k.berries)) return 'dinheiro no cofre';
    if (k.supplies && (Number(state.meta.supplies) || 0) < k.supplies + 10) return 'mantimentos de sobra';
    if (s.dream === 'oficio' && growthScore(m) <= (s.mark === null ? growthScore(m) : s.mark)) return 'subir de rank ou de estágio';
    if (s.dream === 'acerto' && s.wins <= s.winsUsed) return 'vencer alguém à altura';
    return null;
  }

  /** Quem do bando pode ter o sonho ajudado agora: quem espera há mais tempo primeiro. */
  function dreamers() { return freeMembers().filter(m => !dreamMissing(m)).sort((a, b) => (storyOf(a).helpedDay || 0) - (storyOf(b).helpedDay || 0)); }

  /** Ajudar o sonho de alguém: custa de verdade e aumenta a confiança. Na terceira vez ele se cumpre. */
  function helpDream(memberId) {
    const m = dreamers().find(x => String(x.id) === String(memberId));
    if (!m) return { ok: false, msg: 'Hoje não dá para ajudar nisso.' };
    const blocked = playerGate('crew_act');
    if (blocked) return blocked;
    return runTx('Sonho de ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const D = ABOARD.dream;
      const s = storySheet(m);
      const k = DREAM_KINDS[s.dream];
      const paid = [];
      if (k.berries) { const cost = getScaledPrice(k.berries); state.meta.berries -= cost; paid.push(formatBerries(cost)); }
      if (k.supplies) { state.meta.supplies = clamp(Number(state.meta.supplies) - k.supplies, 0, 100); paid.push(k.supplies + '% dos mantimentos'); if (state.islandCode) noteIslandStanding(state.islandCode, 5, m.name + ' pôs mesa na rua para quem não tinha.'); }
      s.places.push(s.dream === 'mares' ? hereRegion() : state.islandCode);
      Object.assign(s, { helped: s.helped + 1, helpedDay: livingDay(), mark: growthScore(m), winsUsed: s.wins, promised: null });
      const done = s.helped >= D.steps;
      if (done) { s.bound = true; moodMove('morale', D.morale); }
      touchCrewRelation(captainDisplayName(), m.name, { affinity: done ? D.bond : D.affinity, tension: D.tension, note: done ? 'O capitão ajudou até o fim, e ' + m.name + ' não esquece.' : 'O capitão ajudou no que ' + m.name + ' mais quer.' });
      growthNews(m, 'sonho', done ? 'Cumpriu o que queria do mar: ' + k.label.toLowerCase() + '.' : 'Ficou mais perto do que quer: ' + k.label.toLowerCase() + '.', { dream: s.dream, step: s.helped }, tx);
      const L = DREAM_LINES[s.dream];
      return { ok: true, hours: k.hours, lines: (done ? [L.done] : L.step).map(x => named(x, m)), note: `Sonho de ${m.name}: ${s.helped} de ${D.steps}${paid.length ? ', custou ' + paid.join(' e ') : ''}. A confiança no capitão subiu.` };
    });
  }

  // ---- O sonho e o passado do capitão ----

  /** Até onde o capitão já chegou no que disse que queria. */
  function captainMeasure(id) {
    if (id === 'livre') return new Set((state.visitedIslands || []).map(x => { const i = atlasIsland(x.code || x.name); return i ? regionOfPlace(i) : null; }).filter(Boolean)).size;
    if (id === 'trono') return arcsPosterValue('crew:capitao');
    if (id === 'justica') { const rep = ensureLiving().playerRep || {}; return Math.max(0, -Math.min(Number(rep['fac-gov']) || 0, Number(rep['fac-mar']) || 0)); }
    if (id === 'lar') return ALL_ISLANDS.filter(i => islandReputationIn(state, i) >= 40).length;
    return Number(state.meta.berries) || 0;
  }

  /** O capitão diz ao fogo o que quer. Quem quer o contrário escuta também. */
  function captainSpeaks(kind, id) {
    const isDream = kind === 'sonho';
    const pick = isDream ? CAPTAIN_DREAMS[id] : CAPTAIN_PASTS.find(p => p.id === id);
    const now = captainStory();
    if (!pick || (isDream ? now.dream : now.past)) return { ok: false, msg: 'Isso já foi dito.' };
    const blocked = playerGate('crew_act');
    if (blocked) return blocked;
    return runTx('O capitão ao fogo: ' + kind, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      const D = ABOARD.dream;
      const cap = captainDisplayName();
      const mine = captainSheet();
      cl.fire = Object.assign({}, cl.fire, { ask: null });
      const heard = freeMembers();
      const against = [];
      if (isDream) Object.assign(mine, { dream: id, day: livingDay() }); else mine.past = id;
      heard.forEach(m => {
        const k = DREAM_KINDS[storyOf(m).dream];
        const bad = isDream && k.clash === id;
        if (bad) against.push(m.name);
        touchCrewRelation(cap, m.name, bad ? { tension: D.clash, note: 'O que ' + m.name + ' quer não cabe no que o capitão quer.' } : { affinity: isDream && k.kin === id ? D.kin : ABOARD.captain.affinity });
      });
      if (tx) tx.queueEvent('CAPTAIN_SPOKE', { kind, id, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
      safeLedger('TRIPULAÇÃO', isDream ? 'O capitão disse o que quer: ' + pick.label.toLowerCase() + '.' : 'O capitão contou de onde veio.');
      const quiet = against.length ? ` ${against[0]} para de mexer na brasa.` : '';
      return { ok: true, hours: 2, lines: isDream ? [`${pick.say}, diz ${cap}. Ninguém ri.${quiet}`, `${cap} demora, e fala: ${pick.say}. Dito em voz alta, fica maior.${quiet}`] : [pick.text.split('{n}').join(cap)],
        note: isDream ? `Sonho do capitão: ${pick.label.toLowerCase()}.${against.length ? ' Bate com o de ' + against.join(' e ') + '.' : ''}` : 'O bando sabe um pouco mais do capitão.' };
    });
  }

  /** O sonho do capitão anda com o que ele faz no mundo, não com um botão. Dentro de transação. */
  function stepCaptainDream() {
    const now = captainStory();
    if (!now.dream || now.step >= 3 || captainMeasure(now.dream) < CAPTAIN_DREAMS[now.dream].steps[now.step]) return;
    const mine = captainSheet();
    mine.step += 1;
    moodMove('morale', ABOARD.captain.morale);
    const cap = captainDisplayName();
    crewTell('sonho-capitao|' + mine.step, mine.step >= 3 ? `Alguém lembra o que ${cap} disse ao fogo, tempos atrás. Ninguém ri desta vez também, mas por outro motivo.` : `${cap} fica um tempo na proa sem dizer nada. O que falou ao fogo parece menos distante.`);
    safeLedger('TRIPULAÇÃO', 'O sonho do capitão andou: ' + CAPTAIN_DREAMS[now.dream].label.toLowerCase() + ' (' + mine.step + ' de 3).');
  }

  // ---- Fogueira ----

  /** A noite de hoje (a madrugada ainda é a noite de ontem); null quando é dia. */
  function nightNow() {
    const minute = UVP_CLOCK.getMinute();
    return dayPartOf(minute).id === 'noite' ? livingDay() - (minute < 720 ? 1 : 0) : null;
  }

  /** Quem está com vontade de falar esta noite: primeiro quem já confia o bastante para contar mais. */
  function firesideSeats() {
    const night = nightNow();
    const cl = crewLifeState();
    if (night === null || !cl || (cl.fire && cl.fire.night === night)) return [];
    const turn = (m) => npcHash32(livingSeed() + '|fogo|' + night + '|' + m.id);
    return freeMembers().sort((a, b) => Number(readyToOpen(b)) - Number(readyToOpen(a)) || turn(a) - turn(b)).slice(0, ABOARD.talk.seats);
  }

  /** Sentar ao fogo com alguém: uma conversa por noite. */
  function sitByFire(memberId) {
    const m = firesideSeats().find(x => String(x.id) === String(memberId));
    if (!m) return { ok: false, msg: 'Esta noite não há mais conversa.' };
    const blocked = playerGate('crew_fire');
    if (blocked) return blocked;
    const opens = readyToOpen(m);
    return runTx('Fogueira com ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      const T = ABOARD.talk;
      cl.fire = { night: nightNow(), nights: ((cl.fire && cl.fire.nights) || 0) + 1, ask: null };
      const s = storySheet(m);
      touchCrewRelation(captainDisplayName(), m.name, { affinity: T.affinity, tension: T.tension });
      if (!opens) return { ok: true, hours: T.hours, lines: [`${m.name} fala do serviço, do tempo e de nada. Fica até o fogo baixar, e isso já é alguma coisa.`, `${m.name} divide o que sobrou do jantar e não diz quase nada. Não é um silêncio ruim.`, `${m.name} começa a contar uma coisa, para no meio e ri. "Outro dia."`, `A conversa com ${m.name} dá voltas e não chega a lugar nenhum. Ninguém tinha pressa.`, `${m.name} mexe na brasa com um graveto. "Você também não dorme", diz, e é tudo.`], note: `${m.name} confia um pouco mais no capitão.` };
      const past = codexOr('CREW_PASTS', PASTS).find(p => p.id === s.past) || PASTS[0];
      const line = s.open === 0 ? past.parts[0] : s.open === 1 ? DREAM_LINES[s.dream].tell : past.parts[1];
      s.open += 1;
      if (s.open === 2) s.mark = growthScore(m);
      const what = ['', 'de onde veio', 'o que quer do mar', 'o que não conta a ninguém'][s.open];
      growthNews(m, 'historia', 'Contou ao capitão ' + what + '.', { open: s.open }, tx);
      return { ok: true, hours: T.hours, lines: [named(line, m)], note: `${m.name} contou ${what}${s.open === 2 ? ': ' + DREAM_KINDS[s.dream].label.toLowerCase() : ''}.` };
    });
  }

  /** O capitão resolve falar de si: a cena seguinte traz o que dizer. */
  function captainWantsToTalk(kind) {
    if (!firesideSeats().length || !['sonho', 'passado'].includes(kind)) return { ok: false, msg: 'Agora não é hora.' };
    const blocked = playerGate('crew_fire');
    if (blocked) return blocked;
    return runTx('O capitão quer falar', ['UVP_CREW_ENGINE'], () => {
      const cl = crewLifeState();
      cl.fire = { night: nightNow(), nights: ((cl.fire && cl.fire.nights) || 0) + 1, ask: kind };
      return { ok: true, hours: 0.5, lines: ['A conversa morre, e desta vez os olhos param em quem comanda.', 'Alguém pergunta, meio brincando: "E você?" O resto da roda para de mastigar.'], note: 'O bando espera a resposta do capitão.' };
    });
  }

  // ---- Convívio em toda cena e romance por etapas ----

  /** Momentos que só cabem em quem tem aquele ofício. {a} = quem tem o ofício, {b} = a outra pessoa. */
  const CLASS_LIFE = freezeDeep({
    combatente: ['{a} ensina {b} a cair. "Bater qualquer um bate", explica.', '{a} afia a lâmina de {b} sem pedir licença e devolve melhor do que estava.'],
    artilheiro: ['{a} tira o cachimbo da boca de {b} e aponta para o barril. {b} entende.', '{a} conta a {b} quantos dedos já viu alguém perder. {b} guarda as mãos no bolso.'],
    navegador: ['{a} mostra a {b} qual estrela não sai do lugar. {b} finge que já sabia.', '{a} pede a {b} que segure a ponta do mapa e esquece {b} ali por uma hora.'],
    inventor: ['{a} pede um botão emprestado a {b}. O botão vira peça e não volta.', '{a} testa uma coisa nova em {b}, que só descobre depois que era teste.'],
    carpinteiro: ['{a} conserta o banco de {b} e não diz nada. {b} senta e percebe.', '{a} dá a {b} um pedaço de lixa e um canto quieto. Era disso que {b} precisava.'],
    cozinheiro: ['{a} separa o pedaço de que {b} gosta e jura que foi sorte.', '{a} expulsa {b} da panela com a colher. É a terceira vez hoje.'],
    medico: ['{a} olha a língua de {b} contra a vontade de {b}. Está tudo bem, e isso irrita os dois.', '{a} troca um curativo de {b} e escuta mais do que pergunta.'],
    timoneiro: ['{a} deixa {b} segurar o rumo por um instante e não tira os olhos das mãos de {b}.', '{a} e {b} discutem se vem vento. Vem, e {a} não comenta.'],
    vigia: ['{a} sabe o que {b} fez ontem à noite. Não conta, só deixa claro que sabe.', '{a} aponta um ponto no horizonte, e {b} passa a tarde tentando ver.'],
    musico: ['{a} faz uma rima com o nome de {b}. O bando inteiro aprende antes do jantar.', '{a} toca baixo, só para {b} pegar no sono.'],
    especialista: ['{a} explica o próprio trabalho a {b} pela quarta vez. Desta vez {b} quase entende.', '{a} pede silêncio, e {b} respira alto de propósito.']
  });

  const MORE_LIFE = freezeDeep([
    { cat: 'Conversa', affinity: 1, tension: 0, text: ['{a} e {b} concordam sobre o tempo, o que nunca acontece.', '{a} conta uma piada comprida. {b} ri antes do fim, por pena.', '{a} pergunta a {b} se tem medo de escuro. A resposta demora.'] },
    { cat: 'Cuidado', affinity: 1, tension: -2, text: ['{a} deixa a última laranja perto de {b} e sai assobiando.', '{a} costura a manga de {b} com linha da cor errada. {b} usa assim mesmo.'] },
    { cat: 'Rivalidade', affinity: 0, tension: 4, text: ['{a} e {b} querem o mesmo canto para dormir. Ninguém dorme bem.', '{a} corrige {b} na frente de todo mundo. {b} agradece com os dentes fechados.', '{a} e {b} disputam quem carrega mais peso. As costas dos dois perdem.'] }
  ]);

  const ROMANCE = freezeDeep([
    { cat: 'Olhares', text: ['{a} olha para {b} um pouco mais do que precisava. {b} deixa a caneca cair.', '{a} esquece o que ia dizer quando {b} chega perto.'], solo: 'Olham um para o outro mais do que precisam' },
    { cat: 'Companhia', text: ['{a} guarda lugar para {b} sem ninguém pedir. O lugar é sempre o mesmo.', '{a} e {b} trocam de turno para ficar no mesmo.'], solo: 'Procuram a companhia um do outro' },
    { cat: 'Confissão', text: ['{a} diz a {b} o que o bando inteiro já sabia. {b} leva a noite para responder, e responde que sim.', '"Eu ia falar primeiro", diz {b}. {a} ri de alívio.'], solo: 'Já disseram o que sentem' },
    { cat: 'Namoro', text: ['{a} e {b} dividem o mesmo cobertor e a mesma briga boba de manhã.', '{a} anda de mãos dadas com {b} e desafia quem quiser comentar.'], solo: 'Estão juntos' },
    { cat: 'Compromisso', text: ['{a} e {b} trocam dois anéis de corda feitos à mão. Quem estava perto tirou o chapéu.', '{a} promete, {b} promete, e alguém funga alto demais lá atrás.'], solo: 'Prometeram ficar' }
  ]);

  // O capitão e alguém do bando: uma entrada por etapa. A coleção CAPTAIN_ROMANCE do códex, quando existir, entra no lugar.
  const CAPTAIN_ROMANCE = freezeDeep([
    { sign: 'Os olhos de {n} demoram em você', label: 'Sustentar o olhar de {n}',
      yes: ['{c} não desvia os olhos. {n} também não, e a conversa em volta segue sem os dois.', '{n} sorri para o chão. {c} finge que não viu, e finge mal.'],
      no: ['{c} fala do serviço de amanhã. {n} entende, faz que sim com a cabeça, e continua por perto do mesmo jeito.', '{c} trata {n} como sempre tratou. A noite segue leve, e ninguém deve nada a ninguém.'] },
    { sign: '{n} guardou um lugar ao lado', label: 'Aceitar a companhia de {n}',
      yes: ['{c} ocupa o lugar que {n} guardou. Falam pouco e demoram muito.', '{n} conta uma história que já contou. {c} pede de novo, só para ficar mais um pouco.'],
      no: ['{c} agradece e fica onde está. {n} não pergunta por quê.', 'Hoje não, diz {c}. {n} dá de ombros e deixa o lugar guardado.'] },
    { sign: '{n} quer dizer uma coisa e não acha por onde', label: 'Dizer a {n} o que sente',
      yes: ['{c} diz de uma vez, antes que a coragem acabe. {n} fica em silêncio, e depois responde que também.', '"Eu ia falar primeiro", diz {n}, quando {c} termina.'],
      no: ['{c} começa a frase e guarda o resto. {n} diz que espera.', 'Ainda não, pede {c}. {n} aperta a mão que tem perto e muda de assunto.'] },
    { sign: '{n} já não se importa que o bando veja', label: 'Assumir diante do bando o que há com {n}',
      yes: ['{c} pega a mão de {n} na frente de todo mundo. Alguém assobia, alguém manda calar.', '{n} encosta a cabeça no ombro de {c}. O bando inteiro arranja outra coisa para olhar.'],
      no: ['{c} pede que fique entre os dois por enquanto. {n} pensa e aceita.', 'Mais adiante, diz {c}. {n} solta a mão devagar, sem mágoa.'] },
    { sign: '{n} trançou dois anéis de corda', label: 'Prometer ficar com {n}',
      yes: ['{c} estende a mão, e {n} acerta o anel de corda no dedo. Nenhum dos dois faz discurso.', '{n} promete com três palavras. {c} responde com as mesmas três.'],
      no: ['{c} fecha a mão de {n} sobre os anéis e pede tempo. {n} guarda os dois no bolso.', 'Uma promessa dessas não se faz com pressa, diz {c}. {n} concorda, olhando longe.'] }
  ]);
  const CAPTAIN_ID = 'CAPTAIN';

  /** O capitão como par possível: mesma forma de um tripulante para as contas do romance. */
  function captainActor() { return { id: CAPTAIN_ID, name: captainDisplayName(), age: Number((state.captainCanon || {}).age || (state.meta || {}).captainAge) || 0 }; }
  /** Quem é este lado do par, se ainda estiver vivo e a bordo. */
  function romanceSide(id) { if (id === CAPTAIN_ID) return captainActor(); const m = crewMemberById(id); return m && m.alive !== false ? m : null; }

  function romanceKey(a, b) { return [String(a.id), String(b.id)].sort().join('|'); }
  function romanceOf(m) { const list = Object.entries((crewLifeState() || {}).romances || {}); const hit = list.find(([k, r]) => r.step > 0 && k.split('|').includes(String(m.id))); return hit ? { key: hit[0], step: hit[1].step, day: hit[1].day, partner: hit[0].split('|').find(id => id !== String(m.id)) } : null; }

  /** A etapa seguinte entre duas pessoas, se ela couber hoje. Só entre gente adulta e sem outro par. */
  function romanceStep(a, b) {
    const R = ABOARD.romance;
    const key = romanceKey(a, b);
    const ra = romanceOf(a);
    const rb = romanceOf(b);
    if (Math.min(Number(a.age) || 0, Number(b.age) || 0) < R.minAge || (ra && ra.key !== key) || (rb && rb.key !== key)) return null;
    if (npcHash32(livingSeed() + '|par|' + key) % 100 >= R.pairPct) return null;
    const now = (crewLifeState().romances || {})[key] || { step: 0, day: livingDay() };
    const need = R.steps[now.step];
    const rel = crewRelationOf(a.name, b.name);
    if (now.over || (now.wait || 0) > livingDay() || !need || rel.affinity < need.affinity || rel.tension > R.maxTension || livingDay() - now.day < Math.round(need.days * paceRule().lessonMult)) return null;
    return { key, step: now.step + 1 };
  }

  /** A etapa que cabe hoje entre o capitão e alguém: além das contas de qualquer par, a história dos dois precisa ter andado. */
  function captainRomanceStep(m) {
    const C = ABOARD.romance.captain;
    const next = romanceStep(captainActor(), m);
    if (!next) return null;
    const s = storyOf(m);
    const clash = DREAM_KINDS[s.dream].clash;
    if (s.open < C.open[next.step - 1] || (next.step >= C.clashFrom && clash !== null && clash === captainStory().dream)) return null;
    return next;
  }

  /** Quem do bando deixa ver, esta noite, que sente alguma coisa pelo capitão. Um por vez; null quase sempre. */
  function captainHeart() {
    if (nightNow() === null || crewHeldByArc() || jailView()) return null;
    const cap = captainDisplayName();
    return freeMembers().filter(m => captainRomanceStep(m)).sort((a, b) => crewRelationOf(cap, b.name).affinity - crewRelationOf(cap, a.name).affinity)[0] || null;
  }

  /** O capitão responde. O romance só anda por aqui: sem um sim do jogador, nada muda. */
  function answerHeart(choice, memberId) {
    if (choice === 'fim') return endCaptainRomance(memberId);
    const m = captainHeart();
    if (!m || String(m.id) !== String(memberId) || !['sim', 'nao'].includes(choice)) return { ok: false, msg: 'Agora não é hora.' };
    const blocked = playerGate('crew_fire');
    if (blocked) return blocked;
    const C = ABOARD.romance.captain;
    const next = captainRomanceStep(m);
    const words = codexOr('CAPTAIN_ROMANCE', CAPTAIN_ROMANCE)[next.step - 1] || CAPTAIN_ROMANCE[next.step - 1];
    const say = (list) => list.map(t => named(t, m).split('{c}').join(captainDisplayName()));
    return runTx('Resposta a ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      const day = livingDay();
      if (!cl.romances) cl.romances = {};
      if (choice === 'sim') {
        cl.romances[next.key] = { step: next.step, day };
        touchCrewRelation(captainDisplayName(), m.name, { affinity: 2, tension: -3 });
        growthNews(m, 'romance', 'Com o capitão: ' + ROMANCE[next.step - 1].cat.toLowerCase() + '.', { step: next.step }, tx);
        tx.queueEvent('CREW_ROMANCE_STEP', { pair: next.key, step: next.step, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
        return { ok: true, hours: C.hours, lines: say(words.yes), note: `${m.name} e o capitão: ${ROMANCE[next.step - 1].cat.toLowerCase()}.` };
      }
      const now = cl.romances[next.key] || { step: 0, day };
      const first = now.step === 0;
      const asks = (now.asks || 0) + (first ? 1 : 0);
      cl.romances[next.key] = Object.assign({}, now, { wait: day + (first ? C.askAgain : C.moreTime), asks }, first && asks >= C.asks ? { over: true } : {});
      return { ok: true, hours: 1, lines: say(words.no), note: first ? `${m.name} segue como amizade. Nada se perde.` : `${m.name} e o capitão ficam como estão.` };
    });
  }

  /** O jogador termina o romance, na ficha da pessoa. Dói nela e o bando percebe. */
  function endCaptainRomance(memberId) {
    const mine = romanceOf(captainActor());
    const m = crewMemberById(memberId);
    if (!mine || !m || mine.partner !== String(m.id)) return { ok: false, msg: 'Não há o que terminar.' };
    const blocked = playerGate('crew_act');
    if (blocked) return blocked;
    const C = ABOARD.romance.captain;
    return runTx('Fim do romance com ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      closeRomance(mine.key, tx);
      touchCrewRelation(captainDisplayName(), m.name, { tension: C.endTension, note: 'O romance com o capitão acabou.' });
      moodMove('morale', -C.endMorale);
      growthNews(m, 'romance', 'O romance com o capitão acabou.', { step: 0 }, tx);
      return { ok: true, hours: 1, lines: [named('{n} escuta até o fim e pede para ficar um pouco sem companhia.', m)], note: `O romance com ${m.name} acabou.` };
    });
  }

  /** Fecha um romance de vez. Dentro de transação. */
  function closeRomance(key, tx) {
    Object.assign(crewLifeState().romances[key], { step: 0, over: true, day: livingDay() });
    if (tx) tx.queueEvent('CREW_ROMANCE_STEP', { pair: key, step: 0, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
  }

  /** Convívio: em toda cena duas pessoas livres dividem um momento, e a relação delas muda. */
  function crewLifeMoment(scene, tx) {
    const free = freeMembers();
    if (free.length < 2) return null;
    const rnd = npcRng(livingSeed() + '|convivio|' + scene);
    const cl = crewLifeState();
    const last = state.crewLifeEvents[0];
    const pairs = free.flatMap((a, i) => free.slice(i + 1).map(b => [a, b]));
    const other = pairs.filter(([a, b]) => !last || last.pair !== a.name + ' e ' + b.name && last.pair !== b.name + ' e ' + a.name);
    const [x, y] = pickOne(other.length ? other : pairs, rnd);
    const [a, b] = rnd() < 0.5 ? [x, y] : [y, x];
    const rel = crewRelationOf(a.name, b.name);
    const mood = state.crewMorale ? Number(state.crewMorale.morale) || 0 : 100;
    const place = placeNow();
    const hour = Math.floor(UVP_CLOCK.getMinute() / 60);
    const said = state.crewLifeEvents.slice(0, 14).map(e => e.k).filter(Boolean);
    const heart = romanceStep(a, b);
    const own = codexOr('CREW_LIFE_BY_CLASS', null);
    const byClass = own ? own.filter(e => e.classId === memberClass(a).classId).flatMap(e => e.text) : CLASS_LIFE[memberClass(a).classId] || [];
    const list = heart ? [Object.assign({ affinity: 2, tension: -3 }, ROMANCE[heart.step - 1])]
      : CREW_LIFE_SCENES.concat(MORE_LIFE, byClass.length ? { cat: 'Ofício', affinity: 1, tension: -1, text: byClass } : []);
    const pool = list.filter(s => rel.affinity >= (s.minAffinity || 0) && mood <= (s.maxMorale || 100))
      .flatMap(s => s.text.filter(t => placeFits(t, place) && hourFits(t, hour) && !said.includes(npcHash32(t))).map(t => ({ s, t })));
    if (!pool.length) return null;
    const { s, t } = pickOne(pool, rnd);
    const text = t.split('{a}').join(a.name).split('{b}').join(b.name);
    if (heart) {
      if (!cl.romances) cl.romances = {};
      cl.romances[heart.key] = { step: heart.step, day: livingDay() };
      if (tx) tx.queueEvent('CREW_ROMANCE_STEP', { pair: heart.key, step: heart.step, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
    }
    touchCrewRelation(a.name, b.name, { affinity: s.affinity, tension: s.tension, note: text });
    state.crewLifeEvents.unshift({ day: livingDay(), scene, pair: a.name + ' e ' + b.name, cat: s.cat, text, k: npcHash32(t) });
    if (state.crewLifeEvents.length > CREW_ACT_TUNING.listKept) state.crewLifeEvents.length = CREW_ACT_TUNING.listKept;
    return s.cat;
  }

  /** O momento entre duas pessoas nesta cena, para a cena contar. Só leitura. */
  function lifeOfScene(scene) { return (state.crewLifeEvents || []).find(e => e.scene === scene) || null; }

  /** Brigou demais, acabou: o par se desfaz e o convés sente. Quem perdeu o par para a morte também fica livre. */
  function stepRomances(tx) {
    Object.entries(crewLifeState().romances || {}).forEach(([key, r]) => {
      if (!r.step || r.over) return;
      const ids = key.split('|');
      const [a, b] = ids.map(romanceSide);
      if (!a || !b) {
        closeRomance(key, tx);
        const lost = ids.includes(CAPTAIN_ID) ? crewMemberById(ids.find(id => id !== CAPTAIN_ID)) : null;
        if (lost) crewTell('luto|' + key, `O lugar de ${lost.name} fica vazio ao lado de ${captainDisplayName()}. Ninguém senta ali.`);
        return;
      }
      if (crewRelationOf(a.name, b.name).tension < ABOARD.romance.breakTension) return;
      closeRomance(key, tx);
      moodMove('morale', -2);
      crewTell('fim|' + key, `${a.name} e ${b.name} já não se sentam perto. Ninguém pergunta.`);
    });
  }

  // ---- Moral baixa: briga, deserção e motim ----

  /** O arco 1 e as horas de crise não perdem gente por mau humor: a história já cobra o bastante. */
  function crewMayBreak() { const a = arc1State(); return Boolean(a && a.status === 'concluido' && !crewHeldByArc() && !jailView()); }

  /** Quem ainda ouve o capitão até o fim: o sonho cumprido não se esquece. */
  function isBound(m) { return storyOf(m).bound; }

  /** O ânimo de cada dia: barriga, cansaço e o próprio ânimo de ontem. */
  function stepMood() {
    const R = ABOARD.mood;
    const mood = state.crewMorale;
    if (!mood || !(state.crew || []).length) return;
    const v = ensureState();
    const food = Number(state.meta.supplies) || 0;
    v.voyage.crewFatigue = clamp((Number(v.voyage.crewFatigue) || 0) - (v.voyage.active ? R.seaRest : R.portRest), 0, 100);
    mood.fatigue = v.voyage.crewFatigue;
    if (food <= R.hungerAt) { moodMove('morale', -R.hunger); moodMove('loyalty', -1); }
    // Preso come da mesma comida.
    const held = (state.prisonersList || []).filter(p => p && p.npcId).length;
    if (held) state.meta.supplies = clamp(food - held * PROVISION_RULES.held, 0, 100);
    const wants = wantsAboard();
    if (wants.includes('Sem água')) { moodMove('morale', -PROVISION_RULES.morale); moodMove('loyalty', -PROVISION_RULES.loyalty); }
    if (wants.length) arcsFreeCrew().forEach(m => { m.stamina = clamp((Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) - PROVISION_RULES.stamina, 0, 100); });
    // Ferido em alto-mar gasta remédio; sem remédio, o bando assiste.
    const ill = onOwnDeck() && livingDay() % PROVISION_RULES.dose === 0 && (state.injuries || []).some(i => i && !i.permanent && (i.target === 'Capitão' || state.crew.some(m => m.name === i.target)));
    if (ill && !useMedicine()) { moodMove('morale', -1); crewTell('sem-remedio', 'O curativo de hoje é o de ontem, virado do avesso. Acabou o remédio.'); }
    if (v.voyage.crewFatigue >= R.tiredAt) moodMove('morale', -R.tired);
    if (food >= R.fedAt && v.voyage.crewFatigue < R.tiredAt && mood.morale < R.calmTo) moodMove('morale', 1);
    // Barriga cheia e navio em paz desfazem, devagar, a birra com o capitão.
    if (mood.morale >= R.calmTo && food >= R.fedAt && livingDay() % R.easeDays === 0) state.crew.forEach(m => { if (crewRelationOf(captainDisplayName(), m.name).tension > 0) touchCrewRelation(captainDisplayName(), m.name, { tension: -1 }); });
    if (mood.morale < R.sourAt) moodMove('loyalty', -R.sour);
    else if (mood.morale >= R.warmAt && mood.loyalty < R.warmTo) moodMove('loyalty', 1);
  }

  /** Com o ânimo no chão, a dupla que menos se entende acaba no braço. */
  function stepBrawl(day, tx) {
    const B = ABOARD.brawl;
    const cl = crewLifeState();
    const low = B.below - Number(state.crewMorale.morale);
    if (low <= 0 || (cl.brawlDay && day - cl.brawlDay < B.restDays) || detRand('briga|' + day) * 100 >= low) return null;
    const free = (state.crew || []).filter(m => memberWeight(m) > 0);
    const pairs = free.flatMap((a, i) => free.slice(i + 1).map(b => ({ a, b, t: crewRelationOf(a.name, b.name).tension + npcHash32(day + a.id + b.id) % 5 }))).sort((p, q) => q.t - p.t);
    if (!pairs.length) return null;
    const { a, b } = pairs[0];
    const loser = rankIndex(growthOf(a).rank) < rankIndex(growthOf(b).rank) ? a : b;
    cl.brawlDay = day;
    touchCrewRelation(a.name, b.name, { tension: B.tension, note: 'Foram ao braço no dia ' + day + '.' });
    [a, b].forEach(m => { m.stamina = Math.max(0, (Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) - B.stamina); });
    addInjury(loser.name, 'Rosto inchado de briga', { part: 'rosto', severity: 'moderada', cause: 'CREW_BRAWL' });
    moodMove('morale', -B.morale);
    crewTell('briga|' + day, `${a.name} e ${b.name} foram ao braço por causa de um prato. Não era por causa do prato.`);
    safeLedger('TRIPULAÇÃO', a.name + ' e ' + b.name + ' brigaram entre si.');
    if (tx) tx.queueEvent('CREW_BRAWL', { a: a.id, b: b.id, loser: loser.id, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return a.name + ' e ' + b.name + ' brigaram entre si.';
  }

  /** Alguém sai do bando. how: paz, frio, desercao ou motim. A ficha e a história ficam guardadas. Dentro de transação. */
  function partWays(m, how, why, tx) {
    const cl = crewLifeState();
    const day = livingDay();
    const role = crewClassText(m);
    if (!Array.isArray(cl.left)) cl.left = [];
    cl.left = cl.left.filter(x => x.id !== m.id).concat({ id: m.id, name: m.name, role, how, why, day, code: state.islandCode || null, place: state.meta.location || '', member: JSON.parse(JSON.stringify(m)), wrote: false }).slice(-20);
    if (cl.leaving && cl.leaving.id === m.id) cl.leaving = null;
    cl.leftDay = day;
    Object.keys(cl.shifts || {}).forEach(k => { if (cl.shifts[k] === m.id) cl.shifts[k] = null; });
    const g = growthSheet(m);
    g.school = null;
    storySheet(m);
    const mate = romanceOf(m);
    if (mate && mate.partner === CAPTAIN_ID) { closeRomance(mate.key, tx); moodMove('morale', -ABOARD.romance.captain.leftMorale); crewTell('partiu|' + mate.key, `${captainDisplayName()} dorme pouco depois que ${m.name} se foi. O bando finge que não reparou.`); }
    else if (mate) { cl.romances[mate.key].step = 0; const other = crewMemberById(mate.partner); if (other) touchCrewRelation(captainDisplayName(), other.name, { tension: 10, note: 'Ficou no bando sem ' + m.name + '.' }); }
    state.crew = state.crew.filter(x => x !== m);
    const rec = findKnownNpc(m.id);
    if (rec && state.islandCode) rec.islandCode = state.islandCode;
    if (!Array.isArray(state.playerCrewHistory)) state.playerCrewHistory = [];
    const said = { paz: 'Saiu em paz', frio: 'Saiu sem se despedir', desercao: 'Fugiu do bando', motim: 'Saiu no motim' }[how];
    state.playerCrewHistory.unshift({ day, who: m.name, event: 'Saída', detail: said + (state.meta.location ? ', em ' + state.meta.location : '') + '.' });
    safeLedger('TRIPULAÇÃO', m.name + ': ' + said.toLowerCase() + '.');
    recordCauseSafe('CREW_LEFT', said + ': ' + m.name, day, [String(m.id)], ['UVP_CREW_ENGINE']);
    if (tx) tx.queueEvent('CREW_MEMBER_LEFT', { memberId: m.id, name: m.name, how, why, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
  }

  function takeFromHold(berriesPct, supplies) {
    const cash = Math.round((Number(state.meta.berries) || 0) * berriesPct);
    state.meta.berries = Math.max(0, (Number(state.meta.berries) || 0) - cash);
    state.meta.supplies = clamp((Number(state.meta.supplies) || 0) - supplies, 0, 100);
    return cash;
  }

  /** De madrugada, no porto, quem não acredita mais vai embora com o que cabe na bolsa. */
  function stepDesertion(day, tx) {
    const D = ABOARD.desert;
    const low = D.below - Number(state.crewMorale.morale);
    if (low <= 0 || ensureState().voyage.active || detRand('fuga|' + day) * 100 >= D.base + low * D.pct) return null;
    const m = freeMembers().filter(x => !isBound(x) && trustInCaptain(x) < D.trust).sort((a, b) => trustInCaptain(a) - trustInCaptain(b))[0];
    if (!m) return null;
    const cash = takeFromHold(D.purse, D.supplies);
    partWays(m, 'desercao', 'moral', tx);
    crewTell('desercao|' + m.id, `De manhã, a rede de ${m.name} está dobrada e vazia. Falta comida na despensa e um punhado de moedas.`);
    return m.name + ' fugiu do bando com ' + formatBerries(cash) + ' e parte da comida.';
  }

  /** Quem ficaria do lado de fora numa revolta. */
  function mutineers() { return (state.crew || []).filter(m => memberWeight(m) > 0 && !isBound(m) && trustInCaptain(m) < ABOARD.mutiny.trust).sort((a, b) => trustInCaptain(a) - trustInCaptain(b)); }

  /** Dias seguidos no fundo do poço viram motim, com prazo para o capitão responder. */
  function stepMutiny(day, tx) {
    const M = ABOARD.mutiny;
    const cl = crewLifeState();
    const mood = state.crewMorale;
    if (cl.mutiny) {
      cl.mutiny.ids = cl.mutiny.ids.filter(id => crewMemberById(id));
      if (!cl.mutiny.ids.length) { cl.mutiny = null; return null; }
      return day - cl.mutiny.day >= M.deadline ? loseMutiny(tx).note : null;
    }
    const bad = Number(mood.morale) < M.morale || Number(mood.loyalty) < M.loyalty;
    cl.lowDays = bad ? (Number(cl.lowDays) || 0) + 1 : 0;
    const side = mutineers();
    if (cl.lowDays < M.days || (state.crew || []).length < M.minCrew || side.length < 2 || (cl.mutinyDay && day - cl.mutinyDay < M.after)) return null;
    cl.lowDays = 0;
    cl.mutinyDay = day;
    cl.mutiny = { day, leaderId: side[0].id, ids: side.map(m => m.id) };
    crewTell('motim|' + day, `${side[0].name} para na frente do capitão com ${side.length > 2 ? 'gente atrás' : side[1].name + ' ao lado'}. Ninguém trouxe a comida. Trouxeram as facas.`);
    safeLedger('TRIPULAÇÃO', 'Motim: ' + side.map(m => m.name).join(', ') + ' contra o capitão.');
    if (tx) tx.queueEvent('CREW_MUTINY', { stage: 'comeco', ids: cl.mutiny.ids, day }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return 'Motim a bordo: ' + side.map(m => m.name).join(', ') + '.';
  }

  /** O motim que o capitão perde: levam o cofre, a comida e o respeito. */
  function loseMutiny(tx) {
    const M = ABOARD.mutiny;
    const cl = crewLifeState();
    const side = cl.mutiny.ids.map(crewMemberById).filter(Boolean);
    const cash = takeFromHold(M.loseBerries, Math.round((Number(state.meta.supplies) || 0) * M.loseSupplies));
    side.forEach(m => partWays(m, 'motim', 'motim', tx));
    cl.mutiny = null;
    addInjury('Capitão', 'Surra dos próprios homens', { part: 'costelas', severity: 'moderada', cause: 'CREW_MUTINY' });
    if (state.crewMorale) Object.assign(state.crewMorale, { morale: Math.max(30, Number(state.crewMorale.morale) || 0), loyalty: Math.max(30, Number(state.crewMorale.loyalty) || 0) });
    crewTell('motim-fim|' + livingDay(), `O cofre está aberto e quase vazio. ${side.map(m => m.name).join(', ').replace(/, ([^,]*)$/, ' e $1')} já não ${side.length > 1 ? 'estão' : 'está'} aqui, e o corpo do capitão lembra por quê.`);
    if (tx) tx.queueEvent('CREW_MUTINY', { stage: 'perdido', ids: side.map(m => m.id), day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return { ok: true, hours: 1, lines: [`É rápido e feio. Quando o capitão levanta, ${side[0].name} já está longe, com o cofre.`, `Ninguém bate para matar, e é isso que mais dói. Levam o que cabe, e vão.`], note: `Motim perdido: ${side.map(m => m.name).join(', ')} foram embora com ${formatBerries(cash)} e metade da comida.` };
  }

  /** O quanto os revoltados ainda escutam o capitão. Conta fechada, sem sorte. */
  function mutinyEar() {
    const side = crewLifeState().mutiny.ids.map(crewMemberById).filter(Boolean);
    const bonds = (state.crew || []).filter(isBound).length * ABOARD.mutiny.perBond;
    return Math.round(side.reduce((s, m) => s + trustInCaptain(m), 0) / side.length) + bonds;
  }

  function mutinyOdds() {
    const ids = crewLifeState().mutiny.ids;
    const power = (list) => list.reduce((s, m) => s + 1 + rankIndex(growthOf(m).rank), 0);
    const loyal = (state.crew || []).filter(m => memberWeight(m) > 0 && !ids.includes(m.id));
    return { mine: 2 * (1 + rankIndex(actorRankFromScores(getActorAxes('PLAYER').scores))) + power(loyal), theirs: power(ids.map(crewMemberById).filter(Boolean)) };
  }

  /** Responder ao motim: dividir o cofre, falar ou enfrentar. */
  function answerMutiny(choice) {
    const cl = crewLifeState();
    if (!cl || !cl.mutiny) return { ok: false, msg: 'Não há motim nenhum.' };
    const blocked = playerGate('crew_act');
    if (blocked) return blocked;
    return runTx('Motim: ' + choice, ['UVP_CREW_ENGINE'], (tx) => {
      const M = ABOARD.mutiny;
      const life = crewLifeState();
      const side = life.mutiny.ids.map(crewMemberById).filter(Boolean);
      const lead = crewMemberById(life.mutiny.leaderId) || side[0];
      const cap = captainDisplayName();
      const settle = (how) => { life.mutiny = null; if (tx) tx.queueEvent('CREW_MUTINY', { stage: how, ids: side.map(m => m.id), day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' }); };
      const lift = (morale, loyalty) => Object.assign(state.crewMorale, { morale: Math.max(morale, Number(state.crewMorale.morale)), loyalty: Math.max(loyalty, Number(state.crewMorale.loyalty)) });
      if (choice === 'dividir') {
        if (!(Number(state.meta.berries) >= getScaledPrice(2000))) return { ok: false, msg: 'Não há o que dividir.' };
        const cash = takeFromHold(M.share, 0);
        side.forEach(m => touchCrewRelation(cap, m.name, { tension: -15, note: 'O capitão dividiu o cofre.' }));
        lift(M.shareMorale, 35);
        settle('dividido');
        return { ok: true, hours: 1, lines: [`${cap} abre o cofre na frente de todo mundo e conta em voz alta. ${lead.name} é quem menos olha para o dinheiro.`, `Moeda por moeda, a raiva vai cabendo no bolso. ${lead.name} guarda a faca por último.`], note: `Motim desfeito: ${formatBerries(cash)} divididos com o bando.` };
      }
      if (choice === 'falar') {
        if (mutinyEar() < M.talkForce) { const lost = loseMutiny(tx); return Object.assign(lost, { lines: [`${cap} fala. ${lead.name} deixa terminar, e balança a cabeça. "Era para ter dito isso antes." O resto é rápido e feio.`] }); }
        side.forEach(m => touchCrewRelation(cap, m.name, { tension: -8, note: 'Ouviu o capitão quando ninguém mais ouvia.' }));
        lift(35, 30);
        settle('ouvido');
        return { ok: true, hours: 2, lines: [`${cap} não levanta a voz. Diz onde errou, um erro de cada vez. ${lead.name} abaixa a faca no terceiro.`, `Demora. ${lead.name} grita, chora de raiva, senta. No fim alguém vai esquentar a comida.`], note: 'Motim desfeito na conversa. O bando ainda espera a comida e o descanso.' };
      }
      if (choice !== 'enfrentar') return { ok: false, msg: 'Isso não responde a um motim.' };
      const odds = mutinyOdds();
      if (odds.mine < odds.theirs) return loseMutiny(tx);
      settle('vencido');
      side.forEach(m => partWays(m, 'motim', 'motim', tx));
      moodMove('morale', M.winMorale);
      lift(30, 35);
      return { ok: true, hours: 1, lines: [`${lead.name} cai primeiro, e a briga acaba ali. Ninguém comemora. Arrumam as trouxas em silêncio.`, `${cap} fica de pé. ${lead.name} também, mas do lado de fora. É assim que termina.`], note: `Motim vencido: ${side.map(m => m.name).join(', ')} foram embora sem nada.` };
    });
  }

  // ---- Sair do bando e voltar ----

  /** O motivo de verdade que alguém tem para ir embora hoje (null = fica). */
  function leaveReason(m) {
    const L = ABOARD.leave;
    const s = storyOf(m);
    const cap = captainStory();
    if (isBound(m) || daysAboard(m) < L.minDays) return null;
    if (s.promised !== null && livingDay() - s.promised < L.graceDays) return null;
    if (trustInCaptain(m) < L.trust) return 'confianca';
    if (cap.dream && DREAM_KINDS[s.dream].clash === cap.dream && livingDay() - cap.day >= L.dreamDays && trustInCaptain(m) < L.dreamTrust) return 'sonho';
    return null;
  }

  /** Um dia de quem pensa em ir: primeiro avisa, espera uma resposta no porto e depois vai. */
  function stepLeaving(day, tx) {
    const L = ABOARD.leave;
    const cl = crewLifeState();
    if (cl.leaving) {
      const m = crewMemberById(cl.leaving.id);
      if (!m || !leaveReason(m)) { cl.leaving = null; return null; }
      if (ensureState().voyage.active) return null;
      cl.leaving.ports += 1;
      if (cl.leaving.ports <= L.wait) return null;
      moodMove('morale', -L.coldMorale);
      partWays(m, 'frio', cl.leaving.why, tx);
      crewTell('saiu|' + m.id, `${m.name} esperou uma resposta e não ouviu nenhuma. O lugar na mesa amanhece vazio.`);
      return m.name + ' deixou o bando sem se despedir.';
    }
    if (cl.mutiny || (cl.leftDay && day - cl.leftDay < L.everyDays)) return null;
    const m = (state.crew || []).filter(x => memberWeight(x) > 0 && leaveReason(x)).sort((a, b) => trustInCaptain(a) - trustInCaptain(b))[0];
    if (!m) return null;
    const why = leaveReason(m);
    cl.leaving = { id: m.id, why, day, ports: 0 };
    crewTell('quer-sair|' + m.id, why === 'sonho' ? `${m.name} procura o capitão a sós. "O que você quer não tem lugar para o que eu quero. No próximo porto a gente conversa."` : `${m.name} já arrumou a trouxa e não esconde. "No próximo porto a gente conversa", diz, sem olhar para o capitão.`);
    return m.name + ' pensa em deixar o bando.';
  }

  /** O que o capitão responde a quem quer ir: pedir que fique, despedir-se bem ou virar as costas. */
  function answerLeaving(choice) {
    const cl = crewLifeState();
    const m = cl && cl.leaving ? crewMemberById(cl.leaving.id) : null;
    if (!m) return { ok: false, msg: 'Ninguém está de saída.' };
    const blocked = playerGate('crew_act');
    if (blocked) return blocked;
    if (ensureState().voyage.active && choice !== 'pedir') return { ok: false, msg: 'Ninguém desce no meio do mar.' };
    return runTx('Despedida de ' + m.name, ['UVP_CREW_ENGINE'], (tx) => {
      const L = ABOARD.leave;
      const life = crewLifeState();
      const why = life.leaving.why;
      const cap = captainDisplayName();
      if (choice === 'pedir') {
        const s = storySheet(m);
        // Fica quem o capitão conhece de verdade; e uma vez só, com uma promessa que tem prazo.
        const stays = s.promised === null && (why === 'sonho' ? trustInCaptain(m) >= ABOARD.mutiny.talkForce : s.open >= 1);
        if (!stays) return { ok: true, hours: 1, lines: [`${m.name} ouve até o fim. "Se fosse só hoje, eu ficava."`, `"Você nem sabe de onde eu vim", diz ${m.name}. Não é raiva, é só verdade.`], note: `${m.name} não mudou de ideia.` };
        s.promised = livingDay();
        life.leaving = null;
        touchCrewRelation(cap, m.name, { tension: -L.calmed, note: 'O capitão pediu que ' + m.name + ' ficasse, e prometeu ouvir.' });
        return { ok: true, hours: 1, lines: [`${m.name} desfaz a trouxa devagar, para dar tempo de o capitão mudar de ideia também.`, `"Então eu fico", diz ${m.name}. "Mas eu vou lembrar do que você disse."`], note: `${m.name} fica por enquanto. Espera do capitão mais do que palavra: ajudar no que quer, ou deixar de dar motivo.` };
      }
      if (choice === 'despedida') {
        const cash = takeFromHold(L.share, L.supplies);
        moodMove('morale', -L.morale);
        touchCrewRelation(cap, m.name, { affinity: 5, tension: -L.calmed, note: 'Foram embora como amigos.' });
        partWays(m, 'paz', why, tx);
        return { ok: true, hours: 3, lines: codexOr('CREW_FAREWELLS', ['{n} abraça um por um e deixa o capitão por último. "Se passar por aqui, bate na porta."', '{n} desce com a trouxa no ombro, para no meio da prancha e volta só para apertar a mão de quem faltou.', 'O bando inteiro acompanha {n} até o fim do cais. Na volta, ninguém ocupa o lugar vazio.']).map(x => named(x, m)), note: `${m.name} deixou o bando em paz, com ${formatBerries(cash)} e comida para a estrada.` };
      }
      if (choice !== 'frio') return { ok: false, msg: 'Isso não é resposta.' };
      moodMove('morale', -L.coldMorale);
      partWays(m, 'frio', why, tx);
      return { ok: true, hours: 0.5, lines: [`${cap} não se vira. ${m.name} espera um pouco, e depois não espera mais.`, `${m.name} desce pela prancha, e o bando finge arrumar corda.`], note: `${m.name} foi embora. O bando viu como foi.` };
    });
  }

  /** Quem saiu em paz e já aceitaria voltar. here = só quem está nesta ilha. */
  function wouldReturn(here) {
    const B = ABOARD.comeBack;
    const cl = crewLifeState();
    return ((cl && cl.left) || []).filter(x => {
      const rec = findKnownNpc(x.id);
      const at = (rec && rec.islandCode) || x.code;
      if (x.how !== 'paz' || npcIsDead(x.id) || livingDay() - x.day < (x.why === 'sonho' ? B.dreamDays : B.days)) return false;
      if (x.why !== 'sonho' && Number(state.crewMorale && state.crewMorale.morale) < B.morale) return false;
      return !here || (at === state.islandCode && !ensureState().voyage.active);
    });
  }

  /** Chamar de volta alguém que saiu em paz. */
  function callBack(memberId) {
    const x = wouldReturn(true).find(e => String(e.id) === String(memberId));
    if (!x) return { ok: false, msg: 'Essa pessoa não está aqui.' };
    const blocked = playerGate('recruit_member');
    if (blocked) return blocked;
    const c = memberClass(x.member);
    const fit = canJoin(c.classId, c.subclass);
    if (!fit.ok) return { ok: false, msg: fit.reason, blockedByRule: fit.code };
    const max = Number((state.captainCanon && state.captainCanon.maxCrewIncludingCaptain) || 12) - 1;
    if ((state.crew || []).length >= max) return { ok: false, msg: 'Tripulação completa (12 contando o capitão).' };
    return runTx('Volta de ' + x.name, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      const m = Object.assign({}, x.member, { stamina: 100, lastActivity: '', restedThisScene: false, joinedDay: livingDay(), captured: false });
      cl.left = cl.left.filter(e => e.id !== x.id);
      state.crew.push(m);
      // O sonho que não cabia no do capitão ganhou um prazo novo, não um esquecimento.
      storySheet(m).promised = livingDay();
      touchCrewRelation(captainDisplayName(), m.name, { affinity: 4, tension: ABOARD.comeBack.tension, note: 'Voltou ao bando.' });
      moodMove('morale', ABOARD.leave.morale);
      growthNews(m, 'volta', 'Voltou ao bando.', {}, tx);
      if (tx) tx.queueEvent('CREW_MEMBER_RETURNED', { memberId: m.id, name: m.name, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
      return { ok: true, hours: 2, lines: [`${m.name} abre a porta, vê quem é e deixa aberta. "Me dá um minuto para achar as botas."`, `"Demoraram", diz ${m.name}, já com a trouxa pronta atrás da porta.`], note: `${m.name} voltou ao bando.` };
    });
  }

  /** Uma carta chega quando quem saiu já pensa em voltar. */
  function stepLetters() {
    const cl = crewLifeState();
    const x = wouldReturn(false).find(e => !e.wrote);
    if (!x) return;
    cl.left.find(e => e.id === x.id).wrote = true;
    const rec = findKnownNpc(x.id);
    const isl = atlasIsland((rec && rec.islandCode) || x.code);
    crewTell('carta|' + x.id, `Chega uma carta de ${x.name}${isl ? ', de ' + isl.name : ''}. Fala do tempo, do vizinho e, na última linha, pergunta se ainda tem lugar na mesa.`);
  }

  // ---- Escala a bordo e ofícios fora da luta ----

  const SHIFT_POSTS = freezeDeep({
    vigia: { label: 'Vigia', fits: ['vigia', 'artilheiro', 'navegador'], hint: 'Quem enxerga longe avisa antes.' },
    cozinha: { label: 'Cozinha', fits: ['cozinheiro', 'medico'], hint: 'Comida mal guardada estraga.' },
    leme: { label: 'Leme', fits: ['timoneiro', 'navegador'], hint: 'Mão errada no leme perde o rumo.' }
  });

  function fitsPost(m, post) {
    const c = memberClass(m);
    const sub = c.subclass ? findCrewClass(c.subclass) : null;
    return SHIFT_POSTS[post].fits.includes(c.classId) || Boolean(sub && SHIFT_POSTS[post].fits.includes(sub.id));
  }

  /** A escala de hoje. ok: o posto está em boas mãos; vazio não ajuda nem atrapalha. Só leitura. */
  function shiftsNow() {
    const set = (crewLifeState() || {}).shifts || {};
    const count = {};
    Object.values(set).filter(Boolean).forEach(id => { count[id] = (count[id] || 0) + 1; });
    return Object.keys(SHIFT_POSTS).map(id => {
      const m = set[id] ? crewMemberById(set[id]) : null;
      const away = Boolean(m) && !memberWeight(m);
      const why = !m ? '' : away ? 'não está em condições' : count[m.id] > 1 ? 'está em dois postos' : !fitsPost(m, id) ? 'não é do ofício' : '';
      return { id, label: SHIFT_POSTS[id].label, hint: SHIFT_POSTS[id].hint, memberId: m ? m.id : null, name: m ? m.name : '', ok: Boolean(m) && !why, why };
    });
  }

  /** O capitão põe alguém num posto (memberId vazio tira). */
  function assignShift(post, memberId) {
    if (!SHIFT_POSTS[post]) return { ok: false, msg: 'Esse posto não existe.' };
    const m = memberId ? crewMemberById(memberId) : null;
    if (memberId && !m) return { ok: false, msg: 'Tripulante não encontrado.' };
    const blocked = playerGate('crew_shift');
    if (blocked) return blocked;
    return runTx('Escala: ' + post, ['UVP_CREW_ENGINE'], (tx) => {
      const cl = crewLifeState();
      cl.shifts = Object.assign({ vigia: null, cozinha: null, leme: null }, cl.shifts, { [post]: m ? m.id : null });
      if (tx) tx.queueEvent('CREW_SHIFT_SET', { post, memberId: m ? m.id : null, day: livingDay() }, { sourceEngine: 'UVP_CREW_ENGINE' });
      const now = shiftsNow().find(x => x.id === post);
      return { ok: true, note: !m ? now.label + ': ninguém escalado.' : `${now.label}: ${m.name}${now.why ? ', que ' + now.why : ''}.` };
    });
  }

  /** O dia da escala no mar: mão certa ajuda um pouco, mão errada cobra. */
  function stepShifts(day) {
    const R = ABOARD.shift;
    const v = ensureState();
    const vg = v.voyage.active;
    if (!vg || vg.passage) return [];
    const notes = [];
    shiftsNow().filter(p => p.memberId).forEach(p => {
      const m = crewMemberById(p.memberId);
      const roll = detRand('escala|' + p.id + '|' + day) * 100;
      m.stamina = Math.max(0, (Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) - R.stamina);
      if (!p.ok && roll < R.troublePct) {
        if (p.id === 'vigia') { applyWear('rigging', R.wear); crewTell('escala|vigia', `${m.name} estava na gávea e viu a pedra tarde. O pano pagou por isso.`); notes.push('Vigia errada: ' + R.wear + '% das velas.'); }
        if (p.id === 'cozinha') { state.meta.supplies = clamp((Number(state.meta.supplies) || 0) - R.spoil, 0, 100); crewTell('escala|cozinha', `${m.name} guardou o peixe perto do fogão. Metade foi para o mar, e o cheiro ficou.`); notes.push('Cozinha errada: ' + R.spoil + '% dos mantimentos estragaram.'); }
        if (p.id === 'leme' && (Number(vg.driftDays) || 0) < NAV_RULES.driftMaxDays) { vg.driftDays = (Number(vg.driftDays) || 0) + 1; vg.daysRemaining += 1; crewTell('escala|leme', `${m.name} jurou que era por ali. Não era, e o navio passa um dia desfazendo o caminho.`); notes.push('Leme errado: um dia a mais de viagem.'); }
      } else if (p.ok && roll < R.luckPct) {
        if (p.id === 'vigia') { state.meta.supplies = clamp((Number(state.meta.supplies) || 0) + R.find, 0, 100); crewTell('escala|vigia', `${m.name} grita da gávea: barris boiando. Dois ainda estavam cheios.`); notes.push('Vigia certa: +' + R.find + '% de mantimentos.'); }
        if (p.id === 'cozinha') { v.voyage.crewFatigue = clamp(v.voyage.crewFatigue - R.rest, 0, 100); crewTell('escala|cozinha', `O jantar de ${m.name} fez até quem estava de turno pedir para repetir.`); }
        if (p.id === 'leme' && vg.daysRemaining > 1) { vg.daysRemaining = Number((vg.daysRemaining - R.halfDay).toFixed(2)); crewTell('escala|leme', `${m.name} sente a corrente antes de todo mundo e deixa o navio ir com ela.`); notes.push('Leme certo: meio dia a menos.'); }
      }
    });
    return notes;
  }

  /** O que cozinheiro, médico e carpinteiro fazem num dia comum, além do que já rendem em viagem e na luta. */
  function stepCrafts(day, tx) {
    const C = ABOARD.craft;
    const notes = [];
    const has = crewHas;
    const mood = state.crewMorale;
    if (day % C.everyDays === 0) {
      if (mood && has('cozinheiro') && Number(state.meta.supplies) >= C.cookSupplies && mood.morale < C.cookTo) moodMove('morale', 1);
      if (has('carpinteiro') && hasOwnShip()) patchShip();
    }
    const tired = Number(ensureState().voyage.crewFatigue) >= C.sickAt;
    if (tired && !has('medico') && detRand('febre|' + day) * 100 < C.sickPct) {
      const m = (state.crew || []).filter(x => memberWeight(x) > 0)[npcHash32('febre' + day) % Math.max(1, (state.crew || []).filter(x => memberWeight(x) > 0).length)];
      if (m) {
        addInjury(m.name, 'Febre de cansaço', { part: 'corpo', severity: 'moderada', cause: 'CREW_FEVER' });
        crewTell('febre|' + m.id, `${m.name} treme debaixo de dois cobertores. Ninguém aqui sabe se é grave, e esse é o problema.`);
        notes.push(m.name + ' caiu de febre. Sem médico, demora.');
      }
    }
    return notes;
  }

  /** Alguém de pé a bordo, o capitão inclusive, tem este ofício? */
  function crewHas(id) { return (state.crew || []).concat(captainMember() || []).some(m => m && memberWeight(m) > 0 && (memberClass(m).classId === id || (findCrewClass(memberClass(m).subclass) || {}).id === id)); }

  /** O carpinteiro remenda a parte pior: em terra, até ficar inteira; no mar, com o que tem, só até dar para chegar. Dentro de transação. */
  function patchShip() {
    const P = SEA_FIGHT_RULES.patch;
    const w = ensureState().craft.wear;
    const sea = Boolean(ensureState().voyage.active);
    if (sea && !onOwnDeck()) return;
    const part = ['hull', 'rigging', 'weapons'].sort((a, b) => w[a] - w[b])[0];
    const top = sea ? P.seaTo : 100;
    if (w[part] < top) w[part] = Math.min(top, Number(w[part]) + (sea ? P.sea : P.port));
  }

  /** Um dia da vida a bordo. Dentro da transação do relógio. */
  function stepAboard(day, tx) {
    if (!(state.crew || []).length) { stepLetters(); return []; }
    state.crew.forEach(m => { if (m && m.alive !== false) storySheet(m); });
    stepMood();
    stepRomances(tx);
    stepCaptainDream();
    const notes = stepShifts(day).concat(stepCrafts(day, tx));
    if (crewMayBreak()) notes.push(stepBrawl(day, tx), stepDesertion(day, tx), stepMutiny(day, tx), stepLeaving(day, tx));
    stepLetters();
    return notes.filter(Boolean);
  }

  /** As escolhas da vida a bordo para esta cena. first = vem na frente, porque some ou não tem volta. */
  function aboardOffers() {
    const cl = crewLifeState();
    const cap = captainDisplayName();
    const out = [];
    const add = (key, id, act, extra, o) => out.push(Object.assign({ key, id, engineAction: Object.assign({ type: 'crew_act', act }, extra) }, o));
    if (!cl) return out;
    if (cl.mutiny) {
      const lead = crewMemberById(cl.mutiny.leaderId) || crewMemberById(cl.mutiny.ids[0]);
      const odds = mutinyOdds();
      const base = { first: true, rest: 1, rumo: 'Motim' };
      if (Number(state.meta.berries) >= getScaledPrice(2000)) add('motim', 'motim-dividir', 'motim', { choice: 'dividir' }, Object.assign({ label: 'Abrir o cofre e dividir com todos', prioridade: 'Acabar com isso hoje', risco: 'Eles podem se acostumar', preco: 'Metade do cofre', outcome: `${cap} manda trazer o cofre.` }, base));
      add('motim', 'motim-falar', 'motim', { choice: 'falar' }, Object.assign({ label: `Pousar a arma e falar com ${lead.name}`, prioridade: 'Ouvir o que devia ter ouvido antes', risco: mutinyEar() >= ABOARD.mutiny.talkForce ? 'Ainda há quem escute' : 'Ninguém ali quer mais conversa', preco: 'O orgulho', outcome: `${cap} pousa a arma no chão.` }, base));
      add('motim', 'motim-enfrentar', 'motim', { choice: 'enfrentar' }, Object.assign({ label: `Enfrentar ${lead.name} e quem estiver junto`, prioridade: 'Quem manda aqui', risco: odds.mine >= odds.theirs ? 'Ficar sem essa gente' : 'Eles são mais fortes hoje', preco: 'Gente do próprio bando', outcome: `${cap} não recua.` }, base));
      return out;
    }
    const going = cl.leaving ? crewMemberById(cl.leaving.id) : null;
    if (going) {
      const sea = Boolean(ensureState().voyage.active);
      const base = { first: true, rest: 1, rumo: 'Alguém quer ir embora' };
      if (storyOf(going).promised === null) add('saida', 'saida-pedir', 'saida', { choice: 'pedir' }, Object.assign({ label: `Pedir a ${going.name} que fique`, prioridade: 'Não perder quem já é do bando', risco: 'Prometer e ter de cumprir', preco: 'Uma promessa', outcome: `${cap} vai atrás de ${going.name}.` }, base));
      if (!sea) add('saida', 'saida-paz', 'saida', { choice: 'despedida' }, Object.assign({ label: `Despedir-se de ${going.name} como se deve`, prioridade: 'Deixar a porta aberta', risco: 'O bando fica menor', preco: 'Um pouco do cofre e da despensa', outcome: `${cap} leva ${going.name} até o fim do cais.` }, base));
      if (!sea) add('saida', 'saida-frio', 'saida', { choice: 'frio' }, Object.assign({ label: `Deixar ${going.name} ir sem dizer nada`, prioridade: 'Seguir viagem', risco: 'O bando inteiro vai ver', preco: 'A volta dessa pessoa', outcome: `${cap} continua o que estava fazendo.` }, base));
    }
    const mine = captainStory();
    const seats = firesideSeats();
    const night = nightNow();
    const ask = cl.fire && night !== null && cl.fire.night === night ? cl.fire.ask : null;
    const place = ensureState().voyage.active ? 'no convés' : 'ao pé do fogo';
    if (ask === 'sonho' && !mine.dream) Object.keys(CAPTAIN_DREAMS).forEach(id => add('capitao', 'sonho-' + id, 'capitao', { choice: 'sonho', dream: id }, { first: true, rest: 1, label: `Dizer: ${CAPTAIN_DREAMS[id].say}`, rumo: 'O que você quer do mar', prioridade: CAPTAIN_DREAMS[id].label, risco: 'Quem quer o contrário também escuta', preco: 'Dito, não se desdiz', outcome: `${cap} olha para o fogo e responde.` }));
    else if (ask === 'passado' && !mine.past) CAPTAIN_PASTS.forEach(p => add('capitao', 'passado-' + p.id, 'capitao', { choice: 'passado', dream: p.id }, { first: true, rest: 1, label: p.label, rumo: 'De onde você veio', prioridade: 'Deixar que conheçam você', risco: 'Alguém pode lembrar disso depois', preco: 'Um pouco de silêncio', outcome: `${cap} começa a contar.` }));
    else if (seats.length) {
      seats.forEach((m, i) => add('fogueira', 'fogo-' + i, 'fogueira', { memberId: m.id }, { rest: 3, label: `Sentar com ${m.name} ${place}`, rumo: 'Conversa de noite', prioridade: readyToOpen(m) ? 'Parece que quer contar alguma coisa' : 'Conhecer quem anda com você', risco: 'Ouvir o que não esperava', preco: 'Parte do sono', outcome: `${cap} senta ao lado de ${m.name}.` }));
      const nights = (cl.fire && cl.fire.nights) || 0;
      const talk = nights >= ABOARD.talk.askAfter ? (!mine.past ? 'passado' : !mine.dream ? 'sonho' : null) : null;
      if (talk) add('fogueira', 'fogo-capitao', 'falar', { choice: talk }, { rest: 3, label: talk === 'sonho' ? `Falar ${place} do que você quer deste mar` : `Falar ${place} de onde você veio`, rumo: 'Conversa de noite', prioridade: 'O bando nunca ouviu', risco: 'Dito, fica dito', preco: 'Parte do sono', outcome: `${cap} espera a conversa baixar.` });
    }
    const heart = captainHeart();
    if (heart) {
      const step = captainRomanceStep(heart).step;
      const w = codexOr('CAPTAIN_ROMANCE', CAPTAIN_ROMANCE)[step - 1] || CAPTAIN_ROMANCE[step - 1];
      const base = { rest: 8, signTitle: 'De noite', sign: named(w.sign, heart) + '.', rumo: 'Você e ' + heart.name, prioridade: named(w.sign, heart) };
      add('romance', 'romance-sim', 'romance', { choice: 'sim', memberId: heart.id }, Object.assign({ label: named(w.label, heart), risco: 'Um dia pode doer', preco: 'Um pedaço da noite', outcome: `${cap} chega mais perto de ${heart.name}.` }, base));
      add('romance', 'romance-nao', 'romance', { choice: 'nao', memberId: heart.id }, Object.assign({ label: step === 1 ? `Deixar claro a ${heart.name} que é só amizade` : `Pedir mais tempo a ${heart.name}`, risco: step === 1 ? 'Nenhum: a amizade fica' : 'Nenhum: quem gosta espera', preco: 'Uma conversa sincera', outcome: `${cap} responde a ${heart.name} com cuidado.` }, base));
    }
    const dreamer = dreamers()[0];
    if (dreamer) {
      const s = storyOf(dreamer);
      const k = DREAM_KINDS[s.dream];
      add('sonho', 'sonho', 'sonho', { memberId: dreamer.id }, { rest: 4, label: named(k.help, dreamer), rumo: 'O sonho de alguém do bando', prioridade: k.label, risco: k.risk, preco: k.price, outcome: `${cap} chama ${dreamer.name}: hoje é dia disso.` });
    }
    const back = wouldReturn(true)[0];
    if (back) add('volta', 'volta', 'volta', { memberId: back.id }, { rest: 4, label: `Bater na porta de ${back.name}`, rumo: 'Gente que já foi do bando', prioridade: 'Tem um lugar vazio na mesa', risco: 'Ouvir um não', preco: 'Uma visita', outcome: `${cap} acha a casa de ${back.name}.` });
    return out;
  }

  /** O que a tela mostra da história de alguém. Só o que já foi contado. */
  function storyView(memberId) {
    const m = crewMemberById(memberId);
    if (!m) return null;
    const s = storyOf(m);
    const past = codexOr('CREW_PASTS', PASTS).find(p => p.id === s.past) || PASTS[0];
    const love = romanceOf(m);
    const mate = love ? (love.partner === CAPTAIN_ID ? { name: 'você' } : crewMemberById(love.partner)) : null;
    return { open: s.open, past: s.open > 0 ? named(past.parts[0], m) : '', secret: s.open > 2 ? named(past.parts[1], m) : '',
      dream: s.open > 1 ? { label: DREAM_KINDS[s.dream].label, helped: s.helped, steps: ABOARD.dream.steps, missing: dreamMissing(m), clash: DREAM_KINDS[s.dream].clash !== null && DREAM_KINDS[s.dream].clash === captainStory().dream } : null,
      love: mate ? { name: mate.name, text: ROMANCE[love.step - 1].solo, captain: love.partner === CAPTAIN_ID } : null };
  }

  /** Vida a bordo para a tela: escala, ânimo, sonho do capitão e quem já saiu. */
  function aboardView() {
    const cl = crewLifeState() || {};
    const cap = captainStory();
    const past = CAPTAIN_PASTS.find(p => p.id === cap.past);
    const love = romanceOf(captainActor());
    const mate = love ? crewMemberById(love.partner) : null;
    return { shifts: shiftsNow(), mood: Object.assign({}, state.crewMorale), mutiny: Boolean(cl.mutiny),
      leaving: cl.leaving && crewMemberById(cl.leaving.id) ? crewMemberById(cl.leaving.id).name : '',
      captain: { past: past ? past.text.split('{n}').join(captainDisplayName()) : '', dream: cap.dream ? { label: CAPTAIN_DREAMS[cap.dream].label, step: cap.step, now: captainMeasure(cap.dream), next: CAPTAIN_DREAMS[cap.dream].steps[cap.step] || null, unit: CAPTAIN_DREAMS[cap.dream].unit } : null, love: mate ? { name: mate.name, text: ROMANCE[love.step - 1].solo } : null },
      left: (cl.left || []).slice().reverse().map(x => ({ name: x.name, role: x.role, how: x.how, day: x.day, place: x.place })) };
  }

  // ---- O dia do bando ----

  /** Um dia de quem está a bordo: aula, prova de trabalho e o mar, que não perdoa quem comeu a fruta. */
  function stepCrewDay(day, tx) {
    const cl = crewLifeState();
    if (!cl) return [];
    const notes = [];
    const v = ensureState();
    const inPort = !v.voyage.active;
    const storm = !inPort && weatherFrontAt(hereRegion(), day, livingSeed()).kind === 'tempestade';
    (state.crew || []).forEach(m => {
      if (!m || m.alive === false) return;
      const g = growthSheet(m);
      if (atSchool(m) && !m.captured) stepSchool(m, g, tx);
      if (storm && g.fruit && memberWeight(m) > 0 && detRand('borda|' + m.id + '|' + day) * 100 < CREW_GROWTH.fruit.overboardPct) {
        addInjury(m.name, 'Quase se afogou', { part: 'peito', severity: 'moderada', cause: 'FRUIT_OVERBOARD' });
        m.stamina = Math.min(Number(m.stamina) || 0, 20);
        notes.push(m.name + ' caiu no mar e voltou a bordo quase sem ar.');
        crewTell('borda|' + m.id, `Uma onda leva ${m.name} da borda. Quem come daquela fruta afunda feito âncora, e é preciso pular atrás.`);
        safeLedger('TRIPULAÇÃO', m.name + ' caiu na água na tempestade. A fruta afunda quem a comeu.');
      }
      mirrorGrowth(m, g);
    });
    Object.values(cl.trials || {}).forEach(t => { if (t.kind === 'trabalho' && inPort && t.code === state.islandCode) t.days += 1; });
    return notes.concat(stepAboard(day, tx), stepPort(day, tx), stepChief(day, tx), stepRivals(day, tx));
  }

  // ---- O que o bando põe na cena ----

  /** Convites do bando para esta cena. A cena escolhe quais mostra; nada aqui muda estado. */
  function sceneOffers() {
    const out = aboardOffers();
    if (out.some(o => o.key === 'motim' || o.key === 'capitao')) return out;
    const cap = captainDisplayName();
    const f = (crewLifeState() || {}).foundFruit;
    if (f) {
      fruitTakers().slice(0, 2).forEach((m, i) => out.push({ key: 'fruta', id: 'fruta-' + i, label: `Oferecer a fruta a ${m.name}`, rumo: 'Uma escolha sem volta', prioridade: `${f.name}: ninguém sabe o que ela faz até comer`, risco: 'Quem come nunca mais nada, e pode dizer não', preco: 'O mar, para sempre', outcome: `${cap} põe a fruta na frente de ${m.name} e não diz mais nada.`, engineAction: { type: 'crew_act', act: 'fruta', choice: 'oferecer', memberId: m.id } }));
      if (state.currentIsland && state.currentIsland.blackMarket && !ensureState().voyage.active) out.push({ key: 'fruta', id: 'fruta-venda', label: 'Vender a fruta a quem não pergunta nada', rumo: 'Dinheiro', prioridade: 'Um cofre cheio', risco: 'Quem vende uma dessas vira assunto de caçador', preco: 'O nome do bando na boca errada', outcome: `${cap} procura a porta que só abre para esse tipo de mercadoria.`, engineAction: { type: 'crew_act', act: 'fruta', choice: 'vender' } });
      out.push({ key: 'fruta', id: 'fruta-mar', label: 'Jogar a fruta no mar', rumo: 'Uma escolha sem volta', prioridade: 'Ninguém a bordo paga esse preço', risco: 'Não aparece outra tão cedo', preco: 'O que ela podia ter sido', outcome: `${cap} vai até a beira da água com a fruta na mão.`, engineAction: { type: 'crew_act', act: 'fruta', choice: 'mar' } });
      return out;
    }
    const school = schoolHere();
    const pupil = school ? schoolPupil(school) : null;
    if (pupil) out.push({ key: 'escola', rest: 5, id: 'escola', label: `Pedir a quem ensina ${school.label} que aceite ${pupil.name}`, rumo: 'Aprender', prioridade: 'Um caminho novo para alguém do bando', risco: 'O mestre pode dizer não', preco: 'Semanas nesta ilha, com uma pessoa a menos no serviço', outcome: `${cap} leva ${pupil.name} até a porta de quem ensina.`, engineAction: { type: 'crew_act', act: 'escola', memberId: pupil.id } });
    const pair = lessonPair();
    if (pair) out.push({ key: 'aula', rest: 5, id: 'aula', label: `Pedir a ${pair.lesson.teacher.name} que treine ${pair.pupil.name}`, rumo: 'Treino a bordo', prioridade: 'Quem sabe mais puxa quem sabe menos', risco: 'Cansa os dois, e o resultado demora', preco: 'Um pedaço do dia', outcome: `${cap} chama os dois para um canto e explica a ideia.`, engineAction: { type: 'crew_act', act: 'aula', memberId: pair.pupil.id } });
    return out;
  }

  /** Uma ação do bando pedida na cena. Devolve as frases possíveis (`lines`) e a nota; quem escolhe a frase é o narrador. */
  function crewAct(ea) {
    if (ea.act === 'aula') return askLesson(ea.memberId);
    if (ea.act === 'fruta') return decideFruit(ea.choice, ea.memberId);
    if (ea.act === 'escola') return askSchool(ea.memberId);
    if (ea.act === 'fogueira') return sitByFire(ea.memberId);
    if (ea.act === 'romance') return answerHeart(ea.choice, ea.memberId);
    if (ea.act === 'falar') return captainWantsToTalk(ea.choice);
    if (ea.act === 'capitao') return captainSpeaks(ea.choice, ea.dream);
    if (ea.act === 'sonho') return helpDream(ea.memberId);
    if (ea.act === 'motim') return answerMutiny(ea.choice);
    if (ea.act === 'saida') return answerLeaving(ea.choice);
    if (ea.act === 'volta') return callBack(ea.memberId);
    return { ok: false, msg: 'O bando não sabe fazer isso.' };
  }

  /** A ficha de crescimento pronta para a tela. Só leitura. */
  function growthView(memberId) {
    const m = crewMemberById(memberId);
    if (!m) return null;
    const g = growthOf(m);
    const need = CREW_GROWTH.rankNeed[g.rank] || null;
    const line = (id, path) => {
      const st = stageForXp(g.mastery[id]);
      const next = powerData().stages[st.stage] || null;
      return { id, name: growthSystemName(g, id), path: path ? powerPathById(path).name : '', stage: st.stage, stageName: powerStageName(id, st.stage), xp: Math.floor(g.mastery[id]), from: st.xp, next: next ? next.xp : null, wall: growthWall(g, id) };
    };
    return {
      rank: g.rank, rankXp: Math.floor(g.rankXp), rankNeed: need, rankWall: Boolean(need && g.rankXp >= need && !g.rankFeat),
      systems: growthSystems(g).map(id => line(id, id === g.affinityId ? g.path : g.second && id === g.second.systemId ? g.second.path : null)),
      fruit: g.fruit ? Object.assign({}, g.fruit) : null,
      haki: Object.keys(HAKI_KINDS).filter(k => g.haki[k].day).map(k => ({ id: k, label: HAKI_KINDS[k].label, effect: HAKI_KINDS[k].effect })),
      school: g.school ? Object.assign({ label: getSystem(g.school.systemId).label, here: atSchool(m) }, g.school) : null,
      teacher: freeMembers().includes(m) ? (teacherFor(m) || { teacher: { name: '' } }).teacher.name : ''
    };
  }

  window.UVP_CREW_ENGINE = Object.freeze({
    version: '1.3.0',
    listClasses: () => crewClassData().classes.map(c => ({ id: c.id, label: c.label, duty: c.duty, subclasses: c.subclasses.slice(), affinities: c.affinities.slice(), effects: Object.assign({}, c.effects), captainOnly: Boolean(c.captainOnly) })),
    findClass: findCrewClass,
    classifyRole,
    memberClass,
    crewClassText,
    isCrewMember,
    getCrewModifiers,
    crewRoster,
    canJoin,
    openClassSlots,
    recruitCandidate,
    setMemberClass,
    openSlots: openClassSlotsFor,
    candidatesHere,
    describeForNarration,
    stepDay: stepCrewDay,
    sceneOffers,
    news: crewNews,
    act: crewAct,
    growthOf: growthView,
    storyOf: storyView,
    aboard: aboardView,
    assignShift,
    lifeOfScene,
    trialOf,
    runFreeWill,
    actsOfScene,
    trainingOf,
    memberWeight
  });

  // --------
  // EQUIPAMENTO DO CAPITÃO (UVP_EQUIPMENT_ENGINE) — Pacote I
  // --------
  // Cada peça é uma instância de um item do catálogo (ITEMS_CATALOG, módulo 02) com rank,
  // durabilidade e origem. Peças equipadas somam passos de letra nos eixos do capitão pela mesma
  // regra dos sistemas de poder; desgaste, estágio de domínio e afinidade mudam o quanto rendem.
  // Toda escrita passa por runTx; as leituras (efeito, loja) são puras e deterministas.

  function gearTuning() {
    return (typeof ITEM_TUNING !== 'undefined') ? ITEM_TUNING : null;
  }

  function emptyGearState() {
    return { items: {}, equipped: { arma: null, defesa: null, acessorio: null }, nextSeq: 1, log: [] };
  }

  function ensureGear() {
    const v = ensureState();
    if (!v) return null;
    if (!v.gear || typeof v.gear !== 'object') v.gear = emptyGearState();
    const g = v.gear;
    if (!g.items || typeof g.items !== 'object') g.items = {};
    if (!g.equipped || typeof g.equipped !== 'object') g.equipped = { arma: null, defesa: null, acessorio: null };
    ['arma', 'defesa', 'acessorio'].forEach(s => { if (!(s in g.equipped)) g.equipped[s] = null; });
    if (!Number.isFinite(Number(g.nextSeq)) || g.nextSeq < 1) g.nextSeq = 1;
    if (!Array.isArray(g.log)) g.log = [];
    return g;
  }

  function catalogItem(itemId) {
    const base = (typeof findCatalogItem === 'function') ? findCatalogItem(String(itemId || '')) : null;
    if (base) return base;
    return window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.findCodexItem(itemId) : null;
  }

  function gearLog(g, text) {
    const v = ensureState();
    g.log.unshift({ day: v ? v.worldSim.day : 1, text });
    if (g.log.length > 30) g.log.length = 30;
  }

  /** Linha no registro da peça (procedência): as mais novas primeiro. */
  function gearRegister(inst, text) {
    if (!Array.isArray(inst.registro)) inst.registro = [];
    inst.registro.unshift({ day: livingDay(), text });
    if (inst.registro.length > PROVENANCE_RULES.registryKept) inst.registro.length = PROVENANCE_RULES.registryKept;
  }

  /** Primeira peça do baú cuja origem ninguém provou ainda (consumível não conta). Só leitura. */
  function unknownPiece() {
    const v = ensureState();
    return Object.values((v && v.gear && v.gear.items) || {}).find(inst => {
      const item = catalogItem(inst.itemId);
      return item && item.slot !== 'consumivel' && !itemProvenance(item, inst).confirmed;
    }) || null;
  }

  /** Alguém do bando prova de onde a peça veio: a ficha deixa de ser boato e o mercador para de descontar. */
  function confirmProvenance(instId, who) {
    const inst = ensureGear().items[instId];
    const item = catalogItem(inst.itemId);
    inst.provado = { day: livingDay(), who };
    gearRegister(inst, who + ' leu as marcas e confirmou a origem.');
    return item;
  }

  /** O capitão está com uma peça procurada à mostra (equipada)? */
  function huntedPieceInView() {
    const v = ensureState();
    const g = v && v.gear;
    if (!g || !g.equipped) return null;
    return Object.values(g.equipped).map(id => (id ? g.items[id] : null)).find(inst => inst && itemHunter(catalogItem(inst.itemId))) || null;
  }

  /** Nome de quem perdeu a peça, nunca o código. */
  function gearLoserName(id) {
    const ent = findKnownNpc(id) || getEntityReadOnly(id);
    return (ent && (ent.name || ent.title)) || 'um derrotado';
  }

  /** Estágio de domínio que vale para o item: o do sistema dele, se o capitão o usa; senão o mais alto. */
  function playerStageForItem(item) {
    const ps = ensurePowerSheet();
    if (!ps) return 1;
    const ids = activeSystemIds(ps);
    if (!ids.length) return 1;
    if (item && item.system && ids.includes(item.system)) return stageForXp(ps.mastery[item.system]).stage;
    return ids.reduce((best, id) => Math.max(best, stageForXp(ps.mastery[id]).stage), 1);
  }

  /** O sistema do item é a afinidade (ou a fruta) do capitão? */
  function itemMatchesAffinity(item) {
    const ps = ensurePowerSheet();
    return Boolean(ps && item && item.system && activeSystemIds(ps).includes(item.system));
  }

  /**
   * Quanto uma peça rende agora, já com afinidade, desgaste e estágio:
   * arma → power (dano físico somado), defesa → armor, acessório → steps no eixo.
   * @param {object} inst instância guardada em gear.items
   * @returns {{power:number, armor:number, steps:number, axis:string, condition:string, overStage:boolean, affinity:boolean, item:object|null}}
   */
  function instanceEffect(inst) {
    const t = gearTuning();
    const item = inst ? catalogItem(inst.itemId) : null;
    const none = (condition) => ({ power: 0, armor: 0, steps: 0, axis: item ? item.axis : 'PD', condition, overStage: false, affinity: false, item });
    if (!t || !item || item.slot === 'consumivel') return none('sem efeito');
    const affinity = itemMatchesAffinity(item);
    const overStage = playerStageForItem(item) < item.minStage;
    const max = Math.max(1, Number(inst.maxDurability) || item.maxDurability || 1);
    const dur = Math.max(0, Number(inst.durability) || 0);
    if (dur <= 0) return Object.assign(none('quebrado'), { overStage, affinity });
    let mult = 1;
    let condition = 'inteiro';
    if (dur / max < t.wornAt) { mult *= 0.5; condition = 'gasto'; }
    if (overStage) mult *= t.overStage.stepMult;
    const affMult = affinity ? 1 + t.affinityBonusPct : 1;
    const fame = inst.title && item.slot === 'arma' ? weaponFame(inst).power : 0;
    return {
      power: Math.round(((item.power || 0) * affMult + fame) * mult),
      armor: Math.round((item.armor || 0) * affMult * mult),
      steps: Math.floor(((item.steps || 0) + (affinity && item.steps ? t.affinityBonusSteps : 0)) * mult),
      axis: item.axis,
      condition,
      overStage,
      affinity,
      item
    };
  }

  /**
   * O que as peças equipadas dão ao capitão agora (entra em getActorAxes e em resolveTurn).
   * @returns {{steps:{PD:number,HT:number,EI:number,RV:number,IP:number}, weaponPower:number, armor:number, overStage:boolean, pieces:object[]}}
   */
  function getGearBoost() {
    const steps = { PD: 0, HT: 0, EI: 0, RV: 0, IP: 0 };
    const out = { steps, weaponPower: 0, armor: 0, overStage: false, pieces: [] };
    const v = ensureState();
    const g = v && v.gear;
    if (!g || !g.equipped) return out;
    ['arma', 'defesa', 'acessorio'].forEach(slot => {
      const inst = g.equipped[slot] ? g.items[g.equipped[slot]] : null;
      if (!inst) return;
      const eff = instanceEffect(inst);
      if (eff.axis in steps) steps[eff.axis] += eff.steps;
      out.weaponPower += eff.power;
      out.armor += eff.armor;
      if (eff.overStage) out.overStage = true;
      out.pieces.push({ slot, instId: inst.instId, itemId: inst.itemId, name: eff.item ? pieceName(inst, eff.item) : inst.itemId, rank: inst.rank, axis: eff.axis, power: eff.power, armor: eff.armor, steps: eff.steps, condition: eff.condition, overStage: eff.overStage, affinity: eff.affinity, durability: inst.durability, maxDurability: inst.maxDurability });
    });
    return out;
  }

  /**
   * Regras especiais ativas pelo que o capitão carrega ou equipa agora (Petricita, Gelo Verdadeiro,
   * armas Darkin, Vazio, Kairouseki, etc.). Carregar Petricita silencia a fruta mesmo sem equipar.
   */
  function bearerSpecialEffects() {
    if (!window.UVP_LORE_MOTOR) return null;
    const ps = ensurePowerSheet();
    return window.UVP_LORE_MOTOR.evaluateBearerRules(bearerItems(), { stage: captainTopStage(), hasFruit: Boolean(ps && ps.fruit) });
  }

  /** As peças do capitão que têm regra especial valendo agora. */
  function bearerItems() {
    const v = ensureState();
    const g = v && v.gear;
    const carried = [];
    if (g && g.items) {
      const equippedIds = new Set(Object.values(g.equipped || {}).filter(Boolean));
      const crewHeld = Object.values(crewGearMap(g)).flatMap(x => Object.values(x));
      Object.values(g.items).forEach(inst => {
        // O que está com alguém do bando pesa nessa pessoa, e não no capitão.
        if (!inst || !inst.itemId || crewHeld.includes(inst.instId)) return;
        const item = catalogItem(inst.itemId);
        if (!item || !Array.isArray(item.specialRules) || !item.specialRules.length) return;
        // Petricita, Kairouseki e Vazio agem só de carregar; armas/materiais de uso agem quando equipados.
        const passive = item.specialRules.filter(r => r === 'petricita' || r === 'kairouseki' || r === 'vazio' || r === 'nevoa_negra');
        if (equippedIds.has(inst.instId)) carried.push(item);
        else if (passive.length) carried.push({ specialRules: passive });
      });
    }
    return carried;
  }

  /** Fração do dano físico que passa pela armadura (armorK / (armorK + armadura)). */
  function armorDamageMult(armor) {
    const t = gearTuning();
    const a = Math.max(0, Number(armor) || 0);
    return t ? t.armorK / (t.armorK + a) : 1;
  }

  /**
   * Coloca uma peça do catálogo no baú do capitão.
   * @param {string} itemId id do catálogo (IT-xxxx)
   * @param {{source?:string}} [opts]
   */
  function acquireItem(itemId, opts) {
    const item = catalogItem(itemId);
    if (!item) return { ok: false, msg: 'Item fora do catálogo: ' + itemId };
    if (item.kind === 'Manopla') return { ok: false, blockedByLock: true, msg: 'A Manopla 1/1 só vem pela forja da Manopla (UVP_CRAFT_ENGINE).' };
    const o = opts || {};
    return runTx('Item obtido (' + item.name + ')', ['UVP_EQUIPMENT_ENGINE'], (tx) => {
      const g = ensureGear();
      const v = ensureState();
      const instId = 'GEAR-' + String(g.nextSeq).padStart(4, '0');
      g.nextSeq += 1;
      g.items[instId] = {
        instId,
        itemId: item.id,
        rank: item.tier,
        durability: item.maxDurability,
        maxDurability: item.maxDurability,
        acquiredDay: v.worldSim.day,
        source: String(o.source || 'achado'),
        origem: { day: v.worldSim.day, code: state.islandCode && !v.voyage.active ? state.islandCode : null },
        registro: []
      };
      gearRegister(g.items[instId], provenanceFromSource(o.source).text);
      gearLog(g, item.name + ' (' + item.tier + ') entrou no baú: ' + String(o.source || 'achado') + '.');
      if (tx) tx.queueEvent('GEAR_ACQUIRED', { instId, itemId: item.id, rank: item.tier, source: String(o.source || 'achado') }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      return { ok: true, instId, itemId: item.id, name: item.name, rank: item.tier };
    });
  }

  /** Quem do bando pode usar peça: vivo, livre e ainda no bando. */
  function gearMember(memberId) {
    const m = crewMemberById(memberId);
    return m && m.alive !== false && !m.captured && !npcIsDead(m.id) ? m : null;
  }

  /** O que cada tripulante tem equipado (só quem ainda está no bando; o resto volta a ser peça livre do baú). */
  function crewGearMap(g) {
    const out = {};
    Object.entries((g && g.crewEquipped) || {}).forEach(([id, slots]) => {
      if (!gearMember(id) || !slots) return;
      const mine = {};
      ['arma', 'defesa', 'acessorio'].forEach(sl => { if (slots[sl] && g.items[slots[sl]]) mine[sl] = slots[sl]; });
      if (Object.keys(mine).length) out[id] = mine;
    });
    return out;
  }

  /** Quem está com a peça agora: 'capitao', o id do tripulante, ou null (no baú). */
  function gearHolder(g, instId) {
    if (!g || !instId) return null;
    if (Object.values(g.equipped || {}).includes(instId)) return 'capitao';
    const map = crewGearMap(g);
    return Object.keys(map).find(id => Object.values(map[id]).includes(instId)) || null;
  }

  /** Tira a peça de quem estiver com ela (capitão ou tripulante). Só dentro de transação. */
  function releaseGear(g, instId) {
    Object.keys(g.equipped || {}).forEach(sl => { if (g.equipped[sl] === instId) g.equipped[sl] = null; });
    Object.values(g.crewEquipped || {}).forEach(slots => { if (slots) Object.keys(slots).forEach(sl => { if (slots[sl] === instId) slots[sl] = null; }); });
  }

  /**
   * Equipa uma peça do baú no slot dela. Sem `memberId`, no capitão; com ele, no tripulante (a tripulação
   * usa o mesmo baú). A peça sai de quem estava com ela, e a que estava no slot volta para o baú.
   */
  function equipItem(instId, memberId) {
    const g0 = ensureGear();
    const inst = g0 && g0.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return { ok: false, msg: 'Peça não está no baú.' };
    if (item.slot === 'consumivel') return { ok: false, msg: 'Consumível não se equipa: use-o.' };
    const toCrew = memberId && memberId !== 'capitao';
    const m = toCrew ? gearMember(memberId) : null;
    if (toCrew && !m) return { ok: false, msg: 'Essa pessoa não está no bando para usar a peça.' };
    const blocked = playerGate('equip_item');
    if (blocked) return blocked;
    return runTx('Equipar ' + item.name, ['UVP_EQUIPMENT_ENGINE'], (tx) => {
      const g = ensureGear();
      releaseGear(g, instId);
      let previous;
      if (m) {
        if (!g.crewEquipped || typeof g.crewEquipped !== 'object') g.crewEquipped = {};
        const slots = g.crewEquipped[m.id] || (g.crewEquipped[m.id] = { arma: null, defesa: null, acessorio: null });
        previous = slots[item.slot] || null;
        slots[item.slot] = instId;
        gearLog(g, item.name + ' com ' + m.name + ' (' + item.slot + ').');
      } else {
        previous = g.equipped[item.slot];
        g.equipped[item.slot] = instId;
        gearLog(g, item.name + ' equipado (' + item.slot + ').');
      }
      if (tx) tx.queueEvent('GEAR_EQUIPPED', { instId, itemId: item.id, slot: item.slot, previous, memberId: m ? m.id : null }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      return { ok: true, slot: item.slot, instId, previous, memberId: m ? m.id : null };
    });
  }

  /** Tira a peça de um slot (ela continua no baú). Sem `memberId`, do capitão. */
  function unequipSlot(slot, memberId) {
    const g0 = ensureGear();
    if (!g0 || !(slot in g0.equipped)) return { ok: false, msg: 'Slot inválido.' };
    const toCrew = memberId && memberId !== 'capitao';
    const current = toCrew ? ((crewGearMap(g0)[memberId] || {})[slot] || null) : g0.equipped[slot];
    if (!current) return { ok: false, msg: 'Nada equipado em ' + slot + '.' };
    const blocked = playerGate('unequip_item');
    if (blocked) return blocked;
    return runTx('Desequipar ' + slot, ['UVP_EQUIPMENT_ENGINE'], (tx) => {
      const g = ensureGear();
      if (toCrew) g.crewEquipped[memberId][slot] = null;
      else g.equipped[slot] = null;
      if (tx) tx.queueEvent('GEAR_UNEQUIPPED', { instId: current, slot, memberId: toCrew ? memberId : null }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      return { ok: true, slot, instId: current, memberId: toCrew ? memberId : null };
    });
  }

  /**
   * O que as peças de um tripulante dão na luta: arma aumenta o golpe, defesa segura golpe feio,
   * acessório ajuda um pouco no golpe. Peça gasta rende metade; quebrada não rende.
   * @returns {{strikeMult: number, armor: number, pieces: Array<{slot: string, instId: string, name: string, condition: string}>}}
   */
  function memberGear(memberId) {
    const g = ensureGear();
    const slots = crewGearMap(g)[memberId] || {};
    const t = gearTuning();
    let power = 0, armor = 0, steps = 0;
    const pieces = [];
    Object.entries(slots).forEach(([slot, instId]) => {
      const inst = g.items[instId];
      const item = inst ? catalogItem(inst.itemId) : null;
      if (!item) return;
      const max = Math.max(1, Number(inst.maxDurability) || item.maxDurability || 1);
      const dur = Math.max(0, Number(inst.durability) || 0);
      const mult = dur <= 0 ? 0 : t && dur / max < t.wornAt ? 0.5 : 1;
      power += (item.power || 0) * mult;
      armor += (item.armor || 0) * mult;
      steps += Math.floor((item.steps || 0) * mult);
      pieces.push({ slot, instId, itemId: inst.itemId, name: pieceName(inst, item), condition: mult === 0 ? 'quebrado' : mult < 1 ? 'gasto' : 'inteiro' });
    });
    const strikeMult = 1 + 0.8 * power / (power + 20) + Math.min(0.15, 0.05 * steps);
    return { strikeMult: Math.round(strikeMult * 100) / 100, armor: Math.round(armor), pieces };
  }

  /**
   * Usa um consumível: vida volta ao capitão; energia volta à ficha de poder
   * (sem ficha, vira fôlego). A peça sai do baú.
   */
  function useConsumable(instId) {
    const g0 = ensureGear();
    const inst = g0 && g0.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return { ok: false, msg: 'Peça não está no baú.' };
    if (item.slot !== 'consumivel') return { ok: false, msg: item.name + ' não é consumível.' };
    const blocked = playerGate('use_consumable');
    if (blocked) return blocked;
    return runTx('Usar ' + item.name, ['UVP_EQUIPMENT_ENGINE', 'UVP_COMBAT_RESOLVER', 'UVP_POWER_ENGINE'], (tx) => {
      const g = ensureGear();
      const v = ensureState();
      let restored = 0;
      let target = item.restores;
      if (item.restores === 'energy' && ensurePowerSheet()) {
        regenEnergy(item.amount);
        restored = item.amount;
      } else if (item.restores === 'energy') {
        const before = v.combat.playerStamina;
        v.combat.playerStamina = clamp(before + item.amount, 0, 100);
        restored = v.combat.playerStamina - before;
        target = 'stamina';
      } else {
        getActorVitals('PLAYER');
        const vit = v.combat.actorVitals.PLAYER;
        const before = vit.hp;
        vit.hp = clamp(before + item.amount, 0, vit.maxHp);
        if (vit.hp > 0 && vit.status === 'derrotado') vit.status = 'ativo';
        restored = vit.hp - before;
      }
      delete g.items[instId];
      gearLog(g, item.name + ' usado.');
      if (tx) tx.queueEvent('GEAR_CONSUMED', { instId, itemId: item.id, restores: target, restored }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      return { ok: true, restores: target, restored };
    });
  }

  /** Desgasta a peça equipada num slot (chamado de dentro do turno de combate). */
  function wearSlot(slot, amount) {
    const v = ensureState();
    const g = v && v.gear;
    if (!g || !g.equipped || !g.equipped[slot] || !g.items[g.equipped[slot]]) return null;
    return runTx('Desgaste de equipamento (' + slot + ')', ['UVP_EQUIPMENT_ENGINE'], () => {
      const inst = g.items[g.equipped[slot]];
      const before = inst.durability;
      inst.durability = Math.max(0, before - Math.max(1, Math.round(Number(amount) || 1)));
      // Aviso em três degraus, cada um uma vez: gasta, por um fio e quebrada.
      const now = gearWearLabel(inst.durability, inst.maxDurability);
      const warn = now !== gearWearLabel(before, inst.maxDurability) ? now : '';
      if (before > 0 && inst.durability === 0) {
        const item = catalogItem(inst.itemId);
        gearLog(g, pieceName(inst, item) + ' quebrou em combate.');
        if (inst.title) crewTell('quebrou|' + inst.instId, `A ${inst.title} partiu. ${captainDisplayName()} guarda os pedaços num pano, e ninguém faz piada.`);
        gearRegister(inst, 'Quebrou em combate.');
      }
      return { ok: true, instId: inst.instId, name: pieceName(inst, catalogItem(inst.itemId)), slot, warn, durability: inst.durability, maxDurability: inst.maxDurability };
    }, { persist: false });
  }

  function currentLocId() {
    const v = ensureState();
    return v ? String(v.voyage.currentLocId || 'LOC-001').toUpperCase() : 'LOC-001';
  }

  /** Ficha do lugar: a do banco colossal (ilha de marco) ou, para as outras ilhas, a do atlas. */
  function locationEntry(locId) {
    const db = getDb();
    const key = String(locId || '').toUpperCase();
    const lore = (db && Array.isArray(db.locations)) ? db.locations.find(l => String(l.id).toUpperCase() === key) || null : null;
    if (lore) return lore;
    const isl = atlasIsland(key);
    return isl ? { id: isl.locId || isl.code, name: isl.name, sea: isl.sea, region: isl.region, tradition: isl.culture } : null;
  }

  /** Faixa de rank de um local (LOC-xxx) pela região dele (REGION_DIFFICULTY, módulo 01). */
  function locationRankRange(locId) {
    const loc = locationEntry(locId);
    if (typeof REGION_DIFFICULTY === 'undefined') return { region: 'Mar do Leste', min: 'E', max: 'C' };
    const region = (loc && REGION_DIFFICULTY.regions[loc.region]) ? loc.region : regionOfPlace(loc || 'Mar do Leste');
    const r = REGION_DIFFICULTY.regions[region];
    return { region, min: r.min, max: r.max };
  }

  function locationSystem(locId) {
    const loc = locationEntry(locId);
    if (!loc || typeof traditionOf !== 'function') return null;
    const t = traditionOf(loc.tradition);
    return t ? t.systemId : null;
  }

  function localPriceMult(locId) {
    const econ = window.UVP_ECON_ENGINE ? window.UVP_ECON_ENGINE.getIslandEconomy(locId) : null;
    return econ ? econ.effectiveMult : 1;
  }

  /**
   * Estoque da loja de um porto: shopSize peças dentro da faixa da região, metade da tradição local.
   * Troca a cada shopRestockDays; mesmo dia e mesmo porto dão sempre a mesma loja.
   * @param {string} [locId]
   * @returns {{locId:string, region:string, restockDay:number, items:object[]}}
   */
  function shopStock(locId) {
    const t = gearTuning();
    const key = String(locId || currentLocId()).toUpperCase();
    const v = ensureState();
    const day = v ? v.worldSim.day : 1;
    const range = locationRankRange(key);
    const restockDay = Math.floor((day - 1) / t.shopRestockDays) * t.shopRestockDays + 1;
    const lo = rankIndex(range.min), hi = rankIndex(range.max);
    const pool = ensureItemsCatalog().filter(i => {
      const r = rankIndex(i.tier);
      return r >= lo && r <= hi && t.shopMethods.includes(i.method) && i.kind !== 'Manopla';
    });
    const sys = locationSystem(key);
    const local = pool.filter(i => i.system === sys);
    const picked = [];
    const take = (list, salt) => {
      const rest = list.filter(i => !picked.includes(i));
      if (!rest.length) return;
      picked.push(rest[Math.floor(detHash('loja|' + key + '|' + restockDay + '|' + salt) * rest.length)]);
    };
    const codexPicks = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.pickCodexShopItems(key, range.region, range, restockDay, Math.min(2, Math.floor(t.shopSize / 2)), sys) : [];
    const baseSlots = Math.max(1, t.shopSize - codexPicks.length);
    for (let n = 0; n < baseSlots && picked.length < pool.length; n++) take(n % 2 === 0 && local.length ? local : pool, n);
    codexPicks.forEach(ci => { if (picked.length < t.shopSize && !picked.some(x => x.id === ci.id)) picked.push(ci); });
    const mult = localPriceMult(key);
    return {
      locId: key,
      region: range.region,
      restockDay,
      items: picked.map(i => ({ itemId: i.id, name: i.name, rank: i.tier, slot: i.slot, axis: i.axis, kind: i.kind, system: i.system, culture: i.culture || '', rarity: i.rarity || '', price: Math.round(i.price * mult) }))
    };
  }

  /** Compra uma peça da loja do porto onde o navio está. */
  function buyItem(itemId) {
    const blocked = playerGate('buy_item');
    if (blocked) return blocked;
    const loc = currentLocId();
    const offer = shopStock(loc).items.find(i => i.itemId === itemId);
    if (!offer) return { ok: false, msg: 'Essa peça não está à venda neste porto.' };
    return runTx('Compra de ' + offer.name, ['UVP_EQUIPMENT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      if ((state.meta.berries || 0) < offer.price) return { ok: false, msg: 'Saldo insuficiente (' + offer.price.toLocaleString('pt-BR') + ' B$).' };
      state.meta.berries -= offer.price;
      const locEntry = locationEntry(loc);
      const got = acquireItem(itemId, { source: 'compra em ' + (locEntry ? locEntry.name : loc) });
      if (!got || !got.ok) return got || { ok: false, msg: 'Compra recusada.' };
      safeLedger('LOJA', 'Compra: ' + offer.name + ' (' + offer.rank + ') por ' + offer.price.toLocaleString('pt-BR') + ' B$ em ' + loc + '.');
      if (tx) tx.queueEvent('GEAR_BOUGHT', { itemId, instId: got.instId, price: offer.price, locId: loc }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, instId: got.instId, price: offer.price };
    });
  }

  /** Valor de venda: sellRatio do preço, pela durabilidade que sobra, no preço do porto. */
  function sellValue(instId, locId) {
    const t = gearTuning();
    const g = ensureGear();
    const inst = g && g.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return 0;
    const ratio = item.slot === 'consumivel' ? 1 : Math.max(0, inst.durability) / Math.max(1, inst.maxDurability);
    const proven = item.slot === 'consumivel' || itemProvenance(item, inst).confirmed ? 1 : PROVENANCE_RULES.unprovenSellMult;
    return Math.round(item.price * t.sellRatio * ratio * proven * localPriceMult(locId || currentLocId()));
  }

  /** Vende uma peça do baú no porto atual (se estiver equipada, sai do slot). */
  function sellItem(instId) {
    const blocked = playerGate('sell_item');
    if (blocked) return blocked;
    const g0 = ensureGear();
    const inst = g0 && g0.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return { ok: false, msg: 'Peça não está no baú.' };
    if (item.curated && item.owner && !/^Sem dono/.test(item.owner)) return { ok: false, msg: item.name + ' tem dono no mundo: vendê-la chamaria atenção demais.' };
    const loc = currentLocId();
    const value = sellValue(instId, loc);
    return runTx('Venda de ' + item.name, ['UVP_EQUIPMENT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const g = ensureGear();
      releaseGear(g, instId);
      delete g.items[instId];
      state.meta.berries = (state.meta.berries || 0) + value;
      gearLog(g, item.name + ' vendido por ' + value.toLocaleString('pt-BR') + ' B$.');
      safeLedger('LOJA', 'Venda: ' + item.name + ' por ' + value.toLocaleString('pt-BR') + ' B$ em ' + loc + '.');
      if (tx) tx.queueEvent('GEAR_SOLD', { instId, itemId: item.id, value, locId: loc }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, value };
    });
  }

  /** Custo do reparo: preço × repairCostRatio × fração gasta × preço do porto × ofício do bando. */
  function repairCost(instId) {
    const t = gearTuning();
    const g = ensureGear();
    const inst = g && g.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item || item.slot === 'consumivel') return 0;
    const missing = 1 - Math.max(0, inst.durability) / Math.max(1, inst.maxDurability);
    if (missing <= 0) return 0;
    const cm = (window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function') ? window.UVP_CREW_ENGINE.getCrewModifiers() : null;
    return Math.max(t.minRepairCost, Math.round(item.price * t.repairCostRatio * missing * localPriceMult(currentLocId()) * (cm ? cm.repairCostMult : 1) * (inst.title && !(inst.durability > 0) ? NAMED_WEAPON.brokenCost : 1)));
  }

  /** Repara uma peça até a durabilidade máxima, pagando no porto atual. */
  function repairItem(instId) {
    const blocked = playerGate('repair_item');
    if (blocked) return blocked;
    const g0 = ensureGear();
    const inst = g0 && g0.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return { ok: false, msg: 'Peça não está no baú.' };
    if (item.slot === 'consumivel') return { ok: false, msg: 'Consumível não se repara.' };
    if (inst.durability >= inst.maxDurability) return { ok: false, msg: item.name + ' já está inteiro.' };
    const cost = repairCost(instId);
    return runTx('Reparo de ' + item.name, ['UVP_EQUIPMENT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      if ((state.meta.berries || 0) < cost) return { ok: false, msg: 'Saldo insuficiente para o reparo (' + cost.toLocaleString('pt-BR') + ' B$).' };
      const g = ensureGear();
      state.meta.berries -= cost;
      // Arma com nome refeita dos pedaços volta com menos história.
      if (inst.title && !(g.items[instId].durability > 0)) g.items[instId].fame = Math.floor(g.items[instId].fame * (1 - NAMED_WEAPON.fameLoss));
      g.items[instId].durability = g.items[instId].maxDurability;
      gearRegister(g.items[instId], 'Reparada no porto' + (state.islandCode && islandByCode(state.islandCode) ? ' de ' + islandByCode(state.islandCode).name : '') + '.');
      gearLog(g, item.name + ' reparado por ' + cost.toLocaleString('pt-BR') + ' B$.');
      safeLedger('FORJA', 'Reparo de ' + item.name + ' (' + cost.toLocaleString('pt-BR') + ' B$).');
      if (tx) tx.queueEvent('GEAR_REPAIRED', { instId, itemId: item.id, cost }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, cost };
    });
  }

  /** Próximo grau de feitura de uma peça de base (curadas e consumíveis não sobem). */
  function nextGradeItem(item) {
    if (!item || !item.baseId || item.slot === 'consumivel' || typeof ITEM_GRADES === 'undefined') return null;
    const idx = ITEM_GRADES.findIndex(gr => gr.id === item.grade);
    const next = ITEM_GRADES[idx + 1];
    if (!next) return null;
    return catalogItem('IT-' + item.baseId.slice(3) + '-' + next.id.slice(0, 3).toUpperCase());
  }

  /**
   * Plano de forja: o que a peça vira, quanto custa e por que não dá (aço do porto, teto da região).
   * @returns {{ok:boolean, msg?:string, next?:object, cost?:number}}
   */
  function forgePlan(instId) {
    const t = gearTuning();
    const g = ensureGear();
    const inst = g && g.items[instId];
    const item = inst ? catalogItem(inst.itemId) : null;
    if (!inst || !item) return { ok: false, msg: 'Peça não está no baú.' };
    const next = nextGradeItem(item);
    if (!next) return { ok: false, msg: item.curated ? item.name + ' é peça única: a forja não mexe nela.' : item.name + ' já está no grau mais alto.' };
    const loc = currentLocId();
    const range = locationRankRange(loc);
    if (rankIndex(next.tier) > rankIndex(range.max)) return { ok: false, msg: 'Nenhuma forja de ' + range.region + ' trabalha peça de rank ' + next.tier + '.' };
    const econ = window.UVP_ECON_ENGINE ? window.UVP_ECON_ENGINE.getIslandEconomy(loc) : null;
    const steel = econ ? Number(econ.stocks.steel || 0) : 0;
    if (steel < t.forge.minSteelStock) return { ok: false, msg: 'O porto está sem aço para a forja (estoque ' + steel + ').' };
    const cost = Math.max(t.minRepairCost, Math.round((next.price - item.price) * t.forge.costRatio * (econ ? econ.effectiveMult : 1)));
    return { ok: true, next, cost, steelUse: t.forge.steelUse, locId: loc };
  }

  /** Forja a peça no grau seguinte: gasta berries e aço do porto, mantém a proporção de durabilidade. */
  function forgeUpgrade(instId) {
    const blocked = playerGate('forge_upgrade');
    if (blocked) return blocked;
    const plan = forgePlan(instId);
    if (!plan.ok) return plan;
    return runTx('Forja de ' + plan.next.name, ['UVP_EQUIPMENT_ENGINE', 'UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE'], (tx) => {
      if ((state.meta.berries || 0) < plan.cost) return { ok: false, msg: 'Saldo insuficiente para a forja (' + plan.cost.toLocaleString('pt-BR') + ' B$).' };
      const v = ensureState();
      const g = ensureGear();
      const inst = g.items[instId];
      const ratio = Math.max(0, inst.durability) / Math.max(1, inst.maxDurability);
      state.meta.berries -= plan.cost;
      const port = islandEconRecord(plan.locId, true);
      port.stocks.steel = Math.max(0, port.stocks.steel - plan.steelUse);
      const from = inst.itemId;
      inst.itemId = plan.next.id;
      inst.rank = plan.next.tier;
      inst.maxDurability = plan.next.maxDurability;
      inst.durability = Math.max(1, Math.round(plan.next.maxDurability * ratio));
      gearRegister(inst, 'Forjada de novo: agora é ' + plan.next.name + '.');
      gearLog(g, 'Forjado: ' + plan.next.name + ' (' + plan.next.tier + ').');
      safeLedger('FORJA', 'Forja: ' + plan.next.name + ' (' + plan.next.tier + ') por ' + plan.cost.toLocaleString('pt-BR') + ' B$ em ' + plan.locId + '.');
      recordCauseSafe('GEAR_FORGED', 'Forja de ' + plan.next.name + ' em ' + plan.locId, v.worldSim.day, [plan.locId, plan.next.id], ['UVP_EQUIPMENT_ENGINE', 'UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('GEAR_FORGED', { instId, from, to: plan.next.id, rank: plan.next.tier, cost: plan.cost, locId: plan.locId }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, itemId: plan.next.id, rank: plan.next.tier, cost: plan.cost };
    });
  }

  /**
   * Escolhe (sem gravar) o item que um derrotado deixa cair: chance dropChancePct, rank até
   * ranksBelowDefender abaixo do defensor e dentro da faixa da região onde o navio está.
   * @returns {object|null} item do catálogo
   */
  function lootPick(defenderId, defenderRank, salt) {
    const t = gearTuning();
    const roll = detHash('saque|' + defenderId + '|' + salt);
    if (roll * 100 >= t.loot.dropChancePct) return null;
    // Quem lutava com uma peça rara deixa essa, e não outra.
    const f = ensureState().combat.fight;
    if (f && f.kit && f.foeId === String(defenderId).toUpperCase()) return catalogItem(f.kit);
    const range = locationRankRange(currentLocId());
    const cap = Math.min(rankIndex(range.max), Math.max(0, rankIndex(defenderRank || 'E') - t.loot.ranksBelowDefender));
    const minIdx = Math.min(cap, rankIndex(range.min));
    let n = 0;
    const rank = rollRank(() => detHash('saque-rank|' + defenderId + '|' + salt + '|' + (n++)), RANK_TIERS[cap], RANK_TIERS[minIdx]);
    const basePool = ensureItemsCatalog().filter(i => !i.curated && i.tier === rank);
    const codexPool = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.codexItemsPool({ rank, excludeCurated: true }) : [];
    const pool = basePool.concat(codexPool);
    if (!pool.length) return null;
    return pool[Math.floor(detHash('saque-item|' + defenderId + '|' + salt) * pool.length)];
  }

  /** Alguém leva uma peça equipada (a arma famosa vai primeiro). Ela fica com essa pessoa até o capitão vencê-la. */
  function stealGear(foeId, roll, tx, how) {
    const g = ensureGear();
    const worn = Object.keys(g.equipped).filter(s => g.items[g.equipped[s]]).sort();
    if (!worn.length) return null;
    const arm = g.items[g.equipped.arma];
    const slot = arm && arm.title && weaponFame(arm).power ? 'arma' : worn[Math.floor(roll * worn.length)];
    const inst = g.items[g.equipped[slot]];
    const item = catalogItem(inst.itemId);
    const key = String(foeId || '').toUpperCase();
    const name = pieceName(inst, item);
    gearRegister(inst, 'Levada por ' + gearLoserName(foeId) + (how ? ' ' + how : ' depois de uma derrota') + '.');
    if (!g.stolen || typeof g.stolen !== 'object') g.stolen = {};
    g.stolen[key] = (g.stolen[key] || []).concat([inst]);
    delete g.items[inst.instId];
    g.equipped[slot] = null;
    gearLog(g, name + ' ficou com ' + gearLoserName(foeId) + '.');
    if (tx) tx.queueEvent('GEAR_STOLEN', { instId: inst.instId, foeId: key }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
    return { instId: inst.instId, name };
  }

  /** O que essa pessoa tinha levado do capitão volta para o baú. */
  function recoverStolen(foeId) {
    const g = ensureGear();
    const key = String(foeId || '').toUpperCase();
    const list = (g.stolen && g.stolen[key]) || [];
    if (!list.length) return null;
    delete g.stolen[key];
    const back = list.map(inst => {
      const item = catalogItem(inst.itemId);
      g.items[inst.instId] = inst;
      gearRegister(inst, 'Retomada de ' + gearLoserName(foeId) + '.');
      gearLog(g, pieceName(inst, item) + ' voltou para o baú.');
      return { instId: inst.instId, itemId: inst.itemId, name: pieceName(inst, item), rank: inst.rank };
    });
    return Object.assign({}, back[0], { name: back.map(x => x.name).join(' e '), returned: true });
  }

  /** Saque de um derrotado: o que era do capitão volta; senão, grava a peça no baú (dentro do turno de combate). */
  function lootFrom(defenderId, defenderRank, salt) {
    const back = recoverStolen(defenderId);
    if (back) return back;
    const item = lootPick(defenderId, defenderRank, salt);
    if (!item) return null;
    const got = acquireItem(item.id, { source: 'saque de ' + gearLoserName(defenderId) });
    return got && got.ok ? { instId: got.instId, itemId: item.id, name: item.name, rank: item.tier } : null;
  }

  /**
   * Achado no mar (evento raro de baú): peça comum de rank sorteado pelos pesos de loot dentro
   * da faixa da região onde o navio está. Determinístico pelo salt (dia e cena).
   * @param {string} salt
   */
  function grantSeaFind(salt) {
    const range = locationRankRange(currentLocId());
    let n = 0;
    const rank = rollRank(() => detHash('achado-rank|' + salt + '|' + (n++)), range.max, range.min);
    const basePool = ensureItemsCatalog().filter(i => !i.curated && i.tier === rank);
    const codexPool = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.codexItemsPool({ rank, excludeCurated: true }) : [];
    const pool = basePool.concat(codexPool);
    if (!pool.length) return { ok: false, msg: 'Nada de valor no baú.' };
    const item = pool[Math.floor(detHash('achado-item|' + salt) * pool.length)];
    return acquireItem(item.id, { source: 'achado no mar' });
  }

  /**
   * Peça de tesouro para quem não escolheu fruta (marco do Arco 1): slot da classe do capitão,
   * no sistema da afinidade dele, no grau treasureGrade. Só escolhe; quem entrega é a cena.
   * @param {string} classId id de CREW_CLASSES
   * @param {string} affinityId id de POWER_SYSTEMS_12
   * @returns {object|null}
   */
  function itemForClass(classId, affinityId) {
    const t = gearTuning();
    const slot = t.classSlot[String(classId || '').toLowerCase()] || 'arma';
    const bases = (typeof ITEM_BASES !== 'undefined') ? ITEM_BASES.filter(b => b.system === affinityId && b.slot === slot) : [];
    const base = bases[0] || (typeof ITEM_BASES !== 'undefined' ? ITEM_BASES.find(b => b.system === affinityId) : null);
    if (!base) return null;
    return catalogItem('IT-' + base.id.slice(3) + '-' + t.treasureGrade.slice(0, 3).toUpperCase());
  }

  /** Baú com o item do catálogo, o efeito atual e se está equipado. */
  function listInventory() {
    const v = ensureState();
    const g = (v && v.gear) || emptyGearState();
    const equippedIds = Object.values(g.equipped || {});
    const crewIds = {};
    Object.entries(crewGearMap(g)).forEach(([id, slots]) => Object.values(slots).forEach(instId => { crewIds[instId] = id; }));
    return Object.values(g.items || {}).map(inst => {
      const eff = instanceEffect(inst);
      return Object.assign({}, inst, {
        item: eff.item,
        fameLabel: inst.title ? weaponFame(inst).label : '',
        effect: { power: eff.power, armor: eff.armor, steps: eff.steps, axis: eff.axis, condition: eff.condition, overStage: eff.overStage, affinity: eff.affinity },
        equipped: equippedIds.includes(inst.instId),
        // Com quem do bando a peça está (a tripulação usa o mesmo baú); null = no baú ou com o capitão.
        crewHolder: (() => { const id = crewIds[inst.instId]; const m = id ? crewMemberById(id) : null; return m ? { id: m.id, name: m.name } : null; })()
      });
    }).sort((a, b) => a.instId.localeCompare(b.instId));
  }

  /** Peças equipadas como "Nome (estado)" para o pedido de narração (sem números). */
  function gearNarrationList() {
    return getGearBoost().pieces.map(p => {
      const cond = p.condition === 'quebrado' ? 'quebrado' : p.condition === 'gasto' ? 'gasto' : 'em bom estado';
      return p.name + ' (' + cond + (p.overStage ? ', pesado demais para o domínio atual' : '') + ')';
    });
  }

  /** Texto curto para o narrador: o que o capitão carrega e em que estado (sem números). */
  function describeGearForNarration() {
    const parts = gearNarrationList();
    if (!parts.length) return 'O capitão luta sem equipamento de destaque.';
    return 'Equipamento do capitão: ' + parts.join('; ') + '.';
  }

  // --------
  // NAVIO, FORJA E MERCADO (ADR 0025): obra e troca de navio, encomenda na forja, arma com nome, tratos que
  // nascem na cena, carga entre ilhas, criaturas do bestiário e jogos de taverna. Dados no módulo 02.
  // Estado, todo opcional: craft.ships, craft.shipOffer, craft.shipOfferDay, craft.order, craft.beasts,
  // econ.hold, econ.dealTaken, econ.tables, gear.thief e, na peça, deeds, title, fame.
  // --------

  function captainRankNow() { return actorRankFromScores(getActorAxes('PLAYER').scores); }
  function moveAxis(key, delta) { const r = state.reputationAxes; if (r) r[key] = clamp((Number(r[key]) || 0) + delta, 0, 100); }
  function arcOneOver() { const a = arc1State(); return Boolean(a && a.status === 'concluido'); }
  /** Nada do porto acontece com o capitão preso ou com o arco 5 no auge. */
  function quietDays() { return !jailView() && !crewHeldByArc(); }

  // ---- Materiais e mercadoria do porão ----

  function rawName(id) { const b = Object.values(BEAST_MATERIALS).find(m => m.id === id); return b ? b.name : (CRAFT_MATERIALS.items[id] || {}).name || id; }
  function rawCount(id) { return Number(ensureState().craft.inventory[id]) || 0; }
  function addRaw(id, qty) {
    if (!state.shipInventory.some(it => it && it.id === id)) state.shipInventory.push({ id, item: rawName(id), qty: 0, note: 'Material de forja' });
    ensureState().craft.inventory[id] = rawCount(id) + qty;
  }

  /** O navio de agora: porte, nível de cada parte e obra parada ou andando. null = sem navio próprio. Só leitura. */
  function shipNow() {
    if (!hasOwnShip()) return null;
    const rec = (ensureState().craft.ships || {})[state.meta.shipName] || {};
    const cls = SHIP_CRAFT.classes.find(c => c.id === rec.classId) || SHIP_CRAFT.classes[0];
    return { name: state.meta.shipName, cls, parts: Object.assign({ casco: 0, velas: 0, canhoes: 0 }, rec.parts), work: rec.work || null };
  }

  function shipRecord() {
    const c = ensureState().craft;
    if (!c.ships) c.ships = {};
    const s = shipNow();
    if (!c.ships[s.name]) c.ships[s.name] = { classId: s.cls.id, parts: s.parts, work: null };
    return c.ships[s.name];
  }

  /** O que o casco, as velas e os canhões mudam na viagem (entra em getCrewModifiers). */
  function applyShipParts(mods) {
    const s = shipNow();
    if (s) Object.entries(SHIP_CRAFT.parts).forEach(([id, p]) => { if (s.parts[id]) mods[p.mod] = Number((mods[p.mod] * Math.pow(p.per, s.parts[id])).toFixed(3)); });
  }

  /** O porão: o que o bando comprou e os volumes de quem confiou uma entrega. Carga de navio perdido não conta. */
  function holdView() {
    const s = shipNow();
    const h = ensureState().econ.hold;
    const goods = s && h && h.ship === s.name ? h.goods : {};
    const cargo = openDeals().filter(q => q.deal.kind === 'carga').reduce((n, q) => n + q.deal.units, 0);
    const own = Object.values(goods).reduce((n, g) => n + g.n, 0);
    const cap = s ? s.cls.hold : 0;
    return { cap, cargo, own, free: Math.max(0, cap - cargo - own), goods };
  }

  function holdMove(key, n, paid) {
    const e = ensureState().econ;
    if (!e.hold || e.hold.ship !== state.meta.shipName) e.hold = { ship: state.meta.shipName, goods: {} };
    const g = e.hold.goods[key] || { n: 0, paid: 0 };
    const left = g.n + n;
    if (left <= 0) { delete e.hold.goods[key]; return; }
    e.hold.goods[key] = { n: left, paid: n > 0 ? Math.round((g.n * g.paid + n * paid) / left) : g.paid };
  }

  // ---- 15. Comércio entre ilhas ----

  /** O quanto uma mercadoria é barata ou cara nesta ilha, pelo que ela costuma ter no porto. */
  function tradeBias(key, eq) {
    const T = TRADE_RULES;
    return eq > 0 ? clamp(Math.pow(T.mean[key] / eq, T.power), T.minBias, T.maxBias) : 0;
  }

  /** Preço de um volume. extra: quanto o estoque sobe antes da conta (venda). */
  function volumePrice(m, key, extra) {
    const g = m.goods.find(x => x.key === key);
    const scarcity = goodScarcityMult(g.stock + (extra || 0), g.eq);
    return Math.max(1, Math.round(g.price / g.scarcity * scarcity * TRADE_RULES.pack * tradeBias(key, g.eq)));
  }

  function marinePort() { const i = state.currentIsland; return Boolean(i && (i.islandType === 'marinha' || i.islandType === 'qg_marinha')); }

  /** O balcão de carga do porto de agora, com o preço de compra e de venda. null = sem porto ou sem navio. */
  function tradeView() {
    const m = inPort() && hasOwnShip() ? islandMarketView(state) : null;
    if (!m || m.closed) return null;
    const T = TRADE_RULES;
    const hold = holdView();
    const cut = T.sellRatio - (Number(m.tariffPct) || 0) / 100;
    return { place: m.name, hold, lot: T.lot, goods: T.goods.map(key => {
      const g = m.goods.find(x => x.key === key);
      const bias = tradeBias(key, g.eq);
      const have = hold.goods[key] || { n: 0, paid: 0 };
      const banned = key === 'powder' && marinePort();
      const buy = volumePrice(m, key);
      return { key, item: g.item, stock: g.stock, n: have.n, paid: have.paid, buy, sell: Math.round(volumePrice(m, key, T.lot) * cut), banned,
        canBuy: bias > 0 && !banned && g.stock >= T.lot && hold.free >= T.lot && Number(state.meta.berries) >= buy * T.lot,
        canSell: bias > 0 && !banned && have.n >= T.lot && g.stock + T.lot <= g.eq * T.floodAt,
        hint: banned ? 'A Marinha toma' : !bias ? 'Ninguém negocia' : bias <= T.cheap ? 'Sobra aqui' : bias >= T.dear ? 'Falta aqui' : '' };
    }) };
  }

  /** Compra ('buy') ou vende ('sell') um lote. O estoque do porto muda, e o preço seguinte também. */
  function tradeGoods(key, side) {
    const blocked = playerGate('trade_goods');
    if (blocked) return blocked;
    const t = tradeView();
    const g = t && t.goods.find(x => x.key === key);
    if (!g) return { ok: false, msg: 'Este porto não negocia isso.' };
    const n = TRADE_RULES.lot;
    if (g.banned) return { ok: false, msg: 'Num porto da Marinha, pólvora de pirata não se compra nem se vende.' };
    if (side === 'buy' && t.hold.free < n) return { ok: false, msg: 'O porão está cheio.' };
    if (side === 'buy' && g.stock < n) return { ok: false, msg: 'O porto não tem o bastante para vender.' };
    if (side === 'buy' && Number(state.meta.berries) < g.buy * n) return { ok: false, msg: 'Falta dinheiro: ' + formatBerries(g.buy * n) + '.' };
    if (side !== 'buy' && g.n < n) return { ok: false, msg: 'O bando não tem isso para vender.' };
    if (side !== 'buy' && !g.canSell) return { ok: false, msg: 'O porto já está cheio disso e não compra mais.' };
    return runTx((side === 'buy' ? 'Compra' : 'Venda') + ' de carga', ['UVP_ECON_ENGINE'], (tx) => {
      const rec = islandEconRecord(state.islandCode, true);
      const total = (side === 'buy' ? g.buy : g.sell) * n;
      const profit = side === 'buy' ? 0 : total - g.paid * n;
      rec.stocks[key] = (Number(rec.stocks[key]) || 0) + (side === 'buy' ? -n : n);
      state.meta.berries += side === 'buy' ? -total : total;
      holdMove(key, side === 'buy' ? n : -n, g.buy);
      safeLedger('PORTO', (side === 'buy' ? 'Comprou ' : 'Vendeu ') + n + ' volumes de ' + g.item.toLowerCase() + ' em ' + t.place + ': ' + (side === 'buy' ? '-' : '+') + formatBerries(total) + '.');
      if (tx) tx.queueEvent('GOODS_TRADED', { side, good: key, units: n, total, code: state.islandCode }, { sourceEngine: 'UVP_ECON_ENGINE' });
      safeUpdateHeader();
      return { ok: true, total, profit, note: side === 'buy' ? n + ' volumes no porão (-' + formatBerries(total) + ').' : '+' + formatBerries(total) + (profit >= 0 ? ', com ganho de ' : ', com perda de ') + formatBerries(Math.abs(profit)) + '.' };
    });
  }

  /** O que uma obra pede: primeiro sai do porão, o resto o porto vende pelo preço de hoje. */
  function goodsBill(goods) {
    const m = islandMarketView(state);
    const own = holdView().goods;
    return Object.entries(goods).map(([key, need]) => {
      const mine = Math.min(need, own[key] ? own[key].n : 0);
      const g = m && !m.closed ? m.goods.find(x => x.key === key) : null;
      const buy = need - mine;
      return { key, item: g ? g.item : key, need, mine, buy, cost: g && buy ? volumePrice(m, key) * buy : 0, short: buy > 0 && (!g || !g.eq || g.stock < buy) };
    });
  }
  function payGoods(bill) {
    bill.forEach(b => {
      if (b.mine) holdMove(b.key, -b.mine);
      if (b.buy) islandEconRecord(state.islandCode, true).stocks[b.key] -= b.buy;
    });
  }

  // ---- 12. Obra e troca de navio ----

  /** O que falta para a próxima obra de uma parte do navio. why vazio = dá para fazer agora. Só leitura. */
  function shipWorkQuote(partId) {
    const s = shipNow();
    const p = SHIP_CRAFT.parts[partId];
    if (!s || !p) return null;
    const level = s.parts[partId];
    const next = SHIP_CRAFT.levels[level];
    const base = { part: partId, label: p.label, effect: p.effect, level, max: s.cls.max };
    if (!next || level >= s.cls.max) return Object.assign(base, { done: true, why: level >= SHIP_CRAFT.levels.length ? 'Não há o que melhorar.' : 'Navio deste porte não aguenta mais que isso.' });
    const cm = getCrewModifiers();
    const bill = goodsBill({ [p.good]: next.goods });
    const work = Math.round(getScaledPrice(next.price) * cm.repairCostMult);
    const cost = work + bill.reduce((n, b) => n + b.cost, 0);
    const beast = next.beast ? BEAST_MATERIALS['Colossos do Mar'] : null;
    const why = !inPort() ? 'Só em porto.' : s.work ? 'O navio já está em obra.' : bill.some(b => b.short) ? 'O porto não tem ' + bill.find(b => b.short).item.toLowerCase() + ' que chegue.'
      : beast && rawCount(beast.id) < next.beast ? 'Falta ' + beast.name.toLowerCase() + '.' : Number(state.meta.berries) < cost ? 'Falta dinheiro.' : '';
    return Object.assign(base, { done: false, cost, days: next.days, bill, beast: beast ? { name: beast.name, need: next.beast, have: rawCount(beast.id) } : null, why });
  }

  /** Paga a obra. Os dias só contam com o navio neste porto; quem zarpa antes deixa a obra esperando. */
  function upgradeShip(partId) {
    const blocked = playerGate('ship_upgrade');
    if (blocked) return blocked;
    const q = shipWorkQuote(partId);
    if (!q) return { ok: false, msg: 'Essa parte não existe.' };
    if (q.why) return { ok: false, msg: q.why };
    return runTx('Obra no navio: ' + q.label, ['UVP_CRAFT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const rec = shipRecord();
      state.meta.berries -= q.cost;
      payGoods(q.bill);
      if (q.beast) addRaw(BEAST_MATERIALS['Colossos do Mar'].id, -q.beast.need);
      rec.work = { part: partId, left: q.days, code: state.islandCode };
      safeLedger('NAVIO', state.meta.shipName + ' entrou em obra (' + q.label.toLowerCase() + '): -' + formatBerries(q.cost) + '.');
      if (tx) tx.queueEvent('SHIP_WORK_STARTED', { part: partId, level: q.level + 1, cost: q.cost, days: q.days, code: state.islandCode }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, note: q.label + ' em obra: ' + q.days + ' dias neste porto (-' + formatBerries(q.cost) + ').' };
    });
  }

  function stepShipWork(tx) {
    const s = shipNow();
    if (!s || !s.work || !inPort() || s.work.code !== state.islandCode) return null;
    const rec = shipRecord();
    rec.work.left -= 1;
    if (rec.work.left > 0) return null;
    const p = SHIP_CRAFT.parts[rec.work.part];
    rec.parts[rec.work.part] += 1;
    ensureState().craft.wear[p.wear] = 100;
    const level = rec.parts[rec.work.part];
    rec.work = null;
    crewTell('obra|' + p.label, `O pessoal do estaleiro devolve o ${s.name} com cheiro de madeira nova. Quem conhecia o barco passa a mão e procura a diferença.`);
    safeLedger('NAVIO', p.label + ' do ' + s.name + ' no nível ' + level + '.');
    if (tx) tx.queueEvent('SHIP_UPGRADED', { part: p.wear, level, ship: s.name }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
    return p.label + ' do navio: nível ' + level + '.';
  }

  /** Põe um navio maior ao alcance do bando. Uma ocasião a cada muitos meses. */
  function offerShip(kind, tx) {
    const c = ensureState().craft;
    const O = SHIP_CRAFT.occasion;
    const s = shipNow();
    const day = livingDay();
    const next = s ? SHIP_CRAFT.classes[SHIP_CRAFT.classes.indexOf(s.cls) + 1] : null;
    if (!next || !arcOneOver() || !quietDays() || c.shipOffer || day - (Number(c.shipOfferDay) || -999) < O.everyDays) return null;
    const names = SHIP_CRAFT.names.filter(n => n !== s.name);
    c.shipOfferDay = day;
    c.shipOffer = { kind, classId: next.id, name: names[npcHash32('navio-novo|' + livingSeed() + '|' + day) % names.length], price: kind === 'presa' ? 0 : getScaledPrice(next.price),
      code: ensureState().voyage.active ? null : state.islandCode, until: day + (kind === 'presa' ? O.prizeDays : O.yardDays) };
    if (tx) tx.queueEvent('SHIP_OFFERED', { kind, classId: next.id, name: c.shipOffer.name, day }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
    return c.shipOffer;
  }

  /** A oferta de navio que vale agora. Só leitura. */
  function shipOfferNow() {
    const o = ensureState().craft.shipOffer;
    return o && hasOwnShip() && livingDay() <= o.until && (!o.code || (inPort() && o.code === state.islandCode)) ? o : null;
  }

  /** Ficar com o navio novo ('ficar'), vender a presa ('vender') ou deixar passar ('largar'). Obra não vai de um casco para o outro. */
  function answerShipOffer(choice) {
    const o = shipOfferNow();
    if (!o) return { ok: false, msg: 'Esse navio já foi embora.' };
    const blocked = playerGate('ship_change');
    if (blocked) return blocked;
    const O = SHIP_CRAFT.occasion;
    const cls = SHIP_CRAFT.classes.find(x => x.id === o.classId);
    if (choice === 'ficar' && Number(state.meta.berries) < o.price) return { ok: false, msg: 'Falta dinheiro para o navio.' };
    if (choice === 'vender' && o.kind !== 'presa') return { ok: false, msg: 'Esse navio não é do bando para vender.' };
    return runTx('Navio novo: ' + choice, ['UVP_CRAFT_ENGINE', 'UVP_VOYAGE_ENGINE'], (tx) => {
      const v = ensureState();
      v.craft.shipOffer = null;
      if (choice === 'vender') {
        const berries = Math.round(getScaledPrice(cls.price) * O.sellRatio);
        state.meta.berries += berries;
        safeLedger('NAVIO', 'A presa ' + o.name + ' foi vendida: +' + formatBerries(berries) + '.');
        return { ok: true, lines: [`O comprador nem sobe para olhar. Navio tomado se vende depressa, e barato.`, `${o.name} muda de dono pela segunda vez na mesma semana.`], note: 'Presa vendida: +' + formatBerries(berries) + '.' };
      }
      if (choice !== 'ficar') return { ok: true, hours: 1, lines: [`O bando olha para o ${o.name} mais uma vez e volta para o ${state.meta.shipName}.`, `Ninguém troca de casa por qualquer casa. O ${state.meta.shipName} fica.`], note: 'O bando ficou com o navio que tinha.' };
      const old = state.meta.shipName;
      const goods = holdView().goods;
      const resale = Math.round(SHIP_RULES.boatPrice / 2);
      state.meta.berries += resale - o.price;
      delete (v.craft.ships || {})[old];
      state.meta.shipName = o.name;
      v.craft.ships = Object.assign({}, v.craft.ships, { [o.name]: { classId: o.classId, parts: { casco: 0, velas: 0, canhoes: 0 }, work: null } });
      ['hull', 'rigging', 'weapons'].forEach(k => { v.craft.wear[k] = O.wear; });
      if (voyageNav().coated) voyageNav().coated = false;
      if (Object.keys(goods).length) v.econ.hold = { ship: o.name, goods };
      openDeals().forEach(q => { if (q.deal.ship === old) q.deal.ship = o.name; });
      moodMove('morale', -O.oldMorale);
      safeLedger('NAVIO', 'O bando trocou o ' + old + ' pelo ' + o.name + ' (' + cls.label.toLowerCase() + ').');
      recordCauseSafe('SHIP_REPLACED', old + ' deu lugar ao ' + o.name, livingDay(), ['PLAYER'], ['UVP_CRAFT_ENGINE']);
      if (tx) tx.queueEvent('SHIP_REPLACED', { from: old, to: o.name, classId: o.classId, how: o.kind, day: livingDay() }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      return { ok: true, hours: 6, lines: [`Rede, panela e baú passam de um casco para o outro. No fim, alguém volta sozinho ao ${old} e demora um pouco.`, `O ${o.name} range diferente. Vai levar um tempo até o bando dormir com esse barulho.`],
        note: `Navio novo: ${o.name}, ${cls.label.toLowerCase()}, porão para ${cls.hold} volumes, casco em ${O.wear}%. O ${old} foi vendido (+${formatBerries(resale)})${o.price ? ', e o estaleiro cobrou ' + formatBerries(o.price) : ''}. As obras do antigo não vieram junto.` };
    });
  }

  // ---- 13. Forja sob encomenda e arma com nome ----

  /** A peça do catálogo que uma receita rende: slot e rank da receita, de preferência no sistema do capitão. */
  function recipePiece(r) {
    const pool = ensureItemsCatalog().filter(i => !i.curated && i.slot === r.slot && i.tier === r.rank && i.kind !== 'Manopla');
    const ps = ensurePowerSheet();
    const mine = ps ? pool.filter(i => activeSystemIds(ps).includes(i.system)) : [];
    const list = mine.length ? mine : pool;
    return list[npcHash32('receita|' + r.id + '|' + livingSeed()) % list.length];
  }

  function forgeOrder() { return ensureState().craft.order || null; }

  /** As receitas com o que falta para cada uma, e a encomenda em andamento. Só leitura. */
  function forgeView() {
    const range = locationRankRange(currentLocId());
    const o = forgeOrder();
    const isl = o ? islandByCode(o.code) : null;
    return {
      order: o ? { label: o.label, place: isl ? isl.name : '', ready: livingDay() >= o.readyDay, here: inPort() && o.code === state.islandCode, readyDay: o.readyDay, untilDay: o.readyDay + FORGE_ORDER.keepDays } : null,
      recipes: FORGE_RECIPES.map(r => {
        const bill = inPort() ? goodsBill(r.goods) : [];
        const cost = getScaledPrice(r.price) + bill.reduce((n, b) => n + b.cost, 0);
        const parts = Object.entries(r.parts).map(([id, need]) => ({ id, name: rawName(id), need, have: rawCount(id) }));
        const lack = parts.find(p => p.have < p.need);
        const why = !inPort() ? 'Só em porto.' : o ? 'O bando já tem uma encomenda.' : rankIndex(r.rank) > rankIndex(range.max) ? 'Nenhuma forja deste mar trabalha rank ' + r.rank + '.' : lack ? 'Falta ' + lack.name.toLowerCase() + '.'
          : bill.some(b => b.short) ? 'O porto não tem ' + bill.find(b => b.short).item.toLowerCase() + ' que chegue.' : Number(state.meta.berries) < cost ? 'Falta dinheiro.' : '';
        return { id: r.id, label: r.label, slot: r.slot, rank: r.rank, days: r.days, cost, parts, goods: Object.entries(r.goods).map(([key, n]) => ({ item: ECONOMY_GOODS.find(g => g.key === key).item, n })), piece: recipePiece(r).name, bill, why };
      })
    };
  }

  function orderForge(recipeId) {
    const blocked = playerGate('forge_order');
    if (blocked) return blocked;
    const r = forgeView().recipes.find(x => x.id === recipeId);
    if (!r) return { ok: false, msg: 'Receita desconhecida.' };
    if (r.why) return { ok: false, msg: r.why };
    return runTx('Encomenda: ' + r.label, ['UVP_CRAFT_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      state.meta.berries -= r.cost;
      payGoods(r.bill);
      r.parts.forEach(p => addRaw(p.id, -p.need));
      ensureState().craft.order = { recipeId: r.id, label: r.label, itemId: recipePiece(FORGE_RECIPES.find(x => x.id === r.id)).id, code: state.islandCode, readyDay: livingDay() + r.days };
      safeLedger('FORJA', 'Encomenda: ' + r.label + ' (-' + formatBerries(r.cost) + ').');
      if (tx) tx.queueEvent('FORGE_ORDERED', { recipeId: r.id, cost: r.cost, code: state.islandCode, readyDay: livingDay() + r.days }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      safeUpdateHeader();
      return { ok: true, note: r.label + ' fica pronta em ' + r.days + ' dias, neste porto.' };
    });
  }

  function takeForgeOrder() {
    const blocked = playerGate('forge_order');
    if (blocked) return blocked;
    const o = forgeOrder();
    if (!o || o.code !== state.islandCode) return { ok: false, msg: 'Não há encomenda do bando nesta forja.' };
    if (livingDay() < o.readyDay) return { ok: false, msg: 'A peça ainda está no fogo. Fica pronta no dia ' + o.readyDay + '.' };
    return runTx('Buscar encomenda', ['UVP_CRAFT_ENGINE', 'UVP_EQUIPMENT_ENGINE'], (tx) => {
      const isl = islandByCode(o.code);
      const got = acquireItem(o.itemId, { source: 'forja em ' + isl.name });
      if (!got.ok) return got;
      gearRegister(ensureGear().items[got.instId], 'Feita sob encomenda (' + o.label.toLowerCase() + ') em ' + isl.name + '.');
      ensureState().craft.order = null;
      if (tx) tx.queueEvent('FORGE_DELIVERED', { recipeId: o.recipeId, instId: got.instId, itemId: o.itemId }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      return { ok: true, instId: got.instId, note: got.name + ' (rank ' + got.rank + ') está no baú.' };
    });
  }

  /** O nome que se diz de uma peça: o que o capitão deu, ou o do catálogo. */
  function pieceName(inst, item) { return inst && inst.title ? inst.title : item ? item.name : 'uma peça'; }
  function weaponFame(inst) { return NAMED_WEAPON.tiers.filter(t => (Number(inst.fame) || 0) >= t.min).pop(); }
  function weaponInHand() { const g = ensureGear(); return (g.equipped.arma && g.items[g.equipped.arma]) || null; }

  /** Arma que já fez o bastante para ter nome e ainda não tem. Três nomes à escolha, sempre os mesmos para a mesma peça. */
  function unnamedVeteran() {
    const inst = weaponInHand();
    if (!inst || inst.title || inst.plain || (Number(inst.deeds) || 0) < NAMED_WEAPON.deedsToName) return null;
    const pool = codexOr('WEAPON_NAMES', NAMED_WEAPON.names).slice().sort((a, b) => npcHash32(inst.instId + livingSeed() + a) - npcHash32(inst.instId + livingSeed() + b));
    return { inst, names: pool.slice(0, 3) };
  }

  function nameWeapon(name) {
    const w = unnamedVeteran();
    if (!w) return { ok: false, msg: 'Nenhuma arma do bando pede nome hoje.' };
    const blocked = playerGate('name_weapon');
    if (blocked) return blocked;
    if (name && !w.names.includes(name)) return { ok: false, msg: 'Esse nome não pegou.' };
    return runTx('Nome de arma', ['UVP_EQUIPMENT_ENGINE'], (tx) => {
      const inst = ensureGear().items[w.inst.instId];
      const item = catalogItem(inst.itemId);
      if (!name) { inst.plain = true; return { ok: true, hours: 1, lines: ['Ferro é ferro. O bando dá de ombros e volta ao serviço.', `${captainDisplayName()} guarda a arma sem dizer nada. Nem tudo precisa de nome.`], note: item.name + ' fica sem nome.' }; }
      inst.title = name;
      inst.fame = 0;
      gearRegister(inst, 'Ganhou o nome de ' + name + '.');
      safeLedger('FORJA', item.name + ' agora se chama ' + name + '.');
      if (tx) tx.queueEvent('GEAR_NAMED', { instId: inst.instId, name, day: livingDay() }, { sourceEngine: 'UVP_EQUIPMENT_ENGINE' });
      return { ok: true, hours: 1, lines: [`"${name}", repete alguém, para ver como soa. Soa bem.`, `${captainDisplayName()} diz o nome em voz alta uma vez só. ${name}. O bando já fala como se sempre tivesse sido.`], note: item.name + ' agora se chama ' + name + '. Arma com nome cresce nos feitos, e quem rouba também escuta.' };
    });
  }

  /** O que uma luta deixa: feito e fama para a arma, presa no mar e carga perdida com o navio. Dentro da transação da rodada. */
  function portAfterFight(foeId, ended, foeRank, fallen, tx) {
    const out = {};
    if (ended === 'derrota') {
      const big = fallen && fallen.big ? fallen.big.kind : null;
      if (big === 'navio' || big === 'saque') loseHold(big === 'navio' ? 1 : 0.5, fighterName(foeId) + ' levou a carga', tx);
      return out;
    }
    if (!['vitoria', 'rendicao', 'objetivo', 'fuga_inimigo'].includes(ended)) return out;
    const inst = weaponInHand();
    if (inst && Number(inst.durability) > 0) {
      inst.deeds = (Number(inst.deeds) || 0) + 1;
      if (inst.title) out.weapon = gainWeaponFame(inst, NAMED_WEAPON.famePerWin + NAMED_WEAPON.famePerRank * Math.max(0, rankIndex(foeRank) - rankIndex(captainRankNow())));
    }
    if (ended !== 'fuga_inimigo' && ensureState().voyage.active && rankIndex(foeRank) >= rankIndex(SHIP_CRAFT.occasion.minRank)) out.ship = offerShip('presa', tx);
    return out;
  }

  function gainWeaponFame(inst, n) {
    const before = weaponFame(inst);
    inst.fame = (Number(inst.fame) || 0) + n;
    const now = weaponFame(inst);
    if (now === before) return null;
    gearRegister(inst, 'Agora é ' + now.label + '.');
    crewTell('arma|' + inst.instId, `Um estranho para na frente de ${captainDisplayName()} só para olhar a arma. "Então é essa a ${inst.title}."`);
    safeLedger('FORJA', inst.title + ' agora é ' + now.label + '.');
    return now;
  }

  /** Um ladrão procura arma famosa em porto. Vigia certa na escala corta a chance pela metade. */
  function stepThief(day, tx) {
    const R = NAMED_WEAPON.thief;
    const g = ensureGear();
    if (g.thief && day - g.thief.day > R.stayDays) g.thief = null;
    const inst = weaponInHand();
    if (!inst || !inst.title || inst.fame < R.minFame || g.thief || !inPort() || !quietDays() || !arcOneOver()) return null;
    const watch = shiftsNow().find(p => p.id === 'vigia');
    if (detRand('ladrao|' + day) * 100 >= R.pct * (watch && watch.ok ? 0.5 : 1)) return null;
    const npc = hireFighter('ladrao-' + day, R.ranks, 'Ladrão de armas');
    const took = npc ? stealGear(npc.id, 0, tx, 'numa noite de porto') : null;
    if (!took) return null;
    g.thief = { npcId: npc.id, name: took.name, day, code: state.islandCode };
    crewTell('ladrao|' + day, `De manhã, o lugar da ${took.name} está vazio. Um menino viu ${npc.name} sair com um embrulho comprido, e jura que ainda não deixou a ilha.`);
    return took.name + ' foi roubada por ' + npc.name + '.';
  }
  function thiefHere() { const t = ensureGear().thief; return t && inPort() && t.code === state.islandCode && !npcIsDead(t.npcId) && ((ensureGear().stolen || {})[String(t.npcId).toUpperCase()] || []).length ? t : null; }

  function chaseThief() {
    const t = thiefHere();
    if (!t) return { ok: false, msg: 'Quem levou a arma já não está nesta ilha.' };
    const blocked = playerGate('chase_thief');
    if (blocked) return blocked;
    return runTx('Atrás do ladrão', ['UVP_EQUIPMENT_ENGINE', 'UVP_LIVING_WORLD'], () => {
      const npc = findKnownNpc(t.npcId);
      ensureGear().thief = null;
      return Object.assign(openChallenge(npc, 'ladrao'), { hours: 2, lines: [`${npc.name} dorme com o embrulho debaixo da cabeça. Acorda com a sombra de ${captainDisplayName()} no rosto.`, `${npc.name} tenta vender a peça quando ${captainDisplayName()} entra. O comprador sai pelos fundos.`], note: 'Frente a frente com ' + npc.name + ', que levou ' + t.name + '.' });
    });
  }

  // ---- 14. Tratos que nascem na cena ----

  function openDeals() { return (Array.isArray(state.quests) ? state.quests : []).filter(q => q && q.deal && q.status === 'ativa'); }

  /** O trato que alguém desta ilha tem para o bando hoje. Sai da semente, da ilha e do dia. Só leitura. */
  function dealHere() {
    const R = DEAL_RULES;
    const v = ensureState();
    if (!inPort() || !hasOwnShip() || !quietDays() || openDeals().length >= R.maxOpen) return null;
    const key = state.islandCode + '|' + Math.floor(livingDay() / R.everyDays);
    if (v.econ.dealTaken === key) return null;
    const rnd = npcRng('trato|' + livingSeed() + '|' + key);
    if (rnd() * 100 >= R.pct) return null;
    const isl = islandByCode(state.islandCode);
    if (!isl || ISLAND_WELCOME[islandPosture(islandReputation(isl.code)).posture].closed) return null;
    const who = rollProceduralNpc(npcRng('trato-quem|' + livingSeed() + '|' + key), { place: regionOfPlace(isl), forceKind: 'civil', ageGroup: 'adulto' });
    const m = islandMarketView(state);
    const wanted = TRADE_RULES.goods.filter(k => !(k === 'powder' && marinePort()) && tradeBias(k, m.goods.find(g => g.key === k).eq) >= TRADE_RULES.dear);
    const beasts = beastsOf(isl.sea).filter(b => rankIndex(b.tier) < rankIndex(BEAST_RULES.rareFrom));
    const roll = rnd();
    let kind = roll < 0.35 ? 'carga' : roll < 0.6 ? 'recado' : roll < 0.8 ? 'busca' : 'caca';
    const units = rnd() < 0.5 ? 5 : 10;
    if (kind === 'busca' && !wanted.length) kind = 'recado';
    if (kind === 'caca' && !beasts.length) kind = 'recado';
    if (kind === 'carga' && holdView().free < units) kind = 'recado';
    const base = { kind, key, who: who.name, fromCode: isl.code, units: 0, ship: state.meta.shipName };
    if (kind === 'busca') {
      const good = pickOne(wanted, rnd);
      return Object.assign(base, { good, units, toCode: isl.code, toName: isl.name, dueDay: livingDay() + R.homeDays, pay: Math.round(volumePrice(m, good) * units * R.pay.margin), item: ECONOMY_GOODS.find(g => g.key === good).item.toLowerCase() });
    }
    if (kind === 'caca') {
      const family = pickOne(beasts, rnd).family;
      return Object.assign(base, { units: 1, raw: BEAST_MATERIALS[family].id, item: BEAST_MATERIALS[family].name.toLowerCase(), toCode: isl.code, toName: isl.name, dueDay: livingDay() + R.homeDays, pay: getScaledPrice(R.pay.beast) });
    }
    const near = suggestDestinations(6).filter(d => d.days <= R.maxTripDays);
    if (!near.length) return null;
    const to = pickOne(near, rnd);
    return Object.assign(base, { units: kind === 'carga' ? units : 0, toCode: to.code, toName: to.name, dueDay: livingDay() + Math.ceil(to.days * 2) + R.slackDays,
      pay: getScaledPrice(R.pay.base + R.pay.perDay * to.days + (kind === 'carga' ? R.pay.perVolume * units : 0)) });
  }

  const DEAL_TEXT = freezeDeep({
    carga: { title: 'Levar a carga de {w} até {t}', next: 'Entregar os volumes em {t}.', label: 'Aceitar a carga de {w}', risk: 'Carga perdida é dívida de nome', signs: ['{w} senta num caixote e mede o porão do bando de longe. Precisa mandar isso para {t}, e o barco de sempre não veio.', '{w} tem caixas para {t} e nenhum navio. Pergunta sem jeito se pirata também faz frete.'] },
    recado: { title: 'Levar um recado de {w} a {t}', next: 'Achar em {t} quem espera o recado.', label: 'Levar o recado de {w}', risk: 'Recado atrasado às vezes não serve mais', signs: ['{w} segura uma carta fechada e já perguntou a dois capitães se passam por {t}. Os dois disseram que não.', '{w} dobra um papel muitas vezes antes de falar. É para {t}, e não pode ir pelo correio.'] },
    busca: { title: 'Conseguir {i} para {w}', next: 'Voltar a {t} com o que falta.', label: 'Prometer {i} a {w}', risk: 'Voltar de mão vazia', signs: ['Falta de tudo um pouco nestas prateleiras. {w} paga acima da tabela a quem trouxer {i} de fora.', '{w} mostra a prateleira vazia. Quem aparecer com {i} escolhe o assento na mesa.'] },
    caca: { title: 'Trazer {i} para {w}', next: 'Voltar a {t} com o material.', label: 'Prometer {i} a {w}', risk: 'Quem tem isso para dar não dá de graça', signs: ['{w} guarda um desenho feio de um bicho e um saco de moedas. O que quer é {i}, e não pergunta como.', '{w} já pagou dois caçadores por {i}. Um voltou sem nada. Do outro, ninguém fala.'] }
  });
  function dealSay(text, d) { return text.split('{w}').join(d.who).split('{t}').join(d.toName).split('{i}').join(d.item || 'carga'); }

  function takeDeal() {
    const d = dealHere();
    if (!d) return { ok: false, msg: 'Ninguém aqui tem trabalho para o bando hoje.' };
    const blocked = playerGate('take_deal');
    if (blocked) return blocked;
    return runTx('Trato: ' + d.kind, ['UVP_PROCEDURAL_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const T = DEAL_TEXT[d.kind];
      const { key, pay, ...deal } = d;
      const made = window.UVP_PROCEDURAL_ENGINE.generateContract({ salt: 'trato|' + key, deal: Object.assign(deal, { title: dealSay(T.title, d), next: dealSay(T.next, d), pay }) });
      if (!made.ok) return { ok: false, msg: made.reason };
      ensureState().econ.dealTaken = key;
      if (tx) tx.queueEvent('DEAL_TAKEN', { id: made.contract.id, kind: d.kind, toCode: d.toCode, dueDay: d.dueDay, pay }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, hours: 1, lines: [`${d.who} aperta a mão de ${captainDisplayName()} e segura um instante a mais do que precisava.`, `"Então está certo", diz ${d.who}, e parece que tirou um saco das costas.`],
        note: made.contract.title + ': paga ' + formatBerries(pay) + ', até o dia ' + d.dueDay + (d.units && d.kind !== 'caca' ? ', ' + d.units + ' volumes' : '') + '.' };
    });
  }

  /** O trato que dá para fechar aqui e agora. Só leitura. */
  function dealToClose() {
    if (!inPort()) return null;
    const own = holdView().goods;
    return openDeals().find(q => q.deal.toCode === state.islandCode && livingDay() <= q.deal.dueDay
      && (q.deal.kind !== 'busca' || (own[q.deal.good] && own[q.deal.good].n >= q.deal.units)) && (q.deal.kind !== 'caca' || rawCount(q.deal.raw) >= q.deal.units)) || null;
  }

  function closeDeal() {
    const q = dealToClose();
    if (!q) return { ok: false, msg: 'Não há nada para entregar aqui.' };
    const blocked = playerGate('close_deal');
    if (blocked) return blocked;
    return runTx('Entrega: ' + q.title, ['UVP_PROCEDURAL_ENGINE', 'UVP_ECON_ENGINE'], (tx) => {
      const quest = state.quests.find(x => x.id === q.id);
      const d = quest.deal;
      if (d.kind === 'busca') holdMove(d.good, -d.units);
      if (d.kind === 'caca') addRaw(d.raw, -d.units);
      Object.assign(quest, { status: 'concluída', progressPct: 100, nextStep: 'Feito.' });
      state.meta.berries += quest.payoutBerries;
      noteIslandStanding(d.fromCode, DEAL_RULES.done.standing, 'O bando cumpriu o que combinou com ' + d.who + '.', 'ajuda');
      moveAxis('streetCred', DEAL_RULES.done.cred);
      safeLedger('CONTRATO', quest.title + ': +' + formatBerries(quest.payoutBerries) + '.');
      if (tx) tx.queueEvent('DEAL_CLOSED', { id: quest.id, how: 'entregue', pay: quest.payoutBerries }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      safeUpdateHeader();
      return { ok: true, hours: 1, lines: [`Tudo é conferido duas vezes, porque pirata não costuma entregar inteiro. Desta vez está inteiro.`, `O pagamento sai de dentro de uma meia, contado em voz baixa. A palavra de ${captainDisplayName()} vale um pouco mais agora.`], note: quest.title + ': cumprido, +' + formatBerries(quest.payoutBerries) + '.' };
    });
  }

  /** Prazo vencido e carga que se foi com o navio. */
  function stepDeals(day, tx) {
    const R = DEAL_RULES.late;
    return openDeals().map(q => {
      const lost = q.deal.kind === 'carga' && q.deal.ship !== state.meta.shipName;
      if (!lost && day <= q.deal.dueDay) return null;
      Object.assign(q, { status: lost ? 'falhada' : 'expirada', nextStep: lost ? 'A carga se perdeu com o navio.' : 'O prazo passou.' });
      noteIslandStanding(q.deal.fromCode, R.standing, 'O bando não cumpriu o que combinou com ' + q.deal.who + '.', 'quebra');
      moveAxis('infamy', R.infamy);
      moveAxis('honor', -R.honor);
      crewTell('trato|' + q.id, `Corre pelos portos que ${q.deal.who} confiou em ${captainDisplayName()} e se arrependeu.`);
      safeLedger('CONTRATO', q.title + ': ' + (lost ? 'a carga se perdeu.' : 'o prazo passou.'));
      if (tx) tx.queueEvent('DEAL_CLOSED', { id: q.id, how: lost ? 'perdida' : 'vencido', pay: 0 }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return q.title + ': não cumprido.';
    });
  }

  function loseHold(ratio, why, tx) {
    const h = ensureState().econ.hold;
    if (!h) return 0;
    let n = 0;
    Object.keys(h.goods).forEach(k => {
      const gone = Math.ceil(h.goods[k].n * ratio);
      n += gone;
      h.goods[k].n -= gone;
      if (h.goods[k].n <= 0) delete h.goods[k];
    });
    if (!n) return 0;
    safeLedger('PORTO', why + ': -' + n + ' volumes.');
    if (tx) tx.queueEvent('HOLD_LOST', { units: n, why }, { sourceEngine: 'UVP_ECON_ENGINE' });
    return n;
  }

  /** Tempestade molha a carga (casco reforçado segura), e porto da Marinha toma a pólvora. */
  function stepHold(day, tx) {
    const goods = holdView().goods;
    if (!Object.keys(goods).length) return null;
    const v = ensureState();
    if (inPort()) {
      if (!goods.powder || !marinePort()) return null;
      const n = goods.powder.n;
      holdMove('powder', -n);
      moveAxis('infamy', 1);
      crewTell('polvora|' + day, 'Os fiscais da Marinha sobem sem pedir licença e descem com a pólvora. Ninguém recebe recibo.');
      safeLedger('PORTO', 'A Marinha tomou a pólvora do porão: -' + n + ' volumes.');
      if (tx) tx.queueEvent('HOLD_LOST', { units: n, why: 'apreensão' }, { sourceEngine: 'UVP_ECON_ENGINE' });
      return 'A Marinha tomou a pólvora do porão.';
    }
    const front = weatherFrontAt(voyageRegionNow(v.voyage.active), day, livingSeed()).kind;
    if (!['tempestade', 'ciclone'].includes(front) || shipNow().parts.casco >= 2) return null;
    const key = TRADE_RULES.wet.find(k => goods[k]);
    if (!key) return null;
    const n = Math.min(goods[key].n, TRADE_RULES.stormLoss);
    holdMove(key, -n);
    if (tx) tx.queueEvent('HOLD_LOST', { units: n, why: 'tempestade' }, { sourceEngine: 'UVP_ECON_ENGINE' });
    return 'A água entrou no porão: -' + n + ' volumes de carga.';
  }

  // ---- 16. Criaturas do bestiário ----

  function beastsOf(sea) {
    const base = codexOr('BESTIARY_CATALOG_60', []).filter(b => b.sea === sea && BEAST_MATERIALS[b.family]);
    const merged = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.beastsForHunt(sea, base) : base;
    return merged.filter(b => b && BEAST_MATERIALS[b.family]);
  }
  function beastRecord(id) { return Object.assign({ study: 0, day: 0, fled: 0, hunted: 0 }, (ensureState().craft.beasts || {})[id]); }

  /** A criatura cujo rastro está por perto nestes dias, ou null. As mais fortes aparecem menos. Só leitura. */
  function beastHere() {
    const R = BEAST_RULES;
    const v = ensureState();
    if (!quietDays()) return null;
    const vg = v.voyage.active;
    if (vg && vg.passage) return null;
    const day = livingDay();
    const sea = vg ? voyageRegionNow(vg) : (islandByCode(state.islandCode) || {}).sea;
    const rnd = npcRng('fera|' + livingSeed() + '|' + (vg ? 'mar|' + sea : state.islandCode) + '|' + Math.floor(day / R.everyDays));
    if (rnd() * 100 >= (vg ? R.seaPct : R.landPct)) return null;
    const list = beastsOf(sea).filter(b => (b.biome === 'oceano') === Boolean(vg));
    if (!list.length) return null;
    const total = list.reduce((n, b) => n + 8 - rankIndex(b.tier), 0);
    let at = rnd() * total;
    const b = list.find(x => (at -= 8 - rankIndex(x.tier)) < 0) || list[0];
    const rec = beastRecord(b.id);
    return rec.day === day || (rec.hunted && day - rec.hunted < R.restDays) ? null : { beast: b, rec, atSea: Boolean(vg) };
  }

  /** Força do bando contra uma criatura, com a conta aberta: capitão, bando, estudo e canhões. */
  function huntOdds(b, rec, atSea) {
    const R = BEAST_RULES;
    const s = shipNow();
    const crew = freeMembers().reduce((n, m) => n + 1 + rankIndex(growthOf(m).rank), 0) / 2;
    const mine = 2 * (1 + rankIndex(captainRankNow())) + crew + (rec.study >= R.studySteps ? R.studied : rec.study) + (atSea && s ? s.parts.canhoes * R.perCannon : 0);
    const need = R.need[b.tier];
    return { mine, need, how: mine >= need ? 'vence' : mine >= need * R.closeAt ? 'escapa' : 'perde' };
  }
  function rareRuns(b, rec) { return rankIndex(b.tier) >= rankIndex(BEAST_RULES.rareFrom) && (rec.study < BEAST_RULES.studySteps || rec.fled < BEAST_RULES.rareFlees); }

  function writeBeast(b, change) {
    const c = ensureState().craft;
    c.beasts = Object.assign({}, c.beasts, { [b.id]: Object.assign(beastRecord(b.id), { day: livingDay() }, change) });
    const known = c.beasts[b.id];
    let row = (state.bestiary = state.bestiary || []).find(x => x && (x.id === b.id || x.name === b.name));
    if (!row) state.bestiary.push(row = { id: b.id, name: b.name, sea: b.sea, tier: b.tier, weakness: 'Desconhecida até confirmação' });
    row.seen = true;
    row.study = known.study;
    if (known.hunted) row.hunted = known.hunted;
    if (known.study >= BEAST_RULES.studySteps) row.weakness = b.weakness;
  }
  /** O que o bando já sabe de uma criatura, um pedaço por estudo. */
  function beastLore(id) {
    const b = codexOr('BESTIARY_CATALOG_60', []).find(x => x.id === id) || (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.findCodexBeast(id) : null);
    const rec = beastRecord(id);
    return b ? { study: rec.study, steps: BEAST_RULES.studySteps, hunted: Boolean(rec.hunted), known: [b.rumorSummary, b.confirmedLore, 'Ponto fraco: ' + b.weakness].slice(0, rec.study) } : null;
  }

  function beastHits(b, atSea, target, tx) {
    addInjury(target, 'Marcas de ' + b.name, { part: 'corpo', severity: 'moderada', cause: 'BEAST' });
    if (atSea) applyWear('hull', BEAST_RULES.wear);
    if (tx) tx.queueEvent('BEAST_STRUCK', { beastId: b.id, target, atSea, day: livingDay() }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
  }

  /** Observar de perto, um dia de cada vez. */
  function studyBeast() {
    const here = beastHere();
    if (!here) return { ok: false, msg: 'O rastro sumiu.' };
    const blocked = playerGate('beast_study');
    if (blocked) return blocked;
    const R = BEAST_RULES;
    return runTx('Estudo de criatura', ['UVP_CRAFT_ENGINE'], (tx) => {
      const { beast: b, rec, atSea } = here;
      const study = Math.min(R.studySteps, rec.study + 1);
      const angry = rec.study > 0 && rankIndex(b.tier) - rankIndex(captainRankNow()) >= R.angryGap && detRand('fera-troco|' + b.id + '|' + livingDay()) * 100 < R.angryPct;
      writeBeast(b, { study });
      if (angry) beastHits(b, atSea, 'Capitão', tx);
      if (study === R.studySteps && rec.study < study) moveAxis('fame', 1);
      if (tx) tx.queueEvent('BEAST_STUDIED', { beastId: b.id, study, day: livingDay() }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
      const cap = captainDisplayName();
      return { ok: true, hours: 3, lines: angry ? [`${cap} chega perto demais. ${b.name} vira a cabeça, e o que vem depois é rápido.`, `O caderno cai antes de ${cap}. ${b.name} não gosta de ser olhada.`]
        : [`${cap} passa horas sem se mexer. ${b.name} aparece, faz o que faz sempre e vai embora sem saber que foi vista.`, `Alguém desenha, alguém conta, ninguém fala. ${b.name} fica no papel um pouco mais do que ontem.`],
      note: b.name + ': ' + beastLore(b.id).known[study - 1] + (angry ? ' Custou uma ferida ao capitão' + (atSea ? ' e um pedaço do casco' : '') + '.' : '') };
    });
  }

  /** Caçar. A conta é aberta (huntOdds), sem sorteio; a rara some até o bando saber o que faz. */
  function huntBeast() {
    const here = beastHere();
    if (!here) return { ok: false, msg: 'O rastro sumiu.' };
    const blocked = playerGate('beast_hunt');
    if (blocked) return blocked;
    const R = BEAST_RULES;
    return runTx('Caça a criatura', ['UVP_CRAFT_ENGINE', 'UVP_CREW_ENGINE'], (tx) => {
      const { beast: b, rec, atSea } = here;
      const cap = captainDisplayName();
      const o = huntOdds(b, rec, atSea);
      const how = rareRuns(b, rec) ? 'some' : o.how;
      const done = (lines, note) => {
        if (tx) tx.queueEvent('BEAST_HUNTED', { beastId: b.id, how, day: livingDay() }, { sourceEngine: 'UVP_CRAFT_ENGINE' });
        return { ok: true, hours: 4, how, lines, note };
      };
      freeMembers().forEach(m => { m.stamina = Math.max(0, (Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) - 15); });
      if (how === 'some') {
        writeBeast(b, { fled: rec.fled + 1 });
        return done([`${b.name} percebe antes. Quando ${cap} chega, só tem o rastro, e o rastro já está frio.`, `Um vulto, um barulho, e mais nada. ${b.name} não é o tipo de coisa que se pega na primeira vez.`], b.name + ' fugiu. Criatura rara só se alcança depois de estudada e perseguida mais de uma vez.');
      }
      if (how === 'vence') {
        const mat = BEAST_MATERIALS[b.family];
        const n = R.yield[b.tier];
        writeBeast(b, { hunted: livingDay() });
        addRaw(mat.id, n);
        moveAxis('fame', R.fame[b.tier]);
        const w = weaponInHand();
        if (w && Number(w.durability) > 0) { w.deeds = (Number(w.deeds) || 0) + 1; if (w.title) gainWeaponFame(w, R.fame[b.tier]); }
        if (!atSea) noteIslandStanding(state.islandCode, 3, 'O bando derrubou ' + b.name + ' perto daqui.', 'ajuda');
        safeLedger('CAÇA', b.name + ': +' + n + ' ' + mat.name.toLowerCase() + '.');
        return done([`Leva o dia, e o dia cobra. No fim, ${b.name} não levanta, e ninguém comemora alto.`, `${cap} acerta onde tinha de acertar. ${b.name} cai, e o silêncio que vem depois é maior do que ela.`], b.name + ' caiu: +' + n + ' ' + mat.name.toLowerCase() + ', fama +' + R.fame[b.tier] + '.');
      }
      const hurt = freeMembers().sort((x, y) => npcHash32(b.id + livingDay() + x.id) - npcHash32(b.id + livingDay() + y.id))[0];
      writeBeast(b, {});
      if (hurt) beastHits(b, atSea, hurt.name, tx);
      if (how === 'perde' || !hurt) beastHits(b, atSea, 'Capitão', tx);
      if (how === 'perde') moodMove('morale', -5);
      return done(how === 'perde' ? [`Não chega a ser uma luta. ${b.name} passa por cima do plano, do bando e de ${cap}, nessa ordem.`, `${cap} descobre o tamanho de ${b.name} do pior jeito. O bando volta carregando gente.`]
        : [`${b.name} sangra, recua e some. O bando também sangra, e não some.`, `Foi por pouco para os dois lados. ${b.name} vai embora mancando, e alguém do bando também.`],
      b.name + (how === 'perde' ? ' venceu' : ' escapou ferida') + '. Força do bando ' + Math.floor(o.mine) + ', a criatura pede ' + o.need + '.');
    });
  }

  // ---- 17. Jogos de taverna ----

  /** A mesa de hoje: jogo, adversário e o sinal que dá para ler. null = sem mesa. Só leitura. */
  function tableHere() {
    const G = TABLE_GAMES;
    const v = ensureState();
    if (!inPort() || !quietDays() || Math.floor(UVP_CLOCK.getMinute() / 60) < G.fromHour) return null;
    const day = livingDay();
    const t = v.econ.tables || {};
    const stake = getScaledPrice(G.stake);
    if (t.day === day || Number((t.closed || {})[state.islandCode]) > day || Number(state.meta.berries) < stake * 2) return null;
    const isl = islandByCode(state.islandCode);
    if (!isl || ISLAND_WELCOME[islandPosture(islandReputation(isl.code)).posture].closed) return null;
    const seed = livingSeed() + '|' + state.islandCode + '|' + day;
    const rnd = npcRng('mesa|' + seed);
    if (Math.floor(rnd() * G.everyDays) !== 0) return null;
    const range = regionRankRange(regionOfPlace(isl));
    const cap = rankIndex(captainRankNow());
    const top = RANK_TIERS[Math.max(rankIndex(range.min), Math.min(rankIndex(range.max), cap + 1))];
    const foe = (salt) => rollProceduralNpc(npcRng('mesa|' + salt + '|' + seed), { place: regionOfPlace(isl), forceKind: 'combatente', rankMin: range.min, rankMax: top });
    const a = foe('a');
    const game = ['braco', 'cartas', 'aposta'][Math.floor(rnd() * 3)];
    const base = { game, stake, a: a.name };
    if (game === 'braco') {
      const gap = rankIndex(a.rank) - cap;
      return Object.assign(base, { gap, sign: gap > 0 ? `${a.name} já derrubou três no braço de ferro e não suou. O pulso de ${a.name} é da largura de uma garrafa.` : gap === 0 ? `${a.name} apoia o cotovelo na mesa e procura alguém do mesmo tamanho. Olha para ${captainDisplayName()}.` : `${a.name} bate o cotovelo na mesa e chama qualquer um, com mais voz do que braço.` });
    }
    if (game === 'cartas') {
      const hand = ['fraca', 'media', 'forte'][Math.floor(rnd() * 3)];
      return Object.assign(base, { hand, sign: `Sobra uma cadeira na mesa de cartas. ${pickOne(G.tells[hand], rnd).split('{n}').join(a.name)}` });
    }
    const b = foe('b');
    const weak = rnd() < 0.5 ? 'a' : 'b';
    return Object.assign(base, { b: b.name, weak, sign: `No fundo da taverna abriram uma roda: ${a.name} contra ${b.name}, e as moedas já correm. ${pickOne(G.flaws, rnd).split('{n}').join(weak === 'a' ? a.name : b.name)}.` });
  }

  /** Joga uma vez. choice: 'braco'; 'pagar' | 'subir' | 'largar'; 'a' | 'b'. O resultado sai do que estava à vista. */
  function playTable(choice) {
    const t = tableHere();
    if (!t) return { ok: false, msg: 'A mesa já fechou.' };
    const fits = { braco: ['braco'], cartas: ['pagar', 'subir', 'largar'], aposta: ['a', 'b'] }[t.game];
    if (!fits.includes(choice)) return { ok: false, msg: 'Não é assim que se joga isso.' };
    const blocked = playerGate('table_game');
    if (blocked) return blocked;
    const G = TABLE_GAMES;
    return runTx('Jogo de taverna', ['UVP_ECON_ENGINE'], (tx) => {
      const v = ensureState();
      const cap = captainDisplayName();
      const old = v.econ.tables || {};
      const mult = t.game === 'braco' ? (t.gap < 0 || (t.gap === 0 && Number(v.combat.playerStamina) >= G.evenBreath) ? 1 : -1)
        : t.game === 'cartas' ? G.cards[t.hand][choice] : (choice === t.weak ? -1 : G.bet.win);
      const gain = Math.round(t.stake * mult);
      const won = gain > 0;
      const wins = Object.assign({}, old.wins, { [state.islandCode]: ((old.wins || {})[state.islandCode] || 0) + (won ? 1 : 0) });
      const closed = Object.assign({}, old.closed);
      const out = wins[state.islandCode] >= G.winsToClose;
      if (out) { wins[state.islandCode] = 0; closed[state.islandCode] = livingDay() + G.closedDays; noteIslandStanding(state.islandCode, G.standing, 'O bando limpou a mesa de jogo daqui vezes demais.', 'jogo'); }
      v.econ.tables = { day: livingDay(), wins, closed };
      state.meta.berries = Math.max(0, Number(state.meta.berries) + gain);
      if (t.game === 'braco') v.combat.playerStamina = clamp(Number(v.combat.playerStamina) - G.breath, 0, 100);
      safeLedger('TAVERNA', 'Jogo contra ' + t.a + ': ' + (won ? '+' : '-') + formatBerries(Math.abs(gain)) + '.');
      if (tx) tx.queueEvent('TABLE_PLAYED', { game: t.game, gain, code: state.islandCode, day: livingDay() }, { sourceEngine: 'UVP_ECON_ENGINE' });
      safeUpdateHeader();
      const lines = t.game === 'braco' ? (won ? [`A mesa range, o braço de ${t.a} desce devagar e encosta. Ninguém esperava, muito menos ${t.a}.`, `${cap} segura, espera e vira. ${t.a} ri, paga e pede outra caneca.`] : [`O braço de ${cap} encosta na madeira antes de a aposta esfriar.`, `${t.a} nem tira o cachimbo da boca. A mesa inteira finge que não viu.`])
        : t.game === 'cartas' ? (choice === 'largar' ? [`${cap} larga as cartas e a aposta. ${t.a} recolhe tudo sem mostrar o que tinha.`, `"Outro dia", diz ${cap}, e deixa a cadeira para o próximo.`] : won ? [`${t.a} vira as cartas com cara de quem já sabia. Não tinha nada.`, `${cap} puxa as moedas. ${t.a} olha para as próprias mãos, como se a culpa fosse delas.`] : [`${t.a} abre as cartas uma por uma, sem pressa. Era boa. Era muito boa.`, `A mão de ${cap} parecia melhor antes de ${t.a} mostrar a sua.`])
          : won ? [`Acaba rápido. Quem estava machucado cai, e quem reparou nisso vai receber.`, `${cap} confere as moedas enquanto a roda ainda discute se foi golpe baixo.`] : [`Quem levou o dinheiro de ${cap} cai de lado e não levanta. Estava à vista desde o começo.`, `A roda grita, a aposta some, e ${cap} lembra tarde do que tinha visto.`];
      return { ok: true, hours: 2, won, gain, lines, note: (won ? '+' : '-') + formatBerries(Math.abs(gain)) + ' na mesa.' + (out ? ' A casa pediu que o bando não volte à mesa por um bom tempo.' : '') };
    });
  }

  // ---- O dia, a cena e as telas ----

  /** Um dia de porto e de mar. Dentro da transação do relógio, chamado pelo dia do bando. */
  function stepPort(day, tx) {
    const c = ensureState().craft;
    if (c.shipOffer && day > c.shipOffer.until) c.shipOffer = null;
    if (c.order && day > c.order.readyDay + FORGE_ORDER.keepDays) {
      safeLedger('FORJA', 'Ninguém buscou ' + c.order.label.toLowerCase() + ', e o ferreiro vendeu a peça.');
      crewTell('encomenda|' + day, 'Chega um bilhete da forja: esperaram o que dava, e a encomenda foi vendida para pagar o carvão.');
      c.order = null;
    }
    const notes = [stepShipWork(tx), stepHold(day, tx), stepThief(day, tx)].concat(stepDeals(day, tx));
    if (inPort() && islandPosture(islandReputation(state.islandCode)).posture === 'Aliada' && detRand('estaleiro|' + day) * 100 < SHIP_CRAFT.occasion.yardPct) offerShip('estaleiro', tx);
    return notes.filter(Boolean);
  }

  /** Convites do porto e do mar para esta cena: o que não espera, mais um assunto por vez. sign é o que se vê antes de escolher. Só leitura. */
  /** O navio foi barrado: três saídas, e nenhuma de graça. */
  function seaOffers(op, cap) {
    const h = hailNow();
    if (!h) return [];
    const o = { first: true, rest: 1, rumo: 'Navio barrado', signTitle: 'Uma vela no caminho', sign: hailLines(h.kind, h)[npcHash32(h.npcId) % SEA_HAIL_LINES[h.kind].length] };
    const list = [op('cerco', 'cerco-lutar', 'cerco', 'lutar', Object.assign({ label: `Abrir as portinholas e lutar com ${h.npc.name}`, prioridade: 'O que é do outro navio', risco: 'Navio também afunda', preco: 'Casco, velas e canhões', outcome: `${cap} manda virar de lado.` }, o))];
    if (Number(state.meta.berries) >= h.toll) list.push(op('cerco', 'cerco-pagar', 'cerco', 'pagar', Object.assign({ label: `Pagar ${formatBerries(h.toll)} para passar`, prioridade: 'Ninguém se machuca', risco: 'Quem paga uma vez fica conhecido', preco: formatBerries(h.toll), outcome: `${cap} manda buscar a bolsa.` }, o)));
    const fast = Number(ensureState().craft.wear.rigging) >= SEA_FIGHT_RULES.hail.fleeRigging;
    list.push(op('cerco', 'cerco-fugir', 'cerco', 'fugir', Object.assign({ label: 'Soltar todas as velas e correr', prioridade: 'Chegar', risco: fast ? 'As velas dão conta' : 'Com essas velas, vai ter salva nas costas', preco: 'Um pouco do navio', outcome: `${cap} grita para soltar tudo.` }, o)));
    return list;
  }

  /** O saque de um navio e quem caiu: escolhas de depois da luta. */
  function foeOffers(op, cap) {
    const list = [];
    const s = spoilsNow();
    if (s && !s.pick) {
      const o = { first: true, rest: 1, rumo: 'Saque', signTitle: 'Porão aberto', sign: spoilsLines('ask')[npcHash32(s.npcId) % 2] };
      const say = { comida: ['Levar comida, água e remédio', 'Encher a despensa'], carga: ['Levar o aço e a pólvora', 'O que se vende e o que se usa'], cofre: ['Levar o cofre', 'Dinheiro na mão'] };
      spoilsChoices(s).forEach(c => list.push(op('saque', 'saque-' + c.id, 'saque', c.id, Object.assign({ label: say[c.id][0], prioridade: say[c.id][1], risco: 'O resto vai para o fundo', preco: c.what, outcome: `${cap} aponta, e o bando carrega.` }, o))));
    } else if (s) {
      const o = { first: true, rest: 1, rumo: 'Divisão', signTitle: 'A divisão', sign: spoilsLines('divide')[npcHash32(s.npcId) % 2] };
      [['igual', 'Dividir em partes iguais', 'Um bando contente', 'Metade fica com cada um, não com o navio'], ['navio', 'Guardar tudo para o navio', 'Porão e cofre cheios', 'O bando trabalhou de graça'], ['lutou', 'Dar mais a quem mais lutou', 'Coragem que se paga', 'Quem ficou atrás não esquece']]
        .forEach(([id, label, prioridade, risco]) => list.push(op('divisao', 'divisao-' + id, 'divisao', id, Object.assign({ label, prioridade, risco, preco: 'O que cada um acha do capitão', outcome: `${cap} chama todo mundo.` }, o))));
    }
    const b = beatenNow();
    if (!b) return list;
    const n = b.npc.name;
    const o = { first: true, rest: 1, rumo: 'Quem caiu', signTitle: 'Depois da luta', sign: fateLines('ask', n)[npcHash32(b.npcId) % 2] };
    const say = {
      soltar: { label: `Soltar ${n}`, prioridade: 'Um inimigo a menos, talvez', risco: 'Voltar a ver essa pessoa', preco: 'Parte do bando acha fraqueza' },
      prender: { label: `Prender ${n} no porão`, prioridade: 'Decidir com calma', risco: b.side === 'marinha' ? 'A Marinha vem buscar os seus' : 'Preso procura saída', preco: 'Uma boca a mais' },
      recrutar: { label: `Chamar ${n} para o bando`, prioridade: 'Quem luta assim faz falta', risco: 'Dormir perto de quem bateu em todo mundo', preco: 'Uma prova antes de embarcar' },
      entregar: { label: `Entregar ${n} à Marinha`, prioridade: 'A recompensa do cartaz', risco: 'Outros piratas vão saber', preco: 'O que o bando acha disso' }
    };
    fateChoices(b).forEach(id => list.push(op('derrotado', 'derrotado-' + id, 'derrotado', id, Object.assign({ outcome: `${cap} decide.` }, say[id], o))));
    return list;
  }

  function portOffers(scene) {
    const cap = captainDisplayName();
    const urgent = [];
    const op = (key, id, act, choice, o) => Object.assign({ key, id: 'porto-' + id, rest: 4, outcome: `${cap} decide ir.`, engineAction: { type: 'port_act', act, choice } }, o);
    const offer = shipOfferNow();
    if (offer) {
      const cls = SHIP_CRAFT.classes.find(x => x.id === offer.classId);
      const yard = offer.kind === 'estaleiro';
      const o = { first: true, rest: 1, rumo: 'Um navio maior', signTitle: 'Um navio sem dono', sign: yard ? `O mestre do estaleiro leva ${cap} até o fundo da doca. O ${offer.name} foi feito para alguém que não voltou, e a ilha prefere ver o casco com quem ajudou.` : `O ${offer.name} ficou à deriva, sem ninguém para dizer de quem é. É maior que o ${state.meta.shipName}, e todo mundo já reparou.` };
      if (Number(state.meta.berries) >= offer.price) urgent.push(op('navio-novo', 'navio-ficar', 'navio', 'ficar', Object.assign({ label: `Passar o bando para o ${offer.name}`, prioridade: cls.label, risco: 'As obras do antigo ficam para trás', preco: yard ? 'Um cofre inteiro e uma despedida' : 'Uma despedida', outcome: `${cap} põe a mão no casco do ${offer.name}.` }, o)));
      if (!yard) urgent.push(op('navio-novo', 'navio-vender', 'navio', 'vender', Object.assign({ label: `Vender o ${offer.name} a quem não pergunta`, prioridade: 'Dinheiro na mão', risco: 'Outro desses demora a aparecer', preco: 'O navio que podia ter sido', outcome: `${cap} manda procurar comprador.` }, o)));
      urgent.push(op('navio-novo', 'navio-largar', 'navio', 'largar', Object.assign({ label: `Ficar com o ${state.meta.shipName}`, prioridade: 'Casa é casa', risco: 'Outro desses demora a aparecer', preco: 'Nada hoje', outcome: `${cap} balança a cabeça.` }, o)));
    }
    urgent.push(...seaOffers(op, cap), ...foeOffers(op, cap));
    const close = dealToClose();
    if (close) urgent.push(op('entrega', 'entrega', 'entrega', '', { first: true, rest: 1, label: `Entregar o que ${close.deal.who} espera`, rumo: 'Palavra dada', prioridade: 'O pagamento combinado', risco: 'Nenhum, se estiver tudo ali', preco: 'O que foi prometido', outcome: `${cap} procura quem combinou a entrega.` }));
    const thief = thiefHere();
    if (thief) urgent.push(op('ladrao', 'ladrao', 'ladrao', '', { first: true, rest: 1, label: `Ir atrás de quem levou a ${thief.name}`, rumo: 'O que é seu', prioridade: 'Antes que saia da ilha', risco: 'Quem rouba arma sabe usar', preco: 'Uma briga', outcome: `${cap} pergunta de porta em porta.` }));
    const vet = unnamedVeteran();
    if (vet) {
      const o = { first: true, rest: 6, rumo: 'Uma arma com história', signTitle: 'O bando repara', sign: `A arma na mão de ${cap} já passou por briga demais para continuar sendo só uma arma. Alguém do bando pergunta se ela não vai ter nome.`, prioridade: 'O nome fica', preco: 'Virar assunto', risco: 'Arma com nome atrai mão leve' };
      vet.names.forEach((n, i) => urgent.push(op('batismo', 'batismo-' + i, 'batismo', n, Object.assign({}, o, { label: `Chamar a arma de ${n}`, outcome: `${cap} olha para a lâmina, para o cabo e para o bando.` }))));
      urgent.push(op('batismo', 'batismo-nao', 'batismo', '', Object.assign({}, o, { label: 'Deixar a arma sem nome', prioridade: 'Ferro é ferro', risco: 'Nenhum', outcome: `${cap} dá de ombros.` })));
    }
    urgent.push(...rivalOffers(op, cap));
    const duel = challengerHere();
    if (duel) {
      const o = { rest: 3, rumo: 'Duelo', signTitle: 'Um desafio', sign: duel.sign };
      urgent.push(op('duelo', 'duelo-aceitar', 'duelo', 'aceitar', Object.assign({ label: `Aceitar o duelo com ${duel.npc.name}`, prioridade: 'Só os dois, e a palavra de cada um', risco: 'O bando fica de fora, aconteça o que acontecer', preco: 'Chamar ajuda ou correr mancha o nome', outcome: `${cap} aceita.` }, o)));
      urgent.push(op('duelo', 'duelo-recusar', 'duelo', 'recusar', Object.assign({ label: `Recusar o duelo com ${duel.npc.name}`, prioridade: 'Ninguém se machuca hoje', risco: 'Vão falar, e parte do bando também', preco: 'Um pouco do nome', outcome: `${cap} balança a cabeça.` }, o)));
    }
    const groups = [];
    if (quietDays()) {
      const chief = chiefOffers(op, cap);
      const slow = (o) => ['licao', 'chefe-preparo'].includes(o.key);
      const l = lessonToday();
      if (l) chief.push(op('licao', 'licao', 'licao', '', { rest: 6, label: `Treinar o que ficou da luta com ${l.from}`, rumo: 'Lição', prioridade: 'Aprender a ' + CHIEF_RULES.lesson.kinds[l.kind].label, risco: 'Nenhum, só demora', preco: 'Umas horas, muitas vezes', outcome: `${cap} acha um canto vazio.` }));
      // O encontro e a luta não esperam; o preparo e a lição revezam com o resto do porto.
      urgent.push(...chief.filter(o => !slow(o)));
      if (chief.some(slow)) groups.push(chief.filter(slow));
    }
    const deal = dealHere();
    if (deal) {
      const T = DEAL_TEXT[deal.kind];
      groups.push([op('trato', 'trato', 'trato', '', { label: dealSay(T.label, deal), rumo: 'Trabalho', prioridade: 'Um pagamento honesto', risco: dealSay(T.risk, deal), preco: deal.kind === 'carga' ? 'Espaço no porão' : 'A palavra do bando', outcome: `${cap} ouve até o fim antes de responder.`, signTitle: 'Alguém com um pedido', sign: dealSay(T.signs[npcHash32(deal.key) % T.signs.length], deal) })]);
    }
    const seen = beastHere();
    if (seen) {
      const { beast: b, rec, atSea } = seen;
      const odds = huntOdds(b, rec, atSea).how;
      const o = { signTitle: 'Um rastro', sign: rec.study ? `${b.warningSigns} O bando já sabe o que isso quer dizer: ${b.name}.` : `${b.warningSigns} Alguém mais velho diz um nome baixo: ${b.name}.`, rumo: 'Uma criatura por perto' };
      const list = [];
      if (rec.study < BEAST_RULES.studySteps) list.push(op('fera', 'fera-estudar', 'fera', 'estudar', Object.assign({ label: `Observar ${b.name} de longe`, prioridade: 'Saber com o que se lida', risco: rec.study ? 'Chegar perto demais' : 'Voltar sem ver nada', preco: 'Umas horas em silêncio', outcome: `${cap} manda todo mundo falar baixo.` }, o)));
      list.push(op('fera', 'fera-cacar', 'fera', 'cacar', Object.assign({ label: `Caçar ${b.name}`, prioridade: BEAST_MATERIALS[b.family].name + ' e fama', risco: odds === 'vence' ? 'Dá para encarar, com cuidado' : odds === 'escapa' ? 'Alguém vai voltar ferido' : 'É grande demais para este bando', preco: 'O fôlego de todo mundo', outcome: `${cap} divide o bando e segue o rastro.` }, o)));
      groups.push(list);
    }
    const t = tableHere();
    if (t) {
      const o = { signTitle: 'Na taverna', sign: t.sign, rumo: 'Jogo', preco: 'A aposta da mesa' };
      groups.push(t.game === 'braco' ? [op('mesa', 'braco', 'mesa', 'braco', Object.assign({ label: `Medir o braço com ${t.a}`, prioridade: 'Umas moedas e o respeito da mesa', risco: 'Perder na frente de todo mundo', outcome: `${cap} puxa a cadeira e apoia o cotovelo.` }, o))]
        : t.game === 'cartas' ? [op('mesa', 'cartas-pagar', 'mesa', 'pagar', Object.assign({ label: `Pagar para ver as cartas de ${t.a}`, prioridade: 'Quem fala demais costuma esconder pouco', risco: 'Ser verdade', outcome: `${cap} empurra as moedas para o meio.` }, o)), op('mesa', 'cartas-subir', 'mesa', 'subir', Object.assign({ label: `Dobrar a aposta contra ${t.a}`, prioridade: 'Fazer o outro largar', risco: 'Perder o dobro', outcome: `${cap} dobra a aposta sem olhar as cartas.` }, o)), op('mesa', 'cartas-largar', 'mesa', 'largar', Object.assign({ label: 'Largar as cartas', prioridade: 'Perder pouco', risco: 'Nunca saber', outcome: `${cap} fecha as cartas na mesa.` }, o))]
          : [op('mesa', 'aposta-a', 'mesa', 'a', Object.assign({ label: `Apostar em ${t.a}`, prioridade: 'Ler a luta antes dela', risco: 'Ter olhado para a pessoa errada', outcome: `${cap} põe as moedas na mão de quem recolhe.` }, o)), op('mesa', 'aposta-b', 'mesa', 'b', Object.assign({ label: `Apostar em ${t.b}`, prioridade: 'Ler a luta antes dela', risco: 'Ter olhado para a pessoa errada', outcome: `${cap} põe as moedas na mão de quem recolhe.` }, o))]);
    }
    return urgent.concat(groups.length ? groups[(Number(scene) || 0) % groups.length] : []);
  }

  /** Uma escolha do porto ou do mar pedida na cena. Devolve frases (`lines`), nota e, se virou luta, quem está na frente. */
  function portAct(ea) {
    if (ea.act === 'navio') return answerShipOffer(ea.choice);
    if (ea.act === 'entrega') return closeDeal();
    if (ea.act === 'ladrao') return chaseThief();
    if (ea.act === 'batismo') return nameWeapon(ea.choice);
    if (ea.act === 'duelo') return answerDuel(ea.choice);
    if (ea.act === 'chefe') return chiefAct(ea.choice);
    if (ea.act === 'rival') return rivalAct(ea.choice);
    if (ea.act === 'licao') return practiceLesson();
    if (ea.act === 'cerco') return answerHail(ea.choice);
    if (ea.act === 'derrotado') return decideFate(ea.choice);
    if (ea.act === 'saque') return pickSpoils(ea.choice);
    if (ea.act === 'divisao') return shareSpoils(ea.choice);
    if (ea.act === 'trato') return takeDeal();
    if (ea.act === 'fera') return ea.choice === 'estudar' ? studyBeast() : huntBeast();
    if (ea.act === 'mesa') return playTable(ea.choice);
    return { ok: false, msg: 'Isso não se resolve no porto.' };
  }

  /** Navio, forja e porão para a tela. Só leitura. */
  function portView() {
    const s = shipNow();
    const isl = s && s.work ? islandByCode(s.work.code) : null;
    return {
      ship: s ? { name: s.name, label: s.cls.label, hold: s.cls.hold, work: s.work ? { label: SHIP_CRAFT.parts[s.work.part].label, left: s.work.left, place: isl ? isl.name : '', here: inPort() && s.work.code === state.islandCode } : null, parts: Object.keys(SHIP_CRAFT.parts).map(shipWorkQuote) } : null,
      forge: forgeView(), trade: tradeView(), hold: holdView()
    };
  }

  window.UVP_EQUIPMENT_ENGINE = Object.freeze({
    version: '1.0.0',
    slots: ['arma', 'defesa', 'acessorio'],
    getState: () => ensureGear(),
    listInventory,
    instanceEffect,
    getGearBoost,
    acquire: acquireItem,
    equip: equipItem,
    unequip: unequipSlot,
    memberGear,
    holderOf: (instId) => gearHolder(ensureGear(), instId),
    useConsumable,
    shopStock,
    buy: buyItem,
    sellValue,
    sell: sellItem,
    repairCost,
    repair: repairItem,
    forgePlan,
    forgeUpgrade,
    lootPick,
    grantSeaFind,
    itemForClass,
    locationRankRange,
    narrationList: gearNarrationList,
    describeForNarration: describeGearForNarration,
    codexItems: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.codexItemsPool(opts) : []),
    bearerSpecialEffects
  });

  // --------
  // NPCs CONHECIDOS (UVP_NPC_ENGINE) — Pacote N
  // --------
  // state.npcs é o único registro de pessoas que o capitão conhece (encontro ou boato). Os
  // perfis vêm do banco (NPC_BANK) ou do gerador (rollProceduralNpc), ambos no módulo 02. Todo
  // NPC encontrado fica salvo e pode voltar; nada é descartado por teto. Escrita só via runTx.
  // O estado próprio (relação com o bando do Chapéu de Palha e aparições raras) mora em
  // enginesV6.npcWorld.

  function npcDataReady() {
    return typeof NPC_BANK !== 'undefined' && typeof npcRecordFrom === 'function';
  }

  function ensureNpcWorld() {
    const v = ensureState();
    if (!v) return null;
    if (!v.npcWorld || typeof v.npcWorld !== 'object') v.npcWorld = {};
    const w = v.npcWorld;
    if (!w.strawHat || typeof w.strawHat !== 'object') {
      w.strawHat = { relation: (typeof STRAW_HAT_RELATION_RULES !== 'undefined') ? STRAW_HAT_RELATION_RULES.start : 'neutro', history: [] };
    }
    if (!Array.isArray(w.strawHat.history)) w.strawHat.history = [];
    if (!Array.isArray(w.rareAppearances)) w.rareAppearances = [];
    if (typeof state !== 'undefined' && state && !Array.isArray(state.npcs)) state.npcs = [];
    return w;
  }

  function knownNpcs() {
    return (typeof state !== 'undefined' && state && Array.isArray(state.npcs)) ? state.npcs : [];
  }

  /** Registro de uma pessoa conhecida pelo id (ou nome exato). */
  function findKnownNpc(idOrName) {
    const key = String(idOrName || '').trim();
    if (!key) return null;
    const up = key.toUpperCase();
    return knownNpcs().find(n => n && String(n.id || '').toUpperCase() === up)
      || knownNpcs().find(n => n && String(n.name || '').toLowerCase() === key.toLowerCase()) || null;
  }

  function npcIsDead(id) {
    const k = String(id || '').toUpperCase();
    if (window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.isActorDead === 'function' && window.UVP_WORLD_SYNC.isActorDead(k)) return true;
    const rec = findKnownNpc(k);
    return Boolean(rec && rec.alive === false);
  }

  function npcHistory(rec, day, text) {
    if (!Array.isArray(rec.historyLog)) rec.historyLog = [];
    rec.historyLog.unshift({ day, text });
    if (rec.historyLog.length > 12) rec.historyLog.length = 12;
  }

  /** Alguns ofícios recebem melhor ou pior a raça do capitão (RACES[].rules.meet). Vale um passo, e só na primeira vez. */
  function firstLook(rec, day) {
    const race = captainRace();
    const job = rec.origin === 'Canônico' ? null : npcProfessionIdOf(rec);
    const step = race.rules.meet.likes.includes(job) ? 1 : race.rules.meet.dislikes.includes(job) ? -1 : 0;
    if (!step) return;
    rec.relationScore = clampNpcRelation(step);
    rec.relation = npcRelationLabel(rec.relationScore);
    npcHistory(rec, day, step > 0 ? 'Gostou de ver um ' + race.name + ' no porto.' : 'Torceu o nariz para um ' + race.name + '.');
  }

  /**
   * Encontro com uma pessoa: entra em state.npcs (ou é atualizada, se já era conhecida).
   * Boato vira conhecido; a memória guarda dia, lugar e quantas vezes se viram.
   * @param {object|string} src entrada do NPC_BANK, id do banco ou perfil de rollProceduralNpc
   * @param {{id?: string, island?: string, islandCode?: string, sea?: string, subPlaceId?: string, subPlaceName?: string, memoryNote?: string}} at
   * @returns {{ok: boolean, npc?: object, isNew?: boolean, msg?: string}}
   */
  function meetNpc(src, at) {
    if (!npcDataReady()) return { ok: false, msg: 'Banco de NPCs indisponível.' };
    const entry = typeof src === 'string'
      ? (npcBankById(src) || (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.toNpcEntry(src) : null))
      : src;
    if (!entry || !entry.name) return { ok: false, msg: 'Pessoa desconhecida.' };
    const a = at || {};
    const id = (entry.id && (npcBankById(entry.id) || entry.codexNpc)) ? entry.id : String(a.id || '');
    if (!id) return { ok: false, msg: 'NPC gerado sem id.' };
    if (npcIsDead(id)) return { ok: false, msg: entry.name + ' está morto e não volta.' };
    return runTx('Encontro com NPC', ['UVP_NPC_ENGINE', 'UVP_LOCATION_PRESENCE_ENGINE'], (tx) => {
      ensureNpcWorld();
      const day = Number(state.worldDay) || 1;
      let rec = findKnownNpc(id);
      const isNew = !rec;
      if (isNew) {
        rec = npcRecordFrom(entry, Object.assign({}, a, { id, day, status: 'conhecido' }));
        if (entry.codexNpc) {
          rec.codexId = entry.id;
          rec.race = entry.race || 'COR-RAC-01';
          rec.faction = entry.faction || 'Independente';
          rec.procedural = false;
        }
        state.npcs.push(rec);
        npcHistory(rec, day, 'Primeiro encontro' + (a.island ? ' em ' + a.island : '') + '.');
        firstLook(rec, day);
      } else {
        const wasRumor = rec.status === 'rumor';
        rec.status = 'conhecido';
        rec.lastSeenDay = day;
        if (!rec.firstSeenDay) rec.firstSeenDay = day;
        rec.timesMet = (Number(rec.timesMet) || 0) + 1;
        ['island', 'islandCode', 'sea', 'subPlaceId', 'subPlaceName'].forEach(k => { if (a[k]) rec[k] = a[k]; });
        if (a.memoryNote) rec.memoryNote = a.memoryNote;
        else if (wasRumor) rec.memoryNote = 'O boato era verdade: encontrado no dia ' + day + (a.island ? ' em ' + a.island : '') + '.';
        npcHistory(rec, day, wasRumor ? 'Deixou de ser boato' + (a.island ? ' em ' + a.island : '') + '.' : 'Reencontro' + (a.island ? ' em ' + a.island : '') + '.');
      }
      if (!rec.goal) giveNpcGoal(rec, day);
      // Onde o encontro aconteceu vale por um tempo (a cena); depois a rotina manda de novo.
      if (a.subPlaceId || a.subPlaceName) rec.metAt = { day, minute: UVP_CLOCK.getMinute(), subPlaceId: a.subPlaceId || null, subPlaceName: a.subPlaceName || null };
      if (tx) tx.queueEvent('NPC_MET', { npcId: rec.id, isNew, bankId: rec.bankId || null, islandCode: rec.islandCode || null }, { sourceEngine: 'UVP_NPC_ENGINE' });
      return { ok: true, npc: rec, isNew };
    });
  }

  /**
   * Muda a relação com uma pessoa conhecida na escala -5..+5. O rótulo em texto é derivado.
   * Exige motivo (vai para o histórico) e recusa mortos e boatos.
   * @param {string} id id do NPC em state.npcs
   * @param {number} delta passos na escala (inteiro, -3..+3 por acontecimento)
   * @param {string} reason o que aconteceu
   * @returns {{ok: boolean, npc?: object, score?: number, relation?: string, previous?: string, msg?: string}}
   */
  function adjustNpcRelation(id, delta, reason) {
    if (!npcDataReady()) return { ok: false, msg: 'Banco de NPCs indisponível.' };
    const rec = findKnownNpc(id);
    if (!rec) return { ok: false, msg: 'Pessoa não conhecida.' };
    if (npcIsDead(rec.id)) return { ok: false, msg: rec.name + ' está morto.' };
    if (rec.status === 'rumor') return { ok: false, msg: 'Ainda é só um boato: encontre ' + rec.name + ' antes.' };
    const why = String(reason || '').trim();
    if (!why) return { ok: false, msg: 'A relação só muda com um motivo.' };
    const step = Math.round(Number(delta) || 0);
    if (!step) return { ok: false, msg: 'Nada mudou.' };
    if (Math.abs(step) > 3) return { ok: false, msg: 'Um acontecimento só move a relação até 3 passos.' };
    return runTx('Relação com NPC', ['UVP_NPC_ENGINE'], (tx) => {
      const prevScore = typeof rec.relationScore === 'number' ? rec.relationScore : npcRelationScoreFor(rec.relation);
      const previous = npcRelationLabel(prevScore);
      rec.relationScore = clampNpcRelation(prevScore + step);
      rec.relation = npcRelationLabel(rec.relationScore);
      npcHistory(rec, Number(state.worldDay) || 1, why.slice(0, 120));
      if (tx) tx.queueEvent('NPC_RELATION_CHANGED', { npcId: rec.id, from: previous, to: rec.relation, score: rec.relationScore }, { sourceEngine: 'UVP_NPC_ENGINE' });
      return { ok: true, npc: rec, score: rec.relationScore, relation: rec.relation, previous };
    });
  }

  /**
   * Boato sobre alguém do banco: entra em state.npcs como rumor (sem ficha) se ainda não é conhecido.
   * @returns {{ok: boolean, npc?: object, isNew?: boolean, msg?: string}}
   */
  function hearRumor(bankId, note) {
    if (!npcDataReady()) return { ok: false, msg: 'Banco de NPCs indisponível.' };
    const entry = npcBankById(bankId) || (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.toNpcEntry(bankId) : null);
    if (!entry) return { ok: false, msg: 'Figura desconhecida: ' + bankId };
    const prev = findKnownNpc(entry.id);
    if (prev) return { ok: true, npc: prev, isNew: false };
    return runTx('Boato sobre NPC', ['UVP_NPC_ENGINE'], () => {
      const rec = npcRecordFrom(entry, { id: entry.id, status: 'rumor', day: Number(state.worldDay) || 1, memoryNote: note || '' });
      if (entry.codexNpc) { rec.codexId = entry.id; rec.race = entry.race || 'COR-RAC-01'; rec.faction = entry.faction || 'Independente'; rec.procedural = false; }
      state.npcs.push(rec);
      return { ok: true, npc: rec, isNew: true };
    });
  }

  /**
   * Um civil vira combatente pela história (treino, despertar, tragédia). A mudança fica salva.
   * Crianças continuam civis; o rank fica dentro da faixa da região onde a pessoa está.
   * @param {string} id
   * @param {{classId: string, subclass?: string, affinityId?: (string|null), rank?: string, reason: string}} opts
   */
  function promoteToCombatant(id, opts) {
    const o = opts || {};
    const rec = findKnownNpc(id);
    if (!rec) return { ok: false, msg: 'Pessoa não encontrada no dossiê.' };
    if (rec.kind !== 'civil') return { ok: false, msg: rec.name + ' já é combatente.' };
    if (rec.ageGroup === 'crianca') return { ok: false, msg: 'Crianças continuam civis.' };
    if (!String(o.reason || '').trim()) return { ok: false, msg: 'A mudança precisa de um motivo na história.' };
    const cls = (typeof CREW_CLASSES !== 'undefined') ? CREW_CLASSES.find(c => c.id === o.classId && !c.captainOnly) : null;
    if (!cls) return { ok: false, msg: 'Classe inválida para um combatente.' };
    const subclass = o.subclass && cls.subclasses.includes(o.subclass) ? o.subclass : cls.subclasses[0];
    if (o.affinityId && !(typeof POWER_SYSTEMS_12 !== 'undefined' && POWER_SYSTEMS_12.some(s => s.id === o.affinityId))) {
      return { ok: false, msg: 'Afinidade desconhecida.' };
    }
    const place = rec.islandCode ? (getDb() && (getDb().locations || []).find(l => l.id === rec.islandCode)) || rec.sea : (rec.sea || 'Mar do Leste');
    const rank = clampRankToRegion(o.rank || 'E', place || 'Mar do Leste');
    const gate = rulesGateCheck('Promover NPC a combatente', { npcId: rec.id, classId: cls.id, rank });
    if (gate && gate.ok === false) return gate;
    return runTx('Civil vira combatente', ['UVP_NPC_ENGINE'], (tx) => {
      applyCombatantChange(rec, cls, subclass, o.affinityId || rec.affinityId || null, rank, String(o.reason).trim(), Number(state.worldDay) || 1, tx);
      return { ok: true, npc: rec };
    });
  }

  /** Um caminho só para o civil que vira combatente (história ou meta de vida). Roda em transação. */
  function applyCombatantChange(rec, cls, subclass, affinityId, rank, reason, day, tx) {
    rec.kind = 'combatente';
    rec.combatant = true;
    rec.profession = '';
    rec.classId = cls.id;
    rec.subclass = subclass;
    rec.crewClass = cls.label + '/' + subclass;
    rec.role = rec.crewClass;
    rec.affinityId = affinityId;
    rec.rank = rank;
    rec.tier = rank;
    rec.stage = npcStageForRank(rank, Boolean(rec.affinityId || rec.akumaType));
    rec.promoted = true;
    rec.routineOverride = null;
    npcHistory(rec, day, 'Virou ' + rec.crewClass + ': ' + reason);
    if (tx) tx.queueEvent('NPC_BECAME_COMBATANT', { npcId: rec.id, classId: cls.id, rank }, { sourceEngine: 'UVP_NPC_ENGINE' });
  }

  /** Relação atual do bando do Chapéu de Palha com o jogador. */
  function strawHatRelation() {
    const w = ensureNpcWorld();
    return w ? w.strawHat.relation : 'neutro';
  }

  /**
   * Muda a relação com o bando do Chapéu de Palha. Inimizade só com motivo forte
   * (STRAW_HAT_RELATION_RULES.strongMotives).
   */
  function setStrawHatRelation(next, motive) {
    if (typeof strawHatRelationAllowed !== 'function') return { ok: false, msg: 'Regras do bando indisponíveis.' };
    const check = strawHatRelationAllowed(next, motive);
    if (!check.ok) return { ok: false, msg: check.reason };
    return runTx('Relação com o bando do Chapéu de Palha', ['UVP_NPC_ENGINE'], (tx) => {
      const w = ensureNpcWorld();
      const prev = w.strawHat.relation;
      w.strawHat.relation = next;
      w.strawHat.history.unshift({ day: Number(state.worldDay) || 1, from: prev, to: next, motive: motive || '' });
      if (w.strawHat.history.length > 30) w.strawHat.history.length = 30;
      if (tx) tx.queueEvent('STRAW_HAT_RELATION_CHANGED', { from: prev, to: next, motive: motive || '' }, { sourceEngine: 'UVP_NPC_ENGINE' });
      return { ok: true, relation: next, previous: prev };
    });
  }

  /** Pode acontecer uma aparição rara neste arco? (regra de RARE_APPEARANCE_RULES) */
  function canRareAppear(arc) {
    const w = ensureNpcWorld();
    if (!w || typeof rareAppearanceAllowed !== 'function') return { ok: false, reason: 'Estado indisponível.' };
    return rareAppearanceAllowed(w.rareAppearances, arc);
  }

  /**
   * Registra uma aparição rara (o gatilho é do mundo vivo). Recusa se a regra do arco não deixa.
   * @param {string} eventId id de RARE_APPEARANCE_EVENTS
   * @param {number} arc arco atual
   */
  function recordRareAppearance(eventId, arc) {
    const ev = (typeof RARE_APPEARANCE_EVENTS !== 'undefined') ? RARE_APPEARANCE_EVENTS.find(e => e.id === eventId) : null;
    if (!ev) return { ok: false, msg: 'Evento raro desconhecido: ' + eventId };
    const check = canRareAppear(arc);
    if (!check.ok) return { ok: false, msg: check.reason };
    return runTx('Aparição rara', ['UVP_NPC_ENGINE'], (tx) => {
      const w = ensureNpcWorld();
      const entry = { eventId: ev.id, arc: Number(arc) || 1, day: Number(state.worldDay) || 1, region: ev.region, figures: ev.figures.slice() };
      w.rareAppearances.push(entry);
      if (tx) tx.queueEvent('RARE_APPEARANCE', entry, { sourceEngine: 'UVP_NPC_ENGINE' });
      return { ok: true, appearance: entry };
    });
  }

  /** Perfil de combate de uma pessoa (registro conhecido ou entrada do banco), ou null. */
  function npcCombatProfile(actorId) {
    if (!npcDataReady()) return null;
    const rec = findKnownNpc(actorId);
    if (rec && (rec.rank || rec.kind === 'civil')) return rec;
    return npcBankById(actorId);
  }

  /** Notas dos 5 eixos de uma pessoa pelo rank e afinidade (módulo 02: npcAxisLetters). */
  function npcActorLetters(actorId) {
    const prof = npcCombatProfile(actorId);
    return prof ? npcAxisLetters(prof, stepLetter) : null;
  }

  function affinityText(n) {
    const parts = [];
    if (n.akumaType) parts.push('Fruta do Diabo (' + n.akumaType + ')');
    const sys = n.affinityId && typeof POWER_SYSTEMS_12 !== 'undefined' ? POWER_SYSTEMS_12.find(s => s.id === n.affinityId) : null;
    if (sys) parts.push(sys.label);
    return parts.join(' + ');
  }

  /**
   * Ficha do dossiê: quem foi encontrado mostra classe, afinidade, rank, região e técnicas vistas;
   * boato mostra só o que se conta no porto.
   * @returns {{title: string, lines: string[], tier: string, origin: string, techniques: string[]}}
   */
  function dossierCard(n) {
    const known = n.status !== 'rumor';
    const lines = [];
    const bank = n.bankId && typeof npcBankById === 'function' ? npcBankById(n.bankId) : null;
    if (!known) {
      lines.push('Boato: ' + (bank ? bank.role : (n.summary || n.role || 'alguém de quem se fala nos portos')));
      if (bank) lines.push('Dizem que anda pelo ' + bank.regionBase + '.');
      return { title: n.name, lines, tier: '?', origin: n.origin || 'Original', techniques: [] };
    }
    const who = n.kind === 'civil' ? capitalizeFirst(n.profession || n.role || 'Morador') : (n.crewClass || n.role || 'Combatente');
    lines.push(who + (n.culture && n.culture !== 'Sem tradição' ? ' · ' + n.culture : ''));
    const aff = affinityText(n);
    const way = typeof npcPathOf === 'function' ? npcPathOf(n) : null;
    if (n.kind === 'civil' && bank && bank.gift) lines.push('Dom: ' + bank.gift + (aff ? ' · ' + aff : '') + (bank.rank ? ' · Rank ' + bank.rank : ''));
    else if (aff) lines.push('Afinidade: ' + aff + (way ? ' · ' + way.name : '') + (n.stage ? ' (' + (way ? powerStageName(n.affinityId, n.stage) : 'estágio ' + n.stage) + ')' : ''));
    if (bank) lines.push(bank.role);
    lines.push('Visto por último no dia ' + (n.lastSeenDay || 1) + (n.island ? ' em ' + n.island : '') + ' · ' + (n.alive === false ? 'morto' : 'vivo') + ' · relação ' + (n.relation || 'neutro') + (typeof n.relationScore === 'number' ? ' (' + (n.relationScore > 0 ? '+' : '') + n.relationScore + ')' : ''));
    if (n.memoryNote) lines.push(n.memoryNote);
    const techniques = (typeof npcTechniques === 'function' ? npcTechniques(n) : []).map(t => t.name);
    return { title: n.name, lines, tier: n.kind === 'civil' ? '—' : (n.rank || '—'), origin: n.origin || 'Original', techniques };
  }

  /**
   * Descrição curta de uma pessoa para a prosa (sem números): profissão ou função de luta e tradição.
   * @returns {string} ex.: "pescadora", "espadachim de Clãs de Selos"
   */
  function npcPresenceLabel(idOrName) {
    const n = findKnownNpc(idOrName) || (typeof npcBankById === 'function' ? npcBankById(idOrName) : null);
    if (!n || n.status === 'rumor') return '';
    // Quem tem cargo público é visto pela farda, não pelo jeito de lutar.
    if (n.office) return String(n.role || '').replace(/^./, c => c.toLowerCase());
    if (n.kind === 'civil') return String(n.profession || '').toLowerCase();
    const job = classWordFor(n.subclass || n.crewClass, n.gender).toLowerCase();
    // A prosa fala da tradição da ilha, nunca do nome da obra de origem entre parênteses.
    const from = traditionPhrase(n.culture);
    return job + (from ? ' ' + from : '');
  }

  /** Pessoas na cena como "Nome (descrição)" para o pedido de narração (sem rank nem números). */
  function narrationProfiles(ids) {
    return (ids || []).map(id => {
      const n = findKnownNpc(id);
      if (!n || n.status === 'rumor' || n.alive === false) return null;
      const label = npcPresenceLabel(id);
      return n.name + (label ? ' (' + label + ')' : '');
    }).filter(Boolean);
  }


  // --------
  // VIDA DAS PESSOAS (Pacote V, etapa 5): meta que anda por dia e termina, rotina por hora e maré,
  // lembrança do que viram o bando fazer. Regras e tabelas no módulo 02 (NPC_ROUTINES, NPC_GOALS).
  // Só pessoas conhecidas (state.npcs, vivas, fora de boato). Tudo pela semente e pelo dia.
  // --------
  const _placesByIsland = new Map();

  /** A pessoa vive no mundo (não morreu e já foi encontrada)? */
  function npcLives(rec) {
    return Boolean(rec && rec.alive !== false && rec.status !== 'rumor' && !npcIsDead(rec.id));
  }

  /** Região onde a pessoa mora agora (ilha do atlas; sem ilha, o mar do registro). */
  function npcRegionOf(rec) {
    const isl = rec && rec.islandCode ? islandByCode(rec.islandCode) : null;
    const place = isl || (rec && (rec.sea || rec.regionBase)) || 'Mar do Leste';
    return typeof regionOfPlace === 'function' ? regionOfPlace(place) : String(place);
  }

  /** Lugares de cena de uma ilha do atlas (esqueleto puro, guardado por código). */
  function placesOfIsland(code) {
    if (!code) return [];
    if (_placesByIsland.has(code)) return _placesByIsland.get(code);
    const isl = islandByCode(code);
    const list = isl && typeof islandPlaceSkeleton === 'function' ? islandPlaceSkeleton(isl) : [];
    _placesByIsland.set(code, list);
    return list;
  }

  /** Papel de um lugar já montado pela tela (id `<código>-P<n>` ou nome do papel). */
  function roleIdOfPlace(p) {
    if (p && p.roleId) return p.roleId;
    const k = PLACE_TEMPLATES_BY_ROLE.findIndex(t => t.role === (p && p.role));
    return k >= 0 ? PLACE_ROLE_IDS[k] : null;
  }

  /** Porto em tempo difícil para o comércio: bloqueio na região ou choque de preço ativo na ilha. */
  function islandHardTimes(code, region, day) {
    if (region && blockadeOn(region, day)) return true;
    const v = ensureState();
    const isl = code && v && v.econ && v.econ.islands ? v.econ.islands[code] : null;
    return Boolean(isl && Array.isArray(isl.shocks) && isl.shocks.some(sh => (Number(sh.mult) || 1) > 1
      && (Number(sh.fromDay) || 0) <= day && (sh.untilDay === null || sh.untilDay === undefined || sh.untilDay >= day)));
  }

  /**
   * Onde a pessoa está agora, pela rotina, pela hora e pela maré do relógio único.
   * @param {object} rec registro de state.npcs (ou agente do UVP_NPC_BRAIN)
   * @param {{minute?: number, tide?: object, places?: object[], islandCode?: string}} [opts]
   *   places: lugares que a tela já montou (sem eles, o esqueleto da ilha da pessoa)
   * @returns {{at: string, routine: string, away: boolean, offIsland: boolean, placeId: (string|null), placeName: (string|null), label: string}}
   */
  function npcPlaceNow(rec, opts) {
    const o = opts || {};
    const minute = Number.isFinite(Number(o.minute)) ? Number(o.minute) : UVP_CLOCK.getMinute();
    const tide = o.tide || currentTide();
    const met = rec && rec.metAt;
    if (met && met.day === livingDay() && minute >= met.minute && minute - met.minute < NPC_GOAL_TUNING.metStayMinutes) {
      return { at: 'encontro', routine: npcRoutineIdOf(rec), away: false, offIsland: false, placeId: met.subPlaceId, placeName: met.subPlaceName, label: met.subPlaceName || 'Onde foi encontrado' };
    }
    const w = npcWhereAt(rec, minute, tide);
    if (w.away) return { at: w.at, routine: w.routine, away: true, offIsland: w.offIsland, placeId: null, placeName: w.label, label: w.label };
    const given = Array.isArray(o.places) && o.places.length ? o.places.map(p => Object.assign({}, p, { roleId: roleIdOfPlace(p) })) : null;
    const places = given || placesOfIsland(o.islandCode || (rec && rec.islandCode));
    const p = typeof islandPlaceForRole === 'function' ? islandPlaceForRole(places, w.at) : null;
    return { at: w.at, routine: w.routine, away: false, offIsland: false, placeId: p ? String(p.id) : null, placeName: p ? String(p.name) : null, label: p ? String(p.name) : w.at };
  }

  /** Meta nova para quem não tem (encontro, save antigo ou fim do descanso). Roda em transação. */
  function giveNpcGoal(rec, day) {
    rec.goal = npcGoalFor(rec, livingSeed(), day);
    npcHistory(rec, day, 'Meta: ' + rec.goal.label + '.');
    return rec.goal;
  }

  /** Muda a pessoa para outra ilha do mesmo mar (pela semente). Devolve a ilha nova ou null. */
  function moveNpcIsland(rec, day) {
    if (typeof ALL_ISLANDS === 'undefined' || typeof regionOfPlace !== 'function') return null;
    const region = npcRegionOf(rec);
    const opts = ALL_ISLANDS.filter(i => i && i.code !== rec.islandCode && regionOfPlace(i) === region
      && !(window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.isLocationDestroyed === 'function' && window.UVP_WORLD_SYNC.isLocationDestroyed(i.code)));
    if (!opts.length) return null;
    const isl = opts[npcHash32(livingSeed() + '|muda|' + rec.id + '|' + day) % opts.length];
    rec.island = isl.name;
    rec.islandCode = isl.code;
    rec.sea = isl.sea || rec.sea;
    rec.subPlaceId = '';
    rec.subPlaceName = '';
    return isl;
  }

  /** Civil que juntou coragem e embarcou como pirata: vira combatente da faixa mínima do mar e sai da ilha. */
  function npcBecomesPirate(rec, day, tx) {
    const region = npcRegionOf(rec);
    const rnd = npcRng(livingSeed() + '|pirata|' + rec.id + '|' + day);
    const clsId = npcPickWeighted(rnd, NPC_TUNING.combatantClassWeights);
    const cls = CREW_CLASSES.find(c => c.id === clsId) || CREW_CLASSES.find(c => c.id === 'combatente');
    const subclass = npcPick(rnd, cls.subclasses);
    const rank = regionRankRange(region).min;
    const from = rec.island || region;
    applyCombatantChange(rec, cls, subclass, rec.affinityId || null, rank, 'embarcou num navio pirata saindo de ' + from, day, tx);
    rec.island = '';
    rec.islandCode = '';
    rec.subPlaceId = '';
    rec.subPlaceName = '';
    rec.memoryNote = 'Embarcou como pirata no dia ' + day + ', saindo de ' + from + '.';
    return rec.name + ' embarcou num navio pirata como ' + rec.crewClass;
  }

  /** Treino concluído: sobe um rank, sem passar do teto do mar onde está. */
  function npcRankUp(rec) {
    const region = npcRegionOf(rec);
    const cur = normalizeRankLabel(rec.rank) || 'E';
    const next = RANK_TIERS[Math.min(RANK_TIERS.length - 1, rankIndex(cur) + 1)];
    const capped = clampRankToRegion(next, region);
    if (rankIndex(capped) <= rankIndex(cur)) return rec.name + ' treinou, mas já está no teto de força do ' + region;
    rec.rank = capped;
    rec.tier = capped;
    rec.stage = npcStageForRank(capped, Boolean(rec.affinityId || rec.akumaType));
    return rec.name + ' treinou e subiu para o rank ' + capped;
  }

  /** Fim de uma meta: o efeito, a lembrança, o histórico e o boato de cais. */
  function finishNpcGoal(rec, outcome, day, tx) {
    const goal = rec.goal;
    const g = NPC_GOALS[goal.id];
    const effect = outcome === 'concluida' ? g.win : g.lose;
    const fromIsland = rec.island || '';
    const fromCode = rec.islandCode || '';
    const region = npcRegionOf(rec);
    const lower = (t) => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);
    let text;
    if (effect === 'quita') {
      text = rec.name + ' quitou a dívida antiga';
      rec.memoryNote = 'Quitou a dívida no dia ' + day + '.';
    } else if (effect === 'foge') {
      const isl = moveNpcIsland(rec, day);
      text = rec.name + ' fugiu da dívida' + (isl ? ' e foi parar em ' + isl.name : ' e se esconde pela ilha');
      if (isl) rec.memoryNote = 'Fugiu de ' + fromIsland + ' por causa de uma dívida (dia ' + day + ').';
    } else if (effect === 'abre_banca') {
      rec.routineOverride = 'comerciante';
      rec.business = true;
      text = rec.name + ' abriu a própria banca';
      rec.memoryNote = 'Tem banca própria desde o dia ' + day + '.';
    } else if (effect === 'muda') {
      const isl = moveNpcIsland(rec, day);
      text = isl ? rec.name + ' juntou o preço da passagem e foi viver em ' + isl.name : rec.name + ' juntou a passagem, mas não achou barco para outra ilha';
      if (isl) rec.memoryNote = 'Mudou de ' + fromIsland + ' para ' + isl.name + ' no dia ' + day + '.';
    } else if (effect === 'pirata') {
      text = npcBecomesPirate(rec, day, tx);
    } else if (effect === 'rank') {
      text = npcRankUp(rec);
    } else if (effect === 'desiste') {
      text = rec.name + ' desistiu de ' + lower(goal.label);
    } else {
      text = rec.name + ' conseguiu ' + lower(goal.label);
    }
    npcHistory(rec, day, text + '.');
    if (!Array.isArray(rec.goalHistory)) rec.goalHistory = [];
    rec.goalHistory.unshift({ id: goal.id, label: goal.label, outcome, effect, day });
    if (rec.goalHistory.length > NPC_GOAL_TUNING.historyKept) rec.goalHistory.length = NPC_GOAL_TUNING.historyKept;
    rec.goal = null;
    if (g.public && fromIsland) {
      if (!Array.isArray(state.rumors)) state.rumors = [];
      const line = text + '.';
      state.rumors.unshift({ day, source: 'Cais de ' + fromIsland, trueVersion: line, spreadVersion: pro50DistortRumor(line, 1), state: 'fresco', region, deliveryDay: day, npcId: rec.id, islandCode: fromCode || null });
      if (state.rumors.length > 30) state.rumors.length = 30;
    }
    if (tx) tx.queueEvent('NPC_GOAL_ENDED', { npcId: rec.id, goal: goal.id, outcome, effect, day }, { sourceEngine: 'UVP_NPC_ENGINE' });
    return { npcId: rec.id, goal: goal.id, outcome, effect, text };
  }

  /**
   * Um dia na vida de quem o capitão conhece (dentro de advanceDays): meta para quem não tem (depois do
   * descanso), passo do dia com tempo e porto da região, fim com efeito real.
   * @returns {Array<{npcId: string, goal: string, outcome: string, effect: string, text: string}>} metas que terminaram
   */
  function stepNpcLifeDay(day, tx) {
    const seed = livingSeed();
    const ended = [];
    const badByRegion = {};
    knownNpcs().forEach(rec => {
      if (!npcLives(rec)) return;
      if (!rec.goal || !NPC_GOALS[rec.goal.id]) {
        const last = Array.isArray(rec.goalHistory) ? rec.goalHistory[0] : null;
        if (last && day - last.day < NPC_GOAL_TUNING.restDays) return;
        giveNpcGoal(rec, day);
        return;
      }
      const region = npcRegionOf(rec);
      if (badByRegion[region] === undefined) badByRegion[region] = NPC_GOAL_TUNING.badSeaWeather.includes(weatherIn(region, day).kind);
      const r = npcGoalDay(rec.goal, rec, { seed, day, badWeather: badByRegion[region], islandShock: islandHardTimes(rec.islandCode, region, day), forcedSetback: Boolean(rec.goal.pendingSetback) });
      rec.goal.progress = r.progress;
      rec.goal.setbacks = r.setbacks;
      rec.goal.lastChange = r.change;
      rec.goal.lastDay = day;
      if (r.why) rec.goal.lastWhy = r.why;
      delete rec.goal.pendingSetback;
      if (r.outcome) ended.push(finishNpcGoal(rec, r.outcome, day, tx));
    });
    return ended;
  }

  /**
   * Quem conhece o bando e estava na ilha (não no mar) viu o ato: lembra dele, e a relação anda pelo
   * povo do ato (DEED_TYPES). Só ato visto na hora; ato descoberto depois não tem testemunha nova.
   */
  function npcWitnessDeed(deed, def, day) {
    if (!deed.code || deed.discovered) return [];
    const T = NPC_GOAL_TUNING;
    const povo = Number(def.povo) || 0;
    const step = povo >= T.witnessGoodAt ? 1 : povo <= 2 * T.witnessBadAt ? -2 : povo <= T.witnessBadAt ? -1 : 0;
    const seen = [];
    knownNpcs().forEach(rec => {
      if (!npcLives(rec) || rec.islandCode !== deed.code) return;
      if (npcPlaceNow(rec).offIsland) return;
      if (!Array.isArray(rec.witnessed)) rec.witnessed = [];
      if (rec.witnessed.some(w => w.deedId === deed.id)) return;
      rec.witnessed.unshift({ deedId: deed.id, day, kind: deed.kind, text: deed.verdade });
      if (rec.witnessed.length > T.witnessKept) rec.witnessed.length = T.witnessKept;
      if (step) {
        const prev = typeof rec.relationScore === 'number' ? rec.relationScore : npcRelationScoreFor(rec.relation);
        rec.relationScore = clampNpcRelation(prev + step);
        rec.relation = npcRelationLabel(rec.relationScore);
      }
      npcHistory(rec, day, 'Viu: ' + deed.verdade);
      seen.push(rec.id);
    });
    return seen;
  }

  /**
   * Um acontecimento na ilha chega a quem mora lá: vira lembrança, e o grave atrasa a meta (recuo no
   * próximo dia). Chamado pela propagação de evento (módulo 09).
   * @param {{code?: string, island?: string, title: string, severity?: number}} ev
   */
  function hearOfEvent(ev) {
    const e = ev || {};
    const title = String(e.title || '').trim();
    if (!title) return { ok: false, msg: 'Acontecimento sem título.' };
    return runTx('Pessoas sabem de: ' + title.slice(0, 40), ['UVP_NPC_ENGINE'], () => {
      const day = livingDay();
      const heard = [];
      knownNpcs().forEach(rec => {
        if (!npcLives(rec)) return;
        const here = (e.code && rec.islandCode === e.code) || (e.island && rec.island === e.island);
        if (!here) return;
        npcHistory(rec, day, 'Soube de "' + title.slice(0, 90) + '".');
        if ((Number(e.severity) || 0) >= NPC_GOAL_TUNING.eventSetbackSeverity && rec.goal) rec.goal.pendingSetback = true;
        heard.push(rec.id);
      });
      return { ok: true, heard };
    });
  }

  /** Leitura para narrador e tela: meta, metas passadas, onde está agora e o que viu do bando. */
  function npcAgendaOf(id) {
    const rec = findKnownNpc(id);
    if (!rec) return null;
    const g = rec.goal && NPC_GOALS[rec.goal.id] ? rec.goal : null;
    return {
      id: rec.id,
      name: rec.name,
      goal: g ? { id: g.id, label: g.label, progress: g.progress, steps: g.steps, setbacks: g.setbacks, sinceDay: g.startDay, lastChange: g.lastChange || null } : null,
      goalHistory: (rec.goalHistory || []).slice(),
      now: npcLives(rec) && rec.islandCode ? npcPlaceNow(rec) : null,
      witnessed: (rec.witnessed || []).slice(),
      relation: rec.relation
    };
  }

  // ---- Pessoas em cena (Pacote G, etapa 4) ----

  /** Número do arco do jogador, para as regras "uma por arco". Depois do arco 5, um a cada 60 dias. */
  function currentArcNumber() {
    const v = ensureState();
    if (!v.arc1 || v.arc1.status !== 'concluido') return 1;
    const a = v.arcs || {};
    const n = Number(String(a.current || '').replace('arc', ''));
    if (n) return n;
    return a.arcs && a.arcs.arc5 && a.arcs.arc5.status === 'concluido' ? 6 + Math.floor(livingDay() / 60) : 2;
  }

  /**
   * Um ato do capitão pesa na relação com quem o sofreu ou recebeu. Só com gente que ele conhece, e um
   * ato de cada tipo por dia. Roda dentro da transação do ato (favor, combate).
   * @returns {object|null} resultado de adjustNpcRelation, ou null quando nada muda
   */
  function applyDeedToRelation(actorId, act) {
    const def = NPC_RELATION_ACTS[act];
    const rec = findKnownNpc(actorId);
    if (!def || !rec || rec.status === 'rumor' || npcIsDead(rec.id)) return null;
    const day = livingDay();
    if (!rec.actDays || typeof rec.actDays !== 'object') rec.actDays = {};
    if (rec.actDays[act] === day) return null;
    rec.actDays[act] = day;
    const bank = npcBankById(rec.bankId || rec.id);
    if (act === 'golpe' && bank && bank.strawHat) setStrawHatRelation('inimigo', 'feriu_um_membro');
    const r = adjustNpcRelation(rec.id, def.delta, def.text);
    return r.ok ? r : null;
  }

  /** Quem recebeu um favor conta de alguém da região que o capitão ainda não conhece. */
  function rumorFrom(npcId) {
    const rec = findKnownNpc(npcId);
    if (!rec) return { ok: false, msg: 'Ninguém para contar.' };
    return rumorBy(rec.id, rec.name);
  }

  /** Uma rodada paga na taverna: alguém de lá fala de um nome da região. */
  function tavernRound() {
    return rumorBy('taverna|' + (state.islandCode || ''), 'Uma mesa de taverna');
  }

  /** Um nome da região que o capitão ainda não conhece, contado por alguém (um por fonte e por dia). */
  function rumorBy(key, who) {
    if (!npcDataReady()) return { ok: false, msg: 'Ninguém para contar.' };
    const region = hereRegion();
    const pool = NPC_BANK.filter(e => e.regionBase === region && !e.strawHat && !e.common && !findKnownNpc(e.id) && !npcIsDead(e.id) && !cultureFigureAway(e.id));
    if (!pool.length) return { ok: false, msg: 'Nenhum nome novo nesta região.' };
    const pick = pool[npcHash32('conta|' + livingSeed() + '|' + key + '|' + livingDay()) % pool.length];
    const r = hearRumor(pick.id, who + ' contou no dia ' + livingDay() + '.');
    return r.ok ? { ok: true, npc: r.npc, from: who } : r;
  }

  /** Quem o capitão conhece e morava numa ilha que deixou de existir passa a viver no porto de refúgio. */
  function evacuateKnown(fromCode, toCode) {
    const to = atlasIsland(toCode);
    if (!to) return 0;
    const moved = knownNpcs().filter(n => n.islandCode === fromCode && !npcIsDead(n.id));
    moved.forEach(n => {
      n.islandCode = to.code; n.island = to.name; n.sea = to.sea;
      npcHistory(n, livingDay(), 'Fugiu para ' + to.name + ' quando a ilha caiu.');
    });
    return moved.length;
  }

  const inPort = () => { const v = ensureState(); return Boolean(state.islandCode) && !(v.voyage && v.voyage.active); };

  /** Aparição rara em curso na ilha do capitão, com o texto da cena. Só leitura. */
  function rareEventHere(acting) {
    const w = ensureNpcWorld();
    const act = w && w.rareActive;
    if (!act || act.code !== state.islandCode || !inPort() || state.meta.sceneNumber - (acting ? 1 : 0) > act.untilScene) return null;
    const ev = RARE_APPEARANCE_EVENTS.find(e => e.id === act.eventId);
    return ev ? { id: ev.id, title: ev.title, figures: ev.figures, relic: ev.relic || null, untilScene: act.untilScene, ...RARE_APPEARANCE_SCENES[ev.id] } : null;
  }

  /**
   * Passo de cena: encerra a aparição que passou e, na região certa, pode começar uma nova
   * (regras de RARE_APPEARANCE_RULES; sorteio pela semente da campanha).
   * @returns {string|null} id da aparição que começou agora
   */
  function peopleSceneTick(sceneNumber) {
    const w = ensureNpcWorld();
    if (!w) return null;
    if (w.rareActive && (sceneNumber > w.rareActive.untilScene || w.rareActive.code !== state.islandCode)) w.rareActive = null;
    const arc = currentArcNumber();
    if (w.rareActive || !inPort() || !canRareAppear(arc).ok) return null;
    const R = RARE_APPEARANCE_RULES;
    const roll = npcHash32('rara|' + livingSeed() + '|' + arc + '|' + sceneNumber);
    if (roll % 100 >= R.sceneChancePct) return null;
    const region = hereRegion();
    const seen = new Set(w.rareAppearances.map(e => e.eventId));
    const pool = RARE_APPEARANCE_EVENTS.filter(e => e.region === region && !seen.has(e.id) && !e.figures.some(id => npcIsDead(id) || cultureFigureAbsent(id) || cultureFigureAway(id)));
    if (!pool.length) return null;
    const ev = pool[(roll >>> 8) % pool.length];
    const [min, max] = R.scenes;
    const started = runTx('Aparição rara começa: ' + ev.title, ['UVP_NPC_ENGINE'], () => {
      const r = recordRareAppearance(ev.id, arc);
      if (r.ok) ensureNpcWorld().rareActive = { eventId: ev.id, code: state.islandCode, untilScene: sceneNumber + min + (roll >>> 16) % (max - min + 1) - 1 };
      return r;
    });
    return started.ok ? ev.id : null;
  }

  /** O capitão chega perto de quem está de passagem: conhece a pessoa (ou guarda a relíquia). */
  function actOnRare() {
    const blocked = playerGate('rare_meet');
    if (blocked) return blocked;
    // O número da cena já andou quando a escolha vale: ela foi oferecida na cena anterior.
    const ev = rareEventHere(true);
    if (!ev) return { ok: false, msg: 'Quem estava de passagem já foi embora.' };
    return runTx('Aparição rara: ' + ev.title, ['UVP_NPC_ENGINE', 'UVP_EQUIPMENT_ENGINE'], () => {
      const isl = atlasIsland(state.islandCode);
      let note;
      if (ev.relic) {
        // Relíquia: ninguém aparece em pessoa; fica o boato do dono e uma peça amaldiçoada no baú.
        ev.figures.forEach(id => hearRumor(id, 'Dono da relíquia achada em ' + isl.name + '.'));
        const max = rankIndex(locationRankRange(currentLocId()).max);
        const pool = ensureItemsCatalog().filter(i => !i.curated && i.system === 'energia_amaldicoada' && rankIndex(i.tier) <= max)
          .sort((a, b) => rankIndex(b.tier) - rankIndex(a.tier) || a.id.localeCompare(b.id));
        const got = pool.length ? acquireItem(pool[0].id, { source: ev.relic }) : null;
        note = ev.relic + ' guardado a bordo.' + (got && got.ok ? ' Peça no baú: ' + got.name + ' (' + got.rank + ').' : '');
      } else {
        const names = ev.figures.map(id => {
          const m = meetNpc(id, { island: isl.name, islandCode: isl.code, sea: isl.sea, memoryNote: 'De passagem por ' + isl.name + ': ' + ev.title + '.' });
          if (m.ok) adjustNpcRelation(m.npc.id, 1, 'Conversa de passagem em ' + isl.name + '.');
          return m.ok ? m.npc.name : null;
        }).filter(Boolean);
        note = 'Conheceu ' + names.join(' e ') + '.';
      }
      ensureNpcWorld().rareActive = null;
      return { ok: true, eventId: ev.id, prose: ev.after, note };
    });
  }

  /** O marco do Chapéu de Palha que acontece agora na ilha do capitão (uma escolha por marco). */
  function strawHatHere() {
    if (!inPort()) return null;
    const w = ensureNpcWorld();
    const day = livingDay();
    const S = STRAW_HAT_SCENE;
    const m = strawHatSchedule(livingSeed()).find(x => x.code === state.islandCode && day >= x.day - S.daysBefore && day <= x.day + S.daysAfter);
    if (!m || (w.strawHat.acts || []).some(a => a.n === m.n)) return null;
    const marines = presenceIn(hereRegion()).some(p => p.id === 'fac-mar');
    return { ...m, choices: Object.keys(S.choices).filter(id => !S.choices[id].marine || marines) };
  }

  /**
   * O próximo marco já anunciado, quando ainda dá tempo de chegar: aliado recebe convite para qualquer
   * mar; os outros seguem o boato só dentro da própria região. Só leitura.
   */
  function strawHatAhead() {
    if (!inPort()) return null;
    const v = ensureState();
    const w = ensureNpcWorld();
    const L = ensureLiving();
    const m = strawHatSchedule(livingSeed())[L.strawHat.done];
    if (!m || L.strawHat.noticed !== m.n || !m.code || m.code === state.islandCode || w.strawHat.refused === m.n) return null;
    const ally = w.strawHat.relation === 'aliado';
    const sameRegion = m.region === hereRegion();
    if (window.UVP_WORLD_SYNC.isLocationDestroyed(m.code)) return null;
    if (!sameRegion && (!ally || !v.arc1 || v.arc1.status !== 'concluido')) return null;
    if (weatherHere().region && portClosedIn(weatherHere().region)) return null;
    // Aliado manda o convite com uma Agulha Eterna dentro.
    const plan = planVoyage(null, m.code, { guide: ally });
    const untilDay = m.day + STRAW_HAT_SCENE.daysAfter;
    if (!plan.ok || plan.block || livingDay() + plan.days > untilDay) return null;
    return { n: m.n, title: m.title, code: m.code, name: atlasIsland(m.code).name, region: m.region, untilDay, days: plan.days, invited: ally };
  }

  /**
   * A escolha do capitão num marco do bando (STRAW_HAT_SCENE), a viagem até ele ('ir') ou a recusa do
   * convite ('recusar', que não piora nada). O resultado central do marco nunca muda.
   */
  function actWithStrawHat(choice) {
    const blocked = playerGate('straw_hat');
    if (blocked) return blocked;
    if (choice === 'ir' || choice === 'recusar') {
      const ahead = strawHatAhead();
      if (!ahead) return { ok: false, msg: 'Não dá mais tempo de chegar.' };
      if (choice === 'recusar') {
        return runTx('Convite do Chapéu de Palha recusado', ['UVP_NPC_ENGINE'], () => {
          ensureNpcWorld().strawHat.refused = ahead.n;
          return { ok: true, prose: 'O recado volta com um pedido de desculpas e uma garrafa. Do outro lado, ninguém leva a mal.', note: 'Convite recusado; a relação não mudou.' };
        });
      }
      const go = startVoyage(null, ahead.code, false, { guide: ahead.invited });
      return go.ok ? { ok: true, voyage: go.voyage, prose: 'A proa vira para ' + ahead.name + ', atrás de um chapéu de palha.', note: 'Viagem para ' + ahead.name + '.' } : go;
    }
    const def = STRAW_HAT_SCENE.choices[choice];
    const m = strawHatHere();
    if (!def || !m || !m.choices.includes(choice)) return { ok: false, msg: 'O bando do chapéu de palha não está nesta ilha.' };
    return runTx('Chapéu de Palha (' + choice + '): ' + m.title, ['UVP_NPC_ENGINE', 'UVP_LIVING_WORLD', 'UVP_ECON_ENGINE'], () => {
      const w = ensureNpcWorld();
      const isl = atlasIsland(m.code);
      const before = w.strawHat.relation;
      const notes = [];
      // Quem já navega com o garoto do chapéu nesta altura da história é conhecido em pessoa.
      const crew = strawHatMembers().filter(e => e.strawHat.joinsAt <= m.n && !npcIsDead(e.id));
      const met = crew.slice(0, 1).concat(crew.slice(1).slice(-1));
      met.forEach(e => meetNpc(e, { island: isl.name, islandCode: isl.code, sea: isl.sea, memoryNote: m.title + ', em ' + isl.name + '.' }));
      if (met.length) notes.push('Conheceu ' + met.map(e => e.name).join(' e ') + '.');
      const ally = before === 'aliado';
      const motive = def.motive || (ally ? def.betrayalIfAlly : null);
      const step = ally && def.stepIfAlly ? def.stepIfAlly : (def.step || 0);
      const next = motive ? 'inimigo' : strawHatNextRelation(before, step);
      if (next !== before) {
        const rel = setStrawHatRelation(next, motive || choice);
        if (!rel.ok) return rel;
        met.forEach(e => adjustNpcRelation(e.id, motive ? -3 : step, m.title + '.'));
        notes.push('Relação com o bando do Chapéu de Palha: ' + next + '.');
      }
      if (def.supplies) { state.meta.supplies = Math.max(5, (Number(state.meta.supplies) || 0) - def.supplies); notes.push('Mantimentos: -' + def.supplies + '%.'); }
      if (def.profit) {
        const gain = interventionProfit(m.region) * def.profit;
        state.meta.berries = (Number(state.meta.berries) || 0) + gain;
        safeLedger('OPORTUNIDADE', 'Ganho em ' + isl.name + ' (' + m.title + '): +' + formatBerries(gain) + '.');
        notes.push('+' + formatBerries(gain) + '.');
      }
      if (def.deed) recordDeed({ kind: def.deed, code: m.code, region: m.region, key: 'chapeu-' + m.n, oficial: 'a gente do lugar' });
      if (!Array.isArray(w.strawHat.acts)) w.strawHat.acts = [];
      w.strawHat.acts.push({ n: m.n, choice, day: livingDay(), code: m.code });
      // Marco que já saiu no jornal ganha uma nota à parte; o que ainda vai sair leva o bando junto.
      const rec = ensureLiving().strawHat.log.find(x => x.n === m.n);
      if (rec) {
        rec.player = choice;
        if (def.news) reportMove('Jornal do Morgans', { regiao: m.region, islandName: isl.name, code: m.code, tipo: 'MARCO' }, strawHatPlayerNews(choice, m.region), true, livingDay(), 2, 'faccao', 1);
      }
      return { ok: true, n: m.n, choice, relation: next, prose: def.after, note: notes.join(' ') };
    });
  }

  function openPromises() { return (Array.isArray(state.promises) ? state.promises : []).filter(p => p && !p.done && p.npcId); }

  /**
   * A palavra que cabe nesta ilha agora: a que dá para cumprir, ou o pedido de alguém que gosta do
   * capitão, ou a ajuda de um amigo quando o bando não tem nada. Só leitura.
   * @returns {{keep: object|null, ask: {npcId: string, name: string, errand: object}|null, help?: {npcId: string, name: string}}}
   */
  function wordHere() {
    if (!inPort()) return { keep: null, ask: null };
    const open = openPromises();
    const H = PROMISE_RULES.help;
    const purse = Number(state.meta.berries) || 0;
    const keep = open.find(p => p.code === state.islandCode && p.away && !npcIsDead(p.npcId) && (p.errand !== 'ajuda' || purse >= p.back)) || null;
    if (keep || open.length >= PROMISE_RULES.maxOpen) return { keep, ask: null };
    const day = livingDay();
    // Bando sem nada e um amigo por perto: ele ajuda, e vai querer de volta.
    const broke = purse < H.needBerries && (Number(state.meta.supplies) || 0) < H.needSupplies;
    const friend = broke ? knownNpcs().find(x => x.status !== 'rumor' && x.ageGroup !== 'crianca' && x.islandCode === state.islandCode && !npcIsDead(x.id) && Number(x.relationScore) >= H.minRelation
      && !open.some(p => p.npcId === x.id || p.errand === 'ajuda') && !(state.crew || []).some(c => c && (c.npcId === x.id || c.id === x.id))) : null;
    if (friend) return { keep: null, ask: null, help: { npcId: friend.id, name: friend.name } };
    const who = knownNpcs().find(x => x.status !== 'rumor' && x.islandCode === state.islandCode && !npcIsDead(x.id)
      && Number(x.relationScore) >= PROMISE_RULES.minRelation && x.wordDay !== day && !open.some(p => p.npcId === x.id)
      && !(state.crew || []).some(c => c && (c.npcId === x.id || c.id === x.id)));
    if (!who) return { keep: null, ask: null };
    const errand = PROMISE_RULES.errands[npcHash32('palavra|' + livingSeed() + '|' + who.id + '|' + (Number(who.wordsKept) || 0)) % PROMISE_RULES.errands.length];
    return { keep: null, ask: { npcId: who.id, name: who.name, errand } };
  }

  /** O capitão dá a palavra ('dar'), aceita a ajuda de um amigo ('ajuda') ou volta com o que deve ('cumprir'). */
  function giveWord(choice) {
    const blocked = playerGate('give_word');
    if (blocked) return blocked;
    const here = wordHere();
    const day = livingDay();
    if (choice === 'dar' && here.ask) {
      const { npcId, name, errand } = here.ask;
      return runTx('Palavra dada a ' + name, ['UVP_NPC_ENGINE', 'UVP_SOCIAL_MEMORY'], () => {
        const isl = atlasIsland(state.islandCode);
        if (!Array.isArray(state.promises)) state.promises = [];
        const title = errand.title.replace('{quem}', name).replace('{ilha}', isl.name);
        const p = { id: 'PALAVRA-' + day + '-' + npcId, npcId, npc: name, code: isl.code, errand: errand.id, title, madeDay: day, dueDay: day + PROMISE_RULES.dueDays, away: false, status: 'aberta', done: false };
        state.promises.unshift(p);
        findKnownNpc(npcId).wordDay = day;
        logSocialEvent({ kind: 'promessa', actorId: npcId, locationId: isl.code, note: 'O capitão prometeu ' + title + '.' });
        return { ok: true, promise: p, prose: name + ' estende a mão. O capitão aperta, e agora é palavra dada.', note: 'Promessa: ' + title + ', em até ' + PROMISE_RULES.dueDays + ' dias.' };
      });
    }
    if (choice === 'ajuda' && here.help) {
      const { npcId, name } = here.help;
      return runTx('Ajuda de ' + name, ['UVP_NPC_ENGINE', 'UVP_SOCIAL_MEMORY'], () => {
        const H = PROMISE_RULES.help;
        const isl = atlasIsland(state.islandCode);
        if (!Array.isArray(state.promises)) state.promises = [];
        const p = { id: 'FAVOR-' + day + '-' + npcId, npcId, npc: name, code: isl.code, errand: 'ajuda', back: H.back, title: H.title.replace('{quem}', name).replace('{ilha}', isl.name), madeDay: day, dueDay: day + H.dueDays, away: true, status: 'aberta', done: false };
        state.promises.unshift(p);
        state.meta.berries = (Number(state.meta.berries) || 0) + H.berries;
        state.meta.supplies = Math.min(100, (Number(state.meta.supplies) || 0) + H.supplies);
        logSocialEvent({ kind: 'divida', actorId: npcId, locationId: isl.code, weight: -1, note: name + ' ajudou o bando e espera de volta.' });
        return { ok: true, promise: p, prose: name + ' abre a despensa, separa um tanto e diz o preço de volta sem levantar a voz.', note: 'Ajuda de ' + name + ': +' + formatBerries(H.berries) + ' e +' + H.supplies + '% de mantimentos. Devolver ' + formatBerries(H.back) + ' em até ' + H.dueDays + ' dias.' };
      });
    }
    if (choice === 'cumprir' && here.keep && here.keep.errand === 'ajuda') {
      return runTx('Favor devolvido', ['UVP_NPC_ENGINE', 'UVP_SOCIAL_MEMORY'], () => {
        const p = here.keep;
        p.done = true; p.status = 'cumprida'; p.keptDay = day;
        state.meta.berries -= p.back;
        const rec = findKnownNpc(p.npcId);
        if (rec) rec.wordsKept = (Number(rec.wordsKept) || 0) + 1;
        logSocialEvent({ kind: 'favor', actorId: p.npcId, locationId: p.code, note: 'O capitão devolveu a ajuda de ' + p.npc + '.' });
        return { ok: true, promise: p, prose: PROMISE_RULES.help.kept.replace('{quem}', p.npc), note: 'Favor devolvido a ' + p.npc + ': -' + formatBerries(p.back) + '.' };
      });
    }
    if (choice === 'cumprir' && here.keep) {
      return runTx('Palavra cumprida', ['UVP_NPC_ENGINE', 'UVP_SOCIAL_MEMORY'], () => {
        const p = here.keep;
        p.done = true; p.status = 'cumprida'; p.keptDay = day;
        const rec = findKnownNpc(p.npcId);
        if (rec) { rec.wordsKept = (Number(rec.wordsKept) || 0) + 1; rec.wordDay = day; }
        state.meta.supplies = Math.max(5, (Number(state.meta.supplies) || 0) - PROMISE_RULES.supplies);
        logSocialEvent({ kind: 'favor', actorId: p.npcId, locationId: p.code, note: 'O capitão cumpriu a palavra: ' + p.title + '.' });
        const errand = PROMISE_RULES.errands.find(x => x.id === p.errand);
        return { ok: true, promise: p, prose: errand.kept.replace('{quem}', p.npc), note: 'Palavra cumprida com ' + p.npc + '. Mantimentos: -' + PROMISE_RULES.supplies + '%.' };
      });
    }
    return { ok: false, msg: 'Ninguém aqui espera a palavra do capitão agora.' };
  }

  /** Passo diário: marca quem já saiu da ilha, lembra do favor perto do prazo e quebra a promessa que passou dele e da folga. */
  function stepPromises(day, tx) {
    openPromises().forEach(p => {
      if (state.islandCode && state.islandCode !== p.code) p.away = true;
      if (npcIsDead(p.npcId)) { p.done = true; p.status = 'desfeita'; return; }
      if (p.errand === 'ajuda' && day === p.dueDay - PROMISE_RULES.help.remindDays) arcsJournal(day, p.npc + ' manda recado: a ajuda foi boa, e a hora de devolver está chegando.');
      if (day <= p.dueDay + PROMISE_RULES.graceDays) return;
      p.done = true; p.status = 'quebrada';
      logSocialEvent({ kind: 'divida', actorId: p.npcId, locationId: p.code, note: 'O capitão não voltou: ' + p.title + '.' });
      // Palavra quebrada vira inimigo, e a ilha inteira fica sabendo.
      const rec = makeEnemy(p.npcId, 'O capitão não cumpriu a palavra.', tx);
      noteIslandStanding(p.code, PROMISE_RULES.brokenIsland, captainDisplayName() + ' não cumpriu a palavra dada a ' + p.npc + '.', 'promessa');
      if (rec && rec.ageGroup !== 'crianca') ensureLiving().grudges.unshift({ npcId: rec.id, name: rec.name, code: p.code, day, why: p.title, done: false });
      arcsJournal(day, 'A palavra dada a ' + p.npc + ' venceu, e ninguém voltou. Agora o capitão tem mais um inimigo.');
    });
  }

  /** Amigo civil, adulto e nesta ilha, que já confia no capitão o bastante para treinar com ele. */
  function mentorCandidateHere() {
    if (!inPort()) return null;
    return knownNpcs().find(n => n.kind === 'civil' && n.status !== 'rumor' && n.ageGroup !== 'crianca' && !npcIsDead(n.id)
      && n.islandCode === state.islandCode && Number(n.relationScore) >= MENTOR_RULES.minRelation && n.lastTrainDay !== livingDay()) || null;
  }

  /** Uma sessão de treino com o amigo; na última ele vira combatente (promoteToCombatant). */
  function mentorCivil(npcId) {
    const blocked = playerGate('mentor_civil');
    if (blocked) return blocked;
    const rec = mentorCandidateHere();
    if (!rec || String(rec.id) !== String(npcId)) return { ok: false, msg: 'Essa pessoa não pode treinar agora.' };
    return runTx('Treino de ' + rec.name, ['UVP_NPC_ENGINE'], () => {
      rec.training = (Number(rec.training) || 0) + 1;
      rec.lastTrainDay = livingDay();
      npcHistory(rec, livingDay(), 'Treinou com o capitão.');
      if (rec.training < MENTOR_RULES.sessions) {
        return { ok: true, done: false, training: rec.training, prose: rec.name + ' erra muito, ri pouco e pede para repetir.', note: 'Treino de ' + rec.name + ': ' + rec.training + ' de ' + MENTOR_RULES.sessions + '.' };
      }
      // A classe é a que falta no bando, sorteada pela semente; sem vaga, a de combate.
      const open = openClassSlotsFor();
      const h = npcHash32('mestre|' + livingSeed() + '|' + rec.id);
      const slot = open.length ? open[h % open.length] : { classId: 'combatente', subclasses: [] };
      const r = promoteToCombatant(rec.id, { classId: slot.classId, subclass: slot.subclasses[(h >>> 8) % (slot.subclasses.length || 1)], reason: 'treinou com o capitão' });
      if (!r.ok) return r;
      return { ok: true, done: true, npc: r.npc, prose: rec.name + ' acerta o último exercício de primeira e não comemora. Já não é a mesma pessoa que vendia no cais.', note: rec.name + ' agora luta: ' + r.npc.crewClass + '.' };
    });
  }

  window.UVP_NPC_ENGINE = Object.freeze({
    version: '1.1.0',
    stepDay: (day, tx) => stepNpcLifeDay(day, tx),
    placeNow: npcPlaceNow,
    agendaOf: npcAgendaOf,
    hearOfEvent,
    ensureState: ensureNpcWorld,
    findKnown: findKnownNpc,
    meet: meetNpc,
    hearRumor,
    adjustRelation: adjustNpcRelation,
    promoteToCombatant,
    strawHatRelation,
    setStrawHatRelation,
    canRareAppear,
    recordRareAppearance,
    applyDeedToRelation,
    rumorFrom,
    tavernRound,
    evacuate: evacuateKnown,
    sceneTick: peopleSceneTick,
    rareEventHere,
    actOnRare,
    strawHatHere,
    strawHatAhead,
    actWithStrawHat,
    mentorCandidateHere,
    mentorCivil,
    wordHere,
    giveWord,
    dossierCard,
    presenceLabel: npcPresenceLabel,
    narrationProfiles,
    codexPool: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.npcsForScene(opts) : []),
    codexNpc: (idOrName) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.toNpcEntry(idOrName) : null),
    pickSceneNpc: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.pickSceneNpc(Object.assign({ sea: hereRegion(), islandCode: state.islandCode, seed: livingSeed(), day: livingDay() }, opts || {})) : null)
  });

  // --------
  // ARCO 1 COM RESULTADO FIXO (UVP_ARC1) — Pacote A1
  // Os marcos de ARC1_RULES (módulo 02) são os mesmos em toda partida; o caminho, as pessoas, a ordem e
  // a forma de cada um saem das escolhas. Nada prende o bando: quem vai embora leva o arco consigo, e
  // quem deixa o antagonista para lá vê a rival resolver. O diretor confere os marcos no estado,
  // oferece a cena e chama os motores de sempre (tripulação, combate, ficha de poder, itens, relógio). Estado em enginesV6.arc1; a rival fica em state.rivalCrew
  // (vale depois do arco, faccoes-e-bandos.md 15.2).
  // --------
  function arc1Rules() {
    return (typeof ARC1_RULES !== 'undefined') ? ARC1_RULES : null;
  }

  function arc1State() {
    const v = ensureState();
    return v && v.arc1 && typeof v.arc1 === 'object' ? v.arc1 : null;
  }

  function arc1Scene() {
    return Number(state.meta && state.meta.sceneNumber) || 1;
  }

  function arc1Day() {
    return Number(state.worldDay) || 1;
  }

  function arc1Here() {
    const isl = state.currentIsland || {};
    return { island: isl.name || (state.meta && state.meta.location) || '', islandCode: isl.code || isl.locId || '', sea: isl.sea || (state.meta && state.meta.startingSea) || 'Mar do Leste' };
  }

  function arc1Journal(text) {
    if (!Array.isArray(state.journal)) state.journal = [];
    state.journal.unshift({ day: arc1Day(), scene: arc1Scene(), text });
  }

  /** Mar onde a história começou (meta.startingSea é o mar atual). Save de antes do campo: está na semente. */
  function arc1HomeSea(a) { return a.homeSea || String(a.seedKey || '').split('|').slice(-2)[0] || 'Mar do Leste'; }

  /** Marca um marco (uma vez). Só o diretor chama, depois de conferir o fato no estado. */
  function arc1Mark(a, id, data, tx) {
    if (!a || a.milestones[id]) return false;
    const day = arc1Day(), scene = arc1Scene();
    a.milestones[id] = Object.assign({ day, scene }, data || {});
    const ms = arc1Rules().milestones.find(m => m.id === id);
    a.log.unshift({ day, scene, text: (ms ? ms.label : id) + (data && data.text ? ': ' + data.text : '') + '.' });
    if (a.log.length > 30) a.log.length = 30;
    recordCauseSafe('ARC1_MILESTONE', 'Arco 1: ' + (ms ? ms.label : id), day, [id], ['UVP_ARC1']);
    if (tx) tx.queueEvent('ARC1_MILESTONE', Object.assign({ id }, data || {}), { sourceEngine: 'UVP_ARC1' });
    return true;
  }

  /** Marcos que faltam antes de zarpar (todos menos o próprio gancho). */
  function arc1Missing(a) {
    return arc1Rules().milestones.filter(m => m.id !== 'gancho' && !a.milestones[m.id]).map(m => m.id);
  }

  /**
   * Começa o arco 1 (dentro da transação do início da campanha). Escolhe a rival pela regra 11.2 e o
   * tipo de abuso do antagonista pela semente da partida. Em save antigo, confere o que já aconteceu.
   * @param {object|null} tx transação aberta
   */
  function arc1Begin(tx) {
    const R = arc1Rules();
    const v = ensureState();
    if (!R || !v) return { ok: false, msg: 'Regras do arco 1 indisponíveis.' };
    if (v.arc1 && typeof v.arc1 === 'object') return { ok: true, arc: v.arc1, existing: true };
    const day = arc1Day();
    const sea = (state.meta && state.meta.startingSea) || 'Mar do Leste';
    const cc = state.captainCanon || {};
    const ps = ensurePowerSheet();
    const seedKey = String((state.meta && (state.meta.campaignSeed || state.meta.captainName)) || cc.name || '') + '|' + sea + '|' + String((ps && ps.affinityId) || '');
    const crewPick = (typeof pickArc1Rival === 'function')
      ? pickArc1Rival(state.supernovaCrews, sea, { affinityId: ps ? ps.affinityId : null, classId: cc.classId, subclass: cc.subclass }, () => detHash('arc1-rival|' + seedKey))
      : null;
    const vil = R.antagonist.villainies;
    const villainy = vil[Math.floor(detHash('arc1-vilania|' + seedKey) * vil.length) % vil.length];
    v.arc1 = {
      version: 1, status: 'ativo', startedDay: day, startedScene: arc1Scene(), seedKey, homeSea: sea,
      villainyId: villainy.id, antagonist: null, offered: {}, completedDay: null,
      milestones: { rival: null, bracoDireito: null, navegador: null, antagonista: null, tesouro: null, gancho: null },
      log: [{ day, scene: arc1Scene(), text: 'Começo da jornada.' }]
    };
    if (crewPick && (!state.rivalCrew || typeof state.rivalCrew !== 'object')) {
      const cap = (crewPick.supernovas || [])[0] || {};
      state.rivalCrew = {
        id: crewPick.id, name: crewPick.name, captainName: cap.name || '', captainNpcId: 'RIVAL-' + String(crewPick.id).toUpperCase() + '-CAP',
        estado: 'rival', nota: 0, met: false, metDay: null, fromArc: 1,
        history: [{ day, text: 'O bando ainda não cruzou o caminho do capitão.' }]
      };
    }
    // Save antigo (jogo já em andamento): o que o estado já prova conta como marco.
    const a = v.arc1;
    (state.crew || []).forEach(m => arc1OnRecruit(m, tx));
    if (state.rivalCrew && state.rivalCrew.met) arc1Mark(a, 'rival', { crewId: state.rivalCrew.id, text: state.rivalCrew.name }, tx);
    if (ps && ps.fruit && !ps.pendingFruit && arc1Scene() > 1) a.legacyFruit = ps.fruit.name;
    if (tx) tx.queueEvent('ARC1_STARTED', { rivalCrewId: state.rivalCrew ? state.rivalCrew.id : null, villainyId: villainy.id }, { sourceEngine: 'UVP_ARC1' });
    return { ok: true, arc: a };
  }

  /**
   * Garante o arco 1 em save de campanha já começada (sem o arco). Escrita derivada: não conta
   * como ação do jogador e sai igual a cada carga, porque depende só da semente da partida.
   */
  function arc1Ensure() {
    if (!state || !state.started) return null;
    const existing = arc1State();
    if (existing) return existing;
    const txEng = window.UVP_TRANSACTION_ENGINE;
    if (txEng && typeof txEng.run === 'function' && !(typeof txEng.isInTransaction === 'function' && txEng.isInTransaction())) {
      txEng.run({ name: 'Arco 1: início (save antigo)', engines: ['UVP_ARC1'], derived: true, persist: false, throwOnResultFalse: false, execute: () => arc1Begin(null) });
    } else {
      arc1Begin(null);
    }
    return arc1State();
  }

  /** Tripulante novo: o primeiro Combatente é o braço direito; o primeiro Navegador fecha o marco. */
  function arc1OnRecruit(member, tx) {
    const a = arc1State();
    if (!a || a.status !== 'ativo' || !member) return;
    if (member.classId === 'combatente' && !a.milestones.bracoDireito) {
      member.title = 'Braço direito';
      arc1Mark(a, 'bracoDireito', { memberId: member.id, name: member.name, text: member.name }, tx);
    } else if (member.classId === 'navegador' && !a.milestones.navegador) {
      arc1Mark(a, 'navegador', { memberId: member.id, name: member.name, text: member.name }, tx);
    }
  }

  /** Derrota no combate: se foi o antagonista do arco, o marco fecha. */
  function arc1OnDefeat(defenderId, lethal, tx) {
    const a = arc1State();
    if (!a || !a.antagonist || a.milestones.antagonista) return;
    if (String(defenderId || '').toUpperCase() !== String(a.antagonist.npcId).toUpperCase()) return;
    arc1AntagonistFalls(a, lethal ? 'abatido' : 'derrotado', tx);
    if (!lethal) arc1AntagonistLeaves(a, 'Perdeu a briga e o cais, e foi embora de bote.');
    arc1Journal(a.antagonist.name + ' caiu. O porto respira, e o que ele guardava ficou sem dono.');
  }

  /** O antagonista saiu de cena, de qualquer jeito (ARC1_RULES.antagonist.howLabels). */
  function arc1AntagonistFalls(a, how, tx) {
    const ant = a.antagonist;
    ant.how = how;
    arc1Mark(a, 'antagonista', { npcId: ant.npcId, name: ant.name, how, text: ant.name + ', ' + arc1Rules().antagonist.howLabels[how] }, tx);
  }

  /** Quem foi expulso, pago ou posto para correr continua vivo, em outro porto do mesmo mar. */
  function arc1AntagonistLeaves(a, text) {
    const npc = findKnownNpc(a.antagonist.npcId);
    if (!npc || npcIsDead(npc.id)) return;
    const from = a.antagonist.islandCode;
    const isl = islandByCode(from);
    const pool = isl ? islandsOfRegion(regionOfPlace(isl)).filter(i => !i.rumorOnly && i.code !== from) : [];
    const to = pool.length ? pool[Math.floor(detHash('arc1-antagonista-destino|' + a.seedKey) * pool.length) % pool.length] : null;
    if (to) { npc.island = to.name; npc.islandCode = to.code; }
    npc.memoryNote = text;
    npcHistory(npc, arc1Day(), text);
  }

  /** Ele está nesta ilha e ainda manda? */
  function arc1AntagonistHere(a) {
    return Boolean(a.antagonist && !a.milestones.antagonista && !npcIsDead(a.antagonist.npcId) && a.antagonist.islandCode === arc1Here().islandCode && !ensureState().voyage.active);
  }

  /**
   * Tirar o antagonista do cais sem luta: 'povo' (unir o porto, em passos) ou 'acordo' (pagar).
   * A luta continua sendo a ação de combate de sempre.
   */
  function arc1DealWithAntagonist(way) {
    const a = arc1State();
    const ways = arc1Rules().antagonist.ways;
    if (!a || a.status !== 'ativo') return { ok: false, msg: 'O arco 1 não está em andamento.' };
    if (!Object.prototype.hasOwnProperty.call(ways, way)) return { ok: false, msg: 'Jeito desconhecido: ' + way };
    if (!arc1AntagonistHere(a)) return { ok: false, msg: 'Quem mandava no cais não está aqui.' };
    const blocked = playerGate('antagonist_deal');
    if (blocked) return blocked;
    const ant = a.antagonist;
    if (way === 'acordo' && (Number(state.meta.berries) || 0) < ways.acordo.price) return { ok: false, code: 'NO_MONEY', msg: 'Ele quer ' + formatBerries(ways.acordo.price) + ', e o bando não tem.' };
    return runTx('Arco 1: antagonista (' + way + ')', ['UVP_ARC1', 'UVP_NPC_ENGINE', 'UVP_LIVING_WORLD'], (tx) => {
      if (way === 'acordo') {
        state.meta.berries -= ways.acordo.price;
        safeLedger('ACORDO', 'Saída de ' + ant.name + ': -' + formatBerries(ways.acordo.price) + '.');
        arc1AntagonistFalls(a, 'acordo', tx);
        arc1AntagonistLeaves(a, 'Foi embora com o dinheiro do bando.');
        arc1Journal('O bando pagou, e ' + ant.name + ' foi embora. O porto viu quem pagou.');
        return { ok: true, done: true, prose: ways.acordo.prose, note: 'Acordo com ' + ant.name + ': -' + formatBerries(ways.acordo.price) + '.' };
      }
      ant.rally = (Number(ant.rally) || 0) + 1;
      const done = ant.rally >= ways.povo.steps;
      if (done) {
        arc1AntagonistFalls(a, 'povo', tx);
        arc1AntagonistLeaves(a, 'O porto inteiro o pôs para fora.');
        recordDeedBody({ kind: 'salvamento', key: 'arc1-povo', verdade: 'O porto de ' + ant.island + ' se levantou contra ' + ant.name + ', com o bando de ' + captainDisplayName() + ' na frente.' }, tx);
        arc1Journal('O porto se levantou, e ' + ant.name + ' foi embora de bote.');
      }
      return { ok: true, done, prose: ways.povo.prose[ant.rally - 1], note: 'Porto unido contra ' + ant.name + ': ' + ant.rally + ' de ' + ways.povo.steps + '.' };
    });
  }

  /** O capitão mexeu com ele: bateu, juntou o porto contra ele ou o tirou do cais. */
  function arc1Provoked(a) {
    const ant = a.antagonist;
    if (!ant) return false;
    const vit = (ensureState().combat.actorVitals || {})[String(ant.npcId).toUpperCase()];
    if (Number(ant.rally) > 0 || (vit && vit.hp < vit.maxHp)) ant.provoked = true;
    return Boolean(ant.provoked) || Boolean(a.milestones.antagonista && !['rival', 'outro'].includes(a.milestones.antagonista.how));
  }

  /**
   * O antagonista e o calendário: se o bando mexeu com ele e mudou de ilha, ele vai atrás; se ninguém mexeu, a rival
   * resolve e fica com o cofre, com o capitão ali ou longe. Devolve a frase da cena ou null.
   */
  function arc1WorldMoves(a, tx) {
    const ant = a.antagonist;
    const P = arc1Rules().pacing;
    if (!ant || a.milestones.antagonista) return null;
    if (npcIsDead(ant.npcId)) { arc1AntagonistFalls(a, 'outro', tx); return 'A notícia corre o cais antes do sol: ' + ant.name + ' morreu, e ninguém do bando estava lá. O cofre dele ficou.'; }
    if (ensureState().voyage.active) return null;
    const here = arc1Here();
    const day = arc1Day();
    const away = ant.islandCode !== here.islandCode;
    if (!away) { delete ant.awayDay; } else if (!ant.awayDay) ant.awayDay = day;
    if (arc1Provoked(a)) {
      if (!away || day - ant.awayDay < P.pursueDays) return null;
      const from = ant.island;
      ant.island = here.island;
      ant.islandCode = here.islandCode;
      ant.pursued = true;
      ant.rally = 0;
      delete ant.awayDay;
      const npc = findKnownNpc(ant.npcId);
      if (npc) { npc.island = here.island; npc.islandCode = here.islandCode; npcHistory(npc, day, 'Veio atrás do bando.'); }
      return 'Um barco conhecido atraca torto: ' + ant.name + ' não engoliu o que o bando fez e veio de ' + from + ', com o cofre amarrado no convés para ninguém mexer nele.';
    }
    const rc = state.rivalCrew;
    if (day - (Number(ant.introducedDay) || day) < P.ignoreDays || !rc || !rc.met) return null;
    arc1AntagonistFalls(a, 'rival', tx);
    arc1AntagonistLeaves(a, rc.name + ' o pôs para correr.');
    ant.holder = rc.captainName;
    rc.history.unshift({ day, text: 'Tirou ' + ant.name + ' do cais e ficou com o cofre.' });
    if (rc.history.length > 20) rc.history.length = 20;
    arc1Journal(rc.name + ' fez o que o bando não fez: ' + ant.name + ' foi embora.');
    return away
      ? 'Um pescador que vem de ' + ant.island + ' conta a novidade: ' + rc.name + ' pôs ' + ant.name + ' para correr, e o cofre dele agora viaja com ' + rc.captainName + '.'
      : 'De manhã, o cais amanhece leve. ' + rc.name + ' pôs ' + ant.name + ' para correr durante a noite, e ' + rc.captainName + ' desce a rua com o cofre dele no ombro.';
  }

  /**
   * Apresenta o antagonista local: um NPC de verdade, gerado na faixa de ARC1_RULES.antagonist
   * (dentro da faixa da região), que fica salvo em state.npcs como inimigo.
   */
  function arc1IntroduceAntagonist(tx) {
    const R = arc1Rules();
    const a = arc1State();
    if (!a) return { ok: false, msg: 'Arco 1 não começou.' };
    if (a.antagonist) return { ok: true, existing: true, antagonist: a.antagonist };
    const eng = window.UVP_PROCEDURAL_ENGINE;
    if (!eng || typeof eng.generateLocalNpc !== 'function') return { ok: false, msg: 'Gerador de NPCs indisponível.' };
    const classId = detHash('arc1-antagonista-classe|' + a.seedKey) < 0.7 ? 'combatente' : 'artilheiro';
    const gen = eng.generateLocalNpc({ forceKind: 'combatente', classId, rankMin: R.antagonist.rankMin, rankMax: R.antagonist.rankMax, salt: 'arc1-antagonista', allowAtSea: true, subPlaceName: 'Cais Principal' });
    if (!gen || !gen.ok || !gen.npc) return { ok: false, msg: (gen && gen.reason) || 'O antagonista não pôde ser gerado.' };
    const npc = gen.npc;
    const villainy = R.antagonist.villainies.find(x => x.id === a.villainyId) || R.antagonist.villainies[0];
    const day = arc1Day();
    npc.role = R.antagonist.role;
    npc.relationScore = R.antagonist.relationScore;
    npc.relation = (typeof npcRelationLabel === 'function') ? npcRelationLabel(npc.relationScore) : 'inimigo';
    npc.memoryNote = 'Manda no porto pela força: ' + villainy.text + '.';
    npcHistory(npc, day, 'Conhecido como quem ' + villainy.text + '.');
    const here = arc1Here();
    a.antagonist = { npcId: npc.id, name: npc.name, rank: npc.rank, crewClass: npc.crewClass, villainyId: villainy.id, villainy: villainy.text, island: here.island, islandCode: here.islandCode, introducedDay: day, introducedScene: arc1Scene() };
    a.log.unshift({ day, scene: arc1Scene(), text: npc.name + ' ' + villainy.text + '.' });
    if (tx) tx.queueEvent('ARC1_ANTAGONIST', { npcId: npc.id, villainyId: villainy.id }, { sourceEngine: 'UVP_ARC1' });
    return { ok: true, antagonist: a.antagonist };
  }

  /** Primeiro encontro com a tripulação rival: o capitão rival vira NPC conhecido e o marco fecha. */
  function arc1MeetRival(tx) {
    const a = arc1State();
    const rc = state.rivalCrew;
    if (!a || !rc) return { ok: false, msg: 'Não há bando rival definido.' };
    if (rc.met) return { ok: true, existing: true };
    const crew = (state.supernovaCrews || []).find(c => c && c.id === rc.id) || null;
    const cap = crew && crew.supernovas && crew.supernovas[0];
    if (!cap) return { ok: false, msg: 'Bando rival sem capitão nos dados.' };
    const lore = (typeof SUPERNOVA_LORE_CLASSES !== 'undefined' && SUPERNOVA_LORE_CLASSES[cap.name]) || {};
    const sub = String(cap.crewClass || lore.crewClass || 'Capitão/Duelista').split('/')[1] || '';
    const rank = crew.captainRank || 'C';
    const affinityId = cap.affinityId || lore.affinityId || null;
    const here = arc1Here();
    const met = meetNpc({
      name: cap.name, kind: 'combatente', gender: /capitã/i.test(String(cap.role || '')) ? 'f' : 'm', age: cap.age, ageGroup: 'jovem',
      classId: 'capitao', subclass: sub, crewClass: 'Capitão/' + sub, affinityId, rank,
      stage: (typeof npcStageForRank === 'function') ? npcStageForRank(rank, Boolean(affinityId)) : 2, region: here.sea
    }, { id: rc.captainNpcId, island: here.island, islandCode: here.islandCode, sea: here.sea, subPlaceName: 'Cais Principal' });
    if (!met || !met.ok) return { ok: false, msg: (met && met.msg) || 'O encontro com o bando rival falhou.' };
    met.npc.origin = 'Original';
    met.npc.role = 'Capitão de ' + crew.name;
    met.npc.summary = crew.temperamento || '';
    rc.met = true;
    rc.metDay = arc1Day();
    rc.history.unshift({ day: rc.metDay, text: 'Primeiro encontro em ' + (here.island || 'um porto do ' + here.sea) + '.' });
    arc1Mark(a, 'rival', { crewId: rc.id, captainNpcId: rc.captainNpcId, text: rc.name }, tx);
    return { ok: true, rival: JSON.parse(JSON.stringify(rc)) };
  }

  /**
   * Um ato do capitão com o bando rival (ARC1_RULES.rivalActs). O estado segue a trilha de 11.3:
   * aliada precisa de nota +3 e ato de confiança; inimiga declarada, de nota -3 e traição ou
   * humilhação; da inimiga só se volta a rival com ato grande. Vale também depois do arco 1.
   * A relação do capitão rival (state.npcs) espelha a nota do bando.
   * @param {string} actId chave de ARC1_RULES.rivalActs
   * @param {string} reason o que aconteceu na história
   */
  function arc1RivalAct(actId, reason) {
    const R = arc1Rules();
    const rc = state.rivalCrew;
    if (!R || !rc) return { ok: false, msg: 'Não há bando rival.' };
    if (!rc.met) return { ok: false, msg: 'O bando rival ainda não cruzou o caminho do capitão.' };
    const why = String(reason || '').trim();
    if (!why) return { ok: false, msg: 'A relação com o bando rival só muda com um motivo.' };
    const step = rivalRelationStep({ state: rc.estado, score: rc.nota }, actId);
    if (!step.ok) return step;
    const blocked = playerGate('rival_act');
    if (blocked) return blocked;
    return runTx('Relação com o bando rival', ['UVP_ARC1', 'UVP_NPC_ENGINE', 'UVP_WORLD_SIM'], (tx) => arc1RivalStep(rc, actId, step, why, tx));
  }

  /** Grava o passo já calculado da relação com a rival. Roda na transação de quem chama. */
  function arc1RivalStep(rc, actId, step, why, tx) {
    const act = arc1Rules().rivalActs[actId];
    const day = arc1Day();
    rc.estado = step.state;
    rc.nota = step.score;
    if (actId === 'cumprirPacto') rc.pactDone = true;
    rc.history.unshift({ day, text: 'O capitão ' + act.label + ': ' + why.slice(0, 120) });
    if (rc.history.length > 20) rc.history.length = 20;
    const npc = findKnownNpc(rc.captainNpcId);
    if (npc && !npcIsDead(npc.id)) {
      npc.relationScore = clampNpcRelation(step.score);
      npc.relation = npcRelationLabel(npc.relationScore);
      npcHistory(npc, day, 'O capitão ' + act.label + '.');
    }
    const here = arc1Here();
    const capName = (state.meta && state.meta.captainName) || 'um capitão novato';
    if (step.declared) {
      pushHeadline(day, here.islandCode || here.sea, 'Folha do porto', rc.name + ' jura caçar o bando de ' + capName + ' em qualquer porto do ' + here.sea + '.', { tipo: 'rival-confronto', region: here.sea, island: here.island, aboutPlayer: true, severity: 3 });
      arc1Journal(rc.name + ' agora é inimigo declarado.');
    } else if (step.allied) {
      pushHeadline(day, here.islandCode || here.sea, 'Folha do porto', rc.name + ' e o bando de ' + capName + ' foram vistos dividindo a mesma mesa no cais.', { tipo: 'rival-confronto', region: here.sea, island: here.island, aboutPlayer: true, severity: 3 });
      arc1Journal(rc.name + ' agora é aliado.');
    } else if (step.previous === 'inimiga' && step.state === 'rival') {
      arc1Journal(rc.name + ' baixa as armas: volta a ser só rival.');
    }
    if (tx) tx.queueEvent('RIVAL_RELATION_CHANGED', { crewId: rc.id, from: step.previous, to: step.state, score: step.score, act: actId }, { sourceEngine: 'UVP_ARC1' });
    return { ok: true, estado: rc.estado, nota: rc.nota, previous: step.previous, declared: step.declared, allied: step.allied, act: act.label };
  }

  /** O capitão rival está de pé, e o capitão aguenta uma luta? */
  function canDuelRival() {
    const rc = state.rivalCrew;
    return Boolean(rc && rc.met && rc.estado !== 'inimiga' && inPort() && !jailView() && !npcIsDead(rc.captainNpcId) && !isBeaten(rc.captainNpcId)
      && hpPct(getActorVitals('PLAYER')) >= DUEL_RULES.minHpPct);
  }

  /** O duelo começa: luta de verdade, só entre os dois capitães. A relação muda no fim, pelo que cada um fez. */
  function arc1OpenDuel() {
    const blocked = playerGate('rival_act');
    if (blocked) return blocked;
    if (!canDuelRival()) return { ok: false, msg: 'Hoje não dá para ter um duelo limpo.' };
    const rc = state.rivalCrew;
    return runTx('Duelo com o capitão rival', ['UVP_ARC1', 'UVP_NPC_ENGINE', 'UVP_LIVING_WORLD'], () => {
      const npc = findKnownNpc(rc.captainNpcId);
      const here = arc1Here();
      npc.island = here.island; npc.islandCode = here.islandCode;
      return openChallenge(npc, 'rival');
    });
  }

  /**
   * O tesouro que o antagonista guardava: a Fruta do Diabo escolhida na criação (comida agora) ou,
   * sem fruta, a peça da classe e da afinidade do capitão (itemForClass). Só depois da vitória.
   */
  function arc1ClaimTreasure() {
    const a = arc1State();
    if (!a) return { ok: false, msg: 'Arco 1 não começou.' };
    if (a.milestones.tesouro) return { ok: false, msg: 'O tesouro já foi encontrado.' };
    if (!a.milestones.antagonista) return { ok: false, msg: 'O tesouro está com o antagonista: vença-o antes.' };
    const ps = ensurePowerSheet();
    const cc = state.captainCanon || {};
    const owner = a.antagonist ? (a.antagonist.holder || a.antagonist.name) : 'o antagonista';
    const blocked = playerGate('claim_treasure');
    if (blocked) return blocked;
    return runTx('Arco 1: tesouro', ['UVP_ARC1', 'UVP_POWER_ENGINE', 'UVP_EQUIPMENT_ENGINE'], (tx) => {
      let data = null;
      if (ps && ps.pendingFruit) {
        const r = eatPendingFruit('Tesouro guardado por ' + owner);
        if (!r || !r.ok) return r || { ok: false, msg: 'A fruta não pôde ser comida.' };
        data = { kind: 'fruta', ref: r.fruit.name, text: r.fruit.name };
        arc1Journal('No cofre de ' + owner + ', uma fruta de casca estranha. O capitão come. O gosto é horrível, e o corpo nunca mais é o mesmo.');
      } else {
        const item = itemForClass(cc.classId || 'combatente', ps ? ps.affinityId : null);
        if (!item) return { ok: false, msg: 'Nenhuma peça combina com a classe e a afinidade do capitão.' };
        const r = acquireItem(item.id, { source: 'Tesouro do arco 1 (' + owner + ')' });
        if (!r || !r.ok) return r || { ok: false, msg: 'A peça não pôde ser guardada.' };
        data = { kind: 'item', ref: item.id, text: item.name };
        arc1Journal('No cofre de ' + owner + ', ' + item.name + '. A peça parece feita para a mão do capitão.');
      }
      // O barco de quem mandava no cais fica sem dono, e o capitão não.
      const ship = gainShip('era de ' + owner, SHIP_RULES.bossHull, tx);
      if (ship) arc1Journal('O barco amarrado atrás do armazém também não tem mais dono. Na popa, alguém pinta um nome: ' + ship + '.');
      arc1Mark(a, 'tesouro', data, tx);
      arc1CloseIfDone(a, tx);
      return Object.assign({ ok: true, ship }, data);
    });
  }

  /** Espera a próxima maré cheia passando as horas no relógio único. */
  function arc1WaitTide() {
    const tide = currentTide();
    if (tide.full) return { ok: true, already: true, tide };
    const blocked = playerGate('wait_tide');
    if (blocked) return blocked;
    const res = advanceHours(tide.minutesToFull / 60, 'Esperar a maré cheia');
    return res && res.ok ? { ok: true, waitedMinutes: tide.minutesToFull, tide: currentTide(), hour: res.hour, day: res.day } : (res || { ok: false, msg: 'O relógio não andou.' });
  }

  /**
   * Zarpar para fora do mar inicial: fecha o arco quando todos os marcos estão feitos e a maré
   * está cheia. Deixa o gancho (objetivo, boato e manchete) para a narrativa livre que vem depois.
   */
  function arc1Depart() {
    const R = arc1Rules();
    const blocked = playerGate('arc_depart');
    if (blocked) return blocked;
    const a = arc1State();
    if (!a) return { ok: false, msg: 'Arco 1 não começou.' };
    if (a.status !== 'ativo') return { ok: false, msg: 'O arco 1 já terminou.' };
    const missing = arc1Missing(a);
    if (missing.length) {
      const labels = missing.map(id => R.milestones.find(m => m.id === id).label.toLowerCase());
      return { ok: false, code: 'ARC1_MISSING', missing, msg: 'Ainda falta: ' + labels.join('; ') + '.' };
    }
    const tide = currentTide();
    if (!tide.full) {
      return { ok: false, code: 'TIDE', tide, msg: 'A maré não está cheia. Próxima cheia: dia ' + tide.nextFull.day + ', ' + UVP_CLOCK.formatMinute(tide.nextFull.minute) + '.' };
    }
    return runTx('Arco 1: zarpar', ['UVP_ARC1', 'UVP_WORLD_SIM', 'UVP_NARRATOR'], (tx) => {
      const day = arc1Day();
      const here = arc1Here();
      arc1Mark(a, 'gancho', { destination: R.hook.destination, text: R.hook.destination }, tx);
      a.status = 'concluido';
      a.completedDay = day;
      if (state.arc && typeof state.arc === 'object') { state.arc.name = 'Rumo à ' + R.hook.destination; state.arc.activePoint = 2; }
      if (state.meta) state.meta.objective = R.hook.objective;
      if (!Array.isArray(state.rumors)) state.rumors = [];
      state.rumors.unshift({ day, source: 'Cais de ' + (here.island || 'partida'), trueVersion: R.hook.rumor, spreadVersion: R.hook.rumor, state: 'novo' });
      // A partida é o ato que fecha o arco: a folha do porto conta (só ela; cartaz só depois do arco).
      recordDeedBody({ kind: 'arco1-fim', code: here.islandCode || null, region: here.sea, island: here.island || undefined }, tx);
      arc1Journal('O bando zarpa na maré cheia. Atrás, ' + (here.island || 'o porto') + '; à frente, o caminho da ' + R.hook.destination + '.');
      if (tx) tx.queueEvent('ARC1_COMPLETED', { day, destination: R.hook.destination }, { sourceEngine: 'UVP_ARC1' });
      return { ok: true, destination: R.hook.destination, day };
    });
  }

  /** Quem deixou o mar inicial antes da hora fecha o arco onde o último marco se cumprir. */
  function arc1CloseIfDone(a, tx) {
    if (a.status !== 'ativo' || !a.milestones.gancho || arc1Missing(a).length) return false;
    a.status = 'concluido';
    a.completedDay = arc1Day();
    recordDeedBody({ kind: 'arco1-fim' }, tx);
    if (tx) tx.queueEvent('ARC1_COMPLETED', { day: a.completedDay, destination: a.milestones.gancho.text || '' }, { sourceEngine: 'UVP_ARC1' });
    return true;
  }

  /** O dia em que a rival chega: ela já vinha para este mar, com ou sem o capitão nele. */
  function arc1RivalDay(a) {
    return (Number(a.startedDay) || 1) + Math.floor(detHash('arc1-rival-dia|' + a.seedKey) * (arc1Rules().pacing.rivalWithinDays + 1));
  }

  /**
   * A classe que ainda falta no arco e se ela viria de graça. Só vem quem viu o capitão fazer alguma coisa; antes
   * disso, quem o capitão procurar cobra como qualquer um.
   * @returns {{classId: string, free: boolean}|null}
   */
  function arc1CompanionWanted() {
    const a = arc1State();
    if (!a || a.status !== 'ativo') return null;
    if (!a.milestones.bracoDireito) return { classId: 'combatente', free: arc1Provoked(a) };
    return a.milestones.navegador ? null : { classId: 'navegador', free: true };
  }

  /** Candidato já conhecido, aqui, da classe que o marco pede. */
  function arc1CandidateHere(classId) {
    return candidatesHere().find(c => c && c.classId === classId) || null;
  }

  /**
   * Passo do diretor dentro da cena (transação da cena). A rival chega no dia dela, o capitão conhece quem manda no
   * cais quando desce, e um companheiro só se oferece por um motivo, uma vez por classe. Quem não quis procura.
   * @param {number} sceneNumber número da cena que está sendo gerada
   * @param {object|null} tx transação da cena
   * @returns {string[]} frases curtas para a prosa (sem números)
   */
  function arc1Tick(sceneNumber, tx) {
    const R = arc1Rules();
    const a = arc1Ensure();
    if (!R || !a || a.status !== 'ativo') return [];
    const notes = [];
    const rc = state.rivalCrew;
    // Fora do mar inicial, o marco da partida já aconteceu: o bando só foi antes da hora.
    const port = !ensureState().voyage.active && state.islandCode ? islandByCode(state.islandCode) : null;
    if (port && !a.milestones.gancho && regionOfPlace(port) !== arc1HomeSea(a)) {
      arc1Mark(a, 'gancho', { destination: port.name, early: true, text: 'antes da hora, até ' + port.name }, tx);
    }
    const moved = arc1WorldMoves(a, tx);
    if (moved) notes.push(moved);
    if (arc1CloseIfDone(a, tx)) return notes;
    if (port === null) return notes;
    if (rc && !rc.met && arc1Day() >= arc1RivalDay(a)) {
      const r = arc1MeetRival(tx);
      if (r && r.ok && !r.existing) notes.push('Um navio de bandeira nova atraca no cais: é ' + rc.name + ', e o capitão deles, ' + rc.captainName + ', mede o porto como quem já se acha dono.');
    }
    if (!a.antagonist && sceneNumber > a.startedScene) {
      const r = arc1IntroduceAntagonist(tx);
      if (r && r.ok && !r.existing) notes.push('No cais, todo mundo baixa a voz quando passa ' + r.antagonist.name + ': ' + r.antagonist.villainy + '.');
    }
    const want = arc1CompanionWanted();
    if (want && want.free && !(a.offered || {})[want.classId] && !arc1CandidateHere(want.classId)) {
      const g = window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ classId: want.classId, free: true, salt: 'arc1-' + want.classId + '-' + sceneNumber });
      if (g && g.ok && g.candidate) {
        a.offered = Object.assign({}, a.offered, { [want.classId]: arc1Day() });
        notes.push(want.classId === 'combatente'
          ? g.candidate.name + (a.antagonist ? ' viu o que o capitão fez com ' + a.antagonist.name + '.' : ' ouviu falar do bando novo no cais.') + ' Resolve uma briga no cais sem derrubar uma caixa sequer e depois pergunta para onde o navio vai.'
          : g.candidate.name + ' risca correntes num pedaço de lona, acerta a hora da chuva antes de qualquer pescador e quer saber quem é o bando de que o porto fala.');
      }
    }
    return notes;
  }

  /**
   * O que a cena deve oferecer agora pelo arco 1 (só leitura).
   * @param {number} sceneNumber número da próxima cena
   */
  function arc1Beats(sceneNumber) {
    const R = arc1Rules();
    const a = arc1State();
    if (!R || !a || a.status !== 'ativo') return null;
    const rc = state.rivalCrew;
    const antagonistAlive = arc1AntagonistHere(a);
    const ways = R.antagonist.ways;
    let rivalAct = null;
    if (rc && rc.met) {
      if (antagonistAlive && rc.estado !== 'inimiga' && !rc.pactDone) rivalAct = 'cumprirPacto';
      else {
        const cycle = rc.estado === 'inimiga' ? ['devolver', 'provocar'] : [canDuelRival() ? 'honrarDuelo' : 'disputarLimpo', 'provocar', 'dividirSaque', 'humilhar', 'disputarLimpo'];
        // Um gesto por dia: antes trocava a cada cena, e a opção do rival mudava de assunto toda hora.
        rivalAct = cycle[Math.abs(Number(arc1Day()) || 0) % cycle.length];
      }
    }
    const want = arc1CompanionWanted();
    const companion = want ? arc1CandidateHere(want.classId) : null;
    return {
      rival: rc ? { met: Boolean(rc.met), name: rc.name, captainName: rc.captainName, estado: rc.estado, act: rivalAct, actLabel: rivalAct ? R.rivalActs[rivalAct].label : '' } : null,
      confront: antagonistAlive ? { npcId: a.antagonist.npcId, name: a.antagonist.name, villainy: a.antagonist.villainy } : null,
      rally: antagonistAlive ? { name: a.antagonist.name, step: Number(a.antagonist.rally) || 0, steps: ways.povo.steps } : null,
      bribe: antagonistAlive && (Number(state.meta.berries) || 0) >= ways.acordo.price ? { name: a.antagonist.name, price: ways.acordo.price } : null,
      antagonist: a.antagonist ? { name: a.antagonist.name, villainy: a.antagonist.villainy, beaten: Boolean(a.milestones.antagonista) } : null,
      treasure: a.milestones.antagonista && !a.milestones.tesouro ? { owner: a.antagonist ? a.antagonist.name : '', holder: (a.antagonist && a.antagonist.holder) || null, estado: rc ? rc.estado : null } : null,
      depart: a.milestones.tesouro && !a.milestones.gancho ? { missing: arc1Missing(a), tide: currentTide() } : null,
      companionId: companion ? companion.id : null
    };
  }

  /** Painel do arco: marcos, rival, antagonista, hora e maré (só leitura). */
  function arc1Status() {
    const R = arc1Rules();
    const a = arc1Ensure();
    if (!R || !a) return null;
    const rc = state.rivalCrew || null;
    return {
      status: a.status,
      milestones: R.milestones.map(m => ({ id: m.id, label: m.label, done: Boolean(a.milestones[m.id]), day: a.milestones[m.id] ? a.milestones[m.id].day : null, text: a.milestones[m.id] ? (a.milestones[m.id].text || '') : '' })),
      antagonist: a.antagonist ? Object.assign({}, a.antagonist, { beaten: Boolean(a.milestones.antagonista), howLabel: a.milestones.antagonista ? (R.antagonist.howLabels[a.milestones.antagonista.how] || 'vencido') : '' }) : null,
      rival: rc ? { id: rc.id, name: rc.name, captainName: rc.captainName, estado: rc.estado, nota: rc.nota, met: Boolean(rc.met), history: (rc.history || []).slice(0, 5) } : null,
      hour: UVP_CLOCK.formatMinute(UVP_CLOCK.getMinute()),
      day: arc1Day(),
      tide: currentTide(),
      log: (a.log || []).slice(0, 8)
    };
  }

  /** Texto curto para a narração e o prompt (sem números, sem spoiler do tesouro). */
  function arc1DescribeForNarration() {
    const s = arc1Status();
    if (!s) return null;
    return {
      status: s.status,
      pending: s.milestones.filter(m => !m.done).map(m => m.label),
      antagonist: s.antagonist ? s.antagonist.name + ' (' + (s.antagonist.beaten ? s.antagonist.howLabel : s.antagonist.villainy) + ')' : '',
      rival: s.rival && s.rival.met ? s.rival.name + ' (' + s.rival.estado + ')' : ''
    };
  }

  window.UVP_ARC1 = Object.freeze({
    version: '1.0.0',
    rules: () => arc1Rules(),
    ensure: arc1Ensure,
    status: arc1Status,
    beats: arc1Beats,
    tick: arc1Tick,
    meetRival: () => runTx('Arco 1: bando rival', ['UVP_ARC1', 'UVP_NPC_ENGINE'], (tx) => arc1MeetRival(tx)),
    rivalAct: arc1RivalAct,
    openDuel: arc1OpenDuel,
    companionWanted: arc1CompanionWanted,
    introduceAntagonist: () => runTx('Arco 1: antagonista', ['UVP_ARC1', 'UVP_NPC_ENGINE', 'UVP_PROCEDURAL_ENGINE'], (tx) => arc1IntroduceAntagonist(tx)),
    dealWithAntagonist: arc1DealWithAntagonist,
    claimTreasure: arc1ClaimTreasure,
    waitTide: arc1WaitTide,
    depart: arc1Depart,
    describeForNarration: arc1DescribeForNarration
  });

  // --------
  // MUNDO VIVO (UVP_LIVING_WORLD) — Pacote V
  // --------
  // Dono das partes do mundo que andam sozinhas: tempo e mar (frentes por região, funções puras do
  // módulo 02), e, nas etapas seguintes, facções com agenda, economia, boatos, recompensas, jornal,
  // metas e rotinas de NPC. Roda dentro de advanceDays (um dia por vez, na mesma transação) e é
  // determinístico pela semente da campanha. A IA só narra o resultado.

  /** Semente da campanha (saves antigos sem semente usam uma fixa). */
  function livingSeed() {
    return String((typeof state !== 'undefined' && state && state.meta && state.meta.campaignSeed) || 'uvp');
  }

  /** Dia atual do relógio único. */
  function livingDay() {
    const v = ensureState();
    return v ? v.worldSim.day : 1;
  }

  /** Frente de tempo de uma região num dia (padrão: hoje). */
  function weatherIn(region, day) {
    const f = weatherFrontAt(region, day || livingDay(), livingSeed());
    return Object.assign({}, f, WEATHER_KINDS[f.kind], { kind: f.kind });
  }

  /** Tempo onde o navio está agora (leitura; ver weatherViewFor no módulo 02). */
  function weatherHere() {
    return weatherViewFor(state);
  }

  /**
   * Previsão no lugar do navio. Com Navegador a bordo enxerga WEATHER_TUNING.forecastDaysWithNavigator
   * dias; sem ele, só o dia de hoje.
   */
  function forecastHere() {
    const w = weatherHere();
    const cm = (window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function') ? window.UVP_CREW_ENGINE.getCrewModifiers() : null;
    const navigator = Boolean(cm && Array.isArray(cm.activeClasses) && cm.activeClasses.some(a => a.id === 'navegador'));
    const days = navigator ? WEATHER_TUNING.forecastDaysWithNavigator : 1;
    return { region: w.region, navigator, days: weatherForecast(w.region, livingDay(), days, livingSeed()) };
  }

  /** O porto da região está fechado hoje (frente extrema)? */
  function portClosedIn(region) {
    const w = weatherIn(region);
    return Boolean(w.closesPort);
  }

  /**
   * Passo do tempo no começo do dia (dentro da transação de advanceDays). O tempo em si não é
   * guardado (é função da semente); aqui o mundo reage à frente que chegou: frente extrema vira
   * desastre natural (registro, manchete e evento), e a frente nova na região do navio avisa a cena.
   */
  function stepWeatherDay(day, tx) {
    const seed = livingSeed();
    const here = weatherHere().region;
    const notes = [];
    REGION_DIFFICULTY.order.forEach(region => {
      const f = weatherFrontAt(region, day, seed);
      if (f.sinceDay !== day) return;
      const k = WEATHER_KINDS[f.kind];
      if (k.closesPort) {
        if (!Array.isArray(state.naturalDisasters)) state.naturalDisasters = [];
        const rec = { day, region, kind: f.kind, name: k.label + ' ' + emRegiao(region), untilDay: f.untilDay, note: 'Portos fechados e rotas castigadas enquanto durar.' };
        state.naturalDisasters.unshift(rec);
        if (state.naturalDisasters.length > 12) state.naturalDisasters.length = 12;
        pushHeadline(day, region, 'Boletim do Tempo', k.label + ' fecha os portos ' + deRegiao(region) + '.', { tipo: 'clima-desastre', severity: 5 });
        if (tx) tx.queueEvent('NATURAL_DISASTER', { region, kind: f.kind, name: rec.name, day, untilDay: f.untilDay }, { sourceEngine: 'UVP_LIVING_WORLD' });
        notes.push(rec.name);
      }
      if (region === here && tx) {
        tx.queueEvent('WEATHER_FRONT_CHANGED', { region, kind: f.kind, label: k.label, sinceDay: f.sinceDay, untilDay: f.untilDay }, { sourceEngine: 'UVP_LIVING_WORLD' });
      }
    });
    return notes;
  }

  /**
   * Passo diário do mundo vivo, no começo do dia (antes de NPCs, economia e viagem).
   * @param {number} day dia que acabou de começar
   * @param {object|null} tx transação de advanceDays
   */
  // --------
  // Facções com agenda (Pacote V, etapa 2; faccoes-e-bandos.md, seções 11.5 a 14)
  // --------
  // Donos: state.factions (relógio, calor e passo de cada facção, com a ficha FACTION_SHEETS);
  // state.otherCrews e state.supernovaCrews (bandos, pela CREW_AGENDA); state.shichibukai e
  // state.yonkou (assentos, que só mudam por marco ou movimento); state.enginesV6.living (relações,
  // controle de ilha que mudou, bloqueios, levantes, leilões, caçadas, calor por região, gente
  // recrutada, pausas, notoriedade dos bandos, marcos do Chapéu de Palha e registro de movimentos).

  const LIVING_LISTS = ['blockades', 'uprisings', 'auctions', 'hunts', 'moves', 'grudges', 'fallen'];
  const LIVING_MAPS = ['relations', 'islandControl', 'regionHeat', 'people', 'pauses', 'notoriety', 'hq', 'crews600', 'islandLog'];
  const MOVE_LOG_MAX = 120;
  const _islandByCode = new Map();

  function islandByCode(code) {
    if (!_islandByCode.size && typeof ALL_ISLANDS !== 'undefined') ALL_ISLANDS.forEach(i => _islandByCode.set(i.code, i));
    return _islandByCode.get(code) || null;
  }

  /** Fatia do mundo vivo já garantida por ensureState. */
  function ensureLiving() {
    const v = ensureState();
    return v ? v.living : null;
  }

  /** Cria o que falta na fatia (saves antigos ganham a fatia vazia). Chamado por ensureState. */
  function ensureLivingSlice(v) {
    if (!v.living || typeof v.living !== 'object') v.living = { version: 1 };
    const L = v.living;
    const oldLog = !L.islandLog;
    LIVING_LISTS.forEach(k => { if (!Array.isArray(L[k])) L[k] = []; });
    LIVING_MAPS.forEach(k => { if (!L[k] || typeof L[k] !== 'object' || Array.isArray(L[k])) L[k] = {}; });
    if (!L.strawHat || typeof L.strawHat !== 'object') L.strawHat = { done: 0, log: [] };
    if (!Array.isArray(L.strawHat.log)) L.strawHat.log = [];
    if (!L.warlord || typeof L.warlord !== 'object') L.warlord = { status: 'nenhum', seat: null, untilDay: 0, nextOfferDay: 0, sinceDay: null, order: null, nextOrderDay: 0, orderSeq: 0, burned: false };
    if (!L.collect || typeof L.collect !== 'object') L.collect = { lastDay: 0 };
    if (!L.pursuit || typeof L.pursuit !== 'object') L.pursuit = { lastDay: 0, count: 0, facId: null, npcId: null };
    ensurePressSlice(L);
    if (oldLog) backfillIslandLog(L);
    return L;
  }

  /** Linha no histórico de uma ilha. Mesma linha no mesmo dia não repete. */
  function writeIslandNote(L, code, entry) {
    const list = L.islandLog[code] || (L.islandLog[code] = []);
    if (list.some(e => e.day === entry.day && e.text === entry.text)) return false;
    list.unshift({ day: entry.day, text: String(entry.text), ref: entry.ref || null, by: entry.by || 'mundo' });
    if (list.length > ISLAND_LOG_RULES.kept) list.length = ISLAND_LOG_RULES.kept;
    return true;
  }

  /** Save de antes do histórico: refaz a memória das ilhas com o que já estava gravado e era público. */
  function backfillIslandLog(L) {
    const rows = [];
    const places = state.discoveredPlacesByIsland || {};
    Object.keys(places).forEach(code => { const p = Array.isArray(places[code]) && places[code][0]; if (p && islandByCode(code)) rows.push({ code, day: Number(p.visitedDay) || 1, text: 'O bando pisou aqui pela primeira vez.', ref: 'chegada', by: 'bando' }); });
    L.moves.forEach(m => { if (m && m.publico && m.code) rows.push({ code: m.code, day: m.day, text: m.texto, ref: m.tipo }); });
    L.deeds.forEach(d => { if (d && d.code && d.knownDay !== null && DEED_TYPES[d.kind] && !DEED_TYPES[d.kind].discreto) rows.push({ code: d.code, day: d.knownDay, text: d.verdade, ref: d.kind, by: 'bando' }); });
    rows.sort((a, b) => a.day - b.day).forEach(r => writeIslandNote(L, r.code, r));
  }

  /** Reputação do bando numa ilha: a memória social guarda pelo código do atlas ou pelo local do Códex. */
  function islandReputation(code) {
    return islandReputationIn(state, islandByCode(code) || { code });
  }

  /** Ato do bando que mexe com o povo de uma ilha: reputação local e linha no histórico. */
  function noteIslandStanding(code, weight, text, ref) {
    if (!code) return;
    logSocialEvent({ kind: weight > 0 ? 'favor' : 'traicao', actorId: 'PLAYER', locationId: code, witnessed: true, weight, note: text });
    writeIslandNote(ensureLiving(), code, { day: livingDay(), text, ref: ref || 'ajuda', by: 'bando' });
  }

  /**
   * A ilha como o bando a conhece: postura e por quê, o que aconteceu lá, quem sofreu, quem ganhou, o
   * que melhora e o que piora. Só leitura; consequência que ainda viaja aparece sem dizer qual é.
   * @param {string} code código do atlas
   */
  function islandHistory(code) {
    const L = ensureLiving();
    const step = islandPosture(islandReputation(code));
    const entries = L.islandLog[code] || [];
    const last = entries.find(e => ISLAND_IMPACT[e.ref]);
    const impact = last ? ISLAND_IMPACT[last.ref] : ['Ninguém que o bando saiba.', 'Ninguém que o bando saiba.'];
    const advice = ISLAND_ADVICE[step.posture];
    const travelling = L.deedEffects.some(e => { const d = L.deeds.find(x => x.id === e.deedId); return d && d.code === code; });
    return {
      posture: step.posture, why: step.why, welcome: ISLAND_WELCOME[step.posture].text,
      entries: entries.slice(0, ISLAND_LOG_RULES.shown).map(e => ({ day: e.day, text: e.text, by: e.by })),
      suffered: impact[0], gained: impact[1], better: advice[0], worse: advice[1],
      pending: travelling ? 'O que o bando fez aqui ainda está chegando a quem não estava.' : ''
    };
  }

  function sheetOf(id) { return FACTION_SHEETS.find(s => s.id === id) || null; }
  function factionState(id) { return (Array.isArray(state.factions) ? state.factions : []).find(f => f.id === id) || null; }
  function presenceLabel(sh) { return sh.presenca.length >= 6 ? 'Todos os mares' : sh.presenca.join(', '); }
  function statusFromHeat(h) { return h >= 4 ? 'alerta' : h >= 2 ? 'ativa' : 'vigilante'; }

  /** Facções de hoje viram a ficha 1.1 (os relógios salvos ficam). */
  function ensureFactions() {
    if (!Array.isArray(state.factions)) state.factions = [];
    const ok = state.factions.length === FACTION_SHEETS.length && state.factions.every(f => f && f.sheetRev === 1 && sheetOf(f.id));
    if (ok) return false;
    const seed = livingSeed();
    const old = new Map(state.factions.filter(Boolean).map(f => [f.id, f]));
    const rebuilt = FACTION_SHEETS.map(sh => {
      const o = old.get(sh.id) || {};
      const heat = clamp(Number.isFinite(Number(o.heat)) ? Number(o.heat) : 1, 0, FACTION_TUNING.heatMax);
      const meta = sh.metas[0];
      return {
        id: sh.id, name: sh.nome, tipo: sh.tipo, culture: sh.tradicao, sede: sh.sede, region: presenceLabel(sh),
        heat, status: statusFromHeat(heat),
        clock: 0, maxClock: factionMaxClockFor(seed, sh.id, 0), metaIdx: 0, passoAtual: 0, stepsDone: 0,
        pending: null, lastMoveDay: 0, lastHeatDay: 0,
        meta: meta.meta, lastAction: o.lastAction && o.sheetRev === 1 ? o.lastAction : 'Agenda: ' + meta.meta + '.',
        sheetRev: 1
      };
    });
    state.factions.length = 0;
    rebuilt.forEach(f => state.factions.push(f));
    return true;
  }

  /** Assentos dos Corsários (3.4) e dos Imperadores (8). Assento do jogador ou dado por marco fica. */
  function ensureSeats(L) {
    if (L.seatRev === 1 && Array.isArray(state.shichibukai) && Array.isArray(state.yonkou)) return false;
    const done = Number(L.strawHat.done) || 0;
    const oldS = new Map((Array.isArray(state.shichibukai) ? state.shichibukai : []).map(s => [s.seat, s]));
    state.shichibukai = SHICHIBUKAI_SEATS.map(s => {
      const o = oldS.get(s.seat);
      if (o && o.origin === 'Jogador') return o;
      const gone = s.leavesAt && done >= s.leavesAt;
      return { seat: s.seat, name: s.name && !gone ? s.name : 'Vaga Aberta #' + s.seat, tier: s.name && !gone ? s.tier : '—', status: s.name && !gone ? 'ativo' : 'vago', origin: s.name && !gone ? 'Corsários (One Piece)' : 'Disponível', base: s.base, note: gone ? 'Assento vago desde o marco ' + s.leavesAt + ' do Chapéu de Palha.' : s.note, prevHolder: gone ? s.name : null };
    });
    const oldY = new Map((Array.isArray(state.yonkou) ? state.yonkou : []).map(y => [y.seat, y]));
    state.yonkou = YONKOU_SEATS.map(y => {
      const o = oldY.get(y.seat) || {};
      return { seat: y.seat, name: y.name, tier: 'SSS', territory: 'Novo Mundo (' + y.territory + ')', rule: y.rule, power: Number(o.power) || 96, status: 'ativo' };
    });
    L.seatRev = 1;
    return true;
  }

  /** Ajustes das outras tripulações (seção 11.5) e campos de agenda dos bandos. */
  function ensureCrews(L) {
    if (!Array.isArray(state.otherCrews)) state.otherCrews = [];
    if (L.crewRev !== 1) {
      state.otherCrews = state.otherCrews.filter(c => c && c.id !== 'oc-1' && c.id !== 'oc-3');
      const fix = {
        'oc-4': { name: 'Lâminas da Maré Verde (original)', captain: 'Tobias Arn (original)', culture: 'Fortalezas do Ferro Negro (Berserk)', origin: 'Original' },
        'oc-5': { tier: 'C', power: 40, bounty: 32000000, sea: 'Mar do Leste' },
        'oc-6': { name: 'Presas do Atol (original)', captain: 'Brann Holloway (original)', culture: 'Atóis dos Despertos (X-Men / Marvel)', origin: 'Original', tier: 'B', power: 50, bounty: 64000000 }
      };
      state.otherCrews.forEach(c => { if (fix[c.id]) Object.assign(c, fix[c.id]); });
      L.crewRev = 1;
    }
    crewActors().forEach(crewAgenda);
  }

  /**
   * Relógio de agenda do bando em `ag` (o campo `agenda` dos bandos jovens é o texto da lore).
   * Criado na hora de ler, porque a lista dos bandos jovens pode ser montada no meio do dia (09).
   */
  function crewAgenda(c) {
    if (!c.ag || typeof c.ag !== 'object') c.ag = { clock: 0, maxClock: factionMaxClockFor(livingSeed(), c.id, 0), passoAtual: 0, stepsDone: 0, pending: null, lastMoveDay: 0 };
    return c.ag;
  }

  /** Bandos que andam pela agenda: as outras tripulações e os 10 bandos jovens (o do capitão não: quem decide é o jogador). */
  function crewActors() {
    const a = Array.isArray(state.otherCrews) ? state.otherCrews : [];
    const b = Array.isArray(state.supernovaCrews) ? state.supernovaCrews : [];
    return a.concat(b).filter(c => c && c.id && !c.player);
  }
  function isSupernova(c) { return Array.isArray(c.supernovas); }
  function crewRegion(c) {
    if (isSupernova(c)) return c.region && REGION_DIFFICULTY.regions[c.region] ? c.region : seaRouteRegions(c.sea)[0];
    return REGION_DIFFICULTY.regions[c.sea] ? c.sea : 'Mar do Leste';
  }
  function crewRank(c) {
    const r = isSupernova(c) ? (c.captainRank || 'C') : (c.tier || 'C');
    return clampRankToRegion(r, crewRegion(c));
  }
  function crewPeople(c) { return isSupernova(c) ? Math.max(2, (c.supernovas || []).length + (Number(c.extraMembers) || 0)) : Math.max(1, Number(c.members) || 4); }
  function crewBounty(c) { return isSupernova(c) ? Number(((c.supernovas || [])[0] || {}).bounty) || 0 : Number(c.bounty) || 0; }
  /** Nome do bando para notícia (sem as marcas de catálogo como "(real)" ou "(original)"). */
  function crewName(c) { return String(c.name || c.id).replace(/\s*\((real|original|mista|inspirada)\)\s*$/i, ''); }
  /** "bando Piratas do Coração" (ou o nome, quando já começa por "Bando"), para a frase concordar. */
  function crewRef(c) { const n = crewName(c); return /^bando\b/i.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : 'bando ' + n; }
  function cap(t) { return String(t).charAt(0).toUpperCase() + String(t).slice(1); }

  /** Garante a fatia, as fichas, os assentos e os bandos (ensureState faz tudo; idempotente). */
  function ensureLivingWorld() {
    if (typeof state === 'undefined' || !state) return null;
    return ensureLiving();
  }

  // ---- Leituras ----

  function relationBetween(a, b) {
    const L = ensureLiving();
    const k = factionPairKey(a, b);
    return (L && L.relations[k]) || factionRelationStart(a, b);
  }
  function setRelation(a, b, rel) { ensureLiving().relations[factionPairKey(a, b)] = rel; }

  /** Dono de uma ilha agora: mudança registrada ou o dono inicial pela autoridade do atlas. */
  function controllerOf(code) {
    const L = ensureLiving();
    const ch = L && L.islandControl[code];
    const base = ch ? { fac: ch.fac, seat: ch.seat || null, sinceDay: ch.sinceDay } : Object.assign(islandInitialController(islandByCode(code)), { sinceDay: 0 });
    return Object.assign(base, { name: actorName(base.fac, base.seat) });
  }
  function actorName(id, seat) {
    if (id === 'local') return 'Autoridade local';
    if (id === 'livre') return 'Povo da ilha (livre)';
    if (String(id).startsWith('crew:')) { const c = crewActors().find(x => x.id === id.slice(5)); return c ? crewName(c) : id; }
    const sh = sheetOf(id);
    if (id === 'fac-yonkou' && seat) { const y = (state.yonkou || []).find(s => s.seat === seat); if (y) return y.name; }
    return sh ? sh.nome : String(id);
  }

  /** "a Marinha", "os Corsários do Governo", "o bando X", "a autoridade local". */
  function theActor(id, seat) {
    if (id === 'local') return 'a autoridade local';
    if (id === 'livre') return 'o povo da ilha';
    if (String(id).startsWith('crew:')) { const c = crewActors().find(x => x.id === id.slice(5)); return c ? 'o ' + crewRef(c) : 'um bando'; }
    const sh = sheetOf(id);
    if (id === 'fac-yonkou' && seat) return actorName(id, seat);
    if (!sh) return String(id);
    return sh.art ? sh.art + ' ' + sh.nome : sh.nome.charAt(0).toLowerCase() + sh.nome.slice(1);
  }
  /** "da Marinha", "dos Corsários do Governo", "do bando X". */
  function ofActor(id, seat) {
    const t = theActor(id, seat);
    const m = /^(o|a|os|as) (.*)$/.exec(t);
    return m ? 'd' + m[1] + ' ' + m[2] : 'de ' + t;
  }

  function peopleOf(facId, region) {
    const sh = sheetOf(facId);
    const L = ensureLiving();
    return Math.max(0, (sh ? sh.pessoas : 0) + (Number(L.people[facId + '|' + region]) || 0));
  }
  /** Força local (14.2) de um ator (facção, bando 'crew:<id>' ou dono local) numa região. */
  function forceOf(actorId, region) {
    if (actorId === 'local' || actorId === 'livre') {
      const r = REGION_DIFFICULTY.regions[region] || REGION_DIFFICULTY.regions['Mar do Leste'];
      return factionLocalForce(r.min, 20);
    }
    if (String(actorId).startsWith('crew:')) {
      const c = crewActors().find(x => x.id === actorId.slice(5));
      return c ? factionLocalForce(crewRank(c), crewPeople(c)) : 0;
    }
    return factionLocalForce(factionRankIn(sheetOf(actorId), region), peopleOf(actorId, region));
  }

  function regionHeatOf(facId, region) { return Number((ensureLiving().regionHeat[region] || {})[facId]) || 0; }
  function addRegionHeat(facId, region, d) {
    const L = ensureLiving();
    if (!L.regionHeat[region]) L.regionHeat[region] = {};
    L.regionHeat[region][facId] = clamp((Number(L.regionHeat[region][facId]) || 0) + d, 0, FACTION_TUNING.heatMax);
  }

  function activeIn(list, day) { return list.filter(x => x.fromDay <= day && x.untilDay >= day); }
  function blockadesActive(day) { return activeIn(ensureLiving().blockades, day || livingDay()); }
  function blockadeOn(region, day) { return blockadesActive(day).find(b => b.region === region) || null; }

  /** Quem está presente numa região (peso de encontro): calor da facção ali + presença. */
  function presenceIn(region) {
    const out = FACTION_SHEETS.filter(sh => sh.presenca.includes(region)).map(sh => ({ id: sh.id, name: sh.nome, heat: regionHeatOf(sh.id, region), people: peopleOf(sh.id, region), weight: 1 + regionHeatOf(sh.id, region) }));
    return out.sort((a, b) => b.weight - a.weight || b.people - a.people);
  }

  /** Ilhas em que um passo não pode cair agora (marcos fixos mandam, seção 14.6). */
  function guardedIslands(day) {
    const seed = livingSeed();
    const g = FACTION_TUNING.milestoneGuardDays;
    const set = new Set();
    const done = Number(ensureLiving().strawHat.done) || 0;
    strawHatSchedule(seed).forEach(m => { if (m.n > done && Math.abs(m.day - day) <= g && m.code) set.add(m.code); });
    cultureSchedule(seed).forEach(m => { if (m.day >= day && m.day - day <= g) set.add(culturePlace(m)); });
    const arc1 = state.enginesV6 && state.enginesV6.arc1;
    if (arc1 && arc1.status !== 'concluido' && state.islandCode) set.add(state.islandCode);
    return set;
  }
  function milestoneRegionSoon(region, day) {
    const done = Number(ensureLiving().strawHat.done) || 0;
    const g = FACTION_TUNING.milestoneGuardDays;
    return strawHatSchedule(livingSeed()).some(m => m.n > done && m.region === region && Math.abs(m.day - day) <= g);
  }
  /** Manchetes (movimentos públicos) na região nos últimos 7 dias: o teto da 14.9 vale para elas. */
  function movesInRegionWeek(region, day) { return ensureLiving().moves.filter(m => m.publico && m.regiao === region && m.day > day - 7 && m.day <= day).length; }

  /** Ainda cabe gente? Bando até FACTION_TUNING.crewMaxPeople; facção até pessoas da ficha × factionPeopleMaxMult a mais. */
  function canRecruit(actor, region) {
    if (actor.kind === 'crew') return crewPeople(actor.ref) < FACTION_TUNING.crewMaxPeople;
    const extra = Number(ensureLiving().people[actor.id + '|' + region]) || 0;
    return extra < actor.sheet.pessoas * FACTION_TUNING.factionPeopleMaxMult;
  }

  // ---- Planejar e executar um passo ----

  function rngFor(actorId, day, salt) { return npcRng('fac|' + livingSeed() + '|' + actorId + '|' + day + '|' + (salt || '')); }
  function pickOne(arr, rnd) { return arr.length ? arr[Math.floor(rnd() * arr.length) % arr.length] : null; }

  function crewsIn(region, exceptId) { return crewActors().filter(c => crewRegion(c) === region && c.id !== exceptId); }
  function topCrewIn(region, exceptId) {
    const L = ensureLiving();
    const list = crewsIn(region, exceptId);
    if (!list.length) return null;
    return list.slice().sort((a, b) => (Number(L.notoriety[b.id]) || 0) - (Number(L.notoriety[a.id]) || 0) || crewBounty(b) - crewBounty(a) || String(a.id).localeCompare(String(b.id)))[0];
  }

  /**
   * Escolhe onde e em quem o passo cai. Devolve null quando não há alvo possível (o passo é pulado)
   * ou {wait: motivo} quando o passo tem de esperar (teto da semana, marco perto, pausa).
   */
  function planStep(actor, step, day) {
    const isCrew = actor.kind === 'crew';
    const rnd = rngFor(actor.id, day, 'plan|' + step.tipo);
    const regions = isCrew ? [crewRegion(actor.ref)] : (step.regiao === 'presenca' ? actor.sheet.presenca.slice() : [step.regiao === 'sede' ? actor.sheet.sedeRegiao : step.regiao]);
    const guarded = guardedIslands(day);
    const L = ensureLiving();
    const candidates = [];
    const shuffled = regions.slice().sort((a, b) => npcHash32(livingSeed() + '|' + actor.id + '|' + day + '|' + a) - npcHash32(livingSeed() + '|' + actor.id + '|' + day + '|' + b));
    // Cartaz de 30 milhões ou mais põe um navio dedicado no mar do bando (faccoes-e-bandos, 4.3).
    if (!isCrew && step.tipo === 'CACADA' && shuffled.includes(weatherHere().region) && playerHuntTarget(actor.id, weatherHere().region)) {
      shuffled.splice(shuffled.indexOf(weatherHere().region), 1);
      shuffled.unshift(weatherHere().region);
    }
    for (const region of shuffled) {
      const t = { tipo: step.tipo, regiao: region, alvo: step.alvo };
      const alvo = String(step.alvo || 'regiao');
      if (alvo === 'bando') {
        const c = topCrewIn(region, isCrew ? actor.ref.id : null);
        // Caçada da Marinha ou dos caçadores: o bando do jogador entra quando o cartaz pesa (4.3).
        const pl = !isCrew && step.tipo === 'CACADA' ? playerHuntTarget(actor.id, region) : null;
        if (pl && (!c || pl.bounty >= crewBounty(c))) { t.crewId = 'PLAYER'; t.alvoNome = pl.name; }
        else {
          if (!c) continue;
          t.crewId = c.id; t.alvoNome = crewName(c);
        }
      } else if (alvo.startsWith('faccao:')) {
        t.facId = alvo.slice(7); t.alvoNome = actorName(t.facId);
      } else if (alvo === 'ilha' || alvo === 'ilha_alheia' || alvo === 'ilha_do_governo') {
        const me = isCrew ? 'crew:' + actor.ref.id : actor.id;
        // Bando firma um porto só (seção 11.1); com porto, a TOMADA da agenda fica sem alvo.
        if (isCrew && step.tipo === 'TOMADA' && Object.values(L.islandControl).some(x => x && x.fac === me)) continue;
        if (step.tipo === 'RECRUTAMENTO' && !canRecruit(actor, region)) continue;
        const ok = (i) => {
          if (!i || guarded.has(i.code) || i.rumorOnly) return false;
          if (alvo === 'ilha') return true;
          const ctl = controllerOf(i.code).fac;
          if (alvo === 'ilha_do_governo') return ctl === 'fac-gov' || ctl === 'fac-mar';
          if (ctl === me) return false;
          if (ctl === 'local' || ctl === 'livre' || String(ctl).startsWith('crew:')) return true;
          return isCrew ? false : FACTION_RELATION_LADDER.indexOf(relationBetween(me, ctl)) <= FACTION_RELATION_LADDER.indexOf('rivalidade');
        };
        // Amostra pela semente (sem varrer as ~350 ilhas da região a cada passo).
        const pool = islandsOfRegion(region);
        let isl = null;
        for (let k = 0; k < 24 && pool.length && !isl; k++) { const c0 = pool[Math.floor(rnd() * pool.length) % pool.length]; if (ok(c0)) isl = c0; }
        if (!isl) continue;
        t.code = isl.code; t.islandName = isl.name;
      }
      candidates.push(t);
    }
    if (!candidates.length) return null;
    const t = candidates[0];
    if (!FACTION_TUNING.secretMoves.includes(t.tipo) && movesInRegionWeek(t.regiao, day) >= FACTION_TUNING.movesPerRegionWeek) return { wait: 'teto da semana ' + emRegiao(t.regiao), plan: t };
    if (!t.code && ['PATRULHA', 'BLOQUEIO'].includes(t.tipo) && milestoneRegionSoon(t.regiao, day)) return { wait: 'marco fixo perto em ' + t.regiao, plan: t };
    const pausedUntil = Number(L.pauses[actor.id + '|' + t.regiao]) || 0;
    if (pausedUntil >= day) return { wait: 'liderança caída em ' + t.regiao + ' até o dia ' + pausedUntil, plan: t };
    return t;
  }

  /** Notícia (pública) ou boato (secreto) de um movimento, com atraso até o mar do capitão (14.4). */
  function reportMove(actorName0, plan, text, publico, day, severity, kind, fama) {
    const here = weatherHere().region;
    const delay = newsDelayBetweenRegions(plan.regiao, here);
    if (publico) {
      const newsTipo = MOVE_NEWS_TIPO[plan.tipo || 'MARCO'] || 'bando-famoso';
      const mega = window.UVP_MEGA_UPGRADE;
      if (mega && typeof mega.propagateWorldEvent === 'function') {
        mega.propagateWorldEvent({ island: plan.islandName || (islandsOfRegion(plan.regiao)[0] || {}).name || plan.regiao, code: plan.code || null, regionWide: !plan.code, sea: plan.regiao, kind: kind || 'faccao', severity: severity || 3, faction: actorName0, title: text, step: plan.tipo || null, skipDelayed: true, newsTipo, fama });
      } else {
        publishNews({ day, tipo: newsTipo, code: plan.code || null, region: plan.regiao, island: plan.islandName || null, headline: text, severity: severity || 3, fama });
      }
    } else {
      if (!Array.isArray(state.rumors)) state.rumors = [];
      const hops = delay >= 9 ? 3 : delay >= 3 ? 2 : 1;
      state.rumors.unshift({ day, source: actorName0, trueVersion: text, spreadVersion: pro50DistortRumor(text, hops), state: hops > 1 ? 'distorcido' : 'fresco', region: plan.regiao, islandCode: plan.code || null, deliveryDay: day + delay });
      if (state.rumors.length > 30) state.rumors.length = 30;
    }
  }

  function setControl(code, fac, seat, day) {
    ensureLiving().islandControl[code] = { fac, seat: seat || null, sinceDay: day };
  }

  /** Executa o movimento e devolve {text, publico, severity, kind}. */
  function executeMove(actor, plan, day, tx) {
    const L = ensureLiving();
    const rnd = rngFor(actor.id, day, 'exec|' + plan.tipo);
    const me = actor.kind === 'crew' ? 'crew:' + actor.ref.id : actor.id;
    const name = actor.kind === 'crew' ? cap(crewRef(actor.ref)) : actor.sheet.nome;
    // Concordância: "Marinha dobra", "Guildas de Caçadores dobram".
    const vb = (sing, plur) => (actor.kind !== 'crew' && actor.sheet.plural) ? plur : sing;
    const reg = plan.regiao;
    const T = FACTION_TUNING;
    const span = (pair) => pair[0] + Math.floor(rnd() * (pair[1] - pair[0] + 1));
    let text = '';
    let severity = 3;
    let kind = 'faccao';
    switch (plan.tipo) {
      case 'PATRULHA':
        addRegionHeat(me, reg, 1);
        text = name + ' ' + vb('dobra', 'dobram') + ' as patrulhas ' + emRegiao(reg) + '.';
        severity = 2; kind = me === 'fac-mar' ? 'marinha' : 'faccao';
        break;
      case 'CARTAZ': {
        const c = crewActors().find(x => x.id === plan.crewId);
        if (!c) return null;
        const before = crewBounty(c);
        const after = bountyAfterPoster(before, crewRank(c), rnd());
        if (isSupernova(c)) { if (c.supernovas && c.supernovas[0]) c.supernovas[0].bounty = after; } else c.bounty = after;
        addRegionHeat('fac-hun', reg, 1);
        text = name + ' ' + vb('sobe', 'sobem') + ' o cartaz do ' + crewRef(c) + ' para ' + formatBerries(after) + '; caçadores chegam ' + aRegiao(reg) + '.';
        break;
      }
      case 'BLOQUEIO': {
        const days = span(T.blockade.days);
        L.blockades.unshift({ id: 'blq-' + day + '-' + me, fac: me, region: reg, fromDay: day, untilDay: day + days - 1 });
        if (L.blockades.length > 24) L.blockades.length = 24;
        text = name + ' ' + vb('fecha', 'fecham') + ' as rotas ' + deRegiao(reg) + ' por ' + days + ' dias; o preço sobe nos portos e a viagem demora mais.';
        severity = 4; kind = 'bloqueio';
        break;
      }
      case 'TOMADA': {
        const cur = controllerOf(plan.code);
        if (cur.fac === me) return null;
        const atk = forceOf(me, reg);
        const def = forceOf(cur.fac, reg);
        const seat = me === 'fac-yonkou' ? (npcHash32('yonkou|' + plan.code) % 4) + 1 : null;
        if (atk > def) {
          setControl(plan.code, me, seat, day);
          text = name + ' ' + vb('toma', 'tomam') + ' ' + plan.islandName + ' (' + reg + '), antes nas mãos ' + ofActor(cur.fac, cur.seat) + '.';
          if (typeof pro50LogOffscreenClash === 'function') pro50LogOffscreenClash(text + ' Força ' + atk + ' contra ' + def + '.');
        } else {
          text = name + ' ' + vb('tenta', 'tentam') + ' tomar ' + plan.islandName + ' (' + reg + ') e não ' + vb('consegue', 'conseguem') + '; a ilha fica com ' + theActor(cur.fac, cur.seat) + '.';
          if (typeof pro50LogOffscreenClash === 'function') pro50LogOffscreenClash(text + ' Força ' + atk + ' contra ' + def + '.');
        }
        severity = 5; kind = 'conquista';
        break;
      }
      case 'PACTO':
      case 'RUPTURA': {
        const other = plan.facId;
        if (!other || other === me || !sheetOf(other)) return null;
        const before = relationBetween(me, other);
        const after = factionRelationStep(before, plan.tipo === 'PACTO' ? 1 : -1);
        if (after === before) return null;
        setRelation(me, other, after);
        text = plan.tipo === 'PACTO' ? name + ' e ' + theActor(other) + ' se aproximam: de ' + FACTION_RELATION_LABELS[before] + ' para ' + FACTION_RELATION_LABELS[after] + '.' : name + ' ' + vb('rompe', 'rompem') + ' com ' + theActor(other) + ': de ' + FACTION_RELATION_LABELS[before] + ' para ' + FACTION_RELATION_LABELS[after] + '.';
        break;
      }
      case 'CACADA': {
        if (plan.crewId === 'PLAYER') {
          const pl = playerHuntTarget(me, reg);
          if (!pl) return null;
          const days = span(T.huntDays);
          L.hunts.unshift({ id: 'cac-' + day + '-' + me, fac: me, target: 'crew:PLAYER', region: reg, fromDay: day, untilDay: day + days - 1, tier: pl.tier });
          if (L.hunts.length > 24) L.hunts.length = 24;
          text = name + ' ' + vb('manda', 'mandam') + ' caçar ' + pl.name + ' ' + emRegiao(reg) + ' por ' + days + ' dias.';
          // A Marinha avisa os portos (caca-sobe, QG da Marinha); os caçadores caçam calados.
          if (me === 'fac-mar') publishNews({ day, tipo: 'caca-sobe', region: reg, aboutPlayer: true, fields: playerNewsFields(reg, null), verdade: text, rank: 'B' });
          break;
        }
        const c = crewActors().find(x => x.id === plan.crewId);
        if (!c) return null;
        const days = span(T.huntDays);
        L.hunts.unshift({ id: 'cac-' + day + '-' + me, fac: me, target: 'crew:' + c.id, region: reg, fromDay: day, untilDay: day + days - 1 });
        if (L.hunts.length > 24) L.hunts.length = 24;
        const hit = forceOf(me, reg) > forceOf('crew:' + c.id, reg);
        if (hit) {
          if (isSupernova(c)) c.extraMembers = Math.max(-((c.supernovas || []).length - 2), (Number(c.extraMembers) || 0) - 1); else c.members = Math.max(1, (Number(c.members) || 4) - 1);
          if (!isSupernova(c)) c.power = Math.max(20, (Number(c.power) || 50) - 2);
        }
        text = name + ' ' + vb('caça', 'caçam') + ' o ' + crewRef(c) + ' ' + emRegiao(reg) + (hit ? '; o bando perde gente.' : '; o bando escapa por pouco.');
        break;
      }
      case 'LEILAO': {
        const days = span(T.auctionDays);
        const auction = { id: 'lei-' + day + '-' + me, fac: me, code: plan.code, islandName: plan.islandName, region: reg, fromDay: day, untilDay: day + days - 1, fruit: null };
        // Fruta sem dono da faixa do mar vai para a mesa (a fruta da criação do capitão nunca vai).
        const chosen = state.captainCanon && state.captainCanon.chosenArc1Fruit ? [state.captainCanon.chosenArc1Fruit] : [];
        const fr = fruitForAuction(state.fruits, reg, auction.id, chosen);
        if (fr) {
          fr.status = 'em leilão';
          fr.sea = reg;
          fr.rumorNote = 'Na mesa de um leilão discreto em ' + plan.islandName + ' (dia ' + day + ').';
          auction.fruit = fr.name;
        }
        L.auctions.unshift(auction);
        if (L.auctions.length > 16) L.auctions.length = 16;
        text = 'Leilão discreto em ' + plan.islandName + ' (' + reg + ') por ' + days + ' dias; ' + (fr ? 'dizem que tem uma fruta do diabo na mesa.' : 'lote raro na mesa.');
        break;
      }
      case 'RECRUTAMENTO': {
        if (actor.kind === 'crew') {
          const c = actor.ref;
          if (isSupernova(c)) c.extraMembers = (Number(c.extraMembers) || 0) + 1; else c.members = (Number(c.members) || 4) + 1;
          text = cap(crewRef(c)) + ' recruta gente em ' + plan.islandName + ' (' + reg + ').';
        } else {
          L.people[me + '|' + reg] = (Number(L.people[me + '|' + reg]) || 0) + 2;
          text = name + ' ' + vb('recruta', 'recrutam') + ' em ' + plan.islandName + ' (' + reg + '); famílias reclamam de quem sumiu.';
        }
        break;
      }
      case 'SABOTAGEM': {
        if (plan.crewId) {
          const c = crewActors().find(x => x.id === plan.crewId);
          if (!c) return null;
          const win = forceOf(me, reg) >= forceOf('crew:' + c.id, reg);
          const loser = win ? c : (actor.kind === 'crew' ? actor.ref : null);
          if (loser) { if (isSupernova(loser)) loser.extraMembers = Math.max(-((loser.supernovas || []).length - 2), (Number(loser.extraMembers) || 0) - 1); else loser.members = Math.max(1, (Number(loser.members) || 4) - 1); }
          if (win && actor.kind === 'crew' && !isSupernova(actor.ref)) actor.ref.power = Math.min(99, (Number(actor.ref.power) || 50) + 2);
          text = name + (win ? ' ' + vb('afunda', 'afundam') + ' um navio do ' : ' ' + vb('ataca', 'atacam') + ' o ') + crewRef(c) + ' ' + emRegiao(reg) + (win ? '.' : ' e ' + vb('leva', 'levam') + ' a pior.');
        } else {
          const tf = factionState(plan.facId);
          if (!tf) return null;
          const back = 1 + Math.floor(rnd() * 2);
          tf.clock = Math.max(0, (Number(tf.clock) || 0) - back);
          tf.heat = clamp((Number(tf.heat) || 0) + 1, 0, T.heatMax);
          tf.status = statusFromHeat(tf.heat);
          text = 'Um golpe atinge ' + theActor(tf.id) + ' ' + emRegiao(reg) + '; a agenda atrasa.';
        }
        break;
      }
      case 'PROPAGANDA':
        text = name + ' ' + vb('espalha', 'espalham') + ' a própria versão dos fatos ' + emRegiao(reg) + '.';
        severity = 2;
        break;
      case 'LEVANTE': {
        const cur = controllerOf(plan.code);
        const days = span(T.uprisingDays);
        // O povo da ilha engrossa o levante: a força dos rebeldes conta essa gente a mais.
        const win = factionLocalForce(factionRankIn(actor.sheet, reg), peopleOf(me, reg) + T.uprisingCrowd) > forceOf(cur.fac, reg);
        L.uprisings.unshift({ id: 'lev-' + day + '-' + plan.code, fac: me, code: plan.code, islandName: plan.islandName, region: reg, fromDay: day, untilDay: day + days - 1, against: cur.fac, won: win });
        if (L.uprisings.length > 16) L.uprisings.length = 16;
        if (win) setControl(plan.code, 'livre', null, day);
        text = 'Levante em ' + plan.islandName + ' (' + reg + ') contra ' + theActor(cur.fac, cur.seat) + (win ? '; o povo segura a ilha.' : '; a guarda resiste.');
        severity = 5; kind = 'guerra';
        break;
      }
      default:
        return null;
    }
    const publico = !FACTION_TUNING.secretMoves.includes(plan.tipo);
    return { text, publico, severity, kind };
  }

  function formatBerries(v) {
    return String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' B$';
  }

  /** Um dia de agenda para um ator (facção ou bando). */
  function stepActor(actor, day, tx, out) {
    const st = actor.kind === 'crew' ? crewAgenda(actor.ref) : actor.ref;
    const seed = livingSeed();
    const rhythm = actor.kind === 'crew' ? FACTION_TUNING.ritmo.bando : FACTION_TUNING.ritmo[actor.sheet.ritmo];
    const heat = actor.kind === 'crew' ? 0 : Number(st.heat) || 0;
    if (!factionTicksOn(day, seed, actor.id, rhythm, heat)) return;
    const steps = actor.kind === 'crew' ? CREW_AGENDA : actor.sheet.metas[st.metaIdx % actor.sheet.metas.length].passos;
    const step = steps[st.passoAtual % steps.length];
    if (st.clock < st.maxClock) st.clock += 1;
    if (st.clock === st.maxClock - 1 || (st.clock >= st.maxClock && !st.pending)) {
      const p = planStep(actor, step, day);
      st.pending = p && !p.wait ? Object.assign({ forDay: day }, p) : (p && p.plan ? Object.assign({ forDay: day, waiting: p.wait }, p.plan) : null);
    }
    if (st.clock < st.maxClock) return;
    let plan = planStep(actor, step, day);
    if (plan && plan.wait) { if (actor.kind !== 'crew') st.lastAction = 'Passo adiado: ' + plan.wait + '.'; out.waits.push({ actor: actor.id, tipo: step.tipo, wait: plan.wait }); return; }
    const res = plan ? executeMove(actor, plan, day, tx) : null;
    completeStep(actor, st, steps, plan, res, day, tx, out);
  }

  /**
   * Fecha um passo executado (ou sem alvo): relógio zera, passo seguinte entra, movimento vai ao
   * registro, ao boato e ao barramento. Usado pelo dia (stepActor) e pela cena (interveneInStep).
   */
  function completeStep(actor, st, steps, plan, res, day, tx, out) {
    const step = steps[st.passoAtual % steps.length];
    const seed = livingSeed();
    // Passo concluído (ou sem alvo possível): relógio zera e o passo seguinte entra.
    st.clock = 0;
    st.pending = null;
    st.passoAtual += 1;
    st.stepsDone = (Number(st.stepsDone) || 0) + 1;
    st.maxClock = factionMaxClockFor(seed, actor.id, st.stepsDone);
    if (actor.kind !== 'crew' && st.passoAtual >= steps.length) {
      st.passoAtual = 0;
      st.metaIdx = (st.metaIdx + 1) % actor.sheet.metas.length;
      st.meta = actor.sheet.metas[st.metaIdx].meta;
    }
    if (!res) { if (actor.kind !== 'crew') st.lastAction = 'Sem alvo para ' + step.tipo + '; a agenda segue.'; return; }
    const L = ensureLiving();
    const name = actor.kind === 'crew' ? crewName(actor.ref) : actor.sheet.nome;
    const rec = { day, actor: actor.id, kind: actor.kind, name, tipo: plan.tipo, regiao: plan.regiao, code: plan.code || null, alvo: plan.crewId || plan.facId || null, publico: res.publico, texto: res.text };
    L.moves.unshift(rec);
    if (L.moves.length > MOVE_LOG_MAX) L.moves.length = MOVE_LOG_MAX;
    st.lastMoveDay = day;
    if (actor.kind === 'crew') {
      const c = actor.ref;
      if (res.publico) L.notoriety[c.id] = (Number(L.notoriety[c.id]) || 0) + 1;
      if (isSupernova(c)) advanceSupernovaProgress(c, day, res.text);
    } else {
      st.heat = clamp((Number(st.heat) || 0) + (['TOMADA', 'BLOQUEIO', 'LEVANTE', 'CACADA'].includes(plan.tipo) ? 1 : 0), 0, FACTION_TUNING.heatMax);
      st.status = statusFromHeat(st.heat);
      st.lastAction = 'Dia ' + day + ': ' + res.text;
    }
    reportMove(name, plan, res.text, res.publico, day, res.severity, res.kind, actor.kind === 'crew' ? famaIndex(crewBounty(actor.ref)) : 2);
    if (tx) tx.queueEvent('FACTION_MOVE_DONE', { actor: actor.id, tipo: plan.tipo, regiao: plan.regiao, code: plan.code || null, publico: res.publico, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    out.moves.push(rec);
  }

  /** Bando jovem cresce pela agenda: progresso, estágio e mar (os cartazes sobem por CARTAZ). */
  function advanceSupernovaProgress(c, day, text) {
    c.progressPct = Math.min(96, (Number(c.progressPct) || 18) + FACTION_TUNING.crewProgressPerStep);
    const stage = FACTION_TUNING.crewProgressStages.find(s => c.progressPct >= s.min);
    c.evolutionStage = stage.label;
    const route = seaRouteRegions(c.sea);
    const target = stage.region && route.includes(stage.region) ? stage.region : (stage.region === 'Novo Mundo' && route.includes('Grande Linha') ? 'Novo Mundo' : null);
    if (target && crewRegion(c) !== target && (target !== 'Novo Mundo' || c.progressPct >= 75)) c.region = target;
    else if (!c.region) c.region = route[0];
    if (!Array.isArray(c.historyLog)) c.historyLog = [];
    c.historyLog.unshift({ day, text });
    if (c.historyLog.length > 10) c.historyLog.length = 10;
  }

  /** Calor da facção esfria sem movimento (14.9) e o das regiões também. */
  function coolDown(day) {
    const k = FACTION_TUNING.heatDecayDays;
    state.factions.forEach(f => {
      const since = Math.max(Number(f.lastMoveDay) || 0, Number(f.lastHeatDay) || 0);
      if (day - since >= k && f.heat > 0) { f.heat -= 1; f.lastHeatDay = day; f.status = statusFromHeat(f.heat); }
    });
    if (day % k === 0) {
      const L = ensureLiving();
      Object.keys(L.regionHeat).forEach(r => Object.keys(L.regionHeat[r]).forEach(id => { L.regionHeat[r][id] = Math.max(0, L.regionHeat[r][id] - 1); }));
    }
  }

  /** Linha do jornal sobre o que o bando do jogador fez no marco. */
  function strawHatPlayerNews(choice, region) {
    const def = STRAW_HAT_SCENE.choices[choice];
    return def && def.news ? cap(playerCrewLabel(region)) + ' foi visto ' + def.news + '.' : '';
  }

  /** Marcos do Chapéu de Palha que chegaram hoje (14.7): assentos, calor, relações. */
  function stepStrawHat(day, tx, out) {
    const L = ensureLiving();
    const sched = strawHatSchedule(livingSeed());
    while (L.strawHat.done < sched.length && sched[L.strawHat.done].day <= day) {
      const m = sched[L.strawHat.done];
      L.strawHat.done += 1;
      const effects = STRAW_HAT_TUNING.effects[m.n] || [];
      const lines = effects.some(e => e.text) ? [] : [m.outcome];
      effects.forEach(e => {
        if (e.text) lines.push(e.text);
        if (e.op === 'heat') { const f = factionState(e.fac); if (f) { f.heat = clamp(f.heat + e.delta, 0, FACTION_TUNING.heatMax); f.status = statusFromHeat(f.heat); } addRegionHeat(e.fac, e.region, e.delta); }
        if (e.op === 'setback') { const f = factionState(e.fac); if (f) f.clock = Math.max(0, f.clock - e.steps); }
        if (e.op === 'people') { const sh = sheetOf(e.fac); (sh ? sh.presenca : []).forEach(r => { L.people[e.fac + '|' + r] = (Number(L.people[e.fac + '|' + r]) || 0) + e.delta; }); }
        if (e.op === 'hq') L.hq[e.fac] = e.region;
        if (e.op === 'pact') setRelation(e.a, e.b, factionRelationStep(relationBetween(e.a, e.b), 1));
        if (e.op === 'seat' && e.kind === 'shichibukai') {
          const s = (state.shichibukai || []).find(x => x.seat === e.seat);
          if (s && s.status === 'ativo' && s.origin !== 'Jogador') { s.prevHolder = s.name; s.name = 'Vaga Aberta #' + s.seat; s.status = 'vago'; s.tier = '—'; s.origin = 'Disponível'; s.note = 'Vago desde o marco ' + m.n + ' (dia ' + day + ').'; }
        }
        if (e.op === 'seat' && e.kind === 'yonkou') {
          const y = (state.yonkou || []).find(x => x.seat === e.seat);
          // Trono que o jogador ganhou em luta não muda por marco.
          if (y && y.origin !== 'Jogador') { y.prevHolder = y.name; if (e.holder) { y.name = e.holder; y.status = 'ativo'; } else y.status = e.status || 'em disputa'; y.note = 'Marco ' + m.n + ' (dia ' + day + ').'; }
        }
      });
      const isl = m.code ? islandByCode(m.code) : null;
      const rec = { n: m.n, day, title: m.title, region: m.region, code: m.code, islandName: isl ? isl.name : m.region, text: lines.join(' ') };
      L.strawHat.log.unshift(rec);
      if (L.strawHat.log.length > 24) L.strawHat.log.length = 24;
      // Quem já entrou nessa história aparece no registro e na notícia do marco.
      const mine = (ensureNpcWorld().strawHat.acts || []).find(a => a.n === m.n);
      if (mine) rec.player = mine.choice;
      reportMove('Jornal do Morgans', { regiao: m.region, islandName: rec.islandName, tipo: 'MARCO' }, 'Chapéu de Palha, ' + m.title.toLowerCase() + ': ' + lines.join(' ') + (mine && strawHatPlayerNews(mine.choice, m.region) ? ' ' + strawHatPlayerNews(mine.choice, m.region) : ''), true, day, 4, 'faccao', 3);
      if (tx) tx.queueEvent('STRAW_HAT_MILESTONE', { n: m.n, title: m.title, region: m.region, code: m.code, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
      out.milestones.push(rec);
    }
    // O próximo marco corre antes como notícia, com lugar, para o jogador decidir se vai.
    const next = sched[L.strawHat.done];
    if (next && next.code && next.day - day <= STRAW_HAT_SCENE.noticeDays && L.strawHat.noticed !== next.n) {
      L.strawHat.noticed = next.n;
      const place = islandByCode(next.code).name;
      reportMove('Jornal do Morgans', { regiao: next.region, islandName: place, tipo: 'MARCO' }, 'Um navio com bandeira de chapéu de palha foi visto a caminho de ' + place + ', ' + emRegiao(next.region) + '.', true, day, 2, 'faccao', 1);
    }
  }

  /** Atos sem testemunha podem vir à tona: sorteio diário pela semente, enquanto o caso é recente. */
  function stepHiddenDeeds(day) {
    return ensureLiving().deeds
      .filter(d => d.knownDay === null && d.proof && day > d.day && day - d.day <= DEED_DISCOVERY.maxDays
        && npcHash32('descoberta|' + livingSeed() + '|' + d.id + '|' + day) % 100 < DEED_DISCOVERY.dailyPct)
      .map(d => discoverDeed(d.id).deed).filter(Boolean);
  }

  /** Passo diário das facções e bandos (dentro da transação de advanceDays). */
  function stepFactionsDay(day, tx) {
    const L = ensureLivingWorld();
    const out = { moves: [], waits: [], milestones: [] };
    if (!L) return out;
    // A lista de facções ou de bandos pode ter sido trocada (carga, reconstrução dos bandos jovens) depois do ensureState.
    ensureFactions(); ensureSeats(L); ensureCrews(L);
    stepStrawHat(day, tx, out);
    FACTION_SHEETS.forEach(sh => { const f = factionState(sh.id); if (f) stepActor({ kind: 'faction', id: sh.id, sheet: sh, ref: f }, day, tx, out); });
    crewActors().forEach(c => stepActor({ kind: 'crew', id: c.id, ref: c }, day, tx, out));
    coolDown(day);
    stepCrewClash(day, tx);
    stepWarlord(day, tx);
    if (window.UVP_LORE_MOTOR) out.codex = window.UVP_LORE_MOTOR.stepLiving(L, day, livingSeed(), { writeIslandNote, islandsOfRegion });
    // Bloqueios, leilões, caçadas e levantes vencidos saem do registro ativo (o histórico fica nos movimentos).
    ['blockades', 'auctions', 'hunts', 'uprisings'].forEach(k => { L[k] = L[k].filter(x => x.untilDay >= day - 30); });
    return out;
  }

  // ---- Ações vindas da cena (etapa 6 liga ao diretor) ----

  /** Muda o calor de uma facção (diplomacia do bando, olheiro). */
  function adjustFactionHeat(facId, delta, reason) {
    const apply = () => {
      ensureLivingWorld();
      const f = factionState(facId);
      if (!f) return { ok: false, msg: 'Facção desconhecida.' };
      f.heat = clamp((Number(f.heat) || 0) + (Number(delta) || 0), 0, FACTION_TUNING.heatMax);
      f.status = statusFromHeat(f.heat);
      f.lastHeatDay = livingDay();
      if (reason) f.lastAction = 'Dia ' + livingDay() + ': ' + reason + '.';
      return { ok: true, id: f.id, name: f.name, heat: f.heat };
    };
    // Dentro de outra transação, junta-se a ela (UVP_TRANSACTION_ENGINE aninha).
    return runTx('Calor de facção: ' + facId, ['UVP_LIVING_WORLD'], apply);
  }

  /** Olheiro na rota: a facção mais presente no mar do navio fica sabendo (calor +1 ali). */
  function sightingByTopFaction(reason) {
    const region = weatherHere().region;
    const top = presenceIn(region)[0];
    if (!top) return null;
    addRegionHeat(top.id, region, 1);
    return adjustFactionHeat(top.id, 1, reason || 'Olheiro marcou a bandeira do bando');
  }

  /** Um rosto da facção caiu: o relógio daquela facção naquela região para até o sucessor (14.2). */
  function pauseForLeader(facId, region, reason) {
    const L = ensureLiving();
    const day = livingDay();
    const [a, b] = FACTION_TUNING.leaderPauseDays;
    const days = a + npcHash32('pausa|' + livingSeed() + '|' + facId + '|' + region + '|' + day) % (b - a + 1);
    L.pauses[facId + '|' + region] = day + days;
    const f = factionState(facId);
    if (f) f.lastAction = 'Dia ' + day + ': ' + (reason || 'liderança caída') + ' ' + emRegiao(region) + '; sucessor em ' + days + ' dias.';
    return { facId, region, untilDay: day + days };
  }

  function onNpcDied(payload) {
    const p = payload || {};
    const npc = (Array.isArray(state.npcs) ? state.npcs : []).find(n => n && (n.id === p.npcId || n.name === p.npcId)) || null;
    const keys = [p.npcId, npc && npc.id, npc && npc.name, npc && npc.bankId].filter(Boolean).map(String);
    const hits = FACTION_SHEETS.filter(sh => sh.rostos.some(r => keys.some(k => k === r || k.startsWith(r + ' ') || r === k.split(' ')[0])));
    if (!hits.length) return null;
    const isl = p.locId ? islandByCode(p.locId) : null;
    const region = isl ? regionOfPlace(isl) : (npc && npc.regionBase && REGION_DIFFICULTY.regions[npc.regionBase] ? npc.regionBase : null);
    return hits.map(sh => pauseForLeader(sh.id, region || sh.sedeRegiao, (npc && npc.name ? npc.name : 'um líder') + ' caiu'));
  }

  /** Bando derrotado perde gente (nunca some por isso). */
  function crewLosesPeople(c) {
    if (isSupernova(c)) c.extraMembers = Math.max(-((c.supernovas || []).length - 2), (Number(c.extraMembers) || 0) - 1);
    else c.members = Math.max(1, (Number(c.members) || 4) - 1);
  }

  /** Um confronto por semana entre bandos do mesmo mar, no dia que a semente marca; vira notícia. */
  function stepCrewClash(day, tx) {
    if (day % CREW_CLASH_EVERY_DAYS !== npcHash32('clash-dia|' + livingSeed()) % CREW_CLASH_EVERY_DAYS) return null;
    const r = crewClash();
    if (!r.ok) return null;
    if (window.UVP_CAUSALITY_ENGINE) window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'CREW_CLASH', label: r.text, worldDay: day, entities: [r.win.name, r.lose.name], engines: ['UVP_LIVING_WORLD'] });
    // Teto de manchetes da região (14.9): cheio, o confronto corre só como boato.
    reportMove('Jornal do Morgans', { regiao: r.region, tipo: 'CONFRONTO' }, r.text, movesInRegionWeek(r.region, day) < FACTION_TUNING.movesPerRegionWeek, day, 3, 'faccao', 1);
    if (tx) tx.queueEvent('CREW_CLASH_RESOLVED', { winner: r.win.name, loser: r.lose.name }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return r;
  }

  /**
   * Confronto entre dois bandos da mesma região, resolvido por força local (sem sorteio de vencedor).
   * Sem ids, a semente do dia escolhe o par. Sem par na mesma região, nada acontece.
   */
  function crewClash(aId, bId) {
    ensureLivingWorld();
    const all = crewActors();
    let a = aId ? all.find(c => c.id === aId) : null;
    let b = bId ? all.find(c => c.id === bId) : null;
    if (!a || !b) {
      const day = livingDay();
      const pairs = [];
      all.forEach((x, i) => all.slice(i + 1).forEach(y => { if (crewRegion(x) === crewRegion(y)) pairs.push([x, y]); }));
      if (!pairs.length) return { ok: false, reason: 'no_pair_in_region' };
      [a, b] = pairs[npcHash32('clash|' + livingSeed() + '|' + day) % pairs.length];
    }
    if (crewRegion(a) !== crewRegion(b)) return { ok: false, reason: 'different_regions' };
    const reg = crewRegion(a);
    const fa = forceOf('crew:' + a.id, reg);
    const fb = forceOf('crew:' + b.id, reg);
    const win = fa >= fb ? a : b;
    const lose = win === a ? b : a;
    crewLosesPeople(lose);
    if (!isSupernova(win)) win.power = Math.min(99, (Number(win.power) || 50) + 2);
    const L = ensureLiving();
    L.notoriety[win.id] = (Number(L.notoriety[win.id]) || 0) + 1;
    const text = cap(crewRef(win)) + ' vence o ' + crewRef(lose) + ' ' + emRegiao(reg) + '.';
    if (typeof pro50LogOffscreenClash === 'function') pro50LogOffscreenClash(text);
    return { ok: true, win, lose, region: reg, text };
  }

  /** Resumo para painel e narrador (etapa 6 usa no brief). */
  /** O bando do Chapéu de Palha como a tela mostra: relação, último marco e o próximo já anunciado. */
  function strawHatView(day) {
    const S0 = ensureLiving().strawHat;
    const next = strawHatSchedule(livingSeed())[S0.done];
    const known = next && next.code && S0.noticed === next.n;
    return {
      done: S0.done, last: S0.log[0] || null, relation: ensureNpcWorld().strawHat.relation,
      next: known ? { n: next.n, region: next.region, code: next.code, islandName: islandByCode(next.code).name, days: Math.max(0, next.day - day) } : null
    };
  }

  function factionsView() {
    ensureLivingWorld();
    const day = livingDay();
    return {
      day,
      factions: state.factions.map(f => { const sh = sheetOf(f.id); const steps = sh.metas[f.metaIdx % sh.metas.length].passos; return { id: f.id, name: f.name, tipo: f.tipo, meta: f.meta, heat: f.heat, clock: f.clock, maxClock: f.maxClock, next: steps[f.passoAtual % steps.length].tipo, pending: f.pending, lastAction: f.lastAction }; }),
      blockades: blockadesActive(day),
      uprisings: activeIn(ensureLiving().uprisings, day),
      auctions: activeIn(ensureLiving().auctions, day),
      hunts: activeIn(ensureLiving().hunts, day),
      moves: ensureLiving().moves.slice(0, 12),
      strawHat: strawHatView(day),
      seats: seatsView(day)
    };
  }

  /** Passos que vão acontecer na ilha (14.5: a cena oferece Rumo, Risco e Preço). */
  function imminentAt(code) {
    ensureLivingWorld();
    const out = [];
    state.factions.forEach(f => { if (f.pending && f.pending.code === code && !f.pending.waiting) out.push({ actor: f.id, name: f.name, tipo: f.pending.tipo, alvo: f.pending.alvoNome || null, clock: f.clock, maxClock: f.maxClock }); });
    crewActors().forEach(c => { if (c.ag && c.ag.pending && c.ag.pending.code === code && !c.ag.pending.waiting) out.push({ actor: c.id, name: crewName(c), tipo: c.ag.pending.tipo, clock: c.ag.clock, maxClock: c.ag.maxClock }); });
    return out;
  }

  /** Dias a mais numa viagem por bloqueio nas regiões do caminho. */
  function blockadeExtraDays(regions, day) {
    const set = new Set((regions || []).filter(Boolean));
    return blockadesActive(day).filter(b => set.has(b.region)).length * FACTION_TUNING.blockade.extraVoyageDays;
  }

  // --------
  // Consequências, recompensa e jornal (Pacote V, etapa 4; jornal-e-cartazes.md e faccoes-e-bandos.md, 13)
  // --------
  // Donos: state.morgansNews (lista única de notícias: só publishNews escreve, só deliverEdition entrega);
  // enginesV6.living (atos do bando, efeitos que esperam a facção saber, cartazes BNT, nota do bando com
  // cada facção, registro de edições). meta.totalBounty e worldSim.headlines são leituras
  // (UVP_SLICES.installPress, módulo 01). A IA só narra: nada aqui sai da prosa.

  const PRESS_LISTS = ['deeds', 'deedEffects', 'editions'];
  const PRESS_MAPS = ['posters', 'playerRep', 'featKinds'];
  const PRESS_COUNTERS = ['posterSeq', 'newsSeq', 'editionNo', 'deedSeq', 'pendingFeats', 'publicFeats'];
  const POSTER_STATES = ['ativo', 'capturado', 'suspensa', 'morto'];
  const HUNTING_FACTIONS = ['fac-mar', 'fac-hun'];

  /** Campos do jornal na fatia (saves antigos ganham vazios; notícias antigas ganham id, tipo e viés). */
  function ensurePressSlice(L) {
    PRESS_LISTS.forEach(k => { if (!Array.isArray(L[k])) L[k] = []; });
    PRESS_MAPS.forEach(k => { if (!L[k] || typeof L[k] !== 'object' || Array.isArray(L[k])) L[k] = {}; });
    PRESS_COUNTERS.forEach(k => { if (!Number.isFinite(Number(L[k]))) L[k] = 0; });
    if (L.pressRev !== 1 && typeof state !== 'undefined' && state) {
      if (!Array.isArray(state.morgansNews)) state.morgansNews = [];
      let n = 0;
      state.morgansNews.forEach(item => {
        if (!item || item.id) return;
        n += 1;
        const fonte = JOURNAL_MODELS.fontes[item.source] ? item.source : 'Jornal do Morgans';
        item.id = 'NEWS-A' + String(n).padStart(4, '0');
        item.fonte = fonte;
        item.tipo = 'bando-famoso';
        item.vies = JOURNAL_MODELS.fontes[fonte].viesPadrao;
        item.peso = 1;
        item.lugar = 'nota';
        item.chapeu = 'BANDOS';
        item.headline = pressSafe(item.headline || '');
        item.day = Number(item.day) || 1;
        item.deliveryDay = Number(item.deliveryDay) || item.day + 1;
        item.originSea = normalizeRegion(item.originSea);
        item.aboutPlayer = false;
        item.scope = item.scope === 'acumulando' ? 'acumulando' : 'entregue';
        if (item.scope === 'entregue') item.deliveredDay = item.deliveryDay;
      });
      L.pressRev = 1;
    }
    return L;
  }

  function normalizeRegion(r) {
    const k = String(r || '');
    if (REGION_DIFFICULTY.regions[k]) return k;
    return seaRouteRegions(k)[0];
  }

  /** Região de um lugar: ilha do atlas, local do Códex (LOC-xxx), nome de região ou o mar do navio. */
  function pressRegionOf(ref, fallback) {
    const isl = ref ? islandByCode(ref) : null;
    if (isl) return regionOfPlace(isl);
    const ent = ref ? getEntityReadOnly(ref) : null;
    if (ent && ent.sea) return normalizeRegion(ent.sea);
    if (ref && REGION_DIFFICULTY.regions[ref]) return ref;
    if (fallback && (REGION_DIFFICULTY.regions[fallback] || seaRouteRegions(fallback).length)) return normalizeRegion(fallback);
    return weatherHere().region;
  }

  /** Nome de jornal para um código (ilha do atlas, local ou pessoa do Códex, NPC conhecido). */
  function newsNameOf(ref) {
    const k = String(ref || '');
    if (!k) return '';
    const isl = islandByCode(k);
    if (isl) return isl.name;
    const ent = getEntityReadOnly(k);
    if (ent && ent.name) return ent.name;
    const npc = findKnownNpc(k);
    return npc && npc.name ? npc.name : k;
  }

  function posterList(L) { return Object.keys(L.posters).map(k => L.posters[k]).filter(Boolean); }
  function captainPoster(L) { return posterList(L).find(p => p.alvo === 'crew:capitao') || null; }
  function playerTotalBounty() { return playerBountyViewFor(state); }

  /** Como o jornal chama o bando: pelo nome, ou "o bando de <capitão>" sem nome e no Mar do Leste (seção 4). */
  function playerCrewLabel(region) {
    const named = String((state.meta && state.meta.crewName) || '').trim();
    const reg = JOURNAL_MODELS.regioes[region] || {};
    return !named || reg.chamaPeloCapitao ? 'o bando de ' + captainDisplayName() : named;
  }
  function posterCrewName() {
    const named = String((state.meta && state.meta.crewName) || '').trim();
    return named || 'Bando de ' + captainDisplayName();
  }

  /** Campos dos modelos de manchete quando a notícia é sobre o bando do jogador. */
  function playerNewsFields(region, island, extra) {
    const cp = captainPoster(ensureLiving());
    return Object.assign({
      capitao: captainDisplayName(), bando: playerCrewLabel(region), ilha: island || region, mar: region,
      alcunha: cp && cp.alcunha ? cp.alcunha : null, valor: cp ? formatBerries(cp.valor) : null,
      valor_antigo: cp && cp.valorAntigo ? formatBerries(cp.valorAntigo) : null
    }, extra || {});
  }

  /** Modelo de texto cujos campos existem todos; a escolha segue a semente. */
  function pickTemplate(list, fields, salt) {
    const usable = (list || []).filter(t => (String(t).match(/\{(\w+)\}/g) || []).every(m => {
      const val = fields[m.slice(1, -1)];
      return val !== undefined && val !== null && val !== '';
    }));
    return usable.length ? usable[npcHash32(livingSeed() + '|' + salt) % usable.length] : null;
  }

  /**
   * Publica uma notícia na lista única (formato da seção 9). Ela espera o atraso do mar até o navio e
   * sai numa edição (deliverEdition). Devolve a notícia ou null (tipo desconhecido, região sem jornal).
   * @param {object} spec {tipo, code?, region?, island?, fonte?, vies?, headline?, subtitulo?, fields?,
   *   verdade?, rank?|severity?, fama?, aboutPlayer?, valor?, cartazes?, envolvidos?, day?}
   */
  function publishNews(spec) {
    const s = spec || {};
    const L = ensureLiving();
    const tipo = JOURNAL_MODELS.tipos.find(t => t.id === s.tipo);
    if (!L || !tipo) return null;
    const day = Number(s.day) || livingDay();
    const isl = s.code ? islandByCode(s.code) : null;
    const region = pressRegionOf(s.code, s.region);
    const reg = JOURNAL_MODELS.regioes[region] || {};
    if (reg.semJornal) return null;
    const island = s.island || (isl ? isl.name : null);
    const fonte = JOURNAL_MODELS.fontes[s.fonte] ? s.fonte : (tipo.fontePreferida || reg.fonte || 'Jornal do Morgans');
    const vies = JOURNAL_MODELS.vieses.includes(s.vies) ? s.vies : JOURNAL_MODELS.fontes[fonte].viesPadrao;
    const gov = fonte === 'Governo Mundial' || fonte === 'QG da Marinha';
    const fields = Object.assign({ ilha: island || region, mar: region }, s.fields || {});
    const id = 'NEWS-D' + String(L.newsSeq + 1).padStart(4, '0');
    const tpl = s.headline || pickTemplate(tipo.manchetes, fields, id + '|h');
    if (!tpl) return null;
    L.newsSeq += 1;
    let headline = fillNewsTemplate(tpl, fields);
    const subTpl = s.subtitulo !== undefined ? s.subtitulo : pickTemplate(tipo.subtitulos, fields, id + '|s');
    let subtitulo = subTpl ? fillNewsTemplate(subTpl, fields) : '';
    if (gov) { headline = governmentPhrasing(headline); subtitulo = governmentPhrasing(subtitulo); }
    headline = cap(pressSafe(headline));
    subtitulo = subtitulo ? cap(pressSafe(subtitulo)) : '';
    const aboutPlayer = s.aboutPlayer === true;
    // Sobre o bando vale a fama dele; `fama` no pedido é o mínimo (tragédia assinada pelo Governo é manchete mesmo de bando novo).
    const fama = aboutPlayer ? Math.max(famaIndex(playerTotalBounty()), Number(s.fama) || 0) : (Number.isFinite(Number(s.fama)) ? Number(s.fama) : 1);
    const place = newsPlacement(fama, s.rank || rankFromSeverity(s.severity));
    const valor = Number.isFinite(Number(s.valor)) && s.valor !== null ? Number(s.valor) : null;
    // Novo Mundo: recompensa abaixo de 100 milhões não é manchete (vai para "Pelos cais").
    if (reg.valorMinimoManchete && valor !== null && valor < reg.valorMinimoManchete) { place.peso = Math.min(place.peso, 1); place.lugar = 'nota'; }
    const here = weatherHere().region;
    const delay = Math.max(DEED_TUNING.minPrintDelay, newsDelayBetweenRegions(region, here));
    const entry = {
      id, day, deliveryDay: day + delay, scope: 'acumulando',
      source: fonte === 'Folha do porto' ? 'Folha de ' + (island || region) : fonte, fonte,
      originSea: region, island: island || null, code: s.code || null,
      tipo: tipo.id, vies, peso: place.peso, lugar: place.lugar, chapeu: tipo.chapeu,
      headline, subtitulo, verdade: s.verdade || headline,
      cartazes: Array.isArray(s.cartazes) ? s.cartazes.slice() : [],
      envolvidos: Array.isArray(s.envolvidos) ? s.envolvidos.slice() : [],
      aboutPlayer, valor, edition: null, slot: null, deliveredDay: null
    };
    if (!Array.isArray(state.morgansNews)) state.morgansNews = [];
    state.morgansNews.unshift(entry);
    // Arquivo com teto: sai a notícia mais velha que já foi entregue ou descartada; a que espera fica.
    for (let i = state.morgansNews.length - 1; state.morgansNews.length > DEED_TUNING.maxNewsArchive && i >= 0; i--) {
      if (state.morgansNews[i] && state.morgansNews[i].scope !== 'acumulando') state.morgansNews.splice(i, 1);
    }
    return entry;
  }

  /**
   * Entrega a edição do dia no mar do navio (seção 8): até 6 notícias, 1 manchete, até 3 colunas e até
   * 4 notas, e pelo menos metade sobre o mundo. O que não cabe fica para a próxima; o que espera demais
   * sai da fila. O capitão passa a saber do que leu.
   */
  function deliverEdition(day, tx) {
    const L = ensureLiving();
    if (!L || !Array.isArray(state.morgansNews)) return null;
    const here = weatherHere().region;
    if ((JOURNAL_MODELS.regioes[here] || {}).semJornal) return null;
    const E = JOURNAL_MODELS.edicao;
    state.morgansNews.forEach(n => {
      if (n && n.scope === 'acumulando' && day - Number(n.deliveryDay) > DEED_TUNING.staleDays) n.scope = 'descartada';
    });
    const byWeight = (a, b) => (b.peso - a.peso) || (a.day - b.day) || String(a.id).localeCompare(String(b.id));
    const due = state.morgansNews.filter(n => n && n.scope === 'acumulando' && Number(n.deliveryDay) <= day).sort(byWeight);
    if (!due.length) return null;
    const world = due.filter(n => !n.aboutPlayer);
    const mine = due.filter(n => n.aboutPlayer);
    const half = Math.floor(E.maxNoticias / 2);
    const pCount = Math.min(mine.length, half, world.length);
    const chosen = mine.slice(0, pCount).concat(world.slice(0, E.maxNoticias - pCount)).sort(byWeight);
    let lead = null;
    const columns = [];
    const notes = [];
    chosen.forEach(n => {
      if (n.lugar !== 'nota') {
        if (!lead) lead = n;
        else if (columns.length < E.maxColunas) columns.push(n);
      } else if (notes.length < E.maxNotas) notes.push(n);
    });
    let items = [lead].concat(columns, notes).filter(Boolean);
    // Metade da edição é do mundo: notícia do bando a mais volta para a fila (a mais leve primeiro).
    while (items.filter(n => n.aboutPlayer).length > items.filter(n => !n.aboutPlayer).length) {
      const drop = items.filter(n => n.aboutPlayer).sort(byWeight).pop();
      items = items.filter(n => n !== drop);
      if (drop === lead) lead = null;
    }
    if (!items.length) return null;
    if (!lead) lead = items.find(n => n.lugar !== 'nota') || null;
    L.editionNo += 1;
    const no = L.editionNo;
    if (!Array.isArray(state.captainKnowledge)) state.captainKnowledge = [];
    items.forEach(n => {
      n.scope = 'entregue';
      n.edition = no;
      n.slot = n === lead ? 'manchete' : (n.lugar === 'nota' ? 'nota' : 'coluna');
      n.deliveredDay = day;
      const sig = 'news|' + n.id;
      if (!state.captainKnowledge.some(k => k && k.sig === sig)) state.captainKnowledge.unshift({ sig, day, source: n.source, fact: n.headline });
    });
    if (state.captainKnowledge.length > 50) state.captainKnowledge.length = 50;
    const ed = { no, day, region: here, lead: lead ? lead.id : null, columns: items.filter(n => n.slot === 'coluna').map(n => n.id), notes: items.filter(n => n.slot === 'nota').map(n => n.id), items: items.length };
    L.editions.unshift(ed);
    if (L.editions.length > DEED_TUNING.editionsKept) L.editions.length = DEED_TUNING.editionsKept;
    if (tx) tx.queueEvent('NEWS_EDITION_DELIVERED', { edition: no, day, region: here, items: items.length, leadId: ed.lead }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return ed;
  }

  /** Dias até a facção saber de um ato na região (atraso de notícia até o mar dela mais perto). */
  function factionLearnDelay(facId, region) {
    const sh = sheetOf(facId);
    if (!sh || !sh.presenca.length || sh.presenca.includes(region)) return 1;
    return Math.max(1, Math.min.apply(null, sh.presenca.map(r => newsDelayBetweenRegions(region, r))));
  }

  /** Muda a nota do bando com a facção (-100 a 100); ganho dá um quarto negativo a quem está em guerra aberta com ela. */
  function changePlayerRep(facId, delta, reason) {
    const L = ensureLiving();
    if (!sheetOf(facId)) return null;
    const d = Math.round(Number(delta) || 0);
    const before = Number(L.playerRep[facId]) || 0;
    L.playerRep[facId] = clamp(before + d, -100, 100);
    const ripple = [];
    if (d > 0) {
      FACTION_SHEETS.forEach(sh => {
        if (sh.id === facId || relationBetween(facId, sh.id) !== 'guerra_aberta') return;
        const loss = Math.round(d * DEED_TUNING.enemyShare);
        if (!loss) return;
        L.playerRep[sh.id] = clamp((Number(L.playerRep[sh.id]) || 0) - loss, -100, 100);
        ripple.push({ fac: sh.id, delta: -loss });
      });
    }
    if (reason) safeLedger('REPUTAÇÃO', sheetOf(facId).nome + ' ' + (d >= 0 ? '+' : '') + d + ' (' + reason + ').');
    return { fac: facId, before, after: L.playerRep[facId], standing: factionStanding(L.playerRep[facId]).id, ripple };
  }

  /** Rank do cartaz: o do capitão ou o do ato, o maior, preso ao teto da região. */
  function posterRankFor(deed) {
    const mine = actorRankFromScores(getActorAxes('PLAYER').scores);
    const r = rankIndex(mine) >= rankIndex(deed.rank) ? mine : deed.rank;
    return clampRankToRegion(r, deed.region);
  }

  /** Valor arredondado para baixo (o teto do membro nunca passa do capitão). */
  function floorBounty(v) {
    const n = Math.max(0, Number(v) || 0);
    return n <= 10000000 ? Math.floor(n / 100000) * 100000 : Math.floor(n / 1000000) * 1000000;
  }

  /** Emite um cartaz BNT (seção 9), com erro da Marinha pela semente (7.4). */
  function issuePoster(alvo, nome, valor, rank, mar, day, tx) {
    const L = ensureLiving();
    L.posterSeq += 1;
    const id = 'BNT-' + String(L.posterSeq).padStart(3, '0');
    const seed = livingSeed();
    let erro = npcHash32(seed + '|cartaz|' + id) % 100 < DEED_TUNING.posterErrorPct ? ['foto', 'nome', 'bando'][npcHash32(seed + '|erro|' + id) % 3] : null;
    const other = erro === 'bando' ? topCrewIn(mar, null) : null;
    if (erro === 'bando' && !other) erro = 'foto';
    const poster = {
      id, alvo, nomeImpresso: erro === 'nome' ? misspellName(nome) : nome, alcunha: null,
      valor, valorAntigo: null, condicao: 'vivo-ou-morto', estado: 'ativo', erro, rank, mar,
      bando: other ? crewName(other) : posterCrewName(), diaEmissao: day, diaAtualizado: day, retrato: null
    };
    L.posters[id] = poster;
    if (tx) tx.queueEvent('BOUNTY_ISSUED', { posterId: id, alvo, valor, valorAntigo: null, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return poster;
  }

  /** Sobe um cartaz do bando em `steps` passos (`pace`: outra regra de passo); foto errada some com a foto nova. */
  function raisePoster(p, steps, rank, rnd, day, ceiling, tx, pace) {
    const old = p.valor;
    let val = old;
    for (let i = 0; i < steps; i++) val = (pace || playerBountyAfterFeat)(val, rank, rnd());
    if (ceiling !== null && ceiling !== undefined) val = Math.min(val, floorBounty(ceiling));
    if (val <= old) return false;
    p.valorAntigo = old;
    p.valor = val;
    p.diaAtualizado = day;
    if (rankIndex(rank) > rankIndex(p.rank)) p.rank = rank;
    if (p.erro === 'foto') p.erro = null;
    if (tx) tx.queueEvent('BOUNTY_ISSUED', { posterId: p.id, alvo: p.alvo, valor: val, valorAntigo: old, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return true;
  }

  /**
   * O cais viu o capitão cair (ou fugir, que custa menos): o cartaz perde fameLossPct, sem passar do
   * limiar de quem já é da Pior Geração. Sem cartaz ainda, esquece-se um feito guardado.
   * @returns {{from: number, to: number}|null}
   */
  function fameAfterDefeat(foeName, tx, fled) {
    const L = ensureLiving();
    const cp = captainPoster(L);
    if (!cp) { L.pendingFeats = Math.max(0, L.pendingFeats - 1); return null; }
    if (cp.estado !== 'ativo') return null;
    const a = arcsState();
    const named = Boolean(a && a.supernovas && a.supernovas.some(s => s.alvo === cp.alvo));
    const least = Math.max(BOUNTY_BANDS.E[0], named ? ARC_TUNING.SUPERNOVA_THRESHOLD : 0);
    const cut = floorBounty(cp.valor * (1 - (fled ? COMBAT_ROUND.flee : COMBAT_FLOW.defeat).fameLossPct / 100));
    const from = cp.valor;
    // O piso não pode cair no arredondamento.
    const to = cut >= least ? cut : roundBounty(least) >= least ? roundBounty(least) : roundBounty(least) + (least <= 10000000 ? 100000 : 1000000);
    if (to >= from) return null;
    const day = livingDay();
    cp.valorAntigo = from;
    cp.valor = to;
    cp.diaAtualizado = day;
    const region = pressRegionOf(state.islandCode || null, weatherHere().region);
    const isl = state.islandCode ? islandByCode(state.islandCode) : null;
    publishNews({ tipo: 'derrota', region, code: state.islandCode || null, rank: cp.rank, aboutPlayer: true, valor: to, cartazes: [cp.id], envolvidos: ['crew:capitao'],
      headline: fled ? '{capitao} foge em {ilha}, e o cartaz encolhe' : '{capitao} cai em {ilha}, e o cartaz encolhe',
      subtitulo: fled ? 'Quem estava no cais conta que {rival} nem precisou correr.' : 'Quem estava no cais conta que {rival} ficou de pé.',
      verdade: fled ? captainDisplayName() + ' fugiu de ' + foeName + '.' : foeName + ' derrubou ' + captainDisplayName() + '.',
      fields: playerNewsFields(region, isl ? isl.name : null, { rival: foeName }) });
    if (tx) tx.queueEvent('BOUNTY_ISSUED', { posterId: cp.id, alvo: cp.alvo, valor: to, valorAntigo: from, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return { from, to };
  }

  /**
   * Feito público chegou à Marinha: primeiro cartaz ou cartaz novo (5.3), cartaz de membro e alcunha.
   * Antes do fim do arco 1 o feito fica guardado (o primeiro cartaz nasce depois do arco).
   */
  function applyFeat(deed, steps, day, tx) {
    const L = ensureLiving();
    const a = arc1State();
    const worth = WITNESS_RULES.poster[deed.watch] || 1;
    // Sem quem conte, não há rosto para pôr no primeiro cartaz.
    if ((a && a.status !== 'concluido') || (worth < 1 && !captainPoster(L))) { L.pendingFeats += steps; return { held: true }; }
    if (worth >= 1) {
      L.publicFeats += 1;
      L.featKinds[deed.kind] = (Number(L.featKinds[deed.kind]) || 0) + 1;
    }
    const pace = worth === 1 ? null : (val, rank, roll) => floorBounty(val + (playerBountyAfterFeat(val, rank, roll) - val) * worth);
    const rnd = npcRng('cartaz|' + livingSeed() + '|' + deed.id);
    const rank = posterRankFor(deed);
    const base = { code: deed.code, region: deed.region, island: deed.island, rank: deed.rank, aboutPlayer: true, day };
    let cp = captainPoster(L);
    const out = { issued: [], raised: [] };
    const capCeiling = arcsPosterCeiling('crew:capitao');
    if (!cp) {
      const total = steps + Math.min(DEED_TUNING.maxPendingSteps, L.pendingFeats);
      L.pendingFeats = 0;
      let val = 0;
      for (let i = 0; i < total; i++) val = bountyAfterPoster(val, rank, rnd());
      if (capCeiling !== null) val = Math.min(val, capCeiling);
      cp = issuePoster('crew:capitao', captainDisplayName(), val, rank, deed.region, day, tx);
      out.issued.push(cp.id);
      publishNews(Object.assign({}, base, { tipo: 'primeiro-cartaz', valor: cp.valor, cartazes: [cp.id], envolvidos: ['crew:capitao'], verdade: deed.verdade, fields: playerNewsFields(deed.region, deed.island) }));
    } else if (raisePoster(cp, steps, rank, rnd, day, capCeiling, tx, pace)) {
      out.raised.push(cp.id);
      publishNews(Object.assign({}, base, { tipo: 'recompensa-sobe', valor: cp.valor, cartazes: [cp.id], envolvidos: ['crew:capitao'], verdade: deed.verdade, fields: playerNewsFields(deed.region, deed.island) }));
    }
    // Membro que fez o feito ganha cartaz próprio, pelo que ele fez: pode passar o do capitão.
    const member = deed.memberId ? (state.crew || []).find(c => c && c.id === deed.memberId) : null;
    if (member) {
      const alvo = 'crew:' + member.id;
      const ceiling = arcsPosterCeiling(alvo);
      const mp = posterList(L).find(p => p.alvo === alvo);
      if (!mp) {
        const val = floorBounty(Math.min(ceiling === null ? Infinity : ceiling, bountyAfterPoster(0, rank, rnd())));
        if (val > 0) {
          const np = issuePoster(alvo, member.name, val, rank, deed.region, day, tx);
          out.issued.push(np.id);
          publishNews(Object.assign({}, base, { tipo: 'membro-em-destaque', valor: np.valor, cartazes: [np.id], envolvidos: [alvo], verdade: deed.verdade, fields: playerNewsFields(deed.region, deed.island, { membro: member.name }) }));
        }
      } else if (raisePoster(mp, steps, rank, rnd, day, ceiling, tx, pace)) out.raised.push(mp.id);
    }
    // Alcunha do jornal pelo tipo de feito mais repetido (3 feitos públicos).
    if (!cp.alcunha && L.publicFeats >= DEED_TUNING.nicknameAtFeats) {
      const kinds = Object.keys(DEED_TUNING.nicknames);
      const top = kinds.slice().sort((x, y) => (Number(L.featKinds[y]) || 0) - (Number(L.featKinds[x]) || 0) || kinds.indexOf(x) - kinds.indexOf(y))[0];
      if (top && (Number(L.featKinds[top]) || 0) > 0) {
        cp.alcunha = DEED_TUNING.nicknames[top];
        publishNews(Object.assign({}, base, { tipo: 'alcunha-nova', cartazes: [cp.id], envolvidos: ['crew:capitao'], verdade: deed.verdade, fields: playerNewsFields(deed.region, deed.island) }));
      }
    }
    return out;
  }

  /** O ato ficou conhecido: povo e boato na hora, facções e cartaz pelo atraso, preço e jornal. */
  function deedBecomesKnown(deed, tx) {
    const def = DEED_TYPES[deed.kind];
    const L = ensureLiving();
    const day = livingDay();
    deed.knownDay = day;
    arcsOnDeed(deed, def);
    // O Governo descobriu que o Corsário avisou quem devia caçar.
    if (deed.kind === 'avisar-procurado' && warlordSlice().status === 'pacto') breakWarlordPact('mentira', day, tx);
    const quiet = deed.watch === 0;
    if (!def.discreto && !quiet) {
      if (def.povo && deed.code) {
        const soc = logSocialEvent({ kind: def.povo > 0 ? 'favor' : 'traicao', actorId: 'PLAYER', locationId: deed.code, witnessed: true, weight: def.povo, note: deed.verdade });
        if (soc && soc.ok) propagateRumor(soc.record.id);
      }
      if (!Array.isArray(state.rumors)) state.rumors = [];
      const told = deed.discovered ? deed.verdade + ' ' + deed.proof : deed.verdade;
      state.rumors.unshift({ day, source: 'Cais de ' + deed.island, trueVersion: told, spreadVersion: pro50DistortRumor(told, 1), state: 'fresco', region: deed.region, deliveryDay: day, deedId: deed.id });
      if (state.rumors.length > 30) state.rumors.length = 30;
      deed.witnesses = npcWitnessDeed(deed, def, day);
      if (deed.code) writeIslandNote(L, deed.code, { day, text: deed.verdade, ref: deed.kind, by: 'bando' });
    }
    Object.keys(def.rep).forEach(fac => {
      if (sheetOf(fac)) L.deedEffects.push({ deedId: deed.id, type: 'rep', fac, delta: def.rep[fac], dueDay: day + factionLearnDelay(fac, deed.region) });
    });
    if (def.feat > 0) L.deedEffects.push({ deedId: deed.id, type: 'feat', steps: def.feat * DEED_TUNING.stepsPerFeat, dueDay: day + factionLearnDelay('fac-mar', deed.region) });
    if (def.econ && deed.code && islandByCode(deed.code)) applyEventShock(deed.code, def.econ, severityFromRank(deed.rank), deed.verdade);
    if (def.tipo && !quiet) {
      const fields = playerNewsFields(deed.region, deed.island, { oficial: deed.oficial, numero: deed.numero, membro: deed.memberName });
      const base = { tipo: def.tipo, code: deed.code, region: deed.region, island: deed.island, rank: deed.rank, aboutPlayer: true, verdade: deed.verdade, fields, envolvidos: ['crew:capitao'] };
      if (def.marineDefeat) {
        // A mesma derrota da Marinha sai de dois jeitos: o Morgans exagera, o Governo encobre (seção 6).
        const m = publishNews(Object.assign({}, base, { fonte: 'Jornal do Morgans' }));
        const govTpl = pickTemplate(DEED_TUNING.governmentLines[deed.kind] || DEED_TUNING.governmentLines[def.tipo], fields, deed.id + '|gov');
        const g = govTpl ? publishNews(Object.assign({}, base, { fonte: 'Governo Mundial', headline: govTpl, subtitulo: 'O Governo pede que civis denunciem qualquer navio sem bandeira registrada.' })) : null;
        deed.news = [m, g].filter(Boolean).map(n => n.id);
      } else {
        const n = publishNews(base);
        deed.news = n ? [n.id] : [];
      }
    }
  }

  function recordDeedBody(p, tx) {
    const def = DEED_TYPES[p.kind];
    if (!def) return { ok: false, msg: 'Ato desconhecido: ' + p.kind };
    const L = ensureLiving();
    const day = livingDay();
    const code = p.code !== undefined ? p.code : (state.islandCode || null);
    const isl = code ? islandByCode(code) : null;
    const region = pressRegionOf(code, p.region);
    const island = p.island || (isl ? isl.name : newsNameOf(code) || (state.meta && state.meta.location) || region);
    const key = [p.kind, code || region, day, p.key || ''].join('|');
    const dup = L.deeds.find(d => d.key === key);
    if (dup) return { ok: true, deduplicated: true, deed: dup };
    L.deedSeq += 1;
    const member = p.memberId ? (state.crew || []).find(c => c && c.id === p.memberId) : null;
    const fields = playerNewsFields(region, island, { oficial: p.oficial || 'quem estava no caminho', membro: member ? member.name : 'Um tripulante' });
    const deed = {
      id: 'ATO-' + String(L.deedSeq).padStart(4, '0'), key, day, kind: p.kind, code, region, island,
      rank: deedRankIn(p.rank || 'D', region), witnessed: p.witnessed !== false, knownDay: null,
      oficial: p.oficial || null, numero: p.numero || null, memberId: member ? member.id : null, memberName: member ? member.name : null,
      verdade: p.verdade ? String(p.verdade) : cap(fillNewsTemplate(def.verdade, fields)), news: [], proof: p.witnessed === false && p.proof ? String(p.proof) : null
    };
    // Quanta gente viu (WITNESS_RULES): pesa no cartaz e no que corre de boca em boca.
    if (p.watch !== undefined) deed.watch = p.watch;
    L.deeds.unshift(deed);
    if (L.deeds.length > 80) L.deeds.length = 80;
    if (deed.witnessed) deedBecomesKnown(deed, tx);
    if (tx) tx.queueEvent('DEED_RECORDED', { id: deed.id, kind: deed.kind, code, region, witnessed: deed.witnessed, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return { ok: true, deed };
  }

  /**
   * Ato do bando do jogador (faccoes-e-bandos 13.2; jornal 3.1). Só conta o que alguém viu: sem
   * testemunha o ato fica guardado, e só uma prova (`proof`) o traz à tona. Roda na transação de quem chama (ou abre a sua).
   * @param {object} input {kind, code?, region?, island?, rank?, oficial?, numero?, memberId?, witnessed?, proof?, key?, verdade?}
   */
  function recordDeed(input) {
    const p = input || {};
    return runTx('Ato do bando: ' + p.kind, ['UVP_LIVING_WORLD', 'UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE'], (tx) => recordDeedBody(p, tx));
  }

  /**
   * Alguém achou a prova de um ato sem testemunha: daqui em diante ele corre como se tivesse sido visto. Sem prova
   * (a que o ato deixou ou uma nova), ninguém leva culpa.
   */
  function discoverDeed(deedId, proof) {
    return runTx('Ato descoberto: ' + deedId, ['UVP_LIVING_WORLD', 'UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE'], (tx) => {
      const deed = ensureLiving().deeds.find(d => d.id === deedId);
      if (!deed) return { ok: false, msg: 'Ato não encontrado.' };
      if (deed.knownDay !== null) return { ok: true, already: true, deed };
      deed.proof = deed.proof || (proof ? String(proof) : null);
      if (!deed.proof) return { ok: false, code: 'NO_PROOF', msg: 'Sem prova, o ato continua sem dono.' };
      deed.discovered = true;
      deedBecomesKnown(deed, tx);
      return { ok: true, deed };
    });
  }

  /** Efeitos que chegaram hoje: a facção soube (nota) e a Marinha soube (cartaz). */
  function processDeedEffects(day, tx) {
    const L = ensureLiving();
    const due = L.deedEffects.filter(e => e.dueDay <= day);
    if (!due.length) return [];
    L.deedEffects = L.deedEffects.filter(e => e.dueDay > day);
    return due.map(e => {
      const deed = L.deeds.find(d => d.id === e.deedId) || null;
      if (e.type === 'rep') return Object.assign({ type: 'rep' }, changePlayerRep(e.fac, e.delta, deed ? deed.verdade : null));
      return deed ? Object.assign({ type: 'feat' }, applyFeat(deed, e.steps, day, tx)) : null;
    }).filter(Boolean);
  }

  /** Captura, soltura, perdão ou morte dada pelo Governo: muda o estado do cartaz, sem cartaz novo (7.3). */
  function setPosterState(ref, estado, opts) {
    const o = opts || {};
    return runTx('Cartaz: ' + ref + ' → ' + estado, ['UVP_LIVING_WORLD'], () => {
      const L = ensureLiving();
      const p = L.posters[ref] || posterList(L).find(x => x.alvo === ref);
      if (!p) return { ok: false, msg: 'Cartaz não encontrado.' };
      if (!POSTER_STATES.includes(estado)) return { ok: false, msg: 'Estado de cartaz inválido: ' + estado };
      const before = p.estado;
      p.estado = estado;
      if (o.condicao && JOURNAL_MODELS.cartaz.condicoes[o.condicao]) p.condicao = o.condicao;
      if (o.nomeCorrigido) { p.nomeImpresso = o.nomeCorrigido; if (p.erro === 'nome') p.erro = null; }
      if (estado === 'capturado' && before !== 'capturado') {
        const who = p.alvo === 'crew:capitao' ? captainDisplayName() : p.nomeImpresso;
        const region = weatherHere().region;
        publishNews({ tipo: 'captura', region, code: state.islandCode || null, aboutPlayer: true, cartazes: [p.id], envolvidos: [p.alvo], fields: playerNewsFields(region, newsNameOf(state.islandCode) || region, { membro: who }) });
      }
      return { ok: true, poster: p, before };
    });
  }

  /** Muda a nota do bando com uma facção por cena (convite, pacto, traição). */
  function adjustPlayerRep(facId, delta, reason) {
    return runTx('Reputação com facção: ' + facId, ['UVP_LIVING_WORLD'], () => {
      const r = changePlayerRep(facId, delta, reason || 'cena');
      return r ? Object.assign({ ok: true }, r) : { ok: false, msg: 'Facção desconhecida.' };
    });
  }

  /** O bando vira alvo de caça desta facção nesta região? (4.3: a partir de 30 milhões, com cartaz.) */
  function playerHuntTarget(facId, region) {
    if (!HUNTING_FACTIONS.includes(facId)) return null;
    if (weatherHere().region !== region || !captainPoster(ensureLiving())) return null;
    const total = playerTotalBounty();
    const tier = pro50BountyResponseTier(total);
    return tier === 'Patrulha Local' ? null : { bounty: total, tier, name: playerCrewLabel(region) };
  }

  /** Lado de quem caiu em combate (para saber que ato foi): Marinha, civil, caçador ou outro. */
  function defenderSide(defId) {
    const id = String(defId || '');
    const ent = getEntityReadOnly(id);
    const known = findKnownNpc(id) || (typeof npcBankById === 'function' ? npcBankById(id) : null);
    const name = (known && known.name) || (ent && ent.name) || 'um desconhecido';
    const text = [ent && ent.role, ent && ent.fields && ent.fields['Alianças'], known && known.role, known && known.profession, known && known.summary].filter(Boolean).join(' ');
    if (/Marinha|marinheir|almirante|comodoro|guarnição/i.test(text)) return { name, side: 'marinha' };
    if ((known && known.kind === 'civil') || /\bcivil\b|pescador|mercador|camponês|criança/i.test(text)) return { name, side: 'civil' };
    if (/caçador(a)? de recompensa/i.test(text)) return { name, side: 'cacador' };
    return { name, side: 'outro' };
  }

  /** Vitória do capitão em combate vira ato (vitória sobre a Marinha, ataque a civis ou briga). */
  function deedFromDefeat(defId, defRank, input, tx) {
    const p = input || {};
    const who = defenderSide(defId);
    const kind = who.side === 'marinha' ? (p.naval ? 'afundar-navio-marinha' : 'vitoria-marinha') : who.side === 'civil' ? 'ataque-civis' : 'briga';
    const v = ensureState();
    const atSea = Boolean(v && v.voyage && v.voyage.active);
    // Quem cai e sobrevive conta, e marinheiro de mercante também. Morte no mar aberto, sem ninguém por perto, fica
    // guardada: só vira culpa se sobrou prova.
    const watch = watchOf(defId);
    const witnessed = p.witnessed !== undefined ? Boolean(p.witnessed) : !(p.lethal && atSea) || raidWith(defId) || watch > 0;
    const rnd = npcRng('prova-no-mar|' + livingSeed() + '|' + defId + '|' + livingDay());
    const proof = !witnessed && rnd() * 100 < DEED_DISCOVERY.seaProofPct ? pickOne(DEED_DISCOVERY.seaProofs, rnd) : null;
    return recordDeedBody({ kind, rank: defRank, oficial: who.name, witnessed, proof, key: String(defId).toUpperCase(), memberId: p.memberId || null, watch }, tx);
  }

  /** Visão do jornal e dos cartazes para painel e narrador (etapa 6). */
  function pressView() {
    const L = ensureLiving();
    const ed = L.editions[0] || null;
    const byId = new Map((state.morgansNews || []).filter(Boolean).map(n => [n.id, n]));
    return {
      edition: ed ? Object.assign({}, ed, { leadNews: byId.get(ed.lead) || null, columnNews: ed.columns.map(id => byId.get(id)).filter(Boolean), noteNews: ed.notes.map(id => byId.get(id)).filter(Boolean) }) : null,
      waiting: (state.morgansNews || []).filter(n => n && n.scope === 'acumulando').length,
      posters: posterList(L).map(p => Object.assign({}, p, { valorTexto: formatBerries(p.valor), extenso: bountyInWords(p.valor), novoValor: Boolean(p.valorAntigo) })),
      totalBounty: playerTotalBounty(),
      fame: getCrewPhaseByBounty(playerTotalBounty()),
      response: pro50BountyResponseTier(playerTotalBounty()),
      standings: FACTION_SHEETS.map(sh => Object.assign({ id: sh.id, name: sh.nome }, factionStanding(L.playerRep[sh.id]))),
      deeds: L.deeds.slice(0, 12)
    };
  }

  // --------
  // O jogador no meio do mundo vivo (Pacote V, etapa 6; faccoes-e-bandos 14.3 e 14.5)
  // --------

  /** Ator (facção ou bando) pelo id, no formato que stepActor usa. */
  function actorById(id) {
    const sh = FACTION_SHEETS.find(x => x.id === id);
    if (sh) { const f = factionState(sh.id); return f ? { kind: 'faction', id: sh.id, sheet: sh, ref: f } : null; }
    const c = crewActors().find(x => x.id === id);
    return c ? { kind: 'crew', id: c.id, ref: c } : null;
  }

  function actorAgendaOf(actor) { return actor.kind === 'crew' ? crewAgenda(actor.ref) : actor.ref; }
  function actorStepsOf(actor, st) { return actor.kind === 'crew' ? CREW_AGENDA : actor.sheet.metas[st.metaIdx % actor.sheet.metas.length].passos; }

  /** Região da ilha atual do navio (a do tempo, que já trata viagem). */
  function hereRegion() {
    const isl = state.islandCode ? islandByCode(state.islandCode) : null;
    return isl ? regionOfPlace(isl) : weatherHere().region;
  }

  /**
   * Escolha da cena 14.5 sobre um passo que vai acontecer na ilha do capitão. Ajudar executa o passo
   * agora (uma vez: o relógio zera); atrapalhar atrasa o relógio e esquenta a facção; lucrar põe
   * berries no bolso e custa confiança. Ficar de fora não chama nada: o passo segue no dia dele.
   * @param {string} actorId id da facção ou do bando (de imminentAt)
   * @param {'ajudar'|'atrapalhar'|'lucrar'} choice
   */
  function interveneInStep(actorId, choice) {
    const def = FACTION_INTERVENTION[choice];
    if (!def) return { ok: false, msg: 'Escolha desconhecida: ' + choice };
    const blocked = playerGate('faction_step');
    if (blocked) return blocked;
    return runTx('Cena 14.5 (' + choice + '): ' + actorId, ['UVP_LIVING_WORLD', 'UVP_ECON_ENGINE'], (tx) => {
      ensureLivingWorld();
      const actor = actorById(actorId);
      if (!actor) return { ok: false, msg: 'Ninguém com esse nome age por aqui.' };
      const st = actorAgendaOf(actor);
      const code = state.islandCode || null;
      if (!st.pending || !code || st.pending.code !== code || st.pending.waiting) return { ok: false, msg: 'Esse passo não está para acontecer nesta ilha.' };
      const day = livingDay();
      const region = hereRegion();
      const name = actor.kind === 'crew' ? crewName(actor.ref) : actor.sheet.nome;
      const tipo = st.pending.tipo;
      const facId = actor.kind === 'faction' ? actor.id : null;
      const what = FACTION_STEP_SCENE_TEXT[tipo] || 'mexer na ilha';
      let text;
      let rep = null;
      let profit = 0;
      if (choice === 'ajudar') {
        const steps = actorStepsOf(actor, st);
        const plan = planStep(actor, steps[st.passoAtual % steps.length], day);
        if (!plan || plan.wait) return { ok: false, msg: 'O passo de ' + name + ' não tem como sair agora.' };
        const res = executeMove(actor, plan, day, tx);
        completeStep(actor, st, steps, plan, res, day, tx, { moves: [], waits: [], milestones: [] });
        text = 'O bando deu uma mão a ' + name + ' para ' + what + '.';
        if (facId) rep = changePlayerRep(facId, def.rep, 'ajudou a ' + what);
      } else if (choice === 'atrapalhar') {
        const back = FACTION_TUNING.sabotageSetback[def.setback];
        st.clock = Math.max(0, st.clock - back);
        st.pending = null;
        text = 'O bando atrapalhou ' + name + ', que queria ' + what + '.';
        if (facId) {
          rep = changePlayerRep(facId, def.rep, 'atrapalhou quem queria ' + what);
          addRegionHeat(facId, region, def.heat);
          st.heat = clamp((Number(st.heat) || 0) + def.heat, 0, FACTION_TUNING.heatMax);
          st.status = statusFromHeat(st.heat);
          st.lastHeatDay = day;
          st.lastAction = 'Dia ' + day + ': agenda atrasada em ' + newsNameOf(code) + ' por gente do bando do capitão.';
        }
      } else {
        profit = interventionProfit(region);
        state.meta.berries = (Number(state.meta.berries) || 0) + profit;
        safeLedger('OPORTUNIDADE', 'Lucro com o passo de ' + name + ' em ' + newsNameOf(code) + ': +' + formatBerries(profit) + '.');
        text = 'O bando lucrou com a confusão enquanto ' + name + ' tentava ' + what + '.';
        if (facId) rep = changePlayerRep(facId, def.rep, 'lucrou com a confusão');
      }
      writeIslandNote(ensureLiving(), code, { day, text, ref: choice === 'ajudar' ? tipo : null, by: 'bando' });
      if (tx) tx.queueEvent('FACTION_STEP_INTERVENED', { actor: actorId, choice, tipo, code, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
      return { ok: true, choice, actor: actorId, name, tipo, text, profit, rep };
    });
  }

  /**
   * Pressão do mundo vivo sobre o próximo encontro na região do navio (14.3): calor das facções
   * presentes e caçada ao bando. Só leitura.
   */
  function encounterPressureHere() {
    ensureLivingWorld();
    const L = ensureLiving();
    const day = livingDay();
    const region = weatherHere().region;
    const heat = {};
    // Vigia de alguém do bando tira um ponto do calor de quem procura; peça caçada à mostra soma um aos caçadores.
    const watch = watchActive() ? CREW_ACT_TUNING.watchHeat : 0;
    presenceIn(region).forEach(p => { if (p.heat - watch > 0) heat[p.id] = p.heat - watch; });
    if (huntedPieceInView()) heat['fac-hun'] = (heat['fac-hun'] || 0) + PROVENANCE_RULES.huntedHeat;
    const h = L.hunts.find(x => x.target === 'crew:PLAYER' && x.region === region && x.fromDay <= day && x.untilDay >= day) || null;
    return { region, heat, hunt: h ? { fac: h.fac, untilDay: h.untilDay } : null };
  }

  /** Por que ninguém alcança o capitão agora (texto curto) ou null se a rua está livre para quem procura. */
  function pursuitBlock(L, day) {
    const v = ensureState();
    if (!v.arc1 || v.arc1.status !== 'concluido') return 'arco 1';
    if (v.arcs && v.arcs.phase) return 'arco em cena';
    if (v.voyage && v.voyage.active) return 'no mar';
    if (L.prison) return 'preso';
    const poster = captainPoster(L);
    if (!poster || poster.estado !== 'ativo') return 'sem cartaz';
    // De cama depois de uma derrota: quem escondeu o capitão ainda esconde.
    if ((state.injuries || []).some(i => i && i.cause === 'COMBAT_DEFEAT' && day - Number(i.startedDay) < COMBAT_FLOW.defeat.bedDays)) return 'de cama';
    const band = pursuitBandFor(playerTotalBounty());
    // O sossego conta da última chegada ou do primeiro dia do cartaz: a notícia leva tempo para virar gente.
    const since = Math.max(Number(L.pursuit.lastDay) || 0, Number(poster.diaEmissao) || 0);
    return !band || (day - since < band.gapDays && !raidAlarm(L, day, weatherHere().region)) ? 'sossego' : null;
  }

  /**
   * Caçador de recompensa ou Marinha que alcança o capitão nesta cena (ADR 0016, parte 2). A chance, o lado
   * e o rank vêm do valor dos cartazes; o calor e a caçada da região somam. A pessoa nasce no gerador de NPCs.
   * @param {number} sceneNumber entra na semente do sorteio
   * @returns {null|{npc: object, facId: string, total: number, vitals: object}}
   */
  function pursuitArrival(sceneNumber) {
    return runTx('Quem vem atrás do cartaz', ['UVP_LIVING_WORLD', 'UVP_PROCEDURAL_ENGINE'], (tx) => {
      ensureLivingWorld();
      const L = ensureLiving();
      const day = livingDay();
      if (pursuitBlock(L, day)) return { ok: true, arrival: null };
      const total = playerTotalBounty();
      const here = encounterPressureHere();
      const rnd = npcRng(npcHash32(livingSeed() + '|perseguicao|' + day + '|' + sceneNumber));
      const alarm = raidAlarm(L, day, here.region);
      const pick = pursuitPick({ total, extraPct: alarm ? RAID_RULES.alarmPct : 0, heat: here.heat, hunt: here.hunt, present: presenceIn(here.region).map(p => p.id), part: dayPartOf(UVP_CLOCK.getMinute()).id,
        welcome: ISLAND_WELCOME[islandPosture(islandReputation(state.islandCode)).posture].pursuitMult }, rnd(), rnd());
      if (!pick) return { ok: true, arrival: null };
      const made = window.UVP_PROCEDURAL_ENGINE.generateLocalNpc({ salt: 'cartaz-' + sceneNumber, forceKind: 'combatente', classId: 'combatente', rankMin: pick.band.ranks[0], rankMax: pick.band.ranks[1] });
      // Lugar sem porto para chegar: hoje ninguém alcança.
      if (!made || !made.ok || !made.npc) return { ok: true, arrival: null };
      const npc = made.npc;
      npc.role = pursuerRole(pick.facId, npc.rank, npc.gender);
      npcHistory(npc, day, 'Chegou atrás do cartaz do capitão.');
      if (alarm) L.alarm = null;
      L.pursuit = { lastDay: day, count: L.pursuit.count + 1, facId: pick.facId, npcId: npc.id };
      tx.queueEvent('BOUNTY_PURSUIT_ARRIVED', { npcId: npc.id, facId: pick.facId, rank: npc.rank, total, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
      const vit = window.UVP_COMBAT_RESOLVER.getActorVitals(npc.id);
      return { ok: true, arrival: { npc, facId: pick.facId, total, vitals: { hp: vit.hp, maxHp: vit.maxHp } } };
    }).arrival || null;
  }

  /**
   * Entrega um preso à Marinha (13.2, ato entregar-procurado): só com o navio no porto e a Marinha
   * presente na região. Paga o cartaz do preso e ele sai da lista. Recusa sem mexer em nada.
   * @param {string} prisonerId id em state.prisonersList
   */
  function deliverPrisoner(prisonerId) {
    const blocked = playerGate('deliver_prisoner');
    if (blocked) return blocked;
    return runTx('Entregar preso à Marinha: ' + prisonerId, ['UVP_LIVING_WORLD', 'UVP_ECON_ENGINE', 'UVP_SOCIAL_MEMORY'], (tx) => {
      ensureLivingWorld();
      const list = Array.isArray(state.prisonersList) ? state.prisonersList : [];
      const idx = list.findIndex(x => x && x.id === prisonerId);
      if (idx === -1) return { ok: false, msg: 'Prisioneiro não encontrado.' };
      const w = weatherHere();
      if (w.atSea || !state.islandCode) return { ok: false, msg: 'Só dá para entregar um preso com o navio no porto.' };
      if (portClosedIn(w.region)) return { ok: false, msg: 'O porto está fechado pelo tempo.' };
      if (!presenceIn(w.region).some(p => p.id === 'fac-mar')) return { ok: false, msg: 'Não há Marinha neste mar para receber o preso.' };
      const pr = list[idx];
      const known = findKnownNpc(pr.npcId || pr.name);
      const reward = prisonerReward({ bounty: pr.bounty || (known && known.bounty), rank: pr.rank || (known && known.rank), civil: Boolean(known && known.kind === 'civil') });
      if (!reward) return { ok: false, msg: pr.name + ' não tem cartaz: a Marinha não paga por quem não é procurado.' };
      list.splice(idx, 1);
      if (known) rivalLeft(known.id, 'entregou');
      state.meta.berries = (Number(state.meta.berries) || 0) + reward;
      safeLedger('RECOMPENSA', pr.name + ' entregue à Marinha: +' + formatBerries(reward) + '.');
      const deed = recordDeedBody({ kind: 'entregar-procurado', oficial: pr.name, key: String(pr.id), rank: pr.rank || (known && known.rank) || 'E' }, tx);
      if (tx) tx.queueEvent('PRISONER_DELIVERED', { prId: pr.id, name: pr.name, reward, code: state.islandCode, day: livingDay() }, { sourceEngine: 'UVP_LIVING_WORLD' });
      return { ok: true, name: pr.name, reward, deedId: deed && deed.deed ? deed.deed.id : null };
    });
  }

  // ---- Assentos: convite dos Corsários do Governo e o trono de um Imperador ----

  function warlordSlice() {
    return ensureLiving().warlord;
  }
  function playerEmperorSeat() { return (state.yonkou || []).find(y => y.origin === 'Jogador') || null; }
  function vacantWarlordSeat() { return (state.shichibukai || []).find(s => s.status === 'vago') || null; }

  /** Maior estágio de domínio entre os poderes do capitão. */
  function captainTopStage() {
    const ps = ensurePowerSheet();
    return ps ? Math.max(1, ...activeSystemIds(ps).map(id => stageForXp(ps.mastery[id]).stage)) : 1;
  }

  /** Feitos, fama e poder que o Governo quer comprar, com o arco 5 vivido. */
  function warlordWanted() {
    const a = arcsState();
    const arc5 = a && a.arcs && a.arcs.arc5;
    return Boolean(arc5 && arc5.status === 'concluido' && !playerEmperorSeat() && captainPoster(ensureLiving())
      && ensureLiving().publicFeats >= WARLORD_RULES.minFeats && playerTotalBounty() >= WARLORD_RULES.minBounty
      && captainTopStage() >= WARLORD_RULES.minStage);
  }

  function vacateSeat(s, note) {
    s.prevHolder = s.name; s.name = 'Vaga Aberta #' + s.seat; s.status = 'vago'; s.tier = '—'; s.origin = 'Disponível'; s.note = note;
  }
  function seatChanged(kind, seat, name, label, tx) {
    if (window.UVP_CAUSALITY_ENGINE) window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'TITLE_SEAT_CHANGED', label, worldDay: livingDay(), entities: [name], engines: ['UVP_LIVING_WORLD'] });
    if (tx) tx.queueEvent('TITLE_SEAT_CHANGED', { kind, seatNum: seat, name }, { sourceEngine: 'UVP_LIVING_WORLD' });
  }

  /** Passo diário: convite que chega ou vence, ordem que chega ou passa do prazo. */
  function stepWarlord(day, tx) {
    const w = warlordSlice();
    if (w.status === 'nenhum') {
      const s = !w.burned && day >= w.nextOfferDay && warlordWanted() ? vacantWarlordSeat() : null;
      if (s) Object.assign(w, { status: 'convite', seat: s.seat, untilDay: day + WARLORD_RULES.offerDays });
    } else if (w.status === 'convite') {
      const s = (state.shichibukai || []).find(x => x.seat === w.seat);
      if (day > w.untilDay || !s || s.status !== 'vago') Object.assign(w, { status: 'nenhum', seat: null, nextOfferDay: day + WARLORD_RULES.retryDays });
    } else if (w.order) {
      if (day > w.order.dueDay) breakWarlordPact('ordem', day, tx);
    } else if (day >= w.nextOrderDay) {
      const region = hereRegion();
      // O Governo manda atrás de quem o capitão tem chance de vencer; sem ninguém assim, do mais fraco.
      const mine = warlordForce();
      const pool = crewsIn(region, null).map(c => ({ c, f: forceOf('crew:' + c.id, region) })).sort((x, y) => x.f - y.f);
      const fair = pool.filter(x => x.f <= mine);
      const target = fair.length ? pickOne(fair, npcRng('ordem|' + livingSeed() + '|' + day)).c : (pool[0] || {}).c;
      if (!target) { w.nextOrderDay = day + 1; return; }
      w.orderSeq += 1;
      w.order = { n: w.orderSeq, crewId: target.id, name: crewName(target), ref: crewRef(target), region, dueDay: day + WARLORD_RULES.order.dueDays, lastTryDay: null };
      if (!Array.isArray(state.deadlines)) state.deadlines = [];
      state.deadlines.unshift({ id: 'ORDEM-' + w.orderSeq, title: 'o Governo quer o ' + w.order.ref + ' fora do mar', dueDay: w.order.dueDay, resolved: false });
    }
  }

  /** Força do bando do capitão na mesma conta dos outros bandos (14.2). */
  function warlordForce() { return factionLocalForce(actorRankFromScores(getActorAxes('PLAYER').scores), 1 + (state.crew || []).length); }
  function closeWarlordOrder() {
    const w = warlordSlice();
    if (!w.order) return;
    const dl = (state.deadlines || []).find(d => d && d.id === 'ORDEM-' + w.order.n);
    if (dl) dl.resolved = true;
    w.order = null;
    w.nextOrderDay = livingDay() + WARLORD_RULES.order.everyDays;
  }

  /** Fim do pacto: assento vago, cartazes de volta e mais altos, e o Governo não oferece outra vez. */
  function breakWarlordPact(reason, day, tx) {
    const L = ensureLiving();
    const w = warlordSlice();
    const s = (state.shichibukai || []).find(x => x.seat === w.seat);
    if (s && s.origin === 'Jogador') vacateSeat(s, 'O pacto com ' + captainDisplayName() + ' acabou no dia ' + day + '.');
    posterList(L).filter(p => p.pact).forEach(p => { p.estado = 'ativo'; delete p.pact; });
    const cp = captainPoster(L);
    if (cp) {
      // O valor pode já passar do teto do rank do cartaz: sobe na faixa em que ele está.
      const fits = RANK_TIERS.findIndex(r => BOUNTY_BANDS[r][1] > cp.valor);
      const rank = RANK_TIERS[Math.max(rankIndex(cp.rank), fits < 0 ? RANK_TIERS.length - 1 : fits)];
      raisePoster(cp, WARLORD_RULES.breakPosterSteps, rank, npcRng('pacto|' + livingSeed() + '|' + day), day, null, tx, bountyAfterPoster);
    }
    const seat = w.seat;
    closeWarlordOrder();
    Object.assign(w, { status: 'nenhum', seat: null, burned: true, endedDay: day, endedBy: reason });
    recordDeedBody({ kind: 'romper-pacto', key: 'pacto-' + day, rank: 'S' }, tx);
    const region = weatherHere().region;
    publishNews({ tipo: 'caca-sobe', region, code: state.islandCode || null, rank: 'S', aboutPlayer: true, cartazes: cp ? [cp.id] : [], envolvidos: ['crew:capitao'],
      headline: 'Governo retira o perdão de ' + captainDisplayName(), subtitulo: 'Os cartazes voltam aos muros, com valor novo.', verdade: 'O pacto entre o Governo e o capitão acabou.' });
    seatChanged('shichibukai', seat, captainDisplayName(), 'Fim do pacto de Corsário: ' + captainDisplayName(), tx);
    return { ok: true };
  }

  /**
   * O que o capitão pode tratar com o Governo agora, nesta ilha: convite, ordem ou nada.
   * @returns {null|{status: string, sign: string, choices: string[], order: object|null}}
   */
  function warlordHere() {
    ensureLivingWorld();
    const w = warlordSlice();
    if (weatherHere().atSea || !state.islandCode || !presenceIn(hereRegion()).length) return null;
    if (w.status === 'convite') return { status: 'convite', sign: WARLORD_RULES.sign, choices: ['aceitar', 'recusar'], order: null };
    if (w.status !== 'pacto' || !w.order) return null;
    const near = w.order.region === hereRegion() && w.order.lastTryDay !== livingDay();
    return { status: 'ordem', sign: WARLORD_RULES.orderSign + w.order.name + '.', choices: near ? ['cumprir', 'avisar', 'romper'] : ['romper'], order: Object.assign({}, w.order) };
  }

  /** A resposta do capitão ao Governo (WARLORD_RULES.choices). Vencer a caçada depende da força dos dois bandos. */
  function answerWarlord(choice) {
    const blocked = playerGate('warlord_pact');
    if (blocked) return blocked;
    const here = warlordHere();
    const def = WARLORD_RULES.choices[choice];
    if (!here || !def || !here.choices.includes(choice)) return { ok: false, msg: 'Não há ninguém do Governo esperando essa resposta aqui.' };
    const res = runTx('Pacto dos Corsários (' + choice + ')', ['UVP_LIVING_WORLD', 'UVP_SOCIAL_MEMORY'], (tx) => {
      const L = ensureLiving();
      const w = warlordSlice();
      const day = livingDay();
      const region = hereRegion();
      if (choice === 'aceitar') {
        const s = (state.shichibukai || []).find(x => x.seat === w.seat && x.status === 'vago');
        if (!s) return { ok: false, msg: 'O assento já tem dono.' };
        const name = captainDisplayName();
        Object.assign(s, { name, status: 'ativo', tier: actorRankFromScores(getActorAxes('PLAYER').scores), origin: 'Jogador', note: 'Assinou o pacto no dia ' + day + '.' });
        Object.assign(w, { status: 'pacto', sinceDay: day, order: null, nextOrderDay: day + WARLORD_RULES.order.everyDays });
        // Perdão: cartazes suspensos e caçadas ao bando encerradas (caçador só segue cartaz ativo).
        posterList(L).filter(p => String(p.alvo).startsWith('crew:') && p.estado === 'ativo').forEach(p => { p.estado = 'suspensa'; p.pact = true; });
        L.hunts = L.hunts.filter(h => h.target !== 'crew:PLAYER');
        if (state.crewMorale) state.crewMorale.loyalty = clamp((Number(state.crewMorale.loyalty) || 0) - WARLORD_RULES.loyaltyCost, 0, 100);
        recordDeedBody({ kind: 'aceitar-pacto', key: 'pacto', rank: 'S' }, tx);
        publishNews({ tipo: 'shichibukai', region, code: state.islandCode, rank: 'S', aboutPlayer: true, envolvidos: ['crew:capitao'], fields: playerNewsFields(region, newsNameOf(state.islandCode) || region, { faccao: name }) });
        seatChanged('shichibukai', s.seat, name, name + ' vira Corsário do Governo', tx);
        return { ok: true, choice, prose: def.after, note: 'Assento ' + s.seat + ' dos Corsários. Cartazes suspensos. A lealdade do bando caiu.' };
      }
      if (choice === 'recusar') {
        Object.assign(w, { status: 'nenhum', seat: null, nextOfferDay: day + WARLORD_RULES.retryDays });
        recordDeedBody({ kind: 'recusar-pacto', key: 'pacto', rank: 'A' }, tx);
        return { ok: true, choice, prose: def.after, note: 'Convite do Governo recusado.' };
      }
      if (choice === 'romper') {
        breakWarlordPact('rompeu', day, tx);
        return { ok: true, choice, prose: def.after, note: 'O pacto acabou: os cartazes voltaram, mais altos.' };
      }
      const order = w.order;
      const target = crewActors().find(c => c.id === order.crewId);
      if (choice === 'avisar') {
        closeWarlordOrder();
        recordDeedBody({ kind: 'avisar-procurado', oficial: 'o ' + order.ref, key: 'ordem-' + order.n, rank: 'A', witnessed: false, proof: DEED_DISCOVERY.warnedProof }, tx);
        return { ok: true, choice, prose: def.after, note: 'Ordem dada como cumprida. Se alguém descobrir a verdade, o pacto acaba.' };
      }
      const mine = warlordForce();
      const theirs = target ? forceOf('crew:' + target.id, order.region) : 0;
      if (mine < theirs) {
        order.lastTryDay = day;
        state.meta.supplies = Math.max(5, (Number(state.meta.supplies) || 0) - WARLORD_RULES.order.failSupplies);
        return { ok: true, choice, won: false, prose: def.fail, note: 'O ' + order.ref + ' é mais forte e escapou. A ordem continua de pé. Mantimentos: -' + WARLORD_RULES.order.failSupplies + '%.' };
      }
      if (target) crewLosesPeople(target);
      const pay = interventionProfit(region) * WARLORD_RULES.order.profit;
      state.meta.berries = (Number(state.meta.berries) || 0) + pay;
      safeLedger('RECOMPENSA', 'Ordem do Governo cumprida contra o ' + order.ref + ': +' + formatBerries(pay) + '.');
      closeWarlordOrder();
      recordDeedBody({ kind: 'entregar-procurado', oficial: 'gente do ' + order.ref, key: 'ordem-' + order.n, rank: target ? crewRank(target) : 'B' }, tx);
      return { ok: true, choice, won: true, prose: def.after, note: 'Ordem cumprida. +' + formatBerries(pay) + '.' };
    });
    // O custo escondido do pacto (MYS-006) começa a aparecer para quem leu a carta.
    if (res.ok && choice === 'aceitar') window.UVP_CAUSALITY_ENGINE.executeSecretDiscovery({ mysId: 'MYS-006', clueText: 'A carta do Governo tem uma cláusula sobre caçar quem ele mandar, sem dizer por quê.', source: 'Pacto dos Corsários' });
    return res;
  }

  /**
   * Quem o capitão derrotou de perto tinha assento? Imperador derrotado perde o trono para o capitão;
   * Corsário derrotado deixa a vaga. Só vale luta na mesma ilha. Roda dentro da transação do combate.
   */
  function seatFromDefeat(defId, tx) {
    const who = findKnownNpc(defId);
    if (!who || !who.name || !state.islandCode || who.islandCode !== state.islandCode) return null;
    const holds = (s) => s.origin !== 'Jogador' && String(s.name).split(' / ').some(n => n.toLowerCase() === who.name.toLowerCase());
    const day = livingDay();
    const y = (state.yonkou || []).find(holds);
    if (y) {
      const old = playerEmperorSeat();
      if (old) return null;
      if (warlordSlice().status === 'pacto') breakWarlordPact('imperador', day, tx);
      const w = warlordSlice();
      if (w.status === 'convite') Object.assign(w, { status: 'nenhum', seat: null });
      const name = captainDisplayName();
      Object.assign(y, { prevHolder: y.name, name: name + ' / ' + posterCrewName(), origin: 'Jogador', status: 'ativo', note: 'Tomou o trono em luta no dia ' + day + '.' });
      publishNews({ tipo: 'yonkou', region: 'Novo Mundo', code: state.islandCode || null, rank: 'SSS', aboutPlayer: true, envolvidos: ['crew:capitao', who.id], verdade: name + ' venceu ' + who.name + ' de perto.', fields: playerNewsFields('Novo Mundo', newsNameOf(state.islandCode) || 'Novo Mundo') });
      seatChanged('yonkou', y.seat, name, name + ' toma o trono de ' + who.name, tx);
      return { kind: 'yonkou', seat: y.seat, from: who.name };
    }
    const s = (state.shichibukai || []).find(holds);
    if (!s) return null;
    vacateSeat(s, who.name + ' caiu diante de ' + captainDisplayName() + ' no dia ' + day + '.');
    seatChanged('shichibukai', s.seat, who.name, 'O assento ' + s.seat + ' dos Corsários ficou vago', tx);
    if (warlordSlice().status === 'pacto') breakWarlordPact('colega', day, tx);
    return { kind: 'shichibukai', seat: s.seat, from: who.name };
  }

  /** Assentos do ponto de vista do capitão, para a tela e o narrador. Só leitura. */
  function seatsView(day) {
    const w = warlordSlice();
    return {
      status: w.status, seat: w.seat, burned: Boolean(w.burned),
      offerDays: w.status === 'convite' ? Math.max(0, w.untilDay - day) : null,
      order: w.order ? { name: w.order.name, region: w.order.region, days: Math.max(0, w.order.dueDay - day) } : null,
      emperorSeat: playerEmperorSeat() ? playerEmperorSeat().seat : null
    };
  }

  /** Corta uma linha do resumo no tamanho que o servidor aceita. */
  function summaryLine(s) {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > NARRATOR_LINE_MAX ? t.slice(0, NARRATOR_LINE_MAX - 1) + '…' : t;
  }
  const NARRATOR_LINE_MAX = 160;
  const NARRATOR_LINES_MAX = 6;

  /**
   * O mundo vivo em texto para o narrador (só prosa de contexto): tempo, quem está onde e o que quer,
   * passo iminente, quem manda, bloqueio, boatos que chegaram e como as facções veem o bando. Nunca
   * leva a verdade escondida dos boatos, números de estado nem gente morta.
   * @returns {{lines: string[], text: string}}
   */
  /** Boatos que já chegaram a esta ilha ou a este mar, do mais novo para o mais velho. */
  function rumorsHere() {
    const day = livingDay();
    const region = weatherHere().region;
    return (state.rumors || []).filter(r => r && r.spreadVersion && (r.deliveryDay === undefined || r.deliveryDay <= day) && (r.islandCode ? r.islandCode === state.islandCode : !r.region || r.region === region));
  }

  function narratorSummary() {
    ensureLivingWorld();
    const L = ensureLiving();
    const day = livingDay();
    const code = state.islandCode || null;
    const w = weatherHere();
    const region = w.region;
    const lines = [];
    const arcLine = window.UVP_ARCS ? window.UVP_ARCS.narratorLine() : '';
    if (arcLine) lines.push(arcLine);
    const cultureLine = cultureNarratorLine();
    if (cultureLine) lines.push(cultureLine);
    const tide = currentTide();
    lines.push('Tempo em ' + region + ': ' + String(w.text).replace(/[.\s]+$/, '') + '.' + (w.atSea ? ' O navio está no mar.' : ' Maré ' + tide.state + '.'));
    if (code && !w.atSea) {
      const people = knownNpcs().filter(n => n && n.islandCode === code && npcLives(n) && n.alive !== false).slice(0, 3).map(n => {
        const now = npcPlaceNow(n);
        const g = n.goal && NPC_GOALS[n.goal.id] ? ', quer ' + n.goal.label.toLowerCase() : '';
        return n.name + ' (' + now.label.toLowerCase() + g + ')';
      });
      if (people.length) lines.push('Gente conhecida na ilha: ' + people.join('; ') + '.');
      const imm = imminentAt(code)[0];
      if (imm) lines.push(imm.name + ' está para ' + (FACTION_STEP_SCENE_TEXT[imm.tipo] || 'mexer na ilha') + ' aqui.');
    }
    const top = presenceIn(region)[0];
    if (top) {
      const sd = factionStanding((L.playerRep || {})[top.id]);
      lines.push('Quem mais aparece em ' + region + ': ' + top.name + '; com o bando, a relação é ' + sd.label.toLowerCase() + '.');
    }
    const seats = seatsView(day);
    if (seats.emperorSeat) lines.push('O capitão é um dos quatro Imperadores do Novo Mundo.');
    else if (seats.status === 'pacto') lines.push('O capitão é Corsário do Governo: não é caçado, mas recebe ordens' + (seats.order ? '; agora mandaram caçar ' + seats.order.name : '') + '.');
    const bl = blockadeOn(region, day);
    if (bl) lines.push('Há bloqueio em ' + region + ' (' + (sheetOf(bl.fac) ? sheetOf(bl.fac).nome : 'uma facção') + ').');
    const alone = window.UVP_CREW_ENGINE.actsOfScene(Number(state.meta.sceneNumber) || 1).filter(a => a.actId !== 'descansar')[0];
    if (alone) lines.push('Por conta própria, ' + alone.who + ': ' + alone.action);
    const heard = rumorsHere().slice(0, 2).map(r => r.spreadVersion);
    heard.forEach(h => lines.push('Boato no cais: ' + h));
    return { lines: lines.slice(0, NARRATOR_LINES_MAX).map(summaryLine), text: lines.slice(0, NARRATOR_LINES_MAX).map(summaryLine).join('\n') };
  }

  if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') {
    window.UVP_EVENT_BUS.on('NPC_DIED', (evt) => uvpRunListenerTx('Mundo vivo: rosto de facção caiu', ['UVP_LIVING_WORLD'], () => onNpcDied((evt && evt.payload) || {})), { engine: 'UVP_LIVING_WORLD', priority: 70 });
  } else {
    (window.UVP_BUS_PENDING_SUBSCRIPTIONS = window.UVP_BUS_PENDING_SUBSCRIPTIONS || []).push((bus) => bus.on('NPC_DIED', (evt) => uvpRunListenerTx('Mundo vivo: rosto de facção caiu', ['UVP_LIVING_WORLD'], () => onNpcDied((evt && evt.payload) || {})), { engine: 'UVP_LIVING_WORLD', priority: 70 }));
  }

  /** Leilão que fechou ontem: a fruta da mesa foi vendida a alguém que ninguém viu. */
  function closeAuctions(day) {
    const sold = [];
    ensureLiving().auctions.forEach(a => {
      if (!a.fruit || a.untilDay !== day - 1) return;
      const fr = (Array.isArray(state.fruits) ? state.fruits : []).find(f => f && f.name === a.fruit && f.status === 'em leilão');
      if (!fr) return;
      fr.status = 'vendida em leilão';
      fr.owner = 'Comprador desconhecido';
      fr.rumorNote = 'Vendida no leilão de ' + a.islandName + ' (dia ' + a.untilDay + '); ninguém viu quem levou.';
      sold.push(fr.name);
    });
    return sold;
  }

  /**
   * Um sétimo dos 600 bandos anda por dia (cada bando uma vez por semana) pela crewWeekStep: caçada e
   * tempo ruim custam gente, senão recruta ou faz um feito. Só o que mudou fica salvo (living.crews600).
   */
  function stepCrews600(day) {
    if (typeof LIVING_CREWS_600 === 'undefined') return 0;
    const L = ensureLiving();
    const seed = livingSeed();
    const bad = {};
    const hunted = {};
    let changed = 0;
    LIVING_CREWS_600.forEach((c, i) => {
      if (i % 7 !== day % 7) return;
      if (bad[c.sea] === undefined) {
        bad[c.sea] = NPC_GOAL_TUNING.badSeaWeather.includes(weatherIn(c.sea, day).kind);
        hunted[c.sea] = L.hunts.some(h => h.region === c.sea && h.fromDay <= day && h.untilDay >= day);
      }
      const cur = L.crews600[c.id] || { members: c.members, power: c.power, history: [] };
      const r = crewWeekStep({ id: c.id, sea: c.sea, culture: c.culture, members: cur.members, power: cur.power }, { seed, day, hunted: hunted[c.sea], badWeather: bad[c.sea] });
      if (!r.entry) return;
      L.crews600[c.id] = { members: r.members, power: r.power, tier: r.tier, bounty: r.bounty, status: r.status, history: [r.entry].concat(cur.history || []).slice(0, 6), lastDay: day };
      changed += 1;
    });
    return changed;
  }

  function stepLivingDayStart(day, tx) {
    const weather = stepWeatherDay(day, tx);
    const factions = stepFactionsDay(day, tx);
    const cultures = stepCulturesDay(day, tx);
    const auctionsSold = closeAuctions(day);
    const crews600 = stepCrews600(day);
    const arcs = arcsDaily(day, tx);
    // Atos do bando que as facções souberam hoje (nota e cartaz) e, por último, a edição do dia.
    stepHiddenDeeds(day);
    stepPromises(day, tx);
    stepDebts(day, tx);
    stepMourning(day);
    const deeds = processDeedEffects(day, tx);
    const edition = deliverEdition(day, tx);
    return { weather, factions, cultures, auctionsSold, crews600, arcs, deeds, edition };
  }

  // --------
  // CONSEQUÊNCIAS (ADR 0021): dívida, inimigo por palavra quebrada, saque no mar, prisão, perda do navio e luto.
  // Estado em enginesV6.living: collect, grudges, raid, alarm, prison, lostShip, bigDefeatDay, fallen, mourning.
  // --------

  /** Cria um lutador para esta história e põe o ofício dele. null = ninguém aparece neste lugar. */
  function hireFighter(salt, ranks, role, extra) {
    const made = window.UVP_PROCEDURAL_ENGINE.generateLocalNpc(Object.assign({ salt, forceKind: 'combatente', classId: 'combatente', rankMin: ranks[0], rankMax: ranks[ranks.length - 1] }, extra));
    if (!made || !made.ok || !made.npc) return null;
    made.npc.role = typeof role === 'function' ? role(made.npc) : role;
    return made.npc;
  }

  /** Alguém passa a ser inimigo do capitão, com motivo. */
  function makeEnemy(npcId, why, tx) {
    const rec = findKnownNpc(npcId);
    if (!rec || rec.status === 'rumor' || npcIsDead(rec.id)) return null;
    const from = rec.relation;
    rec.relationScore = Math.min(DEBT_RULES.enemyScore, clampNpcRelation(rec.relationScore));
    rec.relation = npcRelationLabel(rec.relationScore);
    npcHistory(rec, livingDay(), why);
    if (tx) tx.queueEvent('NPC_RELATION_CHANGED', { npcId: rec.id, from, to: rec.relation, score: rec.relationScore }, { sourceEngine: 'UVP_NPC_ENGINE' });
    return rec;
  }

  // ---- Dívidas ----

  function openDebts() { return (Array.isArray(state.debts) ? state.debts : []).filter(d => d && Number(d.amount) > 0); }
  function debtOfCollector(foeId) {
    const rec = findKnownNpc(foeId);
    if (!rec) return null;
    return openDebts().find(d => d.id && (d.id === rec.collects || (d.lenderId === rec.id && d.sent >= DEBT_RULES.collectorRanks.length))) || null;
  }

  /** Quem empresta nesta ilha: o mesmo de sempre, ou alguém novo. */
  function lenderHere() {
    const known = knownNpcs().find(n => n.lends && n.islandCode === state.islandCode && !npcIsDead(n.id));
    if (known) return known;
    const npc = hireFighter('agiota', DEBT_RULES.lenderRanks, 'Agiota');
    if (npc) npc.lends = true;
    return npc;
  }

  /** Dinheiro na hora, com gente que cobra. Uma dívida por pessoa, e no máximo maxOpen ao todo. */
  function takeLoan() {
    const blocked = playerGate('clandestine_loan');
    if (blocked) return blocked;
    if (openDebts().length >= DEBT_RULES.maxOpen) return { ok: false, msg: 'Ninguém empresta a quem já deve a tanta gente.' };
    return runTx('Empréstimo clandestino', ['UVP_ECON_ENGINE', 'UVP_LIVING_WORLD', 'UVP_SOCIAL_MEMORY'], (tx) => {
      const who = lenderHere();
      if (!who) return { ok: false, msg: 'Hoje ninguém aqui tem dinheiro para emprestar.' };
      if (openDebts().some(d => d.lenderId === who.id)) return { ok: false, msg: who.name + ' só empresta de novo depois de receber.' };
      if (Number(who.relationScore) <= DEBT_RULES.enemyScore) return { ok: false, msg: who.name + ' não empresta mais nada ao capitão.' };
      const day = livingDay();
      const amount = DEBT_RULES.loan;
      if (!Array.isArray(state.debts)) state.debts = [];
      const debt = { id: 'DIVIDA-' + day + '-' + who.id, title: 'Dívida com ' + who.name, amount, principal: amount, day, dueDay: day + DEBT_RULES.dueDays, lenderId: who.id, lender: who.name, code: state.islandCode, sent: 0 };
      state.meta.berries = (Number(state.meta.berries) || 0) + amount;
      state.debts.push(debt);
      if (state.reputationAxes) state.reputationAxes.streetCred += 1;
      npcHistory(who, day, 'Emprestou dinheiro ao capitão.');
      safeLedger('DÍVIDA', 'Empréstimo de ' + formatBerries(amount) + ' com ' + who.name + ' (juros de ' + DEBT_RULES.dailyPct + '% ao dia, prazo no dia ' + debt.dueDay + ').');
      recordCauseSafe('CLANDESTINE_LOAN', 'Empréstimo clandestino (+' + formatBerries(amount) + ')', day, ['PLAYER', who.id], ['UVP_ECON_ENGINE']);
      if (tx) tx.queueEvent('CLANDESTINE_LOAN_TAKEN', { amount }, { sourceEngine: 'UVP_ECON_ENGINE' });
      return { ok: true, debt, lender: who.name };
    });
  }

  /** Fecha a dívida: ninguém mais cobra, e o aviso de cobrança sai do quadro. */
  function closeDebt(debt, how, tx) {
    debt.amount = 0;
    state.debts = openDebts();
    if (!state.debts.length && Array.isArray(state.delayedConsequences)) state.delayedConsequences = state.delayedConsequences.filter(x => !x || x.autoKey !== 'debt-collector');
    safeLedger('DÍVIDA', debt.title + ' fechada (' + how + ').');
    if (tx) tx.queueEvent('DEBT_CLOSED', { debtId: String(debt.id || debt.title), how, day: livingDay() }, { sourceEngine: 'UVP_ECON_ENGINE' });
  }

  /** Paga o que a bolsa alcança. Em qualquer porto há quem leve o dinheiro. */
  function payDebt(debtId) {
    const blocked = playerGate('pay_debt');
    if (blocked) return blocked;
    const debt = openDebts().find(d => d.id === debtId);
    if (!debt) return { ok: false, msg: 'Essa dívida não existe mais.' };
    const paid = Math.min(debt.amount, Math.max(0, Number(state.meta.berries) || 0));
    if (!paid) return { ok: false, msg: 'A bolsa está vazia.' };
    return runTx('Pagamento de dívida', ['UVP_ECON_ENGINE', 'UVP_LIVING_WORLD'], (tx) => {
      state.meta.berries -= paid;
      debt.amount -= paid;
      safeLedger('DÍVIDA', 'Pago a ' + (debt.lender || 'quem emprestou') + ': -' + formatBerries(paid) + '.');
      if (tx) tx.queueEvent('DEBT_PAID', { debtId: String(debt.id), paid, left: debt.amount }, { sourceEngine: 'UVP_ECON_ENGINE' });
      const closed = debt.amount <= 0;
      if (closed) {
        closeDebt(debt, 'paga', tx);
        if (debt.lenderId && findKnownNpc(debt.lenderId) && !npcIsDead(debt.lenderId)) adjustNpcRelation(debt.lenderId, 1, 'O capitão pagou o que devia.');
      }
      return { ok: true, paid, closed, left: Math.max(0, debt.amount) };
    });
  }

  /** Passo diário: dívida antiga ganha dono de papel, e dívida com quem morreu morre junto. */
  function stepDebts(day, tx) {
    openDebts().forEach((d, i) => {
      if (!d.id) Object.assign(d, { id: 'DIVIDA-ANTIGA-' + day + '-' + i, principal: Number(d.principal) || d.amount, dueDay: day + DEBT_RULES.dueDays, lenderId: null, lender: d.lender || 'o balcão clandestino', sent: 0 });
      if (d.lenderId && npcIsDead(d.lenderId)) {
        arcsJournal(day, d.lender + ' morreu, e ninguém achou o caderno das dívidas.');
        closeDebt(d, 'quem emprestou morreu', tx);
      }
    });
  }

  /**
   * Alguém vem cobrar o que ficou para trás: a dívida vencida ou a palavra quebrada. Uma pessoa por vez, em terra.
   * @returns {null|{kind: 'divida'|'palavra', npc: object, owner: string, self: boolean, amount: number, vitals: object}}
   */
  function collectorArrival(sceneNumber) {
    const v = ensureState();
    const L = ensureLiving();
    const day = livingDay();
    if (v.voyage.active || L.prison || (v.arcs && v.arcs.phase) || !state.islandCode) return null;
    if ((state.injuries || []).some(i => i && i.cause === 'COMBAT_DEFEAT' && day - Number(i.startedDay) < COMBAT_FLOW.defeat.bedDays)) return null;
    if (day - (Number(L.collect.lastDay) || 0) < DEBT_RULES.collectEvery) return null;
    const debt = openDebts().find(d => d.id && day > d.dueDay);
    const grudge = debt ? null : L.grudges.find(g => !g.done && day >= g.day + DEBT_RULES.grudge.waitDays && !npcIsDead(g.npcId));
    if (!debt && !grudge) return null;
    return runTx('Quem vem cobrar', ['UVP_LIVING_WORLD', 'UVP_PROCEDURAL_ENGINE'], (tx) => {
      const ownerId = debt ? debt.lenderId : grudge.npcId;
      const owner = ownerId ? findKnownNpc(ownerId) : null;
      const ownerName = debt ? debt.lender : grudge.name;
      const turn = debt ? Number(debt.sent) || 0 : 0;
      // Quem luta resolve a própria mágoa; quem emprestou só vem depois que os empregados falham.
      const canCome = Boolean(owner) && owner.kind !== 'civil' && owner.ageGroup !== 'crianca' && !isBeaten(owner.id);
      const self = canCome && (debt ? turn >= DEBT_RULES.collectorRanks.length : true);
      const ranks = debt ? DEBT_RULES.collectorRanks[Math.min(turn, DEBT_RULES.collectorRanks.length - 1)] : DEBT_RULES.grudge.ranks;
      const npc = self ? owner : hireFighter((debt ? 'cobranca-' : 'rancor-') + sceneNumber, ranks, (n) => (debt ? (n.gender === 'f' ? 'Cobradora' : 'Cobrador') : (n.gender === 'f' ? 'Contratada' : 'Contratado')) + ' de ' + ownerName);
      if (!npc) return { ok: true, arrival: null };
      if (self) {
        const isl = atlasIsland(state.islandCode);
        Object.assign(npc, { islandCode: isl.code, island: isl.name, sea: isl.sea });
      }
      if (Number(npc.relationScore) > -1) { npc.relationScore = -1; npc.relation = npcRelationLabel(-1); }
      if (debt) { npc.collects = debt.id; debt.sent = turn + 1; } else grudge.done = true;
      L.collect.lastDay = day;
      npcHistory(npc, day, debt ? 'Veio cobrar a dívida do capitão.' : 'Veio cobrar a palavra que o capitão quebrou.');
      if (tx) tx.queueEvent('COLLECTOR_ARRIVED', { npcId: npc.id, kind: debt ? 'divida' : 'palavra', owner: String(ownerName), day }, { sourceEngine: 'UVP_LIVING_WORLD' });
      const vit = getActorVitals(npc.id);
      return { ok: true, arrival: { kind: debt ? 'divida' : 'palavra', npc, owner: ownerName, self, amount: debt ? debt.amount : 0, vitals: { hp: vit.hp, maxHp: vit.maxHp } } };
    }).arrival || null;
  }

  /** O que muda nas contas do bando quando a luta acaba: cobrança, saque e navio tomado. */
  function settleFight(foeId, ended, foeRank, tx) {
    const out = {};
    const won = ['vitoria', 'rendicao', 'fuga_inimigo', 'objetivo'].includes(ended);
    const debt = debtOfCollector(foeId);
    if (debt && ended === 'acordo') { closeDebt(debt, 'paga a quem veio cobrar', tx); out.debt = 'paga'; }
    if (debt && won) {
      if (debt.lenderId === String(foeId)) {
        makeEnemy(debt.lenderId, 'Perdeu para o capitão o dinheiro que tinha emprestado.', tx);
        closeDebt(debt, 'quem emprestou perdeu a briga', tx);
        out.debt = 'perdoada';
      } else {
        if (debt.lenderId && findKnownNpc(debt.lenderId) && !npcIsDead(debt.lenderId)) adjustNpcRelation(debt.lenderId, -2, 'O capitão bateu em quem foi cobrar.');
        out.debt = 'continua';
      }
      out.lender = debt.lender;
    }
    const L = ensureLiving();
    if (L.raid && L.raid.npcId === String(foeId)) out.raid = settleRaid(L, won, foeRank, tx);
    if (won && L.lostShip && L.lostShip.byId === String(foeId)) out.ship = recoverShip(L, tx);
    if (isDuel(foeId)) out.duel = settleDuel(foeId, ended, tx);
    if (challengeWith(foeId)) L.duel = null;
    return out;
  }

  // ---- Duelo com o rival e luta por assento ----

  /** Luta com as duas partes de acordo: 'rival' (só os capitães) ou 'assento' (tudo vale). */
  function challengeWith(foeId) {
    const d = ensureLiving().duel;
    return d && String(d.npcId).toUpperCase() === String(foeId || '').toUpperCase() && livingDay() - d.day <= DUEL_RULES.openDays ? d : null;
  }
  function isDuel(foeId) { const d = challengeWith(foeId); return Boolean(d && d.kind === 'rival'); }

  function openChallenge(npc, kind) {
    ensureLiving().duel = { npcId: npc.id, kind, day: livingDay() };
    const vit = getActorVitals(npc.id);
    return { ok: true, npc, vitals: { hp: vit.hp, maxHp: vit.maxHp } };
  }

  /** Ficar até o fim, ganhando ou perdendo, honra o duelo; correr ou pagar para parar, não. */
  function settleDuel(foeId, ended, tx) {
    const rc = state.rivalCrew;
    if (!rc) return null;
    const actId = ['recuo', 'acordo'].includes(ended) ? 'fugirDuelo' : 'honrarDuelo';
    const step = rivalRelationStep({ state: rc.estado, score: rc.nota }, actId);
    if (!step.ok) return null;
    const how = { vitoria: 'venceu de pé', rendicao: 'parou quando o outro largou a arma', fuga_inimigo: 'ficou, e o outro não', derrota: 'caiu lutando', recuo: 'deu as costas', acordo: 'pagou para acabar' }[ended] || 'lutou até o fim';
    const r = arc1RivalStep(rc, actId, step, how, tx);
    return { honored: actId === 'honrarDuelo', won: ['vitoria', 'rendicao', 'fuga_inimigo'].includes(ended), name: rc.captainName, estado: r.estado, nota: r.nota, allied: r.allied, declared: r.declared };
  }

  /** Onde vive o dono de um assento: uma ilha do mar dele, pela semente. */
  function seatHome(kind, seat) {
    const region = kind === 'yonkou' || /^Novo Mundo/.test(String(seat.base)) ? 'Novo Mundo' : 'Grande Linha';
    const pool = baseIslandsOfRegion(region).filter(i => !i.rumorOnly && i.code !== 'GL-001');
    return pool[npcHash32('assento|' + livingSeed() + '|' + kind + '|' + seat.seat) % pool.length];
  }

  /** O dono de assento que está nesta ilha e aceita desafio hoje. Só leitura. */
  function seatHere() {
    if (!inPort() || jailView()) return null;
    const seats = (playerEmperorSeat() ? [] : (state.yonkou || []).map(s => ({ kind: 'yonkou', s }))).concat((state.shichibukai || []).map(s => ({ kind: 'shichibukai', s })))
      .filter(x => x.s.status === 'ativo' && x.s.origin !== 'Jogador');
    for (const { kind, s } of seats) {
      const name = String(s.name).split(' / ')[0];
      const known = knownNpcs().find(n => n.name.toLowerCase() === name.toLowerCase());
      if (known && (npcIsDead(known.id) || isBeaten(known.id))) continue;
      if (seatHome(kind, s).code !== state.islandCode && !(known && known.status !== 'rumor' && known.islandCode === state.islandCode)) continue;
      return { kind, seat: s.seat, name, tier: s.tier, title: SEAT_CHALLENGE[kind].title, risco: SEAT_CHALLENGE[kind].risco, npcId: known ? known.id : null };
    }
    return null;
  }

  /** O capitão desafia o dono do assento, frente a frente. Vencer mexe no assento (seatFromDefeat); perder custa inteiro. */
  function challengeSeat() {
    const blocked = playerGate('warlord_challenge');
    if (blocked) return blocked;
    const s = seatHere();
    if (!s) return { ok: false, msg: 'Ninguém com assento está nesta ilha.' };
    return runTx('Desafio por assento', ['UVP_LIVING_WORLD', 'UVP_NPC_ENGINE'], (tx) => {
      const isl = islandByCode(state.islandCode);
      const at = { island: isl.name, islandCode: isl.code, sea: isl.sea, memoryNote: 'Dono de assento, desafiado em ' + isl.name + '.' };
      const bank = NPC_BANK.find(e => e.name.toLowerCase() === s.name.toLowerCase());
      let who = s.npcId || (bank ? bank.id : null);
      if (!who) {
        const gender = SEAT_CHALLENGE.women.includes(s.name) ? 'f' : 'm';
        who = Object.assign(rollProceduralNpc(npcRng('assento-quem|' + livingSeed() + '|' + s.kind + s.seat), { place: regionOfPlace(isl), forceKind: 'combatente', classId: 'capitao', gender, ageGroup: 'adulto', rankMin: s.tier, rankMax: s.tier }), { name: s.name, gender });
        at.id = 'ASSENTO-' + (s.kind === 'yonkou' ? 'IMP' : 'COR') + '-' + s.seat;
      }
      const known = s.npcId ? findKnownNpc(s.npcId) : null;
      const met = known && known.status !== 'rumor' ? { ok: true, npc: known } : meetNpc(who, at);
      if (!met || !met.ok) return met || { ok: false, msg: s.name + ' não recebe ninguém hoje.' };
      Object.assign(met.npc, { island: isl.name, islandCode: isl.code, role: s.title });
      if (tx) tx.queueEvent('SEAT_CHALLENGED', { kind: s.kind, seat: s.seat, npcId: met.npc.id, day: livingDay() }, { sourceEngine: 'UVP_LIVING_WORLD' });
      return Object.assign(openChallenge(met.npc, 'assento'), { seat: s });
    });
  }

  // ---- Saque de navio mercante ----

  /** O mercante que cruza a rota hoje, sorteado pela semente e pelo dia. Só leitura; null = mar vazio. */
  function merchantAhead() {
    const v = ensureState();
    const vg = v.voyage.active;
    const L = ensureLiving();
    if (!vg || vg.passage || !hasOwnShip() || (L.raid && L.raid.day === livingDay()) || Number(vg.daysRemaining) <= 0) return null;
    const rnd = npcRng('mercante|' + livingSeed() + '|' + livingDay() + '|' + (vg.toCode || vg.toLocId));
    if (rnd() * 100 >= RAID_RULES.sightPct) return null;
    const homes = [vg.fromCode || vg.fromLocId, vg.toCode || vg.toLocId].map(islandByCode).filter(i => i && !i.rumorOnly && i.islandType !== 'sem_lei');
    if (!homes.length) return null;
    const home = pickOne(homes, rnd);
    const region = voyageRegionNow(vg);
    return { name: pickOne(RAID_RULES.names, rnd), homeCode: home.code, homeName: home.name, region, guard: RAID_RULES.guard[region] || RAID_RULES.guard.calmo };
  }

  /** O capitão manda abordar. O nome já fica sujo aqui: os marinheiros viram a bandeira, com ou sem carga na mão. */
  function raidMerchant(sceneNumber) {
    const blocked = playerGate('raid_merchant');
    if (blocked) return blocked;
    const m = merchantAhead();
    if (!m) return { ok: false, msg: 'Não há mercante à vista.' };
    return runTx('Saque de mercante', ['UVP_LIVING_WORLD', 'UVP_PROCEDURAL_ENGINE', 'UVP_VOYAGE_ENGINE'], (tx) => {
      const npc = hireFighter('mercante-' + sceneNumber, m.guard, 'Chefe da escolta do ' + m.name, { allowAtSea: true });
      if (!npc) return { ok: false, msg: 'O mercante vira a vela e some na neblina.' };
      const day = livingDay();
      const L = ensureLiving();
      Object.assign(npc, { islandCode: m.homeCode, island: m.homeName });
      if (Number(npc.relationScore) > -2) { npc.relationScore = -2; npc.relation = npcRelationLabel(-2); }
      L.raid = { npcId: npc.id, day, ship: m.name, homeCode: m.homeCode, homeName: m.homeName, region: m.region, open: true };
      L.alarm = { day, region: m.region };
      recordDeedBody({ kind: 'saque-mercante', code: m.homeCode, region: m.region, rank: npc.rank, oficial: m.name, key: npc.id }, tx);
      noteIslandStanding(m.homeCode, -RAID_RULES.homeLoss, 'O bando de ' + captainDisplayName() + ' atacou o ' + m.name + ', que levava carga daqui.', 'saque-mercante');
      addRegionHeat('fac-mar', m.region, RAID_RULES.marineHeat);
      if (state.reputationAxes) { state.reputationAxes.infamy = clamp((Number(state.reputationAxes.infamy) || 0) + 3, 0, 100); state.reputationAxes.honor = clamp((Number(state.reputationAxes.honor) || 0) - 4, 0, 100); }
      safeLedger('SAQUE', 'Abordagem ao mercante ' + m.name + ', de ' + m.homeName + '.');
      if (tx) tx.queueEvent('MERCHANT_RAIDED', { ship: m.name, home: m.homeCode, guardId: npc.id, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
      const vit = getActorVitals(npc.id);
      return { ok: true, npc, merchant: m, vitals: { hp: vit.hp, maxHp: vit.maxHp } };
    });
  }

  function raidWith(foeId) { const L = ensureLiving(); return Boolean(L.raid && L.raid.open && String(L.raid.npcId).toUpperCase() === String(foeId || '').toUpperCase()); }

  /** Fim da abordagem: quem vence leva o porão; quem perde ou foge leva só a fama. */
  function settleRaid(L, won, foeRank, tx) {
    const r = L.raid;
    r.open = false;
    if (!won) return { ship: r.ship, won: false, berries: 0, supplies: 0 };
    const berries = Math.round(getScaledPrice(RAID_RULES.berries[foeRank] || RAID_RULES.berries.C, r.region) / 100) * 100;
    const before = Number(state.meta.supplies) || 0;
    state.meta.berries = (Number(state.meta.berries) || 0) + berries;
    state.meta.supplies = clamp(before + RAID_RULES.supplies, 0, 100);
    safeLedger('SAQUE', 'Carga do ' + r.ship + ': +' + formatBerries(berries) + '.');
    if (tx) tx.queueEvent('MERCHANT_LOOTED', { ship: r.ship, berries, home: r.homeCode }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return { ship: r.ship, won: true, berries, supplies: state.meta.supplies - before };
  }

  /** A Marinha ainda procura de perto depois de um saque neste mar? */
  function raidAlarm(L, day, region) { return Boolean(L.alarm && L.alarm.region === region && day - L.alarm.day <= RAID_RULES.alarmDays); }

  // ---- Derrota grande: prisão, saque e perda do navio ----

  /** O que esta derrota leva além do dinheiro (null = não foi grande, ou o bando já pagou uma há pouco). Só leitura. */
  function bigDefeatKind(foeId, side, rnd) {
    const B = COMBAT_FLOW.defeat.big;
    const v = ensureState();
    const L = ensureLiving();
    const day = livingDay();
    if (side === 'civil' || !v.arc1 || v.arc1.status !== 'concluido' || (v.arcs && v.arcs.phase)) return null;
    if (L.prison || debtOfCollector(foeId) || day - (Number(L.bigDefeatDay) || -99) < B.restDays) return null;
    const rankOfActor = (id) => rankIndex(actorRankFromScores(getActorAxes(id).scores));
    const atSea = Boolean(v.voyage.active);
    if (!(rankOfActor(foeId) > rankOfActor('PLAYER') || isPursuer(foeId) || atSea)) return null;
    const poster = captainPoster(L);
    const pct = B.pct[side] || B.pct.outro;
    const roll = rnd() * 100;
    // Sem cartaz ninguém paga pela cabeça do capitão; em alto-mar não há cadeia por perto.
    const jail = !atSea && state.islandCode && (side === 'marinha' || (poster && poster.estado === 'ativo')) ? pct.prisao : 0;
    const ship = hasOwnShip() ? pct.navio : 0;
    const cargo = pct.saque;
    return roll < jail ? 'prisao' : roll < jail + ship ? 'navio' : roll < jail + ship + cargo ? 'saque' : null;
  }

  function bigDefeat(kind, foeId, side, tx) {
    const L = ensureLiving();
    const day = livingDay();
    L.bigDefeatDay = day;
    const foeName = fighterName(foeId);
    if (kind === 'prisao') return Object.assign({ kind }, jailCaptain(L, foeId, foeName, side, tx));
    if (kind === 'navio') return Object.assign({ kind }, loseShip(L, foeId, foeName, side, tx));
    const B = COMBAT_FLOW.defeat.big;
    const before = Number(state.meta.supplies) || 0;
    const berries = Math.round((Number(state.meta.berries) || 0) * B.purseLossPct / 100);
    state.meta.supplies = Math.max(5, Math.round(before * (1 - B.cargoLossPct / 100)));
    state.meta.berries -= berries;
    safeLedger('SAQUE', foeName + ' levou a carga do bando: -' + (before - state.meta.supplies) + '% de mantimentos' + (berries ? ' e -' + formatBerries(berries) : '') + '.');
    if (tx) tx.queueEvent('CARGO_LOOTED', { foeId: String(foeId), supplies: before - state.meta.supplies, berries, day }, { sourceEngine: 'UVP_COMBAT_RESOLVER' });
    return { kind, supplies: before - state.meta.supplies, berries };
  }

  /** O navio fica com quem venceu. No mar, um pesqueiro recolhe o bando, que segue de carona, no trabalho. */
  function loseShip(L, foeId, foeName, side, tx) {
    const v = ensureState();
    const name = shipDisplayName();
    L.lostShip = { name, hull: Number(state.meta.hull) || SHIP_RULES.boughtHull, byId: String(foeId), byName: foeName, day: livingDay(), how: side === 'marinha' ? 'apreendido' : 'tomado' };
    state.meta.shipName = '';
    if (voyageNav().coated) voyageNav().coated = false;
    const vg = v.voyage.active;
    if (vg) Object.assign(vg, { passage: { work: true, price: 0 }, waterPerDay: 0, foodPerDay: 0 });
    safeLedger('NAVIO', name + ' ' + L.lostShip.how + ' por ' + foeName + '.');
    recordCauseSafe('SHIP_LOST', name + ' ' + L.lostShip.how + ' por ' + foeName, livingDay(), ['PLAYER', String(foeId)], ['UVP_VOYAGE_ENGINE']);
    if (tx) tx.queueEvent('SHIP_LOST', { name, foeId: String(foeId), how: L.lostShip.how, atSea: Boolean(vg) }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
    return { ship: name, how: L.lostShip.how, atSea: Boolean(vg) };
  }

  /** Vencer quem levou o navio traz o navio de volta. Quem já tem outro vende o antigo no porto. */
  function recoverShip(L, tx) {
    const s = L.lostShip;
    L.lostShip = null;
    if (hasOwnShip()) {
      const berries = Math.round(SHIP_RULES.boatPrice / 2);
      state.meta.berries = (Number(state.meta.berries) || 0) + berries;
      safeLedger('NAVIO', s.name + ' voltou e foi vendido: +' + formatBerries(berries) + '.');
      return { name: s.name, sold: berries };
    }
    state.meta.shipName = s.name;
    ensureState().craft.wear.hull = s.hull;
    safeLedger('NAVIO', s.name + ' voltou para o bando.');
    if (tx) tx.queueEvent('SHIP_GAINED', { name: s.name, how: 'recuperado', hull: s.hull }, { sourceEngine: 'UVP_VOYAGE_ENGINE' });
    return { name: s.name, sold: 0 };
  }

  function jailCaptain(L, foeId, foeName, side, tx) {
    const day = livingDay();
    const poster = captainPoster(L);
    const wanted = Boolean(poster && poster.estado === 'ativo');
    const R = JAIL_RULES;
    const fine = Math.round(Math.max(getScaledPrice(R.fine.minBerries, weatherHere().region), wanted ? Number(poster.valor) * R.fine.posterPct / 100 : 0) / 100) * 100;
    const isl = islandByCode(state.islandCode);
    L.prison = { side, code: state.islandCode, place: isl ? isl.name : state.meta.location, byId: String(foeId), byName: foeName, sinceDay: day, plan: 0, need: R.planDays[side] || R.planDays.marinha, fine, wanted };
    if (wanted) setPosterState('crew:capitao', 'capturado');
    recordCauseSafe('CAPTAIN_JAILED', captainDisplayName() + ' foi preso em ' + L.prison.place, day, ['PLAYER', String(foeId)], ['UVP_LIVING_WORLD']);
    if (tx) tx.queueEvent('CAPTAIN_JAILED', { foeId: String(foeId), code: L.prison.code, fine, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    return { place: L.prison.place, fine };
  }

  /** A cela agora, para a cena e para as telas. null = o capitão está livre. Só leitura. */
  function jailView() {
    const v = state && state.enginesV6;
    const p = v && v.living && v.living.prison;
    if (!p) return null;
    const crew = arcsFreeCrew().filter(m => memberWeight(m) > 0).length;
    return Object.assign({}, p, {
      days: livingDay() - p.sinceDay, ready: p.plan >= p.need, canPay: (Number(state.meta.berries) || 0) >= p.fine, crew,
      crewIn: crew >= JAIL_RULES.crewMin ? Math.max(0, p.sinceDay + JAIL_RULES.crewDays - livingDay()) : null,
      freeIn: p.wanted ? null : Math.max(0, p.sinceDay + JAIL_RULES.sentenceDays - livingDay())
    });
  }

  function leaveJail(how, tx) {
    const L = ensureLiving();
    const p = L.prison;
    L.prison = null;
    if (p.wanted && captainPoster(L)) setPosterState('crew:capitao', 'ativo');
    if (how === 'fuga' || how === 'resgate') recordDeedBody({ kind: 'fuga-prisao', oficial: p.byName, rank: 'C', key: 'cela-' + p.sinceDay }, tx);
    safeLedger('PRISÃO', captainDisplayName() + ' saiu da cela em ' + p.place + ' (' + how + ').');
    recordCauseSafe('CAPTAIN_FREED', captainDisplayName() + ' saiu da cela: ' + how, livingDay(), ['PLAYER'], ['UVP_LIVING_WORLD']);
    if (tx) tx.queueEvent('CAPTAIN_FREED', { how, code: p.code, days: livingDay() - p.sinceDay }, { sourceEngine: 'UVP_LIVING_WORLD' });
  }

  /** O que o capitão faz na cela: 'plano' (um dia estudando a fuga), 'fugir', 'esperar' ou 'pagar'. */
  function jailAct(choice) {
    const blocked = playerGate('jail_act');
    if (blocked) return blocked;
    const now = jailView();
    if (!['plano', 'fugir', 'esperar', 'pagar'].includes(choice)) return { ok: false, msg: 'Isso não abre a porta.' };
    if (choice === 'fugir' && !now.ready) return { ok: false, msg: 'Ainda falta entender a rotina da guarda.' };
    if (choice === 'pagar' && !now.canPay) return { ok: false, msg: 'O carcereiro quer ' + formatBerries(now.fine) + ', e a bolsa tem ' + formatBerries(state.meta.berries) + '.' };
    return runTx('Na cela: ' + choice, ['UVP_LIVING_WORLD'], (tx) => {
      const p = ensureLiving().prison;
      if (choice === 'plano') { p.plan = Math.min(p.need, p.plan + 1); return { ok: true, choice, hours: 24, note: 'Plano de fuga: ' + p.plan + ' de ' + p.need + ' dias.' }; }
      if (choice === 'esperar') return { ok: true, choice, hours: 24, note: 'Dia ' + (now.days + 1) + ' na cela.' };
      if (choice === 'pagar') {
        state.meta.berries -= p.fine;
        leaveJail('pagamento', tx);
        return { ok: true, choice, freed: true, hours: 2, note: 'Carcereiro pago: -' + formatBerries(p.fine) + '.' };
      }
      leaveJail('fuga', tx);
      return { ok: true, choice, freed: true, hours: 4, note: 'Fuga da cela em ' + p.place + '. A Marinha sabe quem saiu.' };
    });
  }

  /** O que acontece com quem está preso enquanto o dia passa: o bando vem, a pena acaba, ou a crise da ilha abre tudo. */
  function jailTick(tx) {
    const p = jailView();
    if (!p) return null;
    const v = ensureState();
    if (v.arcs && v.arcs.phase) { leaveJail('confusão', tx); return { how: 'confusao', place: p.place }; }
    if (p.freeIn === 0) { leaveJail('pena cumprida', tx); return { how: 'pena', place: p.place }; }
    if (p.crewIn === 0) {
      const team = arcsFreeCrew().filter(m => memberWeight(m) > 0);
      const hurt = pickOne(team, npcRng('resgate-capitao|' + livingSeed() + '|' + p.sinceDay));
      const w = addInjury(hurt.name, 'Corte no resgate', { part: 'braço', severity: 'moderada', days: 5, cause: 'COMBAT_CREW_HIT' });
      leaveJail('resgate', tx);
      return { how: 'resgate', place: p.place, hurt: hurt.name, days: w.daysRemaining, crew: team.map(m => m.name) };
    }
    return null;
  }

  // ---- Morte de tripulante, funeral e luto (só com a opção ligada na criação) ----

  function crewDeathOn() { return Boolean(state.meta && state.meta.crewDeath); }

  /**
   * Quem caiu com ferida grave e sem médico de pé corre risco de morte. O aviso vem na rodada em que a pessoa cai; a
   * morte, só rodadas depois, ou se o capitão cair ou fugir com o aviso já dado.
   */
  function stepDying(fight, out, tx) {
    if (!crewDeathOn()) return;
    const medic = standingCrew(fight).some(m => (memberClass(m) || {}).classId === 'medico');
    const risk = fight.dying;
    if (!risk) {
      if (out.ended || !out.wounded || !out.wounded.bad || medic) return;
      fight.dying = { id: out.wounded.memberId, name: out.wounded.name, left: CREW_DEATH_RULES.rounds };
      out.danger = { name: fight.dying.name, left: fight.dying.left, fresh: true };
      return;
    }
    const taken = (out.fallen && out.fallen.taken) || (out.flight && out.flight.taken);
    const safe = medic || out.saved || (taken && taken.id === risk.id) || (out.ended && !['derrota', 'recuo'].includes(out.ended));
    if (safe) { fight.dying = null; if (!out.saved && !(taken && taken.id === risk.id)) out.saved = { name: risk.name, by: medic ? 'medico' : 'fim' }; return; }
    risk.left -= 1;
    if (!out.ended && risk.left > 0) { out.danger = { name: risk.name, left: risk.left, fresh: false }; return; }
    fight.dying = null;
    out.dead = buryLater(risk.id, fight.foeId, tx);
  }

  /** A pessoa morre: sai do bando, o cartaz fecha, e o bando entra em luto. */
  function buryLater(memberId, foeId, tx) {
    const R = CREW_DEATH_RULES;
    const m = (state.crew || []).find(x => x && x.id === memberId);
    if (!m) return null;
    const L = ensureLiving();
    const day = livingDay();
    const foeName = fighterName(foeId);
    const role = window.UVP_CREW_ENGINE.crewClassText(m);
    const r = window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: m.id, killerId: String(foeId), causeText: 'morreu na luta contra ' + foeName, worldDay: day, ownCrew: m.name });
    if (!r || !r.ok) throw new Error((r && (r.error || r.msg)) || 'A morte não foi registrada.');
    if (posterList(L).some(p => p.alvo === 'crew:' + m.id)) setPosterState('crew:' + m.id, 'morto');
    state.crew = state.crew.filter(x => x !== m);
    state.injuries = (state.injuries || []).filter(i => !i || i.target !== m.name);
    L.fallen.unshift({ id: m.id, name: m.name, role, day, foe: foeName, place: state.meta.location || '', atSea: Boolean(ensureState().voyage.active), buriedDay: null });
    L.mourning = { name: m.name, untilDay: day + R.mournDays };
    const mood = state.crewMorale;
    if (mood) { mood.morale = clamp((Number(mood.morale) || 0) - R.morale, 0, 100); mood.loyalty = clamp((Number(mood.loyalty) || 0) - R.loyalty, 0, 100); }
    makeEnemy(foeId, 'Matou ' + m.name + ', do bando do capitão.', tx);
    safeLedger('LUTO', m.name + ' morreu na luta contra ' + foeName + '.');
    if (tx) tx.queueEvent('CREW_MEMBER_DIED', { memberId: m.id, name: m.name, foeId: String(foeId), day }, { sourceEngine: 'UVP_CREW_ENGINE' });
    return { id: m.id, name: m.name, role };
  }

  /** Quem espera enterro e até quando dura o luto. Só leitura. */
  function mourningView() {
    const v = state && state.enginesV6;
    const L = v && v.living;
    if (!L || !Array.isArray(L.fallen) || !L.fallen.length) return { fallen: [], waiting: null, mourning: null };
    return { fallen: L.fallen.slice(), waiting: L.fallen.find(f => !f.buriedDay) || null, mourning: L.mourning && L.mourning.untilDay >= livingDay() ? Object.assign({}, L.mourning) : null };
  }

  /** O bando enterra quem perdeu, em terra ou no mar. */
  function crewFuneral() {
    const blocked = playerGate('crew_funeral');
    if (blocked) return blocked;
    const who = mourningView().waiting;
    if (!who) return { ok: false, msg: 'Não há ninguém para enterrar.' };
    return runTx('Funeral de ' + who.name, ['UVP_CREW_ENGINE', 'UVP_LIVING_WORLD'], (tx) => {
      const R = CREW_DEATH_RULES.funeral;
      const rec = ensureLiving().fallen.find(f => f.id === who.id);
      rec.buriedDay = livingDay();
      rec.grave = ensureState().voyage.active ? 'no mar' : state.meta.location || '';
      const mood = state.crewMorale;
      if (mood) { mood.morale = clamp(Number(mood.morale) + R.morale, 0, 100); mood.loyalty = clamp(Number(mood.loyalty) + R.loyalty, 0, 100); }
      arcsJournal(rec.buriedDay, 'O bando enterrou ' + rec.name + '.');
      safeLedger('LUTO', 'Funeral de ' + rec.name + '.');
      if (tx) tx.queueEvent('CREW_FUNERAL_HELD', { memberId: rec.id, name: rec.name, day: rec.buriedDay }, { sourceEngine: 'UVP_CREW_ENGINE' });
      return { ok: true, name: rec.name, role: rec.role, atSea: rec.grave === 'no mar', morale: R.morale, loyalty: R.loyalty };
    });
  }

  /** Passo diário do luto: corpo sem enterro pesa no bando. */
  function stepMourning(day) {
    const L = ensureLiving();
    const U = CREW_DEATH_RULES.unburied;
    const mood = state.crewMorale;
    if (mood && L.fallen.some(f => !f.buriedDay && day - f.day > U.graceDays) && Number(mood.loyalty) > U.floor) mood.loyalty = Math.max(U.floor, Number(mood.loyalty) - U.loyalty);
    if (L.mourning && L.mourning.untilDay < day) L.mourning = null;
  }

  window.UVP_LIVING_WORLD = Object.freeze({
    version: '1.3.0',
    weatherHere,
    rumorsHere,
    forecastHere,
    portClosedIn,
    ensure: ensureLivingWorld,
    relationBetween,
    controllerOf,
    presenceIn,
    blockadesActive,
    factionsView,
    imminentAt,
    adjustFactionHeat,
    sightingByTopFaction,
    pauseForLeader,
    crewClash,
    milestoneGuardedIslands: (day) => Array.from(guardedIslands(day || livingDay())),
    strawHatSchedule: () => strawHatSchedule(livingSeed()),
    publishNews: (spec) => runTx('Notícia: ' + ((spec && spec.tipo) || '?'), ['UVP_LIVING_WORLD'], () => publishNews(spec)),
    recordDeed,
    discoverDeed,
    setPosterState,
    adjustPlayerRep,
    standingWith: (facId) => factionStanding((ensureLiving().playerRep || {})[facId]),
    pressView,
    newsNameOf,
    interveneInStep,
    encounterPressureHere,
    pursuitArrival,
    collectorArrival,
    takeLoan,
    payDebt,
    merchantAhead,
    raidMerchant,
    jailView,
    jailAct,
    jailTick: () => runTx('Dia na cela', ['UVP_LIVING_WORLD'], (tx) => ({ ok: true, freed: jailTick(tx) })).freed || null,
    mourningView,
    crewFuneral,
    islandHistory,
    noteIsland: (code, entry) => runTx('Histórico da ilha ' + code, ['UVP_LIVING_WORLD'], () => ({ ok: true, added: Boolean(islandByCode(code)) && writeIslandNote(ensureLiving(), code, Object.assign({ day: livingDay() }, entry)) }), { persist: false }),
    deliverPrisoner,
    warlordHere,
    seatHere,
    challengeSeat,
    answerWarlord,
    narratorSummary,
    codexFactions: (sea) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.factionsView(ensureLiving(), sea) : []),
    codexCrews: (sea) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.crewsView(ensureLiving(), sea) : [])
  });

  // ---------------------------------------------------------------------------
  // ARCOS 2 A 5, CATÁSTROFE E SUPERNOVAS (UVP_ARCS) — Pacote A5
  // ---------------------------------------------------------------------------
  // docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md; dados e contas puras no módulo 02 (ARC_*). Os arcos 2 a 4
  // são livres: o diretor planta sementes e nunca trava nem empurra. O arco 5 é fixo no que acontece
  // (C1 a C8) e livre em onde, quando e como: quem sai do caminho não é puxado de volta, o mundo segue
  // sem ele e a notícia o alcança. A forma das sementes e dos marcos vem da fama do bando (ARC_PATHS). Estado em enginesV6.arcs. Escrita só em transação;
  // tudo sai da semente da partida e do que ela viveu.

  const ARCS_ENGINES = ['UVP_ARCS', 'UVP_LIVING_WORLD', 'UVP_NPC_ENGINE', 'UVP_WORLD_CODEX', 'UVP_CAUSALITY_ENGINE'];
  const ARCS_FACTS_PER_KIND = 3;

  function arcsState() {
    const v = (typeof state !== 'undefined' && state && state.enginesV6) || null;
    return v && v.arcs && typeof v.arcs === 'object' ? v.arcs : null;
  }
  function arcDef(id) { return ARC_DEFS.find(d => d.id === id) || null; }
  function arcsSeed(a, salt) { return 'arcos|' + a.seedKey + '|' + salt; }
  function arcsRoll(a, salt) { return npcRng(arcsSeed(a, salt))(); }
  /** Onde o bando é cercado: o palco, ou o porto onde a notícia o alcançou. */
  function arcsPlace(a) { return a.siege || a.stage; }
  /** O jornal chega a esta ilha? */
  function arcsHasPress(isl) { return Boolean(isl && !isl.rumorOnly && !(JOURNAL_MODELS.regioes[regionOfPlace(isl)] || {}).semJornal); }

  /** Fama do bando (ARC_PATHS): sai do que ele fez. Depois da catástrofe fica como o mundo a viu. */
  function arcsPath(a) {
    if (a.pathId) return ARC_PATHS.find(p => p.id === a.pathId);
    const tally = {};
    const add = (k) => { tally[k] = (tally[k] || 0) + 1; };
    // Só conta o que alguém viu: fama é o que se diz do bando.
    ensureLiving().deeds.forEach(d => { if (d.knownDay !== null && d.key.split('|').pop() !== 'arc1-povo') add(d.kind); });
    const arc1 = arc1State();
    if (arc1 && arc1.milestones.antagonista) add('arc1:' + arc1.milestones.antagonista.how);
    const c = a.contract && a.contract.status;
    if (c === 'aceito' || c === 'entregue') add('servico-aceito');
    if (c === 'entregue') add('servico-entregue');
    const id = arcPathOf(tally);
    return ARC_PATHS.find(p => p.id === id);
  }
  function arcsScene() { return Number(state.meta && state.meta.sceneNumber) || 1; }
  /** Ilha onde o navio está ancorado (null no mar). */
  function arcsHere() {
    const v = ensureState();
    return v && !v.voyage.active && state.islandCode ? islandByCode(state.islandCode) : null;
  }
  function arcsLog(a, day, text) {
    a.log.unshift({ day, text });
    if (a.log.length > 40) a.log.length = 40;
  }
  function arcsJournal(day, text) {
    if (!Array.isArray(state.journal)) state.journal = [];
    state.journal.unshift({ day, scene: arcsScene(), text });
  }
  /** Registra a causa e devolve o id do nó (a prova forjada aponta para ele). */
  function arcsCause(type, label, entities, parentId) {
    const C = window.UVP_CAUSALITY_ENGINE;
    if (!C || typeof C.recordCause !== 'function') return null;
    const g = state.txInfra && state.txInfra.causalityGraph;
    const parent = parentId && g && g.nodes && g.nodes[parentId] ? parentId : null;
    const r = C.recordCause({ type, label, worldDay: livingDay(), entities: entities || [], engines: ['UVP_ARCS'], parentId: parent });
    return r && r.ok ? r.node.id : null;
  }
  function arcsCodex(entry, discover) {
    const r = window.UVP_WORLD_CODEX.writeDynamic(entry, { discover: discover || 'rumor', source: 'História do bando' });
    if (!r || !r.ok) throw new Error('Códex recusou a entrada do arco: ' + ((r && r.error) || entry.kind));
    return r.id;
  }

  /** Tripulantes vivos e livres (o preso continua no bando, mas não está a bordo). */
  function arcsFreeCrew() {
    return (state.crew || []).filter(m => m && m.alive !== false && !m.captured && !/morto|falecid/i.test(String(m.status || '')) && !npcIsDead(m.id));
  }
  function arcsMemberRank(m) {
    return growthOf(m).rank;
  }

  /** Um fato real do bando que o conspirador pode torcer. Guarda os últimos de cada tipo. */
  function arcsAddFact(a, kind, text, place, opts) {
    const o = opts || {};
    const id = o.id || 'FATO-' + (a.factSeq + 1);
    if (a.facts.some(f => f.id === id)) return null;
    a.factSeq += 1;
    const fact = { id, kind, text, place, day: o.day || livingDay(), deedId: o.deedId || null, causeId: o.causeId || arcsCause('ARC_FACT', text, [id]) };
    a.facts.unshift(fact);
    const same = a.facts.filter(f => f.kind === kind);
    if (same.length > ARCS_FACTS_PER_KIND) a.facts = a.facts.filter(f => f.kind !== kind || same.indexOf(f) < ARCS_FACTS_PER_KIND);
    return fact;
  }

  /** Ato que ficou conhecido: conta o feito de quem fez e guarda o fato para o conspirador. */
  function arcsOnDeed(deed, def) {
    const a = arcsState();
    if (!a || !(def.feat > 0)) return;
    const who = deed.memberId || 'PLAYER';
    a.feats[who] = (Number(a.feats[who]) || 0) + 1;
    if (a.milestones.C1) return;
    arcsAddFact(a, def.marineDefeat ? 'choque' : 'feito', deed.verdade, deed.island, { id: 'FATO-' + deed.id, deedId: deed.id, day: deed.day });
    if (def.marineDefeat && a.arcs.arc2 && !a.seeds['S2-b']) arcsPlant(a, 'S2-b', null);
  }

  /** Teto do cartaz: ninguém do bando passa do limiar antes do arco 5; depois, só os três nomes. */
  function arcsPosterCeiling(alvo) {
    const a = arcsState();
    if (!a) return null;
    if (a.supernovas && a.supernovas.some(s => s.alvo === alvo)) return null;
    return ARC_TUNING.belowThreshold;
  }

  function arcsPlant(a, seedId, tx) {
    if (a.seeds[seedId]) return;
    const day = livingDay();
    // A forma da semente é a fama do bando no dia em que ela nasceu.
    a.seeds[seedId] = { day, scene: arcsScene(), arc: a.current, form: arcsPath(a).id };
    a.lastSeedScene = arcsScene();
    if (tx) tx.queueEvent('ARC_SEED_PLANTED', { seed: seedId, arcId: a.current, day }, { sourceEngine: 'UVP_ARCS' });
  }

  /** Marco do arco 5, uma vez só, com causa e evento. */
  function arcsMark(a, id, text, tx, parentId) {
    if (a.milestones[id]) return a.milestones[id].causeId;
    const day = livingDay();
    const ms = ARC5_MILESTONES.find(m => m.id === id);
    const causeId = arcsCause('ARC5_MILESTONE', ms.label + ': ' + text, [id].concat(a.stage ? [a.stage.code] : []), parentId || a.rootCauseId);
    a.milestones[id] = { day, text, causeId };
    arcsLog(a, day, ms.label + ': ' + text);
    if (tx) tx.queueEvent('ARC5_MILESTONE', { id, day }, { sourceEngine: 'UVP_ARCS' });
    return causeId;
  }

  // ---- Abrir e fechar arcos ----

  function arcsCreate() {
    const v = ensureState();
    const seedKey = livingSeed() + '|' + String((state.captainCanon && state.captainCanon.name) || (state.meta && state.meta.captainName) || '');
    const a = {
      version: 1, seedKey, current: null, arcs: {}, seeds: {}, feats: {}, facts: [], factSeq: 0,
      conspirator: null, conspiratorSeq: 0, witness: null, contract: null, stage: null, typeId: null,
      phase: null, phaseDay: null, phaseScene: null, signsShown: 0, prep: [], milestones: {}, rootCauseId: null,
      victims: 0, saved: 0, lost: 0, savedIds: [], proofs: [], act: null, nickname: null, pendingThird: null, supernovas: null,
      captured: null, escape: null, mysteryId: null, catastropheEntryId: null, truth: { score: 0, used: {}, done: false },
      siege: null, far: false, farDay: null, pathId: null, holds: 0, hidden: 0, offSince: null, offSign: false, inviteFeats: 0,
      converged: [], ports: [], lastSeedScene: 0, notes: [], log: []
    };
    v.arcs = a;
    // Save que já tinha história: os atos conhecidos viram feitos e fatos, do mais velho ao mais novo.
    (ensureLiving().deeds || []).slice().reverse().forEach(d => { if (d.knownDay !== null && DEED_TYPES[d.kind]) arcsOnDeed(d, DEED_TYPES[d.kind]); });
    // O jeito como o arco 1 acabou também é lembrado: quem pagou e quem deixou para lá.
    const arc1 = arc1State();
    const how = arc1 && arc1.milestones.antagonista ? arc1.milestones.antagonista.how : null;
    const ant = arc1 && arc1.antagonist;
    if (ant && how === 'acordo') arcsAddFact(a, 'acordo', 'O bando pagou para ' + ant.name + ' deixar ' + ant.island + '.', ant.island, { id: 'FATO-ARCO1' });
    if (ant && how === 'rival') arcsAddFact(a, 'omissao', 'O bando viu ' + ant.name + ' mandar em ' + ant.island + ' e não se mexeu.', ant.island, { id: 'FATO-ARCO1' });
    return a;
  }

  function arcsOpen(a, id, tx, late) {
    const def = arcDef(id);
    const day = livingDay();
    a.current = id;
    a.arcs[id] = { status: 'ativo', startedDay: day, completedDay: null, late: Boolean(late) };
    arcsCodex({ kind: 'ARC', id: def.codexId, name: def.name, summary: def.summary }, 'confirmed');
    if (state.arc && typeof state.arc === 'object') { state.arc.name = def.name; state.arc.activePoint = Number(id.slice(3)); }
    if (state.meta && !def.fixed) state.meta.objective = def.objective;
    arcsLog(a, day, 'Começa: ' + def.name + '.');
    if (tx) tx.queueEvent('ARC_STARTED', { arcId: id, day, late: Boolean(late) }, { sourceEngine: 'UVP_ARCS' });
  }
  function arcsComplete(a, id, tx) {
    const day = livingDay();
    a.arcs[id].status = 'concluido';
    a.arcs[id].completedDay = day;
    arcsLog(a, day, 'Termina: ' + arcDef(id).name + '.');
    if (tx) tx.queueEvent('ARC_COMPLETED', { arcId: id, day }, { sourceEngine: 'UVP_ARCS' });
  }

  /** Esta ilha pode ser o palco agora? Devolve null, 'passagem' ou 'atraso' (gatilho tardio da spec). */
  function arcsStageKind(a, isl, day) {
    if (!isl || isl.rumorOnly) return null;
    const region = regionOfPlace(isl);
    if ((JOURNAL_MODELS.regioes[region] || {}).semJornal) return null;
    if (clashesWithStrawHat(isl.code, day, livingSeed())) return null;
    if (isPassageIsland(isl)) return 'passagem';
    if (region === 'Ilha dos Homens-Peixe' || region === 'Novo Mundo') return 'atraso';
    const done3 = a.arcs.arc3 && a.arcs.arc3.completedDay;
    const paradise = arcDef('arc4').regions.includes(region);
    return paradise && done3 && day - done3 > ARC_TUNING.ARC5_MAX_DAYS_IN_PARADISE ? 'atraso' : null;
  }

  /** Confere o mapa e o calendário e vira os arcos que já acabaram (no máximo todos, em ordem). */
  function arcsEvaluate(a, tx) {
    const day = livingDay();
    const arc1 = arc1State();
    if (!arc1 || arc1.status !== 'concluido') return;
    const isl = arcsHere();
    const region = isl ? regionOfPlace(isl) : null;
    if (!a.current) arcsOpen(a, 'arc2', tx);
    if (isl && !a.ports.includes(isl.code)) {
      a.ports.unshift(isl.code);
      if (a.ports.length > 60) a.ports.length = 60;
      if (!a.milestones.C1) arcsAddFact(a, 'chegada', 'O bando atracou em ' + isl.name + '.', isl.name, { id: 'FATO-PORTO-' + isl.code });
    }
    if (a.current === 'arc2' && isl && !arcDef('arc2').regions.includes(region)) { arcsComplete(a, 'arc2', tx); arcsOpen(a, 'arc3', tx, !arcDef('arc3').regions.includes(region)); }
    if (a.current === 'arc3' && isl && !arcDef('arc2').regions.includes(region)) {
      const beyond = !arcDef('arc3').regions.includes(region);
      const deep = region === 'Grande Linha' && islandPosition(isl.code) > ARC_TUNING.paradiseHalfPos;
      if (beyond || deep || day - a.arcs.arc3.startedDay >= ARC_TUNING.ARC3_MAX_DAYS) { arcsComplete(a, 'arc3', tx); arcsOpen(a, 'arc4', tx, beyond); }
    }
    arcsContractLeft(a, isl);
    arcsOffPath(a, isl, region, day, tx);
    if (a.current === 'arc4') {
      arcsConvergeOne(a, tx);
      const kind = arcsStageKind(a, isl, day);
      if (kind) { arcsComplete(a, 'arc4', tx); arcsOpen(a, 'arc5', tx, kind === 'atraso'); a.arcs.arc5.status = 'esperando'; }
    }
    if (a.current === 'arc5') arcs5Step(a, isl, day, tx);
    sagaStep(a, day, tx);
    arcsConspiratorCheck(a, tx);
  }

  /** Quem não respondeu ao serviço e foi embora respondeu do jeito dele: outro barco leva a carga. */
  function arcsContractLeft(a, isl) {
    const c = a.contract;
    if (c && c.status === 'oferecido' && isl && isl.code !== c.fromCode) c.status = 'ignorado';
  }

  /**
   * Fora do caminho: o bando ficou nos Blues, voltou para eles ou não pisa onde a tragédia caberia.
   * O diretor não puxa ninguém de volta. Na metade do prazo a cena dá um sinal; no fim, o que ia
   * acontecer acontece longe (arcsGoFar).
   */
  function arcsOffPath(a, isl, region, day, tx) {
    if (a.phase || a.milestones.C1 || !a.current || !isl) return;
    const O = ARC_TUNING.offPathDays;
    let limit = null;
    if (a.current === 'arc2') limit = O.arc2;
    else if (a.current === 'arc5') limit = arcsStageKind(a, isl, day) || clashesWithStrawHat(isl.code, day, livingSeed()) ? null : O.waiting;
    else if (!arcDef('arc4').regions.includes(region)) limit = O.back;
    if (limit === null) { a.offSince = null; return; }
    // Save de antes desta regra (offSince ausente): o prazo começa hoje, não no dia em que o arco abriu.
    if (!a.offSince) a.offSince = a.current === 'arc2' && a.offSince !== undefined ? a.arcs.arc2.startedDay : day;
    const gone = day - a.offSince;
    if (gone * 2 >= limit && !a.offSign) {
      a.offSign = true;
      a.notes.push(ARC_OFFPATH_SIGNS[npcHash32(arcsSeed(a, 'sinal')) % ARC_OFFPATH_SIGNS.length]);
    }
    if (gone < limit || !arcsCrewReady()) return;
    // Os arcos que o bando pulou passam sem ele.
    ['arc2', 'arc3', 'arc4'].forEach((id, i) => {
      if (a.current !== id) return;
      arcsComplete(a, id, tx);
      arcsOpen(a, 'arc' + (i + 3), tx, true);
    });
    arcsFillForClimax(a, arcsFarStage(a, isl), tx);
    a.arcs.arc5.status = 'ativo';
    arcsGoFar(a, day);
  }

  /** Palco de uma tragédia sem o bando: o lugar já anunciado, ou outro da passagem. Nunca onde o bando está. */
  function arcsFarStage(a, here) {
    const gone = (i) => window.UVP_WORLD_SYNC.isLocationDestroyed(i);
    const planned = a.stage ? islandByCode(a.stage.code) : pickPassageStage(a.seedKey);
    if (planned && planned.code !== here.code && !gone(planned)) return planned;
    const pool = islandsOfRegion('Grande Linha').filter(i => isPassageIsland(i) && i.code !== here.code && !gone(i));
    return pool[npcHash32(arcsSeed(a, 'palco-longe')) % pool.length];
  }

  /** O bando não está lá, e a data não muda por isso (só desvia do marco do Chapéu de Palha). */
  function arcsGoFar(a, day) {
    a.far = true;
    a.farDay = day + ARC_TUNING.farDelayDays;
    while (clashesWithStrawHat(a.stage.code, a.farDay, livingSeed())) a.farDay += 1;
    arcsSetPhase(a, 'longe');
  }

  /** Os Supernovas do bando são sempre três: com menos gente a bordo, a história espera. */
  function arcsCrewReady() { return arcsFreeCrew().length + 1 >= ARC_TUNING.minCrewAlive; }

  /** Um bando jovem por dia chega ao Paraíso com o cartaz que o jornal vai contar (arco 4). */
  function arcsConvergeOne(a, tx, quiet) {
    const day = livingDay();
    if (!quiet && a.lastConvergeDay === day) return false;
    const crew = (state.supernovaCrews || []).find(c => c && !c.player && SUPERNOVA_CREW_LORE[c.id] && !a.converged.includes(c.id));
    if (!crew) return false;
    a.lastConvergeDay = day;
    a.converged.push(crew.id);
    const lore = SUPERNOVA_CREW_LORE[crew.id];
    (crew.supernovas || []).forEach(s => { const b = lore.bounties[s.name]; if (b) s.bounty = Math.max(Number(s.bounty) || 0, b[1]); });
    if (arcDef('arc2').regions.includes(crewRegion(crew))) crew.region = 'Grande Linha';
    const cap0 = (crew.supernovas || [])[0];
    if (cap0 && !quiet) {
      publishNews({ tipo: 'supernova', region: 'Grande Linha', headline: cap0.name + ', do ' + crewRef(crew) + ', navega para o arquipélago de passagem', subtitulo: 'O cartaz já é do tamanho dos grandes, e o capitão ainda é novo.', valor: cap0.bounty, severity: 6, fama: 3, verdade: crewName(crew) + ' chegou ao Paraíso.' });
    }
    return true;
  }

  // ---- Sementes ----

  function arcsFeminine(role, gender) {
    if (gender !== 'f') return role;
    return role.replace(/^Capitão/, 'Capitã').replace(/^Comodoro/, 'Comodora').replace(/^Inspetor/, 'Inspetora').replace(/^Comissário/, 'Comissária');
  }

  /** S2-a: alguém da Marinha ou do Governo cruza o caminho do bando. Banco primeiro, gerador depois. */
  function arcsMakeConspirator(a, tx) {
    const n = a.conspiratorSeq;
    const rnd = npcRng(arcsSeed(a, 'conspirador|' + n));
    const motive = pickOne(CONSPIRATOR_DATA.motives, rnd);
    const isl = arcsHere() || islandByCode(state.islandCode);
    const at = { island: isl ? isl.name : '', islandCode: isl ? isl.code : '', sea: isl ? isl.sea : 'Grande Linha', subPlaceName: 'Cais Principal' };
    const path = arcsPath(a);
    // Quem manda atrás do bando depende da fama dele: a farda caça quem bate, o Governo conta papel.
    const bank = path.side === 'governo' ? null : CONSPIRATOR_DATA.bank.find(b => b.motives.includes(motive.id) && npcBankById(b.id) && !npcIsDead(b.id) && !(a.usedConspirators || []).includes(b.id));
    let ladder;
    let met;
    if (bank) {
      ladder = bank.ladder.slice();
      met = meetNpc(bank.id, at);
    } else {
      const side = CONSPIRATOR_DATA.sides.find(x => x.id === path.side) || pickOne(CONSPIRATOR_DATA.sides, rnd);
      const profile = rollProceduralNpc(rnd, { place: 'Grande Linha', forceKind: 'combatente', classId: pickOne(side.classes, rnd), rankMin: 'A', rankMax: 'S', avoidName: state.meta.captainName });
      ladder = side.ladder.map(r => arcsFeminine(r, profile.gender));
      met = meetNpc(profile, Object.assign({ id: 'PROC-NPC-ARCO-' + (n + 1) }, at));
    }
    const npc = met.npc;
    const prev = a.conspirator;
    a.conspiratorSeq += 1;
    a.usedConspirators = (a.usedConspirators || []).concat(npc.id);
    a.conspirator = { npcId: npc.id, name: npc.name, motiveId: motive.id, bankId: bank ? bank.id : null, ladder, idx: prev ? prev.idx : 0, entryId: null, sinceDay: livingDay() };
    npc.role = ladder[a.conspirator.idx];
    npc.office = true;
    if (!bank) npc.culture = 'Sem tradição';
    npc.memoryNote = 'Anota demais para quem está só de passagem.';
    a.conspirator.entryId = arcsCodex({ kind: 'NPC', name: npc.name, sea: at.sea, summary: npc.role + '. Cruzou o caminho do bando em ' + (at.island || 'alto-mar') + '.', links: bank ? ['MYS-005'] : [], authorTruth: 'Quer ' + motive.text + ', e precisa de um culpado.', ref: npc.id });
    return a.conspirator;
  }

  /** Conspirador morto antes da catástrofe: outro herda a pasta, e a morte vira prova. */
  function arcsConspiratorCheck(a, tx) {
    const c = a.conspirator;
    if (!c || a.milestones.C1 || !npcIsDead(c.npcId)) return;
    const isl = arcsHere() || islandByCode(state.islandCode);
    const place = isl ? isl.name : 'alto-mar';
    arcsAddFact(a, 'morte', c.name + ' morreu enquanto investigava o bando.', place, { id: 'FATO-MORTE-' + c.npcId });
    arcsCodex({ kind: 'NPC', id: c.entryId, name: c.name, summary: c.ladder[c.idx] + '. Morreu com uma pasta sobre o bando na gaveta.' });
    const heir = arcsMakeConspirator(a, tx);
    a.notes.push('A pasta que era de ' + c.name + ' agora está na mão de ' + heir.name + ', e ninguém no porto diz como.');
  }

  /** S3-a: alguém oferece um serviço que o conspirador pagou. Aceitar é escolha do capitão. */
  function arcsOfferContract(a, tx) {
    const here = arcsHere();
    const pos = islandPosition(here.code);
    const pool = islandsOfRegion('Grande Linha').filter(i => !i.rumorOnly && i.code !== here.code && Math.abs(islandPosition(i.code) - pos) >= 10 && Math.abs(islandPosition(i.code) - pos) <= 60 && islandPosition(i.code) < ARC_TUNING.passagePos[0]);
    const rnd = npcRng(arcsSeed(a, 'contrato'));
    const dest = pickOne(pool, rnd);
    const modelId = pickOne(arcsPath(a).contracts, rnd);
    const model = ARC_CONTRACTS.find(m => m.id === modelId);
    if (!dest) return null;
    a.contract = { id: 'ARC-QST-' + model.id, modelId: model.id, title: model.title, status: 'oferecido', payout: Math.round((12000 + rnd() * 14000) * getSeaMult(here.sea) / 100) * 100, fromCode: here.code, fromName: here.name, toCode: dest.code, toName: dest.name, day: livingDay() };
    return arcText(model.offer, { destino: dest.name });
  }

  /** S3-b: uma pessoa comum viu o que não devia. O que ela viu fica com ela até o bando perguntar. */
  function arcsMakeWitness(a, tx) {
    const eng = window.UVP_PROCEDURAL_ENGINE;
    const g = eng.generateLocalNpc({ forceKind: 'civil', salt: 'arcos-testemunha', allowAtSea: true });
    if (!g || !g.ok || !g.npc) return null;
    const sight = WITNESS_SIGHTS[npcHash32(arcsSeed(a, 'testemunha')) % WITNESS_SIGHTS.length];
    a.witness = { npcId: g.npc.id, name: g.npc.name, code: g.npc.islandCode || state.islandCode, sight: arcText(sight, { conspirador: a.conspirator.name }), day: livingDay() };
    npcHistory(g.npc, livingDay(), 'Ficou calado quando a patrulha passou.');
    return a.witness;
  }

  /** S4-a: a Marinha ou o Governo promove quem vigia o bando. */
  function arcsPromote(a, tx) {
    const c = a.conspirator;
    c.idx = Math.min(c.ladder.length - 1, c.idx + 1);
    const npc = findKnownNpc(c.npcId);
    if (npc) { npc.role = c.ladder[c.idx]; npcHistory(npc, livingDay(), 'Subiu de posto: ' + npc.role + '.'); }
    arcsCodex({ kind: 'NPC', id: c.entryId, name: c.name, summary: c.ladder[c.idx] + '. Já cruzou o caminho do bando antes.' });
    publishNews({ tipo: 'marinha-comando', region: 'Grande Linha', headline: c.name + ' assume novo posto no Paraíso', subtitulo: c.ladder[c.idx] + '. ' + arcsPath(a).promote, severity: 5, fama: 3, envolvidos: [c.npcId], verdade: c.name + ' foi promovido.' });
  }

  /** Fatos da partida que pesam no tipo da catástrofe (chaves de CATASTROPHE_TYPES[].weights). */
  function arcsHistoryFacts(a) {
    const people = crewRoster();
    const ps = ensurePowerSheet();
    const aff = (state.crew || []).map(m => m && m.affinityId).concat(ps ? ps.affinityId : null);
    const cls = (id) => people.some(p => p.classId === id);
    const sub = (re) => people.some(p => re.test(String(p.subclass || '')));
    const deeds = ensureLiving().deeds;
    return {
      contrato: Boolean(a.contract && ['aceito', 'entregue'].includes(a.contract.status)),
      artilheiro: cls('artilheiro'), inventor: cls('inventor'), carpinteiro: cls('carpinteiro'),
      atirador: sub(/atirador/i), seladorOuExorcista: sub(/selador|exorcista/i),
      energia_amaldicoada: aff.includes('energia_amaldicoada'), alquimia: aff.includes('alquimia') || sub(/alquimista/i),
      [arcsPath(a).id]: true,
      choque: a.facts.some(f => f.kind === 'choque'), soltou: deeds.some(d => ['fuga-prisao', 'libertar-ilha'].includes(d.kind)),
      ruina: Object.values(ensureState().mysteries || {}).some(m => m && (m.discoveredClues || []).length > 0)
    };
  }

  /** S4-b: o palco e o tipo ficam decididos, e o jornal mostra o lugar em paz. */
  function arcsPickStage(a, isl) {
    const target = isl || pickPassageStage(a.seedKey);
    a.stage = { code: target.code, name: target.name, region: regionOfPlace(target) };
    if (!a.typeId) a.typeId = generateCatastrophe(a.seedKey, arcsHistoryFacts(a)).id;
    return a.stage;
  }
  function arcsType(a) { return CATASTROPHE_TYPES.find(t => t.id === a.typeId) || null; }
  function arcsFields(a) {
    return { ilha: a.stage ? a.stage.name : '', bando: a.stage ? playerCrewLabel(a.stage.region) : '', conspirador: a.conspirator ? a.conspirator.name : 'quem manda na farda', capitao: captainDisplayName() };
  }
  function arcsStageNews(a) {
    const t = arcsType(a);
    publishNews({ tipo: 'festival-torneio', code: a.stage.code, headline: 'Todo navio do Paraíso quer parar em ' + a.stage.name, subtitulo: arcText(t.peace, arcsFields(a)), severity: 4, fama: 2, verdade: a.stage.name + ' vive dias tranquilos.' });
  }

  /** Planta a próxima semente do arco atual. Devolve a frase da cena ou null. */
  function arcsPlantNext(a, sceneNumber, tx) {
    const here = arcsHere();
    if (!here || sceneNumber - a.lastSeedScene < ARC_TUNING.seedEveryScenes) return null;
    // As de arcos já fechados vêm primeiro: quem correu pelo mapa ainda encontra as pessoas.
    const idx = ARC_DEFS.findIndex(d => d.id === a.current);
    const next = ARC_DEFS.slice(0, idx + 1).reduce((l, d) => l.concat(d.seeds), []).find(s => s !== 'S2-b' && !a.seeds[s]);
    if (!next) return null;
    let line = null;
    if (next === 'S2-a') {
      const c = arcsMakeConspirator(a, tx);
      line = c.name + ' desce de um barco oficial no cais. ' + (arcsPath(a).approach || CONSPIRATOR_DATA.first[npcHash32(arcsSeed(a, 'primeira')) % CONSPIRATOR_DATA.first.length]);
    } else if (next === 'S3-a') {
      if (regionOfPlace(here) !== 'Grande Linha') return null;
      line = arcsOfferContract(a, tx);
    } else if (next === 'S3-b') {
      const w = arcsMakeWitness(a, tx);
      line = w ? arcText(WITNESS_ENTRANCES[a.contract && a.contract.status] || WITNESS_ENTRANCES.outro, { nome: w.name }) : null;
    } else if (next === 'S4-a') {
      arcsPromote(a, tx);
      line = 'No mural do porto, um aviso novo do Governo: ' + a.conspirator.name + ' subiu de posto. ' + arcsPath(a).promote;
    } else if (next === 'S4-b') {
      arcsPickStage(a);
      arcsStageNews(a);
      line = 'Em toda mesa de taverna o assunto é o mesmo: ' + a.stage.name + ', a parada de quem quer passar para o outro mar.';
    }
    if (line) arcsPlant(a, next, tx);
    return line;
  }

  /** O arco 5 precisa de conspirador, tipo e provas: o que não foi plantado nasce agora. */
  function arcsFillForClimax(a, isl, tx) {
    if (!a.conspirator) { arcsMakeConspirator(a, tx); arcsPlant(a, 'S2-a', tx); }
    if (!a.seeds['S4-a']) { arcsPromote(a, tx); arcsPlant(a, 'S4-a', tx); }
    arcsPickStage(a, isl);
    if (!a.seeds['S4-b']) arcsPlant(a, 'S4-b', tx);
    if (!a.witness && arcsMakeWitness(a, tx)) arcsPlant(a, 'S3-b', tx);
    while (arcsConvergeOne(a, tx, true)) { /* os bandos jovens que faltam chegam juntos */ }
  }

  // ---- Arco 5: a culpa (C1 a C8) ----

  function arcsSetPhase(a, phase) { a.phase = phase; a.phaseDay = livingDay(); a.phaseScene = arcsScene(); }

  /** Passo do arco 5 pelo lugar e pelo dia (na cena e no passo diário). */
  function arcs5Step(a, isl, day, tx) {
    const arc = a.arcs.arc5;
    if (arc.status === 'concluido') return;
    if (!a.phase) {
      // Espera gente a bordo e uma ilha onde o mundo inteiro leia o jornal depois.
      if (!isl || !arcsStageKind(a, isl, day) || !arcsCrewReady()) return;
      arcsFillForClimax(a, isl, tx);
      arc.status = 'ativo';
      a.signsShown = 0;
      a.prep = [];
      arcsSetPhase(a, 'chegada');
      return;
    }
    if (a.phase === 'longe') { arcsFarStep(a, isl, day, tx); return; }
    const left = Boolean(isl && a.stage && isl.code !== arcsPlace(a).code);
    if (a.phase === 'chegada' || a.phase === 'escalada') {
      if (left) { arcsLeaveEarly(a, day); arcsFarStep(a, isl, day, tx); return; }
      const slow = day - a.phaseDay >= ARC_TUNING.escalationMaxDays;
      if (slow || (a.phase === 'escalada' && a.signsShown >= ARC_TUNING.escalationScenes && arcsScene() > a.phaseScene)) arcsCatastrophe(a, tx);
      return;
    }
    // Saiu do palco por um caminho que não foi a viagem: a fuga aconteceu do mesmo jeito.
    if ((a.phase === 'crise' || a.phase === 'fuga') && left) { arcsLeaveStage(a, isl.code, tx); return; }
    if (a.phase === 'eco' && day - a.phaseDay >= ARC_TUNING.echoAfterDays) arcsEcho(a, tx);
  }

  /** O bando foi embora antes: a tragédia não vai atrás dele. Acontece onde ia acontecer, sem ele. */
  function arcsLeaveEarly(a, day) {
    arcsLog(a, day, 'O bando deixou ' + a.stage.name + ' antes de qualquer coisa acontecer.');
    arcsGoFar(a, day);
  }

  /** A tragédia que o bando não viu: ela acontece no dia dela, e o cerco espera o próximo porto com jornal. */
  function arcsFarStep(a, isl, day, tx) {
    if (!a.milestones.C1) {
      if (isl && isl.code === a.stage.code && day < a.farDay) { a.far = false; a.farDay = null; arcsSetPhase(a, 'escalada'); return; }
      if (day >= a.farDay) arcsCatastrophe(a, tx);
      return;
    }
    if (day > a.phaseDay && arcsHasPress(isl) && !clashesWithStrawHat(isl.code, day, livingSeed())) arcsSiege(a, isl, tx);
  }

  const ARC_SIEGE_OBJECTIVE = 'Sair vivo de um porto que acredita no jornal.';
  /** O jornal e a farda chegam juntos ao porto onde o bando está. */
  function arcsSiege(a, isl, tx) {
    const c = a.conspirator;
    a.siege = { code: isl.code, name: isl.name, region: regionOfPlace(isl) };
    const npc = findKnownNpc(c.npcId);
    if (npc && !npcIsDead(c.npcId)) { npc.island = isl.name; npc.islandCode = isl.code; }
    arcsSetPhase(a, 'crise');
    if (state.meta) state.meta.objective = ARC_SIEGE_OBJECTIVE;
    const text = 'O barco do correio chega antes da hora, e o porto lê em voz alta o que houve em ' + a.stage.name + ', longe daqui: "' + arcText(arcsType(a).event, arcsFields(a)) + '" A primeira página diz que foi o bando.';
    arcsJournal(livingDay(), text);
    a.notes.push(text, 'Atrás do correio vem um navio branco. ' + c.name + ' desce com um papel na mão, e o porto abre espaço em volta do bando.');
  }

  /** O lugar não serve hoje (o marco do Chapéu de Palha, gente de menos): a catástrofe espera. */
  function arcsPostpone(a) {
    a.arcs.arc5.status = 'esperando';
    a.phase = null;
    a.signsShown = 0;
    a.prep = [];
    arcsLog(a, livingDay(), a.stage.name + ' segue em paz por mais uns dias.');
  }

  /** O que a cena mostra no arco 5: gente em paz, um sinal por cena, ou a espera por tripulantes. */
  function arcs5Scene(a, sceneNumber, tx) {
    const t = arcsType(a);
    if (!a.phase) {
      if (a.arcs.arc5.status !== 'esperando' || !arcsHere() || arcsCrewReady() || candidatesHere().length) return;
      // Ninguém pede vaga à toa: precisa haver cartaz na parede e um feito que ainda não era conhecido.
      const L = ensureLiving();
      const cp = captainPoster(L);
      if (!cp || cp.estado !== 'ativo' || L.publicFeats <= (Number(a.inviteFeats) || 0)) return;
      const P = window.UVP_PROCEDURAL_ENGINE;
      let g = P.generateCrewCandidate({ classId: 'combatente', free: true, salt: 'arcos-' + sceneNumber });
      if (!g || !g.ok) g = P.generateCrewCandidate({ free: true, salt: 'arcos-b-' + sceneNumber });
      if (!g || !g.ok || !g.candidate) return;
      a.inviteFeats = L.publicFeats;
      a.notes.push(g.candidate.name + ' leu o cartaz do capitão no mural e pergunta, sem rodeio, se ainda cabe gente no navio.');
      return;
    }
    if (a.phase === 'chegada') {
      if (!a.peaceShown || a.peaceShown !== a.stage.code) {
        a.peaceShown = a.stage.code;
        const P = window.UVP_PROCEDURAL_ENGINE;
        [1, 2].forEach(n => P.generateLocalNpc({ forceKind: 'civil', salt: 'arcos-palco-' + n, allowAtSea: true }));
        const npc = findKnownNpc(a.conspirator.npcId);
        if (npc) { npc.island = a.stage.name; npc.islandCode = a.stage.code; }
        a.notes.push(arcText(t.peace, arcsFields(a)), 'No meio da festa, ' + a.conspirator.name + ' ' + arcsPath(a).greet + '.');
        a.phaseScene = sceneNumber;
        return;
      }
      arcsSetPhase(a, 'escalada');
    }
    if (a.phase === 'escalada' && a.signsShown < t.signs.length) {
      a.notes.push(arcText(t.signs[a.signsShown], arcsFields(a)));
      a.signsShown += 1;
      a.phaseScene = sceneNumber;
    }
  }

  function arcsPrepare(prepId) {
    return arcsAct('preparo', (a) => {
      if (a.phase !== 'chegada' && a.phase !== 'escalada') return 'Não há o que preparar aqui.';
      if (!arcsHere()) return 'O navio está no mar.';
      if (!ARC_PREP_ACTIONS.some(p => p.id === prepId)) return 'Preparo desconhecido.';
      return a.prep.includes(prepId) ? 'Isso o bando já fez.' : (a.prep.length >= ARC_TUNING.maxPrep ? 'Não dá tempo de mais nada.' : null);
    }, (a) => {
      a.prep.push(prepId);
      return { ok: true, prose: ARC_PREP_ACTIONS.find(p => p.id === prepId).prose, note: 'Preparo feito (' + a.prep.length + ' de ' + ARC_TUNING.maxPrep + ').' };
    });
  }

  /** C1, C2 e C8: acontece (com o bando lá ou longe), o jornal culpa o bando, e a verdade fica guardada como mistério. */
  function arcsCatastrophe(a, tx) {
    const day = livingDay();
    if (a.far && !arcsCrewReady()) { a.farDay = day + 1; return; }
    if (!a.far && (!arcsCrewReady() || clashesWithStrawHat(a.stage.code, day, livingSeed()))) { arcsPostpone(a); return; }
    const t = arcsType(a);
    const f = arcsFields(a);
    const c = a.conspirator;
    const st = a.stage;
    const T = ARC_TUNING;
    if (a.contract && a.contract.status === 'aceito') arcsAddFact(a, 'sumico', 'O bando não entregou o serviço prometido em ' + a.contract.toName + '.', a.contract.toName, { id: 'FATO-SUMICO' });
    a.pathId = arcsPath(a).id;
    a.holds = 0;
    a.hidden = 0;
    a.proofs = forgeEvidence(a.facts, a.seedKey, T.EVIDENCE_COUNT);
    a.victims = T.victims[0] + Math.floor(arcsRoll(a, 'vitimas') * (T.victims[1] - T.victims[0] + 1));
    a.saved = Math.round(a.victims * Math.min(0.9, a.prep.length * T.savedPctPerPrep));
    a.lost = a.victims - a.saved;
    a.rootCauseId = arcsCause('CATASTROPHE', t.label + ' em ' + st.name, [st.code, c.npcId].concat(a.proofs.map(p => p.factId)));
    arcsMark(a, 'C1', arcText(t.event, f), tx, a.rootCauseId);
    a.catastropheEntryId = arcsCodex({ kind: 'EVT', name: 'A tragédia de ' + st.name, sea: st.region, summary: arcText(t.event, f), links: t.links.concat('ARC-005') }, 'confirmed');
    applyEventShock(st.code, 'ataque', 8, t.label);
    if (tx) tx.queueEvent('CATASTROPHE_TRIGGERED', { type: t.id, code: st.code, region: st.region, day, saved: a.saved, lost: a.lost }, { sourceEngine: 'UVP_ARCS' });
    // Gente conhecida da ilha: quem o bando avisou escapa e lembra; sem aviso, alguém adulto não volta.
    const locals = knownNpcs().filter(n => npcLives(n) && n.islandCode === st.code && n.kind === 'civil' && !(state.crew || []).some(m => m.id === n.id))
      .sort((x, y) => npcHash32(arcsSeed(a, 'gente|' + x.id)) - npcHash32(arcsSeed(a, 'gente|' + y.id)));
    const fallen = a.prep.length < 2 ? locals.find(n => Number(n.age) >= 18 && !(a.witness && a.witness.npcId === n.id)) : null;
    if (fallen) window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: fallen.id, killerId: c.npcId, causeText: 'A tragédia de ' + st.name, worldDay: day });
    a.fallenId = fallen ? fallen.id : null;
    if (a.prep.length) locals.filter(n => n !== fallen).slice(0, 3).forEach(n => { a.savedIds.push(n.id); adjustNpcRelation(n.id, 2, 'O bando avisou antes da tragédia de ' + st.name + '.'); });

    // C2: a manchete já estava pronta. As provas são fatos reais, lidos ao contrário.
    const news = publishNews({ tipo: 'catastrofe-culpa', code: st.code, fonte: 'Governo Mundial', headline: arcText(t.official, f), subtitulo: a.proofs.length ? a.proofs[0].proof : 'O Governo diz que tem provas.', fields: playerNewsFields(st.region, st.name), rank: 'SS', fama: 4, aboutPlayer: true, envolvidos: ['crew:capitao', c.npcId], verdade: 'A versão oficial sobre ' + st.name + ' tem buracos.' });
    // A notícia do lugar em si é do mundo, não do bando.
    publishNews({ tipo: 'clima-desastre', code: st.code, fonte: 'Folha do porto', headline: st.name + ' amanhece em ruínas', subtitulo: 'Barcos vizinhos levam água e pano: ' + t.debris + '.', severity: 8, fama: 3, verdade: t.label + ' em ' + st.name + '.' });
    a.culpaNewsId = news ? news.id : null;
    const blame = arcsMark(a, 'C2', 'O Governo diz que foi o bando.', tx, a.rootCauseId);
    a.proofs.forEach(p => { arcsCause('FORGED_EVIDENCE', p.proof, [p.factId, st.code], p.causeId || blame); });
    if (a.proofs.length) arcsCodex({ kind: 'PROP', name: 'Inquérito oficial de ' + st.name, sea: st.region, summary: a.proofs.map(p => p.proof).join(' '), links: [a.catastropheEntryId], authorTruth: 'Na verdade: ' + a.proofs.map(p => p.truth).join(' ') });

    // C8: a pergunta certa fica aberta para quem quiser provar.
    const m = window.UVP_MYSTERY_ENGINE.openMystery({ question: arcText(t.mystery, f), publicKnowledge: 'O Governo diz que foi o bando. Quem estava lá não tem tanta certeza.', authorTruth: c.name + ' ' + t.truth + ', para ' + CONSPIRATOR_DATA.motives.find(x => x.id === c.motiveId).text + '.', links: [a.catastropheEntryId, c.entryId], sea: st.region });
    a.mysteryId = m.mysId;
    arcsMark(a, 'C8', 'Alguém sabe quem fez isso.', tx, a.rootCauseId);
    if (a.far) {
      // Longe do bando: a ilha cai de uma vez, e a notícia ainda vai achar o navio.
      if (t.destroysIsland) arcsIslandFalls(a);
      arcsSetPhase(a, 'longe');
      return;
    }
    arcsSetPhase(a, 'crise');
    if (state.meta) state.meta.objective = arcDef('arc5').objective;
    arcsJournal(day, arcText(t.event, f));
    a.notes.push(arcText(t.event, f), 'Antes de a poeira baixar, ' + c.name + ' já aponta para o navio do bando. As pranchas do Governo sobem, e muita gente fica no cais.');
  }

  /** O texto do ato: longe do palco, algumas saídas são outras. */
  function arcsActText(a, act) { return a.siege ? Object.assign({}, act, ARC_FAR_ACTS[act.id] || {}) : act; }

  /** Saídas do clímax que valem agora. */
  function arcsActsNow(a) {
    const f = arcsFields(a);
    return climaxActsFor(a.typeId).filter(x => x.id !== 'enfrentar' || !npcIsDead(a.conspirator.npcId)).map(x => ({ id: x.id, label: arcText(arcsActText(a, x).label, f) }));
  }

  /** C3: o que o capitão escolheu. Qualquer saída é um ato contra o Governo; muda qual. */
  function arcsDoAct(a, actId, tx) {
    const act = arcsActText(a, ARC_CLIMAX_ACTS.find(x => x.id === actId));
    const f = arcsFields(a);
    const st = arcsPlace(a);
    a.act = act.id;
    if (act.custody) a.custody = true;
    const deed = recordDeedBody({ kind: 'ato-contra-governo', code: st.code, region: st.region, island: st.name, rank: 'S', key: 'arco5', verdade: 'O capitão ' + captainDisplayName() + ' ' + arcText(act.deed, f) + '.' }, tx);
    const cause = arcsMark(a, 'C3', 'O capitão ' + arcText(act.deed, f) + '.', tx, a.rootCauseId);
    deed.deed.causeId = cause;
    arcsJournal(livingDay(), arcText(act.prose, f));
    arcsSetPhase(a, 'fuga');
    const r = rankPublicDeeds(arcsNameable(), a.feats);
    a.trio = { first: r.first ? r.first.id : null, second: r.second ? r.second.id : null };
    a.pendingThird = r.tied.length ? r.tied.map(m => m.id) : null;
    if (!a.pendingThird) arcsDeclare(a, tx);
    return arcText(act.prose, f);
  }

  /** Quem do bando pode ter o nome no cartaz: gente viva, solta ou presa. Preso também é procurado por outro crime. */
  function arcsNameable() {
    return (state.crew || []).filter(m => m && m.alive !== false && !npcIsDead(m.id))
      .map(m => ({ id: m.id, classId: (memberClass(m) || {}).classId, rightHand: m.title === 'Braço direito' }));
  }

  /**
   * Os dois tripulantes do cartaz, na hora de imprimir. Quem morreu entre o ato e o jornal dá a vaga ao próximo pelos
   * feitos; se não sobrou ninguém, o Governo imprime o nome de quem morreu.
   */
  function arcsNamedPair(a) {
    const alive = arcsNameable();
    const kept = [a.trio.first, a.trio.second].filter(id => alive.some(m => m.id === id));
    const r = rankPublicDeeds(alive.filter(m => !kept.includes(m.id)), a.feats);
    const dead = ensureLiving().fallen.map(x => ({ id: x.id, name: x.name, role: x.role, dead: true }));
    return kept.concat([r.first, r.second].filter(Boolean).map(m => m.id)).map(id => state.crew.find(m => m.id === id)).concat(dead).slice(0, 2);
  }

  /**
   * Não responder: a crise espera, e o capitão cuida dos seus. Se ele continua calado quando a ordem de
   * rendição chega, ficar de pé já é o ato. Ninguém escolhe por ele: ação livre não conta aqui.
   */
  function arcsHoldStill() {
    return arcsAct('não responder', (a) => (a.phase === 'crise' ? null : 'Ninguém está cobrando resposta agora.'), (a, tx) => {
      a.holds = (Number(a.holds) || 0) + 1;
      if (a.holds < ARC_TUNING.holdsToAct) return { ok: true, acted: false, prose: 'O capitão vira as costas para o oficial e vai ver quem do bando está machucado. O oficial manda chamar mais gente.', note: 'O bando não respondeu ao Governo.' };
      const prose = arcsDoAct(a, 'silencio', tx);
      return { ok: true, acted: true, prose: prose + (a.pendingThird ? '' : ' ' + arcsDeclaredLine(a)), note: 'Ato contra o Governo Mundial: desobedeceu à ordem de rendição.' };
    });
  }

  function arcsClimax(actId) {
    return arcsAct('o ato', (a) => {
      if (a.phase !== 'crise') return 'Não é a hora disso.';
      return arcsActsNow(a).some(x => x.id === actId) ? null : 'Essa saída não existe aqui.';
    }, (a, tx) => {
      let fight = null;
      if (actId === 'enfrentar') {
        fight = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: a.conspirator.npcId, techniqueId: 'TEC-001', lethal: false, witnessed: true });
        if (!fight || !fight.ok) return { ok: false, msg: (fight && fight.msg) || 'O capitão não alcança ' + a.conspirator.name + '.' };
      }
      const prose = arcsDoAct(a, actId, tx);
      return { ok: true, prose: prose + (a.pendingThird ? ' No cais, os fotógrafos do Governo ainda não sabem quem pôr no terceiro cartaz.' : ' ' + arcsDeclaredLine(a)), note: fight ? 'Choque com ' + a.conspirator.name + ': fadiga ' + fight.result.playerFatigueAfter + '%.' : 'Ato contra o Governo Mundial.', nickname: a.nickname };
    });
  }
  function arcsDeclaredLine(a) { return a.nickname ? 'Os cartazes saem na mesma noite: o Governo agora chama o capitão de ' + a.nickname + '.' : ''; }

  /** Empate nos feitos: o capitão diz quem estava ao lado dele na foto. */
  function arcsChooseThird(memberId) {
    return arcsAct('terceiro nome', (a) => (!a.pendingThird ? 'O terceiro nome já está decidido.' : (a.pendingThird.includes(memberId) ? null : 'Essa pessoa não está na disputa.')), (a, tx) => {
      a.trio.second = memberId;
      a.pendingThird = null;
      arcsDeclare(a, tx);
      const m = (state.crew || []).find(x => x.id === memberId);
      return { ok: true, prose: m.name + ' dá um passo à frente bem na hora do clarão da foto. ' + arcsDeclaredLine(a), note: 'Terceiro Supernova: ' + m.name + '.' };
    });
  }

  function arcsPosterValue(alvo) {
    const p = posterList(ensureLiving()).find(x => x.alvo === alvo);
    return p ? p.valor : 0;
  }
  function arcsWritePoster(alvo, name, valor, rank, crime, tx) {
    const L = ensureLiving();
    const a = arcsState();
    const day = livingDay();
    let p = posterList(L).find(x => x.alvo === alvo);
    if (!p) p = issuePoster(alvo, name, valor, rank, arcsPlace(a).region, day, tx);
    else if (valor > p.valor) {
      p.valorAntigo = p.valor;
      p.valor = valor;
      p.diaAtualizado = day;
      if (tx) tx.queueEvent('BOUNTY_ISSUED', { posterId: p.id, alvo, valor, valorAntigo: p.valorAntigo, day }, { sourceEngine: 'UVP_LIVING_WORLD' });
    }
    // Cartaz com foto nova do próprio Governo: o erro antigo some.
    p.erro = null;
    p.nomeImpresso = name;
    p.bando = posterCrewName();
    p.crime = crime;
    return p;
  }

  /** C4, C5 e C6: três cartazes acima do limiar, a Pior Geração e a caçada. */
  function arcsDeclare(a, tx) {
    const L = ensureLiving();
    const day = livingDay();
    const st = arcsPlace(a);
    const path = arcsPath(a);
    const crime = arcText(arcsType(a).crime, arcsFields(a));
    const crew = state.crew || [];
    const byId = (id) => crew.find(m => m && m.id === id) || null;
    const entry = (m) => ({ id: m.id, bounty: arcsPosterValue('crew:' + m.id), rank: arcsMemberRank(m), feats: a.feats[m.id] || 0 });
    const pair = arcsNamedPair(a);
    // Só um save de antes desta regra chega aqui com menos de dois tripulantes.
    a.trio = { first: pair[0] ? pair[0].id : null, second: pair[1] ? pair[1].id : null };
    const others = arcsFreeCrew().filter(m => !pair.includes(m));
    const capRank = actorRankFromScores(getActorAxes('PLAYER').scores);
    const b = supernovaBounties({ captain: { id: 'PLAYER', bounty: arcsPosterValue('crew:capitao'), rank: capRank, feats: a.feats.PLAYER || 0 }, crew: pair.map(entry), others: others.map(entry) });
    const cc = state.captainCanon || {};
    const ps = ensurePowerSheet();
    a.nickname = climaxNickname(a.act, cc.classId, ps ? ps.affinityId : null);
    a.supernovas = [{ alvo: 'crew:capitao', id: 'PLAYER', name: captainDisplayName(), role: 'Capitão', age: Number(cc.age) || 20 }]
      .concat(pair.map(m => ({ alvo: 'crew:' + m.id, id: m.id, name: m.name, role: m.dead ? m.role : m.title === 'Braço direito' ? m.title : crewClassText(m), age: Number(m.age) || 20 })));
    const cp = arcsWritePoster('crew:capitao', captainDisplayName(), b.captain, capRank, crime, tx);
    cp.alcunha = a.nickname;
    b.crew.forEach((valor, i) => {
      const p = arcsWritePoster('crew:' + pair[i].id, pair[i].name, valor, arcsMemberRank(pair[i]), crime, tx);
      if (pair[i].dead) p.estado = 'morto';
    });
    b.others.forEach(o => arcsWritePoster('crew:' + o.id, byId(o.id).name, o.bounty, arcsMemberRank(byId(o.id)), 'Navega com o bando procurado por ' + a.stage.name + '.', tx));
    const c4 = arcsMark(a, 'C4', 'O capitão agora é ' + a.nickname + '.', tx, a.milestones.C3.causeId);
    publishNews({ tipo: 'alcunha-nova', code: st.code, aboutPlayer: true, rank: 'S', cartazes: a.supernovas.map(s => (posterList(L).find(p => p.alvo === s.alvo) || {}).id).filter(Boolean), envolvidos: a.supernovas.map(s => s.alvo), headline: 'Governo dá nome ao culpado: ' + a.nickname, valor: cp.valor, fields: playerNewsFields(st.region, st.name), verdade: a.milestones.C3.text });

    cc.isSupernova = true;
    arcsSyncPlayerCrew(a);
    arcsMark(a, 'C5', 'O jornal põe o bando na lista dos novatos que assustam o mundo.', tx, c4);
    if (tx) tx.queueEvent('SUPERNOVA_DECLARED', { crewId: 'sn-player', members: a.supernovas.map(s => s.id), nickname: a.nickname, day }, { sourceEngine: 'UVP_ARCS' });

    const tier = pro50BountyResponseTier(playerTotalBounty());
    HUNTING_FACTIONS.forEach(fac => L.hunts.push({ id: 'cacada-arco5-' + fac, fac, target: 'crew:PLAYER', region: st.region, fromDay: day, untilDay: day + ARC_TUNING.huntDays - 1, tier }));
    L.blockades.push({ id: 'bloqueio-arco5', fac: 'fac-mar', region: st.region, fromDay: day, untilDay: day + ARC_TUNING.blockadeDays - 1 });
    adjustFactionHeat('fac-mar', 2, 'caça ao bando de ' + a.stage.name);
    addRegionHeat('fac-mar', st.region, 2);
    Object.keys(path.rep).forEach(fac => changePlayerRep(fac, path.rep[fac], 'os cartazes de ' + a.stage.name));
    arcsMark(a, 'C6', path.reaction, tx, c4);
  }

  /** O bando do capitão na lista da Pior Geração; os cartazes são os donos do valor. */
  function arcsSyncPlayerCrew(a) {
    if (!a.supernovas) return;
    if (!Array.isArray(state.supernovaCrews)) state.supernovaCrews = [];
    let rec = state.supernovaCrews.find(c => c && c.player);
    if (!rec) {
      rec = { id: 'sn-player', player: true, ship: (state.meta && state.meta.shipName) || 'Navio do bando', motto: arcsPath(a).motto, background: 'Entrou na Pior Geração depois da tragédia de ' + a.stage.name + '.', progressPct: 60, evolutionStage: 'Procurados pelo Governo', historyLog: [{ day: livingDay(), text: 'O Governo publicou os três cartazes.' }] };
      state.supernovaCrews.push(rec);
    }
    const isl = islandByCode(state.islandCode);
    const ps = ensurePowerSheet();
    rec.name = posterCrewName();
    rec.sea = isl ? isl.sea : 'Grande Linha';
    rec.region = isl ? regionOfPlace(isl) : 'Grande Linha';
    rec.hasFruit = Boolean(ps && ps.fruit);
    rec.supernovas = a.supernovas.map(s => ({ name: s.name, age: s.age, role: s.role, bounty: arcsPosterValue(s.alvo), style: s.id === 'PLAYER' ? a.nickname : s.role, hasFruit: s.id === 'PLAYER' && rec.hasFruit, memberId: s.id }));
  }

  // ---- A fuga (C7) e o eco ----

  /** Neste momento o bando sai mesmo com o porto fechado pelo tempo (paga no casco). */
  function arcsRunsStorm() {
    const a = arcsState();
    return Boolean(a && a.stage && (a.phase === 'crise' || a.phase === 'fuga') && arcsPlace(a).code === state.islandCode);
  }

  /** Gancho da partida: sair do cerco é a fuga; sair antes deixa a tragédia acontecer sem o bando. */
  function arcsOnDepart(toCode, tx) {
    const a = arcsState();
    if (!a || !a.stage || arcsPlace(a).code !== state.islandCode) return;
    if (a.phase === 'chegada' || a.phase === 'escalada') arcsLeaveEarly(a, livingDay());
    else if (a.phase === 'crise' || a.phase === 'fuga') arcsLeaveStage(a, toCode, tx);
  }

  function arcsLeaveStage(a, toCode, tx) {
    // Quem zarpa sem escolher escolheu: o navio atravessa o bloqueio.
    if (a.phase === 'crise') arcsDoAct(a, 'furar-cerco', tx);
    if (a.pendingThird) {
      a.trio.second = a.pendingThird[npcHash32(arcsSeed(a, 'terceiro')) % a.pendingThird.length];
      a.pendingThird = null;
      arcsDeclare(a, tx);
    }
    const T = ARC_TUNING.escape;
    const rival = state.rivalCrew && state.rivalCrew.met && !(a.usedConspirators || []).includes(state.rivalCrew.captainNpcId) ? state.rivalCrew : null;
    const rel = rival && T.hullWear[rival.estado] !== undefined ? rival.estado : 'rival';
    const storm = weatherIn(arcsPlace(a).region).closesPort;
    // Quem se escondeu espera o cerco afrouxar, mas alguém acaba vendo: casco melhor, captura mais provável.
    const hid = Number(a.hidden) || 0;
    // Gente de uma cultura amiga abre a barra do porto e segura a corrente do bloqueio.
    const stageCulture = cultureIndexOf(islandByCode(arcsPlace(a).code));
    const friends = stageCulture >= 0 && cultureBond(stageCulture) >= CULTURE_TUNING.friendAt;
    const wear = Math.max(0, T.hullWear[rel] - hid * ARC_TUNING.hide.hullSaved - (friends ? CULTURE_TUNING.arcHullSaved : 0)) + (storm ? T.stormExtraWear : 0);
    window.UVP_CRAFT_ENGINE.applyWear('hull', wear);
    const free = arcsFreeCrew();
    const rnd = npcRng(arcsSeed(a, 'fuga'));
    const hurt = pickOne([{ name: 'Capitão' }].concat(free), rnd);
    addInjury(hurt.name, 'Queimadura da fuga', { days: T.injuryDays[0] + Math.floor(rnd() * (T.injuryDays[1] - T.injuryDays[0] + 1)), part: 'braço', severity: 'moderada', cause: 'ARC5_ESCAPE' });
    const pool = free.filter(m => !a.supernovas.some(s => s.id === m.id));
    const jailed = Boolean(a.captured && a.captured.status === 'preso');
    let taken = null;
    if (!jailed && free.length + 1 >= T.captureMinCrew && pool.length && rnd() * 100 < T.capturePct[rel] + hid * ARC_TUNING.hide.capturePct) taken = arcsCapture(a, pickOne(pool, rnd), tx);
    a.escape = { day: livingDay(), toCode: toCode || null, relation: rel, wear, hurt: hurt.name, storm: Boolean(storm), taken: taken ? taken.id : null };
    const helped = rival && rel === 'aliada' ? rival.name + ' abriu caminho com fogo de cobertura. ' : rival && rel === 'inimiga' ? rival.name + ' mostrou à Marinha por onde o bando ia passar. ' : '';
    const name = hurt.name === 'Capitão' ? captainDisplayName() : hurt.name;
    const text = helped + (friends ? 'A gente do lugar baixou a corrente do porto para o bando passar. ' : '') + (hid ? 'O bando saiu do esconderijo no escuro. ' : '') + 'O casco abriu, e ' + name + ' saiu com o braço queimado.' + (taken ? ' ' + taken.name + ' ficou para trás, na mão da Marinha.' : '');
    arcsMark(a, 'C7', text, tx, a.milestones.C6.causeId);
    arcsJournal(livingDay(), text);
    a.notes.push(text);
    // A ilha que cai termina de cair com o bando já longe: ninguém volta, e quem viveu vai para outro porto.
    const type = arcsType(a);
    if (type && type.destroysIsland && !a.far) {
      arcsIslandFalls(a);
      a.notes.push('Na popa, o resto de ' + a.stage.name + ' desce para o mar sem pressa, telhado por telhado.');
    }
    arcsSetPhase(a, 'eco');
  }

  function arcsIslandFalls(a) {
    const fall = window.UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: placeKey(atlasIsland(a.stage.code)), causeText: arcsType(a).label, worldDay: livingDay(), headline: false });
    if (!fall.ok) throw new Error(fall.error || 'A ilha não caiu.');
  }

  /** Esperar o cerco afrouxar dentro da ilha, em vez de sair já (C7). */
  function arcsHide() {
    return arcsAct('esconder', (a) => {
      if (a.phase !== 'fuga') return 'Não há de que se esconder agora.';
      if (a.pendingThird) return 'O fotógrafo do Governo ainda está no cais.';
      return (Number(a.hidden) || 0) >= ARC_TUNING.hide.max ? 'Já revistaram todas as casas; não há mais onde ficar.' : null;
    }, (a) => {
      a.hidden = (Number(a.hidden) || 0) + 1;
      return { ok: true, prose: ['Uma velha abre o porão e não pergunta nada. Lá em cima, botas passam a noite inteira.', 'O bando troca de telhado antes do sol. Um dos navios do bloqueio desiste e vai procurar em outra baía.', 'A comida acaba, e um cachorro late na hora errada. Mais uma noite aqui e alguém entrega o bando.'][a.hidden - 1], note: 'Escondidos: ' + a.hidden + ' de ' + ARC_TUNING.hide.max + '. O bloqueio afrouxa, e o risco de captura sobe.' };
    });
  }

  /** Alguém fica preso: continua no bando e guarda a função até o resgate. Devolve quem foi, ou null. */
  function arcsCapture(a, m, tx, salt) {
    const seed = arcsSeed(a, salt || 'prisao');
    const at = salt ? { code: state.islandCode || null, region: weatherHere().region } : arcsPlace(a);
    const from = islandPosition(at.code);
    const inRegion = (r) => islandsOfRegion(r).filter(i => !i.rumorOnly && (!a.stage || i.code !== a.stage.code) && i.code !== at.code && controllerOf(i.code).fac === 'fac-mar');
    let pool = inRegion(at.region);
    if (!pool.length) pool = inRegion('Grande Linha');
    if (!pool.length) return null;
    const near = pool.slice().sort((x, y) => Math.abs(islandPosition(x.code) - from) - Math.abs(islandPosition(y.code) - from)).slice(0, 5);
    const jail = near[npcHash32(seed) % near.length];
    const day = livingDay();
    m.captured = true;
    m.statusBeforeCapture = m.status || '';
    m.status = 'Preso pela Marinha';
    a.captured = { memberId: m.id, name: m.name, code: jail.code, place: jail.name, day, status: 'preso', tries: 0 };
    if (posterList(ensureLiving()).some(p => p.alvo === 'crew:' + m.id)) setPosterState('crew:' + m.id, 'capturado');
    arcsCause('CREW_CAPTURED', m.name + ' foi preso e levado para ' + jail.name, [String(m.id), jail.code], a.rootCauseId);
    if (tx) tx.queueEvent('CREW_MEMBER_CAPTURED', { memberId: m.id, name: m.name, code: jail.code, day }, { sourceEngine: 'UVP_ARCS' });
    return { id: m.id, name: m.name, place: jail.name };
  }

  /**
   * Marinha ou caçador venceu a luta e leva um tripulante livre. Só com os arcos abertos (é por eles que o
   * resgate aparece), fora da catástrofe, um preso por vez e sem deixar o capitão sozinho.
   */
  function arcsCaptureInDefeat(roll, salt, tx) {
    const free = arcsFreeCrew();
    if (!arcsCanCapture() || free.length < COMBAT_FLOW.defeat.minFreeCrew) return null;
    return arcsCapture(arcsState(), free[Math.floor(roll * free.length)], tx, salt);
  }

  /** Dá para alguém do bando ser preso agora e ter resgate depois? */
  function arcsCanCapture() {
    const a = arcsState();
    return Boolean(a && a.current && !a.phase && !(a.captured && a.captured.status === 'preso'));
  }

  function arcsEscape(toCode) {
    const a = arcsEnsure();
    if (!a || a.phase !== 'fuga') return { ok: false, msg: 'Não há de que fugir agora.' };
    const r = startVoyage(state.islandCode, toCode, false);
    if (!r || !r.ok) return r || { ok: false, msg: 'O navio não saiu.' };
    return { ok: true, voyage: r.voyage, prose: 'O bando corta as amarras a facão. A proa aponta para ' + r.voyage.toName + ', com o céu vermelho na popa.', note: 'Fuga: casco -' + a.escape.wear + ', ferimento em ' + a.escape.hurt + '.' + (a.captured && a.captured.memberId === a.escape.taken ? ' ' + a.captured.name + ' preso em ' + a.captured.place + '.' : '') };
  }

  /** Dias depois: o jornal conta os cartazes, e alguém distribui um papel com outra versão. */
  function arcsEcho(a, tx) {
    const st = a.stage;
    const base = { code: st.code, aboutPlayer: true, fields: playerNewsFields(st.region, st.name), envolvidos: ['crew:capitao'] };
    publishNews(Object.assign({}, base, { tipo: 'catastrofe-eco', rank: 'S', verdade: 'O bando entrou na Pior Geração.' }));
    publishNews(Object.assign({}, base, { tipo: 'catastrofe-panfleto', rank: 'B', verdade: 'Alguém em ' + st.name + ' não acredita no Governo.' }));
    arcsSetPhase(a, null);
    arcsComplete(a, 'arc5', tx);
    if (state.meta) state.meta.objective = 'Viver com o nome que o Governo deu, ou provar que ele mente.';
  }

  /** Tirar o preso da cela: só na ilha da prisão. Falhar custa ferimento e calor; dá para tentar de novo. */
  function arcsRescue() {
    return arcsAct('resgate', (a) => {
      const here = arcsHere();
      if (!a.captured || a.captured.status !== 'preso') return 'Ninguém do bando está preso.';
      return here && here.code === a.captured.code ? null : a.captured.name + ' está em ' + a.captured.place + '.';
    }, (a, tx) => {
      const T = ARC_TUNING.rescuePct;
      const k = a.captured;
      const m = (state.crew || []).find(x => x && x.id === k.memberId);
      if (!m || npcIsDead(k.memberId)) { k.status = 'perdido'; return { ok: true, success: false, prose: 'A cela está vazia, e ninguém no posto levanta os olhos.', note: k.name + ' não está mais na prisão.' }; }
      const pct = clamp(T.base + T.perMember * arcsFreeCrew().length, T.min, T.max);
      k.tries += 1;
      if (arcsRoll(a, 'resgate|' + k.tries + '|' + arcsScene()) * 100 >= pct) {
        addInjury('Capitão', 'Coronhada no resgate', { days: 2, part: 'cabeça', severity: 'leve', cause: 'ARC_RESCUE' });
        addRegionHeat('fac-mar', regionOfPlace(arcsHere()), 1);
        return { ok: true, success: false, prose: 'O alarme toca cedo demais, e o bando recua sem ' + k.name + '. Da grade, uma mão faz sinal: ainda não.', note: 'Resgate falhou (chance ' + pct + '%).' };
      }
      delete m.captured;
      m.status = m.statusBeforeCapture || 'ativo';
      delete m.statusBeforeCapture;
      k.status = 'livre';
      if (posterList(ensureLiving()).some(p => p.alvo === 'crew:' + m.id)) setPosterState('crew:' + m.id, 'ativo');
      recordDeedBody({ kind: 'resgate-preso', oficial: 'a guarda do posto', rank: 'B', key: String(m.id) }, tx);
      if (tx) tx.queueEvent('CREW_MEMBER_RESCUED', { memberId: m.id, name: m.name, code: k.code, day: livingDay() }, { sourceEngine: 'UVP_ARCS' });
      return { ok: true, success: true, prose: 'A grade cede, e ' + k.name + ' sai piscando para a luz. Ninguém diz nada até o navio.', note: k.name + ' voltou ao bando (chance ' + pct + '%).' };
    });
  }

  // ---- A verdade (pós-arco, livre) ----

  /** De onde pode vir uma pista nesta ilha (uma vez por fonte). */
  function arcsTruthSource(a, here) {
    if (!here || !a.mysteryId || a.truth.done || a.phase === 'crise' || a.phase === 'fuga' || a.phase === 'longe') return null;
    const w = a.witness;
    const wn = w ? findKnownNpc(w.npcId) : null;
    if (wn && npcLives(wn) && (wn.islandCode || w.code) === here.code && !a.truth.used.testemunha) return { source: 'testemunha', label: 'Perguntar a ' + w.name + ' o que viu naquela noite' };
    const s = a.savedIds.map(findKnownNpc).find(n => n && npcLives(n) && n.islandCode === here.code && !a.truth.used['salvo|' + n.id]);
    if (s) return { source: 'salvo', npcId: s.id, label: 'Ouvir ' + s.name + ', que estava lá' };
    const own = cultureIndexOf(here);
    if (own >= 0 && here.code !== (a.stage && a.stage.code) && cultureBond(own) >= CULTURE_TUNING.friendAt && !a.truth.used['cultura|' + own]) return { source: 'cultura', culture: own, label: 'Pedir aos amigos do lugar o que ouviram da tragédia' };
    return here.code !== (a.stage && a.stage.code) && !a.truth.used['porto|' + here.code] ? { source: 'porto', label: 'Perguntar no cais quem viu a carga descer' } : null;
  }

  function arcsSeekTruth() {
    let src = null;
    return arcsAct('a verdade', (a) => {
      src = arcsTruthSource(a, arcsHere());
      return src ? null : 'Ninguém aqui tem mais o que contar.';
    }, (a, tx) => {
      const here = arcsHere();
      const c = a.conspirator;
      const M = window.UVP_MYSTERY_ENGINE;
      const person = src.npcId ? findKnownNpc(src.npcId) : null;
      const text = src.source === 'testemunha' ? a.witness.name + ' ' + a.witness.sight + '.'
        : person ? person.name + ' reconheceu a escolta de ' + c.name + ' antes da tragédia.'
        : src.source === 'cultura' ? 'Em ' + here.name + ', gente amiga abre uma gaveta e mostra a cópia do recibo: a carga que foi para ' + a.stage.name + ' saiu com selo oficial.'
          : 'Em ' + here.name + ', um marinheiro lembra de uma ordem sem assinatura para ' + a.stage.name + '.';
      a.truth.used[src.source === 'testemunha' ? 'testemunha' : person ? 'salvo|' + person.id : src.source === 'cultura' ? 'cultura|' + src.culture : 'porto|' + here.code] = livingDay();
      a.truth.score += src.source === 'testemunha' ? ARC_TUNING.witnessClueWeight : 1;
      M.collectClue(a.mysteryId, text, person ? person.name : src.source === 'testemunha' ? a.witness.name : here.name);
      if (a.truth.score < ARC_TUNING.truthCluesNeeded) return { ok: true, proven: false, prose: text, note: 'Pista sobre ' + a.stage.name + ' (' + a.truth.score + ' de ' + ARC_TUNING.truthCluesNeeded + ').' };
      M.crossReference(a.mysteryId);
      M.confirmMystery(a.mysteryId, 'Pistas reunidas pelo bando');
      a.truth.done = true;
      a.truth.day = livingDay();
      arcsCodex({ kind: 'NPC', id: c.entryId, name: c.name, summary: c.ladder[c.idx] + '. Foi quem armou a tragédia de ' + a.stage.name + '.', links: [a.mysteryId, a.catastropheEntryId] }, 'confirmed');
      publishNews({ tipo: 'segredo-vazado', region: regionOfPlace(here), code: here.code, headline: 'Vazou: a ordem de ' + a.stage.name + ' tem dono', subtitulo: 'O papel cita ' + c.name + '. O Governo chama de mentira.', rank: 'A', aboutPlayer: true, envolvidos: [c.npcId, 'crew:capitao'], verdade: c.name + ' armou a tragédia de ' + a.stage.name + '.' });
      changePlayerRep('fac-rev', 15, 'a verdade sobre ' + a.stage.name);
      changePlayerRep('fac-gov', -10, 'a verdade sobre ' + a.stage.name);
      return { ok: true, proven: true, prose: text + ' As peças se encaixam: foi ' + c.name + '. O cartaz continua no mural, mas agora o bando sabe em quem mirar.', note: 'Verdade provada: ' + c.name + '.' };
    });
  }


  // ---- Laços com o resto do jogo ----

  /** Passo do dia (dentro da transação de advanceDays). */
  function arcsDaily(day, tx) {
    const a = arcsState() || (arcsReady() ? arcsCreate() : null);
    if (!a) return null;
    arcsEvaluate(a, tx);
    arcsSyncPlayerCrew(a);
    return { current: a.current, phase: a.phase };
  }
  function arcsReady() {
    const arc1 = arc1State();
    return Boolean(state && state.started && arc1 && arc1.status === 'concluido');
  }

  /** Save em andamento sem a fatia: criada como escrita derivada (sai igual a cada carga). */
  function arcsEnsure() {
    if (arcsState() || !arcsReady()) return arcsState();
    const txEng = window.UVP_TRANSACTION_ENGINE;
    if (txEng.isInTransaction()) arcsEvaluate(arcsCreate(), null);
    else txEng.run({ name: 'Arcos: início', engines: ['UVP_ARCS'], derived: true, persist: false, throwOnResultFalse: false, execute: () => { arcsEvaluate(arcsCreate(), null); return { ok: true }; } });
    return arcsState();
  }

  /**
   * Passo do diretor dentro da cena. Planta no máximo uma semente por cena e nunca muda a escolha do jogador.
   * @returns {string[]} frases curtas para a prosa (sem números)
   */
  function arcsTick(sceneNumber, tx) {
    const a = arcsState() || (arcsReady() ? arcsCreate() : null);
    if (!a) return [];
    arcsEvaluate(a, tx);
    // Desde quando o bando está neste porto: quem fica muito tempo não quer ser empurrado.
    const berth = arcsHere();
    if (berth && (!a.harbor || a.harbor.code !== berth.code)) a.harbor = { code: berth.code, scene: sceneNumber };
    if (a.current === 'arc5') arcs5Scene(a, sceneNumber, tx);
    else {
      const line = arcsPlantNext(a, sceneNumber, tx);
      if (line) a.notes.push(line);
    }
    return a.notes.splice(0, a.notes.length);
  }

  /** Para onde a história aponta (o convite de viagem é opção, nunca ordem). */
  function arcsNextDestination(a) {
    const here = arcsHere();
    if (!here) return null;
    // Serviço aceito manda na rota: o convite aponta para a entrega.
    if (a.contract && a.contract.status === 'aceito' && a.contract.toCode !== here.code) return islandByCode(a.contract.toCode) || null;
    const list = islandsOfRegion('Grande Linha').filter(i => !i.rumorOnly && i.code !== here.code);
    if (a.current === 'arc2') return list[0] || null;
    if (a.current === 'arc4' && a.stage) return islandByCode(a.stage.code);
    if (a.current === 'arc3' || a.current === 'arc4') {
      const from = regionOfPlace(here) === 'Grande Linha' ? islandPosition(here.code) : 0;
      return list.find(i => islandPosition(i.code) >= from + 60) || null;
    }
    // Saga aberta noutra ilha: o convite aponta para ela (ir é escolha; a saga não espera).
    const saga = sagaOn(a) && a.sagas && a.sagas.current;
    if (saga && saga.code !== here.code) return islandByCode(saga.code) || null;
    if (a.current === 'arc5' && a.arcs.arc5.status === 'esperando' && arcsFreeCrew().length + 1 >= ARC_TUNING.minCrewAlive && a.stage) return a.stage.code === here.code ? null : islandByCode(a.stage.code);
    return null;
  }

  /** O que a cena deve oferecer agora (só leitura). `replace`: só estas opções valem. */
  function arcsBeats(sceneNumber) {
    const a = arcsState();
    if (!a || !a.current) return null;
    const here = arcsHere();
    const out = { arc: a.current, phase: a.phase, far: Boolean(a.siege), replace: false, conspirator: a.conspirator ? a.conspirator.name : null };
    if (!here) return out;
    if (a.phase === 'crise') {
      out.replace = true;
      out.acts = arcsActsNow(a);
      out.hold = { standing: (Number(a.holds) || 0) + 1 >= ARC_TUNING.holdsToAct };
      return out;
    }
    if (a.phase === 'fuga') {
      out.replace = true;
      if (a.pendingThird) out.third = a.pendingThird.map(id => ({ id, name: ((state.crew || []).find(m => m.id === id) || {}).name || id }));
      else out.escape = suggestDestinations(8).filter(d => d.code !== here.code && d.code !== a.stage.code).slice(0, 3).map(d => ({ code: d.code, name: d.name }));
      if (!a.pendingThird && (Number(a.hidden) || 0) < ARC_TUNING.hide.max) out.hide = true;
      return out;
    }
    const c = a.contract;
    if (c && !a.milestones.C1 && c.status === 'oferecido' && c.fromCode === here.code) out.contractOffer = { title: c.title, toName: c.toName, payout: c.payout };
    if (c && c.status === 'aceito' && c.toCode === here.code) out.contractDeliver = { title: c.title, toName: c.toName };
    if (a.phase === 'escalada' || a.phase === 'chegada') out.prep = a.prep.length < ARC_TUNING.maxPrep ? ARC_PREP_ACTIONS.filter(p => !a.prep.includes(p.id)).map(p => ({ id: p.id, label: p.label })) : [];
    else {
      const n = Number(sceneNumber) || 0;
      if (a.arcs.arc5 && a.arcs.arc5.status === 'ativo') { /* eco: só as pistas e o resgate */ }
      else {
        const stay = a.harbor && a.harbor.code === here.code && n - a.harbor.scene > ARC_TUNING.voyageHintPatience;
        const dest = n % (stay ? ARC_TUNING.voyageHintRareEvery : ARC_TUNING.voyageHintEveryScenes) === 0 && !weatherHere().closesPort ? arcsNextDestination(a) : null;
        // Longe demais para uma viagem só: o convite é a próxima parada no rumo.
        const stop = dest ? nextStopToward(dest.code) : null;
        if (stop) out.voyage = { code: stop.code, name: stop.name, toward: stop.final ? null : dest.name };
        if (n % ARC_TUNING.memberDeedEveryScenes === 1) {
          const free = arcsFreeCrew().filter(m => (memberClass(m) || {}).classId === 'combatente' || m.combatant);
          const pick = free.slice().sort((x, y) => (a.feats[x.id] || 0) - (a.feats[y.id] || 0) || String(x.id).localeCompare(String(y.id)))[0];
          if (pick) out.memberDeed = { id: pick.id, name: pick.name };
        }
      }
    }
    if (a.captured && a.captured.status === 'preso' && a.captured.code === here.code) out.rescue = { name: a.captured.name };
    else if (a.captured && a.captured.status === 'preso' && a.phase !== 'chegada' && a.phase !== 'escalada' && !weatherHere().closesPort) {
      const stop = nextStopToward(a.captured.code);
      if (stop) out.rescueVoyage = { name: a.captured.name, code: stop.code, place: a.captured.place, via: stop.final ? null : stop.name };
    }
    const clue = arcsTruthSource(a, here);
    if (clue) out.truth = clue;
    return out;
  }

  // ---- Sagas sem fim (0.22.0) ----
  // Depois do arco 5 o diretor abre uma saga atrás da outra, sem limite: gancho, crise e desfecho numa
  // ilha do mesmo mar do bando. A saga anda pelo relógio do mundo, com o bando ou sem ele, e o desfecho
  // sai do que o bando fez naquela ilha enquanto ela durou (atos do mundo vivo, só lidos daqui).

  function sagaOn(a) { return Boolean(a && a.arcs.arc5 && a.arcs.arc5.status === 'concluido'); }
  function sagaBook(a) {
    if (!a.sagas || typeof a.sagas !== 'object') a.sagas = { n: 0, current: null, nextDay: null, history: [] };
    return a.sagas;
  }
  /** Um número da faixa [mín, máx] pela semente da partida. */
  function sagaSpan(a, range, salt) { return range[0] + Math.floor(arcsRoll(a, salt) * (range[1] - range[0] + 1)) % (range[1] - range[0] + 1); }
  function sagaText(tpl, s) { return arcText(tpl, { ilha: s.name, figura: s.figure, papel: s.papel }); }
  /**
   * Moldes de saga do códex (Antigravity, lidos por UVP_LORE_MOTOR.sagaTemplates quando existirem), no
   * formato das regras; o que não tem gancho, crise e os quatro fins fica de fora. Sem nenhum válido,
   * valem os moldes base de SAGA_MOLDS (02). Com menos de dois válidos também, porque a saga nunca repete o molde em seguida.
   */
  function sagaCodexMolds() {
    const L = window.UVP_LORE_MOTOR;
    let list = [];
    try { list = L && typeof L.sagaTemplates === 'function' ? L.sagaTemplates() : []; } catch (err) { list = []; }
    if (!Array.isArray(list)) return [];
    const pick = (m, ...keys) => { for (const k of keys) if (m[k] !== undefined && m[k] !== null && m[k] !== '') return m[k]; return null; };
    const deeds = (x) => (Array.isArray(x) ? x : []).map(String).filter(k => DEED_TYPES[k]);
    return list.map(m => {
      if (!m || typeof m !== 'object') return null;
      const fig = pick(m, 'figure', 'figura') || {};
      const out = {
        id: String(pick(m, 'id') || ''), label: String(pick(m, 'label', 'nome', 'name') || ''),
        paths: pick(m, 'paths', 'fama') || {}, figure: { kind: pick(fig, 'kind', 'tipo') === 'civil' ? 'civil' : 'combatente', papel: String(pick(fig, 'papel', 'role') || 'gente do porto') },
        help: deeds(pick(m, 'help', 'ajuda', 'ajudar')), harm: deeds(pick(m, 'harm', 'piora', 'prejudicar')),
        hook: pick(m, 'hook', 'gancho'), crisis: pick(m, 'crisis', 'crise'),
        ajudou: pick(m, 'ajudou'), piorou: pick(m, 'piorou'), semA: pick(m, 'semA', 'sem_a'), semB: pick(m, 'semB', 'sem_b')
      };
      const ok = out.id && out.label && out.help.length && ['hook', 'crisis', 'ajudou', 'piorou', 'semA', 'semB'].every(k => typeof out[k] === 'string' && out[k].includes('{ilha}'));
      return ok ? out : null;
    }).filter(Boolean);
  }
  function sagaMolds() { const c = sagaCodexMolds(); return c.length >= 2 ? c : SAGA_MOLDS; }
  function sagaMold(id) { return sagaMolds().find(m => m.id === id) || SAGA_MOLDS.find(m => m.id === id) || null; }

  /** Molde pela fama do bando, nunca o mesmo da saga anterior. */
  function sagaPickMold(a, S) {
    const last = S.history[0] ? S.history[0].moldId : null;
    const pathId = arcsPath(a).id;
    const pool = sagaMolds().filter(m => m.id !== last);
    const total = pool.reduce((n, m) => n + (Number(m.paths[pathId]) || 0) + 1, 0);
    let r = arcsRoll(a, 'saga-molde|' + S.n) * total;
    for (const m of pool) { r -= (Number(m.paths[pathId]) || 0) + 1; if (r < 0) return m; }
    return pool[pool.length - 1];
  }

  /** Ilha do mesmo mar, perto do bando, fora das últimas ilhas de saga e do arquipélago de passagem. */
  function sagaPickPlace(a, S) {
    const recent = S.history.slice(0, SAGA_TUNING.recentPlaces).map(h => h.code);
    const from = atlasIsland(state.islandCode) || (S.history[0] && atlasIsland(S.history[0].code)) || null;
    const sea = from ? from.sea : null;
    const fits = (isl) => isl && !isl.rumorOnly && !isPassageIsland(isl) && !recent.includes(isl.code) && !(window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(isl.code));
    let pool = ALL_ISLANDS.filter(isl => isl.sea === sea && fits(isl));
    if (!pool.length) pool = ALL_ISLANDS.filter(fits);
    if (from) pool = pool.slice().sort((x, y) => Math.abs(atlasPos(x) - atlasPos(from)) - Math.abs(atlasPos(y) - atlasPos(from)) || String(x.code).localeCompare(String(y.code)));
    pool = pool.slice(0, SAGA_TUNING.nearIslands);
    return pool.length ? pool[Math.floor(arcsRoll(a, 'saga-ilha|' + S.n) * pool.length) % pool.length] : null;
  }

  function sagaOpen(a, S, day, tx) {
    const isl = sagaPickPlace(a, S);
    if (!isl) return null;
    const mold = sagaPickMold(a, S);
    S.n += 1;
    const n = S.n;
    const region = regionOfPlace(isl);
    const fig = window.UVP_PROCEDURAL_ENGINE.generateSagaFigure({ seed: a.seedKey + '|' + n, place: region, culture: isl.culture, kind: mold.figure.kind, avoidName: state.meta && state.meta.captainName });
    const s = {
      n, moldId: mold.id, code: isl.code, name: isl.name, region, figure: fig && fig.ok ? fig.name : 'alguém do porto', papel: mold.figure.papel,
      phase: 'comeco', startedDay: day, crisisDay: day + sagaSpan(a, SAGA_TUNING.hookDays, 'saga-gancho|' + n), endDay: null, codexId: 'ARC-' + String(5 + n).padStart(3, '0')
    };
    s.endDay = s.crisisDay + sagaSpan(a, SAGA_TUNING.crisisDays, 'saga-crise|' + n);
    S.current = s;
    const hook = sagaText(mold.hook, s);
    arcsCodex({ kind: 'ARC', id: s.codexId, name: 'Saga ' + n + ': ' + mold.label, summary: hook, sea: isl.sea }, 'rumor');
    arcsCause('SAGA_STARTED', 'Saga ' + n + ': ' + hook, [isl.code], a.rootCauseId);
    arcsLog(a, day, 'Começa a saga ' + n + ': ' + mold.label + ', em ' + isl.name + '.');
    a.notes.push('Chega um boato de ' + isl.name + ': ' + hook);
    if (tx) tx.queueEvent('SAGA_STARTED', { n, moldId: mold.id, code: isl.code, day }, { sourceEngine: 'UVP_ARCS' });
    return s;
  }

  /** O que o bando fez na ilha da saga, do gancho até agora: a favor (+) ou contra (-) quem sofre. */
  function sagaWeigh(s, day) {
    const mold = sagaMold(s.moldId);
    const deeds = (ensureLiving().deeds || []).filter(d => d && d.code === s.code && d.day >= s.startedDay && d.day <= day);
    const help = deeds.filter(d => mold.help.includes(d.kind)).length;
    const harm = deeds.filter(d => mold.harm.includes(d.kind)).length;
    return { help, harm, acted: help + harm > 0 };
  }

  function sagaClose(a, S, s, day, tx) {
    const mold = sagaMold(s.moldId);
    const w = sagaWeigh(s, day);
    const ending = !w.acted ? (arcsRoll(a, 'saga-fim|' + s.n) < 0.5 ? 'semA' : 'semB') : (w.help >= w.harm ? 'ajudou' : 'piorou');
    const text = sagaText(mold[ending], s);
    const here = arcsHere();
    arcsCodex({ kind: 'ARC', id: s.codexId, summary: sagaText(mold.hook, s) + ' ' + text }, here && here.code === s.code ? 'confirmed' : 'rumor');
    arcsCause('SAGA_ENDED', 'Saga ' + s.n + ': ' + text, [s.code], a.rootCauseId);
    arcsLog(a, day, 'Termina a saga ' + s.n + ': ' + text);
    if (w.acted) arcsJournal(day, text);
    a.notes.push(text);
    S.history.unshift({ n: s.n, moldId: s.moldId, code: s.code, name: s.name, figure: s.figure, startedDay: s.startedDay, endDay: day, ending });
    if (S.history.length > SAGA_TUNING.historyKept) S.history.length = SAGA_TUNING.historyKept;
    S.current = null;
    S.nextDay = day + sagaSpan(a, SAGA_TUNING.calmDays, 'saga-calma|' + s.n);
    if (tx) tx.queueEvent('SAGA_ENDED', { n: s.n, moldId: s.moldId, code: s.code, ending, day }, { sourceEngine: 'UVP_ARCS' });
  }

  /** Passo das sagas, no dia e na cena: abre, vira crise e fecha pelo relógio. */
  function sagaStep(a, day, tx) {
    if (!sagaOn(a)) return;
    const S = sagaBook(a);
    if (S.nextDay === null) S.nextDay = (Number(a.arcs.arc5.completedDay) || day) + sagaSpan(a, SAGA_TUNING.calmDays, 'saga-calma|0');
    if (!S.current) { if (day >= S.nextDay) sagaOpen(a, S, day, tx); return; }
    const s = S.current;
    if (s.phase === 'comeco' && day >= s.crisisDay) {
      s.phase = 'crise';
      const here = arcsHere();
      // A crise só chega à cena de quem está na ilha ou no mesmo mar; o resto lê no desfecho.
      if (here && here.sea === (atlasIsland(s.code) || {}).sea) a.notes.push(sagaText(sagaMold(s.moldId).crisis, s));
    }
    if (s.phase === 'crise' && day >= s.endDay) sagaClose(a, S, s, day, tx);
  }

  /** Painel da saga (só leitura): a de agora e as últimas. */
  function sagaView(a) {
    if (!sagaOn(a)) return null;
    const S = sagaBook(a);
    const s = S.current;
    const mold = s ? sagaMold(s.moldId) : null;
    return {
      n: S.n,
      current: s ? { n: s.n, label: mold.label, place: s.name, code: s.code, phase: s.phase, figure: s.figure, text: sagaText(s.phase === 'crise' ? mold.crisis : mold.hook, s) } : null,
      calmUntil: s ? null : S.nextDay,
      past: S.history.slice(0, 5).map(h => ({ n: h.n, label: (sagaMold(h.moldId) || {}).label || '', place: h.name, ending: h.ending }))
    };
  }

  // ---- Ações do capitão nos arcos livres ----

  function arcsAct(name, check, fn) {
    const blocked = playerGate('arc_act');
    if (blocked) return blocked;
    const a = arcsEnsure();
    if (!a) return { ok: false, msg: 'Os arcos ainda não começaram.' };
    const bad = check(a);
    if (bad) return { ok: false, msg: bad };
    return runTx('Arcos: ' + name, ARCS_ENGINES, (tx) => fn(a, tx));
  }

  /** Responder ao serviço oferecido: 'aceitar', 'recusar' ou 'entregar'. */
  function arcsContract(choice) {
    return arcsAct('contrato', (a) => {
      const c = a.contract;
      const here = arcsHere();
      if (!c) return 'Ninguém ofereceu serviço ao bando.';
      if (!['aceitar', 'recusar', 'entregar'].includes(choice)) return 'Resposta desconhecida.';
      if (choice === 'entregar') return c.status !== 'aceito' ? 'Não há entrega pendente.' : (!here || here.code !== c.toCode ? 'A entrega é em ' + c.toName + '.' : null);
      if (c.status !== 'oferecido') return 'O serviço já foi respondido.';
      if (!here || here.code !== c.fromCode) return 'Quem oferecia o serviço ficou em ' + c.fromName + '.';
      const active = (state.quests || []).filter(q => q && q.status === 'ativa').length;
      return choice === 'aceitar' && active >= Number((state.arc && state.arc.activeMissionCap) || 10) ? 'O bando já tem serviço demais.' : null;
    }, (a, tx) => {
      const c = a.contract;
      const model = ARC_CONTRACTS.find(m => m.id === c.modelId);
      const day = livingDay();
      if (choice === 'recusar') {
        c.status = 'recusado';
        arcsAddFact(a, 'recusa', 'O bando recusou um serviço em ' + c.fromName + ' (' + model.title.toLowerCase() + ').', c.fromName, { id: 'FATO-RECUSA' });
        return { ok: true, status: c.status, prose: 'A proposta volta para o bolso de quem trouxe. No fim do dia, outro barco aceita.', note: 'Serviço recusado: ' + c.title + '.' };
      }
      if (choice === 'aceitar') {
        c.status = 'aceito';
        if (!Array.isArray(state.quests)) state.quests = [];
        state.quests.push({ id: c.id, title: c.title, category: 'Contrato', isMain: false, status: 'ativa', progressPct: 10, islandCode: c.toCode, island: c.toName, sea: 'Grande Linha', payoutBerries: c.payout, nextStep: 'Entregar em ' + c.toName + '.', origin: 'Oferta em ' + c.fromName + ' (Dia ' + day + ')', impact: 'Paga na entrega.', generatedDay: day });
        c.entryId = arcsCodex({ kind: 'EVT', name: c.title, sea: 'Grande Linha', summary: 'Serviço aceito em ' + c.fromName + ', com entrega em ' + c.toName + '.', links: [a.conspirator.entryId], authorTruth: 'O pagamento sai do bolso de ' + a.conspirator.name + '.' }, 'confirmed');
        arcsAddFact(a, 'contrato', 'O bando aceitou um serviço com destino a ' + c.toName + ' (' + model.title.toLowerCase() + ').', c.toName, { id: 'FATO-CONTRATO' });
        return { ok: true, status: c.status, prose: 'O serviço é do bando. A mão que fecha o trato está fria.', note: 'Serviço aceito: ' + c.title + ', entrega em ' + c.toName + '.' };
      }
      c.status = 'entregue';
      state.meta.berries = (Number(state.meta.berries) || 0) + c.payout;
      const q = (state.quests || []).find(x => x && x.id === c.id);
      if (q) { q.status = 'concluída'; q.progressPct = 100; }
      safeLedger('CONTRATO', c.title + ' entregue em ' + c.toName + ': +' + formatBerries(c.payout) + '.');
      return { ok: true, status: c.status, payout: c.payout, prose: arcText(model.done, { destino: c.toName }), note: 'Entrega paga: ' + formatBerries(c.payout) + '.' };
    });
  }

  /** O capitão deixa um tripulante resolver algo sozinho: dá certo ou não, e o feito é dele. */
  function arcsMemberDeed(memberId) {
    return arcsAct('feito de tripulante', () => (!arcsHere() ? 'Só no porto.' : (arcsFreeCrew().some(m => m.id === memberId) ? null : 'Essa pessoa não está a bordo.')), (a, tx) => {
      const T = ARC_TUNING.memberDeedPct;
      const m = arcsFreeCrew().find(x => x.id === memberId);
      const isl = arcsHere();
      const need = rankIndex(regionRankRange(isl).min);
      const pct = clamp(T.base + T.perRank * (rankIndex(arcsMemberRank(m)) - need), T.min, T.max);
      if (arcsRoll(a, 'feito|' + m.id + '|' + arcsScene()) * 100 >= pct) {
        addInjury(m.name, 'Pancada na briga do cais', { days: 2, part: 'braço', severity: 'leve', cause: 'ARC_DEED' });
        return { ok: true, success: false, prose: m.name + ' volta mancando e sem querer conversa. Hoje não deu.', note: m.name + ' falhou no serviço (chance ' + pct + '%).' };
      }
      const d = recordDeedBody({ kind: 'feito-tripulante', memberId: m.id, rank: arcsMemberRank(m), key: m.id }, tx);
      return { ok: true, success: true, deedId: d.deed.id, prose: m.name + ' resolve o caso sem chamar ninguém, e o cais aprende um nome novo.', note: 'Feito público de ' + m.name + ' (chance ' + pct + '%).' };
    });
  }

  /** Zarpar para onde a história aponta (ou para o porto onde está o preso). */
  function arcsVoyage(toCode) {
    const a = arcsEnsure();
    if (!a) return { ok: false, msg: 'Os arcos ainda não começaram.' };
    const r = startVoyage(state.islandCode, toCode, false);
    if (!r || !r.ok) return r || { ok: false, msg: 'A viagem não saiu.' };
    return { ok: true, voyage: r.voyage, prose: 'O porto fica para trás, e a proa procura ' + r.voyage.toName + '.', note: 'Viagem para ' + r.voyage.toName + '.' };
  }

  /** Quem está na Pior Geração hoje: bandos jovens, nomes canônicos já revelados e o bando do capitão. */
  function arcsWorstGeneration() {
    const done = Number(ensureLiving().strawHat.done) || 0;
    const crews = (state.supernovaCrews || []).filter(Boolean);
    return {
      crews: crews.filter(c => !c.player),
      canon: WORST_GENERATION_CANON.filter(c => done >= c.fromMilestone).map(c => npcBankById(c.bankId)).filter(Boolean).map(n => ({ id: n.id, name: n.name })),
      player: crews.find(c => c.player) || null
    };
  }

  /** Painel dos arcos (só leitura; o que o conspirador esconde não sai daqui). */
  function arcsStatus() {
    const a = arcsEnsure();
    if (!a) return null;
    const def = arcDef(a.current);
    // Longe do palco, o bando só sabe quando o jornal chega.
    const c1 = Boolean(a.milestones.C1) && !(a.phase === 'longe');
    const path = arcsPath(a);
    return {
      current: a.current, name: def ? def.name : '', question: def ? def.question : '', objective: a.siege ? ARC_SIEGE_OBJECTIVE : (def && !(def.fixed && !c1) ? def.objective : ''),
      path: { id: path.id, label: path.label }, far: Boolean(a.siege), place: a.siege ? a.siege.name : (a.stage ? a.stage.name : ''),
      phase: a.phase === 'longe' ? null : a.phase, waiting: Boolean(a.arcs.arc5 && a.arcs.arc5.status === 'esperando'), short: Boolean(a.current === 'arc5' && !a.phase && a.arcs.arc5.status === 'esperando' && !arcsCrewReady()),
      arcs: ARC_DEFS.filter(d => a.arcs[d.id]).map(d => Object.assign({ id: d.id, name: d.name }, a.arcs[d.id])),
      contract: a.contract ? { title: a.contract.title, status: a.contract.status, toName: a.contract.toName, payout: a.contract.payout } : null,
      stage: a.stage && (a.seeds['S4-b'] || c1) ? Object.assign({}, a.stage) : null,
      milestones: c1 ? ARC5_MILESTONES.map(m => ({ id: m.id, label: m.label, done: Boolean(a.milestones[m.id]), day: a.milestones[m.id] ? a.milestones[m.id].day : null, text: a.milestones[m.id] ? a.milestones[m.id].text : '' })) : [],
      proofs: c1 ? a.proofs.map(p => p.proof) : [], nickname: a.nickname, supernovas: a.supernovas ? a.supernovas.map(s => Object.assign({}, s, { bounty: arcsPosterValue(s.alvo) })) : [],
      captured: a.captured ? Object.assign({}, a.captured) : null, truth: { done: a.truth.done, clues: a.truth.score, needed: ARC_TUNING.truthCluesNeeded, mysteryId: c1 ? a.mysteryId : null },
      feats: Object.assign({}, a.feats), log: a.log.slice(0, 8), saga: sagaView(a)
    };
  }

  /** Uma linha pública para o narrador (sem números, sem a verdade). */
  function arcsNarratorLine() {
    const a = arcsState();
    if (!a || !a.current) return '';
    const def = arcDef(a.current);
    if (a.phase === 'crise' && a.siege) return 'Em ' + a.siege.name + ', o jornal culpa o bando por uma tragédia em ' + a.stage.name + ', onde ele nem estava.';
    if (a.phase === 'crise') return 'A ilha de ' + a.stage.name + ' vive uma tragédia, e o Governo culpa o bando: ' + arcsType(a).debris + '.';
    if (a.phase === 'fuga') return 'O bando é caçado em ' + arcsPlace(a).name + ' pela tragédia que não causou e precisa sair.';
    if (a.nickname) return 'O Governo chama o capitão de ' + a.nickname + '; o bando está na Pior Geração.';
    if (a.current === 'arc5') return a.phase && a.phase !== 'longe' ? 'Em ' + a.stage.name + ', a vida segue em paz, mas há gente fardada demais.' : 'O bando navega com o jornal de olho nele.';
    return def.summary;
  }

  window.UVP_ARCS = Object.freeze({
    version: '1.0.0',
    ensure: arcsEnsure,
    tick: arcsTick,
    beats: arcsBeats,
    status: arcsStatus,
    narratorLine: arcsNarratorLine,
    worstGeneration: arcsWorstGeneration,
    contract: arcsContract,
    memberDeed: arcsMemberDeed,
    voyage: arcsVoyage,
    prepare: arcsPrepare,
    climax: arcsClimax,
    holdStill: arcsHoldStill,
    hide: arcsHide,
    chooseThird: arcsChooseThird,
    escape: arcsEscape,
    rescue: arcsRescue,
    seekTruth: arcsSeekTruth
  });

  // ---------------------------------------------------------------------------
  // ORQUESTRADOR UNIFICADO (UVP_ENGINES_V6)
  // ---------------------------------------------------------------------------
  /**
   * Nome antigo do passo diário. O dia agora só anda por advanceDays (relógio único);
   * isto equivale a um pulso de 1 dia e fica por compatibilidade.
   * @param {string} sourceLabel origem do pulso
   */
  function stepOnWorldPulse(sourceLabel) {
    return advanceDays(1, sourceLabel || 'Pulso do Mundo Vivo');
  }

  function stepOnScene(sceneNumber, label, meta) {
    const v = ensureState();
    if (!v) return null;
    const beat = classifyBeatFromLabel(label);
    const delta = beat === 'combate' ? 14 : beat === 'politica' ? 5 : beat === 'respiro' ? -12 : 2;
    v.director.sceneCountSynced = Number(sceneNumber || v.director.sceneCountSynced + 1);
    const rec = recordBeat(beat, delta);
    // Log minor local awareness on significant social choice (somente com NPC vivo e sem duplicar engineAction.social)
    const alreadyLoggedSocial = Boolean(meta && meta.engineAction && meta.engineAction.type === 'social');
    if (beat === 'politica' && !alreadyLoggedSocial) {
      const deadMap = (typeof state !== 'undefined' && state && state.txInfra && state.txInfra.deadActors) || {};
      // Só vale para quem está na ilha: um favor não chega a quem não o viu.
      const livingAtLoc = Object.values(v.npcs || {}).find(a => a && a.locationId === v.voyage.currentLocId && a.status !== 'morto' && !deadMap[a.id]);
      if (livingAtLoc) {
        logSocialEvent({ kind: 'favor', actorId: livingAtLoc.id, locationId: v.voyage.currentLocId, witnessed: true, weight: 4, note: 'Cena ' + sceneNumber + ': ' + String(label || '').slice(0, 60) });
      }
    }
    return rec;
  }

  function selfAudit() {
    const db = getDb();
    const frozenOk = Boolean(db && Object.isFrozen(db) && Object.isFrozen(db.locations) && Object.isFrozen(db.items) && Object.isFrozen(db.mysteries));
    const counts = db ? {
      LOC: db.locations.length, NPC: db.npcs.length, CHAR: db.chars.length,
      SYS: db.powerSystems.length, SKL: db.passives.length, TEC: db.techniques.length,
      ITEM: db.items.length, ORG: db.organizations.length, EVT: db.events.length, MYS: db.mysteries.length
    } : {};
    const totalEntities = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      ok: frozenOk && totalEntities === (getExp() && getExp().entityTotal),
      version: '6.0.0',
      frozenReadOnly: frozenOk,
      totalEntities,
      counts,
      enginesReady: [
        'UVP_WORLD_SIM', 'UVP_COMBAT_RESOLVER', 'UVP_MYSTERY_ENGINE',
        'UVP_NPC_BRAIN', 'UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE',
        'UVP_CRAFT_ENGINE', 'UVP_VOYAGE_ENGINE', 'UVP_DIRECTOR_ENGINE'
      ].filter(name => Boolean(window[name]))
    };
  }

  // ---------------------------------------------------------------------------
  // AS 12 CULTURAS NA HISTÓRIA (UVP_CULTURE_ENGINE)
  // ---------------------------------------------------------------------------
  // Dados e contas puras no módulo 02 (CULTURE_*). O mundo resolve cada marco sozinho, no dia dele; o
  // ato do capitão muda os pesos do fim, nunca o garante. Estado em enginesV6.cultures: acts (o que o
  // capitão fez em cada marco), results e log (o que aconteceu), bonds (laço com cada cultura, -5 a +5),
  // out (figura fora de cena ou ferida) e event (o que está acontecendo no porto). Escrita só em transação.

  const CULTURE_ENGINES = ['UVP_CULTURE_ENGINE', 'UVP_LIVING_WORLD', 'UVP_NPC_ENGINE', 'UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE', 'UVP_CAUSALITY_ENGINE'];

  /** Cria o que falta na fatia. Save antigo nasce no dia em que está: o que já passou se resolve em silêncio. */
  function ensureCulturesSlice(v) {
    if (!v.cultures || typeof v.cultures !== 'object' || Array.isArray(v.cultures)) v.cultures = { version: 1, bornDay: Number(v.worldSim.day) || 1 };
    const C = v.cultures;
    ['bonds', 'acts', 'results', 'out', 'seen'].forEach(k => { if (!C[k] || typeof C[k] !== 'object' || Array.isArray(C[k])) C[k] = {}; });
    if (!Array.isArray(C.log)) C.log = [];
    ['bornDay', 'done', 'noticed', 'lastEventScene'].forEach(k => { if (!Number.isFinite(C[k])) C[k] = 0; });
    if (C.event === undefined) C.event = null;
    return C;
  }
  function culturesState() { const v = ensureState(); return v ? v.cultures : null; }

  /** A ilha do marco: a primeira candidata que ainda existe. */
  function culturePlace(m) {
    const alive = (code) => !window.UVP_WORLD_SYNC.isLocationDestroyed(code);
    const code = m.codes.find(alive);
    if (code) return code;
    const other = islandsOfRegion(m.region).find(i => !i.rumorOnly && alive(i.code));
    return other ? other.code : null;
  }

  /** Fora da história: morto, no bando do capitão ou saído de cena num marco. */
  function cultureFigureAbsent(id) {
    const out = culturesState().out[id];
    return npcIsDead(id) || (state.crew || []).some(c => c && (c.id === id || c.npcId === id)) || Boolean(out && out.how === 'fora');
  }
  /** Não aparece por aí hoje: saiu de cena ou está se recuperando. */
  function cultureFigureAway(id) {
    const out = culturesState().out[id];
    return Boolean(out && (out.how === 'fora' || out.untilDay >= livingDay()));
  }
  function cultureVars(figures, code) {
    const isl = islandByCode(code);
    return { ilha: isl ? isl.name : 'uma ilha', figures, absent: figures.filter(cultureFigureAbsent) };
  }

  function cultureBond(index) { return Number(culturesState().bonds[index]) || 0; }
  function changeCultureBond(index, delta, reason, tx) {
    const C = culturesState();
    const before = cultureBond(index);
    const after = clamp(before + delta, CULTURE_TUNING.bondMin, CULTURE_TUNING.bondMax);
    if (after === before) return null;
    C.bonds[index] = after;
    if (tx) tx.queueEvent('CULTURE_BOND_CHANGED', { culture: index, before, after, reason, day: livingDay() }, { sourceEngine: 'UVP_CULTURE_ENGINE' });
    return cultureName(index) + ': ' + cultureBondLabel(after).toLowerCase() + (after > before ? ' (laço mais forte).' : ' (laço mais fraco).');
  }

  /** O marco que está para acontecer na ilha do capitão e ainda espera a escolha dele. Só leitura. */
  function cultureMilestoneHere() {
    if (!inPort()) return null;
    const C = culturesState();
    const day = livingDay();
    const arcs = arcsState();
    // Na crise do arco 5 a ilha só tem um assunto.
    if (arcs && arcs.stage && (arcs.phase === 'crise' || arcs.phase === 'fuga') && arcsPlace(arcs).code === state.islandCode) return null;
    const m = cultureSchedule(livingSeed()).find(x => !C.results[x.key] && !C.acts[x.key] && day >= x.day - CULTURE_TUNING.daysBefore && day < x.day && culturePlace(x) === state.islandCode);
    if (!m) return null;
    const def = CULTURE_MILESTONES.find(x => x.key === m.key);
    const vars = cultureVars(def.figures, state.islandCode);
    const prev = C.results[m.culture + '-' + (m.n - 1)];
    const link = def.t.antes && prev === 'melhor' ? def.t.antes[0] : def.t.antes && prev === 'pior' ? def.t.antes[1] : '';
    const options = CULTURE_ACTS.map(choice => {
      const o = def.t[choice];
      const cost = choice === 'ajudar' || choice === 'atrapalhar' ? o[2] : '';
      if (!canPayCulture(cost, m.region)) return null;
      const risco = choice === 'assistir' ? 'Nenhum, além de não ter feito nada' : cultureText(o[1], vars);
      const preco = choice === 'lucrar' ? 'O respeito de quem viu' : culturePriceText(cost, m.region);
      return { choice, label: cultureText(o[0], vars), risco, preco };
    }).filter(Boolean);
    return { key: m.key, culture: m.culture, n: m.n, title: m.title, region: m.region, code: state.islandCode, day: m.day, sign: [cultureText(def.t.sinal, vars), cultureText(link, vars)].filter(Boolean).join(' '), options };
  }

  /** O próximo marco de que se fala e a que ainda dá tempo de chegar. Longe daqui, só se a cultura é amiga. */
  function cultureMilestoneAhead() {
    if (!inPort() || portClosedIn(weatherHere().region)) return null;
    const v = ensureState();
    const C = v.cultures;
    const T = CULTURE_TUNING;
    const day = livingDay();
    const here = hereRegion();
    const free = Boolean(v.arc1 && v.arc1.status === 'concluido');
    const list = cultureSchedule(livingSeed()).slice(C.done, C.noticed);
    for (const m of list) {
      const bond = cultureBond(m.culture);
      const friend = bond >= T.friendAt;
      if (C.results[m.key] || C.acts[m.key] || bond <= T.shunnedAt || (m.region !== here && !(friend && free))) continue;
      const code = culturePlace(m);
      if (!code || code === state.islandCode) continue;
      const plan = planVoyage(null, code, { guide: friend });
      if (plan.ok && !plan.block && day + plan.days < m.day) return { key: m.key, culture: m.culture, code, name: atlasIsland(code).name, region: m.region, days: plan.days, friend };
    }
    return null;
  }

  // ---- Preço: a mesma linha mostra e cobra ----

  function cultureFee(region) { return Math.round(interventionProfit(region) * CULTURE_COSTS.moedas.share / 100) * 100; }
  function culturePriceText(cost, region) { return cost === 'moedas' ? 'Uns ' + formatBerries(cultureFee(region)) : CULTURE_COSTS[cost].preco; }
  function canPayCulture(cost, region) {
    const c = CULTURE_COSTS[cost];
    if (c.supplies) return (Number(state.meta.supplies) || 0) >= c.supplies + c.keep;
    if (c.hull) return ensureState().craft.wear.hull >= c.hull + c.keep;
    return !c.share || (Number(state.meta.berries) || 0) >= cultureFee(region);
  }
  /** Cobra dentro da transação de quem chama. Devolve as notas do diário e as horas, quando o preço é tempo. */
  function payCulture(cost, region, reason) {
    const c = CULTURE_COSTS[cost];
    const notes = [];
    if (c.supplies) { state.meta.supplies = (Number(state.meta.supplies) || 0) - c.supplies; notes.push('Mantimentos: -' + c.supplies + '%.'); }
    if (c.hull) { applyWear('hull', c.hull); notes.push('Casco: -' + c.hull + '%.'); }
    if (c.injuryDays) {
      const w = CULTURE_INJURIES[npcHash32('cultura-ferida|' + livingSeed() + '|' + reason) % CULTURE_INJURIES.length];
      addInjury('Capitão', w.label, { days: c.injuryDays, part: w.part, severity: 'leve', cause: 'CULTURA' });
      notes.push(w.label + ' (' + c.injuryDays + ' dias).');
    }
    if (c.share) {
      const fee = cultureFee(region);
      state.meta.berries = (Number(state.meta.berries) || 0) - fee;
      safeLedger('GASTO', reason + ': -' + formatBerries(fee) + '.');
      notes.push('-' + formatBerries(fee) + '.');
    }
    if (c.heat) {
      const owner = controllerOf(state.islandCode).fac;
      const fac = sheetOf(owner) ? owner : 'fac-mar';
      adjustFactionHeat(fac, c.heat, 'o bando do capitão em ' + reason);
      addRegionHeat(fac, region, c.heat);
      notes.push(sheetOf(fac).nome + ' de olho no bando.');
    }
    return { notes, hours: c.hours || null };
  }
  function earnCulture(region, reason) {
    const gain = interventionProfit(region);
    state.meta.berries = (Number(state.meta.berries) || 0) + gain;
    safeLedger('OPORTUNIDADE', reason + ': +' + formatBerries(gain) + '.');
    return '+' + formatBerries(gain) + '.';
  }

  /** Quem estava na cena vira conhecido (até dois) e lembra do que o capitão fez. */
  function meetCultureFigures(figures, delta, title) {
    const isl = atlasIsland(state.islandCode);
    return figures.filter(id => !cultureFigureAbsent(id)).slice(0, 2).map(id => {
      const isNew = !findKnownNpc(id) || findKnownNpc(id).status === 'rumor';
      const met = meetNpc(id, { island: isl.name, islandCode: isl.code, sea: isl.sea, memoryNote: title + ', em ' + isl.name + '.' });
      if (met.ok && delta) adjustNpcRelation(id, delta, title + '.');
      return met.ok && isNew ? met.npc.name : null;
    }).filter(Boolean);
  }

  /** Efeitos no mundo que não dependem de notícia (parseCultureFx). Devolve as notas do diário. */
  function applyCultureFx(fx, ctx) {
    const L = ensureLiving();
    const C = culturesState();
    const notes = [];
    parseCultureFx(fx).forEach(e => {
      if (e.op === 'heat') { const f = factionState(e.fac); if (f) { f.heat = clamp((Number(f.heat) || 0) + e.delta, 0, FACTION_TUNING.heatMax); f.status = statusFromHeat(f.heat); } addRegionHeat(e.fac, ctx.region, e.delta); }
      if (e.op === 'people') (sheetOf(e.fac) ? sheetOf(e.fac).presenca : []).forEach(r => { L.people[e.fac + '|' + r] = (Number(L.people[e.fac + '|' + r]) || 0) + e.delta; });
      if (e.op === 'pact') setRelation(e.a, e.b, factionRelationStep(relationBetween(e.a, e.b), 1));
      if ((e.op === 'fora' || e.op === 'ferido') && !cultureFigureAbsent(e.id)) {
        C.out[e.id] = { how: e.op, sinceDay: ctx.day, untilDay: e.op === 'ferido' ? ctx.day + CULTURE_TUNING.hurtDays : null, why: ctx.title };
        const rec = findKnownNpc(e.id);
        if (rec) npcHistory(rec, ctx.day, (e.op === 'fora' ? 'Sumiu depois de: ' : 'Saiu ferido de: ') + ctx.title + '.');
      }
      if (e.op === 'paga') notes.push(earnCulture(ctx.region, ctx.title));
      if (e.op === 'alegria' && state.crewMorale) {
        const before = Number(state.crewMorale.morale) || 0;
        state.crewMorale.morale = clamp(before + CULTURE_TUNING.event.festaMorale, 0, 100);
        if (state.crewMorale.morale > before) notes.push('Ânimo do bando: +' + (state.crewMorale.morale - before) + '.');
      }
    });
    return notes;
  }

  /** A escolha do capitão num marco (CULTURE_ACTS) ou a viagem atrás do boato ('ir'). */
  function actOnCultureMilestone(choice) {
    const blocked = playerGate('culture_act');
    if (blocked) return blocked;
    if (choice === 'ir') {
      const ahead = cultureMilestoneAhead();
      if (!ahead) return { ok: false, msg: 'Não dá mais tempo de chegar.' };
      const go = startVoyage(null, ahead.code, false, { guide: ahead.friend });
      return go.ok ? { ok: true, voyage: go.voyage, prose: 'A proa vira para ' + ahead.name + ', atrás do que se fala no cais.', note: 'Viagem para ' + ahead.name + '.' } : go;
    }
    const m = cultureMilestoneHere();
    if (!m || !m.options.some(o => o.choice === choice)) return { ok: false, msg: 'Aqui já não dá para fazer isso.' };
    const def = CULTURE_MILESTONES.find(x => x.key === m.key);
    const o = def.t[choice];
    const vars = cultureVars(def.figures, m.code);
    const T = CULTURE_TUNING;
    return runTx('Cultura (' + choice + '): ' + m.title, CULTURE_ENGINES, (tx) => {
      const C = culturesState();
      const place = m.title + ', em ' + vars.ilha;
      const paysCost = choice === 'ajudar' || choice === 'atrapalhar';
      const paid = payCulture(paysCost ? o[2] : '', m.region, place);
      const notes = paid.notes;
      if (choice === 'lucrar' || o[4] === 'paga') notes.push(earnCulture(m.region, place));
      const met = meetCultureFigures(def.figures, choice === 'ajudar' ? 1 : choice === 'atrapalhar' ? -1 : 0, m.title);
      if (met.length) notes.push('Conheceu ' + met.join(' e ') + '.');
      const bond = T.bondByAct[choice] ? changeCultureBond(m.culture, T.bondByAct[choice], place, tx) : null;
      if (bond) notes.push(bond);
      // Quem é amigo da cultura gostou de ver; quem tem rixa com ela anotou.
      if (choice === 'ajudar') CULTURES.forEach((_c, i) => {
        const tie = cultureTie(m.culture, i);
        if (tie === 'a' || tie === 'x') { const r = changeCultureBond(i, tie === 'a' ? 1 : -1, place, tx); if (r) notes.push(r); }
      });
      const fac = CULTURE_FACTIONS[m.culture];
      if (fac && T.repByAct[choice]) changePlayerRep(fac, T.repByAct[choice], place);
      if (choice === 'ajudar') recordDeed({ kind: 'salvamento', code: m.code, region: m.region, key: 'cultura-' + m.key, verdade: 'O bando de ' + captainDisplayName() + ' ajudou a gente de ' + vars.ilha + ' (' + m.title + ').' });
      if (choice === 'atrapalhar') recordDeed({ kind: 'briga', code: m.code, region: m.region, key: 'cultura-' + m.key, verdade: 'O bando de ' + captainDisplayName() + ' ficou no caminho da gente de ' + vars.ilha + ' (' + m.title + ').' });
      recordCauseSafe('CULTURE_CHOICE', place + ': o capitão escolheu ' + choice + '.', livingDay(), [m.key, m.code].concat(def.figures), ['UVP_CULTURE_ENGINE']);
      C.acts[m.key] = { choice, day: livingDay(), code: m.code };
      return { ok: true, key: m.key, choice, hours: paid.hours, prose: cultureText(choice === 'assistir' ? o[1] : choice === 'lucrar' ? o[2] : o[3], vars), note: notes.join(' ') };
    });
  }

  /** O marco se resolve no dia dele. Marco de antes da fatia existir vira só memória, sem efeito nem notícia. */
  function resolveCultureMilestone(m, day, tx) {
    const C = culturesState();
    const def = CULTURE_MILESTONES.find(x => x.key === m.key);
    const code = culturePlace(m);
    const isl = islandByCode(code);
    const act = C.acts[m.key] || null;
    const quiet = m.day < C.bornDay;
    const absent = Boolean(def.figures[0]) && cultureFigureAbsent(def.figures[0]);
    const result = quiet ? 'padrao' : cultureOutcome(livingSeed(), m.key, { prev: C.results[m.culture + '-' + (m.n - 1)], act: act && act.choice, absent });
    const [raw, fx] = def.t[result];
    const text = cultureText(raw, cultureVars(def.figures, code));
    C.results[m.key] = result;
    const here = weatherHere().region;
    const rec = { key: m.key, culture: m.culture, n: m.n, title: m.title, day: m.day, code, islandName: isl ? isl.name : m.region, region: m.region, result, text, act: act ? act.choice : null, heardDay: quiet ? m.day : day + newsDelayBetweenRegions(m.region, here) };
    C.log.unshift(rec);
    if (quiet) return rec;
    const title = m.title + ', em ' + rec.islandName;
    applyCultureFx(fx, { region: m.region, day, title });
    const shock = parseCultureFx(fx).find(e => e.op === 'shock' || e.op === 'paz');
    const crew = act && CULTURE_ACT_NEWS[act.choice] ? ' ' + cap(playerCrewLabel(m.region)) + ' ' + CULTURE_ACT_NEWS[act.choice] + '.' : '';
    // O mundo reage (preço, tensão, quem mora lá, histórico da ilha) e o jornal conta com o texto inteiro.
    const kind = shock ? shock.kind || 'paz' : 'faccao';
    window.UVP_MEGA_UPGRADE.propagateWorldEvent({ island: rec.islandName, code, regionWide: !shock, sea: m.region, kind, severity: shock ? shock.severity || 3 : 3, title, detail: text, skipDelayed: true, noNews: true });
    if (!shock && code) writeIslandNote(ensureLiving(), code, { day, text: title, ref: 'MARCO' });
    publishNews({ day, tipo: WORLD_KIND_NEWS_TIPO[kind], code, region: m.region, headline: title, subtitulo: text + crew, severity: 4, fama: 2 });
    recordCauseSafe('CULTURE_MILESTONE', title + ': ' + text, day, [m.key, code].filter(Boolean).concat(def.figures), ['UVP_CULTURE_ENGINE']);
    if (tx) tx.queueEvent('CULTURE_MILESTONE', { key: m.key, culture: m.culture, title: m.title, region: m.region, code, result, day }, { sourceEngine: 'UVP_CULTURE_ENGINE' });
    return rec;
  }

  /** Passo diário (dentro da transação de advanceDays): resolve os marcos do dia e solta os boatos dos próximos. */
  function stepCulturesDay(day, tx) {
    const C = culturesState();
    const sched = cultureSchedule(livingSeed());
    const resolved = [];
    while (C.done < sched.length && sched[C.done].day <= day) { resolved.push(resolveCultureMilestone(sched[C.done], day, tx)); C.done += 1; }
    C.noticed = Math.max(C.noticed, C.done);
    while (C.noticed < sched.length && sched[C.noticed].day - day <= CULTURE_TUNING.noticeDays) {
      const m = sched[C.noticed];
      const code = culturePlace(m);
      C.noticed += 1;
      if (!code) continue;
      const def = CULTURE_MILESTONES.find(x => x.key === m.key);
      const text = cultureText(def.t.boato, cultureVars(def.figures, code));
      if (!Array.isArray(state.rumors)) state.rumors = [];
      state.rumors.unshift({ day, source: 'Conversa de cais', trueVersion: text, spreadVersion: text, state: 'fresco', region: m.region, islandCode: null, deliveryDay: day + newsDelayBetweenRegions(m.region, m.region) });
      if (state.rumors.length > 30) state.rumors.length = 30;
    }
    if (window.UVP_LORE_MOTOR) {
      const extra = window.UVP_LORE_MOTOR.stepMilestones(C, day, livingSeed(), {
        islandsOfRegion,
        applyCultureFx,
        writeIslandNote: (code, entry) => writeIslandNote(ensureLiving(), code, entry),
        publishNews
      });
      if (extra.length) resolved.push(...extra);
    }
    return resolved;
  }

  // ---- Eventos de porto e festas ----

  /** O que está acontecendo no porto, com as escolhas que o bando pode pagar. Só leitura. */
  function cultureEventHere(acting) {
    const C = culturesState();
    const on = C.event;
    if (!on || !inPort() || on.code !== state.islandCode || state.meta.sceneNumber - (acting ? 1 : 0) > on.untilScene) return null;
    const region = hereRegion();
    const extra = window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.eventById(on.id) : null;
    if (extra) {
      const say = (text) => window.UVP_LORE_MOTOR.formatTemplate(text, extra.figures, islandByCode(on.code).name);
      const choices = ['a', 'b', 'c'].filter(k => extra.choices[k] && canPayCulture(extra.choices[k][1], region))
        .map(k => ({ choice: k, label: say(extra.choices[k][0]), risco: CODEX_EVENT_RULES.risk[extra.tipo] || 'Ninguém sabe como isso acaba', preco: culturePriceText(extra.choices[k][1], region) }));
      return { id: extra.id, title: extra.title, culture: codexCultureIndex(extra), scope: extra.tipo === 'festa' ? 'festa' : 'local', sign: say(extra.sinal), options: choices };
    }
    const e = CULTURE_EVENTS.find(x => x.id === on.id);
    if (!e) return null;
    const vars = cultureVars(e.figures, on.code);
    const options = ['a', 'b', 'c'].filter(k => e.t[k] && canPayCulture(e.t[k][2], region)).map(k => ({ choice: k, label: cultureText(e.t[k][0], vars), risco: cultureText(e.t[k][1], vars), preco: culturePriceText(e.t[k][2], region) }));
    return { id: e.id, title: e.title, culture: e.culture, scope: e.scope, sign: cultureText(e.t.sinal, vars), options };
  }

  /**
   * Passo de cena: encerra o evento que passou e pode começar outro. Festa aberta na ilha da cultura vem
   * primeiro; os outros eventos acontecem uma vez por partida. Marco, visita rara e crise não dividem o porto.
   * @returns {string|null} id do evento que começou agora
   */
  function cultureSceneTick(sceneNumber) {
    const C = culturesState();
    const E = CULTURE_TUNING.event;
    if (C.event && (sceneNumber > C.event.untilScene || C.event.code !== state.islandCode)) C.event = null;
    if (C.event || !inPort() || sceneNumber - C.lastEventScene < E.gapScenes) return null;
    const arcs = arcsState();
    if (rareEventHere() || strawHatHere() || cultureMilestoneHere() || (arcs && (arcs.phase === 'crise' || arcs.phase === 'fuga'))) return null;
    const isl = islandByCode(state.islandCode);
    if (!isl) return null;
    const region = hereRegion();
    const own = cultureIndexOf(isl);
    const day = livingDay();
    const there = CULTURE_EVENTS.filter(e => e.regions.includes(region) && !e.figures.some(id => cultureFigureAbsent(id) || cultureFigureAway(id)));
    let pick = there.find(e => e.scope === 'festa' && e.culture === own && cultureFestaOpen(livingSeed(), e.id, day) && !(day - C.seen[e.id] < E.festaOpenDays)) || null;
    if (!pick) {
      const rnd = npcRng('cultura-evento|' + livingSeed() + '|' + sceneNumber);
      if (rnd() * 100 >= E.sceneChancePct) return null;
      const pool = there.filter(e => e.scope !== 'festa' && C.seen[e.id] === undefined && (e.scope !== 'local' || e.culture === own))
        .concat(window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.eventsFor(C, codexPlayerContext()).filter(e => codexEventFits(e, isl) && C.seen[e.id] === undefined) : []);
      const id = pool.length ? npcPickWeighted(rnd, Object.fromEntries(pool.map(e => [e.id, E.weight[e.scope] || CODEX_EVENT_RULES.weight]))) : null;
      pick = pool.find(e => e.id === id) || null;
    }
    if (!pick) return null;
    C.event = { id: pick.id, code: isl.code, untilScene: sceneNumber + E.scenes - 1 };
    C.seen[pick.id] = day;
    C.lastEventScene = sceneNumber;
    return pick.id;
  }

  /** O capitão toma parte no que acontece no porto ('a', 'b' ou 'c'). */
  function actOnCultureEvent(choice) {
    const blocked = playerGate('culture_event');
    if (blocked) return blocked;
    const here = cultureEventHere(true);
    if (!here || !here.options.some(o => o.choice === choice)) return { ok: false, msg: 'A chance passou.' };
    const e = CULTURE_EVENTS.find(x => x.id === here.id);
    if (!e) return actOnCodexEvent(here.id, choice);
    const [, , cost, after, delta, fx] = e.t[choice];
    const region = hereRegion();
    const code = state.islandCode;
    const vars = cultureVars(e.figures, code);
    return runTx('Porto: ' + e.title, CULTURE_ENGINES, (tx) => {
      const place = e.title + ', em ' + vars.ilha;
      const paid = payCulture(cost, region, place);
      const notes = paid.notes.concat(applyCultureFx(fx, { region, day: livingDay(), title: place }));
      if (parseCultureFx(fx).some(x => x.op === 'paz')) { applyEventShock(code, 'paz', 3, place); noteIslandStanding(code, 3, 'O bando ajudou a acalmar o porto (' + e.title + ').'); }
      const met = meetCultureFigures(e.figures, Math.sign(delta), e.title);
      if (met.length) notes.push('Conheceu ' + met.join(' e ') + '.');
      const bond = delta ? changeCultureBond(e.culture, delta, place, tx) : null;
      if (bond) notes.push(bond);
      culturesState().event = null;
      return { ok: true, id: e.id, choice, hours: paid.hours, prose: cultureText(after, vars), note: notes.join(' ') };
    });
  }

  // ---- Leitura: cena, narrador, painel e códex ----

  /** O que acabou de acontecer na ilha onde o navio está (o dia do marco e o seguinte). */
  function cultureAftermathHere() {
    if (!inPort()) return null;
    const day = livingDay();
    return culturesState().log.find(r => r.code === state.islandCode && r.day >= culturesState().bornDay && day - r.day <= 1) || null;
  }

  /** Uma linha para o narrador: o assunto da ilha e como a gente dali vê o bando. */
  function cultureNarratorLine() {
    const isl = arcsHere();
    if (!isl) return '';
    const m = cultureMilestoneHere();
    const e = m ? null : cultureEventHere();
    const own = cultureIndexOf(isl);
    const bond = own >= 0 ? cultureBond(own) : 0;
    const subject = m ? m.title : e ? e.title : '';
    return [subject ? 'Assunto da ilha: ' + subject + '.' : '', bond ? 'Para a gente dali (' + cultureName(own) + '), o bando é: ' + cultureBondLabel(bond).toLowerCase() + '.' : ''].filter(Boolean).join(' ');
  }

  /**
   * As 12 culturas para o painel e o códex. Só o que o capitão já sabe: marco cuja notícia chegou e boato
   * que corre no mar dele. One Piece mostra os marcos do Chapéu de Palha.
   */
  function culturesView() {
    const C = culturesState();
    const day = livingDay();
    const region = weatherHere().region;
    const next = cultureSchedule(livingSeed()).slice(C.done, C.noticed);
    return CULTURES.map((_c, i) => {
      const bond = cultureBond(i);
      const heard = i === 0
        ? ensureLiving().strawHat.log.map(r => ({ title: r.title, islandName: r.islandName, day: r.day, text: r.text, act: r.player || null }))
        : C.log.filter(r => r.culture === i && r.heardDay <= day).map(r => ({ title: r.title, islandName: r.islandName, day: r.day, text: r.text, act: r.act }));
      const soon = next.find(m => m.culture === i && (m.region === region || bond >= CULTURE_TUNING.friendAt) && bond > CULTURE_TUNING.shunnedAt);
      const place = soon ? islandByCode(culturePlace(soon)) : null;
      return {
        index: i, name: cultureName(i), bond, bondLabel: cultureBondLabel(bond), milestones: heard,
        next: place ? { islandName: place.name, region: soon.region, days: Math.max(0, soon.day - day) } : null,
        ties: CULTURES.map((_x, j) => ({ name: cultureName(j), tie: cultureTie(i, j) })).filter(t => t.tie).map(t => ({ name: t.name, label: CULTURE_TIE_LABELS[t.tie], tone: t.tie }))
      };
    });
  }

  function codexPlayerContext(opts) {
    const o = opts || {};
    const isl = atlasIsland(o.islandCode || state.islandCode);
    const rank = o.rank !== undefined ? o.rank : actorRankFromScores(getActorAxes('PLAYER').scores);
    const fame = o.fame !== undefined ? o.fame : rankIndex(rank) * CODEX_EVENT_RULES.famePerRank + Math.max(0, islandReputationIn(state, state.currentIsland));
    return Object.assign({
      sea: o.sea || hereRegion(),
      islandCode: o.islandCode || state.islandCode || null,
      islandName: isl ? isl.name : (o.sea || hereRegion()),
      rank,
      fame,
      seed: livingSeed(),
      sceneNumber: Number(state.meta && state.meta.sceneNumber) || 1
    }, o);
  }

  /** Posição em CULTURES da cultura de um evento do códex (-1 quando é de fora das 12). */
  function codexCultureIndex(ev) { return CULTURES.indexOf(ev.culture); }
  /** Evento do códex é da cultura da ilha; o de Runeterra, das ilhas que vieram de lá (ref RUN-). */
  function codexEventFits(ev, isl) { return /^RUN-/.test(ev.id) ? /^RUN-/.test(isl.ref || '') : codexCultureIndex(ev) === cultureIndexOf(isl); }

  function actOnCodexEvent(eventId, choice) {
    const blocked = playerGate('culture_event');
    if (blocked) return blocked;
    if (!window.UVP_LORE_MOTOR) return { ok: false, msg: 'Eventos do códex indisponíveis.' };
    const ev = window.UVP_LORE_MOTOR.eventById(eventId);
    if (!ev || !ev.choices || !ev.choices[choice]) return { ok: false, msg: 'Escolha inválida para este evento.' };
    const [, cost, after, delta, fx] = ev.choices[choice];
    const region = hereRegion();
    if (!canPayCulture(cost, region)) return { ok: false, msg: 'O bando não consegue arcar com o custo desta escolha.' };
    const isl = atlasIsland(state.islandCode);
    const islandName = isl ? isl.name : region;
    return runTx('Evento do códex: ' + ev.title, CULTURE_ENGINES, (tx) => {
      const C = culturesState();
      if (!C.codexEventsSeen || typeof C.codexEventsSeen !== 'object') C.codexEventsSeen = {};
      const place = ev.title + ', em ' + islandName;
      const paid = payCulture(cost, region, place);
      const notes = paid.notes.concat(applyCultureFx(fx || [], { region, day: livingDay(), title: place }));
      if (parseCultureFx(fx || []).some(x => x.op === 'paz') && state.islandCode) {
        applyEventShock(state.islandCode, 'paz', 3, place);
      }
      C.codexEventsSeen[ev.id] = livingDay();
      if (isl) {
        const met = meetCultureFigures(ev.figures || [], Math.sign(delta), ev.title);
        if (met.length) notes.push('Conheceu ' + met.join(' e ') + '.');
        if (delta) noteIslandStanding(isl.code, delta * 2, (delta > 0 ? 'O bando ajudou em ' : 'O bando deu as costas em ') + ev.title + '.');
      }
      const culture = codexCultureIndex(ev);
      const bond = delta && culture >= 0 ? changeCultureBond(culture, delta, place, tx) : null;
      if (bond) notes.push(bond);
      C.event = null;
      recordCauseSafe('CODEX_CULTURE_EVENT', place + ' (escolha ' + choice + ')', livingDay(), [ev.id, state.islandCode].filter(Boolean), ['UVP_CULTURE_ENGINE']);
      return {
        ok: true,
        id: ev.id,
        choice,
        hours: paid.hours,
        prose: window.UVP_LORE_MOTOR.formatTemplate(after, ev.figures, islandName),
        note: notes.join(' '),
        fx: fx || []
      };
    });
  }

  window.UVP_CULTURE_ENGINE = Object.freeze({
    version: '1.0.0',
    schedule: () => cultureSchedule(livingSeed()).map(m => Object.assign({}, m, { code: culturePlace(m) })),
    milestoneHere: cultureMilestoneHere,
    milestoneAhead: cultureMilestoneAhead,
    aftermathHere: cultureAftermathHere,
    eventHere: cultureEventHere,
    act: actOnCultureMilestone,
    actOnEvent: actOnCultureEvent,
    sceneTick: cultureSceneTick,
    isAway: cultureFigureAway,
    view: culturesView,
    codexMilestones: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.milestonesFor(culturesState(), codexPlayerContext(opts)) : []),
    codexEvents: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.eventsFor(culturesState(), codexPlayerContext(opts)) : []),
    codexEventHere: (opts) => (window.UVP_LORE_MOTOR ? window.UVP_LORE_MOTOR.eventHere(culturesState(), codexPlayerContext(opts)) : null),
    actOnCodexEvent
  });

  window.UVP_ENGINES_V6 = Object.freeze({
    version: '6.0.0',
    ensureState,
    getEntityReadOnly,
    stepOnWorldPulse,
    stepOnScene,
    selfAudit,
    renderMundoWorldSimPanel,
    renderLocalV6Panel,
    renderJogarV6Strip,
  });
})();
