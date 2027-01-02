// === UVP MODULE 01: ESTADO, CATÁLOGOS DE MUNDO, PERSISTÊNCIA & CAMPANHA LONGA ===
// ========
// UMA VIDA DE PIRATA — MUNDO VIVO AUTÔNOMO (CAMPANHA DO 0, MULTICULTURAS)
// Todas as fantasias (Naruto, Jujutsu, Black Clover, X-Men, Marvel/DC...)
// são ILHAS E CULTURAS deste mesmo mundo One Piece (zero multiverso).
// ========
// --------
// CÓDEX ÚNICO: toda a lore do jogo (ilhas, personagens, itens, poderes, bestiário, mistérios,
// facções, tripulações, eras e glossário) vem de docs/lore/codex, gerado em
// public/js/00-codex-dados.js (npm run codex). O código guarda só regras e números.
// --------
/**
 * Pacotes do códex que não entram na abertura (scripts/codex/gerar-codex-json.mjs, PACOTES).
 * - mundo: texto longo das ilhas e dos bandos. Chega sozinho logo depois da primeira tela; toque dado antes espera.
 * - jutsus e lore: só quando uma tela pede (TAB_PACOTES em 08, busca rápida, fichas).
 * - textos: a leitura da enciclopédia (UVP_CODEX_UNICO, em 12).
 * - tecnicas_<sistema>: as técnicas de uma cultura (cultureTechniquePack, em 02). Só a do capitão, ou a que a criação mostra.
 * O texto entra nas mesmas fichas que o jogo já tem na mão: nada é copiado nem recriado.
 */
const UVP_PACOTES = (function () {
  const BASE = '00-codex-dados.js';
  const juntos = new Set();
  /** @type {Map<string, Promise<boolean>>} */
  const pedidos = new Map();
  const naPagina = typeof window !== 'undefined' ? window : {};
  /** Nome do pacote -> variável que o arquivo dele deixa na página. Um pacote de técnicas por cultura. */
  const JANELA = Object.freeze(Object.keys((naPagina.UVP_CODEX_DADOS || { colecoes: {} }).colecoes)
    .filter(col => col.startsWith('TECNICAS_'))
    .reduce((mapa, col) => Object.assign(mapa, { [col.replace('TECNICAS_', 'tecnicas_')]: 'UVP_CODEX_' + col }),
      { mundo: 'UVP_CODEX_MUNDO', jutsus: 'UVP_CODEX_JUTSUS', lore: 'UVP_CODEX_LORE', textos: 'UVP_CODEX_TEXTOS' }));

  /** Refaz as fichas que vieram em colunas: null quer dizer "esta ficha não tem o campo"; coluna vazia espera o pacote. */
  // Coluna de poucos valores vem como {v: valores, i: uma letra por ficha}, o índice do valor (gerar-codex-json.mjs).
  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const coluna = (c) => (c && !Array.isArray(c) && typeof c === 'object' ? Array.from(c.i, l => c.v[LETRAS.indexOf(l)]) : c);
  function abrirColunas() {
    const D = naPagina.UVP_CODEX_DADOS;
    Object.entries((D && D.colunas) || {}).forEach(([col, brutas]) => {
      if (D.colecoes[col]) return;
      const campos = Object.fromEntries(Object.entries(brutas).map(([n, c]) => [n, coluna(c)]));
      const nomes = Object.keys(campos);
      const total = campos[nomes.find(n => Array.isArray(campos[n]))].length;
      D.colecoes[col] = Array.from({ length: total }, (_, i) => {
        const ficha = {};
        nomes.forEach(n => {
          if (!Array.isArray(campos[n])) ficha[n] = campos[n];
          else if (campos[n][i] !== null) ficha[n] = campos[n][i];
        });
        return ficha;
      });
    });
  }

  /** Põe um pacote que já chegou dentro das coleções. false: não chegou, ou é de outra versão do códex. */
  function juntar(nome) {
    if (juntos.has(nome)) return true;
    const D = naPagina.UVP_CODEX_DADOS;
    const P = naPagina[JANELA[nome]];
    if (!D || !P || P.hash !== D.hash) return false;
    Object.entries(P.campos || {}).forEach(([col, campos]) => {
      // null: a ficha não tem o campo (ex.: fruta canônica sem história); o vazio da abertura sai.
      Object.entries(campos).forEach(([campo, valores]) => valores.forEach((v, i) => { if (v === null) delete D.colecoes[col][i][campo]; else D.colecoes[col][i][campo] = v; }));
    });
    Object.entries(P.listas || {}).forEach(([col, lista]) => lista.forEach(x => D.colecoes[col].push(x)));
    Object.assign(D.lore, P.lore || {});
    juntos.add(nome);
    return true;
  }

  function baixar(nome) {
    const base = typeof document !== 'undefined' ? document.querySelector('script[src*="' + BASE + '"]') : null;
    if (!base) return Promise.resolve(false);
    return new Promise(done => {
      const tag = document.createElement('script');
      const fim = ok => {
        if (!ok) { pedidos.delete(nome); tag.remove(); }
        // O local atual é uma cópia da ilha: refeita com o texto que chegou.
        if (ok && nome === 'mundo') UVP_SLICES.setAtlas(ALL_ISLANDS);
        done(ok);
      };
      tag.onload = () => fim(juntar(nome));
      tag.onerror = () => fim(false);
      tag.src = base.getAttribute('src').replace(BASE, 'codex/' + nome + '.js');
      document.head.appendChild(tag);
    });
  }

  /**
   * Baixa os pacotes que faltam, cada um uma vez só. Se falhar, o próximo pedido tenta de novo.
   * @param {...string} nomes
   * @returns {Promise<boolean>} true quando todos estão prontos
   */
  function pedir(...nomes) {
    return Promise.all(nomes.map(nome => {
      if (juntos.has(nome)) return true;
      if (!pedidos.has(nome)) pedidos.set(nome, baixar(nome));
      return pedidos.get(nome);
    })).then(res => res.every(Boolean));
  }

  /** @param {...string} nomes @returns {boolean} */
  function pronto(...nomes) { return nomes.every(nome => juntos.has(nome)); }
  /** @param {string} nome @returns {boolean} pedido no ar, sem resposta ainda */
  function pedindo(nome) { return pedidos.has(nome) && !juntos.has(nome); }

  abrirColunas();
  // Pacote que já veio na página (testes em VM) entra antes de o jogo ler a primeira coleção.
  Object.keys(JANELA).forEach(juntar);
  return Object.freeze({ pedir, pronto, pedindo, juntar });
})();
if (typeof window !== 'undefined') window.UVP_PACOTES = UVP_PACOTES;

/** Lista de uma coleção do códex, na ordem em que o jogo sempre usou. */
function codexColecao(nome) {
  const dados = (typeof window !== 'undefined' && window.UVP_CODEX_DADOS) || null;
  const lista = dados && dados.colecoes ? dados.colecoes[nome] : null;
  if (!Array.isArray(lista)) throw new Error('Códex único sem a coleção ' + nome + ': rode npm run codex.');
  return lista;
}
/** Congela a lista e tudo dentro dela (para catálogos que o jogo nunca muda). */
function codexCongelar(valor) {
  if (valor && typeof valor === 'object' && !Object.isFrozen(valor)) {
    Object.values(valor).forEach(codexCongelar);
    Object.freeze(valor);
  }
  return valor;
}
/** Base canônica (UVP_EXPANSAO_COLOSSAL.db) remontada do códex, com as chaves na ordem de sempre. */
function codexBaseCanonica() {
  const meta = codexColecao('DB.meta')[0] || {};
  const ordem = ['version', 'campaignYear', 'harmonization', 'eras', 'religions', 'propaganda', 'lostTech', 'locations', 'routes', 'npcs', 'chars', 'powerSystems', 'goldenRules', 'scalingAxes', 'passives', 'techniques', 'evolutionTrees', 'items', 'organizations', 'events', 'antagonists', 'dramaArcs', 'mysteries', 'economyTable', 'economyRules', 'causalChains', 'glossary'];
  const db = {};
  ordem.forEach(k => { db[k] = Object.prototype.hasOwnProperty.call(meta, k) ? meta[k] : codexColecao('DB.' + k); });
  return db;
}

const STORAGE_KEY = 'uma_vida_de_pirata_mundo_vivo_v2';
const CURRENT_SCHEMA_VERSION = 4;

/**
 * Travas de história retiradas em 20/12 (pedido do Jhon): ordem fixa de recrutas, nomes fixos de
 * bando e navio, capítulos e arcos fixos, supernovas, Manopla única, Haki só tarde e poderes raros
 * no começo. A história agora flui pela narração. migrateStateSchema apaga estas chaves de saves antigos.
 */
const RETIRED_STORY_LOCKS = Object.freeze(["antiInfiniteArc", "noEarlyHaki", "santaIreneNoCloseArc", "arcFiniteWithProgress", "dialogueAlwaysProgressesQuest", "noInitialShip", "initialRecruitOrderLocked", "supernovaMax3PlayerMax2Rivals", "supernovaEqualEvolution", "uniqueEnergyGauntletOnlyOne", "hakiLearnedLaterArc", "calmSeaRarePowersEarly", "crewNameLockedFantasmaDasChamas", "shipNameLockedLavender", "captainCanonAndNavigatorWeekFriend", "conquerorsHakiWeakBurstInEastBlue"]);

/** Risco de vazar com que todo segredo novo começa (sobe a cada pulso do mundo). */
const SECRET_BASE_RISK = 10;

/** Trava renomeada: o teto de 4 combatentes saiu; o limite de 12 tripulantes fica. */
const RENAMED_LOCKS = Object.freeze({ maxCrew12MaxCombat4: 'maxCrew12' });

/** Travas de campanha longa (aplicadas por ensureLongCampaignSystems). */
const LONG_CAMPAIGN_LOCKS = Object.freeze({
  antiSpoilerFogOfWar: true,
  persistentInjuryLock: true,
  seaEconomyScalingLock: true,
  delayedConsequenceLock: true,
  crewRelationGraphLock: true,
  sceneAudioQueueLock: true,
  autoArcSnapshotDiffLock: true
});

/** Nome do bando para telas e textos; vazio até a narração (ou o jogador) dar um nome. */
function crewDisplayName(st) {
  const s = st || (typeof state !== 'undefined' ? state : null);
  return (s && s.meta && String(s.meta.crewName || '').trim()) || 'Bando sem nome';
}

/** Nome do capitão para telas e textos (o que o jogador escolheu na criação). */
function captainDisplayName(st) {
  const s = st || (typeof state !== 'undefined' ? state : null);
  return (s && s.meta && String(s.meta.captainName || '').trim()) || 'Capitão';
}

/** Nome do navio para telas e textos; o capitão começa sem navio próprio. */
function shipDisplayName(st) {
  const s = st || (typeof state !== 'undefined' ? state : null);
  return (s && s.meta && String(s.meta.shipName || '').trim()) || 'Sem navio próprio';
}

/** O capitão tem navio próprio? A fonte é o nome do navio (state.meta.shipName), escrito por UVP_VOYAGE_ENGINE. */
function hasOwnShip(st) {
  const s = st || (typeof state !== 'undefined' ? state : null);
  return Boolean(s && s.meta && String(s.meta.shipName || '').trim());
}

let _uvpCanonLocksExpected = 0;
/**
 * Quantas travas canônicas um estado completo deve ter: as do estado vazio, as de campanha longa
 * e as do contrato narrativo (06). Fonte única para telas, auditorias e testes (antes era 76 fixo).
 */
function canonLocksExpected() {
  if (_uvpCanonLocksExpected) return _uvpCanonLocksExpected;
  const keys = new Set(Object.keys(createEmptyState().locks || {}));
  Object.keys(LONG_CAMPAIGN_LOCKS).forEach(k => keys.add(k));
  if (typeof NARRATIVE_CONTRACT_LOCKS !== 'undefined') Object.keys(NARRATIVE_CONTRACT_LOCKS).forEach(k => keys.add(k));
  else return keys.size;
  _uvpCanonLocksExpected = keys.size;
  return _uvpCanonLocksExpected;
}

const PRO_IDB_NAME = 'uma-vida-de-pirata-db';
const PRO_IDB_STORE = 'saves';
/**
 * Chaves únicas de save (Pacote D). Há um só banco IndexedDB (PRO_IDB_NAME, loja PRO_IDB_STORE)
 * e um só formato de slot: `uvp_slot_N` com envelope __uvpSlotEnvelope, no localStorage e no
 * IndexedDB. Os formatos antigos (`<STORAGE_KEY>_slot_N`, `uvp_v4_slot_N` e o banco `uvp_db_v2`)
 * só são lidos por UVP_PERSISTENCE.migrateLegacySaves(), que os converte e apaga.
 */
const UVP_SAVE_KEYS = Object.freeze({
  main: STORAGE_KEY,
  lastGood: STORAGE_KEY + '_last_good',
  preReset: STORAGE_KEY + '_pre_reset',
  corruptedBackup: STORAGE_KEY + '_corrupted_backup',
  preResetSnapshot: 'uvp_pre_reset_backup',
  idbName: PRO_IDB_NAME,
  idbStore: PRO_IDB_STORE,
  defaultSlots: Object.freeze([1, 2, 3]),
  /** Chave única do slot N (localStorage e IndexedDB). */
  slot(n) { return 'uvp_slot_' + n; },
  /** Chaves antigas do slot N, lidas só na migração. */
  legacySlotKeys(n) { return [STORAGE_KEY + '_slot_' + n, 'uvp_v4_slot_' + n]; },
  /** Bancos IndexedDB antigos, apagados na migração. */
  legacyIdbNames: Object.freeze(['uvp_db_v2'])
});
if (typeof window !== 'undefined') window.UVP_SAVE_KEYS = UVP_SAVE_KEYS;
const _UVP_PERSISTENCE_BOOT = {
  source: 'init',
  needsIdbRecovery: false,
  idbRecoveryPending: false,
  recoveredFromIdb: false,
  recoveredFromKey: null,
  corruptedBackupSaved: false,
  migratedFrom: null,
  lastError: null,
  completed: false
};
let _uvpPendingIdbPromises = [];
function _uvpTrackIdb(p) {
  if (!p || typeof p.then !== 'function') return p;
  _uvpPendingIdbPromises.push(p);
  const cleanup = () => {
    const idx = _uvpPendingIdbPromises.indexOf(p);
    if (idx !== -1) _uvpPendingIdbPromises.splice(idx, 1);
  };
  p.then(cleanup, cleanup);
  return p;
}
function _uvpComputeFnv1a(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return 'CHK-' + ((h >>> 0).toString(16).toUpperCase().padStart(8, '0'));
}

const VOICE_STAGES = ['Neural PT-BR Local', 'Kitsune', 'Piper', 'Kokoro', 'Chatterbox'];
/**
 * As 12 tradições do mundo único (uma por universo; docs/lore/codex/ilhas/mapa-e-ilhas.md, seção 2).
 * São culturas de ilhas e clãs deste oceano, nunca outros universos. A primeira é a cultura
 * comum do mar; as demais têm terra natal e presença por região (ISLAND_TRADITIONS, abaixo).
 */
const CULTURES = ['Corsários', 'Clãs de Selos', 'Conventos de Barreiras', 'Reinos de Grimórios', 'Dojôs da Lâmina Espiritual', 'Guildas de Caçadores', 'Serras da Respiração', 'Ilhas-Templo de Ki', 'Fortalezas do Ferro Negro', 'Oficinas da Troca', 'Atóis dos Despertos', 'Portos de Detetives'];

/** Nomes antigos de cultura (saves anteriores) → tradição atual. */
const LEGACY_CULTURE_MAP = Object.freeze({
  'One Piece (Clássica)': 'Corsários',
  'Corsários (One Piece)': 'Corsários',
  'Shinobi (Naruto)': 'Clãs de Selos',
  'Clãs de Selos (Naruto)': 'Clãs de Selos',
  'Feitiçaria/Maldições (Jujutsu)': 'Conventos de Barreiras',
  'Conventos de Barreiras (Jujutsu)': 'Conventos de Barreiras',
  'Grimório/Magia (Black Clover)': 'Reinos de Grimórios',
  'Reinos de Grimórios (Black Clover)': 'Reinos de Grimórios',
  'Dojôs da Lâmina Espiritual (Bleach)': 'Dojôs da Lâmina Espiritual',
  'Guildas de Caçadores (Hunter x Hunter)': 'Guildas de Caçadores',
  'Serras da Respiração (Demon Slayer)': 'Serras da Respiração',
  'Ilhas-Templo de Ki (Dragon Ball)': 'Ilhas-Templo de Ki',
  'Fortalezas do Ferro Negro (Berserk)': 'Fortalezas do Ferro Negro',
  'Mutante/Linhagem (X-Men)': 'Atóis dos Despertos',
  'Mutante/Linhagem (X-Men / Marvel)': 'Atóis dos Despertos',
  'Atóis dos Despertos (X-Men / Marvel)': 'Atóis dos Despertos',
  'Vigília/Heroica (Marvel/DC)': 'Portos de Detetives',
  'Portos de Detetives (DC / Vertigo)': 'Portos de Detetives',
  'Alquimia/Espada (Outras)': 'Oficinas da Troca',
  'Oficinas da Troca (Fullmetal Alchemist)': 'Oficinas da Troca'
});

/**
 * Converte um nome de cultura (atual ou de save antigo) para a tradição atual.
 * @param {string} name
 * @returns {string}
 */
function normalizeCulture(name) {
  const n = String(name || '').trim();
  if (CULTURES.includes(n)) return n;
  return LEGACY_CULTURE_MAP[n] || CULTURES[0];
}

/**
 * Nome com que a cultura entrava nas sementes antes de perder o nome da obra. Os lugares de cada ilha saem
 * desta semente: com o nome novo, a ilha de um save antigo mudaria de taberna, de beco e até de número de lugares.
 * @param {string} name
 * @returns {string}
 */
function cultureSeedLabel(name) {
  const c = String(name || '');
  return Object.keys(LEGACY_CULTURE_MAP).find(k => k.startsWith(c + ' (')) || c;
}

const VOICE_POOL = [
  { actor: 'Rafael Nogueira', timbre: 'Masculina jovem firme' },
  { actor: 'Camila Duarte', timbre: 'Feminina média vibrante' },
  { actor: 'Marcos Brandão', timbre: 'Masculina grave serena' },
  { actor: 'Beatriz Monteiro', timbre: 'Feminina suave firme' },
  { actor: 'Lucas Ferraz', timbre: 'Masculina média-seca' },
  { actor: 'Sofia Queiroz', timbre: 'Feminina ágil analítica' },
  { actor: 'Bruno Tavares', timbre: 'Masculina clara ágil' },
  { actor: 'Diego Salgado', timbre: 'Masculina jovem leve' },
  { actor: 'Henrique Valente', timbre: 'Masculina grave prática' },
  { actor: 'Juliana Campos', timbre: 'Feminina baixa cautelosa' },
  { actor: 'Ricardo Azevedo', timbre: 'Masculina polida' },
  { actor: 'Helena Vasconcelos', timbre: 'Feminina madura firme' },
  { actor: 'Antônio Lacerda', timbre: 'Masculina rouca pausada' },
  { actor: 'Thiago Moura', timbre: 'Masculina tensa direta' },
  { actor: 'César Alencar', timbre: 'Masculina profunda' }
];

const RANDOM_EVENTS_POOL = [
  // Eventos comuns / ativos no dia a dia do mar (combate, inimigo, tripulante, aliado)
  { kind: 'combate', weight: 26, label: 'Combate', title: 'Choque curto sem dados', desc: 'Um bote hostil ou patrulha menor cruza a rota e exige resposta imediata.', effect: (st) => { if (st.currentScene) { st.currentScene.combatState = { active: true, enemy: 'Escolta menor hostil', position: 'Flanco de bombordo, distância curta', cover: 'Amurada e caixotes', bodyCost: 'Cansaço leve e arranhões', escapePrice: 'Soltar vela e deixar rastro' }; } st.meta.hull = Math.max(20, st.meta.hull - 3); st.meta.berries += 4000; return 'Combate curto registrado (+4.000 B$ de saque, -3% casco)'; } },
  { kind: 'inimigo', weight: 20, label: 'Inimigo', title: 'Olheiro de facção na rota', desc: 'Um vigia observa a bandeira e avisa a facção mais próxima.', effect: (st) => { const lw = (typeof window !== 'undefined') ? window.UVP_LIVING_WORLD : null; const r = lw && typeof lw.sightingByTopFaction === 'function' ? lw.sightingByTopFaction('Olheiro marcou a bandeira do bando') : null; return r ? `Calor +1 em ${r.name}` : 'O olheiro some no nevoeiro.'; } },
  { kind: 'tripulante', weight: 18, label: 'Tripulante Novo', title: 'Andarilho buscando embarque', desc: 'Alguém capaz pede vaga com sonho próprio e limite real.', effect: (st) => { const eng = (typeof window !== 'undefined') ? window.UVP_PROCEDURAL_ENGINE : null; if (!eng || typeof eng.generateCrewCandidate !== 'function') return 'Ninguém pediu vaga hoje.'; if (!window.UVP_CREW_ENGINE.meetReady()) return 'Ninguém pediu vaga hoje.'; const r = eng.generateCrewCandidate({ salt: 'mundo-vivo-' + (st.worldDay || 1), classId: window.UVP_CREW_ENGINE.wantedClass('mundo') }); return (r && r.ok && r.candidate) ? `${r.candidate.name} (${r.candidate.role}) procura embarque; o convite acontece numa cena.` : 'Ninguém com função que caiba no bando pediu vaga.'; } },
  { kind: 'aliado', weight: 14, label: 'Aliado', title: 'Informante discreto', desc: 'Um contato oferece informação útil e entra para a rede do bando.', effect: (st) => {
    // Gente de verdade do lugar (gerador do Pacote N), não "Aliado #n": nome, ofício e relação +4.
    const seq = (st.npcs || []).length + 1;
    const rnd = npcRng('aliado|' + st.worldDay + '|' + seq);
    const prof = rollProceduralNpc(rnd, { place: (st.currentIsland && st.currentIsland.sea) || st.meta.sea || 'Mar do Leste', forceKind: 'civil', ageGroup: 'adulto', avoidName: st.meta.captainName });
    const rec = npcRecordFrom(prof, { id: 'PROC-NPC-ALIADO-' + st.worldDay + '-' + seq, day: st.worldDay, island: st.meta.location || '', memoryNote: `Passou informação útil ao bando no dia ${st.worldDay}; pode voltar.` });
    rec.relationScore = 4; rec.relation = npcRelationLabel(4); rec.role = 'Informante';
    st.npcs.push(rec);
    return `Novo contato no Dossiê: ${rec.name}, ${rec.profession || 'informante'} (voz ${rec.voiceActor || 'a definir'})`;
  } },
  // Contratempos curtos (apenas dentro de arco ativo)
  { kind: 'ruim', weight: 7, arcOnly: true, label: 'Contratempo (Curto)', title: 'Rajada rápida no cordame', desc: 'Contratempo curto dentro do arco: pequeno atraso e desgaste leve.', effect: (st) => { st.meta.hull = Math.max(25, st.meta.hull - 4); return '-4% casco (efeito curto)'; } },
  { kind: 'ruim', weight: 6, arcOnly: true, label: 'Contratempo (Curto)', title: 'Parte da ração molhou', desc: 'Perda pequena e passageira durante o arco atual.', effect: (st) => { st.meta.supplies = Math.max(15, st.meta.supplies - 5); return '-5% mantimentos (efeito curto)'; } },
  // Recompensas BOAS e ITENS NOVOS: RAROS!
  { kind: 'boa', weight: 5, label: 'Recompensa Boa (Rara)', title: 'Carga perdida à deriva', desc: 'Achado raro no mar: caixote vedado com mantimentos intactos e berries.', effect: (st) => { st.meta.berries += 15000; st.meta.supplies = Math.min(100, st.meta.supplies + 10); return '+15.000 B$ e +10% mantimentos'; } },
  { kind: 'item', weight: 4, label: 'Item Novo (Raro)', title: 'Achado raro no mar', desc: 'Um baú raro traz uma peça do catálogo, com rank dentro da faixa do mar onde o navio está.', effect: (st) => { const eq = (typeof window !== 'undefined') ? window.UVP_EQUIPMENT_ENGINE : null; const got = eq ? eq.grantSeaFind('dia' + st.worldDay + '|cena' + ((st.meta && st.meta.sceneNumber) || 0)) : null; return (got && got.ok) ? `Novo item no baú do capitão: ${got.name} (rank ${got.rank})` : 'O baú só tinha madeira podre e sal.'; } }
];

