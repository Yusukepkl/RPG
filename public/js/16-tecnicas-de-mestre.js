// === UVP MODULE 16: TÉCNICAS DE MESTRE (31/12) ===
// As 3.085 técnicas de selo (sistema do alento, cultura Clãs de Selos) e as 120 de feitiçaria
// (Energia Amaldiçoada, Conventos de Barreiras) entram na campanha, como o Jhon pediu ("Renomea elas e
// coloca no jogo na campanha", "classificar, categorizar").
//
// Cada técnica ganha classificação lida pelos motores: sistema, cultura, escola (categoria), tipo (ataque,
// controle, defesa, mobilidade, percepção, suporte, cura, anulação), estágio, rank, elemento, custo, força,
// aulas que pede e quem ensina. A força e o custo seguem a mesma regra das técnicas das culturas
// (CULTURE_TECH_RULES), então nada aqui fica mais forte que o resto.
//
// Como se aprende: só com mestre (UVP_POWER_ENGINE.masterHere: alguém do bando, um amigo na ilha ou a gente
// da cultura, na ilha dela), uma aula por dia, e a técnica nunca passa do estágio do capitão. Herança de
// sangue, olhos de nascença, técnica inata e restrição celestial não se aprendem: o capitão não é herdeiro de
// nada. A técnica aprendida entra em powerSheet.learnedExtra e vale na luta como qualquer outra.
(function initUvpTecnicasDeMestre() {
  'use strict';

  const SISTEMA = Object.freeze({ selos: 'chakra', feiticaria: 'energia_amaldicoada' });
  const CULTURA = Object.freeze({ chakra: 'Clãs de Selos', energia_amaldicoada: 'Conventos de Barreiras' });

  /** Escola (categoria) → tipo de técnica e se dá para aprender. */
  const ESCOLAS = Object.freeze({
    'Arte Furtiva': { kind: 'ataque' }, 'Arte Corporal': { kind: 'ataque' }, 'Arte da Ilusão': { kind: 'controle' },
    'Arte de Selamento': { kind: 'controle' }, 'Arte do Eremita': { kind: 'suporte' }, 'Arte Proibida': { kind: 'ataque' },
    'Arte Divina': { kind: 'ataque' }, 'Invocação': { kind: 'suporte' }, 'Marca e Ferramentas': { kind: 'suporte' },
    'Arte do Olhar': { kind: 'percepcao', heranca: true }, 'Herança de Sangue': { kind: 'ataque', heranca: true }, 'Herança Tripla': { kind: 'ataque', heranca: true },
    'Técnica Inata': { kind: 'ataque', heranca: true }, 'Restrição Celestial': { kind: 'suporte', heranca: true },
    'Expansão de Domínio': { kind: 'controle' }, 'Domínio Simples / Anti-Domínio': { kind: 'defesa' }, 'Energia Amaldiçoada / Voto': { kind: 'suporte' }
  });
  /** O texto da técnica corrige o tipo quando diz claramente outra coisa. */
  const PISTAS = [
    [/\b(cura|curar|cicatriza|estanca|fecha (a |o )?ferid)/i, 'cura'],
    [/\b(anula|desfaz|corta a técnica|sela a reserva|apaga a técnica)/i, 'anulacao'],
    [/\b(barreira|escudo|muralha|apara|bloqueia|couraça)/i, 'defesa'],
    [/\b(salta|desloca|teleport|reaparece|some da vista|corrida|disparada)/i, 'mobilidade'],
    [/\b(enxerga|fareja|rastreia|percebe|sente a presença|lê o fluxo)/i, 'percepcao']
  ];
  /** Rank → estágio e o rank que a tabela de força conhece naquele estágio. */
  const ESTAGIO = Object.freeze({ E: [1, 'D'], D: [1, 'D'], C: [2, 'C'], B: [3, 'B'], A: [4, 'A'], S: [5, 'S'], SS: [5, 'SS'], SSS: [5, 'SSS'] });
  /** Natureza → um dos 8 elementos do jogo (o resto não tem elemento). */
  const ELEMENTO = Object.freeze({
    Fogo: 'fogo', Chama: 'fogo', Calor: 'fogo', Lava: 'fogo', 'Explosão': 'fogo',
    'Água': 'agua', Vapor: 'agua', Gelo: 'gelo', Cristal: 'gelo', Raio: 'raio', Tempestade: 'raio', Magnetismo: 'raio',
    Vento: 'vento', 'Tufão': 'vento', Terra: 'terra', Madeira: 'terra', 'Aço': 'terra', Poeira: 'terra',
    Divino: 'luz', 'Espírito': 'sombra'
  });
  const AULAS_POR_ESTAGIO = 1; // aulas = estágio + 1: de 2 (estágio 1) a 6 (estágio 5)

  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

  function colecao(nome) {
    try { return nome === 'selos' ? (typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []) : (typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []); } catch (e) { return []; }
  }

  /** Nomes que as técnicas das culturas já usam: a técnica de mestre com o mesmo nome não entra de novo. */
  function nomesDaCultura(sysId) {
    const fromCulture = typeof systemCultureTechniques === 'function' ? systemCultureTechniques(sysId) : [];
    const fromSystem = typeof allSystemTechniques === 'function' ? allSystemTechniques(sysId) : [];
    return new Set(fromCulture.concat(fromSystem).map(t => norm(t.name)));
  }

  /**
   * Ficha de jogo de uma técnica antiga.
   * @param {object} rec registro do códex
   * @param {'selos'|'feiticaria'} col
   * @returns {object}
   */
  function classify(rec, col) {
    const systemId = SISTEMA[col];
    const escola = ESCOLAS[rec.category] || { kind: 'ataque' };
    const texto = [rec.desc, rec.cost, rec.limit].join(' ');
    const pista = PISTAS.find(([re]) => re.test(texto));
    const kind = escola.kind === 'ataque' && pista ? pista[1] : escola.kind;
    const rankRaw = String(rec.rank || rec.tier || 'C').toUpperCase();
    const [stage, rank] = ESTAGIO[rankRaw] || ESTAGIO.C;
    const R = typeof CULTURE_TECH_RULES !== 'undefined' ? CULTURE_TECH_RULES : null;
    const power = !R ? 0 : kind === 'ataque' ? ((R.attack[stage] || {})[rank] || 0) : ((R.power[kind] || {})[stage] || 0);
    const cost = R ? Math.round(R.cost[stage] * (R.costMult[kind] || 1)) : stage * 10;
    return {
      id: String(rec.id), name: rec.name, systemId, culture: CULTURA[systemId], school: rec.category || '', kind, stage, rank,
      element: ELEMENTO[rec.nature] || null, nature: rec.nature || '', power, cost,
      learnable: !escola.heranca, lessons: stage + AULAS_POR_ESTAGIO,
      teacher: 'mestre de ' + (systemId === 'chakra' ? 'selos' : 'feitiçaria') + ' (' + CULTURA[systemId] + ') no estágio ' + (stage + 1) + ' ou acima',
      desc: rec.desc || '', limit: rec.limit || '', costText: rec.cost || '', master: true
    };
  }

  let _cache = { len: -1, list: [], byId: new Map() };
  /** Todas as técnicas de mestre já classificadas (vazio enquanto o pacote do códex não chega). */
  function all() {
    const selos = colecao('selos'), feit = colecao('feiticaria');
    const len = selos.length * 10000 + feit.length;
    if (_cache.len === len) return _cache.list;
    const list = selos.map(r => classify(r, 'selos')).concat(feit.map(r => classify(r, 'feiticaria')));
    const dup = { chakra: nomesDaCultura('chakra'), energia_amaldicoada: nomesDaCultura('energia_amaldicoada') };
    list.forEach(t => { if (dup[t.systemId].has(norm(t.name))) t.duplicate = true; });
    _cache = { len, list, byId: new Map(list.map(t => [t.id, t])) };
    return list;
  }

  function byId(id) { all(); return _cache.byId.get(String(id || '').toUpperCase()) || _cache.byId.get(String(id || '')) || null; }
  function list(systemId) { return all().filter(t => !systemId || t.systemId === systemId); }

  function sheet() { return (typeof state !== 'undefined' && state && state.captainCanon && state.captainCanon.powerSheet) || null; }
  function stageOf(sysId) {
    const ps = window.UVP_POWER_ENGINE && window.UVP_POWER_ENGINE.getPowerSheet();
    const s = ps && ps.systems ? ps.systems.find(x => x.id === sysId) : null;
    return s ? Number(s.stage) || 1 : 0;
  }
  function store() {
    if (!state.tecnicasDeMestre || typeof state.tecnicasDeMestre !== 'object') state.tecnicasDeMestre = { aulas: {}, lastDay: null };
    if (!state.tecnicasDeMestre.aulas || typeof state.tecnicasDeMestre.aulas !== 'object') state.tecnicasDeMestre.aulas = {};
    return state.tecnicasDeMestre;
  }
  function today() { return typeof state !== 'undefined' && state ? Number(state.worldDay) || 0 : 0; }

  /** Técnicas aprendidas de um sistema (para a ficha e a luta). */
  function learnedFor(ps, sysId) {
    if (!ps || !Array.isArray(ps.learnedExtra) || !ps.learnedExtra.length) return [];
    return ps.learnedExtra.map(byId).filter(t => t && t.systemId === sysId);
  }

  /**
   * A aula que a cena pode oferecer hoje: a técnica que o capitão está aprendendo, ou uma nova do estágio dele,
   * escolhida pelo dia (sem sorteio na tela). Só com mestre por perto. Só leitura.
   * @returns {{tech: object, master: object, done: number}|null}
   */
  function offer(sceneNumber) {
    const ps = sheet();
    const pe = window.UVP_POWER_ENGINE;
    if (!ps || !pe || !ps.affinityId || !CULTURA[ps.affinityId]) return null;
    if (typeof UVP_PACOTES !== 'undefined' && ps.affinityId === 'chakra' && !UVP_PACOTES.pronto('jutsus')) { UVP_PACOTES.pedir('jutsus'); return null; }
    const st = store();
    if (st.lastDay === today()) return null;
    const master = pe.masterHere(ps.affinityId);
    if (!master) return null;
    const stage = stageOf(ps.affinityId);
    const known = new Set(ps.learnedExtra || []);
    const doing = Object.keys(st.aulas).map(byId).find(t => t && !known.has(t.id) && t.systemId === ps.affinityId);
    if (doing) return { tech: doing, master, done: st.aulas[doing.id] };
    const pool = list(ps.affinityId).filter(t => t.learnable && !t.duplicate && t.stage <= stage && !known.has(t.id));
    if (!pool.length) return null;
    const seed = typeof npcHash32 === 'function' ? npcHash32(String((state.meta && state.meta.campaignSeed) || '') + '|mestre|' + today() + '|' + (sceneNumber || 0)) : today();
    return { tech: pool[seed % pool.length], master, done: 0 };
  }

  /** Um dia de aula. Na última, a técnica entra na ficha. Uma aula por dia, sempre com mestre. */
  function lesson(techId) {
    const t = byId(techId);
    const ps = sheet();
    const pe = window.UVP_POWER_ENGINE;
    if (!t || !ps || !pe) return { ok: false, msg: 'Essa técnica não se aprende agora.' };
    if (!t.learnable) return { ok: false, msg: 'Isso vem do sangue de quem nasce com ela. Não se ensina.' };
    if (ps.affinityId !== t.systemId) return { ok: false, msg: 'Essa técnica é de outro poder.' };
    if (t.stage > stageOf(t.systemId)) return { ok: false, msg: 'O corpo ainda não aguenta essa técnica. Falta estágio.' };
    if ((ps.learnedExtra || []).includes(t.id)) return { ok: false, msg: 'O capitão já sabe essa técnica.' };
    const st = store();
    if (st.lastDay === today()) return { ok: false, msg: 'Uma aula por dia. O resto é cansaço.' };
    const master = pe.masterHere(t.systemId);
    if (!master) return { ok: false, msg: 'Ninguém por perto sabe ensinar isso.' };
    const run = (fn) => (window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function'
      ? (() => { let out = null; const r = window.UVP_TRANSACTION_ENGINE.run({ name: 'Aula de técnica: ' + t.name, engines: ['UVP_POWER_ENGINE'], persist: true, execute: (tx) => (out = fn(tx)) }); return r && r.ok ? (r.result !== undefined ? r.result : out) : (out && out.ok === false ? out : { ok: false, msg: (r && r.error) || 'Aula desfeita.' }); })()
      : fn(null));
    return run((tx) => {
      st.lastDay = today();
      st.aulas[t.id] = (Number(st.aulas[t.id]) || 0) + 1;
      const done = st.aulas[t.id];
      const learned = done >= t.lessons;
      if (learned) {
        if (!Array.isArray(ps.learnedExtra)) ps.learnedExtra = [];
        ps.learnedExtra.push(t.id);
        delete st.aulas[t.id];
      }
      if (tx) tx.queueEvent(learned ? 'MASTER_TECHNIQUE_LEARNED' : 'MASTER_LESSON', { techniqueId: t.id, systemId: t.systemId, lesson: done, of: t.lessons, teacher: master.name || null }, { sourceEngine: 'UVP_POWER_ENGINE' });
      return { ok: true, tech: t, master, done, of: t.lessons, learned };
    });
  }

  /** Classificação de uma técnica para o livro de poderes. */
  function describe(id) {
    const t = byId(id);
    if (!t) return null;
    const tipo = { ataque: 'ataque', controle: 'controle', defesa: 'defesa', mobilidade: 'mobilidade', percepcao: 'percepção', suporte: 'suporte', cura: 'cura', anulacao: 'anulação' }[t.kind] || t.kind;
    return { cultura: t.culture, escola: t.school, tipo, estagio: t.stage, rank: t.rank, elemento: t.element, custo: t.cost, aulas: t.lessons, quemEnsina: t.learnable ? t.teacher : 'ninguém: vem de nascença', aprende: t.learnable };
  }

  window.UVP_TECNICAS_MESTRE = Object.freeze({ version: '1.0.0', classify, all, list, byId, learnedFor, offer, lesson, describe });
})();
