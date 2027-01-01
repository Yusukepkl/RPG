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
      culture: raw.culture || 'Corsários (One Piece)',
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
    return { factionsMoved, crewsMoved };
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
      revealedTruth: null,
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

  /**
   * Avalia os efeitos ativos em quem carrega/equipa itens com regras especiais do códex.
   * Ex.: quem carrega Petricita perde o poder da fruta (e mana) enquanto carrega;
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
        activeRules.push({ id: rule.id, name: rule.name, reason: 'Carregar Petricita silencia Fruta do Diabo e mana enquanto estiver no corpo ou no baú à mão.' });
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

  /**
   * Função pronta para a luta (UVP_COMBAT_RESOLVER em 0.21.0) consultar regras especiais
   * entre atacante e defensor sem precisar alterar o resolvedor de combate neste PR.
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
    if (defEff.ruleIds.includes('petricita') && (atkSys === 'mana' || atkSys === 'akuma_no_mi')) {
      const pet = specialRuleById('petricita');
      damageMult *= (pet && Number(pet.dampenMult)) || 0.45;
      reasons.push('Petricita do defensor absorve parte do ataque arcano/fruta (não segura golpe físico).');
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

    return {
      damageMult: Math.round(damageMult * 100) / 100,
      cancelsAttackerPower,
      cancelsDefenderPower,
      attackerFatigue: atkEff.fatiguePerTurn,
      attackerSelfDamage: atkEff.selfDamagePerTurn,
      energyDrain: atkEff.energyDrainPerTurn + defEff.energyDrainPerTurn,
      hullWear: Math.max(atkEff.hullWearPerExposure, defEff.hullWearPerExposure),
      cultureRule: cultRule ? { id: cultRule.id, name: cultRule.name, mechanics: cultRule.mechanics } : null,
      attackerEffects: atkEff,
      defenderEffects: defEff,
      reasons
    };
  }

  // ---------------------------------------------------------------------------
  // 9. MOLDES DE SAGA (CODEX_MOLDES_SAGA, pacote 'mundo') -> diretor da campanha sem fim (0.22.0)
  // Só leitura: não escolhe saga nem mexe no save. Quem escolhe é o diretor, pelo estado do mundo.
  // ---------------------------------------------------------------------------

  function copiaMolde(m) {
    return m ? Object.assign({}, m, { stages: (m.stages || []).slice(), links: (m.links || []).slice() }) : null;
  }

  function sagaTemplateById(id) {
    const key = String(id || '').trim().toUpperCase();
    if (!key) return null;
    const { map } = indexOf('CODEX_MOLDES_SAGA', 'sagLen', 'sagById');
    return copiaMolde(map[key] || null);
  }

  /**
   * Moldes de saga, com filtro opcional.
   * @param {{cultura?: string, mar?: string, gatilho?: string, geral?: boolean}} [filtro]
   *   cultura: nome ou começo do nome da cultura ("Corsários"), ou "geral"; mar: nome do mar; gatilho: fama,
   *   dívida, rival, facção, mistério, ferida ou mar; geral: true junta os moldes gerais aos da cultura pedida.
   */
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

  // ---------------------------------------------------------------------------
  // 10. BANDO (CODEX_BANDO, pacote 'mundo'): falas dos sonhos, passados por cultura e falas por classe.
  // Só leitura, para o motor do bando (Vida a bordo, módulo 11) ler depois. {n} é o nome de quem fala.
  // ---------------------------------------------------------------------------

  const MOMENTOS_DE_CLASSE = Object.freeze({
    chegada: 'chegada ao porto', antesLuta: 'antes da luta', depoisLuta: 'depois da luta', ferido: 'ferido',
    avariado: 'navio avariado', fome: 'fome', festa: 'festa', despedida: 'despedida',
    ordemArriscada: 'ordem arriscada', confiancaBaixa: 'confianca baixa'
  });

  function bandoDe(kind) {
    return indexOf('CODEX_BANDO', 'bndLen', 'bndById').list.filter(x => x && x.kind === kind);
  }

  /**
   * Falas de um sonho: fogueira (6), ajuda (4) e os três fins. cultura fica para quando o códex tiver falas próprias
   * de uma cultura; hoje as falas servem a todas.
   */
  function crewDreamLines(dreamId, cultura) {
    const id = norm(dreamId);
    const s = bandoDe('sonho').find(x => norm(x.dream) === id);
    if (!s) return null;
    return { dream: s.dream, of: s.of, label: s.label, culture: cultura || null, fire: s.fire.slice(), help: s.help.slice(), end: Object.assign({}, s.end) };
  }

  /** Passados de uma cultura (nome ou começo do nome), ou todos. Cada um: três partes e um custo. */
  function crewBackstories(cultura) {
    const c = norm(cultura);
    return bandoDe('passado')
      .filter(p => !c || norm(p.culture).startsWith(c))
      .map(p => ({ id: p.id, culture: p.culture, label: p.label, parts: p.parts.slice(), cost: p.cost }));
  }

  /** Falas de uma classe. Com momento (chave ou nome, ex.: 'antesLuta' ou 'antes da luta'), a fala dele; sem, todas. */
  function crewClassLines(classId, momento) {
    const c = bandoDe('classe').find(x => norm(x.classId) === norm(classId));
    if (!c) return null;
    if (momento == null || momento === '') return Object.assign({}, c.lines);
    const m = norm(momento);
    const key = Object.keys(MOMENTOS_DE_CLASSE).find(k => norm(k) === m || MOMENTOS_DE_CLASSE[k] === m);
    return key ? c.lines[key] || null : null;
  }

  // ---------------------------------------------------------------------------
  // 11. CARTAS DO NARRADOR (CODEX_CARTAS_NARRADOR, pacote 'lore') -> pedido do narrador por IA (0.23.0)
  // Até 8 cartas de até 220 letras, só texto público. Só leitura.
  // ---------------------------------------------------------------------------

  const MAX_CARTAS = 8;

  /**
   * Cartas do códex para a cena, na ordem: ilha, pessoas da cena, facções, cultura, mar. No máximo 8.
   * @param {{ilha?: string, faccoes?: string[], pessoas?: string[], cultura?: string, mar?: string}} cena
   *   ilha: código (EB-008); faccoes e pessoas: ids do códex (faccoes aceita também o nome); cultura: nome ou slug; mar: nome.
   */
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

  function stats() {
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
      narratorCards: colecao('CODEX_CARTAS_NARRADOR').length
    };
  }

  window.UVP_LORE_MOTOR = Object.freeze({
    version: '2.0.0',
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