function createEmptyState() {
  return {
    started: false,
    worldDay: 1,
    autoTickEnabled: false,
    autoTickSec: 25,
    meta: {
      campaign: 'Uma Vida de Pirata',
      crewName: '',
      captainName: '',
      // Escolhas da criação (PACE_RULES em 02). Save de antes delas abre com estes valores.
      pace: 'lento',
      crewDeath: false,
      shipName: '',
      startingSea: 'Mar do Leste',
      chapter: 1,
      sceneNumber: 0,
      location: '',
      objective: 'Configurar a campanha do zero ou deixar o Mundo Vivo pulsar antes de zarpar.',
      mode: 'docked',
      timeStatus: 'Sem salto de tempo sem ordem expressa',
      berries: 0,
      totalBounty: 0,
      hull: 100,
      supplies: 100,
      weather: 'Brisa marítima',
      sea: 'Mar estável',
      logPose: 'Nenhum',
      voiceStage: 'Neural PT-BR Local',
      noDiceMode: true
    },
    arc: {
      name: '',
      activePoint: 0,
      canClose: false,
      activeMissionCap: 10,
      activeMysteryCap: 10,
      grandLineUnlocked: false,
      points: []
    },
    currentScene: null,
    crew: [],
    crewLife: [],
    crewRoutines: [],
    playerCrewHistory: [],
    injuries: [],
    shipParts: { casco: 100, mastro: 100, leme: 100, canhoes: 100, polvora: 20, madeira: 10 },
    routeWeather: [
      { sea: 'Mar do Leste', weather: 'Brisa leve', current: 'Normal', effect: 'Viagem estável' },
      { sea: 'Mar do Oeste', weather: 'Neblina costeira', current: 'Lateral', effect: 'Visibilidade baixa' },
      { sea: 'Mar do Norte', weather: 'Vento frio', current: 'Forte', effect: 'Exige madeira e abrigo' },
      { sea: 'Mar do Sul', weather: 'Calor úmido', current: 'Normal', effect: 'Risco de estrago em ração' },
      { sea: 'Grande Linha', weather: 'Instável', current: 'Anômala', effect: 'Exige Ponteiro de Rota' },
      { sea: 'Novo Mundo', weather: 'Tempestade frequente', current: 'Violenta', effect: 'Risco severo ao casco/mastro' }
    ],
    epithets: [],
    secrets: [
      { id: 'sec-1', title: 'Rota segura usada no início da campanha', risk: 15, leaked: false, note: 'Pode vazar se houver testemunha viva ou boato distorcido.' }
    ],
    timelineSnapshots: [],
    sceneHistory: [],
    sceneTimeHour: '06:00',
    oaths: [],
    debts: [],
    naturalDisasters: [],
    specialAmmo: { incendiarias: 6, redes: 3, arpoes: 4, contencao: 2 },
    reputationAxes: { fame: 0, infamy: 0, streetCred: 0, honor: 50 },
    navalBattle: { active: false, enemy: 'Escolta Pirata Menor', enemyHull: 100, distance: 'Média', wind: 'Lateral', fire: false, flooding: 0, targetPart: 'Casco', log: [] },
    blackMarketLots: [
      { id: 'bm-1', item: 'Mapa rasgado de Ilha Secreta', price: 22000, kind: 'Mapa', note: 'Fragmento #1 para revelar ilha oculta.' },
      { id: 'bm-2', item: 'Tinta e pergaminho de selo shinobi', price: 14000, kind: 'Cultura', note: 'Uso único para técnicas de selo.' },
      { id: 'bm-3', item: 'Kit cirúrgico de emergência', price: 9500, kind: 'Saúde', note: 'Necessário para tratar ferimentos reais.' },
      { id: 'bm-4', item: 'Lâmina comum de aço escuro', price: 45000, kind: 'Arma', note: 'Resistente; não é Meitō nem possui Haki.' }
    ],
    prisonersList: [],
    bestiary: [
      { name: 'Rei dos Mares (rumor)', sea: 'Grande Linha', tier: 'S', weakness: 'Canhão pesado / fuga rápida', seen: false },
      { name: 'Espírito Amaldiçoado de Cais (rumor)', sea: 'Mar do Leste', tier: 'B', weakness: 'Fogo, selo ou arma especial', seen: false },
      { name: 'Fera Blindada da Névoa (rumor)', sea: 'Mar do Oeste', tier: 'A', weakness: 'Mira em articulação e distância', seen: false }
    ],
    glossary: [
      { term: 'Fruta do Diabo', def: 'Frutas raras que concedem poder ao custo de perder a capacidade de nadar e fraqueza à Pedra do Mar.' },
      { term: 'Ponteiro de Rota', def: 'Bússola magnética indispensável para navegar na Grande Linha e no Novo Mundo.' },
      { term: 'Pedra do Mar', def: 'Pedra que anula usuários de Fruta do Diabo em contato físico.' },
      { term: 'Selo dos Clãs', def: 'Ofício raro de certas ilhas deste mesmo mundo; exige aprendizado e fôlego.' },
      { term: 'Voto dos Conventos', def: 'Pacto com restrição real em troca de desempenho maior.' },
      { term: 'Grimório dos Reinos', def: 'Livro antigo vinculado à cultura de arquipélagos isolados.' },
      { term: 'Dom dos Despertos', def: 'Traço hereditário que sofre preconceito social e vigilância da Marinha.' }
    ],
    bountyBoard: [
      { id: 'bnt-1', target: 'Capitão Bruma Negra', reward: 18000000, tier: 'B', sea: 'Mar do Leste', status: 'ativo', note: 'Cartaz do Morgans: saqueou comboios mercantes perto de Shells Town.' },
      { id: 'bnt-2', target: 'Corretor Vane (Lâminas do Selo)', reward: 45000000, tier: 'A', sea: 'Mar do Oeste', status: 'ativo', note: 'Procurado por contrabando de selos shinobi.' },
      { id: 'bnt-3', target: 'Garrincha de Ferro', reward: 9500000, tier: 'C', sea: 'Mar do Sul', status: 'ativo', note: 'Desertores da Marinha escondidos em enseada sem lei.' },
      { id: 'bnt-4', target: 'Corsária Nyx', reward: 120000000, tier: 'S', sea: 'Grande Linha', status: 'em caçada', note: 'Caçada por duas tripulações rivais e uma fragata.' }
    ],
    crewMorale: { morale: 78, loyalty: 82, fatigue: 15, mutinyRisk: 'Baixo', rationsPerDay: 2, log: ['Tripulação iniciada com disposição estável.'] },
    marineHeat: { level: 1, label: 'Vigilância Local', patrolAlert: 'Baixo', lastIncident: 'Nenhum incidente grave registrado.', log: ['Porto atual monitorando embarcações de pequeno porte.'] },
    survivalState: { water: 85, rations: 80, weather: 'Céu Aberto', stormRisk: 15, log: ['Suprimentos de convés conferidos no início da campanha.'] },
    advancedSystems: {
      // 1-7: Culturas & Poderes
      fruitMastery: { name: 'Despertar & Maestria da Fruta do Diabo', group: 'Culturas & Poderes', status: 'ativo', detail: 'Estágios lentos de domínio com custo físico real.' },
      specialWeapons: { name: 'Armas Especiais & Forja (E–SSS)', group: 'Culturas & Poderes', status: 'ativo', count: 2, detail: 'Meitō, aço escuro comum e ferramentas amaldiçoadas com peso e manutenção.' },
      shinobiSeals: { name: 'Selos & Técnicas Shinobi (Naruto)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Exige mestre ou pergaminho raro; consome fôlego.' },
      cursedVows: { name: 'Energia Amaldiçoada, Votos & Barreiras (Jujutsu)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Pactos com preço real e áreas fechadas em portos.' },
      grimoires: { name: 'Grimórios & Anti-Magia Rara (Black Clover)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Livros únicos ligados à ilha de origem.' },
      mutantFactor: { name: 'Fator Mutante & Preconceito (X-Men)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Linhagens incomuns sofrem risco social real.' },
      fightingStyles: { name: 'Estilos de Luta (Haki travado)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Boxe naval, esgrima de vento, tiro técnico e Impacto.' },
      // 8-14: Política, Economia & Mundo Vivo
      cipherPol: { name: 'Governo Mundial & Polícia Secreta do Governo', group: 'Política & Economia', status: 'vigilante', heat: 1, detail: 'Investiga tecnologias proibidas e emite ordens vivas.' },
      impelDown: { name: 'Impel Down / Prisões & Fugas', group: 'Política & Economia', status: 'ativo', inmates: 0, detail: 'Captura real em derrota sem game over fácil.' },
      blackMarket: { name: 'Leilões Clandestinos & Mercado Negro', group: 'Política & Economia', status: 'aberto', lots: 2, detail: 'Disputa de frutas, mapas e lâminas entre facções.' },
      tradeBlockades: { name: 'Rotas Comerciais & Bloqueios', group: 'Política & Economia', status: 'estável', blocked: 0, detail: 'Guerras fecham estreitos e sobem preços.' },
      fleetsAlliances: { name: 'Frotas, Alianças & Traições', group: 'Política & Economia', status: 'ativo', alliances: 0, detail: 'Bandos menores podem jurar aliança ou trair.' },
      territoryWar: { name: 'Guerra de Território & Pós-Batalha', group: 'Política & Economia', status: 'ativo', wars: 0, detail: 'Ilha que muda de dono altera imposto, postura e segurança.' },
      crewCode: { name: 'Bandeira, Código & Lei Interna', group: 'Política & Economia', status: 'ativo', morale: 85, detail: 'Quebrar a própria palavra gera perda de moral ou motim.' },
      // 15-20: Combate, Sobrevivência & Narrativa
      navalCombat: { name: 'Combate Naval Completo', group: 'Combate & Narrativa', status: 'standby', detail: 'Distância, vento, ângulo de canhão, abordagem e incêndio.' },
      stealth: { name: 'Furtividade, Disfarce & Reconhecimento', group: 'Combate & Narrativa', status: 'discreto', detail: 'Navegar sem bandeira, barulho, luz e leitura de cartaz.' },
      prisoners: { name: 'Prisioneiros, Interrogatório & Resgate', group: 'Combate & Narrativa', status: 'ativo', count: 0, detail: 'Prisioneiros a bordo consomem comida e geram risco.' },
      comms: { name: 'Comunicação (Den Den Mushi / Cartas)', group: 'Combate & Narrativa', status: 'ativo', delay: 'Normal', detail: 'Mensagens com atraso real e risco de interceptação.' },
      enemyLearning: { name: 'Contra-medidas & Inimigos que Aprendem', group: 'Combate & Narrativa', status: 'ativo', notes: 0, detail: 'Marinha e caçadores se adaptam a técnicas repetidas.' },
      destinyCards: { name: 'Cartas de Destino (Longo Prazo)', group: 'Combate & Narrativa', status: 'ativo', seeds: 2, detail: 'Sementes plantadas hoje que florescem 20–50 cenas depois.' }
    },
    recruitCandidates: [],
    shipInventory: [
      { id: 'inv-1', item: 'Água doce e ração básica', qty: 10, note: 'Consumo diário da tripulação' },
      { id: 'inv-2', item: 'Kit de reparo simples', qty: 3, note: 'Conserto emergencial de casco' }
    ],
    quests: [],
    mysteries: [],
    deadlines: [],
    morgansNews: [],
    rumors: [],
    delayedConsequences: [],
    narratorLines: {}, // frases que o narrador disse há pouco: marca -> número da cena (freshLine, 07)
    regionReputations: [
      { region: 'Mar do Leste', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'Mar do Oeste', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'Mar do Norte', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'Mar do Sul', score: 0, stance: 'Desconhecido', heat: 0 }
    ],
    // Facções e assentos vêm das fichas do módulo 02 (FACTION_SHEETS, SHICHIBUKAI_SEATS, YONKOU_SEATS),
    // montados por UVP_ENGINES_V6.ensureState (mundo vivo, Pacote V). Bandos: ajustes da seção 11.5
    // de faccoes-e-bandos.md (o Ruivo é o assento 1 dos Imperadores; a Esquadra do Casco Torto são das Ordens do Grimório).
    factions: [],
    otherCrews: [
      { id: 'oc-2', name: 'Piratas do Coração (real)', origin: 'Real / Inspirada', captain: 'Lúcio Alencar (rumor)', sea: 'Grande Linha', culture: 'Corsários', tier: 'S', power: 78, members: 8, bounty: 500000000, clock: 1, maxClock: 5, status: 'Movimento discreto por rotas frias.' },
      { id: 'oc-4', name: 'Lâminas da Maré Verde (original)', origin: 'Original', captain: 'Tobias Arn (original)', sea: 'Mar do Norte', culture: 'Fortalezas do Ferro Negro', tier: 'B', power: 54, members: 6, bounty: 120000000, clock: 2, maxClock: 5, status: 'Evitando bloqueios da Marinha.' },
      { id: 'oc-5', name: 'Corsários da Névoa Maldita (mista)', origin: 'Mista / Original', captain: 'Capitã Vespera (original)', sea: 'Mar do Leste', culture: 'Conventos de Barreiras', tier: 'C', power: 40, members: 7, bounty: 32000000, clock: 1, maxClock: 5, status: 'Disputando rotas de contrabando.' },
      { id: 'oc-6', name: 'Presas do Atol (original)', origin: 'Original', captain: 'Brann Holloway (original)', sea: 'Mar do Oeste', culture: 'Atóis dos Despertos', tier: 'B', power: 50, members: 5, bounty: 64000000, clock: 0, maxClock: 5, status: 'Bando pequeno e perigoso perto de atóis.' }
    ],
    shichibukai: [],
    yonkou: [],
    admirals: [
      { name: 'Akainu (QG da Marinha)', tier: 'SSS', stance: 'Justiça absoluta' },
      { name: 'Aokiji (QG da Marinha)', tier: 'SSS', stance: 'Justiça preguiçosa' },
      { name: 'Kizaru (QG da Marinha)', tier: 'SSS', stance: 'Justiça incerta' }
    ],
    contracts: [],
    economy: [
      { item: 'Sal e conserva', price: 100, trend: 'estável' },
      { item: 'Madeira de casco', price: 250, trend: 'estável' },
      { item: 'Ervas e remédios', price: 180, trend: 'estável' },
      { item: 'Papel e tinta selada', price: 320, trend: 'raro' },
      { item: 'Munição e ferro', price: 140, trend: 'estável' }
    ],
    fruits: [
      { id: 'fr-1', name: 'Fruta da Borracha (rumor)', type: 'Paramecia', tier: 'A', status: 'em circulação', owner: 'Desconhecido', sea: 'Mar do Leste', cost: 'Perda de nado; fraqueza ao mar e Pedra do Mar', rumorNote: 'Boatos vagos em portos antigos.' },
      { id: 'fr-2', name: 'Mera Mera / Fruta das Chamas (rumor)', type: 'Logia', tier: 'S', status: 'rumor', owner: 'Desconhecido', sea: 'Grande Linha', cost: 'Perda de nado; exposição extrema se descoberta', rumorNote: 'Caçadores comentam rastro de fogo em rotas fechadas.' },
      { id: 'fr-3', name: 'Ope Ope / Fruta Cirúrgica (rumor)', type: 'Paramecia', tier: 'SSS', status: 'rumor', owner: 'Desconhecido', sea: 'Mar do Norte', cost: 'Consumo brutal de estamina e perda de nado', rumorNote: 'Procurada por facções e mercado clandestino.' },
      { id: 'fr-4', name: 'Hie Hie / Fruta do Gelo (rumor)', type: 'Logia', tier: 'SS', status: 'rumor', owner: 'Desconhecido', sea: 'Grande Linha', cost: 'Perda de nado; alto interesse do Governo Mundial', rumorNote: 'Sem confirmação recente nos Blues.' },
      { id: 'fr-5', name: 'Zoan do Lobo das Cinzas (original)', type: 'Zoan', tier: 'B', status: 'em circulação', owner: 'Desconhecido', sea: 'Mar do Oeste', cost: 'Instinto agressivo sob cansaço e perda de nado', rumorNote: 'Mencionada em leilão discreto fora do alcance da Marinha.' },
      { id: 'fr-6', name: 'Selo / Fruta da Tranca (original)', type: 'Paramecia', tier: 'C', status: 'rumor', owner: 'Desconhecido', sea: 'Mar do Sul', cost: 'Exige contato físico e perda de nado', rumorNote: 'Ligada a rumores de ilhas com cultura de selos.' },
      { id: 'fr-7', name: 'Fruta da Névoa Sombria (original)', type: 'Logia', tier: 'S', status: 'rumor', owner: 'Desconhecido', sea: 'Novo Mundo', cost: 'Perda de nado; vulnerabilidade a vento forte e Pedra do Mar', rumorNote: 'Lenda distante de navegadores.' },
      { id: 'fr-8', name: 'Zoan Mítica da Garça de Ferro (original)', type: 'Zoan Mítica', tier: 'SS', status: 'rumor', owner: 'Desconhecido', sea: 'Novo Mundo', cost: 'Custo severo no corpo e perda de nado', rumorNote: 'Apenas rumor de taverna.' }
    ],
    rareEvents: [],
    // Pessoas conhecidas (encontradas ou de boato). Começa vazio: os rumores iniciais do mundo vêm do
    // banco de NPCs (NPC_TUNING.startingRumors) em migrateNpcsToBank, módulo 02.
    npcs: [],
    storyCards: [
      { id: 'sc-mundo', title: 'Um único mundo (sem multiverso)', keys: 'naruto, jujutsu, black clover, x-men, marvel, dc, mundo', text: 'Todas as culturas e poderes de outros animes/fantasias existem como ilhas, clãs e tradições deste mesmo mundo de One Piece.' },
      { id: 'sc-figuras', title: 'Personagens das obras e originais', keys: 'sasuke, naruto, gojo, yami, wolverine, luffy, original, fruta, região', text: 'Personagens das obras e originais vivem neste mesmo mundo, cada um numa região-base coerente com o próprio poder. Fora dela só aparecem por evento raro, com motivo próprio, e vão embora. Quem é desconhecido do capitão entra primeiro como boato.' },
      { id: 'sc-soberania', title: 'O Narrador dita o mundo (jogador não sorteia)', keys: 'narrador, jogador, centro, ajuda, sorteio, somente leitura', text: 'O jogador não manda no mundo, não sorteia eventos e não é o centro do universo. Sem ajuda conveniente: o narrador dita tudo que acontece fora de cena e o jogador apenas age com seu capitão.' },
      { id: 'sc-regras', title: 'Consequência real e sem plot armor', keys: 'plot armor, haki, salto tempo, risco, Grande Linha', text: 'Sem Haki prematuro, sem salto de tempo sem ordem do jogador, relação não regride por recusa pontual, Grande Linha só após missões e mistérios.' }
    ],
    visitedIslands: [],
    ledger: [],
    journal: [],
    locks: {
      autonomyBeforeDecision: true,
      choicePremiseRequired: true,
      noDiceCombat: true,
      voiceLockUnique: true,
      relationNeverRegresses: true,
      noTimeSkipWithoutOrder: true,
      sameWorldNoMultiverse: true,
      grandLineLockedUntilReady: false,
      noPlotArmor: true,
      playerReadOnlyWorld: true,
      narratorDictatesEvents: true,
      noPlayerHelp: true,
      maxCrew12: true,
      notEveryCrewHasFruit: true,
      noRemoteDuelOrSeatClaim: true,
      seatTakeoverRequiresProximityAndVictory: true,
      shichibukaiRequiresMarineInvite: true,
      crewStartsEmptyAllJoinInStory: true,
      combatantNotLockedToRole: true,
      rookiesNoEarlyFame: true,
      crewStaminaAndFreeWill: true,
      dossierReadOnlyNoManualEdit: true,
      canonCharactersKeepOriginalLore: true,
      dossierFactsOnlyNoRumors: true,
      grandLineOpenHighDifficulty: true,
      noManualDocking: true,
      noManualFruitAdd: true,
      noManualJutsuAdd: true,
      noManualPrisonerAdd: true,
      noManualJujutsuAdd: true,
      noManualPowerSystemAdd: true,
      noManualPowerUnlock: true,
      noUniversalPowerNullification: true
    },
    shipSystems: {
      casco: { label: 'Casco e junta', val: 100, note: 'Estrutura principal do navio.', next: 'Conferir calafetagem em porto seguro.' },
      vela: { label: 'Vela e verga', val: 100, note: 'Velame principal e amarrações.', next: 'Revisar nós e vergas antes de tempestade.' },
      mantimentos: { label: 'Mantimentos', val: 100, note: 'Rações secas e provisões de bordo.', next: 'Reabastecer conforme o mar atual.' },
      agua: { label: 'Água', val: 100, note: 'Barril principal e reserva selada.', next: 'Monitorar consumo em travessias longas.' },
      municao: { label: 'Munição e armas', val: 85, note: 'Pólvora seca e estoque controlado.', next: 'Manter longe de umidade e faíscas.' },
      reparo: { label: 'Reparo e melhorias', val: 40, note: 'Melhorias só com material, tempo e custo.', next: 'Aguardando projetos futuros da Inventora.' },
      postos: { label: 'Postos da tripulação', val: 100, note: 'Cada tripulante age por conta própria no seu posto.', next: 'Distribuir conforme o bando crescer.' }
    },
    sys5Engines: null,
    rulesAuditLog: []
  };
}

// Mapa do mundo único (baseado no mapa de One Piece): 4 Blues, Grande Linha, Novo Mundo,
// Ilha dos Homens-Peixe (passagem submarina entre Grande Linha e Novo Mundo) e o Inferno,
// alcançado só pela ilha-portal GL-013. As Ilhas do Céu ficam acima da Grande Linha e do Novo Mundo.
// danger: [mínimo, máximo] do perigo gerado para as ilhas do mar (getTierByDanger converte em rank).
const SEA_QUOTAS = [
  { sea: 'Mar do Leste', count: 350, prefix: 'EB', danger: [1, 5] },
  { sea: 'Mar do Oeste', count: 350, prefix: 'WB', danger: [1, 6] },
  { sea: 'Mar do Norte', count: 350, prefix: 'NB', danger: [3, 6] },
  { sea: 'Mar do Sul', count: 350, prefix: 'SB', danger: [3, 6] },
  { sea: 'Grande Linha', count: 400, prefix: 'GL', danger: [6, 8] },
  { sea: 'Novo Mundo', count: 400, prefix: 'NM', danger: [7, 10] },
  { sea: 'Ilha dos Homens-Peixe', count: 1, prefix: 'HP', danger: [6, 6], fixedName: 'Ilha dos Homens-Peixe', islandType: 'neutra', specialZone: 'Submarina',
    fixed: { culture: 'Corsários', authority: 'Reino dos homens-peixe e sereias sob a Linha Vermelha', economy: 'Corais, resina de revestimento e guia de descida submarina', conflict: 'O preconceito antigo entre humanos e homens-peixe ameaça cada navio que chega.' } },
  { sea: 'Inferno', count: 1, prefix: 'IF', danger: [10, 10], fixedName: 'Inferno (Fenda Profunda)', islandType: 'hostil', specialZone: 'Inferno',
    fixed: { culture: 'Fortalezas do Ferro Negro', authority: 'Nenhuma lei conhecida; maldições, demônios e apóstolos nativos', economy: 'Nenhuma: só relíquias, almas presas e o preço de sair', conflict: 'Algo antigo empurra a fenda de baixo para cima.' } }
];
/**
 * Ilhas de marco: os 14 locais da campanha (LOC-001..014, lore em UVP_EXPANSAO_COLOSSAL.db) são
 * ilhas do atlas, cada uma no seu mar. O mapa é um só (decisão do Jhon, Pacote D): o LOC-xxx vira
 * o campo locId da ilha e continua valendo como chave de economia, NPCs e eventos.
 * - Com `code`: marca uma ilha que o atlas já gera (portal GL-013, Homens-Peixe, Inferno).
 * - Sem `code`: a ilha entra no fim da cota do mar (EB-351, EB-352...), sem mudar os ids das outras.
 * danger segue o tier do local (getTierByDanger); o rank final ainda fica preso à faixa da região.
 */
const ATLAS_LANDMARKS = Object.freeze(codexColecao('ALL_ISLANDS').filter(i => i.locId)); // ilhas de marco (LOC-xxx), vindas do códex único
/** Marcos que ocupam a vaga de uma ilha das cotas (portal, Homens-Peixe, Inferno); os demais somam ao total. */
const ATLAS_LANDMARKS_EM_COTA = Object.freeze(['GL-013', 'HP-001', 'IF-001']);
/**
 * Ilhas do Atlas, das 12 culturas e de Runeterra, lidas do códex pelo ID (scripts/codex/ilhas-do-mapa.mjs).
 * `ref` é o ID no códex e `pos` é o lugar dela no mar: o código vem no fim da numeração (GL-405 em diante),
 * mas a ilha fica no meio das outras. Ver atlasPos.
 */
