// === UVP MODULE 15: LORE NO MOTOR (PARTE 1 — 0.15.0) ===
// Liga ao motor do jogo as entradas do códex que antes só existiam como texto:
// - CODEX_NPCS (pessoas das 12 culturas + Runeterra) -> UVP_NPC_ENGINE
// - CODEX_FACCOES e CODEX_TRIPULACOES -> UVP_LIVING_WORLD
// - CODEX_MARCOS e CODEX_EVENTOS -> UVP_CULTURE_ENGINE
// - CODEX_MISTERIOS -> UVP_MYSTERY_ENGINE (segredo do mestre nunca vai para a tela pública)
//
// Princípios: progressão lenta; o mundo não gira ao redor do capitão; ninguém é escolhido nem herdeiro;
// tudo tem consequência real; save antigo abre sem perder nada (estado é criado sob demanda).
(function initUvpLoreNoMotor() {
  'use strict';

  const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  const SEA_NEIGHBORS = Object.freeze({
    'Mar do Leste': ['Mar do Leste', 'Mar do Oeste', 'Mar do Sul', 'Grande Linha'],
    'Mar do Oeste': ['Mar do Oeste', 'Mar do Leste', 'Mar do Norte', 'Grande Linha'],
    'Mar do Norte': ['Mar do Norte', 'Mar do Oeste', 'Grande Linha'],
    'Mar do Sul': ['Mar do Sul', 'Mar do Leste', 'Grande Linha'],
    'Grande Linha': ['Grande Linha', 'Ilha dos Homens-Peixe', 'Ilhas do Céu', 'Novo Mundo'],
    'Ilha dos Homens-Peixe': ['Ilha dos Homens-Peixe', 'Grande Linha', 'Novo Mundo'],
    'Ilhas do Céu': ['Ilhas do Céu', 'Grande Linha', 'Novo Mundo'],
    'Novo Mundo': ['Novo Mundo', 'Grande Linha', 'Ilhas do Céu'],
    'Portal do Inferno': ['Portal do Inferno', 'Grande Linha', 'Inferno'],
    Inferno: ['Inferno', 'Portal do Inferno']
  });
  const STAGE_BY_RANK = Object.freeze({ E: 1, D: 1, C: 2, B: 3, A: 3, S: 4, SS: 5, SSS: 6 });

  function hash32(str) {
    if (typeof npcHash32 === 'function') return npcHash32(str);
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function rankValue(r) {
    const i = RANKS.indexOf(String(r || '').toUpperCase());
    return i < 0 ? 0 : i;
  }

  function colecao(nome) {
    const d = (typeof window !== 'undefined' && window.UVP_CODEX_DADOS) || null;
    const l = d && d.colecoes ? d.colecoes[nome] : null;
    return Array.isArray(l) ? l : [];
  }

  // Índices em cache (reconstruídos quando o pacote 'mundo' chega e preenche as listas).
  const _cache = {
    npcsLen: -1, npcById: {}, facLen: -1, facById: {}, trpLen: -1, trpById: {},
    marLen: -1, marById: {}, evLen: -1, evById: {}, mysLen: -1, mysById: {},
    itmLen: -1, itmById: {}, bstLen: -1, bstById: {}, tecLen: -1, tecById: {}, espLen: -1, espById: {}, sagLen: -1, sagById: {}, bndLen: -1, bndById: {}, crtLen: -1, crtById: {}
  };

  function indexOf(colName, lenKey, mapKey) {
    const list = colecao(colName);
    if (_cache[lenKey] !== list.length) {
      const m = {};
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it && it.id) m[String(it.id).toUpperCase()] = it;
      }
      _cache[mapKey] = m;
      _cache[lenKey] = list.length;
    }
    return { list, map: _cache[mapKey] };
  }

  function affinityFromSystem(sys) {
    const s = norm(sys);
    if (!s) return null;
    if (s.includes('chakra') || s.includes('selo')) return 'chakra';
    if (s.includes('amaldicoad') || s.includes('barreira')) return 'energia_amaldicoada';
    if (s.includes('mana') || s.includes('grimorio') || s.includes('runa')) return 'mana';
    if (s.includes('reiatsu') || s.includes('lamina espiritual')) return 'reiatsu';
    if (s.includes('nen')) return 'nen';
    if (s.includes('respirac')) return 'respiracao';
    if (s.includes('ki')) return 'ki';
    if (s.includes('ferro negro')) return 'ferro_negro';
    if (s.includes('alquim') || s.includes('hextec') || s.includes('quimtec')) return 'alquimia';
    if (s.includes('mutante') || s.includes('desperto')) return 'fator_mutante';
    if (s.includes('vigilante') || s.includes('arsenal')) return 'arsenal_vigilante';
    if (s.includes('haki') || s.includes('logia') || s.includes('paramecia') || s.includes('zoan')) return 'haki';
    return null;
  }

  // ---------------------------------------------------------------------------
  // 1. PESSOAS (CODEX_NPCS) -> UVP_NPC_ENGINE
  // ---------------------------------------------------------------------------

  function findCodexNpc(idOrName) {
    const key = String(idOrName || '').trim();
    if (!key) return null;
    const { list, map } = indexOf('CODEX_NPCS', 'npcsLen', 'npcById');
    const byId = map[key.toUpperCase()];
    if (byId) return byId;
    const low = norm(key);
    return list.find(n => norm(n.name) === low) || null;
  }

  /** Converte ficha de CODEX_NPCS para o formato aceito por npcRecordFrom / UVP_NPC_ENGINE. */
  function toNpcEntry(src) {
    const raw = typeof src === 'string' ? findCodexNpc(src) : src;
    if (!raw || !raw.id) return null;
    const combatant = raw.kind !== 'civil' && Boolean(raw.rank);
    const affinityId = combatant ? affinityFromSystem(raw.system) : null;
    return {
      id: raw.id,
      codexNpc: true,
      name: raw.name,
      aliases: [],
      gender: 'x',
      origin: raw.original ? 'Original' : 'Canônico',
      culture: raw.culture || 'Corsários',
      kind: combatant ? 'combatente' : 'civil',
      combatant,
      classId: combatant ? 'combatente' : null,
      subclass: raw.role || '',
      crewClass: combatant ? (raw.role || 'Combatente') : '',
      profession: !combatant ? (raw.role || 'morador') : '',
      affinityId,
      akumaType: null,
      stage: combatant ? (STAGE_BY_RANK[raw.rank] || 1) : 0,
      rank: combatant ? raw.rank : null,
      race: raw.race || 'COR-RAC-01',
      faction: raw.faction || 'Independente',
      regionBase: raw.sea || 'Mar do Leste',
      place: raw.island || '',
      role: raw.role || (combatant ? 'Combatente' : 'Morador'),
      voice: raw.voice || '',
      common: !combatant,
      sealed: false,
      strawHat: null,
      tags: [combatant ? 'combatente' : 'civil', raw.sea || 'Mar do Leste', raw.culture || '']
    };
  }

  /**
   * Lista pessoas do códex que podem aparecer em cena num mar/ilha, com a força própria delas
   * (nunca ajustada para o capitão). Se islandName for passado, prioriza quem mora nessa ilha.
   */
  function npcsForScene(opts) {
    const o = opts || {};
    const sea = o.sea || '';
    const island = norm(o.islandName || o.island || '');
    const exclude = new Set((o.excludeIds || []).map(x => String(x).toUpperCase()));
    const { list } = indexOf('CODEX_NPCS', 'npcsLen', 'npcById');
    let pool = list.filter(n => (!sea || n.sea === sea) && !exclude.has(String(n.id).toUpperCase()));
    if (o.kind) pool = pool.filter(n => n.kind === o.kind);
    if (o.culture) {
      const cNorm = norm(o.culture);
      pool = pool.filter(n => norm(n.culture).includes(cNorm));
    }
    if (island) {
      const exact = pool.filter(n => n.island && (norm(n.island).includes(island) || island.includes(norm(n.island))));
      if (exact.length) pool = exact;
    }
    const limit = Number(o.limit) > 0 ? Number(o.limit) : pool.length;
    return pool.slice(0, limit).map(toNpcEntry);
  }

  /** Sorteia deterministically um NPC do códex para uma cena/boato no mar ou ilha. */
  function pickSceneNpc(opts) {
    const o = opts || {};
    const pool = npcsForScene(Object.assign({}, o, { limit: 0 }));
    if (!pool.length) return null;
    const h = hash32('codex-npc|' + (o.seed || 'uvp') + '|' + (o.sea || '') + '|' + (o.islandCode || o.islandName || '') + '|' + (o.day || 1));
    return pool[h % pool.length];
  }

  // ---------------------------------------------------------------------------
  // 2. FACÇÕES E TRIPULAÇÕES (CODEX_FACCOES, CODEX_TRIPULACOES) -> UVP_LIVING_WORLD
  // ---------------------------------------------------------------------------

  function ensureLivingCodex(L) {
    if (!L || typeof L !== 'object') return null;
    if (!L.codexFactions || typeof L.codexFactions !== 'object') L.codexFactions = {};
    if (!L.codexCrews || typeof L.codexCrews !== 'object') L.codexCrews = {};
    if (!Array.isArray(L.codexMoves)) L.codexMoves = [];
    return L;
  }

  function factionById(id) {
    const { map } = indexOf('CODEX_FACCOES', 'facLen', 'facById');
    return map[String(id || '').toUpperCase()] || null;
  }

  function crewById(id) {
    const { map } = indexOf('CODEX_TRIPULACOES', 'trpLen', 'trpById');
    return map[String(id || '').toUpperCase()] || null;
  }

  /**
   * Passo diário autônomo: move facções e tripulações do códex pelo mundo vivo, sem depender do capitão.
   * Cada grupo age em ciclo próprio (determinístico por semente e dia), altera tensão/posição e registra
   * choques com a Marinha ou com facções rivais.
   */
  function stepLiving(L, day, seed, helpers) {
    if (!ensureLivingCodex(L)) return { factionsMoved: 0, crewsMoved: 0 };
    const { list: facs } = indexOf('CODEX_FACCOES', 'facLen', 'facById');
    const { list: crews } = indexOf('CODEX_TRIPULACOES', 'trpLen', 'trpById');
    const h = helpers || {};
    let factionsMoved = 0;
    let crewsMoved = 0;

    // Facções: cada uma se move a cada 7 dias (escalonadas pelo hash para não sobrecarregar um único dia).
    for (let i = 0; i < facs.length; i++) {
      const f = facs[i];
      const slot = hash32('fac-slot|' + f.id) % 7;
      if (day % 7 !== slot) continue;
      const cur = L.codexFactions[f.id] || { sea: f.sea, heat: 0, status: 'ativa', lastDay: 0, clashes: 0 };
      if (cur.lastDay >= day) continue;
      const roll = hash32('fac-move|' + seed + '|' + f.id + '|' + day);
      const vizinhos = SEA_NEIGHBORS[f.sea] || [f.sea];
      const nextSea = (roll % 4 === 0) ? vizinhos[roll % vizinhos.length] : f.sea;
      const marinhaFriction = (f.marinhaRel === 'rival' || f.marinhaRel === 'guerra') && (roll % 5 === 0);
      const rivalClash = f.rivals.length > 0 && (roll % 6 === 1);
      const nextHeat = Math.max(0, Math.min(10, cur.heat + (marinhaFriction || rivalClash ? 1 : cur.heat > 0 ? -1 : 0)));
      const alvo = marinhaFriction ? 'Marinha' : rivalClash ? ((factionById(f.rivals[0]) || {}).name || f.rivals[0]) : '';
      const action = marinhaFriction
        ? f.name + ' entrou em atrito com a Marinha em ' + nextSea + '.'
        : rivalClash
          ? f.name + ' disputou território com ' + alvo + ' em ' + nextSea + '.'
          : f.name + ' manteve presença sob ' + f.leader + ' em ' + nextSea + '.';

      L.codexFactions[f.id] = {
        sea: nextSea,
        heat: nextHeat,
        status: nextHeat >= 5 ? 'alerta' : 'ativa',
        lastDay: day,
        clashes: cur.clashes + (marinhaFriction || rivalClash ? 1 : 0),
        lastAction: action
      };
      if (marinhaFriction || rivalClash) {
        L.codexMoves.unshift({ day, kind: 'faccao', id: f.id, name: f.name, sea: nextSea, text: action });
        if (typeof h.islandsOfRegion === 'function' && typeof h.writeIslandNote === 'function') {
          const isls = h.islandsOfRegion(nextSea);
          if (isls && isls.length) {
            const isl = isls[roll % isls.length];
            h.writeIslandNote(L, isl.code, { day, text: action, ref: f.id });
          }
        }
      }
      factionsMoved += 1;
    }

    // Tripulações: cada uma navega a cada 5 dias dentro dos mares vizinhos ao seu mar de origem.
    for (let i = 0; i < crews.length; i++) {
      const c = crews[i];
      const slot = hash32('trp-slot|' + c.id) % 5;
      if (day % 5 !== slot) continue;
      const cur = L.codexCrews[c.id] || { sea: c.sea, lastDay: 0, status: 'navegando', clashes: 0 };
      if (cur.lastDay >= day) continue;
      const roll = hash32('trp-move|' + seed + '|' + c.id + '|' + day);
      const vizinhos = SEA_NEIGHBORS[c.sea] || [c.sea];
      const nextSea = vizinhos[roll % vizinhos.length];
      const marinhaClash = c.marinhaRel === 'rival' && (roll % 4 === 0);
      const action = marinhaClash
        ? c.name + ' (' + c.ship + ', cap. ' + c.captain + ') furou um cerco da Marinha em ' + nextSea + '.'
        : c.name + ' (' + c.ship + ') cruzou rotas de ' + nextSea + '.';

      L.codexCrews[c.id] = {
        sea: nextSea,
        lastDay: day,
        status: marinhaClash ? 'perseguida' : 'navegando',
        clashes: cur.clashes + (marinhaClash ? 1 : 0),
        lastAction: action
      };
      if (marinhaClash) {
        L.codexMoves.unshift({ day, kind: 'tripulacao', id: c.id, name: c.name, sea: nextSea, text: action });
      }
      crewsMoved += 1;
    }

    if (L.codexMoves.length > 60) L.codexMoves.length = 60;
    const zonesStep = stepHighRiskZones(L, day, seed, h);
    return { factionsMoved, crewsMoved, zonesChecked: zonesStep.checked, zoneInvasions: zonesStep.invasions };
  }

  function factionsView(L, sea) {
    const { list } = indexOf('CODEX_FACCOES', 'facLen', 'facById');
    const st = (L && L.codexFactions) || {};
    return list
      .map(f => {
        const cur = st[f.id] || null;
        return Object.assign({}, f, {
          currentSea: cur ? cur.sea : f.sea,
          heat: cur ? cur.heat : 0,
          status: cur ? cur.status : 'ativa',
          clashes: cur ? cur.clashes : 0,
          lastAction: cur ? cur.lastAction : ''
        });
      })
      .filter(f => !sea || f.currentSea === sea || f.sea === sea);
  }

  function crewsView(L, sea) {
    const { list } = indexOf('CODEX_TRIPULACOES', 'trpLen', 'trpById');
    const st = (L && L.codexCrews) || {};
    return list
      .map(c => {
        const cur = st[c.id] || null;
        return Object.assign({}, c, {
          currentSea: cur ? cur.sea : c.sea,
          status: cur ? cur.status : 'navegando',
          clashes: cur ? cur.clashes : 0,
          lastAction: cur ? cur.lastAction : ''
        });
      })
      .filter(c => !sea || c.currentSea === sea || c.sea === sea);
  }

  // ---------------------------------------------------------------------------
  // 3. MARCOS E EVENTOS DAS CULTURAS (CODEX_MARCOS, CODEX_EVENTOS) -> UVP_CULTURE_ENGINE
  // ---------------------------------------------------------------------------

  function ensureCultureCodex(C) {
    if (!C || typeof C !== 'object') return null;
    if (!C.codexResults || typeof C.codexResults !== 'object') C.codexResults = {};
    if (!C.codexEventsSeen || typeof C.codexEventsSeen !== 'object') C.codexEventsSeen = {};
    if (!Array.isArray(C.codexLog)) C.codexLog = [];
    return C;
  }

  function matchesCondition(cond, opts) {
    const c = cond || {};
    const o = opts || {};
    if (o.sea && c.sea && c.sea !== o.sea) return false;
    if (c.island && o.islandCode && c.island !== o.islandCode) return false;
    if (o.rank !== undefined && o.rank !== null && c.minRank) {
      if (rankValue(o.rank) < rankValue(c.minRank)) return false;
    }
    if (o.fame !== undefined && o.fame !== null && Number.isFinite(c.minFame)) {
      if (Number(o.fame) < Number(c.minFame)) return false;
    }
    return true;
  }

  function formatTemplate(raw, figures, islandName) {
    let txt = String(raw || '').replace(/\{ilha\}/g, islandName || 'uma ilha');
    txt = txt.replace(/\{(\d+)\}/g, (_m, k) => {
      const id = (figures || [])[Number(k) - 1];
      if (!id) return 'alguém';
      const npc = findCodexNpc(id);
      if (npc) return npc.name;
      if (typeof npcBankById === 'function') {
        const b = npcBankById(id);
        if (b) return b.name;
      }
      return 'alguém';
    });
    return txt;
  }

  /**
   * Passo diário autônomo dos marcos de expansão (CODEX_MARCOS, incluindo Runeterra).
   * O mundo resolve cada marco no dia agendado pela semente, mesmo sem o capitão presente.
   */
  function stepMilestones(C, day, seed, helpers) {
    if (!ensureCultureCodex(C)) return [];
    const { list } = indexOf('CODEX_MARCOS', 'marLen', 'marById');
    const h = helpers || {};
    const resolved = [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (C.codexResults[m.id]) continue;
      const fireDay = 30 + i * 9 + (hash32('cm-day|' + seed + '|' + m.id) % 5);
      if (day < fireDay) continue;
      const isls = typeof h.islandsOfRegion === 'function' ? h.islandsOfRegion(m.sea) : [];
      const isl = isls && isls.length ? isls[hash32('cm-isl|' + seed + '|' + m.id) % isls.length] : null;
      const code = isl ? isl.code : null;
      const islandName = isl ? isl.name : m.sea;
      const roll = hash32('cm-out|' + seed + '|' + m.id) % 100;
      const result = roll < 20 ? 'melhor' : roll < 80 ? 'padrao' : 'pior';
      const pair = (m.outcomes && m.outcomes[result]) || ['', []];
      const text = formatTemplate(pair[0], m.figures, islandName);
      const fx = Array.isArray(pair[1]) ? pair[1] : [];

      C.codexResults[m.id] = { result, day, code, islandName };
      const rec = { id: m.id, title: m.title, culture: m.culture, sea: m.sea, day, code, islandName, result, text, fx };
      C.codexLog.unshift(rec);
      if (C.codexLog.length > 80) C.codexLog.length = 80;

      if (day >= (Number(C.bornDay) || 1)) {
        if (typeof h.applyCultureFx === 'function') h.applyCultureFx(fx, { region: m.sea, day, title: m.title + ', em ' + islandName });
        if (code && typeof h.writeIslandNote === 'function') h.writeIslandNote(code, { day, text: m.title + ': ' + text, ref: m.id });
        if (typeof h.publishNews === 'function') {
          h.publishNews({ day, tipo: 'faccao', code, region: m.sea, headline: m.title + ', em ' + islandName, subtitulo: text, severity: 3, fama: 1 });
        }
      }
      resolved.push(rec);
    }
    return resolved;
  }

  function milestonesFor(C, opts) {
    const { list } = indexOf('CODEX_MARCOS', 'marLen', 'marById');
    const done = (C && C.codexResults) || {};
    const o = opts || {};
    return list.filter(m => (o.includeDone || !done[m.id]) && matchesCondition(m.cond, o));
  }

  function eventsFor(C, opts) {
    const { list } = indexOf('CODEX_EVENTOS', 'evLen', 'evById');
    const seen = (C && C.codexEventsSeen) || {};
    const o = opts || {};
    return list.filter(e => (o.includeSeen || !seen[e.id]) && matchesCondition(e.cond, o));
  }

  function eventHere(C, opts) {
    const o = opts || {};
    const pool = eventsFor(C, o);
    if (!pool.length) return null;
    const h = hash32('codex-ev|' + (o.seed || 'uvp') + '|' + (o.islandCode || o.sea || '') + '|' + (o.sceneNumber || 1));
    const ev = pool[h % pool.length];
    const islandName = o.islandName || ev.sea;
    return {
      id: ev.id,
      title: ev.title,
      culture: ev.culture,
      sea: ev.sea,
      tipo: ev.tipo,
      cond: ev.cond,
      figures: ev.figures,
      sign: formatTemplate(ev.sinal, ev.figures, islandName),
      options: ['a', 'b', 'c']
        .filter(k => ev.choices && ev.choices[k] && ev.choices[k][0])
        .map(k => ({ choice: k, label: formatTemplate(ev.choices[k][0], ev.figures, islandName), cost: ev.choices[k][1], fx: ev.choices[k][4] || [] }))
    };
  }

  function eventById(id) {
    const { map } = indexOf('CODEX_EVENTOS', 'evLen', 'evById');
    return map[String(id || '').toUpperCase()] || null;
  }

  // ---------------------------------------------------------------------------
  // 4. MISTÉRIOS (CODEX_MISTERIOS) -> UVP_MYSTERY_ENGINE (ANTI-SPOILER ESTRITO)
  // ---------------------------------------------------------------------------

  function mysteryById(id) {
    const { map } = indexOf('CODEX_MISTERIOS', 'mysLen', 'mysById');
    return map[String(id || '').toUpperCase()] || null;
  }

  /** Liga deterministically cada mistério do mar a uma ilha daquele mar pela semente da campanha. */
  function islandCodeForMystery(m, seed, islandsOfRegionFn) {
    if (!m || typeof islandsOfRegionFn !== 'function') return null;
    const isls = islandsOfRegionFn(m.sea);
    if (!isls || !isls.length) return null;
    return isls[hash32('mys-isl|' + (seed || 'uvp') + '|' + m.id) % isls.length].code;
  }

  /**
   * Visão pública de um mistério do códex: NUNCA inclui authorTruth nem trechos do segredo do mestre.
   */
  function publicMysteryView(mysId, mysteriesState, seed, islandsOfRegionFn) {
    const m = mysteryById(mysId);
    if (!m) return null;
    const ms = (mysteriesState && mysteriesState[m.id]) || { discoveredClues: [], linkedInsights: [], status: 'Oculto', crossReferenced: false };
    return {
      id: m.id,
      title: m.title,
      culture: m.culture,
      sea: m.sea,
      islandCode: islandCodeForMystery(m, seed, islandsOfRegionFn),
      question: m.question,
      publicKnowledge: m.publicKnowledge,
      cluesTotal: Array.isArray(m.clues) ? m.clues.length : 0,
      status: ms.status,
      discoveredClues: (ms.discoveredClues || []).slice(),
      linkedInsights: (ms.linkedInsights || []).slice(),
      crossReferenced: Boolean(ms.crossReferenced),
      // A resposta só aparece depois que o bando foi ver (UVP_MYSTERY_ENGINE.solveMystery).
      revealedTruth: ms.status === 'Confirmado' ? m.authorTruth : null,
      hasAuthorTruth: false
    };
  }

  /**
   * Visão de mestre: só devolve authorTruth quando contextTag === 'MESA_MESTRE' e gmFlag === true.
   */
  function gmMysteryView(mysId, mysteriesState, contextTag, gmFlag, seed, islandsOfRegionFn) {
    const pub = publicMysteryView(mysId, mysteriesState, seed, islandsOfRegionFn);
    if (!pub) return null;
    if (contextTag !== 'MESA_MESTRE' || !gmFlag) {
      return Object.assign({}, pub, { authorTruth: null, gmLocked: true, hasAuthorTruth: false });
    }
    const m = mysteryById(mysId);
    return Object.assign({}, pub, { authorTruth: m ? m.authorTruth : null, gmLocked: false, hasAuthorTruth: Boolean(m && m.authorTruth) });
  }

  /**
   * Sorteia/retorna os mistérios ligados a uma ilha específica (ou ao mar dela, se nenhum caiu direto no código).
   */
  function islandMysteries(islandCode, sea, seed, islandsOfRegionFn, mysteriesState) {
    const { list } = indexOf('CODEX_MISTERIOS', 'mysLen', 'mysById');
    const inSea = sea ? list.filter(m => m.sea === sea) : list;
    const bound = [];
    for (let i = 0; i < inSea.length; i++) {
      const m = inSea[i];
      const code = islandCodeForMystery(m, seed, islandsOfRegionFn);
      if (islandCode && code === islandCode) bound.push(publicMysteryView(m.id, mysteriesState, seed, islandsOfRegionFn));
    }
    if (bound.length || !inSea.length) return bound;
    // Se a ilha não recebeu um mistério direto, sorteia 1 pista do mesmo mar deterministically ligada a esta ilha.
    const pick = inSea[hash32('mys-fallback|' + (seed || 'uvp') + '|' + (islandCode || sea || '')) % inSea.length];
    const view = publicMysteryView(pick.id, mysteriesState, seed, islandsOfRegionFn);
    return view ? [Object.assign({}, view, { islandCode: islandCode || view.islandCode })] : [];
  }

  /** Próxima pista pública ainda não coletada para um mistério do códex. */
  function nextPublicClue(mysId, mysteriesState) {
    const m = mysteryById(mysId);
    if (!m || !Array.isArray(m.clues) || !m.clues.length) return null;
    const ms = (mysteriesState && mysteriesState[m.id]) || { discoveredClues: [] };
    const seen = new Set((ms.discoveredClues || []).map(c => c.text));
    return m.clues.find(txt => txt && !seen.has(txt)) || null;
  }

  // ---------------------------------------------------------------------------
  // 5. ITENS DO CÓDEX (CODEX_ITENS) -> UVP_EQUIPMENT_ENGINE / UVP_ECON_ENGINE
  // ---------------------------------------------------------------------------

  function findCodexItem(idOrName) {
    const key = String(idOrName || '').trim();
    if (!key) return null;
    const { list, map } = indexOf('CODEX_ITENS', 'itmLen', 'itmById');
    const byId = map[key.toUpperCase()];
    if (byId) return byId;
    const low = norm(key);
    return list.find(it => norm(it.name) === low) || null;
  }

  function codexItemsPool(opts) {
    const o = opts || {};
    const { list } = indexOf('CODEX_ITENS', 'itmLen', 'itmById');
    const lo = o.minRank ? rankValue(o.minRank) : 0;
    const hi = o.maxRank ? rankValue(o.maxRank) : RANKS.length - 1;
    const cNorm = o.culture ? norm(o.culture) : '';
    let pool = list.filter(it => {
      const rv = rankValue(it.tier);
      if (rv < lo || rv > hi) return false;
      if (o.rank && it.tier !== String(o.rank).toUpperCase()) return false;
      if (o.sea && it.sea !== o.sea) return false;
      if (cNorm && !norm(it.culture).includes(cNorm)) return false;
      if (o.slot && it.slot !== o.slot) return false;
      if (o.rarity && it.rarity !== o.rarity) return false;
      if (o.method && it.method !== o.method) return false;
      if (o.excludeCurated && it.curated) return false;
      if (o.specialRule && !(Array.isArray(it.specialRules) && it.specialRules.includes(o.specialRule))) return false;
      return true;
    });
    const limit = Number(o.limit) > 0 ? Number(o.limit) : pool.length;
    return pool.slice(0, limit);
  }

  /**
   * Sorteia deterministicamente itens do códex para uma loja de porto, dentro da faixa do mar,
   * só itens de venda comum (ritmo lento, nunca sob medida para o capitão).
   */
  function pickCodexShopItems(locId, region, range, restockDay, count, sys) {
    const r = range || { min: 'E', max: 'C' };
    const pool = codexItemsPool({ minRank: r.min, maxRank: r.max, method: 'À venda por mercador', excludeCurated: true });
    if (!pool.length) return [];
    const bySea = region ? pool.filter(i => i.sea === region) : [];
    const bySys = sys ? pool.filter(i => i.system === sys) : [];
    const picked = [];
    const maxN = Math.max(0, Number(count) || 0);
    for (let n = 0; n < maxN && picked.length < pool.length; n++) {
      const src = (n === 0 && bySea.length) ? bySea : (n === 1 && bySys.length) ? bySys : pool;
      const rest = src.filter(i => !picked.includes(i));
      const base = rest.length ? rest : pool.filter(i => !picked.includes(i));
      if (!base.length) break;
      const idx = hash32('codex-loja|' + locId + '|' + restockDay + '|' + n) % base.length;
      picked.push(base[idx]);
    }
    return picked;
  }

  /** Sorteia um item não-curado do códex para saque ou recompensa no rank dado. */
  function pickCodexLoot(defenderId, rank, sea, salt) {
    const pool = codexItemsPool({ rank: rank || 'E', excludeCurated: true });
    if (!pool.length) return null;
    const local = sea ? pool.filter(i => i.sea === sea) : [];
    const src = local.length ? local : pool;
    const idx = hash32('codex-saque|' + (defenderId || '') + '|' + (rank || 'E') + '|' + (salt || '')) % src.length;
    return src[idx] || null;
  }

  // ---------------------------------------------------------------------------
  // 6. CRIATURAS DO BESTIÁRIO (CODEX_CRIATURAS) -> UVP_CRAFT_ENGINE (CAÇA 0.20.0)
  // ---------------------------------------------------------------------------

  function findCodexBeast(idOrName) {
    const key = String(idOrName || '').trim();
    if (!key) return null;
    const { list, map } = indexOf('CODEX_CRIATURAS', 'bstLen', 'bstById');
    const byId = map[key.toUpperCase()];
    if (byId) return byId;
    const low = norm(key);
    return list.find(b => norm(b.name) === low) || null;
  }

  function codexBeastsOf(sea, opts) {
    const o = opts || {};
    const { list } = indexOf('CODEX_CRIATURAS', 'bstLen', 'bstById');
    const maxRv = o.maxTier ? rankValue(o.maxTier) : RANKS.length - 1;
    const islNorm = o.island ? norm(o.island) : '';
    return list.filter(b => {
      if (sea && b.sea !== sea) return false;
      if (rankValue(b.tier) > maxRv) return false;
      if (o.biome && b.biome !== o.biome) return false;
      if (o.family && b.family !== o.family) return false;
      if (islNorm && b.island && !norm(b.island).includes(islNorm)) return false;
      return true;
    });
  }

  /** Junta o bestiário base (60) com as criaturas do códex do mesmo mar, sem duplicar ID. */
  function beastsForHunt(sea, baseList) {
    const base = Array.isArray(baseList) ? baseList : [];
    const seen = new Set(base.map(b => b && b.id));
    const extra = codexBeastsOf(sea).filter(b => b && !seen.has(b.id));
    return base.concat(extra);
  }

  // ---------------------------------------------------------------------------
  // 7. TÉCNICAS DOS CAMINHOS (CODEX_TECNICAS — 025 a 174) -> UVP_POWER_ENGINE
  // ---------------------------------------------------------------------------

  function hydrateCodexTech(raw) {
    if (!raw || !raw.id) return null;
    const R = (typeof CULTURE_TECH_RULES !== 'undefined' && CULTURE_TECH_RULES) ? CULTURE_TECH_RULES : null;
    const st = Math.max(1, Math.min(5, Number(raw.stage) || 1));
    let power = 0;
    let cost = 10 + (st - 1) * 5;
    if (R) {
      if (raw.kind === 'ataque') {
        const byRank = (R.attack && R.attack[st]) || {};
        const fallback = Object.values(byRank)[0] || (10 + st * 4);
        power = Number(byRank[raw.rank]) || fallback;
      } else {
        power = Number((R.power && R.power[raw.kind] && R.power[raw.kind][st]) || 0);
      }
      cost = Math.round((Number(R.cost && R.cost[st]) || 10) * (Number(R.costMult && R.costMult[raw.kind]) || 1));
    } else if (raw.kind === 'ataque') {
      power = 10 + st * 4;
    }
    return Object.assign({}, raw, {
      codexTech: true,
      cost,
      power,
      req: { stage: st, minRank: raw.rank }
    });
  }

  function findCodexTech(techId) {
    const key = String(techId || '').trim().toUpperCase();
    if (!key) return null;
    const { map } = indexOf('CODEX_TECNICAS', 'tecLen', 'tecById');
    return map[key] ? hydrateCodexTech(map[key]) : null;
  }

  function codexTechsForSystem(systemId) {
    const sys = String(systemId || '').toLowerCase();
    const { list } = indexOf('CODEX_TECNICAS', 'tecLen', 'tecById');
    return list.filter(t => t.system === sys).map(hydrateCodexTech);
  }

  const _pathTechCache = { len: -1, map: {} };

  /**
   * Técnicas de 3 algarismos ensinadas por um caminho, cada uma com opensAt espalhado
   * no ritmo lento ao longo do estágio (nunca abrem todas juntas no nível 0 ou na virada).
   */
  function codexTechsForPath(path, late) {
    if (!path || !path.id || !path.systemId) return [];
    const o = Object.assign({ fromStage: 0, stageDelay: 0, costMult: 1 }, late);
    const { list: rawAll } = indexOf('CODEX_TECNICAS', 'tecLen', 'tecById');
    if (_pathTechCache.len !== rawAll.length) {
      _pathTechCache.len = rawAll.length;
      _pathTechCache.map = {};
    }
    const cacheKey = path.id + '|' + o.fromStage + '|' + o.stageDelay + '|' + o.costMult;
    if (_pathTechCache.map[cacheKey]) return _pathTechCache.map[cacheKey];

    const stages = (typeof POWER_STAGES !== 'undefined' && Array.isArray(POWER_STAGES))
      ? POWER_STAGES
      : [{ stage: 1, xp: 0 }, { stage: 2, xp: 60 }, { stage: 3, xp: 180 }, { stage: 4, xp: 400 }, { stage: 5, xp: 800 }];
    const xpOf = (s) => (stages[s - 1] ? stages[s - 1].xp : 800);
    const lastStep = (typeof CULTURE_TECH_RULES !== 'undefined' && CULTURE_TECH_RULES.lastStageStep) ? CULTURE_TECH_RULES.lastStageStep : 35;
    const lateStep = (typeof CULTURE_TECH_RULES !== 'undefined' && CULTURE_TECH_RULES.lateStep) ? CULTURE_TECH_RULES.lateStep : 25;

    const list = codexTechsForSystem(path.systemId)
      .filter(t => Array.isArray(t.paths) && t.paths.includes(path.id) && t.stage + o.stageDelay <= stages.length)
      .map(t => Object.assign({}, t, { stage: t.stage + o.stageDelay, cost: Math.round(t.cost * o.costMult) }))
      .sort((a, b) => a.stage - b.stage || rankValue(a.rank) - rankValue(b.rank) || (a.id < b.id ? -1 : 1));

    const byStage = {};
    for (let i = 0; i < list.length; i++) {
      const s = list[i].stage;
      (byStage[s] || (byStage[s] = [])).push(list[i]);
    }
    const res = list.map((t, i) => {
      const same = byStage[t.stage] || [t];
      const turn = same.indexOf(t) + 1;
      const start = xpOf(t.stage);
      let own;
      if (t.stage === stages.length) {
        own = start + turn * Math.max(12, Math.floor(lastStep / 2));
      } else {
        const span = Math.max(10, xpOf(t.stage + 1) - start - 2);
        own = start + Math.max(8, Math.floor((turn / (same.length + 1)) * span));
      }
      const opensAt = o.fromStage ? Math.max(own, xpOf(o.fromStage) + (i + 1) * lateStep) : own;
      return Object.assign({}, t, { opensAt, req: { stage: t.stage, minRank: t.rank, minXp: opensAt } });
    });
    _pathTechCache.map[cacheKey] = res;
    return res;
  }

  // ---------------------------------------------------------------------------
  // 8. REGRAS ESPECIAIS (CODEX_REGRAS_ESPECIAIS) -> UVP_POWER_ENGINE / UVP_EQUIPMENT_ENGINE
  // ---------------------------------------------------------------------------

  function specialRuleById(id) {
    const key = String(id || '').trim().toUpperCase();
    if (!key) return null;
    const { map } = indexOf('CODEX_REGRAS_ESPECIAIS', 'espLen', 'espById');
    return map[key] || null;
  }

  function cultureRuleBySystem(systemId) {
    const sys = String(systemId || '').toLowerCase();
    const { list } = indexOf('CODEX_REGRAS_ESPECIAIS', 'espLen', 'espById');
    return list.find(r => r.kind === 'regra_cultura' && r.system === sys) || null;
  }

  function listSpecialRules(kind) {
    const { list } = indexOf('CODEX_REGRAS_ESPECIAIS', 'espLen', 'espById');
    return kind ? list.filter(r => r.kind === kind) : list.slice();
  }

  function collectRuleIdsFromItems(items) {
    const ids = new Set();
    const arr = Array.isArray(items) ? items : [];
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if (!it) continue;
      if (typeof it === 'string') { ids.add(it); continue; }
      if (Array.isArray(it.specialRules)) {
        for (let j = 0; j < it.specialRules.length; j++) ids.add(it.specialRules[j]);
      }
    }
    return Array.from(ids);
  }

  function targetDampeningRule(ruleIds, systemId) {
    for (let i = 0; i < ruleIds.length; i++) {
      const rule = specialRuleById(ruleIds[i]);
      if (rule && Array.isArray(rule.dampensTargetSystems) && rule.dampensTargetSystems.includes(systemId)) return rule;
    }
    return null;
  }

  /**
   * Avalia os efeitos ativos em quem carrega/equipa itens com regras especiais do códex.
   * Ex.: quem carrega Petricita perde o poder de mana enquanto carrega;
   * Gelo Verdadeiro e armas Darkin cobram fadiga/dano se o portador estiver abaixo do estágio 3.
   */
  function evaluateBearerRules(carriedItems, actorState) {
    const st = actorState || {};
    const stage = Math.max(1, Number(st.stage) || 1);
    const hasFruit = Boolean(st.hasFruit);
    const ruleIds = collectRuleIdsFromItems(carriedItems);
    const suppressed = new Set();
    const activeRules = [];
    let weaponPowerMult = 1;
    let fireResistMult = 1;
    let solarForge = false;
    let fatiguePerTurn = 0;
    let selfDamagePerTurn = 0;
    let energyDrainPerTurn = 0;
    let hullWearPerExposure = 0;
    let overloadWearExtra = 0;

    for (let i = 0; i < ruleIds.length; i++) {
      const rule = specialRuleById(ruleIds[i]);
      if (!rule) continue;
      if (Array.isArray(rule.suppressesBearerSystems)) {
        for (let j = 0; j < rule.suppressesBearerSystems.length; j++) suppressed.add(rule.suppressesBearerSystems[j]);
      }
      if (rule.id === 'petricita') {
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Carregar Petricita silencia mana enquanto estiver no corpo ou no baú à mão.' });
      } else if (rule.id === 'kairouseki') {
        if (hasFruit) fatiguePerTurn += Number(rule.bearerFatiguePerTurn) || 6;
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Kairouseki desliga Fruta do Diabo e drena o fôlego do usuário.' });
      } else if (rule.id === 'gelo_verdadeiro') {
        fireResistMult = Math.min(fireResistMult, Number(rule.fireResistMult) || 0.5);
        if (stage < (Number(rule.minStageToWield) || 3)) {
          fatiguePerTurn += Number(rule.frostbiteFatiguePerTurn) || 6;
          selfDamagePerTurn += Number(rule.frostbiteSelfDamage) || 5;
          activeRules.push({ id: rule.id, name: rule.name, reason: 'Gelo Verdadeiro queima a mão de quem ainda não alcançou o estágio 3.' });
        } else {
          activeRules.push({ id: rule.id, name: rule.name, reason: 'Gelo Verdadeiro resiste a chamas comuns.' });
        }
      } else if (rule.id === 'darkin') {
        weaponPowerMult = Math.max(weaponPowerMult, Number(rule.weaponPowerMult) || 1.25);
        if (stage < (Number(rule.minStageToWield) || 3)) {
          fatiguePerTurn += Number(rule.corruptionFatiguePerTurn) || 5;
          selfDamagePerTurn += Number(rule.corruptionSelfDamage) || 8;
          activeRules.push({ id: rule.id, name: rule.name, reason: 'Arma Darkin tenta tomar o corpo de quem não segura a vontade (estágio 3+).' });
        } else {
          fatiguePerTurn += 2;
          activeRules.push({ id: rule.id, name: rule.name, reason: 'Arma Darkin amplifica o corte, mas cobra atenção constante.' });
        }
      } else if (rule.id === 'vazio') {
        energyDrainPerTurn += Number(rule.energyDrainPerTurn) || 6;
        fatiguePerTurn += Number(rule.bearerFatiguePerTurn) || 4;
        hullWearPerExposure += Number(rule.hullWearPerExposure) || 5;
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Exposição ao Vazio consome energia arcana/espiritual e corrói o casco.' });
      } else if (rule.id === 'nevoa_negra') {
        hullWearPerExposure += Number(rule.hullWearPerExposure) || 4;
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Névoa Negra desgasta madeira do navio e pesa no moral.' });
      } else if (rule.id === 'hextec' || rule.id === 'quimtec') {
        weaponPowerMult = Math.max(weaponPowerMult, Number(rule.weaponPowerMult) || 1.15);
        overloadWearExtra += Number(rule.overloadWearExtra) || 2;
        fatiguePerTurn += Number(rule.overloadFatigue) || 4;
        activeRules.push({ id: rule.id, name: rule.name, reason: rule.name + ' dá força extra sob risco de sobrecarga e desgaste.' });
      } else if (rule.id === 'forja_solar') {
        solarForge = true;
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Aço de Forja Solar fere entidades malditas por inteiro.' });
      }
    }

    const suppressedSystems = Array.from(suppressed);
    return {
      ruleIds,
      suppressedSystems,
      fruitSuppressed: suppressed.has('akuma_no_mi'),
      manaSuppressed: suppressed.has('mana'),
      weaponPowerMult,
      fireResistMult,
      solarForge,
      fatiguePerTurn,
      selfDamagePerTurn,
      energyDrainPerTurn,
      hullWearPerExposure,
      overloadWearExtra,
      activeRules
    };
  }

  const SPIRIT_ELEMENTS = Object.freeze({
    salamandra: 'fogo',
    ondina: 'agua',
    silfide: 'vento',
    gnomo: 'terra'
  });

  function darkinTakeoverState(corruption) {
    const c = Math.max(0, Math.min(100, Number(corruption) || 0));
    if (c >= 85) return { state: 'tomada', takeoverRiskPct: 100, takeoverActive: true, lossOfControl: true, extraPowerMult: 1.16, extraSelfDamage: 14, extraFatigue: 9 };
    if (c >= 60) return { state: 'disputa', takeoverRiskPct: 55, takeoverActive: false, lossOfControl: false, extraPowerMult: 1.08, extraSelfDamage: 8, extraFatigue: 5 };
    if (c >= 30) return { state: 'sussurro', takeoverRiskPct: 20, takeoverActive: false, lossOfControl: false, extraPowerMult: 1.04, extraSelfDamage: 0, extraFatigue: 3 };
    return { state: 'controlada', takeoverRiskPct: 0, takeoverActive: false, lossOfControl: false, extraPowerMult: 1, extraSelfDamage: 0, extraFatigue: 0 };
  }

  /**
   * Avalia modificadores numéricos e de estado reais das 12 culturas + Runeterra.
   * Lei inviolável: nunca produz anulação absoluta entre sistemas distintos.
   */
  function evaluateCultureMechanics(ctx, cultureState) {
    const c = ctx || {};
    const cs = cultureState || {};
    const sys = String(c.attackerSystem || c.systemId || '').toLowerCase();
    const elem = norm(c.attackerElement || c.element || '');
    const stage = Math.max(1, Number(c.attackerStage || c.stage) || 1);
    const weather = norm(c.weather || '');
    const climate = norm(c.climate || '');
    const defBody = norm(c.defenderBody || '');
    const defTag = norm(c.defenderTag || '');
    const atkRules = collectRuleIdsFromItems(c.attackerRules || []);

    let damageMult = 1;
    let costMult = 1;
    let healingMult = 1;
    let defenseMult = 1;
    let incomingDamageMult = 1;
    let attackerSelfDamage = 0;
    let attackerFatigue = 0;
    let gearWearExtra = 0;
    let speedBonus = 0;
    let defenseBonus = 0;
    let hitBonus = 0;
    let stealthBonus = 0;
    let sensesBonus = 0;
    let detectionRadiusM = 0;
    let ambushAvoidBonus = 0;
    let poisonDamage = 0;
    let rangeBonus = 0;
    let collateralRiskPct = 0;
    let tempoPenalty = 0;
    let blocked = false;
    let blockedByRule = null;
    const flags = {};
    const reasons = [];

    // 1. Alquimia de chama sob chuva ou submersão (Oficinas da Troca)
    const isFlameAlchemy = (sys === 'alquimia' && (Boolean(c.flameAlchemy) || elem === 'fogo')) || Boolean(c.flameAlchemy);
    const isSubmerged = Boolean(c.submerged) || weather === 'submerso' || weather === 'agua';
    const isWet = Boolean(c.wet) || weather === 'chuva' || weather === 'tempestade';
    if (isFlameAlchemy && (isSubmerged || isWet)) {
      if (isSubmerged) {
        damageMult *= 0.15;
        costMult *= 1.5;
        attackerFatigue += 6;
        blocked = true;
        blockedByRule = 'ALQUIMIA-CHAMA-SUBMERSA';
        flags.flameAlchemyBlocked = true;
        reasons.push('Submersão apaga a faísca e bloqueia a alquimia de chama.');
      } else {
        damageMult *= 0.35;
        costMult *= 1.35;
        attackerFatigue += 4;
        flags.flameAlchemyPenalized = true;
        reasons.push('Chuva encharca o catalisador e penaliza severamente a alquimia de chama.');
      }
    }

    // 2. Energia Reversa com custo dobrado (Conventos de Barreiras)
    if (c.reverseEnergy) {
      costMult *= 2.0;
      healingMult *= 1.5;
      flags.reverseEnergy = true;
      if (defBody === 'maldito' || defTag === 'maldicao') {
        damageMult *= 1.4;
        reasons.push('Energia Reversa dobra o custo de energia amaldiçoada e fere fortemente corpos malditos.');
      } else {
        reasons.push('Energia Reversa exige o dobro de energia amaldiçoada para regeneração positiva.');
      }
    }

    // 3. Quebra de voto/restrição de Aura (Guildas de Caçadores)
    const nenState = cs.nen || {};
    const nenVowBroken = Boolean(c.vowBroken !== undefined ? c.vowBroken : nenState.vowBroken);
    const nenVowActive = Boolean(c.vowActive !== undefined ? c.vowActive : nenState.vowActive);
    if (sys === 'nen' || c.vowBroken !== undefined || c.vowActive !== undefined) {
      if (nenVowBroken) {
        damageMult *= 0.25;
        costMult *= 1.5;
        attackerSelfDamage += 18;
        attackerFatigue += 15;
        flags.vowBroken = true;
        flags.vowLockDays = 7;
        reasons.push('Voto de Aura quebrado: choque imediato, Hatsu travado por 7 dias e aura reduzida a 25%.');
      } else if (nenVowActive) {
        damageMult *= 1.2;
        flags.vowActive = true;
        reasons.push('Restrição de Aura respeitada: ganho de 20% na potência da aura.');
      }
    }

    // 4. Risco e estado mecânico de tomada de corpo Darkin (Runeterra)
    const hasDarkin = atkRules.includes('darkin') || Boolean(c.darkin) || c.darkinCorruption !== undefined;
    if (hasDarkin) {
      const darkinState = cs.darkin || {};
      const curCor = Math.max(0, Math.min(100, Number(c.darkinCorruption !== undefined ? c.darkinCorruption : darkinState.corruption) || 0));
      const rawGain = stage < 3 ? 18 : 6;
      const gain = (c.attackerNature === 'VITAL' || c.attackerNature === 'ESPIRITO') ? Math.round(rawGain * 0.5) : rawGain;
      const nextCor = Math.min(100, curCor + gain);
      const dk = darkinTakeoverState(curCor);
      damageMult *= dk.extraPowerMult;
      attackerSelfDamage += dk.extraSelfDamage;
      attackerFatigue += dk.extraFatigue;
      flags.darkinState = {
        corruption: curCor,
        nextCorruption: nextCor,
        state: dk.state,
        takeoverRiskPct: dk.takeoverRiskPct,
        takeoverActive: dk.takeoverActive,
        lossOfControl: dk.lossOfControl
      };
      if (dk.takeoverActive) {
        reasons.push('Tomada de corpo Darkin ativa: a lâmina assume o controle do portador.');
      } else if (dk.takeoverRiskPct > 0) {
        reasons.push('Corrupção Darkin em estado ' + dk.state + ' (' + curCor + '%, risco de tomada ' + dk.takeoverRiskPct + '%).');
      }
    }

    // 5. Dano/desgaste permanente de Bankai quebrada em Pressão Espiritual (Dojôs da Lâmina Espiritual)
    const reiatsuState = cs.reiatsu || {};
    const bankaiBroken = Boolean(c.bankaiBroken !== undefined ? c.bankaiBroken : reiatsuState.bankaiBroken);
    if ((sys === 'reiatsu' || c.bankaiBroken !== undefined) && bankaiBroken) {
      damageMult *= 0.65;
      costMult *= 1.35;
      attackerSelfDamage += 10;
      attackerFatigue += 8;
      flags.bankaiBroken = true;
      flags.permanentBankaiWear = true;
      flags.bankaiPowerCapMult = 0.65;
      reasons.push('Bankai quebrada: desgaste permanente reduz o teto de poder para 65% e aumenta o custo de reiatsu.');
    }

    // 6. Dials: recuo e cargas (Corsários)
    if (c.dialType) {
      const dType = norm(c.dialType);
      const dialState = (cs.haki && cs.haki.dials) || {};
      const charges = c.dialCharges !== undefined ? Number(c.dialCharges) : (Number.isFinite(Number(dialState[dType])) ? Number(dialState[dType]) : 3);
      if (charges <= 0) {
        flags.dialDepleted = true;
        flags.dialChargesRemaining = 0;
        reasons.push('Dial de ' + dType + ' sem cargas restantes.');
      } else {
        flags.dialType = dType;
        flags.dialChargesRemaining = charges - 1;
        if (dType === 'rejeicao') {
          damageMult *= 1.5;
          attackerSelfDamage += 15;
          attackerFatigue += 10;
          reasons.push('Dial de Rejeição dispara com recuo severo no braço do usuário.');
        } else if (dType === 'impacto') {
          damageMult *= 1.25;
          attackerSelfDamage += 6;
          attackerFatigue += 4;
          reasons.push('Dial de Impacto devolve choque cinético com recuo moderado.');
        } else {
          damageMult *= 1.15;
          attackerFatigue += 3;
          reasons.push('Dial (' + dType + ') consome 1 carga em combate.');
        }
      }
    }

    // 7. Senjutsu: equilíbrio vs. risco de sobrecarga pétrea (Clãs de Selos)
    if (c.senjutsu) {
      const chakraState = cs.chakra || {};
      const bal = c.natureBalance !== undefined ? Number(c.natureBalance) : (Number.isFinite(Number(chakraState.natureBalance)) ? Number(chakraState.natureBalance) : 55);
      if (c.senjutsuOverload || bal > 70) {
        const risk = Math.max(15, Math.min(90, Math.round((Math.max(bal, 75) - 65) * 2)));
        attackerSelfDamage += 12;
        attackerFatigue += 10;
        flags.senjutsuState = 'sobrecarga_petrea';
        flags.petrificationRiskPct = risk;
        reasons.push('Senjutsu sobrecarregado: energia natural desequilibrada traz risco de petrificação (' + risk + '%).');
      } else if (bal >= 40) {
        damageMult *= 1.3;
        defenseBonus += 15;
        costMult *= 0.85;
        flags.senjutsuState = 'equilibrado';
        flags.petrificationRiskPct = 0;
        reasons.push('Senjutsu equilibrado eleva dano, defesa e eficiência de chakra.');
      } else {
        damageMult *= 1.05;
        flags.senjutsuState = 'insuficiente';
        flags.petrificationRiskPct = 0;
        reasons.push('Pouca energia natural acumulada: ganho discreto de Senjutsu.');
      }
    }

    // 8. Cortinas e Domínios (Conventos de Barreiras)
    if (c.curtainActive) {
      costMult *= 1.15;
      attackerFatigue += 3;
      flags.curtainActive = true;
      flags.witnessSuppression = true;
      reasons.push('Cortina fechada: oculta o combate de testemunhas externas com custo contínuo.');
    }
    if (c.domainActive) {
      costMult *= 1.85;
      attackerFatigue += 12;
      flags.domainActive = true;
      if (c.defenderDomain) {
        flags.domainClash = true;
        flags.territorialBonus = false;
        reasons.push('Choque de Domínios anula o bônus territorial de ambos sem cancelar golpes físicos.');
      } else {
        damageMult *= 1.35;
        hitBonus += 25;
        flags.territorialBonus = true;
        reasons.push('Domínio aberto: custo crítico de energia amaldiçoada em troca de bônus territorial e precisão.');
      }
    }

    // 9. Restrição Celeste (Conventos de Barreiras)
    const hrActive = Boolean(c.heavenlyRestriction !== undefined ? c.heavenlyRestriction : (cs.energia_amaldicoada && cs.energia_amaldicoada.heavenlyRestriction));
    if (hrActive) {
      flags.heavenlyRestriction = true;
      flags.energyPoolMult = 0;
      flags.cursedCastingBlocked = true;
      flags.physicalPowerMult = 1.45;
      speedBonus += 25;
      defenseBonus += 20;
      sensesBonus += 20;
      if (sys === 'energia_amaldicoada') {
        blocked = true;
        blockedByRule = 'RESTRICAO-CELESTE';
        damageMult = 0;
        reasons.push('Restrição Celeste zera a energia amaldiçoada própria em troca de atributos físicos extremos.');
      } else {
        damageMult *= 1.45;
        reasons.push('Restrição Celeste converte ausência de energia amaldiçoada em força física, velocidade e sentidos.');
      }
    }

    // 10. Espíritos Elementais: vínculo/afinidade de mana (Reinos de Grimórios)
    const spirit = norm(c.elementalSpirit || (cs.mana && cs.mana.elementalSpirit) || '');
    if (spirit && SPIRIT_ELEMENTS[spirit]) {
      const bond = c.spiritBond !== undefined ? Number(c.spiritBond) : (Number.isFinite(Number(cs.mana && cs.mana.spiritBond)) ? Number(cs.mana.spiritBond) : 50);
      const wantElem = SPIRIT_ELEMENTS[spirit];
      const aligned = elem === wantElem;
      flags.elementalSpirit = spirit;
      flags.spiritBond = bond;
      flags.spiritAligned = aligned;
      if (aligned) {
        damageMult *= bond >= 70 ? 1.35 : 1.25;
        costMult *= 0.85;
        reasons.push('Vínculo com espírito elemental (' + spirit + ') amplifica mana de ' + wantElem + ' e reduz o custo.');
      }
      if (bond < 25) {
        attackerFatigue += 3;
        reasons.push('Vínculo instável com o espírito elemental cobra fadiga extra.');
      }
    }

    // 11. Kidō: custo + penalidade sem encantamento completo (Dojôs da Lâmina Espiritual)
    if (c.kido) {
      const full = Boolean(c.fullIncantation);
      flags.kido = true;
      flags.fullIncantation = full;
      if (full) {
        damageMult *= 1.15;
        costMult *= 1.1;
        tempoPenalty += 1;
        flags.kidoReduced = false;
        reasons.push('Kidō com encantamento completo entrega potência máxima ao preço de tempo e reiatsu.');
      } else {
        damageMult *= stage >= 4 ? 0.85 : 0.72;
        costMult *= 1.05;
        attackerFatigue += 4;
        flags.kidoReduced = true;
        reasons.push('Kidō sem encantamento sai mais rápido, mas perde potência e desgasta o controle.');
      }
    }

    // 12. Zetsu / En: ocultação vs. detecção em raio (Guildas de Caçadores)
    const nenMode = norm(c.nenMode || (cs.nen && cs.nen.mode) || '');
    if (nenMode === 'zetsu') {
      stealthBonus += 40;
      defenseMult *= 0.45;
      incomingDamageMult *= 1.65;
      flags.nenMode = 'zetsu';
      flags.auraHidden = true;
      reasons.push('Zetsu oculta a aura, mas deixa o corpo sem defesa de Aura contra golpes diretos.');
    } else if (nenMode === 'en') {
      detectionRadiusM = 15 + stage * 10;
      ambushAvoidBonus += 35;
      costMult *= 1.25;
      attackerFatigue += 6;
      flags.nenMode = 'en';
      flags.detectionRadiusM = detectionRadiusM;
      reasons.push('En expande detecção em raio de ' + detectionRadiusM + 'm com desgaste contínuo de aura.');
    }

    // 13. Glicínia e Marca Solar (Serras da Respiração)
    if (c.wisteriaPoison) {
      flags.wisteriaPoison = true;
      if (defBody === 'maldito' || defTag === 'oni' || defTag === 'demonio') {
        damageMult *= 1.3;
        poisonDamage += 10;
        flags.regenReduced = true;
        reasons.push('Veneno de glicínia corrói demônios/malditos e trava regeneração.');
      } else {
        reasons.push('Glicínia não tem efeito tóxico especial contra humanos comuns.');
      }
    }
    if (c.solarMark) {
      damageMult *= 1.35;
      speedBonus += 20;
      attackerSelfDamage += 10;
      attackerFatigue += 12;
      flags.solarMark = true;
      flags.vitalCost = true;
      flags.lifespanStrain = 1;
      reasons.push('Marca Solar eleva corte e velocidade ao limite, cobrando custo vital severo.');
    }

    // 14. Semente Verde: recuperação de emergência com estoque finito (Ilhas-Templo de Ki)
    if (c.greenSeed) {
      const seeds = c.greenSeeds !== undefined ? Number(c.greenSeeds) : (Number.isFinite(Number(cs.ki && cs.ki.greenSeeds)) ? Number(cs.ki.greenSeeds) : 2);
      if (seeds > 0) {
        flags.greenSeedUsed = true;
        flags.greenSeedsRemaining = seeds - 1;
        flags.healPct = 100;
        flags.energyRestorePct = 100;
        flags.fatigueCleared = true;
        reasons.push('Semente Verde consumida: recuperação emergencial completa (' + (seeds - 1) + ' restante(s)).');
      } else {
        flags.greenSeedUsed = false;
        flags.greenSeedDepleted = true;
        flags.greenSeedsRemaining = 0;
        reasons.push('Estoque de Semente Verde esgotado.');
      }
    }

    // 15. Manutenção de Automail e Alcahestria (Oficinas da Troca)
    if (c.automail) {
      const maint = c.automailMaintenance !== undefined ? Number(c.automailMaintenance) : (Number.isFinite(Number(cs.alquimia && cs.alquimia.automailMaintenance)) ? Number(cs.alquimia.automailMaintenance) : 60);
      const harsh = climate === 'frio' || climate === 'calor_extremo' || climate === 'calor';
      flags.automail = true;
      flags.automailMaintenance = maint;
      if (harsh && maint < 75) {
        gearWearExtra += 4;
        damageMult *= 0.85;
        attackerFatigue += 5;
        flags.automailStrain = true;
        reasons.push('Clima extremo (' + climate + ') trava e desgasta o Automail sem manutenção adequada.');
      } else {
        flags.automailStrain = false;
      }
    }
    if (c.alcahestry) {
      healingMult *= 1.25;
      costMult *= 0.9;
      rangeBonus += 2;
      flags.alcahestry = true;
      flags.rangedHeal = true;
      reasons.push('Alcahestria canaliza pulso de terra para cura e transmutação à distância.');
    }

    // 16. Escala Ômega (Atóis dos Despertos) e Ecos Hextec (Runeterra)
    if (c.omegaScale) {
      damageMult *= 1.45;
      attackerSelfDamage += 12;
      attackerFatigue += 11;
      collateralRiskPct += 35;
      flags.omegaScale = true;
      flags.mutationStrain = true;
      reasons.push('Escala Ômega amplia o poder mutante com risco colateral e desgaste biológico severo.');
    }
    if (c.hextecEcho || (atkRules.includes('hextec') && c.hextecInstability !== undefined)) {
      const inst = Math.max(0, Math.min(100, Number(c.hextecInstability !== undefined ? c.hextecInstability : (cs.hextec && cs.hextec.instability)) || 0));
      const nextInst = Math.min(100, inst + 15);
      damageMult *= 1.2;
      flags.hextecEcho = true;
      flags.hextecInstability = inst;
      flags.hextecNextInstability = nextInst;
      if (nextInst >= 60) {
        gearWearExtra += 4;
        attackerSelfDamage += 7;
        attackerFatigue += 8;
        flags.hextecOverload = true;
        reasons.push('Eco Hextec entra em sobrecarga (' + nextInst + '/100): válvula estoura e fere o operador.');
      } else {
        flags.hextecOverload = false;
        reasons.push('Eco Hextec amplifica o disparo e eleva a instabilidade para ' + nextInst + '/100.');
      }
    }

    return {
      damageMult: Math.round(damageMult * 100) / 100,
      costMult: Math.round(costMult * 100) / 100,
      healingMult: Math.round(healingMult * 100) / 100,
      defenseMult: Math.round(defenseMult * 100) / 100,
      incomingDamageMult: Math.round(incomingDamageMult * 100) / 100,
      attackerSelfDamage,
      attackerFatigue,
      gearWearExtra,
      speedBonus,
      defenseBonus,
      hitBonus,
      stealthBonus,
      sensesBonus,
      detectionRadiusM,
      ambushAvoidBonus,
      poisonDamage,
      rangeBonus,
      collateralRiskPct,
      tempoPenalty,
      blocked,
      blockedByRule,
      absoluteNullification: false,
      flags,
      reasons
    };
  }

  /**
   * Função pronta para a luta (UVP_COMBAT_RESOLVER em 0.21.0) consultar regras especiais
   * entre atacante e defensor, integrando materiais/fenômenos e mecânicas das 12 culturas.
   */
  function evaluateCombatSpecialRules(ctx) {
    const c = ctx || {};
    const atkEff = evaluateBearerRules(c.attackerRules || [], { stage: c.attackerStage || 1, hasFruit: c.attackerSystem === 'akuma_no_mi' });
    const defEff = evaluateBearerRules(c.defenderRules || [], { stage: c.defenderStage || 1, hasFruit: c.defenderSystem === 'akuma_no_mi' });
    const atkSys = String(c.attackerSystem || '').toLowerCase();
    const atkElem = String(c.attackerElement || '').toLowerCase();
    const defBody = String(c.defenderBody || '').toLowerCase();

    let damageMult = atkEff.weaponPowerMult;
    let cancelsAttackerPower = false;
    let cancelsDefenderPower = false;
    const reasons = [];

    if (atkSys && atkEff.suppressedSystems.includes(atkSys)) {
      cancelsAttackerPower = true;
      damageMult = 0;
      reasons.push('O poder do atacante (' + atkSys + ') está calado pelo que ele carrega.');
    }
    const targetDampener = atkSys ? targetDampeningRule(defEff.ruleIds, atkSys) : null;
    if (targetDampener) {
      const dampenMult = Number(targetDampener.dampenMult);
      damageMult *= Number.isFinite(dampenMult) ? dampenMult : 1;
      if (dampenMult === 0) cancelsAttackerPower = true;
      reasons.push(targetDampener.name + ' do defensor reduz o ataque de ' + atkSys + '.');
    }
    if (defEff.ruleIds.includes('gelo_verdadeiro') && atkElem === 'fogo') {
      damageMult *= defEff.fireResistMult;
      reasons.push('Gelo Verdadeiro resiste a chamas comuns.');
    }
    if (atkEff.solarForge && defBody === 'maldito') {
      const sol = specialRuleById('forja_solar');
      damageMult *= (sol && Number(sol.bonusMult)) || 1.35;
      reasons.push('Forja Solar fere entidade maldita por inteiro.');
    }
    if (atkEff.ruleIds.includes('kairouseki') && String(c.defenderSystem || '').toLowerCase() === 'akuma_no_mi') {
      cancelsDefenderPower = true;
      reasons.push('Kairouseki do atacante desliga a Fruta do Diabo do alvo.');
    }
    if (atkEff.ruleIds.includes('vazio') || defEff.ruleIds.includes('vazio')) {
      reasons.push('Corrupção do Vazio drena reserva energética no embate.');
    }
    const cultRule = atkSys ? cultureRuleBySystem(atkSys) : null;
    const cm = evaluateCultureMechanics(c, c.cultureState);
    damageMult *= cm.damageMult;
    for (let i = 0; i < cm.reasons.length; i++) reasons.push(cm.reasons[i]);

    return {
      damageMult: Math.round(damageMult * 100) / 100,
      costMult: cm.costMult,
      healingMult: cm.healingMult,
      defenseMult: cm.defenseMult,
      incomingDamageMult: cm.incomingDamageMult,
      cancelsAttackerPower,
      cancelsDefenderPower,
      blocked: cm.blocked,
      blockedByRule: cm.blockedByRule,
      attackerFatigue: atkEff.fatiguePerTurn + cm.attackerFatigue,
      attackerSelfDamage: atkEff.selfDamagePerTurn + cm.attackerSelfDamage,
      gearWearExtra: atkEff.overloadWearExtra + cm.gearWearExtra,
      energyDrain: atkEff.energyDrainPerTurn + defEff.energyDrainPerTurn,
      hullWear: Math.max(atkEff.hullWearPerExposure, defEff.hullWearPerExposure),
      speedBonus: cm.speedBonus,
      defenseBonus: cm.defenseBonus,
      hitBonus: cm.hitBonus,
      stealthBonus: cm.stealthBonus,
      sensesBonus: cm.sensesBonus,
      detectionRadiusM: cm.detectionRadiusM,
      ambushAvoidBonus: cm.ambushAvoidBonus,
      poisonDamage: cm.poisonDamage,
      rangeBonus: cm.rangeBonus,
      collateralRiskPct: cm.collateralRiskPct,
      tempoPenalty: cm.tempoPenalty,
      flags: cm.flags,
      cultureMechanics: cm,
      cultureRule: cultRule ? { id: cultRule.id, name: cultRule.name, mechanics: cultRule.mechanics } : null,
      attackerEffects: atkEff,
      defenderEffects: defEff,
      reasons
    };
  }

  // 9. Moldes de saga (CODEX_MOLDES_SAGA, pacote mundo), para o diretor da 0.22.0. Só leitura.

  function copiaMolde(m) {
    return m ? Object.assign({}, m, { stages: (m.stages || []).slice(), links: (m.links || []).slice() }) : null;
  }

  function sagaTemplateById(id) {
    const key = String(id || '').trim().toUpperCase();
    if (!key) return null;
    const { map } = indexOf('CODEX_MOLDES_SAGA', 'sagLen', 'sagById');
    return copiaMolde(map[key] || null);
  }

  /** filtro: {cultura, mar, gatilho, geral}; geral: true junta os moldes gerais aos da cultura. */
  function sagaTemplates(filtro) {
    const f = filtro || {};
    const { list } = indexOf('CODEX_MOLDES_SAGA', 'sagLen', 'sagById');
    const cult = norm(f.cultura);
    const mar = norm(f.mar);
    const gat = norm(f.gatilho);
    return list.filter(m => {
      if (!m) return false;
      if (cult) {
        const daCultura = norm(m.culture).startsWith(cult);
        if (!daCultura && !(f.geral && m.kind === 'geral')) return false;
      }
      if (mar && norm(m.sea) !== mar) return false;
      if (gat && norm(m.trigger) !== gat) return false;
      return true;
    }).map(copiaMolde);
  }

  // 10. Bando (CODEX_BANDO, pacote mundo): sonhos, passados e falas por classe. {n} = quem fala. Só leitura.

  const MOMENTOS_DE_CLASSE = Object.freeze({
    chegada: 'chegada ao porto', antesLuta: 'antes da luta', depoisLuta: 'depois da luta', ferido: 'ferido',
    avariado: 'navio avariado', fome: 'fome', festa: 'festa', despedida: 'despedida',
    ordemArriscada: 'ordem arriscada', confiancaBaixa: 'confianca baixa'
  });

  function bandoDe(kind) {
    return indexOf('CODEX_BANDO', 'bndLen', 'bndById').list.filter(x => x && x.kind === kind);
  }

  /** Falas de um sonho (fogueira, ajuda, fins). Hoje as falas servem a toda cultura. */
  function crewDreamLines(dreamId, cultura) {
    const id = norm(dreamId);
    const s = bandoDe('sonho').find(x => norm(x.dream) === id);
    if (!s) return null;
    return { dream: s.dream, of: s.of, label: s.label, culture: cultura || null, fire: s.fire.slice(), help: s.help.slice(), end: Object.assign({}, s.end) };
  }

  /** Passados de uma cultura, ou todos: três partes e um custo. */
  function crewBackstories(cultura) {
    const c = norm(cultura);
    return bandoDe('passado')
      .filter(p => !c || norm(p.culture).startsWith(c))
      .map(p => ({ id: p.id, culture: p.culture, label: p.label, parts: p.parts.slice(), cost: p.cost }));
  }

  /** Falas de uma classe; com momento (chave ou nome), só a dele. */
  function crewClassLines(classId, momento) {
    const c = bandoDe('classe').find(x => norm(x.classId) === norm(classId));
    if (!c) return null;
    if (momento == null || momento === '') return Object.assign({}, c.lines);
    const m = norm(momento);
    const key = Object.keys(MOMENTOS_DE_CLASSE).find(k => norm(k) === m || MOMENTOS_DE_CLASSE[k] === m);
    return key ? c.lines[key] || null : null;
  }

  // 11. Cartas do narrador (CODEX_CARTAS_NARRADOR, pacote lore), para o pedido da 0.23.0. Só leitura.

  const MAX_CARTAS = 8;

  /** Até 8 cartas, na ordem ilha, pessoas, facções (id ou nome), cultura (nome ou slug), mar. */
  function narratorCardsFor(cena) {
    const c = cena || {};
    const { list, map } = indexOf('CODEX_CARTAS_NARRADOR', 'crtLen', 'crtById');
    const out = [];
    const seen = new Set();
    const push = (card) => {
      if (!card || seen.has(card.id) || out.length >= MAX_CARTAS) return;
      seen.add(card.id);
      out.push({ id: card.id, kind: card.kind, ref: card.ref, text: card.text });
    };
    const porId = (kind, ref) => map[('CARTA-' + kind + '-' + String(ref || '').trim()).toUpperCase()] || null;
    const lista = (v) => (Array.isArray(v) ? v : (v ? [v] : []));
    if (c.ilha) push(porId('ilha', c.ilha));
    lista(c.pessoas).forEach(id => push(porId('pessoa', id)));
    lista(c.faccoes).forEach(f => {
      const card = porId('faccao', f) || (function () {
        const fac = indexOf('CODEX_FACCOES', 'facLen', 'facById').list.find(x => x && norm(x.name) === norm(f));
        return fac ? porId('faccao', fac.id) : null;
      })();
      push(card);
    });
    if (c.cultura) {
      const alvo = norm(c.cultura);
      push(list.find(x => x && x.kind === 'cultura' && (norm(x.ref) === alvo || (x.name && alvo.startsWith(norm(x.name))))));
    }
    if (c.mar) push(list.find(x => x && x.kind === 'mar' && norm(x.ref) === norm(c.mar)));
    return out;
  }

  // ---------------------------------------------------------------------------
  // 12. ZONAS DE ALTO RISCO / FENDAS (Portal do Inferno + 36 ZNPs + 9 Portal do Vazio)
  // ---------------------------------------------------------------------------

  const _hrzCache = { islandsLen: -1, list: [], byKey: {} };

  function cleanCultureBase(name) {
    return String(name || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  }

  function containmentStatus(level) {
    const n = Number(level) || 0;
    if (n >= 70) return 'estavel';
    if (n >= 40) return 'tensao';
    if (n >= 15) return 'brecha';
    return 'colapso';
  }

  function buildHighRiskCatalog() {
    const all = (typeof ALL_ISLANDS !== 'undefined' && Array.isArray(ALL_ISLANDS)) ? ALL_ISLANDS : [];
    if (_hrzCache.islandsLen === all.length && _hrzCache.list.length) return _hrzCache;
    const list = [];
    const byKey = {};
    for (let i = 0; i < all.length; i++) {
      const isl = all[i];
      if (!isl) continue;
      const code = String(isl.code || '').toUpperCase();
      const ref = String(isl.ref || code);
      const isHell = code === 'GL-013' || code === 'IF-001';
      const isVoid = isl.zoneKind === 'portal_vazio' || /^RUN-VZ-/i.test(ref) || isl.specialZone === 'Portal do Vazio';
      const isZnp = isl.zoneKind === 'zona_perigosa' || /-ZNP-/i.test(ref) || isl.specialZone === 'Zona Perigosa';
      if (!isHell && !isVoid && !isZnp) continue;

      const kind = isVoid ? 'portal_vazio' : isHell ? 'portal_inferno' : 'zona_perigosa';
      const minRank = isHell
        ? (code === 'IF-001' ? 'SS' : 'S')
        : (isl.minRank || isl.tier || 'S');
      const maxRank = isHell
        ? (code === 'IF-001' ? 'SSS' : 'SS')
        : (isl.maxRank || isl.tier || 'SSS');
      const originZone = isVoid
        ? (isl.originZone || 'Cratera da Areia Roxa')
        : isHell
          ? (code === 'IF-001' ? 'Inferno' : 'Portal do Inferno')
          : (isl.originZone || isl.region || isl.sea);
      const containmentBase = isHell
        ? (code === 'IF-001' ? 18 : 55)
        : (Number.isFinite(Number(isl.containmentBase)) ? Number(isl.containmentBase) : (maxRank === 'SSS' ? 30 : 48));
      const cadenceDays = isVoid ? 7 : isHell ? 8 : (maxRank === 'SSS' ? 8 : maxRank === 'SS' ? 9 : 10);
      const culture = isVoid ? 'Runeterra' : cleanCultureBase(isl.culture || 'Corsários');
      const parentCulture = cleanCultureBase(isl.culture || culture);

      const zone = {
        id: ref,
        code,
        name: isl.name,
        kind,
        culture,
        parentCulture,
        sea: isl.sea,
        region: isl.region || isl.sea,
        specialZone: isl.specialZone || (isVoid ? 'Portal do Vazio' : isHell ? originZone : 'Zona Perigosa'),
        originZone,
        minRank,
        maxRank,
        tier: isl.tier || maxRank,
        danger: Number(isl.danger) || (maxRank === 'SSS' ? 10 : maxRank === 'SS' ? 9 : 8),
        authority: isl.authority || '',
        containmentBase,
        cadenceDays,
        fallbackToNovoMundo: false
      };
      list.push(zone);
      byKey[ref.toUpperCase()] = zone;
      byKey[code] = zone;
    }
    _hrzCache.islandsLen = all.length;
    _hrzCache.list = list;
    _hrzCache.byKey = byKey;
    return _hrzCache;
  }

  function ensureHighRiskState(L) {
    if (!L || typeof L !== 'object') return null;
    if (!L.highRiskZones || typeof L.highRiskZones !== 'object') L.highRiskZones = {};
    return L.highRiskZones;
  }

  function getZoneDef(idOrCode) {
    const key = String(idOrCode || '').trim().toUpperCase();
    if (!key) return null;
    return buildHighRiskCatalog().byKey[key] || null;
  }

  function isHighRiskZone(placeOrId) {
    if (!placeOrId) return false;
    if (typeof placeOrId === 'string') return Boolean(getZoneDef(placeOrId));
    return Boolean(getZoneDef(placeOrId.ref || placeOrId.code || placeOrId.id));
  }

  function zoneContainment(zone, L) {
    const store = L && L.highRiskZones && L.highRiskZones[zone.id];
    const level = store && Number.isFinite(Number(store.level)) ? Number(store.level) : zone.containmentBase;
    return {
      level,
      base: zone.containmentBase,
      status: containmentStatus(level),
      lastUpdatedDay: store ? (Number(store.lastDay) || 0) : 0,
      breaches: store ? (Number(store.breaches) || 0) : 0,
      lastInvasionDay: store ? (Number(store.lastInvasionDay) || 0) : 0,
      lastEvent: store ? (store.lastEvent || '') : ''
    };
  }

  /**
   * Seleciona o bestiário nativo da própria zona/cultura, respeitando o teto de rank da zona
   * (até SSS onde canônico) e sem nunca cair em fallback genérico para Novo Mundo.
   */
  function nativeBestiaryForZone(idOrCode, opts) {
    const zone = typeof idOrCode === 'object' && idOrCode && idOrCode.kind ? idOrCode : getZoneDef(idOrCode);
    if (!zone) return [];
    const o = opts || {};
    const maxRv = rankValue(o.maxRank || zone.maxRank || 'SSS');
    const minRv = o.minRank ? rankValue(o.minRank) : 0;
    const { list: codexBeasts } = indexOf('CODEX_CRIATURAS', 'bstLen', 'bstById');
    const base60 = (typeof window !== 'undefined' && window.UVP_CODEX_DADOS && window.UVP_CODEX_DADOS.colecoes && Array.isArray(window.UVP_CODEX_DADOS.colecoes.BESTIARY_CATALOG_60))
      ? window.UVP_CODEX_DADOS.colecoes.BESTIARY_CATALOG_60
      : [];
    const withinCap = (b) => b && rankValue(b.tier) <= maxRv && rankValue(b.tier) >= minRv;
    let pool = [];

    if (zone.kind === 'portal_vazio') {
      const isVoidOrigin = (b) => b && (
        b.originZone === 'Cratera da Areia Roxa' ||
        b.originZone === 'O Vazio' ||
        /vazio|cratera|icathia|xersai|xerxareth|nashor|arauto|vastilarva|voidling/i.test(String(b.id || '') + ' ' + String(b.name || '') + ' ' + String(b.island || ''))
      );
      pool = codexBeasts.filter(b => withinCap(b) && norm(b.culture) === 'runeterra' && isVoidOrigin(b));
      if (!pool.length) {
        pool = codexBeasts.filter(b => withinCap(b) && norm(b.culture) === 'runeterra' && b.family === 'Entidades da Fenda Rubra');
      }
    } else if (zone.kind === 'portal_inferno') {
      pool = codexBeasts.filter(b => withinCap(b) && (
        b.originZone === 'Inferno' || b.originZone === 'Portal do Inferno' ||
        b.sea === 'Inferno' || b.sea === 'Portal do Inferno' ||
        b.family === 'Entidades da Fenda Rubra'
      ));
      const baseHell = base60.filter(b => withinCap(b) && (b.sea === 'Inferno' || b.sea === 'Portal do Inferno' || b.family === 'Entidades da Fenda Rubra'));
      const seen = new Set(pool.map(b => b.id));
      baseHell.forEach(b => { if (!seen.has(b.id)) pool.push(b); });
    } else {
      const cNorm = norm(zone.culture);
      const cultPool = codexBeasts.filter(b => withinCap(b) && norm(cleanCultureBase(b.culture)) === cNorm);
      const highTier = cultPool.filter(b => rankValue(b.tier) >= rankValue('A'));
      const sameSeaHigh = highTier.filter(b => b.sea === zone.sea || b.sea === zone.region);
      pool = sameSeaHigh.length >= 2 ? sameSeaHigh : (highTier.length ? highTier : cultPool);
    }

    if (o.biome) {
      const byBiome = pool.filter(b => b.biome === o.biome);
      if (byBiome.length) pool = byBiome;
    }
    const limit = Number(o.limit) > 0 ? Number(o.limit) : pool.length;
    return pool.slice(0, limit);
  }

  /**
   * Avalia deterministicamente se um gatilho periódico de evento/invasão dispara nesta zona no dia dado.
   */
  function evaluateZoneInvasion(idOrCode, day, seed, L) {
    const zone = typeof idOrCode === 'object' && idOrCode && idOrCode.kind ? idOrCode : getZoneDef(idOrCode);
    if (!zone) return null;
    const d = Math.max(1, Math.floor(Number(day) || 1));
    const s = String(seed || 'uvp');
    const cont = zoneContainment(zone, L);
    const slot = hash32('hrz-slot|' + zone.id) % zone.cadenceDays;
    const isPeriodicTick = (d % zone.cadenceDays) === slot;
    const roll = hash32('hrz-inv|' + s + '|' + zone.id + '|' + d) % 100;
    const rankPressure = zone.maxRank === 'SSS' ? 15 : zone.maxRank === 'SS' ? 8 : 0;
    const threshold = Math.max(15, Math.min(95, (100 - cont.level) + rankPressure));
    const triggered = isPeriodicTick && (roll < threshold);
    const beasts = nativeBestiaryForZone(zone);
    const threat = beasts.length ? beasts[hash32('hrz-beast|' + s + '|' + zone.id + '|' + d) % beasts.length] : null;
    const kindLabel = zone.kind === 'portal_vazio' ? 'Invasão do Vazio' : zone.kind === 'portal_inferno' ? 'Brecha da Fenda Rubra' : 'Surto da Zona Perigosa';
    const summary = triggered
      ? kindLabel + ' em ' + zone.name + ' (' + zone.originZone + '): ' + (threat ? threat.name + ' [' + threat.tier + ']' : 'ameaça nativa') + ' furou a contenção.'
      : 'Contenção de ' + zone.name + ' em estado ' + cont.status + ' (' + cont.level + '/100).';
    return {
      triggered,
      isPeriodicTick,
      zoneId: zone.id,
      code: zone.code,
      name: zone.name,
      kind: zone.kind,
      culture: zone.culture,
      sea: zone.sea,
      region: zone.region,
      originZone: zone.originZone,
      maxRank: zone.maxRank,
      containmentLevel: cont.level,
      containmentStatus: cont.status,
      cadenceDays: zone.cadenceDays,
      day: d,
      roll,
      threshold,
      threat: threat ? { id: threat.id, name: threat.name, tier: threat.tier, culture: threat.culture, family: threat.family, originZone: threat.originZone || '' } : null,
      fallbackToNovoMundo: false,
      summary
    };
  }

  function adjustZoneContainment(L, idOrCode, delta, reason, day) {
    const zone = getZoneDef(idOrCode);
    if (!zone) return { ok: false, msg: 'Zona de alto risco desconhecida: ' + idOrCode };
    const store = ensureHighRiskState(L);
    const cur = zoneContainment(zone, L);
    const nextLevel = Math.max(0, Math.min(100, Math.round(cur.level + (Number(delta) || 0))));
    const nextStatus = containmentStatus(nextLevel);
    const rec = {
      level: nextLevel,
      base: zone.containmentBase,
      status: nextStatus,
      lastDay: Number(day) || cur.lastUpdatedDay || 1,
      breaches: cur.breaches + (delta < 0 && nextStatus === 'colapso' ? 1 : 0),
      lastInvasionDay: cur.lastInvasionDay,
      lastEvent: String(reason || (delta >= 0 ? 'Contenção reforçada.' : 'Contenção abalada.'))
    };
    if (store) store[zone.id] = rec;
    return { ok: true, zoneId: zone.id, code: zone.code, containment: rec };
  }

  function stepHighRiskZones(L, day, seed, helpers) {
    const store = ensureHighRiskState(L);
    if (!store) return { checked: 0, invasions: [] };
    const { list } = buildHighRiskCatalog();
    const h = helpers || {};
    const invasions = [];
    for (let i = 0; i < list.length; i++) {
      const zone = list[i];
      const cur = zoneContainment(zone, L);
      if (cur.lastUpdatedDay >= day) continue;
      const ev = evaluateZoneInvasion(zone, day, seed, L);
      if (!ev || !ev.isPeriodicTick) continue;
      if (ev.triggered) {
        const wear = zone.maxRank === 'SSS' ? 7 : zone.maxRank === 'SS' ? 5 : 4;
        const nextLevel = Math.max(0, cur.level - wear);
        store[zone.id] = {
          level: nextLevel,
          base: zone.containmentBase,
          status: containmentStatus(nextLevel),
          lastDay: day,
          breaches: cur.breaches + 1,
          lastInvasionDay: day,
          lastEvent: ev.summary
        };
        invasions.push(ev);
        if (Array.isArray(L.codexMoves)) {
          L.codexMoves.unshift({ day, kind: zone.kind, id: zone.id, name: zone.name, sea: zone.sea, text: ev.summary });
          if (L.codexMoves.length > 60) L.codexMoves.length = 60;
        }
        if (typeof h.writeIslandNote === 'function') {
          h.writeIslandNote(L, zone.code, { day, text: ev.summary, ref: zone.id });
        }
      } else {
        const recover = cur.level < zone.containmentBase ? Math.min(zone.containmentBase, cur.level + 2) : cur.level;
        store[zone.id] = {
          level: recover,
          base: zone.containmentBase,
          status: containmentStatus(recover),
          lastDay: day,
          breaches: cur.breaches,
          lastInvasionDay: cur.lastInvasionDay,
          lastEvent: cur.lastEvent || ev.summary
        };
      }
    }
    return { checked: list.length, invasions };
  }

  function getZoneRuntime(idOrCode, L) {
    const zone = getZoneDef(idOrCode);
    if (!zone) return null;
    const beasts = nativeBestiaryForZone(zone);
    return Object.assign({}, zone, {
      containment: zoneContainment(zone, L),
      nativeBestiaryCount: beasts.length,
      nativeBestiarySample: beasts.slice(0, 5).map(b => ({ id: b.id, name: b.name, tier: b.tier, culture: b.culture }))
    });
  }

  function listHighRiskZones(filter, L) {
    const f = filter || {};
    const { list } = buildHighRiskCatalog();
    const cNorm = f.culture ? norm(f.culture) : '';
    return list
      .filter(z => {
        if (f.kind && z.kind !== f.kind) return false;
        if (f.sea && z.sea !== f.sea) return false;
        if (f.region && z.region !== f.region) return false;
        if (cNorm && !norm(z.culture).includes(cNorm) && !norm(z.parentCulture).includes(cNorm)) return false;
        if (f.maxRank && z.maxRank !== f.maxRank) return false;
        return true;
      })
      .map(z => getZoneRuntime(z.id, L));
  }

  window.UVP_HIGH_RISK_ZONES = Object.freeze({
    version: '1.0.0',
    listZones: (filter, L) => listHighRiskZones(filter, L),
    getZone: (idOrCode, L) => getZoneRuntime(idOrCode, L),
    isHighRiskZone,
    nativeBestiary: (idOrCode, opts) => nativeBestiaryForZone(idOrCode, opts),
    evaluateInvasion: (idOrCode, day, seed, L) => evaluateZoneInvasion(idOrCode, day, seed, L),
    adjustContainment: (L, idOrCode, delta, reason, day) => adjustZoneContainment(L, idOrCode, delta, reason, day),
    stepZones: (L, day, seed, helpers) => stepHighRiskZones(L, day, seed, helpers),
    stats: () => {
      const { list } = buildHighRiskCatalog();
      return {
        total: list.length,
        zonasPerigosas: list.filter(z => z.kind === 'zona_perigosa').length,
        portalVazio: list.filter(z => z.kind === 'portal_vazio').length,
        portalInferno: list.filter(z => z.kind === 'portal_inferno').length
      };
    }
  });

  function stats() {
    const hrz = window.UVP_HIGH_RISK_ZONES.stats();
    return {
      npcs: colecao('CODEX_NPCS').length,
      factions: colecao('CODEX_FACCOES').length,
      crews: colecao('CODEX_TRIPULACOES').length,
      milestones: colecao('CODEX_MARCOS').length,
      events: colecao('CODEX_EVENTOS').length,
      mysteries: colecao('CODEX_MISTERIOS').length,
      items: colecao('CODEX_ITENS').length,
      creatures: colecao('CODEX_CRIATURAS').length,
      techniques: colecao('CODEX_TECNICAS').length,
      specialRules: colecao('CODEX_REGRAS_ESPECIAIS').length,
      sagaTemplates: colecao('CODEX_MOLDES_SAGA').length,
      crewLore: colecao('CODEX_BANDO').length,
      narratorCards: colecao('CODEX_CARTAS_NARRADOR').length,
      highRiskZones: hrz.total
    };
  }

  window.UVP_LORE_MOTOR = Object.freeze({
    version: '2.1.0',
    stats,
    // Pessoas
    findCodexNpc,
    toNpcEntry,
    npcsForScene,
    pickSceneNpc,
    // Facções e tripulações
    factionById,
    crewById,
    stepLiving,
    factionsView,
    crewsView,
    // Marcos e eventos
    stepMilestones,
    milestonesFor,
    eventsFor,
    eventHere,
    eventById,
    formatTemplate,
    // Mistérios
    mysteryById,
    publicMysteryView,
    gmMysteryView,
    islandMysteries,
    nextPublicClue,
    // Parte 2: Itens
    findCodexItem,
    codexItemsPool,
    pickCodexShopItems,
    pickCodexLoot,
    // Parte 2: Criaturas
    findCodexBeast,
    codexBeastsOf,
    beastsForHunt,
    // Parte 2: Técnicas nos caminhos
    findCodexTech,
    codexTechsForSystem,
    codexTechsForPath,
    // Parte 2: Regras especiais
    specialRuleById,
    cultureRuleBySystem,
    listSpecialRules,
    evaluateBearerRules,
    evaluateCombatSpecialRules,
    evaluateCultureMechanics,
    darkinTakeoverState,
    // Zonas de Alto Risco / Fendas
    highRiskZones: window.UVP_HIGH_RISK_ZONES,
    // Moldes de saga (campanha sem fim)
    sagaTemplates,
    sagaTemplateById,
    // Bando: sonhos, passados e falas por classe
    crewDreamLines,
    crewBackstories,
    crewClassLines,
    // Cartas do narrador
    narratorCardsFor
  });
})();
