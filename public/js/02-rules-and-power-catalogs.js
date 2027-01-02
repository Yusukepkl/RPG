// === UVP MODULE 02: CATÁLOGOS DE PODERES, ITENS, BANCO DE NPCs, PROPACK & LORE ===
/** O que um tripulante faz sozinho no dia. As com `order` têm efeito próprio e podem ser pedidas pelo capitão. */
const CREW_ACTIVITIES = [
  { id: 'estudar_item', where: 'Navio', label: 'Estudar item do navio / inventário', cost: 16, gain: '+conhecimento / evolução de item' },
  { id: 'treinar_tecnica', where: 'Navio', label: 'Treinar combate / técnica no convés', cost: 24, gain: '+domínio / progresso de combate' },
  { id: 'pescar_conves', order: true, where: 'Navio', label: 'Pescar no convés', cost: 12, gain: '+rações (+4% comida)' },
  { id: 'manutencao_casco', order: true, where: 'Navio', label: 'Manutenção de casco e velas', cost: 20, gain: '+3% casco / prevenção de avaria' },
  { id: 'mapear_rotas', where: 'Navio', label: 'Mapear correntes e Ponteiro de Rota', cost: 14, gain: '+precisão de navegação' },
  { id: 'cozinhar_banquete', order: true, where: 'Navio', label: 'Preparar refeição reforçada', cost: 15, gain: '+moral da tripulação' },
  { id: 'vigiar_horizonte', where: 'Navio', label: 'Vigiar o horizonte no cesto da gávea', cost: 14, gain: '+alerta contra emboscada' },
  { id: 'explorar_porto', where: 'Ilha', label: 'Explorar porto e becos locais', cost: 18, gain: '+pista / encontro aleatório' },
  { id: 'negociar_suprimentos', where: 'Ilha', label: 'Negociar suprimentos na feira', cost: 14, gain: '+água / rações / economia' },
  { id: 'investigar_rumor', where: 'Ilha', label: 'Investigar rumor com moradores', cost: 16, gain: '+rumor verdadeiro ou falso' },
  { id: 'ajudar_moradores', where: 'Ilha', label: 'Ajudar moradores / serviço local', cost: 20, gain: '+reputação local / confiança' },
  { id: 'treinar_ilha', where: 'Ilha', label: 'Treinar em terreno da ilha', cost: 25, gain: '+adaptação de terreno / técnica' },
  { id: 'descansar', order: true, where: 'Navio/Ilha', label: 'Descansar (trava até próxima cena/dia)', cost: -45, gain: '+45% estamina (não faz outra atividade neste dia)' }
];

// ========
// CLASSES DA TRIPULAÇÃO (Classe/Subclasse) — fonte: docs/lore/codex/mundo/doze-universos-e-tripulacao.md, seção 5
// A classe é a função a bordo e é ela que pesa em viagem, reparo, comida, cura e moral.
// A subclasse é a especialização ou uma segunda classe (ex.: Cozinheiro/Combatente).
// A afinidade de poder é independente da classe. Não há teto de combatentes.
// ========

/**
 * Efeitos de cada classe nos motores. Todos os números ficam aqui (dados, não código).
 * - voyageDaysMult / weatherRiskMult / ambushRiskMult / foodMult: multiplicam o plano de viagem.
 * - fatiguePerDay: soma na fadiga diária do convés durante a viagem (negativo = cansa menos).
 * - incidentWearMult: multiplica o desgaste de incidentes de viagem.
 * - repairGain / repairCostMult: reparo do navio (+pontos e custo).
 * - weaponWearMult: desgaste das armas no combate.
 * - injuryHealBonusPerDay: dias extras de cura por dia que passa (lesões temporárias de todos a bordo).
 * - crewSupportPct: apoio no combate do capitão (% de dano físico); soma por membro até o teto.
 * - moraleBonus: soma na coesão do bando.
 * - clueBonus: pistas extras ao investigar um mistério.
 */
const CREW_CLASSES = Object.freeze([
  Object.freeze({ id: 'capitao', label: 'Capitão', duty: 'Decide o rumo, negocia e segura o moral.', captainOnly: true,
    subclasses: Object.freeze(['Estrategista', 'Diplomata', 'Carismático', 'Duelista']),
    affinities: Object.freeze(['haki', 'ki', 'reiatsu']), match: /capit/i, effects: Object.freeze({}) }),
  Object.freeze({ id: 'combatente', label: 'Combatente', duty: 'Linha de frente nas abordagens, de perto ou de longe.', combatant: true,
    subclasses: Object.freeze(['Espadachim', 'Atirador', 'Lutador', 'Brutamontes', 'Duelista', 'Arqueiro', 'Arcano']),
    affinities: Object.freeze(['reiatsu', 'respiracao', 'ferro_negro', 'ki', 'mana', 'arsenal_vigilante']),
    match: /combat|espadach|lutador|brutamont|duelist|guerreir|brawler|atirad|franco|arqueir/i, effects: Object.freeze({ crewSupportPct: 6 }) }),
  Object.freeze({ id: 'artilheiro', label: 'Artilheiro', duty: 'Canhões do navio, pólvora e batalha naval.', combatant: true,
    subclasses: Object.freeze(['Canhoneiro', 'Mestre de Pólvora', 'Sabotador', 'Engenheiro de Armas']),
    affinities: Object.freeze(['arsenal_vigilante', 'alquimia', 'fator_mutante']),
    match: /artilh|canh[aã]o|canhonei|p[oó]lvora|sabotad/i, effects: Object.freeze({ crewSupportPct: 4, ambushRiskMult: 0.85 }) }),
  Object.freeze({ id: 'navegador', label: 'Navegador', duty: 'Rota, mapas, clima e correntes.',
    subclasses: Object.freeze(['Meteorologista', 'Cartógrafo', 'Astrônomo']),
    affinities: Object.freeze(['chakra', 'mana', 'haki']),
    match: /naveg|cart[oó]graf|meteorolog/i, effects: Object.freeze({ voyageDaysMult: 0.85, weatherRiskMult: 0.6 }) }),
  Object.freeze({ id: 'inventor', label: 'Inventor', duty: 'Engenhos, armas e protótipos.',
    subclasses: Object.freeze(['Engenheiro', 'Armeiro', 'Alquimista', 'Artífice de Pólvora']),
    affinities: Object.freeze(['alquimia', 'arsenal_vigilante', 'fator_mutante']),
    match: /invent|engenh|armeir|alquim/i, effects: Object.freeze({ weaponWearMult: 0.5, crewSupportPct: 3 }) }),
  Object.freeze({ id: 'carpinteiro', label: 'Carpinteiro Naval', duty: 'Casco, mastros e reparos.',
    subclasses: Object.freeze(['Mestre de Casco', 'Forjador', 'Calafate']),
    affinities: Object.freeze(['alquimia', 'ferro_negro']),
    match: /carpint|calafat|casco/i, effects: Object.freeze({ repairGain: 10, repairCostMult: 0.7, incidentWearMult: 0.6 }) }),
  Object.freeze({ id: 'cozinheiro', label: 'Cozinheiro', duty: 'Comida, conservas e moral.',
    subclasses: Object.freeze(['Combatente', 'Herbalista', 'Mercador de Bordo']),
    affinities: Object.freeze(['ki', 'respiracao', 'haki']),
    match: /cozinh|chef/i, effects: Object.freeze({ foodMult: 0.75, fatiguePerDay: -1, moraleBonus: 3 }) }),
  Object.freeze({ id: 'medico', label: 'Médico', duty: 'Cura, venenos e doenças.',
    subclasses: Object.freeze(['Boticário', 'Cirurgião', 'Curandeiro Arcano']),
    affinities: Object.freeze(['mana', 'energia_amaldicoada', 'fator_mutante']),
    match: /m[eé]dic|botic|cirurgi|curandeir/i, effects: Object.freeze({ injuryHealBonusPerDay: 1 }) }),
  Object.freeze({ id: 'timoneiro', label: 'Timoneiro', duty: 'Manobra, abordagem e fuga.',
    subclasses: Object.freeze(['Piloto de Tempestade', 'Amarrador', 'Abordador']),
    affinities: Object.freeze(['chakra', 'nen', 'haki']),
    match: /timonei|piloto|leme/i, effects: Object.freeze({ ambushRiskMult: 0.8, incidentWearMult: 0.75, fatiguePerDay: -1 }) }),
  Object.freeze({ id: 'vigia', label: 'Vigia', duty: 'Batedor, espião e sentinela.',
    subclasses: Object.freeze(['Batedor', 'Infiltrador', 'Sentinela', 'Caçador']),
    affinities: Object.freeze(['nen', 'haki', 'arsenal_vigilante']),
    match: /vigia|batedor|sentinel|infiltr|espi[aã]/i, effects: Object.freeze({ ambushRiskMult: 0.6 }) }),
  Object.freeze({ id: 'musico', label: 'Músico', duty: 'Moral, crônica e voz da tripulação.',
    subclasses: Object.freeze(['Cronista', 'Diplomata', 'Bardo de Guerra']),
    affinities: Object.freeze(['mana', 'reiatsu', 'nen']),
    match: /m[uú]sic|cronist|bardo/i, effects: Object.freeze({ fatiguePerDay: -2, moraleBonus: 6 }) }),
  Object.freeze({ id: 'especialista', label: 'Especialista', duty: 'Uma função que só esse tripulante tem.',
    subclasses: Object.freeze(['Arqueólogo', 'Exorcista', 'Detetive', 'Selador', 'Estrategista', 'Caçador de Recompensas']),
    affinities: Object.freeze([]),
    match: /especialist|arque[oó]log|exorcist|detetiv|selador|estrateg|ca[cç]ador de recomp|apoio/i, effects: Object.freeze({ clueBonus: 1 }) })
]);

/** Regras de soma dos efeitos de classe. */
const CREW_CLASS_TUNING = Object.freeze({
  maxCrewSupportPct: 24,        // teto do apoio da tripulação no dano físico do capitão
  subclassAsClassWeight: 0.5,   // subclasse que é outra classe conta pela metade (ex.: Cozinheiro/Combatente)
  badlyInjuredWeight: 0.5,      // tripulante com lesão grave ou permanente conta pela metade
  minVoyageDays: 1
});

// ========
// VONTADE PRÓPRIA DA TRIPULAÇÃO (ideias do jogo anterior): dados e contas puras.
// Quem não recebeu tarefa escolhe o que fazer pela função, pela necessidade do navio e pelo gênio.
// Todo ato custa e rende de verdade; quem grava é o UVP_CREW_ENGINE (11).
// ========

/** Gênios da tripulação: personalidade, vontade, limite, onde discorda e os atos que cada um puxa. */
const CREW_TEMPERAMENTS = Object.freeze([
  Object.freeze({ id: 'prudente', label: 'prudente', personality: 'Conta as saídas antes de sentar e guarda metade do pão para depois.', want: 'Um navio que volte inteiro de cada viagem.', limit: 'Não arrisca a vida dos outros por pressa.', disagree: 'Quando o bando gasta o que não tem ou entra num porto sem plano de saída.', pulls: Object.freeze({ consertar_casco: 2, vigiar: 3, conferir_rota: 2, reclamar: 1 }) }),
  Object.freeze({ id: 'impulsivo', label: 'impulsivo', personality: 'Decide andando e pede desculpa no caminho de volta.', want: 'Uma história que valha a pena contar.', limit: 'Não deixa companheiro para trás, nem com ordem.', disagree: 'Quando a ordem é esperar.', pulls: Object.freeze({ apostar: 4, treinar: 2, reclamar: 1 }) }),
  Object.freeze({ id: 'generoso', label: 'generoso', personality: 'Reparte a comida antes de saber quanto sobrou.', want: 'Que ninguém passe fome perto do navio.', limit: 'Não tira de quem tem menos.', disagree: 'Quando sobra no porão e falta no cais.', pulls: Object.freeze({ dar_comida: 4, ajudar_moradores: 3, cuidar_feridos: 2, cozinhar: 1 }) }),
  Object.freeze({ id: 'orgulhoso', label: 'orgulhoso', personality: 'Faz bem feito e quer que reparem.', want: 'Fazer a própria função melhor do que qualquer um deste mar.', limit: 'Não aceita vencer com trapaça.', disagree: 'Quando alguém faz o serviço dele sem pedir.', pulls: Object.freeze({ treinar: 3, reclamar: 2, consertar_casco: 1 }) }),
  Object.freeze({ id: 'curioso', label: 'curioso', personality: 'Pergunta primeiro e percebe o perigo depois.', want: 'Entender como cada coisa deste mar funciona.', limit: 'Não destrói o que ainda não entendeu.', disagree: 'Quando mandam deixar uma porta fechada.', pulls: Object.freeze({ estudar_peca: 3, ouvir_rumor: 3, conferir_rota: 1 }) }),
  Object.freeze({ id: 'leal', label: 'leal', personality: 'Fala pouco do que sente e aparece quando precisam.', want: 'Ver o capitão chegar onde prometeu.', limit: 'Não vende segredo do bando por preço nenhum.', disagree: 'Quando o capitão se arrisca sozinho.', pulls: Object.freeze({ vigiar: 2, cuidar_feridos: 2, consertar_casco: 2, cozinhar: 1 }) }),
  Object.freeze({ id: 'reservado', label: 'reservado', personality: 'Escuta a conversa inteira e responde no dia seguinte.', want: 'Um canto do navio que seja só seu.', limit: 'Não fala do próprio passado sob pressão.', disagree: 'Quando decidem no grito.', pulls: Object.freeze({ estudar_peca: 2, treinar: 2, vigiar: 2, pescar: 1 }) }),
  Object.freeze({ id: 'brincalhao', label: 'brincalhão', personality: 'Faz piada na hora errada, e às vezes é a hora certa.', want: 'Um bando que ainda saiba rir depois da tempestade.', limit: 'Não ri de quem está caído.', disagree: 'Quando ninguém pode dizer o que pensa.', pulls: Object.freeze({ tocar_musica: 3, apostar: 2, cozinhar: 2, pescar: 1 }) })
]);

/** Gênio de um tripulante: fixo pela pessoa (não muda com a partida nem com o save). */
function crewTemperament(m) {
  const key = String((m && (m.id || m.name)) || '');
  return CREW_TEMPERAMENTS[_hashPlaceSeed('genio|' + key) % CREW_TEMPERAMENTS.length];
}

/** Números da vontade própria: quantos agem por cena, ganhos, custos e níveis de treino. */
const CREW_ACT_TUNING = Object.freeze({
  actsPerScene: 2,
  classPull: 3,
  /** Repetir o último ato pesa menos: ninguém conserta casco para sempre. */
  repeatMult: 0.25,
  restBelow: 35,
  restGain: 45,
  staminaPerScene: 15,
  actsKept: 40,
  listKept: 40,
  /** Treinos somados para cada nível e quanto a função rende nele. */
  training: Object.freeze([
    Object.freeze({ at: 0, label: 'Em formação', mult: 1 }),
    Object.freeze({ at: 4, label: 'Firme', mult: 1.1 }),
    Object.freeze({ at: 10, label: 'Afiado', mult: 1.2 })
  ]),
  /** Gorjeta e aposta no Mar do Leste; os outros mares seguem a escala de preços. */
  tipBerries: 60,
  betBerries: 200,
  betWinPct: 45,
  /** Só aposta quando o cofre aguenta esta quantidade de apostas. */
  betReserve: 10,
  watchHeat: 1,
  tensionPerDefiance: 6,
  tensionCalm: 1
});

/** Palavras que só cabem em terra e palavras que só cabem num navio (placeFits). */
const LAND_WORDS = /(^|[^\p{L}])(cais|docas?|portos?|tavernas?|ruas?|balc[ãa]o|telhados?|becos?|pra[çc]as?|mercados?|feira|armaz[ée]m|armaz[ée]ns|esquina|calçada|muros?|cidade|chaminés|toldos?|mureta|areia|bairro|beira do cais|pedra|falésias?|porta da)(?![\p{L}])/iu;
const SHIP_WORDS = /(^|[^\p{L}])(navios?|conv[ée]s|leme|casco|costado|proa|popa|por[ãa]o|bombordo|estibordo|cordame|calafet\p{L}*|mastros?|remando|remar|bombeando|amarras?|gávea|âncora|a bordo|canh[ãa]o|canh[õo]es|velas?|vela)(?![\p{L}])/iu;

/**
 * A frase cabe onde o capitão está? Em alto-mar não há cais nem taverna; quem não tem navio não fala do
 * próprio convés.
 * @param {string} text
 * @param {{atSea: boolean, ship: boolean}} place ship = há navio debaixo dos pés ou no nome do capitão
 */
function placeFits(text, place) {
  const t = String(text || '');
  return !(place.atSea && LAND_WORDS.test(t)) && !(!place.atSea && !place.ship && SHIP_WORDS.test(t));
}

/** Frases que só valem com a luz certa (hourFits). Quem não tem marca de hora serve o dia inteiro. */
const HOUR_WORDS = Object.freeze([
  { hours: [5, 12], re: /antes do almoço|hoje cedo/i },
  { hours: [12, 21], re: /desde o almoço|cega quem olhar/i },
  { hours: [7, 18], re: /limonada|casamento|lava a calçada|ferreiro para|feira do cais|preço da sardinha|criança[s]? (?:correndo|andam)|roupa estendida|seca ao sol|dona da banca|na banca|florista|moleques? brigam|debaixo do mesmo toldo|abelhas|faz sol|escurecer|conta os mastros|martelo de forja|a carga não para|céu amarelado|a neve cobre a rua|compraram? corda|comprou corda|janta no meio da rua|carroça passa/i },
  { hours: [18, 29], re: /lampi[ãa]o|lanternas?|pelas estrelas|cantoria/i }
]);

/**
 * A frase combina com a hora? Feira e casamento não acontecem de madrugada.
 * @param {string} text
 * @param {number} hour hora do dia (0 a 23)
 */
function hourFits(text, hour) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return true;
  const inside = ([from, to]) => (h >= from && h < to) || (h + 24 >= from && h + 24 < to);
  return HOUR_WORDS.every(w => inside(w.hours) || !w.re.test(String(text || '')));
}

/** Põe um texto no meio de outra frase: só o artigo ou a preposição do começo perde a maiúscula. */
function midSentence(text) {
  return String(text || '').trim().replace(/^(O|A|Os|As|Um|Uma|Uns|Umas|Em|No|Na|Nos|Nas|De|Do|Da|Dos|Das|Quem|Que|Todo|Toda|Todos|Todas|Alguém|Ninguém|Dois|Duas|Há|Tem|Por|Para|Com|Sem|Depois|Antes|Quando|Onde)(?=\s)/, w => w.charAt(0).toLowerCase() + w.slice(1));
}

/** Feminino das classes e subclasses do bando; o que não muda não está aqui. */
const CLASS_WORDS_F = Object.freeze({
  'Capitão': 'Capitã', 'Diplomata': 'Diplomata', 'Carismático': 'Carismática', 'Espadachim': 'Espadachim', 'Atirador': 'Atiradora', 'Lutador': 'Lutadora',
  'Arqueiro': 'Arqueira', 'Arcano': 'Arcana', 'Artilheiro': 'Artilheira', 'Canhoneiro': 'Canhoneira', 'Mestre': 'Mestra', 'Sabotador': 'Sabotadora',
  'Engenheiro': 'Engenheira', 'Navegador': 'Navegadora', 'Cartógrafo': 'Cartógrafa', 'Astrônomo': 'Astrônoma', 'Inventor': 'Inventora', 'Armeiro': 'Armeira',
  'Carpinteiro': 'Carpinteira', 'Forjador': 'Forjadora', 'Cozinheiro': 'Cozinheira', 'Mercador': 'Mercadora', 'Médico': 'Médica', 'Boticário': 'Boticária',
  'Cirurgião': 'Cirurgiã', 'Curandeiro': 'Curandeira', 'Timoneiro': 'Timoneira', 'Amarrador': 'Amarradora', 'Abordador': 'Abordadora', 'Batedor': 'Batedora',
  'Infiltrador': 'Infiltradora', 'Caçador': 'Caçadora', 'Músico': 'Música', 'Arqueólogo': 'Arqueóloga', 'Selador': 'Seladora', 'Domador': 'Domadora', 'Naval': 'Naval'
});

/**
 * Classe ou subclasse no gênero da pessoa ("Arcano" vira "Arcana"). Só para mostrar: as regras usam o nome do catálogo.
 * @param {string} label
 * @param {string} [gender] 'f' muda; qualquer outro valor deixa como está
 */
function classWordFor(label, gender) {
  const t = String(label || '');
  if (gender !== 'f') return t;
  return t.split('/').map(part => {
    const [first, ...rest] = part.split(' ');
    const w = CLASS_WORDS_F[first] || first;
    return [w].concat(rest.map(r => (first === 'Curandeiro' || first === 'Carpinteiro' ? (CLASS_WORDS_F[r] || r) : r))).join(' ');
  }).join('/');
}

/** A tradição com a preposição certa: "dos Corsários", "das Guildas de Caçadores". */
function traditionPhrase(culture) {
  const name = String(culture || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!name || name === 'Sem tradição') return '';
  return (/^(Guildas|Serras|Ilhas|Fortalezas|Oficinas)\b/.test(name) ? 'das ' : /^\S*s\b/.test(name) ? 'dos ' : 'de ') + name;
}

/** Verbetes que explicam o programa, não o mundo: só o modo mestre mostra. */
const BACKSTAGE_TERMS = Object.freeze(['Ledger Encadeado', 'Arquivo de Arcos', 'Voz Única pt-BR', 'Estratégia sem Dados', 'Sem Plot Armor', 'Dossiê Factual', 'Autonomia de Tripulação', 'Era Única', 'Pista Confirmada']);
/** Verbetes do mundo com definição escrita em termos de regra: o jogador lê esta versão. */
const PLAYER_GLOSSARY = Object.freeze({
  'Era Única do Oceano': { term: 'Oceano sem calendário', def: 'Ninguém no mar conta os anos. O passado vive em memória, lenda e cicatriz.' },
  'Haki (Arco Avançado)': { term: 'Haki', def: 'Domínio raro da vontade e da presença. Só se firma em quem já atravessou muita coisa.' },
  'Pior Geração (Supernovas)': { term: 'Pior Geração', def: 'Os estreantes que o Governo Mundial mais queria presos. Cada bando cresce no seu canto do oceano.' },
  'Tropa de Patrulha': { term: 'Tropa de Patrulha', def: 'Navios menores da Marinha. Quanto mais procurado o bando, mais deles na água.' },
  'Buster Call': { term: 'Buster Call', def: 'A ordem que a Marinha guarda para o fim: uma frota inteira contra uma ilha só.' },
  'Reputação em 4 Eixos': { term: 'Reputação', def: 'O que se diz do bando: fama, infâmia, respeito na rua e honra.' },
  'Prisioneiro de Bordo': { term: 'Prisioneiro de bordo', def: 'Quem o bando tomou e ainda não soltou. Come, escuta e procura uma chance.' },
  'Fator Mutante': { term: 'Fator Mutante', def: 'Traço de nascença, raro, que nada tem com Fruta do Diabo.' },
  'B$ (Belli-Prata)': { term: 'B$ (Belli-Prata)', def: 'A moeda que passa em todo porto. O que ela compra muda de mar para mar.' },
  'Soberania do Oceano': { term: 'Soberania do Oceano', def: 'Trono nenhum se toma de longe: é preciso estar lá e vencer.' },
  'Eco de Escolha': { term: 'Eco de escolha', def: 'O que o bando fez e que volta dias depois, pela mão de outra pessoa.' }
});
/**
 * O glossário como o jogador deve ler: sem verbetes do programa e sem repetir termo.
 * @param {Array<{term: string, def?: string, note?: string, category?: string}>} list
 * @returns {Array<{term: string, def: string, category: string}>}
 */
function glossaryForPlayer(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter(g => g && g.term && !BACKSTAGE_TERMS.includes(String(g.term).trim())).map(g => {
    const own = PLAYER_GLOSSARY[String(g.term).trim()];
    return { term: own ? own.term : String(g.term), def: own ? own.def : String(g.def || g.note || ''), category: String(g.category || '') };
  }).filter(g => { const k = g.term.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Onde o capitão está agora, para placeFits. */
function placeNow() {
  const voyage = state.enginesV6 && state.enginesV6.voyage;
  return { atSea: Boolean(voyage && voyage.active), ship: hasOwnShip() };
}

/**
 * Atos que um tripulante faz sem ninguém pedir. activity = custo de estamina (CREW_ACTIVITIES);
 * classes = funções que puxam o ato; need(c) = 0 (não cabe agora) a 3 (urgente); where: 'mar', 'ilha' ou 'todos'.
 * gain = o que muda no jogo; defies = contraria a ordem do dia. action e why entram na cena: sem números.
 */
const CREW_FREE_ACTS = Object.freeze([
  { id: 'consertar_casco', mark: 'Reparo', activity: 'manutencao_casco', where: 'todos', classes: ['carpinteiro', 'inventor'], need: c => (!c.hasShip || c.hull >= 100 ? 0 : c.hull < 50 ? 3 : 1), gain: { hull: 3, supplies: -1 }, action: ['Trocou as tábuas gastas do costado antes que alguém reclamasse do barulho.', 'Passou a manhã no costado, tapando fresta com estopa e piche.'], why: 'O casco rangeu de noite, e só um deles levantou.' },
  { id: 'pescar', mark: 'Mantimentos', activity: 'pescar_conves', where: 'todos', classes: ['cozinheiro', 'timoneiro', 'vigia'], need: c => (c.supplies >= 95 ? 0 : c.supplies < 40 ? 3 : 1), gain: { supplies: 3 }, action: ['Jogou a rede pela popa e voltou com o balde pesado.', 'Pescou até a linha cortar a mão e encheu a salmoura.'], why: 'Contou os barris e não gostou da conta.' },
  { id: 'cozinhar', mark: 'Moral', activity: 'cozinhar_banquete', where: 'todos', classes: ['cozinheiro'], need: c => (c.morale >= 95 || c.supplies < 25 ? 0 : c.morale < 60 ? 3 : 1), gain: { morale: 3, supplies: -2, calm: 3 }, action: ['Fez ensopado para todo mundo e não deixou ninguém comer em pé.', 'Abriu o tempero guardado e encheu a mesa do convés.'], why: 'Viu gente demais comendo de cabeça baixa.' },
  { id: 'cuidar_feridos', mark: 'Cuidado', activity: 'ajudar_moradores', where: 'todos', classes: ['medico'], need: c => (c.hurt ? 3 : 0), gain: { heal: 1, supplies: -1 }, action: ['Trocou os curativos de {ferido} e passou a noite ao lado da rede.', 'Ferveu água, lavou o corte de {ferido} e proibiu o convés por um dia.'], why: 'O ferimento cheirava pior do que ontem.' },
  { id: 'conferir_rota', mark: 'Rota', activity: 'mapear_rotas', where: 'todos', classes: ['navegador', 'timoneiro'], need: c => (c.fatigue > 40 ? 2 : c.fatigue > 0 ? 1 : 0), gain: { fatigue: -3 }, action: ['Refez a carta das correntes e dividiu melhor os turnos do leme.', 'Mediu o sol, riscou a rota velha e marcou outra, mais curta para os braços.'], why: 'A última vigília acabou com gente dormindo em pé.' },
  { id: 'vigiar', mark: 'Vigia', activity: 'vigiar_horizonte', where: 'todos', classes: ['vigia', 'artilheiro'], need: c => (c.heat > 0 ? 3 : 1), gain: { watch: 1 }, action: ['Subiu na gávea antes do sol e marcou o caminho de cada vela à vista.', 'Seguiu a ronda de longe e mudou o navio de lugar antes da volta dela.', 'Seguiu a ronda de longe e decorou a hora em que ela passa.', 'Passou a noite em claro, contando luz no horizonte.'], why: 'Viu a mesma bandeira duas vezes no mesmo dia.' },
  { id: 'tocar_musica', mark: 'Moral', activity: 'cozinhar_banquete', where: 'todos', classes: ['musico'], need: c => (c.morale >= 95 ? 0 : c.morale < 60 ? 3 : 1), gain: { morale: 2, calm: 5 }, action: ['Puxou uma cantiga no convés e não parou até o último sentar.', 'Escreveu a história da semana em verso e cantou errado de propósito.'], why: 'O silêncio estava ficando comprido.' },
  { id: 'treinar', mark: 'Treino', activity: 'treinar_tecnica', where: 'todos', classes: ['combatente', 'artilheiro', 'especialista'], need: c => (c.trained ? 0 : 1), gain: { training: 1 }, action: ['Repetiu o mesmo movimento até a camisa pingar.', 'Amarrou peso nos braços e fez o trabalho do dia assim.'], why: 'Lembrou de uma falha que ninguém mais viu.' },
  { id: 'estudar_peca', mark: 'Procedência', activity: 'estudar_item', where: 'todos', classes: ['inventor', 'especialista', 'artilheiro'], need: c => (c.unknownPiece ? 3 : 0), gain: { study: 1 }, action: ['Virou {peca} do avesso até achar a marca de quem fez.', 'Comparou as marcas de {peca} com um caderno velho e anotou o que faltava.'], why: 'Ninguém do bando sabia dizer de onde aquilo veio.' },
  { id: 'ouvir_rumor', mark: 'Boato', activity: 'investigar_rumor', where: 'ilha', classes: ['vigia', 'especialista', 'musico', 'navegador'], need: c => (c.berries >= c.tip ? 1 : 0), gain: { rumor: 1, berries: 'tip' }, action: ['Pagou uma rodada na taverna e voltou com um nome.', 'Sentou perto dos estivadores e deixou que falassem.'], why: 'Uma conversa parou quando o bando passou.' },
  { id: 'ajudar_moradores', mark: 'Ilha', activity: 'ajudar_moradores', where: 'ilha', classes: ['medico', 'carpinteiro', 'cozinheiro'], need: c => (c.supplies < 20 ? 0 : 1), gain: { rep: 2, supplies: -1 }, action: ['Consertou o telhado de uma viúva perto do cais e não cobrou.', 'Passou a tarde carregando água com os moradores da rua de cima.'], why: 'Pediram ajuda a quem estava mais perto.' },
  { id: 'dar_comida', mark: 'Contra a ordem', activity: 'negociar_suprimentos', where: 'ilha', classes: [], need: c => (c.supplies < 40 ? 0 : 1), gain: { rep: 4, supplies: -4 }, defies: true, action: ['Tirou comida da despensa do bando e distribuiu no cais sem pedir licença.'], why: 'Havia criança olhando para os barris.' },
  { id: 'apostar', mark: 'Contra a ordem', activity: 'explorar_porto', where: 'ilha', classes: [], need: c => (c.berries >= c.bet * 10 ? 1 : 0), gain: { berries: 'bet' }, defies: true, action: ['Entrou numa mesa de dados com dinheiro do cofre.'], why: 'Jurou que a mesa estava com cara de sorte.' },
  { id: 'reclamar', mark: 'Discordância', activity: null, where: 'todos', classes: [], need: c => (c.morale < 45 || c.supplies < 20 ? 3 : c.morale < 65 || c.tension > 25 ? 1 : 0), gain: { morale: -2 }, defies: true, action: ['Disse na frente de todo mundo que não concorda com o rumo do bando.', 'Largou o serviço no meio e foi falar com o capitão, sem baixar a voz.'], why: 'Guardou a queixa por dias, até não caber mais.' }
].map(a => Object.freeze(Object.assign({ defies: false }, a, { classes: Object.freeze(a.classes), gain: Object.freeze(a.gain), action: Object.freeze(a.action) }))));

/**
 * Quanto cada ato puxa um tripulante agora (função pura): função a bordo + gênio + necessidade.
 * @param {{classId: string, subClassId?: string, temperament: object, lastAct?: string, atSea: boolean, stamina: number, taken?: string[]}} who
 * @param {object} ctx situação do navio (hull, supplies, morale, fatigue, heat, berries, tip, bet, hurt, trained, unknownPiece, tension)
 * @returns {Array<{act: object, weight: number}>}
 */
function crewFreeActWeights(who, ctx) {
  const T = CREW_ACT_TUNING;
  return CREW_FREE_ACTS.filter(a => !(who.taken || []).includes(a.id)).map(act => {
    if (act.where === 'ilha' && who.atSea) return null;
    if (crewActStamina(act) > who.stamina) return null;
    const need = act.need(ctx);
    if (!need) return null;
    const pull = (act.classes.includes(who.classId) ? T.classPull : 0) + (who.subClassId && act.classes.includes(who.subClassId) ? 1 : 0) + (who.temperament.pulls[act.id] || 0);
    // Casa pegando fogo: com necessidade urgente, qualquer um larga o que faz (menos o que contraria a ordem).
    if (!pull && !(need >= 3 && !act.defies && ['consertar_casco', 'pescar'].includes(act.id))) return null;
    return { act, weight: (pull || 1) * need * (who.lastAct === act.id ? T.repeatMult : 1) };
  }).filter(Boolean);
}

/** Estamina que um ato gasta (tabela CREW_ACTIVITIES; falar não cansa). */
function crewActStamina(act) {
  const a = act.activity ? CREW_ACTIVITIES.find(x => x.id === act.activity) : null;
  return a ? a.cost : 0;
}

/** Nível de treino pela quantidade de treinos feitos. */
function crewTrainingLevel(points) {
  const n = Math.max(0, Math.floor(Number(points) || 0));
  const list = CREW_ACT_TUNING.training;
  let i = 0;
  while (i + 1 < list.length && n >= list[i + 1].at) i += 1;
  return { points: n, level: i + 1, label: list[i].label, mult: list[i].mult, next: list[i + 1] ? list[i + 1].at : null };
}

/** Convívio a bordo: o que duas pessoas livres fazem juntas. affinity só sobe (relationNeverRegresses); tension mexe. */
const CREW_LIFE_SCENES = Object.freeze([
  { cat: 'Conversa', affinity: 1, tension: -1, text: ['{a} e {b} ficaram no convés até tarde falando de casa.', '{a} perguntou a {b} de onde vinha aquela cicatriz, e ouviu a história toda.'] },
  { cat: 'Amizade', minAffinity: 60, affinity: 2, tension: -2, text: ['{a} e {b} dividiram o último pão e a pior vigília.', '{b} ensinou a {a} um nó que não se solta na chuva.'] },
  { cat: 'Rivalidade', affinity: 0, tension: 5, text: ['{a} e {b} apostaram quem sobe o mastro primeiro. Ninguém admitiu a derrota.', '{a} refez o serviço de {b} sem avisar. A conversa foi curta e ruim.'] },
  { cat: 'Segredo', minAffinity: 65, affinity: 2, tension: 0, text: ['{a} contou a {b} uma coisa que não quer ver espalhada.'] },
  { cat: 'Cuidado', affinity: 2, tension: -3, text: ['{a} cobriu {b}, que dormiu em cima do serviço.', '{b} fez a parte de {a} hoje e disse que foi engano.'] },
  { cat: 'Luto/medo', maxMorale: 55, affinity: 1, tension: 1, text: ['{a} disse a {b} que tem medo de não voltar. {b} não riu.'] },
  { cat: 'Vontade', affinity: 1, tension: 0, text: ['{a} contou a {b} o que quer fazer quando o mar acabar.'] }
].map(x => Object.freeze(x)));

/** Chave da relação entre duas pessoas do bando (uma só, em qualquer ordem). */
function crewRelationKey(a, b) {
  return [String(a), String(b)].sort((x, y) => (x < y ? -1 : 1)).join(' | ');
}

/** Relação entre duas pessoas do bando, só leitura (ficha neutra se ainda não há registro). */
function crewRelationOf(a, b) {
  const r = (state.crewRelations || {})[crewRelationKey(a, b)];
  return r && typeof r === 'object' ? r : { affinity: 50, tension: 0, note: '' };
}

/** Muda a relação dentro de uma transação. A afinidade nunca cai (trava relationNeverRegresses). */
function touchCrewRelation(a, b, change) {
  const key = crewRelationKey(a, b);
  const cur = Object.assign({}, crewRelationOf(a, b));
  const c = change || {};
  cur.affinity = Math.max(cur.affinity, Math.min(100, cur.affinity + Math.max(0, Number(c.affinity) || 0)));
  cur.tension = Math.max(0, Math.min(100, cur.tension + (Number(c.tension) || 0)));
  if (c.note) cur.note = String(c.note);
  state.crewRelations[key] = cur;
  return cur;
}

/** Saves antigos guardavam só um número por par ("A::B"); vira a ficha que as telas leem. */
function migrateCrewRelations() {
  const rel = state.crewRelations;
  if (!rel || typeof rel !== 'object') return 0;
  const old = Object.keys(rel).filter(k => k.includes('::') || typeof rel[k] !== 'object' || rel[k] === null);
  old.forEach(k => {
    const val = Math.max(0, Math.min(100, Number(rel[k]) || 0));
    const names = k.includes('::') ? k.split('::') : k.split(' | ');
    delete rel[k];
    if (names.length !== 2) return;
    const key = crewRelationKey(names[0], names[1]);
    if (!rel[key] || typeof rel[key] !== 'object') rel[key] = { affinity: 50 + Math.round(val / 2), tension: 0, note: 'Convivem a bordo.' };
  });
  return old.length;
}

/** Como um tripulante está com o capitão, em palavras. */
function crewBondLabel(rel) {
  if (rel.tension >= 40) return 'Com queixas do capitão';
  if (rel.affinity >= 85) return 'Iria até o fim com o capitão';
  if (rel.affinity >= 65) return 'Firme com o capitão';
  return 'Ainda medindo o capitão';
}

/**
 * Regra do bando (Jhon, 20/12 02:20): cada Classe/Subclasse aparece uma vez só e no máximo
 * maxPerClass pessoas dividem a mesma classe. O capitão conta. Vale para o bando do jogador e
 * para os bandos rivais (faccoes-e-bandos.md, 11.1 regra 4).
 */
const CREW_COMPOSITION_RULES = Object.freeze({
  maxPerClass: 2,
  uniqueClassSubclass: true
});

function crewSubclassKey(classId, subclass) {
  const norm = UVP_UTIL.norm;
  return norm(classId) + '/' + norm(subclass);
}

/**
 * Confere se alguém com essa Classe/Subclasse pode entrar num bando (função pura).
 * @param {{classId: string, subclass?: string}[]} roster quem já está no bando, capitão incluído
 * @param {{classId: string, subclass?: string}} cand quem quer entrar
 * @returns {{ok: true}|{ok: false, code: string, reason: string}}
 */
function crewCompositionCheck(roster, cand) {
  const cls = CREW_CLASSES.find(c => c.id === String((cand && cand.classId) || ''));
  if (!cls) return { ok: false, code: 'CLASS_UNKNOWN', reason: 'Classe desconhecida.' };
  if (cls.captainOnly) return { ok: false, code: 'CLASS_CAPTAIN_ONLY', reason: 'O bando já tem capitão; a classe Capitão é de quem comanda outro navio.' };
  const list = (Array.isArray(roster) ? roster : []).filter(m => m && m.classId);
  const same = list.filter(m => m.classId === cls.id);
  const key = crewSubclassKey(cls.id, cand.subclass);
  if (CREW_COMPOSITION_RULES.uniqueClassSubclass && same.some(m => crewSubclassKey(m.classId, m.subclass) === key)) {
    const label = cls.label + (cand.subclass ? '/' + cand.subclass : '');
    return { ok: false, code: 'CLASS_SUBCLASS_TAKEN', reason: 'O bando já tem ' + label + '.' };
  }
  if (same.length >= CREW_COMPOSITION_RULES.maxPerClass) {
    return { ok: false, code: 'CLASS_FULL', reason: 'O bando já tem ' + CREW_COMPOSITION_RULES.maxPerClass + ' ' + cls.label + '.' };
  }
  return { ok: true };
}

/**
 * Classes e subclasses que ainda cabem no bando (função pura). Subclasse vazia não entra na lista:
 * quem é gerado pelo mundo nasce sempre com subclasse.
 * @param {{classId: string, subclass?: string}[]} roster
 * @returns {{classId: string, label: string, subclasses: string[]}[]}
 */
function crewOpenClassSlots(roster) {
  return CREW_CLASSES.filter(c => !c.captainOnly).map(c => ({
    classId: c.id,
    label: c.label,
    subclasses: c.subclasses.filter(sub => crewCompositionCheck(roster, { classId: c.id, subclass: sub }).ok)
  })).filter(x => x.subclasses.length);
}

/**
 * Classe e afinidade dos rivais do mundo (doc de lore, seção 7.2). Os nomes não mudam;
 * quem tem Fruta do Diabo mantém a fruta e ganha a afinidade ao lado.
 */
const SUPERNOVA_LORE_CLASSES = Object.freeze({
  'Riven Kael': { crewClass: 'Capitão/Duelista', affinityId: 'reiatsu' },
  'Dante Vesper': { crewClass: 'Especialista/Estrategista', affinityId: 'reiatsu' },
  'Renzo Kuro': { crewClass: 'Capitão/Selador', affinityId: 'chakra' },
  'Aya Shinkai': { crewClass: 'Especialista/Selador', affinityId: 'chakra' },
  'Bram Orlov': { crewClass: 'Capitão/Lutador', affinityId: 'ki' },
  'Nyxia Sol': { crewClass: 'Capitão/Exorcista', affinityId: 'energia_amaldicoada' },
  'Corvo Bell': { crewClass: 'Combatente/Atirador', affinityId: 'energia_amaldicoada' },
  'Ciro Valen': { crewClass: 'Capitão/Estrategista', affinityId: 'haki' },
  'Lira Maren': { crewClass: 'Capitão/Espadachim', affinityId: 'nen' },
  'Vex Hallow': { crewClass: 'Inventor/Combatente', affinityId: 'alquimia' },
  'Krag Ferreiro': { crewClass: 'Capitão/Brutamontes', affinityId: 'ferro_negro' },
  'Tessa Brasa': { crewClass: 'Artilheiro/Engenheiro de Armas', affinityId: 'ferro_negro' },
  'Alec Draven': { crewClass: 'Capitão/Combatente', affinityId: 'respiracao' },
  'Naiara Costa': { crewClass: 'Capitão/Navegador', affinityId: 'fator_mutante' },
  'Orin Sal': { crewClass: 'Vigia/Atirador', affinityId: 'fator_mutante' },
  'Juno Faísca': { crewClass: 'Capitão/Lutador', affinityId: 'arsenal_vigilante' },
  'Bento Mirante': { crewClass: 'Artilheiro/Sabotador', affinityId: 'arsenal_vigilante' }
});

/** Classe e afinidade dos aliados possíveis que o mundo conhece (doc de lore, seção 7.1). Nenhum é obrigatório. */
const KNOWN_ALLY_LORE_CLASSES = Object.freeze({
  'Kaelen Vento-Cortado': { crewClass: 'Combatente/Espadachim', affinityId: 'chakra' },
  'Tavio Mira-Certa': { crewClass: 'Combatente/Atirador', affinityId: 'mana' },
  'Sora Maré-Alta': { crewClass: 'Navegador/Meteorologista', affinityId: 'haki' },
  'Mina Forja-Fina': { crewClass: 'Inventor/Alquimista', affinityId: 'alquimia' },
  'Hiro': { crewClass: 'Timoneiro/Amarrador', affinityId: null }
});

/**
 * Classe e afinidade de lore de um aliado conhecido, pelo nome (seção 7.1 do doc de lore).
 * @param {string} name nome do aliado
 * @returns {{classId: string, subclass: string, affinityId: (string|null)}|null}
 */
function knownAllyLoreClass(name) {
  const lore = KNOWN_ALLY_LORE_CLASSES[String(name || '').trim()];
  if (!lore) return null;
  const [label, subclass] = lore.crewClass.split('/');
  const cls = CREW_CLASSES.find(c => c.label === label);
  return cls ? { classId: cls.id, subclass: subclass || '', affinityId: lore.affinityId } : null;
}

/**
 * Equipamentos e consumíveis (Pacote I). O item nasce com rank da escala única E..SSS e esse rank
 * decide quanto ele muda o combate, quanto dura, quanto custa e onde aparece (faixa da região).
 * Cada slot age de um jeito, para que o rank continue pesando quando os eixos do capitão já estão no topo:
 * - arma: weaponPowerByRank soma dano físico ao golpe do capitão (antes dos multiplicadores do turno).
 * - defesa: armorByRank corta o dano físico que o capitão recebe pela razão armorK / (armorK + armadura);
 *   cada ponto de armadura vale o mesmo e ninguém fica imune (armorK é a armadura que corta metade).
 * - acessório: stepsByRank soma passos de letra no eixo do item (o mesmo passo dos sistemas de poder).
 * Afinidade (o sistema do item é o do capitão): +affinityBonusPct na arma e na defesa, +affinityBonusSteps no acessório.
 * minStageByRank: estágio de domínio pedido para usar o item por inteiro; abaixo dele o item rende
 *   overStage.stepMult e cansa overStage.fatiguePerTurn a mais por turno.
 * durabilityByRank: durabilidade máxima; wear: perda por golpe dado (arma) ou recebido (defesa);
 *   abaixo de wornAt da durabilidade o item rende metade, e com 0 não rende nada até o reparo.
 * hpByRank / energyByRank: o que um consumível devolve. sellRatio, repairCostRatio e forge regem a economia.
 * shopRestockDays: a loja de cada porto troca o estoque nesse ritmo; shopMethods: como o item precisa ser obtido
 *   para aparecer na loja (lendárias e peças com dono nunca estão à venda).
 */
const ITEM_TUNING = Object.freeze({
  slots: Object.freeze(['arma', 'defesa', 'acessorio']),
  weaponPowerByRank: Object.freeze({ E: 2, D: 3, C: 5, B: 7, A: 10, S: 14, SS: 19, SSS: 25 }),
  armorByRank: Object.freeze({ E: 6, D: 12, C: 20, B: 30, A: 42, S: 58, SS: 78, SSS: 100 }),
  armorK: 100,
  stepsByRank: Object.freeze({ E: 1, D: 1, C: 2, B: 2, A: 3, S: 3, SS: 4, SSS: 5 }),
  affinityBonusPct: 0.25,
  affinityBonusSteps: 1,
  minStageByRank: Object.freeze({ E: 1, D: 1, C: 2, B: 3, A: 3, S: 4, SS: 5, SSS: 5 }),
  overStage: Object.freeze({ stepMult: 0.5, fatiguePerTurn: 4 }),
  durabilityByRank: Object.freeze({ E: 40, D: 50, C: 60, B: 70, A: 80, S: 90, SS: 100, SSS: 120 }),
  wear: Object.freeze({ weaponPerAttack: 1, armorPerHit: 1, armorHeavyHitExtra: 2 }),
  wornAt: 0.25,
  hpByRank: Object.freeze({ E: 15, D: 25, C: 35, B: 50, A: 70, S: 90, SS: 120, SSS: 160 }),
  energyByRank: Object.freeze({ E: 10, D: 15, C: 22, B: 30, A: 40, S: 50, SS: 65, SSS: 80 }),
  sellRatio: 0.4,
  repairCostRatio: 0.15,
  forge: Object.freeze({ minSteelStock: 20, steelUse: 10, costRatio: 0.6 }),
  loot: Object.freeze({ dropChancePct: 35, ranksBelowDefender: 1 }),
  shopSize: 6,
  shopRestockDays: 7,
  shopMethods: Object.freeze(['À venda por mercador', 'Mercado Negro (rara)', 'Prêmio de competição (torneio)', 'Prêmio de competição (blackjack)']),
  minRepairCost: 100,
  // Tesouro do Arco 1 para quem não escolheu fruta: peça da classe do capitão, na afinidade dele.
  classSlot: Object.freeze({ capitao: 'arma', combatente: 'arma', artilheiro: 'arma', navegador: 'acessorio', inventor: 'acessorio', carpinteiro: 'defesa', cozinheiro: 'consumivel', medico: 'consumivel', timoneiro: 'acessorio', vigia: 'acessorio', musico: 'acessorio', especialista: 'arma' }),
  treasureGrade: 'oficial'
});

/** Graus de feitura: cada grau sobe o rank da base (teto SSS). */
const ITEM_GRADES = Object.freeze([
  Object.freeze({ id: 'aprendiz', label: 'feitura de aprendiz', shift: 0 }),
  Object.freeze({ id: 'oficial', label: 'feitura de oficial', shift: 1 }),
  Object.freeze({ id: 'mestre', label: 'feitura de mestre', shift: 2 }),
  Object.freeze({ id: 'lenda', label: 'feitura de lenda', shift: 3 })
]);

/**
 * Bases de item: armas, defesas, acessórios e consumíveis de cada um dos 12 sistemas de poder,
 * mais o equipamento comum do mar (system null). Nomes e textos próprios do jogo.
 * axis: no acessório, o eixo que ele reforça; na arma, o estilo (PD corpo a corpo, HT à distância);
 * na defesa e no consumível, o eixo do corpo (RV) ou da energia (EI). restores: 'hp' ou 'energy' nos consumíveis.
 */
const ITEM_BASES = Object.freeze(codexColecao('ITEM_BASES').map(b => Object.freeze(b)));

/** Universo de origem de cada sistema (rótulo do códex de itens). */
function itemOriginLabel(systemId) {
  if (!systemId) return 'Mar comum';
  const sys = (typeof POWER_SYSTEMS_12 !== 'undefined') ? POWER_SYSTEMS_12.find(s => s.id === systemId) : null;
  return sys ? sys.universe : 'Mar comum';
}

// ========
// PROCEDÊNCIA E FICHA DE PEÇA (ideias do jogo anterior): de onde veio, quem fez, de quem era,
// quem procura, quanto custa usar, até onde vai e o que a vence. Só leitura; quem grava é o
// UVP_EQUIPMENT_ENGINE (inst.origem, inst.registro e inst.provado).
// ========
const PROVENANCE_RULES = Object.freeze({
  /** Linhas do registro guardadas por peça. */
  registryKept: 8,
  /** Ponto de calor dos caçadores enquanto uma peça procurada está à mostra (equipada). */
  huntedHeat: 1,
  /** Mercador paga menos por peça de origem não provada. */
  unprovenSellMult: 0.9,
  /** De onde veio, pelo texto gravado em inst.source. confirmada = já nasce com origem provada. */
  origins: Object.freeze([
    Object.freeze({ how: 'compra', re: /^compra em (.+)$/i, confirmed: true, text: 'Comprada em {x}, com nota do mercador.' }),
    Object.freeze({ how: 'saque', re: /^saque de (.+)$/i, confirmed: false, text: 'Tomada de {x} depois da luta.' }),
    Object.freeze({ how: 'tesouro', re: /^tesouro do arco 1 \((.+)\)$/i, confirmed: true, text: 'Tesouro que estava com {x}.' }),
    Object.freeze({ how: 'mercado-negro', re: /^mercado negro$/i, confirmed: false, text: 'Comprada no Mercado Negro, sem pergunta e sem nota.' }),
    Object.freeze({ how: 'mar', re: /^achado no mar$/i, confirmed: false, text: 'Tirada de um baú à deriva.' }),
    Object.freeze({ how: 'achado', re: /^achado em (.+)$/i, confirmed: false, text: 'Achada em {x}, sem dono por perto.' })
  ])
});

/** De onde uma peça veio, lido do texto de origem (vale para peça de save antigo). */
function provenanceFromSource(source) {
  const s = String(source || '').trim();
  for (const o of PROVENANCE_RULES.origins) {
    const m = s.match(o.re);
    if (m) return { how: o.how, confirmed: o.confirmed, from: m[1] || '', text: o.text.replace('{x}', m[1] || '') };
  }
  return { how: 'presente', confirmed: false, from: '', text: s && s !== 'achado' ? 'Veio de: ' + s + '.' : 'Ninguém anotou como ela chegou ao navio.' };
}

/** A peça tem dono no mundo (figura, guardião ou família)? Forja vazia, loja e boato não contam. */
function itemWorldOwner(item) {
  if (!item || !item.curated || !item.owner || ITEM_TUNING.shopMethods.includes(item.method)) return '';
  return /^(sem dono|não confirmado|forja abandonada)/i.test(item.owner) ? '' : item.owner;
}

/** Quem procura a peça. Vazio quando ninguém procura. */
function itemHunter(item) {
  if (!item || !item.curated || ITEM_TUNING.shopMethods.includes(item.method)) return '';
  const owner = itemWorldOwner(item);
  if (owner && item.method !== 'Recompensa heroica') return owner;
  return RANK_TIERS.indexOf(item.tier) >= RANK_TIERS.indexOf('SS') ? 'Caçadores de tesouro' : '';
}

/**
 * Procedência de uma peça do baú. Antes de provada, quem fez e de onde ela é ficam como boato.
 * @param {object} item item do catálogo
 * @param {object} inst instância em gear.items
 */
function itemProvenance(item, inst) {
  const src = provenanceFromSource(inst && inst.source);
  const confirmed = Boolean((inst && inst.provado) || src.confirmed);
  const grade = ITEM_GRADES.find(g => g.id === item.grade);
  const owner = itemWorldOwner(item);
  const hunter = itemHunter(item);
  const captain = (state.meta && state.meta.captainName) || 'Capitão';
  return {
    how: src.how,
    confirmed,
    got: src.text,
    maker: item.curated ? 'Peça única: não há outra igual.' : confirmed ? 'Trabalho de ' + String(grade ? grade.label : 'oficina').replace('feitura de ', '') + ', das oficinas de ' + item.islandName + '.' : 'Marca de oficina que ninguém a bordo soube ler ainda.',
    before: owner || (src.how === 'saque' || src.how === 'tesouro' ? src.from : confirmed ? 'Nenhum dono antes do capitão.' : 'Dono anterior desconhecido.'),
    now: captain,
    hunter: hunter || 'Ninguém que se saiba.',
    hunted: Boolean(hunter),
    state: inst && inst.provado ? 'Confirmada por ' + inst.provado.who + ' no dia ' + inst.provado.day : confirmed ? 'Confirmada' : 'Boato: falta alguém estudar a peça',
    registry: Array.isArray(inst && inst.registro) ? inst.registro : []
  };
}

/** Contramedida de cada tipo de peça (o que o combate do jogo faz mesmo). */
const GEAR_COUNTERS = Object.freeze({
  arma: 'Corpo intangível e entidade amaldiçoada não sentem o aço sozinho; defesa pesada come parte do golpe.',
  defesa: 'Quebra com golpe pesado repetido: cada acerto forte gasta mais do que um leve.',
  acessorio: 'Só reforça um eixo. Quem luta por outro caminho não sente diferença.',
  consumivel: 'Serve uma vez e não cura ferimento sério.'
});

/**
 * Ficha de uso da peça: custo, limite, contramedida e o que falta para crescer.
 * @param {object} item item do catálogo
 * @param {object} inst instância em gear.items
 * @param {{overStage?: boolean, condition?: string}} [effect] efeito atual (UVP_EQUIPMENT_ENGINE.instanceEffect)
 */
function gearSheet(item, inst, effect) {
  const T = ITEM_TUNING;
  const e = effect || {};
  const cost = item.slot === 'consumivel' ? 'A peça some depois do uso.'
    : item.slot === 'acessorio' ? 'Ocupa o único lugar de acessório.'
      : item.slot === 'arma' ? 'Gasta ' + T.wear.weaponPerAttack + ' de durabilidade por ataque.'
        : 'Gasta ' + T.wear.armorPerHit + ' de durabilidade por golpe recebido, ' + (T.wear.armorPerHit + T.wear.armorHeavyHitExtra) + ' em golpe pesado.';
  const limits = [];
  if (item.slot !== 'consumivel') limits.push('Pede estágio ' + item.minStage + ' de domínio' + (e.overStage ? ': hoje rende metade e cansa quem usa' : ''));
  if (item.slot === 'arma' || item.slot === 'defesa') limits.push('abaixo de ' + Math.round(T.wornAt * 100) + '% de durabilidade rende metade');
  const grade = ITEM_GRADES.findIndex(g => g.id === item.grade);
  return {
    cost: cost + (e.overStage && item.slot !== 'consumivel' ? ' Mais ' + T.overStage.fatiguePerTurn + ' de cansaço por turno.' : ''),
    limit: limits.length ? limits.join('; ') + '.' : 'Só fora de hora de aperto: usar gasta a vez.',
    counter: GEAR_COUNTERS[item.slot] || '',
    evolve: item.slot === 'consumivel' ? 'Não sobe de grau.' : item.curated ? 'Peça única: a forja não mexe nela.' : ITEM_GRADES[grade + 1] ? 'Forja sobe para ' + ITEM_GRADES[grade + 1].label + '.' : 'Já está no grau mais alto.'
  };
}

const CURATED_ICONIC_ITEMS = codexColecao('CURATED_ICONIC_ITEMS');

let ITEMS_CATALOG = codexColecao('ITEMS_CATALOG');
/** Catálogo de itens (vem do códex único) — sempre a mesma lista. */
function ensureItemsCatalog() { return ITEMS_CATALOG; }
/** Item do catálogo pelo id (IT-xxxx). */
function findCatalogItem(itemId) { return ensureItemsCatalog().find(i => i.id === itemId) || null; }
/**
 * Confere o catálogo de itens: quantidade esperada (curados + bases × graus), ids únicos,
 * rank válido, preço dentro da faixa do rank, slot conhecido e a Manopla única (1/1).
 * @returns {{ok:boolean, count:number, expected:number, problems:string[]}}
 */
function itemsCatalogIntegrity() {
  const list = ensureItemsCatalog();
  const expected = CURATED_ICONIC_ITEMS.length + ITEM_BASES.length * ITEM_GRADES.length;
  const problems = [];
  if (list.length !== expected) problems.push(`quantidade ${list.length} ≠ ${expected}`);
  const ids = new Set();
  const slots = ITEM_TUNING.slots.concat(['consumivel']);
  list.forEach(i => {
    if (ids.has(i.id)) problems.push(`id repetido ${i.id}`);
    ids.add(i.id);
    if (!RANK_TIERS.includes(i.tier)) problems.push(`${i.id} sem rank válido`);
    else if (!priceFitsRank('item', i.tier, i.price)) problems.push(`${i.id} preço fora da faixa ${i.tier}`);
    if (!slots.includes(i.slot)) problems.push(`${i.id} slot desconhecido`);
    if ('personality' in i) problems.push(`${i.id} com personalidade`);
  });
  const gauntlets = list.filter(i => i.kind === 'Manopla');
  if (gauntlets.length !== 1) problems.push(`Manopla única: ${gauntlets.length}`);
  return { ok: problems.length === 0, count: list.length, expected, problems: problems.slice(0, 12) };
}

const FRUITS_CATALOG = codexColecao('FRUITS_CATALOG');

/**
 * Regra de cada ação do jogador (Pacote E). A autoridade de regras (03) confere antes de o motor
 * mexer no estado; ação fora da tabela é barrada.
 *  port: navio atracado em ilha inteira; island: se atracado, a ilha está inteira;
 *  blackMarket: exige porto sem lei; welcome: a ilha precisa aceitar o bando (ISLAND_WELCOME.closed); minSupplies: mantimentos mínimos;
 *  sea: só em viagem; outside: não dá para fazer de dentro de uma cela (port, island e ship já não dão); jail: só preso;
 *  once: 'dia' (uma vez por dia) ou 'sempre' (uma vez só). O alvo de `once` vem de quem pergunta.
 * @type {Readonly<Record<string, Readonly<{label: string, port?: boolean, island?: boolean, blackMarket?: boolean, welcome?: boolean, sea?: boolean, outside?: boolean, jail?: boolean, minSupplies?: number, once?: 'dia'|'sempre'}>>>}
 */
const ACTION_RULES = Object.freeze(Object.fromEntries(Object.entries({
  // Porto: comércio, oficina e Marinha
  buy_provisions: { label: 'Abastecer o navio', port: true },
  buy_insurance: { label: 'Contratar seguro de carga', port: true, welcome: true },
  naval_inspection: { label: 'Passar pela inspeção do porto', port: true },
  repair_ship: { label: 'Reparar o navio', port: true, ship: true },
  buy_boat: { label: 'Comprar um barco', port: true },
  buy_nav_gear: { label: 'Comprar instrumento de navegação', port: true },
  buy_item: { label: 'Comprar equipamento', port: true, welcome: true },
  sell_item: { label: 'Vender equipamento', port: true, welcome: true },
  repair_item: { label: 'Reparar equipamento', port: true, welcome: true },
  forge_upgrade: { label: 'Forjar equipamento', port: true, welcome: true },
  bribe_patrol: { label: 'Subornar contato do porto', port: true },
  deliver_prisoner: { label: 'Entregar preso à Marinha', port: true },
  faction_step: { label: 'Entrar no meio do passo de uma facção', port: true },
  black_market_buy: { label: 'Comprar no Mercado Negro', port: true, blackMarket: true },
  clandestine_loan: { label: 'Pegar empréstimo clandestino', port: true, blackMarket: true },
  pay_debt: { label: 'Pagar uma dívida', port: true },
  raid_merchant: { label: 'Saquear um mercante', sea: true, ship: true },
  crew_funeral: { label: 'Enterrar um dos seus', outside: true },
  jail_act: { label: 'Dar um jeito na cela', jail: true },
  warlord_challenge: { label: 'Desafiar o dono de um assento', port: true },
  // Diplomacia, presos e patrulha
  faction_truce: { label: 'Negociar trégua', once: 'dia' },
  hide_flag: { label: 'Esconder a bandeira', minSupplies: 4 },
  interrogate_prisoner: { label: 'Interrogar preso', once: 'sempre' },
  free_prisoner: { label: 'Libertar preso' },
  // Capitão, equipamento e bando
  combat_turn: { label: 'Lutar' },
  combat_retreat: { label: 'Recuar de uma luta' },
  fight_party: { label: 'Escolher quem luta ao lado do capitão' },
  rest: { label: 'Descansar', outside: true },
  train_power: { label: 'Treinar poder', outside: true, once: 'dia' },
  eat_fruit: { label: 'Comer a Fruta do Diabo' },
  learn_second_path: { label: 'Aprender uma segunda via' },
  master_lesson: { label: 'Aula de técnica com mestre', outside: true, once: 'dia' },
  seal_pact: { label: 'Selar um pacto' },
  heal_power: { label: 'Curar com o próprio poder' },
  equip_item: { label: 'Equipar peça' },
  unequip_item: { label: 'Guardar peça' },
  use_consumable: { label: 'Usar consumível' },
  recruit_member: { label: 'Chamar para o bando', outside: true },
  give_word: { label: 'Dar ou cumprir a palavra', port: true },
  talk: { label: 'Conversar', outside: true },
  island_trouble: { label: 'Mexer no problema da ilha', outside: true },
  mentor_civil: { label: 'Treinar um amigo', port: true },
  rare_meet: { label: 'Falar com quem está de passagem', port: true },
  straw_hat: { label: 'Entrar na história do bando do chapéu de palha', port: true },
  warlord_pact: { label: 'Tratar com o Governo Mundial', port: true },
  culture_act: { label: 'Entrar na história de uma cultura', port: true },
  culture_event: { label: 'Tomar parte no que acontece no porto', port: true },
  set_member_class: { label: 'Trocar a função de um tripulante' },
  crew_activity: { label: 'Dar tarefa a um tripulante' },
  crew_act: { label: 'Tratar de um assunto do bando', outside: true },
  crew_lesson: { label: 'Pedir que um treine o outro', outside: true, once: 'dia' },
  crew_fruit: { label: 'Decidir o destino da fruta', outside: true },
  crew_fire: { label: 'Sentar para conversar de noite', outside: true },
  crew_shift: { label: 'Mudar a escala de bordo' },
  crew_school: { label: 'Pedir um mestre para alguém do bando', port: true },
  // Navio, forja, mercado, feras e taverna (ADR 0025)
  port_act: { label: 'Tratar de um assunto do porto ou do mar', outside: true },
  ship_upgrade: { label: 'Mandar o navio para o estaleiro', port: true, ship: true, welcome: true },
  ship_change: { label: 'Trocar de navio', outside: true, ship: true },
  forge_order: { label: 'Encomendar uma peça', port: true, welcome: true },
  name_weapon: { label: 'Dar nome a uma arma', outside: true },
  chase_thief: { label: 'Ir atrás de quem roubou', port: true },
  take_deal: { label: 'Aceitar um trato', port: true, ship: true, welcome: true },
  close_deal: { label: 'Entregar o que foi combinado', port: true },
  trade_goods: { label: 'Comprar ou vender carga', port: true, ship: true, welcome: true },
  beast_study: { label: 'Estudar uma criatura', outside: true },
  beast_hunt: { label: 'Caçar uma criatura', outside: true },
  table_game: { label: 'Sentar à mesa de jogo', port: true, welcome: true },
  // Investigação, convívio e oficina de bordo
  social_act: { label: 'Conversar e fazer favores', outside: true },
  collect_clue: { label: 'Investigar uma pista' },
  cross_clues: { label: 'Cruzar pistas' },
  confirm_mystery: { label: 'Provar um mistério' },
  authenticate_item: { label: 'Autenticar uma peça' },
  collect_material: { label: 'Recolher material', port: true, island: true },
  craft_gauntlet: { label: 'Forjar a manopla' },
  evolve_gauntlet: { label: 'Evoluir a manopla' },
  // Mar e história
  voyage_day: { label: 'Seguir viagem', outside: true },
  naval_maneuver: { label: 'Manobrar o navio', ship: true },
  set_sail: { label: 'Zarpar', port: true },
  naval_attack: { label: 'Atacar um navio', ship: true },
  rival_act: { label: 'Lidar com o bando rival', outside: true },
  claim_treasure: { label: 'Tomar o tesouro', outside: true },
  wait_tide: { label: 'Esperar a maré', outside: true },
  arc_depart: { label: 'Zarpar do mar inicial', outside: true },
  antagonist_deal: { label: 'Lidar com quem manda no cais', port: true },
  arc_act: { label: 'Agir no arco', outside: true },
  time_skip: { label: 'Passar um tempo numa ilha', port: true },
  // Procedural
  procedural_place: { label: 'Procurar gente e serviço na ilha', island: true },
  procedural_event: { label: 'Provocar um encontro ou achado' },
  explore_part: { label: 'Explorar um lugar da ilha', port: true, island: true },
  visit_place: { label: 'Andar pela ilha', port: true, island: true }
}).map(([id, rule]) => [id, Object.freeze(rule)])));

/** Tipo da ação de cena (engineAction.type) → regra em ACTION_RULES. */
const SCENE_ACTION_RULES = Object.freeze({
  combat: 'combat_turn', combat_retreat: 'combat_retreat', combat_stall: 'combat_turn', combat_talk: 'combat_turn', combat_try: 'combat_turn', combat_guard: 'combat_turn', combat_watch: 'combat_turn', combat_goal: 'combat_turn', combat_item: 'use_consumable', recruit: 'recruit_member', social: 'social_act', clue: 'collect_clue', rest_respiro: 'rest', tavern_round: 'social_act',
  voyage_day: 'voyage_day', seek_companion: 'procedural_place', faction_step: 'faction_step',
  arc_rival_act: 'rival_act', rival_duel: 'rival_act', arc_treasure: 'claim_treasure', arc_wait_tide: 'wait_tide', arc_depart: 'arc_depart',
  arc_voyage: 'arc_act', arc_contract: 'arc_act', arc_member_deed: 'arc_act', arc_prep: 'arc_act', arc_climax: 'arc_act',
  train_power: 'train_power', master_lesson: 'master_lesson', second_path: 'learn_second_path', seal_pact: 'seal_pact', heal_power: 'heal_power', collect_material: 'collect_material', scout_place: 'procedural_place',
  talk: 'talk', island_trouble: 'island_trouble', give_word: 'give_word', mentor_civil: 'mentor_civil', rare_meet: 'rare_meet', straw_hat: 'straw_hat', warlord_pact: 'warlord_pact',
  culture_act: 'culture_act', culture_event: 'culture_event',
  crew_act: 'crew_act', port_act: 'port_act', explore_part: 'explore_part', visit_place: 'visit_place', buy_nav_gear: 'buy_nav_gear', buy_boat: 'buy_boat', set_sail: 'set_sail', provisions: 'buy_provisions',
  raid_merchant: 'raid_merchant', jail_act: 'jail_act', crew_funeral: 'crew_funeral', combat_save: 'combat_turn', seat_challenge: 'warlord_challenge', arc_antagonist: 'antagonist_deal', arc_hold: 'arc_act', arc_hide: 'arc_act',
  time_skip: 'time_skip', arc_third: 'arc_act', arc_escape: 'arc_act', arc_rescue: 'arc_act', arc_truth: 'arc_act'
});

/**
 * Confere uma ação contra ACTION_RULES. Conta pura: recebe os fatos, não lê nem escreve estado.
 * @param {string} actionId
 * @param {{atSea?: boolean, hasShip?: boolean, destroyed?: boolean, blackMarket?: boolean, unwelcome?: boolean, jailed?: boolean, supplies?: number, day?: number, lastDay?: number|null, done?: boolean}} facts
 * @returns {Array<{code: string, msg: string}>} violações (vazio = pode)
 */
function checkActionRule(actionId, facts) {
  const rule = Object.prototype.hasOwnProperty.call(ACTION_RULES, actionId) ? ACTION_RULES[actionId] : null;
  if (!rule) return [{ code: 'ACTION_UNKNOWN', msg: 'Ação sem regra cadastrada: ' + String(actionId) + '.' }];
  const f = facts || {};
  if (f.jailed && (rule.port || rule.island || rule.ship || rule.outside)) return [{ code: 'JAILED', msg: rule.label + ': não de dentro de uma cela.' }];
  if (rule.jail && !f.jailed) return [{ code: 'NOT_JAILED', msg: 'O capitão está livre.' }];
  if (rule.sea && !f.atSea) return [{ code: 'NEEDS_SEA', msg: rule.label + ' só em alto-mar.' }];
  if (rule.port && f.atSea) return [{ code: 'NEEDS_PORT', msg: rule.label + ' só em terra, no porto.' }];
  if ((rule.port || rule.island) && !f.atSea && f.destroyed) return [{ code: 'CAUSALITY-LOC-DESTROYED', msg: rule.label + ': não sobrou nada de pé nesta ilha.' }];
  if (rule.ship && !f.hasShip) return [{ code: 'NEEDS_SHIP', msg: rule.label + ': o capitão ainda não tem navio.' }];
  const out = [];
  if (rule.welcome && f.unwelcome) out.push({ code: 'UNWELCOME', msg: rule.label + ': nesta ilha ninguém negocia com o bando.' });
  if (rule.blackMarket && !f.blackMarket) out.push({ code: 'LOCK-BLACK-MARKET', msg: rule.label + ' só num porto sem lei.' });
  if (rule.minSupplies && !(Number(f.supplies) >= rule.minSupplies)) out.push({ code: 'COST-SUPPLIES', msg: rule.label + ' gasta ' + rule.minSupplies + '% dos mantimentos, e o porão tem ' + (Number(f.supplies) || 0) + '%.' });
  if (rule.once === 'dia' && Number.isFinite(f.lastDay) && f.lastDay === f.day) out.push({ code: 'ALREADY_TODAY', msg: rule.label + ': hoje já foi feito. Amanhã dá para tentar de novo.' });
  if (rule.once === 'sempre' && f.done) out.push({ code: 'ALREADY_DONE', msg: rule.label + ': isso já foi feito.' });
  return out;
}

function isAtBlackMarket() {
  if (state.enginesV6 && state.enginesV6.voyage && state.enginesV6.voyage.active) return false;
  if (state.atBlackMarket === true) return true;
  const loc = String(state.meta.location || '').toLowerCase();
  if (loc.includes('mercado negro') || loc.includes('sem lei') || loc.includes('submundo')) return true;
  // Toda ilha sem lei do atlas tem balcão clandestino.
  const isl = state.currentIsland;
  return Boolean(isl && isl.islandType === 'sem_lei');
}

let dossieFilter = { kind: 'Todos', q: '' };

function pickDeterministic(seedStr, arr) {
  let h = 0;
  const s = String(seedStr || 'default');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return arr[Math.abs(h) % arr.length];
}

function buildLivingProfileDefaults(name, role, sea) {
  const origins = [
    `Nascido em um porto periférico de ${sea || 'Mar do Leste'}, cresceu entre disputas comerciais e barcos clandestinos.`,
    `Sobrevivente de um naufrágio perto de uma ilha neutra de ${sea || 'Mar do Leste'}, moldado pela necessidade de autonomia.`,
    `Ex-aprendiz de oficina costeira que deixou a terra firme após conflito com cobradores locais.`,
    `Oriundo de uma linhagem pouco conhecida de viajantes do mar, acostumado a lidar com facções rivais.`
  ];
  const descs = [
    'Olhar atento, postura firme, roupas marcadas por maresia e cicatrizes sutis nas mãos.',
    'Voz baixa e cadenciada, porte ágil, carrega símbolos discretos da própria cultura ou ofício.',
    'Aparência desgastada pelo sal do mar, sempre observando rotas de fuga e pontos cegos no ambiente.',
    'Presença calma e calculista, gestos econômicos e atenção constante aos detalhes ao redor.'
  ];
  const traitsList = [
    'Observador, pragmático, desconfia de promessas fáceis, boa memória para dívidas.',
    'Direto ao ponto, resiliente sob pressão, valoriza acordos cumpridos, evita blefes vazios.',
    'Adaptável, discreto em portos vigiados, reage mal a ameaças públicas, fiel à palavra dada.',
    'Estrategista improvisado, lê bem a tensão de uma sala, prefere soluções práticas a ostentação.'
  ];
  const personalities = [
    'Reservado e cético, mas leal quando enxerga coerência nas atitudes de quem caminha ao lado.',
    'Ácido no humor e realista até demais; raramente perde a compostura em negociações tensas.',
    'Protetor com quem respeita seu espaço, impaciente com indecisão e avesso a bajulação.',
    'Frio na superfície, curioso sobre histórias do mar e determinado a manter a própria liberdade.'
  ];
  return {
    background: pickDeterministic(name + 'bg', origins),
    description: pickDeterministic(name + 'ds', descs),
    traits: pickDeterministic(name + 'tr', traitsList),
    personality: pickDeterministic(name + 'pe', personalities),
    historyLog: [{ day: state.worldDay || 1, text: `Registro inicial criado para ${name}${role ? ` (${role})` : ''}.` }]
  };
}

function buildItemProfileDefaults(name, kind) {
  const origins = [
    `Forjado ou preparado em uma oficina portuária de origem incerta; carrega marcas de uso real em travessias.`,
    `Recuperado de uma embarcação mercante antiga e mantido em circulação fora dos registros oficiais.`,
    `Produzido por artesãos ligados a uma das culturas do mesmo mundo, com técnica rara fora da região de origem.`,
    `Encontrado em lotes clandestinos de porto sem lei; já trocou de mãos mais de uma vez antes de chegar aqui.`
  ];
  const descs = [
    `Peça funcional (${kind || 'equipamento'}) com acabamento gasto pelo tempo, mas estrutura preservada.`,
    `Objeto compacto de fácil transporte, com sinais de manutenção manual e detalhes gravados à mão.`,
    `Item de aspecto sóbrio e prático, pensado para sobreviver à umidade e ao uso prolongado no convés.`,
    `Artefato de visual marcante, fácil de reconhecer por negociantes experientes e colecionadores.`
  ];
  const traitsList = [
    'Alta durabilidade em clima úmido; pode ganhar valor extra conforme sua história de uso aumenta.',
    'Propriedade tática situacional; exige cuidado contra danos físicos, água salgada ou roubo.',
    'Rastreável por especialistas do ramo; uso recorrente pode gerar boatos ou interesse de facções.',
    'Compatível com melhorias artesanais em estaleiro ou oficina especializada.'
  ];
  return {
    background: pickDeterministic(name + 'ibg', origins),
    description: pickDeterministic(name + 'ids', descs),
    traits: pickDeterministic(name + 'itr', traitsList),
    historyLog: [{ day: state.worldDay || 1, text: `Item catalogado no mundo (${kind || 'Geral'}).` }]
  };
}

function ensureLivingProfile(obj, nameFallback, roleFallback, seaFallback) {
  if (!obj) return obj;
  if (obj.background && obj.description && obj.traits && obj.personality && obj.entityKind && Array.isArray(obj.historyLog) && obj.historyLog.length) return obj;
  const nm = obj.name || obj.target || nameFallback || 'Desconhecido';
  const d = buildLivingProfileDefaults(nm, obj.role || roleFallback, obj.sea || seaFallback);
  if (!obj.background) obj.background = d.background;
  if (!obj.description) obj.description = d.description;
  if (!obj.traits) obj.traits = d.traits;
  if (!obj.personality) obj.personality = d.personality;
  if (!Array.isArray(obj.historyLog) || !obj.historyLog.length) obj.historyLog = d.historyLog;
  obj.entityKind = 'pessoa';
  return obj;
}

function ensureItemProfile(obj, nameFallback, kindFallback) {
  if (!obj) return obj;
  if (obj.background && obj.description && obj.traits && obj.entityKind && !('personality' in obj) && Array.isArray(obj.historyLog) && obj.historyLog.length) return obj;
  const nm = obj.item || obj.name || nameFallback || 'Item';
  const kd = obj.kind || obj.type || kindFallback || 'Equipamento';
  const d = buildItemProfileDefaults(nm, kd);
  if (!obj.background) obj.background = d.background;
  if (!obj.description) obj.description = d.description;
  if (!obj.traits) obj.traits = d.traits;
  if ('personality' in obj) delete obj.personality;
  if (!Array.isArray(obj.historyLog) || !obj.historyLog.length) obj.historyLog = d.historyLog;
  obj.entityKind = 'item';
  return obj;
}

function hydrateAllProfiles() {
  (state.npcs || []).forEach(n => ensureLivingProfile(n, n.name, n.role, n.sea));
  (state.crew || []).forEach(c => ensureLivingProfile(c, c.name, c.role, state.meta.location));
  (state.prisonersList || []).forEach(p => ensureLivingProfile(p, p.name, 'Prisioneiro', state.meta.location));
  (state.bountyBoard || []).forEach(b => ensureLivingProfile(b, b.target, 'Alvo de Recompensa', b.sea));
  (state.bestiary || []).forEach(b => ensureLivingProfile(b, b.name, 'Criatura / Ameaça', b.sea));
  (state.shipInventory || []).forEach(it => ensureItemProfile(it, it.item, 'Inventário do Navio'));
  (state.blackMarketLots || []).forEach(lot => ensureItemProfile(lot, lot.item, lot.kind || 'Mercado Negro'));
  (state.fruits || []).forEach(fr => ensureItemProfile(fr, fr.name, `Fruta do Diabo (${fr.type || 'Rara'})`));
}

let dossiePage = 1;
let dossieOtherPage = 1;

/** Os 10 bandos jovens do início, já com a ficha de lore (SUPERNOVA_CREW_LORE). */
function buildDefaultSupernovaCrews() {
  const crews = buildSupernovaCrewsBase();
  applySupernovaCrewLore(crews);
  return crews;
}

function buildSupernovaCrewsBase() {
  // Cópia nova a cada chamada: o save guarda e muda estes bandos (códex único, coleção SUPERNOVA_CREWS_BASE).
  return JSON.parse(JSON.stringify(codexColecao('SUPERNOVA_CREWS_BASE')));
}

/**
 * Ficha de lore dos 10 bandos jovens (faccoes-e-bandos.md, 11.1 e 15.2): eles começam pequenos,
 * na mesma época do jogador, com recompensa de 0 a 10 milhões e capitão rank C (B nas Sereias,
 * que já estão na entrada da Grande Linha). Ninguém é da Pior Geração no arco 1.
 * startBounty: recompensa inicial por tripulante; legacyStart: o valor antigo, para migrar saves.
 */
const SUPERNOVA_CREW_LORE = Object.freeze(Object.fromEntries(codexColecao('SUPERNOVA_CREW_LORE').map(a => [a._k, a._v])));

/**
 * Põe a ficha de lore nos bandos jovens e leva a recompensa à escala do início (uma vez por bando).
 * Em save antigo, o que o bando já ganhou além do valor inicial antigo continua somado.
 * @param {object[]} crews state.supernovaCrews
 * @returns {number} quantos bandos mudaram
 */
function applySupernovaCrewLore(crews) {
  let n = 0;
  (Array.isArray(crews) ? crews : []).forEach(crew => {
    const lore = crew && SUPERNOVA_CREW_LORE[crew.id];
    if (!lore || Number(crew.loreRev) >= 2) return;
    ['temperamento', 'agenda', 'pontoFraco', 'viraAliado', 'viraInimigo', 'captainRank'].forEach(k => { if (!crew[k]) crew[k] = lore[k]; });
    (crew.supernovas || []).forEach(m => {
      const b = lore.bounties[m.name];
      if (!b) return;
      const grown = Math.max(0, (Number(m.bounty) || 0) - b[1]);
      m.bounty = b[0] + grown;
    });
    crew.loreRev = 2;
    n++;
  });
  return n;
}

/** Chaves do capitão que só existiam para as travas de história retiradas em 20/12. */
const RETIRED_CAPTAIN_CANON_KEYS = Object.freeze([
  'recruitOrder', 'recruitOrderLockCount', 'recruitFreeFromSlot', 'maxCombatants', 'maxPlayerSupernovas',
  'futureEpithetsCanon', 'optionalCanonAllies', 'futureShipName', 'conquerorsHakiWeakBurstInEastBlue'
]);

/** As 12 vagas do bando: a 1ª é do capitão; as outras abrem conforme a narração traz tripulantes. */
function buildOpenShipSlots12() {
  const slots = [{ slot: 1, category: 'Liderança', role: 'Capitão', holder: 'Você', status: 'Protagonista', effect: 'Liderança geral do bando.' }];
  for (let n = 2; n <= 12; n++) {
    slots.push({ slot: n, category: 'Vaga aberta', role: 'Qualquer classe', holder: 'A encontrar', status: 'Entra pela narração', effect: 'Classe e subclasse definidas quando o tripulante entrar.' });
  }
  return slots;
}

/**
 * Prepara as regras do capitão e os bandos rivais do mundo.
 * Sem travas de história: nenhuma ordem de recrutamento, nenhum nome fixo de bando ou navio e
 * nenhuma missão principal pronta. O máximo de 12 tripulantes (capitão incluso) continua.
 */
function hydrateCanonRulesAndSupernovas() {
  if (!state.captainCanon || typeof state.captainCanon !== 'object') {
    state.captainCanon = { age: null, role: 'Capitão', isSupernova: false, maxCrewIncludingCaptain: 12 };
  }
  const cc = state.captainCanon;
  RETIRED_CAPTAIN_CANON_KEYS.forEach(k => { if (k in cc) delete cc[k]; });
  if (typeof cc.maxCrewIncludingCaptain !== 'number') cc.maxCrewIncludingCaptain = 12;
  // Save de antes das raças e dos elementos: capitão humano e sem elemento (ADR 0020).
  cc.race = raceById(cc.race).id;
  cc.element = elementOf(cc.element);
  if (!Array.isArray(cc.shipSlots12) || cc.shipSlots12.some(sl => /Ordem Travada/i.test(String(sl.category || '')))) {
    cc.shipSlots12 = buildOpenShipSlots12();
  }
  if (!Array.isArray(state.supernovaCrews) || !state.supernovaCrews.length) {
    state.supernovaCrews = buildDefaultSupernovaCrews();
  }
  applySupernovaLoreClasses(state.supernovaCrews);
  applySupernovaCrewLore(state.supernovaCrews);
  if (Array.isArray(state.fruits)) applyRankScaleToCatalogs([state.fruits]);
  removeLegacyTestScenes(state);
  delete state.vectorMemoryMeta; // resumo do índice de busca, que saves antigos guardavam à toa
  migrateLegacyCultures(state);
  migrateRetiredCrewClasses(state);
  migrateNpcsToBank(state);
  if (!Array.isArray(state.quests)) state.quests = [];
}

/**
 * Tira do save o que o antigo botão "Testar 2 Cenas" da Mesa gravava na campanha (Pacote E).
 * Só mexe no que é daquele teste: dia, cena, dinheiro e o resto da partida ficam.
 * @param {object} st estado do jogo
 * @returns {number} quantos registros saíram
 */
function removeLegacyTestScenes(st) {
  let removed = 0;
  const drop = (key, isTest) => {
    if (!Array.isArray(st[key])) return;
    const kept = st[key].filter(x => !(x && isTest(x)));
    if (kept.length === st[key].length) return;
    removed += st[key].length - kept.length;
    st[key] = kept;
  };
  drop('sceneArchive', x => x.id === 'CENA-TESTE-01');
  drop('journal', x => /^\[(SALVA|SEQUÊNCIA)\] Cena Teste [12]/.test(String(x.text || '')));
  drop('npcs', x => x.name === 'Varnak de Ferro');
  drop('shipInventory', x => x.item === 'Bússola de Sombra do Sul');
  drop('prisonersList', x => /^pr-test-\d/.test(String(x.id || '')));
  drop('debts', x => x.title === 'Empréstimo Teste (Cais da Névoa)');
  drop('quests', x => x.id === 'q-story-c1');
  drop('rumors', x => x.source === 'Interrogatório Teste C1');
  delete st.savedTestScenes;
  delete st.lastStressReport;
  return removed;
}

/**
 * Troca os nomes antigos de cultura (7 culturas) pelas 12 tradições em listas salvas.
 * @param {object} st estado do jogo
 * @returns {number} quantos registros mudaram
 */
function migrateLegacyCultures(st) {
  if (!st || typeof normalizeCulture !== 'function') return 0;
  let n = 0;
  const fix = (o, key) => {
    if (!o || typeof o[key] !== 'string' || !LEGACY_CULTURE_MAP[o[key]]) return;
    o[key] = LEGACY_CULTURE_MAP[o[key]];
    n++;
  };
  ['factions', 'otherCrews', 'npcs', 'crew', 'visitedIslands'].forEach(k => {
    if (Array.isArray(st[k])) st[k].forEach(o => { fix(o, 'culture'); fix(o, 'origin'); });
  });
  ['shichibukai', 'yonkou', 'admirals'].forEach(k => { if (Array.isArray(st[k])) st[k].forEach(o => fix(o, 'origin')); });
  if (st.currentIsland) fix(st.currentIsland, 'culture');
  return n;
}

/**
 * Dá Classe/Subclasse e afinidade aos rivais que ainda não têm (saves antigos e bandos novos).
 * Não troca o que já foi definido pela história.
 * @param {object[]} crews bandos rivais
 * @returns {number} quantos tripulantes receberam classe
 */
function applySupernovaLoreClasses(crews) {
  let n = 0;
  (Array.isArray(crews) ? crews : []).forEach(crew => (crew.supernovas || []).forEach(sn => {
    const lore = SUPERNOVA_LORE_CLASSES[sn.name];
    if (!lore || sn.crewClass) return;
    sn.crewClass = lore.crewClass;
    sn.affinityId = lore.affinityId;
    n++;
  }));
  return n;
}

// ========
// RETRATOS ÚNICOS (SVG DATA URI) + LORE GIGANTE + BATERIA 10 CENAS
// ========
const MASSIVE_WORLD_LORE = {
  era: 'Era Única do Oceano — tempo contínuo, sem datas',
  overview: 'Um único oceano contínuo dividido em Quatro Blues (East, West, North, South), a perigosa Grande Linha e o brutal Novo Mundo. Tudo acontece num só mundo: culturas shinobi, feiticeiros de energia amaldiçoada, usuários de grimório, mutantes e piratas clássicos coexistem como ilhas, clãs e facções do mesmo planeta.',
  pillars: [
    { title: 'Geopolítica & Soberania', text: 'Governo Mundial, Marinha (QG + Almirantes), 7 assentos de Corsário do Governo (exige convite oficial por feitos, fama e poder) e 4 Imperadores Imperador (exige proximidade física + vitória real). A Pior Geração cresce em paralelo em 10 tripulações Supernova distintas.' },
    { title: 'Economia, Mercado Negro & Raridades', text: 'O comércio legítimo gira em torno de suprimentos, madeira, pólvora e mapas. Frutas do Diabo são raríssimas em circulação, ainda mais raras em eventos, e quase incompráveis no Mercado Negro (260M a 5B B$). A única manopla de energia existente (1/1) é um projeto futuro da Inventora.' },
    { title: 'Equilíbrio de Poderes', text: 'Nenhum sistema anula completamente outro. Haki só é aprendido bem pra frente em arcos avançados (mas pode afetar maldições nas ilhas Jujutsu). No Mar do Leste, o mar mais calmo possível, todos esses poderes são extremamente raros.' },
    { title: 'Culturas Integradas do Mesmo Mundo', text: 'Arquipélagos dos Selos (alento, selos e clãs antigos), ilhas de Feitiçaria/Jujutsu (maldições e barreiras), reinos de Grimório (magia elemental e anti-magia), territórios Mutantes (fatores biológicos) e portos clássicos de One Piece.' }
  ]
};

const ADVENTURE_RULES_33 = [
  { id: 1, title: 'Mundo vivo, sem plot armor', tag: 'trava no código', where: 'publishScene · brief · mundo fora de cena', desc: 'NPCs e facções agem por conta própria, perigo é real, consequência é irreversível e ninguém tem proteção de roteiro — nem a tripulação.' },
  { id: 2, title: 'Linha única, nada apagado', tag: 'trava no código', where: 'publishScene · Conferência · histórico', desc: 'Uma linha do tempo só: fato publicado não é apagado nem reescrito; correção entra como fato novo com continuidade.' },
  { id: 3, title: 'Pirata comum, sem profecia', tag: 'brief/validação', where: 'Brief da narradora · arcos', desc: 'O capitão não é escolhido nem profetizado; o nome sobe pelo que a tripulação faz e pelo preço que paga.' },
  { id: 4, title: 'Capitão só joga; sem dados', tag: 'trava no código', where: 'Jogar · interface', desc: 'O capitão só envia a jogada em Jogar. Não edita/apaga história, missão, status ou ilha; não há rolagem de dados, a narração resolve.' },
  { id: 5, title: 'Outros animes são ilhas do mesmo mundo', tag: 'brief/validação', where: 'Códex de ilhas · brief', desc: 'Naruto, Jujutsu, Marvel e outras inspirações são ilhas/culturas deste mesmo mar, nunca universo separado ou multiverso.' },
  { id: 6, title: 'Grande Linha só pelo caminho', tag: 'brief/validação', where: 'Missões em camadas · dificuldade extrema', desc: 'A Grande Linha não é travada artificialmente, mas ir cedo demais significa dificuldade extrema (e ainda maior no Novo Mundo). O rumo natural segue os arcos.' },
  { id: 7, title: 'Arco com pontos fechados', tag: 'trava no código', where: 'saveArc · publishScene · Missões', desc: 'Arco nasce com pontos fechados e contagem travada, um ponto atual só, ponto concluído não desmarca e fechar exige todos os pontos com consequência.' },
  { id: 8, title: 'Risco explícito antes de escolher', tag: 'trava no código', where: 'decisão da cena · publishScene', desc: 'Se uma opção pode ferir tripulante ou NPC, o risco/preço aparece no texto da opção antes da escolha.' },
  { id: 9, title: 'Tripulação age antes da decisão', tag: 'trava no código', where: 'publishScene · painel do capitão', desc: 'Antes de o capitão decidir, a tripulação já escolheu/agiu por conta própria, com método, risco, custo e discordância quando cabe.' },
  { id: 10, title: 'Outro tripulante sob pressão em toda cena', tag: 'brief/validação', where: 'brief · publishScene · treinos', desc: 'Toda cena coloca outro tripulante sob pressão real, com custo, erro ou progresso verificável, rodando o foco pela tripulação inteira.' },
  { id: 11, title: 'Vida entre eles em toda cena', tag: 'trava no código', where: 'publishScene · Vida entre eles', desc: 'Conversa sem o capitão, amizade, romance por etapas, rivalidade, segredo, cuidado, medo/luto e vontade própria entram quando a história vive — sem inventar retroativo.' },
  { id: 12, title: 'Convivência entre arcos', tag: 'brief/validação', where: 'storyboard · Convivência', desc: 'Entre arcos há tempo de tripulação a bordo em mar aberto: refeição, treino, conversa, rotina e relação evoluindo em cena.' },
  { id: 13, title: 'Ordem dos arcos travada', tag: 'brief/validação', where: 'storyboard da narradora · missões', desc: 'Arco atual fecha antes do próximo; a ordem combinada não muda por desvio, sem spoiler de ilha antes da história chegar nela.' },
  { id: 14, title: 'Haki sem pressa; teto de tripulação', tag: 'brief/validação', where: 'brief · ficha · recrutamento', desc: 'Haki é raro no Mar do Leste e sem pressa (apenas despertares críticos de Haki do Rei fraco se afinidade for Haki). Teto de 12 incluindo o capitão.' },
  { id: 15, title: 'Jornal do Morgans acumula e chega em cena', tag: 'trava no código', where: 'Notícias · deliverNewspaper · cena', desc: 'Notícia do mundo acumula fora de cena e chega pelo Jornal do Morgans em cena, em bloco; notícia não é só sobre o capitão e não se mistura com o diário.' },
  { id: 16, title: 'Rumor organizado e avançando', tag: 'trava no código', where: 'Rumores · brief · cena', desc: 'Ilha de rumor, evento e figura importante têm fonte, estado, risco e próximo passo; pelo menos um fio avança em cena, sem confirmar poder por boato.' },
  { id: 17, title: 'Cartaz vivo', tag: 'trava no código', where: 'saveBounty · jornal · caçadores', desc: 'Recompensa, apelido, erro da Marinha, região, caçador e tendência mudam com feito e jornal; cartaz novo/atualizado aparece quando o preço muda.' },
  { id: 18, title: 'Continuity conferida uma vez, bem', tag: 'brief/validação', where: 'getSceneBrief · publishScene', desc: 'Antes de publicar, uma conferência focada e completa do que a cena mexe e reconferência da jogada pendente; cena duplicada não passa por cima.' },
  { id: 19, title: 'Narração leve, direta e viva', tag: 'brief/validação', where: 'publishScene · cena', desc: 'Português atual, diálogo curto com humor/provocação, tripulação já agindo, objetivo claro no fim sem o narrador ler o objetivo e sem repetir o que as abas mostram.' },
  { id: 20, title: 'Escolha do capitão fresca, clara e coerente', tag: 'trava no código', where: 'publishScene · bateria · brief', desc: 'Toda opção avança o ponto atual com rumo, prioridade, risco e preço distintos; assunto resolvido não volta à mesa e não se reciclam as 3 cenas anteriores.' },
  { id: 21, title: 'Nome revelado atualiza a mesma ficha', tag: 'trava no código', where: 'banco de personagens · Códex', desc: 'Personagem revelado não ganha card duplicado; nome antigo vira histórico da mesma ficha, com rosto, idade, função e arco.' },
  { id: 22, title: 'Passado da tripulação no arco de cada um', tag: 'brief/validação', where: 'ficha · arcos de desenvolvimento', desc: 'Ficha da tripulação não despeja background; o passado de cada um é contado no arco dele, em cena. Habilidade tem origem, domínio, custo, limite e evolução.' },
  { id: 23, title: 'Impacto não é a fruta', tag: 'regra registrada', where: 'ficha do capitão · cena', desc: 'Técnica de combate corpo a corpo do capitão é separada da Fruta do Diabo; não cobra o custo da fruta.' },
  { id: 24, title: 'Item/poder com custo e limite', tag: 'regra registrada', where: 'ficha · itens · habilidades', desc: 'Manopla de energia tem superaquecimento, falha e limite. Nada vira poder grátis.' },
  { id: 25, title: 'Correções de continuidade travadas', tag: 'regra registrada', where: 'brief · relações · cena', desc: 'Recusa é limite do momento, nunca reset; intimidade fica implícita; pactos e escolhas já feitos nunca são desfeitos retroativamente.' },
  { id: 26, title: 'Idades e traços oficiais', tag: 'regra registrada', where: 'ficha · cartazes · imagens', desc: 'A idade do capitão é escolhida na criação e fica fixa; a de cada tripulante fica fixa quando ele entra no bando. As duas só andam no salto de tempo que o jogador escolher.' },
  { id: 27, title: 'Sem time skip sem ordem; recuperação custa', tag: 'brief/validação', where: 'cena · status · mundo', desc: 'Dia normal passa cena a cena; salto de tempo só com ordem expressa. Recuperar em ilha segura custa tempo, trabalho, berries e mundo andando.' },
  { id: 28, title: 'Bateria prova sistema em uso real', tag: 'trava no código', where: 'Conferência · bateria completa', desc: 'A cada 10 cenas e no fim do arco, a bateria exige os sistemas funcionando em cena/uso real, não só registro. Erro se corrige e se reporta.' },
  { id: 29, title: 'Encontro raro curto e protegido', tag: 'trava no código', where: 'encontros raros · publishScene', desc: 'Encontro raro dura 2–3 cenas, tem recarga/garantia, pausa e volta ao mesmo ponto, protege o clima e não vira missão infinita nem overpower.' },
  { id: 30, title: 'Memória em camadas e quem sabe o quê', tag: 'trava no código', where: 'brief · Estado do mundo · Códex', desc: 'Curto, médio e longo prazo, mundo e personagem com quem sabe/não sabe; escolha carregada atravessa arco e conflito é apontado.' },
  { id: 31, title: 'Banco geral separado do Códex', tag: 'trava no código', where: 'aba Banco · Códex', desc: 'Códex é enciclopédia da história; Banco guarda funções, sistemas, regras/travas, vozes, donos e configurações. Escolha e função travadas não somem nem misturam.' },
  { id: 32, title: 'Painel do capitão e Local atual', tag: 'trava no código', where: 'Jogar · Local atual', desc: 'Painel com ações autônomas e progresso; Local atual interativo liga pessoas, perigo, prazos e ações à cena, ficha e Códex, atualizado a cada cena.' },
  { id: 33, title: 'Voz única pt-BR por personagem', tag: 'trava no código', where: 'Banco de vozes · ficha · Ouvir a cena', desc: 'Somente pt-BR masculino/feminino em lista única. Narrador tem voz reservada. NPC novo nasce com voz única; trava anti-repetir/misturar impede clonar timbre.' }
];

const APP_FUNCTIONS_9 = [
  { name: 'Ouvir a cena', status: 'em uso', where: 'Jogar · cena ativa', desc: 'Narração na voz reservada do narrador e cada fala na voz única do personagem via sintetizador pt-BR do navegador com ritmo e entonação.' },
  { name: 'Ouvir amostra da voz', status: 'em uso', where: 'Tripulação/Códex · ficha · Banco de dados', desc: 'Frase de teste configurável sintetizada na voz da ficha; qualquer voz livre pode ser ouvida antes de ganhar dono.' },
  { name: 'Casting um a um por personagem', status: 'em uso', where: 'Banco de dados · Vozes · ficha do personagem', desc: 'Uma voz escolhida para cada personagem por arquétipo, idade, gênero e alcance; vínculo único travado.' },
  { name: 'Biblioteca de vozes pt-BR (1.050+)', status: 'em uso', where: 'Banco de dados · Vozes', desc: 'Mais de 1.050 vozes pt-BR (masculinas e femininas) com motor neural/WAV local (/api/tts), narrador masculino épico, prioridade Jhon e Hiro e vínculo automático pela ficha.' },
  { name: 'Trava anti-repetir/misturar', status: 'em uso', where: 'Banco de dados · Trava · toda atribuição de voz', desc: 'Um dono por voz e uma voz-base por personagem: voz com dono não vai para outro, narrador reservado e toda recusa/recast fica no log.' },
  { name: 'Estado do mundo (escolhas carregadas)', status: 'em uso', where: 'Mundo · Estado do mundo', desc: 'Tiles de escolha com consequência e origem, validador de conflito e memória longa lendo as escolhas antes de cada cena.' },
  { name: 'Encontros raros e outras tripulações', status: 'em uso', where: 'Mundo · Eventos e encontros raros', desc: 'Encontros com roteiro fechado de 2–3 cenas, recarga, piedade e garantia; 10 tripulações Supernova e outras rivais com fama.' },
  { name: 'Mesa do Mestre e bateria de testes', status: 'em uso', where: 'Mundo / Mesa do Mestre · Conferência', desc: 'Checklist de sessão, memória vetorial híbrida, exportações (.md e .json) e bateria completa automática a cada 10 cenas.' },
  { name: 'Códex — enciclopédia do jogo', status: 'em uso', where: 'Códex · enciclopédia do jogo', desc: 'Biblioteca única da história: personagens, ilhas, itens, poderes, frutas, cenas gravadas e arcos. A máquina mora no Banco.' }
];

// 1.054 vozes PT-BR (14 Flagship [Narrador Masculino Épico + Jhon Capitão + Hiro + Kitsune + Kokoro + Piper] + 1.040 Perfis Neurais/Acústicos PT-BR)

const ATLAS_GOVERNMENTS = [
  'Prefeitura do cais','Realeza local','Posto da Marinha','Piratas no porto',
  'Território de Corsário do Governo','Território de Imperador','Conselho da ilha',
  'Templo/ordem antiga','Empresa/companhia','Guilda','Ninguém manda direito','Poder dividido'
];
const ATLAS_POSTURES = ['Aliada','Amigável','Neutra','Desconfiada','Hostil','Proibida'];
const ATLAS_MARINE_STANCES = ['Aliadas da Marinha','Toleram','Neutras','Odeiam a Marinha','Proibidas para uniforme','Em conflito'];

let atlasFilter = {
  q: '', status: 'todas', region: 'todas', danger: 'todos',
  posture: 'todas', marine: 'todas', gov: 'todos', corruption: 'todas', prosperity: 'todas', page: 1
};
let activeSubPlaceIdx = 0;

function stableHashNum(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

// ========
// ILHA COM MEMÓRIA (ideias do jogo anterior): postura, quem sofreu, quem ganhou, o que ajuda e o que
// atrapalha, tirados do que aconteceu lá. Histórico em enginesV6.living.islandLog (UVP_LIVING_WORLD).
// ========
const ISLAND_LOG_RULES = Object.freeze({ kept: 12, shown: 6 });

/** Postura da ilha pela reputação do bando ali (a primeira faixa que serve vale). */
const ISLAND_POSTURE_STEPS = Object.freeze([
  Object.freeze({ min: 40, posture: 'Aliada', why: 'A ilha deve muito ao bando e não esconde.' }),
  Object.freeze({ min: 15, posture: 'Amigável', why: 'Gente daqui já viu o bando ajudar.' }),
  Object.freeze({ min: -10, posture: 'Neutra', why: 'O bando ainda não pesou na vida da ilha.' }),
  Object.freeze({ min: -30, posture: 'Desconfiada', why: 'Falam baixo quando o bando passa.' }),
  Object.freeze({ min: -60, posture: 'Hostil', why: 'A ilha guarda mágoa do que o bando fez.' }),
  Object.freeze({ min: -Infinity, posture: 'Proibida', why: 'Ninguém aqui quer ver essa bandeira de novo.' })
]);

function islandPosture(rep) {
  const n = Number(rep) || 0;
  return ISLAND_POSTURE_STEPS.find(s => n >= s.min);
}

/**
 * O que a postura da ilha muda na prática (ADR 0021): preço no porto, quanto quem procura o bando consegue
 * de ajuda ali (pursuitMult) e se as portas fecham (closed: ninguém compra, vende nem conserta com o bando;
 * mantimento e barco continuam à venda, caros, para ninguém ficar preso na ilha).
 */
const ISLAND_WELCOME = Object.freeze({
  Aliada: Object.freeze({ priceMult: 0.85, pursuitMult: 0.25, closed: false, text: 'Preço de casa, e ninguém aqui aponta o bando para quem procura.' }),
  'Amigável': Object.freeze({ priceMult: 0.93, pursuitMult: 0.6, closed: false, text: 'Cobram um pouco menos e fingem não ver o bando quando perguntam.' }),
  Neutra: Object.freeze({ priceMult: 1, pursuitMult: 1, closed: false, text: 'Preço de todo mundo.' }),
  Desconfiada: Object.freeze({ priceMult: 1.1, pursuitMult: 1.2, closed: false, text: 'Cobram um pouco mais e reparam por onde o bando anda.' }),
  Hostil: Object.freeze({ priceMult: 1.3, pursuitMult: 1.5, closed: false, text: 'Cobram caro, e quem procura o bando acha quem fale.' }),
  Proibida: Object.freeze({ priceMult: 1.6, pursuitMult: 2, closed: true, text: 'Portas fechadas: só vendem comida e barco, e bem caro.' })
});

/** Reputação do bando numa ilha do atlas (função pura): a memória social guarda pelo código ou pelo local do Códex. */
function islandReputationIn(target, isl) {
  const rep = (target && target.enginesV6 && target.enginesV6.social && target.enginesV6.social.localReputation) || {};
  const keys = isl ? [isl.code].concat(isl.locId && isl.locId !== isl.code ? [isl.locId] : []) : [];
  return Math.max(-100, Math.min(100, keys.reduce((s, k) => s + (Number(rep[k]) || 0), 0)));
}

/** Quem sofre e quem ganha com cada tipo de acontecimento (atos do bando e passos de facção). */
const ISLAND_IMPACT = Object.freeze({
  'vitoria-marinha': ['A guarnição da Marinha.', 'Quem vivia com medo da ronda.'],
  'afundar-navio-marinha': ['A guarnição da Marinha.', 'Contrabandistas, com a rota menos vigiada.'],
  'base-atacada': ['O posto da Marinha e quem morava perto dele.', 'Quem tinha conta a acertar com o Governo.'],
  'fuga-prisao': ['Os carcereiros, que respondem pela fuga.', 'Os presos que aproveitaram a confusão.'],
  'resgate-preso': ['Os carcereiros, que respondem pela fuga.', 'Os presos que aproveitaram a confusão.'],
  salvamento: ['Quem tinha posto os civis em perigo.', 'As famílias salvas.'],
  'libertar-ilha': ['Quem mandava pela força.', 'O povo da ilha.'],
  'ataque-civis': ['Moradores que não tinham nada com isso.', 'Ninguém que durma bem.'],
  briga: ['O dono da taverna, com a mobília.', 'Quem apostou no lado certo.'],
  'entregar-procurado': ['O procurado entregue.', 'A Marinha do porto.'],
  'delatar-lacre': ['A célula do Lacre.', 'Mercadores honestos.'],
  'feito-tripulante': ['Ninguém.', 'A gente do porto.'],
  'ato-contra-governo': ['O Governo Mundial.', 'Quem esperava que alguém desafiasse o Governo.'],
  'aceitar-pacto': ['Quem confiava no bando contra o Governo.', 'O Governo Mundial.'],
  'arco1-fim': ['Quem mandava no porto antes.', 'A gente que embarcou com o bando.'],
  PATRULHA: ['Quem vive de contrabando.', 'Mercadores com papel em dia.'],
  BLOQUEIO: ['Mercadores e pescadores, sem rota.', 'Quem tem estoque para vender caro.'],
  TOMADA: ['Quem mandava antes.', 'O novo dono da ilha e os amigos dele.'],
  LEVANTE: ['Quem governa a ilha.', 'O povo, se aguentar.'],
  SABOTAGEM: ['Quem dependia do que foi quebrado.', 'O rival de quem foi sabotado.'],
  CACADA: ['O bando caçado.', 'Quem vende informação.'],
  LEILAO: ['Quem teve algo roubado para a mesa.', 'Os compradores.'],
  RECRUTAMENTO: ['Famílias que perderam braço em casa.', 'Quem procurava trabalho.'],
  'saque-mercante': ['Os donos da carga e quem esperava por ela.', 'O porão do bando.'],
  fuga: ['Quem contava com o bando para ficar de pé.', 'Quem pôs o bando para correr.'],
  promessa: ['Quem esperou e não foi atendido.', 'Ninguém.'],
  ajuda: ['Ninguém.', 'Moradores perto do cais.']
});

/** O que o bando pode fazer para melhorar ou piorar a relação com a ilha, pela postura dela. */
const ISLAND_ADVICE = Object.freeze({
  Aliada: ['Aparecer quando a ilha precisar.', 'Atacar civis: a confiança cai de uma vez.'],
  'Amigável': ['Salvar gente em perigo ou ajudar no porto.', 'Briga à toa e ataque a civis.'],
  Neutra: ['Ajudar moradores: o primeiro favor é o mais lembrado.', 'Deixar gente comum pagar pela briga do bando.'],
  Desconfiada: ['Favores pequenos, sem cobrar.', 'Outra briga na rua.'],
  Hostil: ['Tirar civis do perigo à vista de todos.', 'Qualquer ataque: a ilha já espera o pior.'],
  Proibida: ['Só um salvamento grande muda alguma coisa.', 'Voltar com a mesma bandeira e a mesma pressa.']
});

function enrichIslandMetadata(isl) {
  const h = stableHashNum(isl.code + '|' + isl.name);
  const visited = isIslandVisited(isl.code) || (state.currentIsland && state.currentIsland.code === isl.code);
  const revealed = (typeof isIslandRevealed === 'function') ? isIslandRevealed(isl.code) : visited;
  const sea = isl.sea || 'Mar do Leste';
  const baseDanger = sea === 'Novo Mundo' ? 4 : sea === 'Grande Linha' ? 3 : 1;
  // O perigo da ilha vai de 1 a 10 no catálogo; o atlas mostra em 5 estrelas (Mar do Leste fica em 1–3, Novo Mundo em 4–5).
  const danger = isl.danger ? Math.min(5, Math.max(1, Math.ceil(Number(isl.danger) / 2))) : Math.min(5, baseDanger + (h % (sea === 'Mar do Leste' ? 2 : 3)));
  const corruption = 15 + (h % 75);
  const prosperity = 20 + ((h >>> 3) % 70);
  const gov = isl.government || ATLAS_GOVERNMENTS[(h >>> 5) % ATLAS_GOVERNMENTS.length];
  // Postura, quem sofreu e quem ganhou saem do que o bando viveu na ilha (UVP_LIVING_WORLD.islandHistory).
  const hist = visited && window.UVP_LIVING_WORLD ? window.UVP_LIVING_WORLD.islandHistory(isl.code) : null;
  const posture = hist ? hist.posture : 'Neutra';
  const day = Number(state.worldDay) || 1;
  const talk = (state.rumors || []).find(r => r && r.islandCode === isl.code && r.spreadVersion && (Number(r.deliveryDay) || 0) <= day);
  const marineStance = ATLAS_MARINE_STANCES[(h >>> 9) % ATLAS_MARINE_STANCES.length];
  // "Rumores" é a ilha de que o bando já ouviu falar (boato entregue com o código dela), não um sorteio.
  const heard = !revealed && (state.rumors || []).some(r => r && r.islandCode === isl.code && (Number(r.deliveryDay) || 0) <= (Number(state.worldDay) || 1));
  const statusTag = visited ? 'Visitadas' : revealed ? 'Conhecidas' : heard ? 'Rumores' : (h % 3 === 0 ? 'No horizonte' : 'Bloqueadas');
  const corrTier = corruption < 35 ? 'baixa' : corruption < 65 ? 'media' : 'alta';
  const prospTier = prosperity < 40 ? 'pobres' : prosperity < 65 ? 'remediadas' : 'prosperas';
  const defaultPlaces = Array.isArray(isl.places) && isl.places.length
    ? isl.places
    : [
        { name: 'Cais & Porto', type: 'Porto', desc: `Amarração principal de ${isl.name}, onde notícias, suprimentos e navios chegam.` },
        { name: 'Praça Central', type: 'Praça', desc: `Ponto de encontro local, cartazes de procurados e boatos do dia.` },
        { name: 'Mercado Local', type: 'Mercado', desc: `Compra e venda de suprimentos (${(typeof getSeaEconomyMultiplier === 'function' ? getSeaEconomyMultiplier(sea) : 1).toFixed(2)}x de escala).` },
        { name: 'Oficina & Estaleiro', type: 'Oficina', desc: `Reparo de casco, velas e cordame sob preço da ilha.` },
        { name: 'Templo / Igreja', type: 'Templo', desc: `Refúgio silencioso e registro de memórias antigas de ${isl.name}.` }
      ];
  const baseMeta = {
    ...isl,
    visited, revealed, danger, corruption, prosperity, gov, posture, marineStance,
    statusTag, corrTier, prospTier,
    whoRules: `${gov} — autoridade efetiva de ${isl.name} sob cultura ${isl.culture || sea}.`,
    whoProfits: `Comércio local, oficinas de amarração e intermediários do porto (${prospTier === 'prosperas' ? 'margem alta' : 'margem apertada'}).`,
    whoSuffered: hist ? hist.suffered : 'O bando ainda não pisou aqui.',
    whoGained: hist ? hist.gained : 'O bando ainda não pisou aqui.',
    history: hist,
    localRumor: talk ? talk.spreadVersion : 'Nenhum boato de lá chegou ao navio.',
    lawAndPunishment: corruption < 35 ? `Regra firme: palavra cumprida e lei tabelada; suborno raramente escapa.` : corruption < 65 ? `Regra negociável: depende de quem vê e de quanto paga.` : `Lei do mais forte: cais caro e favor cobrado depois.`,
    dailyLife: `Rotina marcada por ${isl.culture || 'maré e comércio'}, clima ${isl.climate || 'marítimo'} e controle de ${gov}.`,
    economySummary: `Produção típica de ${isl.culture || sea}; compra e venda escalada pelo mar (${sea}).`,
    houseRules: `Frutas, Haki e poderes raros seguem o equilíbrio do mundo: no ${sea}, rumor não confirma poder.`,
    places: defaultPlaces
  };
  if (typeof window !== 'undefined' && window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.enrichEntity === 'function') {
    const bg = window.UVP_BACKGROUND_ENGINE.enrichEntity('island', baseMeta, { forGm: false });
    baseMeta.popInspiration = bg.popInspiration;
    baseMeta.bgOrigin = bg.origin;
    baseMeta.signatureTrait = bg.signatureTrait;
    baseMeta.bgHook = bg.hook;
    baseMeta.bgLoreSummary = bg.loreSummary;
    baseMeta.atmospherePalette = bg.atmospherePalette;
  }
  return baseMeta;
}

const PLACE_TEMPLATES_BY_ROLE = [
  { role: 'Porto & Chegada', names: ['Cais das Amarras', 'Píer da Maré Alta', 'Doca do Farol Velho', 'Ancoradouro de Pedra', 'Molhe dos Ventos', 'Cais de Sal e Piche'], danger: 'Baixo',
    bgFn: (m, nm) => `${nm} é a porta de entrada oficial de ${m.name}. O ar mistura salitre, madeira úmida e peixe fresco; carregadores, fiscais e marinheiros observam cada bandeira que cruza a linha do quebra-mar. Há décadas é o primeiro lugar onde boatos vindos do ${m.sea} chegam antes de subir ao centro.` },
  { role: 'Comércio & Mercado', names: ['Feira das Especiarias', 'Galeria dos Mercadores', 'Praça do Escambo', 'Mercado da Brisa', 'Bazar das Âncoras', 'Largo do Comércio'], danger: 'Baixo',
    bgFn: (m, nm) => `Erguido sob toldos gastos pelo sol de ${m.name}, ${nm} concentra a economia local (${m.economy}). Mercadores negociam mantimentos, cordas e peças sob o olhar atento de informantes e cobradores locais. Os preços oscilam rápido conforme boatos de tempestade ou patrulha.` },
  { role: 'Taverna & Rumores', names: ['Taverna do Timão Partido', 'Estalagem da Maré Negra', 'Balcão do Corvo Salgado', 'Cantina da Fumaça', 'Abrigo do Cabo', 'Casa do Copo Cheio'], danger: 'Médio',
    bgFn: (m, nm) => `Com mesas marcadas por facas e lampiões baixos, ${nm} é onde a tripulação descobre o que não sai nos cartazes oficiais de ${m.name}. Pescadores velhos, desertores e viajantes trocam histórias pela metade — metade verdade, metade exagero de bar.` },
  { role: 'Autoridade & Lei', names: ['Quartel da Guarda Local', 'Casa do Magistrado', 'Fortim da Baía', 'Posto de Vigilância', 'Torre da Bandeira', 'Câmara do Conselho'], danger: 'Médio',
    bgFn: (m, nm) => `Sede prática da autoridade em ${m.name} (${m.authority}), ${nm} vigia documentos, taxas portuárias e navios suspeitos. Muros reforçados e guardas disciplinados fazem do lugar um ponto perigoso para quem carrega recompensa alta ou contrabando.` },
  { role: 'Ofício & Estaleiro', names: ['Estaleiro das Quilhas Fortes', 'Oficina de Velame', 'Forja da Maré Quente', 'Pátio dos Carpinteiros', 'Casa dos Ferreiros', 'Barracão da Resina'], danger: 'Baixo',
    bgFn: (m, nm) => `O som constante de martelos e serragem define ${nm}, coração artesanal de ${m.name}. Mestres locais consertam cascos, velas e ferragens usando madeira e ligas típicas da ilha, mas costumam recusar serviço a quem não inspira confiança.` },
  { role: 'Mistério & História Antiga', names: ['Ruínas da Vigia Antiga', 'Santuário da Pedra Úmida', 'Capela Submersa', 'Memorial dos Náufragos', 'Arco das Runas Gasto', 'Torre Silenciosa'], danger: 'Médio',
    bgFn: (m, nm) => `Pouco visitado por turistas apressados, ${nm} preserva vestígios antigos da história de ${m.name}. Moradores evitam o local à noite por causa de correntes de ar frias, inscrições apagadas e relatos de figuras observando a costa.` },
  { role: 'Beco & Submundo', names: ['Beco da Lanterna Apagada', 'Passagem do Contrabando', 'Armazém Sem Placa', 'Viela das Correntes', 'Doca Oculta do Norte', 'Porão do Mercado'], danger: 'Alto',
    bgFn: (m, nm) => `Escondido fora das rotas patrulhadas de ${m.name}, ${nm} funciona apenas à base de senha e desconfiança. É ali que informações raras, mercadorias proibidas e encontros perigosos acontecem — sempre com risco real de emboscada.` }
];

function _hashPlaceSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || 'ilha');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

/** Papel de cada modelo de lugar (mesma ordem de PLACE_TEMPLATES_BY_ROLE): é o que a rotina dos NPCs usa. */
const PLACE_ROLE_IDS = Object.freeze(['porto', 'comercio', 'taverna', 'autoridade', 'oficio', 'misterio', 'beco']);
/** Como se pede o caminho de um lugar que ainda não se conhece. */
const PLACE_KINDS = Object.freeze({ porto: 'o cais', comercio: 'o mercado', taverna: 'uma taverna', autoridade: 'quem manda aqui', oficio: 'uma oficina', misterio: 'um lugar antigo', beco: 'os becos' });

/**
 * Esqueleto dos lugares de uma ilha (id, nome, papel, perigo), sem texto de fundo. Função pura pela
 * semente da ilha: mesmo código, mar e cultura, mesmos lugares. 6 ou 7 lugares (o 7º é o Beco).
 * @param {{code?: string, name?: string, sea?: string, culture?: string}} m ilha
 * @returns {Array<{id: string, name: string, role: string, roleId: string, danger: string, index: number}>}
 */
function islandPlaceSkeleton(m) {
  const key = m.code || m.name || 'ISL';
  let seed = _hashPlaceSeed(key + '|' + (m.sea || '') + '|' + (m.culture ? cultureSeedLabel(m.culture) : ''));
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
  const totalCount = 6 + (next() % 2); // 6 ou 7 locais distintos por ilha
  const out = [];
  for (let i = 0; i < totalCount; i++) {
    const k = i % PLACE_TEMPLATES_BY_ROLE.length;
    const tpl = PLACE_TEMPLATES_BY_ROLE[k];
    const baseName = tpl.names[next() % tpl.names.length];
    out.push({ id: `${key}-P${i + 1}`, name: baseName, role: tpl.role, roleId: PLACE_ROLE_IDS[k], danger: tpl.danger, index: i });
  }
  return out;
}

function generateDistinctIslandPlaces(m) {
  return islandPlaceSkeleton(m).map(sk => {
    const tpl = PLACE_TEMPLATES_BY_ROLE[sk.index % PLACE_TEMPLATES_BY_ROLE.length];
    const placeObj = {
      id: sk.id,
      name: sk.name,
      role: sk.role,
      danger: sk.danger,
      atmosphere: `${m.culture || 'Costeira'} · ${sk.role}`,
      alwaysKnown: sk.index === 0,
      background: tpl.bgFn(m, sk.name),
      desc: tpl.bgFn(m, sk.name)
    };
    if (typeof window !== 'undefined' && window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.enrichEntity === 'function') {
      const pbg = window.UVP_BACKGROUND_ENGINE.enrichEntity('subplace', Object.assign({}, placeObj, { sea: m.sea, culture: m.culture }), { forGm: false });
      placeObj.popInspiration = pbg.popInspiration;
      placeObj.bgOrigin = pbg.origin;
      placeObj.signatureTrait = pbg.signatureTrait;
      placeObj.bgHook = pbg.hook;
    }
    return placeObj;
  });
}

/**
 * Lugares de uma ilha, só leitura: todos, os já visitados e quantos faltam.
 * O porto de chegada conta como visitado só na ilha onde o navio está.
 * @param {object} m ilha do atlas
 * @returns {{code:string, all:object[], visitedPlaces:object[], hiddenCount:number}}
 */
function islandPlacesView(m) {
  const code = m.code || m.name || 'ISL';
  const all = generateDistinctIslandPlaces(m);
  const stored = (state.discoveredPlacesByIsland || {})[code];
  const seen = Array.isArray(stored) ? stored
    : (state.currentIsland && state.currentIsland.code === code) ? [arrivalRecord(all[0])] : [];
  const discMap = new Map(seen.map(d => [d.placeId, d]));
  const visitedPlaces = all.filter(p => discMap.has(p.id)).map(p => ({ ...p, ...discMap.get(p.id), visited: true }));
  return { code, all, visitedPlaces, hiddenCount: Math.max(0, all.length - visitedPlaces.length) };
}
function arrivalRecord(harbor) {
  return { placeId: harbor.id, visitedDay: state.worldDay || 1, visits: 1, source: 'Chegada' };
}

/** Registra a chegada: só o porto começa visitado. Repetir não muda nada. */
function recordIslandArrival(m) {
  const code = m.code || m.name || 'ISL';
  if (!state.discoveredPlacesByIsland || typeof state.discoveredPlacesByIsland !== 'object') state.discoveredPlacesByIsland = {};
  if (!Array.isArray(state.discoveredPlacesByIsland[code])) {
    state.discoveredPlacesByIsland[code] = [arrivalRecord(generateDistinctIslandPlaces(m)[0])];
    if (window.UVP_LIVING_WORLD) window.UVP_LIVING_WORLD.noteIsland(code, { text: 'O bando pisou aqui pela primeira vez.', ref: 'chegada' });
  }
}

/** Andar pela ilha: horas na primeira ida (é preciso achar o lugar) e nas outras, e o que o beco pode levar. */
const PLACE_VISIT = freezeDeep({ hours: { first: 2, again: 1 }, heatSeen: 3, heatStanding: -2, theft: { pct: 25, share: 0.05, max: 3000 } });

/** Marca a ida a um lugar da ilha e devolve o registro dele (visits conta as idas). */
function recordPlaceVisit(m, placeId) {
  recordIslandArrival(m);
  const list = state.discoveredPlacesByIsland[m.code || m.name || 'ISL'];
  let rec = list.find(d => d.placeId === placeId);
  if (rec) rec.visits = (Number(rec.visits) || 1) + 1;
  else { rec = { placeId, visitedDay: state.worldDay || 1, visits: 1, source: 'Andando pela ilha' }; list.push(rec); }
  return rec;
}

/**
 * Partes da ilha longe do cais: ruína, gruta e vila escondida. Cada uma custa dias e mantimentos, e só se
 * explora uma vez. `finds` diz o que ela rende (UVP_VOYAGE_ENGINE.explorePart paga pelos motores que já existem).
 * hours: 24 a 72 (UVP_WORLD_SIM.advanceHours). berries: faixa antes do ajuste de preço do mar.
 */
const ISLAND_PART_KINDS = Object.freeze({
  ruina: Object.freeze({
    label: 'Ruína', days: 2, suppliesPerDay: 4, finds: 'peca', berries: Object.freeze([3000, 9000]), hint: 'Dá para achar peça antiga e moeda velha.',
    names: Object.freeze(['Torre sem Telhado', 'Muralha Engolida', 'Colunas do Limo Verde', 'Forte dos Degraus Partidos', 'Aqueduto Quebrado', 'Salão das Colunas Caídas']),
    go: 'O mato fecha atrás de quem passa, e as pedras começam a ter canto reto.',
    after: 'No segundo dia, uma laje cede e mostra o que ninguém vinha buscar há muito tempo.'
  }),
  gruta: Object.freeze({
    label: 'Gruta', days: 1, suppliesPerDay: 3, finds: 'agua', berries: Object.freeze([4000, 12000]), hint: 'Dá para encher o barril e tirar o que a maré guardou.',
    names: Object.freeze(['Gruta da Maré Baixa', 'Boca do Eco', 'Gruta dos Morcegos Brancos', 'Fenda da Água Doce', 'Gruta do Teto Azul', 'Garganta Fria']),
    go: 'A entrada só aparece quando a água desce, e a lanterna mal alcança a parede do outro lado.',
    after: 'No fundo corre água doce, e a areia guarda o que muito naufrágio trouxe.'
  }),
  vila: Object.freeze({
    label: 'Vila escondida', days: 3, suppliesPerDay: 3, finds: 'gente', berries: Object.freeze([0, 0]), hint: 'Dá para conhecer gente que não aparece no porto.',
    names: Object.freeze(['Vila do Fim da Trilha', 'Aldeia das Portas Baixas', 'Vila das Lanternas Apagadas', 'Povoado do Vale Fechado', 'Aldeia do Poço Fundo', 'Vila dos Telhados de Folha']),
    go: 'A trilha some duas vezes, e na terceira há fumaça de cozinha no meio das árvores.',
    after: 'A porta demora a abrir. Quando abre, alguém já pôs mais um prato na mesa.'
  })
});

/**
 * As partes de uma ilha (1 a 3), sempre as mesmas para a mesma ilha (função pura).
 * @param {{code: string}} isl
 * @returns {Array<{id: string, kind: string, label: string, name: string, days: number, supplies: number, hint: string}>}
 */
function islandParts(isl) {
  if (!isl || !isl.code) return [];
  const h = _hashPlaceSeed('partes|' + isl.code);
  const kinds = Object.keys(ISLAND_PART_KINDS);
  const count = 1 + h % 3;
  const first = Math.floor(h / 3) % 3;
  return Array.from({ length: count }, (_, i) => {
    const kind = kinds[(first + i) % 3];
    const k = ISLAND_PART_KINDS[kind];
    return { id: kind, kind, label: k.label, name: k.names[_hashPlaceSeed(kind + '|' + isl.code) % k.names.length], days: k.days, supplies: k.days * k.suppliesPerDay, hint: k.hint };
  });
}

let tripSubTab = 'fichas';
let tripSearchQ = '';
let tripRelFilterPerson = 'todas';
let tripVidaCat = 'Todos';

let tripInvOnlyInUse = false;
let tripShipSub = 'estado';
let selectedCrewSheetName = null;

function ensureTripV2State() {
  if (!Array.isArray(state.crewLifeEvents)) state.crewLifeEvents = [];
  if (!Array.isArray(state.crewConvivencia)) state.crewConvivencia = [];
  if (!Array.isArray(state.crewTrainings)) state.crewTrainings = [];
  if (!Array.isArray(state.groupInventory)) state.groupInventory = [];
  migrateCrewRelations();
  if (!state.shipSystems || typeof state.shipSystems !== 'object') {
    state.shipSystems = {
      casco: { label: 'Casco e junta', val: state.meta.hull || 100, note: 'Estrutura principal do navio.', next: 'Conferir calafetagem em porto seguro.' },
      vela: { label: 'Vela e verga', val: 100, note: 'Velame principal e amarrações.', next: 'Revisar nós e vergas antes de tempestade.' },
      mantimentos: { label: 'Mantimentos', val: state.meta.supplies || 100, note: 'Rações secas e provisões de bordo.', next: 'Reabastecer conforme o mar atual.' },
      agua: { label: 'Água', val: 100, note: 'Barril principal e reserva selada.', next: 'Monitorar consumo em travessias longas.' },
      municao: { label: 'Munição e armas', val: 85, note: 'Pólvora seca e estoque controlado.', next: 'Manter longe de umidade e faíscas.' },
      reparo: { label: 'Reparo e melhorias', val: 40, note: 'Melhorias só com material, tempo e custo.', next: 'Aguardando projetos futuros da Inventora.' },
      postos: { label: 'Postos da tripulação', val: 100, note: 'Cada tripulante age por conta própria no seu posto.', next: 'Distribuir conforme o bando crescer.' }
    };
  }
  // Casco, vela e mantimentos do painel são espelhos dos donos (UVP_SLICES, módulo 01).
  if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);
}

/**
 * Habilidades do capitão na ficha: o poder escolhido na criação (afinidade e fruta, com estágio)
 * e a luta corpo a corpo. Nada de passado fixo: o resto vem da história.
 * @returns {object[]}
 */
/**
 * O que vence um sistema de poder, tirado das regras que o combate usa (matriz de natureza e
 * anulações). Sem anulação própria, diz a natureza que resiste ou que não há atalho.
 * @param {string} systemId id em POWER_SYSTEMS_12 ou 'akuma_no_mi'
 * @param {string|null} [fruitType] Logia, Paramecia ou Zoan
 */
function powerCounterText(systemId, fruitType) {
  const sys = POWER_SYSTEMS_12.find(s => s.id === systemId);
  const nature = sys ? sys.nature : AKUMA_POWER_SYSTEM.natureByType[fruitType] || null;
  const low = (n) => POWER_NATURES[n].label.toLowerCase();
  const parts = [];
  const nulls = Object.values(POWER_NULLIFIERS).filter(n => n.cancelsSystems.includes(systemId) || (nature && n.cancelsNatures.includes(nature))).map(n => n.label);
  if (nulls.length) parts.push('Anulado por ' + nulls.join(' ou ') + '.');
  if (nature) {
    const strong = Object.keys(POWER_NATURE_MATRIX).filter(a => (POWER_NATURE_MATRIX[a][nature] || 1) > 1).map(low);
    if (strong.length) parts.push('Sofre mais com ' + strong.join(' e ') + '.');
    const row = POWER_NATURE_MATRIX[nature] || {};
    const none = Object.keys(row).filter(t => row[t] === 0).map(low);
    const half = Object.keys(row).filter(t => row[t] > 0 && row[t] < 1).map(low);
    if (none.length) parts.push('Não alcança ' + none.join(' nem ') + '.');
    if (half.length) parts.push('Perde força contra ' + half.join(' e ') + '.');
  }
  if (systemId === 'akuma_no_mi' && fruitType === 'Logia') parts.push('Golpe de espírito toca o corpo de elemento.');
  return parts.join(' ') || 'Nada o anula: só o cansaço de quem usa.';
}

/** O que tira o valor de cada ofício a bordo. */
const CREW_CLASS_COUNTERS = Object.freeze({
  combatente: 'Inimigo que o aço não toca: o apoio dele em luta é só físico.',
  artilheiro: 'Luta em lugar fechado, onde canhão e pólvora não entram.',
  navegador: 'Bloqueio de rota: mapa bom não abre caminho fechado por navio.',
  inventor: 'Peça já quebrada: ele segura o desgaste, não ressuscita aço.',
  carpinteiro: 'Porto sem material e casco atingido mais rápido do que ele prega.',
  cozinheiro: 'Porão vazio: sem mantimento não há o que render.',
  medico: 'Sequela permanente e ferimento novo por cima do antigo.',
  timoneiro: 'Navio parado: ancorado, a manobra dele não vale nada.',
  vigia: 'Emboscada em terra e inimigo que já sabe onde o navio está.',
  musico: 'Tripulação faminta: música não enche barriga por muito tempo.',
  especialista: 'Problema fora do assunto que ele estudou.'
});

/** Imagem de uma afinidade: a escada de estágios dela no códex, que toda afinidade tem. */
function affinityPicture(sys) {
  return { kind: 'poder', data: { id: 'ESTAGIOS-' + sys.id, name: sys.label, look: sys.summary } };
}

/**
 * Habilidades de um tripulante com origem, custo, limite, contramedida e o que falta para crescer.
 * O ofício vem da classe e do treino; o poder, da afinidade dele. Só leitura.
 */
function crewMemberSkills(m) {
  const eng = window.UVP_CREW_ENGINE;
  const cls = eng.memberClass(m);
  const def = CREW_CLASSES.find(c => c.id === cls.classId);
  const training = eng.trainingOf(m.id);
  const skills = [];
  if (def) {
    skills.push({
      name: eng.crewClassText(m) || def.label, kind: 'Ofício', status: training.label,
      origin: m.joinedDay ? 'Trouxe o ofício para o navio no dia ' + m.joinedDay + '.' : 'Já sabia o ofício quando entrou no bando.',
      domain: def.duty,
      cost: 'Cada serviço gasta estamina (hoje: ' + Math.round(Number.isFinite(Number(m.stamina)) ? Number(m.stamina) : 100) + '%).',
      limit: 'Ferido grave rende metade; preso, não rende nada.',
      counter: CREW_CLASS_COUNTERS[def.id] || '',
      toEvolve: training.next ? 'Treinos: ' + training.points + '/' + training.next + ' para o próximo nível.' : 'Nível mais alto do ofício.',
      now: eng.memberWeight(m) > 0 ? 'Ativo' : 'Fora de serviço'
    });
  }
  const sys = m.affinityId ? POWER_SYSTEMS_12.find(s => s.id === m.affinityId) : null;
  if (sys) {
    const known = (state.npcs || []).find(n => n && (n.id === m.id || n.name === m.name) && n.stage) || null;
    const techs = known ? npcTechniques(known).filter(t => t.systemId === sys.id) : [];
    const stage = known ? POWER_STAGES.find(s => s.stage === known.stage) : null;
    const path = known ? npcPathOf(known) : null;
    skills.push({
      name: sys.label + (path ? ' · ' + path.name : ''), kind: 'Afinidade', status: stage ? 'Estágio ' + stage.stage + ' · ' + powerStageName(sys.id, stage.stage) : 'Afinidade revelada',
      origin: 'Tradição do mundo: ' + systemCultureName(sys),
      domain: techs.map(t => t.name).join(', ') || sys.summary,
      picture: affinityPicture(sys),
      cost: 'Gasta ' + sys.resource + '.', limit: (path ? path.limit + ' ' : '') + sys.weakness, counter: powerCounterText(sys.id, null),
      toEvolve: stage && stage.stage < POWER_STAGES.length ? 'Cresce com a história dele, até ' + powerStageName(sys.id, stage.stage + 1) + '.' : stage ? 'Estágio máximo.' : 'Mostra mais quando lutar ao lado do capitão.',
      now: eng.memberWeight(m) > 0 ? 'Ativo' : 'Fora de serviço'
    });
  }
  return skills;
}

/** A cultura de um sistema de poder, com o nome que ela tem no mundo (o nome da obra não vai para a tela). */
function systemCultureName(sys) {
  const byTradition = ['pirata_grand_sea', 'shinobi_selos', 'feiticaria_maldicoes', 'grimorio_arcano', 'laminas_almas', 'cacadores_nen', 'respiracao_forja', 'artes_marciais_ki', 'ferro_cicatriz', 'alquimia_troca', 'linhagem_mutante', 'vigilantes_sombras'];
  let index = byTradition.indexOf(String(sys && sys.tradition || ''));
  if (index < 0) {
    const universe = String(sys && sys.universe || '').toLowerCase();
    if (/one piece|pirata/.test(universe)) index = 0;
    else if (/naruto|shinobi/.test(universe)) index = 1;
    else if (/jujutsu/.test(universe)) index = 2;
    else if (/black clover|grim/.test(universe)) index = 3;
    else if (/bleach|lâmina/.test(universe)) index = 4;
    else if (/hunter|nen/.test(universe)) index = 5;
    else if (/demon|respira/.test(universe)) index = 6;
    else if (/dragon ball|ki/.test(universe)) index = 7;
    else if (/berserk|ferro/.test(universe)) index = 8;
    else if (/fullmetal|alquimia/.test(universe)) index = 9;
    else if (/x-men|marvel|mutante/.test(universe)) index = 10;
    else if (/dc|vertigo|detetive/.test(universe)) index = 11;
  }
  return cultureName(index >= 0 ? index : 0);
}

function captainSheetSkills() {
  const pe = (typeof window !== 'undefined') ? window.UVP_POWER_ENGINE : null;
  const sheet = pe && typeof pe.getPowerSheet === 'function' ? pe.getPowerSheet() : null;
  const ways = sheet ? [sheet.path, sheet.secondPath, sheet.birthright].filter(Boolean) : [];
  /** A próxima técnica da cultura que o treino vai abrir. */
  const nextLesson = (sy) => sy.techniques.filter(t => t.culture && !t.unlocked).sort((a, b) => a.opensAt - b.opensAt)[0] || null;
  const skills = (sheet ? sheet.systems : []).map(sy => ({
    name: sy.label + (sy.id === 'akuma_no_mi' ? (sheet.fruit && sheet.fruit.rank ? ' · Rank ' + sheet.fruit.rank : '') : ways.map(w => ' · ' + w.name).join('')),
    kind: sy.id === 'akuma_no_mi' ? 'Fruta do Diabo' : 'Afinidade',
    status: 'Estágio ' + sy.stage + ' · ' + sy.stageName,
    origin: sy.universe ? 'Tradição do mundo: ' + systemCultureName(sy) : 'Fruta comida pelo capitão',
    domain: sy.techniques.filter(t => t.unlocked).map(t => t.name + (t.rank ? ' (' + t.rank + ')' : '')).join(', ') || 'Nenhuma técnica liberada ainda',
    cost: 'Gasta ' + sy.resource + ' (' + sy.energy + '/' + sy.maxEnergy + ')',
    limit: (sy.id === 'akuma_no_mi' ? [] : ways.map(w => w.limit)).concat(sy.weakness || 'Limite revelado em cena.').join(' '),
    counter: powerCounterText(sy.id, sheet.fruit ? sheet.fruit.type : null),
    toEvolve: (sy.nextStageXp ? 'Maestria ' + sy.xp + '/' + sy.nextStageXp + ' para o próximo estágio.' : 'Estágio máximo.')
      + (sy.gate ? ' ' + sy.gate.text + ' (Vencer com o poder alguém de rank ' + sy.gate.minRank + ' ou mais, ou ter aula com um mestre no topo do estágio: ' + sy.gate.lessons + ' de ' + sy.gate.lessonsNeeded + ' dias.)' : '')
      + (nextLesson(sy) ? ' Próxima técnica: ' + nextLesson(sy).name + ', com maestria ' + nextLesson(sy).opensAt + '.' : ''),
    lessons: sy.techniques.filter(t => t.culture && t.unlocked).map(t => ({ name: t.name, rank: t.rank, effect: t.effect, sign: t.sign, limit: t.limit, counter: t.counter })),
    picture: sy.id === 'akuma_no_mi' ? { kind: 'item', data: { name: (sheet.fruit && sheet.fruit.name) || sy.label, kind: 'Fruta do Diabo' } } : affinityPicture(POWER_SYSTEMS_12.find(x => x.id === sy.id)),
    now: 'Ativo'
  }));
  if (sheet && sheet.pact) {
    const pact = powerPactOf(sheet.affinityId);
    skills.push({ name: sheet.pact.name, picture: { kind: 'poder', data: { id: pact.id, name: pact.name, look: pact.offer } }, kind: 'Pacto', status: 'Selado', origin: 'Aceito no dia ' + sheet.pact.day + ', quando não havia mais o que perder.', domain: pathTechniques(pact).map(t => t.name).join(', '), cost: 'Uma parte da reserva de energia, para sempre.', limit: sheet.pact.price, counter: '', toEvolve: 'Pacto não cresce. Ele cobra.', now: 'Ativo' });
  }
  skills.push({ name: 'Combate Corpo a Corpo', kind: 'Técnica', status: 'Em formação', origin: 'Treino e briga de convés.', domain: 'Base física, separada dos poderes.', cost: 'Fôlego e desgaste físico.', limit: 'Cansaço e lesões reduzem a força.', counter: 'Corpo intangível e entidade amaldiçoada não sentem o punho.', toEvolve: 'Refinar a luta em cena.', now: 'Ativo' });
  return skills;
}

function getAllSheetMembers() {
  const capName = (state.meta && state.meta.captainName) ? state.meta.captainName : 'Capitão';
  const cap = {
    name: capName,
    epithet: crewDisplayName(),
    role: 'Capitão Pirata',
    age: (state.captainCanon && state.captainCanon.age) || null,
    race: captainRace(),
    element: elementOf(state.captainCanon && state.captainCanon.element),
    bounty: (state.meta && (state.meta.totalBounty ?? state.meta.bounty)) || 0,
    personality: (state.captainCanon && state.captainCanon.description) || 'Definida pelas escolhas na história.',
    want: 'Liberdade no mar.',
    limit: 'Sem profecia nem linhagem especial: cresce pelo que faz.',
    disagree: 'Escuta a tripulação e respeita limites individuais.',
    isCaptain: true,
    skills: captainSheetSkills()
  };
  const crewEngine = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
  const recruited = (state.crew || []).map(c => {
    const genius = crewTemperament(c);
    return ({
    id: c.id,
    name: c.name,
    epithet: c.epithet || '',
    rare: Boolean(c.rare),
    role: (crewEngine ? crewEngine.crewClassText(c) : '') || c.role || 'Tripulante',
    classId: crewEngine ? crewEngine.memberClass(c).classId : null,
    age: c.age || 19,
    bounty: c.bounty || 0,
    bond: crewBondLabel(crewRelationOf(capName, c.name)),
    stamina: Number.isFinite(Number(c.stamina)) ? Number(c.stamina) : 100,
    genius: genius.label,
    personality: genius.personality,
    want: c.want || genius.want,
    limit: c.limit || genius.limit,
    disagree: c.disagree || genius.disagree,
    isCaptain: false,
    skills: crewEngine ? crewMemberSkills(c) : []
  });
  });
  return [cap, ...recruited];
}

const MYTHIC_FRUITS_200 = FRUITS_CATALOG.slice(38, 238);

function ensureMythicFruits200() {
  if (typeof FRUITS_CATALOG !== 'undefined') {
    const existing = new Set(FRUITS_CATALOG.map(f => f.name));
    MYTHIC_FRUITS_200.forEach(mf => {
      if (!existing.has(mf.name)) {
        FRUITS_CATALOG.push(mf);
        existing.add(mf.name);
      }
    });
  }
  if (state && Array.isArray(state.fruits)) {
    const stNames = new Set(state.fruits.map(f => f.name));
    MYTHIC_FRUITS_200.forEach(mf => {
      if (!stNames.has(mf.name)) {
        state.fruits.push(mf);
        stNames.add(mf.name);
      }
    });
  }
}

// ========
// CATÁLOGO EXPANDIDO: 140+ AKUMA NO MI CANÔNICAS DE ONE PIECE
// ========
const CANON_FRUITS_140 = FRUITS_CATALOG.filter(f => f.origin === 'Canônica (One Piece)');

function ensureCanonFruits140() {
  // As frutas canônicas já estão no catálogo (códex único); um save antigo ganha as que ainda não tem.
  let added = 0;
  CANON_FRUITS_140.forEach(f => {
    const key = f.name.toLowerCase();
    if (state && Array.isArray(state.fruits) && !state.fruits.some(sf => sf.name.toLowerCase() === key)) {
      state.fruits.push(Object.assign({}, f));
      added++;
    }
  });
  if (added) applyRankScaleToCatalogs([state.fruits]);
}

const JUTSUS_CATALOG_3000 = codexColecao('JUTSUS_CATALOG_3000');

function capturePrisonerFromStory(info) {
  if (!info || !info.name || !info.sceneId) {
    if (typeof showToast === 'function') showToast('Bloqueado: prisioneiros só entram na lista a partir de uma cena real da história.', 'warn');
    return null;
  }
  if (!Array.isArray(state.prisonersList)) state.prisonersList = [];
  const rec = ensureLivingProfile({
    id: 'pr-' + Date.now(),
    name: String(info.name).trim(),
    role: info.role || 'Prisioneiro de cena',
    sea: info.location || state.meta.location,
    capturedInScene: info.sceneId,
    capturedDay: state.worldDay || 1,
    reason: info.reason || 'Capturado durante evento narrativo.',
    status: `A bordo (-1 comida/dia · Cena ${info.sceneId})`
  }, info.name, info.role || 'Prisioneiro', info.location || state.meta.location);
  state.prisonersList.unshift(rec);
  addLedger('PRISIONEIRO', `${rec.name} capturado pela história (${info.sceneId}).`);
  if (typeof saveState === 'function') saveState();
  return rec;
}

// ========
// BANDO, PREÇOS E BOATOS: contas usadas pelas telas e pelos motores
// ========

// 16-20: Economia & Comércio
function pro50SeaInflationIndex(sea) {
  const s = String(sea || state.meta.sea || 'Mar do Leste').toLowerCase();
  if (s.includes('novo mundo')) return 2.8;
  if (s.includes('grande linha')) return 1.8;
  if (s.includes('mar do norte') || s.includes('mar do sul') || s.includes('mar do oeste')) return 1.15;
  return 1.0;
}

function pro50DistortRumor(text, hop) {
  const h = Math.max(1, Number(hop || 1));
  if (h === 1) return text;
  if (h === 2) return `Dizem no cais que ${midSentence(text)}`;
  const t = String(text || '').trim();
  return `Boato exagerado nas tavernas: "${t.length > 72 ? t.slice(0, 72).replace(/\s+\S*$/, '') + '...' : t}"`;
}
function pro50BountyResponseTier(totalBounty) {
  const b = Number(totalBounty || 0);
  if (b < 30000000) return 'Patrulha Local';
  if (b < 100000000) return 'Esquadrão de Caça';
  if (b < 500000000) return 'Vice-Almirante';
  return 'Mobilização de Alto Escalão';
}
function pro50LogOffscreenClash(summary) {
  if (!Array.isArray(state.offscreenClashes)) state.offscreenClashes = [];
  state.offscreenClashes.unshift({ summary, day: state.worldDay || 1 });
  if (state.offscreenClashes.length > SAVE_TRIM_RULES.clashesKept) state.offscreenClashes.length = SAVE_TRIM_RULES.clashesKept;
  return true;
}

// 26-30: Tripulação & Navio
function pro50CalcCrewCohesion() {
  const crew = state.crew || [];
  if (!crew.length) return 100;
  const avg = crew.reduce((s, c) => s + Number(c.morale ?? 80), 0) / crew.length;
  // Músico e cozinheiro a bordo seguram o moral (CREW_CLASSES.*.moraleBonus).
  const bonus = (typeof window !== 'undefined' && window.UVP_CREW_ENGINE) ? window.UVP_CREW_ENGINE.getCrewModifiers().moraleBonus : 0;
  return Math.max(0, Math.min(100, Math.round(avg + bonus)));
}
function pro50CalcDailySupplyBurn() {
  const crewN = (state.crew || []).length;
  const prisN = (state.prisonersList || []).length;
  return { crew: crewN, prisoners: prisN, dailyUnits: crewN + prisN };
}

// 31-35: Interface & Acessibilidade
function pro50InitKeyboardNav() {
  if (typeof window === 'undefined' || window.__pro50KbBound) return;
  window.__pro50KbBound = true;
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k') { e.preventDefault(); openQuickFinderModal(); return; }
    // Com uma janela aberta, os atalhos da tela de trás não respondem.
    if (hasOpenDialog()) return;
    if (e.key === '?' && !/input|textarea|select/i.test((e.target && e.target.tagName) || '')) { if (typeof openShortcutsModal === 'function') openShortcutsModal(); return; }
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test((e.target && e.target.tagName) || '')) { if (typeof toggleCinematicReadingMode === 'function') { toggleCinematicReadingMode(); if (typeof renderJogar === 'function') renderJogar(); } return; }
    if (e.altKey && /^[1-9]$/.test(e.key)) {
      const tabs = document.querySelectorAll('.tab-btn:not(.gm-only)');
      const idx = parseInt(e.key, 10) - 1;
      if (tabs[idx] && tabs[idx].click) tabs[idx].click();
    }
  });
}

// Expansão estruturada (originais + variações táticas) para um acervo robusto (120 técnicas únicas)
const JUJUTSU_CATALOG = codexColecao('JUJUTSU_CATALOG');

// ========
// SISTEMAS UNIVERSAIS DE PODER: HAKI (ESTÁGIOS), RESPIRAÇÃO, NEN & KI
// Somente leitura — progressão exclusiva em arcos da história (trava Mar do Leste).
// ========
const UNIVERSAL_POWERS_4 = codexColecao('UNIVERSAL_POWERS_4');

// Implementações (1-50)
/** Lojas do banco único de saves (UVP_SAVE_KEYS, em 01). */
function adb50GetStoreNames() { return [UVP_SAVE_KEYS.idbStore]; }
/** Descreve o banco IndexedDB único e as chaves de save em uso. */
function adb50DescribeDb() {
  return {
    supported: typeof indexedDB !== 'undefined' && Boolean(indexedDB),
    name: UVP_SAVE_KEYS.idbName,
    stores: adb50GetStoreNames(),
    mainKey: UVP_SAVE_KEYS.main,
    lastGoodKey: UVP_SAVE_KEYS.lastGood,
    slotKeys: (APP_CONFIG.saveSlots || UVP_SAVE_KEYS.defaultSlots).map(n => UVP_SAVE_KEYS.slot(n))
  };
}
function adb50VerifyLedgerChain() {
  const ledger = state.ledger || [];
  let broken = 0;
  for (let i = 1; i < ledger.length; i++) {
    if (ledger[i - 1].prevHash && ledger[i].hash && ledger[i - 1].prevHash !== ledger[i].hash) broken++;
  }
  return { ok: broken === 0, entries: ledger.length, broken };
}
function adb50EnsureTopButton() {
  if (typeof document === 'undefined' || !document.body || document.getElementById('adb50-top-btn')) return false;
  const b = document.createElement('button');
  b.id = 'adb50-top-btn';
  b.type = 'button';
  b.textContent = '↑ Topo';
  b.className = 'px-2.5 py-1.5 rounded-full bg-slate-900/90 border border-amber-500/50 text-amber-200 text-xs shadow';
  b.onclick = () => { if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' }); };
  document.body.appendChild(b);
  // O botão só aparece depois de rolar mais de uma tela: no topo ele não serve e cobre o texto.
  if (typeof window !== 'undefined' && window.addEventListener) {
    const sync = () => { b.hidden = (window.scrollY || 0) < window.innerHeight; };
    window.addEventListener('scroll', sync, { passive: true });
    sync();
  }
  return true;
}
function adb50AuditAllDuplicates() {
  const check = (arr, k) => {
    const seen = new Set(); let dup = 0;
    (arr || []).forEach(x => { const v = String(x[k] || '').toLowerCase(); if (seen.has(v)) dup++; else seen.add(v); });
    return dup;
  };
  const d = {
    jutsus: check(typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : [], 'name'),
    jujutsu: check(typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : [], 'name'),
    fruits: check(typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : [], 'name'),
    powers4: check(typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : [], 'id')
  };
  return { ...d, totalDuplicates: d.jutsus + d.jujutsu + d.fruits + d.powers4, ok: (d.jutsus + d.jujutsu + d.fruits + d.powers4) === 0 };
}

let mobProState = {
  enabled: true,
  fontSize: 'M',
  compactPageSize: 8,
  showThumbBar: true,
  filterGroup: 'Todos',
  q: '',
  online: typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
  lastBgSaveTs: null
};

function mobProSetFontSize(size) {
  const s = ['P', 'M', 'G'].includes(String(size).toUpperCase()) ? String(size).toUpperCase() : 'M';
  mobProState.fontSize = s;
  if (typeof document !== 'undefined' && document.body && document.body.classList) {
    document.body.classList.remove('mob-font-p', 'mob-font-m', 'mob-font-g');
    document.body.classList.add('mob-font-' + s.toLowerCase());
  }
  return s;
}

/** Marca na barra de baixo o pilar da aba aberta (chamado sempre que a aba troca). */
function mobProSyncThumbBar(tabId) {
  const bar = document.getElementById('mob-thumb-bar');
  if (!bar || !bar.querySelectorAll) return;
  const pillarOf = (tab) => (window.UVP_ARCH_CORE ? window.UVP_ARCH_CORE.resolveRoute(tab).pillar : tab);
  bar.querySelectorAll('button').forEach(b => {
    const on = pillarOf(b.dataset.mobtab) === pillarOf(tabId);
    b.classList.toggle('mob-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}

/** Ordem do rodapé: Mapa, Bando, Aventura (no centro), Diário e Capitão. */
const MOB_DOCK = Object.freeze(['mundo', 'tripulacao', 'jogar', 'campanha', 'poderes']);

/** Desenha a barra de baixo com os mesmos pilares e nomes do topo (UVP_ARCH_CORE.PILLARS). */
function mobProEnsureThumbBar() {
  if (typeof document === 'undefined' || !document.body || !window.UVP_ARCH_CORE) return false;
  let bar = document.getElementById('mob-thumb-bar');
  if (!mobProState.showThumbBar) { if (bar && bar.remove) bar.remove(); return false; }
  // Rodapé de jogo (redesign de 30/12): cinco botões grandes, com a Aventura no centro. Códex e Mesa ficam no menu.
  const pillars = MOB_DOCK.map(id => window.UVP_ARCH_CORE.pillars.find(p => p.id === id)).filter(Boolean);
  const drawn = pillars.map(p => p.id).join(' ');
  if (!bar) {
    bar = document.createElement('nav');
    bar.id = 'mob-thumb-bar';
    bar.setAttribute('aria-label', 'Navegação principal');
    document.body.appendChild(bar);
    document.body.classList.add('mob-thumb-on');
  }
  if (bar.dataset.pillars === drawn) return true;
  bar.dataset.pillars = drawn;
  bar.style.gridTemplateColumns = `repeat(${pillars.length}, minmax(0, 1fr))`;
  bar.innerHTML = pillars.map(p =>
    `<button type="button" data-mobtab="${p.defaultTab}"${p.id === 'jogar' ? ' class="uvp-dock-main"' : ''}><i data-lucide="${p.icon}" aria-hidden="true"></i><span>${p.label}</span></button>`
  ).join('');
  // Tocar no pilar já aberto leva ao alto da tela (jumpToTab rola para o topo).
  bar.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => jumpToTab(btn.dataset.mobtab)));
  mobProSyncThumbBar(_uvpGetActiveTab());
  if (window.lucide) lucide.createIcons();
  return true;
}

function mobProBindLifecycle() {
  if (typeof window === 'undefined' || window.__mobProBound) return false;
  window.__mobProBound = true;
  rememberStoredSave();
  window.addEventListener('online', () => { mobProState.online = true; });
  window.addEventListener('offline', () => { mobProState.online = false; });
  window.addEventListener('pagehide', () => {
    mobProState.lastBgSaveTs = Date.now();
    saveStateOnLeave();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      mobProState.lastBgSaveTs = Date.now();
      saveStateOnLeave();
    }
  });
  return true;
}

const APP_CONFIG = Object.freeze({
  version: '4.0.0',
  schemaVersion: 4,
  maxBackups: 10,
  saveSlots: [1, 2, 3],
  eastBlueMaxRarity: 'Incomum',
  shipMaxCapacity: 12
});

// Bloco 1: EventBus, SemVer, Formatadores & DeepFreeze
/**
 * Apelido do barramento único de domínio (UVP_EVENT_BUS, 12): quem ouve recebe só o conteúdo.
 * Antes da carga do 12 a inscrição espera na fila UVP_BUS_PENDING_SUBSCRIPTIONS.
 */
const AppEventBus = (() => {
  const withBus = (fn) => {
    if (window.UVP_EVENT_BUS) fn(window.UVP_EVENT_BUS);
    else (window.UVP_BUS_PENDING_SUBSCRIPTIONS = window.UVP_BUS_PENDING_SUBSCRIPTIONS || []).push(fn);
  };
  return Object.freeze({
    /** @returns {() => void} cancela a inscrição */
    on(type, fn) {
      let off = null;
      let cancelled = false;
      withBus(bus => { if (!cancelled) off = bus.on(type, evt => fn(evt ? evt.payload : undefined), { engine: 'AppEventBus' }); });
      return () => { cancelled = true; if (off) off(); };
    },
    emit(type, payload) { withBus(bus => { bus.emit(type, payload, { sourceEngine: 'AppEventBus' }); }); }
  });
})();
function formatBerries(v) { return `${Number(v || 0).toLocaleString('pt-BR')} B$`; }

// Bloco 2: Save Slots (1/2/3), Sanitização Anti-__proto__, CSV Ledger & Repair
function sanitizeImportedObject(raw) {
  const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const clean = (v) => {
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') {
      const out = {};
      Object.keys(v).forEach(k => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        out[k] = clean(v[k]);
      });
      return out;
    }
    return v;
  };
  return clean(obj);
}
/** Lista os slots de save (delegado a UVP_PERSISTENCE, dono único do formato). */
function listSaveSlots() { return UVP_PERSISTENCE.listSlots(); }
/** Grava o estado atual no slot (delegado a UVP_PERSISTENCE). */
function saveToCampaignSlot(slot) { return UVP_PERSISTENCE.saveSlot(slot); }
function exportLedgerCsv() {
  const rows = [['Hash', 'Tipo', 'Resumo']];
  (state.ledger || []).forEach(l => rows.push([l.hash || '', l.type || l.kind || '', String(l.text || l.msg || '').replace(/"/g, '""')]));
  return rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
}

// Bloco 3: Narrativa & Continuidade (Promessas, Dívidas Morais, Coerência de Viagem, Recap)
function getPreviousEpisodeRecap() {
  const arch = state.sceneArchive || [];
  if (!arch.length) return 'Nenhuma cena arquivada ainda — campanha pronta para começar no Dia 1.';
  const last = arch[0];
  return `Anteriormente (Dia ${last.day || 1}): ${last.title || last.id} — ${last.outcome || last.premise || ''}`;
}
function getPendingLivingWorldSummary() {
  return {
    promisesOpen: (state.promises || []).filter(p => p.status === 'aberta').length,
    prisoners: (state.prisonersList || []).length,
    delayed: (state.delayedConsequences || []).filter(d => d.status === 'aguardando').length
  };
}

// Bloco 4: Mundo, Atlas & Geografia (Tempo de Viagem, Clima 3 Dias, Horário, Visitas, Taxa Portuária)
function estimateTravelDays(distanceNm, shipSpeedKnots, weatherFactor) {
  const spd = Math.max(2, Number(shipSpeedKnots || 6) * Number(weatherFactor || 1));
  return Math.max(1, Math.ceil(Number(distanceNm || 60) / (spd * 12)));
}
function getLocalTimePhase(hour) {
  const h = ((Number(hour || 12) % 24) + 24) % 24;
  if (h < 6) return 'Madrugada';
  if (h < 12) return 'Manhã';
  if (h < 18) return 'Tarde';
  return 'Noite';
}

// Bloco 5: Tripulação, NPCs & Navio (Capacidade, Enfermaria, Munição, Saúde do Bando)
function checkShipCrewCapacity() {
  const used = (state.crew || []).length + (state.prisonersList || []).length;
  return { used, max: APP_CONFIG.shipMaxCapacity, overloaded: used > APP_CONFIG.shipMaxCapacity };
}

function getCrewHealthSummary() {
  const cap = checkShipCrewCapacity();
  const supply = typeof pro50CalcDailySupplyBurn === 'function' ? pro50CalcDailySupplyBurn() : { dailyUnits: cap.used };
  const daysFood = supply.dailyUnits > 0 ? Math.floor(Number(state.meta.supplies || 0) / supply.dailyUnits) : 999;
  return {
    crewCount: (state.crew || []).length,
    prisoners: (state.prisonersList || []).length,
    cohesion: typeof pro50CalcCrewCohesion === 'function' ? pro50CalcCrewCohesion() : 100,
    capacity: cap,
    foodDaysEstimate: daysFood
  };
}

// ========
// ECONOMIA, MAPA, LEITURA E CRÔNICA: funções das telas
// ========

// Bloco 6: Economia, Espólio, Runway 7 dias, Lista de Desejos & Resumo Econômico
function splitLootFairly(totalBerries, crewCount) {
  const tot = Math.max(0, Number(totalBerries || 0));
  const shipShare = Math.round(tot * 0.30);
  const captainShare = Math.round(tot * 0.25);
  const rem = tot - shipShare - captainShare;
  const n = Math.max(1, Number(crewCount || 1));
  return { total: tot, shipShare, captainShare, perMember: Math.floor(rem / n), crewCount: Number(crewCount || 0) };
}
function checkSevenDayRunway(dailyCost) {
  const need = Math.max(0, Number(dailyCost || 0)) * 7;
  const have = Number((state.meta && state.meta.berries) || 0);
  return { ok: have >= need, need, have, deficit: Math.max(0, need - have) };
}

function getSeaEconomySummary() {
  const sea = (state.meta && state.meta.sea) || 'Mar do Leste';
  const inf = typeof pro50SeaInflationIndex === 'function' ? pro50SeaInflationIndex(sea) : 1.0;
  const runway = checkSevenDayRunway(250);
  return { sea, inflation: inf, runway, wishlistCount: (state.wishlist || []).length };
}

function validateAllPowerCostsAndLimits() {
  const check = (arr) => (arr || []).filter(x => !x.cost || !x.limit).length;
  const missing = {
    jutsus: check(typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []),
    jujutsu: check(typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []),
    powers4: check(typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : [])
  };
  return { ...missing, totalMissing: missing.jutsus + missing.jujutsu + missing.powers4, ok: (missing.jutsus + missing.jujutsu + missing.powers4) === 0 };
}

/** Nome de cada nível (0 a 5) da vigilância da Marinha. */
const MARINE_HEAT_LABELS = Object.freeze(['Invisível', 'Vigilância Local', 'Alerta Costeiro', 'Patrulha Dupla', 'Fragata em Caçada', 'Buster Call / Almirante']);
/** Modo mestre: mostra a Mesa Mestre e os comandos que mexem no mundo por fora da história. Quem joga não vê nada disso. */
let gmMode = false;
/** Telas de quem mestra: catálogos crus, regras, testes e a Mesa. Fora do modo mestre elas não aparecem nem abrem. */
const GM_TABS = Object.freeze(['mesa', 'banco', 'mecanicas']);
/** @param {string} tab @returns {boolean} true quando a tela é de quem mestra e o modo mestre está desligado */
const tabNeedsGm = (tab) => !gmMode && GM_TABS.includes(tab);
/** @param {boolean} on @returns {boolean} o valor aceito */
function setGmMode(on) {
  gmMode = Boolean(on);
  if (typeof document === 'undefined' || !document.body || !document.body.classList) return gmMode;
  document.body.classList.toggle('uvp-gm-mode', gmMode);
  mobProEnsureThumbBar();
  if (tabNeedsGm(_uvpGetActiveTab())) jumpToTab('jogar');
  return gmMode;
}
function openShortcutsModal() {
  if (typeof document === 'undefined' || !document.body) return false;
  if (document.getElementById('uvp-shortcuts-modal')) return true;
  const m = document.createElement('div');
  m.id = 'uvp-shortcuts-modal';
  m.className = 'fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-4';
  m.innerHTML = `<div class="card p-4 max-w-md w-full space-y-2 border-amber-500/50 text-xs">
    <div class="flex items-center justify-between"><h3 class="font-bold text-amber-300 text-sm">Atalhos de Teclado</h3><button id="sc-close" class="px-2 py-0.5 rounded bg-slate-800">Fechar</button></div>
    <div class="space-y-1 text-slate-300">
      <div><strong>Cmd/Ctrl + K:</strong> Abrir Busca Rápida</div>
      <div><strong>Alt + 1..9:</strong> Trocar entre as abas principais</div>
      ${gmMode ? '<div><strong>Alt + 0:</strong> Abrir o Banco</div>' : ''}
      <div><strong>Alt + M:</strong> Calar ou devolver todo o som</div>
      <div><strong>[ e ]:</strong> Diminuir ou aumentar a fonte</div>
      <div><strong>F:</strong> Leitura cinematográfica</div>
      <div><strong>?:</strong> Abrir esta lista de atalhos</div>
      <div><strong>Escape:</strong> Fechar modais abertos</div>
    </div>
  </div>`;
  document.body.appendChild(m);
  const c = m.querySelector('#sc-close');
  c.onclick = () => closeDialog(m);
  openDialog(m, { label: 'Atalhos de teclado', hide: () => m.remove(), focus: c });
  return true;
}

// Bloco 9: TTS Sanitização, Chunk Splitter, Watchdog & Som Ambiente Procedural (OFF padrão)
const TTS_PRONUNCIATION_MAP = { 'B$': 'berries', 'pág.': 'página', 'N/A': 'não informado', 'RCT': 'Técnica Reversa', 'ACoC': 'Haki do Rei Avançado' };
function sanitizeTtsText(raw) {
  let t = String(raw || '').replace(/[*_#`>]/g, ' ').replace(/\s+/g, ' ').trim();
  Object.entries(TTS_PRONUNCIATION_MAP).forEach(([k, v]) => { t = t.split(k).join(v); });
  return t;
}
function splitTtsChunks(text, maxLen) {
  const clean = sanitizeTtsText(text);
  const lim = Math.max(60, Number(maxLen || 180));
  if (clean.length <= lim) return clean ? [clean] : [];
  const parts = [];
  let cur = '';
  clean.split(/(?<=[.!?])\s+/).forEach(sent => {
    if ((cur + ' ' + sent).trim().length <= lim) cur = (cur + ' ' + sent).trim();
    else { if (cur) parts.push(cur); cur = sent; }
  });
  if (cur) parts.push(cur);
  return parts;
}

function getIslandDeepLore3Layers(m) {
  const name = m.name || 'Ilha Sem Nome';
  const sea = m.sea || 'Mar do Leste';
  const cult = m.culture || 'Portuária';
  const econ = m.economy || 'Comércio local';
  const auth = m.authority || 'Conselho local';
  const s = _hashPlaceSeed(name + '|' + sea + '|lore3');
  const smells = ['salitre e madeira úmida', 'pólvora fria e óleo de lampião', 'especiarias doces e peixe grelhado', 'resina de pinho e ferrugem', 'chuva ácida e ferro quente', 'algas secas e tabaco escuro'];
  const sounds = ['sinos de vigia e cordas rangendo', 'martelos de estaleiro e gaivotas', 'música rouca vinda das tavernas', 'passos cadenciados de patrulha', 'ondas batendo forte no quebra-mar', 'sussurros de feira e correntes'];
  const myths = [
    'um navio negro que ancora apenas em noites sem lua para cobrar dívidas antigas',
    'o farol antigo que acendeu sozinho três dias antes da última grande tempestade',
    'uma carta lacrada escondida sob as tábuas do cais principal há cinquenta anos',
    'um capitão que desapareceu jurando voltar quando a maré secasse o molhe'
  ];
  const unwrittenLaws = [
    'não se pergunta o nome verdadeiro de quem paga à vista no porto',
    'armas permanecem embainhadas dentro da praça central após o pôr do sol',
    'quem salva um pescador no recife nunca paga estadia naquela temporada',
    'boato trazido por navio desconhecido só vale depois de confirmado por dois balcões'
  ];
  return {
    layer1Summary: `${name} (${sea}) — Cultura ${cult}, economia baseada em ${econ} sob comando de ${auth}.`,
    layer2Details: {
      smell: smells[s % smells.length],
      sound: sounds[(s >>> 3) % sounds.length],
      myth: myths[(s >>> 6) % myths.length],
      unwrittenLaw: unwrittenLaws[(s >>> 9) % unwrittenLaws.length]
    },
    layer3Timeline: [
      `Passado Distante: fundada por viajantes de perfil ${cult.toLowerCase()} que buscaram abrigo no ${sea}.`,
      `Última Década: disputas de imposto e escassez moldaram a influência de ${auth}.`,
      `Hoje (Dia ${state.worldDay || 1}): aberta ao movimento normal, com tensões ligadas a ${econ.toLowerCase()}.`
    ]
  };
}

// Bloco 2: Background Profundo de Personagens & NPCs
function getNpcRichBackground(npc) {
  const nm = (npc && npc.name) || 'Desconhecido';
  const role = (npc && npc.role) || 'Habitante';
  const s = _hashPlaceSeed(nm + '|' + role);
  const scars = ['corte fino no antebraço esquerdo', 'cicatriz de queimadura perto da clavícula', 'nó de corda marcado na palma', 'marca antiga acima da sobrancelha'];
  const regrets = ['não ter avisado um amigo antes da última partida', 'ter confiado na promessa de um oficial corrupto', 'ter fugido quando precisava ficar firme', 'ter assinado uma dívida que ainda cobra preço'];
  const tics = ['bate o anel no balcão quando mente', 'olha para a saída antes de sentar', 'ajusta o punho da roupa ao ficar tenso', 'evita contato visual ao falar de dinheiro'];
  const moralLimits = ['não entrega crianças nem civis inocentes', 'não quebra palavra selada com aperto de mão', 'não atira pelas costas em zona neutra', 'não vende mapa que saiba ser armadilha mortal'];
  return {
    name: nm,
    role,
    scar: scars[s % scars.length],
    regret: regrets[(s >>> 2) % regrets.length],
    habit: tics[(s >>> 4) % tics.length],
    moralLimit: moralLimits[(s >>> 6) % moralLimits.length]
  };
}

// Bloco 3: Background de Itens, Armas, Navios & Poderes
function getItemOrPowerLore(name, kind) {
  const nm = String(name || 'Relíquia');
  const k = String(kind || 'Item');
  const s = _hashPlaceSeed(nm + '|' + k);
  const origins = ['forja antiga do Mar do Leste', 'oficina clandestina de porto', 'naufrágio não mapeado', 'tradição oral passada entre mestres'];
  const marks = ['entalhes quase apagados na empunhadura', 'cheiro leve de sal e óleo protetor', 'reparo improvisado com fio de cobre', 'selo discreto de antigo proprietário'];
  return {
    name: nm,
    kind: k,
    origin: origins[s % origins.length],
    usageMark: marks[(s >>> 3) % marks.length],
    rumorVsFact: 'No mar, o boato sempre aumenta a lenda; o valor real só se prova em uso sob pressão.'
  };
}

// Bloco 4: Background de Facções, Guerras & Mundo Histórico
const WORLD_ERAS_TIMELINE = [
  { era: 'Era da Travessia', summary: 'Primeiras rotas costeiras e tratados de faróis entre os quatro mares.' },
  { era: 'Era das Bandeiras', summary: 'Ascensão de grandes bandos piratas, resposta da Marinha e disputa de rotas comerciais.' },
  { era: 'Era Atual (Dia 1+)', summary: 'Equilíbrio tenso entre governos locais, Supernovas e mercados clandestinos.' }
];
function getFactionDeepHistory(factionName) {
  const f = String(factionName || 'Facção Local');
  if (typeof window !== 'undefined' && window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.getFactionChronicle === 'function') {
    const ch = window.UVP_LORE_ATLAS.getFactionChronicle(f);
    if (ch) {
      return {
        faction: ch.name,
        publicImage: ch.publicDoctrine,
        hiddenTension: ch.hiddenTension,
        founded: ch.founded,
        symbol: ch.symbol,
        rivals: ch.rivals
      };
    }
  }
  return {
    faction: f,
    publicImage: `Reconhecida no noticiário oficial como força ativa de ${f}.`,
    hiddenTension: 'Disputas internas de liderança e alianças provisórias mantêm a organização instável fora de tela.'
  };
}

// Bloco 5: Técnica de Narração, Atmosfera & Abertura Sensorial
function composeSensoryOpening(m, weather, hour) {
  const lore = getIslandDeepLore3Layers(m || {});
  const w = weather || (state.weather || 'Céu aberto');
  const phase = typeof getLocalTimePhase === 'function' ? getLocalTimePhase(hour ?? 12) : 'Tarde';
  const gray = /chuva|tempest|névoa|nevoeiro|neblina|borrasca|nublad|neve/i.test(w);
  const light = gray && (phase === 'Manhã' || phase === 'Tarde') ? 'a luz chega cinza e sem sombra' : phase === 'Madrugada' ? 'lampiões baixos e sombras longas' : phase === 'Manhã' ? 'luz fria rasgando a neblina' : phase === 'Noite' ? 'reflexos dourados na água escura' : 'sol direto sobre madeira e pedra';
  return `[${phase} · ${w}] Em ${m.name || 'porto desconhecido'}, ${light}. O ar traz ${lore.layer2Details.smell}, e dá para ouvir ${lore.layer2Details.sound}.`;
}

// Bloco 6: Diálogo, Escolhas & Tensão Dramática (5 abordagens distintas)
function generateTacticalChoicesTemplate(situation) {
  const ctx = String(situation || 'situação de risco');
  return [
    { approach: 'Direta', risk: 'Alto', text: `Enfrentar ${ctx} de frente, assumindo atenção imediata e possível retaliação.` },
    { approach: 'Cautelosa', risk: 'Médio', text: `Observar primeiro, mapear saídas e só agir quando a janela for segura.` },
    { approach: 'Social', risk: 'Baixo/Médio', text: `Negociar, trocar favor ou blefar usando reputação e pistas locais.` },
    { approach: 'Criativa', risk: 'Variável', text: `Improvisar usando o cenário, o clima ou um recurso disponível no inventário.` },
    { approach: 'Recuo tático', risk: 'Baixo', text: `Deixar a cena antes do ponto sem volta e retornar mais preparado.` }
  ];
}

// Bloco 7: Progressão Orgânica de Personagem & Maestria
function getMasteryTier(score) {
  const v = Math.max(0, Math.min(100, Number(score || 0)));
  if (v < 20) return 'Iniciante';
  if (v < 45) return 'Praticante';
  if (v < 70) return 'Veterano';
  if (v < 90) return 'Mestre';
  return 'Lenda';
}
function logCharacterMilestone(charName, title, sceneId) {
  if (!Array.isArray(state.characterMilestones)) state.characterMilestones = [];
  if (!charName || !title) return false;
  state.characterMilestones.unshift({ charName, title, sceneId: sceneId || 'história', day: state.worldDay || 1 });
  return true;
}

// Bloco 8: Progressão do Bando, Navio & Reputação
function getCrewPhaseByBounty(totalBounty) {
  const b = Number(totalBounty || 0);
  if (b < 10000000) return 'Novato do Porto';
  if (b < 50000000) return 'Bando Conhecido';
  if (b < 150000000) return 'Ameaça Regional';
  if (b < 500000000) return 'Nome dos Mares';
  return 'Lenda';
}

// Bloco 9: Progressão de Mundo, Arcos & Consequências
const ARC_ACTS_4 = ['Ato 1 — Chegada', 'Ato 2 — Escalada', 'Ato 3 — Crise', 'Ato 4 — Desfecho & Eco'];
function getWorldDeltaSummary() {
  const visitedIslands = Object.keys(state.discoveredPlacesByIsland || {}).length;
  const totalVisitedPlaces = Object.values(state.discoveredPlacesByIsland || {}).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0);
  return {
    day: state.worldDay || 1,
    scenes: (state.sceneArchive || []).length,
    visitedIslands,
    totalVisitedPlaces,
    milestones: (state.characterMilestones || []).length
  };
}

function savePlacePersonalNote(placeId, noteText) {
  if (!state.placeNotes) state.placeNotes = {};
  state.placeNotes[placeId] = String(noteText || '').trim();
  if (typeof saveState === 'function') saveState();
  return true;
}

function exportChronicleMarkdown() {
  const delta = getWorldDeltaSummary();
  const lines = [
    '# Crônica Viva — Uma Vida de Pirata',
    `- Dia atual: ${delta.day} · Cenas arquivadas: ${delta.scenes} · Ilhas com lugares visitados: ${delta.visitedIslands} (${delta.totalVisitedPlaces} locais)`,
    `- ${getPreviousEpisodeRecap()}`,
    '',
    '## Marcos de Personagem',
    ...((state.characterMilestones || []).length ? state.characterMilestones.map(m => `- Dia ${m.day}: **${m.charName}** — ${m.title} (${m.sceneId})`) : ['- Nenhum marco registrado ainda (início limpo).']),
    '',
    '## Cenas Arquivadas',
    ...((state.sceneArchive || []).length ? state.sceneArchive.map(s => `### Dia ${s.day} · ${s.title || s.id}\n${s.outcome || s.premise || ''}`) : ['Nenhuma cena jogada ainda.'])
  ];
  return lines.join('\n');
}

function speakPlaceBackground(placeObj) {
  if (!placeObj) return false;
  const txt = typeof sanitizeTtsText === 'function'
    ? sanitizeTtsText(`${placeObj.name}. ${placeObj.background || placeObj.desc || ''}`)
    : `${placeObj.name}. ${placeObj.background || ''}`;
  if (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') {
    try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(txt)); return true; } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
  }
  return false;
}

// ========
// SISTEMAS DE PODER DOS 12 UNIVERSOS (Mundo Único · v6.1)
// ========
// Dados puros consumidos por UVP_POWER_ENGINE (11-expansion-engines-v6.js).
// Cada universo do mundo único traz UM sistema de poder (a "afinidade" do jogador).
// A Fruta do Diabo é um sistema à parte, combinável com qualquer afinidade.
// Quem afeta quem é decidido pela NATUREZA da energia (POWER_NATURES), nunca por
// uma trava de "um poder anula o outro". Anulações são específicas e nomeadas
// (POWER_NULLIFIERS) e nunca desfazem dano físico já aplicado.

/** Naturezas de energia: base da regra de interação entre poderes. */
const POWER_NATURES = Object.freeze({
  ESPIRITO: Object.freeze({ label: 'Espírito / Vontade', note: 'Força da alma e da vontade. Toca o que é imaterial: maldições, intangibilidade e entidades de energia.' }),
  VITAL: Object.freeze({ label: 'Energia Vital', note: 'Energia do próprio corpo (aura, ki, fôlego). Reforça golpes; alcança o imaterial só em parte.' }),
  NATUREZA: Object.freeze({ label: 'Couraça de Mangue-Pedra', note: 'Elementos do mundo moldados por técnica (fogo, vento, raio, terra, água). Segue o ciclo elemental.' }),
  MALDICAO: Object.freeze({ label: 'Maldição', note: 'Energia de emoções negativas. Invisível e intocável para quem não tem espírito ou maldição.' }),
  ARCANO: Object.freeze({ label: 'Arcano / Mana', note: 'Magia de mana e grimórios. Vulnerável à Anti-Magia.' }),
  MATERIA: Object.freeze({ label: 'Matéria', note: 'Transforma ou molda a matéria. Não cria vida e não toca a alma.' }),
  BIOLOGICO: Object.freeze({ label: 'Biológico', note: 'Mutações e transformações do corpo. Não é energia: não pode ser anulado por técnica.' }),
  FISICO: Object.freeze({ label: 'Físico', note: 'Força, aço e treino. Fere o que é material; não toca o imaterial.' }),
  TECNICO: Object.freeze({ label: 'Técnico', note: 'Equipamento, engenharia e preparo. Fere o material; depende de munição e manutenção.' })
});

/**
 * Multiplicador de efeito por par natureza-do-ataque → natureza-do-alvo.
 * 0 = não afeta; 0.5 = afeta em parte; 1 = normal; 1.25 = vantagem.
 * Pares ausentes valem 1.
 */
const POWER_NATURE_MATRIX = Object.freeze({
  ESPIRITO: Object.freeze({ MALDICAO: 1.25 }),
  VITAL: Object.freeze({ MALDICAO: 0.5 }),
  NATUREZA: Object.freeze({ MALDICAO: 0 }),
  MALDICAO: Object.freeze({ MALDICAO: 1, BIOLOGICO: 1.25 }),
  ARCANO: Object.freeze({ MALDICAO: 0.5 }),
  MATERIA: Object.freeze({ MALDICAO: 0, ESPIRITO: 0.75 }),
  BIOLOGICO: Object.freeze({ MALDICAO: 0 }),
  FISICO: Object.freeze({ MALDICAO: 0 }),
  TECNICO: Object.freeze({ MALDICAO: 0 })
});

/**
 * Elementos (ADR 0020), numa tabela de tipos (pedido do Jhon em 30/12: a lógica de tabela de tipos, com os nossos oito).
 * strong: em quem o golpe deste elemento rende mais. resisted: quem aguenta o golpe deste elemento. Não precisa ser espelho:
 * um elemento pode ferir bem outro e ainda assim aguentar mal o golpe dele. Nunca zera: quem decide se o golpe encosta é a
 * natureza da energia (POWER_NATURE_MATRIX). Luz e sombra ferem mais uma à outra.
 * place: até onde o lugar e o tempo podem empurrar um elemento. O que não tem elemento no códex fica sem (null).
 */
const ELEMENT_RULES = Object.freeze({ strong: 1.25, weak: 0.75, place: Object.freeze([0.7, 1.3]) });
const ELEMENT_TABLE = Object.freeze({
  fogo: Object.freeze({ label: 'Fogo', strong: Object.freeze(['gelo', 'vento']), resisted: Object.freeze(['fogo', 'agua', 'terra']) }),
  agua: Object.freeze({ label: 'Água', strong: Object.freeze(['fogo', 'terra']), resisted: Object.freeze(['agua', 'vento']) }),
  gelo: Object.freeze({ label: 'Gelo', strong: Object.freeze(['agua', 'vento', 'terra']), resisted: Object.freeze(['fogo', 'gelo']) }),
  raio: Object.freeze({ label: 'Raio', strong: Object.freeze(['agua', 'vento']), resisted: Object.freeze(['raio', 'terra']) }),
  vento: Object.freeze({ label: 'Vento', strong: Object.freeze(['terra']), resisted: Object.freeze(['fogo', 'raio']) }),
  terra: Object.freeze({ label: 'Terra', strong: Object.freeze(['fogo', 'raio']), resisted: Object.freeze(['vento']) }),
  luz: Object.freeze({ label: 'Luz', strong: Object.freeze(['sombra']), resisted: Object.freeze(['luz', 'fogo']) }),
  sombra: Object.freeze({ label: 'Sombra', strong: Object.freeze(['luz']), resisted: Object.freeze(['sombra']) })
});
const ELEMENT_IDS = Object.freeze(Object.keys(ELEMENT_TABLE));

/** Técnicas que são o elemento do próprio mago: tomam o do caminho dele. */
const ELEMENT_BY_PATH = Object.freeze(['MAN-03', 'MAN-09']);

/** @returns {string|null} o elemento, ou null para nenhum ou desconhecido */
function elementOf(id) {
  const key = String(id || '').toLowerCase();
  return ELEMENT_IDS.includes(key) ? key : null;
}

/** Quanto rende o golpe de um elemento em quem é de outro. Conta pura. */
function elementEdge(atkEl, defEl) {
  const a = elementOf(atkEl);
  const b = elementOf(defEl);
  if (!a || !b) return 1;
  if (ELEMENT_TABLE[a].strong.includes(b)) return ELEMENT_RULES.strong;
  return ELEMENT_TABLE[a].resisted.includes(b) ? ELEMENT_RULES.weak : 1;
}

/** O que fere mais e o que fere menos quem é deste elemento. @returns {{weakTo: string[], resists: string[]}} */
function elementMatchups(defEl) {
  return { weakTo: ELEMENT_IDS.filter(a => elementEdge(a, defEl) > 1), resists: ELEMENT_IDS.filter(a => elementEdge(a, defEl) < 1) };
}

/** Elemento de cada fruta do catálogo que tem um (o códex diz qual). */
const FRUIT_ELEMENTS = Object.freeze(Object.fromEntries(FRUITS_CATALOG.filter(f => f.element).map(f => [f.name.toLowerCase(), f.element])));

/** @returns {string|null} elemento da fruta pelo nome; fruta fora do catálogo não tem */
function fruitElement(name) { return elementOf(FRUIT_ELEMENTS[String(name || '').trim().toLowerCase()]); }

/**
 * Raças do capitão (ADR 0020): só corpo e vida, com uma vantagem e uma desvantagem pequenas, lidas do códex. A regra de cada campo está
 * em scripts/codex/racas-regras.mjs. A primeira é o humano, que não ganha nem perde nada e vale para quem não escolheu.
 * body e world chegam com o pacote "mundo": não guardar cópia.
 */
const RACES = codexColecao('RACAS');
const RACE_RULES = Object.freeze({
  /** Bater dentro d'água, por jeito de nadar. */
  swim: Object.freeze({ bem: 1.1, comum: 1, mal: 0.9 }),
  /** Comida a mais que um bom nadador traz de uma pescaria. */
  fishing: 1
});

/** @returns {object} a raça do código, ou o humano quando o código falta ou não existe */
function raceById(id) { return RACES.find(r => r.id === String(id || '').toUpperCase()) || RACES[0]; }

/** Raça do capitão deste save. */
function captainRace() { return raceById(state && state.captainCanon && state.captainCanon.race); }

/** Como o capitão se vira na água: quem comeu uma fruta afunda, seja de que raça for. @returns {'bem'|'comum'|'mal'} */
function captainSwim() {
  const ps = state && state.captainCanon && state.captainCanon.powerSheet;
  return ps && ps.fruit ? 'mal' : captainRace().rules.swim;
}

/** Corpos especiais do alvo e quem consegue tocá-los. */
const POWER_BODY_RULES = Object.freeze({
  intangivel: Object.freeze({ label: 'Corpo intangível (Logia)', touchedBy: Object.freeze(['ESPIRITO']), elementCounter: true, note: 'Só vontade/espírito (Haki, Pressão Espiritual) toca o corpo; um elemento que vence o da Logia também acerta.' }),
  maldito: Object.freeze({ label: 'Entidade amaldiçoada', touchedBy: Object.freeze(['ESPIRITO', 'MALDICAO', 'VITAL', 'ARCANO']), elementCounter: false, note: 'Segue a matriz de natureza: espírito vence, vital e arcano afetam em parte, o resto não toca. Forja solar (Respiração) fere por inteiro.', solarSystems: Object.freeze(['respiracao']), solarMult: 2 }),
  humano: Object.freeze({ label: 'Gente de carne que usa maldição', touchedBy: Object.freeze([]), elementCounter: false, natureFloor: 0.6, note: 'O corpo é de gente: golpe comum fere, só que a energia amaldiçoada amortece uma parte.' })
});

/** Anulações específicas. Nenhuma é universal e nenhuma desfaz dano físico já aplicado. */
const POWER_NULLIFIERS = Object.freeze({
  kairouseki: Object.freeze({ label: 'Pedra do Mar / água parada acima do joelho', cancelsSystems: Object.freeze(['akuma_no_mi']), cancelsNatures: Object.freeze([]), note: 'Desliga a Fruta do Diabo enquanto houver contato. Chuva e água corrente não bastam. Não afeta outros sistemas.' }),
  trevas: Object.freeze({ label: 'Fruta das Trevas', cancelsSystems: Object.freeze(['akuma_no_mi']), cancelsNatures: Object.freeze([]), note: 'Puxa outra fruta para dentro e a cala enquanto dura o toque. Não alcança poder que não veio de fruta.' }),
  anti_magia: Object.freeze({ label: 'Anti-Magia', cancelsSystems: Object.freeze([]), cancelsNatures: Object.freeze(['ARCANO']), note: 'Corta técnica de mana ativa. Não corta vontade, chakra, aura nem maldição.' }),
  selo_shinobi: Object.freeze({ label: 'Selo dos Clãs', cancelsSystems: Object.freeze(['chakra']), cancelsNatures: Object.freeze(['MALDICAO']), note: 'Sela reserva de chakra e contém maldições. Exige preparo e contato.' }),
  selo_vinculante: Object.freeze({ label: 'Voto Vinculante quebrado', cancelsSystems: Object.freeze(['energia_amaldicoada', 'nen']), cancelsNatures: Object.freeze([]), note: 'Quem quebra o próprio voto perde a técnica ligada a ele.' }),
  zetsu: Object.freeze({ label: 'Zetsu (aura fechada)', cancelsSystems: Object.freeze(['nen']), cancelsNatures: Object.freeze([]), note: 'O próprio usuário fecha a aura: some da percepção, mas fica sem defesa de aura.' })
});

/**
 * Estágios de domínio comuns a todos os sistemas. xp = pontos de maestria do sistema.
 * energy = reserva máxima de energia do sistema nesse estágio.
 */
const POWER_STAGES = Object.freeze([
  Object.freeze({ stage: 1, label: 'Desperto', xp: 0, energy: 40 }),
  Object.freeze({ stage: 2, label: 'Treinado', xp: 60, energy: 55 }),
  Object.freeze({ stage: 3, label: 'Veterano', xp: 180, energy: 70 }),
  Object.freeze({ stage: 4, label: 'Mestre', xp: 400, energy: 85 }),
  Object.freeze({ stage: 5, label: 'Lendário', xp: 800, energy: 100 })
]);

/** Ganho de maestria por uso e por treino, e recuperação de energia. */
/**
 * Criação rápida de personagem (pedido do Jhon, 20/12): nome, idade, descrição curta e poder.
 * Poder = 1 afinidade (um dos 12 sistemas) OU 1 Fruta do Diabo + 1 afinidade.
 * A fruta é escolhida entre fruitDrawPerType opções sorteadas de cada tipo (sorteio real, não fixo).
 */
const CREATION_RULES = Object.freeze({
  nameMax: 40,
  ageMin: 14,
  ageMax: 60,
  ageDefault: 18,
  descriptionMax: 280,
  fruitDrawPerType: 3,
  fruitTypes: Object.freeze(['Logia', 'Paramecia', 'Zoan']),
  // O jogador é capitão pelo cargo e escolhe outra das 11 classes (a classe Capitão é de NPC).
  // Estas classes pedem subclasse na criação; nas outras ela é opcional.
  subclassRequiredFor: Object.freeze(['combatente']),
  powerModes: Object.freeze({
    fruta_e_afinidade: Object.freeze({ label: '1 Fruta do Diabo + 1 afinidade', fruit: true }),
    so_afinidade: Object.freeze({ label: 'Só 1 afinidade (sem fruta)', fruit: false })
  }),
  paceDefault: 'lento'
});

/**
 * Ferimentos de combate: quase todos são lesões de poucos dias (addInjury em 01).
 * Só um golpe extremo (dano >= permanentAt num único turno) deixa sequela permanente.
 * exhaustionAt: fadiga do capitão a partir da qual atacar distende o corpo.
 */
const COMBAT_INJURY_TUNING = Object.freeze({
  temporaryAt: 34,
  graveAt: 50,
  permanentAt: 70,
  exhaustionAt: 85
});

/**
 * Recuperação do corpo do capitão com o tempo (Pacote A1).
 * Fadiga, vigor e foco mental voltam por hora passada no relógio único (advanceHours e
 * advanceDays). Sem isso a fadiga de um combate ficava para sempre e todo golpe caía no
 * piso de dano. Um turno de golpe básico custa 8 de fadiga e dura 1 hora: com 3 por hora,
 * a luta longa ainda cansa (+5 por turno), mas uma noite de descanso (8 h) zera 24.
 */
const COMBAT_RECOVERY_TUNING = Object.freeze({
  fatiguePerHour: 3,
  staminaPerHour: 3,
  mentalPerHour: 2
});

/**
 * A luta de cena vai e volta: quem apanha e fica de pé responde (UVP_COMBAT_RESOLVER.exchange).
 * replyByRank: peso do revide pelo rank de quem bate; varia replySwing para cima e para baixo e cresce
 * replyPerFatigue por ponto de fadiga do capitão. retreatMult: o golpe em quem já está saindo pega pior.
 * A vida que um respiro devolve depende da hora (DAY_PARTS).
 * beatenDays: dias que quem perdeu para o capitão passa longe da rua.
 * hurtTaken: quanto a resistência ferida aumenta o golpe que entra (0,5 = metade da penalidade).
 * defeat: o preço de cair. Nunca encerra a campanha.
 *   wounds: a ferida sorteada (uma só; cair de novo reabre a mesma). bedDays: dias em que ela prende o
 *   capitão ao descanso; depois disso ele volta a brigar, ferido. stealPct: chance de quem venceu levar uma
 *   peça equipada (volta ao vencer essa pessoa). capturePct: chance de Marinha ou caçador levar um tripulante
 *   livre (há resgate); só com minFreeCrew livres. fameLossPct: quanto o cartaz cai se alguém viu.
 */
const COMBAT_FLOW = Object.freeze({
  replyByRank: Object.freeze({ E: 5, D: 7, C: 10, B: 14, A: 20, S: 28, SS: 38, SSS: 50 }),
  replySwing: 0.3,
  replyPerFatigue: 0.004,
  retreatMult: 0.6,
  beatenDays: 3,
  hurtTaken: 0.5,
  defeat: Object.freeze({
    wakeHpPct: 30,
    hours: 8,
    berriesLossPct: 40,
    wounds: Object.freeze([
      Object.freeze({ label: 'Braço quebrado', part: 'braço', severity: 'grave', days: 10 }),
      Object.freeze({ label: 'Costela quebrada', part: 'costelas', severity: 'grave', days: 10 })
    ]),
    bedDays: 2,
    stealPct: 35,
    capturePct: 35,
    minFreeCrew: 2,
    fameLossPct: 10,
    /**
     * Derrota grande (ADR 0021): cair diante de alguém de rank maior, de quem veio atrás do cartaz ou em alto-mar. Pode
     * levar UMA coisa grande, no lugar da peça roubada e do tripulante preso: a liberdade (prisao), a carga (saque) ou o
     * navio (navio). pct por lado de quem venceu; restDays: folga entre uma derrota grande e a próxima.
     */
    big: Object.freeze({
      restDays: 12, cargoLossPct: 60, purseLossPct: 30,
      pct: Object.freeze({
        marinha: Object.freeze({ prisao: 45, navio: 15, saque: 0 }), cacador: Object.freeze({ prisao: 45, navio: 0, saque: 15 }), outro: Object.freeze({ prisao: 0, navio: 15, saque: 40 })
      })
    })
  })
});

/**
 * A rodada de luta (UVP_COMBAT_RESOLVER.exchange): capitão, bando e inimigo decidem juntos, e o motor resolve
 * de uma vez. O jogador só escolhe pelo capitão.
 * crew: cada tripulante age sozinho. strikeByRank = golpe pelo rank dele; front/other = peso de quem é de
 *   briga e de quem não é; capPct = teto do bando por rodada, em % da vida do inimigo; fear = o que assusta e
 *   o que segura; healPct = vida que o médico devolve, healsPerFight vezes; cover/distract = quanto cortam do
 *   golpe no capitão.
 * foe: aimCrewPct = chance de o golpe ir para alguém do bando; coverHitPct = de pegar em quem protege.
 * needs: conversa e ação livre do capitão não têm sorteio (LOCK-04): a força da tentativa chega nesta marca ou não.
 * talk: força de cada conversa, antes dos fatos da luta. tryOut: ação livre. flee: o preço de fugir.
 * breath: fôlego do capitão e do inimigo. Golpe comum do capitão custa o de sempre (resolveTurn); o forte custa heavyExtra a mais.
 *   Abaixo de shortAt o golpe perde força; abaixo de emptyAt não há golpe forte.
 * guard: guarda de cada lado, de 0 a full. Quem defende leva blockMult do golpe e gasta a guarda; no zero ela quebra, e quem defendia
 *   fica aberto na rodada seguinte (openMult).
 * habit: quanto vale o mesmo golpe repetido (1ª vez, 2ª, 3ª...). Variar faz o inimigo esquecer.
 * foeTurn: força de cada jeito de o inimigo usar a vez. speed: quem age primeiro (roundSpeed).
 * nerve: moral do inimigo (foeNerve) e os pontos em que ele chama gente, foge ou larga a arma.
 * watch: leitura que cada observação rende. marks: o que a luta deixa no corpo do capitão, pela parte da vida que ele perdeu nela.
 */
const COMBAT_ROUND = Object.freeze({
  crew: Object.freeze({
    strikeByRank: Object.freeze({ E: 2, D: 3, C: 5, B: 7, A: 10, S: 14, SS: 19, SSS: 25 }),
    swing: 0.25, front: 1, other: 0.5, orderedMult: 1.3, capPct: 14,
    stamina: 8, restBelow: 15,
    healPct: 6, healsPerFight: 2, healBelowPct: 60,
    coverMult: 0.6, distractMult: 0.85, minGuardMult: 0.5,
    cheer: 8, cheerMax: 24,
    fear: Object.freeze({ base: 15, perRank: 12, hurt: 25, captainLow: 15, perFallen: 10, front: -15, foeLow: -20, ordered: -10, perMorale: -0.3, runAt: 70, runPct: 35, max: 90,
      temperament: Object.freeze({ prudente: 10, impulsivo: -20, generoso: -5, orgulhoso: -10, curioso: 0, leal: -15, reservado: 5, brincalhao: 5 }) }),
    obey: Object.freeze({ base: 80, perTension: -0.5, defianceTension: 3, temperament: Object.freeze({ leal: 20, prudente: 5, impulsivo: -20, orgulhoso: -15 }) }),
    trust: Object.freeze({ neutral: 50, fearPer: 0.3, fearMax: 12, obeyPer: 0.4, high: 60, coverBelowPct: 60, coverPct: 50, low: 38, doubtPct: 40 }),
    pair: Object.freeze({ bond: 75, restRounds: 3, basePct: 25, perBond: 1, maxPct: 60, mult: 1.35, winAffinity: 1, winTo: 70 })
  }),
  foe: Object.freeze({ aimCrewPct: 30, coverHitPct: 35 }),
  lowPct: 35,
  needs: 50,
  breath: Object.freeze({
    heavyMult: 1.5, heavyExtra: 14, heavyFatigue: 6, shortAt: 20, shortMult: 0.8, emptyAt: 6, emptyMult: 0.6,
    act: Object.freeze({ guarda: 18, observar: 10, falar: 6, parado: 10, item: 4, objetivo: -4, tentar: -6 }),
    foe: Object.freeze({ golpe: -10, forte: -26, guarda: 16, chamar: 10, fugir: 0, render: 0 }), foePerRound: 3
  }),
  guard: Object.freeze({ full: 100, blockMult: 0.4, brokenMult: 0.8, openMult: 1.35, recover: 30, afterBreak: 60,
    onCaptain: Object.freeze({ golpe: 34, forte: 60, guarda: 15 }), onFoe: Object.freeze({ golpe: 40, forte: 100, tecnica: 60, bando: 8 }), foeBlockMult: 0.6 }),
  habit: Object.freeze({ mult: Object.freeze([1, 1, 0.95, 0.9, 0.85]), tryStep: -12 }),
  foeTurn: Object.freeze({ golpe: 1, forte: 1.4, guarda: 0.5, maxMult: 2, helpedMult: 1.25, watchedMult: 0.85 }),
  speed: Object.freeze({
    byRank: Object.freeze({ E: 18, D: 34, C: 50, B: 58, A: 68, S: 75, SS: 84, SSS: 97 }),
    act: Object.freeze({ golpe: 0, tecnica: -4, forte: -15, tentar: 10, item: 5, observar: 0, objetivo: 5, parado: 0, distrair: 25, tratar: 0, animar: 0, hesitar: -10, recuar: 0, fugir: 10, chamar: 0, render: 0 }),
    front: 6, temperament: Object.freeze({ impulsivo: 8, prudente: -5 }), shortBreath: -8, first: 200
  }),
  nerve: Object.freeze({
    bySide: Object.freeze({ marinha: 75, cacador: 60, civil: 45, outro: 60 }), perRank: 4, perHurt: -55, perMember: -2, captainLow: 15, helped: 20, perBreak: -10,
    callBelow: 48, callHurt: 0.3, callRounds: 2, leaveBelow: 6, yieldHurt: 0.8
  }),
  watch: Object.freeze({ base: 1, sharp: 1, pattern: 1, weak: 3, weakMult: 1.15 }),
  marks: Object.freeze([
    Object.freeze({ fromPct: 60, severity: 'moderada', labels: Object.freeze({ perna: 'Perna machucada', 'braço': 'Braço dolorido', costelas: 'Costelas batidas' }) }),
    Object.freeze({ fromPct: 25, severity: 'leve', labels: Object.freeze({ perna: 'Perna roxa', 'braço': 'Braço roxo', costelas: 'Roxo nas costelas' }) })
  ]),
  talk: Object.freeze({
    provocar: Object.freeze({ base: 60, perWit: 0.25, repeat: -15, min: 10, max: 85, replyMult: 1.15, opening: 1.25 }),
    render: Object.freeze({ base: -45, perHurt: 110, perRank: 8, perMember: 3, maxCrew: 12, marine: -20, repeat: -10, min: 0, max: 85, freshAbovePct: 60, freshMax: 5 }),
    negociar: Object.freeze({ bySide: Object.freeze({ cacador: 60, civil: 60, outro: 45, marinha: 8 }), perHurt: 25, repeat: -20, min: 3, max: 85,
      priceByRank: Object.freeze({ E: 800, D: 1500, C: 4000, B: 12000, A: 40000, S: 150000, SS: 500000, SSS: 2000000 }), hunterPosterPct: 2 })
  }),
  tryOut: Object.freeze({
    base: 50, perAxis: 0.6, perFatigue: -0.15, min: 10, max: 95, fatigue: 6, failMult: 1.1, propBonus: 20,
    kinds: Object.freeze({
      ambiente: Object.freeze({ axes: Object.freeze(['HT', 'EI']), opening: 1.35 }),
      engano: Object.freeze({ axes: Object.freeze(['EI', 'IP']), opening: 1.35 }),
      esquiva: Object.freeze({ axes: Object.freeze(['HT', 'RV']), opening: 1.15, replyMult: 0.35, failMult: 0.85 })
    })
  }),
  flee: Object.freeze({ pursePct: 15, minPurse: 100, fameLossPct: 5, islandWeight: -6 })
});

/**
 * Golpes, status e atributos (ADR 0037; pedido do Jhon de 01/01: luta no jeito de Pokémon, Dragon Quest e Honkai, com as rodadas
 * de sempre). Nada aqui sorteia o que o capitão tenta: o acerto é uma força contra MOVE_RULES.needs, como a conversa e a ação livre.
 * Abaixo da marca, o golpe só roça: grazeMult da força e nenhum efeito.
 * - perSpeed: quanto do acerto cai por ponto de velocidade (HT) que o alvo tem a mais; perFocus: por degrau de foco; blind: quem está cego.
 * - weakBreak: o golpe de um elemento que fere mais o alvo gasta a guarda dele esta vez a mais (o ponto fraco que quebra a guarda).
 * - gauge: a barra do golpe especial. Enche com a parte da vida do inimigo que o capitão tira (perDealtPct) e com a que ele perde
 *   (perTakenPct); acertar o elemento fraco soma weakHit. Cheia, libera o Golpe Especial (mult), que passa pela guarda.
 * - stages: degraus de atributo na luta, de min a max. forca e defesa: fração por degrau; velocidade e foco: pontos por degrau.
 * - foeFxPct: chance, por jeito de bater, de o golpe do inimigo com elemento deixar o status do elemento (o inimigo pode ser sorteado).
 * - weapons: o que a peça da mão precisa ter no nome para liberar os golpes de lâmina e de disparo.
 */
const MOVE_RULES = Object.freeze({
  needs: 50, perSpeed: 0.4, perFocus: 10, blind: -35, grazeMult: 0.5, weakBreak: 1.5,
  techAcc: 90, reinforceFatigue: 4,
  gauge: Object.freeze({ max: 100, perDealtPct: 1.5, perTakenPct: 1, weakHit: 10, mult: 2.2 }),
  stages: Object.freeze({ min: -2, max: 2, forca: 0.15, defesa: 0.15, velocidade: 10, foco: 10 }),
  foeFxPct: Object.freeze({ golpe: 0, forte: 25 }),
  weapons: Object.freeze({
    lamina: /espada|sabre|faca|adaga|katana|l[aâ]mina|machad|cutelo|foice|lan[cç]a|alabarda|punhal|florete|tridente/i,
    disparo: /pistola|mosquete|rifle|arcabuz|espingarda|besta|\barco\b|rev[oó]lver|garrucha|bacamarte/i
  })
});

/** Nome de cada atributo que sobe ou desce na luta. */
const STAT_LABELS = Object.freeze({ forca: 'Força', defesa: 'Defesa', velocidade: 'Velocidade', foco: 'Foco' });

/**
 * Status da luta. rounds: quantas rodadas dura (chefe fica com metade, no mínimo 1). dotPct: parte da vida máxima que sai no começo
 * de cada rodada (grow: a mais por rodada que passa); nunca derruba, deixa em 1. skip: perde a vez; depois de passar, rest rodadas sem
 * poder pegar de novo. hit: força dos golpes de quem está assim (o cego também erra mais, pelo acerto). elem: quanto entra de cada elemento em quem está assim. blind: cego.
 * immune: quem é deste elemento não pega. from: o elemento do inimigo que deixa este status.
 */
const STATUS_EFFECTS = Object.freeze({
  queimado: Object.freeze({ label: 'Queimado', rounds: 3, dotPct: 4, hit: 0.9, immune: 'fogo', from: 'fogo' }),
  sangrando: Object.freeze({ label: 'Sangrando', rounds: 3, dotPct: 5 }),
  envenenado: Object.freeze({ label: 'Envenenado', rounds: 4, dotPct: 2, grow: 1 }),
  congelado: Object.freeze({ label: 'Congelado', rounds: 1, skip: true, rest: 2, immune: 'gelo', from: 'gelo' }),
  atordoado: Object.freeze({ label: 'Atordoado', rounds: 1, skip: true, rest: 2, from: 'raio' }),
  encharcado: Object.freeze({ label: 'Encharcado', rounds: 3, elem: Object.freeze({ raio: 1.3, fogo: 0.8 }), immune: 'agua', from: 'agua' }),
  cego: Object.freeze({ label: 'Cego', rounds: 2, hit: 0.7, blind: true, from: 'sombra' })
});

/**
 * Golpes que qualquer um aprende na rua (galho corpo) e com a arma na mão (galho arma). O especial vem da barra.
 * power: força do golpe (0 = não bate: só status ou reforço). cost: fôlego a mais. acc: acerto de base. heavy: é o golpe forte de
 * sempre (COMBAT_ROUND.breath). status: o que deixa no alvo, se entrar inteiro. stat: degrau que muda ({who: 'eu' | 'alvo'}).
 * wide: pega também quem está em volta do alvo (GROUP_RULES.wide); só existe com dois ou mais inimigos de pé.
 * foeBreath: fôlego que tira do alvo. selfHurtPct: parte da vida do capitão que o golpe cobra. special: só com a barra cheia.
 * line: a frase do golpe na cena ({cap} e {foe}).
 */
const BASE_MOVES = Object.freeze([
  Object.freeze({ id: 'GLP-01', name: 'Golpe Direto', branch: 'corpo', kind: 'ataque', power: 1, cost: 0, acc: 95, line: '{cap} solta um direto no meio de {foe}.' }),
  Object.freeze({ id: 'GLP-02', name: 'Golpe Pesado', branch: 'corpo', kind: 'ataque', power: 1, cost: 0, acc: 70, heavy: true, line: '{cap} põe o peso do corpo inteiro no braço.' }),
  Object.freeze({ id: 'GLP-03', name: 'Rasteira', branch: 'corpo', kind: 'ataque', power: 0.6, cost: 4, acc: 85, stat: Object.freeze({ who: 'alvo', id: 'velocidade', step: -1 }), line: '{cap} varre o pé de {foe} por baixo.' }),
  Object.freeze({ id: 'GLP-04', name: 'Soco no Estômago', branch: 'corpo', kind: 'ataque', power: 0.8, cost: 6, acc: 80, foeBreath: 12, line: '{cap} afunda o punho na barriga de {foe}, e o ar sai todo.' }),
  Object.freeze({ id: 'GLP-05', name: 'Cabeçada', branch: 'corpo', kind: 'ataque', power: 1.1, cost: 8, acc: 60, status: 'atordoado', selfHurtPct: 3, line: '{cap} agarra {foe} pela gola e bate com a testa.' }),
  Object.freeze({ id: 'GLP-06', name: 'Poeira nos Olhos', branch: 'corpo', kind: 'status', power: 0, cost: 4, acc: 75, status: 'cego', line: '{cap} joga um punhado de poeira na cara de {foe}.' }),
  Object.freeze({ id: 'GLP-07', name: 'Grito de Guerra', branch: 'corpo', kind: 'reforco', power: 0, cost: 6, acc: 100, stat: Object.freeze({ who: 'eu', id: 'forca', step: 1 }), line: '{cap} solta um grito que faz {foe} dar meio passo para trás.' }),
  Object.freeze({ id: 'GLP-08', name: 'Postura Firme', branch: 'corpo', kind: 'reforco', power: 0, cost: 6, acc: 100, stat: Object.freeze({ who: 'eu', id: 'defesa', step: 1 }), line: '{cap} planta os pés e fecha a guarda, sem pressa.' }),
  Object.freeze({ id: 'GLP-09', name: 'Corte Fundo', branch: 'arma', weapon: 'lamina', kind: 'ataque', power: 0.9, cost: 6, acc: 80, status: 'sangrando', line: '{cap} abre um corte comprido no braço de {foe}.' }),
  Object.freeze({ id: 'GLP-10', name: 'Tiro na Perna', branch: 'arma', weapon: 'disparo', kind: 'ataque', power: 0.7, cost: 6, acc: 85, stat: Object.freeze({ who: 'alvo', id: 'velocidade', step: -1 }), line: '{cap} mira baixo e acerta a coxa de {foe}.' }),
  Object.freeze({ id: 'GLP-11', name: 'Giro Largo', branch: 'corpo', kind: 'ataque', power: 0.7, cost: 10, acc: 75, wide: true, line: '{cap} gira com o braço aberto, e quem estava perto de {foe} também leva.' }),
  Object.freeze({ id: 'GLP-ESP', name: 'Golpe Especial', branch: 'especial', kind: 'ataque', power: 1, cost: 0, acc: 100, special: true, line: '{cap} junta tudo o que guardou na luta num golpe só.' })
]);

/**
 * A frase da cena de um golpe de fruta ou de raça, pelo jeito dele ({golpe} = o nome). Os golpes de cada fruta moram no códex (GOLPES_FRUTAS,
 * feita por scripts/codex/golpes-frutas.mjs; cada estágio de domínio da fruta abre um, ADR 0039); o de cada raça, na ficha da raça (RACAS, ADR 0041).
 */
const MOVE_KIND_LINES = Object.freeze({
  ataque: '{cap} solta {golpe} em cima de {foe}.',
  status: '{cap} usa {golpe} contra {foe}.',
  reforco: '{cap} usa {golpe}, e o corpo responde.'
});

/** Quanto um degrau de atributo vale: multiplicador para força e defesa, pontos para velocidade e foco. Conta pura. */
function stageValue(stat, step) {
  const S = MOVE_RULES.stages;
  const n = Math.max(S.min, Math.min(S.max, Math.round(Number(step) || 0)));
  return stat === 'forca' || stat === 'defesa' ? 1 + S[stat] * n : S[stat] * n;
}

/**
 * A força de acerto de um golpe. Conta pura, sem sorteio.
 * @param {{acc: number, mySpeed: number, foeSpeed: number, focus: number, blind: boolean}} f
 * @returns {{force: number, ok: boolean}}
 */
function moveForce(f) {
  const M = MOVE_RULES;
  const force = Math.max(0, Math.min(100, Math.round(Number(f.acc) - M.perSpeed * Math.max(0, (Number(f.foeSpeed) || 0) - (Number(f.mySpeed) || 0)) + stageValue('foco', f.focus) + (f.blind ? M.blind : 0))));
  return { force, ok: force >= M.needs };
}

/** Pega este status quem é deste elemento? Chefe fica com metade do tempo. @returns {number} rodadas (0 = não pega) */
function statusRounds(statusId, element, boss) {
  const S = STATUS_EFFECTS[statusId];
  if (!S || (S.immune && S.immune === element)) return 0;
  return boss ? Math.max(1, Math.floor(S.rounds / 2)) : S.rounds;
}

/** O status que o golpe de um elemento deixa (STATUS_EFFECTS.from). @returns {string|null} */
function statusFromElement(element) {
  return Object.keys(STATUS_EFFECTS).find(id => STATUS_EFFECTS[id].from && STATUS_EFFECTS[id].from === element) || null;
}

/**
 * Árvore de talentos (ADR 0038; pedido do Jhon de 01/01). Ninguém nasce com talento: os pontos vêm devagar, do que o capitão faz.
 * points: de onde vem cada ponto, contado do que o save já guarda: estágio de poder que subiu (além do primeiro), técnica aprendida
 *   com mestre, lição de chefão terminada e vitória contra alguém do rank do capitão ou acima (bigWin, a única que o save passa a contar).
 * crew: o tripulante ganha um ponto por rank acima de E e por estágio acima do primeiro, e escolhe sozinho, na ordem do galho da classe.
 */
const TALENT_RULES = Object.freeze({
  points: Object.freeze({ stage: 1, master: 1, lesson: 1, bigWin: 1 }),
  crew: Object.freeze({ perRank: 1, perStage: 1 })
});

/** Os galhos, na ordem da tela. */
const TALENT_BRANCHES = Object.freeze([
  Object.freeze({ id: 'poder', label: 'Poder' }),
  Object.freeze({ id: 'classe', label: 'Classe' }),
  Object.freeze({ id: 'subclasse', label: 'Subclasse' }),
  Object.freeze({ id: 'raca', label: 'Raça' })
]);

/**
 * O que um talento muda, sempre ligado. Do capitão: breath (fôlego a menos por golpe), acc (acerto a mais), gauge (barra do especial,
 * multiplica), elem (golpe com elemento, multiplica), guard (gasto da guarda, multiplica), fxShort (rodadas a menos de status nele), speed
 * (velocidade), watch (leitura a mais ao observar), talk (força a mais na conversa), crewStrike (golpe do bando, multiplica), crewFear
 * (medo a menos no bando), raceBreath (fôlego a menos no golpe da raça), racePower (força do golpe da raça, multiplica), raceHp (vida em %
 * a mais). Do tripulante: strike (golpe dele, multiplica), fear (medo a menos), speed, heal (cura dele, multiplica).
 * FX_MULT diz quais se multiplicam; o resto soma.
 */
const TALENT_FX_MULT = Object.freeze(['gauge', 'elem', 'guard', 'crewStrike', 'strike', 'heal', 'racePower']);

/**
 * Os talentos. needs: talentos que vêm antes no mesmo galho. cost: pontos. cls/sub: de qual classe ou subclasse é (o capitão escolhe uma
 * subclasse de Capitão pelo primeiro talento dela, e as outras fecham). text: o que o jogador lê.
 */
const TALENT_TREE = Object.freeze([
  // Poder: vale para qualquer fruta ou estilo.
  { id: 'TAL-POD-01', branch: 'poder', name: 'Fôlego Treinado', cost: 1, needs: [], fx: { breath: 2 }, text: 'Cada golpe gasta 2 de fôlego a menos.' },
  { id: 'TAL-POD-02', branch: 'poder', name: 'Mira Calma', cost: 1, needs: ['TAL-POD-01'], fx: { acc: 6 }, text: '+6 de acerto em todo golpe.' },
  { id: 'TAL-POD-03', branch: 'poder', name: 'Carga Rápida', cost: 1, needs: ['TAL-POD-01'], fx: { gauge: 1.2 }, text: 'A barra do especial enche 20% mais rápido.' },
  { id: 'TAL-POD-04', branch: 'poder', name: 'Elemento Afiado', cost: 2, needs: ['TAL-POD-02'], fx: { elem: 1.1 }, text: 'Golpe com elemento entra 10% mais forte.' },
  { id: 'TAL-POD-05', branch: 'poder', name: 'Segundo Fôlego', cost: 2, needs: ['TAL-POD-03'], fx: { breath: 3 }, text: 'Mais 3 de fôlego poupados em cada golpe.' },
  // Classe do capitão.
  { id: 'TAL-CAP-01', branch: 'classe', cls: 'capitao', name: 'Voz de Comando', cost: 1, needs: [], fx: { crewStrike: 1.1 }, text: 'O bando bate 10% mais forte.' },
  { id: 'TAL-CAP-02', branch: 'classe', cls: 'capitao', name: 'Cabeça Fria', cost: 1, needs: ['TAL-CAP-01'], fx: { fxShort: 1 }, text: 'Status no capitão dura uma rodada a menos.' },
  { id: 'TAL-CAP-03', branch: 'classe', cls: 'capitao', name: 'Guarda de Veterano', cost: 1, needs: ['TAL-CAP-01'], fx: { guard: 0.85 }, text: 'A guarda cansa 15% menos.' },
  { id: 'TAL-CAP-04', branch: 'classe', cls: 'capitao', name: 'Bandeira Erguida', cost: 2, needs: ['TAL-CAP-02'], fx: { crewFear: 10 }, text: 'O bando sente menos medo.' },
  // Subclasses de Capitão: o capitão fica com uma.
  { id: 'TAL-EST-01', branch: 'subclasse', cls: 'capitao', sub: 'Estrategista', name: 'Ler a Briga', cost: 1, needs: [], fx: { watch: 1 }, text: 'Observar rende uma leitura a mais.' },
  { id: 'TAL-EST-02', branch: 'subclasse', cls: 'capitao', sub: 'Estrategista', name: 'Um Passo à Frente', cost: 1, needs: ['TAL-EST-01'], fx: { speed: 6 }, text: '+6 de velocidade na ordem da rodada.' },
  { id: 'TAL-DIP-01', branch: 'subclasse', cls: 'capitao', sub: 'Diplomata', name: 'Palavra Pesada', cost: 1, needs: [], fx: { talk: 8 }, text: 'Conversa na luta com 8 de força a mais.' },
  { id: 'TAL-DIP-02', branch: 'subclasse', cls: 'capitao', sub: 'Diplomata', name: 'Sangue Frio', cost: 1, needs: ['TAL-DIP-01'], fx: { fxShort: 1 }, text: 'Status no capitão dura uma rodada a menos.' },
  { id: 'TAL-CAR-01', branch: 'subclasse', cls: 'capitao', sub: 'Carismático', name: 'Presença', cost: 1, needs: [], fx: { crewFear: 8 }, text: 'O bando sente menos medo.' },
  { id: 'TAL-CAR-02', branch: 'subclasse', cls: 'capitao', sub: 'Carismático', name: 'Inspirar', cost: 1, needs: ['TAL-CAR-01'], fx: { crewStrike: 1.08 }, text: 'O bando bate 8% mais forte.' },
  { id: 'TAL-DUE-01', branch: 'subclasse', cls: 'capitao', sub: 'Duelista', name: 'Olho no Olho', cost: 1, needs: [], fx: { acc: 6 }, text: '+6 de acerto em todo golpe.' },
  { id: 'TAL-DUE-02', branch: 'subclasse', cls: 'capitao', sub: 'Duelista', name: 'Passo Leve', cost: 1, needs: ['TAL-DUE-01'], fx: { speed: 8 }, text: '+8 de velocidade na ordem da rodada.' },
  // Raça do capitão (ADR 0041): o corpo que ele já tem, treinado. Vale para qualquer raça.
  { id: 'TAL-RAC-01', branch: 'raca', name: 'Corpo Acostumado', cost: 1, needs: [], fx: { raceBreath: 3 }, text: 'O golpe da raça gasta 3 de fôlego a menos.' },
  { id: 'TAL-RAC-02', branch: 'raca', name: 'Corpo Forte', cost: 1, needs: ['TAL-RAC-01'], fx: { raceHp: 4 }, text: '4% a mais de vida.' },
  { id: 'TAL-RAC-03', branch: 'raca', name: 'Golpe do Corpo', cost: 2, needs: ['TAL-RAC-01'], fx: { racePower: 1.25 }, text: 'O golpe da raça entra 25% mais forte.' },
  // Classes do bando: cada um escolhe sozinho, nesta ordem.
  { id: 'TAL-CMB-01', branch: 'classe', cls: 'combatente', name: 'Braço Firme', cost: 1, needs: [], fx: { strike: 1.1 }, text: 'Bate 10% mais forte.' },
  { id: 'TAL-CMB-02', branch: 'classe', cls: 'combatente', name: 'Sem Recuar', cost: 1, needs: ['TAL-CMB-01'], fx: { fear: 10 }, text: 'Sente menos medo.' },
  { id: 'TAL-CMB-03', branch: 'classe', cls: 'combatente', name: 'Golpe Certo', cost: 1, needs: ['TAL-CMB-02'], fx: { strike: 1.1 }, text: 'Bate mais 10% mais forte.' },
  { id: 'TAL-ART-01', branch: 'classe', cls: 'artilheiro', name: 'Pólvora Seca', cost: 1, needs: [], fx: { strike: 1.1 }, text: 'Bate 10% mais forte.' },
  { id: 'TAL-ART-02', branch: 'classe', cls: 'artilheiro', name: 'Mão Rápida', cost: 1, needs: ['TAL-ART-01'], fx: { speed: 6 }, text: 'Age mais cedo na rodada.' },
  { id: 'TAL-ART-03', branch: 'classe', cls: 'artilheiro', name: 'Fogo de Cobertura', cost: 1, needs: ['TAL-ART-02'], fx: { strike: 1.1 }, text: 'Bate mais 10% mais forte.' },
  { id: 'TAL-NAV-01', branch: 'classe', cls: 'navegador', name: 'Olho no Vento', cost: 1, needs: [], fx: { speed: 6 }, text: 'Age mais cedo na rodada.' },
  { id: 'TAL-NAV-02', branch: 'classe', cls: 'navegador', name: 'Pé Firme', cost: 1, needs: ['TAL-NAV-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-NAV-03', branch: 'classe', cls: 'navegador', name: 'Leitura do Mar', cost: 1, needs: ['TAL-NAV-02'], fx: { speed: 6 }, text: 'Age ainda mais cedo.' },
  { id: 'TAL-INV-01', branch: 'classe', cls: 'inventor', name: 'Engenhoca de Bolso', cost: 1, needs: [], fx: { strike: 1.08 }, text: 'Bate 8% mais forte.' },
  { id: 'TAL-INV-02', branch: 'classe', cls: 'inventor', name: 'Cabeça no Lugar', cost: 1, needs: ['TAL-INV-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-INV-03', branch: 'classe', cls: 'inventor', name: 'Peça Sobressalente', cost: 1, needs: ['TAL-INV-02'], fx: { strike: 1.08 }, text: 'Bate mais 8% mais forte.' },
  { id: 'TAL-CRP-01', branch: 'classe', cls: 'carpinteiro', name: 'Braço de Martelo', cost: 1, needs: [], fx: { strike: 1.1 }, text: 'Bate 10% mais forte.' },
  { id: 'TAL-CRP-02', branch: 'classe', cls: 'carpinteiro', name: 'Couro Duro', cost: 1, needs: ['TAL-CRP-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-CRP-03', branch: 'classe', cls: 'carpinteiro', name: 'Marreta', cost: 1, needs: ['TAL-CRP-02'], fx: { strike: 1.1 }, text: 'Bate mais 10% mais forte.' },
  { id: 'TAL-COZ-01', branch: 'classe', cls: 'cozinheiro', name: 'Faca de Cozinha', cost: 1, needs: [], fx: { strike: 1.08 }, text: 'Bate 8% mais forte.' },
  { id: 'TAL-COZ-02', branch: 'classe', cls: 'cozinheiro', name: 'Pé no Chão', cost: 1, needs: ['TAL-COZ-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-COZ-03', branch: 'classe', cls: 'cozinheiro', name: 'Mão Pesada', cost: 1, needs: ['TAL-COZ-02'], fx: { strike: 1.08 }, text: 'Bate mais 8% mais forte.' },
  { id: 'TAL-MED-01', branch: 'classe', cls: 'medico', name: 'Mão Leve', cost: 1, needs: [], fx: { heal: 1.25 }, text: 'Cura 25% mais.' },
  { id: 'TAL-MED-02', branch: 'classe', cls: 'medico', name: 'Calma no Sangue', cost: 1, needs: ['TAL-MED-01'], fx: { fear: 10 }, text: 'Sente menos medo.' },
  { id: 'TAL-MED-03', branch: 'classe', cls: 'medico', name: 'Ponto Firme', cost: 1, needs: ['TAL-MED-02'], fx: { heal: 1.2 }, text: 'Cura mais 20%.' },
  { id: 'TAL-TIM-01', branch: 'classe', cls: 'timoneiro', name: 'Reflexo de Leme', cost: 1, needs: [], fx: { speed: 8 }, text: 'Age mais cedo na rodada.' },
  { id: 'TAL-TIM-02', branch: 'classe', cls: 'timoneiro', name: 'Sem Enjoo', cost: 1, needs: ['TAL-TIM-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-TIM-03', branch: 'classe', cls: 'timoneiro', name: 'Abordagem', cost: 1, needs: ['TAL-TIM-02'], fx: { strike: 1.1 }, text: 'Bate 10% mais forte.' },
  { id: 'TAL-VIG-01', branch: 'classe', cls: 'vigia', name: 'Olho Aberto', cost: 1, needs: [], fx: { speed: 8 }, text: 'Age mais cedo na rodada.' },
  { id: 'TAL-VIG-02', branch: 'classe', cls: 'vigia', name: 'Sombra no Canto', cost: 1, needs: ['TAL-VIG-01'], fx: { fear: 8 }, text: 'Sente menos medo.' },
  { id: 'TAL-VIG-03', branch: 'classe', cls: 'vigia', name: 'Golpe Certeiro', cost: 1, needs: ['TAL-VIG-02'], fx: { strike: 1.1 }, text: 'Bate 10% mais forte.' },
  { id: 'TAL-MUS-01', branch: 'classe', cls: 'musico', name: 'Canto Forte', cost: 1, needs: [], fx: { fear: 10 }, text: 'Sente menos medo.' },
  { id: 'TAL-MUS-02', branch: 'classe', cls: 'musico', name: 'Ritmo', cost: 1, needs: ['TAL-MUS-01'], fx: { speed: 6 }, text: 'Age mais cedo na rodada.' },
  { id: 'TAL-MUS-03', branch: 'classe', cls: 'musico', name: 'Refrão de Briga', cost: 1, needs: ['TAL-MUS-02'], fx: { strike: 1.08 }, text: 'Bate 8% mais forte.' }
].map(t => Object.freeze(Object.assign({}, t, { needs: Object.freeze(t.needs), fx: Object.freeze(t.fx) }))));

/**
 * Golpes de classe e subclasse (ADR 0040): cada um abre com um talento da árvore (`talent`). Os do capitão vão para o menu da luta; os do
 * bando, o tripulante usa sozinho quando decide bater. {cap} = quem usa, {foe} = o inimigo. Mesmo formato de BASE_MOVES.
 */
const classMoveStat = (who, id, step) => Object.freeze({ who, id, step });
const CLASS_MOVES = Object.freeze([
  // Capitão.
  { id: 'CLS-CAP-01', cls: 'capitao', talent: 'TAL-CAP-01', name: 'Ordem de Ataque', kind: 'ataque', power: 0.8, cost: 6, acc: 90, stat: classMoveStat('alvo', 'defesa', -1), line: '{cap} aponta a brecha na guarda de {foe} e entra por ela.' },
  { id: 'CLS-CAP-02', cls: 'capitao', talent: 'TAL-CAP-04', name: 'Bandeira no Alto', kind: 'reforco', power: 0, cost: 6, acc: 100, stat: classMoveStat('eu', 'defesa', 1), line: '{cap} se planta na frente do bando, e ninguém recua.' },
  { id: 'CLS-EST-01', cls: 'capitao', sub: 'Estrategista', talent: 'TAL-EST-01', name: 'Golpe Calculado', kind: 'ataque', power: 1, cost: 6, acc: 100, line: '{cap} espera o segundo certo e bate onde {foe} não cobriu.' },
  { id: 'CLS-EST-02', cls: 'capitao', sub: 'Estrategista', talent: 'TAL-EST-02', name: 'Armadilha', kind: 'status', power: 0, cost: 8, acc: 75, status: 'atordoado', line: '{cap} leva {foe} para o lugar que escolheu antes, e o chão some.' },
  { id: 'CLS-DIP-01', cls: 'capitao', sub: 'Diplomata', talent: 'TAL-DIP-01', name: 'Palavra que Pesa', kind: 'status', power: 0, cost: 4, acc: 85, stat: classMoveStat('alvo', 'forca', -1), line: '{cap} diz a {foe} uma coisa que ele não queria ouvir, e o braço dele pesa.' },
  { id: 'CLS-DIP-02', cls: 'capitao', sub: 'Diplomata', talent: 'TAL-DIP-02', name: 'Desarmar', kind: 'ataque', power: 0.7, cost: 6, acc: 80, stat: classMoveStat('alvo', 'forca', -1), line: '{cap} torce o pulso de {foe}, e a arma quase cai.' },
  { id: 'CLS-CAR-01', cls: 'capitao', sub: 'Carismático', talent: 'TAL-CAR-01', name: 'Chamar o Bando', kind: 'reforco', power: 0, cost: 6, acc: 100, stat: classMoveStat('eu', 'forca', 1), line: '{cap} chama o bando pelo nome, e o sangue esquenta.' },
  { id: 'CLS-CAR-02', cls: 'capitao', sub: 'Carismático', talent: 'TAL-CAR-02', name: 'Olhar de Capitão', kind: 'status', power: 0, cost: 5, acc: 85, stat: classMoveStat('alvo', 'velocidade', -1), line: '{cap} encara {foe}, e {foe} hesita meio segundo.' },
  { id: 'CLS-DUE-01', cls: 'capitao', sub: 'Duelista', talent: 'TAL-DUE-01', name: 'Estocada', kind: 'ataque', power: 1.1, cost: 6, acc: 95, line: '{cap} entra numa linha reta e acerta {foe} no peito.' },
  { id: 'CLS-DUE-02', cls: 'capitao', sub: 'Duelista', talent: 'TAL-DUE-02', name: 'Finta', kind: 'ataque', power: 0.9, cost: 6, acc: 100, stat: classMoveStat('alvo', 'defesa', -1), line: '{cap} finge um lado e bate no outro.' },
  // Bando: dois por classe, no primeiro e no terceiro talento.
  { id: 'CLS-CMB-01', cls: 'combatente', talent: 'TAL-CMB-01', name: 'Soco Duplo', kind: 'ataque', power: 1.2, cost: 6, acc: 90, line: '{cap} acerta {foe} com as duas mãos, uma depois da outra.' },
  { id: 'CLS-CMB-02', cls: 'combatente', talent: 'TAL-CMB-03', name: 'Investida', kind: 'ataque', power: 0.9, cost: 8, acc: 75, status: 'atordoado', line: '{cap} entra de ombro em {foe} e derruba o fôlego dele.' },
  { id: 'CLS-ART-01', cls: 'artilheiro', talent: 'TAL-ART-01', name: 'Tiro Certeiro', kind: 'ataque', power: 1.1, cost: 6, acc: 95, line: '{cap} mira com calma e o tiro pega {foe} no ombro.' },
  { id: 'CLS-ART-02', cls: 'artilheiro', talent: 'TAL-ART-03', name: 'Bala de Fumaça', kind: 'status', power: 0, cost: 6, acc: 80, status: 'cego', line: '{cap} atira no chão, e a fumaça cobre a cara de {foe}.' },
  { id: 'CLS-NAV-01', cls: 'navegador', talent: 'TAL-NAV-01', name: 'Rasteira de Convés', kind: 'ataque', power: 0.7, cost: 4, acc: 90, stat: classMoveStat('alvo', 'velocidade', -1), line: '{cap} passa o pé por baixo de {foe} no balanço do chão.' },
  { id: 'CLS-NAV-02', cls: 'navegador', talent: 'TAL-NAV-03', name: 'Golpe de Remo', kind: 'ataque', power: 1.1, cost: 6, acc: 85, line: '{cap} acerta {foe} com o que tinha na mão, e era pesado.' },
  { id: 'CLS-INV-01', cls: 'inventor', talent: 'TAL-INV-01', name: 'Bomba de Fumaça', kind: 'status', power: 0, cost: 6, acc: 80, status: 'cego', line: '{cap} joga uma engenhoca que estoura em fumaça na cara de {foe}.' },
  { id: 'CLS-INV-02', cls: 'inventor', talent: 'TAL-INV-03', name: 'Engenhoca Explosiva', kind: 'ataque', power: 1.2, cost: 8, acc: 80, line: '{cap} solta uma engenhoca nos pés de {foe}, e ela explode.' },
  { id: 'CLS-CRP-01', cls: 'carpinteiro', talent: 'TAL-CRP-01', name: 'Martelada', kind: 'ataque', power: 1.2, cost: 6, acc: 85, line: '{cap} desce o martelo em {foe} como quem prega tábua.' },
  { id: 'CLS-CRP-02', cls: 'carpinteiro', talent: 'TAL-CRP-03', name: 'Prego na Bota', kind: 'ataque', power: 0.8, cost: 6, acc: 85, stat: classMoveStat('alvo', 'velocidade', -1), line: '{cap} prega a bota de {foe} no chão, e ele tropeça.' },
  { id: 'CLS-COZ-01', cls: 'cozinheiro', talent: 'TAL-COZ-01', name: 'Chute de Cozinheiro', kind: 'ataque', power: 1.15, cost: 6, acc: 90, line: '{cap} guarda as mãos e acerta {foe} com a perna.' },
  { id: 'CLS-COZ-02', cls: 'cozinheiro', talent: 'TAL-COZ-03', name: 'Pimenta nos Olhos', kind: 'status', power: 0, cost: 4, acc: 80, status: 'cego', line: '{cap} joga um punhado de pimenta na cara de {foe}.' },
  { id: 'CLS-MED-01', cls: 'medico', talent: 'TAL-MED-01', name: 'Ponto de Pressão', kind: 'status', power: 0, cost: 6, acc: 75, status: 'atordoado', line: '{cap} aperta um ponto no pescoço de {foe}, e o corpo dele trava.' },
  { id: 'CLS-MED-02', cls: 'medico', talent: 'TAL-MED-03', name: 'Bisturi', kind: 'ataque', power: 0.8, cost: 6, acc: 90, status: 'sangrando', line: '{cap} abre um corte fino no braço de {foe}.' },
  { id: 'CLS-TIM-01', cls: 'timoneiro', talent: 'TAL-TIM-01', name: 'Golpe de Leme', kind: 'ataque', power: 1.1, cost: 6, acc: 90, line: '{cap} gira o corpo como quem vira o leme e acerta {foe}.' },
  { id: 'CLS-TIM-02', cls: 'timoneiro', talent: 'TAL-TIM-03', name: 'Salto de Abordagem', kind: 'ataque', power: 1.2, cost: 8, acc: 80, line: '{cap} salta de cima e cai em cima de {foe}.' },
  { id: 'CLS-VIG-01', cls: 'vigia', talent: 'TAL-VIG-01', name: 'Pedrada de Longe', kind: 'ataque', power: 1, cost: 4, acc: 95, line: '{cap} acerta {foe} de longe, sem ser visto.' },
  { id: 'CLS-VIG-02', cls: 'vigia', talent: 'TAL-VIG-03', name: 'Ponto Fraco', kind: 'ataque', power: 0.8, cost: 6, acc: 90, stat: classMoveStat('alvo', 'defesa', -1), line: '{cap} viu onde {foe} protege menos e bate ali.' },
  { id: 'CLS-MUS-01', cls: 'musico', talent: 'TAL-MUS-01', name: 'Nota Aguda', kind: 'status', power: 0, cost: 6, acc: 75, status: 'atordoado', line: '{cap} solta uma nota tão aguda que {foe} leva as mãos aos ouvidos.' },
  { id: 'CLS-MUS-02', cls: 'musico', talent: 'TAL-MUS-03', name: 'Batida de Tambor', kind: 'ataque', power: 1, cost: 6, acc: 90, line: '{cap} marca o ritmo e acerta {foe} na batida.' }
].map(m => Object.freeze(Object.assign({ branch: 'classe' }, m))));

/** Soma os efeitos de uma lista de talentos (TALENT_FX_MULT multiplica; o resto soma). Conta pura. */
function talentFxOf(ids) {
  const out = {};
  (ids || []).map(id => TALENT_TREE.find(t => t.id === id)).filter(Boolean).forEach(t => Object.keys(t.fx).forEach(k => {
    out[k] = TALENT_FX_MULT.includes(k) ? (out[k] || 1) * t.fx[k] : (out[k] || 0) + t.fx[k];
  }));
  return out;
}

/** O que o tripulante escolhe sozinho com os pontos que tem: os talentos da classe dele, na ordem. Conta pura. */
function crewTalentPicks(classId, points) {
  let left = Math.max(0, Math.floor(Number(points) || 0));
  const got = [];
  TALENT_TREE.filter(t => t.branch === 'classe' && t.cls === classId).forEach(t => {
    if (left >= t.cost && t.needs.every(n => got.includes(n))) { got.push(t.id); left -= t.cost; }
  });
  return got;
}

/** O que um tripulante sabe fazer numa briga, pela classe e pela subclasse. */
function crewRoundPart(classId, subClassId) {
  const front = [classId, subClassId].some(id => CREW_CLASSES.some(c => c.id === id && c.combatant));
  return front ? 'frente' : classId === 'medico' ? 'cura' : classId === 'musico' ? 'voz' : 'apoio';
}

/** Coragem (ou medo, se negativa) que a confiança no capitão dá. Conta pura. */
function trustCourage(trust) {
  const T = COMBAT_ROUND.crew.trust;
  return Number.isFinite(trust) ? Math.max(-T.fearMax, Math.min(T.fearMax, (trust - T.neutral) * T.fearPer)) : 0;
}

/**
 * O medo de um tripulante nesta rodada, de 0 a COMBAT_ROUND.crew.fear.max. Conta pura.
 * @param {{part: string, temperament: string, rankGap: number, hurt: boolean, captainLow: boolean, foeLow: boolean, fallen: number, morale: number, heart: number, order: string|null, trust?: number}} f
 *   rankGap = quantos ranks o inimigo está acima dele; heart = ânimo que o músico já deu; trust = confiança no capitão (50 não muda nada)
 * @returns {number}
 */
function crewDread(f) {
  const F = COMBAT_ROUND.crew.fear;
  const n = F.base + F.perRank * Math.max(0, f.rankGap) + (f.hurt ? F.hurt : 0) + (f.captainLow ? F.captainLow : 0) + F.perFallen * f.fallen
    + (f.part === 'frente' ? F.front : 0) + (f.foeLow ? F.foeLow : 0) + (f.order === 'avancar' ? F.ordered : 0)
    + F.perMorale * (f.morale - 50) + (F.temperament[f.temperament] || 0) - f.heart - trustCourage(f.trust);
  return Math.max(0, Math.min(F.max, Math.round(n)));
}

/**
 * O que o tripulante escolhe fazer sozinho, já passado o medo. Conta pura.
 * @param {{part: string, temperament: string, captainPct: number, healsLeft: number, reaches: boolean}} f
 *   reaches = o golpe dele encosta neste inimigo
 * @param {number} roll 0 a 1
 * @returns {'golpe'|'cobrir'|'distrair'|'tratar'|'animar'}
 */
function crewRoundChoice(f, roll) {
  if (f.part === 'cura') return f.healsLeft > 0 && f.captainPct < COMBAT_ROUND.crew.healBelowPct ? 'tratar' : 'distrair';
  if (f.part === 'voz') return roll < 0.5 ? 'animar' : 'distrair';
  if (f.captainPct < COMBAT_ROUND.lowPct && ['leal', 'generoso', 'prudente'].includes(f.temperament)) return 'cobrir';
  if (!f.reaches) return 'distrair';
  return f.part === 'frente' || roll < 0.4 ? 'golpe' : 'distrair';
}

/** Força (0 a 100) de uma conversa no meio da luta; vale quando chega a COMBAT_ROUND.needs. foeHurt vai de 0 (inteiro) a 1. Conta pura. */
function talkForce(kind, f) {
  const T = COMBAT_ROUND.talk[kind];
  if (!T) return 0;
  const again = T.repeat * f.said;
  const n = kind === 'provocar' ? T.base + T.perWit * f.wit + (f.place || 0) + again
    : kind === 'render' ? T.base + T.perHurt * f.foeHurt + T.perRank * f.rankOver + Math.min(T.maxCrew, T.perMember * f.standing) + (f.side === 'marinha' ? T.marine : 0) + again
      : (T.bySide[f.side] || T.bySide.outro) + T.perHurt * f.foeHurt + again;
  const max = kind === 'render' && (1 - f.foeHurt) * 100 > T.freshAbovePct ? T.freshMax : T.max;
  return Math.max(T.min, Math.min(max, Math.round(n)));
}

/**
 * Força (0 a 100) de uma ação livre; vale quando chega a COMBAT_ROUND.needs. Eixos do capitão contra os do inimigo,
 * cansaço, repetição e o que o lugar, o tempo e a leitura do inimigo somam. Conta pura.
 */
function tryForce(kind, mine, theirs, fatigue, repeated, place) {
  const T = COMBAT_ROUND.tryOut;
  const axes = T.kinds[kind].axes;
  const gap = axes.reduce((s, k) => s + (Number(mine[k]) || 0) - (Number(theirs[k]) || 0), 0) / axes.length;
  return Math.max(T.min, Math.min(T.max, Math.round(T.base + T.perAxis * gap + T.perFatigue * fatigue + COMBAT_ROUND.habit.tryStep * repeated + (place || 0))));
}

/** Quanto vale um golpe que o inimigo já viu `seen` vezes nesta luta. */
function habitMult(seen) {
  const list = COMBAT_ROUND.habit.mult;
  return list[Math.min(list.length - 1, Math.max(0, Math.floor(Number(seen) || 0)))];
}

/** Força do golpe pelo fôlego que sobra (0 a 100). */
function breathMult(breath) {
  const B = COMBAT_ROUND.breath;
  return breath < B.emptyAt ? B.emptyMult : breath < B.shortAt ? B.shortMult : 1;
}

/**
 * Velocidade de alguém nesta rodada: quem tem mais age antes. Conta pura.
 * @param {{base: number, act: string, legs?: number, breath?: number, extra?: number}} f legs = 1 inteiro, menos com ferida na perna
 */
function roundSpeed(f) {
  const S = COMBAT_ROUND.speed;
  return Math.max(1, Math.round(f.base * (f.legs === undefined ? 1 : f.legs) + (S.act[f.act] || 0) + (f.breath < COMBAT_ROUND.breath.shortAt ? S.shortBreath : 0) + (f.extra || 0)));
}

/**
 * Moral do inimigo (0 a 100) com a luta como ela está. Conta pura.
 * @param {{side: string, rankOver: number, hurt: number, crew: number, captainLow: boolean, helped: boolean, breaks: number}} f
 *   rankOver = ranks do inimigo acima do capitão; breaks = vezes que a guarda dele quebrou
 */
function foeNerve(f) {
  const N = COMBAT_ROUND.nerve;
  const n = (N.bySide[f.side] || N.bySide.outro) + N.perRank * f.rankOver + N.perHurt * f.hurt + N.perMember * f.crew
    + (f.captainLow ? N.captainLow : 0) + (f.helped ? N.helped : 0) + N.perBreak * f.breaks;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Jeitos de lutar: a ordem em que o inimigo usa golpe, golpe forte e guarda. Observar mostra o próximo. */
const FOE_STYLES = Object.freeze({
  insistente: Object.freeze({ label: 'bate, bate e solta o braço', turns: Object.freeze(['golpe', 'golpe', 'forte']) }),
  paciente: Object.freeze({ label: 'bate, espera e volta pesado', turns: Object.freeze(['golpe', 'guarda', 'forte']) }),
  cauteloso: Object.freeze({ label: 'guarda entre um golpe e outro', turns: Object.freeze(['golpe', 'guarda', 'golpe', 'forte']) })
});

/** O que o inimigo prepara, para quem já o leu. {foe} = inimigo. */
const FOE_TURN_TEXT = Object.freeze({
  golpe: 'vem com um golpe comum', forte: 'vem com um golpe forte', guarda: 'vai fechar a guarda', chamar: 'vai chamar reforço', fugir: 'procura a saída', render: 'está para largar a arma'
});

/** Pontos fracos que observar revela. Todo golpe rende mais; cada um ainda facilita uma coisa. */
const FOE_WEAK_POINTS = Object.freeze({
  perna: Object.freeze({ label: 'pisa torto de uma perna', gain: 'age mais tarde', speed: -12 }),
  punho: Object.freeze({ label: 'segura a arma com a mão cansada', gain: 'bate mais fraco', hit: 0.85 }),
  olho: Object.freeze({ label: 'enxerga mal de um lado', gain: 'cai fácil em engano', engano: 12 })
});

/**
 * Lugares de luta. mods: ambiente, engano e esquiva somam na ação livre; voz soma na conversa e na ordem; mine e foe multiplicam o golpe de
 * cada lado; crew multiplica o golpe do bando; flee multiplica o golpe da saída; breath soma no custo de cada golpe do capitão.
 * elements multiplica o golpe de quem usa aquele elemento, dos dois lados. at/near: o lugar dentro de uma frase. hint: o que muda, para o placar. bans: palavras que não cabem ali.
 * props: coisas do lugar que se usam uma vez. effect 'abre' (abre a guarda), 'fere' (hurtPct da vida do inimigo) ou 'cobre' (o golpe quase não entra).
 */
const BATTLE_GROUNDS = Object.freeze({
  porto: Object.freeze({
    label: 'Porto', at: 'nas docas', near: 'entre as caixas do cais', hint: 'coisa solta para usar, e plateia para ouvir',
    mods: Object.freeze({ ambiente: 5, voz: 5, elements: Object.freeze({ agua: 1.1 }) }),
    bans: /(^|[^\p{L}])(conv[ée]s|amurada|gurup[ée]s|retranca|cip[óo]s?|galhos?|folhas?|ru[íi]nas?|colunas?)(?![\p{L}])/iu,
    props: Object.freeze([
      Object.freeze({ id: 'caixas', label: 'Derrubar a pilha de caixas em cima de {foe}', re: /\b(caixas?|caixotes?|barril|barris|pilha)\b/, effect: 'fere', hurtPct: 8, tell: 'A pilha de caixas desce inteira, e {foe} some embaixo dela por um instante.' }),
      Object.freeze({ id: 'rede', label: 'Jogar uma rede de pesca em {foe}', re: /\bredes?\b/, effect: 'abre', tell: 'A rede abre no ar e fecha em {foe}, com cheiro de peixe e tudo.' }),
      Object.freeze({ id: 'carroca', label: 'Brigar por trás de uma carroça parada', re: /\bcarrocas?\b/, effect: 'cobre', tell: 'A carroça fica entre os dois, e {foe} acerta mais madeira do que gente.' })
    ])
  }),
  conves: Object.freeze({
    label: 'Convés', at: 'no convés', near: 'no convés que balança', hint: 'chão que balança: esquivar é pior, usar o lugar é melhor, e sair custa mais',
    mods: Object.freeze({ esquiva: -6, ambiente: 8, flee: 1.25, elements: Object.freeze({ agua: 1.1, terra: 0.85 }) }),
    bans: /(^|[^\p{L}])(cais|docas?|ruas?|esquinas?|becos?|tavernas?|carro[çc]as?|cip[óo]s?|galhos?|ru[íi]nas?|colunas?|muros?|portas? da rua|janelas?|parede)(?![\p{L}])/iu,
    props: Object.freeze([
      Object.freeze({ id: 'retranca', label: 'Soltar a retranca na altura de {foe}', re: /\b(retranca|verga|mastro|vela)\b/, effect: 'fere', hurtPct: 8, tell: 'A retranca varre o convés e pega {foe} no meio do peito.' }),
      Object.freeze({ id: 'cabo', label: 'Puxar o cabo debaixo dos pés de {foe}', re: /\b(cabos?|cordas?|amarras?)\b/, effect: 'abre', tell: 'O cabo estica, o pé de {foe} vai junto, e o resto dele fica para trás.' }),
      Object.freeze({ id: 'bote', label: 'Brigar por trás do bote virado', re: /\bbotes?\b/, effect: 'cobre', tell: 'O bote virado leva a pior, e {foe} perde tempo dando a volta.' })
    ])
  }),
  mata: Object.freeze({
    label: 'Mata', at: 'na trilha da mata', near: 'entre as árvores', hint: 'tronco para se esconder: esquivar e sair é mais fácil, e o bando se atrapalha',
    mods: Object.freeze({ esquiva: 10, engano: 4, crew: 0.8, flee: 0.6, elements: Object.freeze({ fogo: 1.1 }) }),
    bans: /(^|[^\p{L}])(cais|docas?|ruas?|esquinas?|becos?|tavernas?|carro[çc]as?|caixas?|caixotes?|barr(?:il|is)|redes?|conv[ée]s|amurada|portos?|portas?|janelas?|corrim[ãa]o|lampi[ãa]o|banco|parede|muros?|ru[íi]nas?|colunas?)(?![\p{L}])/iu,
    props: Object.freeze([
      Object.freeze({ id: 'galho', label: 'Soltar um galho dobrado em {foe}', re: /\b(galhos?|tronco|arvores?)\b/, effect: 'fere', hurtPct: 8, tell: 'O galho dobra, solta e acha {foe} na altura do rosto.' }),
      Object.freeze({ id: 'cipo', label: 'Esticar um cipó no caminho de {foe}', re: /\b(cipos?|raiz|raizes)\b/, effect: 'abre', tell: 'O cipó sobe do chão na hora certa, e {foe} descobre a mata com o queixo.' }),
      Object.freeze({ id: 'moita', label: 'Sumir na moita e voltar por outro lado', re: /\b(moitas?|mato|folhas?|folhagem)\b/, effect: 'cobre', tell: 'As folhas fecham, e {foe} bate em verde.' })
    ])
  }),
  ruina: Object.freeze({
    label: 'Ruína', at: 'nas ruínas', near: 'entre as paredes caídas', hint: 'canto escuro para enganar, e chão ruim para esquivar',
    mods: Object.freeze({ engano: 10, ambiente: 5, esquiva: -4, elements: Object.freeze({ terra: 1.1, sombra: 1.1 }) }),
    bans: /(^|[^\p{L}])(cais|docas?|ruas?|esquinas?|becos?|tavernas?|carro[çc]as?|caixas?|caixotes?|barr(?:il|is)|redes?|conv[ée]s|amurada|portos?|portas?|janelas?|corrim[ãa]o|lampi[ãa]o|banco|cip[óo]s?|galhos?)(?![\p{L}])/iu,
    props: Object.freeze([
      Object.freeze({ id: 'coluna', label: 'Empurrar a coluna rachada em cima de {foe}', re: /\b(colunas?|parede|estatuas?|muro)\b/, effect: 'fere', hurtPct: 8, tell: 'A coluna pensa um pouco e cai, e {foe} não pensa rápido o bastante.' }),
      Object.freeze({ id: 'laje', label: 'Atrair {foe} para a laje solta', re: /\b(lajes?|piso|buraco)\b/, effect: 'abre', tell: 'A laje cede um palmo, e o palmo basta para {foe} abrir os braços.' }),
      Object.freeze({ id: 'arco', label: 'Brigar por trás do arco de pedra', re: /\b(arcos?|pedras?|entulho)\b/, effect: 'cobre', tell: 'A pedra velha aguenta mais um golpe, e {foe} sacode a mão.' })
    ])
  })
});

/** Tempo e hora na luta: os mesmos campos de BATTLE_GROUNDS.mods. slowWatch = observar rende menos. */
const BATTLE_SKIES = Object.freeze({
  chuva: Object.freeze({ label: 'Chuva', hint: 'chão liso: esquivar é pior, usar a lama é melhor', mods: Object.freeze({ esquiva: -8, ambiente: 8, mine: 0.95, foe: 0.95, elements: Object.freeze({ fogo: 0.8, agua: 1.15, raio: 1.1 }) }) }),
  vento: Object.freeze({ label: 'Vento', hint: 'a voz não chega, e o bando se desencontra', mods: Object.freeze({ voz: -10, crew: 0.9, elements: Object.freeze({ vento: 1.15 }) }) }),
  neblina: Object.freeze({ label: 'Neblina', hint: 'enganar, esquivar e sair é mais fácil; observar demora', mods: Object.freeze({ esquiva: 8, engano: 10, crew: 0.85, flee: 0.6, slowWatch: true, elements: Object.freeze({ luz: 0.85, agua: 1.1 }) }) }),
  frio: Object.freeze({ label: 'Frio', hint: 'cada golpe custa mais fôlego', mods: Object.freeze({ breath: 3, elements: Object.freeze({ gelo: 1.15, fogo: 0.9 }) }) }),
  calor: Object.freeze({ label: 'Calor', hint: 'cada golpe custa mais fôlego', mods: Object.freeze({ breath: 4, elements: Object.freeze({ fogo: 1.1, luz: 1.1, gelo: 0.8, sombra: 0.9 }) }) }),
  noite: Object.freeze({ label: 'Noite', hint: 'enganar e sair é mais fácil; observar demora', mods: Object.freeze({ engano: 8, flee: 0.75, slowWatch: true, elements: Object.freeze({ sombra: 1.15 }) }) })
});
/** Frente do tempo (WEATHER_KINDS) → o que ela põe na luta. */
const SKIES_BY_WEATHER = Object.freeze({ chuva: ['chuva'], tempestade: ['chuva', 'vento'], ciclone: ['chuva', 'vento'], nevoeiro: ['neblina'], nevasca: ['frio', 'vento'], vento_proa: ['vento'], anomalia: ['vento'], cinzas: ['calor', 'neblina'] });

/** O tempo e a hora que pesam na luta. Conta pura. @returns {string[]} chaves de BATTLE_SKIES */
function battleSkies(weatherKind, phase) {
  const dark = phase === 'noite' || phase === 'madrugada';
  const hot = (weatherKind === 'ceu_aberto' && phase === 'tarde') || (weatherKind === 'calmaria' && !dark);
  return (SKIES_BY_WEATHER[weatherKind] || []).concat(hot ? ['calor'] : [], dark ? ['noite'] : []);
}

/**
 * Lugar, tempo, hora e corpo do capitão somados num só conjunto de pesos. Conta pura.
 * @param {string} groundId
 * @param {string[]} skies
 * @param {object} [body] regra da raça do capitão (RACES[].rules): o que o corpo dele muda sempre, neste lugar e neste tempo
 */
function battleMods(groundId, skies, body) {
  const out = { ambiente: 0, engano: 0, esquiva: 0, voz: 0, breath: 0, mine: 1, foe: 1, crew: 1, flee: 1, slowWatch: false, elements: {} };
  const ground = BATTLE_GROUNDS[groundId] ? groundId : 'porto';
  const now = (skies || []).filter(id => BATTLE_SKIES[id]);
  const add = (mods) => ['ambiente', 'engano', 'esquiva', 'voz', 'breath'].forEach(k => { out[k] += (mods && mods[k]) || 0; });
  [BATTLE_GROUNDS[ground]].concat(now.map(id => BATTLE_SKIES[id])).forEach(({ mods }) => {
    add(mods);
    ['mine', 'foe', 'crew', 'flee'].forEach(k => { out[k] *= mods[k] || 1; });
    Object.entries(mods.elements || {}).forEach(([el, mult]) => { out.elements[el] = (out.elements[el] || 1) * mult; });
  });
  Object.keys(out.elements).forEach(el => { out.elements[el] = Math.round(Math.max(ELEMENT_RULES.place[0], Math.min(ELEMENT_RULES.place[1], out.elements[el])) * 100) / 100; });
  if (body) [body.base, body.grounds[ground]].concat(now.map(id => body.skies[id])).forEach(add);
  out.breath = Math.max(0, out.breath);
  out.slowWatch = now.some(id => BATTLE_SKIES[id].mods.slowWatch && !(body && body.clearSight.includes(id)));
  return out;
}

/** A frase cabe neste lugar de luta? */
function groundFits(text, groundId) {
  const g = BATTLE_GROUNDS[groundId];
  return !g || !g.bans.test(String(text || ''));
}

/**
 * Lutas que se vencem fazendo outra coisa. weight: peso no sorteio do mundo, que decide na primeira vista se a luta tem objetivo
 * (plain = luta comum). need: passos. limit: rodadas até o objetivo se perder (0 = não se perde). act: a escolha; {who} = quem precisa de ajuda.
 * porta: segura quem defende; lider: aberto o caminho, o resto larga tudo quando o líder cai a leaderPct da vida.
 */
const BATTLE_GOALS = Object.freeze({
  plain: 65,
  salvar: Object.freeze({ weight: 12, need: 2, limit: 5, title: 'Tirar {who} do meio da briga', act: 'Alcançar {who} e abrir caminho para fora', risk: '{foe} aproveita quem está de mãos ocupadas', lose: 'demorar demais, e {who} se machuca' }),
  carga: Object.freeze({ weight: 12, need: 2, limit: 6, title: 'Sair com a carga que {foe} guarda', act: 'Agarrar a carga e procurar a saída', risk: '{foe} aproveita quem está de mãos ocupadas', lose: 'demorar demais, e levam a carga embora', prizeByRank: Object.freeze({ E: 500, D: 900, C: 2000, B: 6000, A: 20000, S: 70000, SS: 200000, SSS: 700000 }) }),
  porta: Object.freeze({ weight: 0, need: 3, limit: 0, title: 'Segurar a passagem até o bando sair', act: 'Plantar o pé e segurar a passagem', risk: 'Defender demais quebra a guarda', lose: '' }),
  lider: Object.freeze({ weight: 11, need: 1, limit: 0, title: 'Derrubar {foe}, e o resto larga tudo', act: 'Abrir caminho entre a gente de {foe}', risk: 'É muita mão para pouco espaço', lose: '', wallMult: 0.6, leaderPct: 40 }),
  /** Quem vem atrás do cartaz e encontra o capitão com o bando: peso de segurar a passagem. */
  pursuitDoor: 35
});

/**
 * Luta de grupo (ADR 0045): até maxFoes inimigos contra o capitão e até maxAllies aliados. 6 é teto, não regra: quantos vêm sai de
 * quem puxou a briga (size), do lugar, da hora e de quanta gente o capitão tem.
 * - size: por tipo de gente, alonePct = chance de vir sozinho; mates = quantos vêm junto, de um número a outro. outro: briga de rua.
 * - wildLess: a menos no mato e na ruína. portGuard: Marinha a mais no porto, de dia. over: quantos o outro lado pode ter a mais que o do
 *   capitão (arc1 = antes de o arco 1 acabar; chase = quem veio atrás do cartaz). soloMax: inimigos no máximo contra um capitão sozinho; soloChase: o mesmo, com gente atrás do cartaz.
 * - locals: gente conhecida da ilha, do mesmo lado e de mal com o capitão, que entra antes dos capangas.
 * - rankBelow: degraus abaixo de quem manda. hpPct: vida do capanga. strikeMult: golpe de tripulante no inimigo que ele segura; roomPct: teto
 *   dele por rodada, em % da vida do alvo.
 * - flankers: quantos inimigos, além do alvo, acham espaço no capitão por rodada; flankMult e leadMult: força desses golpes; coverCost: guarda que eles gastam.
 * - grit: quanto um golpe tira da firmeza (0 a 100) de quem do bando segura um inimigo; woundAt = vira ferida; no zero, sai da luta.
 * - leaderFall: quanto o ânimo do resto cai sem quem manda; perFoe: ânimo por companheiro de pé. priceOther: parte do preço de cada um no acordo.
 * - talkPerFoe: conversa de rendição com gente em volta. wide: golpe largo {targets, mult}. purse: bolso de quem caiu, por rank.
 */
const GROUP_RULES = freezeDeep({
  maxFoes: 6, maxAllies: 5,
  size: {
    patrulha: { alonePct: 0, mates: [2, 4] }, marinha: { alonePct: 25, mates: [1, 2] }, cacador: { alonePct: 45, mates: [1, 2] }, cobrador: { alonePct: 40, mates: [1, 2] },
    escolta: { alonePct: 0, mates: [1, 3] }, cerco: { alonePct: 0, mates: [1, 4] }, chefe: { alonePct: 0, mates: [5, 5] }, porto: { alonePct: 20, mates: [1, 2] },
    rival: { alonePct: 50, mates: [1, 2] }, outro: { alonePct: 45, mates: [1, 2] }
  },
  wildLess: 1, portGuard: 1, over: { arc1: 0, normal: 1, chase: 2, chefe: 0 }, soloMax: 1, soloChase: 2,
  locals: 2, rankBelow: [1, 2], hpPct: 45,
  strikeMult: 3, roomPct: 30,
  flankers: 2, flankMult: 0.45, leadMult: 0.9, coverCost: 0.4,
  grit: { full: 100, woundAt: 40, hit: 12, perRank: 1.35, swing: 0.25, forte: 1.4, haki: 0.7 },
  leaderFall: 25, perFoe: 3, priceOther: 0.4, talkPerFoe: 5,
  wide: { targets: 2, mult: 0.6 },
  purse: { E: 40, D: 75, C: 200, B: 600, A: 2000, S: 7500, SS: 25000, SSS: 100000 }
});

/**
 * Quem se oferece para a luta antes do primeiro golpe. A vontade de cada um (em %) sai do gênio, da confiança no capitão, do ofício e de
 * quem está do outro lado; quem confia menos que minTrust não se oferece. A chance de alguém falar é someone mais a maior vontade a bordo,
 * entre least e cap, e por isso não depende do tamanho do bando: com uma pessoa só a oferta também acontece. Fala primeiro quem tem mais
 * vontade, com swing de sorte; o segundo só vem pela vontade dele. max = quantos dão um passo à frente na mesma luta.
 * Quem foi por vontade própria tem menos medo (courage) e perde menos firmeza (grit). refused: gênios que levam o não a mal.
 */
const VOLUNTEER_RULES = freezeDeep({
  max: 2, minTrust: 35, trustFrom: 50, perTrust: 0.3, front: 6, again: 25, hurt: -12, perRank: -4, someone: 45, least: 25, cap: 80, swing: 30,
  base: { impulsivo: 24, leal: 22, orgulhoso: 18, generoso: 18, brincalhao: 12, curioso: 12, reservado: 6, prudente: 5 },
  courage: 12, grit: 0.75, bond: 1, refused: ['impulsivo', 'orgulhoso']
});

/** O que a pessoa diz ao se oferecer, pelo motivo mais forte; sem motivo de fora, fala o gênio dela. {foe} = quem puxou a briga. */
const VOLUNTEER_LINES = freezeDeep({
  again: ['De novo {foe}? Dessa vez eu vou junto.', 'Eu lembro de {foe}. Me deixa ir, que ficou conta aberta.'],
  hurt: ['Tá doendo, sim. Eu vou assim mesmo.', 'Com um braço bom eu ainda ajudo. Me leva.'],
  many: ['É gente demais para tão pouco de nós. Eu vou.', 'Você contou quantos são? Eu contei. Vou junto.'],
  impulsivo: ['Eu vou. Já tô indo, aliás.', 'Me põe nessa. Ficar olhando me dá coceira.'],
  leal: ['Sozinho você não vai. Eu fico do seu lado.', 'Onde você for, eu vou. Hoje também.'],
  orgulhoso: ['Deixa {foe} comigo e repara como se faz.', 'Você vai querer alguém bom do lado. Tô aqui.'],
  generoso: ['Deixa que eu levo uns no seu lugar.', 'Se alguém vai apanhar hoje, que divida comigo.'],
  brincalhao: ['Eu vou, mas quero uma janta boa depois.', 'Posso ir? Prometo apanhar com estilo.'],
  curioso: ['Quero ver de perto como {foe} luta. Me leva?', 'Nunca vi {foe} brigar. Vou junto e te conto o que reparei.'],
  reservado: ['Hoje eu vou.', 'Me dá um lugar nessa. Depois a gente conversa.'],
  prudente: ['Fiz as contas. Comigo lá, a chance é melhor.', 'Não gosto disso. Por isso é melhor eu ir.']
});

/** A cena mostra que alguém quer ir ({who}) antes de o capitão responder. */
const VOLUNTEER_STEPS = Object.freeze(['{who} dá um passo à frente antes que alguém peça.', '{who} já está arregaçando a manga e olha para {cap}, esperando um sim.', '{who} se põe ao lado de {cap} e não diz nada. Nem precisa.']);

/** Quantos são, por extenso. */
const COUNT_WORDS = Object.freeze({ 2: 'dois', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis' });

/** O que a luta de grupo conta. {foe} = um deles, {lead} = quem manda, {who} = alguém do bando, {cap} = capitão, {n} = quantos são. */
const GROUP_LINES = freezeDeep({
  open: ['{foe} não veio só. São {n}, e já estão se espalhando.', 'Atrás de {foe} aparece mais gente: {n} ao todo.', '{foe} levanta a mão, e a gente que parecia só estar por ali se junta. São {n}, contando quem levantou a mão.'],
  flank: ['{foe} entra pelo lado e acerta {cap}.', 'Enquanto {cap} olha para a frente, {foe} bate por trás.', '{foe} acha um espaço aberto e usa.', '{cap} vê {foe} tarde demais.'],
  miss: ['{foe} tenta entrar pelo lado e encontra a guarda fechada.', '{foe} bate, e {cap} já não estava ali.'],
  hurt: ['{who} sangra e não larga {foe}.', '{foe} pega {who} em cheio. {who} cospe e volta.', '{who} leva a pior numa troca com {foe} e continua de pé.'],
  out: ['{who} cai diante de {foe} e não levanta.', '{foe} derruba {who}. Alguém puxa o corpo para fora do caminho.'],
  vitoria: ['{foe} cai e fica no chão.', '{foe} dá dois passos sem rumo e desaba.', '{foe} não levanta mais. Falta gente, mas falta menos.'],
  rendicao: ['{foe} solta a arma e sai do caminho com as mãos à vista.', '{foe} larga tudo no chão e senta. Para essa pessoa, acabou.'],
  fuga_inimigo: ['{foe} olha em volta, faz a conta e corre.', '{foe} vai recuando devagar, e depois não vai mais devagar.'],
  leader: ['Sem {lead} na briga, o resto se olha. Ninguém quer ser o próximo.', 'Alguém grita o nome de {lead} e ninguém responde. O resto hesita.'],
  joins: ['Mais alguém chega correndo: {foe}.', '{foe} aparece na esquina, sem fôlego, e entra na briga assim mesmo.']
});

/** O que se vê cada tripulante fazer na rodada. {foe} = inimigo, {cap} = capitão. */
const CREW_ROUND_ACTS = Object.freeze({
  golpe: Object.freeze({ mark: 'Ataque', lines: Object.freeze(['acerta {foe} pelo lado que ninguém olhava', 'entra na briga sem pedir licença e bate em {foe}', 'faz {foe} dividir a atenção e cobra por isso', 'acha uma brecha e bate em {foe} antes de ela fechar', 'espera {foe} respirar e bate nessa hora', 'acerta o joelho de {foe} e pede desculpa por hábito', 'entra por baixo da guarda de {foe}', 'bate em {foe} e já está longe quando vem o troco']) }),
  cobrir: Object.freeze({ mark: 'Proteção', lines: Object.freeze(['se mete entre {foe} e {cap}', 'fecha a passagem com o corpo, e {foe} precisa dar a volta', 'puxa {cap} pela gola no segundo certo', 'segura o braço de {foe} o bastante para {cap} sair dali', 'toma o lugar de {cap} e aguenta o tranco']) }),
  distrair: Object.freeze({ mark: 'Distração', lines: Object.freeze(['grita e atira o que tem na mão, e {foe} vira o rosto', 'dá a volta por trás e obriga {foe} a contar gente', 'chuta uma caixa no caminho de {foe}', 'chama {foe} pelo nome errado, três vezes', 'aponta para trás de {foe}, onde não há ninguém', 'assobia bem no ouvido de {foe} e sai correndo', 'imita a voz de {foe} até alguém rir']) }),
  tratar: Object.freeze({ mark: 'Cuidado', lines: Object.freeze(['aperta um pano no corte de {cap} entre um golpe e outro', 'amarra o braço de {cap} com três voltas e um nó, sem parar de andar']) }),
  animar: Object.freeze({ mark: 'Ânimo', lines: Object.freeze(['puxa uma cantiga no meio do barulho, e o bando respira junto', 'bate o ritmo na madeira, e quem ia recuar fica']) }),
  hesitar: Object.freeze({ mark: 'Medo', lines: Object.freeze(['olha para {foe} e não sai do lugar', 'levanta a mão e não completa o gesto', 'dá um passo para trás e finge que era de propósito']) }),
  fugir: Object.freeze({ mark: 'Medo', lines: Object.freeze(['larga tudo e corre para a rua de trás', 'some no meio de quem assistia']) }),
  recuar: Object.freeze({ mark: 'Recuo', lines: Object.freeze(['sai do alcance de {foe} e espera', 'recua sem dar as costas']) })
});

/** Dois do bando que se conhecem bem batem juntos. {a} e {b} = quem ataca, {foe} = inimigo. */
const CREW_DUO_LINES = Object.freeze([
  '{a} abaixa, {b} passa por cima. Ninguém combinou isso, e {foe} também não esperava.',
  '{a} bate de um lado, e {b} já está do outro. Os dois riem ao mesmo tempo.',
  '{b} nem olha para o lado: sabe onde {a} vai estar. O golpe dos dois chega junto em {foe}.',
  '{a} segura a atenção de {foe} por um segundo, e {b} usa o segundo inteiro.',
  '{a} diz só o nome de {b}. É o bastante.'
]);

/**
 * Duelo de rua (UVP_COMBAT_RESOLVER, ADR 0027): um contra um, com as duas partes de acordo.
 * Quem chama é gente da ilha que não gosta do capitão (everyDays, pct, rankGap) ou o próprio capitão, no meio de uma luta (ask: a força
 * do convite, que vale em COMBAT_ROUND.needs). betrayPct: quem quebra a palavra quando está perdendo, por lado. settle: o que cada fim
 * muda; likes: o que o bando acha, por temperamento (positivo aproxima, negativo pesa).
 */
const STREET_DUEL = freezeDeep({
  minHpPct: 60, everyDays: 6, pct: 35, rankGap: 1,
  ask: { bySide: { marinha: 42, cacador: 48, outro: 56, civil: 0 }, perRank: 8, perHurt: -45, perMember: 4, maxCrew: 12 },
  betrayPct: { marinha: 20, cacador: 45, outro: 35 },
  settle: {
    ganhou: { honor: 3, fame: 2, standing: 4, relation: 1, likes: { orgulhoso: 2, leal: 1, impulsivo: 1 } },
    perdeu: { honor: 2, standing: 1, relation: 1, likes: { leal: 1 } },
    quebrou: { honor: -5, infamy: 2, standing: -5, relation: -2, likes: { orgulhoso: -5, leal: -3, generoso: -3 } },
    traido: { honor: 1, fame: 1, standing: 2, relation: -1, likes: { leal: 2, generoso: 1 } },
    recusou: { fame: -1, standing: -1, likes: { orgulhoso: -3, impulsivo: -3, prudente: 2 } }
  },
  signs: [
    '{foe} está parado no meio do caminho, sem ninguém do lado. "Você e eu. O resto assiste."',
    '{foe} risca o chão com a ponta da bota e aponta para o outro lado do risco. Quem estava em volta entende antes do bando.',
    '{foe} manda o recado por um menino: um contra um, hoje, sem dedo de fora. O menino quer saber a resposta para contar primeiro.'
  ],
  yes: [
    '{cap} entrega o que pesa para o bando e pisa no espaço vazio. Ninguém entra, ninguém sai.',
    '{foe} faz que sim com a cabeça. A roda se abre sozinha, do tamanho certo.'
  ],
  no: [
    '{cap} diz que hoje não. {foe} encolhe os ombros, e a roda se desfaz com um muxoxo.',
    '{cap} passa ao largo. {foe} não vai atrás, mas também não abaixa a voz.'
  ],
  askYes: ['"Só nós dois", diz {cap}. {foe} olha o bando, olha {cap} e concorda. Quem está em volta dá um passo para trás.', '{foe} aceita com um gesto curto. O bando baixa as armas sem gostar da ideia.'],
  askNo: ['"Só nós dois", diz {cap}. {foe} ri e não abaixa a arma para ninguém.', '{foe} não aceita. Quem está ganhando não muda a regra.'],
  broke: ['{cap} chama, e a regra acaba ali. A roda vaia.', 'A palavra dura até a primeira dificuldade. {foe} ri sem achar graça.'],
  betrayed: ['{foe} assobia, e aparece gente que não estava na roda. O trato era outro.', '{foe} grita um nome, e o nome vem correndo. Lá se foi a palavra.']
});

/**
 * Duelo contra chefão (ADR 0028). O chefe é um capitão do códex (LIVING_CREWS_600) que para numa ilha do mar do bando por uns dias e vai
 * embora com ou sem o capitão. Assento desafiado e chefe do cais lutam pelas mesmas regras de luta.
 * gapDays/stayDays: folga entre um chefe e outro, e quanto ele fica; hearDays: dias até o boato chegar a quem está num porto do mesmo mar.
 * train/info: preparo, um dia por vez; strike e clash = o que cada treino soma no golpe e no choque.
 * first: encontro antes da luta, sem sorteio (needs); trainSum/infoSum = o que o preparo ajuda. conversa: breath e guard = como o chefe
 *   começa se ela der certo; morale e habit = o preço de perdê-la. choque: foeHpPct = a vida dele depois; hpPct e fatigue = o que custa perder.
 * phases: vida (%) em que o chefe muda de jeito; modes: turns = ordem das vezes, hit = golpe dele, taken = golpe que ele leva.
 * tell: força do golpe anunciado. clash: diferença que decide o choque e o que ele faz com cada lado.
 * will: aguentar uma queda, com motivo, uma vez por luta; days = o corpo cobra depois. stepIn: quem entra na luta sem ser chamado.
 * lesson: o que se aprende com o chefe, em sessões espaçadas. Nunca é o poder dele.
 */
const CHIEF_RULES = freezeDeep({
  gapDays: [12, 20], stayDays: [30, 45], hearDays: 2, nearIslands: 8, healPct: 10,
  train: { max: 3, hours: 24, strike: 0.04, clash: 4 }, info: { max: 3, hours: 24, price: 300 },
  first: {
    needs: 50, hours: 2,
    conversa: { base: 44, axes: ['EI', 'IP'], perAxis: 0.6, trainSum: 0, infoSum: 7, breath: 60, guard: 50, morale: -4, habit: 2 },
    choque: { base: 44, axes: ['PD', 'HT'], perAxis: 0.6, trainSum: 7, infoSum: 2, foeHpPct: 88, hpPct: 20, fatigue: 15 }
  },
  shipAlone: { pct: 30, hold: 0.3 },
  phases: [60, 30], phaseBreath: 40,
  modes: {
    furia: { label: 'parte para tudo ou nada', turns: ['forte', 'golpe', 'forte'], hit: 1.1, taken: 1.1 },
    muralha: { label: 'se fecha e espera o erro', turns: ['guarda', 'forte', 'guarda', 'golpe'], hit: 1, taken: 1 },
    caca: { label: 'só tem olhos para o capitão', turns: ['golpe', 'forte', 'golpe'], hit: 1, taken: 1, speed: 12, onlyCaptain: true }
  },
  tell: 1.8,
  clash: { edge: 6, breath: -15, win: { mine: 1.3, foe: 0.3 }, draw: { mine: 0.7, foe: 0.7 }, lose: { mine: 0.5, foe: 1.15, guard: -40 } },
  will: { hpPct: 12, bond: 60, days: 5, lostDays: 90 }, standing: 8,
  stepIn: { belowPct: 35, trust: 60, basePct: 40, perTrust: 1.5 },
  lesson: { minRounds: 4, sessions: 6, restDays: 3, hours: 6,
    kinds: {
      folego: { label: 'dosar o fôlego no golpe forte', heavyExtra: -4 }, guarda: { label: 'segurar golpe pesado com o corpo todo', guardCost: 0.85 },
      leitura: { label: 'ler o corpo antes do golpe', watch: 1 }, choque: { label: 'encontrar o golpe do outro no meio do caminho', clash: 5 }
    } }
});

/** Frases do duelo contra chefão. {foe} = o chefe, {cap} = o capitão, {who} = alguém do bando, {crew} = o bando do chefe, {ilha} = onde ele está. */
const CHIEF_LINES = freezeDeep({
  rumor: 'Dizem no cais que {foe}, à frente de {crew}, parou em {ilha}. Quem veio de lá não quis contar o resto.',
  poster: ['O cartaz de {foe} está pregado por cima de todos os outros. Alguém escreveu embaixo, a lápis: {ilha}.', 'Duas mesas falam baixo de {foe} e de {ilha}. Quando {cap} olha, mudam de assunto.'],
  here: ['Metade das portas está fechada, e é dia de feira. {foe} está nesta ilha, e {crew} ocupa o melhor pedaço do cais.', 'Ninguém aponta, mas todo mundo olha para o mesmo lado. {foe} está ali, sem pressa.'],
  back: ['{foe} continua na ilha. Depois daquele encontro, abre-se espaço quando {cap} passa.', 'Do outro lado do cais, {foe} vê {cap} e não desvia o olhar.'],
  gone: '{foe} deixou {ilha} com {crew} e com tudo o que quis levar.',
  train: ['{cap} repete o mesmo movimento até escurecer, pensando em {foe}.', 'O braço de {cap} pede para parar no meio da tarde. {cap} não para.', '{cap} treina contra um tronco amarrado em corda, que volta sempre de onde não se espera.'],
  info: ['Quem perdeu para {foe} fala devagar e olha para a porta. {cap} paga a bebida e escuta.', 'Uma pessoa que remendou {foe} uma vez conta onde a linha passou. {cap} guarda cada detalhe.', '{cap} ouve a mesma briga contada por gente diferente e fica só com o que todos repetem.'],
  talkWon: ['{cap} fala pouco e não recua. {foe} ri, mas é {foe} quem olha para o lado primeiro.', '"Você veio pedir ou avisar?" "Avisar", diz {cap}. {foe} demora a responder.'],
  talkLost: ['{foe} escuta até o fim e diz, na frente de todos, o que {cap} mais teme. Acerta. O bando ouviu.', '{cap} começa bem e se perde no meio. {foe} só espera, e o silêncio faz o resto.'],
  clashWon: ['Um golpe de cada lado, e é {foe} quem dá um passo para trás. O cais inteiro prende o ar.', '{cap} entra antes de {foe} terminar a frase. Quando os dois se afastam, a mão de {foe} está na costela.'],
  clashLost: ['Um golpe só. {cap} acorda do outro lado de uma pilha de caixas, com {foe} já de costas, indo embora.', '{foe} nem tira o casaco. {cap} descobre no chão a distância que existe entre os dois.'],
  go: ['{foe} levanta quando vê {cap} chegar. Quem estava perto já tinha ido embora.', '"Demorou", diz {foe}. {cap} não responde. Não veio para isso.'],
  shipRobbed: 'Enquanto o bando inteiro estava em terra, alguém subiu no navio sem dono à vista e saiu com o que deu para carregar.',
  tell: ['{foe} recua meio passo e enche o peito. O próximo golpe vem com tudo, e {foe} quer que {cap} saiba.', 'O chão range debaixo do pé de {foe}. Vem um golpe grande, e dá para ver de onde.', '{foe} abaixa o ombro e não faz som nenhum por um instante. Quem já apanhou na vida sabe o que vem depois.', '{foe} troca o pé de apoio e para de piscar. A próxima pancada já está escolhida.', 'O ar em volta de {foe} fica pesado. Ou alguém sai da frente, ou alguém aguenta.'],
  furia: ['{foe} cospe no chão e ri. Daqui para a frente, não guarda mais nada.', '{foe} larga a paciência no mesmo lugar em que largou o casaco.'],
  muralha: ['{foe} para de avançar. Fecha os braços, firma os pés e espera {cap} errar.', 'O jeito de {foe} muda: menos passos, menos brechas, nenhuma pressa.'],
  caca: ['{foe} deixa de olhar para o resto. Só existe {cap} na frente.', '{foe} vira o corpo inteiro para {cap}. O bando grita, e é como se ninguém gritasse.'],
  clash: {
    win: ['Os dois golpes se encontram no meio, e é o braço de {foe} que cede.', 'O choque estala como mastro partindo. {foe} perde o apoio, {cap} não.'],
    draw: ['Os dois golpes se encontram e param. Por um instante ninguém ganha, e os dois são jogados para trás.', 'O choque levanta poeira dos dois lados. {cap} e {foe} abrem distância sem combinar.'],
    lose: ['Os dois golpes se encontram, e o de {foe} passa por cima.', '{cap} bate de frente com {foe} e sente o braço inteiro voltar.']
  },
  will: {
    alguem: ['{cap} já estava caindo quando ouviu {who}. O joelho encosta no chão, e não passa disso.', 'Era para acabar ali. {cap} lembra de quem está atrás, {who}, e o corpo obedece mais uma vez.'],
    revanche: ['{cap} já conhece esse chão, e não volta para ele hoje.', 'Da outra vez, foi aqui que acabou. {cap} finca a mão no chão e levanta.'],
    sonho: ['{cap} contou ao bando aonde queria chegar. Não é aqui. As pernas entendem antes da cabeça.', 'Tudo escurece, menos uma coisa que {cap} prometeu em voz alta. {cap} fica de pé.']
  },
  stepIn: ['{who} não esperou ninguém chamar. O golpe que era de {cap} encontra {who} no meio.', 'Alguém grita o nome de {who}, tarde demais: {who} já está entre {foe} e {cap}.'],
  lesson: ['O corpo dói, mas uma coisa ficou: o jeito como {foe} fazia aquilo. {cap} quer entender por quê.', '{cap} repassa a luta na cabeça até sobrar um movimento só. Dá para aprender com isso, sem copiar.'],
  practice: ['{cap} erra o tempo e recomeça. Já erra menos que da outra vez.', '{cap} faz devagar o que quer fazer depressa um dia.', 'Quem passa vê {cap} parado, de olho fechado, e não entende que aquilo é treino.'],
  learned: ['Um dia o corpo faz sozinho, e {cap} só repara depois. Não é o jeito de {foe}. É outro.', 'Não tem hora marcada. {cap} repete o movimento de sempre, e desta vez ele é seu.']
});

/**
 * Quem vê a luta (ADR 0029). Lotação: 0 ninguém, 1 pouca gente, 2 lugar cheio. fullPct: chance de lugar cheio no porto; seaPct: navio por perto;
 * wildPct: alguém de passagem no mato; poster: quanto vale o passo do cartaz por lotação (3 = com repórter); callPct: chance de chamarem a
 * Marinha (crime soma callCrime); vip: testemunha importante; tell: o que se conta e quanto pesa na fama e na ilha.
 */
const WITNESS_RULES = freezeDeep({
  fullPct: { manha: 55, tarde: 65, noite: 30 }, seaPct: 35, wildPct: 12, poster: [0.4, 1, 1.3, 1.5],
  callPct: [0, 8, 22], callCrime: 25, heat: 1, vip: { pct: 22, restDays: 12, rep: 2, roles: { reporter: 'Repórter do Jornal do Morgans', oficial: 'Oficial da Marinha', chefe: 'Liderança local' } },
  labels: ['ninguém por perto', 'pouca gente', 'o lugar está cheio'],
  tell: {
    matou: { axis: 'infamy', n: 2, povo: -4, text: '{cap} matou {foe}, e não foi longe dos olhos de ninguém.' }, quebrou: { axis: 'infamy', n: 1, povo: -2, text: '{cap} deu a palavra num duelo com {foe} e quebrou.' },
    correu: { povo: 0, text: '{cap} correu de {foe}.' }, caiu: { povo: 0, text: '{foe} derrubou {cap}, e todo mundo viu.' },
    salvou: { axis: 'honor', n: 2, povo: 4, text: '{cap} tirou {who} do meio da briga com {foe}.' }, poupou: { axis: 'honor', n: 1, povo: 2, text: '{cap} baixou a mão quando {foe} parou de lutar.' }, venceu: { axis: 'streetCred', n: 1, povo: 0 }
  },
  lines: {
    ninguem: ['Ninguém viu. Vai ser a palavra de {cap} contra a de {foe}.', 'Não há uma janela aberta, uma vela por perto, nada. O que aconteceu aqui fica quase todo aqui.'],
    viram: ['Quem viu já está contando, e cada um conta de um jeito.', 'Uma roda se abre quando {cap} passa. Atrás dela, a história começa a andar.'],
    marinha: ['Alguém saiu correndo no meio da confusão, e não foi de medo. Foi na direção do posto.', 'Uma voz pergunta onde fica a Marinha. Outra responde.'],
    vip: ['{who} viu tudo, sem piscar, e agora guarda o rosto de {cap}.', 'No meio de quem olhava, {who} não parecia ter susto. Parecia ter memória.']
  }
});

/**
 * Quem perdeu e pode voltar (ADR 0029). by: chance e dias por que o capitão fez; robbed soma; again tira a cada volta; maxTimes: quantas vezes;
 * stay: dias que fica à espera; talk: força da conversa (base por motivo, mais a presença), de COMBAT_ROUND.needs pedidos; thanks: chance de quem
 * foi poupado voltar para pagar; hpPct: corpo mais forte a cada volta, mais um rank se não passa do capitão.
 */
const RIVAL_RULES = freezeDeep({
  by: {
    poupou: { pct: 35, days: [14, 30], talk: 62 }, largou: { pct: 45, days: [10, 24], talk: 46 }, fugiu: { pct: 55, days: [7, 18], talk: 42 }, humilhou: { pct: 72, days: [8, 20], talk: 22 },
    roubou: { pct: 60, days: [9, 22], talk: 30 }, entregou: { pct: 28, days: [30, 60], talk: 15 }, derrubou: { pct: 60, days: [12, 25], talk: 20 }
  },
  again: 15, maxTimes: 3, stay: 4, late: 10, talkAxis: 0.3, thanks: 40, thanksRelation: 1, hpPct: 12, avoid: -1, keep: 40, lessHeat: 1,
  why: { poupou: 'deve a vida a {cap}', largou: 'ficou no chão sem uma palavra', fugiu: 'teve de fugir', humilhou: 'ouviu {cap} rir', roubou: 'perdeu o que tinha', entregou: 'saiu da cela da Marinha', derrubou: 'já venceu uma vez' },
  lines: {
    poupou: ['{foe} está no cais, com a mesma cara do dia em que {cap} baixou a mão. Dormir devendo a vida cansa.', '{foe} voltou. Ninguém pediu, e {foe} parece saber disso.'],
    largou: ['{foe} anda melhor do que da última vez. {cap} nem ficou para ver se levantava.', 'Alguém chama {cap} pelo nome. É {foe}, de pé, contra toda aposta.'],
    fugiu: ['{foe} não corre desta vez. Fica no meio do caminho, e o caminho é o de {cap}.', '{foe} contou a fuga para si até ela virar outra coisa. Falta contar para {cap}.'],
    humilhou: ['{foe} repete baixo o que {cap} disse naquele dia, palavra por palavra.', 'O riso de {cap} ficou com {foe} esse tempo todo. {foe} veio devolver.'],
    roubou: ['{foe} aponta para {cap} e diz o que falta, peça por peça.', '{foe} passou fome por causa daquele dia. Dá para ver, e {foe} quer que se veja.'],
    entregou: ['{foe} tem marca de ferro nos pulsos e um nome na ponta da língua. É o de {cap}.', 'A cela soltou {foe}, e {foe} não parou de andar até achar {cap}.'],
    derrubou: ['{foe} está de volta a estas águas. Ao ver {cap}, demora um pouco a lembrar, e isso é pior.', '{foe} abre espaço na mesa com o pé. "Você de novo."'],
    grato: ['{foe} não traz arma na mão. Fica parado até {cap} chegar perto, e fala olhando para o mar.', '{foe} procura {cap} no cais, sem raiva. Só parece não saber por onde começar.'],
    go: ['{foe} luta diferente agora. Alguém ensinou, ou a noite ensinou.', 'Não há conversa. {foe} estudou aquela briga mais vezes do que {cap} lembrou dela.'],
    talkYes: ['{cap} fala sem levantar a voz. {foe} escuta, olha para as próprias mãos e vai embora com elas vazias.', 'Não vira amizade. Mas {foe} cospe no chão, acena uma vez e solta o caminho.'],
    talkNo: ['{foe} deixa {cap} terminar. Depois puxa a arma.', '"Acabou?" {foe} não esperava resposta. A conversa também não.'],
    avoid: ['{cap} dá a volta pelo outro lado do cais. Alguém do bando repara e não diz nada.', 'O bando muda de rua. {foe} vê e não vai atrás, hoje não.'],
    thanks: ['{foe} conta por onde a Marinha anda e quem perguntou por {cap}. "Agora estamos quites", diz, e não parece mentira.', '{foe} diz pouco: um porto, um nome, uma hora em que é melhor não estar lá. Depois vai embora mais leve.']
  }
});

/** O que o códex cobra na luta (UVP_POWER_ENGINE.evaluateSpecialRules). {who} = quem carrega; {alvo} = quem está do outro lado. kitPct: inimigo com peça rara. */
const SPECIAL_RULES = freezeDeep({
  kitPct: 9, chiefKitPct: 30,
  names: { calado: 'Poder calado', petricita: 'Petricita', kairouseki: 'Kairouseki', gelo_verdadeiro: 'Gelo Verdadeiro', gelo_fogo: 'Gelo Verdadeiro contra fogo', darkin: 'Arma Darkin', vazio: 'Vazio', forja_solar: 'Forja Solar', hextec: 'Hextec ou Quimtec' },
  lines: {
    calado: ['O poder de {who} não vem. O que {who} carrega cala por dentro.', '{who} chama, e nada responde. Sobra o punho.'],
    petricita: ['O golpe de {who} chega sem metade do brilho. A pedra clara com {alvo} bebeu o resto.', 'Alguma coisa branca com {alvo} engole o poder no ar. Só o braço de {who} passa inteiro.'],
    kairouseki: ['A Pedra do Mar encosta, e a fruta de {alvo} some do corpo.', '{alvo} perde a força do poder no toque. A pedra de {who} tem gosto de mar.'],
    gelo_verdadeiro: ['O gelo que não derrete morde a mão de {who} junto com o golpe.', '{who} bate e perde um pouco de pele. Gelo assim não aceita qualquer mão.'],
    gelo_fogo: ['A chama encosta no gelo que {alvo} carrega e murcha.', 'O fogo de {who} lambe {alvo} e não acha onde pegar.'],
    darkin: ['A arma de {who} corta fundo e puxa de volta, como se tivesse fome.', 'Por um instante é a arma que move {who}, e não o contrário.'],
    vazio: ['O que {who} carrega come por dentro. O golpe sai, e um pedaço do fôlego vai com ele.', 'Um frio sem cor sobe pelo braço de {who} e leva alguma coisa embora.'],
    forja_solar: ['O aço temperado ao sol entra em {alvo} como entraria em gente.', 'A lâmina de {who} esquenta sozinha. {alvo} recua antes de ela chegar.'],
    hextec: ['A peça de {who} chia, dispara e queima um pouco a mão que segura.', 'Um estalo azul, um solavanco, e o golpe de {who} sai maior do que o braço.']
  }
});

/**
 * Navio contra navio (ADR 0027). Só existe com navio próprio em alto-mar: a cada rodada os canhões dos dois lados falam.
 * foeHull: o que o casco inimigo aguenta; foeShot: o que ele tira por salva; ours: a nossa salva (base e por nível dos canhões), vezes o
 * estado deles; aimMult: o capitão que gasta a vez comandando os canhões; partMult: dano em velas e canhões, que são mais leves.
 * leak: casco fraco faz água por dia no mar, até o carpinteiro ou um conserto; patch: o que o carpinteiro remenda, em terra e no mar.
 * flee: fuga com velas inteiras; hail: quem aparece no caminho (UVP_VOYAGE_ENGINE).
 */
const SEA_FIGHT_RULES = freezeDeep({
  foeHull: { E: 40, D: 55, C: 75, B: 100, A: 140, S: 190, SS: 250, SSS: 320 },
  foeShot: { E: 4, D: 5, C: 7, B: 9, A: 12, S: 16, SS: 20, SSS: 25 },
  ours: { base: 5, perLevel: 4, gunner: 1.3, ownWear: 1 }, aimMult: 2, partMult: 2.5, swing: 0.25,
  aim: { hull: 50, rigging: 30, weapons: 20 }, mute: 10,
  tornAt: 30, keepHull: 5,
  leak: { below: 20, perDay: 3 }, patch: { port: 1, sea: 2, seaTo: 60 },
  slowBelow: 50, slowMin: 0.6,
  sink: { pursePct: 25, morale: 12 }, fresh: 70,
  hail: { pct: 40, toll: { D: 1500, C: 4000, B: 12000, A: 40000, S: 120000 }, fleeRigging: 60, fleeWear: 5, volley: 12, ignored: 15 }
});

/** Quem barra o navio no caminho. {foe} = quem comanda, {ship} = o navio do bando, {fac} = de quem é o mar. */
const SEA_HAIL_LINES = freezeDeep({
  emboscada: ['Uma vela que estava longe não está mais. De lá, {foe} pede o cofre com muita educação e todos os canhões à mostra.', 'Dois botes saem de trás de uma pedra e um navio sai de trás dos botes. {foe} manda parar.', 'O navio que pedia socorro não precisava de socorro. {foe} pede o cofre do {ship}.'],
  dono: ['Uma bandeira conhecida corta a proa do {ship}. Este mar tem dono, e {foe} veio cobrar em nome dele: {fac}.', '{foe} manda recolher as velas. Aqui se passa com licença, e a licença é paga. Quem manda é {fac}.'],
  pagar: ['A bolsa passa de um convés para o outro num balde. {foe} conta duas vezes e deseja boa viagem.', '{cap} paga e não diz nada. O bando também não, e dá para ouvir.'],
  fugiu: ['O {ship} pega o vento de lado e some atrás da própria espuma. {foe} fica para trás, menor a cada onda.', '{cap} manda soltar tudo o que segura vento. Quando olham para trás, não tem mais ninguém.'],
  varado: ['As velas do {ship} não dão conta. A fuga dá certo, mas a salva de despedida também.', 'O {ship} escapa mancando, com um buraco que não estava ali.']
});

/**
 * Atalhos escolhidos antes de zarpar (UVP_VOYAGE_ENGINE.routesFor). pct: chance de o atalho existir entre duas ilhas (sai da semente e não
 * muda); cut: quanto ele encurta; weather e ambush: o que ele soma ao perigo; minDays: viagem curta não tem atalho.
 */
const SEA_ROUTES = freezeDeep({
  minDays: 3,
  tempestade: { label: 'Por dentro da tempestade', hint: 'Vento a favor e mar em cima do convés: casco e velas gastam todo dia.', pct: 60, cut: 30, weather: 35, ambush: 0, hull: 3, rigging: 5, fatigue: 4 },
  recife: { label: 'Pelo meio dos recifes', hint: 'Mais curto, se ninguém errar. Errar abre o casco; navegador erra menos.', pct: 45, cut: 25, weather: 25, ambush: 0, hitPct: 28, hit: 12 },
  dono: { label: 'Pelo mar que tem dono', hint: 'Mar limpo e vigiado. Se virem o navio, é pagar, correr ou brigar.', pct: 50, cut: 35, weather: 0, ambush: 35, hailPct: 30 }
});

/**
 * Suprimentos em alto-mar. Barril seco e despensa vazia tiram ânimo, fôlego e força até o porto; dry: o que conta como vazio; strike: força de
 * quem luta assim; nerve: quanto o medo cresce (em pontos de moral). heal: cura sem remédio no porão; dose: a cada quantos dias um ferido gasta um.
 */
const PROVISION_RULES = freezeDeep({ dry: 5, morale: 5, loyalty: 1, stamina: 10, strike: 0.85, nerve: 20, heal: 0.5, dose: 2, held: 1 });

/**
 * O que fazer com quem caiu (UVP_COMBAT_RESOLVER). days: por quanto tempo a escolha espera (o capitão pode sair da luta sem poder levantar); maxHeld: presos que cabem a bordo.
 * likes: o que o bando acha, por temperamento.
 */
const FOE_FATE = freezeDeep({
  days: 4, maxHeld: 3, heat: 2,
  soltar: { honor: 2, infamy: -1, relation: 2, likes: { generoso: 2, leal: 1, prudente: -1, impulsivo: -1 }, said: 'poupou' },
  prender: { infamy: 1, relation: -2, likes: { generoso: -3, reservado: -1, prudente: -1, orgulhoso: 1 }, said: 'levou preso' },
  recrutar: { streetCred: 1, relation: 1, likes: { generoso: 1, curioso: 1, prudente: -2, orgulhoso: -2 }, said: 'chamou para o bando' },
  entregar: { honor: -1, relation: -3, likes: { prudente: 1, leal: -1, generoso: -3, impulsivo: -2 }, said: 'entregou à Marinha' },
  lines: {
    ask: ['{foe} está no chão, vivo, e não olha para ninguém. O bando olha para {cap}.', 'Alguém chuta a arma de {foe} para longe. Falta decidir o resto.'],
    soltar: ['{cap} aponta a saída com o queixo. {foe} vai embora devagar, esperando a mentira que não vem.', '{foe} pergunta por quê. {cap} não responde, porque também não sabe direito.'],
    prender: ['{foe} desce para o porão com as mãos amarradas. Alguém do bando já reclama do cheiro.', 'Acham uma corda, um canto e um balde. {foe} agora mora ali.'],
    recrutar: ['{cap} estende a mão. {foe} demora olhando para ela. Não é um sim, mas também não cospe.', '"Quem bate assim devia estar deste lado", diz {cap}. {foe} ri, e dói, e ri de novo.'],
    entregar: ['O oficial confere o cartaz, confere a cara e paga sem levantar os olhos. {foe} não diz uma palavra.', '{foe} vai algemado cais acima. O dinheiro é bom, e ninguém do bando pega na sacola primeiro.']
  }
});

/**
 * Saque de navio com escolha. units, purse: o tamanho pelo rank de quem perdeu (purse vem de RAID_RULES.berries); medicine: parte de units em
 * remédio; share: quanto fica com o navio em cada divisão, e o que o bando acha dela.
 */
const SPOILS_RULES = freezeDeep({
  days: 4, units: { E: 4, D: 6, C: 8, B: 12, A: 16, S: 22, SS: 28, SSS: 36 }, supplies: 20, water: 20, medicine: 0.4,
  share: {
    igual: { keep: 0.5, morale: 4, likes: { generoso: 2, leal: 1, brincalhao: 1, curioso: 1, reservado: 1 } },
    navio: { keep: 1, morale: -4, likes: { prudente: 1, generoso: -2, impulsivo: -2, orgulhoso: -2, brincalhao: -1 } },
    lutou: { keep: 0.7, morale: 0, likes: {}, fought: 2, idle: -2 }
  },
  lines: {
    ask: ['O porão do outro navio está aberto, e o {ship} não carrega tudo. {cap} escolhe o que atravessa a prancha.', 'Tem mais coisa ali do que braço para carregar, e fumaça chama visita. {cap} precisa escolher depressa.'],
    comida: ['Barril, saco e caixa de remédio passam de mão em mão. Ninguém larga um presunto no caminho.', 'Hoje o porão do {ship} cheira a comida, e isso muda a cara de todo mundo.'],
    carga: ['Aço e pólvora descem para o porão do {ship} devagar, que ninguém ali é louco.', 'A carga pesada balança na corda e desce. O {ship} afunda um dedo na água.'],
    cofre: ['O cofre atravessa a prancha com quatro pessoas embaixo e o bando inteiro em volta.', 'Abrem o cofre a marteladas. Depois fica todo mundo em silêncio, contando com os olhos.'],
    divide: ['O que veio está no meio do convés, e o bando está em volta. Falta dividir.', 'Ninguém pergunta como vai ser a divisão. Todo mundo está pensando nisso.'],
    igual: ['{cap} divide em montes iguais e deixa os outros pegarem primeiro.', 'Parte igual para quem lutou, para quem remou e para quem cozinhou. O bando vai dormir falando alto.'],
    navio: ['{cap} manda guardar tudo. O navio precisa, e ninguém discute, mas também ninguém ajuda a carregar.', 'Vai tudo para o porão. O silêncio desce junto.'],
    lutou: ['{cap} dá mais a quem sangrou mais. Quem ficou longe olha para o próprio monte, que é menor.', 'Os que estavam na frente levam a parte da frente. É justo, e nem todo mundo gosta do que é justo.']
  }
});

/** O que se vê dos dois navios na rodada. {ship} = o navio do bando, {foe} = quem comanda o outro. */
const SEA_FIGHT_LINES = freezeDeep({
  casco: ['Uma bala abre o costado do outro navio, e a água entra por onde não devia.', 'Os canhões do {ship} acham o casco do outro lado. A madeira estala até aqui.', 'Do {ship} sai uma salva baixa, rente à água. O outro navio aderna um palmo.'],
  velas: ['A vela grande do outro navio rasga de cima a baixo. Ele perde o vento, e a pose.', 'Os canhões do {ship} miram alto. Um mastro do outro lado dobra e não volta.'],
  canhoes: ['Uma bala entra pela portinhola de um canhão do outro navio. Depois disso, silêncio naquele lado.', 'O {ship} atira nos canhões que atiram nele. Um deles tomba para trás.'],
  hull: ['Uma bala entra no casco do {ship}, e alguém já desce correndo com um balde.', 'O {ship} treme da proa à popa. Tem água onde não tinha.', 'A salva pega o {ship} de lado. Farpa voa para todo canto.'],
  rigging: ['A vela do {ship} ganha um rasgo do tamanho de uma porta.', 'Uma bala corta os cabos do {ship}, e a verga fica pendurada, batendo.'],
  weapons: ['Um canhão do {ship} salta do lugar e não atira mais tão cedo.', 'A salva acerta a bateria do {ship}. Um dos canhões vira de lado.'],
  yield: ['O outro navio aderna, para e baixa a bandeira. {foe} fica olhando a água subir.', 'Do outro lado, largam os canhões para tirar água. {foe} levanta as mãos antes que alguém peça.'],
  sunk: ['O {ship} geme uma última vez e desce de proa. O bando se agarra ao que boia. Horas depois, um pesqueiro joga uma corda.', 'A água chega ao convés do {ship}, e não tem mais o que fazer. O bando pula. Um barco de pesca, atraído pela fumaça, recolhe um por um.'],
  keel: ['O {ship} aguenta por um fio, com a água na altura do joelho.', 'Mais uma dessas e o {ship} não volta. Todo mundo a bordo sabe.']
});

/**
 * Navio e passagem (UVP_VOYAGE_ENGINE). O capitão começa sem navio: até ter um, viaja como passageiro
 * dentro do próprio mar, pagando por dia ou trabalhando no convés (workFatigue a mais por dia).
 * O barco do chefe do cais vem com o tesouro do arco 1 (bossHull); antes disso, dá para comprar um usado.
 */
const SHIP_RULES = Object.freeze({
  passagePerDay: 400,
  workFatigue: 6,
  boatPrice: 30000,
  boughtHull: 70,
  bossHull: 85,
  names: Object.freeze(['Andorinha Torta', 'Maré Teimosa', 'Dona Ferrugem', 'Caranguejo Manco', 'Vela Remendada', 'Três Goteiras', 'Sal Grosso', 'Pato Bravo', 'Última Prestação', 'Boa Sorte de Segunda'])
});

// ========
// NAVIO, FORJA E MERCADO (ADR 0025). Só dados: as contas ficam em UVP_CRAFT_ENGINE, UVP_ECON_ENGINE e
// UVP_EQUIPMENT_ENGINE (módulo 11).
// ========

/**
 * Porte e obra do navio. Cada nível de uma parte multiplica um efeito que a viagem já usa (mod, per).
 * goods: volumes de mercadoria por obra; beast: material de criatura; days: dias de estaleiro, contados só no porto da obra.
 * occasion: navio novo só aparece em ocasião marcante (presa de guerra ou estaleiro de ilha aliada).
 */
const SHIP_CRAFT = Object.freeze({
  classes: Object.freeze([
    Object.freeze({ id: 'barco', label: 'Barco pequeno', max: 1, hold: 20, price: 0 }),
    Object.freeze({ id: 'escuna', label: 'Escuna', max: 2, hold: 35, price: 180000 }),
    Object.freeze({ id: 'brigue', label: 'Brigue', max: 3, hold: 55, price: 600000 }),
    Object.freeze({ id: 'galeao', label: 'Galeão', max: 3, hold: 90, price: 1800000 })
  ]),
  parts: Object.freeze({
    casco: Object.freeze({ label: 'Casco', effect: 'O mar machuca menos, e a carga molha menos.', mod: 'incidentWearMult', per: 0.88, wear: 'hull', good: 'resin' }),
    velas: Object.freeze({ label: 'Velas', effect: 'As viagens encurtam.', mod: 'voyageDaysMult', per: 0.95, wear: 'rigging', good: 'resin' }),
    canhoes: Object.freeze({ label: 'Canhões', effect: 'Menos gente tenta emboscada, e fera grande pensa duas vezes.', mod: 'ambushRiskMult', per: 0.85, wear: 'weapons', good: 'steel' })
  }),
  levels: Object.freeze([
    Object.freeze({ price: 25000, goods: 5, beast: 0, days: 4 }),
    Object.freeze({ price: 90000, goods: 10, beast: 0, days: 8 }),
    Object.freeze({ price: 300000, goods: 15, beast: 2, days: 14 })
  ]),
  occasion: Object.freeze({ everyDays: 120, minRank: 'A', prizeDays: 2, yardDays: 10, yardPct: 10, wear: 75, sellRatio: 0.25, oldMorale: 4 }),
  names: Object.freeze(['Promessa de Março', 'Vento de Ontem', 'Quinta Tentativa', 'Mão de Sal', 'Sem Pressa', 'Casa de Ninguém', 'Lua Emprestada', 'Teimosia Nova'])
});

/** O que cada família de criatura deixa, e o código que o inventário do navio usa. */
const BEAST_MATERIALS = Object.freeze({
  'Colossos do Mar': Object.freeze({ id: 'MAT-COLOSSO', name: 'Escama de colosso' }),
  'Maldições & Espectros': Object.freeze({ id: 'MAT-ESPECTRO', name: 'Cinza de espectro' }),
  'Linhagens Mutantes & Anomalias': Object.freeze({ id: 'MAT-LINHAGEM', name: 'Casca de linhagem' }),
  'Feras de Clãs & Grimório': Object.freeze({ id: 'MAT-PRESA', name: 'Presa de fera' }),
  'Constructos Antigos': Object.freeze({ id: 'MAT-ENGRENAGEM', name: 'Engrenagem antiga' }),
  'Entidades da Fenda Rubra': Object.freeze({ id: 'MAT-FENDA', name: 'Pedra da fenda' })
});

/**
 * Receitas de forja, além da Manopla. A peça sai do catálogo, no slot e no rank da receita, de preferência no
 * sistema de poder do capitão. goods: volumes; parts: materiais raros (criatura ou CRAFT_MATERIALS); days: espera.
 */
const FORGE_RECIPES = Object.freeze([
  { id: 'gume-de-presa', label: 'Gume de presa', slot: 'arma', rank: 'C', price: 15000, days: 3, goods: { steel: 5 }, parts: { 'MAT-PRESA': 1 } },
  { id: 'couraca-de-casca', label: 'Couraça de casca', slot: 'defesa', rank: 'C', price: 14000, days: 3, goods: { resin: 5 }, parts: { 'MAT-LINHAGEM': 1 } },
  { id: 'sino-de-cinza', label: 'Sino de cinza', slot: 'acessorio', rank: 'C', price: 14000, days: 3, goods: { medicine: 5 }, parts: { 'MAT-ESPECTRO': 1 } },
  { id: 'arma-de-escama', label: 'Arma de escama', slot: 'arma', rank: 'B', price: 60000, days: 6, goods: { steel: 10 }, parts: { 'MAT-COLOSSO': 2 } },
  { id: 'manto-da-nevoa', label: 'Manto da névoa', slot: 'defesa', rank: 'B', price: 55000, days: 6, goods: { resin: 5, medicine: 5 }, parts: { 'RESINA-LOC-003': 1, 'MAT-ESPECTRO': 1 } },
  { id: 'lente-de-ambar', label: 'Lente de âmbar', slot: 'acessorio', rank: 'B', price: 55000, days: 6, goods: { steel: 5 }, parts: { 'ITEM-008': 1, 'MAT-ENGRENAGEM': 1 } },
  { id: 'arma-da-cratera', label: 'Arma da cratera', slot: 'arma', rank: 'A', price: 240000, days: 12, goods: { steel: 15 }, parts: { 'ITEM-007': 1, 'MAT-ENGRENAGEM': 2 } },
  { id: 'placa-da-fenda', label: 'Placa da fenda', slot: 'defesa', rank: 'A', price: 230000, days: 12, goods: { steel: 10, resin: 5 }, parts: { 'MAT-FENDA': 2, 'MAT-COLOSSO': 1 } }
].map(r => Object.freeze(Object.assign(r, { goods: Object.freeze(r.goods), parts: Object.freeze(r.parts) }))));

/** Quanto tempo o ferreiro guarda uma peça pronta antes de vender para pagar o serviço. */
const FORGE_ORDER = Object.freeze({ keepDays: 60 });

/**
 * Arma com nome: ganha nome depois de deedsToName lutas vencidas na mão do capitão, e fama nos feitos seguintes.
 * tiers: fama mínima e quanto de força a mais. Quebrada, refazer custa brokenCost vezes e leva fameLoss da fama.
 */
const NAMED_WEAPON = Object.freeze({
  deedsToName: 5, famePerWin: 1, famePerRank: 2, brokenCost: 3, fameLoss: 0.3,
  tiers: Object.freeze([
    Object.freeze({ min: 0, power: 0, label: 'conhecida só pelo bando' }),
    Object.freeze({ min: 10, power: 1, label: 'conhecida nos portos' }),
    Object.freeze({ min: 30, power: 2, label: 'conhecida neste mar' }),
    Object.freeze({ min: 70, power: 3, label: 'cantada em taverna' })
  ]),
  thief: Object.freeze({ minFame: 30, pct: 2, stayDays: 10, ranks: Object.freeze(['D', 'C', 'B']) }),
  names: Object.freeze(['Volta Cedo', 'Dívida Paga', 'Sal na Ferida', 'Última Palavra', 'Boa Noite', 'Mão Firme', 'Conta Certa', 'Maré Baixa', 'Sem Desculpa', 'Porta Fechada', 'Voz Grossa', 'Dia Ruim'])
});

/**
 * Tratos que nascem na cena. A cada everyDays, uma ilha pode ter um (pct). O bando carrega no máximo maxOpen.
 * pay: base + por dia de viagem + por volume, no preço do mar. late: o que a ilha guarda de quem não cumpre.
 */
const DEAL_RULES = Object.freeze({
  everyDays: 4, pct: 45, maxOpen: 2, maxTripDays: 12, slackDays: 6, homeDays: 35,
  pay: Object.freeze({ base: 2500, perDay: 900, perVolume: 150, beast: 6000, margin: 1.3 }),
  late: Object.freeze({ standing: -8, infamy: 2, honor: 3 }), done: Object.freeze({ standing: 5, cred: 1 })
});

/**
 * Comércio. Um volume vale pack unidades do porto; compra e venda andam de lot em lot e mexem no estoque.
 * Cada ilha produz mais de umas coisas e menos de outras (bias): barato onde sobra, caro onde falta.
 * O preço de venda já conta o estoque depois da entrega, então girar carga no mesmo porto sempre dá prejuízo.
 */
const TRADE_RULES = Object.freeze({
  goods: Object.freeze(['rations', 'medicine', 'steel', 'powder', 'resin']),
  mean: Object.freeze({ rations: 69.5, medicine: 42, steel: 47, powder: 49.5, resin: 14.5 }),
  pack: 5, lot: 5, sellRatio: 0.9, power: 1.3, minBias: 0.7, maxBias: 1.45, floodAt: 1.6, cheap: 0.88, dear: 1.15,
  wet: Object.freeze(['rations', 'medicine', 'powder']), stormLoss: 2
});

/**
 * Criaturas do bestiário. Um rastro dura everyDays e aparece por pct (terra ou mar). Estudar pede days dias
 * diferentes; caçar compara força com need, sem sorteio. As raras (rareFrom) fogem até serem estudadas
 * e perseguidas rareFlees vezes. Quem insiste perto de uma muito mais forte leva o troco (angryGap ranks).
 */
const BEAST_RULES = Object.freeze({
  everyDays: 4, landPct: 22, seaPct: 25, studySteps: 3, rareFrom: 'S', rareFlees: 2, restDays: 60, angryGap: 3, angryPct: 35,
  need: Object.freeze({ E: 3, D: 5, C: 8, B: 12, A: 17, S: 24, SS: 32, SSS: 42 }),
  closeAt: 0.7, studied: 4, perCannon: 2, wear: 12,
  yield: Object.freeze({ E: 1, D: 1, C: 1, B: 2, A: 2, S: 3, SS: 3, SSS: 4 }),
  fame: Object.freeze({ E: 1, D: 1, C: 2, B: 3, A: 5, S: 8, SS: 12, SSS: 16 })
});

/** Jogos de taverna: um por dia, sem dado. Quem ganha demais numa ilha deixa de ser bem-vindo à mesa. */
const TABLE_GAMES = Object.freeze({
  stake: 1500, everyDays: 3, fromHour: 15, breath: 25, evenBreath: 60, winsToClose: 3, closedDays: 20, standing: -3,
  /** O que a mão do outro vale contra cada resposta, em apostas. */
  cards: Object.freeze({
    fraca: Object.freeze({ pagar: 1.5, subir: 1, largar: -0.5 }),
    media: Object.freeze({ pagar: -1, subir: 1, largar: -0.5 }),
    forte: Object.freeze({ pagar: -1, subir: -2, largar: -0.5 })
  }),
  tells: Object.freeze({
    fraca: Object.freeze(['{n} fala sem parar e aposta antes de olhar as próprias cartas.', '{n} ri alto demais e empurra as moedas com pressa.']),
    media: Object.freeze(['{n} arruma as cartas três vezes e olha para a porta.', '{n} conta as moedas de novo antes de cobrir a aposta.']),
    forte: Object.freeze(['{n} fica em silêncio e esquece a caneca pela metade.', '{n} para de piscar e encosta as cartas no peito.'])
  }),
  bet: Object.freeze({ win: 0.8 }),
  flaws: Object.freeze(['{n} protege um joelho quando acha que ninguém olha', '{n} chegou de braço enfaixado por baixo da manga', '{n} já está sem ar, e a luta nem começou'])
});

// ========
// RANK ÚNICO E → SSS (Pacote R)
// Uma escala só (RANK_TIERS, módulo 01) para itens, técnicas, habilidades e frutas.
// O rank sai dos números de cada coisa por uma regra só (pontuação 0–100 → faixa) e
// muda o jogo: preço dentro da faixa do rank, peso no loot e no sorteio, choque de
// ranks no combate e ritmo de maestria da fruta.
// ========

/**
 * Regras do rank. Todas as faixas e pesos ficam aqui (dados, não código).
 * scoreFloor: pontuação mínima de cada rank (0–100).
 * labelMap: rótulos antigos de nível (graus, títulos) traduzidos para a escala.
 * technique: pontuação da técnica = base do estágio + bônus do poder/custo (teto bonusCap).
 * priceBand: faixa de preço [mín, máx) em B$ por tipo e rank; preço fora dela é trazido para dentro.
 * lootWeight: peso de cada rank no loot e no sorteio de frutas (mais forte = mais raro).
 * islandLootSteps: quantos ranks acima do rank da ilha o loot local pode chegar.
 * clash: técnica muito abaixo do defensor (a partir de minGap ranks) fere menos; nunca dá bônus,
 *   porque quem é mais forte já ganha pelos eixos de combate.
 * actorAxisRange: pontuação de eixo (AXIS_SCORE no módulo 11) que vira 0 e 100 na escala de rank.
 * fruitMasteryMult: fruta mais forte se domina mais devagar.
 * rarityMap: raridade escrita ("Rara", "Muito rara", "Única") → rank, para itens sem nível nos dados.
 * defaultRankByKind: técnicas e passivas marciais do Códex que não trazem nível nenhum; são de
 *   escala humana (golpes de lâmina, postura de convés), o mesmo patamar do estágio 2 das afinidades.
 */
const RANK_RULES = Object.freeze({
  scoreFloor: Object.freeze({ E: 0, D: 15, C: 30, B: 45, A: 58, S: 70, SS: 82, SSS: 92 }),
  labelMap: Object.freeze({
    'grau 4': 'D', 'grau 3': 'C', 'grau 2': 'B', 'grau 1': 'A', 'grau especial': 'S',
    'base': 'E', 'básico': 'E', 'basico': 'E', 'intermediário': 'C', 'intermediario': 'C',
    'avançado': 'B', 'avancado': 'B', 'avançada': 'B', 'mestre': 'A', 'despertar': 'SS',
    'lendário': 'S', 'lendaria': 'S', 'lendária': 'S', 'lendario': 'S', 'yonkou': 'SSS', 'suprema': 'SS',
    'divina': 'SS', 'anjo': 'SSS', 'destruição': 'SSS', 'destruicao': 'SSS', 'hashira': 'S'
  }),
  technique: Object.freeze({
    stageBase: Object.freeze({ 1: 2, 2: 18, 3: 33, 4: 52, 5: 68 }),
    powerWeight: 0.5,
    costWeight: 0.4,
    bonusCap: 16
  }),
  priceBand: Object.freeze({
    fruit: Object.freeze({
      E: [50e6, 150e6], D: [150e6, 250e6], C: [250e6, 400e6], B: [400e6, 600e6],
      A: [600e6, 1.2e9], S: [1.2e9, 2.4e9], SS: [2.4e9, 4e9], SSS: [4e9, 6e9]
    }),
    item: Object.freeze({
      E: [2e3, 8e3], D: [8e3, 25e3], C: [25e3, 60e3], B: [60e3, 150e3],
      A: [150e3, 500e3], S: [500e3, 2e6], SS: [2e6, 10e6], SSS: [10e6, 50e6]
    })
  }),
  lootWeight: Object.freeze({ E: 40, D: 28, C: 17, B: 9, A: 4, S: 1.5, SS: 0.4, SSS: 0.1 }),
  islandLootSteps: 2,
  clash: Object.freeze({ minGap: 3, penaltyPerStep: 0.2, floor: 0.4 }),
  actorAxisRange: Object.freeze([18, 97]),
  fruitMasteryMult: Object.freeze({ E: 1.2, D: 1.15, C: 1.1, B: 1.05, A: 1, S: 0.9, SS: 0.8, SSS: 0.7 }),
  rarityMap: Object.freeze([
    ['fraude', 'E'], ['comum', 'E'], ['incomum', 'D'], ['restrita', 'C'], ['rara', 'B'],
    ['muito rara', 'A'], ['raríssima', 'S'], ['rarissima', 'S'], ['relíquia', 'S'], ['reliquia', 'S'], ['única', 'SS'], ['unica', 'SS']
  ]),
  defaultRankByKind: Object.freeze({ martial_technique: 'D', passive: 'D' })
});

/** Posição do rank na escala (E = 0 … SSS = 7); -1 se não for rank. */
function rankIndex(rank) {
  return RANK_TIERS.indexOf(String(rank || ''));
}

/** Rank da pontuação 0–100 (o maior rank cujo piso foi alcançado). */
function rankFromScore(score) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  let out = 'E';
  RANK_TIERS.forEach(r => { if (s >= RANK_RULES.scoreFloor[r]) out = r; });
  return out;
}

/**
 * Traduz um rótulo de nível para a escala: letras com "+" ou "-" ficam na letra
 * (o "+" está dentro da faixa), graus e títulos usam RANK_RULES.labelMap.
 * @returns {string|null} rank da escala ou null se o rótulo não é um nível
 */
function normalizeRankLabel(label) {
  const raw = String(label || '').trim();
  if (!raw) return null;
  const letters = raw.toUpperCase().replace(/[+\-\s]/g, '');
  if (rankIndex(letters) >= 0) return letters;
  return RANK_RULES.labelMap[raw.toLowerCase()] || null;
}

/**
 * Rank pela raridade escrita. Vale a palavra mais forte que aparece no começo do texto
 * ("Muito rara / restrita" → A; "Única (1/1)" → SS).
 */
function rankFromRarityText(text) {
  const head = String(text || '').toLowerCase().split(/[(.;]/)[0];
  let best = null;
  RANK_RULES.rarityMap.forEach(([word, r]) => {
    if (new RegExp('(^|[^a-zà-ú])' + word + '([^a-zà-ú]|$)').test(head) && (!best || rankIndex(r) > rankIndex(best))) best = r;
  });
  return best;
}

/** Pontuação 0–100 de uma técnica de poder (estágio, poder e custo). */
function techniqueRankScore(tech) {
  const t = RANK_RULES.technique;
  const stage = Math.max(1, Math.min(5, Number(tech && tech.stage) || 1));
  const bonus = Math.min(t.bonusCap, Math.max(Number(tech && tech.power || 0) * t.powerWeight, Number(tech && tech.cost || 0) * t.costWeight));
  return t.stageBase[stage] + bonus;
}

/** Rank de uma técnica de poder: o que o códex escreveu (técnicas das culturas) ou o tirado de estágio, poder e custo. */
function techniqueRank(tech) {
  if (tech && rankIndex(tech.rank) >= 0) return tech.rank;
  return rankFromScore(techniqueRankScore(tech));
}

/**
 * Rank de qualquer coisa do jogo, por uma regra só:
 * técnica de poder → estágio/poder/custo; o resto → o nível que o dado já traz (tier, rank ou
 * grade); item sem nível → raridade escrita ou faixa de preço; técnica marcial ou passiva sem nível → defaultRankByKind.
 * @param {string} kind 'technique' | 'fruit' | 'item' | 'ability' | 'martial_technique' | 'passive'
 * @param {object} entity dado da coisa
 * @returns {string|null}
 */
function rankOf(kind, entity) {
  if (!entity) return null;
  if (kind === 'technique') return techniqueRank(entity);
  const level = normalizeRankLabel(entity.tier) || normalizeRankLabel(entity.rank) || normalizeRankLabel(entity.grade);
  if (level) return level;
  if (kind === 'item') return rankFromRarityText(entity.rarity || (entity.fields && entity.fields['Raridade'])) || rankFromPrice('item', entity.price) || 'C';
  return RANK_RULES.defaultRankByKind[kind] || null;
}

/** Preço trazido para dentro da faixa do rank (o mais forte nunca custa menos que o mais fraco). */
function clampPriceToRank(kind, rank, price) {
  const band = RANK_RULES.priceBand[kind] && RANK_RULES.priceBand[kind][rank];
  if (!band) return Number(price) || 0;
  const p = Number(price);
  if (!Number.isFinite(p) || p <= 0) return band[0];
  return Math.round(Math.min(band[1] - 1, Math.max(band[0], p)));
}

/** Rank pela faixa de preço em que o valor cai (para o que só traz preço nos dados). */
function rankFromPrice(kind, price) {
  const bands = RANK_RULES.priceBand[kind];
  const p = Number(price);
  if (!bands || !Number.isFinite(p) || p <= 0) return null;
  let out = 'E';
  RANK_TIERS.forEach(r => { if (p >= bands[r][0]) out = r; });
  return out;
}

/** O preço cai dentro da faixa do rank? (faixa fechada embaixo e aberta em cima) */
function priceFitsRank(kind, rank, price) {
  const band = RANK_RULES.priceBand[kind] && RANK_RULES.priceBand[kind][rank];
  const p = Number(price);
  return !!band && Number.isFinite(p) && p >= band[0] && p < band[1];
}

/** Rank mais alto que o loot de uma ilha pode trazer (rank da ilha + islandLootSteps). */
function maxLootRankForIsland(islandTier) {
  const base = Math.max(0, rankIndex(normalizeRankLabel(islandTier) || 'E'));
  return RANK_TIERS[Math.min(RANK_TIERS.length - 1, base + RANK_RULES.islandLootSteps)];
}

/**
 * Sorteia um rank pelos pesos de loot, entre minRank e maxRank.
 * @param {Function} rnd gerador 0–1 (PRNG do contexto nos motores; crypto na criação)
 */
function rollRank(rnd, maxRank, minRank) {
  const lo = Math.max(0, rankIndex(minRank || 'E'));
  const hi = Math.max(lo, rankIndex(maxRank || 'SSS'));
  const pool = RANK_TIERS.slice(lo, hi + 1);
  const total = pool.reduce((s, r) => s + RANK_RULES.lootWeight[r], 0);
  let x = (typeof rnd === 'function' ? rnd() : Math.random()) * total;
  for (const r of pool) { x -= RANK_RULES.lootWeight[r]; if (x < 0) return r; }
  return pool[pool.length - 1];
}

/**
 * Multiplicador do dano de uma técnica contra um defensor muito acima dela na escala.
 * Até (minGap - 1) ranks de diferença não muda nada: ainda é luta. A partir daí cada rank tira
 * penaltyPerStep, até o piso: um golpe de rank E quase não arranha quem é SS.
 */
function rankClashMult(attackRank, defenderRank) {
  const a = rankIndex(attackRank);
  const d = rankIndex(defenderRank);
  if (a < 0 || d < 0) return 1;
  const c = RANK_RULES.clash;
  const gap = d - a;
  if (gap < c.minGap) return 1;
  return Math.max(c.floor, Number((1 - c.penaltyPerStep * (gap - c.minGap + 1)).toFixed(2)));
}

/** Rank de um ator de combate pela média dos 5 eixos, levada de actorAxisRange para 0–100. */
function actorRankFromScores(scores) {
  const vals = ['PD', 'HT', 'EI', 'RV', 'IP'].map(k => Number(scores && scores[k]) || 0);
  const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  const [lo, hi] = RANK_RULES.actorAxisRange;
  return rankFromScore(((avg - lo) / (hi - lo)) * 100);
}

/**
 * Põe o rank da escala em todo catálogo de dados: frutas, itens, jutsus, técnicas
 * amaldiçoadas e habilidades dos universos. Idempotente.
 * - tier: rank da escala; o rótulo original de nível fica em levelLabel quando era outro.
 * - preço de fruta e item fica dentro da faixa do rank.
 * Habilidade sem nível nos dados (rótulo que é etiqueta, como "Cortante") recebe o rank
 * pela posição dentro do próprio sistema (os catálogos vão do básico ao ápice), entre C e SS.
 * @param {Array[]} [extraFruitLists] outras listas de frutas (ex.: state.fruits de um save)
 * @returns {{fruits: number, items: number, abilities: number}}
 */
function applyRankScaleToCatalogs(extraFruitLists) {
  const out = { fruits: 0, items: 0, abilities: 0 };
  const fixFruit = (f) => {
    if (!f || typeof f !== 'object' || Object.isFrozen(f)) return;
    const r = normalizeRankLabel(f.tier) || 'A';
    if (f.tier !== r) { f.levelLabel = f.levelLabel || f.tier; f.tier = r; }
    ['price', 'bmPrice'].forEach(k => { if (k in f) f[k] = clampPriceToRank('fruit', r, f[k]); });
    if (!('price' in f) && !('bmPrice' in f)) f.price = clampPriceToRank('fruit', r, 0);
    out.fruits++;
  };
  const lists = [typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : [], typeof MYTHIC_FRUITS_200 !== 'undefined' ? MYTHIC_FRUITS_200 : []].concat(extraFruitLists || []);
  const seen = new Set();
  lists.forEach(list => (list || []).forEach(f => { if (!seen.has(f)) { seen.add(f); fixFruit(f); } }));
  if (typeof CURATED_ICONIC_ITEMS !== 'undefined') CURATED_ICONIC_ITEMS.forEach(it => {
    const r = normalizeRankLabel(it.tier) || 'C';
    it.tier = r;
    it.price = clampPriceToRank('item', r, it.price);
    out.items++;
  });
  const abilityLists = [
    typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : [],
    typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : []
  ];
  abilityLists.forEach(list => {
    const bySystem = {};
    list.forEach(a => { const k = a.system || a.category || '-'; (bySystem[k] = bySystem[k] || []).push(a); });
    list.forEach(a => {
      if (!a || Object.isFrozen(a)) return;
      let r = normalizeRankLabel(a.tier) || normalizeRankLabel(a.rank) || normalizeRankLabel(a.grade);
      if (!r) {
        // Etiqueta sem nível ("Cortante", "Veloz"): posição da habilidade dentro do próprio sistema.
        const sys = bySystem[a.system || a.category || '-'];
        const pos = sys.length > 1 ? sys.indexOf(a) / (sys.length - 1) : 0.5;
        r = rankFromScore(RANK_RULES.scoreFloor.C + pos * (RANK_RULES.scoreFloor.SS - RANK_RULES.scoreFloor.C));
      }
      a.tier = r;
      out.abilities++;
    });
  });
  return out;
}

/** Domínio lento de propósito: um treino por dia (ACTION_RULES.train_power), poucos pontos por uso. */
const POWER_TUNING = Object.freeze({
  xpPerTechniqueUse: 2,
  xpPerTrainingScene: 5,
  energyRegenPerDay: 35,
  energyRegenOnRest: 20,
  axisStepScore: 8,
  playerAxesBase: Object.freeze({ PD: 'D', HT: 'D+', EI: 'C', RV: 'C', IP: 'E+' }),
  /**
   * Usar técnica sem energia suficiente ("além do limite"): a técnica sai, a energia zera e o
   * corpo paga com uma lesão temporária de poucos dias (INJURY_RULES em 01) na parte ligada ao tipo
   * de técnica. selfInjuryAt: custo próprio (selfDamage) a partir do qual a técnica também machuca.
   */
  overexertion: Object.freeze({
    severity: 'moderada',
    selfInjuryAt: 10,
    selfInjurySeverity: 'leve',
    partByKind: Object.freeze({ ataque: 'braço', defesa: 'tronco', mobilidade: 'perna', percepcao: 'cabeça', controle: 'cabeça', suporte: 'energia', cura: 'energia' })
  }),
  /**
   * Alvos de balanceamento conferidos por scripts/test-power-systems.mjs (PWR-11).
   * Medidos com a melhor técnica de ataque de cada sistema contra um alvo de referência
   * (NPC-004, 110 de vida). maxSpreadPerStage: maior/menor dano do mesmo estágio.
   * hitsToKill: faixa [min, max] de golpes para derrubar o alvo em cada estágio.
   */
  balanceTargets: Object.freeze({
    referenceTarget: 'NPC-004',
    maxSpreadPerStage: 1.6,
    hitsToKill: Object.freeze({ 1: [5, 9], 2: [3, 7], 3: [2, 5], 4: [2, 4], 5: [1, 3] })
  })
});

function _pw(id, name, stage, cost, kind, power, note, extra) {
  return Object.freeze(Object.assign({ id, name, stage, cost, kind, power, note }, extra || {}));
}

/**
 * Os 12 sistemas de poder (afinidades), um por universo do mundo único.
 * axes: passos de nota (+1 = uma letra acima) aplicados aos 5 eixos de combate no estágio 1;
 * a cada estágio acima de 1 o eixo principal (mainAxis) sobe mais um passo.
 */
const POWER_SYSTEMS_12 = codexCongelar(codexColecao('POWER_SYSTEMS_12'));

// --------
// Vias de poder (ADR 0012, GDD design/gdd/poder-por-cultura.md)
// Texto e técnicas no códex (docs/lore/codex/poderes/vias.md, estagios-por-cultura.md, pactos.md);
// pesos, viradas, talento e preço dos pactos aqui.
// --------
const POWER_PATHS = codexCongelar(codexColecao('POWER_PATHS'));
const POWER_STAGE_LORE = codexCongelar(codexColecao('POWER_STAGE_LORE'));
const POWER_PACTS = codexCongelar(codexColecao('POWER_PACTS'));

/**
 * Sorteio e segunda via.
 * - drawWeight: peso de cada via no sorteio da criação; lendária nunca é oferecida.
 * - offered: quantas vias a criação mostra (pelo menos uma comum).
 * - learnable: sistemas em que se aprende uma segunda via (os outros nascem com a pessoa).
 * - second: estágio que abre a segunda via, quanto a técnica dela atrasa e quanto encarece.
 */
const POWER_PATH_RULES = Object.freeze({
  drawWeight: Object.freeze({ comum: 70, incomum: 25, rara: 5 }),
  offered: 3,
  learnable: Object.freeze(['haki', 'chakra', 'nen', 'respiracao', 'ki', 'ferro_negro', 'alquimia', 'arsenal_vigilante']),
  second: Object.freeze({ fromStage: 4, stageDelay: 1, costMult: 1.25 })
});

/**
 * Ninguém nasce com dom (pedido do Jhon, ADR 0021): campanha nova é sempre `comum`. Os outros nomes só
 * existem para o save antigo, que fica com o que já tinha.
 * mult: velocidade do domínio. awakensAt: estágio em que o dom de um save antigo desperta.
 */
const POWER_POTENTIAL = Object.freeze({
  comum: Object.freeze({ mult: 1, sign: '' }),
  talentoso: Object.freeze({ mult: 1.15, sign: 'Quem treina com o capitão comenta que ele não erra duas vezes do mesmo jeito.' }),
  prodigio: Object.freeze({ mult: 1.35, sign: 'Gente velha no ofício para o que está fazendo quando o capitão treina.' }),
  geracional: Object.freeze({ mult: 1.6, sign: 'Os mestres não elogiam o capitão. Eles se calam e olham para o mar.' })
});
const POWER_BIRTHRIGHT = Object.freeze({ awakensAt: 3 });

/**
 * Muro de estágio: no topo de cada estágio o domínio para e só passa com um feito grande ou com um mestre.
 * Treinar sozinho nunca abre. Vale para a afinidade e para a fruta.
 * vitoria = derrubar, usando o poder, alguém do rank minRank para cima; limite = forçar técnica sem energia
 * numa luta contra alguém desse rank; mestre = `lessons` dias de aula, já no muro, com quem está acima.
 */
const POWER_GATES = freezeDeep({
  2: { feats: ['vitoria', 'mestre'], minRank: 'D', lessons: 3 },
  3: { feats: ['vitoria', 'mestre'], minRank: 'C', lessons: 6 },
  4: { feats: ['vitoria', 'limite', 'mestre'], minRank: 'B', lessons: 10 },
  5: { feats: ['vitoria', 'mestre'], minRank: 'A', lessons: 16 }
});

/** O que o muro pede quando a cultura não tem frase própria (segundo estágio) e quando o poder é a fruta. */
const POWER_GATE_COMMON = Object.freeze({
  2: 'Sozinho ele não passa daqui. Falta usar isso contra alguém que saiba bater, ou achar quem ensine.'
});
const FRUIT_GATE_TEXT = Object.freeze({
  2: 'O corpo novo só aprende apanhando: falta uma briga séria, ou alguém que também tenha comido uma dessas.',
  3: 'A fruta faz o que quer. Ela só escuta quem já venceu gente dura com ela.',
  4: 'Falta ir até o fundo do que ela dá, na frente de alguém que não perdoa erro.',
  5: 'O que há depois disso só aparece diante de quem o mar inteiro teme.'
});

/**
 * Ritmo da campanha, escolhido na criação e gravado em state.meta.pace. Save antigo é `lento`.
 * xpMult: domínio por uso e por treino. lessonMult: dias de aula no muro. fameMult: passo do cartaz.
 */
const PACE_RULES = freezeDeep({
  lento: { label: 'Lento', desc: 'Semanas para aprender, meses para ser alguém.', xpMult: 1, lessonMult: 1, fameMult: 1 },
  bem_lento: { label: 'Bem lento', desc: 'Metade do passo em tudo: treino, aula e fama.', xpMult: 0.5, lessonMult: 1.5, fameMult: 0.5 }
});
/** @returns {{xpMult: number, lessonMult: number, fameMult: number}} regra do ritmo desta campanha */
function paceRule() {
  return PACE_RULES[state && state.meta && state.meta.pace] || PACE_RULES.lento;
}
/** Dias de aula que o muro para `stage` pede no ritmo desta campanha. */
function gateLessons(stage) {
  return Math.ceil(POWER_GATES[stage].lessons * paceRule().lessonMult);
}

/** Treino com mestre: quem conta e quanto rende. */
const POWER_MASTER_RULES = Object.freeze({ xpMult: 1.25, minRelation: 2, minCultureBond: 2, minStageAbove: 1 });

/**
 * Efeito em combate da técnica que não é ataque. opening: multiplicador do próximo golpe do capitão
 * no mesmo alvo; fatigueSaved: fôlego poupado; healFatiguePerPoint: fadiga que a cura tira por ponto.
 */
const POWER_KIND_EFFECTS = Object.freeze({
  percepcao: Object.freeze({ opening: 1.25 }),
  mobilidade: Object.freeze({ opening: 1.25 }),
  controle: Object.freeze({ opening: 1.35 }),
  defesa: Object.freeze({ opening: 1.15, fatigueSaved: 8 }),
  suporte: Object.freeze({ opening: 1.25 }),
  cura: Object.freeze({ healFatiguePerPoint: 1.5, healInjury: 1 }),
  anulacao: Object.freeze({ opening: 1.35 })
});

/**
 * Pacto: um por capitão, para sempre. Só aparece no desespero (lesão ativa ou fadiga alta), a
 * partir de minStage, em scenePct% das cenas. up/down: eixo que ganha e eixo que perde um passo;
 * energyCut: parte da reserva de energia que se vai.
 */
const POWER_PACT_RULES = Object.freeze({
  scenePct: 7, fatigueAt: 70, minStage: 2, energyCut: 0.15,
  axes: Object.freeze({
    haki: Object.freeze({ up: 'PD', down: 'RV' }), chakra: Object.freeze({ up: 'PD', down: 'HT' }),
    energia_amaldicoada: Object.freeze({ up: 'PD', down: 'IP' }), mana: Object.freeze({ up: 'PD', down: 'HT' }),
    reiatsu: Object.freeze({ up: 'PD', down: 'HT' }), nen: Object.freeze({ up: 'EI', down: 'RV' }),
    respiracao: Object.freeze({ up: 'RV', down: 'IP' }), ki: Object.freeze({ up: 'PD', down: 'IP' }),
    ferro_negro: Object.freeze({ up: 'PD', down: 'EI' }), alquimia: Object.freeze({ up: 'IP', down: 'RV' }),
    fator_mutante: Object.freeze({ up: 'PD', down: 'RV' }), arsenal_vigilante: Object.freeze({ up: 'EI', down: 'HT' })
  })
});

/** O que desliga ou alcança poderes fora da ficha: nome da fruta e da peça de equipamento. */
const POWER_SCENE_RULES = Object.freeze({
  darkFruit: /trevas|escurid[aã]o|\byami\b/i,
  seaStoneGear: /kairouseki|kairoseki|pedra do mar/i,
  solarGear: /nichirin|a[cç]o do sol|forja solar/i,
  blessedGear: /consagrad|aben[cç]oad/i,
  nearBest: 0.85,
  logiaElement: Object.freeze({ 'CAN-CROCODILE': 'terra', 'CAN-ENEL': 'raio', 'CAN-SMOKER': 'vento' })
});

const POWER_PATH_BY_ID = Object.freeze(POWER_PATHS.reduce((m, p) => { m[p.id] = p; return m; }, {}));

/** Donos de cada técnica exclusiva: id da técnica → ids das vias e pactos que a dão. */
const POWER_TECH_OWNERS = Object.freeze([...POWER_PATHS, ...POWER_PACTS].reduce((m, p) => {
  p.uses.concat(p.techniques.map(t => t.id)).forEach(id => { (m[id] = m[id] || []).push(p.id); });
  return m;
}, {}));

/** @returns {object|null} via pelo id */
function powerPathById(id) { return POWER_PATH_BY_ID[String(id || '')] || null; }

/** Vias de um sistema, na ordem do códex. */
function powerPathsOf(systemId) { return POWER_PATHS.filter(p => p.systemId === systemId); }

/** Via lendária do sistema (dom de nascença) ou null. */
function powerBirthrightPath(systemId) { return powerPathsOf(systemId).find(p => p.rarity === 'lendaria') || null; }

/** Via que um save antigo ou uma ficha sem escolha recebe: a primeira comum. */
function defaultPowerPath(systemId) { return powerPathsOf(systemId).find(p => p.rarity === 'comum') || null; }

/** Vias e pactos que dão a técnica; lista vazia = técnica do núcleo, de todos do sistema. */
function techniqueOwners(techId) { return POWER_TECH_OWNERS[String(techId || '')] || []; }

function powerPactOf(systemId) { return POWER_PACTS.find(p => p.systemId === systemId) || null; }

/** Todas as técnicas de um sistema: núcleo, vias e pacto. */
function allSystemTechniques(systemId) {
  const sys = POWER_SYSTEMS_12.find(s => s.id === systemId);
  if (!sys) return [];
  const pact = powerPactOf(systemId);
  return sys.techniques.concat(...powerPathsOf(systemId).map(p => p.techniques), pact ? pact.techniques : []);
}

/** Técnicas que uma via dá: as próprias e as do sistema que só ela usa. */
function pathTechniques(path) {
  if (!path) return [];
  const sys = POWER_SYSTEMS_12.find(s => s.id === path.systemId);
  return sys.techniques.filter(t => path.uses.includes(t.id)).concat(path.techniques);
}

/**
 * Técnicas das 12 culturas (ADR 0017): o texto vem do pacote do sistema; força, custo e hora de abrir saem daqui.
 * - attack: poder por estágio e rank. power: poder dos outros tipos, por estágio (os que faltam não ferem).
 * - cost: energia por estágio; costMult: quanto cada tipo gasta dela.
 * - lateStep: domínio entre uma técnica e a próxima, no último estágio e nos caminhos que chegam tarde
 *   (segundo caminho e dom de nascença). Nos outros estágios, as técnicas se espalham pelo estágio inteiro.
 */
const CULTURE_TECH_RULES = Object.freeze({
  attack: Object.freeze({
    1: Object.freeze({ D: 12 }), 2: Object.freeze({ C: 15, B: 16 }), 3: Object.freeze({ B: 20, A: 21 }),
    4: Object.freeze({ A: 24, S: 25, SS: 26 }), 5: Object.freeze({ S: 29, SS: 30, SSS: 31 })
  }),
  power: Object.freeze({
    controle: Object.freeze({ 1: 4, 2: 7, 3: 9, 4: 12, 5: 14 }),
    defesa: Object.freeze({ 1: 6, 2: 10, 3: 14, 4: 19, 5: 22 })
  }),
  cost: Object.freeze({ 1: 10, 2: 14, 3: 18, 4: 24, 5: 32 }),
  costMult: Object.freeze({ ataque: 1, controle: 0.9, defesa: 0.85, mobilidade: 0.75, percepcao: 0.7, suporte: 0.8, cura: 0.9, anulacao: 0.9 }),
  lateStep: 40,
  lastStageStep: 100
});

/** Pacote do códex com as técnicas do sistema (UVP_PACOTES, em 01). */
function cultureTechniquePack(systemId) { return 'tecnicas_' + systemId; }

/** Ficha de jogo de uma técnica de cultura: texto do códex com a força e o custo da regra. */
function cultureTechnique(raw) {
  const R = CULTURE_TECH_RULES;
  const power = raw.kind === 'ataque' ? R.attack[raw.stage][raw.rank] : (R.power[raw.kind] || {})[raw.stage] || 0;
  return Object.assign({}, raw, { power, cost: Math.round(R.cost[raw.stage] * R.costMult[raw.kind]), culture: true });
}

/** Todas as técnicas da cultura que ensina o sistema; vazio enquanto o pacote não chega. */
function systemCultureTechniques(systemId) {
  return POWER_SYSTEMS_12.some(s => s.id === systemId) ? codexColecao('TECNICAS_' + systemId).map(cultureTechnique) : [];
}

/**
 * Técnicas da cultura que um caminho ensina, cada uma com o domínio em que se abre (opensAt): uma por vez, nunca
 * todas na subida de estágio.
 * @param {object|null} path
 * @param {{fromStage?: number, stageDelay?: number, costMult?: number}} [late] caminho que chegou depois: a partir de
 *   que estágio conta, quanto cada técnica atrasa e quanto encarece
 * @returns {object[]}
 */
function pathCultureTechniques(path, late) {
  if (!path) return [];
  const o = Object.assign({ fromStage: 0, stageDelay: 0, costMult: 1 }, late);
  const R = CULTURE_TECH_RULES;
  const xpOf = (stage) => POWER_STAGES[stage - 1].xp;
  const list = systemCultureTechniques(path.systemId).filter(t => t.paths.includes(path.id) && t.stage + o.stageDelay <= POWER_STAGES.length)
    .map(t => Object.assign(t, { stage: t.stage + o.stageDelay, cost: Math.round(t.cost * o.costMult) }))
    .sort((a, b) => a.stage - b.stage || rankIndex(a.rank) - rankIndex(b.rank) || (a.id < b.id ? -1 : 1));
  return list.map((t, i) => {
    const same = list.filter(x => x.stage === t.stage);
    const turn = same.indexOf(t) + 1;
    const start = xpOf(t.stage);
    const own = t.stage === POWER_STAGES.length ? start + turn * R.lastStageStep : start + Math.floor(turn / (same.length + 1) * (xpOf(t.stage + 1) - start));
    return Object.assign(t, { opensAt: o.fromStage ? Math.max(own, xpOf(o.fromStage) + (i + 1) * R.lateStep) : own });
  });
}

/** Núcleo do sistema para quem segue a via (sem o que a via abre mão). */
function coreTechniquesFor(systemId, path) {
  const sys = POWER_SYSTEMS_12.find(s => s.id === systemId);
  const without = (path && path.without) || [];
  return sys ? sys.techniques.filter(t => !techniqueOwners(t.id).length && !without.includes(t.id)) : [];
}

/** Nome do estágio na cultura (cai no nome comum se a cultura não tiver um). */
function powerStageName(systemId, stage) {
  const lore = POWER_STAGE_LORE.find(l => l.id === systemId);
  const common = POWER_STAGES.find(s => s.stage === stage);
  return (lore && lore.names[stage - 1]) || (common ? common.label : '');
}

/** O que o muro para o estágio pede, em prosa ('' quando não há muro). */
function powerGateText(systemId, stage) {
  if (systemId === 'akuma_no_mi') return FRUIT_GATE_TEXT[stage] || '';
  const lore = POWER_STAGE_LORE.find(l => l.id === systemId);
  return (lore && lore['gate' + stage]) || POWER_GATE_COMMON[stage] || '';
}

/**
 * Vias oferecidas na criação: sorteio com peso da raridade, sem repetir, com pelo menos uma comum.
 * @param {string} systemId
 * @param {() => number} rnd gerador 0–1
 * @returns {object[]}
 */
function drawPowerPaths(systemId, rnd) {
  const R = POWER_PATH_RULES;
  const pool = powerPathsOf(systemId).filter(p => R.drawWeight[p.rarity]);
  const picked = [];
  while (picked.length < R.offered && pool.length) {
    const last = picked.length === R.offered - 1 && !picked.some(p => p.rarity === 'comum');
    const from = last ? pool.filter(p => p.rarity === 'comum') : pool;
    const id = npcPickWeighted(rnd, from.reduce((m, p) => { m[p.id] = R.drawWeight[p.rarity]; return m; }, {}));
    picked.push(pool.splice(pool.findIndex(p => p.id === id), 1)[0]);
  }
  return picked;
}

/**
 * Via de uma pessoa do mundo: a escrita no códex (known) ou, para os outros, uma tirada do nome.
 * A lendária nunca sai do nome: só tem quem o códex diz.
 * @returns {object|null}
 */
function npcPathOf(npc) {
  if (!npc || !npc.affinityId) return null;
  const paths = powerPathsOf(npc.affinityId);
  const ids = [npc.bankId, npc.id].map(x => String(x || '').toUpperCase());
  const known = paths.find(p => p.known.some(k => ids.includes(k)));
  if (known) return known;
  const pool = paths.filter(p => POWER_PATH_RULES.drawWeight[p.rarity]);
  if (!pool.length) return null;
  const id = npcPickWeighted(npcRng('via|' + npc.affinityId + '|' + String(npc.name || npc.id || '')), pool.reduce((m, p) => { m[p.id] = POWER_PATH_RULES.drawWeight[p.rarity]; return m; }, {}));
  return powerPathById(id);
}

/** Fruta do Diabo: sistema próprio, combinável com qualquer afinidade. Natureza depende do tipo da fruta. */
const AKUMA_POWER_SYSTEM = Object.freeze({
  id: 'akuma_no_mi', universe: 'One Piece', tradition: 'pirata_grand_sea', label: 'Fruta do Diabo', resource: 'Vigor da Fruta',
  summary: 'Uma fruta, um poder para a vida inteira, em troca do mar.', mainAxis: 'PD',
  weakness: 'Pedra do Mar e água do mar desligam a fruta e tiram a força do corpo.',
  natureByType: Object.freeze({ Logia: 'NATUREZA', Paramecia: 'MATERIA', Zoan: 'BIOLOGICO' }),
  bodyByType: Object.freeze({ Logia: 'intangivel' }),
  axesByType: Object.freeze({
    Logia: Object.freeze({ PD: 1, HT: 1, EI: 0, RV: 1, IP: 0 }),
    Paramecia: Object.freeze({ PD: 1, HT: 0, EI: 1, RV: 0, IP: 1 }),
    Zoan: Object.freeze({ PD: 2, HT: 0, EI: 0, RV: 1, IP: 0 })
  }),
  techniquesByType: Object.freeze({
    Logia: Object.freeze([
      _pw('AKL-01', 'Corpo Elemental', 1, 6, 'defesa', 0, 'O corpo vira elemento: golpes comuns atravessam.'),
      _pw('AKL-02', 'Disparo Elemental', 1, 12, 'ataque', 16, 'Projétil do elemento da fruta.'),
      _pw('AKL-03', 'Maré Elemental', 3, 22, 'ataque', 24, 'O elemento cobre a área inteira.'),
      _pw('AKL-04', 'Fúria da Natureza', 5, 32, 'ataque', 32, 'O elemento em escala de tempestade.')
    ]),
    Paramecia: Object.freeze([
      _pw('AKP-01', 'Habilidade da Fruta', 1, 8, 'suporte', 0, 'O efeito único da fruta sobre corpo ou objeto.'),
      _pw('AKP-02', 'Golpe da Fruta', 1, 12, 'ataque', 15, 'O poder da fruta aplicado num golpe.'),
      _pw('AKP-03', 'Aplicação Criativa', 3, 18, 'controle', 14, 'Uso inesperado que muda o terreno.', { status: 'desequilibrado' }),
      _pw('AKP-04', 'Despertar', 5, 32, 'ataque', 30, 'O poder passa do corpo para o ambiente.')
    ]),
    Zoan: Object.freeze([
      _pw('AKZ-01', 'Forma Híbrida', 1, 10, 'suporte', 0, 'Meio humano, meio fera: força e equilíbrio.', { axesBoost: Object.freeze({ PD: 1 }) }),
      _pw('AKZ-02', 'Investida da Fera', 1, 12, 'ataque', 16, 'Garras, presas ou chifres no ataque.'),
      _pw('AKZ-03', 'Forma Completa', 3, 18, 'defesa', 16, 'A fera inteira; resistência enorme.', { axesBoost: Object.freeze({ RV: 1 }) }),
      _pw('AKZ-04', 'Despertar Selvagem', 5, 30, 'ataque', 30, 'Instinto puro e regeneração; a razão some.', { selfDamage: 6 })
    ])
  })
});

// Rank da escala em todos os catálogos assim que os dados existem (Pacote R).
applyRankScaleToCatalogs();

// ========
// NPCs DO MUNDO — Pacote N (modelo híbrido)
// Fonte: docs/lore/codex/personagens/_catalogo-das-obras.md (seções 2 a 5) e
// docs/lore/codex/mundo/doze-universos-e-tripulacao.md (seções 8.1 a 8.5).
// O banco (NPC_BANK) reúne os personagens das obras e os originais do mundo; o gerador
// (rollProceduralNpc) cria o resto: cerca de 70% civis com profissão e 30% combatentes com
// Classe/Subclasse, afinidade da tradição da ilha e rank da faixa da região. Tudo aqui é dado ou
// função pura; quem grava NPC conhecido no save é o UVP_NPC_ENGINE (módulo 11), por transação.
// ========

/**
 * Regras do gerador e do banco de NPCs. Todos os números ficam aqui.
 * - civilianPct: % de civis entre os NPCs gerados (o resto é combatente).
 * - ageGroups: faixas de idade com peso; civilOnly = sempre civil (crianças e idosos).
 * - noTraditionPct: % de NPCs sem tradição ("gente de porto qualquer").
 * - affinityFromTraditionPct: % dos combatentes de uma tradição que usam a afinidade dela.
 * - akumaPct / akumaTypeWeights: usuários de fruta entre combatentes (raros).
 * - stageByRank: estágio de domínio de quem tem afinidade, pelo rank (seção 8.1).
 * - axisLetterByRank: nota base dos 5 eixos de combate de um NPC por rank; a afinidade sobe o
 *   eixo principal um passo e desce o eixo mais fraco um passo, sem mudar o rank calculado.
 * - bankPullPct: chance de a cena puxar alguém do banco que mora na região, quando há candidato.
 * - bankPullWeightByRank: peso de cada rank no sorteio do banco (lendas quase só como rumor).
 * - techniquesShown: quantas técnicas do estágio um NPC mostra.
 * - civilVesselAtSeaPct: chance de um encontro no mar ser um barco civil.
 * - startingRumors: figuras que o mundo já comenta no início (entram em state.npcs como rumor).
 */
const NPC_TUNING = Object.freeze({
  civilianPct: 70,
  ageGroups: Object.freeze([
    Object.freeze({ id: 'crianca', label: 'criança', weight: 12, ages: Object.freeze([6, 13]), civilOnly: true }),
    Object.freeze({ id: 'jovem', label: 'jovem', weight: 20, ages: Object.freeze([14, 22]), civilOnly: false }),
    Object.freeze({ id: 'adulto', label: 'adulto', weight: 53, ages: Object.freeze([23, 55]), civilOnly: false }),
    Object.freeze({ id: 'idoso', label: 'idoso', weight: 15, ages: Object.freeze([56, 84]), civilOnly: true })
  ]),
  noTraditionPct: 15,
  affinityFromTraditionPct: 65,
  akumaPct: 3,
  akumaTypeWeights: Object.freeze({ Paramecia: 60, Zoan: 30, Logia: 10 }),
  stageByRank: Object.freeze({ E: 1, D: 1, C: 2, B: 3, A: 4, S: 4, SS: 5, SSS: 5 }),
  axisLetterByRank: Object.freeze({ E: 'E', D: 'D', C: 'C', B: 'C+', A: 'B', S: 'B+', SS: 'A', SSS: 'S' }),
  civilAxisLetter: 'E',
  steelMainAxis: 'PD',
  steelLowAxis: 'EI',
  bankPullPct: 18,
  bankPullWeightByRank: Object.freeze({ civil: 8, E: 10, D: 9, C: 8, B: 6, A: 4, S: 2, SS: 1, SSS: 0.3 }),
  techniquesShown: 3,
  civilVesselAtSeaPct: 40,
  combatantClassWeights: Object.freeze({ combatente: 40, artilheiro: 8, vigia: 12, especialista: 10, timoneiro: 6, navegador: 5, medico: 5, inventor: 5, carpinteiro: 3, cozinheiro: 3, musico: 3 }),
  startingRumors: Object.freeze(['CAN-SASUKE-UCHIHA', 'CAN-SATORU-GOJO', 'CAN-YAMI-SUKEHIRO', 'CAN-LOGAN-WOLVERINE', 'ORIG-VESPERA', 'ORIG-KAIRO']),
  /** Rótulos das exceções de faixa: quem é forte demais para o mar onde mora (regra 3 da lore). */
  bandExceptions: Object.freeze({
    aposentado: 'Aposentado: não resolve os problemas de ninguém.',
    escondido: 'Escondido: some antes de chamar atenção.',
    recluso: 'Age só no próprio território, nunca na história do jogador.',
    discreto: 'Viaja disfarçado e evita briga no mar calmo.',
    tirano_local: 'Domina uma única ilha; é o teto do próprio mar.'
  })
});

/**
 * Profissões dos civis (seção 8.5 da lore, mais ofícios de porto). m/f = rótulo por gênero.
 * ages: faixas de idade que a profissão aceita.
 */
const NPC_PROFESSIONS = Object.freeze([
  ['crianca', 'criança', 'criança', ['crianca']],
  ['aprendiz', 'aprendiz', 'aprendiz', ['jovem']],
  ['pescador', 'pescador', 'pescadora', ['jovem', 'adulto', 'idoso']],
  ['estivador', 'estivador', 'estivadora', ['jovem', 'adulto']],
  ['taberneiro', 'taberneiro', 'taberneira', ['adulto', 'idoso']],
  ['cozinheiro_cais', 'cozinheiro de cais', 'cozinheira de cais', ['jovem', 'adulto', 'idoso']],
  ['ambulante', 'vendedor ambulante', 'vendedora ambulante', ['jovem', 'adulto', 'idoso']],
  ['tecelao', 'tecelão', 'tecelã', ['adulto', 'idoso']],
  ['carpinteiro', 'carpinteiro', 'carpinteira', ['jovem', 'adulto']],
  ['ferreiro', 'ferreiro', 'ferreira', ['adulto', 'idoso']],
  ['lavrador', 'lavrador', 'lavradora', ['jovem', 'adulto', 'idoso']],
  ['mensageiro', 'mensageiro', 'mensageira', ['jovem']],
  ['escriba', 'escriba', 'escriba', ['adulto', 'idoso']],
  ['monge', 'monge', 'monja', ['adulto', 'idoso']],
  ['curandeiro', 'curandeiro', 'curandeira', ['adulto', 'idoso']],
  ['guarda_cais', 'guarda de cais', 'guarda de cais', ['jovem', 'adulto']],
  ['marinheiro_mercante', 'marinheiro mercante', 'marinheira mercante', ['jovem', 'adulto']],
  ['faroleiro', 'faroleiro', 'faroleira', ['adulto', 'idoso']],
  ['contrabandista', 'contrabandista miúdo', 'contrabandista miúda', ['jovem', 'adulto']],
  ['acougueiro', 'açougueiro', 'açougueira', ['adulto', 'idoso']],
  ['barqueiro', 'barqueiro', 'barqueira', ['jovem', 'adulto', 'idoso']],
  ['aposentado', 'aposentado do mar', 'aposentada do mar', ['idoso']]
].map(([id, m, f, ages]) => Object.freeze({ id, m, f, ages: Object.freeze(ages) })));

/** Barcos civis que cruzam o mar. Não lutam: fogem, pedem ajuda ou negociam. */
const CIVIL_VESSELS = Object.freeze([
  Object.freeze({ id: 'pesca', label: 'barco de pesca', crew: Object.freeze([2, 6]), profession: 'pescador', note: 'Rede no convés e cheiro de peixe; conhece os bancos de peixe e os boatos da costa.' }),
  Object.freeze({ id: 'chalupa', label: 'chalupa de carga', crew: Object.freeze([3, 8]), profession: 'marinheiro_mercante', note: 'Carga de porto a porto; paga pedágio a quem manda no mar.' }),
  Object.freeze({ id: 'bote', label: 'bote de passageiros', crew: Object.freeze([1, 3]), profession: 'barqueiro', note: 'Leva gente entre ilhas vizinhas por algumas moedas.' }),
  Object.freeze({ id: 'correio', label: 'veleiro do correio', crew: Object.freeze([2, 4]), profession: 'mensageiro', note: 'Cartas, jornais e encomendas; sabe quem escreve para quem.' }),
  Object.freeze({ id: 'feira', label: 'balsa de feirantes', crew: Object.freeze([3, 7]), profession: 'ambulante', note: 'Mercadoria amarrada em lona; vende de tudo no meio do mar.' }),
  Object.freeze({ id: 'baleeiro', label: 'baleeiro velho', crew: Object.freeze([6, 12]), profession: 'pescador', note: 'Arpões enferrujados e tripulação calejada; evita reis dos mares.' })
]);

/**
 * Nomes do gerador por grupo de sonoridade. Cada tradição usa um grupo; "porto" serve a quem
 * não tem tradição. São nomes comuns, não personagens das obras.
 */
const NPC_NAME_POOLS = Object.freeze({
  porto: Object.freeze({
    m: Object.freeze(['Bento', 'Caio', 'Davi', 'Elias', 'Fábio', 'Gil', 'Hugo', 'Ivo', 'Joaquim', 'Lauro', 'Mauro', 'Nuno', 'Otávio', 'Rui', 'Tadeu', 'Vicente']),
    f: Object.freeze(['Ana', 'Bia', 'Celina', 'Dora', 'Elisa', 'Flora', 'Glória', 'Irene', 'Joana', 'Lia', 'Marta', 'Nara', 'Olívia', 'Rita', 'Teresa', 'Vera']),
    last: Object.freeze(['Albuquerque', 'Barros', 'Calado', 'Dias', 'Esteves', 'Falcão', 'Garrido', 'Lobo', 'Maia', 'Neves', 'Pinheiro', 'Quintas', 'Rocha', 'Salgado', 'Tavares', 'Vaz'])
  }),
  nipo: Object.freeze({
    m: Object.freeze(['Akio', 'Daichi', 'Eiji', 'Goro', 'Haruto', 'Isamu', 'Jun', 'Kenta', 'Masaru', 'Noboru', 'Osamu', 'Ryo', 'Shin', 'Takumi', 'Yasu', 'Zenji']),
    f: Object.freeze(['Aiko', 'Chiyo', 'Emi', 'Fumiko', 'Hana', 'Izumi', 'Kana', 'Mai', 'Natsu', 'Rin', 'Sayo', 'Tomoe', 'Ume', 'Yoko', 'Yui', 'Michi']),
    last: Object.freeze(['Aoki', 'Endo', 'Fujita', 'Hayashi', 'Ishii', 'Kato', 'Mori', 'Nakano', 'Ogawa', 'Sakai', 'Tamura', 'Ueda', 'Wada', 'Yamada', 'Kubo', 'Shimizu'])
  }),
  reino: Object.freeze({
    m: Object.freeze(['Aldric', 'Bertram', 'Cedric', 'Dietrich', 'Edwin', 'Florian', 'Gunther', 'Henrik', 'Lothar', 'Matthias', 'Oswin', 'Rainer', 'Stefan', 'Ulrich', 'Wendel', 'Konrad']),
    f: Object.freeze(['Adela', 'Brunhild', 'Clara', 'Edda', 'Frieda', 'Gisela', 'Helga', 'Ilse', 'Liesel', 'Margit', 'Odile', 'Rosalind', 'Sigrun', 'Ute', 'Wilma', 'Greta'])
    , last: Object.freeze(['Altmann', 'Brandt', 'Eckert', 'Falk', 'Graf', 'Haas', 'Keller', 'Lang', 'Mohr', 'Roth', 'Schall', 'Vogt', 'Weber', 'Ziegler', 'Kuhn', 'Berger'])
  })
});

/** Grupo de nomes por afinidade da tradição. */
const NPC_NAME_GROUP_BY_SYSTEM = Object.freeze({
  haki: 'porto', chakra: 'nipo', energia_amaldicoada: 'nipo', mana: 'reino', reiatsu: 'nipo', nen: 'porto',
  respiracao: 'nipo', ki: 'nipo', ferro_negro: 'reino', alquimia: 'reino', fator_mutante: 'porto', arsenal_vigilante: 'porto'
});

/**
 * Banco único de NPCs prontos: personagens das obras (origin 'Canônico') e originais do mundo
 * (origin 'Original'). Substitui CANON_CORE_CHARACTERS e o antigo banco de 2.000 nomes repetidos.
 * No fim vêm as 96 pessoas comuns das culturas (common: true): civis que aparecem no cais e viram
 * conhecidos, mas de quem ninguém espalha boato.
 */
const NPC_BANK = codexCongelar(codexColecao('NPC_BANK').concat(codexColecao('WORLD_FOLK')));

const NPC_BANK_BY_ID = Object.freeze(NPC_BANK.reduce((m, e) => { m[e.id] = e; return m; }, {}));

/** Entrada do banco pelo id. */
function npcBankById(id) {
  return NPC_BANK_BY_ID[String(id || '').toUpperCase()] || null;
}

/** Entrada do banco pelo nome (aceita os apelidos antigos, ex.: "Sasuke (rumor)"). */
function npcBankByName(name) {
  const clean = String(name || '').replace(/\s*\((rumor|original)\)\s*$/i, '').trim().toLowerCase();
  if (!clean) return null;
  return NPC_BANK.find(e => e.name.toLowerCase() === clean || e.aliases.some(a => a.toLowerCase() === String(name).trim().toLowerCase()))
    || NPC_BANK.find(e => e.name.toLowerCase().split(' (')[0] === clean)
    || NPC_BANK.find(e => e.origin === 'Canônico' && e.name.toLowerCase().startsWith(clean + ' '))
    || null;
}

/**
 * Quem do banco mora numa região (região-base igual), sem os selados. Quem tem local fixo
 * (LOC-xxx) só aparece quando a cena é nesse local.
 * @param {string} region chave de REGION_DIFFICULTY.regions
 * @param {{locId?: string, includeStrawHats?: boolean}} [opts]
 */
function npcBankResidentsOf(region, opts) {
  const o = opts || {};
  return NPC_BANK.filter(e => e.regionBase === region && !e.sealed
    && (o.includeStrawHats || !e.strawHat)
    && (!e.locId || e.locId === o.locId));
}

/** Estágio de domínio pelo rank (seção 8.1). Sem afinidade = 0. */
function npcStageForRank(rank, hasAffinity) {
  if (!hasAffinity) return 0;
  return NPC_TUNING.stageByRank[rank] || 1;
}

/**
 * Notas dos 5 eixos de combate de um NPC pelo rank e pela afinidade. A média das notas cai na
 * faixa do próprio rank (actorRankFromScores devolve o mesmo rank): a afinidade só muda o formato.
 * @param {{kind: string, rank: (string|null), affinityId: (string|null), akumaType: (string|null)}} npc
 * @param {Function} stepLetterFn passo de nota (módulo 11: stepLetter)
 * @returns {{PD: string, HT: string, EI: string, RV: string, IP: string}}
 */
function npcAxisLetters(npc, stepLetterFn) {
  const keys = ['PD', 'HT', 'EI', 'RV', 'IP'];
  const base = (npc && npc.kind !== 'civil' && npc.rank) ? NPC_TUNING.axisLetterByRank[npc.rank] : NPC_TUNING.civilAxisLetter;
  const out = {};
  keys.forEach(k => { out[k] = base; });
  if (!npc || npc.kind === 'civil' || !npc.rank) return out;
  let mainAxis = NPC_TUNING.steelMainAxis;
  let lowAxis = NPC_TUNING.steelLowAxis;
  const sys = npc.affinityId ? POWER_SYSTEMS_12.find(s => s.id === npc.affinityId) : null;
  const axes = sys ? sys.axes : (npc.akumaType ? AKUMA_POWER_SYSTEM.axesByType[npc.akumaType] : null);
  if (axes) {
    mainAxis = sys ? sys.mainAxis : AKUMA_POWER_SYSTEM.mainAxis;
    lowAxis = keys.filter(k => k !== mainAxis).reduce((lo, k) => (axes[k] < axes[lo] ? k : lo), keys.find(k => k !== mainAxis));
  }
  out[mainAxis] = stepLetterFn(base, 1);
  out[lowAxis] = stepLetterFn(base, -1);
  return out;
}

/**
 * Técnicas que um NPC mostra: as mais altas do estágio dele, ataque primeiro (núcleo do sistema,
 * via, pacto ou Fruta do Diabo). Civil com poder miúdo não mostra técnica de luta. Nomes de técnica do jogo, não falas das obras.
 * @returns {Array<{id: string, name: string, stage: number, kind: string, systemId: string}>}
 */
function npcTechniques(npc) {
  if (!npc || !npc.stage || npc.kind === 'civil') return [];
  const pool = [];
  const path = npcPathOf(npc);
  if (path) {
    const pact = powerPactOf(path.systemId);
    const ids = [npc.bankId, npc.id].map(x => String(x || '').toUpperCase());
    const sealed = pact && pact.known.some(k => ids.includes(k)) ? pathTechniques(pact) : [];
    coreTechniquesFor(path.systemId, path).concat(pathTechniques(path), sealed).forEach(t => pool.push(Object.assign({ systemId: path.systemId }, t)));
  }
  if (npc.akumaType && AKUMA_POWER_SYSTEM.techniquesByType[npc.akumaType]) {
    AKUMA_POWER_SYSTEM.techniquesByType[npc.akumaType].forEach(t => pool.push(Object.assign({ systemId: 'akuma_no_mi' }, t)));
  }
  return pool.filter(t => t.stage <= npc.stage)
    .sort((a, b) => (b.stage - a.stage) || ((b.kind === 'ataque') - (a.kind === 'ataque')) || a.id.localeCompare(b.id))
    .slice(0, NPC_TUNING.techniquesShown)
    .map(t => ({ id: t.id, name: t.name, stage: t.stage, kind: t.kind, systemId: t.systemId }));
}

/** Hash FNV-1a de 32 bits (determinístico) para o gerador de NPCs. */
function npcHash32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** PRNG mulberry32 a partir de uma semente: mesmo lugar e semente, mesmo NPC. */
function npcRng(seed) {
  let a = (typeof seed === 'number' ? seed : npcHash32(seed)) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function npcPickWeighted(rnd, weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = rnd() * total;
  for (const [k, w] of entries) { x -= w; if (x < 0) return k; }
  return entries[entries.length - 1][0];
}

function npcPick(rnd, arr) {
  return arr[Math.floor(rnd() * arr.length) % arr.length];
}

/** Ator de voz do VOICE_POOL que combina com o gênero (determinístico pelo id). */
function npcVoiceFor(id, gender) {
  const pool = (typeof VOICE_POOL !== 'undefined' ? VOICE_POOL : []);
  const want = gender === 'f' ? /Feminina/ : gender === 'm' ? /Masculina/ : /./;
  const fits = pool.filter(v => want.test(v.timbre));
  const list = fits.length ? fits : pool;
  return list.length ? list[npcHash32(id) % list.length].actor : '';
}

/**
 * Chance (%) de um jovem ou adulto sorteado ser civil, para que o total de civis (com crianças e
 * idosos, que são sempre civis) fique em NPC_TUNING.civilianPct.
 * @returns {number}
 */
function npcCivilChanceForAdults() {
  const T = NPC_TUNING;
  const totalW = T.ageGroups.reduce((s, g) => s + g.weight, 0);
  const civilOnlyPct = T.ageGroups.filter(g => g.civilOnly).reduce((s, g) => s + g.weight, 0) * 100 / totalW;
  if (civilOnlyPct >= 100) return 100;
  return Math.max(0, Math.min(100, (T.civilianPct - civilOnlyPct) * 100 / (100 - civilOnlyPct)));
}

/**
 * Gera o perfil de um NPC novo (função pura). Civil: só profissão e tradição de origem.
 * Combatente: Classe/Subclasse, afinidade da tradição (ou nenhuma), rank da faixa do lugar e
 * estágio pelo rank. Crianças e idosos são sempre civis.
 * @param {Function} rnd gerador 0–1 (npcRng)
 * @param {{place: (object|string), culture?: string, forceKind?: ('civil'|'combatente'), profession?: string, ageGroup?: string,
 *   classId?: string, subclass?: string, subclassPool?: string[], rankMin?: string, rankMax?: string}} ctx
 *   classId/subclass/subclassPool pedem uma classe (só para combatente); rankMin/rankMax estreitam a faixa da região;
 *   professionPool: ofícios que estão no lugar da cena agora (rotina por hora, professionsAt)
 * @returns {object} perfil pronto para o UVP_NPC_ENGINE gravar
 */
function rollProceduralNpc(rnd, ctx) {
  const c = ctx || {};
  const T = NPC_TUNING;
  const range = regionRankRange(c.place || 'Mar do Leste');
  const forcedProf = c.profession ? NPC_PROFESSIONS.find(p => p.id === c.profession) : null;
  let group = c.ageGroup ? T.ageGroups.find(g => g.id === c.ageGroup) : null;
  if (!group && forcedProf) {
    const fits = T.ageGroups.filter(g => forcedProf.ages.includes(g.id));
    group = fits.length ? fits[Math.floor(rnd() * fits.length) % fits.length] : null;
  }
  if (!group) {
    // Combatente forçado nunca sai criança nem idoso (esses são sempre civis).
    const pool = Array.isArray(c.professionPool) && c.professionPool.length ? c.professionPool : null;
    const fitsPool = (g) => !pool || NPC_PROFESSIONS.some(p => p.ages.includes(g.id) && pool.includes(p.id));
    const base = (c.forceKind === 'combatente' || c.classId) ? T.ageGroups.filter(g => !g.civilOnly) : T.ageGroups;
    const pooled = base.filter(fitsPool);
    const groups = pooled.length ? pooled : base;
    const pickedId = npcPickWeighted(rnd, groups.reduce((m, g) => { m[g.id] = g.weight; return m; }, {}));
    group = T.ageGroups.find(g => g.id === pickedId);
  }
  const age = group.ages[0] + Math.floor(rnd() * (group.ages[1] - group.ages[0] + 1));
  const gender = rnd() < 0.5 ? 'f' : 'm';
  const noTradition = rnd() * 100 < T.noTraditionPct;
  const culture = noTradition ? '' : (c.culture ? normalizeCulture(c.culture) : CULTURES[0]);
  const tradition = culture ? traditionOf(culture) : null;
  let kind = c.forceKind || (c.classId ? 'combatente' : (rnd() * 100 < npcCivilChanceForAdults() ? 'civil' : 'combatente'));
  if (group.civilOnly || forcedProf) kind = 'civil';
  const names = NPC_NAME_POOLS[(tradition && NPC_NAME_GROUP_BY_SYSTEM[tradition.systemId]) || 'porto'];
  // Ninguém nasce com o primeiro nome do capitão: a cena ficaria sem saber de quem fala.
  const taken = String(c.avoidName || '').trim().split(/\s+/)[0].toLowerCase();
  const rolled = npcPick(rnd, names[gender]);
  const first = rolled.toLowerCase() === taken ? names[gender][(names[gender].indexOf(rolled) + 1) % names[gender].length] : rolled;
  const name = first + ' ' + npcPick(rnd, names.last);
  const out = {
    origin: 'Procedural', kind, combatant: kind !== 'civil', gender, name, age, ageGroup: group.id,
    culture: culture || 'Sem tradição', region: range.region,
    classId: null, subclass: '', crewClass: '', profession: '', professionLabel: '',
    affinityId: null, akumaType: null, stage: 0, rank: null, techniques: []
  };
  if (kind === 'civil') {
    const byAge = NPC_PROFESSIONS.filter(p => p.ages.includes(group.id));
    // Quem está no lugar nessa hora (professionsAt): taberneiro à noite na taberna, estivador no porto de manhã.
    const inPlace = Array.isArray(c.professionPool) && c.professionPool.length ? byAge.filter(p => c.professionPool.includes(p.id)) : [];
    const profs = forcedProf ? [forcedProf] : (inPlace.length ? inPlace : byAge);
    const prof = npcPick(rnd, profs);
    out.profession = prof.id;
    out.professionLabel = gender === 'f' ? prof.f : prof.m;
    return out;
  }
  // Classe pedida pela cena (ex.: o arco 1 precisa de um Navegador) ou sorteada pelo peso.
  const forcedCls = c.classId ? CREW_CLASSES.find(k => k.id === c.classId) : null;
  const rolledId = forcedCls ? null : npcPickWeighted(rnd, T.combatantClassWeights);
  const cls = forcedCls || CREW_CLASSES.find(k => k.id === rolledId);
  out.classId = cls.id;
  out.subclass = (c.subclass && cls.subclasses.includes(c.subclass)) ? c.subclass
    : npcPick(rnd, Array.isArray(c.subclassPool) && c.subclassPool.length ? c.subclassPool : cls.subclasses);
  out.crewClass = cls.label + '/' + out.subclass;
  // Faixa de rank pedida fica dentro da faixa da região.
  const lo = Math.max(rankIndex(range.min), rankIndex(c.rankMin || range.min));
  const hi = Math.max(lo, Math.min(rankIndex(range.max), rankIndex(c.rankMax || range.max)));
  // Gente rara (gifted): o topo do mar, sempre com um poder próprio.
  out.rank = c.gifted ? range.max : rollRank(rnd, RANK_TIERS[hi], RANK_TIERS[lo]);
  if (tradition && (rnd() * 100 < T.affinityFromTraditionPct || c.gifted)) out.affinityId = tradition.systemId;
  else if (c.gifted) out.affinityId = npcPick(rnd, cls.affinities);
  if (rnd() * 100 < T.akumaPct) out.akumaType = npcPickWeighted(rnd, T.akumaTypeWeights);
  out.stage = npcStageForRank(out.rank, Boolean(out.affinityId || out.akumaType));
  out.techniques = npcTechniques(out);
  return out;
}

/**
 * Sorteia quem do banco aparece numa cena da região (ou null). Pesa pelo rank: lendas quase só
 * aparecem como rumor; quem já morreu (deadIds) não volta.
 * @param {Function} rnd
 * @param {{region: string, locId?: string, deadIds?: string[], excludeIds?: string[]}} ctx
 */
function pickBankResident(rnd, ctx) {
  const c = ctx || {};
  const dead = new Set((c.deadIds || []).map(x => String(x).toUpperCase()));
  const excl = new Set((c.excludeIds || []).map(x => String(x).toUpperCase()));
  const pool = npcBankResidentsOf(c.region, { locId: c.locId }).filter(e => !dead.has(e.id) && !excl.has(e.id));
  if (!pool.length) return null;
  const w = NPC_TUNING.bankPullWeightByRank;
  const weights = pool.map(e => (e.kind === 'civil' ? w.civil : (w[e.rank] || 1)));
  const total = weights.reduce((s, x) => s + x, 0);
  let x = rnd() * total;
  for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x < 0) return pool[i]; }
  return pool[pool.length - 1];
}

/**
 * Tripulação civil de um barco que cruza o mar (função pura). O mestre do barco é o primeiro.
 * @returns {{vessel: object, crewCount: number, skipper: object}}
 */
function rollCivilVessel(rnd, ctx) {
  const vessel = npcPick(rnd, CIVIL_VESSELS);
  const crewCount = vessel.crew[0] + Math.floor(rnd() * (vessel.crew[1] - vessel.crew[0] + 1));
  const skipper = rollProceduralNpc(rnd, Object.assign({}, ctx, { forceKind: 'civil', profession: vessel.profession, ageGroup: 'adulto' }));
  return { vessel, crewCount, skipper };
}

// --------
// Aparições raras fora da região (personagens-das-obras.md, seção 3)
// --------

/**
 * Regras: no máximo um evento por arco, nunca em dois arcos seguidos, de 1 a 3 cenas.
 * sceneChancePct é a chance de começar em cada cena de porto na região certa.
 */
const RARE_APPEARANCE_RULES = Object.freeze({ maxPerArc: 1, minArcGap: 2, scenes: Object.freeze([1, 3]), sceneChancePct: 8 });

/** Como cada aparição rara é notada (sign), o convite da cena (label) e o que se vê ao chegar perto (after). */
const RARE_APPEARANCE_SCENES = codexCongelar(Object.fromEntries(codexColecao('RARE_APPEARANCE_SCENES').map(a => [a._k, a._v])));

/** Eventos prontos. figures = ids do banco (ou objeto, quando é uma relíquia). */
const RARE_APPEARANCE_EVENTS = Object.freeze([
  ['RARE-01', 'A névoa que fala', ['CAN-ITACHI-UCHIHA'], 'Mar do Leste', 'Um pergaminho de selo vendido por engano num mercado de vila.'],
  ['RARE-02', 'O espadachim entediado', ['CAN-DRACULE-MIHAWK'], 'Mar do Leste', 'Um boato de espadachim forte; desiste se ninguém for.'],
  ['RARE-03', 'Visita ao neto', ['CAN-MONKEY-D-GARP'], 'Mar do Leste', 'Ir para a vila natal; parte de uma base da Marinha no caminho.'],
  ['RARE-04', 'A loja que não existia', ['CAN-KISUKE-URAHARA'], 'Mar do Leste', 'Esconder um objeto perigoso longe dos poderosos.'],
  ['RARE-05', 'A família pede um alvo', ['CAN-KILLUA-ZOLDYCK', 'CAN-SILVA-ZOLDYCK'], 'Mar do Oeste', 'Um contrato de assassinato num nobre local.'],
  ['RARE-06', 'Relíquia do rei', ['CAN-RYOMEN-SUKUNA'], 'Mar do Sul', 'Um dedo do rei das maldições; um feiticeiro da Grande Linha vem atrás dele e as maldições crescem no porto.', { relic: 'Dedo de Sukuna' }],
  ['RARE-07', 'O torneio da ilhota', ['CAN-GOKU'], 'Mar do Leste', 'Um torneio pequeno onde ouviu falar de alguém forte.'],
  ['RARE-08', 'O apóstolo à deriva', ['CAN-NOSFERATU-ZODD'], 'Mar do Norte', 'Um guerreiro de nome; deixa um rastro de navios afundados.'],
  ['RARE-09', 'Pedra vermelha', ['CAN-VAN-HOHENHEIM'], 'Mar do Sul', 'Restos de alquimia proibida numa mina.'],
  ['RARE-10', 'A ave que cura', ['CAN-MARCO'], 'Grande Linha', 'Remédio raro para a sua ilha.'],
  ['RARE-11', 'Caça ao desperto', ['CAN-DENTES-DE-SABRE'], 'Mar do Leste', 'Uma criança cujo gene acabou de despertar.'],
  ['RARE-12', 'O homem do sobretudo', ['CAN-JOHN-CONSTANTINE'], 'Mar do Leste', 'Desfazer um pacto que um pescador fez com o mar.']
].map(([id, title, figures, region, goal, extra]) => Object.freeze(Object.assign({ id, title, figures: Object.freeze(figures), region, goal }, extra || {}))));

/**
 * Pode acontecer uma aparição rara neste arco? (regra pura; o gatilho é do mundo vivo)
 * @param {Array<{arc: number}>} log aparições já ocorridas
 * @param {number} arc arco atual do jogador
 * @returns {{ok: boolean, reason: string}}
 */
function rareAppearanceAllowed(log, arc) {
  const a = Number(arc) || 1;
  const list = Array.isArray(log) ? log : [];
  const inArc = list.filter(e => Number(e.arc) === a).length;
  if (inArc >= RARE_APPEARANCE_RULES.maxPerArc) return { ok: false, reason: 'Já houve uma aparição rara neste arco.' };
  const last = list.reduce((m, e) => Math.max(m, Number(e.arc) || 0), 0);
  if (last && a - last < RARE_APPEARANCE_RULES.minArcGap) return { ok: false, reason: 'Houve uma aparição rara no arco anterior.' };
  return { ok: true, reason: '' };
}

// --------
// Bando do Chapéu de Palha (personagens-das-obras.md, seções 2.1.1 e 4)
// --------

/** Os 24 marcos do bando, em ordem. A progressão pelo relógio do mundo é do mundo vivo (Pacote V). */
const STRAW_HAT_MILESTONES = Object.freeze(codexColecao('STRAW_HAT_MILESTONES').map(m => Object.freeze(m)));

/**
 * Relação do bando com o jogador. Começa neutra; pode virar amizade, aliança ou rivalidade.
 * Inimizade só com motivo forte (o bando não é vilão).
 */
const STRAW_HAT_RELATION_RULES = Object.freeze({
  start: 'neutro',
  allowed: Object.freeze(['neutro', 'amizade', 'aliado', 'rival', 'inimigo']),
  strongMotives: Object.freeze(['atacou_o_bando', 'feriu_um_membro', 'traiu_alianca', 'entregou_ao_governo', 'matou_inocentes_na_frente_deles'])
});

/** Da pior à melhor relação: uma escolha em cena anda no máximo um degrau (inimigo só com motivo forte). */
const STRAW_HAT_LADDER = Object.freeze(['inimigo', 'rival', 'neutro', 'amizade', 'aliado']);

/**
 * O jogador no marco do bando (personagens-das-obras.md, "Como o jogador participa"). O resultado
 * do marco nunca muda; mudam a relação, o custo, a fama e quem o capitão conhece.
 * step: degraus na relação; betrayal: motivo forte; supplies: mantimentos gastos; profit: vezes o
 * lucro de confusão da região; deed: ato do bando (DEED_TYPES).
 */
const STRAW_HAT_SCENE = Object.freeze({
  noticeDays: 8, daysBefore: 2, daysAfter: 2,
  choices: Object.freeze({
    ajudar: Object.freeze({ step: 1, supplies: 6, deed: 'salvamento', news: 'ao lado deles',
      label: 'Ajudar o bando do chapéu de palha a tirar gente do meio da confusão', risco: 'Quem perde com isso também guarda o rosto do capitão', preco: 'Mantimentos e ferida',
      after: 'O garoto do chapéu ri como se já fossem amigos, e a gente dele divide a comida que sobrou.' }),
    atrapalhar: Object.freeze({ step: -1, betrayalIfAlly: 'traiu_alianca', deed: 'briga', news: 'no caminho deles',
      label: 'Atrapalhar o bando do chapéu de palha e ver do que eles são feitos', risco: 'Eles não esquecem quem ficou no caminho', preco: 'A chance de uma amizade',
      after: 'Eles passam assim mesmo, mais tarde e mais machucados, e o espadachim olha para trás uma vez.' }),
    lucrar: Object.freeze({ step: 0, stepIfAlly: -1, profit: 1, news: 'vendendo no meio da confusão',
      label: 'Vender corda, água e passagem enquanto a ilha pega fogo', risco: 'Ninguém gosta de quem faz conta na desgraça', preco: 'O respeito de quem viu',
      after: 'As moedas são muitas. A moça de cabelo laranja do outro bando conta as dela e reconhece o truque.' }),
    assistir: Object.freeze({ step: 0,
      label: 'Assistir de longe ao que o bando do chapéu de palha vai fazer', risco: 'Nenhum, além de não ter feito nada', preco: 'Tempo',
      after: 'Do telhado dá para ver tudo: um garoto pequeno demais para a encrenca que arrumou, e que não recua.' }),
    entregar: Object.freeze({ motive: 'entregou_ao_governo', profit: 2, deed: 'entregar-procurado', marine: true, news: 'apontando o caminho para a Marinha',
      label: 'Contar à Marinha onde o bando do chapéu de palha está escondido', risco: 'Um bando desses não perdoa quem entrega companheiro', preco: 'A palavra do capitão diante de todo pirata',
      after: 'O oficial paga sem apertar a mão. Eles escapam do cerco por pouco, e agora sabem quem falou.' })
  })
});

/** O degrau seguinte na escada da relação com o bando. Pura. */
function strawHatNextRelation(current, step) {
  const at = Math.max(0, STRAW_HAT_LADDER.indexOf(current));
  const next = Math.min(STRAW_HAT_LADDER.length - 1, Math.max(0, at + step));
  // Descer até inimigo pede motivo forte; sem ele, a relação para em rival.
  return STRAW_HAT_LADDER[step < 0 ? Math.max(Math.min(at, 1), next) : next];
}

/** Quanto cada ato em cena mexe com quem o viu de perto (escala -5..+5). Um ato de cada tipo por dia. */
const NPC_RELATION_ACTS = Object.freeze({
  favor: Object.freeze({ delta: 1, text: 'O capitão fez um favor.' }),
  promessa: Object.freeze({ delta: 1, text: 'O capitão deu a palavra.' }),
  divida: Object.freeze({ delta: -1, text: 'O capitão ficou devendo.' }),
  traicao: Object.freeze({ delta: -3, text: 'O capitão traiu a confiança.' }),
  golpe: Object.freeze({ delta: -2, text: 'O capitão partiu para a briga.' }),
  derrota: Object.freeze({ delta: -1, text: 'Perdeu a luta para o capitão.' })
});

/**
 * Materiais raros da receita da Manopla: cada um só existe na sua ilha de marco. everyDays é o
 * intervalo até a mesma ilha ceder outro.
 */
const CRAFT_MATERIALS = Object.freeze({
  everyDays: 7,
  items: Object.freeze({
    'ITEM-007': Object.freeze({ name: 'Lingote de liga da cratera', locId: 'LOC-004', label: 'Descer com os mineiros atrás da liga que não enferruja', risco: 'O túnel é velho, e o ar lá embaixo é pouco', after: 'Lá no fundo, a pedra canta diferente quando a picareta acerta. O bando sobe com um lingote pequeno e pesado demais para o tamanho.' }),
    'ITEM-008': Object.freeze({ name: 'Cristal de âmbar celeste', locId: 'LOC-009', label: 'Colher um cristal na beira das nuvens', risco: 'Um passo errado, e a queda é longa', after: 'O cristal sai da nuvem morno como pão. Os cabelos de quem segura ficam de pé, e ninguém acha graça por muito tempo.' }),
    'RESINA-LOC-003': Object.freeze({ name: 'Resina da névoa', locId: 'LOC-003', label: 'Sangrar as árvores da névoa antes de o sol abrir', risco: 'A névoa muda o caminho de volta', after: 'A resina escorre devagar, preta e cheirosa. Quando a névoa abre, o balde está cheio e a trilha está em outro lugar.' })
  })
});

/** Explorar o interior: chance (%) de achar uma peça e intervalo entre achados na mesma ilha. */
const SCOUT_RULES = Object.freeze({ findPct: 35, findEveryDays: 7 });

/** Balcão clandestino: quantos lotes cabem, de quantos em quantos dias muda e a faixa de rank. */
const BLACK_MARKET_RULES = Object.freeze({ maxLots: 5, everyDays: 3, minRank: 'C', maxRank: 'A' });

/**
 * Palavra dada: quem gosta do capitão pede uma coisa de outra ilha. Cumprir é voltar antes do prazo,
 * tendo passado por outro porto; passar do prazo (e da folga) quebra a promessa.
 */
/**
 * Dinheiro de gente perigosa e favor cobrado (ADR 0021). loan: valor do empréstimo; dailyPct: juros por dia;
 * capMult: a dívida para de crescer neste tanto do que foi pego; dueDays: prazo antes de alguém vir cobrar;
 * collectEvery: dias entre uma cobrança e a seguinte; lenderRanks: força de quem empresta; collectorRanks: força de quem
 * vem, por vez (depois da última, vem quem emprestou).
 * grudge: palavra quebrada vira inimigo, e waitDays depois ele vem ou manda alguém (ranks).
 */
const DEBT_RULES = freezeDeep({
  loan: 20000, dailyPct: 5, capMult: 4, dueDays: 10, maxOpen: 2, collectEvery: 3,
  lenderRanks: ['C', 'B'], collectorRanks: [['D', 'C'], ['C', 'B']],
  enemyScore: -4,
  grudge: { waitDays: 4, ranks: ['D', 'C'] }
});

/** Quanto se deve amanhã (função pura): os juros param em capMult vezes o que foi pego. */
function debtAfterDay(debt) {
  const amount = Math.max(0, Number(debt && debt.amount) || 0);
  const cap = (Number(debt && debt.principal) || amount) * DEBT_RULES.capMult;
  return Math.max(amount, Math.min(cap, Math.round(amount * (1 + DEBT_RULES.dailyPct / 100))));
}

/**
 * Saque de navio mercante no mar (ADR 0021): o capitão só saqueia se quiser. sightPct: chance por dia de cruzar com um;
 * guard: força de quem defende a carga, por mar; berries e supplies: o que o porão rende, antes do preço do mar;
 * homeLoss: o que a ilha dona da carga passa a pensar do bando; alarmDays: dias em que a Marinha procura de perto.
 */
const RAID_RULES = freezeDeep({
  sightPct: 35,
  guard: { calmo: ['D', 'C'], 'Grande Linha': ['C', 'B'], 'Novo Mundo': ['B', 'A'] },
  berries: { E: 3000, D: 5000, C: 8000, B: 14000, A: 24000, S: 40000 }, supplies: 12,
  homeLoss: 18, marineHeat: 2, alarmDays: 5, alarmPct: 40,
  names: ['Boa Colheita', 'Santa Paciência', 'Três Irmãs', 'Dona Farinha', 'Sol de Segunda', 'Promessa Paga', 'Galinha Gorda', 'Moeda Limpa']
});

/**
 * Prisão do capitão (ADR 0021). planDays: dias estudando a cela até a fuga ficar possível, por quem prendeu; crewDays:
 * dias até o bando vir buscar, com crewMin de pé; fine: preço do carcereiro (minBerries ajustado ao mar ou posterPct do
 * cartaz, o maior); sentenceDays: sem cartaz, a porta abre sozinha nesse prazo.
 */
const JAIL_RULES = freezeDeep({
  planDays: { marinha: 3, cacador: 2 }, crewDays: 4, crewMin: 2,
  fine: { minBerries: 4000, posterPct: 15 }, sentenceDays: 6
});

/**
 * Morte de tripulante (ADR 0021), só com a opção ligada na criação. rounds: rodadas entre o aviso e a morte;
 * mournDays: luto; morale e loyalty: o que o bando perde; funeral: o que o enterro devolve; unburied: o que se perde
 * por dia, depois de graceDays, com o corpo sem enterro.
 */
const CREW_DEATH_RULES = freezeDeep({
  rounds: 3, mournDays: 12, morale: 25, loyalty: 8,
  funeral: { morale: 12, loyalty: 10 }, unburied: { graceDays: 3, loyalty: 3, floor: 20 }
});

const PROMISE_RULES = Object.freeze({
  minRelation: 1, dueDays: 14, graceDays: 3, maxOpen: 3, supplies: 4, brokenIsland: -8,
  /** Quem ajuda cobra: o amigo socorre um bando sem nada (needBerries, needSupplies) e quer mais de volta (back) no prazo. */
  help: Object.freeze({ minRelation: 2, needBerries: 1500, needSupplies: 20, berries: 4000, supplies: 15, back: 7000, dueDays: 20, remindDays: 5,
    title: 'devolver a ajuda de {quem}, em {ilha}', kept: '{quem} conta as moedas na frente de todo mundo, guarda e só então sorri.' }),
  errands: Object.freeze([
    Object.freeze({ id: 'remedio', ask: 'trazer remédio de outra ilha', title: 'levar remédio para {quem}, em {ilha}', kept: '{quem} aperta o vidrinho com as duas mãos e demora a achar o que dizer.' }),
    Object.freeze({ id: 'carta', ask: 'levar uma carta e voltar com a resposta', title: 'voltar com a resposta da carta de {quem}, em {ilha}', kept: '{quem} lê a resposta de costas para todo mundo. Quando se vira, está sorrindo.' }),
    Object.freeze({ id: 'semente', ask: 'trazer sementes que peguem em terra salgada', title: 'trazer sementes para {quem}, em {ilha}', kept: '{quem} já tinha revirado a terra. Só faltava alguém voltar.' }),
    Object.freeze({ id: 'ferramenta', ask: 'procurar uma ferramenta boa em outro porto', title: 'trazer uma ferramenta para {quem}, em {ilha}', kept: '{quem} testa o peso na mão, acena uma vez e guarda no lugar de honra da parede.' })
  ])
});

/** Um amigo civil que treina com o bando: relação mínima, sessões até virar combatente. */
const MENTOR_RULES = Object.freeze({ minRelation: 3, sessions: 3 });

/**
 * Convite dos Corsários do Governo (faccoes-e-bandos.md, 3.4): só depois do arco 5, com assento vago,
 * feitos, fama e poder. O pacto suspende os cartazes e cobra: de tempos em tempos o Governo manda
 * caçar um bando da região. Ordem ignorada, aviso descoberto ou rompimento acaba com o pacto de vez.
 */
const WARLORD_RULES = Object.freeze({
  minBounty: 100000000, minFeats: 3, minStage: 3, offerDays: 20, retryDays: 45,
  loyaltyCost: 15, breakPosterSteps: 2, order: Object.freeze({ everyDays: 15, dueDays: 20, profit: 2, failSupplies: 8 }),
  sign: 'Um funcionário de terno claro espera no cais com uma carta de selo azul. O Governo Mundial oferece um assento entre os seus Corsários, e a rua inteira finge que não viu.',
  orderSign: 'O homem de terno claro está de volta, com um nome num papel dobrado: ',
  choices: Object.freeze({
    aceitar: Object.freeze({ label: 'Assinar o pacto e virar Corsário do Governo', rumo: 'Governo Mundial', risco: 'As letras miúdas da carta', preco: 'O respeito de quem confiava no bando', outcome: 'pega a pena e lê a carta até a última linha.',
      after: 'A tinta seca. Os cartazes somem dos muros, e com eles alguns acenos no cais.' }),
    recusar: Object.freeze({ label: 'Devolver a carta do Governo sem assinar', rumo: 'Governo Mundial', risco: 'O Governo não gosta de ouvir não', preco: 'Um mar sem perseguição', outcome: 'dobra a carta e a devolve.',
      after: 'O homem guarda a carta, limpa os óculos e vai embora sem pressa. Na taverna, alguém paga uma rodada.' }),
    cumprir: Object.freeze({ label: 'Cumprir a ordem do Governo e caçar o bando do papel', rumo: 'Pacto', risco: 'Eles sabem que alguém vem', preco: 'Fazer o serviço sujo dos outros', outcome: 'manda içar a âncora antes do sol.',
      after: 'A luta é curta e feia. O homem de terno conta os presos e risca o nome do papel.', fail: 'Eles estavam esperando. O bando volta com a vela rasgada e o papel ainda no bolso.' }),
    avisar: Object.freeze({ label: 'Avisar o bando do papel e dizer ao Governo que sumiram', rumo: 'Pacto', risco: 'Mentira para o Governo tem prazo', preco: 'Dormir com um olho aberto', outcome: 'manda um recado por quem não faz pergunta.',
      after: 'De madrugada um navio sai sem lanterna. De manhã o capitão conta a sua história, e o homem de terno anota tudo devagar.' }),
    romper: Object.freeze({ label: 'Rasgar o pacto na frente do homem de terno', rumo: 'Pacto', risco: 'A caçada volta maior', preco: 'O assento', outcome: 'rasga o papel em quatro.',
      after: 'Os pedaços caem na água. O homem de terno olha para eles, depois para o capitão, e vai atrás de um caramujo de comunicação.' })
  })
});

/**
 * Luta por assento: cada dono de assento vive numa ilha do mar dele, sempre a mesma na campanha. Quem o encontra lá
 * pode desafiar; ninguém ganha assento de outro jeito além do convite do Governo.
 */
const SEAT_CHALLENGE = Object.freeze({
  women: Object.freeze(['Isadora Macedo', 'Hortênsia Viana']),
  yonkou: Object.freeze({ title: 'Imperador do Mar', risco: 'Quem perde para um Imperador pode acordar numa cela, sem navio ou sem nada' }),
  shichibukai: Object.freeze({ title: 'Corsário do Governo', risco: 'O Governo não perdoa quem derruba um cão dele' })
});

/** Duelo com o capitão rival: só entre os dois, e só com o corpo em dia. */
const DUEL_RULES = Object.freeze({ minHpPct: 60, openDays: 1 });

/** De quantos em quantos dias dois bandos do mesmo mar se enfrentam (o dia certo sai da semente). */
const CREW_CLASH_EVERY_DAYS = 7;

/**
 * Ato que ninguém viu só vira culpa com prova: chance (%) de sobrar uma no mar aberto, chance diária de alguém
 * achá-la e por quantos dias ela ainda serve. Sem prova, o ato fica guardado para sempre.
 */
const DEED_DISCOVERY = Object.freeze({
  dailyPct: 4, maxDays: 30, seaProofPct: 50,
  seaProofs: Object.freeze([
    'Um pescador achou o corpo na rede, com um pedaço da vela do bando enrolado no braço.',
    'O bote chegou vazio à praia, com a marca da lâmina do capitão no banco.',
    'Uma garrafa boiando trazia um bilhete de quem morreu, com o nome do navio.'
  ]),
  /** Quem foi avisado sabe quem avisou, e gente salva conta história. */
  warnedProof: 'Um dos avisados bebeu demais e contou quem mandou o recado.'
});

/** Membros do bando no banco, na ordem de entrada. */
function strawHatMembers() {
  return NPC_BANK.filter(e => e.strawHat).slice().sort((a, b) => a.strawHat.joinsAt - b.strawHat.joinsAt || a.name.localeCompare(b.name));
}

/**
 * Pode a relação com o bando ir para este valor? Inimigo pede um motivo forte.
 * @returns {{ok: boolean, reason: string}}
 */
function strawHatRelationAllowed(next, motive) {
  const R = STRAW_HAT_RELATION_RULES;
  if (!R.allowed.includes(next)) return { ok: false, reason: 'Relação desconhecida: ' + next };
  if (next === 'inimigo' && !R.strongMotives.includes(motive)) {
    return { ok: false, reason: 'O bando do Chapéu de Palha não vira inimigo sem motivo forte.' };
  }
  return { ok: true, reason: '' };
}

/**
 * Confere o banco de NPCs: ids e nomes únicos, classe, afinidade, estágio, rank e região válidos;
 * rank acima da faixa da região só com exceção nomeada; 10 do bando, 24 marcos e eventos raros
 * que apontam para figuras existentes.
 * @returns {{ok: boolean, total: number, canon: number, originals: number, issues: string[]}}
 */
function npcBankIntegrity() {
  const issues = [];
  const ids = new Set();
  const names = new Set();
  const systems = new Set(POWER_SYSTEMS_12.map(s => s.id));
  NPC_BANK.forEach(e => {
    if (ids.has(e.id)) issues.push('id repetido: ' + e.id);
    ids.add(e.id);
    const nk = e.name.toLowerCase();
    if (names.has(nk)) issues.push('nome repetido: ' + e.name);
    names.add(nk);
    if (!REGION_DIFFICULTY.regions[e.regionBase]) issues.push(e.id + ': região inválida ' + e.regionBase);
    if (e.kind === 'civil') {
      // Pessoa comum pode ter um dom miúdo (afinidade, estágio 1 e rank), sempre com o texto do dom.
      if (e.akumaType || e.classId) issues.push(e.id + ': civil com classe ou fruta');
      if (Boolean(e.affinityId) !== Boolean(e.gift) || (e.affinityId ? (e.stage !== 1 || rankIndex(e.rank) < 0 || !systems.has(e.affinityId)) : (e.rank || e.stage))) issues.push(e.id + ': civil com poder incompleto');
      if (!e.profession) issues.push(e.id + ': civil sem profissão');
      return;
    }
    if (rankIndex(e.rank) < 0) issues.push(e.id + ': rank inválido ' + e.rank);
    if (e.kind === 'combatente' && !e.classId) issues.push(e.id + ': classe desconhecida');
    if (e.classId) {
      const cls = CREW_CLASSES.find(k => k.id === e.classId);
      if (!cls) issues.push(e.id + ': classe inexistente ' + e.classId);
      else if (!cls.subclasses.includes(e.subclass)) issues.push(e.id + ': subclasse ' + e.subclass + ' fora da lista de ' + cls.label);
    }
    if (e.affinityId && !systems.has(e.affinityId)) issues.push(e.id + ': afinidade inválida ' + e.affinityId);
    if (e.akumaType && !AKUMA_POWER_SYSTEM.techniquesByType[e.akumaType]) issues.push(e.id + ': tipo de fruta inválido');
    const powered = Boolean(e.affinityId || e.akumaType);
    if (powered && (e.stage < 1 || e.stage > 5)) issues.push(e.id + ': estágio fora de 1–5');
    if (!powered && e.stage !== 0) issues.push(e.id + ': estágio sem afinidade');
    const r = REGION_DIFFICULTY.regions[e.regionBase];
    if (r && rankIndex(e.rank) > rankIndex(r.max) && !NPC_TUNING.bandExceptions[e.bandException]) {
      issues.push(e.id + ': rank ' + e.rank + ' acima da faixa de ' + e.regionBase + ' sem exceção');
    }
  });
  const crew = strawHatMembers();
  if (crew.length !== 10) issues.push('bando do Chapéu de Palha com ' + crew.length + ' membros (esperado 10)');
  if (STRAW_HAT_MILESTONES.length !== 24) issues.push('marcos do bando: ' + STRAW_HAT_MILESTONES.length);
  RARE_APPEARANCE_EVENTS.forEach(ev => ev.figures.forEach(f => { if (!ids.has(f)) issues.push(ev.id + ': figura inexistente ' + f); }));
  NPC_TUNING.startingRumors.forEach(id => { if (!ids.has(id)) issues.push('rumor inicial inexistente: ' + id); });
  return {
    ok: issues.length === 0,
    total: NPC_BANK.length,
    canon: NPC_BANK.filter(e => e.origin === 'Canônico').length,
    originals: NPC_BANK.filter(e => e.origin === 'Original').length,
    issues
  };
}

/**
 * Escala numérica de relação com um NPC (-5..+5). O número é a verdade guardada; o rótulo
 * em texto (inimigo, rival, neutro, amizade, aliado) é sempre derivado dele.
 */
const NPC_RELATION_SCALE = Object.freeze({
  min: -5, max: 5,
  bands: Object.freeze([
    Object.freeze({ upTo: -4, label: 'inimigo' }),
    Object.freeze({ upTo: -2, label: 'rival' }),
    Object.freeze({ upTo: 1, label: 'neutro' }),
    Object.freeze({ upTo: 3, label: 'amizade' }),
    Object.freeze({ upTo: 5, label: 'aliado' })
  ]),
  /** Valor inicial ao migrar um save que só tinha o rótulo. */
  scoreByLabel: Object.freeze({ inimigo: -4, rival: -2, neutro: 0, amizade: 2, aliado: 4, ativo: 0 })
});

/**
 * Rótulo da relação para uma pontuação.
 * @param {number} score pontuação (-5..+5; valores fora são presos à faixa)
 * @returns {string} inimigo | rival | neutro | amizade | aliado
 */
function npcRelationLabel(score) {
  const v = clampNpcRelation(score);
  const band = NPC_RELATION_SCALE.bands.find(b => v <= b.upTo);
  return band ? band.label : 'neutro';
}

/**
 * Prende uma pontuação de relação à escala e arredonda para inteiro.
 * @param {number} score pontuação
 * @returns {number} inteiro entre NPC_RELATION_SCALE.min e .max
 */
function clampNpcRelation(score) {
  const n = Math.round(Number(score) || 0);
  return Math.max(NPC_RELATION_SCALE.min, Math.min(NPC_RELATION_SCALE.max, n));
}

/**
 * Pontuação de partida para um rótulo antigo (saves sem relationScore).
 * @param {string} label rótulo guardado
 * @returns {number}
 */
function npcRelationScoreFor(label) {
  const v = NPC_RELATION_SCALE.scoreByLabel[String(label || 'neutro')];
  return typeof v === 'number' ? v : 0;
}

/**
 * Registro de NPC conhecido (state.npcs) a partir de uma entrada do banco ou de um perfil gerado.
 * Não grava nada: o UVP_NPC_ENGINE decide quando o registro entra no save.
 * @param {object} src entrada do NPC_BANK ou resultado de rollProceduralNpc
 * @param {{id?: string, status?: string, day?: number, island?: string, islandCode?: string, sea?: string, subPlaceId?: string, subPlaceName?: string, memoryNote?: string}} at
 */
function npcRecordFrom(src, at) {
  const a = at || {};
  const fromBank = Boolean(src && src.id && NPC_BANK_BY_ID[src.id]);
  const id = fromBank ? src.id : String(a.id || '');
  const day = Number(a.day) || 1;
  const role = fromBank ? src.role
    : (src.kind === 'civil' ? capitalizeFirst(src.professionLabel || 'morador') : src.crewClass);
  const rec = {
    id,
    bankId: fromBank ? src.id : null,
    name: src.name,
    origin: fromBank ? src.origin : 'Procedural',
    kind: src.kind,
    combatant: src.kind !== 'civil',
    gender: src.gender || 'x',
    age: src.age || null,
    ageGroup: src.ageGroup || null,
    profession: src.kind === 'civil' ? (src.professionLabel || src.profession || '') : '',
    culture: src.culture || '',
    classId: src.classId || null,
    subclass: src.subclass || '',
    crewClass: src.crewClass || '',
    affinityId: src.affinityId || null,
    akumaType: src.akumaType || null,
    stage: Number(src.stage) || 0,
    // O rank de quem tem só um dom miúdo é do dom (fica no banco), não de luta.
    rank: src.kind === 'civil' ? null : src.rank || null,
    tier: src.kind === 'civil' ? '—' : src.rank || '—',
    body: src.body || null,
    role,
    regionBase: src.regionBase || src.region || '',
    island: a.island || '',
    islandCode: a.islandCode || '',
    sea: a.sea || src.regionBase || src.region || '',
    subPlaceId: a.subPlaceId || '',
    subPlaceName: a.subPlaceName || '',
    status: a.status || 'conhecido',
    relationScore: 0,
    relation: npcRelationLabel(0),
    alive: true,
    firstSeenDay: a.status === 'rumor' ? null : day,
    lastSeenDay: day,
    timesMet: a.status === 'rumor' ? 0 : 1,
    // Boato já nasce com a própria linha; quem é encontrado recebe "Primeiro encontro" do motor.
    historyLog: a.status === 'rumor' ? [{ day, text: 'Primeiro boato ouvido nos portos.' }] : [],
    memoryNote: a.memoryNote || (a.status === 'rumor' ? 'Só conhecido de boato.' : 'Encontrado no dia ' + day + (a.island ? ' em ' + a.island : '') + '.'),
    summary: fromBank ? src.role : '',
    voiceActor: npcVoiceFor(id || src.name, src.gender),
    procedural: !fromBank
  };
  if (fromBank && src.strawHat) rec.strawHat = true;
  if (fromBank && src.bandException) rec.bandException = src.bandException;
  return rec;
}

function capitalizeFirst(s) {
  const t = String(s || '');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/**
 * Migra saves antigos para o banco: figuras fig-* viram as entradas do banco (sem duplicar),
 * NPCs procedurais guardados à parte (proceduralWorld.localNpcs) entram em state.npcs e, num
 * jogo novo, os rumores iniciais do mundo são semeados. Idempotente.
 * @param {object} st estado do jogo
 * @returns {{linked: number, moved: number, seeded: number, merged: number}}
 */
function migrateNpcsToBank(st) {
  const out = { linked: 0, moved: 0, seeded: 0, merged: 0 };
  if (!st || typeof st !== 'object') return out;
  if (!Array.isArray(st.npcs)) st.npcs = [];
  const byId = new Map();
  const statusRank = { rumor: 0, conhecido: 1, ativo: 1 };
  const kept = [];
  st.npcs.forEach(n => {
    if (!n || typeof n !== 'object') return;
    const bank = n.bankId ? npcBankById(n.bankId) : (npcBankById(n.id) || (/^fig-/i.test(String(n.id || '')) ? npcBankByName(n.name) : null));
    if (bank) {
      if (n.id !== bank.id || n.bankId !== bank.id) out.linked++;
      const base = npcRecordFrom(bank, { status: n.status === 'rumor' ? 'rumor' : 'conhecido', day: n.lastSeenDay || 1 });
      const merged = Object.assign(base, n, {
        id: bank.id, bankId: bank.id, name: bank.name, origin: bank.origin, kind: bank.kind, combatant: bank.combatant,
        classId: bank.classId, subclass: bank.subclass, crewClass: bank.crewClass, affinityId: bank.affinityId,
        akumaType: bank.akumaType, stage: n.promoted ? n.stage : bank.stage, rank: n.promoted ? n.rank : bank.rank,
        tier: (n.promoted ? n.rank : bank.rank) || '—', regionBase: bank.regionBase, culture: bank.culture, procedural: false
      });
      if (!merged.island || merged.island === 'Geral') merged.island = '';
      const prev = byId.get(bank.id);
      if (prev) {
        out.merged++;
        if ((statusRank[merged.status] || 0) > (statusRank[prev.status] || 0)) Object.assign(prev, merged);
        return;
      }
      byId.set(bank.id, merged);
      kept.push(merged);
      return;
    }
    if (n.id && byId.has(n.id)) { out.merged++; return; }
    if (n.id) byId.set(n.id, n);
    kept.push(n);
  });
  const pw = st.proceduralWorld;
  if (pw && Array.isArray(pw.localNpcs)) {
    pw.localNpcs.forEach(p => {
      if (!p || !p.id || byId.has(p.id)) return;
      const rec = Object.assign({
        origin: 'Procedural', kind: 'civil', combatant: false, profession: String(p.role || '').toLowerCase(),
        classId: null, subclass: '', crewClass: '', affinityId: null, akumaType: null, stage: 0, rank: null, tier: '—',
        status: 'conhecido', relationScore: 0, relation: 'neutro', firstSeenDay: p.generatedDay || 1, lastSeenDay: p.generatedDay || 1,
        timesMet: 1, memoryNote: 'Morador encontrado em ' + (p.island || 'uma ilha') + '.', procedural: true, regionBase: p.sea || ''
      }, p);
      byId.set(rec.id, rec);
      kept.push(rec);
      out.moved++;
    });
    delete pw.localNpcs;
  }
  if (!st.npcBankSeeded) {
    NPC_TUNING.startingRumors.forEach(id => {
      if (byId.has(id)) return;
      const rec = npcRecordFrom(npcBankById(id), { status: 'rumor', day: 1 });
      byId.set(id, rec);
      kept.push(rec);
      out.seeded++;
    });
    st.npcBankSeeded = true;
  }
  kept.forEach(n => {
    // Saves antigos tinham contatos chamados "Aliado #n": ganham nome de gente (fixo pelo id).
    if (/^Aliado #\d+$/.test(String(n.name || ''))) {
      const p = rollProceduralNpc(npcRng('renomear|' + (n.id || n.name)), { place: n.sea || 'Mar do Leste', forceKind: 'civil', ageGroup: 'adulto' });
      n.memoryNote = String(n.memoryNote || '').split(n.name).join(p.name);
      n.name = p.name;
      if (!n.profession) n.profession = p.professionLabel;
    }
    if (typeof n.relationScore !== 'number' || !isFinite(n.relationScore)) n.relationScore = npcRelationScoreFor(n.relation);
    n.relationScore = clampNpcRelation(n.relationScore);
    n.relation = npcRelationLabel(n.relationScore);
  });
  st.npcs = kept;
  return out;
}

/** Subclasses da antiga classe Atirador e para onde foram (revisão da lore, seção 5). */
const RETIRED_CREW_CLASS_MAP = Object.freeze({
  atirador: Object.freeze({
    'Franco-atirador': ['combatente', 'Atirador'], 'Arqueiro': ['combatente', 'Arqueiro'], 'Arcano': ['combatente', 'Arcano'],
    'Artilheiro': ['artilheiro', 'Canhoneiro'], 'Sabotador': ['artilheiro', 'Sabotador'], '': ['combatente', 'Atirador']
  })
});

/**
 * Leva classes guardadas em saves antigos para as classes atuais: a classe Atirador virou
 * subclasse de Combatente (Atirador, Arqueiro, Arcano) e Artilheiro (canhões e sabotagem).
 * @param {object} st estado do jogo
 * @returns {number} quantos registros mudaram
 */
function migrateRetiredCrewClasses(st) {
  if (!st || typeof st !== 'object') return 0;
  let n = 0;
  const fix = (m) => {
    if (!m || typeof m !== 'object') return;
    // Saves guardam a classe em classId/subclass ou só no texto "Classe/Subclasse" (crewClass).
    const parts = String(m.crewClass || '').split('/');
    const fromText = !m.classId && /^atirador$/i.test(String(parts[0] || '').trim());
    const map = RETIRED_CREW_CLASS_MAP[fromText ? 'atirador' : m.classId];
    if (!map) return;
    const sub = fromText ? String(parts[1] || '').trim() : String(m.subclass || '');
    const to = map[sub] || map[''];
    m.classId = to[0];
    m.subclass = to[1];
    const cls = CREW_CLASSES.find(k => k.id === to[0]);
    if (m.crewClass !== undefined || fromText) m.crewClass = cls.label + '/' + to[1];
    n++;
  };
  [st.crew, st.recruitCandidates, st.proceduralWorld && st.proceduralWorld.crewCandidates].forEach(list => { if (Array.isArray(list)) list.forEach(fix); });
  return n;
}

// ========
// ARCO 1 COM RESULTADO FIXO (Pacote A1)
// O caminho, as pessoas e as escolhas variam; os marcos abaixo sempre acontecem.
// Fonte: adendo A1 da auditoria; faccoes-e-bandos.md, seções 11.2 e 11.3.
// O diretor (UVP_ARC1, módulo 11) só confere estes marcos no estado e oferece a cena;
// quem muda o estado são os motores de sempre (tripulação, combate, ficha de poder, itens).
// ========

/**
 * Gente para o bando: aparece devagar e por um motivo. restDays separa uma pessoa que se oferece da próxima; procurar dá certo
 * às vezes e nunca falha mais de maxMisses vezes seguidas; quem não foi chamado segue a vida depois de stayDays.
 * No arco 1, o primeiro companheiro espera firstDays desde o começo, e o navegador espera arcDays depois dele.
 * lost: a função de quem morreu ou saiu volta a aparecer depois de waitDays, e com certeza a partir de sureDays.
 */
const CREW_MEET = freezeDeep({
  restDays: 12, firstDays: 3, arcDays: 6, stayDays: 20, minaPct: 8,
  /** small: bando com menos de tantas pessoas (sem o capitão) acha gente mais fácil, porque ainda falta quase tudo. */
  seek: { pct: 35, lostPct: 25, days: 2, maxMisses: 4, small: { under: 3, pct: 20, maxMisses: 2 } },
  lost: { waitDays: 5, sureDays: 25, pct: 65 },
  need: { medico: 5, navegador: 5, cozinheiro: 4, carpinteiro: 4 }, needBase: 3,
  rare: { pct: 12, pity: 6, growth: 1.5 }
});

/** Dados do arco 1: marcos, ritmo, antagonista, rival, horas por ação e maré. */
const ARC1_RULES = Object.freeze({
  milestones: Object.freeze([
    Object.freeze({ id: 'rival', label: 'Cruzar com a tripulação rival' }),
    Object.freeze({ id: 'bracoDireito', label: 'Primeiro companheiro, o braço direito' }),
    Object.freeze({ id: 'navegador', label: 'Um(a) Navegador(a) a bordo' }),
    Object.freeze({ id: 'antagonista', label: 'O fim de quem mandava no cais' }),
    Object.freeze({ id: 'tesouro', label: 'O tesouro que ele guardava' }),
    Object.freeze({ id: 'gancho', label: 'Deixar o mar inicial' })
  ]),
  /** Sem prazo de cenas: o mundo anda pelo calendário, e cada um aparece por um motivo dele. */
  pacing: Object.freeze({
    rivalWithinDays: 3,         // a rival já vinha para cá: chega entre o primeiro dia e este, pela semente
    pursueDays: 2,              // o bando mexeu com o antagonista e foi embora: ele chega atrás depois disto
    ignoreDays: 10              // ninguém mexeu com ele: a rival resolve e fica com o cofre
  }),
  antagonist: Object.freeze({
    // Abaixo dos capitães de bando jovem (rank C): o Mar do Leste é calmo e o primeiro chefe
    // cai em poucas cenas de briga, com respiro entre elas (COMBAT_RECOVERY_TUNING).
    rankMin: 'D',
    rankMax: 'D',
    relationScore: -4,
    role: 'Antagonista local',
    /** Jeitos de tirá-lo do cais além da luta: unir o porto em passos ou pagar para ele ir embora. */
    ways: Object.freeze({
      povo: Object.freeze({ steps: 3, prose: Object.freeze([
        'Dois pescadores escutam até o fim. Um deles diz que conhece mais quem está cansado.',
        'À noite, a oficina das redes enche de gente que finge estar consertando rede.',
        'De manhã o cais inteiro está de pé, calado, com remo na mão. Ele olha para um lado, olha para o outro e desce para o bote.'
      ]) }),
      acordo: Object.freeze({ price: 6000, prose: 'Ele conta o dinheiro duas vezes, joga a chave do cofre na mesa e vai embora assobiando. O porto viu quem pagou.' })
    }),
    /** Como o fim dele aparece no cartão do arco. */
    howLabels: Object.freeze({ abatido: 'morto em combate', derrotado: 'vencido em combate', povo: 'expulso pelo porto', acordo: 'pago para ir embora', rival: 'posto para correr pela rival', outro: 'morto por outra mão' }),
    villainies: Object.freeze([
      Object.freeze({ id: 'pedagio', text: 'cobra pedágio dos pescadores no cais e afunda o bote de quem não paga' }),
      Object.freeze({ id: 'armazem', text: 'tomou o armazém do porto e decide quem come quando o peixe some' }),
      Object.freeze({ id: 'falsa-guarda', text: 'veste farda de guarda costeira sem ser guarda e prende quem quiser' }),
      Object.freeze({ id: 'contrabando', text: 'usa os barcos de pesca para passar pólvora e ameaça as famílias de quem recusa' }),
      Object.freeze({ id: 'agiota', text: 'empresta a juros de afogar e cobra com os punhos na frente de todo mundo' }),
      Object.freeze({ id: 'farol', text: 'apaga o farol nas noites de bruma para os navios baterem nos recifes e saqueia o que sobra' })
    ])
  }),
  /** Bandos jovens que começam em cada Blue (faccoes-e-bandos.md, 11.2). */
  rivalByBlue: Object.freeze({
    'Mar do Leste': Object.freeze(['sn-01', 'sn-05', 'sn-10']),
    'Mar do Oeste': Object.freeze(['sn-02', 'sn-06']),
    'Mar do Norte': Object.freeze(['sn-03', 'sn-08']),
    'Mar do Sul': Object.freeze(['sn-04', 'sn-07'])
  }),
  /** Trilha de relação com a rival (11.3): nota -5..+5; o estado só muda com um ato. */
  rivalRelation: Object.freeze({ min: -5, max: 5, allyAt: 3, enemyAt: -3 }),
  /**
   * Atos que mexem na relação. trust = ato de confiança (pode virar aliada); betrayal = traição ou
   * humilhação (pode virar inimiga); big = ato grande (tira de inimiga declarada de volta a rival).
   * Recusar um pedido não é ato: não mexe na nota.
   */
  rivalActs: Object.freeze({
    honrarDuelo: Object.freeze({ delta: 2, trust: true, label: 'honrou um duelo' }),
    cumprirPacto: Object.freeze({ delta: 2, trust: true, label: 'cumpriu um pacto' }),
    dividirSaque: Object.freeze({ delta: 1, trust: true, label: 'dividiu o saque' }),
    salvarCapitao: Object.freeze({ delta: 3, trust: true, big: true, label: 'salvou a vida do capitão rival' }),
    devolver: Object.freeze({ delta: 2, big: true, label: 'devolveu o que foi tirado' }),
    disputarLimpo: Object.freeze({ delta: 1, label: 'disputou o mesmo alvo sem trapaça' }),
    fugirDuelo: Object.freeze({ delta: -1, label: 'largou um duelo no meio' }),
    provocar: Object.freeze({ delta: -1, label: 'provocou o bando rival' }),
    humilhar: Object.freeze({ delta: -2, betrayal: true, label: 'humilhou o bando rival em público' }),
    trair: Object.freeze({ delta: -3, betrayal: true, label: 'traiu a palavra dada' }),
    atacarPelasCostas: Object.freeze({ delta: -3, betrayal: true, label: 'atacou pelas costas' })
  }),
  /** Horas que cada tipo de ação gasta no relógio (o dia vira à meia-noite pelo relógio único). */
  hoursByAction: Object.freeze({
    default: 3, combat: 1, combat_retreat: 1, combat_stall: 1, combat_talk: 1, combat_try: 1, combat_guard: 1, combat_watch: 1, combat_goal: 1, combat_item: 1, recruit: 1, social: 2, clue: 3, seek_companion: 3,
    rest_respiro: 8, tavern_round: 3, voyage_day: 24, arc_rival: 2, arc_antagonist: 4, arc_treasure: 2, arc_depart: 1, faction_step: 2,
    arc_voyage: 1, arc_contract: 2, arc_member_deed: 4, arc_prep: 3, arc_climax: 2, arc_hold: 1, arc_hide: 24, arc_escape: 1, arc_rescue: 4, arc_truth: 3,
    crew_act: 3, port_act: 3, train_power: 4, master_lesson: 4, second_path: 4, seal_pact: 1, heal_power: 1, collect_material: 3, scout_place: 4,
    mentor_civil: 4, rare_meet: 1, straw_hat: 4, warlord_pact: 3, give_word: 1, raid_merchant: 2, jail_act: 24, crew_funeral: 4, talk: 0.5, island_trouble: 4, combat_save: 1, seat_challenge: 1, rival_duel: 1, culture_act: 4, culture_event: 2
  }),
  /** Maré: duas cheias por dia, cada uma 25 minutos mais tarde que a do ciclo anterior. */
  tide: Object.freeze({ firstHighMinute: 6 * 60, periodMinutes: 745, fullWindowMinutes: 90 }),
  hook: Object.freeze({
    destination: 'Montanha Reversa',
    objective: 'Juntar gente, firmar o navio e fazer nome nestes mares antes de tentar a Montanha Reversa.',
    rumor: 'Dizem que quem chega à Montanha Reversa com o mar a favor sobe a corrente até a Grande Linha.'
  })
});

/**
 * Estado da maré num instante (função pura).
 * @param {number} day dia do mundo (1+)
 * @param {number} minute minuto do dia (0..1439)
 * @returns {{state: ('cheia'|'vazante'|'baixa'|'enchente'), full: boolean, minutesToFull: number, nextFull: {day: number, minute: number}}}
 */
function tideAt(day, minute) {
  const t = ARC1_RULES.tide;
  const abs = (Math.max(1, Math.floor(Number(day) || 1)) - 1) * 1440 + Math.max(0, Math.min(1439, Math.floor(Number(minute) || 0)));
  const phase = (((abs - t.firstHighMinute) % t.periodMinutes) + t.periodMinutes) % t.periodMinutes;
  const toHigh = phase === 0 ? 0 : t.periodMinutes - phase;
  const full = phase <= t.fullWindowMinutes || toHigh <= t.fullWindowMinutes;
  const half = t.periodMinutes / 2;
  const quarter = t.periodMinutes / 4;
  const state = full ? 'cheia' : (Math.abs(phase - half) <= quarter / 2 ? 'baixa' : (phase < half ? 'vazante' : 'enchente'));
  // Próxima janela de cheia: agora (se já está nela) ou o começo da próxima.
  const nextAbs = full ? abs : abs + toHigh - t.fullWindowMinutes;
  return { state, full, minutesToFull: full ? 0 : nextAbs - abs, nextFull: { day: Math.floor(nextAbs / 1440) + 1, minute: nextAbs % 1440 } };
}

/**
 * Aplica um ato na relação com a rival (função pura; regras de 11.3).
 * @param {{state: string, score: number}} cur relação atual
 * @param {string} actId chave de ARC1_RULES.rivalActs
 * @returns {{ok: boolean, state?: string, score?: number, previous?: string, declared?: boolean, allied?: boolean, msg?: string}}
 */
function rivalRelationStep(cur, actId) {
  const R = ARC1_RULES.rivalRelation;
  const act = ARC1_RULES.rivalActs[actId];
  if (!act) return { ok: false, msg: 'Ato desconhecido: ' + actId };
  const previous = ['rival', 'aliada', 'inimiga'].includes(cur && cur.state) ? cur.state : 'rival';
  let score = Math.max(R.min, Math.min(R.max, Math.round(Number(cur && cur.score) || 0) + act.delta));
  let state = previous;
  if (previous === 'aliada') {
    // Aliada traída cai direto para inimiga declarada.
    if (act.betrayal) { state = 'inimiga'; score = Math.min(score, R.enemyAt); }
  } else if (previous === 'inimiga') {
    // Só um ato grande devolve a inimiga a rival; nunca pula para aliada.
    if (act.big) { state = 'rival'; score = Math.max(score, R.enemyAt + 1); }
    score = Math.min(score, R.allyAt - 1);
  } else if (score >= R.allyAt && act.trust) {
    state = 'aliada';
  } else if (score <= R.enemyAt && act.betrayal) {
    state = 'inimiga';
  }
  return { ok: true, state, score, previous, declared: state === 'inimiga' && previous !== 'inimiga', allied: state === 'aliada' && previous !== 'aliada' };
}

/**
 * Escolhe a tripulação rival do arco 1 (função pura; critério de 11.2): bando jovem do mesmo Blue,
 * capitão com afinidade e classe diferentes das do jogador; empate decidido pela semente.
 * @param {object[]} crews state.supernovaCrews
 * @param {string} startingSea Blue onde o jogador começa
 * @param {{affinityId?: string, classId?: string, subclass?: string}} player
 * @param {Function} rnd gerador 0–1
 * @returns {object|null} o bando escolhido
 */
function pickArc1Rival(crews, startingSea, player, rnd) {
  const list = Array.isArray(crews) ? crews : [];
  const ids = ARC1_RULES.rivalByBlue[startingSea] || ARC1_RULES.rivalByBlue['Mar do Leste'];
  const pool = ids.map(id => list.find(c => c && c.id === id)).filter(Boolean);
  if (!pool.length) return null;
  const p = player || {};
  const playerClass = CREW_CLASSES.find(c => c.id === p.classId);
  const norm = (x) => String(x || '').trim().toLowerCase();
  const scoreOf = (crew) => {
    const cap = (crew.supernovas || [])[0] || {};
    const lore = SUPERNOVA_LORE_CLASSES[cap.name] || {};
    const capSub = String(cap.crewClass || lore.crewClass || '').split('/')[1] || '';
    let s = 0;
    if ((cap.affinityId || lore.affinityId) && (cap.affinityId || lore.affinityId) !== p.affinityId) s += 2;
    if (norm(capSub) !== norm(p.subclass) && (!playerClass || norm(capSub) !== norm(playerClass.label))) s += 1;
    return s;
  };
  const best = Math.max.apply(null, pool.map(scoreOf));
  const top = pool.filter(c => scoreOf(c) === best);
  const r = typeof rnd === 'function' ? rnd() : 0;
  return top[Math.min(top.length - 1, Math.floor(r * top.length))];
}

// ========
// MUNDO VIVO (Pacote V) — CLIMA E MAR
// ========
// O tempo de cada região é uma sequência de frentes (céu aberto, nevoeiro, tempestade...) que
// duram de 1 a 3 dias. A sequência é função pura da semente da campanha, da região e do dia:
// nada é guardado e a mesma semente dá o mesmo tempo. A chance de cada frente segue a região
// (REGION_DIFFICULTY): o Mar do Leste é calmo, a Grande Linha instável e o Novo Mundo extremo. A parte
// de frentes ruins de cada região bate com o risco de clima da viagem (VOYAGE_TUNING).

/**
 * Tipos de frente e o efeito de um dia dela no mar.
 * - speed: quanto da viagem anda num dia (1 = um dia de rota; 0,5 = meio dia).
 * - hullWear / riggingWear: desgaste de casco e velame por dia no mar.
 * - ambushAdd: pontos somados à chance de emboscada (nevoeiro esconde quem espera).
 * - fatigue: fadiga extra da tripulação por dia no mar.
 * - water: água recolhida (+) ou perdida (-) por dia no mar.
 * - spoil: mantimentos perdidos por dia no mar (umidade, onda no porão).
 * - closesPort: o porto não deixa navio sair enquanto a frente durar.
 * - bad: conta como tempo ruim para o risco de clima da região.
 * - scene: texto do céu por fase do dia (madrugada, manhã, tarde, noite).
 */
const WEATHER_KINDS = Object.freeze({
  ceu_aberto: Object.freeze({ label: 'Céu aberto', hpa: 1018, windKnots: 10, hazard: 'Baixo', current: 'Normal', speed: 1, hullWear: 0, riggingWear: 0, ambushAdd: 0, fatigue: 0, water: 0, spoil: 0, closesPort: false, bad: false,
    scene: Object.freeze({ madrugada: 'Céu limpo e estrelas baixas', manha: 'Céu aberto e sol firme', tarde: 'Céu aberto e sol forte', noite: 'Noite clara e mar quieto' }) }),
  brisa: Object.freeze({ label: 'Brisa firme', hpa: 1015, windKnots: 14, hazard: 'Baixo', current: 'A favor', speed: 1.2, hullWear: 0, riggingWear: 0, ambushAdd: 0, fatigue: 0, water: 0, spoil: 0, closesPort: false, bad: false,
    scene: Object.freeze({ madrugada: 'Brisa fresca antes do sol', manha: 'Brisa firme enchendo as velas', tarde: 'Vento bom e maresia', noite: 'Brisa fria e lanternas balançando' }) }),
  calmaria: Object.freeze({ label: 'Calmaria', hpa: 1020, windKnots: 2, hazard: 'Baixo', current: 'Parada', speed: 0.5, hullWear: 0, riggingWear: 0, ambushAdd: 0, fatigue: 2, water: -2, spoil: 0, closesPort: false, bad: false,
    scene: Object.freeze({ madrugada: 'Mar parado e ar pesado', manha: 'Calmaria, vela murcha', tarde: 'Calor sem vento, mar de espelho', noite: 'Noite abafada, nenhuma onda' }) }),
  chuva: Object.freeze({ label: 'Chuva e maresia', hpa: 1008, windKnots: 16, hazard: 'Moderado', current: 'Normal', speed: 0.9, hullWear: 0, riggingWear: 0, ambushAdd: 3, fatigue: 1, water: 6, spoil: 1, closesPort: false, bad: false,
    scene: Object.freeze({ madrugada: 'Garoa fria no escuro', manha: 'Chuva fina e maresia', tarde: 'Chuva constante no convés', noite: 'Chuva batendo nas lanternas' }) }),
  nevoeiro: Object.freeze({ label: 'Nevoeiro', hpa: 1012, windKnots: 5, hazard: 'Moderado', current: 'Lenta', speed: 0.75, hullWear: 0, riggingWear: 0, ambushAdd: 15, fatigue: 2, water: 0, spoil: 0, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Nevoeiro fechado, mal se vê a proa', manha: 'Névoa grossa sobre a água', tarde: 'Névoa rala que não levanta', noite: 'Nevoeiro e silêncio no mar' }) }),
  vento_proa: Object.freeze({ label: 'Vento de proa', hpa: 1010, windKnots: 24, hazard: 'Moderado', current: 'Contra', speed: 0.6, hullWear: 0, riggingWear: 1, ambushAdd: 0, fatigue: 4, water: 0, spoil: 0, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Vento contra desde a madrugada', manha: 'Vento de proa e bordejo cansado', tarde: 'Rajadas contra a vela', noite: 'Vento contra e casco rangendo' }) }),
  nevasca: Object.freeze({ label: 'Neve e vento frio', hpa: 1004, windKnots: 20, hazard: 'Elevado', current: 'Forte', speed: 0.7, hullWear: 1, riggingWear: 1, ambushAdd: 5, fatigue: 6, water: 0, spoil: 0, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Neve no convés e gelo nas cordas', manha: 'Céu branco e vento cortante', tarde: 'Neve fina caindo no mar', noite: 'Frio de doer e neve no escuro' }) }),
  anomalia: Object.freeze({ label: 'Clima anômalo', hpa: 1000, windKnots: 28, hazard: 'Elevado', current: 'Anômala', speed: 0.7, hullWear: 3, riggingWear: 2, ambushAdd: 0, fatigue: 6, water: 0, spoil: 1, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'O céu troca de estação antes do sol', manha: 'Sol, granizo e sol de novo', tarde: 'Mar fervendo e vento sem direção', noite: 'Relâmpago sem nuvem e frio repentino' }) }),
  correnteza: Object.freeze({ label: 'Correnteza submarina', hpa: 1013, windKnots: 0, hazard: 'Elevado', current: 'Violenta', speed: 0.7, hullWear: 2, riggingWear: 0, ambushAdd: 5, fatigue: 4, water: 0, spoil: 0, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Corrente fria puxando o casco', manha: 'Luz verde e corrente forte', tarde: 'Corrente lateral nas pedras', noite: 'Escuro do fundo e corrente constante' }) }),
  tempestade: Object.freeze({ label: 'Tempestade', hpa: 996, windKnots: 34, hazard: 'Elevado', current: 'Forte', speed: 0.5, hullWear: 4, riggingWear: 3, ambushAdd: 0, fatigue: 8, water: 4, spoil: 3, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Tempestade no escuro, onda por cima da amurada', manha: 'Céu de chumbo e mar grosso', tarde: 'Tempestade e trovão perto', noite: 'Raios no horizonte e mar bravo' }) }),
  ciclone: Object.freeze({ label: 'Ciclone', hpa: 975, windKnots: 60, hazard: 'Extremo', current: 'Violenta', speed: 0.25, hullWear: 9, riggingWear: 6, ambushAdd: 0, fatigue: 14, water: 0, spoil: 6, closesPort: true, bad: true,
    scene: Object.freeze({ madrugada: 'Ciclone: o mar inteiro levantou', manha: 'Ciclone, céu preto ao meio da manhã', tarde: 'Ciclone e vento que arranca telhado', noite: 'Ciclone uivando no escuro' }) }),
  cinzas: Object.freeze({ label: 'Chuva de cinzas', hpa: 990, windKnots: 22, hazard: 'Extremo', current: 'Quente', speed: 0.7, hullWear: 3, riggingWear: 2, ambushAdd: 10, fatigue: 10, water: -4, spoil: 2, closesPort: false, bad: true,
    scene: Object.freeze({ madrugada: 'Cinza quente caindo sem parar', manha: 'Luz vermelha atrás da cinza', tarde: 'Ar de forja e mar escuro', noite: 'Brasa no céu e cheiro de enxofre' }) })
});

/**
 * Chance de cada frente por região (pesos) e duração (dias). A parte de frentes ruins (bad)
 * acompanha VOYAGE_TUNING.regions[região].weatherRiskPct (teste em scripts/test-pacote-v.mjs).
 */
const WEATHER_TUNING = Object.freeze({
  regions: Object.freeze({
    'Mar do Leste': Object.freeze({ days: Object.freeze([2, 3]), weights: Object.freeze({ ceu_aberto: 30, brisa: 26, calmaria: 14, chuva: 18, nevoeiro: 6, vento_proa: 4, tempestade: 2 }) }),
    'Mar do Oeste': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 26, brisa: 20, calmaria: 18, chuva: 18, nevoeiro: 10, vento_proa: 4, tempestade: 4 }) }),
    'Mar do Norte': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 18, brisa: 18, calmaria: 8, chuva: 30, nevoeiro: 10, vento_proa: 4, nevasca: 8, tempestade: 4 }) }),
    'Mar do Sul': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 22, brisa: 18, calmaria: 12, chuva: 28, nevoeiro: 6, vento_proa: 6, tempestade: 8 }) }),
    'Grande Linha': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ ceu_aberto: 18, brisa: 14, calmaria: 10, chuva: 23, nevoeiro: 6, vento_proa: 5, anomalia: 12, nevasca: 3, tempestade: 7, ciclone: 2 }) }),
    'Ilha dos Homens-Peixe': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ ceu_aberto: 60, correnteza: 40 }) }),
    'Ilhas do Céu': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 30, brisa: 15, nevoeiro: 25, vento_proa: 10, tempestade: 20 }) }),
    'Novo Mundo': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ ceu_aberto: 12, brisa: 10, calmaria: 8, chuva: 15, nevoeiro: 8, vento_proa: 8, anomalia: 16, nevasca: 5, tempestade: 12, ciclone: 6 }) }),
    'Portal do Inferno': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ chuva: 45, nevoeiro: 10, tempestade: 15, cinzas: 30 }) }),
    'Inferno': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ calmaria: 30, tempestade: 20, cinzas: 50 }) })
  }),
  /** Eventos raros (ciclone, anomalia) não se repetem em seguida; tempestade e cinzas podem durar mais de uma frente. */
  noRepeat: Object.freeze(['ciclone', 'anomalia']),
  /** Frente que fecha porto dura no máximo isto. */
  extremeMaxDays: 1,
  /** Risco de tempestade (0–100) mostrado no painel, pelo nível de perigo da frente. */
  stormRiskByHazard: Object.freeze({ Baixo: 10, Moderado: 30, Elevado: 60, Extremo: 90 }),
  /** Fases do dia pelo minuto (06:00 começa a manhã). */
  phases: Object.freeze([
    Object.freeze({ id: 'madrugada', from: 0, to: 359 }),
    Object.freeze({ id: 'manha', from: 360, to: 719 }),
    Object.freeze({ id: 'tarde', from: 720, to: 1079 }),
    Object.freeze({ id: 'noite', from: 1080, to: 1439 })
  ]),
  /** Quantos dias o Navegador a bordo enxerga adiante (sem ele, só o dia de hoje). */
  forecastDaysWithNavigator: 3
});

/** Fase do dia ('madrugada' | 'manha' | 'tarde' | 'noite') pelo minuto do relógio. */
function dayPhaseOf(minute) {
  const m = ((Math.floor(Number(minute) || 0) % 1440) + 1440) % 1440;
  const ph = WEATHER_TUNING.phases.find(p => m >= p.from && m <= p.to);
  return ph ? ph.id : 'manha';
}

/**
 * O dia em três partes (ADR 0016, parte 3). A madrugada conta como noite. restHpPct: vida que um respiro devolve
 * quando começa nessa parte. pursuitMult: chance de alguém chegar atrás do cartaz. pursuitSide: quem essa hora
 * puxa e quanto (a patrulha ronda de manhã, o caçador espera a noite).
 */
const DAY_PARTS = freezeDeep({
  manha: { id: 'manha', label: 'Manhã', restHpPct: 15, pursuitMult: 0.7, pursuitSide: { fac: 'fac-mar', weight: 25 } },
  tarde: { id: 'tarde', label: 'Tarde', restHpPct: 15, pursuitMult: 1, pursuitSide: null },
  noite: { id: 'noite', label: 'Noite', restHpPct: 25, pursuitMult: 1.2, pursuitSide: { fac: 'fac-hun', weight: 25 } }
});

/** Trabalho de cada parte do dia que a cena oferece em terra. */
const DAY_PART_JOBS = freezeDeep({ cais: { hours: 4, berries: 2000 }, pesca: { hours: 4, supplies: 6 }, rodada: { berries: 1500 } });

/** Parte do dia pelo minuto do relógio (manhã, tarde ou noite). */
function dayPartOf(minute) {
  return DAY_PARTS[dayPhaseOf(minute)] || DAY_PARTS.noite;
}

/**
 * Sorteia a frente que começa num dia (função pura).
 * @param {string} region região de REGION_DIFFICULTY
 * @param {number} startDay primeiro dia da frente
 * @param {string} seedKey semente da campanha
 * @param {string|null} prevKind frente anterior (extremas não se repetem)
 * @returns {{kind: string, sinceDay: number, untilDay: number}}
 */
function rollWeatherFront(region, startDay, seedKey, prevKind) {
  const reg = WEATHER_TUNING.regions[region] || WEATHER_TUNING.regions['Mar do Leste'];
  const weights = Object.assign({}, reg.weights);
  if (prevKind && WEATHER_TUNING.noRepeat.includes(prevKind)) weights[prevKind] = 0;
  const rnd = npcRng('clima|' + String(seedKey || 'uvp') + '|' + region + '|' + startDay);
  const kind = npcPickWeighted(rnd, weights);
  const k = WEATHER_KINDS[kind];
  const span = reg.days[1] - reg.days[0] + 1;
  let days = reg.days[0] + Math.floor(rnd() * span) % span;
  if (k && k.closesPort) days = Math.min(days, WEATHER_TUNING.extremeMaxDays);
  return { kind, sinceDay: startDay, untilDay: startDay + days - 1 };
}

/** Cadeia de frentes já calculadas por semente e região (só cálculo; não é estado do jogo). */
const _weatherChainMemo = new Map();

/**
 * Frente de uma região num dia (função pura da semente; calcula a cadeia desde o dia 1).
 * @param {string} region região
 * @param {number} day dia do mundo (1 em diante)
 * @param {string} seedKey semente da campanha
 * @returns {{kind: string, sinceDay: number, untilDay: number, region: string}}
 */
function weatherFrontAt(region, day, seedKey) {
  const d = Math.max(1, Math.floor(Number(day) || 1));
  const key = String(seedKey || 'uvp') + '|' + region;
  let chain = _weatherChainMemo.get(key);
  if (!chain) { chain = [rollWeatherFront(region, 1, seedKey, null)]; _weatherChainMemo.set(key, chain); }
  while (chain[chain.length - 1].untilDay < d) {
    const last = chain[chain.length - 1];
    chain.push(rollWeatherFront(region, last.untilDay + 1, seedKey, last.kind));
  }
  let lo = 0;
  let hi = chain.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (chain[mid].untilDay < d) lo = mid + 1; else hi = mid;
  }
  return Object.assign({ region }, chain[lo]);
}

/**
 * Previsão de uma região: a frente de hoje e as dos próximos dias (função pura).
 * @returns {{day: number, kind: string, label: string}[]}
 */
function weatherForecast(region, fromDay, days, seedKey) {
  const out = [];
  for (let i = 0; i < Math.max(1, days); i++) {
    const f = weatherFrontAt(region, fromDay + i, seedKey);
    out.push({ day: fromDay + i, kind: f.kind, label: WEATHER_KINDS[f.kind].label });
  }
  return out;
}

/**
 * Efeito de um dia de frente no mar, com as funções a bordo (CREW_CLASSES): o Navegador corta
 * a parte ruim do tempo (weatherRiskMult) e o Vigia corta a emboscada (ambushRiskMult).
 * @param {string} kind tipo de frente
 * @param {{weatherRiskMult?: number, ambushRiskMult?: number}} [crewMods] modificadores da tripulação
 */
function weatherSeaEffect(kind, crewMods) {
  const k = WEATHER_KINDS[kind] || WEATHER_KINDS.ceu_aberto;
  const wm = crewMods && Number.isFinite(crewMods.weatherRiskMult) ? crewMods.weatherRiskMult : 1;
  const am = crewMods && Number.isFinite(crewMods.ambushRiskMult) ? crewMods.ambushRiskMult : 1;
  const soften = (n) => Math.round(n * wm);
  return {
    kind,
    label: k.label,
    speed: k.speed >= 1 ? k.speed : Number((1 - (1 - k.speed) * wm).toFixed(2)),
    hullWear: soften(k.hullWear),
    riggingWear: soften(k.riggingWear),
    ambushAdd: Math.round(k.ambushAdd * am),
    fatigue: soften(k.fatigue),
    water: k.water > 0 ? k.water : soften(k.water),
    spoil: soften(k.spoil),
    closesPort: k.closesPort,
    hazard: k.hazard
  };
}

/** Parte de frentes ruins de uma região, em % (para conferir com o risco de clima da viagem). */
function regionBadWeatherPct(region) {
  const reg = WEATHER_TUNING.regions[region];
  if (!reg) return 0;
  const total = Object.values(reg.weights).reduce((s, w) => s + w, 0);
  const bad = Object.entries(reg.weights).filter(([k]) => WEATHER_KINDS[k] && WEATHER_KINDS[k].bad).reduce((s, [, w]) => s + w, 0);
  return Math.round((bad / total) * 100);
}

/**
 * Leitura do tempo para um estado de jogo (sem escrever nada): a região do navio (ilha atual,
 * ou o trecho da viagem em curso), a frente do dia e o texto do céu pela hora.
 * @param {object} st estado do jogo
 * @returns {{region: string, kind: string, label: string, text: string, hazard: string, stormRisk: number, sinceDay: number, untilDay: number, atSea: boolean}}
 */
function weatherViewFor(st) {
  const s = st || {};
  const v6 = s.enginesV6 || {};
  const day = (v6.worldSim && Number(v6.worldSim.day)) || Number(s.worldDay) || 1;
  const minute = (v6.worldSim && Number.isFinite(Number(v6.worldSim.minute))) ? Number(v6.worldSim.minute) : 360;
  const seedKey = String((s.meta && s.meta.campaignSeed) || 'uvp');
  const vg = v6.voyage && v6.voyage.active;
  let region = 'Mar do Leste';
  if (vg && Array.isArray(vg.path) && vg.path.length) region = voyageRegionNow(vg);
  else if (typeof UVP_SLICES !== 'undefined' && s.islandCode) region = regionOfPlace(UVP_SLICES.findIsland(s.islandCode));
  const f = weatherFrontAt(region, day, seedKey);
  const k = WEATHER_KINDS[f.kind];
  return {
    region,
    kind: f.kind,
    label: k.label,
    text: k.scene[dayPhaseOf(minute)] || k.label,
    hazard: k.hazard,
    stormRisk: WEATHER_TUNING.stormRiskByHazard[k.hazard] || 10,
    sinceDay: f.sinceDay,
    untilDay: f.untilDay,
    atSea: Boolean(vg)
  };
}

/** Região do trecho em que o navio está numa viagem (pela parte da rota já feita). */
function voyageRegionNow(vg) {
  const path = Array.isArray(vg && vg.path) && vg.path.length ? vg.path : ['Mar do Leste'];
  const total = Math.max(0.01, Number(vg.totalDays) || 1);
  const done = Math.max(0, Math.min(1, 1 - (Number(vg.daysRemaining) || 0) / total));
  return path[Math.min(path.length - 1, Math.floor(done * path.length))];
}

/** Efeito de uma frente em palavras, para os painéis (sem número). */
function weatherEffectText(kind) {
  const k = WEATHER_KINDS[kind] || WEATHER_KINDS.ceu_aberto;
  const parts = [];
  if (k.closesPort) parts.push('portos fechados');
  if (k.speed > 1) parts.push('viagem rende mais');
  else if (k.speed <= 0.6) parts.push('viagem bem mais lenta');
  else if (k.speed < 1) parts.push('viagem mais lenta');
  if (k.hullWear >= 4) parts.push('castiga casco e velame');
  else if (k.hullWear > 0 || k.riggingWear > 0) parts.push('desgasta o navio');
  if (k.ambushAdd >= 10) parts.push('pouca visibilidade');
  if (k.water > 0) parts.push('dá para recolher água');
  if (k.water < 0) parts.push('a água acaba mais rápido');
  return parts.length ? parts.join(', ').replace(/^./, c => c.toUpperCase()) : 'Viagem estável';
}

/** Mares mostrados no painel de rotas (antigo state.routeWeather). */
const ROUTE_WEATHER_SEAS = Object.freeze(['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Novo Mundo']);

/** Tempo de hoje em cada mar (leitura; antigo state.routeWeather). */
function routeWeatherViewFor(st) {
  const s = st || {};
  const v6 = s.enginesV6 || {};
  const day = (v6.worldSim && Number(v6.worldSim.day)) || Number(s.worldDay) || 1;
  const seedKey = String((s.meta && s.meta.campaignSeed) || 'uvp');
  return ROUTE_WEATHER_SEAS.map(sea => {
    const f = weatherFrontAt(sea, day, seedKey);
    const k = WEATHER_KINDS[f.kind];
    return { sea, weather: k.label, current: k.current, effect: weatherEffectText(f.kind), kind: f.kind, untilDay: f.untilDay };
  });
}

/** Painel do mar no lugar do navio (leitura; antigo sys5Engines.oceanWeather). */
function oceanWeatherViewFor(st) {
  const w = weatherViewFor(st);
  const k = WEATHER_KINDS[w.kind];
  const day = (st && st.enginesV6 && st.enginesV6.worldSim && Number(st.enginesV6.worldSim.day)) || Number(st && st.worldDay) || 1;
  return { barometricHpa: k.hpa, windKnots: k.windKnots, currentDirection: k.current, hazardLevel: k.hazard, stormTimer: Math.max(0, w.untilDay - day), region: w.region, label: k.label };
}

/** Estado do mar na hora (maré do relógio + ondulação da frente do dia), em palavras. */
function seaConditionFor(st) {
  const w = weatherViewFor(st);
  const v6 = (st && st.enginesV6) || {};
  const day = (v6.worldSim && Number(v6.worldSim.day)) || Number(st && st.worldDay) || 1;
  const minute = (v6.worldSim && Number.isFinite(Number(v6.worldSim.minute))) ? Number(v6.worldSim.minute) : 360;
  const tide = (typeof tideAt === 'function') ? tideAt(day, minute).state : 'enchente';
  const tideText = { cheia: 'Maré cheia', baixa: 'Maré baixa', vazante: 'Maré vazando', enchente: 'Maré enchendo' }[tide] || 'Maré enchendo';
  const swell = { Baixo: 'mar calmo', Moderado: 'ondulação moderada', Elevado: 'mar grosso', Extremo: 'mar em fúria' }[w.hazard] || 'mar calmo';
  return tideText + ', ' + swell;
}

// --------
// Mundo vivo (Pacote V), etapa 2: facções com agenda (docs/lore/codex/faccoes/faccoes-e-bandos.md, seções 1, 11.5, 12 a 14)
// Dados e funções puras. O motor é o UVP_LIVING_WORLD (módulo 11); a IA só narra o resultado.
// --------

/** Botões de ajuste do motor de facções (seção 14.9). */
const FACTION_TUNING = Object.freeze({
  /** Dias por avanço de relógio, pelo jeito da facção. */
  ritmo: Object.freeze({ governo: 6, espionagem: 4, marinha: 3, crime: 2, guilda: 3, rebelde: 4, frota: 4, reino: 6, ordem: 5, bando: 2 }),
  /** Casas por passo (sorteado pela semente entre os dois). */
  maxClock: Object.freeze([4, 6]),
  /** Calor (0 a 5) esfria 1 a cada tantos dias sem movimento da facção. */
  heatDecayDays: 7,
  heatMax: 5,
  /** Teto de movimentos públicos (manchete) por região numa janela de 7 dias (o mundo não vira só notícia). */
  movesPerRegionWeek: 3,
  /** Efeito "inimigo do meu amigo" na reputação (seção 13.2, regra 2; usado na etapa 4). */
  repSpill: 0.25,
  /** Dias até o sucessor quando um rosto da facção cai (seção 14.2, pausa). */
  leaderPauseDays: Object.freeze([3, 7]),
  /** Casas que a sabotagem do jogador devolve (pequena, grande). */
  sabotageSetback: Object.freeze({ pequena: 1, grande: 2 }),
  blockade: Object.freeze({ priceMult: 1.35, days: Object.freeze([4, 8]), extraVoyageDays: 1 }),
  auctionDays: Object.freeze([2, 4]),
  uprisingDays: Object.freeze([3, 6]),
  /** Teto de gente de um bando (recrutamento para aí) e de gente a mais de uma facção numa região (× pessoas da ficha). */
  crewMaxPeople: 20,
  factionPeopleMaxMult: 1,
  /** Gente da ilha que entra no levante ao lado dos rebeldes (soma às pessoas da força local). */
  uprisingCrowd: 40,
  huntDays: Object.freeze([4, 7]),
  /** Passo que bate com marco fixo na mesma ilha espera ou muda de ilha (seção 14.6). */
  milestoneGuardDays: 3,
  /** Movimentos secretos viram boato; os outros, manchete (seção 14.4). */
  secretMoves: Object.freeze(['SABOTAGEM', 'CACADA', 'PACTO', 'LEILAO', 'RECRUTAMENTO']),
  /** Progresso de bando por passo concluído e as faixas que levam o bando para o mar de cima. */
  crewProgressPerStep: 4,
  crewProgressStages: Object.freeze([
    Object.freeze({ min: 75, region: 'Novo Mundo', label: 'Veterano do Novo Mundo' }),
    Object.freeze({ min: 45, region: 'Grande Linha', label: 'Em Ascensão na Grande Linha' }),
    Object.freeze({ min: 0, region: null, label: 'Estreante (Mesmo Patamar)' })
  ])
});

/** Degraus de relação entre facções, do pior ao melhor (PACTO sobe um, RUPTURA desce um). */
const FACTION_RELATION_LADDER = Object.freeze(['guerra_aberta', 'guerra_fria', 'rivalidade', 'tregua', 'alianca']);
const FACTION_RELATION_LABELS = Object.freeze({ guerra_aberta: 'guerra aberta', guerra_fria: 'guerra fria', rivalidade: 'rivalidade', tregua: 'trégua', alianca: 'aliança' });

/** Relações iniciais (seção 12). Pares sem linha começam em trégua. */
const FACTION_RELATIONS_START = Object.freeze([
  ['fac-gov', 'fac-mar', 'alianca'], ['fac-gov', 'fac-gov-cp', 'alianca'], ['fac-gov', 'fac-gov-cors', 'tregua'], ['fac-gov', 'fac-hun', 'tregua'],
  ['fac-gov', 'fac-mn', 'guerra_fria'], ['fac-gov', 'fac-rev', 'guerra_aberta'], ['fac-gov', 'fac-yonkou', 'guerra_fria'], ['fac-gov', 'fac-peixe', 'tregua'],
  ['fac-mar', 'fac-gov-cp', 'alianca'], ['fac-mar', 'fac-gov-cors', 'guerra_fria'], ['fac-mar', 'fac-hun', 'tregua'], ['fac-mar', 'fac-mn', 'guerra_fria'],
  ['fac-mar', 'fac-rev', 'guerra_aberta'], ['fac-mar', 'fac-yonkou', 'guerra_fria'], ['fac-mar', 'fac-peixe', 'tregua'],
  ['fac-gov-cp', 'fac-gov-cors', 'guerra_fria'], ['fac-gov-cp', 'fac-hun', 'rivalidade'], ['fac-gov-cp', 'fac-mn', 'guerra_fria'], ['fac-gov-cp', 'fac-rev', 'guerra_aberta'],
  ['fac-gov-cp', 'fac-yonkou', 'guerra_fria'], ['fac-gov-cp', 'fac-peixe', 'tregua'],
  ['fac-gov-cors', 'fac-hun', 'rivalidade'], ['fac-gov-cors', 'fac-mn', 'tregua'], ['fac-gov-cors', 'fac-rev', 'rivalidade'], ['fac-gov-cors', 'fac-yonkou', 'rivalidade'], ['fac-gov-cors', 'fac-peixe', 'rivalidade'],
  ['fac-hun', 'fac-mn', 'tregua'], ['fac-hun', 'fac-rev', 'rivalidade'], ['fac-hun', 'fac-yonkou', 'guerra_fria'], ['fac-hun', 'fac-peixe', 'tregua'],
  ['fac-mn', 'fac-rev', 'tregua'], ['fac-mn', 'fac-yonkou', 'tregua'], ['fac-mn', 'fac-peixe', 'rivalidade'],
  ['fac-rev', 'fac-yonkou', 'guerra_fria'], ['fac-rev', 'fac-peixe', 'tregua'],
  ['fac-yonkou', 'fac-peixe', 'tregua'],
  // Pares fora da tabela principal (seção 12, segunda tabela)
  ['fac-bc', 'fac-gov', 'tregua'], ['fac-x', 'fac-gov', 'guerra_fria'], ['fac-juju', 'fac-mn', 'rivalidade'], ['fac-shino', 'fac-mn', 'rivalidade']
].map(r => Object.freeze(r)));

/**
 * Fichas das facções (seção 1.1). `faixaLocal` 'regiao' segue REGION_DIFFICULTY; um par {min, max}
 * é cortado pela faixa da região. `pessoas` é a gente da facção numa ilha da região (força local).
 * Passos: `regiao` é uma região fixa, 'presenca' (uma da presença, pela semente) ou 'sede'.
 * Alvos: 'regiao', 'bando' (bando mais notório da região), 'ilha' (ilha da região), 'ilha_alheia'
 * (ilha de outro dono), 'ilha_do_governo', 'faccao:<id>', 'manchete'.
 */
const FACTION_SHEETS = Object.freeze(codexColecao('FACTION_SHEETS').map(f => Object.freeze(f)));

/** Agenda de bando (seção 11.1): crescer, brigar com os vizinhos e firmar um porto. */
const CREW_AGENDA = Object.freeze([
  Object.freeze({ tipo: 'RECRUTAMENTO', alvo: 'ilha' }),
  Object.freeze({ tipo: 'SABOTAGEM', alvo: 'bando' }),
  Object.freeze({ tipo: 'RECRUTAMENTO', alvo: 'ilha' }),
  Object.freeze({ tipo: 'TOMADA', alvo: 'ilha_alheia' })
]);

/** Assentos dos Corsários do Governo (seção 3.4). */
const SHICHIBUKAI_SEATS = Object.freeze([
  [1, 'Dante Vasconcelos', 'SSS', 'Novo Mundo', 'Maior espadachim conhecido.', null],
  [2, 'Severino Maltez', 'S', 'Grande Linha', 'Rede de influência clandestina no reino do deserto.', 10],
  [3, 'Maurício Leal', 'SS', 'Novo Mundo', 'Submundo, armas e o corretor do Novo Mundo.', 22],
  [4, 'Isadora Macedo', 'S', 'Cinturão da Calmaria (ilha das guerreiras)', 'Protetora de ilha fechada.', null],
  [5, 'Hermínio Galvão', 'S', 'Grande Linha', 'Silencioso e obediente ao Governo.', null],
  [6, 'Gecko Moria', 'S', 'Grande Linha (névoa)', 'Senhor do navio fantasma que rouba sombras.', 14],
  [7, null, '—', '—', 'O Governo oferece a quem servir aos interesses dele.', null]
].map(([seat, name, tier, base, note, leavesAt]) => Object.freeze({ seat, name, tier, base, note, leavesAt })));

/** Imperadores (seção 8): assento, nome, território. O território no Novo Mundo segue o assento. */
const YONKOU_SEATS = Object.freeze([
  [1, 'Rafael Monteiro / Piratas do Ruivo', 'Setor norte', 'Evita guerra; passa quem não faz bagunça.'],
  [2, 'Barba Branca / Edward Newgate', 'Setor central', 'Ilhas sob a bandeira dele são protegidas.'],
  [3, 'Hortênsia Viana / a Senhora do Doce', 'Arquipélago doce', 'Cobra tributo em doce; quem não paga perde a ilha.'],
  [4, 'Daiki Takemura / Piratas das Feras', 'Setor do ferro', 'Quer guerra; recruta os fortes.']
].map(([seat, name, territory, rule]) => Object.freeze({ seat, name, territory, rule })));

/**
 * Marcos do Chapéu de Palha no relógio do mundo (personagens-das-obras.md, seção 4) e o que mudam nas
 * facções (faccoes-e-bandos.md, seção 14.7). Dias entre marcos pela região; depois do marco 18 o bando
 * treina por `trainingDays`. A ilha de cada marco sai da semente, na região do marco.
 */
const STRAW_HAT_TUNING = Object.freeze({
  firstDay: 4,
  daysByRegion: Object.freeze({ 'Mar do Leste': Object.freeze([5, 8]), 'Grande Linha': Object.freeze([9, 14]), 'Ilhas do Céu': Object.freeze([10, 14]), 'Ilha dos Homens-Peixe': Object.freeze([8, 12]), 'Novo Mundo': Object.freeze([14, 20]) }),
  trainingDays: 45,
  effects: Object.freeze({
    1: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Mar do Leste', delta: 1, text: 'Base podre do Mar do Leste cai; o capitão da base vai preso.' }]),
    5: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Mar do Leste', delta: 1, text: 'Ramiro Salema cai; a ilha sai do controle dele; primeira recompensa do garoto de borracha.' }]),
    6: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Grande Linha', delta: 1, text: 'Álvaro Trindade passa a caçar o bando do Chapéu de Palha.' }]),
    10: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 2, text: 'Severino Maltez preso; a Baroque Works acaba; o assento 2 dos Corsários fica vago.' }]),
    13: Object.freeze([{ op: 'heat', fac: 'fac-gov', region: 'Grande Linha', delta: 2, text: 'A ilha judicial cai; o Governo declara guerra ao bando; uma unidade da Polícia Secreta do Governo é derrotada.' }, { op: 'setback', fac: 'fac-gov-cp', steps: 2 }]),
    14: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 6, text: 'O senhor do navio fantasma cai; o assento 6 dos Corsários fica vago.' }]),
    17: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Grande Linha', delta: 2, text: 'Presos perigosos soltos: o mercado negro e os piratas ganham força; a Marinha fica em alerta.' }, { op: 'people', fac: 'fac-mn', delta: 4 }]),
    18: Object.freeze([{ op: 'seat', kind: 'yonkou', seat: 2, status: 'em disputa', text: 'Barba Branca morre; o território dele entra em disputa; a Marinha leva o QG para o Novo Mundo e recruta em massa.' }, { op: 'hq', fac: 'fac-mar', region: 'Novo Mundo' }, { op: 'people', fac: 'fac-mar', delta: 10 }]),
    20: Object.freeze([{ op: 'pact', a: 'fac-peixe', b: 'fac-gov', text: 'Os radicais homens-peixe caem; o reino se aproxima da superfície.' }]),
    22: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 3, text: 'Doflamingo cai; o assento 3 fica vago; o corretor do Novo Mundo some e o mercado negro se reorganiza.' }, { op: 'setback', fac: 'fac-mn', steps: 2 }]),
    23: Object.freeze([{ op: 'heat', fac: 'fac-yonkou', region: 'Novo Mundo', delta: 1, text: 'Hortênsia Viana põe o bando do Chapéu de Palha na lista negra.' }]),
    24: Object.freeze([{ op: 'seat', kind: 'yonkou', seat: 4, holder: 'Mateus Fagundes / Chapéu de Palha', text: 'Daiki Takemura cai; o garoto de borracha vira Imperador.' }])
  })
});

/** Valor do rank para a força local (seção 14.2): E=1 ... SSS=8. */
function rankValue(rank) { return Math.max(0, RANK_TIERS.indexOf(String(rank || '').toUpperCase())) + 1; }

/** Força local de uma facção numa ilha: 10 × valor(rank do mais forte ali) + piso(raiz(pessoas)). */
function factionLocalForce(rank, people) {
  return 10 * rankValue(rank) + Math.floor(Math.sqrt(Math.max(0, Number(people) || 0)));
}

/** Rank do mais forte que a facção põe em cena numa região (nunca acima da faixa da região). */
function factionRankIn(sheet, region) {
  const r = (REGION_DIFFICULTY.regions[region]) || REGION_DIFFICULTY.regions['Mar do Leste'];
  if (!sheet || sheet.faixaLocal === 'regiao' || !sheet.faixaLocal) return r.max;
  return RANK_TIERS[Math.max(0, Math.min(RANK_TIERS.indexOf(sheet.faixaLocal.max), RANK_TIERS.indexOf(r.max)))];
}

/** Desvio fixo da facção pela semente (seção 14.2). */
function factionOffset(seedKey, id) { return npcHash32('fac-desvio|' + String(seedKey || 'uvp') + '|' + id) % 97; }

/** Ritmo efetivo: o calor alto acelera em 1 dia (seção 14.2). */
function factionEffectiveRhythm(baseRhythm, heat) { return Math.max(1, Number(baseRhythm || 3) - ((Number(heat) || 0) >= 4 ? 1 : 0)); }

/** A facção avança o relógio neste dia? (d + desvio) mod ritmo_ef = 0. */
function factionTicksOn(day, seedKey, id, baseRhythm, heat) {
  return ((Number(day) || 1) + factionOffset(seedKey, id)) % factionEffectiveRhythm(baseRhythm, heat) === 0;
}

/** Casas do passo (entre os limites de FACTION_TUNING.maxClock), pela semente. */
function factionMaxClockFor(seedKey, id, stepIndex) {
  const [a, b] = FACTION_TUNING.maxClock;
  return a + npcHash32('fac-casas|' + String(seedKey || 'uvp') + '|' + id + '|' + stepIndex) % (b - a + 1);
}

/** Relação inicial de um par (ordem não importa). */
function factionRelationStart(a, b) {
  const row = FACTION_RELATIONS_START.find(r => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a));
  return row ? row[2] : 'tregua';
}
function factionPairKey(a, b) { return [a, b].sort().join('|'); }

/** Sobe (+1, PACTO) ou desce (-1, RUPTURA) um degrau. */
function factionRelationStep(rel, dir) {
  const L = FACTION_RELATION_LADDER;
  const i = Math.max(0, L.indexOf(rel));
  return L[Math.max(0, Math.min(L.length - 1, i + (dir > 0 ? 1 : -1)))];
}

/**
 * Dono inicial de uma ilha, lido da autoridade do atlas. 'local' é a autoridade da própria ilha.
 * No Novo Mundo, ilha sem Marinha nem ordem fica sob a bandeira de um Imperador (assento pela posição).
 * @returns {{fac: string, seat: number|null}}
 */
function islandInitialController(isl) {
  if (!isl) return { fac: 'local', seat: null };
  const region = regionOfPlace(isl);
  const a = String(isl.authority || '');
  if (region === 'Ilha dos Homens-Peixe') return { fac: 'fac-peixe', seat: null };
  if (region === 'Inferno' || region === 'Portal do Inferno' || region === 'Ilhas do Céu') return { fac: 'local', seat: null };
  let fac = 'local';
  // "Quartel-General da Marinha" é o quartel-general da Marinha com o nome original (lotes dos Originais).
  if (/Marinha|Quartel-General da Marinha/.test(a) && !/Sem Marinha|sem Marinha/.test(a)) fac = 'fac-mar';
  else if (/alquimistas do governo/i.test(a)) fac = 'fac-gov';
  else if (/^Governo ou bando hostil/.test(a)) fac = region === 'Novo Mundo' ? 'fac-yonkou' : 'fac-gov';
  else if (/Polícia de porto comprada/i.test(a)) fac = 'fac-mn';
  else if (/Guilda de caçadores/i.test(a)) fac = 'fac-hun';
  else if (/anciões do clã|clã de selos/i.test(a)) fac = 'fac-shino';
  else if (/feiticeiros|convento/i.test(a)) fac = 'fac-juju';
  else if (/Nobreza maga|esquadrões de cavaleiros/i.test(a)) fac = 'fac-bc';
  else if (/refúgio/i.test(a)) fac = 'fac-x';
  if (fac === 'local' && region === 'Novo Mundo') fac = 'fac-yonkou';
  const seat = fac === 'fac-yonkou' ? (npcHash32('yonkou|' + isl.code) % 4) + 1 : null;
  return { fac, seat };
}

/** Cartaz coerente com o rank (jornal-e-cartazes.md, 5.3), redondo: até 10 mi a 100 mil; acima, a milhão. */
const BOUNTY_BANDS = Object.freeze({ E: [100000, 1000000], D: [1000000, 10000000], C: [10000000, 50000000], B: [50000000, 150000000], A: [150000000, 500000000], S: [500000000, 1500000000], SS: [1500000000, 3000000000], SSS: [3000000000, 5000000000] });
function roundBounty(v) {
  const n = Math.max(0, Number(v) || 0);
  return n <= 10000000 ? Math.round(n / 100000) * 100000 : Math.round(n / 1000000) * 1000000;
}
/**
 * Novo valor de cartaz depois de um CARTAZ: sobe um passo dentro da faixa do rank (nunca desce).
 * @param {number} current valor atual
 * @param {string} rank rank do alvo
 * @param {number} r 0..1 (semente)
 */
function bountyAfterPoster(current, rank, r) {
  const band = BOUNTY_BANDS[String(rank || 'E').toUpperCase()] || BOUNTY_BANDS.E;
  const cur = Math.max(0, Number(current) || 0);
  const floor = Math.max(cur, band[0]);
  const step = (band[1] - band[0]) * (0.08 + 0.12 * (Number(r) || 0));
  return roundBounty(Math.max(cur + 100000, Math.min(Math.max(band[1], cur), floor + step)));
}

/**
 * Ritmo do cartaz do bando do jogador, mais lento que o do mundo: stepPct = passo dentro da faixa;
 * gapPct = quanto da distância até a faixa do feito ele anda, em vez de saltar para o piso dela.
 */
const PLAYER_POSTER_PACE = freezeDeep({ stepPct: [2, 5], gapPct: [10, 20] });
/**
 * Novo valor do cartaz do bando do jogador depois de um feito público. O primeiro cartaz segue a regra do mundo.
 * @param {number} current valor atual
 * @param {string} rank rank do feito
 * @param {number} r 0..1 (semente)
 */
function playerBountyAfterFeat(current, rank, r) {
  const cur = Math.max(0, Number(current) || 0);
  if (!cur) return bountyAfterPoster(0, rank, r);
  const band = BOUNTY_BANDS[String(rank || 'E').toUpperCase()] || BOUNTY_BANDS.E;
  const [lo, hi] = cur < band[0] ? PLAYER_POSTER_PACE.gapPct : PLAYER_POSTER_PACE.stepPct;
  const pct = (lo + (hi - lo) * (Number(r) || 0)) / 100 * paceRule().fameMult;
  const next = cur < band[0] ? cur + (band[0] - cur) * pct : Math.min(Math.max(band[1], cur), cur + (band[1] - band[0]) * pct);
  return roundBounty(Math.max(cur + 100000, next));
}

/** Atraso de notícia entre regiões (seção 14.4): mesma região 1 dia, Blues entre si 3, senão estimateNewsDelayDays. */
function newsDelayBetweenRegions(from, to) {
  if (from === to) return 1;
  const blue = (r) => /Blue$/.test(String(r || ''));
  if (blue(from) && blue(to)) return 3;
  const seaOf = (r) => blue(r) ? 'Mar do Leste' : (['Novo Mundo', 'Portal do Inferno', 'Inferno'].includes(r) ? 'Novo Mundo' : 'Grande Linha');
  const w = (typeof window !== 'undefined' && window.UVP_WORLD) ? window.UVP_WORLD : null;
  if (w && typeof w.estimateNewsDelayDays === 'function') return w.estimateNewsDelayDays(seaOf(from), seaOf(to));
  const order = { 'Mar do Leste': 0, 'Grande Linha': 1, 'Novo Mundo': 2 };
  const d = Math.abs(order[seaOf(from)] - order[seaOf(to)]);
  return d === 0 ? 1 : d === 1 ? 4 : 9;
}

/** Ilhas do atlas de base. O que se sorteia pela semente da campanha usa estas: ilha nova não muda a história de um save. */
function baseIslandsOfRegion(region) {
  return islandsOfRegion(region).filter(i => !i.ref);
}

/** Ilhas do atlas por região (só leitura; calculado uma vez). */
const _islandsByRegionMemo = new Map();
function islandsOfRegion(region) {
  if (typeof ALL_ISLANDS === 'undefined') return [];
  if (!_islandsByRegionMemo.size) ALL_ISLANDS.forEach(i => { const r = regionOfPlace(i); if (!_islandsByRegionMemo.has(r)) _islandsByRegionMemo.set(r, []); _islandsByRegionMemo.get(r).push(i); });
  return _islandsByRegionMemo.get(region) || [];
}

/**
 * Agenda dos marcos do Chapéu de Palha para uma semente: dia e ilha de cada um (função pura).
 * @returns {Array<{n: number, title: string, region: string, day: number, code: string|null}>}
 */
const _strawHatScheduleMemo = new Map();
function strawHatSchedule(seedKey) {
  const key = String(seedKey || 'uvp');
  if (_strawHatScheduleMemo.has(key)) return _strawHatScheduleMemo.get(key);
  const out = Object.freeze(buildStrawHatSchedule(key).map(m => Object.freeze(m)));
  _strawHatScheduleMemo.set(key, out);
  return out;
}
function buildStrawHatSchedule(seedKey) {
  const T = STRAW_HAT_TUNING;
  let day = T.firstDay;
  return STRAW_HAT_MILESTONES.map((m, i) => {
    if (i > 0) {
      const prev = STRAW_HAT_MILESTONES[i - 1];
      const span = T.daysByRegion[m.region] || T.daysByRegion['Grande Linha'];
      const rnd = npcRng('chapeu|' + String(seedKey || 'uvp') + '|' + m.n);
      day += span[0] + Math.floor(rnd() * (span[1] - span[0] + 1));
      if (prev.n === 18) day += T.trainingDays;
    }
    const isl = baseIslandsOfRegion(m.region);
    const code = isl.length ? isl[npcHash32('chapeu-ilha|' + String(seedKey || 'uvp') + '|' + m.n) % isl.length].code : null;
    return { n: m.n, title: m.title, region: m.region, outcome: m.outcome, day, code };
  });
}

/** "no Mar do Leste", "na Grande Linha", "nas Ilhas do Céu": a região com a preposição certa. */
/**
 * Regiões válidas de uma rota de bando ("Mar do Leste → Grande Linha", "Grande Linha (Entrada)"):
 * tira o detalhe entre parênteses e fica só com o que é região do mapa. Sem nenhuma, Mar do Leste.
 */
function seaRouteRegions(sea) {
  const out = String(sea || '').split('→').map(s => s.replace(/\([^)]*\)/g, '').trim()).filter(s => REGION_DIFFICULTY.regions[s]);
  return out.length ? out : ['Mar do Leste'];
}

function emRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grande Linha': 'na', 'Ilha dos Homens-Peixe': 'na', 'Ilhas do Céu': 'nas' }[r] || 'no';
  return prep + ' ' + r;
}

/** "do Mar do Leste", "da Grande Linha", "das Ilhas do Céu". */
function deRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grande Linha': 'da', 'Ilha dos Homens-Peixe': 'da', 'Ilhas do Céu': 'das' }[r] || 'do';
  return prep + ' ' + r;
}

/** "ao Mar do Leste", "à Grande Linha", "às Ilhas do Céu". */
function aRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grande Linha': 'à', 'Ilha dos Homens-Peixe': 'à', 'Ilhas do Céu': 'às' }[r] || 'ao';
  return prep + ' ' + r;
}

// ========
// ECONOMIA VIVA (Pacote V, etapa 3): preço de cada ilha nasce do mar, do tempo do dia, do bloqueio,
// dos choques (guerra, greve, destruição) e da falta de cada mercadoria. Funções puras: leem o
// estado sem escrever nada (também rodam nos espelhos de state.economy e portEcology, ao salvar).
// O dono do estoque e dos choques é UVP_ECON_ENGINE (state.enginesV6.econ, módulo 11).
// ========

/** Mercadorias do porto: chave do estoque, nome no mercado e preço-base por unidade no Mar do Leste. */
const ECONOMY_GOODS = Object.freeze([
  Object.freeze({ key: 'water', item: 'Água doce', base: 100 }),
  Object.freeze({ key: 'rations', item: 'Sal e conserva', base: 120 }),
  Object.freeze({ key: 'medicine', item: 'Ervas e remédios', base: 180 }),
  Object.freeze({ key: 'steel', item: 'Munição e ferro', base: 140 }),
  Object.freeze({ key: 'powder', item: 'Pólvora seca', base: 160 }),
  Object.freeze({ key: 'resin', item: 'Madeira e resina de casco', base: 250 })
]);

const ECONOMY_TUNING = Object.freeze({
  /** Falta e sobra: estoque igual ao de equilíbrio = 1; vazio = 1,6; cheio demais desce até 0,85. */
  scarcity: Object.freeze({ slope: 0.6, min: 0.85, max: 1.6 }),
  /** Parte da distância até o equilíbrio que o porto recupera por dia (pelo menos 1 unidade). */
  recoverPerDay: 0.15,
  /** Tempo do dia na região: o frete encarece; ciclone e tempestade também param a chegada de carga. */
  weatherMult: Object.freeze({ nevoeiro: 1.03, chuva: 1.0, vento_proa: 1.04, nevasca: 1.08, anomalia: 1.1, correnteza: 1.05, tempestade: 1.12, cinzas: 1.15, ciclone: 1.3 }),
  importsStopWeather: Object.freeze(['tempestade', 'ciclone']),
  /** Choque de evento numa ilha (seção de consequências): alta por gravidade, por alguns dias. */
  eventShock: Object.freeze({ minSeverity: 3, perSeverity: 0.02, max: 0.18, peaceMult: 0.96, daysPerSeverity: 2, maxDays: 14 }),
  /** Tipos de evento que são luta na ilha: gastam aço, pólvora e remédio do porto. */
  conflictKinds: Object.freeze(['guerra', 'conquista', 'combatente', 'levante', 'ataque', 'invasao', 'batalha']),
  conflictDrain: Object.freeze({ steel: 6, powder: 8, medicine: 5 }),
  /** Abastecimento do navio: quanto cada unidade comprada sobe (em pontos de %) e quanto cada compra leva. */
  provisions: Object.freeze({
    water: Object.freeze({ good: 'water', pctPerUnit: 1.5, gainPct: 18 }),
    supplies: Object.freeze({ good: 'rations', pctPerUnit: 1.5, gainPct: 15 })
  }),
  /** Variação de preço de um dia para o outro abaixo disso conta como estável. */
  trendThreshold: 0.02,
  /** Ilha destruída: o porto fecha e o pouco que sobra custa caro; o mar em volta recebe os refugiados. */
  destroyedMult: 2.5,
  refugeeShock: Object.freeze({ mult: 1.1, days: 14 })
});

/**
 * Estoque e taxas de partida de uma ilha comum do atlas (as ilhas de marco nascem no módulo 11).
 * Determinístico pelo número da ilha; impostos e fiscalização seguem o mar e o tipo da ilha.
 * O estoque de partida é também o equilíbrio para onde o porto volta.
 */
function econDefaultsFor(atlasIsl) {
  const sea = atlasIsl.sea || 'Mar do Leste';
  const n = Number(atlasIsl.id) || 1;
  const naval = atlasIsl.islandType === 'marinha' || atlasIsl.islandType === 'qg_marinha';
  const stocks = {
    water: 60 + ((n * 5) % 30),
    rations: 55 + ((n * 7) % 30),
    steel: 30 + ((n * 3) % 35),
    powder: 35 + ((n * 6) % 30),
    resin: 10 + ((n * 2) % 10),
    medicine: 30 + ((n * 4) % 25),
    alloy: 0,
    crystal: 0
  };
  return {
    locId: String(atlasIsl.locId || atlasIsl.code).toUpperCase(),
    code: atlasIsl.code,
    name: atlasIsl.name,
    sea,
    tariffPct: sea === 'Mar do Oeste' ? 6 : sea === 'Mar do Leste' ? 5 : sea === 'Novo Mundo' ? 14 : sea === 'Inferno' ? 0 : 9,
    inspectionRiskPct: naval ? 45 + (n % 20) : atlasIsl.islandType === 'sem_lei' ? 5 : 15 + ((n * 7) % 30),
    org003Presence: atlasIsl.islandType === 'sem_lei' ? 40 : 10 + ((n * 11) % 20),
    stocks,
    eq: Object.assign({}, stocks),
    shocks: []
  };
}

/** Multiplicador de falta de uma mercadoria (estoque contra o equilíbrio da ilha). */
function goodScarcityMult(stock, eq) {
  const t = ECONOMY_TUNING.scarcity;
  const e = Number(eq) || 0;
  if (e <= 0) return 1;
  const r = Math.max(0, Number(stock) || 0) / e;
  return Number(Math.max(t.min, Math.min(t.max, 1 + (1 - r) * t.slope)).toFixed(3));
}

/** Choque de evento numa ilha pela gravidade e pelo tipo (paz barateia). Null quando não pesa. */
function eventShockFor(kind, severity, day) {
  const t = ECONOMY_TUNING.eventShock;
  const sev = Math.max(1, Math.min(10, Number(severity) || 0));
  if (sev < t.minSeverity) return null;
  const peace = kind === 'paz';
  const mult = peace ? t.peaceMult : Number((1 + Math.min(t.max, sev * t.perSeverity)).toFixed(2));
  return { mult, fromDay: day, untilDay: day + Math.min(t.maxDays, sev * t.daysPerSeverity) - 1, war: ECONOMY_TUNING.conflictKinds.includes(kind) };
}

/** Registro de economia guardado de um lugar (sem criar). */
function econRecordIn(target, isl) {
  const isles = (((target || {}).enginesV6 || {}).econ || {}).islands || {};
  if (!isl) return null;
  const keys = [isl.locId, isl.code].filter(Boolean).map(k => String(k).toUpperCase());
  for (const k of keys) if (isles[k]) return isles[k];
  return null;
}

/**
 * Mercado de uma ilha num dia, com a conta aberta (para a tela, o narrador e os testes).
 * @param {object} target estado do jogo
 * @param {string|object} ref código, LOC-xxx ou nome (padrão: ilha atual)
 * @param {number} [dayOpt] dia das condições (tempo, bloqueio, choques); padrão: hoje
 * @param {boolean} [yesterdayStocks] usa o estoque do fim de ontem (para a tendência)
 * @returns {object|null}
 */
function islandMarketView(target, ref, dayOpt, yesterdayStocks) {
  const s = target || {};
  const v6 = s.enginesV6 || {};
  const today = (v6.worldSim && Number(v6.worldSim.day)) || Number(s.worldDay) || 1;
  const day = Number(dayOpt) || today;
  const slices = typeof UVP_SLICES !== 'undefined' ? UVP_SLICES : null;
  const isl = slices ? slices.findIsland(ref === undefined || ref === null ? s.islandCode : ref) : null;
  const stored = isl ? econRecordIn(s, isl) : ((v6.econ && v6.econ.islands && ref) ? v6.econ.islands[String(ref).toUpperCase()] : null);
  if (!isl && !stored) return null;
  const rec = stored || econDefaultsFor(isl);
  const sea = rec.sea || (isl && isl.sea) || 'Mar do Leste';
  const region = isl && typeof regionOfPlace === 'function' ? regionOfPlace(isl) : sea;
  const code = isl ? isl.code : (rec.code || rec.locId);
  const seedKey = String((s.meta && s.meta.campaignSeed) || 'uvp');
  // Ontem: o estoque guardado no começo do dia; antes do primeiro passo diário, o próprio equilíbrio.
  const stocks = yesterdayStocks ? (rec.prevStocks || rec.eq || rec.stocks) : rec.stocks;
  const eq = rec.eq || rec.stocks;

  const parts = [];
  const seaMult = typeof getSeaEconomyMultiplier === 'function' ? Number(getSeaEconomyMultiplier(sea)) || 1 : 1;
  parts.push({ label: 'Mar (' + sea + ')', mult: seaMult });
  const front = weatherFrontAt(region, day, seedKey);
  const wMult = ECONOMY_TUNING.weatherMult[front.kind] || 1;
  if (wMult !== 1) parts.push({ label: 'Tempo (' + WEATHER_KINDS[front.kind].label + ')', mult: wMult });
  const living = v6.living || {};
  const blk = (Array.isArray(living.blockades) ? living.blockades : []).find(b => b && b.region === region && b.fromDay <= day && b.untilDay >= day);
  if (blk) parts.push({ label: 'Bloqueio ' + deRegiao(region), mult: FACTION_TUNING.blockade.priceMult });
  const active = (x) => x && x.fromDay <= day && (x.untilDay === null || x.untilDay === undefined || x.untilDay >= day);
  const shocks = (Array.isArray(rec.shocks) ? rec.shocks : []).filter(active);
  shocks.filter(x => !x.goods).forEach(x => parts.push({ label: x.reason, mult: x.mult }));
  const regionShocks = ((v6.econ && Array.isArray(v6.econ.regionShocks)) ? v6.econ.regionShocks : []).filter(x => active(x) && x.region === region);
  regionShocks.forEach(x => parts.push({ label: x.reason, mult: x.mult }));
  // Reputação do bando com o dono da ilha (faccoes-e-bandos, 13.1): Hostil +25%, Aliada -15%.
  if (isl) {
    const ctl = (living.islandControl && living.islandControl[code]) || islandInitialController(isl);
    const sheet = FACTION_SHEETS.find(f => f.id === ctl.fac);
    const rep = living.playerRep ? Number(living.playerRep[ctl.fac]) : NaN;
    const standing = sheet && Number.isFinite(rep) ? factionStanding(rep) : null;
    if (standing && standing.priceMult !== 1) parts.push({ label: standing.label + ' com ' + sheet.nome, mult: standing.priceMult, standing: standing.id });
    // O que o povo desta ilha lembra do bando, gostem ou não dele os donos do lugar.
    const posture = islandPosture(islandReputationIn(s, isl)).posture;
    if (ISLAND_WELCOME[posture].priceMult !== 1) parts.push({ label: 'Ilha ' + posture.toLowerCase(), mult: ISLAND_WELCOME[posture].priceMult, posture });
  }
  const race = raceById(s.captainCanon && s.captainCanon.race);
  const raceMult = race.rules.prices[region] || race.rules.prices.rest || 1;
  if (raceMult !== 1) parts.push({ label: 'Como tratam um ' + race.name + ' aqui', mult: raceMult });
  const conditions = parts.reduce((m, p) => m * p.mult, 1);

  const goods = ECONOMY_GOODS.map(g => {
    const scarcity = goodScarcityMult(stocks[g.key], eq[g.key]);
    const own = shocks.filter(x => Array.isArray(x.goods) && x.goods.includes(g.key)).reduce((m, x) => m * x.mult, 1);
    return { key: g.key, item: g.item, stock: Math.round(Number(stocks[g.key]) || 0), eq: Math.round(Number(eq[g.key]) || 0), scarcity, shock: own, price: Math.max(1, Math.round(g.base * conditions * scarcity * own)) };
  });
  const scarcityMean = Number((goods.reduce((a, g) => a + g.scarcity, 0) / goods.length).toFixed(3));
  if (Math.abs(scarcityMean - 1) >= 0.005) parts.push({ label: scarcityMean > 1 ? 'Falta no porto' : 'Porto cheio', mult: scarcityMean });
  const effectiveMult = Number((conditions * scarcityMean).toFixed(2));
  const ranked = goods.slice().sort((a, b) => b.scarcity - a.scarcity);
  return {
    code, locId: rec.locId || (isl && isl.locId) || code, name: rec.name || (isl && isl.name) || code, sea, region, day,
    closed: Boolean(rec.closed), stored: Boolean(stored),
    weather: front.kind, blockade: Boolean(blk), war: shocks.some(x => x.war),
    parts, conditionsMult: Number(conditions.toFixed(3)), scarcityMult: scarcityMean, baseMult: seaMult, effectiveMult,
    goods, scarceGood: ranked[0].item, abundantGood: ranked[ranked.length - 1].item,
    tariffPct: rec.tariffPct, inspectionRiskPct: rec.inspectionRiskPct, org003Presence: rec.org003Presence, stocks: Object.assign({}, rec.stocks)
  };
}

/** Mercado com tendência (preço de hoje contra o de ontem) para cada mercadoria. */
function islandMarketWithTrend(target, ref) {
  const now = islandMarketView(target, ref);
  if (!now) return null;
  const prev = islandMarketView(target, ref, Math.max(1, now.day - 1), true);
  const thr = ECONOMY_TUNING.trendThreshold;
  now.goods.forEach((g, i) => {
    const p = prev ? prev.goods[i].price : g.price;
    const d = p ? (g.price - p) / p : 0;
    g.trend = d > thr ? 'subindo' : d < -thr ? 'caindo' : 'estável';
  });
  return now;
}

/** Leitura antiga state.economy: a lista do mercado da ilha atual. */
function economyListViewFor(target) {
  const m = islandMarketWithTrend(target);
  return m ? m.goods.map(g => ({ item: g.item, price: g.price, trend: g.trend, stock: g.stock })) : [];
}

/** Leitura antiga portEcology (05): índice, imposto e mercadorias da ilha atual. */
function portEcologyViewFor(target, field) {
  const m = islandMarketView(target);
  if (!m) return field === 'priceIndex' ? 1 : field === 'tariffPct' ? 5 : '';
  return m[field === 'priceIndex' ? 'effectiveMult' : field];
}

// ========
// CONSEQUÊNCIAS, RECOMPENSA E JORNAL (Pacote V, etapa 4). Funções puras e dados; o motor é
// UVP_LIVING_WORLD (módulo 11): recordDeed, cartazes BNT e edições do jornal numa lista só.
// ========

/**
 * Modelos do jornal e do cartaz: vêm do códex único (docs/lore/codex/mundo/jornal-modelos.md)
 * (scripts/test-pacote-v.mjs confere que o jogo lê os modelos do códex.)
 */
/** Congela o objeto e tudo dentro dele (deepFreezeSafe só congela o primeiro nível). */
function freezeDeep(obj) {
  if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  Object.freeze(obj);
  Object.keys(obj).forEach(k => freezeDeep(obj[k]));
  return obj;
}

const JOURNAL_MODELS = codexCongelar(codexColecao('JOURNAL_MODELS')[0]);

/**
 * Atos do capitão (faccoes-e-bandos.md 13.2 e jornal-e-cartazes.md 3.1). Para cada ato:
 * tipo de manchete (null: não vira jornal, só nota e boato), nota por facção quando ela fica
 * sabendo, povo da ilha (na hora, quem viu), passos de cartaz (feito público), choque de preço,
 * e se é derrota da Marinha (o Governo escreve de outro jeito). `discreto`: só a facção do balcão fica
 * sabendo (sem boato no cais nem nota do povo).
 */
const DEED_TYPES = freezeDeep({
  'vitoria-marinha': { tipo: 'vitoria-marinha', rep: { 'fac-mar': -10, 'fac-gov': -5, 'fac-mn': 2, 'fac-rev': 3 }, povo: 0, feat: 1, econ: 'combatente', marineDefeat: true, verdade: 'O bando de {capitao} venceu {oficial} em {ilha}.' },
  'afundar-navio-marinha': { tipo: 'vitoria-marinha', rep: { 'fac-mar': -20, 'fac-gov': -10, 'fac-mn': 5, 'fac-rev': 5 }, povo: 0, feat: 2, econ: 'batalha', marineDefeat: true, verdade: 'O bando de {capitao} afundou um navio da Marinha perto de {ilha}.' },
  'base-atacada': { tipo: 'base-atacada', rep: { 'fac-mar': -25, 'fac-gov': -15, 'fac-rev': 5 }, povo: -5, feat: 3, econ: 'guerra', marineDefeat: true, verdade: 'O bando de {capitao} atacou o posto da Marinha em {ilha}.' },
  'saque-mercante': { tipo: null, rep: { 'fac-mar': -12, 'fac-gov': -4, 'fac-mn': 3, 'fac-hun': -2 }, povo: 0, feat: 1, econ: 'ataque', marineDefeat: false, verdade: 'O bando de {capitao} saqueou um navio mercante de {ilha}.' },
  'fuga-prisao': { tipo: 'fuga-prisao', rep: { 'fac-mar': -15, 'fac-gov': -10, 'fac-rev': 3 }, povo: 0, feat: 2, econ: null, marineDefeat: true, verdade: 'O bando de {capitao} fugiu da cela em {ilha}.' },
  'salvamento': { tipo: 'salvamento', rep: { 'fac-mar': 5, 'fac-rev': 5 }, povo: 15, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} tirou civis do perigo em {ilha}.' },
  'libertar-ilha': { tipo: 'salvamento', rep: { 'fac-mar': -10, 'fac-gov': -15, 'fac-rev': 15 }, povo: 20, feat: 2, econ: 'paz', marineDefeat: false, verdade: 'O bando de {capitao} derrubou quem oprimia {ilha}.' },
  'ataque-civis': { tipo: 'ataque-civis', rep: { 'fac-mar': -5 }, povo: -20, feat: 1, econ: 'ataque', marineDefeat: false, verdade: 'O bando de {capitao} atacou gente comum em {ilha}.' },
  'briga': { tipo: null, rep: { 'fac-mar': -2 }, povo: -3, feat: 1, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} venceu uma briga em {ilha}.' },
  'entregar-procurado': { tipo: null, rep: { 'fac-mar': 10, 'fac-gov': 5, 'fac-hun': 5, 'fac-mn': -5, 'fac-rev': -5 }, povo: 0, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} entregou um procurado à Marinha em {ilha}.' },
  'contrato-cacador': { tipo: null, discreto: true, rep: { 'fac-hun': 10 }, povo: 0, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} cumpriu um contrato de caçador em {ilha}.' },
  'delatar-lacre': { tipo: null, rep: { 'fac-mar': 10, 'fac-gov': 5, 'fac-mn': -40 }, povo: 0, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} delatou uma célula do Lacre em {ilha}.' },
  'mercado-negro': { tipo: null, discreto: true, rep: { 'fac-mn': 3 }, povo: 0, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} comprou no mercado negro de {ilha}.' },
  'feito-tripulante': { tipo: null, rep: { 'fac-mar': -3 }, povo: 6, feat: 1, econ: null, marineDefeat: false, verdade: '{membro}, do bando de {capitao}, resolveu sem ajuda um problema do porto em {ilha}.' },
  'resgate-preso': { tipo: 'fuga-prisao', rep: { 'fac-mar': -15, 'fac-gov': -10, 'fac-rev': 5 }, povo: 0, feat: 2, econ: null, marineDefeat: true, verdade: 'O bando de {capitao} tirou um dos seus da cela da Marinha em {ilha}.' },
  // Clímax do arco 5: o cartaz e a manchete saem do próprio marco (UVP_ARCS), não daqui.
  'ato-contra-governo': { tipo: null, tag: 'ACT_AGAINST_WG', rep: { 'fac-mar': -30, 'fac-gov': -40, 'fac-rev': 15, 'fac-mn': 5 }, povo: 10, feat: 0, econ: 'guerra', marineDefeat: false, verdade: 'O bando de {capitao} desafiou o Governo Mundial diante de todos em {ilha}.' },
  // Pacto dos Corsários do Governo (WARLORD_RULES): a manchete da posse sai do próprio pacto.
  'aceitar-pacto': { tipo: null, rep: { 'fac-mar': 20, 'fac-gov': 30, 'fac-rev': -50 }, povo: -10, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} assinou o pacto do Governo Mundial em {ilha}.' },
  'recusar-pacto': { tipo: null, rep: { 'fac-gov': -5, 'fac-rev': 10 }, povo: 3, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} recusou o pacto do Governo Mundial em {ilha}.' },
  'romper-pacto': { tipo: null, rep: { 'fac-mar': -15, 'fac-gov': -30, 'fac-rev': 10 }, povo: 5, feat: 0, econ: null, marineDefeat: false, verdade: 'O pacto entre o Governo Mundial e o bando de {capitao} acabou.' },
  'avisar-procurado': { tipo: null, rep: { 'fac-mar': -10, 'fac-gov': -15, 'fac-rev': 10 }, povo: 3, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} avisou {oficial} de que o Governo vinha atrás dele.' },
  'arco1-fim': { tipo: 'arco1-fim', rep: {}, povo: 5, feat: 0, econ: null, marineDefeat: false, verdade: 'O bando de {capitao} deixou {ilha} com gente nova a bordo.' }
});

const DEED_TUNING = freezeDeep({
  /** Facção que não tem presença no mar do ato sabe pelo atraso de notícia até o mar dela mais perto. */
  enemyShare: 0.25,
  /** Reputação do mar (memória social) com o boato: parte do povo da ilha. */
  seaShare: 0.45,
  /** Passos de cartaz por feito público, dentro da faixa do rank do evento (playerBountyAfterFeat). */
  stepsPerFeat: 1,
  /** Chance (pela semente) do primeiro cartaz sair com erro da Marinha (7.4). */
  posterErrorPct: 25,
  /** Alcunha que o jornal dá quando o capitão junta este número de feitos públicos. */
  nicknameAtFeats: 3,
  /** Alcunhas do jornal pelo ato que mais pesou (texto do jogo, sem copiar obra). */
  nicknames: { 'vitoria-marinha': 'Quebra-Patrulha', 'afundar-navio-marinha': 'Afunda-Fragata', 'base-atacada': 'Tocha do Cais', 'fuga-prisao': 'Sem Grade', 'libertar-ilha': 'Mão Livre', 'ataque-civis': 'Saqueador', 'briga': 'Punho de Taverna' },
  /** Notícia de feito chega ao jornal no dia seguinte, no mínimo. */
  minPrintDelay: 1,
  /** Notícias guardadas em state.morgansNews (as que ainda não saíram nunca são cortadas). */
  maxNewsArchive: 60,
  /** Notícia que não coube em nenhuma edição por este número de dias sai da fila sem ser impressa. */
  staleDays: 7,
  /** Edições guardadas no registro. */
  editionsKept: 20,
  /** Cartazes acumulados antes do fim do arco 1 entram no primeiro cartaz até este teto de passos. */
  maxPendingSteps: 2,
  /** Versão do Governo quando a Marinha perde (seção 6: nunca "derrota"; recuo, incidente, operação). */
  governmentLines: Object.freeze({
    'vitoria-marinha': Object.freeze(['Incidente em {ilha}: patrulha recua de forma estratégica', 'Operação em andamento em {ilha}; Marinha reorganiza o posto']),
    'base-atacada': Object.freeze(['Posto de {ilha} atacado; {bando} é o principal suspeito', 'Ataque covarde ao posto de {ilha}; operação em andamento']),
    'fuga-prisao': Object.freeze(['Transferência de presos em {ilha} sofre incidente', 'Operação de recaptura em andamento em {ilha}'])
  })
});

/** Gravidade de um movimento do mundo (1 a 10) vira o peso de evento do jornal (5.1). */
function rankFromSeverity(severity) {
  const s = Math.max(1, Math.min(10, Number(severity) || 3));
  return s <= 2 ? 'E' : s === 3 ? 'D' : s === 4 ? 'C' : s === 5 ? 'B' : s === 6 ? 'A' : s === 7 ? 'S' : s === 8 ? 'SS' : 'SSS';
}

/** Tipo de notícia (seção 3) de cada passo de agenda que vira manchete (faccoes-e-bandos, 14.3). */
const MOVE_NEWS_TIPO = Object.freeze({
  PATRULHA: 'marinha-comando', CARTAZ: 'recompensa-sobe', BLOQUEIO: 'faccao-ataque', TOMADA: 'faccao-ataque',
  PACTO: 'faccao-tregua', RUPTURA: 'faccao-ataque', CACADA: 'caca-sobe', LEILAO: 'crime-comum',
  RECRUTAMENTO: 'bando-famoso', SABOTAGEM: 'faccao-ataque', PROPAGANDA: 'bando-famoso', LEVANTE: 'faccao-ataque',
  MARCO: 'bando-famoso'
});

/** Tipo de notícia dos eventos do Códex (EVT-001 a EVT-010) quando o Relógio Mundial dispara. */
const CODEX_EVENT_NEWS_TIPO = Object.freeze({
  'EVT-001': 'crime-comum', 'EVT-002': 'economia-preco', 'EVT-003': 'segredo-vazado', 'EVT-004': 'economia-preco',
  'EVT-005': 'crime-comum', 'EVT-006': 'aparicao-rara', 'EVT-007': 'caca-sobe', 'EVT-008': 'clima-desastre',
  'EVT-009': 'crime-comum', 'EVT-010': 'faccao-ataque'
});

/** Troca de palavra de jogo para palavra do mundo (regra 1): o jornal nunca imprime as proibidas. */
const PRESS_SAFE_WORDS = Object.freeze({ arco: 'trecho', 'nível': 'grau', rank: 'grau', HP: 'fôlego', 'missão': 'tarefa', porcentagem: 'parte', progresso: 'avanço', 'regressão': 'recuo', universo: 'mundo', 'dimensão': 'canto' });

/** Texto pronto para o papel: troca as palavras proibidas, sem códigos do Códex (LOC-001, NPC-004). */
function pressSafe(text) {
  let out = String(text || '');
  Object.keys(PRESS_SAFE_WORDS).forEach(w => { out = out.replace(new RegExp('(^|[^\\wÀ-ú])' + w + '(?=[^\\wÀ-ú]|$)', 'gi'), (m, pre) => pre + PRESS_SAFE_WORDS[w]); });
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Faixa de reputação do bando com uma facção (faccoes-e-bandos.md, 13.1). Hostil e Aliada são as
 * de getFactionPerk (preço +25% e -15% nos lugares da facção).
 */
const FACTION_STANDING = freezeDeep([
  { id: 'hostil', label: 'Hostil', min: -100, priceMult: 1.25, alert: 'alto' },
  { id: 'desconfiada', label: 'Desconfiada', min: -49, priceMult: 1, alert: 'normal' },
  { id: 'neutra', label: 'Neutra', min: -14, priceMult: 1, alert: 'normal' },
  { id: 'respeitada', label: 'Respeitada', min: 15, priceMult: 1, alert: 'normal' },
  { id: 'aliada', label: 'Aliada', min: 50, priceMult: 0.85, alert: 'baixo' }
]);
function factionStanding(score) {
  const s = Math.max(-100, Math.min(100, Math.round(Number(score) || 0)));
  let out = FACTION_STANDING[0];
  FACTION_STANDING.forEach(b => { if (s >= b.min) out = b; });
  return Object.assign({ score: s }, out);
}

/** Índice de fama (5.1) pela recompensa total do bando: a escala única de getCrewPhaseByBounty. */
function famaIndex(totalBounty) {
  return JOURNAL_MODELS.peso.fama[getCrewPhaseByBounty(totalBounty)] || 0;
}

/** Lugar na página pela soma de fama e peso do evento (seção 5.1). */
function newsPlacement(fama, rank) {
  const ev = JOURNAL_MODELS.peso.evento[String(rank || 'E').toUpperCase()] || 0;
  const peso = Math.max(0, (Number(fama) || 0) + ev);
  const row = JOURNAL_MODELS.peso.lugar.find(r => peso <= r.ate) || JOURNAL_MODELS.peso.lugar[JOURNAL_MODELS.peso.lugar.length - 1];
  return { peso, lugar: row.lugar };
}

/** Troca os campos {x} do modelo; campo sem valor some com o espaço em volta. */
function fillNewsTemplate(tpl, fields) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (fields && fields[k] !== undefined && fields[k] !== null && fields[k] !== '') ? String(fields[k]) : '').replace(/\s{2,}/g, ' ').trim();
}

/** O Governo não escreve "derrota": troca pelas palavras do Boletim (seção 6). */
function governmentPhrasing(text) {
  let out = String(text || '');
  Object.keys(JOURNAL_MODELS.substituicoesGoverno).forEach(w => { out = out.replace(new RegExp('\\b' + w + '\\b', 'gi'), JOURNAL_MODELS.substituicoesGoverno[w]); });
  return out.replace(/\bderrot\w*/gi, 'recuo');
}

/** Palavras de jogo que o jornal nunca escreve (regra 1). Devolve as que aparecem. */
function newsForbiddenWords(text) {
  const t = String(text || '');
  return JOURNAL_MODELS.palavrasProibidas.filter(w => new RegExp('(^|[^\\wÀ-ú])' + w + '([^\\wÀ-ú]|$)', 'i').test(t));
}

/** Valor por extenso pequeno para o cartaz ("trinta milhões"). Cobre os valores redondos do cartaz. */
function bountyInWords(v) {
  const n = Math.round(Number(v) || 0);
  const u = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const upTo999 = (x) => {
    if (x === 100) return 'cem';
    const parts = [];
    if (x >= 100) parts.push(c[Math.floor(x / 100)]);
    const r = x % 100;
    if (r) parts.push(r < 20 ? u[r] : d[Math.floor(r / 10)] + (r % 10 ? ' e ' + u[r % 10] : ''));
    return parts.join(' e ');
  };
  if (n === 0) return 'zero';
  const scales = [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']];
  const out = [];
  let rest = n;
  scales.forEach(([s, sing, plur]) => {
    const q = Math.floor(rest / s);
    if (!q) return;
    rest -= q * s;
    out.push(s === 1e3 && q === 1 ? 'mil' : upTo999(q) + ' ' + (q === 1 ? sing : plur));
  });
  if (rest) out.push(upTo999(rest));
  return out.join(out.length > 1 && rest && rest < 100 ? ' e ' : ' ');
}

/** Nome com o erro da Marinha (7.4): troca duas letras do meio do sobrenome. */
function misspellName(name) {
  const parts = String(name || '').split(' ');
  const i = parts.length - 1;
  const w = parts[i];
  if (w.length < 4) return parts.join(' ') + 'h';
  const k = Math.floor(w.length / 2);
  parts[i] = w.slice(0, k - 1) + w[k] + w[k - 1] + w.slice(k + 1);
  return parts.join(' ');
}

/** Rank do evento (5.1) que dá a faixa do cartaz, preso ao teto da região do ato. */
function deedRankIn(rank, region) {
  return clampRankToRegion(normalizeRankLabel(rank) || 'E', region);
}

/** Gravidade (2 a 9) de um ato pelo rank do evento: o choque de preço usa a mesma escala dos movimentos. */
function severityFromRank(rank) {
  return Math.max(2, rankIndex(String(rank || 'D').toUpperCase()) + 2);
}

/** Tipo de notícia de um evento de mundo pelo `kind` de propagateWorldEvent (módulo 09). */
const WORLD_KIND_NEWS_TIPO = Object.freeze({
  guerra: 'faccao-ataque', conquista: 'faccao-ataque', bloqueio: 'faccao-ataque', combatente: 'faccao-ataque',
  levante: 'faccao-ataque', ataque: 'faccao-ataque', invasao: 'faccao-ataque', batalha: 'faccao-ataque',
  marinha: 'marinha-comando', paz: 'faccao-tregua', economia: 'economia-preco', clima: 'clima-desastre', faccao: 'bando-famoso'
});

/** Cartazes que contam na recompensa total do bando (suspensa e dado como morto não contam). */
const POSTER_COUNTED_STATES = Object.freeze(['ativo', 'capturado']);

/** Leitura meta.totalBounty: soma dos cartazes do bando que valem hoje (dono: enginesV6.living.posters). */
function playerBountyViewFor(target) {
  const posters = (((target || {}).enginesV6 || {}).living || {}).posters || {};
  return Object.keys(posters).reduce((sum, k) => {
    const p = posters[k];
    return p && POSTER_COUNTED_STATES.includes(p.estado) ? sum + (Number(p.valor) || 0) : sum;
  }, 0);
}

/** Leitura worldSim.headlines: as notícias já entregues, da edição mais nova para a mais velha. */
function headlinesViewFor(target) {
  const list = Array.isArray((target || {}).morgansNews) ? target.morgansNews : [];
  return list.filter(n => n && n.scope === 'entregue')
    .slice()
    .sort((a, b) => (Number(b.deliveredDay) || Number(b.day) || 0) - (Number(a.deliveredDay) || Number(a.day) || 0) || (Number(b.peso) || 0) - (Number(a.peso) || 0))
    .slice(0, 24)
    .map(n => ({ id: n.id || null, day: n.day, mine: n.aboutPlayer === true, scope: n.originSea || 'mundo', source: n.source, text: n.headline, tipo: n.tipo || null, lugar: n.lugar || 'nota' }));
}

// ========
// PACOTE V, ETAPA 5: VIDA DAS PESSOAS (rotina por hora e maré, metas que terminam, agenda dos
// agentes antigos, 600 bandos e frutas no leilão). Só dados e funções puras; o motor é o módulo 11.
// ========

/**
 * Rotinas por hora. Cada bloco é [hora inicial, hora final (exclusiva), lugar]; o lugar é um papel de
 * PLACE_ROLE_IDS, 'casa' ou 'campo' (na ilha, fora dos lugares de cena) ou 'mar' (fora da ilha).
 * `tide`: com a maré num destes estados e dentro das horas, a pessoa está no mar.
 */
const NPC_ROUTINES = freezeDeep({
  pescador: { label: 'pesca', blocks: [[4, 12, 'porto'], [12, 15, 'comercio'], [19, 23, 'taverna']], tide: { states: ['cheia', 'vazante'], hours: [4, 18], at: 'mar' } },
  estivador: { label: 'carga do cais', blocks: [[6, 14, 'porto'], [14, 18, 'comercio'], [19, 24, 'taverna']] },
  marinheiro: { label: 'vida de bordo', blocks: [[5, 11, 'porto'], [11, 17, 'comercio'], [18, 24, 'taverna']] },
  barqueiro: { label: 'travessia', blocks: [[5, 8, 'porto'], [8, 16, 'porto'], [17, 22, 'taverna']], tide: { states: ['cheia', 'enchente'], hours: [8, 16], at: 'mar' } },
  taberneiro: { label: 'balcão', blocks: [[0, 2, 'taverna'], [10, 24, 'taverna']] },
  cozinheiro: { label: 'cozinha de cais', blocks: [[5, 10, 'porto'], [10, 15, 'comercio'], [17, 23, 'taverna']] },
  ambulante: { label: 'banca', blocks: [[6, 9, 'porto'], [9, 18, 'comercio'], [18, 21, 'porto']] },
  comerciante: { label: 'negócio', blocks: [[8, 18, 'comercio'], [19, 22, 'taverna']] },
  leiloeiro: { label: 'leilão', blocks: [[0, 2, 'beco'], [10, 17, 'comercio'], [20, 24, 'beco']] },
  oficio: { label: 'oficina', blocks: [[6, 18, 'oficio'], [19, 22, 'taverna']] },
  lavrador: { label: 'roça', blocks: [[5, 15, 'campo'], [15, 18, 'comercio'], [19, 21, 'taverna']] },
  mensageiro: { label: 'recados', blocks: [[7, 12, 'porto'], [12, 17, 'autoridade'], [17, 20, 'comercio']] },
  escriba: { label: 'papéis', blocks: [[8, 17, 'autoridade'], [17, 19, 'misterio']] },
  monge: { label: 'templo', blocks: [[5, 12, 'misterio'], [12, 14, 'comercio'], [14, 20, 'misterio']] },
  curandeiro: { label: 'cura', blocks: [[7, 12, 'comercio'], [12, 19, 'oficio']] },
  guarda: { label: 'guarda', blocks: [[6, 14, 'porto'], [14, 22, 'autoridade']] },
  autoridade: { label: 'gabinete', blocks: [[8, 18, 'autoridade'], [19, 21, 'taverna']] },
  faroleiro: { label: 'farol', blocks: [[0, 6, 'misterio'], [10, 14, 'comercio'], [18, 24, 'misterio']] },
  contrabandista: { label: 'contrabando', blocks: [[0, 4, 'beco'], [10, 16, 'porto'], [21, 24, 'beco']] },
  aposentado: { label: 'conversa de cais', blocks: [[8, 12, 'porto'], [16, 22, 'taverna']] },
  crianca: { label: 'brincadeira', blocks: [[8, 12, 'comercio'], [14, 18, 'porto']] },
  aprendiz: { label: 'aprendizado', blocks: [[7, 17, 'oficio'], [18, 21, 'taverna']] },
  estudioso: { label: 'estudo', blocks: [[8, 16, 'misterio'], [18, 22, 'taverna']] },
  capitao: { label: 'bando', blocks: [[0, 1, 'taverna'], [9, 13, 'porto'], [13, 18, 'comercio'], [19, 24, 'taverna']] },
  combatente: { label: 'treino e briga', blocks: [[0, 1, 'taverna'], [7, 12, 'oficio'], [12, 18, 'porto'], [19, 24, 'taverna']] },
  navegador: { label: 'cartas e ventos', blocks: [[6, 12, 'porto'], [12, 18, 'misterio'], [19, 23, 'taverna']] },
  vigia: { label: 'vigia', blocks: [[5, 10, 'porto'], [10, 18, 'misterio'], [20, 24, 'taverna']] },
  musico: { label: 'música', blocks: [[0, 2, 'taverna'], [10, 14, 'comercio'], [18, 24, 'taverna']] },
  morador: { label: 'dia comum', blocks: [[8, 12, 'comercio'], [18, 21, 'taverna']] }
});

/** Profissão do gerador (NPC_PROFESSIONS) → rotina. */
const PROFESSION_ROUTINE = Object.freeze({
  crianca: 'crianca', aprendiz: 'aprendiz', pescador: 'pescador', estivador: 'estivador', taberneiro: 'taberneiro',
  cozinheiro_cais: 'cozinheiro', ambulante: 'ambulante', tecelao: 'oficio', carpinteiro: 'oficio', ferreiro: 'oficio',
  lavrador: 'lavrador', mensageiro: 'mensageiro', escriba: 'escriba', monge: 'monge', curandeiro: 'curandeiro',
  guarda_cais: 'guarda', marinheiro_mercante: 'marinheiro', faroleiro: 'faroleiro', contrabandista: 'contrabandista',
  acougueiro: 'comerciante', barqueiro: 'barqueiro', aposentado: 'aposentado'
});

/** Classe de combatente → rotina. */
const CLASS_ROUTINE = Object.freeze({
  capitao: 'capitao', combatente: 'combatente', artilheiro: 'combatente', vigia: 'vigia', especialista: 'estudioso',
  timoneiro: 'navegador', navegador: 'navegador', medico: 'curandeiro', inventor: 'oficio', carpinteiro: 'oficio',
  cozinheiro: 'cozinheiro', musico: 'musico'
});

/** Ofício escrito à mão (banco de NPCs) → rotina, pela primeira palavra-chave que bate. */
const ROUTINE_KEYWORDS = Object.freeze([
  [/tenente|oficial|marinha|guarda|vigilante|comandante/, 'guarda'],
  [/tesour|magistr|escriv|juiz|governad|prefeit|coordenad/, 'autoridade'],
  [/leiloe/, 'leiloeiro'],
  [/comerci|mercad|negocia|vendedor|vendedora/, 'comerciante'],
  [/ferreir|forj|armeir|carpint|artes|inventor/, 'oficio'],
  [/m[eé]dic|curand|enfermei/, 'curandeiro'],
  [/monge|monja|abade|sacerd|templo/, 'monge'],
  [/cart[oó]graf|arque[oó]l|reitor|bibliot|estudios|pesquisad/, 'estudioso'],
  [/pescad/, 'pescador'],
  [/navega/, 'navegador'],
  [/taberne|estalaj|gar[cç]om/, 'taberneiro'],
  [/cozinh|caldo/, 'cozinheiro'],
  [/barque|balsa|remador|timoneir|piloto|barca[cç]a/, 'barqueiro'],
  [/^aprendiz|^ajudante/, 'aprendiz'],
  [/costur|tecel|encadern|lapid|polid|fundid|fabricante|consertad|remendad|torneir|montador|seleiro|revestid|construtor|curtid/, 'oficio']
]);

/** Lugar fora das cenas da ilha (casa, campo) e fora da ilha (mar). */
const NPC_AWAY_LABELS = Object.freeze({ casa: 'Em casa', campo: 'Nos campos', mar: 'No mar' });

/** id da profissão do gerador a partir do rótulo guardado no registro (ex.: 'pescadora' → 'pescador'). */
function npcProfessionIdOf(rec) {
  const raw = String((rec && rec.profession) || '').trim().toLowerCase();
  if (!raw) return null;
  const hit = NPC_PROFESSIONS.find(p => p.id === raw || p.m.toLowerCase() === raw || p.f.toLowerCase() === raw);
  return hit ? hit.id : null;
}

/**
 * Rotina de uma pessoa: a que a vida deu (rec.routineOverride, ex.: abriu banca), a do ofício, a da
 * palavra-chave do ofício escrito, a da classe ou a de morador.
 * @param {object} rec registro de state.npcs (ou agente)
 * @returns {string} chave de NPC_ROUTINES
 */
function npcRoutineIdOf(rec) {
  const r = rec || {};
  if (r.routineOverride && NPC_ROUTINES[r.routineOverride]) return r.routineOverride;
  if (r.ageGroup === 'crianca') return 'crianca';
  const profId = npcProfessionIdOf(r);
  if (profId && PROFESSION_ROUTINE[profId]) return PROFESSION_ROUTINE[profId];
  const bank = r.bankId ? npcBankById(r.bankId) : null;
  if (bank && bank.tags && bank.tags.includes('marinha')) return 'guarda';
  const text = (String(r.profession || '') + ' ' + String(r.role || '') + ' ' + String((bank && bank.profession) || '')).toLowerCase();
  const kw = ROUTINE_KEYWORDS.find(([re]) => re.test(text));
  if (kw && (r.kind === 'civil' || !r.classId)) return kw[1];
  if (r.classId && CLASS_ROUTINE[r.classId]) return CLASS_ROUTINE[r.classId];
  if (kw) return kw[1];
  return 'morador';
}

/** Onde a rotina põe alguém agora (função pura). */
function routineAt(routineId, minute, tide) {
  const rt = NPC_ROUTINES[routineId] || NPC_ROUTINES.morador;
  const hour = Math.floor((((Number(minute) || 0) % 1440) + 1440) % 1440 / 60);
  const tideState = tide && typeof tide === 'object' ? tide.state : tide;
  if (rt.tide && rt.tide.states.includes(tideState) && hour >= rt.tide.hours[0] && hour < rt.tide.hours[1]) return rt.tide.at;
  const block = rt.blocks.find(b => hour >= b[0] && hour < b[1]);
  return block ? block[2] : 'casa';
}

/**
 * Onde a pessoa está agora pela rotina, pela hora e pela maré (função pura).
 * @param {object} rec registro do NPC
 * @param {number} minute minuto do dia (0–1439)
 * @param {{state: string}|string} tide maré (tideAt)
 * @returns {{at: string, routine: string, away: boolean, offIsland: boolean, label: string}}
 */
function npcWhereAt(rec, minute, tide) {
  const routine = npcRoutineIdOf(rec);
  const at = routineAt(routine, minute, tide);
  const away = Boolean(NPC_AWAY_LABELS[at]);
  return { at, routine, away, offIsland: at === 'mar', label: away ? NPC_AWAY_LABELS[at] : at };
}

/**
 * Lugar da ilha para um papel. Ilha sem o lugar (ex.: sem Beco) usa o Porto.
 * @param {Array<{id: string, name: string, roleId: string}>} places islandPlaceSkeleton
 * @param {string} at papel
 */
function islandPlaceForRole(places, at) {
  const list = Array.isArray(places) ? places : [];
  return list.find(p => p.roleId === at) || list.find(p => p.roleId === 'porto') || list[0] || null;
}

/**
 * Ofícios do gerador que estão num lugar agora (o gerador de NPC tira daqui quem aparece na cena).
 * @param {string} at papel do lugar
 * @param {number} minute
 * @param {{state: string}|string} tide
 * @param {string} [ageGroup] filtra pela idade aceita no ofício
 * @returns {string[]} ids de NPC_PROFESSIONS
 */
function professionsAt(at, minute, tide, ageGroup) {
  return NPC_PROFESSIONS.filter(p => (!ageGroup || p.ages.includes(ageGroup))
    && routineAt(PROFESSION_ROUTINE[p.id] || 'morador', minute, tide) === at).map(p => p.id);
}

/** Movimento de um lugar pela hora e pela maré: quantos ofícios estão lá (porto cheio de manhã, taberna à noite). */
function placeBustleAt(at, minute, tide) {
  const n = professionsAt(at, minute, tide).length;
  return n === 0 ? 'vazio' : n <= 2 ? 'calmo' : n <= 4 ? 'movimentado' : 'cheio';
}

/**
 * Metas de vida. steps: passos para concluir; pct: chance de passo no dia; setbackPct: chance de recuo;
 * maxSetbacks e maxDays: quando a pessoa desiste; who: quem pode ter a meta; win/lose: o que acontece
 * no fim (o motor aplica). public: o fim vira conversa de cais.
 */
const NPC_GOALS = freezeDeep({
  pagar_divida: { label: 'Pagar uma dívida antiga', steps: 5, pct: 30, setbackPct: 12, maxSetbacks: 3, maxDays: 40, public: true, win: 'quita', lose: 'foge',
    who: { kind: 'civil', ages: ['jovem', 'adulto', 'idoso'], routines: ['pescador', 'estivador', 'marinheiro', 'barqueiro', 'ambulante', 'cozinheiro', 'oficio', 'lavrador', 'comerciante', 'taberneiro'] } },
  abrir_negocio: { label: 'Juntar dinheiro e abrir a própria banca', steps: 6, pct: 25, setbackPct: 10, maxSetbacks: 3, maxDays: 50, public: true, win: 'abre_banca', lose: 'desiste',
    who: { kind: 'civil', ages: ['jovem', 'adulto'], routines: ['ambulante', 'cozinheiro', 'oficio', 'pescador', 'estivador', 'lavrador'] } },
  mudar_de_ilha: { label: 'Juntar o preço da passagem e tentar a vida em outra ilha', steps: 4, pct: 25, setbackPct: 10, maxSetbacks: 3, maxDays: 40, public: true, win: 'muda', lose: 'desiste',
    who: { kind: 'civil', ages: ['jovem', 'adulto'], routines: ['marinheiro', 'barqueiro', 'estivador', 'aprendiz', 'mensageiro', 'lavrador'] } },
  virar_pirata: { label: 'Embarcar num navio pirata', steps: 5, pct: 20, setbackPct: 10, maxSetbacks: 2, maxDays: 45, public: true, win: 'pirata', lose: 'desiste',
    who: { kind: 'civil', ages: ['jovem'], routines: ['estivador', 'aprendiz', 'marinheiro', 'contrabandista', 'pescador', 'mensageiro'] } },
  treinar: { label: 'Treinar até ficar mais forte', steps: 6, pct: 30, setbackPct: 10, maxSetbacks: 3, maxDays: 60, public: false, win: 'rank', lose: 'desiste',
    who: { kind: 'combatente', procedural: true } },
  aprender_oficio: { label: 'Aprender o ofício de alguém mais velho', steps: 5, pct: 30, setbackPct: 8, maxSetbacks: 3, maxDays: 50, public: false, win: 'memoria', lose: 'desiste',
    who: { kind: 'civil', ages: ['crianca', 'jovem'], routines: ['crianca', 'aprendiz'] } },
  cuidar_familia: { label: 'Cuidar da família e da casa', steps: 4, pct: 35, setbackPct: 8, maxSetbacks: 4, maxDays: 40, public: false, win: 'memoria', lose: 'desiste',
    who: { kind: 'civil', ages: ['adulto', 'idoso'] } },
  proteger_porto: { label: 'Manter a ordem no porto', steps: 5, pct: 30, setbackPct: 10, maxSetbacks: 3, maxDays: 45, public: false, win: 'memoria', lose: 'desiste',
    who: { routines: ['guarda', 'autoridade'] } },
  missao: { label: 'Seguir a própria meta', steps: 6, pct: 25, setbackPct: 8, maxSetbacks: 99, maxDays: 999, public: false, win: 'memoria', lose: 'desiste',
    who: { bank: true } }
});

/**
 * Conversa de verdade (ADR 0035): alguém presente puxa um assunto do que está acontecendo ali, o capitão
 * responde com as próprias palavras e a pessoa reage conforme o jeito dela. Só regra; o estado mora em
 * enginesV6.npcWorld.talk (UVP_NPC_ENGINE).
 */
const TALK_RULES = freezeDeep({
  /** Cenas entre o fim de uma conversa e a próxima que alguém puxa. */
  gap: 3,
  /** Respostas do capitão numa conversa; atrito encerra antes. */
  turns: 2,
  /** Cenas até o mesmo assunto voltar (com outra pessoa) e até a mesma pessoa puxar outro. */
  topicRest: 18, personRest: 8,
  /** Assuntos guardados para não voltar na mesma ilha. */
  seenKept: 60,
  /** O que cada resposta muda de verdade. `hours` e `supplies` são custos. */
  effects: {
    nada: {}, laco: { relation: 1 }, atrito: { relation: -1, ends: true },
    ajuda: { relation: 1, hours: 3, supplies: 2, favor: 6 },
    mao: { relation: 1, hours: 2, goal: 1 },
    pista: { clue: true }, nome: { rumor: true },
    animo: { morale: 2, affinity: 2 }, azeda: { morale: -2, affinity: -2, ends: true }, escuta: { affinity: 1 }
  },
  /** Ofícios que fazem conta antes de ajudar. */
  sharp: ['comerciante', 'ambulante', 'taberneiro', 'contrabandista', 'leiloeiro']
});

/**
 * Falas das conversas. open = como a pessoa começa; cada resposta tem o que o capitão diz (say), o efeito
 * (TALK_RULES.effects) e o que ela devolve: [de bom humor, de poucas palavras, de quem faz conta].
 * {x} = o dado vivo do assunto, {manda} = quem manda na ilha, {cap} = o capitão, {ilha} = o lugar.
 */
const TALK_LINES = freezeDeep({
  problema: { open: ['{x} É só disso que se fala aqui.', 'Chegou em má hora. {x}', 'Se veio comprar, compra logo. {x}'], re: [
    { id: 'quem', fx: 'nada', say: ['Quem ganha com isso?', 'E quem manda aqui não faz nada?'], a: ['{manda} Falo baixo porque moro aqui.', 'Olha para o cais e vê quem tá sorrindo.', '{manda} Agora você sabe tanto quanto eu, e eu nem cobrei.'] },
    { id: 'ajudar', fx: 'ajuda', say: ['Me mostra onde dói. Eu ajudo.', 'Tenho dois braços sobrando. Por onde começa?'], a: ['Sério? Então segura naquela ponta. Ninguém de fora tinha segurado.', 'Fala menos e carrega.', 'De graça? Desconfio, mas aceito. Pega ali.'] },
    { id: 'frio', fx: 'atrito', say: ['Cada porto com o seu problema.', 'Não vim aqui para isso.'], a: ['É o que dizem todos os que passam. Boa viagem.', 'Então o cais é por ali.', 'Ainda não veio. Espera o preço chegar em você.'] }
  ] },
  chegada: { open: ['Barco novo. Deixa eu te contar uma coisa de {ilha}. {x}', 'Você olha para tudo como quem nunca pisou aqui. {x}', 'Primeira vez em {ilha}? {x}'], re: [
    { id: 'evitar', fx: 'nada', say: ['Quem eu devo evitar?', 'Em que calo eu não devo pisar por aqui?'], a: ['{manda} O resto é gente boa. Quase todo.', 'Eu, antes do café.', '{manda} E cuidado com quem oferece ajuda. Menos eu.'] },
    { id: 'nomes', fx: 'nome', say: ['E gente que valha a viagem, tem?', 'Me diz um nome que eu deva conhecer.'], a: ['Tem, sim. Chega mais que eu conto.', 'Um. Só vou falar uma vez.', 'Nome é mercadoria. Esse vai de amostra.'] },
    { id: 'desdem', fx: 'atrito', say: ['Já vi porto melhor.', 'Tá mais feio que na carta.'], a: ['E ele já viu gente mais educada.', 'Já vi barco melhor.', 'Então a água vai custar o dobro. É a vista.'] }
  ] },
  boato: { open: ['Não ria. {x}', 'Você, que anda pelo mar, me explica. {x}', 'Minha avó já contava, e continuam contando. {x}'], re: [
    { id: 'viu', fx: 'laco', say: ['E você, viu com os próprios olhos?', 'Conta direito. O que você viu?'], a: ['Vi. Uma vez só, e não dormi direito depois. Valeu por não rir.', 'Vi o bastante para não voltar lá.', 'Vi, e por um prato de sopa eu via de novo.'] },
    { id: 'quem-sabe', fx: 'nome', say: ['Quem sabe mais sobre isso?', 'Com quem eu falo para saber o resto?'], a: ['Comigo não é. Mas tem quem saiba.', 'Gente que não fala de graça.', 'Sei de um nome. Você fica me devendo uma cerveja.'] },
    { id: 'bebado', fx: 'atrito', say: ['Conversa de bêbado.', 'Isso é história para vender bebida.'], a: ['Eu não bebo. Mas tudo bem.', 'Vai lá, então. De noite.', 'E vendeu a sua? Não. Então a história é ruim mesmo.'] }
  ] },
  bando: { open: ['Ainda falam de vocês por aqui. {x}', 'Foi o seu bando, não foi? {x}', 'Eu estava aqui no dia. {x}'], re: [
    { id: 'assume', fx: 'laco', say: ['Foi a gente, sim.', 'Fui eu. E faria de novo.'], a: ['Pelo menos você não vira o rosto. Isso conta.', 'Eu sei. Queria ver se você dizia.', 'Assumir é raro. Vou contar a história com essa parte.'] },
    { id: 'falam', fx: 'nada', say: ['E falam bem ou falam mal?', 'O que o povo achou?'], a: ['Depende da rua. Na minha, {fama}.', 'Falam. {Fama}.', 'Para você, digo que {fama}. Para a Marinha, digo que não sei de nada.'] },
    { id: 'nega', fx: 'atrito', say: ['Você tá confundindo a gente com outro bando.', 'Não sei do que você tá falando.'], a: ['Eu vi a sua cara, {cap}. Mas tá bom.', 'Mentira curta. Anda no cais com ela.', 'Então a fama fica sem dono. Alguém pega.'] }
  ] },
  cartaz: { open: ['É você no cartaz. O desenho te deixou com cara de quem deve dinheiro.', 'Vi o seu rosto no muro antes de ver você. Valem {x} por essa cabeça.', 'Fala baixo. Tem um papel com a sua cara pregado na taverna, e quem lê faz conta.'], re: [
    { id: 'silencio', fx: 'laco', say: ['Você não me viu hoje.', 'Preciso de um favor: esquece o meu rosto.'], a: ['Rosto? Que rosto? Anda pela rua de trás, é mais escura.', 'Não vi. Some.', 'Minha memória é ruim. Ela melhora se você demorar.'] },
    { id: 'piada', fx: 'nada', say: ['Erraram o meu nariz. Vou reclamar.', 'Só isso? Achei que eu valesse mais.'], a: ['Ha! Erraram a orelha também. Não quis ofender.', 'Cresce que eles mudam.', 'Por esse preço ninguém larga o emprego. Ainda.'] },
    { id: 'ameaca', fx: 'atrito', say: ['Quer tentar a sorte?', 'Conta para alguém e a gente conversa de outro jeito.'], a: ['Eu só estava avisando. Da próxima vez, não aviso.', 'Não. Mas tem quem queira, e ele mora perto.', 'Ameaça não paga silêncio. Moeda paga.'] }
  ] },
  misterio: { open: ['Você anda perguntando de "{x}". Aqui pergunta corre mais que barco.', 'Sobre "{x}": tem gente que mudou de rua por causa disso.', 'Ouvi que você quer saber de "{x}". Por que alguém de fora se importa?'], re: [
    { id: 'conta', fx: 'pista', say: ['Ninguém quer contar direito. Você quer?', 'O que você sabe, e o que você só ouviu?'], a: ['Vem mais para cá. Isso eu vi.', 'Uma coisa só, e depois a gente não se conhece.', 'Sei de uma coisa. Da próxima vez, cobro.'] },
    { id: 'protege', fx: 'laco', say: ['Se isso te põe em perigo, não me conta.', 'Não precisa dizer nada. Só toma cuidado.'], a: ['Faz tempo que ninguém me diz isso. Toma cuidado você também.', 'Certo. Se eu mudar de ideia, acho você.', 'Ninguém me paga com cuidado. Gostei.'] },
    { id: 'aperta', fx: 'atrito', say: ['Fala logo. Eu não tenho o dia todo.', 'Sem rodeio. O que você sabe?'], a: ['Ah, é assim? Então agora ninguém fala.', 'A porta é atrás de você.', 'Pressa é cara. Você não tem para pagar.'] }
  ] },
  meta: { open: ['{x}'], re: [
    { id: 'falta', fx: 'laco', say: ['E falta muito?', 'Como anda isso?'], a: ['{falta} Ninguém tinha perguntado.', '{falta}', '{falta} Com um sócio ia mais rápido, só digo isso.'] },
    { id: 'ajudar', fx: 'mao', say: ['Hoje eu te dou uma mão.', 'Me diz o que fazer que eu faço.'], a: ['Então arregaça a manga. Hoje rende por dois.', 'Não precisa. Mas já que insiste, começa por ali.', 'Mão de graça eu nunca recusei. Vamos.'] },
    { id: 'larga', fx: 'atrito', say: ['Larga isso. Não vai dar em nada.', 'Com esse plano, você morre esperando.'], a: ['Pode ser. Mas é meu.', 'Ninguém te perguntou.', 'E o seu plano, {cap}? Tá dando em quê?'] }
  ] },
  amizade: { open: ['Olha quem voltou! Separei um peixe para vocês, e o gato ainda não achou.', 'Eu disse que você voltava. Perderam dinheiro apostando comigo.', 'Senta. Cara de mar a gente cura com sopa.'], re: [
    { id: 'novas', fx: 'nome', say: ['O que eu perdi enquanto estava fora?', 'Me atualiza. Quem apareceu, quem sumiu?'], a: ['Muita coisa, e uma que interessa a você.', 'Pouco. Mas ouvi um nome.', 'Para você, sem cobrar. Não espalha.'] },
    { id: 'ajudar', fx: 'mao', say: ['E você, do que precisa?', 'Minha vez. Tem serviço aí?'], a: ['De companhia e de um braço. Você trouxe os dois.', 'Aquilo ali, se não te pesar.', 'Cuidado com essa pergunta. Eu tenho uma lista.'] },
    { id: 'obrigado', fx: 'laco', say: ['Tem pouca gente que eu fico feliz de ver.', 'Senti falta dessa sua cara.'], a: ['Não fala assim que eu choro na sopa.', 'Come. Vai esfriar.', 'Bonito. A sopa continua custando uma história.'] }
  ] },
  magoa: { open: ['Você tem coragem de passar na minha frente.', 'Não precisa fingir que não me viu. Eu também vi você.', 'Achei que tinha ido embora. Fiquei feliz dois dias.'], re: [
    { id: 'desculpa', fx: 'mao', say: ['Eu errei com você. Deixa eu consertar.', 'Não vim brigar. Vim acertar.'], a: ['Consertar leva tempo. Começa hoje.', 'Palavra é fácil. Pega aquela caixa.', 'Desculpa aceita em serviço. Ali tem serviço.'] },
    { id: 'deixa', fx: 'nada', say: ['Tudo bem. Eu saio do seu caminho.', 'Não vou te pedir nada.'], a: ['Melhor assim. Por enquanto.', 'Ótimo.', 'Já é mais do que eu esperava.'] },
    { id: 'encara', fx: 'atrito', say: ['E vai fazer o quê?', 'Ainda nessa? Cresce.'], a: ['Nada. Lembrar.', 'Hoje, nada.', 'Cobrar. Um dia, com juros.'] }
  ] },
  crianca: { open: ['Você é pirata mesmo? Cadê o papagaio?', 'Minha mãe disse para não falar com pirata. Você conta como pirata?', 'Você não parece pirata. Pirata tem papagaio.'], re: [
    { id: 'brinca', fx: 'laco', say: ['O papagaio pediu demissão.', 'Só de manhã. À tarde eu sou gente.'], a: ['Mentira! ...É mentira, né?', 'Pirata não mente. Ah, mente, sim.', 'Me dá uma moeda que eu não conto para ninguém.'] },
    { id: 'pergunta', fx: 'nada', say: ['E você, o que vê aqui que os grandes não veem?', 'Quem manda nesta rua?'], a: ['O gato. E depois a dona da padaria.', 'Não posso falar. É segredo nosso.', 'Eu sei por onde se entra no armazém. Mas é caro.'] },
    { id: 'casa', fx: 'nada', say: ['Obedece a sua mãe.', 'Vai para casa. Aqui hoje não é lugar de brincar.'], a: ['Tá. Mas eu volto com a espada!', 'Você é igual à minha mãe.', 'Então tchau, pirata sem papagaio.'] }
  ] },
  // A bordo: quem puxa o assunto é alguém do bando.
  rumo: { sea: true, open: ['{x}. Você já decidiu o que a gente faz quando chegar?', 'Falta pouco para {x}, e ninguém me disse o plano.', 'Andam me perguntando o que tem em {x}. Eu inventei. Agora me conta a verdade.'], re: [
    { id: 'plano', fx: 'animo', say: ['Primeiro comida, depois ouvido, e briga só se sobrar tempo.', 'A gente desce junto, olha em volta e decide junto.'], a: ['Isso eu consigo explicar para os outros.', 'Serve.', 'Um plano em três partes. Vou cobrar as três.'] },
    { id: 'opina', fx: 'escuta', say: ['E você, o que faria?', 'Me diz o que você acha primeiro.'], a: ['Eu? Entrava devagar e deixava o barco virado para sair.', 'Pouca gente na rua, muita no barco.', 'Comprava antes de perguntar. Pergunta encarece tudo.'] },
    { id: 'cala', fx: 'azeda', say: ['Quando for a hora, eu aviso.', 'O plano é você remar.'], a: ['Certo. A gente descobre no susto, então.', 'Entendido.', 'Quem não sabe do plano não tem culpa quando ele falha. Anota.'] }
  ] },
  aperto: { sea: true, open: ['{x} Eu não queria ser quem vai dizer isso.', 'Contei de novo, com calma. {x}', 'Melhor você ouvir de mim. {x}'], re: [
    { id: 'divide', fx: 'animo', say: ['Corta a minha parte primeiro.', 'Então eu como por último. Todo mundo vai ver.'], a: ['Vão ver, sim. Eu faço questão.', 'Corto a minha também.', 'Isso vale mais que o barril. Não muito, mas vale.'] },
    { id: 'ideia', fx: 'escuta', say: ['O que dá para fazer hoje?', 'Você já pensou em alguma saída. Fala.'], a: ['Linha na água, pano na chuva e ninguém correndo no convés.', 'Parar de gastar. Hoje.', 'Parar na primeira terra que venda fiado. Ou que não esteja olhando.'] },
    { id: 'bronca', fx: 'azeda', say: ['E quem deixou chegar nisso?', 'Para de assustar os outros.'], a: ['Todo mundo. Você também, {cap}.', 'Já entendi.', 'Medo eu tenho é de quem não quer saber.'] }
  ] },
  noite: { sea: true, open: ['Não consigo dormir. Você também não, pelo visto.', 'O barco tá quieto demais. Quando é assim, eu penso em casa.', 'Apostei que você ronca. Perdi: você fala dormindo.'], re: [
    { id: 'conta', fx: 'animo', say: ['Fica. Eu conto uma história, você conta outra.', 'Senta aí. Me conta uma daquelas da sua terra.'], a: ['Então lá vai. A minha tem um limoeiro e um tio ladrão.', 'Tá. Mas a minha é curta.', 'Conto, mas muda o nome de todo mundo quando for repetir.'] },
    { id: 'pergunta', fx: 'escuta', say: ['O que tá te tirando o sono?', 'No que você anda pensando?'], a: ['No barulho de antes. Ou na falta dele. Bom que você perguntou.', 'Em casa. Passa.', 'No que eu deixei, e no que aquilo já deve estar valendo.'] },
    { id: 'dorme', fx: 'nada', say: ['Dorme. Amanhã o mar não vai ter pena.', 'Fecha os olhos e escuta a água.'], a: ['Tá. Boa noite.', 'Boa noite.', 'Cinco minutos. Depois você me deve cinco.'] }
  ] },
  ferida: { sea: true, open: ['Você tá mancando e achando que ninguém viu.', 'Isso aí precisa de pano limpo. Não foi pergunta.', 'Da última vez que você disse "não foi nada", faltou pano para todo mundo.'], re: [
    { id: 'aceita', fx: 'animo', say: ['Tá bom. Aperta de uma vez.', 'Você tem razão. Me ajuda aqui.'], a: ['Morde isto. E para de pedir desculpa.', 'Não se mexe.', 'Vou contar para os outros que você chorou.'] },
    { id: 'graca', fx: 'escuta', say: ['O outro ficou pior.', 'Foi a escada. A escada também se arrependeu.'], a: ['O outro não tem que levar este barco para casa.', 'Não ficou.', 'Vou mandar a conta do pano para a escada.'] },
    { id: 'recusa', fx: 'azeda', say: ['Cuida da sua vida.', 'Eu aguento. Volta para o serviço.'], a: ['A minha vida depende dessa sua perna, {cap}.', 'Como quiser.', 'Aguenta até não aguentar. Aí sobra para quem?'] }
  ] }
});

/** Como cada meta de gente comum (NPC_GOALS) é dita em voz alta. */
const TALK_GOALS = freezeDeep({
  pagar_divida: ['Devo para gente que não esquece. Trabalho de dia para pagar e de noite para comer.', 'Tem uma dívida com o meu nome. Mais velha que esse cais, e mais bem cuidada.'],
  abrir_negocio: ['Um dia esta esquina vai ter a minha banca. Já medi com passos.', 'Guardo moeda numa lata. Quando a lata encher, eu abro a minha própria porta.'],
  mudar_de_ilha: ['Quanto cobram por uma passagem para longe daqui? Não é para hoje. É para quando der.', 'Já me despedi desta ilha três vezes. Falta só o barco.'],
  virar_pirata: ['Eu sei dar nó. Três tipos. Falta um navio de bandeira preta que me queira.', 'Um dia eu embarco num navio de bandeira preta. Não conta para a minha família.'],
  treinar: ['Repara no meu braço daqui a um mês. Hoje ainda não.', 'Perdi para alguém que nem suou. Não vai acontecer de novo.'],
  aprender_oficio: ['Tô aprendendo um ofício. Já estraguei metade do material, mas a outra metade ficou boa.', 'Quem me ensina diz que eu levo jeito. Diz gritando, mas diz.'],
  cuidar_familia: ['Tem gente me esperando em casa, e é por isso que eu aguento este porto.', 'Lá em casa são cinco bocas e um teto com goteira. Hoje eu conserto a goteira.'],
  proteger_porto: ['Neste turno ninguém é roubado. Ontem foi. Hoje, não.', 'Eu conto os barcos que entram e as caras que descem. A sua eu já contei.']
});

/* =========================================================
   O PROBLEMA DE CADA ILHA (ADR 0036)
   Cada ilha do atlas já tem o seu problema escrito (currentConflict). Aqui ele vira uma história curta:
   o capitão pergunta, acha uma pista, escolhe um de três caminhos, e a ilha muda. Ou não pergunta, e ela muda sem ele.
   ========================================================= */
const TROUBLE_RULES = freezeDeep({
  /** Pontos para resolver. Caminho que combina com a pista vale mais; gente do ofício a bordo ajuda. */
  need: 3, right: 2, wrong: 1, craft: 1,
  /** Dias até a ilha se virar sozinha, contados da chegada do bando: o mínimo e quanto pode variar. */
  days: [12, 10],
  /** De cada cem problemas deixados para lá, quantos pioram. O resto se ajeita sem o bando. */
  worsePct: 55,
  solved: { standing: 8, fame: 1, supplies: 6 }, half: { standing: 2 },
  profit: { standing: -8, morale: -2, berries: 7000, hours: 3 },
  ask: { hours: 2 },
  /** Ilhas guardadas (as fechadas mais antigas saem primeiro). */
  kept: 60
});

/**
 * Tipos de problema, lidos do texto da ilha por troubleKindOf; o último pega o que não combina com nenhum.
 * ask = a pergunta que abre; ways = três caminhos, cada um certo para a sua pista; gain = o lucro que se pode tirar;
 * done, worse e alone = como a ilha fica se o bando resolve, se piora, se ela se vira sozinha.
 * {cap} = o capitão, {ilha} = o lugar, {foe} = quem aparece no caminho.
 */
const ISLAND_TROUBLES = freezeDeep([
  { id: 'doenca', title: 'Doença', match: /\bfebre|epidemi|\bdoenca|\bdoentes?\b|\badoec|\btosse|agua envenen|envenena a agua|desmaiar|contagi|sem cura|\ba cura\b/,
    ask: ['Perguntar quem adoeceu primeiro', 'Entrar na casa dos doentes e ouvir'],
    ways: [
      { clue: 'Quem bebe do poço de cima tá de pé. Quem bebe do de baixo tá de cama.', label: 'Fechar o poço e buscar água limpa com os moradores', cls: ['medico', 'cozinheiro'], hours: 6, supplies: 3, aim: 'Cortar a doença na água',
        ok: ['O poço amanhece com uma tábua pregada em cima e uma fila de baldes do outro lado da rua.', '{cap} carrega balde até perder a conta. De tarde, a primeira criança pede comida.'] },
      { clue: 'Os doentes trabalharam todos no mesmo armazém, na mesma semana.', label: 'Tirar a carga do armazém e queimar longe do vento', cls: ['artilheiro', 'inventor', 'medico'], hours: 5, aim: 'Acabar com o que adoece',
        ok: ['A fumaça sobe preta e vai para o mar. O dono da carga reclama até ver quem tá olhando.', 'Com pano molhado no rosto, {cap} leva caixa por caixa para a praia. Ninguém fica para ver queimar.'] },
      { clue: 'O remédio existe. Tá trancado, esperando o preço subir.', label: 'Cobrar o remédio de quem está guardando', cls: ['combatente', 'especialista'], hours: 2, foe: 'Guarda do remédio', aim: 'Pôr o remédio na mão de quem precisa',
        ok: ['A porta abre com um empurrão. Lá dentro tem frasco para três ilhas.', 'Com {foe} no chão, a chave aparece depressa. Os frascos saem dali em cesto de pão.'] }
    ],
    gain: { label: 'Vender remédio de bordo pelo triplo', text: 'Pagam sem pechinchar, e isso é o pior. Uma mulher conta as moedas duas vezes e fica com metade da dose.' },
    done: 'A doença recuou, e as janelas voltaram a abrir.', worse: 'A doença passou para a rua de cima, e já tem casa com tábua na porta.', alone: 'A doença foi embora do jeito que veio, e levou alguns.' },

  { id: 'fera', title: 'O que ronda a ilha', match: /\bdemoni|criatura|monstr|\bferas?\b|maldic|\bbesta\b|serpente|tubar[ao]|tubaroes|fantasm|\bhollow|\btitas?\b|espirit|assombr|aparic|\balmas\b|afogados|sombras|\bgriful|abomina|predador|\blobos?\b|\burso|\bdragao|kaiju|youkai|zumbi|cadaver|devora|akuma|\bcaca(?:r|ndo) (?:gente|moradores|peregrinos)/,
    ask: ['Perguntar quem viu de perto', 'Ver o último lugar onde apareceu'],
    ways: [
      { clue: 'Só aparece onde tem comida guardada. Não caça gente: caça despensa.', label: 'Deixar comida longe das casas e mudar o caminho dela', cls: ['cozinheiro', 'vigia'], hours: 6, supplies: 5, aim: 'Levar o perigo para longe',
        ok: ['Três noites de comida na ponta das pedras. Na quarta, ninguém ouve nada na vila.', '{cap} arrasta o cesto até onde a luz não chega e volta sem olhar para trás. Funciona.'] },
      { clue: 'O rastro sai sempre do mesmo buraco, e volta para ele antes do sol.', label: 'Fechar a passagem por onde aquilo entra', cls: ['carpinteiro', 'inventor', 'artilheiro'], hours: 7, aim: 'Trancar a porta certa',
        ok: ['Pedra, tronco e corrente. Do outro lado, alguma coisa bate a noite inteira e depois desiste.', 'A última pedra entra quando o sol encosta na água. O silêncio que vem depois é novo.'] },
      { clue: 'Tem pegada de bota ao lado do rastro. Alguém anda junto.', label: 'Pegar quem está guiando o perigo até a vila', cls: ['combatente', 'vigia'], hours: 3, foe: 'Quem soltava o perigo na vila', aim: 'Parar quem lucra com o medo',
        ok: ['No bolso de {foe} tinha a lista de quem ia pagar por proteção. Sem ninguém para guiar, aquilo não volta.', 'Quando {foe} cai, o resto debanda. O que rondava a vila vira as costas e vai embora.'] }
    ],
    gain: { label: 'Vender amuleto falso a quem está com medo', text: 'É corda com nó e um dente de peixe. Compram cinco antes do almoço, e um pai pergunta se serve para criança.' },
    done: 'Ninguém mais tranca a porta antes de escurecer.', worse: 'Agora aquilo aparece de dia, e duas famílias já foram embora.', alone: 'Uns caçadores de fora resolveram, e cobraram caro.' },

  { id: 'sumico', title: 'O que sumiu', match: /\bsumi(?:u|ram|sse|co)|\bsomem?\b|\broub|desaparec|\bfurt|levou (?:o|a|os|as|um|uma)\b|levando|sequestr|extravi|\bsaque|\bladr(?:ao|oes)|ninguem acha|nunca cheg|nao voltou|nao voltaram|esvazi/,
    ask: ['Perguntar quem estava lá por último', 'Refazer o caminho do que sumiu'],
    ways: [
      { clue: 'Não tem porta forçada. Quem fez isso tinha a chave.', label: 'Conversar com quem tem a chave, um por um', cls: ['especialista', 'musico', 'cozinheiro'], hours: 4, aim: 'Fazer alguém falar',
        ok: ['O quarto a sentar chora antes da pergunta. Era dívida, era medo, e era verdade.', '{cap} não acusa ninguém. Só fica em silêncio até alguém não aguentar mais.'] },
      { clue: 'Tem marca fresca no chão, indo para onde ninguém mora.', label: 'Seguir o rastro até o fim, sem lanterna', cls: ['vigia', 'navegador'], hours: 5, aim: 'Achar o esconderijo',
        ok: ['O rastro acaba num barracão que não tá em mapa nenhum. Lá dentro tá o que faltava.', '{cap} pisa onde já pisaram e chega sem fazer barulho. A ilha inteira procurava do lado errado.'] },
      { clue: 'Um barco pediu para sair fora de hora, e pagou para não perguntarem por quê.', label: 'Barrar o barco antes de ele sair', cls: ['combatente', 'timoneiro', 'artilheiro'], hours: 2, foe: 'Dono do barco apressado', aim: 'Não deixar sair da ilha',
        ok: ['{foe} cai em cima da própria lona, e a lona entrega o resto.', 'A amarra não chegou a sair do cais. No porão tava tudo, até o que ninguém tinha contado.'] }
    ],
    gain: { label: 'Cobrar adiantado para procurar, e não procurar', text: 'Pagam metade na hora, com nota e aperto de mão. {cap} dá duas voltas no quarteirão e volta com cara de quem tentou.' },
    done: 'O que faltava voltou, e quem levou teve de olhar na cara dos outros.', worse: 'Sumiu de novo, e agora vizinho desconfia de vizinho.', alone: 'Acharam sem ajuda. Ninguém conta onde estava.' },

  { id: 'estrago', title: 'O estrago', match: /\brach(?:ou|ar|aram|ad)|desab|desmoron|encalh|incendi|\bqueim(?:ou|aram|ad)|quebrou|quebrad|destrui|destroc|\btempestades?|entup|emperr|\bruiu|\bruir|inund|tremor|\bafund|vendava|ressaca|mare (?:subiu|brava)|erup|vulcao|\blava\b|soterr|deslizam|naufrag|arrebent|arranc(?:ou|aram) (?:o|a|os|as|meio)/,
    ask: ['Perguntar por que ninguém conserta', 'Olhar o estrago de perto com quem mora ali'],
    ways: [
      { clue: 'Madeira tem, ferramenta tem. Falta gente que levante peso.', label: 'Pôr o bando para trabalhar na obra', cls: ['carpinteiro', 'timoneiro', 'combatente'], hours: 8, supplies: 2, aim: 'Braço onde falta braço',
        ok: ['No fim do dia a viga tá no lugar e ninguém consegue fechar a mão.', '{cap} passa a tarde debaixo de uma tábua mais pesada que a conversa. Ela fica onde tem de ficar.'] },
      { clue: 'O conserto de sempre não aguenta. Já refizeram igual três vezes.', label: 'Desenhar um conserto diferente e mostrar como se faz', cls: ['inventor', 'carpinteiro', 'navegador'], hours: 6, aim: 'Não refazer o mesmo erro',
        ok: ['Riscam no chão, apagam, riscam de novo. O mestre da ilha olha, resmunga e manda fazer assim.', 'Um calço onde ninguém punha calço. De noite o mar bate, e dessa vez nada cede.'] },
      { clue: 'Tem corte de serra onde devia ter só quebrado. Alguém ajudou o azar.', label: 'Vigiar de noite e pegar quem serra', cls: ['vigia', 'combatente'], hours: 5, foe: 'Quem serrava de noite', aim: 'Parar quem estraga',
        ok: ['{foe} ainda tava com a serra na mão. Ganhava por dia de atraso.', 'Derrubam {foe} no meio do serviço. De manhã a serra aparece pendurada na praça.'] }
    ],
    gain: { label: 'Vender pelo dobro a madeira que o mar trouxe', text: 'A madeira era da ilha até ontem. Hoje tem preço, e quem perdeu o telhado paga.' },
    done: 'O conserto aguentou a primeira noite feia, e o resto ganhou pressa.', worse: 'O que estava rachado caiu, e levou mais um pedaço junto.', alone: 'Consertaram do jeito que deu. Ficou torto, mas ficou.' },

  { id: 'cobranca', title: 'Quem cobra', match: /pedagi|\btax[ao]|impostos?\b|\bcobr(?:a|am|ar|ando|aram|ou|anca|adores)\b|multa|tarifa|propina|suborn|tribut|dizimo|extor|protecao|agiot|\bdividas?\b|endivid|resgate|fianca|corrupt/,
    ask: ['Perguntar a quem o dinheiro chega', 'Acompanhar uma cobrança de longe'],
    ways: [
      { clue: 'São poucos. Parecem muitos porque todo mundo paga separado.', label: 'Juntar quem paga para ninguém pagar hoje', cls: ['musico', 'cozinheiro', 'especialista'], hours: 5, aim: 'Ninguém sozinho na porta',
        ok: ['Quando a cobrança chega, tem quarenta pessoas na mesma porta. Ninguém diz nada, e chega.', '{cap} bate de casa em casa. Na última, já vem gente atrás batendo junto.'] },
      { clue: 'O papel da cobrança tá errado. Quem assina não manda nada.', label: 'Ler o papel em voz alta na frente de todos', cls: ['navegador', 'especialista', 'inventor'], hours: 3, aim: 'Tirar a autoridade de quem não tem',
        ok: ['Três erros na primeira linha. Na segunda, alguém já tá rindo, e riso não paga conta.', '{cap} lê devagar, até a parte do nome. Ninguém conhece o nome. O papel vira embrulho de peixe.'] },
      { clue: 'Todo mundo tem medo de um só. O resto obedece porque também tem.', label: 'Esperar a cobrança e responder a ela', cls: ['combatente', 'artilheiro'], hours: 2, foe: 'Quem fazia a cobrança', aim: 'Acabar com o medo',
        ok: ['{foe} cai, e o saco de moedas abre no chão. Ninguém corre para pegar: cada um pega o seu.', 'Com {foe} sentado na poeira, os outros descobrem que têm coisa para fazer em casa.'] }
    ],
    gain: { label: 'Oferecer o bando para cobrar também', text: 'O trabalho é ficar de braço cruzado atrás de quem cobra. Um velho paga olhando para {cap}, não para eles.' },
    done: 'Hoje ninguém passou recolhendo, e o pão baixou.', worse: 'A cobrança dobrou, e quem não pagou amanheceu sem porta.', alone: 'Quem cobrava brigou pela divisão e foi embora. Ninguém sentiu falta.' },

  { id: 'falta', title: 'O que falta', match: /\bfalt(?:a|ou|am|aram)\b|escass|\bacab(?:ou|aram|ando)\b|encarec|apodrec|\bprecos?\b|\bcaros?\b|\bseca\b|\bsec(?:ou|aram)\b|\bfome\b|estoque|desabastec|racion|inflacion|inflacao|custos?\b|vazi[ao]s?\b|\bpraga|caruncho|(?:sem|nao chega) (?:pao|agua|comida|sal|carga|madeira|corda|ferro|lenha|oleo)|fila de espera|atras(?:o|ando|ados|ou)\b/,
    ask: ['Perguntar o que acabou primeiro', 'Olhar a prateleira vazia e fazer a conta'],
    ways: [
      { clue: 'O armazém do fundo tem cadeado novo e rato gordo.', label: 'Abrir o armazém de quem está segurando a carga', cls: ['combatente', 'especialista'], hours: 2, foe: 'Vigia do armazém', aim: 'Soltar o que está preso',
        ok: ['O cadeado era novo, a dobradiça não. Tinha saco até o teto.', 'Com {foe} fora do caminho, a porta abre e o cheiro de comida guardada conta o resto.'] },
      { clue: 'A carga existe, só que parou no meio do caminho. Ninguém quer buscar.', label: 'Ir buscar a carga parada', cls: ['navegador', 'timoneiro', 'vigia'], hours: 8, aim: 'Trazer o que ficou no caminho',
        ok: ['A carroça volta rangendo, e na entrada da vila já tem gente para empurrar.', '{cap} volta com a noite nas costas e o peso de dez viagens. Ninguém pergunta o preço antes de ajudar.'] },
      { clue: 'Dava para todos, se não fosse cada um guardar por medo.', label: 'Repartir o que o bando tem e montar uma fila só', cls: ['cozinheiro', 'medico', 'musico'], hours: 4, supplies: 8, aim: 'Acabar com o medo de faltar',
        ok: ['Uma panela só, na praça. Depois da terceira concha, alguém volta de casa com um saco escondido.', '{cap} põe a comida do bando na mesa primeiro. Aí aparece a dos outros.'] }
    ],
    gain: { label: 'Comprar o pouco que resta e revender amanhã', text: 'De manhã custa dez, de noite custa trinta. Quem vendeu de manhã tá na fila de noite.' },
    done: 'A prateleira não tá cheia, mas ninguém mais esconde pão.', worse: 'Agora falta até o que sobrava, e a fila começa de madrugada.', alone: 'Um barco atrasado chegou e salvou a semana.' },

  { id: 'briga', title: 'Os dois lados', match: /gangue|faccao|faccoes|rivais|rivalidad|\bbrig(?:a|as|am|ando)\b|disput|\bguerra|duelo|motim|revolt|\bcombates?\b|conflito|\bfaca\b|tensao|tensoes|\bacus(?:a|am|ou|ando)|acusac|\bambos|discut|dividid|vinganc|rebel|confront|escaram|cartel|carteis|dois (?:lados|bandos|clas|mestres)|trocas? de tiros|trocam tiros|torneio|emboscada|a cidade alta|plebe/,
    ask: ['Ouvir um lado, atravessar a rua e ouvir o outro', 'Perguntar quem começou, e ver quem desvia o olho'],
    ways: [
      { clue: 'Os dois contam a mesma ofensa, e nenhum dos dois estava lá.', label: 'Achar quem contou a mentira primeiro', cls: ['vigia', 'especialista', 'musico'], hours: 5, aim: 'Desfazer o começo da briga',
        ok: ['A história passou por sete bocas. Na sétima, a pessoa fica vermelha e pede água.', '{cap} volta com um nome e diz na frente dos dois. O silêncio é de vergonha, e vergonha serve.'] },
      { clue: 'No fundo é por uma coisa pequena: a mesma porta, a mesma hora, o mesmo poço.', label: 'Sentar os dois lados na mesma mesa', cls: ['cozinheiro', 'musico', 'medico'], hours: 5, supplies: 3, aim: 'Um acordo que caiba no papel',
        ok: ['Ninguém come até a segunda hora. Na terceira, já discutem quem fica com a manhã e quem fica com a tarde.', '{cap} tira as armas da mesa e põe pão. Demora, mas pão demora menos que enterro.'] },
      { clue: 'Os dois já tinham parado uma vez. Alguém foi lá e recomeçou.', label: 'Tirar do meio quem vive de atiçar', cls: ['combatente', 'artilheiro'], hours: 2, foe: 'Quem atiçava a briga', aim: 'Apagar o pavio',
        ok: ['Caído, {foe} olha para os dois lados, e nenhum dos dois ajuda a levantar.', 'Sem {foe} gritando no meio, dá para ouvir que os dois querem a mesma coisa.'] }
    ],
    gain: { label: 'Vender arma para os dois lados', text: 'O mesmo caixote, dois fregueses, dois preços. Os dois agradecem, e isso não cai bem no estômago.' },
    done: 'Os dois lados ainda não se gostam, mas já dividem a rua.', worse: 'Teve sangue na praça, e agora ninguém sabe mais pelo que era.', alone: 'Cansaram. Um lado se mudou para a outra ponta da ilha.' },

  { id: 'captura', title: 'Quem veio buscar gente', match: /cacador(?:es)? de (?:gente|despert|cabec|elite|recompensa|pessoas|mutant|maldic|reliquia)|captur|recrut|arrancam?\b|arrastando|com (?:correntes?|redes?|listas?|mandados)|mandados?|\bdespert[oa]s?|escond(?:e|em) (?:os|as|seus|suas|quem)|entregar (?:qualquer|quem|os|as|o)|desembarcaram|\bdons?\b|\btalentos?\b|leva(?:m)? a forca/,
    ask: ['Perguntar quem eles procuram', 'Contar quantos são e onde dormem'],
    ways: [
      { clue: 'A lista tem só três nomes, e ninguém foi avisado.', label: 'Tirar da vila quem está na lista, de noite', cls: ['navegador', 'timoneiro', 'vigia'], hours: 5, supplies: 2, aim: 'Ninguém para levar',
        ok: ['De manhã batem em três portas, e as três dão em cama arrumada.', 'Vai um por vez, com o sapato na mão. {cap} fica por último e apaga a pegada.'] },
      { clue: 'Eles não conhecem a ilha. Andam para onde alguém aponta.', label: 'Espalhar uma pista falsa até a outra ponta da ilha', cls: ['musico', 'especialista', 'cozinheiro'], hours: 4, aim: 'Mandar o perigo para o lado errado',
        ok: ['Cinco pessoas contam a mesma mentira com palavras diferentes. Eles saem correndo atrás dela.', 'Uma criança jura que viu, chora e tudo. Depois pede a maçã que {cap} prometeu.'] },
      { clue: 'Os outros só vieram pelo pagamento. Quem paga tá aqui.', label: 'Ir direto em quem está pagando', cls: ['combatente', 'artilheiro'], hours: 2, foe: 'Quem pagava pela captura', aim: 'Acabar com o pagamento',
        ok: ['Sem {foe} não tem pagamento, e sem pagamento ninguém fica para a janta.', 'As correntes ficam no cais, ao lado de {foe}. Alguém joga todas na água.'] }
    ],
    gain: { label: 'Vender um nome da lista', text: 'É só um nome, dito baixo. Eles agradecem com educação, e a porta azul da rua de baixo não abre mais.' },
    done: 'Quem estava escondido voltou a abrir a janela.', worse: 'Levaram dois na maré da manhã. Agora ninguém diz o próprio nome.', alone: 'Foram embora com as mãos vazias e a conta da taverna aberta.' },

  { id: 'ordem', title: 'A ordem de cima', match: /marinha|governo|\boficia(?:l|is)\b|patrulh|\bguardas?\b|guarni|fardas|soldad|proib|\bfech(?:ou|ada|ado|aram|am|ando)\b|tranc|bloque|recrut|intimid|amea[cn]|\bordens?\b|decret|tiran|nobres?\b|fidalgo|\brei\b|rainha|conselho|comandante|sargento|almirante|interdit|\brecus|expuls|revist|confisc|retid|prend|\bpres[oa]s?\b|\bimp(?:os|oe)\b|mercenari|capanga|exige|exigem|exigindo|arrastando|a forca/,
    ask: ['Perguntar quem deu a ordem, e quando', 'Ver quem a ordem protege'],
    ways: [
      { clue: 'Quem deu a ordem nem tá mais na ilha. Continuam cumprindo por costume.', label: 'Levar a pergunta até a porta de quem manda', cls: ['especialista', 'navegador'], hours: 4, aim: 'Fazer alguém assinar ou desistir',
        ok: ['De porta em porta, ninguém assume. Na última, a ordem já é só um papel sem dono.', '{cap} pede para ver a assinatura. Procuram até de noite, e de manhã o aviso não tá mais no muro.'] },
      { clue: 'É medo, não é maldade. Alguma coisa aconteceu antes, e ninguém quer de novo.', label: 'Ficar de vigia com eles e provar que dá para afrouxar', cls: ['vigia', 'timoneiro', 'combatente'], hours: 8, aim: 'Trocar medo por confiança',
        ok: ['Uma noite inteira no portão, e nada acontece. De manhã é o próprio guarda quem levanta a tranca.', '{cap} divide o turno e o café. Lá pelas quatro, alguém conta o que aconteceu da outra vez.'] },
      { clue: 'A ordem acaba onde acaba a sombra de uma pessoa só.', label: 'Encarar quem faz a ordem valer', cls: ['combatente', 'artilheiro'], hours: 2, foe: 'Quem fazia a ordem valer', aim: 'Tirar a força da ordem',
        ok: ['Com {foe} no chão, a ordem perde a voz. Alguém abre uma janela só para testar.', 'Ninguém bate palma quando {foe} cai. Mas uma porta abre, depois outra.'] }
    ],
    gain: { label: 'Vender passagem por cima da ordem', text: 'Passa quem paga, e quem paga passa de cabeça baixa. Os que ficam olham bem para o rosto de {cap}.' },
    done: 'A ordem ainda tá escrita, mas ninguém mais para na linha.', worse: 'A ordem ganhou mais três linhas e uma corrente no portão.', alone: 'A ordem caiu sozinha quando trocaram o turno.' },

  { id: 'segredo', title: 'O que ninguém explica', match: null,
    ask: ['Perguntar o que ninguém está dizendo', 'Pagar um café para quem fala pouco'],
    ways: [
      { clue: 'Todo mundo repete a mesma frase, palavra por palavra. Isso se ensina.', label: 'Achar de onde saiu essa história', cls: ['especialista', 'musico', 'navegador'], hours: 4, aim: 'Chegar em quem contou primeiro',
        ok: ['A história anda para trás de boca em boca, até uma porta que não queria abrir.', '{cap} pergunta a uma criança. Criança não decorou a parte de mentir.'] },
      { clue: 'Uma pessoa viu, e desde então não sai de casa.', label: 'Sentar na porta de quem viu e esperar', cls: ['medico', 'cozinheiro', 'musico'], hours: 6, supplies: 2, aim: 'Ganhar a confiança de quem sabe',
        ok: ['Na segunda xícara a porta abre um dedo. Na terceira, abre inteira.', '{cap} fala de qualquer outra coisa por duas horas. Aí, do nada, a pessoa conta.'] },
      { clue: 'Tem um lugar que desviam sem perceber. Até o cachorro desvia.', label: 'Ir ao lugar de onde todos desviam', cls: ['vigia', 'inventor', 'carpinteiro'], hours: 5, aim: 'Ver em vez de ouvir',
        ok: ['Não era o que diziam. Era pior de explicar e mais fácil de resolver.', '{cap} vai, olha, mexe no que tinha de mexer e volta com barro até o joelho. O cachorro passa a ir junto.'] }
    ],
    gain: { label: 'Cobrar para contar uma explicação inventada', text: 'Era para ser mentira pequena. De tarde já tem gente fazendo plano em cima dela.' },
    done: 'Agora todo mundo sabe o que era, e o lugar parece menor e melhor.', worse: 'O que ninguém explicava aconteceu de novo, maior.', alone: 'O assunto morreu. Ninguém explicou, e pararam de perguntar.' }
]);

/** Linhas que servem a qualquer problema. {quem} = quem do bando ajudou. */
const TROUBLE_LINES = freezeDeep({
  ask: ['{cap} para no meio da rua e presta atenção.', '{cap} compra uma fruta que não queria, só para puxar assunto.', '{cap} senta na beira do poço e espera alguém falar primeiro.'],
  go: ['{cap} chama quem está perto e vai.', '{cap} dobra a manga e não faz discurso.', '{cap} vai na frente, sem olhar quem vem atrás.', '{cap} aponta o lugar, e o bando já está andando.'],
  count: ['{cap} olha em volta e faz a conta.', '{cap} espera a rua esvaziar.'],
  lead: ['{cap} pergunta, e a resposta vem baixa:', 'Demora, mas alguém fala:', 'Uma pessoa olha para os lados antes de responder:'],
  weak: ['Ajuda, mas não era isso que apertava.', 'Melhora um canto da história. O resto continua igual.', 'Agradecem, e mesmo assim ninguém relaxa.', 'É trabalho bem feito no lugar errado.'],
  craft: ['{quem} faz a parte que ninguém mais ali sabia fazer.', 'Sem {quem}, ia levar o dobro.', '{quem} olha uma vez e já sabe por onde começar.'],
  foe: ['{foe} não queria conversa.', '{foe} estava esperando alguém vir.', 'No caminho, {foe} larga o que fazia e vem.'],
  thanks: ['Ninguém faz discurso. Aparece um saco de comida no cais, sem bilhete.', 'Não tem festa. Tem um aceno de cabeça de gente que ontem virava o rosto.', 'Pagam com o que têm, e o que têm é comida.'],
  half: ['Não ficou resolvido. Ficou menor, e já é alguma coisa.', 'O bando fez o que sabia. O resto vai ter de ser da ilha.']
});

/** Tipo do problema escrito numa ilha: o que mais aparece no texto; empate fica com o primeiro da lista. @param {string} text currentConflict */
function troubleKindOf(text) {
  const plain = String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!plain) return null;
  const score = ISLAND_TROUBLES.map(k => (k.match ? new Set(plain.match(new RegExp(k.match.source, 'g')) || []).size : 0));
  const best = Math.max(...score);
  return best ? ISLAND_TROUBLES[score.indexOf(best)] : ISLAND_TROUBLES[ISLAND_TROUBLES.length - 1];
}

const NPC_GOAL_TUNING = freezeDeep({
  /** Dias sem meta depois que uma termina (a pessoa respira antes da próxima). */
  restDays: 3,
  /** Metas terminadas guardadas no registro. */
  historyKept: 4,
  /** Tempo ruim que segura quem trabalha no mar. */
  badSeaWeather: ['tempestade', 'ciclone', 'nevasca', 'anomalia'],
  seaRoutines: ['pescador', 'marinheiro', 'barqueiro', 'estivador'],
  tradeRoutines: ['ambulante', 'comerciante', 'cozinheiro', 'taberneiro', 'oficio', 'leiloeiro'],
  /** Multiplicadores da chance de passo. */
  badWeatherMult: 0.4,
  islandShockMult: 0.6,
  /** Evento grave na ilha (severidade) dá um recuo na meta de quem mora lá. */
  eventSetbackSeverity: 7,
  /** O que a pessoa viu do bando mexe na relação: povo do ato a partir destes valores (DEED_TYPES). */
  witnessGoodAt: 10,
  witnessBadAt: -10,
  witnessKept: 6,
  /** Quem acabou de ser encontrado fica no lugar do encontro por este tempo (a cena); depois, a rotina. */
  metStayMinutes: 120
});

/** A meta serve para essa pessoa? */
function npcGoalFits(goalId, rec) {
  const g = NPC_GOALS[goalId];
  if (!g) return false;
  const w = g.who;
  const isBank = Boolean(rec.bankId);
  if (w.bank) return isBank;
  if (isBank) return false;
  if (w.kind && w.kind !== (rec.kind === 'civil' ? 'civil' : 'combatente')) return false;
  if (w.procedural && rec.procedural === false) return false;
  if (w.ages && rec.ageGroup && !w.ages.includes(rec.ageGroup)) return false;
  if (w.routines && !w.routines.includes(npcRoutineIdOf(rec))) return false;
  return true;
}

/**
 * Meta nova para uma pessoa, pela semente, pelo id e pelo dia (função pura).
 * Figura do banco tem a própria meta (o papel dela); combatente procedural treina; civil pela idade e ofício.
 * @returns {{id: string, label: string, startDay: number, progress: number, setbacks: number, steps: number}}
 */
function npcGoalFor(rec, seed, day) {
  const fits = Object.keys(NPC_GOALS).filter(id => npcGoalFits(id, rec));
  const pool = fits.length ? fits : [rec.kind === 'civil' ? 'cuidar_familia' : 'treinar'];
  const rnd = npcRng(String(seed || '') + '|meta|' + rec.id + '|' + day);
  const id = pool[Math.floor(rnd() * pool.length) % pool.length];
  const g = NPC_GOALS[id];
  const bank = rec.bankId ? npcBankById(rec.bankId) : null;
  const label = id === 'missao' && bank ? String(bank.role || g.label) : g.label;
  return { id, label, startDay: Number(day) || 1, progress: 0, setbacks: 0, steps: g.steps };
}

/**
 * Um dia de meta (função pura). ctx.badWeather segura quem é do mar; ctx.islandShock (bloqueio, choque
 * de preço) segura quem vive de comércio; ctx.forcedSetback é recuo de evento grave na ilha.
 * @param {{id: string, startDay: number, progress: number, setbacks: number}} goal
 * @param {object} rec
 * @param {{seed: string, day: number, badWeather?: boolean, islandShock?: boolean, forcedSetback?: boolean}} ctx
 * @returns {{progress: number, setbacks: number, change: ('avanço'|'recuo'|'parado'), outcome: (null|'concluida'|'desistiu'), why: string}}
 */
function npcGoalDay(goal, rec, ctx) {
  const g = NPC_GOALS[goal.id];
  const T = NPC_GOAL_TUNING;
  const routine = npcRoutineIdOf(rec);
  let pct = g.pct / 100;
  let why = '';
  if (ctx.badWeather && T.seaRoutines.includes(routine)) { pct *= T.badWeatherMult; why = 'o tempo segurou o trabalho no mar'; }
  if (ctx.islandShock && T.tradeRoutines.includes(routine)) { pct *= T.islandShockMult; why = why || 'o porto está difícil para o comércio'; }
  const rnd = npcRng(String(ctx.seed || '') + '|dia-meta|' + rec.id + '|' + goal.id + '|' + ctx.day);
  const roll = rnd();
  let progress = Number(goal.progress) || 0;
  let setbacks = Number(goal.setbacks) || 0;
  let change = 'parado';
  if (ctx.forcedSetback) { setbacks += 1; change = 'recuo'; why = 'o que aconteceu na ilha atrasou a vida'; }
  else if (roll < pct) { progress += 1; change = 'avanço'; }
  else if (roll > 1 - g.setbackPct / 100) { setbacks += 1; change = 'recuo'; }
  let outcome = null;
  if (progress >= g.steps) outcome = 'concluida';
  else if (setbacks >= g.maxSetbacks || (Number(ctx.day) - (Number(goal.startDay) || 0)) > g.maxDays) outcome = 'desistiu';
  return { progress, setbacks, change, outcome, why };
}

/**
 * Agenda dos agentes antigos (NPC-001..014, CHAR-001, CHAR-002) pelo texto da meta de cada um:
 * a rota que fazem e quantos dias ficam em cada parada. Rota de um só lugar = fica onde está.
 */
const AGENT_AGENDAS = freezeDeep({
  'NPC-001': { route: ['LOC-001', 'LOC-012'], stay: 6 },
  'NPC-002': { route: ['LOC-002', 'LOC-011'], stay: 8 },
  'NPC-003': { route: ['LOC-003'], stay: 0 },
  'NPC-004': { route: ['LOC-001', 'LOC-012'], stay: 5 },
  'NPC-005': { route: ['LOC-004'], stay: 0 },
  'NPC-006': { route: ['LOC-002', 'LOC-011'], stay: 7 },
  'NPC-007': { route: ['LOC-005'], stay: 0 },
  'NPC-008': { route: ['LOC-003', 'LOC-004'], stay: 10 },
  'NPC-009': { route: ['LOC-006'], stay: 0 },
  'NPC-010': { route: ['LOC-005', 'LOC-006', 'LOC-008'], stay: 6 },
  'NPC-011': { route: ['LOC-004', 'LOC-008'], stay: 12 },
  'NPC-012': { route: ['LOC-007'], stay: 0 },
  'NPC-013': { route: ['LOC-008'], stay: 0 },
  'NPC-014': { route: ['LOC-009'], stay: 0 },
  'CHAR-001': { route: ['LOC-002', 'LOC-011', 'LOC-012'], stay: 7 },
  'CHAR-002': { route: ['LOC-012'], stay: 0 }
});

/** Dias de viagem de um agente entre regiões: mesma região 1, de um Blue a outro 4, resto 3. */
function agentTravelDays(fromRegion, toRegion) {
  if (fromRegion && fromRegion === toRegion) return 1;
  const blues = ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul'];
  return blues.includes(fromRegion) && blues.includes(toRegion) ? 4 : 3;
}

/** Faixa de poder dos 600 bandos por mar (a mesma do catálogo de 01). */
function crewPowerBand(sea) {
  return sea === 'Novo Mundo' ? [68, 95] : sea === 'Grande Linha' ? [48, 81] : [18, 59];
}

/** Rank do bando pelo poder, preso à faixa do mar (mesma escala de generateOtherCrewsCatalog). */
function crewTierFor(power, sea) {
  const p = Number(power) || 0;
  return clampRankToRegion(p >= 92 ? 'SSS' : p >= 84 ? 'SS' : p >= 74 ? 'S' : p >= 60 ? 'A' : p >= 48 ? 'B' : p >= 34 ? 'C' : p >= 24 ? 'D' : 'E', sea);
}

/**
 * Uma semana de um dos 600 bandos (função pura). Caçada na região e tempo ruim custam gente;
 * senão recruta, faz um feito ou fica quieto. Nada passa da faixa do mar.
 * @param {{id: string, sea: string, culture: string, members: number, power: number}} crew estado atual
 * @param {{seed: string, day: number, hunted?: boolean, badWeather?: boolean}} ctx
 * @returns {{members: number, power: number, tier: string, bounty: number, status: string, entry: (null|{day: number, who: string, event: string, detail: string})}}
 */
function crewWeekStep(crew, ctx) {
  const rnd = npcRng(String(ctx.seed || '') + '|bando600|' + crew.id + '|' + ctx.day);
  const band = crewPowerBand(crew.sea);
  const lossPct = 0.15 + (ctx.hunted ? 0.25 : 0) + (ctx.badWeather ? 0.1 : 0);
  const trad = (typeof traditionOf === 'function' && crew.culture) ? traditionOf(crew.culture) : null;
  const names = NPC_NAME_POOLS[(trad && NPC_NAME_GROUP_BY_SYSTEM[trad.systemId]) || 'porto'];
  const who = npcPick(rnd, rnd() < 0.5 ? names.f : names.m) + ' ' + npcPick(rnd, names.last);
  const roll = rnd();
  let members = Number(crew.members) || 3;
  let power = Number(crew.power) || band[0];
  let entry = null;
  if (roll < lossPct && members > 2) {
    members -= 1;
    power = Math.max(band[0], power - 1);
    const cause = ctx.hunted ? 'caiu numa caçada' : ctx.badWeather ? 'se perdeu no mau tempo' : 'deixou o bando depois de uma briga de rumo';
    entry = { day: ctx.day, who, event: 'Saída', detail: `${who} ${cause} no ${crew.sea}.` };
  } else if (roll < lossPct + 0.25 && members < 15) {
    members += 1;
    entry = { day: ctx.day, who, event: 'Entrada', detail: `${who} entrou no bando no ${crew.sea}.` };
  } else if (roll < lossPct + 0.40) {
    power = Math.min(band[1], power + 1 + Math.floor(rnd() * 2));
    entry = { day: ctx.day, who, event: 'Feito', detail: `${who} ganhou fama para o bando no ${crew.sea}.` };
  }
  const tier = crewTierFor(power, crew.sea);
  const status = entry ? `${entry.event === 'Saída' ? 'Perdeu' : entry.event === 'Entrada' ? 'Recrutou' : 'Feito de'} ${who} (${members} trip.).` : `Ativa no ${crew.sea} · Poder ${power} (${tier}).`;
  return { members, power, tier, bounty: power * 2500000, status, entry };
}

/**
 * Leitura do catálogo das 600 tripulações com o que o mundo mudou nelas (dono: enginesV6.living.crews600).
 * @param {object} st estado do jogo
 * @returns {object[]}
 */
function livingCrewsView(st) {
  const over = ((((st || {}).enginesV6 || {}).living || {}).crews600) || {};
  return LIVING_CREWS_600.map(c => {
    const o = over[c.id];
    if (!o) return c;
    return Object.assign({}, c, {
      members: o.members, power: o.power, tier: o.tier, bounty: o.bounty, status: o.status,
      memberHistory: (Array.isArray(o.history) ? o.history : []).concat(c.memberHistory).slice(0, 8)
    });
  });
}

/**
 * Fruta sem dono que vai para a mesa de um leilão da região (função pura). Só fruta que cabe na faixa
 * do mar, que não está em outro leilão e que não é a fruta da criação do capitão.
 * @param {object[]} fruits state.fruits
 * @param {string} region
 * @param {string} key semente do leilão (id)
 * @param {string[]} [excludeNames]
 * @returns {object|null}
 */
function fruitForAuction(fruits, region, key, excludeNames) {
  const max = rankIndex(regionRankRange(region).max);
  const ex = (excludeNames || []).map(n => String(n || '').toLowerCase()).filter(Boolean);
  const list = (Array.isArray(fruits) ? fruits : []).filter(f => {
    if (!f || !f.name) return false;
    const owner = String(f.owner || 'Desconhecido');
    const user = String(f.user || 'Sem usuário');
    if (!/desconhecido/i.test(owner) || !/sem usu/i.test(user)) return false;
    if (f.status === 'em leilão' || f.status === 'vendida em leilão') return false;
    const nm = f.name.toLowerCase();
    if (ex.some(e => e.includes(nm.split(' (')[0]) || nm.includes(e))) return false;
    const r = normalizeRankLabel(f.tier) || 'C';
    return rankIndex(r) <= max;
  });
  return list.length ? list[npcHash32(String(key)) % list.length] : null;
}

// ========
// PACOTE V, ETAPA 6: O JOGADOR NO MEIO (faccoes-e-bandos 14.5) E PRESSÃO NOS ENCONTROS (14.3)
// ========

/**
 * O que cada escolha faz quando um passo de facção ou bando vai acontecer na ilha do capitão.
 * rep: nota do bando com a facção (13.1); heat: calor da facção na região; setback: sabotagem (14.2);
 * profitByMaxRank: ganho de lucrar com a situação, pela faixa mais alta do mar (B$).
 */
const FACTION_INTERVENTION = freezeDeep({
  ajudar: { rep: 5 },
  atrapalhar: { rep: -10, heat: 1, setback: 'pequena' },
  lucrar: { rep: -3, profitByMaxRank: { E: 8000, D: 12000, C: 20000, B: 45000, A: 90000, S: 160000, SS: 300000, SSS: 500000 } }
});

/** Texto do passo para a cena (sem número nem nome de sistema). */
const FACTION_STEP_SCENE_TEXT = freezeDeep({
  PATRULHA: 'reforçar as patrulhas', CARTAZ: 'pregar cartazes novos', BLOQUEIO: 'fechar a rota', TOMADA: 'tomar o controle da ilha',
  PACTO: 'selar um acordo', RUPTURA: 'romper um acordo', CACADA: 'caçar um bando', LEILAO: 'abrir um leilão discreto',
  RECRUTAMENTO: 'recrutar gente da ilha', SABOTAGEM: 'sabotar um rival', PROPAGANDA: 'espalhar a versão deles', LEVANTE: 'levantar o povo'
});

/** Ganho de lucrar com o passo, pela faixa do mar. */
function interventionProfit(region) {
  const max = (REGION_DIFFICULTY.regions[region] || REGION_DIFFICULTY.regions['Mar do Leste']).max;
  return FACTION_INTERVENTION.lucrar.profitByMaxRank[max] || FACTION_INTERVENTION.lucrar.profitByMaxRank.C;
}

/**
 * As três escolhas da cena 14.5 (Rumo, Risco e Preço) para um passo iminente. Ficar de fora é seguir
 * qualquer outra opção: o passo acontece no dia dele.
 * @param {{actor: string, name: string, tipo: string}} step item de UVP_LIVING_WORLD.imminentAt
 * @param {string} region região da ilha
 * @returns {Array<{choice: string, label: string, rumo: string, risco: string, preco: string}>}
 */
function interventionOptions(step, region) {
  const what = FACTION_STEP_SCENE_TEXT[step.tipo] || 'mexer na ilha';
  const who = step.name;
  const profit = interventionProfit(region);
  return [
    { choice: 'ajudar', label: `Dar uma mão a ${who} para ${what}`, rumo: 'Facção', risco: 'Quem perde com isso guarda o rosto do bando', preco: 'O bando se compromete com eles' },
    { choice: 'atrapalhar', label: `Atrapalhar ${who}, que quer ${what}`, rumo: 'Sabotagem', risco: `${who} vai procurar quem foi`, preco: 'Inimizade e olhos em cima do bando' },
    { choice: 'lucrar', label: `Lucrar com a confusão enquanto ${who} tenta ${what}`, rumo: 'Oportunidade', risco: 'Ninguém gosta de quem vende dos dois lados', preco: `Uns ${String(profit).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} B$ no bolso e menos confiança` }
  ];
}

/**
 * Pressão nos encontros (14.3): caçada ao bando na região e calor de patrulha deixam o encontro ser
 * dessa facção. caçada: chance fixa; patrulha: por ponto de calor somado, com teto.
 */
const ENCOUNTER_PRESSURE = freezeDeep({ huntPct: 45, patrolPctPerHeat: 12, patrolMaxPct: 60 });

/**
 * Escolhe se o encontro é de uma facção (função pura).
 * @param {{heat: Object<string, number>, hunt: (null|{fac: string})}} ctx calor por facção na região e caçada ao bando
 * @param {number} roll 0–1 (semente própria do encontro)
 * @returns {null|{facId: string, kind: ('cacada'|'patrulha')}}
 */
function encounterPressurePick(ctx, roll) {
  const P = ENCOUNTER_PRESSURE;
  const c = ctx || {};
  const r = Number(roll) || 0;
  if (c.hunt && c.hunt.fac && r * 100 < P.huntPct) return { facId: c.hunt.fac, kind: 'cacada' };
  const heat = c.heat || {};
  const ids = Object.keys(heat).filter(k => Number(heat[k]) > 0).sort((a, b) => Number(heat[b]) - Number(heat[a]) || (a < b ? -1 : 1));
  if (!ids.length) return null;
  const total = ids.reduce((s, k) => s + Number(heat[k]), 0);
  const pct = Math.min(P.patrolMaxPct, total * P.patrolPctPerHeat);
  const base = c.hunt ? P.huntPct : 0;
  if (r * 100 < base || r * 100 >= base + pct * (100 - base) / 100) return null;
  // Quem tem mais calor tem mais chance de ser a patrulha (peso pelo calor, na mesma rolagem).
  let x = ((r * 100 - base) / (pct * (100 - base) / 100)) * total;
  for (const k of ids) { x -= Number(heat[k]); if (x < 0) return { facId: k, kind: 'patrulha' }; }
  return { facId: ids[ids.length - 1], kind: 'patrulha' };
}

/**
 * Quem vem atrás do cartaz do capitão (ADR 0016, parte 2). Cada faixa do valor do bando diz a chance por
 * cena, os dias de sossego entre duas chegadas, a parte de caçadores (o resto é Marinha) e o rank de quem
 * vem. Calor da facção na região e caçada declarada somam na chance e pesam no lado.
 */
const PURSUIT = freezeDeep({
  bands: [
    { min: 1, scenePct: 2, gapDays: 10, hunterPct: 70, ranks: ['E', 'D'] },
    { min: 10000000, scenePct: 3, gapDays: 8, hunterPct: 65, ranks: ['D', 'C'] },
    { min: 30000000, scenePct: 5, gapDays: 6, hunterPct: 55, ranks: ['C', 'B'] },
    { min: 100000000, scenePct: 8, gapDays: 5, hunterPct: 45, ranks: ['B', 'A'] },
    { min: 500000000, scenePct: 12, gapDays: 4, hunterPct: 35, ranks: ['A', 'S'] },
    { min: 1500000000, scenePct: 16, gapDays: 3, hunterPct: 30, ranks: ['S', 'SS'] }
  ],
  heatPct: 1,
  huntPct: 6,
  /** Quanto cada ponto de calor, e uma caçada, puxam o sorteio para o lado daquela facção. */
  heatWeight: 10,
  huntWeight: 60,
  marineRoles: {
    E: { m: 'Soldado da Marinha', f: 'Soldado da Marinha' }, D: { m: 'Sargento da Marinha', f: 'Sargento da Marinha' },
    C: { m: 'Tenente da Marinha', f: 'Tenente da Marinha' }, B: { m: 'Capitão da Marinha', f: 'Capitã da Marinha' },
    A: { m: 'Comodoro da Marinha', f: 'Comodoro da Marinha' }, S: { m: 'Vice-almirante da Marinha', f: 'Vice-almirante da Marinha' }
  },
  hunterRole: { m: 'Caçador de recompensa', f: 'Caçadora de recompensa' }
});

/** Faixa de perseguição do valor somado dos cartazes do bando (null = ninguém procura). */
function pursuitBandFor(total) {
  const b = Number(total) || 0;
  return PURSUIT.bands.filter(x => b >= x.min).pop() || null;
}

/**
 * Alguém chega atrás do cartaz nesta cena? (função pura)
 * @param {{total: number, heat?: Object<string, number>, hunt?: (null|{fac: string}), present: string[], part?: string}} ctx
 *   extraPct: procura reforçada (depois de um saque no mar); welcome: quanto a ilha ajuda quem procura (ISLAND_WELCOME.pursuitMult);
 *   present: ids das facções que têm gente na região (fac-mar, fac-hun); part: parte do dia (sem ela, vale a tarde)
 * @param {number} roll 0–1, a chance de alguém chegar
 * @param {number} sideRoll 0–1, quem é
 * @returns {null|{facId: string, band: object, pct: number}}
 */
function pursuitPick(ctx, roll, sideRoll) {
  const c = ctx || {};
  const band = pursuitBandFor(c.total);
  const sides = ['fac-hun', 'fac-mar'].filter(id => (c.present || []).includes(id));
  if (!band || !sides.length) return null;
  const heatOf = (id) => Math.max(0, Number((c.heat || {})[id]) || 0);
  const hunted = (id) => Boolean(c.hunt && c.hunt.fac === id);
  const part = DAY_PARTS[c.part] || DAY_PARTS.tarde;
  const pct = ((Number(c.extraPct) || 0) + band.scenePct + sides.reduce((s, id) => s + heatOf(id) * PURSUIT.heatPct + (hunted(id) ? PURSUIT.huntPct : 0), 0)) * part.pursuitMult * (Number(c.welcome) || 1);
  if (Number(roll) * 100 >= pct) return null;
  const weights = sides.map(id => (id === 'fac-hun' ? band.hunterPct : 100 - band.hunterPct) + heatOf(id) * PURSUIT.heatWeight + (hunted(id) ? PURSUIT.huntWeight : 0) + (part.pursuitSide && part.pursuitSide.fac === id ? part.pursuitSide.weight : 0));
  const x = Number(sideRoll) * weights.reduce((s, w) => s + w, 0);
  return { facId: sides.length > 1 && x >= weights[0] ? sides[1] : sides[0], band, pct };
}

/** Posto ou ofício de quem veio, pelo lado, rank e gênero. */
function pursuerRole(facId, rank, gender) {
  const g = gender === 'f' ? 'f' : 'm';
  if (facId === 'fac-hun') return PURSUIT.hunterRole[g];
  return (PURSUIT.marineRoles[rank] || PURSUIT.marineRoles[rankIndex(rank) > rankIndex('S') ? 'S' : 'E'])[g];
}

/**
 * Quanto a Marinha paga por um preso entregue (faccoes-e-bandos 13.2, ato entregar-procurado).
 * Cartaz conhecido paga o valor dele; sem cartaz, o piso da faixa do rank. Civil não é procurado.
 * @param {{bounty?: number, rank?: string, civil?: boolean}} p
 * @returns {number} B$ (0 = ninguém paga)
 */
function prisonerReward(p) {
  const o = p || {};
  if (o.civil) return 0;
  const b = Number(o.bounty) || 0;
  if (b > 0) return roundBounty(b);
  const band = BOUNTY_BANDS[String(o.rank || 'E').toUpperCase()] || BOUNTY_BANDS.E;
  return band[0];
}

/**
 * Molde de encontro quando a pressão do mundo vivo escolhe a facção (14.3). Ameaça pela faixa do mar;
 * caçada é um degrau mais perigosa que patrulha.
 * @param {{facId: string, kind: ('cacada'|'patrulha')}} pick de encounterPressurePick
 * @param {string} facName nome da facção
 * @param {string} region região do encontro
 * @param {boolean} atSea no mar (true) ou em terra
 * @returns {{title: string, role: string, threat: string, kind: string, facId: string, pressure: string}}
 */
function pressureEncounterTemplate(pick, facName, region, atSea) {
  const max = (REGION_DIFFICULTY.regions[region] || REGION_DIFFICULTY.regions['Mar do Leste']).max;
  const tier = rankIndex(max) >= rankIndex('A') ? 2 : rankIndex(max) >= rankIndex('C') ? 1 : 0;
  const hunt = pick.kind === 'cacada';
  const threat = ['Médio', 'Médio-Alto', 'Alto', 'Alto'][tier + (hunt ? 1 : 0)];
  const where = atSea ? 'no mar' : 'no porto';
  const title = hunt ? `${facName} no rastro do bando` : `Patrulha de ${facName} ${where}`;
  const role = hunt ? 'Caçada declarada ao bando do capitão' : 'Gente da facção de olho em quem chega';
  const kind = pick.facId === 'fac-mar' ? 'marinha' : hunt ? 'combate' : 'faccao';
  return { title, role, threat, kind, facId: pick.facId, pressure: pick.kind };
}

// ========
// ARCOS 2 A 5, CATÁSTROFE E SUPERNOVAS (Pacote A5)
// docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md. Aqui ficam só dados e contas puras; quem lê e grava o
// estado é o UVP_ARCS (módulo 11). Texto próprio do jogo: a prosa não leva número nem código.
// ========

/** Botões de ajuste dos arcos (seção 8.3) e do ritmo do diretor. */
const ARC_TUNING = freezeDeep({
  SUPERNOVA_THRESHOLD: 100000000,
  ARC3_MAX_DAYS: 40,
  ARC5_MAX_DAYS_IN_PARADISE: 90,
  k_rank: 8000000,
  k_feito: 3000000,
  EVIDENCE_COUNT: 2,
  /** Cartaz dos outros tripulantes depois da catástrofe: multiplica o atual ou nasce neste valor. */
  otherCrewMult: 1.5,
  otherCrewFirstPoster: 5000000,
  /** Quem do bando não é Supernova (e todos, antes do arco 5) para aqui, abaixo do limiar. */
  belowThreshold: 99000000,
  /** Menos gente viva que isto (capitão incluído) segura a catástrofe: os Supernovas do bando são sempre três. */
  minCrewAlive: 3,
  /** Primeira metade do Paraíso e arquipélago de passagem, pelo número da ilha na Grande Linha. */
  paradiseHalfPos: 200,
  passagePos: [380, 400],
  /** O marco 15 do Chapéu de Palha e a catástrofe nunca caem na mesma ilha nesta janela de dias. */
  strawHatMilestone: 15,
  strawHatGuardDays: 7,
  /** Cenas entre duas sementes e entre dois convites de viagem. */
  seedEveryScenes: 2,
  voyageHintEveryScenes: 2,
  memberDeedEveryScenes: 3,
  /** Cenas da escalada; se ninguém joga cena, a catástrofe vem depois destes dias. */
  escalationScenes: 2,
  escalationMaxDays: 3,
  maxPrep: 3,
  victims: [40, 160],
  savedPctPerPrep: 0.22,
  /** Fuga (C7): desgaste do casco, dias de ferimento e chance de captura pela relação com a rival. */
  escape: {
    hullWear: { aliada: 8, rival: 16, inimiga: 24 }, injuryDays: [2, 5],
    capturePct: { aliada: 0, rival: 35, inimiga: 70 }, captureMinCrew: 5, stormExtraWear: 8
  },
  huntDays: 30,
  blockadeDays: 5,
  echoAfterDays: 3,
  memberDeedPct: { base: 75, perRank: 15, min: 35, max: 95 },
  rescuePct: { base: 60, perMember: 5, min: 60, max: 90 },
  truthCluesNeeded: 4,
  witnessClueWeight: 2,
  /** Peso mínimo dos atos para o bando ter fama; abaixo disso ele é discreto. */
  pathMinScore: 2,
  /** Quem foi embora: dias até a tragédia acontecer sem o bando. */
  farDelayDays: 3,
  /** Fora do caminho (dias): só nos Blues, de volta neles depois do arco 2, longe de qualquer palco no arco 5. */
  offPathDays: { arc2: 120, back: 45, waiting: 45 },
  /** Crise: na segunda vez sem responder, ficar de pé já é o ato. */
  holdsToAct: 2,
  /** Esconder-se antes da fuga: cada dia poupa casco e sobe o risco de captura. */
  hide: { max: 3, hullSaved: 4, capturePct: 15 },
  /** Muitas cenas na mesma ilha: o convite de viagem fica raro. */
  voyageHintPatience: 6,
  voyageHintRareEvery: 6
});

/**
 * Fama do bando: o que ele fez até aqui, visto de fora. Não é escolha de menu nem alinhamento; sai dos
 * atos (ARC_PATH_WEIGHTS) e dá a forma das sementes e dos marcos.
 * approach: como o conspirador aparece; promote: por que ele sobe de posto; contracts: serviços que
 * chegam a este bando; greet: o encontro no palco; reaction e rep: como o mundo responde aos cartazes.
 */
const ARC_PATHS = freezeDeep([
  { id: 'defensor', label: 'Gente que defende o porto dos outros', side: 'governo', contracts: ['remedio', 'pessoa'], motto: 'O povo abre a porta; o Governo tranca o porto.',
    approach: 'Quer saber por que a ilha agradece a um pirata e não à farda.', promote: 'O aviso fala em devolver ao povo a confiança na farda.',
    greet: 'agradece ao capitão, alto demais, por tudo o que o bando fez pelos portos', reaction: 'A Marinha fecha o mar, e em alguns portos alguém arranca o cartaz antes de a cola secar.', rep: { 'fac-rev': 8 } },
  { id: 'temido', label: 'Gente que ninguém quer no mesmo cais', side: 'marinha', contracts: ['cobranca', 'carga'], motto: 'Quem bateu primeiro foi a farda.',
    approach: 'Conta as marcas de briga no casco e pergunta por cada uma.', promote: 'O aviso promete mão pesada contra quem levanta a mão para a Marinha.',
    greet: 'deixa a escolta toda à vista e cumprimenta o capitão pelo nome', reaction: 'A Marinha fecha o mar, e os caçadores já discutem quem fica com a cabeça de quem.', rep: { 'fac-hun': -8 } },
  { id: 'negociante', label: 'Gente que sempre tem um preço', side: 'governo', contracts: ['carga', 'mapa'], motto: 'Pagaram o serviço e cobraram a culpa.',
    approach: 'Folheia recibos e pergunta de onde vem o dinheiro do bando.', promote: 'O aviso promete contas limpas em todo porto do Paraíso.',
    greet: 'pergunta ao capitão, sorrindo, como andam os negócios', reaction: 'A Marinha fecha o mar, e quem devia ao bando esquece o nome dele de um dia para o outro.', rep: { 'fac-mn': 8 } },
  { id: 'colaborador', label: 'Gente que ajuda a farda', side: 'marinha', contracts: ['oficio', 'pessoa'], motto: 'Serviram a farda até ela precisar de um culpado.',
    approach: 'Aperta a mão do capitão, agradece a ajuda e anota o rumo do navio.', promote: 'O aviso agradece a ajuda de cidadãos do mar, sem dizer o nome de nenhum.',
    greet: 'abraça o capitão como quem abraça um velho amigo, bem na frente do fotógrafo', reaction: 'A Marinha fecha o mar com mais raiva: para ela, isso foi traição.', rep: { 'fac-mar': -10, 'fac-rev': 5 } },
  { id: 'discreto', label: 'Gente de quem pouco se sabe', side: null, contracts: ['mapa', 'pessoa'], motto: 'Ninguém conhecia o bando até precisar de um culpado.',
    approach: null, promote: 'O aviso promete ordem nas rotas.',
    greet: 'passa com escolta e cumprimenta o capitão pelo nome', reaction: 'A Marinha fecha o mar e os caçadores põem preço na rota.', rep: {} }
]);

/** Quanto cada ato pesa na fama. Atos de DEED_TYPES, o fim do arco 1 (arc1:*) e o serviço oferecido. */
const ARC_PATH_WEIGHTS = freezeDeep({
  'salvamento': { defensor: 3 }, 'libertar-ilha': { defensor: 3 }, 'feito-tripulante': { defensor: 1 }, 'avisar-procurado': { defensor: 2 }, 'arc1:povo': { defensor: 2 },
  'vitoria-marinha': { temido: 2 }, 'afundar-navio-marinha': { temido: 3 }, 'base-atacada': { temido: 3 }, 'fuga-prisao': { temido: 2 }, 'ataque-civis': { temido: 3 }, 'briga': { temido: 1 }, 'arc1:abatido': { temido: 2 },
  'mercado-negro': { negociante: 2 }, 'contrato-cacador': { negociante: 1, colaborador: 1 }, 'arc1:acordo': { negociante: 2 }, 'servico-aceito': { negociante: 1 }, 'servico-entregue': { negociante: 1 },
  'entregar-procurado': { colaborador: 3 }, 'delatar-lacre': { colaborador: 3 }
});

/**
 * Fama do bando a partir da contagem de atos (função pura). Empate: a ordem de ARC_PATHS.
 * @param {Object<string, number>} tally quantas vezes cada chave de ARC_PATH_WEIGHTS aconteceu
 * @returns {string} id de ARC_PATHS
 */
function arcPathOf(tally) {
  const score = {};
  Object.keys(tally || {}).forEach(k => {
    const w = ARC_PATH_WEIGHTS[k];
    const n = Math.max(0, Number(tally[k]) || 0);
    if (w) Object.keys(w).forEach(p => { score[p] = (score[p] || 0) + w[p] * n; });
  });
  const best = ARC_PATHS.reduce((b, p) => ((score[p.id] || 0) > (b ? score[b.id] : 0) ? p : b), null);
  return best && score[best.id] >= ARC_TUNING.pathMinScore ? best.id : 'discreto';
}

/** Os arcos do diretor (seção 8.2). `fixed` só no arco 5: os outros nunca travam nem forçam. */
const ARC_DEFS = freezeDeep([
  { id: 'arc2', codexId: 'ARC-002', name: 'Bandeira própria', fixed: false, regions: ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul'], seeds: ['S2-a', 'S2-b'],
    question: 'Este grupo é um bando de verdade?', objective: 'Fazer nome em três ilhas e levar o bando até a Grande Linha com a própria bandeira.',
    summary: 'O bando navega pelos Blues com bandeira própria e gente nova a bordo.' },
  { id: 'arc3', codexId: 'ARC-003', name: 'O mar que mata', fixed: false, regions: ['Grande Linha', 'Ilhas do Céu'], seeds: ['S3-a', 'S3-b'],
    question: 'O bando sobrevive onde o mar e o clima matam?', objective: 'Atravessar a primeira metade da Grande Linha com o navio inteiro.',
    summary: 'Na entrada da Grande Linha, cada erro custa o navio.' },
  { id: 'arc4', codexId: 'ARC-004', name: 'A geração que assusta o mundo', fixed: false, regions: ['Grande Linha', 'Ilhas do Céu'], seeds: ['S4-a', 'S4-b'],
    question: 'Quem é o bando entre os jovens que estão chegando?', objective: 'Chegar ao arquipélago de passagem, antes da Ilha dos Homens-Peixe.',
    summary: 'Os bandos jovens navegam para o mesmo arquipélago, e o jornal começa a contar cartazes.' },
  { id: 'arc5', codexId: 'ARC-005', name: 'A culpa', fixed: true, regions: [], seeds: [],
    question: 'O que o bando faz quando o mundo decide que a culpa é dele?', objective: 'Sair vivo do lugar que o mundo inteiro diz que o bando destruiu.',
    summary: 'Uma tragédia, uma manchete pronta e um bando com a culpa nas costas.' }
]);

/** Marcos do arco 5 (seção 5.1). */
const ARC5_MILESTONES = freezeDeep([
  { id: 'C1', label: 'A catástrofe' }, { id: 'C2', label: 'O jornal culpa o bando' }, { id: 'C3', label: 'O ato do capitão contra o Governo' },
  { id: 'C4', label: 'Cartazes novos' }, { id: 'C5', label: 'O bando na Pior Geração' }, { id: 'C6', label: 'O mundo reage' },
  { id: 'C7', label: 'A fuga' }, { id: 'C8', label: 'A verdade escondida' }
]);

/**
 * Tipos de catástrofe (seção 5.4). `weights` soma quando o fato existe na história da partida.
 * peace: como o lugar é antes; signs: sinais da escalada; event: o momento; official: manchete do
 * Governo; crime: o texto do cartaz; proof: o que cada fato real vira na boca do conspirador.
 */
const CATASTROPHE_TYPES = freezeDeep([
  { id: 'navio-arsenal', label: 'Navio-arsenal', structure: 'um navio-arsenal do Governo ancorado no porto', links: ['MYS-005'],
    weights: { contrato: 3, artilheiro: 2, inventor: 2, negociante: 2 },
    peace: 'Um navio-arsenal do Governo recebe visitas no porto de {ilha}, com bandeirinhas nos canhões e fila de criança.',
    signs: ['À noite, barris descem do navio-arsenal sem lanterna e sem registro.', 'A guarda do navio-arsenal muda antes da hora, e os novos não conhecem o porto.', 'Alguém pintou de novo o lacre dos paióis. A tinta ainda está fresca.'],
    event: 'O navio-arsenal explode no porto. O clarão chega antes do som, e o som leva os telhados da orla.',
    official: 'TRAGÉDIA EM {ilha}: navio-arsenal explode, e {bando} é apontado como culpado', crime: 'Explodiu o navio-arsenal de {ilha}.',
    mystery: 'Quem explodiu o navio-arsenal de {ilha}?', truth: 'mandou esvaziar os paióis à noite e acendeu o resto', debris: 'a orla em chamas' },
  { id: 'selo-rompido', label: 'Selo rompido', structure: 'um selo antigo sob a praça', links: ['MYS-001'],
    weights: { energia_amaldicoada: 3, seladorOuExorcista: 3, discreto: 1 },
    peace: 'Em {ilha}, a festa do selo enche a praça: todo ano o povo põe flores na pedra antiga que ninguém pode mover.',
    signs: ['As flores em volta da pedra antiga secam numa noite só.', 'Homens de luva branca medem a pedra da praça de madrugada.', 'Uma rachadura nova corta a pedra, e o gado da ilha não dorme mais.'],
    event: 'A pedra da praça se parte ao meio. O que estava embaixo sobe em silêncio e toma a rua inteira.',
    official: 'HORROR EM {ilha}: selo antigo é rompido, e {bando} é apontado como culpado', crime: 'Rompeu o selo antigo de {ilha}.',
    mystery: 'Quem rompeu o selo de {ilha}?', truth: 'mandou quebrar a pedra por baixo, pelo túnel velho', debris: 'a praça tomada por sombras' },
  { id: 'emissario-morto', label: 'Emissário morto', structure: 'um palanque montado para um emissário do Conselho Mundial', links: ['NPC-004'],
    weights: { choque: 3, atirador: 3, temido: 2 },
    peace: '{ilha} pinta as fachadas: um emissário do Conselho Mundial vem assinar uma trégua no palanque da praça.',
    signs: ['Um telhado com vista para o palanque foi alugado por alguém sem nome.', 'A escolta do emissário recebe ordem de olhar para o lado errado.', 'O palanque foi virado de noite, de frente para as janelas altas.'],
    event: 'No meio do discurso, o emissário cai do palanque. A praça corre, os portões fecham, e as ruas esmagam quem não achou saída.',
    official: 'LUTO EM {ilha}: emissário do Conselho é morto, e {bando} é apontado como culpado', crime: 'Matou o emissário do Conselho Mundial em {ilha}.',
    mystery: 'Quem matou o emissário em {ilha}?', truth: 'alugou o telhado e pagou o atirador', debris: 'a praça pisoteada' },
  { id: 'ilha-que-cai', label: 'Ilha que cai', destroysIsland: true, structure: 'os pilares velhos que seguram metade da ilha', links: ['EVT-008', 'MYS-002'],
    weights: { carpinteiro: 3, inventor: 2, ruina: 2, defensor: 2 },
    peace: 'Metade de {ilha} fica de pé sobre pilares velhos, e o povo se orgulha disso: tem mercado, escola e varal lá em cima.',
    signs: ['Pó de pedra cai dos pilares nas horas em que ninguém deveria estar lá.', 'Os homens da manutenção foram dispensados, com pagamento adiantado.', 'Um dos pilares tem marca nova de broca, coberta com cal.'],
    event: 'Um pilar cede, depois outro. A parte alta da cidade inclina devagar e escorrega para o mar.',
    official: 'DESASTRE EM {ilha}: pilares são sabotados, e {bando} é apontado como culpado', crime: 'Derrubou os pilares de {ilha}.',
    mystery: 'Quem derrubou os pilares de {ilha}?', truth: 'dispensou os vigias e mandou furar os pilares', debris: 'meia cidade dentro da água' },
  { id: 'prisao-aberta', label: 'Prisão aberta', structure: 'uma prisão de passagem cheia de gente perigosa', links: ['EVT-003'],
    weights: { soltou: 4, choque: 2 },
    peace: 'A prisão de passagem de {ilha} fica no alto do morro. Embaixo, a feira vende pão para os guardas e ninguém pensa muito nisso.',
    signs: ['As chaves da prisão mudaram de mão duas vezes no mesmo dia.', 'Os guardas mais velhos ganharam folga, todos juntos.', 'No alto do morro, um portão bate a noite inteira, como se não tivesse tranca.'],
    event: 'Os portões do morro abrem todos de uma vez. Quem desce não quer liberdade: quer a cidade.',
    official: 'TERROR EM {ilha}: prisão é arrombada, e {bando} é apontado como culpado', crime: 'Abriu a prisão de {ilha} e soltou os presos sobre a cidade.',
    mystery: 'Quem abriu a prisão de {ilha}?', truth: 'recolheu as chaves e deu folga aos guardas', debris: 'as ruas saqueadas' },
  { id: 'arma-de-teste', label: 'Arma de teste', structure: 'um laboratório do Governo no morro', links: ['MYS-008'],
    weights: { alquimia: 3, inventor: 3, colaborador: 2 },
    peace: 'Em {ilha}, o laboratório do Governo no morro dá emprego para metade da vila. Ninguém pergunta o que ele faz.',
    signs: ['O laboratório manda embora os ajudantes e fica com as luzes acesas.', 'Os bichos do morro descem para a praia, todos no mesmo dia.', 'Um zumbido baixo sai do morro e faz tremer a água dos copos.'],
    event: 'Uma linha de luz sai do morro e passa pela vila. Onde ela passou não há mais vila.',
    official: 'VILA SOME EM {ilha}: arma roubada é disparada, e {bando} é apontado como culpado', crime: 'Disparou uma arma proibida contra {ilha}.',
    mystery: 'Quem disparou a arma de {ilha}?', truth: 'mandou apontar a arma para a vila, para ver se funcionava', debris: 'um vazio no lugar da vila' }
]);

/** O que o conspirador faz com cada fato real do bando (seção 6.6). {fato} é a verdade. */
const EVIDENCE_TWISTS = freezeDeep({
  contrato: 'O serviço que o bando aceitou para {lugar} aparece no inquérito como parte do crime.',
  sumico: 'A carga que o bando levava para {lugar} e nunca entregou aparece na lista do que sumiu antes do crime.',
  recusa: 'O bando recusou um serviço em {lugar}, e o inquérito pergunta como ele sabia que era perigoso.',
  acordo: 'O dinheiro que o bando deu a um bandido em {lugar} vira "pagamento a cúmplice".',
  omissao: 'O bando viu {lugar} apanhar e não se mexeu. No inquérito, isso vira "vigia do crime".',
  choque: 'O choque com a Marinha em {lugar} vira "ensaio" do ataque.',
  morte: 'A morte de quem investigava o bando em {lugar} vira "queima de arquivo".',
  feito: 'O que o bando fez em {lugar} vira prova de que "essa gente resolve tudo na força".',
  chegada: 'O registro do porto prova que o bando esteve em {lugar} e "estudou as saídas".'
});

/** Contratos envenenados (S3-a). {destino} é a ilha da entrega. */
const ARC_CONTRACTS = freezeDeep([
  { id: 'carga', title: 'Escolta de carga selada', offer: 'Um despachante de fala mansa oferece um serviço: levar caixotes lacrados até {destino}. Ele paga bem e não gosta de pergunta.', done: 'Em {destino}, os caixotes descem calados. Quem recebe confere o lacre, não o conteúdo.' },
  { id: 'mapa', title: 'Entrega de plantas antigas', offer: 'Uma escrivã sem crachá pede que um tubo de plantas chegue a {destino}. Diz que é papel velho, e segura o tubo com as duas mãos.', done: 'Em {destino}, o tubo troca de mão dentro de uma capela vazia. Ninguém pede recibo.' },
  { id: 'pessoa', title: 'Passagem para um engenheiro', offer: 'Um homem de mala pesada quer passagem até {destino}. Alguém já pagou por ele, e ele não sabe dizer quem.', done: 'Em {destino}, o engenheiro desce sem se despedir. Há uma carroça do Governo esperando.' },
  { id: 'remedio', title: 'Caixas de remédio sem dono', offer: 'Um enfermeiro cansado pede que caixas de remédio cheguem a {destino}. Diz que ouviu falar do bando, e que por isso veio.', done: 'Em {destino}, ninguém está doente. Quem recebe as caixas não abre nenhuma.' },
  { id: 'cobranca', title: 'Cobrança de uma dívida', offer: 'Um agiota de luvas quer um cofre buscado e levado a {destino}. Procura alguém que o devedor tenha medo de ver.', done: 'Em {destino}, o cofre muda de carroça sem ninguém conferir a dívida.' },
  { id: 'oficio', title: 'Malote com selo oficial', offer: 'Um escrivão do posto pede, por favor, que um malote selado chegue a {destino}. Diz que confia mais no bando do que no correio.', done: 'Em {destino}, o malote é recebido sem carimbo. O escrivão de lá nunca ouviu falar do de cá.' }
]);

/** O jeito como a testemunha aparece muda com a resposta do bando ao serviço (S3-b). */
const WITNESS_ENTRANCES = Object.freeze({
  aceito: '{nome} ajuda a amarrar o navio, vê o lacre na carga do bando e solta a corda como se queimasse.',
  entregue: '{nome} pergunta se foi este navio que fez aquela entrega. Vê uma farda na esquina e muda de assunto.',
  recusado: '{nome} aperta a mão do capitão por ter dito não àquele serviço. Quando pedem o motivo, já está longe.',
  outro: '{nome} começa a contar uma coisa, vê uma farda na esquina e muda de assunto.'
});

/** O que a testemunha viu (S3-b). Fica só no estado e na verdade do códex até o bando perguntar. */
const WITNESS_SIGHTS = Object.freeze([
  'viu {conspirador} apertar a mão de um contrabandista que a própria Marinha procura',
  'ouviu {conspirador} combinar a data de um desastre como quem marca um jantar',
  'viu {conspirador} queimar uma folha de registro e guardar outra no lugar'
]);

/** Conspirador (seção 6.1): motivos, lados com cargos que sobem e quem do banco serve. */
const CONSPIRATOR_DATA = freezeDeep({
  motives: [
    { id: 'cargo', text: 'subir de cargo a cada crise que resolve' }, { id: 'verba', text: 'provar que a região precisa de mais navios e mais verba' },
    { id: 'vinganca', text: 'se vingar dos piratas que afundaram o primeiro navio dele' }, { id: 'fe', text: 'dar ao povo um inimigo que o faça obedecer' }
  ],
  sides: [
    { id: 'marinha', ladder: ['Capitão de patrulha da Marinha', 'Comodoro da Marinha', 'Contra-almirante da Marinha'], classes: ['combatente', 'vigia'] },
    { id: 'governo', ladder: ['Fiscal do Governo Mundial', 'Inspetor-chefe do Governo Mundial', 'Comissário do Governo Mundial'], classes: ['especialista', 'vigia'] }
  ],
  bank: [{ id: 'ANT-01', motives: ['verba', 'cargo'], ladder: ['Comodoro da Marinha em inspeção', 'Comodoro da Marinha com poder de emergência', 'Comodoro da Marinha no comando da região'] }],
  first: ['Atento demais para uma ronda comum: anota o nome de cada barco e o rosto de cada capitão.', 'Cobra a taxa do porto com educação e guarda uma cópia de cada recibo.', 'Conduz um julgamento na praça e, no fim, pergunta de onde veio o navio do bando.']
});

/**
 * Saídas do clímax (seção 6.5). Todas são atos contra o Governo. `nouns`: alcunha por jeito da
 * classe (luta, mar, oficio, cuidado). `types`: em quais catástrofes a saída faz sentido.
 */
const ARC_CLIMAX_ACTS = freezeDeep([
  { id: 'enfrentar', label: 'Enfrentar {conspirador} na frente de todos', types: null, deed: 'bateu em {conspirador} diante da ilha inteira',
    prose: 'O capitão atravessa a fumaça e bate de frente com {conspirador}. A ilha inteira vê a farda no chão.',
    nouns: { luta: 'Derruba-Patente', mar: 'Racha-Convés', oficio: 'Quebra-Medalha', cuidado: 'Afronta-Farda' } },
  { id: 'tirar-civis', label: 'Levar embora quem o Governo ia deixar para trás', types: null, deed: 'encheu o navio com a gente que o Governo abandonou',
    prose: 'O capitão manda baixar todas as pranchas. O navio enche de gente que os soldados tinham ordem de deixar.',
    nouns: { luta: 'Rouba-Cidade', mar: 'Leva-Porto', oficio: 'Carrega-Ruas', cuidado: 'Arrasta-Multidão' } },
  { id: 'destruir-prova', label: 'Queimar o arquivo com as provas forjadas', types: ['navio-arsenal', 'emissario-morto', 'prisao-aberta', 'arma-de-teste'], deed: 'pôs fogo no arquivo do Governo',
    prose: 'O capitão entra no arquivo do posto e sai com o prédio aceso nas costas. Papel do Governo cai na água como neve.',
    nouns: { luta: 'Queima-Arquivo', mar: 'Apaga-Rota', oficio: 'Derrete-Selo', cuidado: 'Rasga-Processo' } },
  { id: 'gritar-verdade', label: 'Subir no lugar mais alto e contar o que viu', types: ['selo-rompido', 'emissario-morto', 'ilha-que-cai', 'arma-de-teste', 'prisao-aberta'], deed: 'acusou o Governo do alto da torre, para a ilha inteira ouvir',
    prose: 'O capitão sobe até o sino e grita o nome de {conspirador}. Por um instante, até os soldados escutam.',
    nouns: { luta: 'Boca de Canhão', mar: 'Voz de Temporal', oficio: 'Língua de Bigorna', cuidado: 'Praga de Praça' } },
  { id: 'furar-cerco', label: 'Quebrar o bloqueio naval pela frente', types: null, deed: 'atravessou o bloqueio da Marinha pela frente',
    prose: 'O capitão aponta a proa para a corrente do bloqueio e não desvia. Os cascos do Governo é que saem da frente.',
    nouns: { luta: 'Fura-Cerco', mar: 'Vira-Bloqueio', oficio: 'Rompe-Corrente', cuidado: 'Some-na-Barra' } },
  { id: 'fuga-custodia', label: 'Entregar-se para o bando sair', types: null, custody: true, deed: 'quebrou a custódia do Governo e saiu andando',
    prose: 'O capitão estende os pulsos, e as algemas fecham. No meio do cais, ele entende que ninguém ia soltar o bando. As algemas não chegam ao navio-prisão.',
    nouns: { luta: 'Sem Algema', mar: 'Escorrega-Grade', oficio: 'Lima-Corrente', cuidado: 'Cela Vazia' } },
  { id: 'silencio', label: 'Não responder a ninguém e cuidar do próprio bando', types: null, hold: true, deed: 'ouviu a ordem de rendição do Governo e continuou de pé',
    prose: 'O oficial manda o capitão se ajoelhar. O capitão termina de enfaixar um dos seus, levanta e fica de pé. No cais, ninguém respira.',
    nouns: { luta: 'Joelho Duro', mar: 'Âncora Funda', oficio: 'Ferro Calado', cuidado: 'Boca Fechada' } }
]);

/** As mesmas saídas quando a tragédia foi longe e o cerco veio até o porto do bando. */
const ARC_FAR_ACTS = freezeDeep({
  'tirar-civis': { label: 'Esconder no navio os sobreviventes que o Governo quer calar', deed: 'escondeu no navio quem o Governo queria calar', prose: 'Num barco de pesca, no fundo do cais, há gente que viveu e não devia contar. O capitão manda baixar a prancha.' },
  'gritar-verdade': { label: 'Subir no lugar mais alto e dizer que o bando nem estava lá', deed: 'desmentiu o Governo do alto da torre, para o porto inteiro ouvir', prose: 'O capitão sobe até o sino e grita onde o bando estava naquela noite. Metade do porto sabe que é verdade, e olha para o chão.' }
});

/** Bilhetes do mundo para quem saiu do caminho: um só, na metade do prazo. */
const ARC_OFFPATH_SIGNS = Object.freeze([
  'Um marinheiro que veio de longe para diante do navio, lê o nome no casco e pergunta se é deste bando que uns homens de farda andam falando.',
  'No fundo da taverna, um viajante conta que alguém paga por notícia deste bando. Paga bem, e nem pergunta pelo rosto.'
]);

/** Jeito de cada classe na alcunha e o complemento pela afinidade do capitão. */
const NICKNAME_GROUP_BY_CLASS = Object.freeze({
  capitao: 'luta', combatente: 'luta', artilheiro: 'luta', navegador: 'mar', timoneiro: 'mar', vigia: 'mar',
  inventor: 'oficio', carpinteiro: 'oficio', cozinheiro: 'oficio', medico: 'cuidado', musico: 'cuidado', especialista: 'cuidado'
});
const NICKNAME_EPITHET_BY_AFFINITY = Object.freeze({
  haki: 'da Vontade de Ferro', chakra: 'dos Mil Selos', energia_amaldicoada: 'da Maldição', mana: 'do Grimório', reiatsu: 'da Lâmina Espiritual', nen: 'do Juramento',
  respiracao: 'do Fôlego Longo', ki: 'do Punho Aceso', ferro_negro: 'do Ferro Negro', alquimia: 'da Troca', fator_mutante: 'do Sangue Desperto', arsenal_vigilante: 'da Capa Escura'
});

/** Preparos da escalada: cada um salva mais gente depois, nenhum impede a catástrofe. */
const ARC_PREP_ACTIONS = freezeDeep([
  { id: 'avisar', label: 'Avisar as famílias para dormirem longe daqui', prose: 'De porta em porta, o bando convence quem consegue. Umas janelas se apagam, umas trouxas saem pela trilha.' },
  { id: 'vigiar', label: 'Vigiar o lugar durante a noite', prose: 'O bando passa a noite no escuro e aprende o caminho das rondas. Agora sabe por onde tirar gente.' },
  { id: 'seguir', label: 'Seguir quem anda fazendo hora extra', prose: 'O rastro acaba num portão do Governo. O bando não entra, mas marca a saída mais curta até o cais.' }
]);

/** Nomes canônicos que entram na Pior Geração pelos próprios marcos (seção 5.6). */
const WORST_GENERATION_CANON = freezeDeep([
  { bankId: 'CAN-MONKEY-D-LUFFY', fromMilestone: 13 }, { bankId: 'CAN-RORONOA-ZORO', fromMilestone: 13 },
  { bankId: 'CAN-TRAFALGAR-LAW', fromMilestone: 14 }, { bankId: 'CAN-EUSTASS-KID', fromMilestone: 14 }
]);

/**
 * Sagas sem fim (0.22.0): depois do arco 5, uma saga atrás da outra, sem limite. Cada saga tem começo,
 * crise e desfecho, numa ilha do mesmo mar do bando, e acontece com ou sem ele: o mundo não espera.
 * Dias em faixas [mínimo, máximo]; a semente da partida escolhe dentro delas.
 * Relógio lento (pedido do Jhon): uma campanha longa é de uns dois anos de história. O meio das três faixas
 * soma 36 a 37 dias por saga, e 20 sagas dão perto de 730 dias. Antes davam uns 450.
 */
/**
 * Diário do capitão e resumo ao abrir (0.22.0, melhorias 7 e 34). Cada capítulo (o começo, os arcos e cada
 * saga) guarda o que o bando fez, quem perdeu, o que passou a dever e as promessas. O resumo ao abrir conta
 * em até quatro parágrafos onde a história parou, para quem volta depois de dias sem jogar.
 */
const DIARY_RULES = freezeDeep({
  /** Capítulos mostrados no diário (o mais novo primeiro). */
  chapters: 12,
  /** Tipos de feito mostrados por capítulo, os mais frequentes. */
  deedsShown: 3,
  /** Parágrafos do resumo ao abrir. */
  recapParagraphs: 4,
  /** Prazo (em dias) que entra no resumo como "falta pouco". */
  dueSoonDays: 10,
  /** Como cada ato do mundo aparece no diário. */
  deedLabels: {
    'vitoria-marinha': 'venceu a Marinha', 'afundar-navio-marinha': 'afundou navio da Marinha', 'base-atacada': 'atacou uma base',
    'saque-mercante': 'saqueou mercantes', 'fuga-prisao': 'fugiu da prisão', 'salvamento': 'salvou gente', 'libertar-ilha': 'libertou uma ilha',
    'ataque-civis': 'atacou civis', 'briga': 'brigou em porto', 'entregar-procurado': 'entregou um procurado', 'contrato-cacador': 'cumpriu contrato de caçador',
    'delatar-lacre': 'delatou o mercado negro', 'mercado-negro': 'fez negócio no mercado negro', 'feito-tripulante': 'alguém do bando se destacou',
    'resgate-preso': 'resgatou um preso', 'ato-contra-governo': 'enfrentou o Governo', 'aceitar-pacto': 'aceitou o pacto do Governo',
    'recusar-pacto': 'recusou o pacto do Governo', 'romper-pacto': 'rompeu o pacto', 'avisar-procurado': 'avisou um procurado', 'arco1-fim': 'deixou a ilha do começo'
  }
});

/**
 * Moldes de saga do códex no jogo (0.22.0): os 30 moldes (docs/lore/codex/sagas, UVP_LORE_MOTOR.sagaTemplates) viram
 * sagas. Cada um tem mar, gatilho, etapas, custo de ganhar, custo de perder e o que fica, ligados a facções,
 * mistérios e ilhas do códex. A saga vem do mar onde o bando está; as etapas do meio chegam como notícia a quem
 * está no mesmo mar; o desfecho mexe com as facções ligadas e, quando o bando agiu, deixa um pedaço do mistério.
 */
const SAGA_CODEX_RULES = freezeDeep({
  /** Quanto o gatilho puxa cada fama do bando (a fama pesa na escolha, como nos moldes base). */
  paths: {
    'fama': { temido: 3, defensor: 1 }, 'facção': { colaborador: 2, discreto: 2 }, 'rival': { temido: 2, defensor: 1 },
    'mistério': { discreto: 3, defensor: 1 }, 'dívida': { colaborador: 3 }, 'ferida': { defensor: 3 }, 'mar': { discreto: 1, defensor: 1 }
  },
  /**
   * A saga vem do mar onde o bando está: moldes desse mar e os gerais (sem mar). Só quando sobram menos que minSameSea
   * (sem repetir o da saga anterior) entram os de outros mares, e aí o do mesmo mar vale sameSeaWeight vezes mais.
   */
  minSameSea: 2,
  sameSeaWeight: 4,
  /** Atos do bando que ajudam quem sofre e que pioram, para todo molde do códex. */
  help: ['salvamento', 'libertar-ilha', 'resgate-preso', 'feito-tripulante', 'avisar-procurado'],
  harm: ['ataque-civis', 'entregar-procurado', 'saque-mercante', 'delatar-lacre'],
  /** Quem está no centro da saga do códex. */
  figure: { kind: 'civil', papel: 'gente do lugar' },
  /** Tensão das facções ligadas no desfecho: cai quando o bando ajudou, sobe quando piorou ou ninguém segurou. */
  heat: { ajudou: -2, piorou: 2, semA: -1, semB: 2 },
  /**
   * Quando o bando não agiu, outro bando do códex que navega naquele mar fica com a saga: resolve a crise (semA) ou
   * tira proveito dela (semB). Sai no jornal e, para quem está no mesmo mar, na cena. O mundo não espera o bando.
   */
  rival: {
    semA: 'O bando {bando}, do capitão {capitao}, resolveu a crise em {ilha} antes de todo mundo.',
    semB: 'O bando {bando}, do capitão {capitao}, tirou proveito da crise em {ilha} e saiu de lá mais forte.'
  },
  /** Começo de cada texto (o resto vem do molde). */
  lead: {
    hook: 'Em {ilha}, {figura} traz a notícia: ', stage: 'De {ilha} chega mais: ', crisis: 'Em {ilha}, a coisa aperta: ',
    ajudou: 'Em {ilha}, o bando pesou a favor de quem sofria. ', piorou: 'Em {ilha}, o bando ficou do lado de quem apertava. ',
    semA: 'Em {ilha}, a coisa se acertou sem o bando. ', semB: 'Em {ilha}, ninguém segurou a situação. '
  }
});

/**
 * Save enxuto (0.22.0): uma vez por mês de história o jogo arruma o que só cresce. Nada que o jogador vê
 * de perto some: só encurta o que ficou longe e quieto. Numa campanha de vinte sagas o save crescia uns 27 KB
 * por saga; o teste de 20 sagas (test-save-enxuto) segura o teto.
 */
const SAVE_TRIM_RULES = freezeDeep({
  /** De quantos em quantos dias o jogo arruma o save. */
  everyDays: 30,
  /**
   * Ilha onde o bando nunca pisou guarda só as linhas mais novas do histórico, e só as do último ano (a de perto
   * guarda ISLAND_LOG_RULES.kept): notícia velha de ilha distante ninguém mais conta.
   */
  farIslandLog: 3,
  farIslandDays: 365,
  /** Pessoa da ilha vista uma vez só, sem laço com o bando, fica quieta depois destes dias sem ser vista. */
  npcQuietDays: 120,
  /** O que uma pessoa quieta guarda da vida dela: as linhas e as metas mais novas (nome, ficha e nota ficam). */
  npcQuietHistory: 3,
  npcQuietGoals: 1,
  /** Relação que já é laço (para o bem ou para o mal): a pessoa não fica quieta. */
  npcTieScore: 5,
  /** Brigas longe da vista do bando que o save guarda. */
  clashesKept: 40
});

const SAGA_TUNING = freezeDeep({
  /** Calma entre duas sagas (melhoria 31): descanso, notícias e o próximo gancho. */
  calmDays: [14, 20],
  /** Do gancho até a crise: o bando pode ir ou não. */
  hookDays: [10, 16],
  /** Da crise até o desfecho. */
  crisisDays: [5, 8],
  /** Na calma, em porto, o descanso da cena toma dias: a calma maior passa em poucas cenas, não em dezenas. */
  calmRestHours: 60,
  /** Uma saga nova não cai nas últimas ilhas de outras sagas. */
  recentPlaces: 3,
  /** Ilhas do mesmo mar, as mais perto do bando, que podem receber a saga. */
  nearIslands: 10,
  /** Sagas guardadas no save (as mais velhas saem; o códex da partida guarda todas). */
  historyKept: 24
});

/**
 * Salto de tempo escolhido (0.22.0). Só o jogador pula, e pouco: o jogo oferece no fim de uma saga, com o
 * bando inteiro em porto e nada pegando fogo, e a oferta passa se ele não quiser.
 */
const TIME_SKIP = freezeDeep({
  /**
   * Sagas fechadas entre um salto e o próximo. Dez sagas são um ano de história: numa campanha de 20 cabem
   * dois saltos, e cada um pesa. Com menos que isso, pular viraria o jeito normal de treinar.
   */
  sagasBetween: 10,
  /** O primeiro só depois de três sagas: antes disso o bando ainda não tem vida para deixar para trás. */
  firstAfterSagas: 3,
  /** A oferta vale nos primeiros dias depois do desfecho; depois a vida segue. */
  offerDays: 6,
  /** Meses, nunca anos. O teto de 90 dias também é o que um celular roda de uma vez sem parecer travado. */
  choices: [
    { id: 'um-mes', label: 'um mês', after: 'Um mês depois', days: 30 },
    { id: 'dois-meses', label: 'dois meses', after: 'Dois meses depois', days: 60 },
    { id: 'tres-meses', label: 'três meses', after: 'Três meses depois', days: 90 }
  ],
  /** O mundo anda em passos curtos: um motim que comece no meio interrompe a estada antes do prazo dele acabar. */
  stepDays: 3,
  /** Um treino sério a cada tantos dias: o resto é ofício, comida e consertar o navio. */
  trainEveryDays: 6,
  /** Casco que o bando conserta em cada uma dessas folgas (o mesmo de um descanso na cena). */
  hullPerBreak: 4,
  /** Dias de salto que fazem um ano. Cada pessoa faz aniversário num dia próprio. */
  yearDays: 365,
  /** Linhas do resumo por assunto. */
  report: { learned: 4, islands: 2 }
});

/** A cena da volta. {ilha}, {quem}, {cap}. Sem número de sistema. */
const TIME_SKIP_LINES = freezeDeep({
  work: [
    'Em {ilha}, o bando acordou cedo, carregou saco, apanhou no treino e dormiu cedo. No primeiro domingo ninguém sabia o que fazer com a folga.',
    'O navio ficou de lado na areia de {ilha}, com o casco raspado e a vela estendida no varal de alguém. O bando treinou na praia até a praia cansar.',
    'A gente de {ilha} se acostumou com o barulho do bando treinando antes do sol. Na última semana, já reclamava quando ele atrasava.'
  ],
  cut: 'A estada acabou antes do combinado: a bordo, a conversa azedou.',
  older: 'Teve aniversário a bordo: {quem}. O bolo saiu torto e acabou rápido.',
  noBirthday: 'Ninguém fez aniversário nesse tempo, mas a roupa de uns apertou e a barba de outros cresceu.',
  learned: {
    forca: ['{quem} bate mais forte do que batia, e já não ri quando alguém duvida.', '{quem} voltou a desafiar quem sempre ganhava, e desta vez ganhou.'],
    estagio: ['{quem} passou de um ponto que vinha travado fazia tempo: {poder}.', 'Numa manhã qualquer, {quem} acertou o que errava desde sempre: {poder}.'],
    novo: ['{quem} voltou com uma coisa que não tinha: {poder}.'],
    treino: ['{quem} repetiu o mesmo movimento até ele sair sem pensar.', '{quem} treinou {poder} sem falar com ninguém, todo dia, na mesma pedra.', '{quem} ainda erra, mas agora sabe onde erra.', '{quem} ganhou fôlego e perdeu a pressa.'],
    capitao: '{quem} treinou junto com todo mundo, apanhou também, e não pediu para pararem.'
  },
  same: 'Ninguém virou outra pessoa em tão pouco tempo. Os calos engrossaram, e só.',
  left: '{quem} não está mais na mesa. Foi embora no meio da estada.',
  islandOne: ['{ilha} trocou de bandeira: a de agora é {dono}.', 'Em {ilha}, quem cobra a taxa do porto mudou. Agora a mão é {dono}.'],
  worldStill: 'Nos portos de perto, as bandeiras são as mesmas. Os preços, não.',
  posterUp: 'O cartaz de {quem} voltou ao muro com um valor maior, e a tinta ainda é nova.',
  posterSame: 'O cartaz do capitão desbotou no sol, mas ninguém arrancou.',
  noPoster: 'No muro do porto há caras novas nos cartazes. A do capitão ainda não está lá.',
  rival: {
    rival: '{rival} seguiu no mar esse tempo todo. Quem cruzou com ele conta que perguntou pelo bando.',
    inimiga: '{rival} não esqueceu. Passou por dois portos daqui perguntando onde o bando dormia.',
    aliada: '{rival} deixou recado no cais: segue vivo, segue no mar, e quer saber quem ainda está de pé.'
  },
  rivalNews: 'De {rival}, o jornal contou: "{texto}".',
  news: 'Do jornal velho que embrulhou peixe esse tempo todo, sobrou uma manchete: "{texto}".'
});

/**
 * Moldes de saga. paths: peso pela fama do bando (ARC_PATHS); help e harm: atos (DEED_TYPES) feitos na
 * ilha da saga, entre o gancho e o desfecho, que pesam a favor ou contra quem sofre; figure: quem está no
 * centro (gerado pelo motor procedural). Textos com {ilha}, {figura} e {papel}. Ninguém aqui é escolhido,
 * herdeiro ou profetizado: o que muda o fim é o que o bando faz, ou deixa de fazer.
 */
const SAGA_MOLDS = freezeDeep([
  { id: 'tirano', label: 'O dono do cais', paths: { defensor: 3, temido: 1, negociante: 1, colaborador: 1, discreto: 1 },
    figure: { kind: 'combatente', papel: 'quem manda no cais' },
    help: ['libertar-ilha', 'salvamento', 'briga', 'vitoria-marinha'], harm: ['ataque-civis', 'entregar-procurado', 'saque-mercante'],
    hook: '{figura}, {papel} de {ilha}, dobrou a taxa do porto e manda surrar quem não paga.',
    crisis: 'Em {ilha}, a gente de {figura} começou a tomar os barcos de pesca como pagamento.',
    ajudou: 'Em {ilha}, {figura} perdeu o cais, e os barcos voltaram para quem pesca.',
    piorou: 'Em {ilha}, {figura} saiu mais forte do que entrou, e o porto lembra quem ajudou.',
    semA: 'Em {ilha}, o povo tirou {figura} do cais sem ajuda de ninguém, e pagou caro por isso.',
    semB: 'Em {ilha}, {figura} continua mandando no cais, agora com o dobro de capangas.' },
  { id: 'cacada', label: 'O porto fechado', paths: { temido: 3, colaborador: 2, defensor: 1, discreto: 1 },
    figure: { kind: 'combatente', papel: 'caçador de recompensa' },
    help: ['avisar-procurado', 'briga', 'fuga-prisao', 'resgate-preso'], harm: ['entregar-procurado', 'contrato-cacador'],
    hook: '{figura}, {papel}, fechou o porto de {ilha} atrás de um procurado que ninguém viu.',
    crisis: 'Em {ilha}, {figura} começou a revistar casa por casa, e quem esconde alguém tem medo.',
    ajudou: 'Em {ilha}, {figura} foi embora de mãos vazias, e o porto abriu de novo.',
    piorou: 'Em {ilha}, {figura} levou o procurado e mais dois que estavam na mesma casa.',
    semA: 'Em {ilha}, o procurado fugiu de barco à noite, e {figura} foi atrás dele.',
    semB: 'Em {ilha}, {figura} achou o procurado, e o porto ficou três dias sem pescar.' },
  { id: 'febre', label: 'A febre do porto', paths: { defensor: 2, negociante: 2, discreto: 1, colaborador: 1 },
    figure: { kind: 'civil', papel: 'quem cuida dos doentes' },
    help: ['salvamento', 'mercado-negro', 'libertar-ilha'], harm: ['ataque-civis', 'saque-mercante'],
    hook: 'Uma febre corre em {ilha}, e {figura}, {papel}, diz que o remédio está preso num armazém trancado.',
    crisis: 'Em {ilha}, a febre chegou às crianças, e o armazém continua trancado.',
    ajudou: 'Em {ilha}, o remédio chegou a tempo, e {figura} anda pela orla sem dormir, mas sorrindo.',
    piorou: 'Em {ilha}, a febre levou mais gente do que devia, e {figura} não quer ouvir falar de piratas.',
    semA: 'Em {ilha}, {figura} arrombou o armazém sozinha com os vizinhos, e a febre recuou.',
    semB: 'Em {ilha}, a febre passou sozinha, depois de levar uma rua inteira.' },
  { id: 'disputa', label: 'Dois bandos, um porto', paths: { temido: 3, defensor: 1, negociante: 1, discreto: 1 },
    figure: { kind: 'combatente', papel: 'capitão de um bando pequeno' },
    help: ['briga', 'libertar-ilha', 'salvamento', 'vitoria-marinha'], harm: ['ataque-civis', 'saque-mercante'],
    hook: 'Dois bandos disputam {ilha}, e {figura}, {papel}, quer o porto para si.',
    crisis: 'Em {ilha}, os dois bandos já trocam tiros no cais, e as lojas fecharam.',
    ajudou: 'Em {ilha}, os dois bandos saíram do porto, e o cais voltou a ter feira.',
    piorou: 'Em {ilha}, {figura} ganhou o porto, e cobra pedágio de quem entra.',
    semA: 'Em {ilha}, os dois bandos se cansaram um do outro e foram brigar em outro mar.',
    semB: 'Em {ilha}, {figura} ficou com o porto, e o outro bando jurou voltar.' },
  { id: 'ocupacao', label: 'A ilha ocupada', paths: { defensor: 2, temido: 2, discreto: 1, negociante: 1 },
    figure: { kind: 'combatente', papel: 'oficial da Marinha' },
    help: ['fuga-prisao', 'resgate-preso', 'vitoria-marinha', 'base-atacada', 'avisar-procurado'], harm: ['delatar-lacre', 'entregar-procurado'],
    hook: 'A Marinha ocupou {ilha}, e {figura}, {papel}, prende quem fala alto no mercado.',
    crisis: 'Em {ilha}, {figura} mandou levar os presos para um navio-prisão.',
    ajudou: 'Em {ilha}, o navio-prisão partiu vazio, e {figura} pediu transferência.',
    piorou: 'Em {ilha}, o navio-prisão partiu cheio, com gente que confiou no bando.',
    semA: 'Em {ilha}, a Marinha foi embora depois de uma semana, levando só papéis.',
    semB: 'Em {ilha}, o navio-prisão partiu cheio, e ninguém sabe para onde.' },
  { id: 'naufragio', label: 'O casco nos recifes', paths: { defensor: 2, discreto: 2, negociante: 1, colaborador: 1 },
    figure: { kind: 'civil', papel: 'mestre de um navio mercante' },
    help: ['salvamento', 'feito-tripulante'], harm: ['saque-mercante', 'ataque-civis'],
    hook: 'Um mercante bateu nos recifes perto de {ilha}, e {figura}, {papel}, procura quem ajude no resgate.',
    crisis: 'Perto de {ilha}, o casco do mercante começou a ceder com gente dentro.',
    ajudou: 'Perto de {ilha}, todo mundo saiu vivo do casco, e {figura} conta essa história em todo porto.',
    piorou: 'Perto de {ilha}, o mercante foi saqueado antes de afundar, e {figura} lembra de cada rosto.',
    semA: 'Perto de {ilha}, os pescadores tiraram quase todos do casco antes de ele afundar.',
    semB: 'Perto de {ilha}, o casco afundou com metade da tripulação de {figura}.' },
  { id: 'festa', label: 'A festa que ninguém quer perder', paths: { discreto: 3, defensor: 1, negociante: 1, colaborador: 1 },
    figure: { kind: 'civil', papel: 'quem organiza a festa da ilha' },
    help: ['briga', 'salvamento', 'feito-tripulante'], harm: ['ataque-civis', 'saque-mercante'],
    hook: '{ilha} prepara a festa do ano, e {figura}, {papel}, teme a gente armada que chegou ao porto.',
    crisis: 'Na véspera da festa de {ilha}, a gente armada fechou o mercado.',
    ajudou: 'Em {ilha}, a festa aconteceu, e {figura} guardou um lugar na mesa para o bando.',
    piorou: 'Em {ilha}, a festa acabou em incêndio, e {figura} sabe quem começou.',
    semA: 'Em {ilha}, a festa aconteceu mais tarde, sem lanternas e sem música alta.',
    semB: 'Em {ilha}, a festa não aconteceu neste ano, pela primeira vez em muito tempo.' },
  { id: 'agiota', label: 'As dívidas compradas', paths: { negociante: 3, colaborador: 1, temido: 1, discreto: 1 },
    figure: { kind: 'civil', papel: 'agiota do porto' },
    help: ['libertar-ilha', 'briga', 'mercado-negro'], harm: ['ataque-civis', 'entregar-procurado'],
    hook: '{figura}, {papel} de {ilha}, comprou as dívidas de meio porto e cobra juros que ninguém consegue pagar.',
    crisis: 'Em {ilha}, {figura} começou a tomar as casas pelas dívidas.',
    ajudou: 'Em {ilha}, os papéis de {figura} viraram cinza, e as casas ficaram com quem morava nelas.',
    piorou: 'Em {ilha}, {figura} ficou com meia orla, e o bando é lembrado como quem ajudou a cobrar.',
    semA: 'Em {ilha}, os devedores se juntaram e pararam de pagar, e {figura} foi embora.',
    semB: 'Em {ilha}, {figura} ficou com as casas, e muita gente foi morar no cais.' }
]);

/** Troca {campos} de um texto dos arcos. Campo sem valor vira vazio. */
function arcText(tpl, fields) {
  const f = fields || {};
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (f[k] === undefined || f[k] === null ? '' : String(f[k])));
}

/** Lugar da ilha dentro do mar pelo código (GL-390 → 390; ilha nova do códex usa o `pos` dela). */
function islandPosition(code) {
  return atlasPos(UVP_SLICES.findIsland(String(code || '')) || { code });
}

/** A ilha é do arquipélago de passagem? (não conta ilha que ainda é só boato) */
function isPassageIsland(isl) {
  if (!isl || !/^GL-/.test(String(isl.code)) || isl.rumorOnly || regionOfPlace(isl) !== 'Grande Linha') return false;
  const p = islandPosition(isl.code);
  return p >= ARC_TUNING.passagePos[0] && p <= ARC_TUNING.passagePos[1];
}

/** O marco 15 do Chapéu de Palha cai nesta ilha perto deste dia? */
function clashesWithStrawHat(code, day, seed) {
  return strawHatSchedule(seed).some(m => m.n === ARC_TUNING.strawHatMilestone && m.code === code && Math.abs(m.day - Number(day)) <= ARC_TUNING.strawHatGuardDays);
}

/** Palco da catástrofe (S4-b): uma ilha da passagem pela semente, nunca a do marco 15. */
function pickPassageStage(seed) {
  const avoid = strawHatSchedule(seed).filter(m => m.n === ARC_TUNING.strawHatMilestone).map(m => m.code);
  const pool = baseIslandsOfRegion('Grande Linha').filter(i => isPassageIsland(i) && !avoid.includes(i.code));
  return pool.length ? pool[npcHash32('arco5-palco|' + seed) % pool.length] : null;
}

/**
 * Sorteia o tipo de catástrofe pela semente, pesado pela história da partida.
 * @param {string} seed
 * @param {Object<string, boolean>} facts chaves de CATASTROPHE_TYPES[].weights que são verdade
 * @returns {object} o tipo (entrada de CATASTROPHE_TYPES)
 */
function generateCatastrophe(seed, facts) {
  const f = facts || {};
  const weights = {};
  CATASTROPHE_TYPES.forEach(t => { weights[t.id] = 2 + Object.keys(t.weights).reduce((s, k) => s + (f[k] ? t.weights[k] : 0), 0); });
  const id = npcPickWeighted(npcRng('arco5-tipo|' + seed), weights);
  return CATASTROPHE_TYPES.find(t => t.id === id);
}

/**
 * Provas forjadas (6.6): escolhe fatos reais e diz o que viram. Contrato e morte pesam mais; a
 * chegada no porto é o último recurso (jogador pacífico).
 * @param {Array<{id: string, kind: string, text: string, place: string, causeId?: string}>} facts
 */
function forgeEvidence(facts, seed, count) {
  const order = ['contrato', 'morte', 'sumico', 'choque', 'acordo', 'recusa', 'feito', 'omissao', 'chegada'];
  const n = Math.max(1, Math.min(3, Number(count) || ARC_TUNING.EVIDENCE_COUNT));
  return (facts || []).slice()
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || npcHash32(seed + '|prova|' + a.id) - npcHash32(seed + '|prova|' + b.id) || String(a.id).localeCompare(String(b.id)))
    .slice(0, n)
    .map(x => ({ factId: x.id, causeId: x.causeId || null, kind: x.kind, truth: x.text, rumor: pro50DistortRumor(x.text, 2), proof: arcText(EVIDENCE_TWISTS[x.kind] || EVIDENCE_TWISTS.chegada, { lugar: x.place }) }));
}

/**
 * Os dois tripulantes que viram Supernova com o capitão (6.3 e 6.4): só os feitos públicos contam. No empate pelo
 * primeiro lugar, o braço direito vem antes, depois quem é Combatente.
 * @param {Array<{id: string, classId: string, rightHand?: boolean}>} members tripulantes vivos e livres
 * @param {Object<string, number>} feats feitos públicos por id
 * @returns {{first: (object|null), second: (object|null), tied: object[]}} `tied`: empate pela segunda vaga
 */
function rankPublicDeeds(members, feats) {
  const f = feats || {};
  const score = (m) => Number(f[m.id]) || 0;
  const post = (m) => (m.rightHand ? 2 : m.classId === 'combatente' ? 1 : 0);
  const list = (members || []).slice().sort((a, b) => score(b) - score(a) || post(b) - post(a) || String(a.id).localeCompare(String(b.id)));
  const [first = null, ...rest] = list;
  const second = rest[0] || null;
  const tied = second ? rest.filter(m => score(m) === score(second)) : [];
  return { first, second, tied: tied.length > 1 ? tied : [] };
}

/** Recompensa de um Supernova (6.7), já em milhões redondos e nunca abaixo do limiar. */
function supernovaBounty(m) {
  const T = ARC_TUNING;
  const base = 3 * (Number(m.bounty) || 0) + T.k_rank * (Math.max(0, rankIndex(m.rank)) + 1) + T.k_feito * (Number(m.feats) || 0);
  return Math.round(Math.max(T.SUPERNOVA_THRESHOLD, base) / 1000000) * 1000000;
}

/**
 * Os cartazes depois da catástrofe: três acima do limiar, cada um pelo que fez, e o resto abaixo. Ninguém fica no topo
 * por cargo: se um tripulante fez mais que o capitão, vale mais que o capitão.
 * @param {{captain: object, crew: object[], others?: object[]}} group cada um {id, bounty, rank, feats}
 */
function supernovaBounties(group) {
  const T = ARC_TUNING;
  const others = (group.others || []).map(o => ({ id: o.id, bounty: roundBounty(Math.min(T.belowThreshold, (Number(o.bounty) || 0) > 0 ? Math.max(o.bounty, o.bounty * T.otherCrewMult) : T.otherCrewFirstPoster)) }));
  return { captain: supernovaBounty(group.captain), crew: group.crew.map(supernovaBounty), others };
}

/** Alcunha que o Governo escreve no cartaz: o ato, o jeito da classe e a afinidade (6.5). */
function climaxNickname(actId, classId, affinityId) {
  const act = ARC_CLIMAX_ACTS.find(a => a.id === actId) || ARC_CLIMAX_ACTS[0];
  const noun = act.nouns[NICKNAME_GROUP_BY_CLASS[classId] || 'luta'];
  const ep = NICKNAME_EPITHET_BY_AFFINITY[affinityId];
  return ep ? noun + ' ' + ep : noun;
}

/** Saídas do clímax que cabem neste tipo de catástrofe (não responder é outra opção: `hold`). */
function climaxActsFor(typeId) {
  return ARC_CLIMAX_ACTS.filter(a => !a.hold && (!a.types || a.types.includes(typeId)));
}


// ========
// AS 12 CULTURAS NA HISTÓRIA (UVP_CULTURE_ENGINE, módulo 11; ADR 0010)
// ========
// Dados e contas puras. One Piece (cultura 0) já tem os 24 marcos do Chapéu de Palha: aqui ela ganha
// eventos e festas. As outras 11 têm seis marcos cada, que acontecem com ou sem o capitão. A semente,
// o fim do marco anterior e o ato do capitão pesam no fim (melhor, padrão ou pior); nada é garantido.

const CULTURE_TUNING = freezeDeep({
  /** Dia do primeiro marco e folga entre um marco e o seguinte (cada marco é de uma cultura diferente). */
  firstDay: 24, stepDays: 7, jitterDays: 3,
  /** O boato corre antes; a escolha abre dias antes e fecha no dia em que o marco se resolve. */
  noticeDays: 8, daysBefore: 3,
  /** Marco do Chapéu de Palha e marco de cultura não dividem ilha. Candidatas guardadas por marco. */
  candidates: 6,
  /** Dias que uma figura ferida num marco fica fora dos eventos de porto. */
  hurtDays: 30,
  bondMin: -5, bondMax: 5,
  /** Laço que um ato num marco muda. Lucrar com a desgraça custa; assistir não muda nada. */
  bondByAct: { ajudar: 2, atrapalhar: -2, lucrar: -1, assistir: 0 },
  /** Nota com a facção que anda com a cultura. */
  repByAct: { ajudar: 5, atrapalhar: -8, lucrar: -2, assistir: 0 },
  /** A partir daqui a cultura chama o capitão de amigo (boato de longe, ajuda no arco 5); até aqui, ninguém conta nada. */
  friendAt: 3, shunnedAt: -3,
  /** Peso de cada fim (melhor, padrao, pior) pelo ato do capitão; 'nenhum' = o mundo sozinho. */
  outcomes: {
    nenhum: { melhor: 20, padrao: 60, pior: 20 },
    ajudar: { melhor: 70, padrao: 28, pior: 2 },
    atrapalhar: { melhor: 5, padrao: 35, pior: 60 }
  },
  /** O fim anterior puxa o seguinte; faltar a figura principal pesa para o pior. */
  carryOver: 10, absentLead: 20,
  event: {
    /** Chance por cena no porto, cenas de folga entre dois eventos e duração em cenas. */
    sceneChancePct: 35, gapScenes: 4, scenes: 2,
    weight: { local: 6, regional: 3, raro: 1 },
    /** Festa: volta a cada tantos dias, fica aberta por alguns, e o dia sai da semente. */
    festaEveryDays: 60, festaOpenDays: 5, festaMorale: 6
  },
  /** Casco poupado na fuga do arco 5 quando o palco é de uma cultura amiga. */
  arcHullSaved: 5
});

/**
 * Preço de cada ato. A mesma linha mostra o preço na escolha e cobra depois (UVP_CULTURE_ENGINE).
 * `keep` é o que precisa sobrar: sem isso a escolha não aparece. `share` é a parte do ganho da região.
 */
const CULTURE_COSTS = freezeDeep({
  comida: { preco: 'Comida do porão', supplies: 8, keep: 5 },
  casco: { preco: 'Madeira do próprio casco', hull: 8, keep: 20 },
  ferida: { preco: 'O capitão sai machucado', injuryDays: 4 },
  dia: { preco: 'Um dia inteiro', hours: 24 },
  moedas: { preco: 'Moedas do cofre', share: 0.25 },
  nome: { preco: 'O nome do bando na boca da guarda', heat: 1 },
  '': { preco: 'Umas horas' }
});

/** Ferimentos do preço 'ferida' (leves; saram em dias). */
const CULTURE_INJURIES = freezeDeep([
  { label: 'Corte no braço', part: 'braço' }, { label: 'Joelho inchado', part: 'perna' },
  { label: 'Costela dolorida', part: 'tronco' }, { label: 'Mão queimada de corda', part: 'mão' }
]);

/** Nome curto para a prosa, quando o primeiro nome não serve. */
const CULTURE_SHORT_NAMES = freezeDeep({
  'CAN-VAMPIRA-ROGUE': 'Vampira', 'CAN-HOMEM-DE-GELO-BOBBY-DRAKE': 'Bobby', 'CAN-JIM-GORDON': 'Gordon', 'ANT-04': 'Kuroda',
  'ANT-05': 'Irmão Caelo', 'ANT-06': 'a Sombra do Cais'
});

/** Facção que anda com cada cultura (índice de CULTURES), quando existe uma. */
const CULTURE_FACTIONS = freezeDeep({ 1: 'fac-shino', 2: 'fac-juju', 3: 'fac-bc', 5: 'fac-hun', 10: 'fac-x' });

/** Como a gente de uma cultura vê o bando, pelo laço (do pior ao melhor). */
const CULTURE_BONDS = freezeDeep([
  { min: -5, label: 'Portas fechadas' }, { min: -2, label: 'Olhar torto' }, { min: 0, label: 'Desconhecidos' },
  { min: 1, label: 'Bem recebidos' }, { min: 3, label: 'Amigos' }, { min: 5, label: 'Gente da casa' }
]);

/**
 * Laços entre as culturas (docs/lore/codex/culturas/lacos.md): os 66 pares. Ajudar uma cultura num
 * marco agrada as aliadas dela e desagrada as que têm rixa com ela.
 * Linha i: tom com as culturas i+1, i+2, … (a = aliança, c = comércio, d = desconfiança, e = respeito, x = rixa).
 */
const CULTURE_TIES = freezeDeep(['cdxeceadcad', 'adedecxcex', 'dadaeedca', 'eccexxxd', 'eaedcec', 'ccxcxd', 'aecae', 'daac', 'cxd', 'dc', 'a']);
const CULTURE_TIE_LABELS = freezeDeep({ a: 'aliança', c: 'comércio', d: 'desconfiança', e: 'respeito', x: 'rixa' });

/** O que o jornal conta do bando num marco. Assistir não é notícia. */
const CULTURE_ACT_NEWS = freezeDeep({ ajudar: 'foi visto ajudando', atrapalhar: 'foi visto no meio da confusão', lucrar: 'foi visto vendendo na porta' });

/** Como a cena abre cada escolha de marco, antes do que acontece depois. */
const CULTURE_ACT_OUTCOMES = freezeDeep({
  ajudar: '{cap} arregaça as mangas antes que alguém peça.', atrapalhar: '{cap} espera o cais esvaziar.',
  lucrar: '{cap} faz as contas e gosta do resultado.', assistir: '{cap} acha um lugar com boa vista e fica quieto.'
});

const CULTURE_ACTS = freezeDeep(['ajudar', 'atrapalhar', 'lucrar', 'assistir']);

const CULTURE_MILESTONES = codexCongelar(codexColecao('CULTURE_MILESTONES'));

/** Eventos de porto e festas, na ordem de CULTURES (docs/lore/codex/culturas/<cultura>/eventos-no-jogo.md). */
// O texto de cada evento (t) chega no pacote 'mundo', junto do primeiro toque: por isso a lista não é congelada.
const CULTURE_EVENTS = codexColecao('CULTURE_EVENTS');
/** Evento do relógio do mundo (EVT-001 a 010): dura tantos dias e acaba, com ou sem o capitão. */
const WORLD_EVENT_DAYS = 12;
/** Estado de uma peça para avisar o jogador: '' (inteira), 'gasta', 'por um fio' (até um décimo) ou 'quebrada'. */
function gearWearLabel(durability, max) {
  const part = durability / Math.max(1, max);
  return durability <= 0 ? 'quebrada' : part <= 0.1 ? 'por um fio' : part < ITEM_TUNING.wornAt ? 'gasta' : '';
}
/** Evento do códex no porto: risco pelo tipo, e a fama que o rank do capitão já vale (cada degrau) além da nota da ilha. */
const CODEX_EVENT_RULES = freezeDeep({
  weight: 3, famePerRank: 10,
  risk: { encontro: 'Gente nova cobra conversa nova', zona_perigosa: 'Quem mora aqui não passa por ali', crise: 'O porto inteiro está olhando', boato: 'Pode ser só conversa', prova: 'Falhar na frente dos outros', comercio: 'Alguém sai perdendo', investigacao: 'Alguém não quer que se pergunte' }
});

/** Nome da cultura sem a obra entre parênteses. */
function cultureName(index) { return String(CULTURES[index] || '').replace(/\s*\(.*\)$/, ''); }

/** Índice da cultura de uma ilha do atlas (ou -1). */
function cultureIndexOf(isl) { return isl ? CULTURES.indexOf(normalizeCulture(isl.culture)) : -1; }

/** Rótulo do laço (CULTURE_BONDS). */
function cultureBondLabel(score) {
  const n = Number(score) || 0;
  return CULTURE_BONDS.reduce((best, b) => (n >= b.min ? b : best), CULTURE_BONDS[0]).label;
}

/** Tom entre duas culturas: 'a', 'c', 'd', 'e' ou 'x' (null para a própria). */
function cultureTie(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return lo === hi || !CULTURE_TIES[lo] ? null : CULTURE_TIES[lo][hi - lo - 1] || null;
}

/** Nome da figura na prosa. */
function cultureShortName(id) {
  if (CULTURE_SHORT_NAMES[id]) return CULTURE_SHORT_NAMES[id];
  const e = npcBankById(id);
  return e ? (e.id.startsWith('CAN-') ? e.name.replace(/\s*\(.*\)$/, '').split(' ')[0] : e.name) : 'alguém';
}

/**
 * Troca {ilha} e {1}, {2}… pelo nome. Quem falta (morto, no bando ou fora de cena) vira "quem ficou no
 * lugar de X". Cuida da maiúscula no começo da frase e da contração (de + o = do).
 * @param {string} text
 * @param {{ilha?: string, figures?: string[], absent?: Set<string>|string[]}} vars
 */
function cultureText(text, vars) {
  const v = vars || {};
  const gone = new Set(v.absent || []);
  const nameOf = (k) => {
    const id = (v.figures || [])[Number(k) - 1];
    if (!id) return 'alguém';
    const name = cultureShortName(id);
    return gone.has(id) ? ('quem ficou no lugar de ' + name).replace(/ de (o|a) (?=[A-Z])/, (_m, g) => ' d' + g + ' ') : name;
  };
  const JOIN = { de: { o: 'do', a: 'da' }, em: { o: 'no', a: 'na' }, por: { o: 'pelo', a: 'pela' }, a: { o: 'ao', a: 'à' } };
  return String(text || '')
    .replace(/\{ilha\}/g, () => v.ilha || 'uma ilha')
    .replace(/([.!?] )?((?:\b(?:de|em|por|a) )?)\{(\d)\}/g, (_m, start, prep, k, at) => {
      let name = nameOf(k);
      const p = prep.trim();
      const art = /^(o|a) /.exec(name);
      const joined = p && art && JOIN[p] ? JOIN[p][art[1]] + name.slice(1) : prep + name;
      return (start || '') + (start || at === 0 ? capitalizeFirst(joined) : joined);
    });
}

/**
 * Agenda dos 66 marcos para uma semente (função pura): dia e ilhas candidatas de cada um, em ordem de dia.
 * A primeira candidata que ainda existe é a ilha do marco (UVP_CULTURE_ENGINE).
 * @returns {ReadonlyArray<{key: string, culture: number, n: number, title: string, region: string, day: number, codes: string[]}>}
 */
const _cultureScheduleMemo = new Map();
function cultureSchedule(seedKey) {
  const key = String(seedKey || 'uvp');
  if (!_cultureScheduleMemo.has(key)) _cultureScheduleMemo.set(key, freezeDeep(buildCultureSchedule(key)));
  return _cultureScheduleMemo.get(key);
}
function buildCultureSchedule(seedKey) {
  const T = CULTURE_TUNING;
  const rnd = npcRng('culturas-ordem|' + seedKey);
  const order = Array.from(new Set(CULTURE_MILESTONES.map(m => m.culture)));
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const taken = new Set(strawHatSchedule(seedKey).map(m => m.code));
  const stage = pickPassageStage(seedKey);
  if (stage) taken.add(stage.code);
  CULTURE_MILESTONES.forEach(m => { if (m.t.at) taken.add(m.t.at); });
  return CULTURE_MILESTONES.map(m => {
    const slot = (m.n - 1) * order.length + order.indexOf(m.culture);
    const h = npcHash32('cultura-marco|' + seedKey + '|' + m.key);
    const all = baseIslandsOfRegion(m.region).filter(i => !i.rumorOnly);
    const free = all.filter(i => !taken.has(i.code));
    const own = free.filter(i => cultureIndexOf(i) === m.culture);
    // Primeiro as ilhas da própria cultura; região de uma ilha só (Portal, Inferno) usa a que tem.
    const pool = own.length ? own : free.length ? free : all;
    const codes = [];
    if (m.t.at) codes.push(m.t.at);
    for (let k = 0; k < pool.length && codes.length < T.candidates; k++) { const c = pool[(h + k) % pool.length].code; if (!codes.includes(c)) codes.push(c); }
    if (own.length || free.length) codes.forEach(c => taken.add(c));
    return { key: m.key, culture: m.culture, n: m.n, title: m.title, region: m.region, day: T.firstDay + slot * T.stepDays + (h >>> 8) % T.jitterDays, codes };
  }).sort((a, b) => a.day - b.day || a.culture - b.culture);
}

/**
 * Peso de cada fim de um marco. Pura.
 * @param {{prev?: string|null, act?: string|null, absent?: boolean}} facts fim anterior, ato do capitão, falta da figura principal
 */
function cultureOutcomeWeights(facts) {
  const f = facts || {};
  const T = CULTURE_TUNING;
  const w = Object.assign({}, T.outcomes[f.act] || T.outcomes.nenhum);
  if (f.prev === 'melhor' || f.prev === 'pior') w[f.prev] += T.carryOver;
  if (f.absent) w.pior += T.absentLead;
  return w;
}

/** Fim sorteado pela semente com os pesos de cultureOutcomeWeights. */
function cultureOutcome(seedKey, key, facts) {
  const w = cultureOutcomeWeights(facts);
  let x = npcRng('cultura-fim|' + seedKey + '|' + key)() * (w.melhor + w.padrao + w.pior);
  return ['melhor', 'padrao', 'pior'].find(k => (x -= w[k]) < 0) || 'padrao';
}

/** A festa está aberta neste dia? O calendário sai da semente e volta a cada CULTURE_TUNING.event.festaEveryDays. */
function cultureFestaOpen(seedKey, eventId, day) {
  const E = CULTURE_TUNING.event;
  return (Number(day) + npcHash32('festa|' + seedKey + '|' + eventId) % E.festaEveryDays) % E.festaEveryDays < E.festaOpenDays;
}

/** Lê a mini-linguagem de efeitos (["shock:guerra:5", "people:fac-mn:3", "fora:CAN-X"]). Pura. */
function parseCultureFx(fx) {
  return (fx || []).map(part => {
    const [op, a, b] = part.split(':');
    if (op === 'pact') { const [x, y] = a.split('|'); return { op, a: x, b: y }; }
    if (op === 'fora' || op === 'ferido') return { op, id: a };
    if (op === 'shock') return { op, kind: a, severity: Number(b) };
    if (op === 'heat' || op === 'people') return { op, fac: a, delta: Number(b) };
    return { op };
  });
}