const ATLAS_NOVAS = codexColecao('ATLAS_NOVAS');
/** Total de ilhas do atlas: cotas dos mares, ilhas de marco e ilhas novas do códex (as checagens de saúde usam este número). */
const ISLANDS_TOTAL = SEA_QUOTAS.reduce((n, q) => n + q.count, 0) + ATLAS_LANDMARKS.filter(l => !ATLAS_LANDMARKS_EM_COTA.includes(l.code)).length + ATLAS_NOVAS.length;

/** Lugar da ilha dentro do mar (1 em diante): o `pos` das ilhas novas, ou o número do código (GL-390 → 390). */
function atlasPos(isl) {
  return Number(isl && isl.pos) || Number(String((isl && isl.code) || '').split('-')[1]) || 0;
}

/**
 * Dificuldade por região (pedido do Jhon): rege inimigos, NPCs, loot, preços e eventos.
 * min/max: faixa de rank da região na escala única E..SSS. Uma Ilha Secreta pode passar do teto
 * em 1 rank e uma Ilha Lendária em 2 (ceilingBonusByZone). Aparição fora da faixa só como evento raro.
 */
const REGION_DIFFICULTY = Object.freeze({
  regions: Object.freeze({
    'Mar do Leste': Object.freeze({ min: 'E', max: 'C', label: 'Mar do Leste', note: 'O mar mais calmo; ponto de partida.' }),
    'Mar do Oeste': Object.freeze({ min: 'E', max: 'B', label: 'Mar do Oeste', note: 'Rotas mercantes longas e caçadores ativos.' }),
    'Mar do Norte': Object.freeze({ min: 'D', max: 'B', label: 'Mar do Norte', note: 'Mares frios, clãs fechados e bases navais.' }),
    'Mar do Sul': Object.freeze({ min: 'D', max: 'B', label: 'Mar do Sul', note: 'Estreitos disputados e economia de ferro.' }),
    'Grande Linha': Object.freeze({ min: 'B', max: 'S', label: 'Grande Linha', note: 'Perigosa: clima imprevisível e Ponteiro de Rota essencial.' }),
    'Ilha dos Homens-Peixe': Object.freeze({ min: 'B', max: 'A', label: 'Ilha dos Homens-Peixe', note: 'Passagem submarina da Grande Linha para o Novo Mundo.' }),
    'Ilhas do Céu': Object.freeze({ min: 'B', max: 'SS', label: 'Ilhas do Céu', note: 'Acima das nuvens da Grande Linha e do Novo Mundo; acesso raro.' }),
    'Novo Mundo': Object.freeze({ min: 'A', max: 'SSS', label: 'Novo Mundo', note: 'Extremamente perigoso; topo da cadeia do oceano.' }),
    'Portal do Inferno': Object.freeze({ min: 'S', max: 'SS', label: 'Portal do Inferno (GL-013)', note: 'Única ilha-portal para o Inferno, sob quarentena.' }),
    'Inferno': Object.freeze({ min: 'SS', max: 'SSS', label: 'Inferno', note: 'Alcançado só pelo portal GL-013; custo mortal.' })
  }),
  order: Object.freeze(['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Ilha dos Homens-Peixe', 'Ilhas do Céu', 'Novo Mundo', 'Portal do Inferno', 'Inferno']),
  ceilingBonusByZone: Object.freeze({ 'Ilha Secreta': 1, 'Ilha Lendária': 2 }),
  hellGateCodes: Object.freeze(['GL-013', 'LOC-007']),
  /** Mares sobre os quais podem existir Ilhas do Céu. */
  skySeas: Object.freeze(['Grande Linha', 'Novo Mundo'])
});

/** Mares navegáveis do mapa, na ordem de progressão (para filtros e listas). */
const MAP_SEAS = Object.freeze(SEA_QUOTAS.map(q => q.sea));

/**
 * Viagem entre ilhas do atlas, por região (Pacote D: um mapa só, rota entre quaisquer ilhas).
 * - Dentro da mesma região: baseDays da região + 1 dia a cada daySpanPerDay posições de distância
 *   no mar (teto spreadMax). Duas ilhas vizinhas no atlas ficam perto; as das pontas, longe.
 * - Entre regiões: soma das travessias (crossings) pelo caminho mais curto. Os Blues se ligam entre si
 *   e à Grande Linha (Reverse Mountain); o Novo Mundo só pela Ilha dos Homens-Peixe; as Ilhas do Céu
 *   por corrente vertical; o Inferno só pelo portal GL-013.
 * - Risco de clima e de emboscada: o pior da rota (região de destino ou travessia).
 * Os números vêm das rotas antigas do banco colossal (3 dias no Mar do Leste, 9 entre Blues,
 * 11 na entrada da Grande Linha, 9 de descida, 7 de subida, 4 até a quarentena e 2 de fenda).
 */
const VOYAGE_TUNING = Object.freeze({
  daySpanPerDay: 90,
  spreadMax: 3,
  regions: Object.freeze({
    'Mar do Leste': Object.freeze({ baseDays: 2, weatherRiskPct: 12, ambushRiskPct: 14, difficulty: 'Baixa' }),
    'Mar do Oeste': Object.freeze({ baseDays: 3, weatherRiskPct: 18, ambushRiskPct: 24, difficulty: 'Média (seca e pirataria)' }),
    'Mar do Norte': Object.freeze({ baseDays: 3, weatherRiskPct: 26, ambushRiskPct: 18, difficulty: 'Média (frio e neblina)' }),
    'Mar do Sul': Object.freeze({ baseDays: 3, weatherRiskPct: 20, ambushRiskPct: 24, difficulty: 'Média (estreitos disputados)' }),
    'Grande Linha': Object.freeze({ baseDays: 4, weatherRiskPct: 35, ambushRiskPct: 30, difficulty: 'Alta (correntes da Grande Linha)' }),
    'Ilha dos Homens-Peixe': Object.freeze({ baseDays: 1, weatherRiskPct: 40, ambushRiskPct: 40, difficulty: 'Extrema (descida submarina)' }),
    'Ilhas do Céu': Object.freeze({ baseDays: 2, weatherRiskPct: 55, ambushRiskPct: 20, difficulty: 'Extrema (altitude)' }),
    'Novo Mundo': Object.freeze({ baseDays: 5, weatherRiskPct: 55, ambushRiskPct: 45, difficulty: 'Extrema (Novo Mundo)' }),
    'Portal do Inferno': Object.freeze({ baseDays: 1, weatherRiskPct: 55, ambushRiskPct: 45, difficulty: 'Extrema (quarentena)' }),
    'Inferno': Object.freeze({ baseDays: 1, weatherRiskPct: 70, ambushRiskPct: 60, difficulty: 'Extrema (Inferno, custo mortal)' })
  }),
  /** Travessias entre regiões vizinhas (valem nos dois sentidos). */
  crossings: Object.freeze([
    Object.freeze({ a: 'Mar do Leste', b: 'Mar do Oeste', days: 9 }),
    Object.freeze({ a: 'Mar do Leste', b: 'Mar do Norte', days: 9 }),
    Object.freeze({ a: 'Mar do Leste', b: 'Mar do Sul', days: 9 }),
    Object.freeze({ a: 'Mar do Oeste', b: 'Mar do Norte', days: 9 }),
    Object.freeze({ a: 'Mar do Oeste', b: 'Mar do Sul', days: 9 }),
    Object.freeze({ a: 'Mar do Norte', b: 'Mar do Sul', days: 9 }),
    Object.freeze({ a: 'Mar do Leste', b: 'Grande Linha', days: 11 }),
    Object.freeze({ a: 'Mar do Oeste', b: 'Grande Linha', days: 11 }),
    Object.freeze({ a: 'Mar do Norte', b: 'Grande Linha', days: 11 }),
    Object.freeze({ a: 'Mar do Sul', b: 'Grande Linha', days: 11 }),
    Object.freeze({ a: 'Grande Linha', b: 'Ilha dos Homens-Peixe', days: 9 }),
    Object.freeze({ a: 'Ilha dos Homens-Peixe', b: 'Novo Mundo', days: 7 }),
    Object.freeze({ a: 'Grande Linha', b: 'Ilhas do Céu', days: 3 }),
    Object.freeze({ a: 'Novo Mundo', b: 'Ilhas do Céu', days: 3 }),
    Object.freeze({ a: 'Grande Linha', b: 'Portal do Inferno', days: 4 }),
    Object.freeze({ a: 'Portal do Inferno', b: 'Inferno', days: 2 })
  ])
});

/**
 * Trecho de viagem entre duas ilhas do atlas (função pura; não lê estado).
 * @param {{code:string, sea:string, specialZone?:string}} from ilha de origem
 * @param {{code:string, sea:string, specialZone?:string}} to ilha de destino
 * @param {object} [tuning] VOYAGE_TUNING (injeção para teste)
 * @returns {{ok:boolean, from?:object, to?:object, days:number, path:string[], weatherRiskPct:number, ambushRiskPct:number, difficulty:string, msg?:string}}
 */
