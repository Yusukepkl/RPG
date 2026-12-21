// === UVP MODULE 01: ESTADO, CATÁLOGOS DE MUNDO, PERSISTÊNCIA & CAMPANHA LONGA ===
// =========================================================================
// UMA VIDA DE PIRATA — MUNDO VIVO AUTÔNOMO (CAMPANHA DO 0, MULTICULTURAS)
// Todas as fantasias (Naruto, Jujutsu, Black Clover, X-Men, Marvel/DC...)
// são ILHAS E CULTURAS deste mesmo mundo One Piece (zero multiverso).
// =========================================================================
const STORAGE_KEY = 'uma_vida_de_pirata_mundo_vivo_v2';
const CURRENT_SCHEMA_VERSION = 4;

/**
 * Travas de história retiradas em 20/12 (pedido do Jhon): ordem fixa de recrutas, nomes fixos de
 * bando e navio, capítulos e arcos fixos, supernovas, Manopla única, Haki só tarde e poderes raros
 * no começo. A história agora flui pela narração. migrateStateSchema apaga estas chaves de saves antigos.
 */
const RETIRED_STORY_LOCKS = Object.freeze(["antiInfiniteArc", "noEarlyHaki", "santaIreneNoCloseArc", "arcFiniteWithProgress", "dialogueAlwaysProgressesQuest", "noInitialShip", "initialRecruitOrderLocked", "supernovaMax3PlayerMax2Rivals", "supernovaEqualEvolution", "uniqueEnergyGauntletOnlyOne", "hakiLearnedLaterArc", "calmSeaRarePowersEarly", "crewNameLockedFantasmaDasChamas", "shipNameLockedLavender", "captainCanonAndNavigatorWeekFriend", "conquerorsHakiWeakBurstInEastBlue"]);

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

const VIRTUAL_PAGE_SIZE = 24;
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
const CREW_LIFE_STAGES = ['combinado', 'provocacao', 'apoio', 'treino', 'conflito', 'romance_estagio', 'luto_medo', 'segredo'];
const VOICE_STAGES = ['Neural PT-BR Local', 'Kitsune', 'Piper', 'Kokoro', 'Chatterbox'];
/**
 * As 12 tradições do mundo único (uma por universo; docs/lore/mapa-e-ilhas.md, seção 2).
 * São culturas de ilhas e clãs deste oceano, nunca outros universos. A primeira é a cultura
 * comum do mar; as demais têm terra natal e presença por região (ISLAND_TRADITIONS, abaixo).
 */
const CULTURES = ['Corsários (One Piece)', 'Clãs de Selos (Naruto)', 'Conventos de Barreiras (Jujutsu)', 'Reinos de Grimórios (Black Clover)', 'Dojôs da Lâmina Espiritual (Bleach)', 'Guildas de Caçadores (Hunter x Hunter)', 'Serras da Respiração (Demon Slayer)', 'Ilhas-Templo de Ki (Dragon Ball)', 'Fortalezas do Ferro Negro (Berserk)', 'Oficinas da Troca (Fullmetal Alchemist)', 'Atóis dos Despertos (X-Men / Marvel)', 'Portos de Detetives (DC / Vertigo)'];