function voyageLegBetween(from, to, tuning) {
  const T = tuning || VOYAGE_TUNING;
  if (!from || !to) return { ok: false, days: 0, path: [], weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', msg: 'Ilha desconhecida.' };
  const ra = regionOfPlace(from);
  const rb = regionOfPlace(to);
  if (String(from.code) === String(to.code)) return { ok: false, days: 0, path: [ra], weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', msg: 'A tripulação já está nessa ilha.' };
  const regionInfo = (r) => T.regions[r] || T.regions['Mar do Leste'];
  if (ra === rb) {
    const info = regionInfo(ra);
    const spread = Math.min(T.spreadMax, Math.floor(Math.abs(atlasPos(from) - atlasPos(to)) / T.daySpanPerDay));
    return { ok: true, from, to, days: info.baseDays + spread, path: [ra], weatherRiskPct: info.weatherRiskPct, ambushRiskPct: info.ambushRiskPct, difficulty: info.difficulty };
  }
  // Caminho mais curto no grafo de regiões (Dijkstra; o grafo tem 10 nós).
  const dist = { [ra]: 0 };
  const prev = {};
  const open = new Set([ra]);
  const done = new Set();
  while (open.size) {
    let cur = null;
    open.forEach(r => { if (cur === null || dist[r] < dist[cur]) cur = r; });
    open.delete(cur);
    done.add(cur);
    if (cur === rb) break;
    // Ninguém cruza a Linha Vermelha pelas nuvens: a Ilha do Céu é ponta de rota, nunca atalho entre dois mares.
    if (cur === 'Ilhas do Céu' && cur !== ra) continue;
    T.crossings.forEach(c => {
      const next = c.a === cur ? c.b : c.b === cur ? c.a : null;
      if (!next || done.has(next)) return;
      const d = dist[cur] + c.days;
      if (dist[next] === undefined || d < dist[next]) { dist[next] = d; prev[next] = cur; open.add(next); }
    });
  }
  if (dist[rb] === undefined) return { ok: false, days: 0, path: [], weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', msg: 'Não há rota conhecida entre ' + ra + ' e ' + rb + '.' };
  const path = [rb];
  while (path[0] !== ra) path.unshift(prev[path[0]]);
  const worst = path.slice(1).map(regionInfo).reduce((w, r) => ({
    weatherRiskPct: Math.max(w.weatherRiskPct, r.weatherRiskPct),
    ambushRiskPct: Math.max(w.ambushRiskPct, r.ambushRiskPct),
    difficulty: r.weatherRiskPct + r.ambushRiskPct > w.score ? r.difficulty : w.difficulty,
    score: Math.max(w.score, r.weatherRiskPct + r.ambushRiskPct)
  }), { weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', score: -1 });
  return { ok: true, from, to, days: dist[rb], path, weatherRiskPct: worst.weatherRiskPct, ambushRiskPct: worst.ambushRiskPct, difficulty: worst.difficulty };
}

/**
 * Navegação da Grande Linha para a frente (UVP_VOYAGE_ENGINE). Lá a bússola comum não serve: o Ponteiro de Rota leva de
 * ilha em ilha, a Agulha Eterna aponta sempre para uma ilha só, e o casco precisa de revestimento para descer
 * à Ilha dos Homens-Peixe. Distâncias em posições do mar (atlasPos), preços em B$ antes do ajuste do mar.
 */
const NAV_RULES = Object.freeze({
  /** Mares onde a bússola comum não serve, e a agulha que cada um pede. */
  needleBySea: Object.freeze({ 'Grande Linha': 'Ponteiro de Rota', 'Novo Mundo': 'Ponteiro de Rota do Novo Mundo' }),
  /** Valores de state.logPose, do mais simples ao mais completo (o do Novo Mundo também serve na Grande Linha). */
  needles: Object.freeze(['Nenhum', 'Ponteiro de Rota', 'Ponteiro de Rota do Novo Mundo']),
  /** Sem agulha, só dá para ir até onde a vista ou a conversa de pescador alcança. */
  sightReach: 20,
  /** Com a agulha certa, a próxima ilha pode estar até aqui. */
  needleReach: 90,
  /** A descida para a Ilha dos Homens-Peixe fica no fim da Grande Linha; a subida sai no começo do Novo Mundo. */
  diveFromPos: 330,
  diveToPos: 90,
  /** Casco mínimo para aguentar a corrente que sobe até as Ilhas do Céu. */
  skyHullMin: 70,
  /**
   * A porta da Grande Linha: o que o bando precisa na primeira vez que sai dos quatro mares.
   * people conta o capitão; marks são ilhas dos quatro mares que lembram de algo que o bando fez.
   */
  gate: Object.freeze({ people: 4, hullMin: 80, marks: 3 }),
  prices: Object.freeze({ logPose: 18000, logPoseNovoMundo: 60000, revestimento: 40000, poseEterna: 30000, gravarPose: 8000 }),
  /** Quantas Poses Eternas prontas um porto da Grande Linha ou do Novo Mundo tem para vender. */
  eternalPerPort: 2,
  /** Tempestade e neblina tiram o navio do rumo (chance por dia, %). Cada desvio custa um dia. */
  driftPct: Object.freeze({ tempestade: 40, nevoeiro: 35, ciclone: 60, anomalia: 30 }),
  driftMaxDays: 2,
  /** Rota de contorno: mais dias no mar, e o tempo ruim pega o navio pela metade. */
  detourDaysPct: 30,
  detourWeatherMult: 0.5
});

/** Como se chega e como se anda em cada região do mapa, dito ao jogador. O que falta ao bando sai de UVP_VOYAGE_ENGINE.seaReport. */
const REGION_SEA_RULES = Object.freeze({
  'Mar do Leste': 'Bússola comum basta. Sem navio, dá para ir de passagem entre as ilhas daqui.',
  'Mar do Oeste': 'Bússola comum basta. De outro mar, só com navio próprio.',
  'Mar do Norte': 'Bússola comum basta. De outro mar, só com navio próprio.',
  'Mar do Sul': 'Bússola comum basta. De outro mar, só com navio próprio.',
  'Grande Linha': 'O Ponteiro de Rota leva de ilha em ilha. Para ir direto a uma ilha distante, só com a Agulha Eterna dela.',
  'Ilha dos Homens-Peixe': 'Fica no fundo, debaixo da Linha Vermelha. A descida sai do fim da Grande Linha ou do começo do Novo Mundo, com o casco revestido.',
  'Ilhas do Céu': 'Só se sobe do mar que está debaixo da nuvem, e com o casco firme.',
  'Novo Mundo': 'Vem depois da Ilha dos Homens-Peixe. O Ponteiro de Rota comum não serve: aqui a agulha tem três ponteiros.',
  'Portal do Inferno': 'Uma ilha só, no começo da Grande Linha. É a única boca para o Inferno.',
  'Inferno': 'Entra-se e sai-se pelo Portal do Inferno, e por nenhum outro lugar.'
});

/** Os quatro mares de onde se parte; fora deles tudo fica depois da porta da Grande Linha. */
const HOME_SEAS = Object.freeze(['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul']);

/**
 * O que a porta da Grande Linha pede e o que o bando já tem (função pura).
 * @param {{navigator: boolean, people: number, hull: number, needle: boolean, marks: number}} have
 * @returns {{id: string, label: string, hint: string, ok: boolean}[]}
 */
function grandLineGate(have) {
  const G = NAV_RULES.gate;
  return [
    { id: 'navegador', label: 'Navegador a bordo', hint: 'Um navegador que leia a corrente.', ok: Boolean(have.navigator) },
    { id: 'gente', label: have.people + ' de ' + G.people + ' pessoas no bando', hint: 'Gente para tocar o navio: ' + G.people + ' com o capitão.', ok: have.people >= G.people },
    { id: 'casco', label: 'Casco em ' + Math.round(have.hull) + '% (pede ' + G.hullMin + '%)', hint: 'Casco em ' + G.hullMin + '%.', ok: have.hull >= G.hullMin },
    { id: 'agulha', label: NAV_RULES.needleBySea['Grande Linha'], hint: 'Um Ponteiro de Rota, à venda nos portos.', ok: Boolean(have.needle) },
    { id: 'nome', label: Math.min(have.marks, G.marks) + ' de ' + G.marks + ' ilhas lembram do bando', hint: 'Nome feito em ' + G.marks + ' ilhas dos quatro mares.', ok: have.marks >= G.marks }
  ];
}

/** A agulha que o bando tem serve neste mar? Nos Blues a bússola comum basta. */
function needleWorksIn(logPose, sea) {
  const need = NAV_RULES.needleBySea[sea];
  return !need || NAV_RULES.needles.indexOf(String(logPose || 'Nenhum')) >= NAV_RULES.needles.indexOf(need);
}

/**
 * O que impede uma viagem (função pura). A ordem importa: primeiro o que nenhum equipamento resolve.
 * - Sem navio, passageiro só cruza dentro do próprio mar (nenhum barco de carreira muda de mar).
 * - Inferno só pela boca da GL-013, e a volta sai no mesmo lugar.
 * - Ilha do Céu só do mar que fica debaixo dela, com casco inteiro para subir.
 * - Ilha dos Homens-Peixe só com casco revestido, do fim da Grande Linha ou do começo do Novo Mundo.
 * - Grande Linha e Novo Mundo pedem agulha: Ponteiro de Rota segue de ilha em ilha, Agulha Eterna vai direto.
 * @param {{ok:boolean, path:string[], from?:object, to?:object}} leg trecho de voyageLegBetween
 * @param {boolean} ownShip o capitão tem navio próprio
 * - A primeira saída dos quatro mares pede bando pronto (gear.gate, de grandLineGate); sem gear.gate não há porta.
 * @param {{logPose?:string, eternal?:string[], coated?:boolean, hull?:number, gate?:{hint:string, ok:boolean}[]|null}} [gear] equipamento de navegação
 * @returns {null|{code:string, msg:string, need?:string}} null = pode zarpar
 */
function voyageBlockFor(leg, ownShip, gear) {
  if (!leg || !leg.ok) return null;
  const g = gear || {};
  const N = NAV_RULES;
  const from = leg.path[0];
  const to = leg.path[leg.path.length - 1];
  const a = leg.from;
  const b = leg.to;
  const under = 'Ilha dos Homens-Peixe';
  if (to === 'Inferno' && from !== 'Inferno' && a.code !== 'GL-013') {
    return { code: 'HELL_GATE', msg: 'Não existe rota de mar para o Inferno. A única entrada é o portal, na Grande Linha, e é preciso estar lá.' };
  }
  if (from === 'Inferno' && to !== 'Inferno' && b.code !== 'GL-013') {
    return { code: 'HELL_GATE', msg: 'Do Inferno só se sai por onde se entrou: a boca da fenda, na Grande Linha.' };
  }
  if (!ownShip && leg.path.length > 1) {
    return { code: 'NO_SHIP', need: 'navio', msg: 'Nenhum barco de passagem sai de um mar para outro. Para cruzar daqui até ' + to + ', o capitão precisa de navio próprio.' };
  }
  if (ownShip && g.gate && HOME_SEAS.includes(from) && leg.path.some(r => !HOME_SEAS.includes(r))) {
    const lacks = g.gate.filter(n => !n.ok);
    if (lacks.length) return { code: 'GRAND_LINE_GATE', need: lacks[0].id, msg: 'A corrente da Montanha Reversa parte navio que não está pronto. Ainda falta ao bando: ' + lacks.map(n => n.hint.replace(/\.$/, '').replace(/^./, c => c.toLowerCase())).join('; ') + '.' };
  }
  const sky = 'Ilhas do Céu';
  if ((from === sky || to === sky) && (a.sea !== b.sea)) {
    return { code: 'SKY_SEA', msg: from === sky ? 'Lá de cima só se desce para o mar de baixo: ' + a.sea + '.' : 'Aquela nuvem fica em cima de outro mar (' + b.sea + '). É preciso subir de lá.' };
  }
  const dives = leg.path.includes(under);
  // Trecho que atravessa um mar inteiro sem parar: a agulha e a comida só chegam até a próxima parada.
  if (leg.path.length > 2 && !(leg.path.length === 3 && leg.path[1] === under)) {
    return { code: 'STOPOVER', msg: 'É longe demais para uma viagem só. A rota até ' + b.name + ' passa por ' + leg.path[1] + ': é preciso parar lá primeiro.' };
  }
  if (dives && ownShip && !g.coated) {
    return { code: 'COATING', need: 'revestimento', msg: 'O mar esmaga o casco antes do fundo. Para passar pela Ilha dos Homens-Peixe, o navio precisa de revestimento.' };
  }
  if (to === sky && from !== sky && Number.isFinite(g.hull) && g.hull < N.skyHullMin) {
    return { code: 'SKY_HULL', need: 'casco', msg: 'A corrente que sobe até as nuvens parte casco fraco. Precisa de casco em ' + N.skyHullMin + '%, e o do navio está em ' + Math.round(g.hull) + '%.' };
  }
  const eternal = Array.isArray(g.eternal) && g.eternal.includes(b.code);
  if (eternal || to === under || to === 'Inferno' || from === 'Inferno') {
    if (to === under && from !== under && !eternal) {
      const at = atlasPos(a);
      if (a.sea === 'Grande Linha' && at < N.diveFromPos) return { code: 'DIVE_FAR', msg: 'A descida fica no fim da Grande Linha. Daqui ainda falta muito mar.' };
      if (a.sea === 'Novo Mundo' && at > N.diveToPos) return { code: 'DIVE_FAR', msg: 'A descida fica no começo do Novo Mundo. Daqui ainda falta muito mar.' };
    }
    return null;
  }
  // Passageiro vai com a agulha do barco que o leva.
  const needle = !ownShip || needleWorksIn(g.logPose, b.sea);
  const need = N.needleBySea[b.sea];
  if (!need) return null;
  if (dives && !needle) {
    return { code: 'NEEDLE', need, msg: 'Depois da Ilha dos Homens-Peixe, o Ponteiro de Rota comum enlouquece. Para seguir pelo ' + b.sea + ', precisa do ' + need + ' ou de uma Agulha Eterna.' };
  }
  const reach = needle ? N.needleReach : N.sightReach;
  // Quem chega de outro mar entra pela porta: o começo da Grande Linha, ou a boca da descida.
  let origin = atlasPos(a);
  if (a.sea !== b.sea) origin = dives ? (b.sea === 'Grande Linha' ? 400 : 1) : 1;
  if (Math.abs(atlasPos(b) - origin) <= reach) return null;
  return needle
    ? { code: 'NEEDLE_FAR', need: 'Agulha Eterna', msg: 'A agulha ainda não aponta para ' + b.name + '. Dá para seguir de ilha em ilha, ou ir direto com uma Agulha Eterna de lá.' }
    : { code: 'NEEDLE', need, msg: 'Sem ' + need + ', a bússola gira à toa e só dá para ir a ilhas à vista. ' + b.name + ' está longe demais.' };
}

/**
 * Região de dificuldade de um lugar (ilha do códex, local LOC-xxx ou nome de mar).
 * @param {object|string} place ilha ({code, sea, specialZone}), local ({id, sea, meta}) ou nome do mar
 * @returns {string} chave de REGION_DIFFICULTY.regions (padrão: 'Mar do Leste')
 */
function regionOfPlace(place) {
  if (!place) return 'Mar do Leste';
  if (typeof place === 'string') return REGION_DIFFICULTY.regions[place] ? place : 'Mar do Leste';
  const code = String(place.code || place.id || '').toUpperCase();
  if (REGION_DIFFICULTY.hellGateCodes.includes(code) || place.specialZone === 'Portal do Inferno') return 'Portal do Inferno';
  const sea = String(place.sea || '');
  if (sea === 'Inferno' || sea === 'Ilha dos Homens-Peixe') return sea;
  const meta = String(place.meta || '');
  if (place.specialZone === 'Ilha do Céu' || /Ilha do Céu/.test(meta)) return 'Ilhas do Céu';
  if (place.zoneKind && place.region && REGION_DIFFICULTY.regions[place.region]) return place.region;
  return REGION_DIFFICULTY.regions[sea] ? sea : 'Mar do Leste';
}

/**
 * Faixa de rank de um lugar, com o teto ampliado de Ilha Secreta (+1), Lendária (+2)
 * e faixa canônica própria (até SSS) para Zonas Perigosas e Portal do Vazio.
 * @param {object|string} place
 * @returns {{region:string, min:string, max:string}}
 */
function regionRankRange(place) {
  const region = regionOfPlace(place);
  const r = REGION_DIFFICULTY.regions[region];
  if (place && typeof place === 'object' && (place.zoneKind === 'zona_perigosa' || place.zoneKind === 'portal_vazio' || place.specialZone === 'Zona Perigosa' || place.specialZone === 'Portal do Vazio')) {
    const min = (place.minRank && RANK_TIERS.includes(place.minRank)) ? place.minRank : r.min;
    const max = (place.maxRank && RANK_TIERS.includes(place.maxRank)) ? place.maxRank : 'SSS';
    return { region, min, max };
  }
  let zone = (place && typeof place === 'object') ? place.specialZone : null;
  if (!zone && place && typeof place === 'object' && place.meta) {
    zone = /Ilha Lendária/.test(place.meta) ? 'Ilha Lendária' : /Ilha Secreta/.test(place.meta) ? 'Ilha Secreta' : null;
  }
  const bonus = REGION_DIFFICULTY.ceilingBonusByZone[zone] || 0;
  const maxIdx = Math.min(RANK_TIERS.length - 1, RANK_TIERS.indexOf(r.max) + bonus);
  return { region, min: r.min, max: RANK_TIERS[maxIdx] };
}

/**
 * Prende um rank à faixa do lugar.
 * @param {string} rank E..SSS
 * @param {object|string} place
 * @returns {string}
 */
function clampRankToRegion(rank, place) {
  const range = regionRankRange(place);
  const i = Math.max(0, RANK_TIERS.indexOf(String(rank || 'E')));
  const lo = RANK_TIERS.indexOf(range.min);
  const hi = RANK_TIERS.indexOf(range.max);
  return RANK_TIERS[Math.min(hi, Math.max(lo, i))];
}

const ISLAND_TYPES = [
  { key: 'aliada', label: 'Aliada', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' },
  { key: 'hostil', label: 'Hostil', badge: 'bg-rose-500/20 text-rose-200 border-rose-400/40' },
  { key: 'marinha', label: 'Ilha da Marinha', badge: 'bg-sky-500/20 text-sky-200 border-sky-400/40' },
  { key: 'qg_marinha', label: 'QG da Marinha', badge: 'bg-blue-500/25 text-blue-100 border-blue-400/50' },
  { key: 'qg_faccao', label: 'QG de Facção', badge: 'bg-violet-500/25 text-violet-100 border-violet-400/50' },
  { key: 'sem_lei', label: 'Sem Lei / Corrupta', badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40' },
  { key: 'neutra', label: 'Neutra', badge: 'bg-slate-800 text-slate-300 border-slate-700' }
];
const RANK_TIERS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
function getTierByDanger(d) {
  if (d >= 10) return 'SSS';
  if (d >= 9) return 'SS';
  if (d >= 8) return 'S';
  if (d >= 7) return 'A';
  if (d >= 6) return 'B';
  if (d >= 5) return 'C';
  if (d >= 3) return 'D';
  return 'E';
}
function getTierBadge(t) {
  if (t === 'SSS') return 'bg-rose-600/30 text-rose-100 border-rose-400/60';
  if (t === 'SS') return 'bg-fuchsia-500/25 text-fuchsia-100 border-fuchsia-400/50';
  if (t === 'S') return 'bg-amber-500/25 text-amber-100 border-amber-400/50';
  if (t === 'A') return 'bg-orange-500/20 text-orange-200 border-orange-400/40';
  if (t === 'B') return 'bg-violet-500/20 text-violet-200 border-violet-400/40';
  if (t === 'C') return 'bg-sky-500/20 text-sky-200 border-sky-400/40';
  if (t === 'D') return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40';
  return 'bg-slate-800 text-slate-300 border-slate-700';
}

const WORLD_LORE_GENERAL = codexColecao('WORLD_LORE_GENERAL')[0];

/**
 * Traço de cada tradição na ilha (docs/lore/codex/ilhas/mapa-e-ilhas.md, seções 2 e 3).
 * systemId: sistema de poder (afinidade) de POWER_SYSTEMS_12 ligado à tradição.
 * weights: % de ilhas da tradição em cada região (as ilhas que sobram são Corsários).
 */
const ISLAND_TRADITIONS = codexCongelar(codexColecao('ISLAND_TRADITIONS'));

/** Tradição (registro de ISLAND_TRADITIONS) de um nome de cultura. */
function traditionOf(culture) {
  const raw = String(culture || '').trim();
  if (/^runeterra\b|^terras do portal$/i.test(raw)) {
    return ISLAND_TRADITIONS.find(t => /^runeterra\b/i.test(t.culture)) || ISLAND_TRADITIONS[0];
  }
  const c = normalizeCulture(culture);
  return ISLAND_TRADITIONS.find(t => t.culture === c || normalizeCulture(t.culture) === c) || ISLAND_TRADITIONS[0];
}

/**
 * Catálogo de partida das 600 tripulações (congelado). O que o mundo muda nelas fica em
 * state.enginesV6.living.crews600 (UVP_LIVING_WORLD); a tela lê livingCrewsView(state), módulo 02.
 */
const LIVING_CREWS_600 = Object.freeze(codexColecao('LIVING_CREWS_600').map(c => Object.freeze(Object.defineProperties(Object.assign({}, c), {
  // Texto do pacote "mundo": lido na hora, porque chega depois da abertura.
  background: { get: () => c.background },
  memberHistory: { get: () => codexCongelar(c.memberHistory || []) }
}))));
let crewsFilter = { sea: 'Todas', tier: 'Todos', q: '', page: 1 };
let npcFilter = 'todos';

function loadState() {
  try {
    if (typeof localStorage === 'undefined') {
      _UVP_PERSISTENCE_BOOT.source = 'no_localStorage';
      _UVP_PERSISTENCE_BOOT.needsIdbRecovery = true;
      _UVP_PERSISTENCE_BOOT.idbRecoveryPending = true;
      return createEmptyState();
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      _UVP_PERSISTENCE_BOOT.source = 'empty_storage';
      _UVP_PERSISTENCE_BOOT.needsIdbRecovery = true;
      _UVP_PERSISTENCE_BOOT.idbRecoveryPending = true;
      return createEmptyState();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !parsed.meta || typeof parsed.meta !== 'object') {
      try { localStorage.setItem(UVP_SAVE_KEYS.corruptedBackup, raw); _UVP_PERSISTENCE_BOOT.corruptedBackupSaved = true; } catch (bkErr) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:corrupt-backup', bkErr); }
      _UVP_PERSISTENCE_BOOT.source = 'corrupted_storage';
      _UVP_PERSISTENCE_BOOT.lastError = 'Estrutura raiz ou campo meta ausente no localStorage';
      _UVP_PERSISTENCE_BOOT.needsIdbRecovery = true;
      _UVP_PERSISTENCE_BOOT.idbRecoveryPending = true;
      return createEmptyState();
    }
    const prevSchema = Number(parsed.schemaVersion || 1);
    if (prevSchema < CURRENT_SCHEMA_VERSION) _UVP_PERSISTENCE_BOOT.migratedFrom = prevSchema;
    const migrated = migrateStateSchema(parsed);
    _UVP_PERSISTENCE_BOOT.source = 'localStorage';
    // Um save vazio no localStorage não prova que não há campanha: ela pode estar só no IndexedDB
    // (armazenamento cheio). Nesse caso a recuperação do boot confere antes de dar por perdido.
    const emptySave = !_uvpHasMeaningfulProgress(migrated);
    _UVP_PERSISTENCE_BOOT.needsIdbRecovery = emptySave;
    _UVP_PERSISTENCE_BOOT.idbRecoveryPending = emptySave;
    _UVP_PERSISTENCE_BOOT.completed = !emptySave;
    return migrated;
  } catch (e) {
    try {
      const rawBad = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (rawBad != null) {
        localStorage.setItem(UVP_SAVE_KEYS.corruptedBackup, rawBad);
        _UVP_PERSISTENCE_BOOT.corruptedBackupSaved = true;
      }
    } catch (bkErr) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:corrupt-backup', bkErr);
    }
    _UVP_PERSISTENCE_BOOT.source = 'corrupted_storage';
    _UVP_PERSISTENCE_BOOT.lastError = String((e && e.message) || e);
    _UVP_PERSISTENCE_BOOT.needsIdbRecovery = true;
    _UVP_PERSISTENCE_BOOT.idbRecoveryPending = true;
    if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:loadState', e);
    return createEmptyState();
  }
}
function _uvpHasMeaningfulProgress(candidate) {
  if (!candidate || typeof candidate !== 'object' || !candidate.meta) return false;
  if (candidate.started === true) return true;
  if (Number(candidate.meta.sceneNumber || 0) > 0) return true;
  if (Number(candidate.worldDay || 1) > 1) return true;
  if (candidate.meta.campaignStarted === true) return true;
  if (Array.isArray(candidate.crew) && candidate.crew.length > 0) return true;
  if (Array.isArray(candidate.journal) && candidate.journal.length > 0) return true;
  if (Array.isArray(candidate.sceneArchive) && candidate.sceneArchive.length > 0) return true;
  if (candidate.meta.crewName && String(candidate.meta.crewName).trim() !== '') return true;
  return false;
}
/** O texto do último save que esta aba leu ou gravou no aparelho. */
let _uvpLastStoredSave = null;

function rememberStoredSave() {
  try { _uvpLastStoredSave = localStorage.getItem(STORAGE_KEY); } catch (e) { _uvpLastStoredSave = null; }
}

/**
 * Save de despedida (fechar ou esconder a página). Se o save do aparelho não é mais o que esta aba
 * conhece (outra aba jogou, ou o save foi apagado), não grava por cima.
 */
function saveStateOnLeave() {
  let stored = null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch (e) { return false; }
  if (stored !== _uvpLastStoredSave) return false;
  return saveState();
}

/** Onde o último save ficou: 'ok' (localStorage), 'indexedDB' (só lá, sem espaço no outro) ou 'failed'. */
let _uvpSaveHealth = 'ok';

/** Guarda onde o save ficou, atualiza o selo e avisa o jogador uma vez quando nada foi salvo. */
function _uvpSetSaveHealth(health) {
  const before = _uvpSaveHealth;
  _uvpSaveHealth = health;
  _UVP_PERSISTENCE_BOOT.saveHealth = health;
  if (typeof document === 'undefined' || !document.getElementById) return;
  updateLastSavedBadge();
  if (health === 'failed' && before !== 'failed' && document.getElementById('toast-box')) {
    showToast('Não deu para salvar neste aparelho: falta espaço. Antes de fechar o jogo, abra Opções e guarde a campanha em um arquivo.', 'err');
  }
}

/**
 * O localStorage não aceitou o save e o IndexedDB já respondeu. Se o save está lá, a cópia velha do
 * localStorage sai: senão o jogo reabriria nela e a campanha voltaria no tempo.
 */
function _uvpSettleSpilledSave(idbOk) {
  if (_uvpSaveHealth === 'ok') return; // um save mais novo já coube no localStorage
  if (!idbOk) { _uvpSetSaveHealth('failed'); return; }
  try {
    // Só apaga a cópia que esta aba conhece; se outra aba gravou, o save dela fica.
    if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === _uvpLastStoredSave) {
      localStorage.removeItem(STORAGE_KEY);
      _uvpLastStoredSave = null;
    }
  } catch (e) { /* sem localStorage: não há cópia velha */ }
  _uvpSetSaveHealth('indexedDB');
}

/**
 * Salva o estado no localStorage e no IndexedDB. Devolve true se o save ficou ou vai ficar em algum
 * dos dois; false se não há onde guardar.
 */
function saveState(opts) {
  const options = opts || {};
  let localOk = false;
  try {
    if (state && state.meta) state.meta.lastSavedAt = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (state) state.schemaVersion = CURRENT_SCHEMA_VERSION;
    const serialized = JSON.stringify(state);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, serialized);
        _uvpLastStoredSave = serialized;
        localOk = true;
      }
    } catch (lsErr) {
      _UVP_PERSISTENCE_BOOT.lastError = String((lsErr && lsErr.message) || lsErr);
      // Sem espaço, isto se repete a cada save: o diagnóstico guarda só a primeira vez.
      if (_uvpSaveHealth === 'ok' && typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:saveState:localStorage', lsErr);
    }
    const hasProgress = _uvpHasMeaningfulProgress(state);
    if (hasProgress && _UVP_PERSISTENCE_BOOT.idbRecoveryPending) {
      _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
    }
    const skipIdb = _UVP_PERSISTENCE_BOOT.idbRecoveryPending && !hasProgress && !options.forceIdb;
    const idbJob = skipIdb ? null
      : _uvpTrackIdb(_uvpQueueIdbSave(hasProgress ? [STORAGE_KEY, UVP_SAVE_KEYS.lastGood] : [STORAGE_KEY], serialized));
    if (localOk) {
      _uvpSetSaveHealth('ok');
      return true;
    }
    const idbAvailable = Boolean(idbJob) && typeof indexedDB !== 'undefined';
    if (!idbAvailable) {
      if (hasProgress) _uvpSetSaveHealth('failed');
      return false;
    }
    if (_uvpSaveHealth === 'ok') _uvpSaveHealth = 'indexedDB';
    idbJob.then(_uvpSettleSpilledSave);
    return true;
  } catch (e) {
    _UVP_PERSISTENCE_BOOT.lastError = String((e && e.message) || e);
    if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:saveState', e);
    return false;
  }
}
function fmtBerries(n) { return Number(n || 0).toLocaleString('pt-BR') + ' B$'; }
/**
 * Utilidades comuns do jogo, num lugar só (Pacote D). 01 carrega primeiro; os outros módulos
 * apontam para cá em vez de manter cópias locais. Também ficam em UVP.util (fachada do módulo 03).
 */
const UVP_UTIL = (function createUvpUtil() {
  /** Escapa texto para HTML (& < > " '). */
  function escHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
  }
  /** Mostra um aviso se a UI já existe (no teste sem DOM, não faz nada). */
  function safeToast(msg, kind) {
    if (typeof showToast === 'function') showToast(msg, kind || 'info');
  }
  /** Texto para comparar: sem acento, minúsculo e sem espaço nas pontas. */
  function norm(v) {
    return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
  /** Limita um número ao intervalo [min, max] (não número vira min). */
  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, Number(n) || 0));
  }
  /**
   * SHA-256 em hexadecimal, em JavaScript puro e síncrono (igual ao crypto.createHash('sha256') do Node).
   * Objeto vira JSON antes do hash.
   */
  function sha256Hex(str) {
    const utf8 = unescape(encodeURIComponent(typeof str === 'string' ? str : JSON.stringify(str ?? '')));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
    const l = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(l / 0x100000000);
    const lo = l >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < bytes.length; i += 64) {
      const W = new Array(64);
      for (let t = 0; t < 16; t++) {
        W[t] = (bytes[i + t*4] << 24) | (bytes[i + t*4 + 1] << 16) | (bytes[i + t*4 + 2] << 8) | bytes[i + t*4 + 3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rr(W[t-15], 7) ^ rr(W[t-15], 18) ^ (W[t-15] >>> 3);
        const s1 = rr(W[t-2], 17) ^ rr(W[t-2], 19) ^ (W[t-2] >>> 10);
        W[t] = (W[t-16] + s0 + W[t-7] + s1) | 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = H.map((x, idx) => (x + [a,b,c,d,e,f,g,h][idx]) | 0);
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  return Object.freeze({ escHtml, safeToast, norm, clamp, sha256Hex });
})();
if (typeof window !== 'undefined') window.UVP_UTIL = UVP_UTIL;

/** Escapa texto para HTML (nome curto usado pelas telas; o mesmo de UVP_UTIL.escHtml). */
function esc(str) {
  return UVP_UTIL.escHtml(str);
}
function showToast(msg, kind = 'info') {
  const box = document.getElementById('toast-box');
  const el = document.createElement('div');
  const colors = kind === 'err' ? 'bg-red-950/95 border-red-500/60 text-red-100'
    : kind === 'ok' ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
    : 'bg-slate-900/95 border-amber-500/50 text-amber-100';
  el.className = `px-3.5 py-2.5 rounded-xl border text-xs shadow-xl scene-fade ${colors}`;
  el.textContent = msg;
  // Um recado por vez: o novo toma o lugar do anterior.
  box.innerHTML = '';
  box.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
/**
 * Guarda onde está o foco e devolve uma função que o põe de volta. As telas são redesenhadas inteiras,
 * então o elemento antigo some; o novo é achado pelo id, por nome e valor (rádio) ou pelos data-*.
 */
function rememberFocus(el) {
  if (!el || el === document.body || typeof el.focus !== 'function') return () => false;
  const panel = el.closest && el.closest('.tab-panel');
  const esCss = (v) => String(v).replace(/["\\]/g, '\\$&');
  const data = Object.keys(el.dataset || {}).filter(k => k !== 'armed');
  let selector = '';
  if (el.id) selector = '#' + CSS.escape(el.id);
  else if (el.name) selector = `${el.tagName}[name="${esCss(el.name)}"]` + (el.type === 'radio' ? `[value="${esCss(el.value)}"]` : '');
  else if (data.length) selector = el.tagName + data.map(k => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${esCss(el.dataset[k])}"]`).join('');
  const isText = typeof el.selectionStart === 'number';
  const range = isText ? [el.selectionStart, el.selectionEnd] : null;
  return () => {
    const root = panel && panel.id ? document.getElementById(panel.id) : document;
    const target = el.isConnected ? el : (selector && root ? root.querySelector(selector) : null);
    if (!target || document.activeElement === target) return Boolean(target);
    target.focus({ preventScroll: true });
    if (range && typeof target.setSelectionRange === 'function') {
      try { target.setSelectionRange(range[0], range[1]); } catch (e) { /* campo de número não tem cursor marcável */ }
    }
    return document.activeElement === target;
  };
}

// --- Janelas: papel de diálogo, foco preso dentro, Esc fecha e o foco volta para onde estava ---
const _uvpDialogs = [];
const _uvpDialogBound = new WeakSet();
const DIALOG_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

function dialogFocusables(el) {
  return [...el.querySelectorAll(DIALOG_FOCUSABLE)].filter(x => x.getClientRects().length > 0);
}
function hasOpenDialog() { return _uvpDialogs.length > 0; }

/**
 * Trata `el` (o fundo escuro com a janela dentro) como diálogo.
 * @param {HTMLElement} el elemento já na tela
 * @param {{label: string, hide: () => void, focus?: HTMLElement|null}} opts nome lido em voz alta, como sumir com ela e onde o foco começa (null: fica onde está)
 */
function openDialog(el, opts) {
  for (let i = _uvpDialogs.length - 1; i >= 0; i--) {
    const d = _uvpDialogs[i];
    if (!d || !d.el || !d.el.isConnected) _uvpDialogs.splice(i, 1);
  }
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', opts.label);
  el.tabIndex = -1;
  let entry = _uvpDialogs.find(d => d.el === el);
  if (!entry) {
    entry = { el, restore: rememberFocus(document.activeElement), layer: el.style.zIndex };
    // Janela aberta de dentro de outra fica por cima dela, seja qual for a camada de cada uma.
    const layerOf = d => Number(getComputedStyle(d).zIndex) || 0;
    const below = Math.max(0, ..._uvpDialogs.map(d => layerOf(d.el)));
    if (_uvpDialogs.length && layerOf(el) <= below) el.style.zIndex = String(below + 1);
    _uvpDialogs.push(entry);
  }
  entry.hide = opts.hide;
  if (!_uvpDialogBound.has(el)) {
    _uvpDialogBound.add(el);
    el.addEventListener('click', (e) => { if (e.target === el) closeDialog(el); });
  }
  if (opts.focus !== null) (opts.focus || dialogFocusables(el)[0] || el).focus({ preventScroll: true });
}

function closeDialog(el) {
  const i = _uvpDialogs.findIndex(d => d.el === el);
  if (i < 0) return false;
  const [entry] = _uvpDialogs.splice(i, 1);
  entry.hide();
  el.style.zIndex = entry.layer;
  entry.restore();
  return true;
}

/** Esc fecha a janela de cima; Tab dá a volta dentro dela. Ligado uma vez no boot (10). */
function handleDialogKeys(ev) {
  const top = _uvpDialogs[_uvpDialogs.length - 1];
  if (!top) return;
  if (ev.key === 'Escape') { ev.preventDefault(); closeDialog(top.el); return; }
  if (ev.key !== 'Tab') return;
  const list = dialogFocusables(top.el);
  if (!list.length) { ev.preventDefault(); top.el.focus(); return; }
  const at = list.indexOf(document.activeElement);
  if (ev.shiftKey ? at <= 0 : at === list.length - 1 || at < 0) {
    ev.preventDefault();
    list[ev.shiftKey ? list.length - 1 : 0].focus();
  }
}

// --- Folha de baixo: no celular em pé, a dobra (<details>) marcada com data-sheet abre como janela que sobe ---
const SHEET_SCREEN = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 640px) and (orientation: portrait)') : null;
function usesSheets() { return Boolean(SHEET_SCREEN && SHEET_SCREEN.matches); }
function closeSheets() { _uvpDialogs.filter(d => d.el && d.el.dataset && d.el.dataset.sheet).forEach(d => closeDialog(d.el)); }
// Virou o aparelho: folha e dobra são a mesma peça em telas diferentes; ela recomeça fechada.
if (SHEET_SCREEN && SHEET_SCREEN.addEventListener) SHEET_SCREEN.addEventListener('change', () => {
  closeSheets();
  document.querySelectorAll('details[open] > [data-sheet]').forEach(el => { /** @type {HTMLDetailsElement} */ (el.parentElement).open = false; });
});

/** Só abre a folha depois da animação transform (0,28 s) da aba, para position:fixed não ficar preso nela. */
function _afterTabTransform(el, run) {
  const tab = el && el.closest ? el.closest('.tab-panel') : null;
  const running = tab && typeof tab.getAnimations === 'function'
    ? tab.getAnimations().filter(a => a.playState === 'running')
    : [];
  if (!running.length) { run(); return; }
  el.setAttribute('data-sheet-pending', '1');
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.removeAttribute('data-sheet-pending');
    run();
  };
  Promise.allSettled(running.map(a => a.finished)).then(finish);
  setTimeout(finish, 320);
}

/** O recheio da folha: usa data-sheet e data-no-fold (nunca .card); alça e título só aparecem no celular em pé. */
function sheetHtml(id, title, body) {
  return `<div class="uvp-sheet" data-sheet="${esc(id)}" data-no-fold="1"><div class="uvp-sheet-panel" data-no-fold="1">
    <div class="uvp-sheet-head"><button type="button" class="uvp-sheet-grip" aria-label="Fechar"></button><h2 class="uvp-sheet-title">${esc(title)}</h2></div>
    <div class="uvp-sheet-body space-y-4 pt-3">${body}</div>
  </div></div>`;
}

/**
 * Liga a folha de uma dobra já desenhada. Estar aberta é só da tela: `onToggle` guarda numa variável, nunca na partida.
 * @param {HTMLDetailsElement} fold dobra cujo recheio veio de sheetHtml
 * @param {(open: boolean) => void} onToggle
 */
function bindSheet(fold, onToggle) {
  const el = /** @type {HTMLElement} */ (fold.querySelector('[data-sheet]'));
  if (!el) return;
  const panel = /** @type {HTMLElement} */ (el.firstElementChild);
  const titleEl = panel.querySelector('.uvp-sheet-title');
  const opts = { label: titleEl ? titleEl.textContent : 'Detalhes', hide: () => { fold.open = false; onToggle(false); } };
  // Redesenho da aba: remove a folha antiga desconectada e reconstrói a nova se continuar aberta no retrato.
  const kept = _uvpDialogs.findIndex(d => d.el && d.el.dataset && d.el.dataset.sheet === el.dataset.sheet && d.el !== el);
  if (kept >= 0 && fold.open && usesSheets()) {
    _uvpDialogs[kept].el = el;
    el.dataset.kept = '1';
    openDialog(el, { ...opts, focus: null });
  } else if (kept >= 0) {
    _uvpDialogs.splice(kept, 1);
  }
  fold.addEventListener('toggle', () => {
    onToggle(fold.open);
    if (!fold.open) {
      el.removeAttribute('data-sheet-pending');
      closeDialog(el);
    } else if (usesSheets() && el.isConnected && !_uvpDialogs.some(d => d.el === el)) {
      _afterTabTransform(el, () => {
        if (fold.open && usesSheets() && el.isConnected && !_uvpDialogs.some(d => d.el === el)) openDialog(el, opts);
      });
    }
  });
  // Alça: um toque fecha; arrastar para baixo (> 72 px) também. Arrasto curto devolve a folha com suavidade.
  let from = null;
  let moved = 0;
  const grip = /** @type {HTMLElement} */ (panel.querySelector('.uvp-sheet-grip'));
  const release = (snap) => {
    from = null;
    if (snap) {
      panel.setAttribute('data-sheet-snap', '1');
      setTimeout(() => panel.removeAttribute('data-sheet-snap'), 200);
    } else {
      panel.removeAttribute('data-sheet-snap');
    }
    panel.style.transform = '';
  };
  grip.addEventListener('pointerdown', (e) => {
    from = e.clientY;
    moved = 0;
    panel.removeAttribute('data-sheet-snap');
    if (grip.setPointerCapture) grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', (e) => {
    if (from === null) return;
    moved = Math.max(0, e.clientY - from);
    panel.style.transform = `translateY(${moved}px)`;
  });
  grip.addEventListener('pointerup', () => {
    const closeNow = moved > 72;
    release(!closeNow && moved > 0);
    if (closeNow) closeDialog(el);
  });
  grip.addEventListener('pointercancel', () => { moved = 0; release(true); });
  grip.addEventListener('click', () => { if (moved < 8) closeDialog(el); moved = 0; });
}

function openModal(title, html) {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  overlay.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
  openDialog(overlay, { label: title, hide: () => overlay.classList.add('hidden'), focus: document.getElementById('modal-close') });
}

/**
 * Mares e agulhas com nome em português (31/12): o save antigo guarda os nomes velhos em valores e chaves.
 * Fica antes de loadState(): o save é lido na carga do arquivo, e estas tabelas precisam já existir.
 * Mesma troca de scripts/codex/mares-em-portugues.mjs, com o artigo acertado. Idempotente.
 */
const UVP_MARES_PT = [
  ['Eternal Pose', 'Agulha Eterna', 'f'], ['Pose Eterna', 'Agulha Eterna', 'f'], ['Log Poses', 'Ponteiros de Rota', 'm'], ['Log Pose', 'Ponteiro de Rota', 'm'], // mares: nome antigo de propósito
  ['North Blue', 'Mar do Norte', 'm'], ['East Blue', 'Mar do Leste', 'm'], ['West Blue', 'Mar do Oeste', 'm'], ['South Blue', 'Mar do Sul', 'm'], // mares: nome antigo de propósito
  ['Grand Line', 'Grande Linha', 'f'], ['Red Line', 'Linha Vermelha', 'f'], ['Calm Belt', 'Cinturão da Calmaria', 'm'] // mares: nome antigo de propósito
];
const UVP_MARES_ART = { f: { no: 'na', do: 'da', o: 'a', ao: 'à', pro: 'pra', pelo: 'pela', num: 'numa', um: 'uma', todo: 'toda' }, m: { na: 'no', da: 'do', a: 'o', 'à': 'ao', pra: 'pro', pela: 'pelo', numa: 'num', uma: 'um', toda: 'todo' } };
const UVP_MARES_RE = UVP_MARES_PT.map(([velho, novo, g]) => {
  const e = velho.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { velho, novo, tab: UVP_MARES_ART[g], art: new RegExp('(?<![\\p{L}\\d_])(' + Object.keys(UVP_MARES_ART[g]).join('|') + ') ' + e + '(?![\\p{L}\\d_])', 'giu'), nome: new RegExp('(?<![\\p{L}\\d_])' + e + '(?![\\p{L}\\d_])', 'giu') };
});
function uvpMaresTexto(t) {
  if (typeof t !== 'string' || !/blue|line|pose|belt/i.test(t)) return t;
  let s = t;
  UVP_MARES_RE.forEach(r => {
    s = s.replace(r.art, (tudo, a) => { const w = r.tab[a.toLowerCase()] || a.toLowerCase(); const f = (a[0] === a[0].toUpperCase() && a[0] !== a[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w) + ' ' + r.novo; return tudo === tudo.toUpperCase() ? f.toUpperCase() : f; });
    s = s.replace(r.nome, (tudo) => (tudo === tudo.toUpperCase() ? r.novo.toUpperCase() : r.novo));
  });
  return s;
}
function uvpMaresEmPortugues(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 40) return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) { const v = obj[i]; if (typeof v === 'string') obj[i] = uvpMaresTexto(v); else if (v && typeof v === 'object') uvpMaresEmPortugues(v, depth + 1); }
    return obj;
  }
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    const nk = uvpMaresTexto(k);
    const nv = typeof v === 'string' ? uvpMaresTexto(v) : v;
    if (nv && typeof nv === 'object') uvpMaresEmPortugues(nv, depth + 1);
    if (nk !== k) { delete obj[k]; if (!(nk in obj)) obj[nk] = nv; } else if (nv !== v) obj[k] = nv;
  }
  return obj;
}

/**
 * Técnicas de selo e feitiçaria em português (31/12): no save, só os campos de categoria, natureza e origem
 * dessas técnicas mudam (o texto delas vem do códex). Fica antes de loadState, que roda na carga do arquivo.
 */
const UVP_TECNICAS_PT = Object.freeze({
  category: { 'Ninjutsu': 'Arte Furtiva', 'Taijutsu': 'Arte Corporal', 'Genjutsu': 'Arte da Ilusão', 'Fūinjutsu': 'Arte de Selamento', 'Dōjutsu': 'Arte do Olhar', 'Kekkei Genkai': 'Herança de Sangue', 'Kekkei Tōta': 'Herança Tripla', 'Senjutsu': 'Arte do Eremita', 'Kinjutsu': 'Arte Proibida', 'Shinjutsu': 'Arte Divina', 'Kuchiyose': 'Invocação', 'Karma / Ferramenta Ninja': 'Marca e Ferramentas' }, // técnicas: nome antigo de propósito
  nature: { 'Katon': 'Fogo', 'Suiton': 'Água', 'Doton': 'Terra', 'Fūton': 'Vento', 'Raiton': 'Raio', 'Yin': 'Espírito', 'Yang': 'Corpo', 'Yin-Yang': 'Espírito e corpo', 'Divino (Shinjutsu)': 'Divino' } // técnicas: nome antigo de propósito
});
/** Nomes dos sistemas de poder em português (31/12): no save, só o valor que é o nome inteiro de um sistema muda. */
const UVP_SISTEMAS_PT = Object.freeze({ 'Chakra / Ninjutsu': 'Alento / Artes Furtivas', 'Reiatsu / Lâmina Espiritual': 'Lâmina Espiritual', 'Chakra': 'Alento', 'Reiatsu': 'Pressão Espiritual', 'Nen': 'Aura', 'Ki': 'Energia Vital' }); // sistemas: nome antigo de propósito
function uvpTecnicasEmPortugues(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 40) return obj;
  if (Array.isArray(obj)) { obj.forEach((v, i) => { if (typeof v === 'string' && UVP_SISTEMAS_PT[v]) obj[i] = UVP_SISTEMAS_PT[v]; else uvpTecnicasEmPortugues(v, depth + 1); }); return obj; }
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && UVP_TECNICAS_PT[k]) {
      const nv = UVP_TECNICAS_PT[k][v] || (k === 'nature' ? v.replace(/^(.+) \((?:Shakuton|Ranton|Jiton|Enton|Jinton|Bakuton|Mokuton|Futton|Hyōton|Yōton|Kōton|Shōton|Taifū)\)$/, '$1') : v);
      if (nv !== v) obj[k] = nv;
    } else if (typeof v === 'string' && k === 'origin' && /^(Canônico \((Naruto|Shippūden|Boruto)\)|Original \(Ilhas Shinobi\))$/.test(v)) obj[k] = 'Clãs de Selos'; // sistemas: nome antigo de propósito
    else if (typeof v === 'string' && UVP_SISTEMAS_PT[v]) obj[k] = UVP_SISTEMAS_PT[v];
    else if (v && typeof v === 'object') uvpTecnicasEmPortugues(v, depth + 1);
  }
  return obj;
}

let state = loadState();

// === RELÓGIO ÚNICO DO MUNDO (UVP_CLOCK) ===
// Há um só dia no jogo, guardado em state.enginesV6.worldSim.day.
// state.worldDay continua existindo para o código antigo e para os saves, mas é um
// apelido: ler devolve o dia do relógio e escrever grava no relógio.
// Avançar o tempo é feito só por UVP_WORLD_SIM.advanceDays(n, motivo) (módulo 11);
// pulseLivingWorld (04) apenas chama advanceDays(1).
// A hora do dia (Pacote A1) mora no mesmo relógio, em worldSim.minute (0..1439).
// state.sceneTimeHour ("HH:MM") é apelido dela. As horas andam só por
// UVP_WORLD_SIM.advanceHours, que vira o dia pelo advanceDays ao passar da meia-noite.
const UVP_CLOCK = (function createUvpClock() {
  // Dia guardado aqui enquanto state.enginesV6 ainda não existe (início do jogo, saves antigos).
  let fallbackDay = 1;
  // Minuto do dia nas mesmas condições (o jogo começa às 06:00, com a maré da manhã).
  const START_MINUTE = 6 * 60;
  let fallbackMinute = START_MINUTE;

  function normalizeMinute(n) {
    const m = Math.floor(Number(n));
    return Number.isFinite(m) ? ((m % 1440) + 1440) % 1440 : START_MINUTE;
  }

  /** "HH:MM" de um minuto do dia. */
  function formatMinute(m) {
    const x = normalizeMinute(m);
    return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  }

  /** Minuto do dia de um texto "HH:MM" (ou null se não for hora). */
  function parseHour(text) {
    const mt = String(text || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!mt) return null;
    const h = Number(mt[1]), mi = Number(mt[2]);
    return (h < 24 && mi < 60) ? h * 60 + mi : null;
  }

  function normalizeDay(n) {
    const d = Math.floor(Number(n));
    return Number.isFinite(d) && d >= 1 ? d : 1;
  }

  function simClockOf(target) {
    const v6 = target && target.enginesV6;
    return v6 && v6.worldSim && typeof v6.worldSim === 'object' ? v6.worldSim : null;
  }

  /**
   * Instala state.worldDay como apelido do relógio único. Idempotente: pode ser
   * chamado de novo se algum código tiver apagado a propriedade.
   * @param {object} target o objeto de estado do jogo
   * @returns {boolean} true se o apelido está instalado
   */
  function install(target) {
    if (!target || typeof target !== 'object') return false;
    installHour(target);
    const desc = Object.getOwnPropertyDescriptor(target, 'worldDay');
    if (desc && typeof desc.get === 'function' && desc.get.__uvpClock) return true;
    const current = desc && 'value' in desc ? desc.value : undefined;
    const ws0 = simClockOf(target);
    // Saves antigos podem ter os dois dias diferentes: vale o maior.
    fallbackDay = Math.max(normalizeDay(current), ws0 && typeof ws0.day === 'number' ? normalizeDay(ws0.day) : 1);
    if (ws0) ws0.day = fallbackDay;
    const getter = function () {
      const ws = simClockOf(target);
      if (!ws) return fallbackDay;
      // Um save carregado por Object.assign grava worldDay antes de trocar enginesV6;
      // se o relógio novo ficou para trás, alinha pelo maior.
      if (typeof ws.day !== 'number' || !Number.isFinite(ws.day) || ws.day < fallbackDay) ws.day = fallbackDay;
      fallbackDay = ws.day;
      return ws.day;
    };
    getter.__uvpClock = true;
    Object.defineProperty(target, 'worldDay', {
      configurable: true,
      enumerable: true,
      get: getter,
      set(n) {
        fallbackDay = normalizeDay(n);
        const ws = simClockOf(target);
        if (ws) ws.day = fallbackDay;
      }
    });
    return true;
  }

  /**
   * Instala state.sceneTimeHour como apelido de worldSim.minute. Saves antigos guardavam só o
   * texto da hora: ele vira o minuto inicial do relógio.
   */
  function installHour(target) {
    const desc = Object.getOwnPropertyDescriptor(target, 'sceneTimeHour');
    if (desc && typeof desc.get === 'function' && desc.get.__uvpClock) return;
    const legacy = desc && 'value' in desc ? parseHour(desc.value) : null;
    const ws0 = simClockOf(target);
    if (ws0 && typeof ws0.minute === 'number' && Number.isFinite(ws0.minute)) fallbackMinute = normalizeMinute(ws0.minute);
    else if (legacy !== null) fallbackMinute = legacy;
    if (ws0) ws0.minute = fallbackMinute;
    const getter = function () {
      const ws = simClockOf(target);
      if (ws) {
        if (typeof ws.minute !== 'number' || !Number.isFinite(ws.minute)) ws.minute = fallbackMinute;
        fallbackMinute = normalizeMinute(ws.minute);
      }
      return formatMinute(fallbackMinute);
    };
    getter.__uvpClock = true;
    Object.defineProperty(target, 'sceneTimeHour', {
      configurable: true,
      enumerable: true,
      get: getter,
      // Escrita direta de texto só é aceita como migração (hora válida); o tempo anda por advanceHours.
      set(v) {
        const m = parseHour(v);
        if (m === null) return;
        fallbackMinute = m;
        const ws = simClockOf(target);
        if (ws) ws.minute = m;
      }
    });
  }

  /** @returns {number} minuto do dia (0..1439) */
  function getMinute() {
    if (typeof state === 'undefined' || !state) return fallbackMinute;
    install(state);
    const ws = simClockOf(state);
    if (ws && typeof ws.minute === 'number') fallbackMinute = normalizeMinute(ws.minute);
    return fallbackMinute;
  }

  /**
   * Põe o relógio num minuto do dia. Só para o advanceHours (módulo 11), reinício e testes.
   * @param {number} m minuto do dia
   */
  function setMinute(m) {
    fallbackMinute = normalizeMinute(m);
    if (typeof state !== 'undefined' && state) {
      install(state);
      const ws = simClockOf(state);
      if (ws) ws.minute = fallbackMinute;
    }
    return fallbackMinute;
  }

  /** @returns {number} o dia atual do mundo (1 ou mais) */
  function getDay() {
    if (typeof state === 'undefined' || !state) return fallbackDay;
    install(state);
    return state.worldDay;
  }

  /**
   * Define o dia diretamente. Só para reinício de campanha, testes e migração:
   * para o tempo passar, use UVP_WORLD_SIM.advanceDays.
   * @param {number} n novo dia (mínimo 1)
   */
  function setDay(n) {
    if (typeof state === 'undefined' || !state) { fallbackDay = normalizeDay(n); return fallbackDay; }
    install(state);
    state.worldDay = n;
    return state.worldDay;
  }

  return Object.freeze({ install, getDay, setDay, getMinute, setMinute, formatMinute, START_MINUTE });
})();
UVP_CLOCK.install(state);
if (typeof window !== 'undefined') window.UVP_CLOCK = UVP_CLOCK;