/** Nomes antigos de cultura (saves anteriores) → tradição atual. */
const LEGACY_CULTURE_MAP = Object.freeze({
  'One Piece (Clássica)': 'Corsários (One Piece)',
  'Shinobi (Naruto)': 'Clãs de Selos (Naruto)',
  'Feitiçaria/Maldições (Jujutsu)': 'Conventos de Barreiras (Jujutsu)',
  'Grimório/Magia (Black Clover)': 'Reinos de Grimórios (Black Clover)',
  'Mutante/Linhagem (X-Men)': 'Atóis dos Despertos (X-Men / Marvel)',
  'Vigília/Heroica (Marvel/DC)': 'Portos de Detetives (DC / Vertigo)',
  'Alquimia/Espada (Outras)': 'Oficinas da Troca (Fullmetal Alchemist)'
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

const WORLD_TICK_EVENTS = [
  { fac: 'Marinha', headline: 'Esquadra da Marinha reforça fiscalização em rotas de estreito após sumiço de carga.', distTrue: 'Patrulha investiga contrabando interno.', distSpread: 'Boatos dizem que há um novo caçador de piratas na área.', ecoItem: 'Sal e conserva', ecoDelta: 8 },
  { fac: 'Ordem dos Selos (Shinobi)', headline: 'Mercadores relatam símbolos de selo em caixas seladas vindas de uma ilha nebulosa.', distTrue: 'Mensageiros shinobi cobram passagem discreta.', distSpread: 'Dizem que ninjas podem sumir com um navio inteiro na névoa.', ecoItem: 'Papel e tinta selada', ecoDelta: 10 },
  { fac: 'Convento das Maldições (Jujutsu)', headline: 'Porto antigo fecha cais ao anoitecer por relatos de névoa escura e desaparecimentos.', distTrue: 'Energia amaldiçoada vaza de uma relíquia costeira.', distSpread: 'Marinheiros juram que o porto foi amaldiçoado por uma Akuma no Mi proibida.', ecoItem: 'Ervas e remédios', ecoDelta: 14 },
  { fac: 'Ordens do Grimório (Black Clover)', headline: 'Leilão clandestino menciona um livro sem título encontrado num naufrágio.', distTrue: 'Grimório danificado circula entre coletores.', distSpread: 'Falam em magia capaz de cortar metal de navio de guerra.', ecoItem: 'Pergaminhos e peças', ecoDelta: 12 },
  { fac: 'Caçadores de Recompensa', headline: 'Três caçadores independentes se juntam para rastrear bandos recém-formados nos Blues.', distTrue: 'Rastreamento por dívida e aviso de taverna.', distSpread: 'Dizem que o Governo Mundial dobrou as taxas de captura.', ecoItem: 'Munição e ferro', ecoDelta: 6 },
  { fac: 'Instituto dos Despertos (X-Men)', headline: 'Navios fogem de um atol isolado onde surgiram jovens com traços físicos incomuns.', distTrue: 'Comunidade mutante tenta sobreviver longe da Marinha.', distSpread: 'Tavernas chamam o lugar de ilha dos monstros.', ecoItem: 'Tecido e madeira', ecoDelta: 5 }
];

const RANDOM_EVENTS_POOL = [
  // Eventos comuns / ativos no dia a dia do mar (combate, inimigo, tripulante, aliado)
  { kind: 'combate', weight: 26, label: 'Combate', title: 'Choque curto sem dados', desc: 'Um bote hostil ou patrulha menor cruza a rota e exige resposta imediata.', effect: (st) => { if (st.currentScene) { st.currentScene.combatState = { active: true, enemy: 'Escolta menor hostil', position: 'Flanco de bombordo, distância curta', cover: 'Amurada e caixotes', bodyCost: 'Cansaço leve e arranhões', escapePrice: 'Soltar vela e deixar rastro' }; } st.meta.hull = Math.max(20, st.meta.hull - 3); st.meta.berries += 4000; return 'Combate curto registrado (+4.000 B$ de saque, -3% casco)'; } },
  { kind: 'inimigo', weight: 20, label: 'Inimigo', title: 'Olheiro de facção na rota', desc: 'Um vigia observa a bandeira e avisa a facção mais próxima.', effect: (st) => { const lw = (typeof window !== 'undefined') ? window.UVP_LIVING_WORLD : null; const r = lw && typeof lw.sightingByTopFaction === 'function' ? lw.sightingByTopFaction('Olheiro marcou a bandeira do bando') : null; return r ? `Calor +1 em ${r.name}` : 'O olheiro some no nevoeiro.'; } },
  { kind: 'tripulante', weight: 18, label: 'Tripulante Novo', title: 'Andarilho buscando embarque', desc: 'Alguém capaz pede vaga com sonho próprio e limite real.', effect: (st) => { const eng = (typeof window !== 'undefined') ? window.UVP_PROCEDURAL_ENGINE : null; if (!eng || typeof eng.generateCrewCandidate !== 'function') return 'Ninguém pediu vaga hoje.'; const r = eng.generateCrewCandidate({ salt: 'mundo-vivo-' + (st.worldDay || 1) }); return (r && r.ok && r.candidate) ? `${r.candidate.name} (${r.candidate.role}) procura embarque; o convite acontece numa cena.` : 'Ninguém com função que caiba no bando pediu vaga.'; } },
  { kind: 'aliado', weight: 14, label: 'Aliado', title: 'Informante discreto', desc: 'Um contato oferece informação útil e entra para a rede do bando.', effect: (st) => {
    // Gente de verdade do lugar (gerador do Pacote N), não "Aliado #n": nome, ofício e relação +4.
    const seq = (st.npcs || []).length + 1;
    const rnd = npcRng('aliado|' + st.worldDay + '|' + seq);
    const prof = rollProceduralNpc(rnd, { place: (st.currentIsland && st.currentIsland.sea) || st.meta.sea || 'East Blue', forceKind: 'civil', ageGroup: 'adulto' });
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
      shipName: '',
      startingSea: 'East Blue',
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
      narratorEngine: 'OmniTale / Open Game Master',
      memoryBackend: 'FAISS / Chroma (Vetorial Local)',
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
      { sea: 'East Blue', weather: 'Brisa leve', current: 'Normal', effect: 'Viagem estável' },
      { sea: 'West Blue', weather: 'Neblina costeira', current: 'Lateral', effect: 'Visibilidade baixa' },
      { sea: 'North Blue', weather: 'Vento frio', current: 'Forte', effect: 'Exige madeira e abrigo' },
      { sea: 'South Blue', weather: 'Calor úmido', current: 'Normal', effect: 'Risco de estrago em ração' },
      { sea: 'Grand Line', weather: 'Instável', current: 'Anômala', effect: 'Exige Log Pose' },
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
    improvements50Count: 50,
    rpg100Count: 100,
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
      { name: 'Rei dos Mares (rumor)', sea: 'Grand Line', tier: 'S', weakness: 'Canhão pesado / fuga rápida', seen: false },
      { name: 'Espírito Amaldiçoado de Cais (rumor)', sea: 'East Blue', tier: 'B', weakness: 'Fogo, selo ou arma especial', seen: false },
      { name: 'Fera Blindada da Névoa (rumor)', sea: 'West Blue', tier: 'A', weakness: 'Mira em articulação e distância', seen: false }
    ],
    glossary: [
      { term: 'Akuma no Mi', def: 'Frutas raras que concedem poder ao custo de perder a capacidade de nadar e fraqueza a Kairouseki.' },
      { term: 'Log Pose', def: 'Bússola magnética indispensável para navegar na Grand Line e no Novo Mundo.' },
      { term: 'Kairouseki', def: 'Pedra do mar que anula usuários de Akuma no Mi em contato físico.' },
      { term: 'Selo Shinobi (Naruto)', def: 'Ofício raro de certas ilhas deste mesmo mundo; exige aprendizado e fôlego.' },
      { term: 'Voto Amaldiçoado (Jujutsu)', def: 'Pacto com restrição real em troca de desempenho maior.' },
      { term: 'Grimório (Black Clover)', def: 'Livro antigo vinculado à cultura de arquipélagos isolados.' },
      { term: 'Fator Mutante (X-Men)', def: 'Traço hereditário que sofre preconceito social e vigilância da Marinha.' }
    ],
    bountyBoard: [
      { id: 'bnt-1', target: 'Capitão Bruma Negra', reward: 18000000, tier: 'B', sea: 'East Blue', status: 'ativo', note: 'Cartaz do Morgans: saqueou comboios mercantes perto de Shells Town.' },
      { id: 'bnt-2', target: 'Corretor Vane (Lâminas do Selo)', reward: 45000000, tier: 'A', sea: 'West Blue', status: 'ativo', note: 'Procurado por contrabando de selos shinobi.' },
      { id: 'bnt-3', target: 'Garrincha de Ferro', reward: 9500000, tier: 'C', sea: 'South Blue', status: 'ativo', note: 'Desertores da Marinha escondidos em enseada sem lei.' },
      { id: 'bnt-4', target: 'Corsária Nyx', reward: 120000000, tier: 'S', sea: 'Grand Line', status: 'em caçada', note: 'Caçada por duas tripulações rivais e uma fragata.' }
    ],
    crewMorale: { morale: 78, loyalty: 82, fatigue: 15, mutinyRisk: 'Baixo', rationsPerDay: 2, log: ['Tripulação iniciada com disposição estável.'] },
    marineHeat: { level: 1, label: 'Vigilância Local', patrolAlert: 'Baixo', lastIncident: 'Nenhum incidente grave registrado.', log: ['Porto atual monitorando embarcações de pequeno porte.'] },
    survivalState: { water: 85, rations: 80, weather: 'Céu Aberto', stormRisk: 15, log: ['Suprimentos de convés conferidos no início da campanha.'] },
    spoilerFreeMode: true,
    advancedSystems: {
      // 1-7: Culturas & Poderes
      fruitMastery: { name: 'Despertar & Maestria de Akuma no Mi', group: 'Culturas & Poderes', status: 'ativo', detail: 'Estágios lentos de domínio com custo físico real.' },
      specialWeapons: { name: 'Armas Especiais & Forja (E–SSS)', group: 'Culturas & Poderes', status: 'ativo', count: 2, detail: 'Meitō, aço escuro comum e ferramentas amaldiçoadas com peso e manutenção.' },
      shinobiSeals: { name: 'Selos & Técnicas Shinobi (Naruto)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Exige mestre ou pergaminho raro; consome fôlego.' },
      cursedVows: { name: 'Energia Amaldiçoada, Votos & Barreiras (Jujutsu)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Pactos com preço real e áreas fechadas em portos.' },
      grimoires: { name: 'Grimórios & Anti-Magia Rara (Black Clover)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Livros únicos ligados à ilha de origem.' },
      mutantFactor: { name: 'Fator Mutante & Preconceito (X-Men)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Linhagens incomuns sofrem risco social real.' },
      fightingStyles: { name: 'Estilos de Luta (Haki travado)', group: 'Culturas & Poderes', status: 'ativo', detail: 'Boxe naval, esgrima de vento, tiro técnico e Impacto.' },
      // 8-14: Política, Economia & Mundo Vivo
      cipherPol: { name: 'Governo Mundial & Cipher Pol', group: 'Política & Economia', status: 'vigilante', heat: 1, detail: 'Investiga tecnologias proibidas e emite ordens vivas.' },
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
    regionReputations: [
      { region: 'East Blue', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'West Blue', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'North Blue', score: 0, stance: 'Desconhecido', heat: 0 },
      { region: 'South Blue', score: 0, stance: 'Desconhecido', heat: 0 }
    ],
    // Facções e assentos vêm das fichas do módulo 02 (FACTION_SHEETS, SHICHIBUKAI_SEATS, YONKOU_SEATS),
    // montados por UVP_ENGINES_V6.ensureState (mundo vivo, Pacote V). Bandos: ajustes da seção 11.5
    // de faccoes-e-bandos.md (o Ruivo é o assento 1 dos Imperadores; os Touros Negros são das Ordens do Grimório).
    factions: [],
    otherCrews: [
      { id: 'oc-2', name: 'Piratas do Coração (real)', origin: 'Real / Inspirada', captain: 'Trafalgar Law (rumor)', sea: 'Grand Line', culture: 'Corsários (One Piece)', tier: 'S', power: 78, members: 8, bounty: 500000000, clock: 1, maxClock: 5, status: 'Movimento discreto por rotas frias.' },
      { id: 'oc-4', name: 'Lâminas da Maré Verde (original)', origin: 'Original', captain: 'Tobias Arn (original)', sea: 'North Blue', culture: 'Fortalezas do Ferro Negro (Berserk)', tier: 'B', power: 54, members: 6, bounty: 120000000, clock: 2, maxClock: 5, status: 'Evitando bloqueios da Marinha.' },
      { id: 'oc-5', name: 'Corsários da Névoa Maldita (mista)', origin: 'Mista / Original', captain: 'Capitã Vespera (original)', sea: 'East Blue', culture: 'Conventos de Barreiras (Jujutsu)', tier: 'C', power: 40, members: 7, bounty: 32000000, clock: 1, maxClock: 5, status: 'Disputando rotas de contrabando.' },
      { id: 'oc-6', name: 'Presas do Atol (original)', origin: 'Original', captain: 'Brann Holloway (original)', sea: 'West Blue', culture: 'Atóis dos Despertos (X-Men / Marvel)', tier: 'B', power: 50, members: 5, bounty: 64000000, clock: 0, maxClock: 5, status: 'Bando pequeno e perigoso perto de atóis.' }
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
      { id: 'fr-1', name: 'Gomu Gomu / Fruta Elástica (rumor)', type: 'Paramecia', tier: 'A', status: 'em circulação', owner: 'Desconhecido', sea: 'East Blue', cost: 'Perda de nado; fraqueza ao mar e Kairouseki', rumorNote: 'Boatos vagos em portos antigos.' },
      { id: 'fr-2', name: 'Mera Mera / Fruta das Chamas (rumor)', type: 'Logia', tier: 'S', status: 'rumor', owner: 'Desconhecido', sea: 'Grand Line', cost: 'Perda de nado; exposição extrema se descoberta', rumorNote: 'Caçadores comentam rastro de fogo em rotas fechadas.' },
      { id: 'fr-3', name: 'Ope Ope / Fruta Cirúrgica (rumor)', type: 'Paramecia', tier: 'SSS', status: 'rumor', owner: 'Desconhecido', sea: 'North Blue', cost: 'Consumo brutal de estamina e perda de nado', rumorNote: 'Procurada por facções e mercado clandestino.' },
      { id: 'fr-4', name: 'Hie Hie / Fruta do Gelo (rumor)', type: 'Logia', tier: 'SS', status: 'rumor', owner: 'Desconhecido', sea: 'Grand Line', cost: 'Perda de nado; alto interesse do Governo Mundial', rumorNote: 'Sem confirmação recente nos Blues.' },
      { id: 'fr-5', name: 'Zoan do Lobo das Cinzas (original)', type: 'Zoan', tier: 'B', status: 'em circulação', owner: 'Desconhecido', sea: 'West Blue', cost: 'Instinto agressivo sob cansaço e perda de nado', rumorNote: 'Mencionada em leilão discreto fora do alcance da Marinha.' },
      { id: 'fr-6', name: 'Selo / Fruta da Tranca (original)', type: 'Paramecia', tier: 'C', status: 'rumor', owner: 'Desconhecido', sea: 'South Blue', cost: 'Exige contato físico e perda de nado', rumorNote: 'Ligada a rumores de ilhas com cultura de selos.' },
      { id: 'fr-7', name: 'Fruta da Névoa Sombria (original)', type: 'Logia', tier: 'S', status: 'rumor', owner: 'Desconhecido', sea: 'Novo Mundo', cost: 'Perda de nado; vulnerabilidade a vento forte e Kairouseki', rumorNote: 'Lenda distante de navegadores.' },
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
      { id: 'sc-regras', title: 'Consequência real e sem plot armor', keys: 'plot armor, haki, salto tempo, risco, grand line', text: 'Sem Haki prematuro, sem salto de tempo sem ordem do jogador, relação não regride por recusa pontual, Grand Line só após missões e mistérios.' }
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
    rulesAuditLog: [],
    frameworkModules: [
      { name: 'Lunar', role: 'Continuidade e coerência temporal de cena', active: true },
      { name: 'Covel', role: 'Consequências irreversíveis e fila atrasada', active: true },
      { name: 'Axiom', role: 'Travas (sem Haki cedo, anti-arco-infinito, mesmo mundo)', active: true },
      { name: 'BRING', role: 'Memória de NPCs, boatos e retorno de arcos', active: true },
      { name: 'OmniTale / Open Game Master', role: 'Orquestração de narrador vivo e autonomia', active: true }
    ]
  };
}

// Mapa do mundo único (baseado no mapa de One Piece): 4 Blues, Grand Line, Novo Mundo,
// Ilha dos Homens-Peixe (passagem submarina entre Grand Line e Novo Mundo) e o Inferno,
// alcançado só pela ilha-portal GL-013. As Ilhas do Céu ficam acima da Grand Line e do Novo Mundo.
// danger: [mínimo, máximo] do perigo gerado para as ilhas do mar (getTierByDanger converte em rank).
const SEA_QUOTAS = [
  { sea: 'East Blue', count: 350, prefix: 'EB', danger: [1, 5] },
  { sea: 'West Blue', count: 350, prefix: 'WB', danger: [1, 6] },
  { sea: 'North Blue', count: 350, prefix: 'NB', danger: [3, 6] },
  { sea: 'South Blue', count: 350, prefix: 'SB', danger: [3, 6] },
  { sea: 'Grand Line', count: 400, prefix: 'GL', danger: [6, 8] },
  { sea: 'Novo Mundo', count: 400, prefix: 'NM', danger: [7, 10] },
  { sea: 'Ilha dos Homens-Peixe', count: 1, prefix: 'HP', danger: [6, 6], fixedName: 'Ilha dos Homens-Peixe', islandType: 'neutra', specialZone: 'Submarina',
    fixed: { culture: 'Corsários (One Piece)', authority: 'Reino dos homens-peixe e sereias sob a Red Line', economy: 'Corais, resina de revestimento e guia de descida submarina', conflict: 'O preconceito antigo entre humanos e homens-peixe ameaça cada navio que chega.' } },
  { sea: 'Inferno', count: 1, prefix: 'IF', danger: [10, 10], fixedName: 'Inferno (Fenda Profunda)', islandType: 'hostil', specialZone: 'Inferno',
    fixed: { culture: 'Fortalezas do Ferro Negro (Berserk)', authority: 'Nenhuma lei conhecida; maldições, demônios e apóstolos nativos', economy: 'Nenhuma: só relíquias, almas presas e o preço de sair', conflict: 'Algo antigo empurra a fenda de baixo para cima.' } }
];
/** Dados fixos da ilha-portal GL-013 (docs/lore/mapa-e-ilhas.md, Regiões especiais). */
const HELL_GATE_FIXED = Object.freeze({ culture: 'Fortalezas do Ferro Negro (Berserk)', authority: 'Sentinelas do Ferro Negro, feiticeiros de barreira e caçadores de demônios', economy: 'Suprimentos selados e aço consagrado', conflict: 'Os anéis de ferro negro que selam a fenda estão rachando.' });
/**
 * Ilhas de marco: os 14 locais da campanha (LOC-001..014, lore em UVP_EXPANSAO_COLOSSAL.db) são
 * ilhas do atlas, cada uma no seu mar. O mapa é um só (decisão do Jhon, Pacote D): o LOC-xxx vira
 * o campo locId da ilha e continua valendo como chave de economia, NPCs e eventos.
 * - Com `code`: marca uma ilha que o atlas já gera (portal GL-013, Homens-Peixe, Inferno).
 * - Sem `code`: a ilha entra no fim da cota do mar (EB-351, EB-352...), sem mudar os ids das outras.
 * danger segue o tier do local (getTierByDanger); o rank final ainda fica preso à faixa da região.
 */
const ATLAS_LANDMARKS = Object.freeze([
  { locId: 'LOC-001', sea: 'East Blue', name: 'Ilha de Sal-Frio', culture: 'Corsários (One Piece)', danger: 3, islandType: 'marinha',
    authority: 'Conselho de cinco salineiros sob supervisão de um tenente da Marinha', economy: 'Sal marinho, conservas de peixe e taxa de ancoragem',
    conflict: 'A inspeção extraordinária da Marinha aperta o porto e os salineiros falam em revolta.',
    background: 'Falésias brancas de sal ao norte, baía abrigada ao sul e salinas em terraços. Neblina salina toda manhã.' },
  { locId: 'LOC-012', sea: 'East Blue', name: 'Baía dos Cascos Mortos', culture: 'Corsários (One Piece)', danger: 4, islandType: 'sem_lei',
    authority: 'Mestre sucateiro do desmanche, sem Marinha no cais', economy: 'Desmanche naval e peças usadas',
    conflict: 'Sucateiros e bandos disputam cada casco que encalha na baía.',
    background: 'Areia escura, mangues baixos e dezenas de cascos apodrecendo meio submersos. Abrigo de barcos avariados.' },
  { locId: 'LOC-002', sea: 'West Blue', name: 'Porto de Cobre', culture: 'Portos de Detetives (DC / Vertigo)', danger: 5, islandType: 'neutra',
    authority: 'Alta tesouraria do porto e guarda portuária', economy: 'Câmbio, seguros marítimos e leilões',
    conflict: 'Uma divergência nas contas do cofre do porto atrai investigadores e bandos de crime.',
    background: 'Anfiteatro de morros vermelhos cercado por cais em anéis. Dinheiro, contratos e segredos mudam de mão a cada maré.' },
  { locId: 'LOC-011', sea: 'West Blue', name: 'Oásis de Marfim', culture: 'Oficinas da Troca (Fullmetal Alchemist)', danger: 5, islandType: 'aliada',
    authority: 'Conselho das Águas Claras', economy: 'Água doce da travessia oeste e vidro óptico',
    conflict: 'A seca aperta e quem controla o lago controla a travessia.',
    background: 'Um lago fundo alimentado por lençol freático, cercado por muralhas de adobe polido. Única aguada da travessia oeste.' },
  { locId: 'LOC-003', sea: 'North Blue', name: 'Arquipélago de Névoa-Tinta', culture: 'Clãs de Selos (Naruto)', danger: 6, islandType: 'neutra',
    authority: 'Anciã do clã de selos', economy: 'Pergaminhos impermeáveis e escolta discreta',
    conflict: 'Pergaminhos selados somem na noite da tinta e o clã fecha os fiordes.',
    background: 'Fiordes negros, pontes de madeira petrificada e vilas esculpidas nos paredões.' },
  { locId: 'LOC-004', sea: 'South Blue', name: 'Cidadela da Forja Salgada', culture: 'Serras da Respiração (Demon Slayer)', danger: 6, islandType: 'neutra',
    authority: 'Mestre-diretor da forja', economy: 'Canhões, correntes de âncora e chapas navais',
    conflict: 'A greve dos operários parou metade das fornalhas.',
    background: 'Cratera aterrada com escória de ferro, cais de basalto e trilhos de minério. O ar tem gosto de metal.' },
  { locId: 'LOC-005', sea: 'Grand Line', name: 'Escarpa das Três Bibliotecas', culture: 'Reinos de Grimórios (Black Clover)', danger: 7, islandType: 'neutra',
    authority: 'Reitoria das três bibliotecas', economy: 'Mapas restaurados, encadernação e grimórios',
    conflict: 'Ordens de censura ameaçam os arquivos das bibliotecas.',
    background: 'Cidade vertical em três níveis ligados por elevadores de contrapeso. Daqui partem a descida submarina e a corrente para o céu.' },
  { locId: 'LOC-006', sea: 'Grand Line', name: 'Atol de Cinza-Branca', culture: 'Conventos de Barreiras (Jujutsu)', danger: 7, islandType: 'neutra',
    authority: 'Abade-guardião do convento', economy: 'Água purificada e amuletos de contenção',
    conflict: 'Os rituais noturnos mal seguram as maldições que sobem da água rasa.',
    background: 'Areia branca com cinza vulcânica, toriis de pedra quebrados e palafitas. Última escala antes da quarentena da Fenda Rubra.' },
  { locId: 'LOC-008', sea: 'Grand Line', name: 'Refúgio de Raiz-Dura', culture: 'Atóis dos Despertos (X-Men / Marvel)', danger: 6, islandType: 'aliada',
    authority: 'Coordenação do refúgio', economy: 'Autossuficiência e trocas com barcos de confiança',
    conflict: 'Caçadores de despertos rondam a costa atrás do refúgio.',
    background: 'Floresta gigante sobre raízes entrelaçadas e lagos de água filtrada. Esconderijo de quem nasceu desperto.' },
  { locId: 'LOC-009', sea: 'Grand Line', name: 'Nuvem-de-Âmbar', culture: 'Ilhas-Templo de Ki (Dragon Ball)', danger: 7, islandType: 'neutra', specialZone: 'Ilha do Céu',
    authority: 'Mestra-navegadora do templo', economy: 'Lentes leves e instrumentos de navegação aérea',
    conflict: 'Contrabandistas querem os cristais de carga que mantêm a ilha no alto.',
    background: 'Bancos de nuvem compacta sobre rochas de âmbar leve. Só se chega por uma corrente vertical rara.' },
  { locId: 'LOC-010', sea: 'Novo Mundo', name: 'Bastilha de Escória', culture: 'Guildas de Caçadores (Hunter x Hunter)', danger: 8, islandType: 'hostil',
    authority: 'Marechal de doca da bastilha', economy: 'Reparos de frota, informação de combate e resgate naval',
    conflict: 'Na bastilha, manda quem aguenta: cada desafio na arena muda quem dá as ordens.',
    background: 'Fortaleza portuária sobre restos de navios afundados e concreto vulcânico. Primeiro porto de quem sobe do fundo do mar.' },
  { locId: 'LOC-007', code: 'GL-013', name: 'Cidadela da Fenda Rubra' },
  { locId: 'LOC-013', code: 'HP-001' },
  { locId: 'LOC-014', code: 'IF-001' }
]);
/** Total de ilhas do atlas: cotas dos mares mais as ilhas de marco acrescentadas (as checagens de saúde usam este número). */
const ISLANDS_TOTAL = SEA_QUOTAS.reduce((n, q) => n + q.count, 0) + ATLAS_LANDMARKS.filter(l => !l.code).length;

/**
 * Dificuldade por região (pedido do Jhon): rege inimigos, NPCs, loot, preços e eventos.
 * min/max: faixa de rank da região na escala única E..SSS. Uma Ilha Secreta pode passar do teto
 * em 1 rank e uma Ilha Lendária em 2 (ceilingBonusByZone). Aparição fora da faixa só como evento raro.
 */
const REGION_DIFFICULTY = Object.freeze({
  regions: Object.freeze({
    'East Blue': Object.freeze({ min: 'E', max: 'C', label: 'East Blue', note: 'O mar mais calmo; ponto de partida.' }),
    'West Blue': Object.freeze({ min: 'E', max: 'B', label: 'West Blue', note: 'Rotas mercantes longas e caçadores ativos.' }),
    'North Blue': Object.freeze({ min: 'D', max: 'B', label: 'North Blue', note: 'Mares frios, clãs fechados e bases navais.' }),
    'South Blue': Object.freeze({ min: 'D', max: 'B', label: 'South Blue', note: 'Estreitos disputados e economia de ferro.' }),
    'Grand Line': Object.freeze({ min: 'B', max: 'S', label: 'Grand Line', note: 'Perigosa: clima imprevisível e Log Pose essencial.' }),
    'Ilha dos Homens-Peixe': Object.freeze({ min: 'B', max: 'A', label: 'Ilha dos Homens-Peixe', note: 'Passagem submarina da Grand Line para o Novo Mundo.' }),
    'Ilhas do Céu': Object.freeze({ min: 'B', max: 'SS', label: 'Ilhas do Céu', note: 'Acima das nuvens da Grand Line e do Novo Mundo; acesso raro.' }),
    'Novo Mundo': Object.freeze({ min: 'A', max: 'SSS', label: 'Novo Mundo', note: 'Extremamente perigoso; topo da cadeia do oceano.' }),
    'Portal do Inferno': Object.freeze({ min: 'S', max: 'SS', label: 'Portal do Inferno (GL-013)', note: 'Única ilha-portal para o Inferno, sob quarentena.' }),
    'Inferno': Object.freeze({ min: 'SS', max: 'SSS', label: 'Inferno', note: 'Alcançado só pelo portal GL-013; custo mortal.' })
  }),
  order: Object.freeze(['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Ilha dos Homens-Peixe', 'Ilhas do Céu', 'Novo Mundo', 'Portal do Inferno', 'Inferno']),
  ceilingBonusByZone: Object.freeze({ 'Ilha Secreta': 1, 'Ilha Lendária': 2 }),
  hellGateCodes: Object.freeze(['GL-013', 'LOC-007']),
  /** Mares sobre os quais podem existir Ilhas do Céu. */
  skySeas: Object.freeze(['Grand Line', 'Novo Mundo'])
});

/** Mares navegáveis do mapa, na ordem de progressão (para filtros e listas). */
const MAP_SEAS = Object.freeze(SEA_QUOTAS.map(q => q.sea));

/**
 * Viagem entre ilhas do atlas, por região (Pacote D: um mapa só, rota entre quaisquer ilhas).
 * - Dentro da mesma região: baseDays da região + 1 dia a cada daySpanPerDay posições de distância
 *   no mar (teto spreadMax). Duas ilhas vizinhas no atlas ficam perto; as das pontas, longe.
 * - Entre regiões: soma das travessias (crossings) pelo caminho mais curto. Os Blues se ligam entre si
 *   e à Grand Line (Reverse Mountain); o Novo Mundo só pela Ilha dos Homens-Peixe; as Ilhas do Céu
 *   por corrente vertical; o Inferno só pelo portal GL-013.
 * - Risco de clima e de emboscada: o pior da rota (região de destino ou travessia).
 * Os números vêm das rotas antigas do banco colossal (3 dias na East Blue, 9 entre Blues,
 * 11 na entrada da Grand Line, 9 de descida, 7 de subida, 4 até a quarentena e 2 de fenda).
 */
const VOYAGE_TUNING = Object.freeze({
  daySpanPerDay: 90,
  spreadMax: 3,
  regions: Object.freeze({
    'East Blue': Object.freeze({ baseDays: 2, weatherRiskPct: 12, ambushRiskPct: 14, difficulty: 'Baixa' }),
    'West Blue': Object.freeze({ baseDays: 3, weatherRiskPct: 18, ambushRiskPct: 24, difficulty: 'Média (seca e pirataria)' }),
    'North Blue': Object.freeze({ baseDays: 3, weatherRiskPct: 26, ambushRiskPct: 18, difficulty: 'Média (frio e neblina)' }),
    'South Blue': Object.freeze({ baseDays: 3, weatherRiskPct: 20, ambushRiskPct: 24, difficulty: 'Média (estreitos disputados)' }),
    'Grand Line': Object.freeze({ baseDays: 4, weatherRiskPct: 35, ambushRiskPct: 30, difficulty: 'Alta (correntes da Grand Line)' }),
    'Ilha dos Homens-Peixe': Object.freeze({ baseDays: 1, weatherRiskPct: 40, ambushRiskPct: 40, difficulty: 'Extrema (descida submarina)' }),
    'Ilhas do Céu': Object.freeze({ baseDays: 2, weatherRiskPct: 55, ambushRiskPct: 20, difficulty: 'Extrema (altitude)' }),
    'Novo Mundo': Object.freeze({ baseDays: 5, weatherRiskPct: 55, ambushRiskPct: 45, difficulty: 'Extrema (Novo Mundo)' }),
    'Portal do Inferno': Object.freeze({ baseDays: 1, weatherRiskPct: 55, ambushRiskPct: 45, difficulty: 'Extrema (quarentena)' }),
    'Inferno': Object.freeze({ baseDays: 1, weatherRiskPct: 70, ambushRiskPct: 60, difficulty: 'Extrema (Inferno, custo mortal)' })
  }),
  /** Travessias entre regiões vizinhas (valem nos dois sentidos). */
  crossings: Object.freeze([
    Object.freeze({ a: 'East Blue', b: 'West Blue', days: 9 }),
    Object.freeze({ a: 'East Blue', b: 'North Blue', days: 9 }),
    Object.freeze({ a: 'East Blue', b: 'South Blue', days: 9 }),
    Object.freeze({ a: 'West Blue', b: 'North Blue', days: 9 }),
    Object.freeze({ a: 'West Blue', b: 'South Blue', days: 9 }),
    Object.freeze({ a: 'North Blue', b: 'South Blue', days: 9 }),
    Object.freeze({ a: 'East Blue', b: 'Grand Line', days: 11 }),
    Object.freeze({ a: 'West Blue', b: 'Grand Line', days: 11 }),
    Object.freeze({ a: 'North Blue', b: 'Grand Line', days: 11 }),
    Object.freeze({ a: 'South Blue', b: 'Grand Line', days: 11 }),
    Object.freeze({ a: 'Grand Line', b: 'Ilha dos Homens-Peixe', days: 9 }),
    Object.freeze({ a: 'Ilha dos Homens-Peixe', b: 'Novo Mundo', days: 7 }),
    Object.freeze({ a: 'Grand Line', b: 'Ilhas do Céu', days: 3 }),
    Object.freeze({ a: 'Novo Mundo', b: 'Ilhas do Céu', days: 3 }),
    Object.freeze({ a: 'Grand Line', b: 'Portal do Inferno', days: 4 }),
    Object.freeze({ a: 'Portal do Inferno', b: 'Inferno', days: 2 })
  ])
});

/**
 * Trecho de viagem entre duas ilhas do atlas (função pura; não lê estado).
 * @param {{code:string, sea:string, specialZone?:string}} from ilha de origem
 * @param {{code:string, sea:string, specialZone?:string}} to ilha de destino
 * @param {object} [tuning] VOYAGE_TUNING (injeção para teste)
 * @returns {{ok:boolean, days:number, path:string[], weatherRiskPct:number, ambushRiskPct:number, difficulty:string, msg?:string}}
 */
function voyageLegBetween(from, to, tuning) {
  const T = tuning || VOYAGE_TUNING;
  if (!from || !to) return { ok: false, days: 0, path: [], weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', msg: 'Ilha desconhecida.' };
  const ra = regionOfPlace(from);
  const rb = regionOfPlace(to);
  const posOf = (isl) => Number(String(isl.code || '').split('-')[1]) || 1;
  if (String(from.code) === String(to.code)) return { ok: false, days: 0, path: [ra], weatherRiskPct: 0, ambushRiskPct: 0, difficulty: '', msg: 'A tripulação já está nessa ilha.' };
  const regionInfo = (r) => T.regions[r] || T.regions['East Blue'];
  if (ra === rb) {
    const info = regionInfo(ra);
    const spread = Math.min(T.spreadMax, Math.floor(Math.abs(posOf(from) - posOf(to)) / T.daySpanPerDay));
    return { ok: true, days: info.baseDays + spread, path: [ra], weatherRiskPct: info.weatherRiskPct, ambushRiskPct: info.ambushRiskPct, difficulty: info.difficulty };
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
  return { ok: true, days: dist[rb], path, weatherRiskPct: worst.weatherRiskPct, ambushRiskPct: worst.ambushRiskPct, difficulty: worst.difficulty };
}

/**
 * Região de dificuldade de um lugar (ilha do códex, local LOC-xxx ou nome de mar).
 * @param {object|string} place ilha ({code, sea, specialZone}), local ({id, sea, meta}) ou nome do mar
 * @returns {string} chave de REGION_DIFFICULTY.regions (padrão: 'East Blue')
 */
function regionOfPlace(place) {
  if (!place) return 'East Blue';
  if (typeof place === 'string') return REGION_DIFFICULTY.regions[place] ? place : 'East Blue';
  const code = String(place.code || place.id || '').toUpperCase();
  if (REGION_DIFFICULTY.hellGateCodes.includes(code) || place.specialZone === 'Portal do Inferno') return 'Portal do Inferno';
  const sea = String(place.sea || '');
  if (sea === 'Inferno' || sea === 'Ilha dos Homens-Peixe') return sea;
  const meta = String(place.meta || '');
  if (place.specialZone === 'Ilha do Céu' || /Ilha do Céu/.test(meta)) return 'Ilhas do Céu';
  return REGION_DIFFICULTY.regions[sea] ? sea : 'East Blue';
}

/**
 * Faixa de rank de um lugar, com o teto ampliado de Ilha Secreta (+1) e Lendária (+2).
 * @param {object|string} place
 * @returns {{region:string, min:string, max:string}}
 */
function regionRankRange(place) {
  const region = regionOfPlace(place);
  const r = REGION_DIFFICULTY.regions[region];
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
const ISL_TYPES_LEX = [
  'Enseada', 'Cabo', 'Recife', 'Ilha', 'Atol', 'Baía', 'Pontal', 'Farol', 'Rocha', 'Vila',
  'Forte', 'Santuário', 'Ilhote', 'Península', 'Angra', 'Refúgio', 'Fondeadouro', 'Abrigo',
  'Costa', 'Estreito', 'Canal', 'Planalto', 'Monte', 'Pico', 'Porto', 'Passagem', 'Praia',
  'Garganta', 'Escarpada', 'Cais'
];
const ISL_FEM_TYPES = new Set(['Enseada', 'Ilha', 'Baía', 'Costa', 'Rocha', 'Angra', 'Península', 'Garganta', 'Passagem', 'Praia', 'Escarpada', 'Vila']);
const ISL_ROOTS_LEX = [
  'da Bruma', 'do Vento', 'da Névoa', 'das Gaivotas', 'do Naufrágio', 'da Calmaria', 'do Temporal', 'do Salitre',
  'do Coral', 'das Conchas', 'dos Corvos', 'da Maré', 'do Trovão', 'da Alvorada', 'do Crepúsculo', 'das Almas',
  'do Faroleiro', 'dos Golfinhos', 'da Baleia', 'do Tubarão', 'do Falcão', 'do Penedo', 'do Abismo', 'das Sombras',
  'do Vulcão', 'da Cascata', 'do Luar', 'do Horizonte', 'dos Pescadores', 'do Segredo', 'da Serpente', 'do Dragão',
  'do Marinheiro', 'das Estrelas', 'do Ouro Velho', 'de Ferro', 'de Prata', 'do Fogo Morto', 'do Vagalume', 'dos Naufragados'
];
const ISL_EPITHETS_LEX = [
  'Serena', 'Velha', 'Alta', 'Sombria', 'Branca', 'Negra', 'Dourada', 'Perdida', 'Selvagem',
  'Profunda', 'Brava', 'Esquecida', 'Solitária', 'Mística', 'Antiga', 'Oculta', 'Silenciosa',
  'Vibrante', 'Fértil', 'Gelada', 'Ardente', 'Escarpada', 'Rochosa', 'Distante', 'Nebulosa',
  'Eterna', 'Misteriosa', 'Soberana', 'Sagrada', 'Pacífica', 'Feroz', 'Esmeralda', 'Cinzenta',
  'Luminosa'
];
function getHarmonizedEpithet(base, isFem) {
  if (isFem) return base;
  return base
    .replace(/a$/, 'o')
    .replace(/Branca$/, 'Branco')
    .replace(/Negra$/, 'Negro')
    .replace(/Dourada$/, 'Dourado')
    .replace(/Solitária$/, 'Solitário')
    .replace(/Mística$/, 'Místico')
    .replace(/Antiga$/, 'Antigo')
    .replace(/Oculta$/, 'Oculto')
    .replace(/Silenciosa$/, 'Silencioso')
    .replace(/Gelada$/, 'Gelado')
    .replace(/Escarpada$/, 'Escarpado')
    .replace(/Rochosa$/, 'Rochoso')
    .replace(/Nebulosa$/, 'Nebuloso')
    .replace(/Eterna$/, 'Eterno')
    .replace(/Misteriosa$/, 'Misterioso')
    .replace(/Soberana$/, 'Soberano')
    .replace(/Sagrada$/, 'Sagrado')
    .replace(/Pacífica$/, 'Pacífico')
    .replace(/Cinzenta$/, 'Cinzento')
    .replace(/Luminosa$/, 'Luminoso');
}
const ISL_A = ISL_TYPES_LEX;
const ISL_B = ISL_ROOTS_LEX;
const ISL_STANCE = ['neutra', 'desconfiada', 'tolera', 'hostil', 'desconhecida'];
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

const WORLD_LORE_GENERAL = {
  title: 'Background Geral — Um Único Oceano',
  summary: 'Os quatro mares (East Blue, West Blue, North Blue e South Blue) cercam a Grand Line e o Novo Mundo, ligados pela Ilha dos Homens-Peixe no fundo do mar, sob a Red Line. Além da superfície existem Ilhas do Céu acima das nuvens densas, Ilhas Secretas apagadas das cartas náuticas, Ilhas Lendárias envoltas em mito e um único Local de Inferno acessível apenas por uma ilha-portal específica. Não existe multiverso: as 12 tradições (corsários, clãs de selos, conventos de barreiras, reinos de grimórios, dojôs da lâmina espiritual, guildas de caçadores, serras da respiração, templos de ki, fortalezas do ferro negro, oficinas da troca, atóis dos despertos e portos de detetives) são culturas, clãs e poderes nascidos neste mesmo mundo, lado a lado com Akuma no Mi, Marinha e piratas.',
  hellGateIslandCode: 'GL-013',
  hellGateName: 'Ilha-Portal da Fenda Rubra (acesso ao Inferno)',
  // Faixas de rank tiradas de REGION_DIFFICULTY (uma fonte só); owner/note são o texto do códex.
  territories: [
    { zone: 'East Blue', owner: 'Marinha & conselhos locais', note: 'Mar de entrada, o mais calmo, mas com ilhas corruptas e boatos raros.' },
    { zone: 'West Blue', owner: 'Famílias mercantes, cartéis & guildas', note: 'Rotas longas de leilões discretos, escolas de feitiçaria e caçadores ativos.' },
    { zone: 'North Blue', owner: 'Clãs fechados & bases navais', note: 'Mares frios, névoa e presença de clãs de selo, dojôs e fortalezas de guerra.' },
    { zone: 'South Blue', owner: 'Forjas, minas & rotas de guerra', note: 'Serras vulcânicas, oficinas de alquimia e forte economia de ferro.' },
    { zone: 'Grand Line', owner: 'Marinha (QG) / Piratas / Reinos', note: 'Perigosa: clima imprevisível e Log Pose essencial.' },
    { zone: 'Ilha dos Homens-Peixe', owner: 'Reino dos homens-peixe e sereias', note: 'Passagem submarina sob a Red Line entre a Grand Line e o Novo Mundo.' },
    { zone: 'Ilhas do Céu', owner: 'Povos celestes & templos de ki', note: 'Acima das nuvens da Grand Line e do Novo Mundo; acesso por correntes ascendentes.' },
    { zone: 'Novo Mundo', owner: 'Grandes potências & lendas', note: 'Extremamente perigoso; topo da cadeia alimentar do oceano, sem plot armor.' },
    { zone: 'Portal do Inferno', owner: 'Sentinelas do Ferro Negro', note: 'Ilha GL-013, a única porta conhecida para o Inferno, sob quarentena.' },
    { zone: 'Inferno', owner: 'Ameaça extrema', note: 'Alcançado só pela ilha-portal GL-013. Custo mortal.' }
  ].map(t => Object.assign(t, { tier: REGION_DIFFICULTY.regions[t.zone].min + '–' + REGION_DIFFICULTY.regions[t.zone].max }))
    .concat([
      { zone: 'Ilhas Secretas', tier: 'teto do mar +1', owner: 'Desconhecido', note: 'Fora dos mapas da Marinha; guardam segredos, frutas e linhagens antigas.' },
      { zone: 'Ilhas Lendárias', tier: 'teto do mar +2', owner: 'Mito / Ninguém confirmado', note: 'Quase nunca vistas; exigem pistas reais acumuladas.' }
    ])
};

function getIslandTypeMeta(key) {
  return ISLAND_TYPES.find(t => t.key === key) || ISLAND_TYPES[6];
}

const BG_GEO = [
  'encravada em falésias de basalto cinza onde a neblina mal recua ao meio-dia',
  'formada por três anéis de recife que forçam todo navio a passar por um único canal estreito',
  'cercada por baixios de sal e bancos de areia que mudam de forma a cada maré cheia',
  'erguida sobre raízes gigantes de mangue que abrigam palafitas e pontes pênseis',
  'dominada por um vulcão adormecido de encostas férteis e fontes termais sulfurosas',
  'espalhada por ilhotas planas ligadas por barcas a remo e correntes de ferro antigas',
  'coberta por pinheiros tortos e ruínas de faróis erguidos antes da era atual',
  'cortada por cânions ventosos que transformam qualquer aproximação em teste de navegação'
];
const BG_HIST = [
  'nasceu como entreposto de pescadores que se recusavam a pagar taxa a corsários locais',
  'prosperou séculos atrás com uma rota de comércio apagada dos mapas oficiais da Marinha',
  'foi palco de uma disputa antiga entre famílias mercantes que dividiu a vila em dois bairros rivais',
  'cresceu ao redor de um estaleiro abandonado cujo casco-mestre nunca saiu da água',
  'serviu de refúgio para navegadores feridos durante uma longa estação de tempestades',
  'ficou famosa por um pacto de silêncio assinado em ferro após um incêndio nas docas',
  'teve seu antigo porto engolido pela maré, restando a parte alta erguida sobre pedra viva',
  'sobreviveu a três cercos seguidos apenas negociando informação e suprimento básico'
];
const BG_AUTH = [
  'Posto pequeno da Marinha com ordens fechadas',
  'Conselho mercante local (corrupção moderada)',
  'Sem Marinha — lideranças de cais disputam cada amarra',
  'Clã discreto que cobra respeito antes de liberar o porto',
  'Guilda de ferreiros e estaleiros independentes',
  'Autoridade fraca disputada por caçadores e contrabandistas',
  'Anciãos isolacionistas que toleram estrangeiros por pouco tempo',
  'Governo portuário dividido entre legalidade e acordo clandestino'
];
const BG_CONFLICT = [
  'Disputa aberta pelo controle da única fonte de água doce do lado oeste.',
  'Falta súbita de madeira tratada elevou o preço de reparo nas docas.',
  'Patrulhas distantes passaram a exigir registro manual de todo navio recém-chegado.',
  'Um desaparecimento recente nas docas deixou os moradores desconfiados de forasteiros.',
  'Tensão silenciosa entre jovens locais querendo partir e famílias presas à pesca.',
  'Rumor de carga valiosa desviada atrai olhos de caçadores independentes.',
  'Taxa portuária subiu após duas noites de saque nos armazéns externos.',
  'Inverno úmido comprometeu estoques de sal e conservas secas.'
];
const BG_ECON = [
  'Peixe seco, sal marinho e cordame grosso',
  'Madeira de lei, pregos forjados e reparo de casco',
  'Ervas medicinais, chá amargo e conservas de viagem',
  'Tinta especial, papel selado e cartografia simples',
  'Minério bruto, lâminas comuns e ferraria pesada',
  'Tecidos impermeáveis, velas de reserva e alcatrão',
  'Temperos raros, óleo de lanterna e vidraria',
  'Grãos, água potável filtrada e suprimento naval'
];
/**
 * Traço de cada tradição na ilha (docs/lore/mapa-e-ilhas.md, seções 2 e 3).
 * systemId: sistema de poder (afinidade) de POWER_SYSTEMS_12 ligado à tradição.
 * weights: % de ilhas da tradição em cada região (as ilhas que sobram são Corsários).
 */
const ISLAND_TRADITIONS = Object.freeze([
  { culture: CULTURES[0], systemId: 'haki', weights: { 'East Blue': 70, 'West Blue': 40, 'North Blue': 35, 'South Blue': 40, 'Grand Line': 30, 'Ilha dos Homens-Peixe': 100, 'Novo Mundo': 25, 'Ilhas do Céu': 60, 'Portal do Inferno': 20, 'Inferno': 0 },
    flavor: 'Cais cheio e taverna de boatos; aqui só se respeita quem paga ou vence.', authority: 'Posto da Marinha ou conselho mercante', economy: 'Peixe, sal, cordame e reparo de casco', conflict: 'Taxa nova da Marinha e um bando pequeno cobrando proteção no cais.' },
  { culture: CULTURES[1], systemId: 'chakra', weights: { 'East Blue': 2, 'West Blue': 2, 'North Blue': 20, 'South Blue': 2, 'Grand Line': 6, 'Novo Mundo': 8 },
    flavor: 'Vila escondida na névoa; o forasteiro é vigiado desde o primeiro passo.', authority: 'Conselho de anciões do clã', economy: 'Pergaminhos, armas de arremesso e serviço de escolta', conflict: 'Um desertor com segredos do clã está solto no mar.' },
  { culture: CULTURES[2], systemId: 'energia_amaldicoada', weights: { 'East Blue': 2, 'West Blue': 12, 'North Blue': 2, 'South Blue': 2, 'Grand Line': 6, 'Novo Mundo': 7, 'Portal do Inferno': 20, 'Inferno': 40 },
    flavor: 'Barreiras nos becos e toque de recolher quando a maldição cresce.', authority: 'Escola de feiticeiros e sacerdotes', economy: 'Talismãs, relíquias e exorcismo pago', conflict: 'Uma maldição nasceu de uma tragédia recente no porto.' },
  { culture: CULTURES[3], systemId: 'mana', weights: { 'East Blue': 1, 'West Blue': 5, 'North Blue': 2, 'South Blue': 2, 'Grand Line': 10, 'Novo Mundo': 7 },
    flavor: 'Torres e castelo; o grimório decide quem é alguém nesta ilha.', authority: 'Nobreza maga e esquadrões de cavaleiros', economy: 'Livros, pedras de mana e serviço de cavaleiros', conflict: 'Plebeus sem magia são desprezados e falam em rebelião.' },
  { culture: CULTURES[4], systemId: 'reiatsu', weights: { 'East Blue': 2, 'West Blue': 2, 'North Blue': 12, 'South Blue': 2, 'Grand Line': 6, 'Novo Mundo': 7, 'Inferno': 30 },
    flavor: 'Mosteiro de espada ao lado de um cemitério de afogados.', authority: 'Capitão do dojô', economy: 'Lâminas, funerais e guarda de almas', conflict: 'Almas de afogados que não descansam rondam a praia.' },
  { culture: CULTURES[5], systemId: 'nen', weights: { 'East Blue': 3, 'West Blue': 14, 'North Blue': 3, 'South Blue': 3, 'Grand Line': 7, 'Novo Mundo': 7 },
    flavor: 'Porto neutro com arena, leilão e mural de recompensas.', authority: 'Guilda de caçadores', economy: 'Recompensas, leilões e venda de informação', conflict: 'Uma caçada valiosa está atraindo gente perigosa.' },
  { culture: CULTURES[6], systemId: 'respiracao', weights: { 'East Blue': 2, 'West Blue': 2, 'North Blue': 2, 'South Blue': 18, 'Grand Line': 6, 'Novo Mundo': 6, 'Portal do Inferno': 20 },
    flavor: 'Serra vulcânica, forjas e glicínias plantadas na entrada da vila.', authority: 'Mestre de caçadores e ferreiros', economy: 'Lâminas solares, carvão e ervas', conflict: 'Um demônio ataca à noite e ninguém o acha de dia.' },
  { culture: CULTURES[7], systemId: 'ki', weights: { 'East Blue': 8, 'West Blue': 2, 'North Blue': 2, 'South Blue': 2, 'Grand Line': 5, 'Novo Mundo': 6, 'Ilhas do Céu': 40 },
    flavor: 'Templo no alto e torneio anual no porto.', authority: 'Mestre do templo', economy: 'Treino, peregrinos e apostas do torneio', conflict: 'O torneio foi comprado por um nobre ou por um bando.' },
  { culture: CULTURES[8], systemId: 'ferro_negro', weights: { 'East Blue': 2, 'West Blue': 2, 'North Blue': 16, 'South Blue': 2, 'Grand Line': 5, 'Novo Mundo': 6, 'Portal do Inferno': 40, 'Inferno': 30 },
    flavor: 'Muralhas, campo de batalha e mercenários em todo canto.', authority: 'Senhor da guerra ou companhia mercenária', economy: 'Aço, mercenários e sucata de guerra', conflict: 'Um cerco antigo que ninguém lembra por que começou.' },
  { culture: CULTURES[9], systemId: 'alquimia', weights: { 'East Blue': 2, 'West Blue': 2, 'North Blue': 2, 'South Blue': 22, 'Grand Line': 6, 'Novo Mundo': 7 },
    flavor: 'Mina e oficina; círculos riscados no chão das casas.', authority: 'Quartel com alquimistas do governo', economy: 'Minério, próteses e reparos', conflict: 'O governo está recrutando alquimistas à força.' },
  { culture: CULTURES[10], systemId: 'fator_mutante', weights: { 'East Blue': 4, 'West Blue': 3, 'North Blue': 2, 'South Blue': 3, 'Grand Line': 8, 'Novo Mundo': 7 },
    flavor: 'Atol isolado ou bairro escondido; olhar desconfiado para qualquer farda.', authority: 'Refúgio comunitário', economy: 'Pesca, artesanato e contrabando de proteção', conflict: 'Caçadores de despertos chegaram ao porto.' },
  { culture: CULTURES[11], systemId: 'arsenal_vigilante', weights: { 'East Blue': 2, 'West Blue': 14, 'North Blue': 2, 'South Blue': 2, 'Grand Line': 5, 'Novo Mundo': 7 },
    flavor: 'Cidade de neblina, becos, mansões e cartéis.', authority: 'Polícia de porto comprada', economy: 'Contrabando, bancos e clubes', conflict: 'Guerra de cartéis e um vigilante que ninguém controla.' }
].map(t => Object.freeze(Object.assign({}, t, { weights: Object.freeze(t.weights) }))));

/** Tradição (registro de ISLAND_TRADITIONS) de um nome de cultura. */
function traditionOf(culture) {
  const c = normalizeCulture(culture);
  return ISLAND_TRADITIONS.find(t => t.culture === c) || ISLAND_TRADITIONS[0];
}

/**
 * Sorteio determinístico da tradição de uma ilha pelo peso da região.
 * @param {string} region chave de REGION_DIFFICULTY.regions
 * @param {number} seed inteiro estável (id da ilha, índice do bando)
 * @returns {string} nome da cultura
 */
function pickTraditionForRegion(region, seed) {
  const weights = ISLAND_TRADITIONS.map(t => Number(t.weights[region] || 0));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return CULTURES[0];
  // Mistura de inteiro (passo do mulberry32): espalha sementes vizinhas por toda a faixa de pesos.
  let h = ((Number(seed) || 0) + 0x6D2B79F5) | 0;
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  let roll = ((h ^ (h >>> 14)) >>> 0) % total;
  for (let k = 0; k < weights.length; k++) {
    if (roll < weights[k]) return ISLAND_TRADITIONS[k].culture;
    roll -= weights[k];
  }
  return CULTURES[0];
}

/**
 * Monta uma ilha do atlas. lm (opcional) é a ilha de marco (ATLAS_LANDMARKS) com os dados fixos
 * do local da campanha; sem lm, tudo nasce do gerador determinístico.
 * @param {object} q cota do mar (SEA_QUOTAS)
 * @param {number} i índice da ilha dentro do mar (0 = primeira)
 * @param {number} id id sequencial no atlas
 * @param {object|null} lm ilha de marco
 */
function buildAtlasIsland(q, i, id, lm) {
  const totalCombos = ISL_TYPES_LEX.length * ISL_ROOTS_LEX.length * ISL_EPITHETS_LEX.length;
  // Permutação coprima determinística: nomes únicos em todo o atlas, sem '#'.
  const code = ((id - 1) * 1741) % totalCombos;
  const t = ISL_TYPES_LEX[code % ISL_TYPES_LEX.length];
  const r = ISL_ROOTS_LEX[Math.floor(code / ISL_TYPES_LEX.length) % ISL_ROOTS_LEX.length];
  const epBase = ISL_EPITHETS_LEX[Math.floor(code / (ISL_TYPES_LEX.length * ISL_ROOTS_LEX.length)) % ISL_EPITHETS_LEX.length];
  const name = (lm && lm.name) || q.fixedName || `${t} ${r} ${getHarmonizedEpithet(epBase, ISL_FEM_TYPES.has(t))}`;
  const danger = lm ? lm.danger : q.danger[0] + (i % (q.danger[1] - q.danger[0] + 1));
  const islCode = `${q.prefix}-${String(i + 1).padStart(3, '0')}`;
  const isHellGate = REGION_DIFFICULTY.hellGateCodes.includes(islCode);
  // Ilhas do Céu só existem acima da Grand Line e do Novo Mundo (REGION_DIFFICULTY.skySeas).
  // A primeira ilha de cada mar (i = 0) é o QG da Marinha daquele mar: fica na superfície e é real,
  // nunca Secreta, Lendária ou do Céu (antes ela era as três coisas ao mesmo tempo, e a EB-001 é o início).
  const specialZone = isHellGate ? 'Portal do Inferno'
    : lm ? (lm.specialZone || 'Superfície')
    : q.specialZone ? q.specialZone
    : i === 0 ? 'Superfície'
    : (i % 67 === 0 && REGION_DIFFICULTY.skySeas.includes(q.sea)) ? 'Ilha do Céu'
    : (i % 89 === 0 ? 'Ilha Secreta'
    : (i % 131 === 0 ? 'Ilha Lendária' : 'Superfície'));
  const region = regionOfPlace({ code: islCode, sea: q.sea, specialZone });
  // Tradição da ilha pelo peso da região (docs/lore/mapa-e-ilhas.md, seção 2).
  const fixed = lm || (isHellGate ? HELL_GATE_FIXED : (q.fixed || null));
  const culture = fixed ? fixed.culture : pickTraditionForRegion(region, id * 7 + i);
  const trad = traditionOf(culture);
  const geo = BG_GEO[(i * 3 + id) % BG_GEO.length];
  const hist = BG_HIST[(i * 5 + id * 2) % BG_HIST.length];
  let islandType = 'neutra';
  if (lm) islandType = lm.islandType || 'neutra';
  else if (q.islandType) islandType = q.islandType;
  else if (i === 0 || (q.sea === 'Grand Line' && i % 97 === 0) || (q.sea === 'Novo Mundo' && i % 113 === 0)) islandType = 'qg_marinha';
  else if (culture !== CULTURES[0] && i % 15 === 0) islandType = 'qg_faccao';
  else if (i % 8 === 0) islandType = 'marinha';
  else if (i % 6 === 0) islandType = 'hostil';
  else if (i % 9 === 0) islandType = 'aliada';
  else if (i % 7 === 0) islandType = 'sem_lei';

  const authority = fixed ? fixed.authority : islandType === 'qg_marinha' ? 'Quartel-General da Marinha (alta patente e defesa pesada)'
    : islandType === 'marinha' ? 'Base oficial da Marinha e patrulha constante'
    : islandType === 'qg_faccao' ? `Quartel-General da tradição ${culture}: ${trad.authority.toLowerCase()}`
    : islandType === 'aliada' ? 'Liderança local aberta a acordo e abrigo discreto'
    : islandType === 'hostil' ? 'Governo ou bando hostil a piratas forasteiros'
    : islandType === 'sem_lei' ? 'Sem Marinha — disputas corruptas de porto e cais'
    : (i % 2 === 0 ? trad.authority : BG_AUTH[(i * 7 + id * 3) % BG_AUTH.length]);
  // Metade das ilhas vive o conflito e a economia típicos da tradição; a outra metade, os comuns do mar.
  const currentConflict = fixed ? fixed.conflict : (i % 2 === 1) ? trad.conflict : BG_CONFLICT[(i * 11 + id) % BG_CONFLICT.length];
  const economy = fixed ? fixed.economy : (i % 3 !== 2) ? trad.economy : BG_ECON[(i * 13 + id * 2) % BG_ECON.length];
  const cultFlavor = `Tradição ${culture}: ${trad.flavor}`;
  const background = lm
    ? `${name} (${q.sea}): ${lm.background} ${cultFlavor}`
    : isHellGate
    ? `${name} (Grand Line) é a única ilha-portal conhecida para o Inferno (Fenda Profunda). ${cultFlavor} Atravessar sem preparo significa morte quase certa.`
    : q.sea === 'Ilha dos Homens-Peixe'
      ? `${name} fica a dez mil metros abaixo do mar, sob a Red Line, protegida por uma bolha de ar. É a passagem submarina entre a Grand Line e o Novo Mundo; navios descem revestidos de resina e só chegam com correntes favoráveis.`
      : q.sea === 'Inferno'
        ? `${name} é o mundo abaixo da Fenda Rubra, alcançado apenas pela ilha-portal GL-013. Calor que racha casco, ecos de ameaças antigas e nenhuma lei conhecida; quem desce sem preparo não volta.`
        : `${name} (${q.sea}) é ${geo}. Historicamente, ${hist}. ${cultFlavor}`;
  // Só Ilhas Secretas e Lendárias são rumor; ilha de tradição é real (mapa-e-ilhas.md, seção 3).
  const rumorOnly = specialZone === 'Ilha Secreta' || specialZone === 'Ilha Lendária';
  const rumorHook = rumorOnly
    ? `Rumor em circulação (${q.sea}): viajantes dizem que ${name} existe fora das cartas da Marinha, mas ninguém confirmou de perto.`
    : `Conversa de cais em ${name} (${q.sea}): ${currentConflict}`;
  // O rank da ilha nasce do perigo, sobe 1 (Secreta) ou 2 (Lendária) e fica preso à faixa da região.
  const zoneBonus = REGION_DIFFICULTY.ceilingBonusByZone[specialZone] || 0;
  const rawTier = RANK_TIERS[Math.min(RANK_TIERS.length - 1, RANK_TIERS.indexOf(getTierByDanger(danger)) + zoneBonus)];
  const island = {
    id,
    code: islCode,
    name,
    sea: q.sea,
    culture,
    danger,
    tier: clampRankToRegion(rawTier, { code: islCode, sea: q.sea, specialZone }),
    region,
    specialZone,
    tradition: trad.systemId,
    rumorOnly,
    islandType,
    stance: islandType === 'aliada' ? 'aliada' : islandType === 'hostil' ? 'hostil' : islandType === 'qg_marinha' || islandType === 'marinha' ? 'vigilante' : ISL_STANCE[(i * 3 + id) % ISL_STANCE.length],
    authority,
    economy,
    currentConflict,
    background,
    rumorHook
  };
  if (lm) island.locId = lm.locId;
  return island;
}

function generateIslandsCatalog() {
  const list = [];
  let id = 1;
  for (const q of SEA_QUOTAS) {
    for (let i = 0; i < q.count; i++) {
      list.push(buildAtlasIsland(q, i, id, null));
      id++;
    }
  }
  // Ilhas de marco: as já geradas recebem nome e locId; as novas entram no fim da cota do seu mar.
  const nextIndex = {};
  ATLAS_LANDMARKS.forEach(lm => {
    if (lm.code) {
      const hit = list.find(isl => isl.code === lm.code);
      if (hit) {
        hit.locId = lm.locId;
        if (lm.name && lm.name !== hit.name) {
          hit.background = hit.background.split(hit.name).join(lm.name);
          hit.rumorHook = hit.rumorHook.split(hit.name).join(lm.name);
          hit.name = lm.name;
        }
      }
      return;
    }
    const q = SEA_QUOTAS.find(x => x.sea === lm.sea);
    if (!q) return;
    const i = nextIndex[q.sea] === undefined ? q.count : nextIndex[q.sea];
    nextIndex[q.sea] = i + 1;
    list.push(buildAtlasIsland(q, i, id, lm));
    id++;
  });
  return list;
}

const CR_PRE = ['Piratas', 'Corsários', 'Bando', 'Frota', 'Lâminas', 'Selo', 'Grimório', 'Irmandade', 'Matilha', 'Veleiros'];
const CR_MID = ['da Cinza', 'de Ferro', 'do Vento', 'da Maré', 'Sombrios', 'Rubros', 'de Prata', 'do Eco', 'da Névoa', 'do Corvo', 'de Sal', 'da Lua', 'do Sino', 'do Eclipse', 'do Norte', 'da Fenda'];
const CAP_NAMES = ['Dario', 'Mirella', 'Kenji', 'Vane', 'Sora', 'Brutus', 'Talia', 'Renzo', 'Nora', 'Kael', 'Hector', 'Zara', 'Orlan', 'Livia', 'Dante', 'Yuri', 'Ayla', 'Gideon', 'Haru', 'Vespera'];
const HIST_ACTIONS = [
  'invadiu um depósito portuário para conseguir madeira de reparo.',
  'perdeu o imediato após emboscada de caçadores independentes.',
  'recrutou um navegador fugitivo que conhecia correntes cegas.',
  'escapou de uma patrulha da Marinha sob neblina pesada.',
  'quebrou uma dívida de taverna e deixou o porto com cartaz mais alto.',
  'resgatou náufragos que depois viraram vigias leais.',
  'enfrentou bando rival pelo controle de uma rota de sal.',
  'trocou o capitão após motim silencioso no convés.'
];
const CREW_BG_ORIGINS = [
  'Formada por antigos pescadores cansados de pagar taxas injustas.',
  'Nasceu após sobreviventes de um naufrágio jurarem navegar juntos.',
  'Criada por renegados que abandonaram uma base local sem olhar para trás.',
  'Uniu duelistas e artesãos atrás de fama real fora dos Blues.',
  'Surgiu de um acordo clandestino entre contrabandistas de porto.',
  'Começou como escolta mercante e virou bando pirata após traição de contratante.'
];

function generateOtherCrewsCatalog() {
  const list = [];
  const seas = ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'];
  for (let i = 1; i <= 600; i++) {
    const sea = seas[(i * 7) % seas.length];
    const culture = pickTraditionForRegion(sea, i * 13 + 5);
    const name = `${CR_PRE[(i * 3) % CR_PRE.length]} ${CR_MID[(i * 5) % CR_MID.length]} #${i}`;
    const captain = `${CAP_NAMES[(i * 7) % CAP_NAMES.length]} ${CAP_NAMES[(i * 11 + 3) % CAP_NAMES.length].slice(0, 4)}.`;
    const power = sea === 'Novo Mundo' ? 68 + (i % 28) : sea === 'Grand Line' ? 48 + (i % 34) : 18 + (i % 42);
    // O rank do bando fica na faixa do mar onde ele atua (REGION_DIFFICULTY).
    const tier = clampRankToRegion(power >= 92 ? 'SSS' : power >= 84 ? 'SS' : power >= 74 ? 'S' : power >= 60 ? 'A' : power >= 48 ? 'B' : power >= 34 ? 'C' : power >= 24 ? 'D' : 'E', sea);
    const members = 3 + (i % 12);
    const bounty = power * 2500000;
    const background = `${name} atua no ${sea} (${culture}). ${CREW_BG_ORIGINS[i % CREW_BG_ORIGINS.length]} Liderada por ${captain}.`;
    const m1 = CAP_NAMES[(i * 5 + 1) % CAP_NAMES.length];
    const m2 = CAP_NAMES[(i * 9 + 2) % CAP_NAMES.length];
    const memberHistory = [
      { day: 1, who: m1, event: 'Entrada', detail: `${m1} entrou na tripulação e ${HIST_ACTIONS[i % HIST_ACTIONS.length]}` },
      { day: 1, who: m2, event: i % 3 === 0 ? 'Saída' : 'Feito', detail: `${m2} ${i % 3 === 0 ? 'deixou o bando após divergência de rumo.' : HIST_ACTIONS[(i + 3) % HIST_ACTIONS.length]}` }
    ];
    list.push({
      id: `cr-${String(i).padStart(3, '0')}`,
      code: `TR-${String(i).padStart(3, '0')}`,
      name,
      origin: i % 10 === 0 ? 'Mista / Inspirada' : 'Original',
      captain,
      sea,
      culture,
      tier,
      power,
      members,
      bounty,
      clock: i % 5,
      maxClock: 5,
      status: `Ativa no ${sea} · Poder ${power} (${tier}).`,
      background,
      memberHistory
    });
  }
  return list;
}

const LIVING_CREWS_600 = generateOtherCrewsCatalog();
const IMPROVEMENTS_50_CATALOG = [
  // 1-10: Narrador, Continuidade & Memória
  { id: 1, group: 'Memória & Narrador', title: 'Resumo automático por arco fechado', detail: 'Ao encerrar um arco, arquiva um resumo imutável no livro histórico.' },
  { id: 2, group: 'Memória & Narrador', title: 'Detector de contradição', detail: 'Verifica mortes, nomes, idades e promessas incompatíveis antes de publicar cena.' },
  { id: 3, group: 'Memória & Narrador', title: 'Linha do tempo dupla', detail: 'Controla hora da cena atual separada do Dia Mundial global.' },
  { id: 4, group: 'Memória & Narrador', title: 'Registro de promessas e juramentos', detail: 'Gera gatilho de consequência se uma promessa feita for quebrada.' },
  { id: 5, group: 'Memória & Narrador', title: 'Diário separado do Jornal', detail: 'Diário guarda só decisões do bando; Jornal guarda o mundo externo.' },
  { id: 6, group: 'Memória & Narrador', title: 'Ganchos abertos por urgência', detail: 'Ordena mistérios e pistas para nenhum fio morrer esquecido.' },
  { id: 7, group: 'Memória & Narrador', title: 'Comparador de versão de boato', detail: 'Mostra a diferença entre fato real e versão distorcida nas tavernas.' },
  { id: 8, group: 'Memória & Narrador', title: 'Ponte de memória entre temporadas', detail: 'Preserva fios antigos na passagem de Blues para Grand Line e Novo Mundo.' },
  { id: 9, group: 'Memória & Narrador', title: 'Histórico de falas marcantes', detail: 'Guarda trechos-chave de cada personagem para manter voz e personalidade.' },
  { id: 10, group: 'Memória & Narrador', title: 'Modo auditoria por cena', detail: 'Lista exatamente quais registros foram lidos e alterados em cada turno.' },
  // 11-20: Tripulação, Convivência & Drama
  { id: 11, group: 'Tripulação & Drama', title: 'Rivalidade interna saudável', detail: 'Registra atritos construtivos de método, treino e liderança entre membros.' },
  { id: 12, group: 'Tripulação & Drama', title: 'Luto e trauma pós-batalha', detail: 'Perdas reais pesam na postura da tripulação por várias cenas.' },
  { id: 13, group: 'Tripulação & Drama', title: 'Sonho individual com marcos', detail: 'Cada tripulante evolui devagar no próprio objetivo ao longo dos arcos.' },
  { id: 14, group: 'Tripulação & Drama', title: 'Recusa motivada de ordem', detail: 'Tripulante pode recusar ordem que fira seu código ou limite físico.' },
  { id: 15, group: 'Tripulação & Drama', title: 'Pedido de saída temporária/definitiva', detail: 'Se o bando trair seu propósito, membros podem pedir para sair.' },
  { id: 16, group: 'Tripulação & Drama', title: 'Aniversários e rituais de bordo', detail: 'Jantares, datas pessoais e despedidas reforçam vínculos reais.' },
  { id: 17, group: 'Tripulação & Drama', title: 'Confiança em segredo', detail: 'Segredos pessoais só são revelados quando o vínculo é alto.' },
  { id: 18, group: 'Tripulação & Drama', title: 'Romance em estágios lentos', detail: 'Evolui devagar respeitando limites e idade oficial.' },
  { id: 19, group: 'Tripulação & Drama', title: 'Mentoria interna', detail: 'Veterano orienta novato sem entregar poder instantâneo.' },
  { id: 20, group: 'Tripulação & Drama', title: 'Rotação automática de foco', detail: 'Garante que nenhum membro da tripulação fique esquecido por muitas cenas.' },
  // 21-30: Mundo Vivo, Política & Economia
  { id: 21, group: 'Mundo & Economia', title: 'Impostos e tarifas por ilha', detail: 'Taxas portuárias variam conforme quem controla a ilha atual.' },
  { id: 22, group: 'Mundo & Economia', title: 'Fome, peste e crise local', detail: 'Crises locais alteram postura da população, preço e remédios.' },
  { id: 23, group: 'Mundo & Economia', title: 'Desastres naturais raros', detail: 'Tsunami, erupção, ciclone e maré anômala afetam rotas inteiras.' },
  { id: 24, group: 'Mundo & Economia', title: 'Sucessão de liderança em facções', detail: 'Quando um chefe cai, nasce disputa interna orgânica.' },
  { id: 25, group: 'Mundo & Economia', title: 'Jornal manipulado / propaganda', detail: 'Governo Mundial pode encobrir derrotas ou distorcer manchetes.' },
  { id: 26, group: 'Mundo & Economia', title: 'Caçadores nomeados especialistas', detail: 'Rastreamento, veneno, armadilha e cerco naval.' },
  { id: 27, group: 'Mundo & Economia', title: 'Dívida com juros e cobradores', detail: 'Dívidas antigas crescem e cobradores buscam o bando em portos neutros.' },
  { id: 28, group: 'Mundo & Economia', title: 'Empréstimos e seguro clandestino', detail: 'Disponíveis em ilhas mercantes grandes com risco de cobrança.' },
  { id: 29, group: 'Mundo & Economia', title: 'Festivais, torneios e feiras', detail: 'Eventos sazonais geram encontros raros e boatos quentes.' },
  { id: 30, group: 'Mundo & Economia', title: 'Refugiados e migrações', detail: 'Guerras de território geram ondas migratórias entre ilhas vizinhas.' },
  // 31-40: Combate, Navio & Exploração
  { id: 31, group: 'Combate & Navio', title: 'Terreno interativo de combate', detail: 'Altura, chuva, escuridão e convés molhado alteram vantagem.' },
  { id: 32, group: 'Combate & Navio', title: 'Moral de inimigos e rendição', detail: 'Nem todo inimigo luta até a morte; alguns fogem ou entregam pista.' },
  { id: 33, group: 'Combate & Navio', title: 'Munição especial e escassez', detail: 'Balas incendiárias, redes, arpões e dardos de contenção.' },
  { id: 34, group: 'Combate & Navio', title: 'Combate subaquático e afogamento', detail: 'Letal para usuários de Akuma no Mi sem resgate.' },
  { id: 35, group: 'Combate & Navio', title: 'Reparo improvisado × doca seca', detail: 'Conserto no mar aguenta pouco; doca seca exige tempo e berries.' },
  { id: 36, group: 'Combate & Navio', title: 'Incêndio, alagamento e perda de carga', detail: 'Riscos reais durante abordagens e duelos navais.' },
  { id: 37, group: 'Combate & Navio', title: 'Mapeamento incompleto', detail: 'Ilhas secretas pedem múltiplos fragmentos de pista para surgir.' },
  { id: 38, group: 'Combate & Navio', title: 'Pesca rara e fauna marinha', detail: 'Reis dos Mares e recursos raros de comida.' },
  { id: 39, group: 'Combate & Navio', title: 'Acampamento e vigília noturna', detail: 'Descanso em ilha hostil traz risco real de emboscada.' },
  { id: 40, group: 'Combate & Navio', title: 'Custo de fuga detalhado', detail: 'Fugir pode obrigar a largar carga, pista ou equipamento.' },
  // 41-50: Interface, Voz & Qualidade de Vida
  { id: 41, group: 'Interface & Backups', title: 'Modo celular compacto', detail: 'Layout responsivo com abas deslizáveis e leitura confortável.' },
  { id: 42, group: 'Interface & Backups', title: 'Filtro cruzado global', detail: 'Combina mar, cultura, tipo de ilha e rank E–SSS.' },
  { id: 43, group: 'Interface & Backups', title: 'Rever cena anterior', detail: 'Histórico navegável de cenas passadas direto na aba Jogar.' },
  { id: 44, group: 'Interface & Backups', title: 'Destaque visual de mudança', detail: 'Sinaliza no topo o que mudou em cada nova cena.' },
  { id: 45, group: 'Interface & Backups', title: 'Player de voz com fila inteligente', detail: 'Reproduz trecho a trecho com controle de velocidade e pausa.' },
  { id: 46, group: 'Interface & Backups', title: 'Controle de emoção por fala', detail: 'Cada fala carrega emoção própria e perfil único de voz.' },
  { id: 47, group: 'Interface & Backups', title: 'Backup em 3 slots', detail: 'Salve e restaure até 3 pontos separados além do JSON externo.' },
  { id: 48, group: 'Interface & Backups', title: 'Indicador de integridade ao vivo', detail: 'Botão no cabeçalho mostra erros e avisos das travas.' },
  { id: 49, group: 'Interface & Backups', title: 'Exportação do diário em Markdown', detail: 'Baixe sua história inteira como arquivo .md de livro.' },
  { id: 50, group: 'Interface & Backups', title: 'Painel de estatísticas da campanha', detail: 'Dias, cenas, ilhas visitadas, tripulação, aliados, inimigos e cartaz.' }
];
const RPG_100_CATALOG = [
  // Baldur's Gate 3 (1-10)
  { id: 1, src: "Baldur's Gate 3", title: 'Aprovação individual visível por evento', detail: 'Cada decisão mexe na relação de cada tripulante por motivo real.' },
  { id: 2, src: "Baldur's Gate 3", title: 'Interrupções de diálogo', detail: 'Tripulante corta a conversa se o tema tocar no passado ou limite dele.' },
  { id: 3, src: "Baldur's Gate 3", title: 'Convés noturno de descanso', detail: 'Cenas opcionais de conversa após grandes arcos ou vitórias duras.' },
  { id: 4, src: "Baldur's Gate 3", title: 'Caminhos alternativos de resolução', detail: 'Fala, furtividade, suborno, força ou engenharia naval.' },
  { id: 5, src: "Baldur's Gate 3", title: 'Reações por origem/cultura', detail: 'Tripulante shinobi lê um selo diferente de um pirata comum.' },
  { id: 6, src: "Baldur's Gate 3", title: 'Consequência de deixar fora da cena', detail: 'Deixar um companheiro fora de momento importante altera o vínculo.' },
  { id: 7, src: "Baldur's Gate 3", title: 'Recrutamento condicional', detail: 'Exige confiança, prova ou favor antes de embarcar.' },
  { id: 8, src: "Baldur's Gate 3", title: 'Saída definitiva por ruptura moral', detail: 'Traições repetidas levam membro a abandonar o bando.' },
  { id: 9, src: "Baldur's Gate 3", title: 'Combos táticos de dupla', detail: 'Vento + disparo, escudo + medicina, sem poder grátis.' },
  { id: 10, src: "Baldur's Gate 3", title: 'Momentos que mudaram o grupo', detail: 'Marco histórico registrado no perfil da tripulação.' },
  // Cyberpunk 2077 (11-20)
  { id: 11, src: 'Cyberpunk 2077', title: 'Fixers por região', detail: 'Intermediários locais com serviços discretos e reputação própria.' },
  { id: 12, src: 'Cyberpunk 2077', title: 'Credibilidade de rua (Street Cred)', detail: 'Separada da recompensa oficial da Marinha.' },
  { id: 13, src: 'Cyberpunk 2077', title: 'Próteses e mecânica rara', detail: 'Custo de manutenção, peso e risco real de falha.' },
  { id: 14, src: 'Cyberpunk 2077', title: 'Ligações Den Den Mushi de risco', detail: 'Chamadas antes e depois de contratos críticos.' },
  { id: 15, src: 'Cyberpunk 2077', title: 'Contrato que dá errado', detail: 'Armadilha, alvo inocente ou pagamento falso.' },
  { id: 16, src: 'Cyberpunk 2077', title: 'Rastros documentais', detail: 'Recibos, cartas e ordens escritas que ligam suspeitos.' },
  { id: 17, src: 'Cyberpunk 2077', title: 'Esconderijos seguros por ilha', detail: 'Guarda carga, berries ou prova fora do navio.' },
  { id: 18, src: 'Cyberpunk 2077', title: 'Dossiês de facção', detail: 'Atualizados conforme descobre quem manda de verdade.' },
  { id: 19, src: 'Cyberpunk 2077', title: 'Acesso restrito por disfarce', detail: 'Traje da Marinha, estivador ou mercador.' },
  { id: 20, src: 'Cyberpunk 2077', title: 'Fama perversa vs. respeitada', detail: 'Temido por crueldade ou respeitado por palavra.' },
  // Dragon Age (21-30)
  { id: 21, src: 'Dragon Age', title: 'Ecos no epílogo de arco', detail: 'Mostra quem prosperou e quem caiu após suas escolhas.' },
  { id: 22, src: 'Dragon Age', title: 'Mesa de Guerra / Estratégia', detail: 'Visão geral de ameaças e rotas antes de zarpar.' },
  { id: 23, src: 'Dragon Age', title: 'Rivalidade filosófica', detail: 'Companheiro discorda com respeito e segue leal se convencido.' },
  { id: 24, src: 'Dragon Age', title: 'Crise de sucessão em ilhas', detail: 'Derrubar um governante abre disputa interna.' },
  { id: 25, src: 'Dragon Age', title: 'Ordens culturais/religiosas', detail: 'Reagem a maldições, grimórios e Akuma no Mi.' },
  { id: 26, src: 'Dragon Age', title: 'Aprovação de grupo vs. indivíduo', detail: 'Agradar uma facção pode irritar outra.' },
  { id: 27, src: 'Dragon Age', title: 'Diálogo de crise moral', detail: 'Escolhas difíceis onde nenhuma opção é perfeita.' },
  { id: 28, src: 'Dragon Age', title: 'Registro de traições', detail: 'Guarda traições perdoadas ou nunca esquecidas.' },
  { id: 29, src: 'Dragon Age', title: 'Cartas atrasadas de aliados', detail: 'Antigos contatos escrevem contando como o mundo mudou.' },
  { id: 30, src: 'Dragon Age', title: 'Legado entre arcos', detail: 'Decisões antigas reaparecem no Novo Mundo.' },
  // Witcher 3 (31-40)
  { id: 31, src: 'Witcher 3', title: 'Rastros físicos de cena', detail: 'Pegadas, cinza, sal, metal e tinta de posto de canal.' },
  { id: 32, src: 'Witcher 3', title: 'Diário de missões em camadas', detail: 'Principal, Arco, Secundária, Contrato e Mistério.' },
  { id: 33, src: 'Witcher 3', title: 'Contratos de caça a feras', detail: 'Preparo prévio e fraqueza específica.' },
  { id: 34, src: 'Witcher 3', title: 'Bestiário vivo', detail: 'Registra apenas o que o bando já viu ou confirmou.' },
  { id: 35, src: 'Witcher 3', title: 'Consequência tardia menor', detail: 'Poupar alguém hoje gera ajuda ou vingança semanas depois.' },
  { id: 36, src: 'Witcher 3', title: 'Preparo tático pré-combate', detail: 'Óleo, remédio, cobertura e posição do navio.' },
  { id: 37, src: 'Witcher 3', title: 'Recompensa negociada', detail: 'Pedir berries, favor ou salvo-conduto.' },
  { id: 38, src: 'Witcher 3', title: 'Pistas falsas por pressa', detail: 'Investigar correndo pode levar a beco sem saída.' },
  { id: 39, src: 'Witcher 3', title: 'NPCs com agenda própria', detail: 'Não ficam congelados no mesmo cais esperando o jogador.' },
  { id: 40, src: 'Witcher 3', title: 'Glossário vivo do mundo', detail: 'Selo, grimório, Kairouseki, Log Pose e posto de canal.' },
  // Red Dead Redemption 2 (41-50)
  { id: 41, src: 'Red Dead 2', title: 'Honra silenciosa', detail: 'Muda olhares, preços e abordagem de estranhos.' },
  { id: 42, src: 'Red Dead 2', title: 'Estado do navio e roupa', detail: 'Afeta disfarce e reação em portos rigorosos.' },
  { id: 43, src: 'Red Dead 2', title: 'Encontros aleatórios de cais', detail: 'Cenas vivas fora da missão principal.' },
  { id: 44, src: 'Red Dead 2', title: 'Manutenção de armas', detail: 'Ferrugem pela maresia e desgaste de fio.' },
  { id: 45, src: 'Red Dead 2', title: 'Clima afetando moral e comida', detail: 'Frio, chuva contínua e calor seco.' },
  { id: 46, src: 'Red Dead 2', title: 'Rotina diária do convés', detail: 'Café, vigília, manutenção e descanso.' },
  { id: 47, src: 'Red Dead 2', title: 'Mascote de bordo', detail: 'Interação leve e humor natural na tripulação.' },
  { id: 48, src: 'Red Dead 2', title: 'Economia de pesca e caça', detail: 'Preço varia conforme porto e crise.' },
  { id: 49, src: 'Red Dead 2', title: 'Enterro e despedida real', detail: 'Morte pesa de verdade na narrativa.' },
  { id: 50, src: 'Red Dead 2', title: 'Redenção lenta', detail: 'Reputação manchada não limpa em uma cena.' },
  // Disco Elysium (51-60)
  { id: 51, src: 'Disco Elysium', title: 'Vozes internas do capitão', detail: 'Instinto, prudência e orgulho em momentos tensos.' },
  { id: 52, src: 'Disco Elysium', title: 'Leitura de intenção narrativa', detail: 'Sem dados; usa histórico e contexto.' },
  { id: 53, src: 'Disco Elysium', title: 'Falhas interessantes', detail: 'Errar abre cena nova em vez de travar o jogo.' },
  { id: 54, src: 'Disco Elysium', title: 'Traços de personalidade', detail: 'Adquiridos pelas escolhas repetidas.' },
  { id: 55, src: 'Disco Elysium', title: 'Dúvidas e arrependimentos', detail: 'Anotados no diário íntimo do capitão.' },
  { id: 56, src: 'Disco Elysium', title: 'Mentira com custo de memória', detail: 'Exige sustentar a versão inventada depois.' },
  { id: 57, src: 'Disco Elysium', title: 'Silêncio como resposta', detail: 'Opção válida em negociações tensas.' },
  { id: 58, src: 'Disco Elysium', title: 'Humor orgânico', detail: 'Nasce do atrito entre personalidades.' },
  { id: 59, src: 'Disco Elysium', title: 'Retórica baseada em provas', detail: 'Usa itens e registros reais do Ledger.' },
  { id: 60, src: 'Disco Elysium', title: 'Conflito dever × desejo', detail: 'Tensão constante no comando.' },
  // Fallout (61-70)
  { id: 61, src: 'Fallout', title: 'Reputação Fama × Infâmia', detail: 'Dois eixos independentes ao mesmo tempo.' },
  { id: 62, src: 'Fallout', title: 'Contaminação / maldição residual', detail: 'Risco real em áreas proibidas.' },
  { id: 63, src: 'Fallout', title: 'Racionamento de água e comida', detail: 'Afeta moral e resistência em viagens longas.' },
  { id: 64, src: 'Fallout', title: 'Sucata e reaproveitamento', detail: 'Restos de navio viram conserto improvisado.' },
  { id: 65, src: 'Fallout', title: 'Abrigos costeiros clandestinos', detail: 'Pontos de apoio em ilhas hostis.' },
  { id: 66, src: 'Fallout', title: 'Perda de membro em risco', detail: 'Capturado, ferido ou desaparecido.' },
  { id: 67, src: 'Fallout', title: 'Limite ideológico de aliado', detail: 'Reage se negociar com facção odiada.' },
  { id: 68, src: 'Fallout', title: 'Propaganda alterando preço', detail: 'Cartazes e boatos mexem na segurança da rota.' },
  { id: 69, src: 'Fallout', title: 'Mira por parte do corpo', detail: 'Braço, perna, arma ou timão sem dados.' },
  { id: 70, src: 'Fallout', title: 'Finais abertos por facção', detail: 'Como cada ilha ficou depois da partida.' },
  // Mount & Blade (71-80)
  { id: 71, src: 'Mount & Blade', title: 'Arbitragem entre mares', detail: 'Comprar barato e vender onde há escassez.' },
  { id: 72, src: 'Mount & Blade', title: 'Comboios mercantes reais', detail: 'Escolta ou saque alteram economia.' },
  { id: 73, src: 'Mount & Blade', title: 'Cercos e bloqueio de porto', detail: 'Duração real em dias mundiais.' },
  { id: 74, src: 'Mount & Blade', title: 'Partilha de saque e moral', detail: 'Falta de partilha gera deserção.' },
  { id: 75, src: 'Mount & Blade', title: 'Treino de reserva', detail: 'Custo diário de comida e berries.' },
  { id: 76, src: 'Mount & Blade', title: 'Peso de carga na fuga', detail: 'Porão cheio deixa o navio mais lento.' },
  { id: 77, src: 'Mount & Blade', title: 'Diplomacia entre bandos', detail: 'Trégua, tributo, troca de prisioneiro.' },
  { id: 78, src: 'Mount & Blade', title: 'Batalha fora de tela', detail: 'Facções se enfrentam e mudam o mapa.' },
  { id: 79, src: 'Mount & Blade', title: 'Posto avançado / base secreta', detail: 'Construído em ilha neutra ou escondida.' },
  { id: 80, src: 'Mount & Blade', title: 'Proteção / vassalagem de ilha', detail: 'Proteger porto em troca de abrigo e comida.' },
  // Elden Ring / Souls (81-90)
  { id: 81, src: 'Elden Ring', title: 'Lore fragmentado em itens', detail: 'Cartas, moedas, lâminas e diários.' },
  { id: 82, src: 'Elden Ring', title: 'Ameaça acima do seu nível', detail: 'Nem todo encontro é vencível; recuar salva.' },
  { id: 83, src: 'Elden Ring', title: 'Zonas proibidas de alto risco', detail: 'Aviso claro antes de entrar no perigo.' },
  { id: 84, src: 'Elden Ring', title: 'Chefes regionais únicos', detail: 'Estilo, fraqueza e contra-medida própria.' },
  { id: 85, src: 'Elden Ring', title: 'Atalhos e rotas ocultas', detail: 'Descobertos explorando de verdade.' },
  { id: 86, src: 'Elden Ring', title: 'Custo de derrota persistente', detail: 'Perde carga, fama ou aliado — sem reset fácil.' },
  { id: 87, src: 'Elden Ring', title: 'Ilhas-refúgio raras', detail: 'Descanso pago e seguro em meio ao caos.' },
  { id: 88, src: 'Elden Ring', title: 'Relíquias com efeito colateral', detail: 'Poder alto sempre cobra preço real.' },
  { id: 89, src: 'Elden Ring', title: 'Sem mapa mágico para segredos', detail: 'Ilha secreta exige pista concreta.' },
  { id: 90, src: 'Elden Ring', title: 'Escala real de mundo', detail: 'No começo você é pequeno diante das lendas.' },
  // Mass Effect & Gestão (91-100)
  { id: 91, src: 'Mass Effect', title: 'Briefing pré-incursão', detail: 'Plano, entrada, extração e risco explícito.' },
  { id: 92, src: 'Mass Effect', title: 'Missões de lealdade individual', detail: 'Aprofundam passado e confiança de cada membro.' },
  { id: 93, src: 'Mass Effect', title: 'Caixa de mensagens / cartas', detail: 'Acúmulo de contatos por porto visitado.' },
  { id: 94, src: 'Mass Effect', title: 'Relógio de crise global em atos', detail: 'East Blue → Grand Line → Novo Mundo.' },
  { id: 95, src: 'Mass Effect', title: 'Ameaça dinâmica E–SSS', detail: 'Classificação automática para cada encontro.' },
  { id: 96, src: 'Mass Effect', title: 'Painel de dívidas e contratos', detail: 'Vencimento real e cobrança.' },
  { id: 97, src: 'Mass Effect', title: 'Histórico visual de cartazes', detail: 'Cada aumento ligado ao motivo exato.' },
  { id: 98, src: 'Mass Effect', title: 'Arquivo de perdidos e mortos', detail: 'Nunca apagados da história.' },
  { id: 99, src: 'Mass Effect', title: 'Modo Sem Spoilers', detail: 'Oculta detalhes de ilhas e facções não vistas.' },
  { id: 100, src: 'Mass Effect', title: 'Exportação de Enciclopédia', detail: 'Gera livro .md com Códex, tripulação e mundo.' }
];
let rpgFilter = { src: 'Todos', q: '' };
let impFilter = { group: 'Todos', q: '' };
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
    _UVP_PERSISTENCE_BOOT.needsIdbRecovery = false;
    _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
    _UVP_PERSISTENCE_BOOT.completed = true;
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
function saveState(opts) {
  const options = opts || {};
  let localOk = false;
  try {
    if (state && state.meta) state.meta.lastSavedAt = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (state) state.schemaVersion = CURRENT_SCHEMA_VERSION;
    let serialized = JSON.stringify(state);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, serialized);
        localOk = true;
      }
    } catch (lsErr) {
      // Tentativa de compactação de arquivo frio em caso de cota excedida
      if (state && Array.isArray(state.sceneArchive) && state.sceneArchive.length > 50 && typeof archiveColdScenes === 'function') {
        try {
          archiveColdScenes(50);
          serialized = JSON.stringify(state);
          localStorage.setItem(STORAGE_KEY, serialized);
          localOk = true;
        } catch (retryErr) {
          _UVP_PERSISTENCE_BOOT.lastError = String((retryErr && retryErr.message) || retryErr);
          if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:saveState:quota-retry', retryErr);
        }
      } else {
        _UVP_PERSISTENCE_BOOT.lastError = String((lsErr && lsErr.message) || lsErr);
        if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:saveState:localStorage', lsErr);
      }
    }
    const hasProgress = _uvpHasMeaningfulProgress(state);
    if (hasProgress && _UVP_PERSISTENCE_BOOT.idbRecoveryPending) {
      _UVP_PERSISTENCE_BOOT.idbRecoveryPending = false;
    }
    const skipIdb = _UVP_PERSISTENCE_BOOT.idbRecoveryPending && !hasProgress && !options.forceIdb;
    if (!skipIdb && typeof proDbSave === 'function') {
      _uvpTrackIdb(proDbSave(STORAGE_KEY, state));
      if (hasProgress) {
        _uvpTrackIdb(proDbSave(UVP_SAVE_KEYS.lastGood, state));
      }
    }
    if (typeof updateLastSavedBadge === 'function') updateLastSavedBadge();
    return localOk;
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
  box.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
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

  return Object.freeze({ install, getDay, setDay, getMinute, setMinute, formatMinute, parseHour, START_MINUTE });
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
          const sea = (target.meta && target.meta.startingSea) || 'East Blue';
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
    locationAccessor(target.meta, 'startingSea', target, isl => (isl ? isl.sea : 'East Blue'), () => {});
    // meta.sea é o nome do mar (antes a cena gravava ali o estado do mar; isso agora é meta.seaCondition).
    locationAccessor(target.meta, 'sea', target, isl => (isl ? isl.sea : 'East Blue'), () => {});
    locationAccessor(pick(target, ['enginesV6', 'voyage']), 'currentLocId', target, isl => (isl ? (isl.locId || isl.code) : 'LOC-001'), moveTo);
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
    return out;
  }

  return Object.freeze({ install, report, stanceOf, setAtlas, findIsland, SCALARS });
})();
UVP_SLICES.install(state);
if (typeof window !== 'undefined') window.UVP_SLICES = UVP_SLICES;

const ALL_ISLANDS = generateIslandsCatalog(); // ISLANDS_TOTAL registros (cotas de SEA_QUOTAS + ilhas de marco)
// O local atual só existe depois do atlas: registra e instala o espelho de local.
UVP_SLICES.setAtlas(ALL_ISLANDS);
UVP_SLICES.install(state);
let codexFilter = { sea: 'Todas', culture: 'Todas', kind: 'Todas', tier: 'Todos', q: '', page: 1 };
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

// =========================================================================
// AUTONOMOUS LIVING WORLD ENGINE (runs with OR without the player!)
// =========================================================================

const SEA_ECONOMY_MULTIPLIERS = {
  'East Blue': 1.0,
  'West Blue': 1.35,
  'South Blue': 1.4,
  'North Blue': 1.5,
  'Grand Line': 2.8,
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

// 1. Anti-spoiler (Fog of War de ilhas e facções)
function isIslandRevealed(code) {
  ensureLongCampaignSystems();
  if (!state.locks.antiSpoilerFogOfWar) return true;
  if (state.currentIsland && state.currentIsland.code === code) return true;
  return (state.visitedIslands || []).includes(code) || state.revealedIslands.includes(code);
}
function isFactionRevealed(name) {
  ensureLongCampaignSystems();
  if (!state.locks.antiSpoilerFogOfWar) return true;
  return state.revealedFactions.includes(name);
}
function revealEntity(kind, idOrName) {
  ensureLongCampaignSystems();
  if (kind === 'island' && idOrName && !state.revealedIslands.includes(idOrName)) state.revealedIslands.push(idOrName);
  if (kind === 'faction' && idOrName && !state.revealedFactions.includes(idOrName)) state.revealedFactions.push(idOrName);
}

// 2. Lesões temporárias (contadas em dias do relógio único)
// Regras ajustáveis: dias por gravidade e penalidade por parte do corpo.
// Lesão comum dura poucos dias (teto INJURY_RULES.maxDays); só severity 'permanente'
// não vence. Quem consulta a penalidade (combate, poderes) usa getInjuryPenalty.
const INJURY_RULES = Object.freeze({
  maxDays: 5,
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
  inj.daysRemaining = Math.max(0, Math.min(INJURY_RULES.maxDays, Math.round(inj.daysRemaining)));
  delete inj.scenesRemaining;
  return inj;
}

/**
 * Registra uma lesão temporária. Ex.: usar uma técnica além do limite machuca o braço
 * por 2 dias e tira 30% da força desse braço até sarar.
 * @param {string} target quem se machucou ('Capitão', nome do tripulante ou id do NPC)
 * @param {string} label descrição curta ('Braço direito distendido')
 * @param {number|{days?: number, part?: string, severity?: string, cause?: string}} [opts]
 *   dias (número, forma antiga) ou opções; dias acima de INJURY_RULES.maxDays são cortados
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
  window.UVP_INJURIES = Object.freeze({ rules: INJURY_RULES, add: addInjury, penalty: getInjuryPenalty, tickDays: tickInjuriesByDays });
  (window.UVP_BUS_PENDING_SUBSCRIPTIONS = window.UVP_BUS_PENDING_SUBSCRIPTIONS || []).push((bus) => {
    bus.on('WORLD_DAYS_ADVANCED', (evt) => uvpRunListenerTx('Lesões: passagem de dias', ['UVP_INJURIES'], () => tickInjuriesByDays(((evt && evt.payload) || {}).days || 1)), { engine: 'UVP_INJURIES', priority: 80 });
  });
}

// 3. Orçamento econômico por mar
function getSeaEconomyMultiplier(seaName) {
  const sea = seaName || (state.currentIsland && state.currentIsland.sea) || 'East Blue';
  return SEA_ECONOMY_MULTIPLIERS[sea] || 1.0;
}
function getScaledPrice(baseBerries, seaName) {
  const mult = (state.locks && state.locks.seaEconomyScalingLock) ? getSeaEconomyMultiplier(seaName) : 1.0;
  return Math.round(Number(baseBerries || 0) * mult);
}

// 4. Consequência atrasada programada (relógio de efeito)
function scheduleDelayedConsequence(title, triggerInScenes, consequenceText, source = 'Escolha do capitão') {
  ensureLongCampaignSystems();
  const dueScene = (state.meta.sceneNumber || 0) + Math.max(1, Number(triggerInScenes || 8));
  const item = {
    id: uvpMakeId('DC'),
    title: String(title || 'Eco de escolha'),
    dueScene,
    consequenceText: String(consequenceText || ''),
    source,
    fired: false
  };
  state.delayedConsequences.push(item);
  addLedger('EFEITO-AGENDADO', `Gatilho oculto "${item.title}" armado para a Cena ${dueScene}.`);
  return item;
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

// 5. Grafo de relações e fofoca entre tripulantes
function updateCrewRelation(a, b, dAffinity = 0, dTension = 0, note = '') {
  ensureLongCampaignSystems();
  if (!a || !b || a === b) return null;
  const key = [String(a), String(b)].sort().join(' | ');
  if (!state.crewRelations[key]) {
    state.crewRelations[key] = { affinity: 50, tension: 10, note: 'Convívio inicial.', lastUpdated: `Cena ${state.meta.sceneNumber || 0}` };
  }
  const rel = state.crewRelations[key];
  rel.affinity = Math.max(0, Math.min(100, rel.affinity + Number(dAffinity || 0)));
  rel.tension = Math.max(0, Math.min(100, rel.tension + Number(dTension || 0)));
  if (note) rel.note = note;
  rel.lastUpdated = `Cena ${state.meta.sceneNumber || 0}`;
  return rel;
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

function _wrapIdbEnvelope(obj) {
  const payload = JSON.parse(JSON.stringify(obj));
  const payloadStr = JSON.stringify(payload);
  return {
    __uvpEnvelope: true,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    sceneNumber: payload && payload.meta ? Number(payload.meta.sceneNumber || 0) : 0,
    worldDay: payload ? Number(payload.worldDay || 1) : 1,
    checksum: _uvpComputeFnv1a(payloadStr),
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

function proDbSave(key, obj) {
  try {
    if (typeof indexedDB === 'undefined') return Promise.resolve(false);
    const envelope = _wrapIdbEnvelope(obj);
    return _proDbOpen().then((db) => {
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(PRO_IDB_STORE, 'readwrite');
          tx.objectStore(PRO_IDB_STORE).put(envelope, key);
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
  if (!Array.isArray(target.moralDebts)) target.moralDebts = [];
  if (!Array.isArray(target.injuries)) target.injuries = [];
  if (!Array.isArray(target.shipInventory)) target.shipInventory = [];
  if (!Array.isArray(target.activeEffects)) target.activeEffects = [];
  if (!Array.isArray(target.delayedConsequences)) target.delayedConsequences = [];
  if (!target.timeControl || typeof target.timeControl !== 'object') target.timeControl = {};
  target.timeControl.agesLocked = true;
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
  target.schemaVersion = CURRENT_SCHEMA_VERSION;
  return target;
}

// 2b. Controlador Unificado de Persistência, Auto-Recuperação IndexedDB e Slots Transacionais
function _uvpRehydrateAllEnginesAfterLoad() {
  if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
  if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
  if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
  if (typeof window !== 'undefined' && window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.ensureState === 'function') {
    window.UVP_SYSTEMIC_ENGINES.ensureState();
  }
  if (typeof window !== 'undefined' && window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.ensureState === 'function') {
    window.UVP_ENGINES_V6.ensureState();
  }
  if (typeof window !== 'undefined' && window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.reconcileAll === 'function') {
    window.UVP_WORLD_SYNC.reconcileAll();
  }
  if (typeof enforceLockedAges === 'function') enforceLockedAges();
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
    if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.createSnapshot === 'function') {
      window.UVP_TRANSACTION_ENGINE.createSnapshot(options.snapshotName || 'pre-state-apply');
    }
    const execApply = (tx) => {
      // Substituição in-place preserva referências ao objeto state em todos os módulos
      Object.keys(state).forEach(k => { if (!(k in migrated)) delete state[k]; });
      Object.assign(state, migrated);
      _uvpRehydrateAllEnginesAfterLoad();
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
    snapshotName: options.snapshotName || 'pre-idb-restore',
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
 * envelope; só a migração o aceita) ou 'corrupt' (JSON inválido, checksum errado ou forma estranha).
 */
function _uvpParseSlotRaw(raw) {
  if (raw == null || raw === '') return { status: 'empty' };
  try {
    const parsed = JSON.parse(raw);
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
/** Grava um envelope de slot no localStorage e no IndexedDB (mesma chave nos dois). */
function _uvpWriteSlotEnvelope(envelope) {
  const key = UVP_SAVE_KEYS.slot(envelope.slot);
  const serialized = JSON.stringify(envelope);
  const localStorageOk = _uvpLsSet(key, serialized);
  const idbPromise = _uvpTrackIdb(proDbSave(key, envelope.payload));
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
    if (current.status === 'ok') {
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
  computeChecksum: _uvpComputeFnv1a,
  hasMeaningfulProgress: _uvpHasMeaningfulProgress,
  migrateStateSchema,
  applyStateTransactional,
  restoreFromIndexedDb,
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
          if (candidate && _uvpHasMeaningfulProgress(candidate)) {
            const res = applyStateTransactional(candidate, {
              snapshotName: 'pre-idb-auto-recovery',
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
    const lsCorrupted = parsed.status !== 'empty';
    if (idbPayload && idbPayload.meta) return { payload: idbPayload, savedAt: null, source: lsCorrupted ? 'indexedDB-fallback' : 'indexedDB', lsCorrupted };
    return { payload: null, source: null, lsCorrupted };
  },
  async loadSlot(slot) {
    const s = _uvpNormalizeSlot(slot);
    const found = await UVP_PERSISTENCE.readSlotPayload(s);
    if (!found.payload) {
      return { ok: false, slot: s, error: found.lsCorrupted ? ('Slot ' + s + ' corrompido e sem cópia íntegra no IndexedDB.') : ('Slot ' + s + ' vazio.') };
    }
    const res = applyStateTransactional(found.payload, {
      snapshotName: 'pre-slot-' + s,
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
      return { slot, occupied: false, corrupted: parsed.status !== 'empty', info: null };
    });
  },
  resetCampaignTransactional() {
    try {
      if (typeof window !== 'undefined' && window.UVP_STORE_EXT && typeof window.UVP_STORE_EXT.createPreResetSnapshot === 'function') {
        const snap = window.UVP_STORE_EXT.createPreResetSnapshot(state, Date.now());
        if (typeof localStorage !== 'undefined') localStorage.setItem(UVP_SAVE_KEYS.preResetSnapshot, JSON.stringify(snap));
        proDbSave(UVP_SAVE_KEYS.preReset, state);
      }
    } catch (e) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:pre-reset', e);
    }
    if (typeof autoTickTimer !== 'undefined' && autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; }
    const fresh = createEmptyState();
    const applyReset = () => {
      Object.keys(state).forEach(k => { if (!(k in fresh)) delete state[k]; });
      Object.assign(state, fresh);
      _uvpRehydrateAllEnginesAfterLoad();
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

// 5. Virtual pagination helper
function sliceVirtualPage(arr, page = 1, size = VIRTUAL_PAGE_SIZE) {
  const list = Array.isArray(arr) ? arr : [];
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.max(1, Math.min(totalPages, Number(page || 1)));
  return { items: list.slice((p - 1) * size, p * size), page: p, totalPages, total: list.length };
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
function whoWitnessed(eventId) {
  return (state.eventWitnessMap && state.eventWitnessMap[eventId]) ? state.eventWitnessMap[eventId].witnesses : [];
}

// 8. Canonical fact contradiction detector (immutable deaths, ages, published bounties)
function lockImmutableFact(factKey, value, source = 'Cânone') {
  migrateStateSchema(state);
  if (!(factKey in state.immutableFacts)) {
    state.immutableFacts[factKey] = { value, source, lockedAt: `Cena ${state.meta.sceneNumber || 0}` };
  }
  return state.immutableFacts[factKey];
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

// 9. Dynamic island supply/demand economy simulator
// Dono único: UVP_ECON_ENGINE (Pacote V, etapa 3). Estas duas ficam como atalho para quem já as chama.
/**
 * Choque de preço numa ilha: vira choque com prazo no mercado da ilha (gravidade pelo tamanho da alta).
 * @returns {object|null} o mercado da ilha depois do choque
 */
function applyIslandEconomyShock(islandCode, dPriceMult = 0.1, dProsperity = 0, dCorruption = 0, reason = 'Evento') {
  const E = typeof window !== 'undefined' ? window.UVP_ECON_ENGINE : null;
  if (!E) return null;
  const sev = Math.max(1, Math.min(10, Math.round(Math.abs(Number(dPriceMult) || 0) / 0.02)));
  E.applyEventShock(islandCode, Number(dPriceMult) < 0 ? 'paz' : 'abalo', sev, reason);
  addLedger('ECONOMIA', `Choque econômico em ${islandCode} (${reason}).`);
  return E.market(islandCode);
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

// 12. Draft undo stack (for player input only — never rewrites timeline)
function pushDraftMove(text) {
  migrateStateSchema(state);
  if (!text) return;
  state.draftMoveHistory.push(String(text));
  if (state.draftMoveHistory.length > 15) state.draftMoveHistory.shift();
}
function popDraftMove() {
  migrateStateSchema(state);
  return state.draftMoveHistory.pop() || '';
}
function updateLastSavedBadge() {
  const el = document.getElementById('pro-autosave-badge');
  if (!el) return;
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
  (typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []).filter(f => f.name.toLowerCase().includes(q)).slice(0, 4).forEach(f => push('Akuma no Mi', f.name, 'codex'));
  (typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []).filter(j => (j.name + ' ' + j.category + ' ' + j.nature).toLowerCase().includes(q)).slice(0, 4).forEach(j => push('Jutsu', `${j.name} (${j.category} · ${j.rank})`, 'codex'));
  (typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []).filter(j => (j.name + ' ' + j.category + ' ' + j.grade).toLowerCase().includes(q)).slice(0, 4).forEach(j => push('Jujutsu Kaisen', `${j.name} (${j.category} · ${j.grade})`, 'codex'));
  (typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : []).filter(p => (p.system + ' ' + p.sub + ' ' + p.stage).toLowerCase().includes(q)).slice(0, 4).forEach(p => push(p.system, `${p.stage} (${p.sub})`, 'codex'));
  (typeof ADVENTURE_RULES_33 !== 'undefined' ? ADVENTURE_RULES_33 : []).filter(r => r.title.toLowerCase().includes(q)).slice(0, 4).forEach(r => push('Regra', `${r.id}. ${r.title}`, 'banco'));
  (state.sceneArchive || []).filter(s => `${s.title || ''} ${s.text || ''}`.toLowerCase().includes(q)).slice(0, 4).forEach(s => push('Cena', s.title || s.id, 'codex'));
  return hits;
}

function openQuickFinderModal() {
  let modal = document.getElementById('pro-quickfinder-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'pro-quickfinder-modal';
    modal.className = 'fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-16 p-4';
    modal.innerHTML = `
      <div class="w-full max-w-lg rounded-2xl bg-slate-950 border border-amber-400/50 shadow-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-xs uppercase tracking-wider text-amber-200">Busca Rápida Global (Cmd+K / Ctrl+K)</strong>
          <button id="qf-close" class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs">Esc</button>
        </div>
        <input id="qf-input" type="text" placeholder="Ilha, personagem, fruta, regra ou cena..." class="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100">
        <div id="qf-results" class="space-y-1 max-h-72 overflow-y-auto scroll-thin text-xs text-slate-400">Digite pelo menos 2 caracteres...</div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#qf-close').onclick = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    const inp = modal.querySelector('#qf-input');
    const doSearch = proDebounce(() => {
      const hits = proQuickSearch(inp.value);
      const box = modal.querySelector('#qf-results');
      if (!box) return;
      box.innerHTML = hits.length
        ? hits.map(h => `<button data-qftab="${esc(h.tab)}" class="qf-hit w-full text-left p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex justify-between"><span class="text-slate-100">${esc(h.title)}</span><span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(h.kind)}</span></button>`).join('')
        : '<div>Nenhum resultado encontrado.</div>';
      box.querySelectorAll('.qf-hit').forEach(b => b.addEventListener('click', () => {
        if (typeof jumpToTab === 'function') jumpToTab(b.dataset.qftab);
        modal.remove();
      }));
    }, 150);
    inp.addEventListener('input', doSearch);
    setTimeout(() => inp.focus(), 20);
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


function runProSelfDiagnostics() {
  migrateStateSchema(state);
  return {
    schemaOk: state.schemaVersion === CURRENT_SCHEMA_VERSION,
    coldArchiveOk: Array.isArray(state.coldSceneArchive),
    witnessGraphOk: typeof recordEventWitness === 'function' && typeof whoWitnessed === 'function',
    contradictionOk: typeof lockImmutableFact === 'function' && typeof checkCanonicalContradiction === 'function',
    atomicOk: typeof publishSceneAtomic === 'function',
    economyDynOk: typeof applyIslandEconomyShock === 'function' && typeof getDynamicIslandPrice === 'function',
    timelineOk: typeof buildVisualTimelineEvents === 'function',
    quickFinderOk: typeof proQuickSearch === 'function',
    debounceOk: typeof proDebounce === 'function'
  };
}