// === FONTE ÚNICA DAS FATIAS DUPLICADAS (UVP_SLICES, Pacote D) ===
// Cada fato do jogo mora num lugar só (o "dono"). Os campos antigos que guardavam o mesmo fato
// viram espelhos: propriedades de acesso que leem e escrevem no dono. Assim o código antigo
// continua funcionando, o save continua com os campos (o JSON lê o espelho) e não existe mais
// "sincronizar": não há duas cópias para divergir. Mesmo padrão do UVP_CLOCK (dia e hora).
// Dono de cada fatia e por quê: docs/architecture/adr-0002-fonte-unica-das-fatias.md.
const UVP_SLICES = (function createUvpSlices() {
  const MARK = '__uvpSlice';
  const pick = (obj, path) => path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
  const int = (lo, hi) => (x) => {
    const n = Math.round(Number(x));
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
  };
  const pct = int(0, 100);

  /**
   * Fatias escalares: dono [caminho, chave] e espelhos [caminho, chave].
   * seedFrom diz quem vale quando um save antigo traz os dois valores diferentes
   * (o lado que o jogo antigo tratava como verdade ao sincronizar).
   */
  const SCALARS = Object.freeze([
    { id: 'casco', owner: [['enginesV6', 'craft', 'wear'], 'hull'], seedFrom: 'mirror', norm: pct,
      mirrors: [[['meta'], 'hull'], [['shipParts'], 'casco'], [['shipSystems', 'casco'], 'val']] },
    { id: 'velame', owner: [['enginesV6', 'craft', 'wear'], 'rigging'], seedFrom: 'owner', norm: pct,
      mirrors: [[['shipSystems', 'vela'], 'val']] },
    { id: 'mantimentos', owner: [['meta'], 'supplies'], seedFrom: 'owner', norm: pct,
      mirrors: [[['shipSystems', 'mantimentos'], 'val'], [['survivalState'], 'rations']] },
    { id: 'agua', owner: [['survivalState'], 'water'], seedFrom: 'owner', norm: pct,
      mirrors: [[['shipSystems', 'agua'], 'val']] },
    { id: 'fadigaTripulacao', owner: [['enginesV6', 'voyage'], 'crewFatigue'], seedFrom: 'owner', norm: pct,
      mirrors: [[['crewMorale'], 'fatigue']] },
    { id: 'calorAlfandega', owner: [['enginesV6', 'econ'], 'contrabandHeat'], seedFrom: 'owner', norm: pct,
      mirrors: [[['sys5Engines', 'portEcology'], 'contrabandHeat']] }
  ]);

  function seeded(target) {
    if (!target.uvpSlices || typeof target.uvpSlices !== 'object') target.uvpSlices = {};
    return target.uvpSlices;
  }

  /** Instala um espelho escalar (idempotente). */
  function mirror(holder, key, ownerObj, ownerKey, norm) {
    const d = Object.getOwnPropertyDescriptor(holder, key);
    if (d && d.get && d.get[MARK] && d.get.owner === ownerObj) return false;
    const get = function () { return ownerObj[ownerKey]; };
    get[MARK] = true;
    get.owner = ownerObj;
    Object.defineProperty(holder, key, {
      configurable: true, enumerable: true, get,
      set(v) { const n = norm(v); if (n !== null) ownerObj[ownerKey] = n; }
    });
    return true;
  }

  function installScalars(target) {
    const seeds = seeded(target);
    SCALARS.forEach(spec => {
      const ownerObj = pick(target, spec.owner[0]);
      if (!ownerObj || typeof ownerObj !== 'object') return;
      const ok = spec.owner[1];
      spec.mirrors.forEach(([path, key]) => {
        const holder = pick(target, path);
        if (!holder || typeof holder !== 'object') return;
        const d = Object.getOwnPropertyDescriptor(holder, key);
        const plain = d && 'value' in d ? spec.norm(d.value) : null;
        const own = spec.norm(ownerObj[ok]);
        // Primeira vez (save antigo ou estado novo): o 1º espelho com valor decide quando seedFrom
        // é 'mirror' (o jogo antigo tratava esse campo como verdade); depois, o dono vale.
        if (!seeds[spec.id] && spec.seedFrom === 'mirror' && plain !== null) { ownerObj[ok] = plain; seeds[spec.id] = 1; }
        else if (own === null) ownerObj[ok] = plain !== null ? plain : 100;
        mirror(holder, key, ownerObj, ok, spec.norm);
      });
      seeds[spec.id] = 1;
    });
  }

  /** Rótulo de postura pela nota de reputação (antes calculado pelo UVP_WORLD_SYNC). */
  function stanceOf(score) {
    const n = Number(score) || 0;
    return n >= 20 ? 'Temido/Respeitado' : n >= 5 ? 'Notado' : n <= -10 ? 'Hostil' : 'Desconhecido';
  }

  /** Reputação por mar: dono enginesV6.social.globalReputation[mar]; regionReputations[i].score espelha. */
  function installReputation(target) {
    const soc = pick(target, ['enginesV6', 'social']);
    if (!soc || !Array.isArray(target.regionReputations)) return;
    if (!soc.globalReputation || typeof soc.globalReputation !== 'object') soc.globalReputation = {};
    const rep = soc.globalReputation;
    const seeds = seeded(target);
    target.regionReputations.forEach(entry => {
      if (!entry || !entry.region) return;
      const region = String(entry.region);
      const d = Object.getOwnPropertyDescriptor(entry, 'score');
      if (d && d.get && d.get[MARK] && d.get.owner === rep) return;
      const plain = d && 'value' in d ? Number(d.value) : NaN;
      // O jogo antigo copiava a nota legada para o motor a cada cena: num save antigo, ela vale.
      if ((!seeds.reputacao && Number.isFinite(plain)) || typeof rep[region] !== 'number') rep[region] = Number.isFinite(plain) ? plain : 0;
      const get = function () { return rep[region]; };
      get[MARK] = true;
      get.owner = rep;
      Object.defineProperty(entry, 'score', {
        configurable: true, enumerable: true, get,
        set(v) { const n = Number(v); if (Number.isFinite(n)) rep[region] = Math.max(-100, Math.min(100, Math.round(n))); }
      });
      const sget = function () { return stanceOf(rep[region]); };
      sget[MARK] = true;
      Object.defineProperty(entry, 'stance', { configurable: true, enumerable: true, get: sget, set() {} });
    });
    seeds.reputacao = 1;
    // Influência regional do painel sistêmico é a reputação no mar atual (leitura).
    const dip = pick(target, ['sys5Engines', 'diplomacy']);
    if (dip) {
      const dd = Object.getOwnPropertyDescriptor(dip, 'regionalInfluence');
      if (!(dd && dd.get && dd.get[MARK])) {
        const iget = function () {
          const sea = (target.meta && target.meta.startingSea) || 'Mar do Leste';
          return Number(rep[sea]) || 0;
        };
        iget[MARK] = true;
        Object.defineProperty(dip, 'regionalInfluence', { configurable: true, enumerable: true, get: iget, set() {} });
      }
    }
  }

  /** Ferimento é um registro só (state.injuries); a lista de sequelas do combate é leitura dele. */
  function permanentLabels(target) {
    return (Array.isArray(target.injuries) ? target.injuries : [])
      .filter(inj => inj && typeof inj === 'object' && (inj.permanent || String(inj.severity || '').toLowerCase() === 'permanente')
        && /^capit/i.test(String(inj.target || 'Capitão')))
      .map(inj => String(inj.label || inj.name || 'Sequela'));
  }

  function installInjuries(target) {
    const combat = pick(target, ['enginesV6', 'combat']);
    if (!combat) return;
    const d = Object.getOwnPropertyDescriptor(combat, 'permanentInjuries');
    if (d && d.get && d.get[MARK]) return;
    if (!Array.isArray(target.injuries)) target.injuries = [];
    const absorb = (list) => {
      // Save antigo: sequela que só existia no combate entra no registro único.
      (Array.isArray(list) ? list : []).forEach(txt => {
        const label = String(txt || '').replace(/\s*·\s*Dia\s+\d+\s*$/, '').trim();
        if (!label || permanentLabels(target).some(l => l.toLowerCase() === label.toLowerCase())) return;
        target.injuries.push({ id: 'INJ-LEGADO-' + (target.injuries.length + 1), target: 'Capitão', label, part: 'corpo', severity: 'permanente', permanent: true, daysRemaining: null, cause: 'SAVE_ANTIGO' });
      });
    };
    if (d && 'value' in d) absorb(d.value);
    const get = function () { return permanentLabels(target); };
    get[MARK] = true;
    Object.defineProperty(combat, 'permanentInjuries', { configurable: true, enumerable: true, get, set: absorb });
  }

  /** Materiais da forja são linhas do inventário do navio; craft.inventory é a vista código→quantidade. */
  const CRAFT_CODE = /^(ITEM|RESINA|MAT)-[A-Z0-9-]+$/;
  function inventoryView(target) {
    const list = () => (Array.isArray(target.shipInventory) ? target.shipInventory : (target.shipInventory = []));
    const find = (code) => list().find(it => it && String(it.id || '').toUpperCase() === code);
    const label = (code) => {
      const eng = (typeof window !== 'undefined' && window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.getEntityReadOnly === 'function')
        ? window.UVP_ENGINES_V6.getEntityReadOnly(code) : null;
      return eng && eng.name ? eng.name : code;
    };
    const setQty = (code, n) => {
      const qty = Math.max(0, Math.round(Number(n) || 0));
      const arr = list();
      const i = arr.findIndex(it => it && String(it.id || '').toUpperCase() === code);
      if (i >= 0) { if (qty > 0) arr[i].qty = qty; else arr.splice(i, 1); }
      else if (qty > 0) arr.push({ id: code, item: label(code), qty, note: 'Material de forja' });
    };
    const keys = () => list().filter(it => it && CRAFT_CODE.test(String(it.id || '').toUpperCase())).map(it => String(it.id).toUpperCase());
    return new Proxy({}, {
      get(_, k) {
        if (typeof k !== 'string') return undefined;
        if (k === 'toJSON') return () => keys().reduce((o, c) => { o[c] = Number(find(c).qty) || 0; return o; }, {});
        const it = find(k.toUpperCase());
        return it ? Number(it.qty) || 0 : undefined;
      },
      set(_, k, v) { if (typeof k === 'string') setQty(k.toUpperCase(), v); return true; },
      deleteProperty(_, k) { if (typeof k === 'string') setQty(k.toUpperCase(), 0); return true; },
      has(_, k) { return typeof k === 'string' && Boolean(find(k.toUpperCase())); },
      ownKeys() { return keys(); },
      getOwnPropertyDescriptor(_, k) {
        const it = typeof k === 'string' ? find(k.toUpperCase()) : null;
        return it ? { configurable: true, enumerable: true, writable: true, value: Number(it.qty) || 0 } : undefined;
      }
    });
  }

  function installInventory(target) {
    const craft = pick(target, ['enginesV6', 'craft']);
    if (!craft) return;
    const d = Object.getOwnPropertyDescriptor(craft, 'inventory');
    if (d && d.get && d.get[MARK]) return;
    const view = inventoryView(target);
    const absorb = (obj) => {
      // Save antigo: o maior valor entre as duas cópias vale (nada some do jogador).
      Object.keys(obj && typeof obj === 'object' ? obj : {}).forEach(code => {
        const up = String(code).toUpperCase();
        const n = Number(obj[code]) || 0;
        if (n > (view[up] || 0)) view[up] = n;
      });
    };
    if (d && 'value' in d) absorb(d.value);
    const get = function () { return view; };
    get[MARK] = true;
    Object.defineProperty(craft, 'inventory', { configurable: true, enumerable: true, get, set: absorb });
  }

  // --- Local atual: um mapa só (o atlas de ilhas). Dono: state.islandCode (código da ilha). ---
  // state.currentIsland, meta.location, meta.startingSea (mar atual) e enginesV6.voyage.currentLocId
  // são leituras dele. Antes, o capitão começava na EB-001 enquanto a viagem dizia LOC-001.
  let atlas = null;
  const atlasIdx = { code: new Map(), loc: new Map(), name: new Map() };
  const islandViews = new Map();

  /**
   * Registra o atlas (ALL_ISLANDS). Chamado uma vez, logo depois que o atlas é gerado.
   * @param {object[]} list ilhas do atlas
   */
  function setAtlas(list) {
    atlas = Array.isArray(list) ? list : null;
    ['code', 'loc', 'name'].forEach(k => atlasIdx[k].clear());
    islandViews.clear();
    (atlas || []).forEach(isl => {
      atlasIdx.code.set(String(isl.code).toUpperCase(), isl);
      if (isl.locId) atlasIdx.loc.set(String(isl.locId).toUpperCase(), isl);
      atlasIdx.name.set(String(isl.name).toLowerCase(), isl);
    });
  }

  /**
   * Acha uma ilha do atlas por código (EB-001), local da campanha (LOC-001) ou nome.
   * Aceita também um objeto de ilha (antigo ou novo).
   * @param {string|object} ref
   * @returns {object|null} a ilha do atlas (não copie para gravar: grave o código)
   */
  function findIsland(ref) {
    if (!atlas || ref === null || ref === undefined) return null;
    if (typeof ref === 'object') return findIsland(ref.code) || findIsland(ref.locId) || findIsland(ref.name);
    const raw = String(ref).trim();
    if (!raw) return null;
    const up = raw.toUpperCase();
    const loc = up.match(/LOC-\d{3}/);
    return atlasIdx.code.get(up) || atlasIdx.loc.get(up) || (loc ? atlasIdx.loc.get(loc[0]) : null) || atlasIdx.name.get(raw.toLowerCase()) || null;
  }

  /** Cópia estável da ilha para leitura em state.currentIsland (uma por código). */
  function islandView(code) {
    const isl = atlasIdx.code.get(String(code || '').toUpperCase()) || (atlas && atlas[0]);
    if (!isl) return null;
    if (!islandViews.has(isl.code)) islandViews.set(isl.code, Object.assign({}, isl));
    return islandViews.get(isl.code);
  }

  function plainValue(holder, key) {
    const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
    return d && 'value' in d ? d.value : undefined;
  }

  function locationAccessor(holder, key, target, read, write) {
    if (!holder || typeof holder !== 'object') return;
    const d = Object.getOwnPropertyDescriptor(holder, key);
    if (d && d.get && d.get[MARK] && d.get.owner === target) return;
    const get = function () { return read(islandView(target.islandCode)); };
    get[MARK] = true;
    get.owner = target;
    Object.defineProperty(holder, key, { configurable: true, enumerable: true, get, set: write });
  }

  function installLocation(target) {
    if (!atlas || !atlas.length) return;
    const seeds = seeded(target);
    if (!atlasIdx.code.has(String(target.islandCode || '').toUpperCase())) {
      // Save antigo ou estado novo: a ilha atual que o jogo mostrava decide; sem ela, a ilha inicial.
      const from = findIsland(target.islandCode) || findIsland(plainValue(target, 'currentIsland')) || findIsland(plainValue(target.meta, 'location'));
      target.islandCode = (from || atlas[0]).code;
    }
    const moveTo = (ref) => { const isl = findIsland(ref); if (isl) target.islandCode = isl.code; };
    locationAccessor(target, 'currentIsland', target, isl => isl, moveTo);
    locationAccessor(target.meta, 'location', target, isl => (isl ? isl.name : ''), moveTo);
    // O mar atual é o mar da ilha; escrever só o mar não move o navio.
    locationAccessor(target.meta, 'startingSea', target, isl => (isl ? isl.sea : 'Mar do Leste'), () => {});
    // meta.sea é o nome do mar (antes a cena gravava ali o estado do mar; isso agora é meta.seaCondition).
    locationAccessor(target.meta, 'sea', target, isl => (isl ? isl.sea : 'Mar do Leste'), () => {});
    locationAccessor(pick(target, ['enginesV6', 'voyage']), 'currentLocId', target, isl => (isl ? (isl.locId || isl.code) : 'LOC-001'), moveTo);
    // Estar no mar é ter viagem em curso (Pacote E); o modo antigo só lê isso.
    viewAccessor(target.meta, 'mode', () => (pick(target, ['enginesV6', 'voyage', 'active']) ? 'sea' : 'docked'));
    seeds.local = 1;
  }

  // --- Tempo (Pacote V): o dono é a sequência de frentes por região (weatherFrontAt, módulo 02),
  // função pura da semente e do dia. Os campos antigos de clima viram leitura dela; escrever neles
  // não muda o tempo (quem manda no tempo é o mundo, não a cena nem o painel).
  const WEATHER_TEXT_FALLBACK = 'Céu aberto';
  function weatherView(target) {
    return (typeof weatherViewFor === 'function') ? weatherViewFor(target) : null;
  }
  function viewAccessor(holder, key, read) {
    if (!holder || typeof holder !== 'object') return;
    const d = Object.getOwnPropertyDescriptor(holder, key);
    if (d && d.get && d.get[MARK]) return;
    const get = function () { return read(); };
    get[MARK] = true;
    Object.defineProperty(holder, key, { configurable: true, enumerable: true, get, set() {} });
  }
  function installWeather(target) {
    const text = () => { const w = weatherView(target); return w ? w.text : WEATHER_TEXT_FALLBACK; };
    viewAccessor(target, 'weather', text);
    viewAccessor(target.meta, 'weather', text);
    viewAccessor(target.survivalState, 'weather', text);
    viewAccessor(target.meta, 'seaCondition', () => (typeof seaConditionFor === 'function') ? seaConditionFor(target) : 'Mar calmo');
    viewAccessor(target.survivalState, 'stormRisk', () => { const w = weatherView(target); return w ? w.stormRisk : 10; });
    viewAccessor(target, 'routeWeather', () => (typeof routeWeatherViewFor === 'function') ? routeWeatherViewFor(target) : []);
    viewAccessor(target.sys5Engines, 'oceanWeather', () => (typeof oceanWeatherViewFor === 'function') ? oceanWeatherViewFor(target)
      : { barometricHpa: 1013, windKnots: 10, currentDirection: 'Normal', hazardLevel: 'Baixo', stormTimer: 0 });
  }

  // --- Facções (Pacote V, etapa 2): o dono é o mundo vivo (state.factions e state.enginesV6.living).
  // Os contadores antigos de advancedSystems viram leitura dele.
  // Leitura direta da fatia (sem criar nada: o getter roda também ao salvar).
  function livingActive(target, key) {
    const v6 = target.enginesV6 || {};
    const list = v6.living && Array.isArray(v6.living[key]) ? v6.living[key] : [];
    const day = (v6.worldSim && Number(v6.worldSim.day)) || 1;
    return list.filter(x => x && x.fromDay <= day && x.untilDay >= day);
  }
  function installLiving(target) {
    const as = target.advancedSystems;
    if (!as || typeof as !== 'object') return;
    const cp = () => (Array.isArray(target.factions) ? target.factions : []).find(f => f && f.id === 'fac-gov-cp') || null;
    viewAccessor(as.cipherPol, 'heat', () => { const f = cp(); return f ? f.heat : 1; });
    viewAccessor(as.cipherPol, 'status', () => { const f = cp(); return f && f.heat >= 4 ? 'alerta' : 'vigilante'; });
    viewAccessor(as.tradeBlockades, 'blocked', () => livingActive(target, 'blockades').length);
    viewAccessor(as.tradeBlockades, 'status', () => { const b = livingActive(target, 'blockades'); return b.length ? 'bloqueio: ' + b.map(x => x.region).join(', ') : 'estável'; });
    viewAccessor(as.blackMarket, 'lots', () => livingActive(target, 'auctions').length);
    viewAccessor(as.territoryWar, 'wars', () => livingActive(target, 'uprisings').length);
  }

  // --- Economia (Pacote V, etapa 3): o dono é o mercado de cada ilha (UVP_ECON_ENGINE, estoque e
  // choques em enginesV6.econ; preço em islandMarketView, módulo 02). Os campos antigos viram leitura.
  function econShocksView(target) {
    const isles = (pick(target, ['enginesV6', 'econ']) || {}).islands || {};
    const out = {};
    Object.keys(isles).forEach(k => {
      const rec = isles[k];
      const sh = rec && Array.isArray(rec.shocks) ? rec.shocks : [];
      if (!sh.length) return;
      out[rec.code || k] = { priceMult: Number(sh.reduce((m, x) => m * (Number(x.mult) || 1), 1).toFixed(2)), dProsperity: 0, dCorruption: 0, events: sh.map(x => ({ reason: x.reason, day: x.fromDay })) };
    });
    return out;
  }
  function installEconomy(target) {
    viewAccessor(target, 'economy', () => (typeof economyListViewFor === 'function') ? economyListViewFor(target) : []);
    viewAccessor(target, 'islandEconomyModifiers', () => econShocksView(target));
    const pe = pick(target, ['sys5Engines', 'portEcology']);
    if (pe) ['priceIndex', 'tariffPct', 'scarceGood', 'abundantGood'].forEach(f => viewAccessor(pe, f, () => (typeof portEcologyViewFor === 'function') ? portEcologyViewFor(target, f) : (f === 'priceIndex' ? 1 : '')));
  }

  // --- Jornal e recompensa (Pacote V, etapa 4): o dono é o mundo vivo (state.morgansNews, a lista
  // única de notícias, e os cartazes BNT em enginesV6.living.posters). A recompensa total e as
  // manchetes antigas do Relógio Mundial viram leitura.
  function installPress(target) {
    viewAccessor(target.meta, 'totalBounty', () => (typeof playerBountyViewFor === 'function') ? playerBountyViewFor(target) : 0);
    const ws = pick(target, ['enginesV6', 'worldSim']);
    if (ws) viewAccessor(ws, 'headlines', () => (typeof headlinesViewFor === 'function') ? headlinesViewFor(target) : []);
  }

  /**
   * Instala todos os espelhos que já têm dono no estado. Idempotente e barato: roda no boot, no
   * ensureState dos motores, depois de carregar save e depois de rollback de transação.
   * @param {object} target o objeto de estado do jogo
   */
  function install(target) {
    if (!target || typeof target !== 'object') return false;
    installScalars(target);
    installReputation(target);
    installInjuries(target);
    installInventory(target);
    installLocation(target);
    installWeather(target);
    installLiving(target);
    installEconomy(target);
    installPress(target);
    return true;
  }

  /** Relatório (para teste e diagnóstico): quem é dono de quê e se o espelho está ativo. */
  function report(target) {
    const t = target || (typeof state !== 'undefined' ? state : null);
    if (!t) return [];
    const out = [];
    SCALARS.forEach(spec => spec.mirrors.forEach(([path, key]) => {
      const holder = pick(t, path);
      const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
      out.push({ slice: spec.id, owner: spec.owner[0].concat(spec.owner[1]).join('.'), mirror: path.concat(key).join('.'), active: Boolean(d && d.get && d.get[MARK]) });
    }));
    const rr = Array.isArray(t.regionReputations) ? t.regionReputations[0] : null;
    const rd = rr ? Object.getOwnPropertyDescriptor(rr, 'score') : null;
    out.push({ slice: 'reputacao', owner: 'enginesV6.social.globalReputation[mar]', mirror: 'regionReputations[].score', active: Boolean(rd && rd.get && rd.get[MARK]) });
    const cd = pick(t, ['enginesV6', 'combat']) ? Object.getOwnPropertyDescriptor(t.enginesV6.combat, 'permanentInjuries') : null;
    out.push({ slice: 'ferimentos', owner: 'injuries', mirror: 'enginesV6.combat.permanentInjuries', active: Boolean(cd && cd.get && cd.get[MARK]) });
    const id = pick(t, ['enginesV6', 'craft']) ? Object.getOwnPropertyDescriptor(t.enginesV6.craft, 'inventory') : null;
    out.push({ slice: 'inventario', owner: 'shipInventory', mirror: 'enginesV6.craft.inventory', active: Boolean(id && id.get && id.get[MARK]) });
    [['currentIsland', t], ['meta.location', t.meta], ['meta.startingSea', t.meta], ['enginesV6.voyage.currentLocId', pick(t, ['enginesV6', 'voyage'])]].forEach(([name, holder]) => {
      const key = name.split('.').pop();
      const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
      out.push({ slice: 'local', owner: 'islandCode', mirror: name, active: Boolean(d && d.get && d.get[MARK]) });
    });
    [['weather', t], ['meta.weather', t.meta], ['survivalState.weather', t.survivalState], ['survivalState.stormRisk', t.survivalState], ['routeWeather', t], ['sys5Engines.oceanWeather', t.sys5Engines]].forEach(([name, holder]) => {
      const key = name.split('.').pop();
      const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
      out.push({ slice: 'clima', owner: 'weatherFrontAt(região, dia, semente)', mirror: name, active: Boolean(d && d.get && d.get[MARK]) });
    });
    const as = t.advancedSystems || {};
    [['cipherPol', 'heat'], ['tradeBlockades', 'blocked'], ['blackMarket', 'lots'], ['territoryWar', 'wars']].forEach(([sys, key]) => {
      const d = as[sys] ? Object.getOwnPropertyDescriptor(as[sys], key) : null;
      out.push({ slice: 'faccoes', owner: 'state.factions + enginesV6.living', mirror: 'advancedSystems.' + sys + '.' + key, active: Boolean(d && d.get && d.get[MARK]) });
    });
    [['economy', t], ['islandEconomyModifiers', t], ['sys5Engines.portEcology.priceIndex', pick(t, ['sys5Engines', 'portEcology'])], ['sys5Engines.portEcology.tariffPct', pick(t, ['sys5Engines', 'portEcology'])]].forEach(([name, holder]) => {
      const key = name.split('.').pop();
      const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
      out.push({ slice: 'economia', owner: 'enginesV6.econ + islandMarketView', mirror: name, active: Boolean(d && d.get && d.get[MARK]) });
    });
    [['meta.totalBounty', t.meta], ['enginesV6.worldSim.headlines', pick(t, ['enginesV6', 'worldSim'])]].forEach(([name, holder]) => {
      const key = name.split('.').pop();
      const d = holder ? Object.getOwnPropertyDescriptor(holder, key) : null;
      out.push({ slice: 'jornal', owner: 'state.morgansNews + enginesV6.living.posters', mirror: name, active: Boolean(d && d.get && d.get[MARK]) });
    });
    return out;
  }

  return Object.freeze({ install, report, setAtlas, findIsland, SCALARS });
})();
UVP_SLICES.install(state);
if (typeof window !== 'undefined') window.UVP_SLICES = UVP_SLICES;

const ALL_ISLANDS = Object.freeze(codexColecao('ALL_ISLANDS').concat(ATLAS_NOVAS)); // ISLANDS_TOTAL registros (cotas + ilhas de marco + ilhas novas do códex)
// O local atual só existe depois do atlas: registra e instala o espelho de local.
UVP_SLICES.setAtlas(ALL_ISLANDS);
UVP_SLICES.install(state);

let speechSynthState = { playing: false, paused: false, rate: 1, index: 0, chunks: [] };
let autoTickTimer = null;

function computeChainHash(inputStr) {
  let h1 = 0xdeadbeef ^ inputStr.length;
  let h2 = 0x41c6ce57 ^ inputStr.length;
  for (let i = 0; i < inputStr.length; i++) {
    const ch = inputStr.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 16);
}
function addLedger(type, msg) {
  if (!Array.isArray(state.ledger)) state.ledger = [];
  const prevHash = (state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000';
  const ts = `Dia ${state.worldDay} · Cena ${state.meta.sceneNumber}`;
  const hash = computeChainHash(`${prevHash}|${ts}|${type}|${msg}`);
  state.ledger.unshift({ ts, type, msg, prevHash, hash });
  if (state.ledger.length > 200) state.ledger.length = 200;
  state.meta.ledgerHeadHash = hash;
}
function nextUniqueVoice(profileHint) {
  if (typeof pickBestFreeVoiceForCharacter === 'function') {
    const picked = pickBestFreeVoiceForCharacter(profileHint || { name: 'Novo Personagem', role: 'Viajante', age: 25, gender: 'M', personality: '' });
    if (picked && picked.voice) {
      return { id: picked.voice.id, actor: picked.voice.name, timbre: picked.voice.style, voiceId: picked.voice.id, reason: picked.reason };
    }
  }
  const used = new Set([...state.crew.map(c => c.voiceActor), ...state.npcs.map(n => n.voiceActor)]);
  const found = VOICE_POOL.find(v => !used.has(v.actor));
  return found || { actor: `Dublador Único #${used.size + 1}`, timbre: 'Voz exclusiva reservada' };
}

// ========
// AUTONOMOUS LIVING WORLD ENGINE (runs with OR without the player!)
// ========

const SEA_ECONOMY_MULTIPLIERS = {
  'Mar do Leste': 1.0,
  'Mar do Oeste': 1.35,
  'Mar do Sul': 1.4,
  'Mar do Norte': 1.5,
  'Grande Linha': 2.8,
  'Ilha dos Homens-Peixe': 3.4,
  'Novo Mundo': 6.5,
  'Inferno': 9
};

function ensureLongCampaignSystems() {
  if (!state.locks || typeof state.locks !== 'object') state.locks = {};
  Object.entries(LONG_CAMPAIGN_LOCKS).forEach(([k, v]) => { if (!(k in state.locks)) state.locks[k] = v; });
  if (!Array.isArray(state.revealedIslands)) state.revealedIslands = [];
  if (!Array.isArray(state.revealedFactions)) state.revealedFactions = ['Marinha', 'Governo Mundial'];
  if (!Array.isArray(state.injuries)) state.injuries = [];
  if (!Array.isArray(state.delayedConsequences)) state.delayedConsequences = [];
  if (!state.crewRelations || typeof state.crewRelations !== 'object') state.crewRelations = {};
  if (!Array.isArray(state.arcSnapshots)) state.arcSnapshots = [];
}

/** A ilha já foi visitada? (state.visitedIslands guarda fichas; saves velhos guardavam só o código). */
function isIslandVisited(code) {
  return (state.visitedIslands || []).some(v => v && (v.code || v) === code);
}

// 1. Anti-spoiler (Fog of War de ilhas e facções)
function isIslandRevealed(code) {
  if (!state.locks.antiSpoilerFogOfWar) return true;
  if (state.currentIsland && state.currentIsland.code === code) return true;
  return isIslandVisited(code) || state.revealedIslands.includes(code);
}

// 2. Lesões temporárias (contadas em dias do relógio único)
// Regras ajustáveis: dias por gravidade e penalidade por parte do corpo.
// Lesão comum dura poucos dias (teto INJURY_RULES.maxDays); a de quem caiu numa luta
// tem teto próprio (maxDaysByCause) e vira moderada na reta final. Só severity 'permanente'
// não vence. Quem consulta a penalidade (combate, poderes) usa getInjuryPenalty.
const INJURY_RULES = Object.freeze({
  maxDays: 5,
  maxDaysByCause: Object.freeze({ COMBAT_DEFEAT: 10 }),
  daysBySeverity: Object.freeze({ leve: 1, moderada: 2, grave: 4 }),
  // Quanto a parte machucada tira do atributo ligado a ela (0.3 = -30%).
  penaltyBySeverity: Object.freeze({ leve: 0.1, moderada: 0.3, grave: 0.5, permanente: 0.15 }),
  statByPart: Object.freeze({
    'braço': 'forca', 'braco': 'forca', 'mão': 'forca', 'mao': 'forca', 'ombro': 'forca',
    'perna': 'velocidade', 'pé': 'velocidade', 'pe': 'velocidade', 'joelho': 'velocidade',
    'tronco': 'resistencia', 'costelas': 'resistencia', 'costas': 'resistencia',
    'cabeça': 'foco', 'cabeca': 'foco', 'olho': 'foco',
    'energia': 'energia', 'corpo': 'resistencia'
  })
});

function normalizeInjuryEntry(inj) {
  if (!inj || typeof inj !== 'object') {
    return { id: uvpMakeId('INJ'), target: 'Capitão', label: String(inj || 'Ferimento'), part: 'corpo', severity: 'permanente', permanent: true, daysRemaining: null };
  }
  if (!inj.label) inj.label = String(inj.name || inj.title || inj.type || inj.desc || 'Ferimento');
  if (!inj.target) inj.target = String(inj.who || 'Capitão');
  if (!inj.part) inj.part = 'corpo';
  const sev = String(inj.severity || 'moderada').toLowerCase();
  if (inj.permanent || sev === 'permanente') {
    inj.permanent = true;
    inj.severity = 'permanente';
    inj.daysRemaining = null;
    return inj;
  }
  inj.severity = INJURY_RULES.daysBySeverity[sev] ? sev : 'moderada';
  if (typeof inj.daysRemaining !== 'number') {
    // Saves antigos contavam em cenas; cada cena já avança 1 dia.
    inj.daysRemaining = typeof inj.scenesRemaining === 'number' ? inj.scenesRemaining : INJURY_RULES.daysBySeverity[inj.severity];
  }
  const longCap = INJURY_RULES.maxDaysByCause[inj.cause];
  inj.daysRemaining = Math.max(0, Math.min(longCap || INJURY_RULES.maxDays, Math.round(inj.daysRemaining)));
  // Ferida longa que já está fechando dói menos: a reta final conta como moderada.
  if (longCap && inj.severity === 'grave' && inj.daysRemaining <= INJURY_RULES.maxDays) inj.severity = 'moderada';
  delete inj.scenesRemaining;
  return inj;
}

/**
 * Registra uma lesão temporária. Ex.: usar uma técnica além do limite machuca o braço
 * por 2 dias e tira 30% da força desse braço até sarar.
 * @param {string} target quem se machucou ('Capitão', nome do tripulante ou id do NPC)
 * @param {string} label descrição curta ('Braço direito distendido')
 * @param {number|{days?: number, part?: string, severity?: string, cause?: string}} [opts]
 *   dias (número, forma antiga) ou opções; dias acima do teto (INJURY_RULES.maxDays, ou maxDaysByCause) são cortados
 * @param {'leve'|'moderada'|'grave'|'permanente'} [severity]
 * @returns {object} a lesão registrada
 */
function addInjury(target, label, opts, severity) {
  ensureLongCampaignSystems();
  const o = (opts && typeof opts === 'object') ? opts : { days: opts };
  const sev = String(o.severity || severity || 'moderada').toLowerCase();
  const entry = normalizeInjuryEntry({
    id: uvpMakeId('INJ'),
    target: String(target || 'Capitão'),
    label: String(label || 'Desgaste físico'),
    part: String(o.part || 'corpo').toLowerCase(),
    severity: sev,
    cause: o.cause ? String(o.cause) : '',
    daysRemaining: typeof o.days === 'number' && o.days > 0 ? o.days : undefined,
    startedDay: state.worldDay || 1,
    createdScene: state.meta.sceneNumber || 0
  });
  state.injuries.push(entry);
  const prazo = entry.permanent ? 'permanente' : `${entry.daysRemaining} dia(s)`;
  addLedger('SEQUELA', `${entry.target}: ${entry.label} (${entry.part}, ${entry.severity}, ${prazo}).`);
  return entry;
}

/**
 * Penalidade atual de um atributo por lesões ativas (a maior, não a soma).
 * @param {string} target quem
 * @param {'forca'|'velocidade'|'resistencia'|'foco'|'energia'} stat atributo
 * @returns {{multiplier: number, injuries: object[]}} multiplier 0.5 = metade do atributo
 */
function getInjuryPenalty(target, stat) {
  ensureLongCampaignSystems();
  const who = String(target || 'Capitão').toLowerCase();
  const hits = state.injuries.map(normalizeInjuryEntry).filter(inj =>
    String(inj.target).toLowerCase() === who && (INJURY_RULES.statByPart[inj.part] || 'resistencia') === stat);
  const worst = hits.reduce((m, inj) => Math.max(m, INJURY_RULES.penaltyBySeverity[inj.severity] || 0), 0);
  return { multiplier: Math.round((1 - worst) * 100) / 100, injuries: hits };
}

/**
 * Faz as lesões temporárias passarem por `days` dias. Chamado pelo relógio único
 * (ouvinte de WORLD_DAYS_ADVANCED); não chame por cena.
 * @param {number} days dias que passaram
 * @returns {object[]} lesões que saram
 */
function tickInjuriesByDays(days) {
  ensureLongCampaignSystems();
  const n = Math.max(1, Math.floor(Number(days) || 1));
  // Médico a bordo acelera a cura das lesões temporárias (CREW_CLASSES.medico.injuryHealBonusPerDay).
  const medic = (typeof window !== 'undefined' && window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.getCrewModifiers === 'function')
    ? window.UVP_CREW_ENGINE.getCrewModifiers().injuryHealBonusPerDay : 0;
  const step = n * (1 + Math.max(0, medic));
  const healed = [];
  state.injuries = state.injuries.map(normalizeInjuryEntry).filter(inj => {
    if (inj.permanent) return true;
    inj.daysRemaining = Math.max(0, inj.daysRemaining - step);
    if (inj.daysRemaining === 0) { healed.push(inj); return false; }
    normalizeInjuryEntry(inj);
    return true;
  });
  healed.forEach(h => addLedger('CURA', `${h.target} recuperou-se de "${h.label}".`));
  return healed;
}

/** Nome antigo: lesões agora contam por dia (cada cena avança 1 dia pelo relógio). */
function tickInjuriesOnScene() {
  ensureLongCampaignSystems();
  state.injuries = state.injuries.map(normalizeInjuryEntry);
}

/**
 * Roda uma reação a evento do barramento dentro de uma transação (snapshot,
 * rollback). Eventos enfileirados saem depois do commit da transação que os
 * gerou, então ouvintes que mudam o estado precisam da própria transação.
 * @param {string} name nome da transação
 * @param {string[]} engines motores envolvidos
 * @param {Function} fn trabalho a fazer
 * @returns {*} o que fn devolver
 */
function uvpRunListenerTx(name, engines, fn) {
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    let out;
    window.UVP_TRANSACTION_ENGINE.run({ name, engines, execute: () => { out = fn(); return true; } });
    return out;
  }
  return fn();
}

if (typeof window !== 'undefined') {
  window.UVP_INJURIES = Object.freeze({ rules: INJURY_RULES, add: addInjury, });
  (window.UVP_BUS_PENDING_SUBSCRIPTIONS = window.UVP_BUS_PENDING_SUBSCRIPTIONS || []).push((bus) => {
    bus.on('WORLD_DAYS_ADVANCED', (evt) => uvpRunListenerTx('Lesões: passagem de dias', ['UVP_INJURIES'], () => tickInjuriesByDays(((evt && evt.payload) || {}).days || 1)), { engine: 'UVP_INJURIES', priority: 80 });
  });
}

// 3. Orçamento econômico por mar
function getSeaEconomyMultiplier(seaName) {
  const sea = seaName || (state.currentIsland && state.currentIsland.sea) || 'Mar do Leste';
  return SEA_ECONOMY_MULTIPLIERS[sea] || 1.0;
}
function getScaledPrice(baseBerries, seaName) {
  const mult = (state.locks && state.locks.seaEconomyScalingLock) ? getSeaEconomyMultiplier(seaName) : 1.0;
  return Math.round(Number(baseBerries || 0) * mult);
}

function processDelayedConsequences() {
  ensureLongCampaignSystems();
  const cur = state.meta.sceneNumber || 0;
  const due = state.delayedConsequences.filter(d => !d.fired && cur >= d.dueScene);
  due.forEach(d => {
    d.fired = true;
    state.journal = state.journal || [];
    state.journal.unshift({ day: state.worldDay || 1, text: `[Consequência Atrasada] ${d.title}: ${d.consequenceText}` });
    addLedger('CONSEQUENCIA', `Disparou "${d.title}" (origem: ${d.source}) — ${d.consequenceText}`);
  });
  return due;
}

// 6. Fila "Ouvir a Cena" com voz única pt-BR por personagem + narrador reservado

function takeArcSnapshot(label = 'Snapshot de Arco') {
  ensureLongCampaignSystems();
  const snap = {
    id: `ARC-SNAP-${state.arcSnapshots.length + 1}`,
    label,
    ts: new Date().toLocaleString('pt-BR'),
    sceneNumber: state.meta.sceneNumber || 0,
    worldDay: state.worldDay || 1,
    berries: state.meta.berries || 0,
    crewCount: (state.crew || []).length,
    injuriesCount: state.injuries.length,
    ledgerCount: (state.ledger || []).length,
    ledgerHeadHash: (state.ledger && state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000',
    activeQuests: (state.quests || []).filter(q => q.status === 'ativa').length
  };
  state.arcSnapshots.unshift(snap);
  if (state.arcSnapshots.length > 20) state.arcSnapshots.length = 20;
  addLedger('ARC-SNAP', `${snap.id} (${label}) — Cena ${snap.sceneNumber}, Dia ${snap.worldDay}, hash ${snap.ledgerHeadHash}.`);
  saveState();
  return snap;
}
function computeSessionDiff() {
  ensureLongCampaignSystems();
  const base = state.arcSnapshots[0];
  if (!base) return null;
  return {
    baseLabel: base.label,
    baseHash: base.ledgerHeadHash,
    sceneDelta: (state.meta.sceneNumber || 0) - base.sceneNumber,
    dayDelta: (state.worldDay || 1) - base.worldDay,
    berriesDelta: (state.meta.berries || 0) - base.berries,
    crewDelta: (state.crew || []).length - base.crewCount,
    injuriesDelta: state.injuries.length - base.injuriesCount,
    ledgerDelta: (state.ledger || []).length - base.ledgerCount
  };
}

// 1. IndexedDB persistence mirror (beyond 5MB localStorage limit, checksummed & safe)
function _proDbOpen() {
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(PRO_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(PRO_IDB_STORE)) db.createObjectStore(PRO_IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  } catch (e) { return Promise.resolve(null); }
}

/** Monta o envelope do IndexedDB a partir do JSON já pronto do estado (uma leitura só, sem nova cópia). */
function _wrapIdbEnvelope(serialized) {
  const payload = JSON.parse(serialized);
  return {
    __uvpEnvelope: true,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    sceneNumber: payload && payload.meta ? Number(payload.meta.sceneNumber || 0) : 0,
    worldDay: payload ? Number(payload.worldDay || 1) : 1,
    checksum: _uvpComputeFnv1a(serialized),
    payload
  };
}

function _unwrapIdbRecord(rec) {
  if (!rec || typeof rec !== 'object') return { ok: false, reason: 'empty', data: null };
  if (rec.__uvpEnvelope === true && rec.payload && typeof rec.payload === 'object') {
    const expected = _uvpComputeFnv1a(JSON.stringify(rec.payload));
    if (rec.checksum && rec.checksum !== expected) {
      return { ok: false, reason: 'checksum-mismatch', corrupted: true, data: null };
    }
    return { ok: true, wrapped: true, savedAt: rec.savedAt || null, data: rec.payload };
  }
  if (rec.meta && typeof rec.meta === 'object') {
    return { ok: true, wrapped: false, savedAt: null, data: rec };
  }
  return { ok: false, reason: 'invalid-shape', data: null };
}

/** Fecha o banco; se não der, só registra. */
function _proDbClose(db) {
  try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
}

/** Grava vários registros numa transação só: ou entram todos, ou nenhum. Resolve true ou false. */
function _proDbPutAll(records) {
  return _proDbOpen().then((db) => {
    if (!db) return false;
    return new Promise((resolve) => {
      const finish = (ok) => { _proDbClose(db); resolve(ok); };
      try {
        const tx = db.transaction(PRO_IDB_STORE, 'readwrite');
        const store = tx.objectStore(PRO_IDB_STORE);
        records.forEach(([key, value]) => store.put(value, key));
        tx.oncomplete = () => finish(true);
        tx.onerror = () => finish(false);
        tx.onabort = () => finish(false); // sem espaço, o navegador aborta em vez de dar erro
      } catch (e) { finish(false); }
    });
  }).catch(() => false);
}

function proDbSave(key, obj) {
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(false);
    return _proDbPutAll([[key, _wrapIdbEnvelope(JSON.stringify(obj))]]);
  } catch (e) { return Promise.resolve(false); }
}

/** Saves da campanha à espera de ir para o IndexedDB: chave -> JSON do estado. */
let _uvpIdbQueue = null;

/**
 * Põe o save na fila do IndexedDB. Os saves pedidos na mesma tarefa viram uma gravação só, com o
 * mais novo de cada chave (uma escolha do jogador salva mais de uma vez).
 */
function _uvpQueueIdbSave(keys, serialized) {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  if (!_uvpIdbQueue) {
    const queue = { byKey: new Map(), promise: null };
    queue.promise = Promise.resolve().then(() => {
      _uvpIdbQueue = null;
      const envelopes = new Map();
      const records = [...queue.byKey].map(([key, json]) => {
        if (!envelopes.has(json)) envelopes.set(json, _wrapIdbEnvelope(json));
        return [key, envelopes.get(json)];
      });
      return records.length ? _proDbPutAll(records) : true;
    }).catch(() => false);
    _uvpIdbQueue = queue;
  }
  keys.forEach((key) => _uvpIdbQueue.byKey.set(key, serialized));
  return _uvpIdbQueue.promise;
}

function proDbLoad(key) {
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return _proDbOpen().then((db) => {
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          if (!db.objectStoreNames.contains(PRO_IDB_STORE)) {
            try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
            return resolve(null);
          }
          const tx = db.transaction(PRO_IDB_STORE, 'readonly');
          const getReq = tx.objectStore(PRO_IDB_STORE).get(key);
          getReq.onsuccess = () => {
            try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
            const unwrapped = _unwrapIdbRecord(getReq.result);
            resolve(unwrapped.ok ? unwrapped.data : null);
          };
          getReq.onerror = () => {
            try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
            resolve(null);
          };
        } catch (e) {
          try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
          resolve(null);
        }
      });
    });
  } catch (e) { return Promise.resolve(null); }
}

function proDbDelete(key) {
  if (_uvpIdbQueue) _uvpIdbQueue.byKey.delete(key);
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(false);
    return _proDbOpen().then((db) => {
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          if (!db.objectStoreNames.contains(PRO_IDB_STORE)) {
            try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
            return resolve(false);
          }
          const tx = db.transaction(PRO_IDB_STORE, 'readwrite');
          tx.objectStore(PRO_IDB_STORE).delete(key);
          tx.oncomplete = () => { try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); } resolve(true); };
          tx.onerror = () => { try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); } resolve(false); };
        } catch (e) {
          try { db.close(); } catch (ce) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('idb:close', ce); }
          resolve(false);
        }
      });
    });
  } catch (e) { return Promise.resolve(false); }
}

// 2. Schema versioning & automatic migration (idempotente, até CURRENT_SCHEMA_VERSION)
function migrateStateSchema(target) {
  if (!target || typeof target !== 'object') return target;
  if (!target.meta || typeof target.meta !== 'object') target.meta = {};
  const fromV = Number(target.schemaVersion || 1);
  if (fromV < CURRENT_SCHEMA_VERSION && !target.meta.schemaMigratedFrom) {
    target.meta.schemaMigratedFrom = fromV;
  }
  // Garantir campos base em saves legados (v0/v1/v2/v3 parciais)
  if (typeof target.worldDay !== 'number' || !Number.isFinite(target.worldDay) || target.worldDay < 1) target.worldDay = 1;
  if (typeof target.meta.sceneNumber !== 'number' || !Number.isFinite(target.meta.sceneNumber) || target.meta.sceneNumber < 0) target.meta.sceneNumber = 0;
  if (!Array.isArray(target.crew)) target.crew = [];
  if (!Array.isArray(target.journal)) target.journal = [];
  if (!Array.isArray(target.ledger)) target.ledger = [];
  if (!Array.isArray(target.prisonersList)) target.prisonersList = [];
  if (!Array.isArray(target.promises)) target.promises = [];
  delete target.moralDebts; // contador antigo que nada preenchia; a palavra dada mora em promises
  if (!Array.isArray(target.injuries)) target.injuries = [];
  if (!Array.isArray(target.shipInventory)) target.shipInventory = [];
  if (!Array.isArray(target.activeEffects)) target.activeEffects = [];
  if (!Array.isArray(target.delayedConsequences)) target.delayedConsequences = [];
  if (!target.timeControl || typeof target.timeControl !== 'object') target.timeControl = {};
  target.timeControl.agesLocked = true;
  // A abertura das idades só existe dentro da transação do salto: se um save trouxer a marca, ela não vale.
  delete target.timeControl.skip;
  if (fromV < 2 || !Array.isArray(target.sceneArchive)) {
    if (!Array.isArray(target.sceneArchive)) target.sceneArchive = [];
    if (!Array.isArray(target.vectorIndex)) target.vectorIndex = [];
    if (!Array.isArray(target.arcSnapshots)) target.arcSnapshots = [];
  }
  if (fromV < 3 || !Array.isArray(target.coldSceneArchive)) {
    if (!Array.isArray(target.coldSceneArchive)) target.coldSceneArchive = [];
    if (!target.eventWitnessMap || typeof target.eventWitnessMap !== 'object') target.eventWitnessMap = {};
    if (!target.islandEconomyModifiers || typeof target.islandEconomyModifiers !== 'object') target.islandEconomyModifiers = {};
    if (!target.immutableFacts || typeof target.immutableFacts !== 'object') target.immutableFacts = {};
    if (!Array.isArray(target.draftMoveHistory)) target.draftMoveHistory = [];
    if (!target.meta.lastSavedAt) target.meta.lastSavedAt = null;
  }
  // v4: travas de história retiradas e teto de combatentes removido (idempotente).
  if (target.locks && typeof target.locks === 'object') {
    RETIRED_STORY_LOCKS.forEach(k => { delete target.locks[k]; });
    Object.keys(RENAMED_LOCKS).forEach(oldKey => {
      if (oldKey in target.locks) {
        if (!(RENAMED_LOCKS[oldKey] in target.locks)) target.locks[RENAMED_LOCKS[oldKey]] = target.locks[oldKey];
        delete target.locks[oldKey];
      }
    });
  }
  uvpTecnicasEmPortugues(target);
  uvpMaresEmPortugues(target);
  target.schemaVersion = CURRENT_SCHEMA_VERSION;
  return target;
}

// 2b. Controlador Unificado de Persistência, Auto-Recuperação IndexedDB e Slots Transacionais
/**
 * Põe no estado os campos de um jogo novo que faltam nele (save antigo ou cortado).
 * Nunca troca o que já existe.
 * @param {object} target estado do jogo
 * @returns {object} o mesmo objeto
 */
function fillMissingState(target) {
  const base = createEmptyState();
  const missing = (o, k) => !(k in o) || ((o[k] === null || o[k] === undefined) && base[k] !== null && typeof base[k] === 'object');
  Object.keys(base).forEach(k => { if (missing(target, k)) target[k] = base[k]; });
  ['meta', 'arc'].forEach(part => {
    Object.keys(base[part] || {}).forEach(k => { if (!(k in target[part])) target[part][k] = base[part][k]; });
  });
  return target;
}

/**
 * Única preparação do estado: roda ao abrir o jogo, ao carregar ou importar um save e ao zerar.
 * Depois dela todo campo que as telas leem existe; por isso o desenho (08, 09, 13) só lê.
 * Repetir não muda nada. Dentro de uma campanha, quem cria registro novo é o motor dono dele.
 */
function hydrateGameState() {
  // Relógio e fatias primeiro: um campo que é espelho do dono não pode ser refeito por cima dele.
  if (state.enginesV6 && typeof state.enginesV6 === 'object') { UVP_CLOCK.install(state); UVP_SLICES.install(state); }
  fillMissingState(state);
  ensureItemsCatalog();
  hydrateCanonRulesAndSupernovas();
  ensureVideoIntegrationState();
  window.UVP_SYSTEMIC_ENGINES.ensureState();
  window.UVP_ENGINES_V6.ensureState();
  window.UVP_WORLD_STEP_V3.ensureV3State();
  window.UVP_LORE_ATLAS.ensureLoreExpansionState();
  window.UVP_EXPANSAO_COLOSSAL.ensureExpansaoState();
  window.UVP_LOCATION_PRESENCE_ENGINE.ensureState();
  window.UVP_PROCEDURAL_ENGINE.ensureState();
  ensureTripV2State();
  window.UVP_WORLD_SYNC.reconcileAll();
  window.UVP_VOYAGE_ENGINE.grantOldSaveShip();
  window.UVP_VOYAGE_ENGINE.grantOldSaveNeedle();
  if (state.currentIsland) recordIslandArrival(state.currentIsland);
  hydrateAllProfiles();
  if (state.started && !hasPlayableScene()) restoreOpeningScene();
  enforceLockedAges();
}

function _uvpSafeRefreshUi() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  if (!document.getElementById('tab-jogar')) return;
  try {
    if (typeof updateHeader === 'function') updateHeader();
    if (typeof renderAll === 'function') renderAll();
  } catch (uiErr) {
    if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:refresh-ui', uiErr);
  }
}

function applyStateTransactional(rawOrObj, opts) {
  const options = opts || {};
  try {
    const rawStr = typeof rawOrObj === 'string' ? rawOrObj : JSON.stringify(rawOrObj);
    const currentLocks = (state && state.locks && typeof state.locks === 'object') ? state.locks : null;
    let validated = null;
    if (typeof window !== 'undefined' && window.UVP_SEC && typeof window.UVP_SEC.sanitizeImportJson === 'function') {
      const secRes = window.UVP_SEC.sanitizeImportJson(rawStr, currentLocks);
      if (!secRes || !secRes.ok || !secRes.data || !secRes.data.meta) {
        return { ok: false, error: (secRes && secRes.error) || 'Formato de save inválido' };
      }
      validated = secRes.data;
    } else {
      const parsed = JSON.parse(rawStr);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !parsed.meta) {
        return { ok: false, error: 'Formato de save inválido' };
      }
      validated = parsed;
    }
    const migrated = migrateStateSchema(validated);
    const execApply = (tx) => {
      // Substituição in-place preserva referências ao objeto state em todos os módulos
      Object.keys(state).forEach(k => { if (!(k in migrated)) delete state[k]; });
      Object.assign(state, migrated);
      hydrateGameState();
      if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({
          type: options.causeType || 'SAVE_RESTORED',
          label: options.label || 'Estado restaurado e validado',
          worldDay: state.worldDay || 1,
          entities: [options.entity || 'PERSISTENCE'],
          engines: ['UVP_PERSISTENCE', 'UVP_TRANSACTION_ENGINE', 'UVP_WORLD_SYNC']
        });
      }
      if (tx && typeof tx.queueEvent === 'function') {
        tx.queueEvent(options.eventType || 'SAVE_RESTORED', {
          day: state.worldDay || 1,
          sceneNumber: (state.meta && state.meta.sceneNumber) || 0,
          source: options.source || 'persistence'
        }, { sourceEngine: 'UVP_PERSISTENCE' });
      }
      return { ok: true };
    };
    if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      const txRes = window.UVP_TRANSACTION_ENGINE.run({
        name: options.txName || options.label || 'Aplicar estado persistido',
        engines: ['UVP_PERSISTENCE', 'UVP_TRANSACTION_ENGINE', 'UVP_WORLD_SYNC'],
        resources: [options.resource || 'save:apply'],
        execute: execApply
      });
      if (!txRes || !txRes.ok) {
        return { ok: false, error: (txRes && txRes.error) || 'Transação de restauração revertida' };
      }
    } else {
      execApply(null);
    }
    _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
    const savedOk = saveState({ forceIdb: options.forceIdb !== false });
    if (options.render !== false) {
      _uvpSafeRefreshUi();
    }
    return { ok: true, savedOk, worldDay: state.worldDay || 1, sceneNumber: (state.meta && state.meta.sceneNumber) || 0 };
  } catch (err) {
    if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:applyState', err);
    return { ok: false, error: String((err && err.message) || err) };
  }
}

async function restoreFromIndexedDb(opts) {
  const options = opts || {};
  let recoveredKey = STORAGE_KEY;
  let saved = await proDbLoad(STORAGE_KEY);
  if (!saved || !saved.meta) {
    recoveredKey = UVP_SAVE_KEYS.lastGood;
    saved = await proDbLoad(recoveredKey);
  }
  if (!saved || !saved.meta) {
    if (!options.silent && typeof showToast === 'function') showToast('Nenhum backup íntegro encontrado no IndexedDB.', 'err');
    return false;
  }
  const res = applyStateTransactional(saved, {
    causeType: options.causeType || 'SAVE_RESTORED_IDB',
    eventType: 'SAVE_RESTORED',
    label: options.label || ('Restauração via IndexedDB (' + recoveredKey + ')'),
    source: 'indexedDB:' + recoveredKey,
    resource: 'save:idb-restore',
    forceIdb: true,
    render: options.render !== false
  });
  if (!res.ok) {
    if (!options.silent && typeof showToast === 'function') showToast('Erro ao restaurar do IndexedDB: ' + res.error, 'err');
    return false;
  }
  if (!options.silent && typeof showToast === 'function') showToast('Save restaurado do IndexedDB com travas e motores sincronizados!', 'ok');
  return true;
}

// --- Slots de save: um só formato (uvp_slot_N + envelope com checksum), Pacote D ---
/** Lista de slots válidos (APP_CONFIG.saveSlots, ou 1-3 antes de 02 carregar). */
function _uvpAllowedSlots() {
  return (typeof APP_CONFIG !== 'undefined' && Array.isArray(APP_CONFIG.saveSlots)) ? APP_CONFIG.saveSlots : UVP_SAVE_KEYS.defaultSlots;
}
/** Normaliza o número do slot; um número fora da lista vira o primeiro slot. */
function _uvpNormalizeSlot(slot) {
  const allowed = _uvpAllowedSlots();
  return allowed.includes(Number(slot)) ? Number(slot) : allowed[0];
}
/** Monta o envelope de slot (único formato gravado) a partir de um estado. */
function _uvpBuildSlotEnvelope(slot, stateObj, savedAt) {
  const payload = JSON.parse(JSON.stringify(stateObj || {}));
  migrateStateSchema(payload);
  return {
    __uvpSlotEnvelope: true,
    slot,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: savedAt || new Date().toISOString(),
    day: Number(payload.worldDay || 1),
    scene: payload.meta ? Number(payload.meta.sceneNumber || 0) : 0,
    checksum: _uvpComputeFnv1a(JSON.stringify(payload)),
    payload
  };
}
/**
 * Lê um texto de slot. status: 'empty', 'ok' (envelope íntegro), 'legacy' (estado cru antigo, sem
 * envelope; só a migração o aceita), 'idb' (cartão do slot: o save está só no IndexedDB) ou 'corrupt'
 * (JSON inválido, checksum errado ou forma estranha).
 */
function _uvpParseSlotRaw(raw) {
  if (raw == null || raw === '') return { status: 'empty' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.__uvpSlotEnvelope === true && parsed.payloadIn === 'indexedDB') return { status: 'idb', envelope: parsed };
    if (parsed && parsed.__uvpSlotEnvelope === true && parsed.payload && typeof parsed.payload === 'object') {
      const expected = _uvpComputeFnv1a(JSON.stringify(parsed.payload));
      if (parsed.checksum && parsed.checksum !== expected) return { status: 'corrupt', reason: 'checksum-mismatch' };
      return { status: 'ok', envelope: parsed, payload: parsed.payload };
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.meta && typeof parsed.meta === 'object') {
      return { status: 'legacy', payload: parsed };
    }
    return { status: 'corrupt', reason: 'invalid-shape' };
  } catch (e) {
    return { status: 'corrupt', reason: 'invalid-json' };
  }
}
function _uvpLsGet(key) {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch (e) { return null; }
}
function _uvpLsSet(key, value) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:ls-set:' + key, e);
    return false;
  }
}
function _uvpLsRemove(key) {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); } catch (e) { /* sem localStorage: nada a remover */ }
}
/**
 * Grava um envelope de slot no localStorage e no IndexedDB (mesma chave nos dois). Se não couber no
 * localStorage, o save fica no IndexedDB e aqui fica só um cartão com dia, cena e tamanho.
 * `idbPromise` resolve true quando o slot está guardado e aparece na lista.
 */
function _uvpWriteSlotEnvelope(envelope) {
  const key = UVP_SAVE_KEYS.slot(envelope.slot);
  const serialized = JSON.stringify(envelope);
  const localStorageOk = _uvpLsSet(key, serialized);
  const idbPromise = _uvpTrackIdb(proDbSave(key, envelope.payload).then((idbOk) => {
    if (localStorageOk || !idbOk) return idbOk;
    const card = Object.assign({}, envelope, { payload: null, payloadIn: 'indexedDB', kb: Number((serialized.length / 1024).toFixed(1)) });
    _uvpLsRemove(key);
    return _uvpLsSet(key, JSON.stringify(card));
  }));
  return { serialized, localStorageOk, idbPromise };
}
/** Apaga um banco IndexedDB antigo; resolve true se apagou ou se não havia o que apagar. */
function _uvpDeleteLegacyIdb(name) {
  if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.deleteDatabase !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
      req.onblocked = () => resolve(false);
    } catch (e) { resolve(false); }
  });
}
/**
 * Migra os saves antigos para o formato único. Idempotente e sem perda:
 * - slot já no formato único: só apaga as cópias antigas;
 * - slot com estado cru (sem envelope): ganha envelope;
 * - slot vazio ou corrompido: usa a primeira cópia antiga íntegra, se houver;
 * - se nenhuma cópia é íntegra, nada é apagado (a cópia corrompida fica para diagnóstico).
 * Apaga também o banco IndexedDB antigo `uvp_db_v2`, que nunca recebeu dados.
 */
function migrateLegacySaves() {
  const report = { slots: [], removedKeys: [], legacyIdb: null };
  _uvpAllowedSlots().forEach((slot) => {
    const key = UVP_SAVE_KEYS.slot(slot);
    const legacyKeys = UVP_SAVE_KEYS.legacySlotKeys(slot).filter(k => _uvpLsGet(k) != null);
    const current = _uvpParseSlotRaw(_uvpLsGet(key));
    let action = 'none';
    let source = null;
    if (current.status === 'ok' || current.status === 'idb') {
      action = legacyKeys.length ? 'cleaned' : 'none';
    } else if (current.status === 'legacy') {
      _uvpWriteSlotEnvelope(_uvpBuildSlotEnvelope(slot, current.payload));
      action = 'wrapped';
      source = key;
    } else {
      for (const k of legacyKeys) {
        const old = _uvpParseSlotRaw(_uvpLsGet(k));
        if (old.status === 'ok' || old.status === 'legacy') {
          _uvpWriteSlotEnvelope(_uvpBuildSlotEnvelope(slot, old.payload, old.envelope ? old.envelope.savedAt : null));
          action = 'migrated';
          source = k;
          break;
        }
      }
      if (action === 'none' && legacyKeys.length) action = 'kept-corrupt';
    }
    if (action !== 'kept-corrupt') {
      legacyKeys.forEach((k) => { _uvpLsRemove(k); report.removedKeys.push(k); });
    }
    report.slots.push({ slot, action, source });
  });
  report.legacyIdb = Promise.all(UVP_SAVE_KEYS.legacyIdbNames.map(_uvpDeleteLegacyIdb));
  _uvpTrackIdb(report.legacyIdb);
  _UVP_PERSISTENCE_BOOT.slotMigration = { slots: report.slots, removedKeys: report.removedKeys.slice() };
  return report;
}

let _uvpResolveReady = null;
const _uvpInitialReadyPromise = new Promise((resolve) => { _uvpResolveReady = resolve; });

const UVP_PERSISTENCE = {
  version: '5.1.0',
  bootStatus: _UVP_PERSISTENCE_BOOT,
  readyPromise: _uvpInitialReadyPromise,
  applyStateTransactional,
  attemptBootAutoRecovery() {
    const run = (async () => {
      let result;
      try {
        if (!_UVP_PERSISTENCE_BOOT.needsIdbRecovery) {
          _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
          _UVP_PERSISTENCE_BOOT.completed = true;
          result = { recovered: false, reason: 'localStorage_ok', source: _UVP_PERSISTENCE_BOOT.source };
        } else if (_uvpHasMeaningfulProgress(state)) {
          // Se o jogador já iniciou progresso novo em memória antes do check, não sobrescreve
          _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
          _UVP_PERSISTENCE_BOOT.completed = true;
          result = { recovered: false, reason: 'memory_already_progressed', source: _UVP_PERSISTENCE_BOOT.source };
        } else {
          let keyUsed = STORAGE_KEY;
          let candidate = await proDbLoad(STORAGE_KEY);
          if (!candidate || !_uvpHasMeaningfulProgress(candidate)) {
            keyUsed = UVP_SAVE_KEYS.lastGood;
            candidate = await proDbLoad(keyUsed);
          }
          if (_uvpHasMeaningfulProgress(state)) {
            // O jogador começou a jogar enquanto o banco respondia: o que ele fez agora vale mais.
            _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
            _UVP_PERSISTENCE_BOOT.completed = true;
            result = { recovered: false, reason: 'memory_already_progressed', source: _UVP_PERSISTENCE_BOOT.source };
          } else if (candidate && _uvpHasMeaningfulProgress(candidate)) {
            const res = applyStateTransactional(candidate, {
              causeType: 'SAVE_AUTO_RECOVERED_IDB',
              eventType: 'SAVE_RESTORED',
              label: 'Auto-recuperação automática via IndexedDB (' + keyUsed + ')',
              source: 'indexedDB:' + keyUsed,
              resource: 'save:boot-auto-recovery',
              forceIdb: true,
              render: true
            });
            _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
            _UVP_PERSISTENCE_BOOT.completed = true;
            if (res.ok) {
              _UVP_PERSISTENCE_BOOT.recoveredFromIdb = true;
              _UVP_PERSISTENCE_BOOT.recoveredFromKey = keyUsed;
              if (typeof showToast === 'function' && typeof document !== 'undefined' && document.getElementById && document.getElementById('toast-box')) {
                showToast('Campanha recuperada automaticamente do backup IndexedDB!', 'ok');
              }
              result = { recovered: true, key: keyUsed, worldDay: res.worldDay, sceneNumber: res.sceneNumber };
            } else {
              _UVP_PERSISTENCE_BOOT.lastError = res.error || 'Falha ao aplicar backup IndexedDB';
              result = { recovered: false, reason: 'apply_failed', error: res.error };
            }
          } else {
            _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
            _UVP_PERSISTENCE_BOOT.completed = true;
            result = { recovered: false, reason: 'no_idb_progress_backup', source: _UVP_PERSISTENCE_BOOT.source };
          }
        }
      } catch (err) {
        _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
        _UVP_PERSISTENCE_BOOT.completed = true;
        _UVP_PERSISTENCE_BOOT.lastError = String((err && err.message) || err);
        if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:boot-recovery', err);
        result = { recovered: false, reason: 'error', error: _UVP_PERSISTENCE_BOOT.lastError };
      }
      if (typeof _uvpResolveReady === 'function') {
        const resolveFn = _uvpResolveReady;
        _uvpResolveReady = null;
        resolveFn(result);
      }
      return result;
    })();
    UVP_PERSISTENCE.readyPromise = run;
    return run;
  },
  migrateLegacySaves,
  /** Grava o estado atual no slot (formato único, localStorage + IndexedDB). */
  saveSlot(slot) {
    const s = _uvpNormalizeSlot(slot);
    try {
      const envelope = _uvpBuildSlotEnvelope(s, state);
      const w = _uvpWriteSlotEnvelope(envelope);
      if (state && state.meta) state.meta.activeSlot = s;
      return { ok: w.localStorageOk || typeof indexedDB !== 'undefined', slot: s, kb: Number((w.serialized.length / 1024).toFixed(1)), checksum: envelope.checksum, localStorageOk: w.localStorageOk, idbPromise: w.idbPromise };
    } catch (e) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:slot-save', e);
      return { ok: false, slot: s, error: String((e && e.message) || e) };
    }
  },
  /** Envelope íntegro do slot no localStorage, ou null (vazio ou corrompido). */
  readSlot(slot) {
    const parsed = _uvpParseSlotRaw(_uvpLsGet(UVP_SAVE_KEYS.slot(_uvpNormalizeSlot(slot))));
    return parsed.status === 'ok' ? parsed.envelope : null;
  },
  /** Estado salvo no slot: localStorage íntegro primeiro, depois a cópia do IndexedDB. */
  async readSlotPayload(slot) {
    const s = _uvpNormalizeSlot(slot);
    const parsed = _uvpParseSlotRaw(_uvpLsGet(UVP_SAVE_KEYS.slot(s)));
    if (parsed.status === 'ok') return { payload: parsed.payload, savedAt: parsed.envelope.savedAt || null, source: 'localStorage', lsCorrupted: false };
    const idbPayload = await proDbLoad(UVP_SAVE_KEYS.slot(s));
    const lsCorrupted = parsed.status !== 'empty' && parsed.status !== 'idb';
    const cardDate = parsed.status === 'idb' ? parsed.envelope.savedAt || null : null;
    if (idbPayload && idbPayload.meta) return { payload: idbPayload, savedAt: cardDate, source: lsCorrupted ? 'indexedDB-fallback' : 'indexedDB', lsCorrupted };
    return { payload: null, source: null, lsCorrupted };
  },
  async loadSlot(slot) {
    const s = _uvpNormalizeSlot(slot);
    const found = await UVP_PERSISTENCE.readSlotPayload(s);
    if (!found.payload) {
      return { ok: false, slot: s, error: found.lsCorrupted ? ('Slot ' + s + ' corrompido e sem cópia íntegra no IndexedDB.') : ('Slot ' + s + ' vazio.') };
    }
    const res = applyStateTransactional(found.payload, {
      causeType: 'SLOT_LOADED',
      eventType: 'SAVE_RESTORED',
      label: 'Restauração do Slot ' + s + ' (' + found.source + ')',
      source: 'slot:' + s + ':' + found.source,
      resource: 'save:slot-' + s,
      forceIdb: true,
      render: true
    });
    if (!res.ok) return { ok: false, slot: s, error: res.error };
    if (state && state.meta) state.meta.activeSlot = s;
    return { ok: true, slot: s, source: found.source, recoveredFromCorruption: found.lsCorrupted, worldDay: res.worldDay, sceneNumber: res.sceneNumber };
  },
  /** Copia um slot para outro (mesmo formato, data do save original preservada). */
  async copySlot(fromSlot, toSlot) {
    const from = _uvpNormalizeSlot(fromSlot);
    const to = _uvpNormalizeSlot(toSlot);
    if (from === to || Number(fromSlot) !== from || Number(toSlot) !== to) return { ok: false, reason: 'invalid-slots' };
    const found = await UVP_PERSISTENCE.readSlotPayload(from);
    if (!found.payload) return { ok: false, reason: 'empty-source-slot' };
    const w = _uvpWriteSlotEnvelope(_uvpBuildSlotEnvelope(to, found.payload, found.savedAt));
    await w.idbPromise;
    return { ok: w.localStorageOk || typeof indexedDB !== 'undefined', from, to };
  },
  listSlots() {
    return _uvpAllowedSlots().map((slot) => {
      const raw = _uvpLsGet(UVP_SAVE_KEYS.slot(slot));
      const parsed = _uvpParseSlotRaw(raw);
      if (parsed.status === 'ok') {
        const env = parsed.envelope;
        const info = { day: env.day || parsed.payload.worldDay || 1, scene: env.scene || (parsed.payload.meta ? parsed.payload.meta.sceneNumber : 0), kb: Number((raw.length / 1024).toFixed(1)), verified: true, savedAt: env.savedAt || null };
        return { slot, occupied: true, corrupted: false, info };
      }
      if (parsed.status === 'idb') {
        const card = parsed.envelope;
        return { slot, occupied: true, corrupted: false, info: { day: card.day || 1, scene: card.scene || 0, kb: card.kb || 0, verified: true, savedAt: card.savedAt || null } };
      }
      return { slot, occupied: false, corrupted: parsed.status !== 'empty', info: null };
    });
  },
  resetCampaignTransactional() {
    try {
      if (typeof window !== 'undefined' && window.UVP_STORE) {
        const snap = window.UVP_STORE.createPreResetSnapshot(state, Date.now());
        proDbSave(UVP_SAVE_KEYS.preReset, state);
        if (typeof localStorage !== 'undefined') localStorage.setItem(UVP_SAVE_KEYS.preResetSnapshot, JSON.stringify(snap));
      }
    } catch (e) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:pre-reset', e);
    }
    if (typeof autoTickTimer !== 'undefined' && autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; }
    const fresh = createEmptyState();
    const applyReset = () => {
      Object.keys(state).forEach(k => { if (!(k in fresh)) delete state[k]; });
      Object.assign(state, fresh);
      hydrateGameState();
      return { ok: true };
    };
    if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      window.UVP_TRANSACTION_ENGINE.run({
        name: 'Reset completo de campanha',
        engines: ['UVP_PERSISTENCE', 'UVP_TRANSACTION_ENGINE', 'UVP_WORLD_SYNC'],
        resources: ['save:reset'],
        execute: applyReset
      });
    } else {
      applyReset();
    }
    _UVP_PERSISTENCE_BOOT.needsIdbRecovery = false;
    _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
    _UVP_PERSISTENCE_BOOT.recoveredFromIdb = false;
    _uvpTrackIdb(proDbDelete(UVP_SAVE_KEYS.lastGood));
    saveState({ forceIdb: true });
    _uvpSafeRefreshUi();
    return { ok: true };
  },
  async flushIdb() {
    if (!_uvpPendingIdbPromises.length) return true;
    await Promise.allSettled(_uvpPendingIdbPromises.slice());
    return true;
  },
  getStatus() {
    return Object.assign({}, _UVP_PERSISTENCE_BOOT, {
      storageKey: STORAGE_KEY,
      idbName: PRO_IDB_NAME,
      schemaVersion: state ? state.schemaVersion : CURRENT_SCHEMA_VERSION,
      expectedSchemaVersion: CURRENT_SCHEMA_VERSION,
      hasCorruptedBackup: typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(UVP_SAVE_KEYS.corruptedBackup))
    });
  }
};
if (typeof window !== 'undefined') window.UVP_PERSISTENCE = UVP_PERSISTENCE;
// Migração única dos saves antigos no boot: depois dela só existe o formato uvp_slot_N.
try { migrateLegacySaves(); } catch (e) {
  _UVP_PERSISTENCE_BOOT.lastError = 'migração de slots: ' + String((e && e.message) || e);
  if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('persistence:slot-migration', e);
}

// 3. Cold-archive compression (keeps active state lean without deleting facts)
function archiveColdScenes(keepRecent = 50) {
  migrateStateSchema(state);
  if (!Array.isArray(state.sceneArchive) || state.sceneArchive.length <= keepRecent) return 0;
  const moved = state.sceneArchive.splice(keepRecent);
  state.coldSceneArchive.push(...moved);
  addLedger('COLD-ARCHIVE', `${moved.length} cena(s) antiga(s) movida(s) para arquivo frio sem apagar fatos.`);
  return moved.length;
}

// 6. Transactional atomic publishScene with automatic rollback
function publishSceneAtomic(label, applyFn) {
  const backupJson = JSON.stringify(state);
  try {
    const res = applyFn(state);
    const audit = (typeof runAudit === 'function') ? runAudit() : { errors: [] };
    if (audit.errors && audit.errors.length > 0) {
      throw new Error(`Violação de trava/auditoria: ${audit.errors[0]}`);
    }
    addLedger('PUBLISH-ATOMIC', `Cena confirmada com sucesso: ${label}`);
    saveState();
    return { ok: true, result: res };
  } catch (err) {
    // Full rollback
    const restored = JSON.parse(backupJson);
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, restored);
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

// 7. Real physical witness graph per event
function recordEventWitness(eventId, islandCode, subPlace, witnesses = []) {
  migrateStateSchema(state);
  state.eventWitnessMap[eventId] = {
    eventId,
    islandCode: islandCode || (state.currentIsland && state.currentIsland.code) || 'EB-001',
    subPlace: subPlace || 'Cais & Porto',
    witnesses: [...new Set(witnesses.filter(Boolean))],
    scene: state.meta.sceneNumber || 0,
    day: state.worldDay || 1
  };
  return state.eventWitnessMap[eventId];
}

function checkCanonicalContradiction(factKey, proposedValue) {
  migrateStateSchema(state);
  const existing = state.immutableFacts[factKey];
  if (!existing) return { ok: true, conflict: false };
  if (String(existing.value) !== String(proposedValue)) {
    addLedger('CONTRADICAO', `Bloqueado: "${factKey}" já travado em "${existing.value}" (tentou "${proposedValue}").`);
    return { ok: false, conflict: true, expected: existing.value, got: proposedValue, source: existing.source };
  }
  return { ok: true, conflict: false };
}

/** Preço de um valor-base na ilha pelo índice do dia (mar, tempo, bloqueio, choques e falta). */
function getDynamicIslandPrice(baseBerries, islandCode, seaName) {
  const m = (typeof islandMarketView === 'function') ? islandMarketView(state, islandCode) : null;
  if (m) return Math.round(Number(baseBerries || 0) * m.effectiveMult);
  return (typeof getScaledPrice === 'function') ? getScaledPrice(baseBerries, seaName) : Math.round(Number(baseBerries || 0));
}

// 10. Visual chronological timeline builder
function buildVisualTimelineEvents() {
  const events = [];
  (state.arcSnapshots || []).forEach(s => events.push({ kind: 'snapshot', scene: s.sceneNumber, day: s.worldDay, title: `Snapshot: ${s.label}`, detail: `Hash ${s.ledgerHeadHash}` }));
  (state.sceneArchive || []).forEach((s, idx) => events.push({ kind: 'scene', scene: idx + 1, day: s.day || 1, title: `${s.id}: ${s.title || ''}`, detail: s.choice || '' }));
  (state.delayedConsequences || []).forEach(d => events.push({ kind: 'consequence', scene: d.dueScene, day: '?', title: `Efeito: ${d.title}`, detail: d.fired ? 'Disparado' : `Armado (Cena ${d.dueScene})` }));
  return events.sort((a, b) => (a.scene || 0) - (b.scene || 0));
}

function updateLastSavedBadge() {
  const el = document.getElementById('pro-autosave-badge');
  if (!el) return;
  // O selo só aparece quando nada foi salvo; o aviso (toast) some, o selo fica até o save voltar.
  el.classList.toggle('hidden', _uvpSaveHealth !== 'failed');
  if (_uvpSaveHealth === 'failed') { el.textContent = 'Não salvo: sem espaço'; return; }
  el.textContent = state.meta && state.meta.lastSavedAt ? `Salvo ${state.meta.lastSavedAt}` : 'Auto-save pronto';
}

// 13. Global Quick Finder Modal (Cmd+K / Ctrl+K)
function proQuickSearch(query) {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return [];
  const hits = [];
  const push = (kind, title, tab) => { if (hits.length < 25) hits.push({ kind, title, tab }); };
  (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : []).filter(i => (i.name + ' ' + (i.sea || '')).toLowerCase().includes(q)).slice(0, 6).forEach(i => push('Ilha', `${i.name} (${i.sea})`, 'mundo'));
  (state && Array.isArray(state.npcs) ? state.npcs : []).filter(c => c && String(c.name || '').toLowerCase().includes(q)).slice(0, 6).forEach(c => push(c.status === 'rumor' ? 'Boato' : 'Pessoa', c.name, 'dossie'));
  (typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []).filter(f => f.name.toLowerCase().includes(q)).slice(0, 4).forEach(f => push('Fruta do Diabo', f.name, 'codex'));
  (typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []).filter(j => (j.name + ' ' + j.category + ' ' + j.nature).toLowerCase().includes(q)).slice(0, 4).forEach(j => push('Técnica de selo', `${j.name} (${j.category} · ${j.rank})`, 'codex'));
  (typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []).filter(j => (j.name + ' ' + j.category + ' ' + j.grade).toLowerCase().includes(q)).slice(0, 4).forEach(j => push('Feitiçaria', `${j.name} (${j.category} · ${j.grade})`, 'codex'));
  (typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : []).filter(p => (p.system + ' ' + p.sub + ' ' + p.stage).toLowerCase().includes(q)).slice(0, 4).forEach(p => push(p.system, `${p.stage} (${p.sub})`, 'codex'));
  (gmMode ? ADVENTURE_RULES_33 : []).filter(r => r.title.toLowerCase().includes(q)).slice(0, 4).forEach(r => push('Regra', `${r.id}. ${r.title}`, 'banco'));
  (state.sceneArchive || []).filter(s => `${s.title || ''} ${s.text || ''}`.toLowerCase().includes(q)).slice(0, 4).forEach(s => push('Cena', s.title || s.id, 'codex'));
  return hits;
}

function openQuickFinderModal() {
  let modal = document.getElementById('pro-quickfinder-modal');
  if (!modal) {
    modal = document.createElement('div');
    const close = () => closeDialog(modal);
    modal.id = 'pro-quickfinder-modal';
    modal.className = 'fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-16 p-4';
    modal.innerHTML = `
      <div class="w-full max-w-lg rounded-2xl bg-slate-950 border border-amber-400/50 shadow-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-xs uppercase tracking-wider text-amber-200">Busca Rápida Global (Cmd+K / Ctrl+K)</strong>
          <button id="qf-close" type="button" class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs">Fechar (Esc)</button>
        </div>
        <input id="qf-input" type="text" aria-label="O que você procura" placeholder="Ilha, personagem, fruta, regra ou cena..." class="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100">
        <div id="qf-results" aria-live="polite" class="space-y-1 max-h-72 overflow-y-auto scroll-thin text-xs text-slate-400">Digite pelo menos 2 caracteres...</div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#qf-close').onclick = close;
    const inp = modal.querySelector('#qf-input');
    const doSearch = proDebounce(() => {
      const hits = proQuickSearch(inp.value);
      const box = modal.querySelector('#qf-results');
      if (!box) return;
      box.innerHTML = hits.length
        ? hits.map(h => `<button data-qftab="${esc(h.tab)}" class="qf-hit w-full text-left p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex justify-between"><span class="text-slate-100">${esc(h.title)}</span><span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(h.kind)}</span></button>`).join('')
        : '<div>Nenhum resultado encontrado.</div>';
      box.querySelectorAll('.qf-hit').forEach(b => b.addEventListener('click', () => {
        close();
        if (typeof jumpToTab === 'function') jumpToTab(b.dataset.qftab);
      }));
    }, 150);
    inp.addEventListener('input', doSearch);
    openDialog(modal, { label: 'Busca rápida', hide: () => modal.remove(), focus: inp });
    // Os jutsus só são baixados por quem busca; o que já estiver escrito é buscado de novo quando chegam.
    if (!UVP_PACOTES.pronto('jutsus')) UVP_PACOTES.pedir('jutsus').then(ok => { if (ok && inp.value) doSearch(); });
  }
}

// 14. Debounce helper
function proDebounce(fn, wait = 180) {
  let t = null;
  return function(...args) {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

