// === UVP MODULE 02: CATÁLOGOS DE PODERES, ITENS, BANCO DE NPCs, PROPACK & LORE ===
/** O que um tripulante faz sozinho no dia. As com `order` têm efeito próprio e podem ser pedidas pelo capitão. */
const CREW_ACTIVITIES = [
  { id: 'estudar_item', where: 'Navio', label: 'Estudar item do navio / inventário', cost: 16, gain: '+conhecimento / evolução de item' },
  { id: 'treinar_tecnica', where: 'Navio', label: 'Treinar combate / técnica no convés', cost: 24, gain: '+domínio / progresso de combate' },
  { id: 'pescar_conves', order: true, where: 'Navio', label: 'Pescar no convés', cost: 12, gain: '+rações (+4% comida)' },
  { id: 'manutencao_casco', order: true, where: 'Navio', label: 'Manutenção de casco e velas', cost: 20, gain: '+3% casco / prevenção de avaria' },
  { id: 'mapear_rotas', where: 'Navio', label: 'Mapear correntes e Log Pose', cost: 14, gain: '+precisão de navegação' },
  { id: 'cozinhar_banquete', order: true, where: 'Navio', label: 'Preparar refeição reforçada', cost: 15, gain: '+moral da tripulação' },
  { id: 'vigiar_horizonte', where: 'Navio', label: 'Vigiar o horizonte no cesto da gávea', cost: 14, gain: '+alerta contra emboscada' },
  { id: 'explorar_porto', where: 'Ilha', label: 'Explorar porto e becos locais', cost: 18, gain: '+pista / encontro aleatório' },
  { id: 'negociar_suprimentos', where: 'Ilha', label: 'Negociar suprimentos na feira', cost: 14, gain: '+água / rações / economia' },
  { id: 'investigar_rumor', where: 'Ilha', label: 'Investigar rumor com moradores', cost: 16, gain: '+rumor verdadeiro ou falso' },
  { id: 'ajudar_moradores', where: 'Ilha', label: 'Ajudar moradores / serviço local', cost: 20, gain: '+reputação local / confiança' },
  { id: 'treinar_ilha', where: 'Ilha', label: 'Treinar em terreno da ilha', cost: 25, gain: '+adaptação de terreno / técnica' },
  { id: 'descansar', order: true, where: 'Navio/Ilha', label: 'Descansar (trava até próxima cena/dia)', cost: -45, gain: '+45% estamina (não faz outra atividade neste dia)' }
];

// =========================================================
// CLASSES DA TRIPULAÇÃO (Classe/Subclasse) — fonte: docs/lore/doze-universos-e-tripulacao.md, seção 5
// A classe é a função a bordo e é ela que pesa em viagem, reparo, comida, cura e moral.
// A subclasse é a especialização ou uma segunda classe (ex.: Cozinheiro/Combatente).
// A afinidade de poder é independente da classe. Não há teto de combatentes.
// =========================================================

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

// =========================================================
// VONTADE PRÓPRIA DA TRIPULAÇÃO (ideias do jogo anterior): dados e contas puras.
// Quem não recebeu tarefa escolhe o que fazer pela função, pela necessidade do navio e pelo gênio.
// Todo ato custa e rende de verdade; quem grava é o UVP_CREW_ENGINE (11).
// =========================================================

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
  /** Gorjeta e aposta na East Blue; os outros mares seguem a escala de preços. */
  tipBerries: 60,
  betBerries: 200,
  betWinPct: 45,
  /** Só aposta quando o cofre aguenta esta quantidade de apostas. */
  betReserve: 10,
  lifePct: 45,
  watchHeat: 1,
  tensionPerDefiance: 6,
  tensionCalm: 1
});

/**
 * Atos que um tripulante faz sem ninguém pedir. activity = custo de estamina (CREW_ACTIVITIES);
 * classes = funções que puxam o ato; need(c) = 0 (não cabe agora) a 3 (urgente); where: 'mar', 'ilha' ou 'todos'.
 * gain = o que muda no jogo; defies = contraria a ordem do dia. action e why entram na cena: sem números.
 */
const CREW_FREE_ACTS = Object.freeze([
  { id: 'consertar_casco', mark: 'Reparo', activity: 'manutencao_casco', where: 'todos', classes: ['carpinteiro', 'inventor'], need: c => (c.hull >= 100 ? 0 : c.hull < 50 ? 3 : 1), gain: { hull: 3, supplies: -1 }, action: ['Trocou as tábuas gastas do costado antes que alguém reclamasse do barulho.', 'Passou a manhã no costado, tapando fresta com estopa e piche.'], why: 'O casco rangeu de noite, e só um deles levantou.' },
  { id: 'pescar', mark: 'Mantimentos', activity: 'pescar_conves', where: 'todos', classes: ['cozinheiro', 'timoneiro', 'vigia'], need: c => (c.supplies >= 95 ? 0 : c.supplies < 40 ? 3 : 1), gain: { supplies: 3 }, action: ['Jogou a rede pela popa e voltou com o balde pesado.', 'Pescou até a linha cortar a mão e encheu a salmoura.'], why: 'Contou os barris e não gostou da conta.' },
  { id: 'cozinhar', mark: 'Moral', activity: 'cozinhar_banquete', where: 'todos', classes: ['cozinheiro'], need: c => (c.morale >= 95 || c.supplies < 25 ? 0 : c.morale < 60 ? 3 : 1), gain: { morale: 3, supplies: -2, calm: 3 }, action: ['Fez ensopado para todo mundo e não deixou ninguém comer em pé.', 'Abriu o tempero guardado e encheu a mesa do convés.'], why: 'Viu gente demais comendo de cabeça baixa.' },
  { id: 'cuidar_feridos', mark: 'Cuidado', activity: 'ajudar_moradores', where: 'todos', classes: ['medico'], need: c => (c.hurt ? 3 : 0), gain: { heal: 1, supplies: -1 }, action: ['Trocou os curativos de {ferido} e passou a noite ao lado da rede.', 'Ferveu água, lavou o corte de {ferido} e proibiu o convés por um dia.'], why: 'O ferimento cheirava pior do que ontem.' },
  { id: 'conferir_rota', mark: 'Rota', activity: 'mapear_rotas', where: 'todos', classes: ['navegador', 'timoneiro'], need: c => (c.fatigue > 40 ? 2 : c.fatigue > 0 ? 1 : 0), gain: { fatigue: -3 }, action: ['Refez a carta das correntes e dividiu melhor os turnos do leme.', 'Mediu o sol, riscou a rota velha e marcou outra, mais curta para os braços.'], why: 'A última vigília acabou com gente dormindo no cordame.' },
  { id: 'vigiar', mark: 'Vigia', activity: 'vigiar_horizonte', where: 'todos', classes: ['vigia', 'artilheiro'], need: c => (c.heat > 0 ? 3 : 1), gain: { watch: 1 }, action: ['Subiu na gávea antes do sol e marcou o caminho de cada vela à vista.', 'Seguiu a ronda de longe e mudou o navio de lugar antes da volta dela.'], why: 'Viu a mesma vela duas vezes no mesmo dia.' },
  { id: 'tocar_musica', mark: 'Moral', activity: 'cozinhar_banquete', where: 'todos', classes: ['musico'], need: c => (c.morale >= 95 ? 0 : c.morale < 60 ? 3 : 1), gain: { morale: 2, calm: 5 }, action: ['Puxou uma cantiga no convés e não parou até o último sentar.', 'Escreveu a história da semana em verso e cantou errado de propósito.'], why: 'O silêncio do convés estava ficando comprido.' },
  { id: 'treinar', mark: 'Treino', activity: 'treinar_tecnica', where: 'todos', classes: ['combatente', 'artilheiro', 'especialista'], need: c => (c.trained ? 0 : 1), gain: { training: 1 }, action: ['Repetiu o mesmo movimento até a camisa pingar.', 'Amarrou peso nos braços e fez o trabalho do dia assim.'], why: 'Lembrou de uma falha que ninguém mais viu.' },
  { id: 'estudar_peca', mark: 'Procedência', activity: 'estudar_item', where: 'todos', classes: ['inventor', 'especialista', 'artilheiro'], need: c => (c.unknownPiece ? 3 : 0), gain: { study: 1 }, action: ['Virou {peca} do avesso até achar a marca de quem fez.', 'Comparou as marcas de {peca} com um caderno velho e anotou o que faltava.'], why: 'Ninguém a bordo sabia dizer de onde aquilo veio.' },
  { id: 'ouvir_rumor', mark: 'Boato', activity: 'investigar_rumor', where: 'ilha', classes: ['vigia', 'especialista', 'musico', 'navegador'], need: c => (c.berries >= c.tip ? 1 : 0), gain: { rumor: 1, berries: 'tip' }, action: ['Pagou uma rodada na taverna e voltou com um nome.', 'Sentou perto dos estivadores e deixou que falassem.'], why: 'Uma conversa parou quando o bando passou.' },
  { id: 'ajudar_moradores', mark: 'Ilha', activity: 'ajudar_moradores', where: 'ilha', classes: ['medico', 'carpinteiro', 'cozinheiro'], need: c => (c.supplies < 20 ? 0 : 1), gain: { rep: 2, supplies: -1 }, action: ['Consertou o telhado de uma viúva perto do cais e não cobrou.', 'Passou a tarde carregando água com os moradores da rua de cima.'], why: 'Pediram ajuda a quem estava mais perto.' },
  { id: 'dar_comida', mark: 'Contra a ordem', activity: 'negociar_suprimentos', where: 'ilha', classes: [], need: c => (c.supplies < 40 ? 0 : 1), gain: { rep: 4, supplies: -4 }, defies: true, action: ['Tirou comida do porão e distribuiu no cais sem pedir licença.'], why: 'Havia criança olhando para os barris.' },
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
 * quem tem Akuma no Mi mantém a fruta e ganha a afinidade ao lado.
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

function _ib(id, name, slot, kind, system, axis, baseRank, note, extra) {
  return Object.freeze(Object.assign({ id, name, slot, kind, system, axis, baseRank, note }, extra || {}));
}

/**
 * Bases de item: armas, defesas, acessórios e consumíveis de cada um dos 12 sistemas de poder,
 * mais o equipamento comum do mar (system null). Nomes e textos próprios do jogo.
 * axis: no acessório, o eixo que ele reforça; na arma, o estilo (PD corpo a corpo, HT à distância);
 * na defesa e no consumível, o eixo do corpo (RV) ou da energia (EI). restores: 'hp' ou 'energy' nos consumíveis.
 */
const ITEM_BASES = Object.freeze([
  _ib('IB-HAK-1', 'Katana de bordo', 'arma', 'Espada', 'haki', 'PD', 'D', 'Lâmina reta de convés, boa para quem aprende a revestir o aço com vontade.'),
  _ib('IB-HAK-2', 'Pistola de pederneira', 'arma', 'Pistola', 'haki', 'HT', 'E', 'Arma de cano curto; com Haki de observação, cada tiro acha a brecha.'),
  _ib('IB-HAK-3', 'Casaco de capitão reforçado', 'defesa', 'Casaco', 'haki', 'RV', 'E', 'Couro grosso forrado de lona; aguenta corte e sal.'),
  _ib('IB-HAK-4', 'Log Pose de pulso', 'acessorio', 'Instrumento', 'haki', 'IP', 'D', 'Bússola de agulha magnética que aponta a próxima ilha.'),
  _ib('IB-HAK-5', 'Carne de porto defumada', 'consumivel', 'Comida', 'haki', 'RV', 'E', 'Peça grande de carne que devolve o fôlego depois da luta.', { restores: 'hp' }),

  _ib('IB-CHK-1', 'Kunai de arremesso', 'arma', 'Adaga / Arremesso', 'chakra', 'HT', 'E', 'Lâmina curta com argola; aceita selos explosivos.'),
  _ib('IB-CHK-2', 'Shuriken gigante dobrável', 'arma', 'Arremesso', 'chakra', 'PD', 'D', 'Quatro pás que se abrem no ar; pesada e precisa.'),
  _ib('IB-CHK-3', 'Colete tático de clã', 'defesa', 'Colete', 'chakra', 'RV', 'D', 'Colete de bolsos para pergaminhos, com placas finas no peito.'),
  _ib('IB-CHK-4', 'Bandana com placa de clã', 'acessorio', 'Bandana', 'chakra', 'EI', 'E', 'Placa de metal gravada com o símbolo da vila escondida.'),
  _ib('IB-CHK-5', 'Pílula de soldado', 'consumivel', 'Pílula', 'chakra', 'EI', 'D', 'Concentrado de ervas que devolve chakra em batalha.', { restores: 'energy' }),

  _ib('IB-JJK-1', 'Ferramenta amaldiçoada de lâmina curta', 'arma', 'Adaga', 'energia_amaldicoada', 'PD', 'C', 'Lâmina impregnada de energia amaldiçoada; fere maldições sem técnica própria.'),
  _ib('IB-JJK-2', 'Bastão segmentado amaldiçoado', 'arma', 'Bastão', 'energia_amaldicoada', 'HT', 'C', 'Três segmentos presos por corrente; o golpe vem de onde não se espera.'),
  _ib('IB-JJK-3', 'Uniforme da escola de feitiçaria', 'defesa', 'Uniforme', 'energia_amaldicoada', 'RV', 'D', 'Tecido escuro reforçado e costurado com fio consagrado.'),
  _ib('IB-JJK-4', 'Óculos de véu', 'acessorio', 'Óculos', 'energia_amaldicoada', 'EI', 'D', 'Lentes escuras que mostram resíduos de energia amaldiçoada.'),
  _ib('IB-JJK-5', 'Talismã de selamento', 'consumivel', 'Talismã', 'energia_amaldicoada', 'EI', 'D', 'Papel selado que recolhe energia dispersa e devolve ao portador.', { restores: 'energy' }),

  _ib('IB-MAN-1', 'Grimório de capa gasta', 'arma', 'Grimório', 'mana', 'EI', 'D', 'Livro de feitiços que escolhe o dono; mais páginas se abrem com o uso.'),
  _ib('IB-MAN-2', 'Espada de mana condensada', 'arma', 'Espada', 'mana', 'PD', 'C', 'Lâmina feita de mana sólida presa a um punho de ferro.'),
  _ib('IB-MAN-3', 'Manto de esquadrão', 'defesa', 'Manto', 'mana', 'RV', 'D', 'Manto com o brasão do esquadrão; tecido que dispersa feitiços fracos.'),
  _ib('IB-MAN-4', 'Pedra de mana lapidada', 'acessorio', 'Gema', 'mana', 'EI', 'C', 'Pedra que guarda mana e solta aos poucos.'),
  _ib('IB-MAN-5', 'Poção de mana', 'consumivel', 'Poção', 'mana', 'EI', 'D', 'Frasco azulado que repõe mana.', { restores: 'energy' }),

  _ib('IB-REI-1', 'Lâmina espiritual sem nome', 'arma', 'Katana', 'reiatsu', 'PD', 'D', 'Espada que ainda não revelou o nome; cresce com o reiatsu do portador.'),
  _ib('IB-REI-2', 'Arco de partículas espirituais', 'arma', 'Arco', 'reiatsu', 'HT', 'C', 'Arco que junta partículas espirituais do ar em flechas.'),
  _ib('IB-REI-3', 'Haori de capitão do dojô', 'defesa', 'Haori', 'reiatsu', 'RV', 'C', 'Haori branco com o número do dojô bordado nas costas.'),
  _ib('IB-REI-4', 'Distintivo de guarda de almas', 'acessorio', 'Distintivo', 'reiatsu', 'IP', 'D', 'Placa de madeira que vibra perto de almas perdidas.'),
  _ib('IB-REI-5', 'Pílula de recuperação de alma', 'consumivel', 'Pílula', 'reiatsu', 'EI', 'D', 'Pílula que acalma a alma e devolve reiatsu.', { restores: 'energy' }),

  _ib('IB-NEN-1', 'Ioiôs de aço pesado', 'arma', 'Ioiô', 'nen', 'HT', 'D', 'Par de ioiôs de quase vinte quilos; só leve para quem treinou.'),
  _ib('IB-NEN-2', 'Baralho de cartas afiadas', 'arma', 'Arremesso', 'nen', 'HT', 'E', 'Cartas comuns que cortam como lâmina quando recebem aura.'),
  _ib('IB-NEN-3', 'Roupa de caçador licenciado', 'defesa', 'Roupa', 'nen', 'RV', 'D', 'Traje de viagem resistente, com bolsos escondidos.'),
  _ib('IB-NEN-4', 'Licença de caçador', 'acessorio', 'Licença', 'nen', 'IP', 'C', 'Cartão que abre portas, arquivos e leilões fechados.'),
  _ib('IB-NEN-5', 'Ração de caçador', 'consumivel', 'Comida', 'nen', 'RV', 'E', 'Comida seca para caçadas longas.', { restores: 'hp' }),

  _ib('IB-RES-1', 'Lâmina de aço solar', 'arma', 'Katana', 'respiracao', 'PD', 'C', 'Aço forjado de minério que absorve sol; corta demônios.'),
  _ib('IB-RES-2', 'Chicote de aço solar', 'arma', 'Chicote', 'respiracao', 'HT', 'C', 'Lâmina flexível que ondula com a respiração do usuário.'),
  _ib('IB-RES-3', 'Uniforme de caçador de demônios', 'defesa', 'Uniforme', 'respiracao', 'RV', 'D', 'Tecido escuro que resiste a garras fracas.'),
  _ib('IB-RES-4', 'Amuleto de glicínia', 'acessorio', 'Amuleto', 'respiracao', 'EI', 'D', 'Flor seca de glicínia que afasta criaturas da noite.'),
  _ib('IB-RES-5', 'Chá de glicínia', 'consumivel', 'Chá', 'respiracao', 'RV', 'D', 'Chá amargo que fecha cortes e acalma o fôlego.', { restores: 'hp' }),

  _ib('IB-KI-1', 'Bastão extensível do templo', 'arma', 'Bastão', 'ki', 'PD', 'D', 'Bastão vermelho que cresce quando recebe ki.'),
  _ib('IB-KI-2', 'Luvas pesadas de treino', 'arma', 'Luvas', 'ki', 'HT', 'E', 'Luvas com chumbo; cada golpe treina o braço.'),
  _ib('IB-KI-3', 'Gi com pesos de treino', 'defesa', 'Gi', 'ki', 'RV', 'E', 'Roupa de treino com pesos costurados.'),
  _ib('IB-KI-4', 'Radar de esferas', 'acessorio', 'Instrumento', 'ki', 'IP', 'C', 'Aparelho que pisca perto de esferas e relíquias de ki.'),
  _ib('IB-KI-5', 'Feijão dos eremitas', 'consumivel', 'Grão', 'ki', 'RV', 'B', 'Um único grão que fecha feridas e devolve as forças.', { restores: 'hp' }),

  _ib('IB-FER-1', 'Espada colossal de ferro bruto', 'arma', 'Espada Pesada', 'ferro_negro', 'PD', 'C', 'Bloco de ferro afiado; poucos conseguem erguer.'),
  _ib('IB-FER-2', 'Besta de braço', 'arma', 'Besta', 'ferro_negro', 'HT', 'D', 'Besta pequena que se prende ao antebraço e dispara em sequência.'),
  _ib('IB-FER-3', 'Armadura de mercenário', 'defesa', 'Armadura', 'ferro_negro', 'RV', 'D', 'Placas de aço remendadas de muitas guerras.'),
  _ib('IB-FER-4', 'Braço mecânico com canhão', 'acessorio', 'Prótese', 'ferro_negro', 'PD', 'B', 'Prótese de ferro com um canhão curto escondido.'),
  _ib('IB-FER-5', 'Elixir de pó de fada', 'consumivel', 'Elixir', 'ferro_negro', 'RV', 'C', 'Pó brilhante diluído que fecha ferimentos fundos.', { restores: 'hp' }),

  _ib('IB-ALQ-1', 'Lâmina de prótese transmutada', 'arma', 'Lâmina de braço', 'alquimia', 'PD', 'C', 'A prótese de metal vira lâmina com um círculo riscado.'),
  _ib('IB-ALQ-2', 'Lança transmutada do chão', 'arma', 'Lança', 'alquimia', 'HT', 'D', 'Lança feita na hora com a pedra do chão; volta a ser chão depois.'),
  _ib('IB-ALQ-3', 'Casaco vermelho resistente', 'defesa', 'Casaco', 'alquimia', 'RV', 'D', 'Casaco longo de tecido grosso, fácil de reparar com alquimia.'),
  _ib('IB-ALQ-4', 'Luvas de círculo de transmutação', 'acessorio', 'Luvas', 'alquimia', 'EI', 'C', 'Luvas com o círculo bordado; dispensam desenhar no chão.'),
  _ib('IB-ALQ-5', 'Kit de reparo de prótese', 'consumivel', 'Kit', 'alquimia', 'RV', 'D', 'Peças e óleo para remendar prótese e corpo depois da luta.', { restores: 'hp' }),

  _ib('IB-MUT-1', 'Garras de liga reforçada', 'arma', 'Garras', 'fator_mutante', 'PD', 'C', 'Lâminas de liga presas ao punho; não cegam fácil.'),
  _ib('IB-MUT-2', 'Bastão de choque de patrulha', 'arma', 'Bastão', 'fator_mutante', 'HT', 'D', 'Bastão com carga elétrica; derruba sem matar.'),
  _ib('IB-MUT-3', 'Traje de treino do refúgio', 'defesa', 'Traje', 'fator_mutante', 'RV', 'D', 'Traje justo de tecido que estica junto com o corpo desperto.'),
  _ib('IB-MUT-4', 'Visor de foco ótico', 'acessorio', 'Visor', 'fator_mutante', 'IP', 'C', 'Visor de quartzo que controla e mira poderes de olhar.'),
  _ib('IB-MUT-5', 'Soro estabilizador genético', 'consumivel', 'Soro', 'fator_mutante', 'EI', 'C', 'Injeção que acalma o gene desperto e devolve vigor.', { restores: 'energy' }),

  _ib('IB-VIG-1', 'Bumerangue de asa', 'arma', 'Arremesso', 'arsenal_vigilante', 'HT', 'D', 'Lâmina em forma de asa que volta à mão.'),
  _ib('IB-VIG-2', 'Bastão retrátil de vigilante', 'arma', 'Bastão', 'arsenal_vigilante', 'PD', 'D', 'Bastão de aço que se encaixa no cinto.'),
  _ib('IB-VIG-3', 'Capa blindada', 'defesa', 'Capa', 'arsenal_vigilante', 'RV', 'C', 'Capa escura com fibra que para lâmina e bala leve.'),
  _ib('IB-VIG-4', 'Cinto de utilidades', 'acessorio', 'Cinto', 'arsenal_vigilante', 'IP', 'D', 'Cinto com gancho, fumaça, corda e ferramentas.'),
  _ib('IB-VIG-5', 'Kit tático de primeiros socorros', 'consumivel', 'Kit', 'arsenal_vigilante', 'RV', 'D', 'Bandagens, sutura e analgésico de bolso.', { restores: 'hp' }),

  _ib('IB-MAR-1', 'Sabre de marinheiro', 'arma', 'Sabre', null, 'PD', 'E', 'Lâmina curva padrão de convés.'),
  _ib('IB-MAR-2', 'Mosquete naval', 'arma', 'Rifle', null, 'HT', 'E', 'Arma longa de bordo, lenta para recarregar.'),
  _ib('IB-MAR-3', 'Arpão de baleeiro', 'arma', 'Lança', null, 'PD', 'D', 'Arpão de ponta farpada com corda.'),
  _ib('IB-MAR-4', 'Machado de abordagem', 'arma', 'Machado', null, 'PD', 'E', 'Machado curto para cortar cordame e porta.'),
  _ib('IB-MAR-5', 'Colete de couro curtido', 'defesa', 'Colete', null, 'RV', 'E', 'Couro grosso de foca, bom contra lâmina leve.'),
  _ib('IB-MAR-6', 'Escudo de convés', 'defesa', 'Escudo', null, 'RV', 'D', 'Tampa de barril reforçada com aço.'),
  _ib('IB-MAR-7', 'Luneta de latão', 'acessorio', 'Instrumento', null, 'IP', 'E', 'Luneta de três estágios para ver bandeiras ao longe.'),
  _ib('IB-MAR-8', 'Bússola de bolso', 'acessorio', 'Instrumento', null, 'IP', 'E', 'Bússola comum; nos Blues, basta.'),
  _ib('IB-MAR-9', 'Ração de bordo', 'consumivel', 'Comida', null, 'RV', 'E', 'Biscoito duro, peixe seco e limão.', { restores: 'hp' }),
  _ib('IB-MAR-10', 'Garrafa de rum medicinal', 'consumivel', 'Bebida', null, 'RV', 'E', 'Rum com ervas; limpa corte e esquenta o corpo.', { restores: 'hp' })
]);

/** Universo de origem de cada sistema (rótulo do códex de itens). */
function itemOriginLabel(systemId) {
  if (!systemId) return 'Mar comum';
  const sys = (typeof POWER_SYSTEMS_12 !== 'undefined') ? POWER_SYSTEMS_12.find(s => s.id === systemId) : null;
  return sys ? sys.universe : 'Mar comum';
}

// =========================================================
// PROCEDÊNCIA E FICHA DE PEÇA (ideias do jogo anterior): de onde veio, quem fez, de quem era,
// quem procura, quanto custa usar, até onde vai e o que a vence. Só leitura; quem grava é o
// UVP_EQUIPMENT_ENGINE (inst.origem, inst.registro e inst.provado).
// =========================================================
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

/** Hash estável (FNV-1a) para sorteios determinísticos do catálogo. */
function _itemHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Ilha onde o item costuma aparecer: uma ilha cuja faixa de região comporta o rank,
 * de preferência da tradição do item. Determinística pelo id.
 */
function _itemHomeIsland(item, islands) {
  const fits = islands.filter(isl => {
    const r = (typeof regionRankRange === 'function') ? regionRankRange(isl) : { min: 'E', max: 'SSS' };
    const i = RANK_TIERS.indexOf(item.tier);
    return i >= RANK_TIERS.indexOf(r.min) && i <= RANK_TIERS.indexOf(r.max) && r.region !== 'Inferno';
  });
  const pool = item.system ? fits.filter(isl => isl.tradition === item.system) : [];
  const list = pool.length ? pool : (fits.length ? fits : islands);
  return list[_itemHash(item.id) % list.length];
}

/** Como o item é obtido, pelo rank (os curados guardam o próprio). */
function _itemMethodForRank(rank) {
  const i = RANK_TIERS.indexOf(rank);
  if (i <= 2) return 'À venda por mercador';
  if (i <= 4) return 'Mercado Negro (rara)';
  return 'Lendária escondida';
}

/** Campos de combate de um item (passos, durabilidade, estágio mínimo, consumo). */
function itemCombatFields(slot, axis, rank, restores) {
  const fields = {
    slot,
    axis,
    power: slot === 'arma' ? ITEM_TUNING.weaponPowerByRank[rank] : 0,
    armor: slot === 'defesa' ? ITEM_TUNING.armorByRank[rank] : 0,
    steps: slot === 'acessorio' ? ITEM_TUNING.stepsByRank[rank] : 0,
    maxDurability: slot === 'consumivel' ? 0 : ITEM_TUNING.durabilityByRank[rank],
    minStage: ITEM_TUNING.minStageByRank[rank]
  };
  if (slot === 'consumivel') {
    fields.restores = restores || 'hp';
    fields.amount = restores === 'energy' ? ITEM_TUNING.energyByRank[rank] : ITEM_TUNING.hpByRank[rank];
  }
  return fields;
}

/** Descrição curta do efeito de um item (códex e loja), pela mesma regra do motor. */
function itemEffectText(slot, axis, rank, restores) {
  if (slot === 'consumivel') return `devolve ${(restores === 'energy' ? ITEM_TUNING.energyByRank : ITEM_TUNING.hpByRank)[rank]} de ${restores === 'energy' ? 'energia' : 'vida'}`;
  const stage = `pede estágio ${ITEM_TUNING.minStageByRank[rank]}`;
  if (slot === 'arma') return `+${ITEM_TUNING.weaponPowerByRank[rank]} de dano físico (${axis === 'HT' ? 'à distância' : 'corpo a corpo'}); ${stage}`;
  if (slot === 'defesa') return `armadura ${ITEM_TUNING.armorByRank[rank]} (corta ${Math.round(100 * ITEM_TUNING.armorByRank[rank] / (ITEM_TUNING.armorK + ITEM_TUNING.armorByRank[rank]))}% do dano físico); ${stage}`;
  return `+${ITEM_TUNING.stepsByRank[rank]} no eixo ${axis}; ${stage}`;
}

const CURATED_ICONIC_ITEMS = [
  { name: 'Katana Kusanagi (Lâmina Shinobi)', slot: 'arma', axis: 'PD', system: 'chakra', kind: 'Espada', tier: 'SS', origin: 'Anime (Shinobi)', method: 'Com dono / personagem', owner: 'Sasuke Uchiha', bg: 'Lâmina fina e extremamente resistente, capaz de canalizar relâmpago sem perder o fio; acompanha seu portador original desde a juventude.' },
  { name: 'Katana das Trevas', slot: 'arma', axis: 'PD', system: 'mana', kind: 'Espada', tier: 'SS', origin: 'Anime (Grimório)', method: 'Com dono / personagem', owner: 'Yami Sukehiro', bg: 'Espada simples reforçada constantemente por magia das trevas; conhecida por cortar até distâncias consideradas impossíveis.' },
  { name: 'Martelo do Trovão (Mjölnir-Inspirado)', slot: 'arma', axis: 'PD', system: 'fator_mutante', kind: 'Martelo', tier: 'SSS', origin: 'Marvel', method: 'Lendária escondida', owner: 'Sem dono (escondido)', bg: 'Forjado em metal estelar raro e cercado por lendas de dignidade; rumores indicam que repousa em uma ilha tempestuosa.' },
  { name: 'Escudo Redondo de Vibranium', slot: 'defesa', axis: 'RV', system: 'fator_mutante', kind: 'Escudo', tier: 'SS', origin: 'Marvel', method: 'Recompensa heroica', owner: 'Governo / Ilha Livre', bg: 'Disco quase indestrutível que absorve impacto e ricocheteia com precisão; concedido apenas a quem salva um país de tirania.' },
  { name: 'Batarangue de Aço Negro (Lote)', slot: 'arma', axis: 'HT', system: 'arsenal_vigilante', kind: 'Adaga / Arremesso', tier: 'A', origin: 'DC', method: 'Mercado Negro (rara)', owner: 'Sem dono (lote raro)', bg: 'Lâminas equilibradas em formato de asa, forjadas para silêncio e desarme sem letalidade desnecessária.' },
  { name: 'Laço Dourado da Verdade', slot: 'acessorio', axis: 'IP', system: 'arsenal_vigilante', kind: 'Corrente / Laço', tier: 'SS', origin: 'DC', method: 'Depende de evento', owner: 'Guardiões de Ilha Antiga', bg: 'Corda metálica dourada inquebrável que vibra quando quem a segura enfrenta uma mentira direta.' },
  { name: 'Espada Grande de Ferro (Guts-Inspirada)', slot: 'arma', axis: 'PD', system: 'ferro_negro', kind: 'Espada Pesada', tier: 'SS', origin: 'Anime', method: 'Lendária escondida', owner: 'Forja Abandonada', bg: 'Bloco colossal de ferro temperado para derrubar até feras blindadas; poucos conseguem erguê-la com uma mão.' },
  { name: 'Katana Enma (Tributo)', slot: 'arma', axis: 'PD', system: 'haki', kind: 'Katana', tier: 'SS', origin: 'One Piece', method: 'Recompensa heroica', owner: 'Família de Samurai', bg: 'Lâmina exigente que drena a energia de quem a empunha até provar controle total em combate.' },
  { name: 'Machado Storm-Forjado', slot: 'arma', axis: 'PD', system: 'fator_mutante', kind: 'Machado', tier: 'SSS', origin: 'Marvel', method: 'Rumor', owner: 'Não confirmado', bg: 'Apenas relatos fragmentados falam de um machado capaz de abrir tempestades ao cortar o ar.' },
  { name: 'Manopla Protótipo Arcana (ÚNICA 1/1)', slot: 'arma', axis: 'PD', system: 'alquimia', kind: 'Manopla', tier: 'A', origin: 'LoL / Original', method: 'Depende de evento (exclusiva)', owner: 'Sem dono · Criadora: Mina Forja-Fina', bg: 'Protótipo de manopla de energia de uma inventora errante. Quem a conquistar vira alvo de interesse do Governo Mundial.' },
  { name: 'Chinelo Dourado da Justiça (MEME)', slot: 'arma', axis: 'HT', system: null, kind: 'Item Meme', tier: 'E', origin: 'Meme / One Piece', method: 'Prêmio de competição (blackjack)', owner: 'Taverna do Cais', bg: 'Calçado comum de borracha pesada famoso por ter derrubado um valentão de taverna em um arremesso improvável durante uma aposta.' },
  { name: 'Panela de Ferro Indestrutível (MEME)', slot: 'defesa', axis: 'RV', system: null, kind: 'Item Meme', tier: 'C', origin: 'Meme / Anime', method: 'À venda por mercador', owner: 'Feira Portuária', bg: 'Usada originalmente para ensopado de peixe, acabou salvando um cozinheiro de três disparos de pistola sem sequer amassar.' },
  { name: 'Espada de Papelão Sagrado (MEME)', slot: 'arma', axis: 'PD', system: null, kind: 'Item Meme', tier: 'E', origin: 'Meme', method: 'Prêmio de competição (torneio)', owner: 'Circo Itinerante', bg: 'Troféu irônico entregue ao vencedor de um torneio de blefes; não corta nada, mas arranca risadas até de marinheiros tensos.' }
];

/**
 * Catálogo de itens do jogo: os curados (com dono, lenda ou evento) e as bases dos 12 sistemas
 * em quatro graus de feitura. Cada item nasce com rank, preço na faixa do rank, eixo de combate,
 * durabilidade e uma ilha onde costuma aparecer, dentro da faixa da região.
 * @returns {object[]}
 */
function generateItemsCatalog() {
  const islands = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS.length) ? ALL_ISLANDS : [{ code: 'EB-001', name: 'Ilha Inicial', sea: 'East Blue', region: 'East Blue', tier: 'E' }];
  const list = [];
  CURATED_ICONIC_ITEMS.forEach((it, idx) => {
    const item = {
      id: `IT-${String(idx + 1).padStart(4, '0')}`,
      name: it.name,
      kind: it.kind,
      tier: it.tier,
      price: clampPriceToRank('item', it.tier, it.price),
      origin: it.origin,
      method: it.method,
      owner: it.owner,
      system: it.system || null,
      curated: true,
      properties: `${it.kind} de rank ${it.tier}: ${itemEffectText(it.slot, it.axis, it.tier, it.restores)}.`,
      background: it.bg,
      isMeme: it.kind === 'Item Meme',
      entityKind: 'item'
    };
    Object.assign(item, itemCombatFields(it.slot, it.axis, it.tier));
    const isl = _itemHomeIsland(item, islands);
    item.islandCode = isl.code;
    item.islandName = isl.name;
    list.push(item);
  });
  ITEM_BASES.forEach(base => {
    ITEM_GRADES.forEach(grade => {
      const rank = RANK_TIERS[Math.min(RANK_TIERS.length - 1, RANK_TIERS.indexOf(base.baseRank) + grade.shift)];
      const id = `IT-${base.id.slice(3)}-${grade.id.slice(0, 3).toUpperCase()}`;
      const item = {
        id,
        baseId: base.id,
        grade: grade.id,
        name: `${base.name} (${grade.label})`,
        kind: base.kind,
        tier: rank,
        price: priceInRankBand('item', rank, (_itemHash(id) % 100) / 100),
        origin: itemOriginLabel(base.system),
        method: _itemMethodForRank(rank),
        owner: 'Sem dono',
        system: base.system,
        curated: false,
        properties: `${base.kind} de rank ${rank}: ${itemEffectText(base.slot, base.axis, rank, base.restores)}.`,
        background: base.note,
        isMeme: false,
        entityKind: 'item'
      };
      Object.assign(item, itemCombatFields(base.slot, base.axis, rank, base.restores));
      const isl = _itemHomeIsland(item, islands);
      item.islandCode = isl.code;
      item.islandName = isl.name;
      list.push(item);
    });
  });
  return list;
}

let ITEMS_CATALOG = [];
/** Monta o catálogo de itens na primeira leitura e devolve sempre a mesma lista. */
function ensureItemsCatalog() { if (!ITEMS_CATALOG.length) ITEMS_CATALOG = generateItemsCatalog(); return ITEMS_CATALOG; }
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

const FRUITS_CATALOG = [
  // Canônicas existentes (algumas com usuários originais, outras sem usuário/em evento)
  { name: 'Hito Hito no Mi, Modelo: Nika (Gomu Gomu)', type: 'Zoan Mítica', tier: 'SSS', origin: 'Canônica', owner: 'Monkey D. Luffy (usuário original)', status: 'Com usuário', bmPrice: 5000000000, rarity: 'Quase única (evento raríssimo)' },
  { name: 'Mera Mera no Mi', type: 'Logia', tier: 'SS', origin: 'Canônica', owner: 'Sem usuário (evento/arco)', status: 'Disponível em arco raro', bmPrice: 2400000000, rarity: 'Extremamente rara' },
  { name: 'Gura Gura no Mi', type: 'Paramecia', tier: 'SSS', origin: 'Canônica', owner: 'Usuário original (Yonkou)', status: 'Com usuário', bmPrice: 4800000000, rarity: 'Quase única' },
  { name: 'Ope Ope no Mi', type: 'Paramecia', tier: 'SSS', origin: 'Canônica', owner: 'Trafalgar Law (usuário original)', status: 'Com usuário', bmPrice: 5000000000, rarity: 'Quase única' },
  { name: 'Yami Yami no Mi', type: 'Logia', tier: 'SSS', origin: 'Canônica', owner: 'Marshall D. Teach (usuário original)', status: 'Com usuário', bmPrice: 4200000000, rarity: 'Quase única' },
  { name: 'Pika Pika no Mi', type: 'Logia', tier: 'SSS', origin: 'Canônica', owner: 'Kizaru (Almirante)', status: 'Com usuário', bmPrice: 3800000000, rarity: 'Quase única' },
  { name: 'Magu Magu no Mi', type: 'Logia', tier: 'SSS', origin: 'Canônica', owner: 'Akainu (Almirante)', status: 'Com usuário', bmPrice: 4000000000, rarity: 'Quase única' },
  { name: 'Hie Hie no Mi', type: 'Logia', tier: 'SS', origin: 'Canônica', owner: 'Kuzan / Aokiji', status: 'Com usuário', bmPrice: 3400000000, rarity: 'Extremamente rara' },
  { name: 'Goro Goro no Mi', type: 'Logia', tier: 'SS', origin: 'Canônica', owner: 'Enel (usuário original)', status: 'Com usuário', bmPrice: 3500000000, rarity: 'Extremamente rara' },
  { name: 'Tori Tori no Mi, Modelo: Fênix', type: 'Zoan Mítica', tier: 'SS', origin: 'Canônica', owner: 'Marco (usuário original)', status: 'Com usuário', bmPrice: 3600000000, rarity: 'Quase única' },
  { name: 'Uo Uo no Mi, Modelo: Seiryu', type: 'Zoan Mítica', tier: 'SSS', origin: 'Canônica', owner: 'Kaido (usuário original)', status: 'Com usuário', bmPrice: 4600000000, rarity: 'Quase única' },
  { name: 'Mochi Mochi no Mi', type: 'Paramecia Especial', tier: 'SS', origin: 'Canônica', owner: 'Katakuri (usuário original)', status: 'Com usuário', bmPrice: 2600000000, rarity: 'Extremamente rara' },
  { name: 'Ito Ito no Mi', type: 'Paramecia', tier: 'S', origin: 'Canônica', owner: 'Doflamingo (usuário original)', status: 'Com usuário', bmPrice: 1800000000, rarity: 'Muito rara' },
  { name: 'Nikyu Nikyu no Mi', type: 'Paramecia', tier: 'SS', origin: 'Canônica', owner: 'Bartholomew Kuma (usuário original)', status: 'Com usuário', bmPrice: 2900000000, rarity: 'Extremamente rara' },
  { name: 'Suna Suna no Mi', type: 'Logia', tier: 'S', origin: 'Canônica', owner: 'Crocodile (usuário original)', status: 'Com usuário', bmPrice: 1600000000, rarity: 'Muito rara' },
  { name: 'Moku Moku no Mi', type: 'Logia', tier: 'A', origin: 'Canônica', owner: 'Smoker (Marinha)', status: 'Com usuário', bmPrice: 900000000, rarity: 'Muito rara' },
  { name: 'Zushi Zushi no Mi', type: 'Paramecia', tier: 'SS', origin: 'Canônica', owner: 'Fujitora (usuário original)', status: 'Com usuário', bmPrice: 3100000000, rarity: 'Extremamente rara' },
  { name: 'Hana Hana no Mi', type: 'Paramecia', tier: 'A', origin: 'Canônica', owner: 'Nico Robin (usuário original)', status: 'Com usuário', bmPrice: 850000000, rarity: 'Rara' },
  { name: 'Bara Bara no Mi', type: 'Paramecia', tier: 'B', origin: 'Canônica', owner: 'Buggy (usuário original)', status: 'Com usuário', bmPrice: 350000000, rarity: 'Rara' },
  { name: 'Bari Bari no Mi', type: 'Paramecia', tier: 'S', origin: 'Canônica', owner: 'Sem usuário (evento/arco)', status: 'Disponível em arco raro', bmPrice: 1500000000, rarity: 'Extremamente rara' },
  { name: 'Kage Kage no Mi', type: 'Paramecia', tier: 'S', origin: 'Canônica', owner: 'Sem usuário (evento/arco)', status: 'Disponível em arco raro', bmPrice: 1700000000, rarity: 'Extremamente rara' },
  { name: 'Gasu Gasu no Mi', type: 'Logia', tier: 'S', origin: 'Canônica', owner: 'Sem usuário (evento/arco)', status: 'Disponível em arco raro', bmPrice: 1900000000, rarity: 'Extremamente rara' },
  { name: 'Soru Soru no Mi', type: 'Paramecia', tier: 'SS', origin: 'Canônica', owner: 'Usuário original (Yonkou)', status: 'Com usuário', bmPrice: 3200000000, rarity: 'Quase única' },
  { name: 'Yomi Yomi no Mi', type: 'Paramecia', tier: 'A', origin: 'Canônica', owner: 'Brook (usuário original)', status: 'Com usuário', bmPrice: 750000000, rarity: 'Rara' },
  { name: 'Neko Neko no Mi, Modelo: Leopardo', type: 'Zoan Carnívora', tier: 'S', origin: 'Canônica', owner: 'Rob Lucci (usuário original)', status: 'Com usuário', bmPrice: 1400000000, rarity: 'Muito rara' },
  { name: 'Suke Suke no Mi', type: 'Paramecia', tier: 'A', origin: 'Canônica', owner: 'Sem usuário (evento/arco)', status: 'Disponível em arco raro', bmPrice: 1100000000, rarity: 'Muito rara' },
  // Originais classificadas
  { name: 'Eco Eco no Mi', type: 'Paramecia', tier: 'A', origin: 'Original', owner: 'Sem usuário (evento raríssimo)', status: 'Sem usuário', bmPrice: 780000000, rarity: 'Muito rara' },
  { name: 'Ferro Ferro no Mi (Oxidação)', type: 'Paramecia', tier: 'B', origin: 'Original', owner: 'Sem usuário (mercado negro raro)', status: 'Sem usuário', bmPrice: 420000000, rarity: 'Rara' },
  { name: 'Kaze Kaze no Mi (Brisa Cortante)', type: 'Logia', tier: 'SS', origin: 'Original', owner: 'Sem usuário (arco futuro)', status: 'Sem usuário', bmPrice: 2800000000, rarity: 'Quase única' },
  { name: 'Tatsu Tatsu no Mi, Modelo: Quimera Abissal', type: 'Zoan Mítica', tier: 'SSS', origin: 'Original', owner: 'Sem usuário (evento lendário)', status: 'Sem usuário', bmPrice: 4900000000, rarity: 'Quase única' },
  { name: 'Kageyama no Mi (Peso de Sombra)', type: 'Paramecia', tier: 'S', origin: 'Original', owner: 'Sem usuário (evento raro)', status: 'Sem usuário', bmPrice: 1350000000, rarity: 'Extremamente rara' },
  { name: 'Hoshi Hoshi no Mi (Poeira Estelar)', type: 'Logia', tier: 'SS', origin: 'Original', owner: 'Sem usuário (arco no Novo Mundo)', status: 'Sem usuário', bmPrice: 3900000000, rarity: 'Quase única' },
  { name: 'Inu Inu no Mi, Modelo: Fenrir', type: 'Zoan Mítica', tier: 'SS', origin: 'Original', owner: 'Sem usuário (evento raro)', status: 'Sem usuário', bmPrice: 3300000000, rarity: 'Quase única' },
  { name: 'Ame Ame no Mi (Chuva de Sal)', type: 'Paramecia', tier: 'C', origin: 'Original', owner: 'Sem usuário (evento raro)', status: 'Sem usuário', bmPrice: 260000000, rarity: 'Rara' },
  { name: 'Kori no Mi (Geada Fina)', type: 'Paramecia', tier: 'B', origin: 'Original', owner: 'Sem usuário (evento raro)', status: 'Sem usuário', bmPrice: 480000000, rarity: 'Rara' },
  { name: 'Jiki-Ryu no Mi (Escama Magnética)', type: 'Zoan Ancestral', tier: 'S', origin: 'Original', owner: 'Sem usuário (arco futuro)', status: 'Sem usuário', bmPrice: 1650000000, rarity: 'Extremamente rara' },
  { name: 'Bakuon no Mi (Pulso Sonoro)', type: 'Paramecia', tier: 'A', origin: 'Original', owner: 'Sem usuário (evento raro)', status: 'Sem usuário', bmPrice: 820000000, rarity: 'Muito rara' },
  { name: 'Shinku no Mi (Vácuo Curto)', type: 'Paramecia', tier: 'S', origin: 'Original', owner: 'Sem usuário (mercado negro quase incomprável)', status: 'Sem usuário', bmPrice: 2100000000, rarity: 'Extremamente rara' }
];

/**
 * Regra de cada ação do jogador (Pacote E). A autoridade de regras (03) confere antes de o motor
 * mexer no estado; ação fora da tabela é barrada.
 *  port: navio atracado em ilha inteira; island: se atracado, a ilha está inteira;
 *  blackMarket: exige porto sem lei; minSupplies: mantimentos mínimos;
 *  once: 'dia' (uma vez por dia) ou 'sempre' (uma vez só). O alvo de `once` vem de quem pergunta.
 * @type {Readonly<Record<string, Readonly<{label: string, port?: boolean, island?: boolean, blackMarket?: boolean, minSupplies?: number, once?: 'dia'|'sempre'}>>>}
 */
const ACTION_RULES = Object.freeze(Object.fromEntries(Object.entries({
  // Porto: comércio, oficina e Marinha
  buy_provisions: { label: 'Abastecer o navio', port: true },
  buy_insurance: { label: 'Contratar seguro de carga', port: true },
  naval_inspection: { label: 'Passar pela inspeção do porto', port: true },
  repair_ship: { label: 'Reparar o navio', port: true },
  buy_item: { label: 'Comprar equipamento', port: true },
  sell_item: { label: 'Vender equipamento', port: true },
  repair_item: { label: 'Reparar equipamento', port: true },
  forge_upgrade: { label: 'Forjar equipamento', port: true },
  bribe_patrol: { label: 'Subornar contato do porto', port: true },
  deliver_prisoner: { label: 'Entregar preso à Marinha', port: true },
  faction_step: { label: 'Entrar no meio do passo de uma facção', port: true },
  black_market_buy: { label: 'Comprar no Mercado Negro', port: true, blackMarket: true },
  clandestine_loan: { label: 'Pegar empréstimo clandestino', port: true, blackMarket: true },
  // Diplomacia, presos e patrulha
  faction_truce: { label: 'Negociar trégua', once: 'dia' },
  hide_flag: { label: 'Esconder a bandeira', minSupplies: 4 },
  interrogate_prisoner: { label: 'Interrogar preso', once: 'sempre' },
  free_prisoner: { label: 'Libertar preso' },
  // Capitão, equipamento e bando
  combat_turn: { label: 'Lutar' },
  rest: { label: 'Descansar' },
  train_power: { label: 'Treinar poder' },
  eat_fruit: { label: 'Comer a Akuma no Mi' },
  equip_item: { label: 'Equipar peça' },
  unequip_item: { label: 'Guardar peça' },
  use_consumable: { label: 'Usar consumível' },
  recruit_member: { label: 'Chamar para o bando' },
  give_word: { label: 'Dar ou cumprir a palavra', port: true },
  mentor_civil: { label: 'Treinar um amigo', port: true },
  rare_meet: { label: 'Falar com quem está de passagem', port: true },
  straw_hat: { label: 'Entrar na história do bando do chapéu de palha', port: true },
  warlord_pact: { label: 'Tratar com o Governo Mundial', port: true },
  culture_act: { label: 'Entrar na história de uma cultura', port: true },
  culture_event: { label: 'Tomar parte no que acontece no porto', port: true },
  set_member_class: { label: 'Trocar a função de um tripulante' },
  crew_activity: { label: 'Dar tarefa a um tripulante' },
  // Investigação, convívio e oficina de bordo
  social_act: { label: 'Conversar e fazer favores' },
  collect_clue: { label: 'Investigar uma pista' },
  cross_clues: { label: 'Cruzar pistas' },
  confirm_mystery: { label: 'Provar um mistério' },
  authenticate_item: { label: 'Autenticar uma peça' },
  collect_material: { label: 'Recolher material', port: true, island: true },
  craft_gauntlet: { label: 'Forjar a manopla' },
  evolve_gauntlet: { label: 'Evoluir a manopla' },
  // Mar e história
  voyage_day: { label: 'Seguir viagem' },
  naval_maneuver: { label: 'Manobrar o navio' },
  naval_attack: { label: 'Atacar um navio' },
  rival_act: { label: 'Lidar com o bando rival' },
  claim_treasure: { label: 'Tomar o tesouro' },
  wait_tide: { label: 'Esperar a maré' },
  arc_depart: { label: 'Zarpar do mar inicial' },
  antagonist_deal: { label: 'Lidar com quem manda no cais', port: true },
  arc_act: { label: 'Agir no arco' },
  // Procedural
  procedural_place: { label: 'Procurar gente e serviço na ilha', island: true },
  procedural_event: { label: 'Provocar um encontro ou achado' }
}).map(([id, rule]) => [id, Object.freeze(rule)])));

/** Tipo da ação de cena (engineAction.type) → regra em ACTION_RULES. */
const SCENE_ACTION_RULES = Object.freeze({
  combat: 'combat_turn', recruit: 'recruit_member', social: 'social_act', clue: 'collect_clue', rest_respiro: 'rest',
  voyage_day: 'voyage_day', seek_companion: 'procedural_place', faction_step: 'faction_step',
  arc_rival_act: 'rival_act', arc_treasure: 'claim_treasure', arc_wait_tide: 'wait_tide', arc_depart: 'arc_depart',
  arc_voyage: 'arc_act', arc_contract: 'arc_act', arc_member_deed: 'arc_act', arc_prep: 'arc_act', arc_climax: 'arc_act',
  train_power: 'train_power', collect_material: 'collect_material', scout_place: 'procedural_place',
  give_word: 'give_word', mentor_civil: 'mentor_civil', rare_meet: 'rare_meet', straw_hat: 'straw_hat', warlord_pact: 'warlord_pact',
  culture_act: 'culture_act', culture_event: 'culture_event',
  arc_antagonist: 'antagonist_deal', arc_hold: 'arc_act', arc_hide: 'arc_act',
  arc_third: 'arc_act', arc_escape: 'arc_act', arc_rescue: 'arc_act', arc_truth: 'arc_act'
});

/**
 * Confere uma ação contra ACTION_RULES. Conta pura: recebe os fatos, não lê nem escreve estado.
 * @param {string} actionId
 * @param {{atSea?: boolean, destroyed?: boolean, blackMarket?: boolean, supplies?: number, day?: number, lastDay?: number|null, done?: boolean}} facts
 * @returns {Array<{code: string, msg: string}>} violações (vazio = pode)
 */
function checkActionRule(actionId, facts) {
  const rule = Object.prototype.hasOwnProperty.call(ACTION_RULES, actionId) ? ACTION_RULES[actionId] : null;
  if (!rule) return [{ code: 'ACTION_UNKNOWN', msg: 'Ação sem regra cadastrada: ' + String(actionId) + '.' }];
  const f = facts || {};
  if (rule.port && f.atSea) return [{ code: 'NEEDS_PORT', msg: rule.label + ' só com o navio no porto.' }];
  if ((rule.port || rule.island) && !f.atSea && f.destroyed) return [{ code: 'CAUSALITY-LOC-DESTROYED', msg: rule.label + ': não sobrou nada de pé nesta ilha.' }];
  const out = [];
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
    `Nascido em um porto periférico de ${sea || 'East Blue'}, cresceu entre disputas comerciais e barcos clandestinos.`,
    `Sobrevivente de um naufrágio perto de uma ilha neutra de ${sea || 'East Blue'}, moldado pela necessidade de autonomia.`,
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
  (state.fruits || []).forEach(fr => ensureItemProfile(fr, fr.name, `Akuma no Mi (${fr.type || 'Rara'})`));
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
  return [
    { id: 'sn-01', name: 'Corsários da Lâmina Cinza', sea: 'East Blue → Grand Line', ship: 'Corte de Prata', motto: 'Quem hesita afunda antes do vento.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Rota de Log Pose Inicial',
      background: 'Formada por ex-duelistas de um arquipélago fronteiriço, evitam chamar atenção da Marinha enquanto acumulam contratos de escolta e batalhas rápidas.',
      supernovas: [
        { name: 'Riven Kael', age: 21, role: 'Capitão / Duelista', bounty: 115000000, style: 'Esgrima dupla de contra-ataque', hasFruit: false },
        { name: 'Dante Vesper', age: 20, role: 'Imediato / Estrategista', bounty: 98000000, style: 'Armas de fio e leitura tática', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Estabelecida no banco separado de Supernovas (sem Akuma no Mi confirmada).' }] },
    { id: 'sn-02', name: 'Bando do Selo Carmesim', sea: 'West Blue', ship: 'Santuário Flutuante', motto: 'Nenhum muro resiste a um bom pacto.', hasFruit: true, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Disputa por Pergaminho Costeiro',
      background: 'Oriundos de uma ilha com forte cultura shinobi do mesmo mundo, operam como navegadores discretos e mercenários de elite.',
      supernovas: [
        { name: 'Renzo Kuro', age: 22, role: 'Capitão / Shinobi Naval', bounty: 132000000, style: 'Selos rápidos e lâmina curta', hasFruit: false },
        { name: 'Aya Shinkai', age: 19, role: 'Apoio / Especialista', bounty: 104000000, style: 'Paramecia menor de impacto cinético', hasFruit: true }
      ],
      historyLog: [{ day: 1, text: 'Registrada como rival em expansão no West Blue.' }] },
    { id: 'sn-03', name: 'Matilha de Bronze', sea: 'North Blue', ship: 'Garra do Norte', motto: 'Ferro frio vence discurso quente.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Caçada a Comboio Mercante',
      background: 'Tripulação de ex-operários de estaleiros militares que roubaram uma fragata de testes e juraram nunca mais servir a nobres.',
      supernovas: [
        { name: 'Bram Orlov', age: 24, role: 'Capitão / Lutador Corpo a Corpo', bounty: 128000000, style: 'Boxe de ferro e manobras de convés', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Apenas 1 Supernova no bando; foco em engenharia pesada.' }] },
    { id: 'sn-04', name: 'Filhos do Eclipse', sea: 'South Blue', ship: 'Velas Negras', motto: 'A maré muda para quem lê a sombra.', hasFruit: true, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Rumor de Relíquia Submersa',
      background: 'Mística e reservada, esta tripulação navega à noite entre recifes perigosos buscando artefatos ligados ao século esquecido.',
      supernovas: [
        { name: 'Nyxia Sol', age: 20, role: 'Capitã / Ocultista do Mar', bounty: 145000000, style: 'Paramecia de eco e distorção leve', hasFruit: true },
        { name: 'Corvo Bell', age: 21, role: 'Atirador de Longo Alcance', bounty: 102000000, style: 'Rifle longo de mira noturna', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Avistados duas vezes ao sul da Calm Belt.' }] },
    { id: 'sn-05', name: 'Galeão dos Sete Nós', sea: 'East Blue → Grand Line', ship: 'Nó de Aço', motto: 'Amarre o caos antes que ele escape.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Recrutamento de Carpinteiro',
      background: 'Conhecidos pela disciplina incomum para piratas jovens, preferem abordagens organizadas e resgate de prisioneiros por dinheiro.',
      supernovas: [
        { name: 'Ciro Valen', age: 23, role: 'Capitão / Oficial Desertor', bounty: 118000000, style: 'Lança naval e comando tático', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Sem usuários de Akuma no Mi; destaque em tática.' }] },
    { id: 'sn-06', name: 'Bruma de Esmeralda', sea: 'West Blue', ship: 'Espelho D’Água', motto: 'Quem não vê o golpe não sobrevive ao eco.', hasFruit: true, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Acordo Quebrado em Porto Neutro',
      background: 'Tripulação veloz especializada em infiltrações costeiras, espionagem e fuga em neblina densa.',
      supernovas: [
        { name: 'Lira Maren', age: 19, role: 'Capitã / Espadachim Ágil', bounty: 124000000, style: 'Florete de corte silencioso', hasFruit: false },
        { name: 'Vex Hallow', age: 22, role: 'Alquimista / Combatente', bounty: 109000000, style: 'Zoan menor de camuflagem', hasFruit: true }
      ],
      historyLog: [{ day: 1, text: 'Circulação de boatos sobre aliança temporária no West Blue.' }] },
    { id: 'sn-07', name: 'Fornalha do Sul', sea: 'South Blue', ship: 'Bigorna Ardente', motto: 'Se quebrar, forjamos mais duro.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Roubo de Minério Raro',
      background: 'Nascida entre ilhas industriais, valoriza armas artesanais e combate físico direto acima de poderes de fruta.',
      supernovas: [
        { name: 'Krag Ferreiro', age: 25, role: 'Capitão / Mestre de Martelo', bounty: 138000000, style: 'Combate pesado de impacto', hasFruit: false },
        { name: 'Tessa Brasa', age: 20, role: 'Artilheira / Engenheira', bounty: 96000000, style: 'Canhões portáteis e munição incendiária', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Reconhecidos pelo armamento de convés superior.' }] },
    { id: 'sn-08', name: 'Coroa Quebrada', sea: 'North Blue', ship: 'Último Trono', motto: 'Ninguém herda o mar; toma-se na força.', hasFruit: true, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Queda de Governador Local',
      background: 'Reúne jovens rebeldes que romperam com famílias nobres decadentes do North Blue e buscam derrubar oligarquias portuárias.',
      supernovas: [
        { name: 'Alec Draven', age: 21, role: 'Capitão / Guerreiro', bounty: 151000000, style: 'Sabre pesado e investida', hasFruit: true }
      ],
      historyLog: [{ day: 1, text: 'Marcados pela Marinha como agitadores regionais.' }] },
    { id: 'sn-09', name: 'Sereias da Fenda', sea: 'Grand Line (Entrada)', ship: 'Canto Partido', motto: 'O fundo guarda mais segredos que o mapa.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Mapeamento de Correntes Ocultas',
      background: 'Especialistas em mergulho profundo, resgate de naufrágios e travessia por correntes que destroem barcos comuns.',
      supernovas: [
        { name: 'Naiara Costa', age: 22, role: 'Capitã / Navegadora-Combatente', bounty: 121000000, style: 'Arpão duplo e agilidade aquática', hasFruit: false },
        { name: 'Orin Sal', age: 19, role: 'Vigia / Atirador', bounty: 94000000, style: 'Besta de pressão silenciosa', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Mantêm mapa próprio de recifes na entrada da Grand Line.' }] },
    { id: 'sn-10', name: 'Rouxinóis de Pólvora', sea: 'East Blue', ship: 'Faisca Livre', motto: 'Rir alto enquanto a tempestade fecha.', hasFruit: false, evolutionStage: 'Estreante (Mesmo Patamar)', progressPct: 18, currentArc: 'Desafio Contra Pirata Veterano',
      background: 'Bando barulhento e audacioso que conquistou reputação enfrentando tripulações maiores sem recuar nem usar Akuma no Mi.',
      supernovas: [
        { name: 'Juno Faísca', age: 18, role: 'Capitã / Lutadora Acrobática', bounty: 112000000, style: 'Chutes acrobáticos e pólvora tática', hasFruit: false },
        { name: 'Bento Mirante', age: 20, role: 'Atirador / Sabotador', bounty: 99000000, style: 'Tiros de ricochete e granadas de fumaça', hasFruit: false }
      ],
      historyLog: [{ day: 1, text: 'Crescem no mesmo ritmo dos demais Supernovas da Pior Geração.' }] }
  ];
}

/**
 * Ficha de lore dos 10 bandos jovens (faccoes-e-bandos.md, 11.1 e 15.2): eles começam pequenos,
 * na mesma época do jogador, com recompensa de 0 a 10 milhões e capitão rank C (B nas Sereias,
 * que já estão na entrada da Grand Line). Ninguém é da Pior Geração no arco 1.
 * startBounty: recompensa inicial por tripulante; legacyStart: o valor antigo, para migrar saves.
 */
const SUPERNOVA_CREW_LORE = Object.freeze({
  'sn-01': { captainRank: 'C', temperamento: 'Duelistas de honra. Não atacam quem não sacou a arma.', agenda: 'Juntar contratos de escolta para pagar a travessia da Grand Line.', pontoFraco: 'Aceita qualquer desafio de duelo, mesmo em desvantagem.', viraAliado: 'O capitão honra um duelo ou um contrato junto com eles.', viraInimigo: 'O capitão ataca pelas costas ou quebra um duelo.',
    bounties: { 'Riven Kael': [8000000, 115000000], 'Dante Vesper': [5000000, 98000000] } },
  'sn-02': { captainRank: 'C', temperamento: 'Frios e pontuais. Palavra dada é selo.', agenda: 'Recuperar um pergaminho que um desertor roubou do clã deles.', pontoFraco: 'Cumprem o pacto mesmo quando perdem com ele.', viraAliado: 'Um pacto com o capitão é cumprido dos dois lados.', viraInimigo: 'O capitão quebra um pacto ou vende um pergaminho no mercado negro.',
    bounties: { 'Renzo Kuro': [9000000, 132000000], 'Aya Shinkai': [6000000, 104000000] } },
  'sn-03': { captainRank: 'C', temperamento: 'Ex-operários de estaleiro. Ódio a nobre, carinho por pescador.', agenda: 'Atacar comboios de nobres e nunca barco de pesca.', pontoFraco: 'A fragata roubada tem um defeito de projeto que só a Marinha conhece.', viraAliado: 'O capitão enfrenta um nobre junto ou ajuda a consertar a fragata.', viraInimigo: 'O capitão serve um nobre ou entrega um deles à Marinha.',
    bounties: { 'Bram Orlov': [9500000, 128000000] } },
  'sn-04': { captainRank: 'C', temperamento: 'Quietos, noturnos, supersticiosos.', agenda: 'Achar relíquias submersas da história apagada.', pontoFraco: 'Uma relíquia amaldiçoada que carregam cobra um preço a cada lua.', viraAliado: 'O capitão divide um achado ou ajuda com a maldição.', viraInimigo: 'O capitão rouba uma relíquia deles.',
    bounties: { 'Nyxia Sol': [10000000, 145000000], 'Corvo Bell': [4000000, 102000000] } },
  'sn-05': { captainRank: 'C', temperamento: 'Disciplina de navio de guerra. Pouca graça, muita ordem.', agenda: 'Resgatar presos por dinheiro e, um dia, expor o oficial que o fez desertar.', pontoFraco: 'A Marinha quer Ciro de volta para a corte marcial.', viraAliado: 'O capitão ajuda num resgate ou esconde Ciro de uma patrulha.', viraInimigo: 'O capitão entrega Ciro ou a rota do Galeão à Marinha.',
    bounties: { 'Ciro Valen': [7000000, 118000000] } },
  'sn-06': { captainRank: 'C', temperamento: 'Espiões. Vendem informação a quem pagar.', agenda: 'Pagar uma dívida com a Rede do Lacre de Chumbo, feita num porto neutro.', pontoFraco: 'A dívida. Por ela, vendem até amigo.', viraAliado: 'O capitão ajuda a quitar ou limpar a dívida.', viraInimigo: 'O capitão os entrega à Rede.',
    bounties: { 'Lira Maren': [8500000, 124000000], 'Vex Hallow': [5500000, 109000000] } },
  'sn-07': { captainRank: 'C', temperamento: 'Brutos e generosos. Respeitam quem trabalha com as mãos.', agenda: 'Roubar minério raro para forjar armas que valham mais que fruta.', pontoFraco: 'Navio pesado e lento; dependem de minério.', viraAliado: 'O capitão troca armas ou serviço de forja com eles.', viraInimigo: 'O capitão humilha a forja deles ou rouba o minério.',
    bounties: { 'Krag Ferreiro': [9000000, 138000000], 'Tessa Brasa': [3000000, 96000000] } },
  'sn-08': { captainRank: 'C', temperamento: 'Nobres rebeldes. Discurso alto, coragem de verdade.', agenda: 'Derrubar oligarquias portuárias do North Blue.', pontoFraco: 'A família de Alec quer ele de volta e paga caçador para isso.', viraAliado: 'O capitão derruba um governador corrupto junto.', viraInimigo: 'O capitão protege um nobre contra eles.',
    bounties: { 'Alec Draven': [10000000, 151000000] } },
  'sn-09': { captainRank: 'B', temperamento: 'Mergulhadoras. Calmas, práticas, salvam náufrago de qualquer bandeira.', agenda: 'Mapear correntes ocultas e proteger despertos do mar.', pontoFraco: 'São alvo dos caçadores de despertos.', viraAliado: 'O capitão as protege de um caçador.', viraInimigo: 'O capitão vende o mapa de correntes delas.',
    bounties: { 'Naiara Costa': [10000000, 121000000], 'Orin Sal': [4500000, 94000000] } },
  'sn-10': { captainRank: 'C', temperamento: 'Barulhentos e audaciosos. Brigam com bando maior por esporte.', agenda: 'Ter o maior cartaz do mar.', pontoFraco: 'O orgulho: caem em armadilha se alguém disser que têm medo.', viraAliado: 'O capitão briga junto contra alguém maior.', viraInimigo: 'O capitão rouba a fama deles numa manchete.',
    bounties: { 'Juno Faísca': [6000000, 112000000], 'Bento Mirante': [2000000, 99000000] } }
});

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
    state.captainCanon = { age: null, role: 'Capitão', hasShip: false, isSupernova: false, maxCrewIncludingCaptain: 12 };
  }
  const cc = state.captainCanon;
  RETIRED_CAPTAIN_CANON_KEYS.forEach(k => { if (k in cc) delete cc[k]; });
  if (typeof cc.maxCrewIncludingCaptain !== 'number') cc.maxCrewIncludingCaptain = 12;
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


// =========================================================
// RETRATOS ÚNICOS (SVG DATA URI) + LORE GIGANTE + BATERIA 10 CENAS
// =========================================================
const MASSIVE_WORLD_LORE = {
  era: 'Era Única do Oceano — tempo contínuo, sem datas',
  overview: 'Um único oceano contínuo dividido em Quatro Blues (East, West, North, South), a perigosa Grand Line e o brutal Novo Mundo. Tudo acontece num só mundo: culturas shinobi, feiticeiros de energia amaldiçoada, usuários de grimório, mutantes e piratas clássicos coexistem como ilhas, clãs e facções do mesmo planeta.',
  pillars: [
    { title: 'Geopolítica & Soberania', text: 'Governo Mundial, Marinha (QG + Almirantes), 7 assentos Shichibukai (exige convite oficial por feitos, fama e poder) e 4 Imperadores Yonkou (exige proximidade física + vitória real). A Pior Geração cresce em paralelo em 10 tripulações Supernova distintas.' },
    { title: 'Economia, Mercado Negro & Raridades', text: 'O comércio legítimo gira em torno de suprimentos, madeira, pólvora e mapas. Akuma no Mi são raríssimas em circulação, ainda mais raras em eventos, e quase incompráveis no Mercado Negro (260M a 5B B$). A única manopla de energia existente (1/1) é um projeto futuro da Inventora.' },
    { title: 'Equilíbrio de Poderes', text: 'Nenhum sistema anula completamente outro. Haki só é aprendido bem pra frente em arcos avançados (mas pode afetar maldições nas ilhas Jujutsu). No East Blue, o mar mais calmo possível, todos esses poderes são extremamente raros.' },
    { title: 'Culturas Integradas do Mesmo Mundo', text: 'Arquipélagos Shinobi (chakra, selos e clãs antigos), ilhas de Feitiçaria/Jujutsu (maldições e barreiras), reinos de Grimório (magia elemental e anti-magia), territórios Mutantes (fatores biológicos) e portos clássicos de One Piece.' }
  ]
};



const ADVENTURE_RULES_33 = [
  { id: 1, title: 'Mundo vivo, sem plot armor', tag: 'trava no código', where: 'publishScene · brief · mundo fora de cena', desc: 'NPCs e facções agem por conta própria, perigo é real, consequência é irreversível e ninguém tem proteção de roteiro — nem a tripulação.' },
  { id: 2, title: 'Linha única, nada apagado', tag: 'trava no código', where: 'publishScene · Conferência · histórico', desc: 'Uma linha do tempo só: fato publicado não é apagado nem reescrito; correção entra como fato novo com continuidade.' },
  { id: 3, title: 'Pirata comum, sem profecia', tag: 'brief/validação', where: 'Brief da narradora · arcos', desc: 'O capitão não é escolhido nem profetizado; o nome sobe pelo que a tripulação faz e pelo preço que paga.' },
  { id: 4, title: 'Capitão só joga; sem dados', tag: 'trava no código', where: 'Jogar · interface', desc: 'O capitão só envia a jogada em Jogar. Não edita/apaga história, missão, status ou ilha; não há rolagem de dados, a narração resolve.' },
  { id: 5, title: 'Outros animes são ilhas do mesmo mundo', tag: 'brief/validação', where: 'Códex de ilhas · brief', desc: 'Naruto, Jujutsu, Marvel e outras inspirações são ilhas/culturas deste mesmo mar, nunca universo separado ou multiverso.' },
  { id: 6, title: 'Grand Line só pelo caminho', tag: 'brief/validação', where: 'Missões em camadas · dificuldade extrema', desc: 'A Grand Line não é travada artificialmente, mas ir cedo demais significa dificuldade extrema (e ainda maior no Novo Mundo). O rumo natural segue os arcos.' },
  { id: 7, title: 'Arco com pontos fechados', tag: 'trava no código', where: 'saveArc · publishScene · Missões', desc: 'Arco nasce com pontos fechados e contagem travada, um ponto atual só, ponto concluído não desmarca e fechar exige todos os pontos com consequência.' },
  { id: 8, title: 'Risco explícito antes de escolher', tag: 'trava no código', where: 'decisão da cena · publishScene', desc: 'Se uma opção pode ferir tripulante ou NPC, o risco/preço aparece no texto da opção antes da escolha.' },
  { id: 9, title: 'Tripulação age antes da decisão', tag: 'trava no código', where: 'publishScene · painel do capitão', desc: 'Antes de o capitão decidir, a tripulação já escolheu/agiu por conta própria, com método, risco, custo e discordância quando cabe.' },
  { id: 10, title: 'Outro tripulante sob pressão em toda cena', tag: 'brief/validação', where: 'brief · publishScene · treinos', desc: 'Toda cena coloca outro tripulante sob pressão real, com custo, erro ou progresso verificável, rodando o foco pela tripulação inteira.' },
  { id: 11, title: 'Vida entre eles em toda cena', tag: 'trava no código', where: 'publishScene · Vida entre eles', desc: 'Conversa sem o capitão, amizade, romance por etapas, rivalidade, segredo, cuidado, medo/luto e vontade própria entram quando a história vive — sem inventar retroativo.' },
  { id: 12, title: 'Convivência entre arcos', tag: 'brief/validação', where: 'storyboard · Convivência', desc: 'Entre arcos há tempo de tripulação a bordo em mar aberto: refeição, treino, conversa, rotina e relação evoluindo em cena.' },
  { id: 13, title: 'Ordem dos arcos travada', tag: 'brief/validação', where: 'storyboard da narradora · missões', desc: 'Arco atual fecha antes do próximo; a ordem combinada não muda por desvio, sem spoiler de ilha antes da história chegar nela.' },
  { id: 14, title: 'Haki sem pressa; teto de tripulação', tag: 'brief/validação', where: 'brief · ficha · recrutamento', desc: 'Haki é raro no East Blue e sem pressa (apenas despertares críticos de Haki do Rei fraco se afinidade for Haki). Teto de 12 incluindo o capitão.' },
  { id: 15, title: 'Jornal do Morgans acumula e chega em cena', tag: 'trava no código', where: 'Notícias · deliverNewspaper · cena', desc: 'Notícia do mundo acumula fora de cena e chega pelo Jornal do Morgans em cena, em bloco; notícia não é só sobre o capitão e não se mistura com o diário.' },
  { id: 16, title: 'Rumor organizado e avançando', tag: 'trava no código', where: 'Rumores · brief · cena', desc: 'Ilha de rumor, evento e figura importante têm fonte, estado, risco e próximo passo; pelo menos um fio avança em cena, sem confirmar poder por boato.' },
  { id: 17, title: 'Cartaz vivo', tag: 'trava no código', where: 'saveBounty · jornal · caçadores', desc: 'Recompensa, apelido, erro da Marinha, região, caçador e tendência mudam com feito e jornal; cartaz novo/atualizado aparece quando o preço muda.' },
  { id: 18, title: 'Continuity conferida uma vez, bem', tag: 'brief/validação', where: 'getSceneBrief · publishScene', desc: 'Antes de publicar, uma conferência focada e completa do que a cena mexe e reconferência da jogada pendente; cena duplicada não passa por cima.' },
  { id: 19, title: 'Narração leve, direta e viva', tag: 'brief/validação', where: 'publishScene · cena', desc: 'Português atual, diálogo curto com humor/provocação, tripulação já agindo, objetivo claro no fim sem o narrador ler o objetivo e sem repetir o que as abas mostram.' },
  { id: 20, title: 'Escolha do capitão fresca, clara e coerente', tag: 'trava no código', where: 'publishScene · bateria · brief', desc: 'Toda opção avança o ponto atual com rumo, prioridade, risco e preço distintos; assunto resolvido não volta à mesa e não se reciclam as 3 cenas anteriores.' },
  { id: 21, title: 'Nome revelado atualiza a mesma ficha', tag: 'trava no código', where: 'banco de personagens · Códex', desc: 'Personagem revelado não ganha card duplicado; nome antigo vira histórico da mesma ficha, com rosto, idade, função e arco.' },
  { id: 22, title: 'Passado da tripulação no arco de cada um', tag: 'brief/validação', where: 'ficha · arcos de desenvolvimento', desc: 'Ficha da tripulação não despeja background; o passado de cada um é contado no arco dele, em cena. Habilidade tem origem, domínio, custo, limite e evolução.' },
  { id: 23, title: 'Impacto não é a fruta', tag: 'regra registrada', where: 'ficha do capitão · cena', desc: 'Técnica de combate corpo a corpo do capitão é separada da Akuma no Mi; não cobra o custo da fruta.' },
  { id: 24, title: 'Item/poder com custo e limite', tag: 'regra registrada', where: 'ficha · itens · habilidades', desc: 'Manopla de energia tem superaquecimento, falha e limite. Nada vira poder grátis.' },
  { id: 25, title: 'Correções de continuidade travadas', tag: 'regra registrada', where: 'brief · relações · cena', desc: 'Recusa é limite do momento, nunca reset; intimidade fica implícita; pactos e escolhas já feitos nunca são desfeitos retroativamente.' },
  { id: 26, title: 'Idades e traços oficiais', tag: 'regra registrada', where: 'ficha · cartazes · imagens', desc: 'A idade do capitão é escolhida na criação e fica fixa; a de cada tripulante fica fixa quando ele entra no bando.' },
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
  'Território de Shichibukai','Território de Yonkou','Conselho da ilha',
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

// =========================================================
// ILHA COM MEMÓRIA (ideias do jogo anterior): postura, quem sofreu, quem ganhou, o que ajuda e o que
// atrapalha, tirados do que aconteceu lá. Histórico em enginesV6.living.islandLog (UVP_LIVING_WORLD).
// =========================================================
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
  const sea = isl.sea || 'East Blue';
  const baseDanger = sea === 'Novo Mundo' ? 4 : sea === 'Grand Line' ? 3 : 1;
  // O perigo da ilha vai de 1 a 10 no catálogo; o atlas mostra em 5 estrelas (East Blue fica em 1–3, Novo Mundo em 4–5).
  const danger = isl.danger ? Math.min(5, Math.max(1, Math.ceil(Number(isl.danger) / 2))) : Math.min(5, baseDanger + (h % (sea === 'East Blue' ? 2 : 3)));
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
  { role: 'Ofício & Estaleiro', names: ['Estaleiro das Quilha Fortes', 'Oficina de Velame', 'Forja da Maré Quente', 'Pátio dos Carpinteiros', 'Casa dos Ferreiros', 'Barracão da Resina'], danger: 'Baixo',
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

/**
 * Esqueleto dos lugares de uma ilha (id, nome, papel, perigo), sem texto de fundo. Função pura pela
 * semente da ilha: mesmo código, mar e cultura, mesmos lugares. 6 ou 7 lugares (o 7º é o Beco).
 * @param {{code?: string, name?: string, sea?: string, culture?: string}} m ilha
 * @returns {Array<{id: string, name: string, role: string, roleId: string, danger: string, index: number}>}
 */
function islandPlaceSkeleton(m) {
  const key = m.code || m.name || 'ISL';
  let seed = _hashPlaceSeed(key + '|' + (m.sea || '') + '|' + (m.culture || ''));
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
  const totalCount = 6 + (next() % 2); // 6 ou 7 locais distintos por ilha
  const out = [];
  for (let i = 0; i < totalCount; i++) {
    const k = i % PLACE_TEMPLATES_BY_ROLE.length;
    const tpl = PLACE_TEMPLATES_BY_ROLE[k];
    const baseName = tpl.names[next() % tpl.names.length];
    const suffix = i === 0 ? '' : ` de ${String(m.name || key).split(' ')[0]}`;
    out.push({ id: `${key}-P${i + 1}`, name: `${baseName}${suffix}`, role: tpl.role, roleId: PLACE_ROLE_IDS[k], danger: tpl.danger, index: i });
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

function visitNextPlaceOnIsland(m) {
  recordIslandArrival(m);
  const info = islandPlacesView(m);
  const next = info.all.find(p => !info.visitedPlaces.some(v => v.id === p.id));
  if (!next) return null;
  state.discoveredPlacesByIsland[info.code].push({
    placeId: next.id,
    visitedDay: state.worldDay || 1,
    visits: 1,
    source: 'Exploração em ilha'
  });
  if (typeof addLedger === 'function') addLedger('LUGAR', `Novo lugar visitado em ${m.name}: ${next.name} (${next.role}).`);
  if (typeof saveState === 'function') saveState();
  return next;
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
    skills.push({
      name: sys.label, kind: 'Afinidade', status: stage ? 'Estágio ' + stage.stage + ' · ' + stage.label : 'Afinidade revelada',
      origin: 'Tradição do mundo: ' + sys.universe,
      domain: techs.map(t => t.name).join(', ') || sys.summary,
      cost: 'Gasta ' + sys.resource + '.', limit: sys.weakness, counter: powerCounterText(sys.id, null),
      toEvolve: stage && stage.stage < POWER_STAGES.length ? 'Cresce com a história dele, até ' + POWER_STAGES[stage.stage].label + '.' : stage ? 'Estágio máximo.' : 'Mostra mais quando lutar ao lado do capitão.',
      now: eng.memberWeight(m) > 0 ? 'Ativo' : 'Fora de serviço'
    });
  }
  return skills;
}

function captainSheetSkills() {
  const pe = (typeof window !== 'undefined') ? window.UVP_POWER_ENGINE : null;
  const sheet = pe && typeof pe.getPowerSheet === 'function' ? pe.getPowerSheet() : null;
  const skills = (sheet ? sheet.systems : []).map(sy => ({
    name: sy.label + (sy.id === 'akuma_no_mi' && sheet.fruit && sheet.fruit.rank ? ' · Rank ' + sheet.fruit.rank : ''),
    kind: sy.id === 'akuma_no_mi' ? 'Akuma no Mi' : 'Afinidade',
    status: 'Estágio ' + sy.stage + ' · ' + sy.stageLabel,
    origin: sy.universe ? 'Tradição do mundo: ' + sy.universe : 'Fruta comida pelo capitão',
    domain: sy.techniques.filter(t => t.unlocked).map(t => t.name + (t.rank ? ' (' + t.rank + ')' : '')).join(', ') || 'Nenhuma técnica liberada ainda',
    cost: 'Gasta ' + sy.resource + ' (' + sy.energy + '/' + sy.maxEnergy + ')',
    limit: sy.weakness || 'Limite revelado em cena.',
    counter: powerCounterText(sy.id, sheet.fruit ? sheet.fruit.type : null),
    toEvolve: sy.nextStageXp ? 'Maestria ' + sy.xp + '/' + sy.nextStageXp + ' para o próximo estágio.' : 'Estágio máximo.',
    now: 'Ativo'
  }));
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


const _MYTHIC_ZOAN_70 = [
  ['Ryu Ryu no Mi, Modelo: Dragão das Cinzas','Chamas escuras, escamas de brasa e garras de impacto direto.'],
  ['Ryu Ryu no Mi, Modelo: Leviatã de Jade','Força colossal e ondas de pressão em combate próximo.'],
  ['Inu Inu no Mi, Modelo: Fenrir do Abismo','Mordida de geada e saltos predatórios de alta velocidade.'],
  ['Inu Inu no Mi, Modelo: Anúbis Sombrio','Instinto letal, resistência a venenos e punhos de areia negra.'],
  ['Inu Inu no Mi, Modelo: Kitsune de Nove Chamas','Evasão acrobática e golpes ígneos encadeados.'],
  ['Inu Inu no Mi, Modelo: Cérbero de Ferro','Tripla postura de guarda e mordidas que racham aço.'],
  ['Inu Inu no Mi, Modelo: Raiju Relâmpago','Arrancadas elétricas e reflexos acima do comum.'],
  ['Inu Inu no Mi, Modelo: Okami Celeste','Corrida sobre ar rarefeito e garras prateadas.'],
  ['Neko Neko no Mi, Modelo: Bakeneko das Sombras','Passo silencioso, garras ocultas e esquiva em névoa.'],
  ['Neko Neko no Mi, Modelo: Byakko do Oeste','Investida branca com ondas de vento cortante.'],
  ['Neko Neko no Mi, Modelo: Quimera Carmesim','Adaptação híbrida com força e cauda chicoteante.'],
  ['Neko Neko no Mi, Modelo: Esfinge Dourada','Corpo pétreo blindado e pancadas sísmicas.'],
  ['Neko Neko no Mi, Modelo: Pantera Astral','Saltos silenciosos que deixam rastro luminoso.'],
  ['Neko Neko no Mi, Modelo: Leão Nemeano','Pele quase impenetrável contra cortes comuns.'],
  ['Tori Tori no Mi, Modelo: Garuda Tempestade','Asas de vendaval e chutes descendentes violentos.'],
  ['Tori Tori no Mi, Modelo: Roc da Aurora','Mergulhos aéreos de impacto brutal em área.'],
  ['Tori Tori no Mi, Modelo: Yatagarasu Solar','Três impulsos de luz ardente no corpo a corpo.'],
  ['Tori Tori no Mi, Modelo: Simurgh de Obsidiana','Penas metálicas e resistência a toxinas marinhas.'],
  ['Tori Tori no Mi, Modelo: Thunderbird Azul','Batida de asas que dispara trovões curtos.'],
  ['Tori Tori no Mi, Modelo: Fênix de Brasas Verdes','Cura lenta com custo alto de stamina e fôlego.'],
  ['Tori Tori no Mi, Modelo: Hraesvelgr Ártico','Vento gelado em cada chute giratório.'],
  ['Tori Tori no Mi, Modelo: Vermilion Suzaku','Plumas incandescentes para combos aéreos.'],
  ['Hebi Hebi no Mi, Modelo: Jormungandr','Constrição colossal e escamas quase inquebráveis.'],
  ['Hebi Hebi no Mi, Modelo: Quetzalcoatl','Combate aéreo fluido com lufadas de ar quente.'],
  ['Hebi Hebi no Mi, Modelo: Hidra de Âmbar','Regeneração parcial cara e bote múltiplo.'],
  ['Hebi Hebi no Mi, Modelo: Basilisco de Bronze','Couro metálico e olhar de intimidação pesada.'],
  ['Hebi Hebi no Mi, Modelo: Orochi da Névoa','Oito posturas rápidas em espaço fechado.'],
  ['Hebi Hebi no Mi, Modelo: Naga das Marés','Corpo flexível que esmaga armaduras em curta distância.'],
  ['Uma Uma no Mi, Modelo: Sleipnir','Arrancada instantânea em oito tempos de passo.'],
  ['Uma Uma no Mi, Modelo: Pégaso de Prata','Impulsos aéreos curtos e coices supersônicos.'],
  ['Uma Uma no Mi, Modelo: Kirin de Trovão','Passos silenciosos seguidos de impacto elétrico.'],
  ['Uma Uma no Mi, Modelo: Kelpie do Breu','Força bruta anfíbia com aderência em convés molhado.'],
  ['Ushi Ushi no Mi, Modelo: Minotauro de Magma','Chifres em brasa e investidas que derrubam muralhas.'],
  ['Ushi Ushi no Mi, Modelo: Behemoth da Serra','Peso imenso e socos que trincam pedra.'],
  ['Ushi Ushi no Mi, Modelo: Touro Celestial','Fôlego de ferro para lutas longas em alto mar.'],
  ['Saru Saru no Mi, Modelo: Sun Wukong de Ouro','Agilidade acrobática extrema e punhos em arco.'],
  ['Saru Saru no Mi, Modelo: Hanuman do Vento','Saltos colossais e força explosiva nos braços.'],
  ['Saru Saru no Mi, Modelo: Oni de Cinza','Punho demolidor com calor acumulado na pele.'],
  ['Saru Saru no Mi, Modelo: Wendigo Glacial','Fome de combate, garras geladas e vigor extremo.'],
  ['Kuma Kuma no Mi, Modelo: Urso do Eclipse','Abraço esmagador e aura de sombra densa.'],
  ['Kuma Kuma no Mi, Modelo: Ursa Maior','Impactos estelares pesados em curta distância.'],
  ['Kuma Kuma no Mi, Modelo: Kodama Guardião','Casca lenhosa viva que absorve pancadas.'],
  ['Kame Kame no Mi, Modelo: Genbu do Norte','Carapaça lendária e contragolpes de pressão.'],
  ['Kame Kame no Mi, Modelo: Aspidochelone','Resistência massiva e peso de fortaleza flutuante.'],
  ['Kame Kame no Mi, Modelo: Tartaruga de Basalto','Defesa de rocha vulcânica contra tiros e cortes.'],
  ['Kumo Kumo no Mi, Modelo: Arachne Carmim','Fios tensos para puxar oponentes ao alcance do soco.'],
  ['Kumo Kumo no Mi, Modelo: Jorogumo Noturna','Armadilhas discretas e ataques de emboscada.'],
  ['Mushi Mushi no Mi, Modelo: Khepri Solar','Força proporcional descomunal e carapaça dourada.'],
  ['Mushi Mushi no Mi, Modelo: Mantis de Cristal','Lâminas nos antebraços com reflexo instantâneo.'],
  ['Mushi Mushi no Mi, Modelo: Escorpião de Rubi','Cauda perfurante com toxina paralisante curta.'],
  ['Hito Hito no Mi, Modelo: Valkíria da Tempestade','Postura marcial elevada e investida com choque.'],
  ['Hito Hito no Mi, Modelo: Tengu de Ferro','Passos de vento e golpes rápidos de palma aberta.'],
  ['Hito Hito no Mi, Modelo: Ashura de Seis Punhos','Coordenação múltipla para combos corpo a corpo.'],
  ['Hito Hito no Mi, Modelo: Gigante de Basalto','Aumento brutal de massa e força de esmagamento.'],
  ['Hito Hito no Mi, Modelo: Golem de Mercúrio','Corpo maleável pesado que endurece no impacto.'],
  ['Hito Hito no Mi, Modelo: Yaksha Carmesim','Velocidade feroz e golpes que ignoram guarda fraca.'],
  ['Hito Hito no Mi, Modelo: Rakshasa de Ébano','Garras retráteis e resistência noturna ampliada.'],
  ['Hito Hito no Mi, Modelo: Djinn da Areia Quente','Mobilidade giratória e punhos incandescentes.'],
  ['Hito Hito no Mi, Modelo: Ifrit de Carvão','Calor extremo ao tocar metal ou pele inimiga.'],
  ['Hito Hito no Mi, Modelo: Shura do Trovão','Ritmo frenético de socos com faíscas curtas.'],
  ['Zou Zou no Mi, Modelo: Mamute de Rubi','Couro reforçado e pisões sísmicos em área.'],
  ['Zou Zou no Mi, Modelo: Elefante de Bronze','Tromba de impacto pesado e estabilidade inabalável.'],
  ['Wani Wani no Mi, Modelo: Sobek Dourado','Mandíbula esmagadora e pele escamada resistente.'],
  ['Wani Wani no Mi, Modelo: Dragão-Caiman','Bote giratório explosivo em curta distância.'],
  ['Batto Batto no Mi, Modelo: Camazotz','Voo rasante silencioso e garras noturnas.'],
  ['Batto Batto no Mi, Modelo: Nosferatu de Cinza','Drenagem mínima de vigor com alto custo de fome.'],
  ['Same Same no Mi, Modelo: Megalodonte Espectral','Impulso feroz no seco com mordida de pressão.'],
  ['Ryu Ryu no Mi, Modelo: Wyvern de Aço','Asas cortantes e mergulhos de alta densidade.'],
  ['Ryu Ryu no Mi, Modelo: Lindworm de Fumaça','Corpo serpentino blindado com névoa abrasadora.'],
  ['Ryu Ryu no Mi, Modelo: Qilin da Aurora','Passos abençoados que disparam choque concussivo.']
];

const _MYTHIC_LOGIA_65 = [
  ['Hoshi Hoshi no Mi (Poeira Estelar) (Mítica Original)','Corpo de poeira cósmica que queima em contato próximo.'],
  ['Kuroi Kuroi no Mi (Sombra Primordial)','Intangibilidade em penumbra e socos de escuridão fria.'],
  ['Suigin Suigin no Mi (Mercúrio Vivo)','Metal líquido veloz que endurece no impacto do punho.'],
  ['Hakkin Hakkin no Mi (Ouro Derretido)','Flui como ouro quente e cristaliza em golpes pesados.'],
  ['Bishou Bishou no Mi (Aurora Boreal)','Feixes prismáticos gelados com evasão luminosa.'],
  ['Enji Enji no Mi (Chama Carmesim)','Fogo denso e concentrado sem espalhar fumaça.'],
  ['Aoi Aoi no Mi (Fogo Azul Fantasma)','Chama fria queimando energia física do alvo.'],
  ['Shiro Shiro no Mi (Cinza Vulcânica)','Nuvem espessa abrasiva que sufoca em curta distância.'],
  ['Kaminari-Kuro no Mi (Raio Negro)','Descargas curtas e extremamente densas nos punhos.'],
  ['Kiri-Hi no Mi (Névoa Fervente)','Vapor sob pressão que escalda e cega brevemente.'],
  ['Suna-Kin no Mi (Areia Dourada)','Grãos pesados que moldam manoplas e escudos móveis.'],
  ['Garasu Garasu no Mi (Vidro Líquido)','Estilhaços translúcidos que travam cortes.'],
  ['Arashi Arashi no Mi (Vendaval Primordial)','Corpo de ar comprimido com socos de vácuo.'],
  ['Tetsu-Kiri no Mi (Pó de Ferro)','Nuvem magnética que envolve braços como armadura.'],
  ['Koori-Ao no Mi (Geada Eterna)','Congela articulações ao toque prolongado.'],
  ['Plasma Plasma no Mi (Plasma Solar)','Energia ionizada instável com altíssimo custo.'],
  ['Haku Haku no Mi (Chama Branca)','Calor cirúrgico que exige foco absoluto.'],
  ['Doku-Kiri no Mi (Névoa Tóxica)','Vapor venenoso que exige controle contra aliados.'],
  ['Sekiyu Sekiyu no Mi (Óleo Negro)','Superfície escorregadia inflamável em combate.'],
  ['Sango Sango no Mi (Esporos de Coral)','Nuvem calcária que endurece sobre impactos.'],
  ['Baku-En no Mi (Pólvora Viva)','Faíscas em cascata nos punhos a curta distância.'],
  ['Niji Niji no Mi (Luz Refratada)','Evasão curta usando desvios ópticos.'],
  ['Kaze-Hane no Mi (Ciclone Cortante)','Turbulência contínua que desvia projéteis leves.'],
  ['Mizu-Gin no Mi (Água Mineralizada)','Vapor doce e denso — não imune ao mar salgado.'],
  ['Kaseki Kaseki no Mi (Pó Fóssil)','Poeira petrificante que trava articulações leves.'],
  ['Tama Tama no Mi (Ectoplasma)','Chama fantasmagórica que atravessa armaduras comuns.'],
  ['Gekka Gekka no Mi (Luz Lunar)','Prata etérea mais forte sob o céu noturno.'],
  ['Nisshoku Nisshoku no Mi (Eclipse)','Breu absoluto por poucos segundos ao custo de fôlego.'],
  ['Kazan Kazan no Mi (Escória de Magma)','Pedra incandescente líquida de peso brutal.'],
  ['Suna-Kaze no Mi (Tempestade de Quartzo)','Abrasão fina que desgasta lâminas inimigas.'],
  ['Denji Denji no Mi (Pulso Magnético)','Arcos de atração curta que puxam alvos ao soco.'],
  ['Onmyo Onmyo no Mi (Tinta Viva)','Caligrafia fluida que se solidifica em corrente.'],
  ['Ame Ame no Mi (Mercúrio Doce)','Fluidez pegajosa que retém punhos inimigos.'],
  ['Kumo-Hi no Mi (Nuvem de Brasas)','Flutua em faíscas incandescentes de curta distância.'],
  ['Shimo Shimo no Mi (Orvalho Ártico)','Cristais finos que pesam sobre o oponente.'],
  ['Hekireki Hekireki no Mi (Trovão Seco)','Estalos concussivos diretos sem arco longo.'],
  ['Zangai Zangai no Mi (Poeira de Obsidiana)','Micro-lâminas vulcanizadas de corte raso.'],
  ['Kagero Kagero no Mi (Miragem Térmica)','Distorce o ar ao redor reduzindo precisão alheia.'],
  ['Sabi Sabi no Mi (Ferrugem Viva)','Nuvem oxidante que corrói metal comum.'],
  ['Koka Koka no Mi (Carvão Vivo)','Braseiro compacto que explode no contato direto.'],
  ['Raiden Raiden no Mi (Faísca Iônica)','Impulsos elétricos rápidos de curto alcance.'],
  ['Yuki-Hi no Mi (Neve Ardente)','Flocos que alternam choque térmico rápido.'],
  ['Sekka Sekka no Mi (Calcário Fluido)','Poeira branca que se solidifica em gesso rígido.'],
  ['Shion Shion no Mi (Éter Violeta)','Energia rarefeita de alta velocidade evasiva.'],
  ['Tama-En no Mi (Fogo-Fátuo)','Esferas errantes de chama fria para distração.'],
  ['Muku Muku no Mi (Algodão-Pólvora)','Fibras leves que estalam ao toque violento.'],
  ['Gouka Gouka no Mi (Forja Estelar)','Calor de bigorna concentrado nos antebraços.'],
  ['Hyouryu Hyouryu no Mi (Granizo Negro)','Pedras de gelo denso disparadas do próprio corpo.'],
  ['Sumi-Hi no Mi (Fuligem Ardente)','Fumaça escura pesada com brasas internas.'],
  ['Kuro-Suna no Mi (Areia Férrica)','Limagem pesada que amplifica peso dos socos.'],
  ['Ao-Kiri no Mi (Névoa de Cobalto)','Manto azulado que reduz atrito em esquivas.'],
  ['Mitsu Mitsu no Mi (Âmbar Líquido)','Resina dourada que endurece prendendo membros.'],
  ['Giga Giga no Mi (Silício Vivo)','Cintura de areia cristalina ultra-resistente.'],
  ['Haku-En no Mi (Fumaça de Prata)','Cortina reflexiva que confunde mira inimiga.'],
  ['Kori-Kaze no Mi (Nevasca Negra)','Vento cortante carregado de cristais escuros.'],
  ['Ryu-En no Mi (Sopro de Brasa)','Nuvem quente direcional sem chama aberta.'],
  ['Shinju Shinju no Mi (Pó de Pérola)','Partículas rígidas de alta dureza superficial.'],
  ['Baku-Kiri no Mi (Gás de Choque)','Bolsões pressurizados que estalam no impacto.'],
  ['Kuro-Raiden no Mi (Tempestade Seca)','Relâmpagos silenciosos em curta distância.'],
  ['Netsu Netsu no Mi (Onda de Calor)','Ar superaquecido que deforma a mira inimiga.'],
  ['Hoshi-Kiri no Mi (Bruma Cósmica)','Neblina brilhante que consome fôlego ao sustentar.'],
  ['Kuro-En no Mi (Fumaça de Basalto)','Fumaça densa e pesada de forte impacto físico.'],
  ['Sui-En no Mi (Vapor Carmesim)','Pressão térmica de fornalha nos punhos.'],
  ['Shinsei Shinsei no Mi (Centelha Nova)','Explosão breve de luz intensa e recuo físico.'],
  ['Kuro-Kori no Mi (Gelo Abissal)','Gelo extremamente denso e pesado de curta duração.']
];

const _MYTHIC_PARAMECIA_65 = [
  ['Ryuusei Ryuusei no Mi (Meteoro)','Acelera o próprio punho como queda orbital curta.'],
  ['Setsuna Setsuna no Mi (Instante)','Micro-salto temporal de meio segundo com alto custo.'],
  ['Inryoku Inryoku no Mi (Atração)','Puxa adversários diretamente para o alcance do soco.'],
  ['Hanryoku Hanryoku no Mi (Repulsão)','Afasta lâminas e dispara ondas de recuo seco.'],
  ['Kodo Kodo no Mi (Pulso Cardíaco)','Sincroniza ritmo corporal elevando força em picos.'],
  ['Kyomei Kyomei no Mi (Ressonância)','Multiplica vibração de impacto a cada golpe seguido.'],
  ['Juuryoku-Kaku no Mi (Núcleo Pesado)','Dobra a gravidade apenas nos próprios punhos.'],
  ['Kagaku Kagaku no Mi (Reação)','Converte energia cinética em calor nas luvas.'],
  ['Kikan Kikan no Mi (Mola Primordial)','Comprime articulações e dispara socos elásticos.'],
  ['Kansei Kansei no Mi (Inércia)','Mantém aceleração mesmo após mudar de direção.'],
  ['Kurai Kurai no Mi (Peso Absoluto)','Aumenta massa corporal no instante exato do choque.'],
  ['Mugen-Ho no Mi (Eco de Passo)','Deixa imagem residual curta por fração de segundo.'],
  ['Shinzo Shinzo no Mi (Batida Sísmica)','Cada pisada forte desestabiliza o chão ao redor.'],
  ['Ketsui Ketsui no Mi (Determinação)','Ignora dor leve em troca de fadiga acumulada depois.'],
  ['Jiku Jiku no Mi (Eixo)','Gira o próprio corpo ou o alvo em torno de um ponto fixo.'],
  ['Haten Haten no Mi (Ruptura)','Concentra impacto para rachar escudos e portas.'],
  ['Shindo Shindo no Mi (Tremor Curto)','Ondas sísmicas restritas a poucos metros.'],
  ['Soku Soku no Mi (Aceleração)','Aumenta velocidade gradualmente em linha reta.'],
  ['Bogu Bogu no Mi (Couraça Viva)','Endurece a pele como ferro fosco ao receber golpe.'],
  ['Koku Koku no Mi (Marca do Choque)','Deixa ponto de impacto marcado para estourar depois.'],
  ['Hansei Hansei no Mi (Espelho de Força)','Devolve parte do impacto bloqueado com atraso.'],
  ['Tetsu-Kaku no Mi (Densidade)','Alterna corpo leve para esquiva e pesado para soco.'],
  ['Geki Geki no Mi (Impacto Direto)','Anula amortecimento superficial em armaduras leves.'],
  ['Kuro-Kaku no Mi (Vórtice)','Gira ar curto puxando detritos e inimigos para perto.'],
  ['Nami Nami no Mi (Maré Corporal)','Flui com o equilíbrio do navio como extensão do corpo.'],
  ['Kizu Kizu no Mi (Selo de Dor)','Adia sensação de ferimento até o fim do combate.'],
  ['Bunkai Bunkai no Mi (Divisão)','Separa impactos em duas ondas consecutivas.'],
  ['Shuchu Shuchu no Mi (Foco Total)','Estreita percepção para leitura limpa de ataques.'],
  ['Tobi Tobi no Mi (Salto Gravitacional)','Diminui o próprio peso por segundos no salto.'],
  ['Rensa Rensa no Mi (Correnteza)','Encadeia socos sem perder momento linear.'],
  ['Kiri-Kaku no Mi (Corte de Pressão)','Ar comprimido nas bordas das mãos e pés.'],
  ['Soko Soko no Mi (Ancoragem)','Fixa os pés no convés mesmo sob tempestade.'],
  ['Mato Mato-Kuro no Mi (Alvo Fechado)','Garante trajetória reta em arremesso curto.'],
  ['Katsuryoku no Mi (Vigor)','Reaproveita fôlego residual em trocas longas.'],
  ['Ondo Ondo no Mi (Gradiente)','Alterna mãos frias e quentes criando choque térmico.'],
  ['Kaku Kaku no Mi (Ângulo Reto)','Torce direção de um golpe no último instante.'],
  ['Yugami Yugami no Mi (Distorção)','Curva brevemente trajetória de projétil leve.'],
  ['Hori Hori no Mi (Escavação)','Fura madeira e rocha macia com os punhos.'],
  ['Chikara Chikara no Mi (Empuxo)','Aumenta alavanca muscular por um único movimento.'],
  ['Tama-Kaku no Mi (Esfera de Ar)','Bolsão invisível que explode no contato direto.'],
  ['Kotei Kotei no Mi (Trava Física)','Trava objeto tocado no lugar por poucos segundos.'],
  ['Kage-Kaku no Mi (Sombra Sólida)','Materializa silhueta escura por instante curto.'],
  ['Nobi Nobi no Mi (Alcance)','Alonga ligeiramente braços e pernas em ataques.'],
  ['Hibiki Hibiki no Mi (Eco Sonoro)','Estalo acústico que desorienta audição próxima.'],
  ['Zentai Zentai no Mi (Simetria)','Espelha movimento do braço esquerdo no direito.'],
  ['Kyori Kyori no Mi (Distância)','Encurta visualmente o espaço entre dois passos.'],
  ['Sora-Kaku no Mi (Degrau Aéreo)','Cria superfície sólida invisível sob cada pé.'],
  ['Fudo Fudo no Mi (Imobilidade)','Resiste a empurrões e recuos com base firme.'],
  ['Kowai Kowai no Mi (Presença)','Intimidação física pura sem Haki do Rei real.'],
  ['Genzai Genzai no Mi (Marcação)','Grava posição atual e retorna um passo curto.'],
  ['Tekko Tekko no Mi (Manopla Natural)','Reveste punhos com placas metálicas naturais.'],
  ['Rikishi Rikishi no Mi (Sumô)','Multiplica firmeza de quadril e arremesso curto.'],
  ['Kakudo Kakudo no Mi (Ricochete)','Faz um golpe rebatido ganhar ângulo surpresa.'],
  ['Meido Meido no Mi (Pêndulo)','Balanço rítmico que dobra força a cada retorno.'],
  ['Suigai Suigai no Mi (Pressão Marinha)','Reproduz sensação de fundo do mar no soco.'],
  ['Shinki Shinki no Mi (Fio de Tensão)','Gera tensão elástica invisível entre as mãos.'],
  ['Baku-Kaku no Mi (Detonação Seca)','Estalo concussivo sem chama na ponta dos dedos.'],
  ['Kyo Kyo no Mi (Cavidade)','Absorve impacto leve em vácuo no peito/ombro.'],
  ['Kiseki Kiseki no Mi (Triunfo)','Último golpe antes da exaustão ganha peso extra.'],
  ['Raku Raku no Mi (Alívio)','Retira peso de cargas e armas aliadas por tempo curto.'],
  ['Kuro-Maku no Mi (Cortina)','Escurece um metro ao redor do corpo por instante.'],
  ['Kenshi-Kaku no Mi (Palma-Lâmina)','Afia o ar ao longo do antebraço em golpes retos.'],
  ['Suihei Suihei no Mi (Equilíbrio)','Mantém centro de gravidade perfeito no mar agitado.'],
  ['Genki Genki no Mi (Chama Interior)','Converte calor corporal em explosão de corrida.'],
  ['Shinden Shinden no Mi (Fenda)','Abre trincas curtas em pisos e cascos inimigos.']
];

const MYTHIC_FRUITS_200 = [
  ..._MYTHIC_ZOAN_70.map(([name, d], i) => ({
    name, type: 'Zoan Mítica', rarity: 'Mítica', tier: i < 10 ? 'SS' : (i < 35 ? 'S+' : 'S'),
    origin: 'Original', user: 'Sem usuário', meleeFriendly: true,
    price: 1500000000 + (i * 95000000),
    desc: `${d} Custo: exaustão física alta e limite contra água do mar/Kairoseki.`
  })),
  ..._MYTHIC_LOGIA_65.map(([name, d], i) => ({
    name, type: 'Logia Mítica', rarity: 'Mítica', tier: i < 10 ? 'SS' : (i < 32 ? 'S+' : 'S'),
    origin: 'Original', user: 'Sem usuário', meleeFriendly: true,
    price: 1800000000 + (i * 105000000),
    desc: `${d} Custo: consumo severo de fôlego e vulnerável a Haki/Kairoseki.`
  })),
  ..._MYTHIC_PARAMECIA_65.map(([name, d], i) => ({
    name, type: 'Paramecia Mítica', rarity: 'Mítica', tier: i < 10 ? 'SS' : (i < 32 ? 'S+' : 'S'),
    origin: 'Original', user: 'Sem usuário', meleeFriendly: true,
    price: 1200000000 + (i * 90000000),
    desc: `${d} Custo: desgaste muscular proporcional e tempo de recarga real.`
  }))
];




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


// =========================================================
// CATÁLOGO EXPANDIDO: 140+ AKUMA NO MI CANÔNICAS DE ONE PIECE
// =========================================================
const CANON_FRUITS_140 = [
  // --- PARAMECIA CANÔNICAS ---
  ['Gomu Gomu no Mi (Hito Hito: Nika)','Zoan Mítica','Monkey D. Luffy','Corpo elástico e despertar lendário da libertação.'],
  ['Bara Bara no Mi (Divisão)','Paramecia','Buggy','Divide o corpo em pedaços imunes a cortes.'],
  ['Sube Sube no Mi (Liso)','Paramecia','Alvida','Pele extremamente escorregadia que desvia golpes.'],
  ['Bomu Bomu no Mi (Bomba)','Paramecia','Mr. 5','Qualquer parte do corpo se torna explosiva.'],
  ['Kilo Kilo no Mi (Quilo)','Paramecia','Miss Valentine','Altera o próprio peso de 1 kg até 10.000 kg.'],
  ['Hana Hana no Mi (Flor)','Paramecia','Nico Robin','Faz partes do corpo brotarem em superfícies à vista.'],
  ['Doru Doru no Mi (Cera)','Paramecia','Mr. 3 (Galdino)','Cria cera tão dura quanto aço quando seca.'],
  ['Baku Baku no Mi (Mastigação)','Paramecia','Wapol','Come qualquer material e funde ao corpo.'],
  ['Mane Mane no Mi (Imitação)','Paramecia','Bentham (Mr. 2)','Copia aparência e voz de quem tocar no rosto.'],
  ['Supa Supa no Mi (Lâmina)','Paramecia','Daz Bonez (Mr. 1)','Transforma o corpo em lâminas de aço.'],
  ['Toge Toge no Mi (Espinho)','Paramecia','Zala (Miss Doublefinger)','Cria espinhos rígidos em qualquer parte do corpo.'],
  ['Ori Ori no Mi (Jaula)','Paramecia','Hina','Prende oponentes em algemas e barras de ferro.'],
  ['Bane Bane no Mi (Mola)','Paramecia','Bellamy','Transforma membros em molas de alta propulsão.'],
  ['Noro Noro no Mi (Lentidão)','Paramecia','Foxy','Feixe que deixa alvos lentos por 30 segundos.'],
  ['Doa Doa no Mi (Porta)','Paramecia','Blueno','Cria portas em qualquer superfície ou no ar.'],
  ['Awa Awa no Mi (Bolha)','Paramecia','Kalifa','Sabão que limpa força física e escorrega golpes.'],
  ['Beri Beri no Mi (Baga)','Paramecia','Very Good','Separa o corpo em esferas flutuantes.'],
  ['Sabi Sabi no Mi (Ferrugem)','Paramecia','Shu','Enferruja metais e armas ao toque.'],
  ['Shari Shari no Mi (Roda)','Paramecia','Sharinguru','Transforma membros em rodas giratórias.'],
  ['Yomi Yomi no Mi (Ressurreição)','Paramecia','Brook','Segunda vida e poder sobre o frio do submundo.'],
  ['Kage Kage no Mi (Sombra)','Paramecia','Gecko Moria','Corta, rouba e manipula sombras como servos.'],
  ['Horo Horo no Mi (Fantasma)','Paramecia','Perona','Fantasmas negativos que drenam vontade de lutar.'],
  ['Suke Suke no Mi (Invisibilidade)','Paramecia','Shiryu','Torna o usuário e o que toca invisíveis.'],
  ['Nikyu Nikyu no Mi (Pata)','Paramecia','Bartholomew Kuma','Repele qualquer coisa: golpes, ar e até dor.'],
  ['Ope Ope no Mi (Operação)','Paramecia','Trafalgar D. Water Law','Cria sala de controle espacial e troca cirúrgica.'],
  ['Jiki Jiki no Mi (Magnetismo)','Paramecia','Eustass Kid','Atrai e repele grandes massas metálicas.'],
  ['Doku Doku no Mi (Veneno)','Paramecia','Magellan','Produz e suporta venenos mortais variados.'],
  ['Horu Horu no Mi (Hormônio)','Paramecia','Emporio Ivankov','Manipula hormônios para cura, força e transformação.'],
  ['Choki Choki no Mi (Tesoura)','Paramecia','Inazuma','Transforma mãos em tesouras capazes de cortar pedra.'],
  ['Gura Gura no Mi (Tremor)','Paramecia','Barba Negra / Barba Branca','Cria ondas sísmicas capazes de abalar ilhas e mares.'],
  ['Fuwa Fuwa no Mi (Flutuação)','Paramecia','Shiki','Faz objetos não-vivos tocados levitarem.'],
  ['Woshu Woshu no Mi (Lavagem)','Paramecia','Tsuru','Lava e estende pessoas e corações como roupa.'],
  ['Mato Mato no Mi (Alvo)','Paramecia','Vander Decken IX','Arremessos perseguem automaticamente alvos tocados.'],
  ['Fuku Fuku no Mi (Roupa)','Paramecia','Kin’emon','Cria disfarces e vestimentas a partir de folhas/pedras.'],
  ['Hobi Hobi no Mi (Brinquedo)','Paramecia','Sugar','Transforma tocados em brinquedos esquecidos por todos.'],
  ['Bari Bari no Mi (Barreira)','Paramecia','Bartolomeo','Gera barreiras invisíveis quase indestrutíveis.'],
  ['Nui Nui no Mi (Costura)','Paramecia','Leo','Costura e descostura qualquer objeto ou solo.'],
  ['Giro Giro no Mi (Visão)','Paramecia','Viola','Visão em raio-X e alcance de milhares de quilômetros.'],
  ['Ato Ato no Mi (Arte)','Paramecia','Giolla','Transforma alvos e cenários em arte abstrata.'],
  ['Jake Jake no Mi (Jaqueta)','Paramecia','Kelly Funk','Vira jaqueta para controlar quem o vestir.'],
  ['Pamu Pamu no Mi (Ruptura)','Paramecia','Gladius','Infla e detona partes do corpo ou objetos inorgânicos.'],
  ['Sui Sui no Mi (Nado)','Paramecia','Senor Pink','Permite nadar em solo sólido e paredes.'],
  ['Hira Hira no Mi (Bandeira)','Paramecia','Diamante','Faz sólidos e aço tremularem como tecido.'],
  ['Ishi Ishi no Mi (Pedra)','Paramecia','Pica','Funde e molda grandes massas de pedra e rocha.'],
  ['Beta Beta no Mi (Muco)','Paramecia','Trebol','Cria muco pegajoso e altamente inflamável.'],
  ['Ton Ton no Mi (Tonelada)','Paramecia','Machvise','Aumenta o peso até milhares de toneladas.'],
  ['Chiyu Chiyu no Mi (Cura)','Paramecia','Mansherry','Lágrimas curam qualquer ferimento físico.'],
  ['Ito Ito no Mi (Fio)','Paramecia','Donquixote Doflamingo','Controla fios cortantes, clones e marionetes.'],
  ['Zushi Zushi no Mi (Gravidade)','Paramecia','Issho (Fujitora)','Invoca gravidade esmagadora e meteoros.'],
  ['Soru Soru no Mi (Alma)','Paramecia','Charlotte Linlin (Big Mom)','Manipula expectativa de vida e cria Homies.'],
  ['Mochi Mochi no Mi (Mochi)','Paramecia','Charlotte Katakuri','Paramecia especial maleável como Logia.'],
  ['Pero Pero no Mi (Doce)','Paramecia','Charlotte Perospero','Produz e molda caramelo endurecido.'],
  ['Bisu Bisu no Mi (Biscoito)','Paramecia','Charlotte Cracker','Cria exércitos de armaduras de biscoito.'],
  ['Netsu Netsu no Mi (Calor)','Paramecia','Charlotte Oven','Irradia calor extremo pelo corpo e armas.'],
  ['Buku Buku no Mi (Livro)','Paramecia','Charlotte Mont-d’Or','Aprisiona pessoas dentro de mundos de livros.'],
  ['Kuri Kuri no Mi (Creme)','Paramecia','Charlotte Opera','Produz creme quente e doce.'],
  ['Mira Mira no Mi (Espelho)','Paramecia','Charlotte Brûlée','Cria portais e reflexos usando espelhos.'],
  ['Shibo Shibo no Mi (Espremer)','Paramecia','Charlotte Smoothie','Torce líquido e vigor de pessoas e objetos.'],
  ['Memo Memo no Mi (Memória)','Paramecia','Charlotte Pudding','Edita memórias humanas em tiras de filme.'],
  ['Gocha Gocha no Mi (Mistura)','Paramecia','Charlotte Newshi','Funde vários corpos em um só.'],
  ['Oshi Oshi no Mi (Empurrão)','Paramecia','Morley','Moldura o solo como argila subterrânea.'],
  ['Kobu Kobu no Mi (Incentivo)','Paramecia','Belo Betty','Desperta coragem e força latente em aliados.'],
  ['Juku Juku no Mi (Maturação)','Paramecia','Shinobu','Envelhece e apodrece matéria rapidamente.'],
  ['Kibi Kibi no Mi (Bolinho)','Paramecia','Tama','Dangos que domam animais e SMILEs.'],
  ['Toki Toki no Mi (Tempo)','Paramecia','Kozuki Toki','Envia pessoas e a si mesma para o futuro.'],
  ['Fude Fude no Mi (Pincel)','Paramecia','Kurozumi Kanjuro','Dá vida temporária a desenhos feitos à tinta.'],
  ['Mane Mane no Mi (Barreira - Semelhante)','Paramecia','Kurozumi Semimaru','Referência histórica de proteção em Wano.'],
  ['Kuku Kuku no Mi (Cozinha)','Paramecia','Streusen','Transforma objetos em comida sem alto valor nutritivo.'],
  ['Shiro Shiro no Mi (Castelo)','Paramecia','Capone Bege','Transforma o interior do corpo em fortaleza.'],
  ['Riki Riki no Mi (Força)','Paramecia','Jesus Burgess','Força física colossal para erguer montanhas.'],
  ['Wapu Wapu no Mi (Teleporte)','Paramecia','Van Augur','Teleporta a si e aliados instantaneamente.'],
  ['Shiku Shiku no Mi (Doença)','Paramecia','Doc Q','Espalha doenças temporárias em área.'],
  ['Nomi Nomi no Mi (Cérebro)','Paramecia','Dr. Vegapunk','Expande capacidade de armazenamento mental sem limite.'],
  ['Toshi Toshi no Mi (Idade)','Paramecia','Jewelry Bonney','Altera a própria idade e a de outros temporariamente.'],
  ['Sera Sera no Mi (Soro)','Paramecia','Sem usuário registrado','Produção biológica controlada — muito rara.'],
  ['Maki Maki no Mi (Pergaminho)','Paramecia','Raizo','Guarda e libera ataques em pergaminhos ninjas.'],
  ['Jara Jara no Mi (Corrente)','Paramecia','Mad Treasure','Gera correntes metálicas de aprisionamento.'],
  ['Goru Goru no Mi (Ouro)','Paramecia','Gild Tesoro','Manipula ouro líquido previamente tocado.'],
  ['Kachi Kachi no Mi (Rocha Dura)','Paramecia','Bear King','Endurece e esquenta a própria pele.'],
  ['Nemu Nemu no Mi (Sono)','Paramecia','Sem usuário registrado','Induz sono profundo em curto alcance.'],
  ['Oto Oto no Mi (Som)','Paramecia','Scratchmen Apoo','Transforma o corpo em instrumentos de ataque sonoro.'],
  ['Buki Buki no Mi (Arma)','Paramecia','Baby 5','Converte qualquer parte do corpo em armas.'],
  ['Guru Guru no Mi (Hélice)','Paramecia','Buffalo','Faz membros girarem como hélices aéreas.'],
  ['Kuro Kumo no Mi (Gás Sombrio)','Paramecia','Sem usuário registrado','Fruta rara de controle de névoa escura.'],
  ['Nagi Nagi no Mi (Silêncio)','Paramecia','Donquixote Rosinante','Cria campo completamente à prova de som.'],
  ['Aro Aro no Mi (Flecha)','Paramecia','Gunko','Cria vetores/flechas que redirecionam ataques.'],
  ['Shima Shima no Mi (Ilha)','Paramecia','Avalo Pizarro','Funde-se à estrutura física de uma ilha inteira.'],
  ['Muchi Muchi no Mi (Chicote)','Paramecia','Kujaku','Dá ordens a objetos e pessoas atingidos pelo chicote.'],
  ['Nori Nori no Mi (Veículo)','Paramecia','Bluegrass','Comanda qualquer objeto/pessoa montada como veículo.'],
  ['Gabu Gabu no Mi (Licor)','Paramecia','Vasco Shot','Produz e manipula bebida alcoólica inflamável.'],
  ['Pamu-Riki no Mi (Pressão)','Paramecia','Sem usuário registrado','Concentra golpes secos em curto alcance.'],

  // --- LOGIA CANÔNICAS ---
  ['Moku Moku no Mi (Fumaça)','Logia','Smoker','Corpo de fumaça densa para captura e voo.'],
  ['Mera Mera no Mi (Chama)','Logia','Sabo (ex-Ace)','Controla e se transforma em fogo intenso.'],
  ['Suna Suna no Mi (Areia)','Logia','Crocodile','Cria tempestades de areia e drena umidade.'],
  ['Goro Goro no Mi (Relâmpago)','Logia','Enel','Velocidade elétrica e descargas massivas.'],
  ['Hie Hie no Mi (Gelo)','Logia','Kuzan (Aokiji)','Congela mares e oponentes instantaneamente.'],
  ['Yami Yami no Mi (Escuridão)','Logia','Marshall D. Teach (Barba Negra)','Atrai e anula poderes de Akuma no Mi ao toque.'],
  ['Pika Pika no Mi (Luz)','Logia','Borsalino (Kizaru)','Move-se e dispara feixes na velocidade da luz.'],
  ['Magu Magu no Mi (Magma)','Logia','Sakazuki (Akainu)','Magma vulcânico de altíssimo poder ofensivo.'],
  ['Numa Numa no Mi (Pântano)','Logia','Caribou','Pântano sem fundo capaz de armazenar armas e pessoas.'],
  ['Gasu Gasu no Mi (Gás)','Logia','Caesar Clown','Manipula gases tóxicos, explosivos e oxigênio.'],
  ['Yuki Yuki no Mi (Neve)','Logia','Monet','Neve cortante e nevascas em ambiente fechado.'],
  ['Mori Mori no Mi (Floresta)','Logia','Aramaki (Ryokugyu)','Gera raízes e florestas que drenam nutrientes.'],
  ['Susu Susu no Mi (Fuligem)','Logia','Karasu','Corpo de fuligem moldado em corvos.'],

  // --- ZOAN, ANCESTRAIS & MÍTICAS CANÔNICAS ---
  ['Ushi Ushi no Mi, Modelo: Bisão','Zoan','Dalton','Força bruta e investidas pesadas.'],
  ['Hito Hito no Mi (Humano)','Zoan','Tony Tony Chopper','Intelecto humano e formas de combate.'],
  ['Tori Tori no Mi, Modelo: Falcão','Zoan','Pell','Uma das raras frutas que concedem voo pleno.'],
  ['Mogu Mogu no Mi (Toupeira)','Zoan','Miss Merry Christmas','Escava túneis rápidos sob o campo de batalha.'],
  ['Inu Inu no Mi, Modelo: Bassê','Zoan','Lassoo (arma)','Forma híbrida de cão farejador.'],
  ['Inu Inu no Mi, Modelo: Chacal','Zoan','Chaka','Agilidade e sentidos aguçados em combate.'],
  ['Uma Uma no Mi (Cavalo)','Zoan','Pierre','Força de montaria e resistência física.'],
  ['Neko Neko no Mi, Modelo: Leopardo','Zoan','Rob Lucci','Carnívora feroz voltada ao combate corpo a corpo.'],
  ['Ushi Ushi no Mi, Modelo: Girafa','Zoan','Kaku','Alcance longo e chutes cortantes velozes.'],
  ['Inu Inu no Mi, Modelo: Lobo','Zoan','Jabra','Carnívora ágil com força de mordida elevada.'],
  ['Zou Zou no Mi (Elefante)','Zoan','Funkfreed','Peso imenso e tromba de impacto pesado.'],
  ['Hebi Hebi no Mi, Modelo: Anaconda','Zoan','Boa Sandersonia','Constrição poderosa e flexibilidade extrema.'],
  ['Hebi Hebi no Mi, Modelo: Cobra-Real','Zoan','Boa Marigold','Toxinas e defesa de escamas.'],
  ['Sara Sara no Mi, Modelo: Axolote','Zoan','Smiley','Regeneração anfíbia rara.'],
  ['Mushi Mushi no Mi, Modelo: Besouro-Rinoceronte','Zoan','Kabu','Carapaça blindada e voo curto.'],
  ['Mushi Mushi no Mi, Modelo: Vespa','Zoan','Bian','Ataques rápidos e ferrão paralisante.'],
  ['Kame Kame no Mi (Tartaruga)','Zoan','Pekoms','Casco duro como diamante.'],
  ['Tama Tama no Mi (Ovo - Tamago)','Zoan','Baron Tamago','Evolui de Ovo → Pinto → Galo ao ser derrotado.'],
  ['Ryu Ryu no Mi, Modelo: Alossauro','Zoan Ancestral','X Drake','Mandíbula pré-histórica e resistência brutal.'],
  ['Zou Zou no Mi, Modelo: Mamute','Zoan Ancestral','Jack','Força e resistência colossais.'],
  ['Ryu Ryu no Mi, Modelo: Espinossauro','Zoan Ancestral','Page One','Cauda pesada e bote agressivo.'],
  ['Ryu Ryu no Mi, Modelo: Paquicefalossauro','Zoan Ancestral','Ulti','Cabeçadas devastadoras em alta velocidade.'],
  ['Ryu Ryu no Mi, Modelo: Braquiossauro','Zoan Ancestral','Queen','Massa gigantesca e constrição surpreendente.'],
  ['Ryu Ryu no Mi, Modelo: Pteranodonte','Zoan Ancestral','King','Voo supersônico e ataques flamejantes.'],
  ['Ryu Ryu no Mi, Modelo: Tricerátops','Zoan Ancestral','Sasaki','Investida blindada com hélice natural.'],
  ['Kumo Kumo no Mi, Modelo: Rosamygale Grauvogeli','Zoan Ancestral','Black Maria','Teias inflamáveis e veneno antigo.'],
  ['Neko Neko no Mi, Modelo: Tigre-Dentes-de-Sabre','Zoan Ancestral','Who’s-Who','Bote predatório ultraveloz.'],
  ['Tori Tori no Mi, Modelo: Fênix','Zoan Mítica','Marco','Chamas azuis de regeneração quase instantânea.'],
  ['Hito Hito no Mi, Modelo: Daibutsu','Zoan Mítica','Sengoku','Buda dourado gigante com ondas de choque.'],
  ['Inu Inu no Mi, Modelo: Kyubi no Kitsune','Zoan Mítica','Catarina Devon','Transformação perfeita em qualquer pessoa.'],
  ['Hebi Hebi no Mi, Modelo: Yamata no Orochi','Zoan Mítica','Kurozumi Orochi','Oito cabeças com múltiplas vidas.'],
  ['Uo Uo no Mi, Modelo: Seiryu','Zoan Mítica','Kaido','Dragão azul colossal com sopro de fogo e nuvens.'],
  ['Inu Inu no Mi, Modelo: Okuchi no Makami','Zoan Mítica','Yamato','Lobo guardião divino com controle de gelo.'],
  ['Hito Hito no Mi, Modelo: Onyudo','Zoan Mítica','Onimaru','Forma monge gigante combatente.'],
  ['Uma Uma no Mi, Modelo: Pégaso','Zoan Mítica','Stronger','Cavalo alado lendário de voo rápido.'],
  ['Batto Batto no Mi, Modelo: Vampiro','Zoan Mítica','Patrick Redfield','Drena vitalidade para recuperar juventude.'],
  ['Inu Inu no Mi, Modelo: Tanuki','Zoan Mítica','Pato','Dá vida a objetos escritos em folhas.']
];

function ensureCanonFruits140() {
  const existing = new Set((typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []).map(f => f.name.toLowerCase()));
  let added = 0;
  CANON_FRUITS_140.forEach(([name, type, user, d], i) => {
    const key = name.toLowerCase();
    const entry = {
      name,
      type,
      rarity: type.includes('Mítica') ? 'Mítica' : (type.includes('Ancestral') ? 'Ancestral' : (type === 'Logia' ? 'Lendária' : 'Rara')),
      tier: type.includes('Mítica') ? 'SS' : (type === 'Logia' ? 'S+' : (type.includes('Ancestral') ? 'S' : 'A')),
      origin: 'Canônica (One Piece)',
      user: user || 'Sem usuário',
      price: type.includes('Mítica') ? 3500000000 + i * 15000000 : (type === 'Logia' ? 1800000000 + i * 10000000 : 450000000 + i * 5000000),
      desc: `${d} (Cânone: ${user}). Extremamente rara no East Blue e quase incomprável no Mercado Negro.`
    };
    if (typeof FRUITS_CATALOG !== 'undefined' && !existing.has(key)) {
      FRUITS_CATALOG.push(entry);
      existing.add(key);
      added++;
    }
    if (state && Array.isArray(state.fruits) && !state.fruits.some(sf => sf.name.toLowerCase() === key)) {
      state.fruits.push(entry);
      added++;
    }
  });
  // Quem acabou de entrar ainda traz a etiqueta antiga ("S+"): passa pela escala única de ranks e preços.
  if (added) applyRankScaleToCatalogs([state.fruits]);
}


// ============================================================================
// SISTEMA DE JUTSUS — 3.050+ TÉCNICAS (NARUTO / SHIPPŪDEN / BORUTO + ORIGINAIS)
// Base canônica fundamentada na Narutopedia (Wiki oficial) + acervo original Shinobi.
// ============================================================================
const JUTSU_CATEGORIES = [
  'Ninjutsu', 'Taijutsu', 'Genjutsu', 'Dōjutsu', 'Fūinjutsu', 'Shinjutsu',
  'Senjutsu', 'Kinjutsu', 'Kekkei Genkai', 'Kekkei Tōta', 'Karma / Ferramenta Ninja', 'Kuchiyose'
];
const JUTSU_RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS'];
const JUTSU_NATURES = [
  'Katon', 'Suiton', 'Doton', 'Fūton', 'Raiton', 'Yin', 'Yang', 'Yin-Yang',
  'Madeira (Mokuton)', 'Gelo (Hyōton)', 'Lava (Yōton)', 'Vapor (Futton)',
  'Magnetismo (Jiton)', 'Explosão (Bakuton)', 'Tempestade (Ranton)', 'Poeira (Jinton)',
  'Cristal (Shōton)', 'Aço (Kōton)', 'Calor (Shakuton)', 'Chama (Enton)',
  'Tufão (Taifū)', 'Espaço-Tempo', 'Divino (Shinjutsu)', 'Sem Elemento'
];

const JUTSUS_CANON_CORE = [
  // SHINJUTSU (Boruto / Ōtsutsuki)
  { name: 'Onipotência (Omnipotence)', category: 'Shinjutsu', rank: 'SS', nature: 'Divino (Shinjutsu)', origin: 'Canônico (Boruto)', cost: 'Desejo subconsciente de porte divino; impossível replicar conscientemente sem linhagem Ōtsutsuki.', limit: 'Raro ao extremo; imunes como Ōtsutsuki puros e certas consciências não são reescritas.', desc: 'Shinjutsu supremo que reescreve a realidade e as memórias coletivas conforme o desejo do usuário.' },
  { name: 'Marcas de Garra (Claw Marks)', category: 'Shinjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Sangue contendo ferro misturado a chakra; criação limitada por reserva física.', limit: 'Se a marca for destruída ou bloqueada por selo dimensional, o salto é interrompido.', desc: 'Faixas negras que servem como portais instantâneos entre qualquer ponto marcado.' },
  { name: 'Senrigan', category: 'Shinjutsu', rank: 'SS', nature: 'Divino (Shinjutsu)', origin: 'Canônico (Boruto)', cost: 'Drenagem sensorial intensa; exige descanso após projeções globais longas.', limit: 'Não enxerga eventos além do nascimento do usuário nem dentro de dimensões completamente seladas.', desc: 'Dōjutsu-Shinjutsu de Eida capaz de observar qualquer evento presente ou passado no planeta.' },
  { name: 'Reflexo de Daemon', category: 'Shinjutsu', rank: 'SS', nature: 'Divino (Shinjutsu)', origin: 'Canônico (Boruto)', cost: 'Ativação exige contato físico direto com outra pessoa viva.', limit: 'Sem contato físico, o reflexo automático não dispara contra ataques diretos.', desc: 'Reflete instantaneamente qualquer ataque físico, jutsu ou intenção assassina de volta ao agressor.' },
  { name: 'Sukunahikona', category: 'Shinjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Alto gasto ocular do Kokugan a cada ciclo de encolhimento.', limit: 'Não encolhe outros seres vivos diretamente além do próprio usuário.', desc: 'Encolhe instantaneamente o usuário ou qualquer matéria não-viva ao alcance da visão.' },
  { name: 'Daikokuten', category: 'Shinjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Exige coordenação exata com o Kokugan e armazenamento prévio.', limit: 'Itens vivos não sobrevivem na dimensão atemporal; apenas matéria inanimada.', desc: 'Armazena objetos encolhidos numa dimensão onde o tempo não passa e os invoca em tamanho real.' },
  { name: 'Amenominaka', category: 'Shinjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Consumo colossal de chakra (apenas nível Ōtsutsuki).', limit: 'Poucas trocas seguidas esgotam até reservas titânicas.', desc: 'Teletransporta todos os presentes para dimensões de lava, gelo, ácido, areia ou gravidade.' },
  { name: 'Yomotsu Hirasaka', category: 'Shinjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Forte desgaste dimensional e sensorial.', limit: 'Portais breves podem ser interceptados por usuários de Hiraishin ou Amenotejikara.', desc: 'Rasga o tecido espacial abrindo fendas negras entre dimensões distantes.' },
  { name: 'Presciência das Dez Direções', category: 'Shinjutsu', rank: 'SS', nature: 'Divino (Shinjutsu)', origin: 'Canônico (Boruto)', cost: 'Sobrecarga mental por processar futuros divergentes.', limit: 'Futuros com variáveis quânticas de Shinjutsu podem desviar a previsão.', desc: 'Técnica divina que permite entrever ramificações possíveis do futuro imediato.' },
  { name: 'Voo Divino Ōtsutsuki', category: 'Shinjutsu', rank: 'S', nature: 'Divino (Shinjutsu)', origin: 'Canônico (Boruto)', cost: 'Fluxo contínuo de chakra celestial.', limit: 'Supressão grave de chakra interrompe a levitação instantaneamente.', desc: 'Levitação livre e silenciosa sem necessidade de asas ou selos de mão.' },

  // DŌJUTSU
  { name: 'Sharingan (1 Tomoe)', category: 'Dōjutsu', rank: 'C', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Dreno moderado de chakra contínuo em batalha.', limit: 'Cansaço ocular rápido em iniciantes sem controle refinado.', desc: 'Permite prever movimentos corporais simples e ler fluxos básicos de chakra.' },
  { name: 'Sharingan (2 Tomoes)', category: 'Dōjutsu', rank: 'B', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Gasto constante de chakra e foco visual.', limit: 'Não acompanha velocidades extremas sem condicionamento físico compatível.', desc: 'Copia selos de mão, Taijutsu e Ninjutsu elementares observados em combate.' },
  { name: 'Sharingan (3 Tomoes)', category: 'Dōjutsu', rank: 'A', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Pressão ocular elevada em lutas prolongadas.', limit: 'Não copia Kekkei Genkai nem técnicas exclusivas de linhagem.', desc: 'Leitura preditiva completa, hipnose ocular e cópia precisa de técnicas não-hereditárias.' },
  { name: 'Mangekyō Sharingan', category: 'Dōjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Causa sangramento ocular e cegueira progressiva com o uso.', limit: 'Sem transplante Eterno, a visão se degrada irreversivelmente.', desc: 'Despertar supremo do Sharingan que concede técnicas únicas em cada olho e o Susanoo.' },
  { name: 'Mangekyō Sharingan Eterno', category: 'Dōjutsu', rank: 'SS', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Chakra elevado para técnicas de grande escala.', limit: 'Exige fusão ocular rara entre parentes próximos compatíveis.', desc: 'Elimina a cegueira progressiva do Mangekyō e estabiliza o Susanoo Perfeito.' },
  { name: 'Rinnegan', category: 'Dōjutsu', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Consumo extremo de chakra; não-nativos mal suportam ambos os olhos.', limit: 'Algumas habilidades como Shinra Tensei têm tempo de recarga vulnerável.', desc: 'Acesso aos Seis Caminhos, domínio das cinco naturezas básicas e manipulação gravitacional.' },
  { name: 'Rinne Sharingan', category: 'Dōjutsu', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Reserva colossal de chakra equivalente a uma besta divina.', limit: 'Só se manifesta em condições ancestrais extremas.', desc: 'Olho ancestral que permite projetar o Tsukuyomi Infinito e atravessar dimensões.' },
  { name: 'Byakugan', category: 'Dōjutsu', rank: 'B', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Tensão ocular gradual em ativações extensas.', limit: 'Possui ponto cego atrás da primeira vértebra torácica.', desc: 'Visão de quase 360°, raio-X de chakra e leitura exata dos tenketsu.' },
  { name: 'Tenseigan', category: 'Dōjutsu', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Exige fusão rara de linhagem Hyūga e Ōtsutsuki.', limit: 'Instável em transplantes recentes; sujeito a surtos de drenagem.', desc: 'Concede manto de chakra verde-ciano, controle gravitacional e corte lunar.' },
  { name: 'Jōgan (Olho Puro)', category: 'Dōjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Ativação ainda instável e de altíssimo custo perceptual.', limit: 'Não pode ser ativado livremente sem gatilho dimensional ou treinamento avançado.', desc: 'Enxerga distorções dimensionais, fluxos corrompidos de chakra e o ponto mais fraco do sistema de chakra.' },
  { name: 'Ketsuryūgan', category: 'Dōjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Dreno mental ao controlar grandes volumes de ferro sanguíneo.', limit: 'Genjutsu pode ser quebrado por usuários de Sharingan experientes.', desc: 'Manipula sangue rico em ferro e projeta genjutsus de altíssima potência.' },
  { name: 'Kokugan', category: 'Dōjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Desgaste ocular severo em uso contínuo.', limit: 'Combate prolongado exige precisão absoluta no tempo de invocação.', desc: 'Dōjutsu de Isshiki/Kawaki que hospeda Sukunahikona e Daikokuten.' },
  { name: 'Dōjutsu de Ranmaru', category: 'Dōjutsu', rank: 'A', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Consome energia vital e força corporal do usuário.', limit: 'Pouco eficaz contra ataques em área que dispensam leitura visual.', desc: 'Penetra barreiras físicas, cria fantasmas de chakra e anula o Byakugan.' },
  { name: 'Amaterasu', category: 'Dōjutsu', rank: 'S', nature: 'Chama (Enton)', origin: 'Canônico (Shippūden)', cost: 'Sangramento ocular imediato e desgaste severo.', limit: 'Pode ser repelido por Shinra Tensei, absorvido ou selado com Fūinjutsu.', desc: 'Chamas negras inextinguíveis acesas exatamente no ponto focal do olhar.' },
  { name: 'Tsukuyomi', category: 'Dōjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Dano ocular e exaustão cerebral após execução.', limit: 'Exige contato visual direto; pode ser resistido por Sharingan compatível.', desc: 'Genjutsu extremo que comprime dias inteiros de tortura mental em um segundo real.' },
  { name: 'Susanoo Perfeito', category: 'Dōjutsu', rank: 'SS', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Chakra colossal e pressão muscular extrema.', limit: 'Custo insustentável sem Mangekyō Eterno ou reservas lendárias.', desc: 'Avatar humanoide gigante alado de chakra puro capaz de cortar montanhas.' },
  { name: 'Kamui (Intangibilidade)', category: 'Dōjutsu', rank: 'S', nature: 'Espaço-Tempo', origin: 'Canônico (Shippūden)', cost: 'Sobrecarga ocular quando usado repetidamente.', limit: 'Dura no máximo 5 minutos contínuos e não permite atacar enquanto intangível.', desc: 'Envia partes do próprio corpo para a dimensão Kamui, atravessando qualquer golpe.' },
  { name: 'Kotoamatsukami', category: 'Dōjutsu', rank: 'SS', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Tempo de recarga de anos sem células especiais.', limit: 'Uma única falha desperdiça um ciclo longo de uso.', desc: 'Reescreve a vontade do alvo sem que ele jamais perceba estar sob genjutsu.' },
  { name: 'Shinra Tensei', category: 'Dōjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Chakra proporcional à escala da repulsão.', limit: 'Intervalo mínimo de 5 segundos entre ativações (muito maior em escala de vila).', desc: 'Repulsão gravitacional absoluta que afasta pessoas, jutsus e edifícios.' },
  { name: 'Banshō Ten\'in', category: 'Dōjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Gasto moderado a alto de chakra do Caminho Deva.', limit: 'Alvos ancorados com peso extremo ou teleporte escapam da tração.', desc: 'Puxa qualquer alvo ou objeto em direção ao usuário por força gravitacional.' },
  { name: 'Chibaku Tensei', category: 'Dōjutsu', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Consumo maciço de chakra e concentração contínua.', limit: 'O núcleo negro pode ser destruído por ataques concentrados antes da esfera fechar.', desc: 'Cria um núcleo gravitacional que arranca rochas e sela o alvo em uma mini-lua.' },
  { name: 'Limbo: Hengoku', category: 'Dōjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Shippūden)', cost: 'Chakra divino do Rinnegan.', limit: 'Só pode ser visto por Rinnegan ou sentido por Senjutsu dos Seis Caminhos.', desc: 'Projeta clones invisíveis em um plano paralelo capazes de atacar o mundo físico.' },
  { name: 'Amenotejikara', category: 'Dōjutsu', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Shippūden)', cost: 'Gasto agudo de chakra por troca e recarga breve do olho.', limit: 'Alcance limitado; exige objeto ou pessoa como âncora espacial.', desc: 'Troca instantaneamente a posição do usuário com qualquer alvo ou objeto dentro do alcance.' },
  { name: 'Kagutsuchi (Controle das Chamas)', category: 'Dōjutsu', rank: 'S', nature: 'Chama (Enton)', origin: 'Canônico (Shippūden)', cost: 'Dreno ocular constante.', limit: 'Exige Amaterasu previamente aceso.', desc: 'Molda e extingue as chamas negras em lâminas, escudos e projéteis.' },

  // FŪINJUTSU
  { name: 'Shiki Fūjin', category: 'Fūinjutsu', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Custa irreversivelmente a própria alma do invocador.', limit: 'Sela apenas alvos que o invocador consegue imobilizar fisicamente.', desc: 'Invoca o Deus da Morte para arrancar e selar a alma do oponente.' },
  { name: 'Hakke no Fūin Shiki', category: 'Fūinjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Conhecimento avançado do clã Uzumaki e preparo ritual.', limit: 'Enfraquece com o tempo se o selo não for reforçado.', desc: 'Duplo selo de quatro símbolos que contém entidades colossais permitindo vazamento controlado de chakra.' },
  { name: 'Gogyō Fūin', category: 'Fūinjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Execução em contato direto com os dedos.', limit: 'Pode ser desfeito com Gogyō Kaiin preciso.', desc: 'Selo de cinco elementos que desestabiliza violentamente o controle de chakra do alvo.' },
  { name: 'Gogyō Kaiin', category: 'Fūinjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Precisão exata no fluxo dos cinco dedos.', limit: 'Falha se o selo alvo for de classe divina superior.', desc: 'Desfaz o Selo de Cinco Elementos e restaura o fluxo normal de chakra.' },
  { name: 'Keiyaku Fūin', category: 'Fūinjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Toque direto no corpo do invocador inimigo.', limit: 'Ineficaz contra criaturas sem contrato formal de invocação.', desc: 'Rompe instantaneamente o controle de um invocador sobre uma criatura ligada a ele.' },
  { name: 'Fūja Hōin', category: 'Fūinjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Exige inscrições rituais ao redor da marca alvo.', limit: 'Depende da força de vontade do selado para não quebrar.', desc: 'Suprime marcas amaldiçoadas e selos parasitas no corpo do aliado.' },
  { name: 'Shishō Fūin', category: 'Fūinjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Preparo ritual Uzumaki.', limit: 'Mais forte quando usado em par (Hakke).', desc: 'Sela grandes espíritos ou depósitos de chakra em um recipiente ou corpo.' },
  { name: 'Ura Shishō Fūin', category: 'Fūinjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Requer sacrificar a própria vida na ativação.', limit: 'Atraso curto permite que adversários muito rápidos recuem da esfera.', desc: 'Selo de emergência no peito que puxa tudo ao redor para dentro do corpo morto.' },
  { name: 'Kongō Fūsa (Correntes de Selamento)', category: 'Fūinjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Vigor físico intenso típico de linhagem Uzumaki.', limit: 'Podem ser contornadas se o usuário for imobilizado antes da manifestação.', desc: 'Correntes douradas de chakra que imobilizam Bestas com Cauda e erguem barreiras.' },
  { name: 'Rikudō — Chibaku Tensei', category: 'Fūinjutsu', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Exige os selos Yin e Yang tocando o alvo ao mesmo tempo.', limit: 'Impossível de executar sozinho.', desc: 'Selo planetário supremo capaz de aprisionar seres divinos em uma lua inteira.' },

  // NINJUTSU (Naruto / Shippūden / Boruto)
  { name: 'Rasengan', category: 'Ninjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Exige alto controle de forma sem selos de mão.', limit: 'Alcance corpo a corpo; pode ser desviado antes do impacto.', desc: 'Esfera de chakra giratório de alta rotação que tritura e arremessa o alvo.' },
  { name: 'Ōdama Rasengan', category: 'Ninjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Alto consumo de chakra para manter o volume.', limit: 'Mais lento de posicionar que o Rasengan padrão.', desc: 'Versão ampliada do Rasengan com poder de demolição de rochas.' },
  { name: 'Fūton: Rasenshuriken', category: 'Ninjutsu', rank: 'S', nature: 'Fūton', origin: 'Canônico (Shippūden)', cost: 'Gasto extremo de chakra; sem lançamento, fere o próprio braço.', limit: 'Atinge nível celular, sendo classificado como Kinjutsu se usado à queima-roupa.', desc: 'Rasengan infundido com vento que dispara incontáveis microlâminas celulares.' },
  { name: 'Rasengan Uzuhiko', category: 'Ninjutsu', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Boruto)', cost: 'Sintonização com a rotação planetária; vulnerável durante o carregamento.', limit: 'Exige pés firmes em contato com o solo para canalizar o planeta.', desc: 'Injeta a rotação contínua do planeta no corpo do inimigo, desorientando-o até que o usuário cesse.' },
  { name: 'Rasengan de Desaparecimento', category: 'Ninjutsu', rank: 'A', nature: 'Raiton', origin: 'Canônico (Boruto)', cost: 'Controle sútil de transformação da natureza de raio.', limit: 'Poder bruto menor que o Rasengan completo, mas compensado pela surpresa.', desc: 'Rasengan arremessável que desaparece no ar e acerta o alvo invisível.' },
  { name: 'Rasengan de Compressão', category: 'Ninjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Boruto)', cost: 'Risco extremo de fratura ou rompimento muscular no braço.', limit: 'Incapaz de ser mantido por vários segundos.', desc: 'Comprime todo o Rasengan em uma esfera densa capaz de perfurar armaduras pesadas.' },
  { name: 'Chidori', category: 'Ninjutsu', rank: 'A', nature: 'Raiton', origin: 'Canônico (Naruto)', cost: 'Dreno agudo de chakra e carga em linha reta.', limit: 'Efeito túnel exige Sharingan para reagir a contra-ataques.', desc: 'Concentra relâmpagos ruidosos na palma da mão para perfuração em alta velocidade.' },
  { name: 'Raikiri', category: 'Ninjutsu', rank: 'S', nature: 'Raiton', origin: 'Canônico (Naruto)', cost: 'Controle refinado de Raiton e velocidade explosiva.', limit: 'Poucas cargas diárias para shinobi comuns.', desc: 'Versão aprimorada do Chidori, densa o bastante para partir um raio ao meio.' },
  { name: 'Kirin', category: 'Ninjutsu', rank: 'S', nature: 'Raiton', origin: 'Canônico (Shippūden)', cost: 'Pouco chakra próprio, mas exige nuvens de tempestade carregadas.', limit: 'Demora preparo térmico do céu; pode ser bloqueado por defesas supremas.', desc: 'Guia um raio natural real na forma de um dragão que desce na velocidade da luz.' },
  { name: 'Raiton: Shiden (Relâmpago Roxo)', category: 'Ninjutsu', rank: 'A', nature: 'Raiton', origin: 'Canônico (Boruto)', cost: 'Alto controle de forma e natureza de raio.', limit: 'Não substitui o alcance de ataques estratégicos à distância longa.', desc: 'Relâmpago púrpura criado por Kakashi que dispensa Sharingan e corta até ondas de água.' },
  { name: 'Kage Bunshin no Jutsu', category: 'Ninjutsu', rank: 'B', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Divide o chakra igualmente entre usuário e clones.', limit: 'Poucos golpes desfazem o clone; fadiga acumulada retorna ao original.', desc: 'Cria clones físicos reais que compartilham memórias e treinos ao se desfazerem.' },
  { name: 'Tajū Kage Bunshin no Jutsu', category: 'Ninjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Risco fatal de exaustão de chakra para quase todos os shinobis.', limit: 'Proibido em pergaminhos oficiais por perigo ao usuário.', desc: 'Invoca dezenas ou centenas de clones sólidos simultaneamente.' },
  { name: 'Hiraishin no Jutsu', category: 'Ninjutsu', rank: 'S', nature: 'Espaço-Tempo', origin: 'Canônico (Shippūden)', cost: 'Reflexos sobre-humanos e preparo prévio de selos.', limit: 'Só teletransporta para pontos onde o selo já foi gravado.', desc: 'Teletransporte instantâneo até qualquer marca ou kunai marcada pelo usuário.' },
  { name: 'Katon: Gōkakyū no Jutsu', category: 'Ninjutsu', rank: 'C', nature: 'Katon', origin: 'Canônico (Naruto)', cost: 'Moderado gasto de chakra em molde de fogo.', limit: 'Dissipa-se contra Suiton equivalente ou barreiras de terra grossas.', desc: 'Exala uma gigantesca bola de fogo capaz de incendiar uma área ampla.' },
  { name: 'Katon: Gōka Mekkyaku', category: 'Ninjutsu', rank: 'B', nature: 'Katon', origin: 'Canônico (Shippūden)', cost: 'Grande volume de chakra Uchiha.', limit: 'Exige vários usuários de Suiton coordenados para conter.', desc: 'Transforma uma centelha de fogo em uma muralha de chamas de escala de batalhão.' },
  { name: 'Suiton: Suiryūdan no Jutsu', category: 'Ninjutsu', rank: 'B', nature: 'Suiton', origin: 'Canônico (Naruto)', cost: '44 selos clássicos (ou poucos selos para mestres).', limit: 'Muito mais caro sem fonte de água próxima.', desc: 'Ergue um dragão de água de alta pressão que varre tudo à frente.' },
  { name: 'Suiton: Suijinheki', category: 'Ninjutsu', rank: 'B', nature: 'Suiton', origin: 'Canônico (Naruto)', cost: 'Fluxo sustentado de chakra para manter a parede.', limit: 'Vulnerável a Raiton que conduz eletricidade pela água.', desc: 'Levanta uma muralha giratória de água capaz de barrar fogo e projéteis.' },
  { name: 'Doton: Doryūheki', category: 'Ninjutsu', rank: 'B', nature: 'Doton', origin: 'Canônico (Naruto)', cost: 'Gasto proporcional à espessura da parede.', limit: 'Perfura-se facilmente com Raiton concentrado.', desc: 'Ergue instantaneamente uma muralha reforçada de terra e pedra.' },
  { name: 'Fūton: Daitoppa', category: 'Ninjutsu', rank: 'C', nature: 'Fūton', origin: 'Canônico (Naruto)', cost: 'Baixo a médio gasto de chakra.', limit: 'Alimentos/vento ampliam Katon se errar o ângulo.', desc: 'Rajada de vento cortante que derruba galhos, inimigos e desvios.' },
  { name: 'Raiton: Gian', category: 'Ninjutsu', rank: 'B', nature: 'Raiton', origin: 'Canônico (Shippūden)', cost: 'Descarga elétrica intensa em forma de lança.', limit: 'Pode ser desviado por isolantes de terra/Fūton.', desc: 'Dispara raios concentrados em linha reta com altíssima penetração.' },

  // TAIJUTSU
  { name: 'Hachimon Tonkō — 8º Portão (Portão da Morte)', category: 'Taijutsu', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Destrói o próprio coração e consome toda a vida do usuário.', limit: 'Resultado fatal inevitável salvo intervenção divina imediata.', desc: 'Liberação total dos limitadores corporais, superando em dezenas de vezes o poder de um Kage.' },
  { name: 'Yagai (Gai Noturno)', category: 'Taijutsu', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Fratura ossos e queima o corpo até as cinzas.', limit: 'Ataque único final após abrir o Oitavo Portão.', desc: 'Chute voador envolvido em aura vermelha de dragão tão densa que distorce o próprio espaço.' },
  { name: 'Hirudora (Tigre Diurno)', category: 'Taijutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Exige o 7º Portão aberto; extrema dor muscular após uso.', limit: 'É pressão de ar pura — não pode ser absorvido como Ninjutsu.', desc: 'Soco único que comprime o ar em uma explosão massiva em forma de tigre.' },
  { name: 'Asakujaku (Pavão Matinal)', category: 'Taijutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: '6º Portão ativo; queimação intensa nas mãos.', limit: 'Exige proximidade média para atingir múltiplos alvos.', desc: 'Rajada frenética de socos em velocidade tão alta que incendeia o ar por atrito.' },
  { name: 'Hakke Rokujūyon Shō (64 Palmas)', category: 'Taijutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Precisão absoluta combinada ao Byakugan.', limit: 'Armaduras físicas muito espessas reduzem o alcance dos tenketsu.', desc: 'Sequência geométrica de 64 golpes que bloqueia os pontos de chakra do adversário.' },
  { name: 'Hakkeshō Kaiten (Rotação Celestial)', category: 'Taijutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Emissão contínua de chakra por todos os poros.', limit: 'Deixa o ponto cego vulnerável se executado com atraso.', desc: 'Gira o corpo expelindo chakra em 360° para repelir golpes físicos e projéteis.' },
  { name: 'Omote Renge (Lótus Frontal)', category: 'Taijutsu', rank: 'B', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Exige ao menos o 1º Portão; causa fadiga imediata.', limit: 'Se o alvo for clone, o usuário cai vulnerável.', desc: 'Gira o inimigo no ar em alta velocidade e o esmaga contra o solo.' },
  { name: 'Jūho Sōshiken (Punhos Gêmeos de Leão)', category: 'Taijutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Controle milimétrico de chakra Hyūga.', limit: 'Qualquer erro no fluxo desfaz a forma do leão.', desc: 'Reveste os punhos com cabeças de leão de chakra que drenam a energia do alvo no impacto.' },
  { name: 'Konoha Senpū (Furacão da Folha)', category: 'Taijutsu', rank: 'D', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Esforço físico simples.', limit: 'Previsível contra usuários experientes de Dōjutsu.', desc: 'Chute giratório alto e baixo em sequência rápida.' },

  // GENJUTSU
  { name: 'Mugen Tsukuyomi', category: 'Genjutsu', rank: 'SS', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Rinne Sharingan refletido na lua.', limit: 'Bloqueado apenas por Susanoo de Rinnegan ou seres reanimados.', desc: 'Prende toda a população do planeta em um sonho eterno onde cada desejo se realiza.' },
  { name: 'Magen: Gama Rinshō', category: 'Genjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Exige harmonização vocal de dois sábios sapos.', limit: 'Demora alguns segundos para o canto atingir o alvo.', desc: 'Genjutsu auditivo que aprisiona até mesmo usuários de Rinnegan em uma esfera de água.' },
  { name: 'Magen: Kyōten Chiten', category: 'Genjutsu', rank: 'A', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Exige Sharingan ativo no momento da captura.', limit: 'Ineficaz contra genjutsus divinos superiores ao Sharingan do usuário.', desc: 'Inverte e devolve imediatamente o genjutsu do oponente contra ele mesmo.' },
  { name: 'Magen: Narakumi no Jutsu', category: 'Genjutsu', rank: 'D', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Baixo gasto de chakra.', limit: 'Fácil de quebrar com dor leve ou Kai.', desc: 'Faz o alvo enxergar o pior medo escondido em sua mente.' },
  { name: 'Magen: Jubaku Satsu', category: 'Genjutsu', rank: 'B', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Controle visual sutil.', limit: 'Desfaz-se com choque de dor ou liberação de aliado.', desc: 'Cria uma árvore ilusória que prende e sufoca os membros do alvo.' },
  { name: 'Nehan Shōja no Jutsu', category: 'Genjutsu', rank: 'A', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Gasto moderado em área ampla.', limit: 'Anulado facilmente por quem executa Kai a tempo.', desc: 'Faz penas brancas caírem do céu induzindo centenas de pessoas a um sono profundo.' },
  { name: 'Kokuangyō no Jutsu', category: 'Genjutsu', rank: 'A', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Alto gasto de Yin.', limit: 'O inimigo pode usar sensores, som ou olfato para lutar às cegas.', desc: 'Mergulha a visão do adversário em escuridão absoluta.' },

  // SENJUTSU
  { name: 'Modo Sábio dos Sapos', category: 'Senjutsu', rank: 'S', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Equilíbrio exato de energia natural; excesso petrifica em sapo.', limit: 'Dura poucos minutos sem clones de apoio ou parceiros nos ombros.', desc: 'Amplifica força, resistência, velocidade e percepção sensorial em escala massiva.' },
  { name: 'Modo Sábio das Cobras', category: 'Senjutsu', rank: 'S', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Adaptação física severa na Caverna Ryūchi.', limit: 'Excesso corrompe a mente ou transforma o corpo permanentemente.', desc: 'Concede regeneração, visão térmica e capacidade de animar matéria inorgânica.' },
  { name: 'Modo Sábio de Hashirama', category: 'Senjutsu', rank: 'SS', nature: 'Madeira (Mokuton)', origin: 'Canônico (Shippūden)', cost: 'Controle imediato da energia natural em pleno combate.', limit: 'Raridade absoluta na história shinobi.', desc: 'Eleva o Mokuton ao ápice divino e permite criar o colosso Shinsūsenju.' },
  { name: 'Senpō: Mokuton — Shinsūsenju', category: 'Senjutsu', rank: 'SS', nature: 'Madeira (Mokuton)', origin: 'Canônico (Shippūden)', cost: 'Chakra e energia natural descomunais.', limit: 'Exige terreno amplo e preparo de selos.', desc: 'Estátua colossal de madeira com mil braços que esmaga até Susanoo com Kurama.' },
  { name: 'Senpō: Kawazu Kumite', category: 'Senjutsu', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Exige Modo Sábio ativo.', limit: 'Desfeito se a energia natural se esgotar.', desc: 'Golpes que projetam energia natural invisível, acertando o inimigo mesmo se ele desviar do punho.' },
  { name: 'Senpō: Muki Tensei', category: 'Senjutsu', rank: 'S', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Alto gasto de energia natural local.', limit: 'Limitado ao ambiente sólido/orgânico ao redor.', desc: 'Concede vida a pedras, solo e teto, transformando o campo de batalha em armadilha viva.' },
  { name: 'Senpō: Ranton Kōga', category: 'Senjutsu', rank: 'SS', nature: 'Tempestade (Ranton)', origin: 'Canônico (Shippūden)', cost: 'Chakra dos Seis Caminhos.', limit: 'Dura um instante mas pode ser desviado por predição divina.', desc: 'Feixe fino de energia e água cortante na velocidade da luz.' },

  // KINJUTSU
  { name: 'Kuchiyose: Edo Tensei', category: 'Kinjutsu', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Exige DNA do falecido e um corpo vivo como sacrifício.', limit: 'Reanimados podem escapar do controle se quebrarem o selo ou conhecerem os selos de liberação.', desc: 'Invoca almas do mundo puro em corpos imortais com chakra regenerativo.' },
  { name: 'Byakugō no In (Selo da Força de Cem)', category: 'Kinjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Shippūden)', cost: 'Anos acumulando chakra continuamente na testa.', limit: 'Regeneração acelerada encurta a expectativa de vida celular.', desc: 'Libera reservas gigantescas e ativa cura automática instantânea.' },
  { name: 'Kishō Tensei', category: 'Kinjutsu', rank: 'SS', nature: 'Yang', origin: 'Canônico (Shippūden)', cost: 'Consome toda a vida do usuário para ressuscitar o alvo.', limit: 'Fatal para quem executa em casos de morte recente.', desc: 'Transfere a própria energia vital para devolver a vida a outro ser.' },
  { name: 'Fushi Tensei', category: 'Kinjutsu', rank: 'S', nature: 'Yin', origin: 'Canônico (Naruto)', cost: 'Intervalo obrigatório de três anos entre trocas de corpo.', limit: 'Vulnerável a genjutsus oculares durante o ritual mental.', desc: 'Transfere a alma do usuário para um novo corpo hospedeiro jovem.' },
  { name: 'Jashin: Shiji Hyōketsu', category: 'Kinjutsu', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Shippūden)', cost: 'Exige ingerir sangue do alvo e permanecer dentro do círculo ritual.', limit: 'Se o usuário sair do círculo, a maldição é interrompida.', desc: 'Espelha toda ferida sofrida pelo usuário diretamente no corpo amaldiçoado do inimigo.' },

  // KEKKEI GENKAI & KEKKEI TŌTA
  { name: 'Mokuton: Jukai Kōtan', category: 'Kekkei Genkai', rank: 'S', nature: 'Madeira (Mokuton)', origin: 'Canônico (Naruto)', cost: 'Chakra elevado de linhagem Senju.', limit: 'Exposto a fogo extremo em escala massiva se não reforçado.', desc: 'Faz brotar uma floresta densa e mortal em segundos sobre qualquer terreno.' },
  { name: 'Mokuton: Kajukai Kōrin', category: 'Kekkei Genkai', rank: 'S', nature: 'Madeira (Mokuton)', origin: 'Canônico (Shippūden)', cost: 'Consumo maciço de chakra.', limit: 'Fogo intenso pode abrir clareiras no pólen.', desc: 'Floresta florida que expele pólen narcótico capaz de derrubar exércitos.' },
  { name: 'Hyōton: Makyō Hyōshō', category: 'Kekkei Genkai', rank: 'A', nature: 'Gelo (Hyōton)', origin: 'Canônico (Naruto)', cost: 'Dreno contínuo de chakra e vigor.', limit: 'Vulnerável a chakra extremo de besta ou ataques de alto impacto.', desc: 'Ergue uma cúpula de espelhos de gelo pelos quais o usuário viaja em alta velocidade.' },
  { name: 'Yōton: Yōkai no Jutsu', category: 'Kekkei Genkai', rank: 'A', nature: 'Lava (Yōton)', origin: 'Canônico (Shippūden)', cost: 'Alto gasto de fogo e terra fundidos.', limit: 'Resfriamento rápido por Suiton massivo.', desc: 'Expele lava ácida capaz de derreter até mesmo ossos e armaduras.' },
  { name: 'Futton: Kōmu no Jutsu', category: 'Kekkei Genkai', rank: 'A', nature: 'Vapor (Futton)', origin: 'Canônico (Shippūden)', cost: 'Controle cuidadoso de acidez para não ferir aliados.', limit: 'Vento forte dispersa a névoa em campo aberto.', desc: 'Libera névoa ácida que corrói metais e até a caixa torácica do Susanoo.' },
  { name: 'Jiton: Satetsu (Areia de Ferro)', category: 'Kekkei Genkai', rank: 'S', nature: 'Magnetismo (Jiton)', origin: 'Canônico (Shippūden)', cost: 'Exige manipulação magnética constante.', limit: 'Fogo extremo/desmagnetização reduzem temporariamente a mobilidade.', desc: 'Manipula nuvens de areia de ferro em lanças, muros e blocos esmagadores.' },
  { name: 'Jinton: Genkai Hakuri', category: 'Kekkei Tōta', rank: 'SS', nature: 'Poeira (Jinton)', origin: 'Canônico (Shippūden)', cost: 'Combinação simultânea de Terra, Vento e Fogo.', limit: 'Alto gasto de chakra; absorvível por Rinnegan/Karma.', desc: 'Forma geométrica translúcida que desintegra qualquer matéria em nível molecular.' },
  { name: 'Bakuton: C0 (Explosão Final)', category: 'Kekkei Genkai', rank: 'SS', nature: 'Explosão (Bakuton)', origin: 'Canônico (Shippūden)', cost: 'Sacrifício absoluto da própria vida.', limit: 'Pode ser neutralizado por Raiton ou fuga dimensional.', desc: 'Detonação suicida que vaporiza um raio de quilômetros.' },
  { name: 'Shōton: Suishō Meikyū', category: 'Kekkei Genkai', rank: 'S', nature: 'Cristal (Shōton)', origin: 'Canônico (Shippūden)', cost: 'Chakra elevado em moldagem geométrica.', limit: 'Forte ressonância sônica ou força extrema trinca o cristal.', desc: 'Cria um labirinto de cristais espelhados que confunde percepção e chakra.' },

  // KARMA / FERRAMENTA NINJA (Boruto)
  { name: 'Karma (Fase 1 — Marca Ativa)', category: 'Karma / Ferramenta Ninja', rank: 'S', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Acelera a extração genética do Ōtsutsuki hospedeiro.', limit: 'Risco contínuo de tomada de consciência.', desc: 'Eleva drasticamente força física, velocidade e resistência do portador.' },
  { name: 'Karma: Absorção de Ninjutsu', category: 'Karma / Ferramenta Ninja', rank: 'SS', nature: 'Sem Elemento', origin: 'Canônico (Boruto)', cost: 'Concentração com a palma exposta.', limit: 'Não absorve matéria real (água real, pedras arremessadas, chamas naturais).', desc: 'Absorve qualquer jutsu feito de chakra e recarrega o vigor do portador.' },
  { name: 'Karma: Fenda Espaço-Temporal', category: 'Karma / Ferramenta Ninja', rank: 'SS', nature: 'Espaço-Tempo', origin: 'Canônico (Boruto)', cost: 'Alto desgaste físico do selo.', limit: 'Pode exigir dois Karmas em ressonância para destinos complexos.', desc: 'Abre portais entre planetas ou dimensões ocultas.' },
  { name: 'Kote (Lançador de Pergaminhos)', category: 'Karma / Ferramenta Ninja', rank: 'B', nature: 'Sem Elemento', origin: 'Canônico (Boruto)', cost: 'Depende de cartuchos pré-selados.', limit: 'Sem recarga física ou se molhado/danificado, trava.', desc: 'Ferramenta científica ninja de pulso que dispara jutsus selados sem gastar chakra do usuário.' },
  { name: 'Sabre de Chakra (Protótipo Scientific)', category: 'Karma / Ferramenta Ninja', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Boruto)', cost: 'Drena rapidamente o chakra do empunhador.', limit: 'Inútil em mãos sem reserva de chakra estável.', desc: 'Lâmina energética experimental capaz de cortar armaduras reforçadas.' },

  // KUCHIYOSE
  { name: 'Kuchiyose: Gamabunta', category: 'Kuchiyose', rank: 'S', nature: 'Suiton', origin: 'Canônico (Naruto)', cost: 'Grande reserva de chakra para invocar o chefe dos sapos.', limit: 'Exige respeito pessoal do invocador para cooperar.', desc: 'Invoca o colossal sapo guerreiro empunhando uma lâmina gigante.' },
  { name: 'Kuchiyose: Katsuyu', category: 'Kuchiyose', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Depende do selo de controle Yin/Byakugō.', limit: 'Seu poder de cura acompanha diretamente o chakra compartilhado.', desc: 'Invoca a grande lesma curandeira capaz de se dividir para proteger um exército.' },
  { name: 'Kuchiyose: Manda', category: 'Kuchiyose', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Cobra sacrifícios humanos ou coerção constante.', limit: 'Pode atacar o próprio invocador se demonstrar fraqueza.', desc: 'Invoca a serpente colossal mais veloz da Caverna Ryūchi.' },
  { name: 'Kuchiyose: Enma', category: 'Kuchiyose', rank: 'S', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Alto chakra e aliança de confiança com Konoha.', limit: 'Só atende invocadores honrados.', desc: 'Rei Macaco que se transforma no Bastão Adamantino indestrutível.' },
  { name: 'Kuchiyose: Rashōmon', category: 'Kuchiyose', rank: 'A', nature: 'Sem Elemento', origin: 'Canônico (Naruto)', cost: 'Pacto de sangue e alto chakra defensivo.', limit: 'Portão único é vencido por ataques de nível Bijū.', desc: 'Ergue um portão demoníaco de ferro capaz de aparar ataques massivos.' },
  { name: 'Kuchiyose: Gedō Mazō', category: 'Kuchiyose', rank: 'SS', nature: 'Yin-Yang', origin: 'Canônico (Shippūden)', cost: 'Exige Rinnegan e força vital imensa.', limit: 'Consome energia de invocadores não preparados.', desc: 'Casca vazia do Dez-Caudas usada para selar e armazenar Bestas com Cauda.' }
];

const JUTSU_PREFIXES = {
  'Ninjutsu': ['Esfera', 'Lança', 'Lâmina', 'Muralha', 'Onda', 'Tempestade', 'Redemoinho', 'Corrente', 'Dragão', 'Tigre', 'Falcão', 'Serpente', 'Sopro', 'Chicote', 'Estrela', 'Anel', 'Seta', 'Bala', 'Selo', 'Maré', 'Pilar', 'Agulha', 'Cascata', 'Nuvem', 'Espiral', 'Sombra', 'Chama', 'Vórtice', 'Arco', 'Escudo'],
  'Taijutsu': ['Golpe', 'Chute', 'Punho', 'Palma', 'Dança', 'Corte', 'Investida', 'Furacão', 'Salto', 'Rasteira', 'Impulso', 'Garra', 'Presa', 'Cotovelada', 'Queda', 'Turbilhão', 'Impacto', 'Sequência', 'Postura', 'Finta', 'Lótus', 'Martelo', 'Passo', 'Arco'],
  'Genjutsu': ['Miragem', 'Sussurro', 'Prisão', 'Eco', 'Nevoeiro', 'Espectro', 'Labirinto', 'Canção', 'Reflexo', 'Eclipse', 'Pesadelo', 'Vazio', 'Véu', 'Chuva', 'Sino', 'Vulto', 'Fio', 'Espelho', 'Sombra', 'Olhar'],
  'Dōjutsu': ['Pulso', 'Visão', 'Olhar', 'Chama Ocular', 'Foco', 'Distorção', 'Marca Visual', 'Projeção', 'Anel Ocular', 'Elo', 'Corte Astral', 'Eco Ocular', 'Prisma', 'Vórtice Visual', 'Trava', 'Sentinela'],
  'Fūinjutsu': ['Selo', 'Corrente', 'Runa', 'Círculo', 'Lacre', 'Trava', 'Pergaminho', 'Prisão', 'Marca', 'Talisman', 'Barreira', 'Âncora', 'Fecho', 'Rito', 'Nó', 'Grade', 'Estela', 'Cadeado'],
  'Shinjutsu': ['Decreto', 'Édito', 'Fenda', 'Vontade', 'Lei', 'Eco Divino', 'Sopro Astral', 'Trono', 'Olho Celeste', 'Véu Dimensional', 'Marca Divina', 'Espiral Eterna', 'Cicatriz', 'Pacto Cósmico'],
  'Senjutsu': ['Arte Sábia', 'Sopro Natural', 'Palma da Mata', 'Eco da Rocha', 'Pulso Selvagem', 'Presa do Sábio', 'Vórtice da Terra', 'Fúria da Serra', 'Rugido Antigo', 'Aura da Nascente', 'Dança dos Ventos', 'Coroa Natural'],
  'Kinjutsu': ['Rito Proibido', 'Pacto Sombrio', 'Sacrifício', 'Maldição', 'Reanimação', 'Corrupção', 'Colapso', 'Tormenta Proibida', 'Sombra Morta', 'Selo de Sangue', 'Eco Proibido', 'Quebra de Limite'],
  'Kekkei Genkai': ['Arte de Linhagem', 'Torrente', 'Lâmina', 'Prisão', 'Armadura', 'Explosão', 'Manto', 'Espinho', 'Sopro', 'Vórtice', 'Núcleo', 'Pilar'],
  'Kekkei Tōta': ['Triângulo', 'Cubo', 'Esfera', 'Prisma', 'Feixe', 'Cone', 'Anel', 'Matriz', 'Torre', 'Câmara'],
  'Karma / Ferramenta Ninja': ['Cartucho', 'Disparo', 'Módulo', 'Manopla', 'Lâmina', 'Pulso', 'Escudo', 'Drone', 'Sonda', 'Vetor', 'Lente', 'Bobina'],
  'Kuchiyose': ['Pacto', 'Invocação', 'Chamado', 'Portal', 'Selo de Sangue', 'Guardião', 'Fera', 'Sentinela', 'Avatar', 'Bando']
};

const JUTSU_SUFFIXES = [
  'de Cinzas', 'da Tempestade', 'do Abismo', 'da Lua Negra', 'do Sol Poente', 'de Ferro', 'da Maré Alta',
  'de Espinhos', 'do Trovão', 'de Obsidiana', 'da Neblina', 'do Redemoinho', 'de Prata', 'de Bronze',
  'da Alvorada', 'do Crepúsculo', 'de Cristal', 'do Vazio', 'de Jade', 'da Serpente', 'do Dragão',
  'do Falcão', 'do Tigre', 'da Raposa', 'do Lobo', 'da Fênix', 'do Corvo', 'do Leão', 'de Aço',
  'do Norte', 'do Sul', 'do Leste', 'do Oeste', 'das Profundezas', 'do Céu Aberto', 'de Pólvora',
  'de Lava', 'de Geada', 'de Areia', 'de Fumaça', 'do Relâmpago', 'da Cachoeira', 'do Vendaval',
  'de Chumbo', 'do Eclipse', 'de Sangue', 'de Âmbar', 'do Horizonte', 'da Cicatriz', 'do Juramento'
];

const JUTSU_ORIGINS_POOL = ['Canônico (Naruto)', 'Canônico (Shippūden)', 'Canônico (Boruto)', 'Original (Ilhas Shinobi)'];

const JUTSU_COST_BY_RANK = {
  'E': 'Mínimo (fôlego e foco básico).',
  'D': 'Baixo (pequeno desgaste de chakra).',
  'C': 'Moderado (consome reserva padrão de combate).',
  'B': 'Alto (exige controle rigoroso e recuperação breve).',
  'A': 'Elevado (limita repetições seguidas no mesmo dia).',
  'S': 'Severo (risco real de exaustão física ou dano colateral).',
  'SS': 'Extremo / Catastrófico (uso restrito a arcos lendários).'
};

const JUTSU_LIMIT_BY_CAT = {
  'Ninjutsu': 'Sujeito a vantagem elemental oposta e barreiras de selamento.',
  'Taijutsu': 'Exige alcance curto ou pressão física; vulnerável a imobilizações.',
  'Genjutsu': 'Pode ser quebrado com Kai, dor súbita ou chakra de aliado.',
  'Dōjutsu': 'Exige linhagem compatível; dreno ocular progressivo em uso longo.',
  'Fūinjutsu': 'Depende de preparo, inscrição ou toque direto preciso.',
  'Shinjutsu': 'Raridade absoluta; exige linhagem Ōtsutsuki ou marca divina.',
  'Senjutsu': 'Exige equilíbrio de energia natural; excesso desestabiliza o corpo.',
  'Kinjutsu': 'Proibido por alto risco de morte, sequela permanente ou custo de vida.',
  'Kekkei Genkai': 'Restrito a portadores de linhagem genética dupla compatível.',
  'Kekkei Tōta': 'Exige domínio simultâneo de três naturezas básicas.',
  'Karma / Ferramenta Ninja': 'Depende de carga, cartuchos ou estabilidade do selo.',
  'Kuchiyose': 'Requer pacto ativo, sangue e compatibilidade com a criatura.'
};

function buildJutsusCatalog3000() {
  const catalog = [];
  const used = new Set();

  const pushUnique = (entry) => {
    const key = entry.name.toLowerCase();
    if (used.has(key)) return false;
    used.add(key);
    catalog.push({
      id: `JT-${String(catalog.length + 1).padStart(4, '0')}`,
      ...entry
    });
    return true;
  };

  // 1) Inserir núcleo canônico autêntico
  JUTSUS_CANON_CORE.forEach(j => pushUnique(j));

  // 2) Expandir até 3.060 técnicas únicas distribuídas em todas as 12 categorias
  const TARGET = 3060;
  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // Garantir cota mínima robusta em cada categoria especial (incluindo Shinjutsu, Dōjutsu, Fūinjutsu)
  const quotas = [
    ['Ninjutsu', 820], ['Taijutsu', 380], ['Genjutsu', 280], ['Dōjutsu', 260],
    ['Fūinjutsu', 300], ['Shinjutsu', 120], ['Senjutsu', 210], ['Kinjutsu', 180],
    ['Kekkei Genkai', 240], ['Kekkei Tōta', 75], ['Karma / Ferramenta Ninja', 110], ['Kuchiyose', 110]
  ];

  const catCounts = {};
  catalog.forEach(j => { catCounts[j.category] = (catCounts[j.category] || 0) + 1; });

  for (const [cat, targetCat] of quotas) {
    const prefixes = JUTSU_PREFIXES[cat] || ['Arte'];
    let guard = 0;
    while ((catCounts[cat] || 0) < targetCat && guard < targetCat * 20) {
      guard++;
      const pre = prefixes[Math.floor(rnd() * prefixes.length)];
      const suf = JUTSU_SUFFIXES[Math.floor(rnd() * JUTSU_SUFFIXES.length)];
      const nat = (cat === 'Shinjutsu') ? 'Divino (Shinjutsu)'
        : (cat === 'Dōjutsu') ? (rnd() < 0.35 ? 'Espaço-Tempo' : 'Yin')
        : (cat === 'Taijutsu') ? 'Sem Elemento'
        : (cat === 'Genjutsu') ? 'Yin'
        : JUTSU_NATURES[Math.floor(rnd() * JUTSU_NATURES.length)];
      const styleTag = (nat === 'Sem Elemento' || nat === 'Yin' || nat === 'Yang' || nat === 'Yin-Yang' || nat === 'Divino (Shinjutsu)' || nat === 'Espaço-Tempo')
        ? ''
        : ` (${nat.split(' ')[0]})`;
      const variant = guard > prefixes.length * 4 ? ` — Forma ${Math.floor(rnd() * 9) + 2}` : '';
      const name = `${cat === 'Ninjutsu' && nat !== 'Sem Elemento' ? nat.split(' ')[0] + ': ' : ''}${pre} ${suf}${styleTag}${variant}`.trim();
      const rank = cat === 'Shinjutsu'
        ? (rnd() < 0.65 ? 'SS' : 'S')
        : cat === 'Kekkei Tōta'
        ? (rnd() < 0.55 ? 'SS' : 'S')
        : JUTSU_RANKS[Math.min(JUTSU_RANKS.length - 1, Math.floor(Math.pow(rnd(), 0.85) * JUTSU_RANKS.length))];
      const origin = (cat === 'Shinjutsu' || cat === 'Karma / Ferramenta Ninja')
        ? (rnd() < 0.35 ? 'Canônico (Boruto)' : 'Original (Ilhas Shinobi)')
        : (rnd() < 0.25 ? JUTSU_ORIGINS_POOL[Math.floor(rnd() * 3)] : 'Original (Ilhas Shinobi)');
      const ok = pushUnique({
        name,
        category: cat,
        rank,
        nature: nat,
        origin,
        cost: JUTSU_COST_BY_RANK[rank],
        limit: JUTSU_LIMIT_BY_CAT[cat],
        desc: `Técnica de ${cat} (${nat}) classificada como Rank ${rank}, catalogada no arquivo das Ilhas Shinobi para uso com custo e contrapeso rígidos.`
      });
      if (ok) catCounts[cat] = (catCounts[cat] || 0) + 1;
    }
  }

  // Fallback para garantir TARGET exato se alguma colisão residual ocorrer
  let extra = 1;
  while (catalog.length < TARGET) {
    const nat = JUTSU_NATURES[extra % JUTSU_NATURES.length];
    const cat = JUTSU_CATEGORIES[extra % JUTSU_CATEGORIES.length];
    const rank = JUTSU_RANKS[(extra * 3) % JUTSU_RANKS.length];
    pushUnique({
      name: `Estilo Shinobi #${extra}: ${nat.split(' ')[0]} ${JUTSU_SUFFIXES[extra % JUTSU_SUFFIXES.length]}`,
      category: cat,
      rank,
      nature: nat,
      origin: 'Original (Ilhas Shinobi)',
      cost: JUTSU_COST_BY_RANK[rank],
      limit: JUTSU_LIMIT_BY_CAT[cat],
      desc: `Técnica original catalogada no acervo Shinobi para manter o catálogo acima de 3.000 jutsus.`
    });
    extra++;
  }

  return catalog;
}

const JUTSUS_CATALOG_3000 = buildJutsusCatalog3000();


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


// ============================================================================
// BANDO, PREÇOS E BOATOS: contas usadas pelas telas e pelos motores
// ============================================================================





// 16-20: Economia & Comércio
function pro50SeaInflationIndex(sea) {
  const s = String(sea || state.meta.sea || 'East Blue').toLowerCase();
  if (s.includes('novo mundo')) return 2.8;
  if (s.includes('grand line')) return 1.8;
  if (s.includes('north') || s.includes('south') || s.includes('west')) return 1.15;
  return 1.0;
}

function pro50DistortRumor(text, hop) {
  const h = Math.max(1, Number(hop || 1));
  if (h === 1) return text;
  if (h === 2) return `Dizem no cais que ${String(text || '').toLowerCase()}`;
  return `Boato exagerado nas tavernas: "${String(text || '').slice(0, 72)}..."`;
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
      const tabs = document.querySelectorAll('.tab-btn');
      const idx = parseInt(e.key, 10) - 1;
      if (tabs[idx] && tabs[idx].click) tabs[idx].click();
    }
  });
}





const JUJUTSU_CATEGORIES = [
  'Técnica Inata',
  'Expansão de Domínio',
  'Domínio Simples / Anti-Domínio',
  'Energia Amaldiçoada / Voto',
  'Restrição Celestial'
];
const JUJUTSU_GRADES = ['Grau 4', 'Grau 3', 'Grau 2', 'Grau 1', 'Grau Especial'];

const JUJUTSU_CATALOG_RAW = [
  // TÉCNICAS INATAS (Canônicas)
  { name: 'Ilimitado — Infinito (Mukagen)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Sem os Seis Olhos, drena toda a energia em segundos.', limit: 'Bypassado por Expansão de Domínio, Amplificação de Domínio ou Lança Invertida do Céu.', desc: 'Divide continuamente o espaço entre o usuário e qualquer ameaça, tornando ataques físicos incapazes de alcançá-lo.' },
  { name: 'Lapso da Técnica: Azul (Ao)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Alto fluxo de energia negativa amplificado.', limit: 'Se mal posicionado, puxa aliados e destroços na mesma direção.', desc: 'Cria uma singularidade de atração espacial que suga matéria e inimigos para o ponto focal.' },
  { name: 'Reversão da Técnica: Vermelho (Aka)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Requer Técnica Amaldiçoada Reversa (dobro do custo energético).', limit: 'Energia positiva mal controlada colapsa antes do disparo.', desc: 'Gera força de repulsão explosiva capaz de arremessar e esmagar maldições de Grau Especial.' },
  { name: 'Técnica do Vazio: Roxo (Murasaki)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Fusão simultânea de Azul e Vermelho; exige precisão absoluta.', limit: 'Tempo de carga perceptível a adversários de nível máximo.', desc: 'Massa imaginária que apaga toda matéria sólida no trajeto do disparo.' },
  { name: 'Dez Sombras (Tokusa no Kage Bōjutsu)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige domar cada shikigami em ritual solo antes de invocá-lo.', limit: 'Shikigami destruído em combate não renasce (suas habilidades se fundem às sombras restantes).', desc: 'Invoca até dez shikigamis moldados a partir das sombras e permite transitar dentro delas.' },
  { name: 'General Divino Mahoraga', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Ritual mortal — ataca o próprio invocador até ser derrotado.', limit: 'Precisa ser destruído por ataque novo antes que a roda gire e complete a adaptação.', desc: 'Shikigami supremo das Dez Sombras capaz de se adaptar a qualquer fenômeno após ser atingido.' },
  { name: 'Santuário — Desmantelar (Kai)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Energia moderada para cortes invisíveis rápidos.', limit: 'Reduzido contra corpos com reforço extremo ou barreiras anti-técnica.', desc: 'Dispara cortes invisíveis de longo alcance contra alvos e estruturas.' },
  { name: 'Santuário — Clivar (Hachi)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige contato próximo ou acerto garantido dentro do domínio.', limit: 'Inútil à distância longa fora da Expansão de Domínio.', desc: 'Ajusta automaticamente a força do corte à resistência e energia do oponente.' },
  { name: 'Fornalha Divina (Kamino / Fuga)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Restrita por voto vinculativo; exige Desmantelar e Clivar antes.', limit: 'Mais lenta em combate aberto fora da poeira explosiva do Santuário.', desc: 'Flecha de chamas que detona toda a área em calor apocalíptico.' },
  { name: 'Manipulação de Espíritos Amaldiçoados', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Obrigação de engolir cada maldição reduzida a esfera negra.', limit: 'Só absorve diretamente maldições dois graus abaixo sem enfraquecê-las antes.', desc: 'Absorve, armazena e invoca exércitos inteiros de maldições sob comando.' },
  { name: 'Uzumaki (Espiral Suprema)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Destrói todas as maldições usadas como combustível.', limit: 'Desgasta severamente o estoque acumulado do usuário.', desc: 'Comprime maldições em um feixe destrutivo e extrai a técnica de maldições de Grau 1+.' },
  { name: 'Cópia (Rika / Mimicry)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige que Rika consuma parte do alvo ou conexão ativa (5 min de pico).', limit: 'Fora do limite de 5 minutos, o acesso às técnicas copiadas fecha.', desc: 'Permite replicar e combinar técnicas inatas de múltiplos feiticeiros.' },
  { name: 'Manipulação de Sangue (Sekketsu Sōjutsu)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Perda contínua de sangue causa anemia e colapso em humanos comuns.', limit: 'Vulnerável a ambientes encharcados ou corte abrupto de hemorragia.', desc: 'Controla fluxo, pressão e temperatura do próprio sangue para lâminas, reforço e Sangue Perfurante.' },
  { name: 'Sangue Perfurante (Senketsu)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Pressurização intensa com ambas as mãos.', limit: 'Trajetória reta previsível após o primeiro disparo.', desc: 'Jato supersônico de sangue capaz de perfurar aço e armaduras.' },
  { name: 'Boogie Woogie', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Bater palmas com precisão; depende de alvos com energia amaldiçoada.', limit: 'Objetos sem energia amaldiçoada não podem ser trocados.', desc: 'Troca instantaneamente a posição de quaisquer dois seres ou itens com energia ao alcance.' },
  { name: 'Transfiguração Ociosa (Muitenpen)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige tocar o alvo com a palma da mão.', limit: 'Não afeta facilmente quem protege a própria alma com consciência.', desc: 'Remolda diretamente a forma da alma do alvo, alterando seu corpo de modo irreversível.' },
  { name: 'Técnica da Proporção (7:3 / Tookaku)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Foco visual exato sobre a linha de divisão.', limit: 'Fora da marca 7:3, o golpe perde o efeito crítico garantido.', desc: 'Divide o alvo na razão 7:3 e transforma o ponto marcado em ponto fraco absoluto.' },
  { name: 'Feitiçaria de Projeção (Tōsha Juhō)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Qualquer desvio da coreografia de 24 quadros congela o próprio usuário.', limit: 'Adversários que compreendem os 24 FPS podem interceptar o movimento.', desc: 'Divide um segundo em 24 quadros e atinge velocidade supersônica ao seguir a sequência.' },
  { name: 'Fala Amaldiçoada (Jugon)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Forte dano à garganta proporcional ao poder do alvo.', limit: 'Contra alvos muito mais fortes, o usuário cospe sangue instantaneamente.', desc: 'Infunde comandos verbais com energia amaldiçoada forçando o alvo a obedecer.' },
  { name: 'Ressonância (Karametou)', category: 'Técnica Inata', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige um fragmento físico ligado ao alvo (sangue, fio, boneco).', limit: 'Sem parte do alvo ou conexão espiritual, não dispara.', desc: 'Transfere dano direto à alma e ao corpo através de um boneco de palha e pregos.' },
  { name: 'Construção (Kōchiku)', category: 'Técnica Inata', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Consumo brutal de energia — cria uma única bala por dia em usuários fracos.', limit: 'Ineficiente sem reservas monumentais como as de Yorozu.', desc: 'Materializa matéria real a partir do nada com base em energia amaldiçoada.' },
  { name: 'Formação de Gelo (Kōgi)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige resfriar o ar e manter a energia contínua.', limit: 'Derrete diante de calor extremo de Grau Especial.', desc: 'Congela ar, água e corpos instantaneamente em esculturas mortais de gelo.' },
  { name: 'Sistema Anti-Gravidade', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Alcance curto e recarga curta entre ativações.', limit: 'Eficácia máxima ocorre apenas dentro de poucos metros ao redor do usuário.', desc: 'Anula ou inverte a gravidade numa zona circular, esmagando atacantes.' },
  { name: 'Comediante (Takaba)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Só funciona se o próprio usuário acreditar de verdade que a piada tem graça.', limit: 'Se perder a confiança ou ficar sério/amedrontado, o efeito desliga.', desc: 'Manifesta na realidade qualquer situação cômica imaginada pelo usuário.' },
  { name: 'Estrela Cadente (Kirara — Rendezvous)', category: 'Técnica Inata', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Requer tocar previamente a energia de cada alvo para marcá-lo.', limit: 'Pode ser desfeito ao descobrir a ordem correta das estrelas.', desc: 'Impõe uma ordem astronômica obrigatória de aproximação entre cinco marcas.' },
  { name: 'Espaço-Tempo Cortante (Sky Manipulation)', category: 'Técnica Inata', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Desgaste constante em combates prolongados.', limit: 'Pode ser superado por ataques sem trajetória ou de área absoluta.', desc: 'Agarra e dobra o próprio céu como um pano, desviando golpes e disparando Quebra de Gelo.' },
  { name: 'Maré de Peixes (Disaster Tides)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Volume imenso de energia maldita.', limit: 'Fora do domínio, menos letal contra usuários muito móveis.', desc: 'Convoca torrentes abissais e enxames de shikigamis marinhos vorazes.' },
  { name: 'Chamas do Desastre (Jogo)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Dreno intenso para erupções em larga escala.', limit: 'Contido por técnicas espaciais absolutas como o Infinito.', desc: 'Explode o ambiente com lava, insetos incendiários e meteoros de magma.' },
  { name: 'Plantas do Desastre (Hanami)', category: 'Técnica Inata', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige drenar energia de vegetação viva ao redor para seu ápice.', limit: 'Raízes grandes podem ser cortadas ou queimadas antes de prender o alvo.', desc: 'Manipula raízes colossais, flores tranquilizantes e sementes parasitas de energia.' },

  // EXPANSÕES DE DOMÍNIO (Domain Expansions)
  { name: 'Vazio Ilimitado (Muryōkūsho)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Sobrecarga infinita de informações sensoriais', cost: 'Energia extrema; mesmo 0,2s exige preparo mental severo.', limit: 'Quem estiver em contato direto com o usuário fica imune ao acerto garantido.', desc: 'Força o cérebro do oponente a processar informações infinitas, paralisando-o completamente.' },
  { name: 'Santuário Malevolente (Fukuma Mizushi)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Clivar e Desmantelar contínuos', cost: 'Reserva colossal de energia amaldiçoada.', limit: 'Por não fechar barreira externa, o alvo pode tentar correr para fora do raio de 200m.', desc: 'Domínio sem barreira fechada que fatia ininterruptamente tudo com e sem energia amaldiçoada no raio.' },
  { name: 'Jardim de Quimeras Sombrias (Kangō An\'eitei)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Incompleto (sem acerto garantido fechado)', cost: 'Consumo extremo para manter o ambiente inundado de sombras.', limit: 'Exige ambiente fechado (caverna/prédio) para substituir a barreira.', desc: 'Transforma o solo em sombra líquida profunda e multiplica clones e shikigamis.' },
  { name: 'Auto-Encarnação da Perfeição (Jihei Endonka)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Transfiguração Ociosa garantida', cost: 'Alto risco contra inimigos que atacam a alma de volta.', limit: 'Pode ser quebrada de fora ou anulada por confronto de domínios.', desc: 'Faz o usuário tocar automaticamente a alma de todos os presos dentro da barreira.' },
  { name: 'Caixão da Montanha de Ferro (Gaikan Tecchisen)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Calor e rochas vulcânicas contínuos', cost: 'Consumo severo de energia.', limit: 'Perde a disputa de barreira contra domínios mais refinados como o Vazio Ilimitado.', desc: 'Interior de um vulcão ativo onde até feiticeiros comuns viram cinzas apenas ao entrar.' },
  { name: 'Horizonte do Skandha Cativante', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Enxame infinito de shikigamis marinhos', cost: 'Altíssimo gasto para sustentar a praia ilusória.', limit: 'Se o acerto garantido for anulado por Domínio Simples ou Cesta, o poder cai drasticamente.', desc: 'Cria uma praia tropical idílica repleta de criaturas abissais que mordem sem errar.' },
  { name: 'Sentença Mortal (Chūbatsu Shikkō)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Tribunal sem violência obrigatória', cost: 'Não permite ataque direto até o veredito do juiz.', limit: 'Depende de provas reais e da defesa jurídica do réu.', desc: 'Impõe um julgamento vinculativo que pode confiscar a técnica inata ou decretar Pena de Morte.' },
  { name: 'Jogo de Azar Mortal (Zashiki Bakuto)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Regras de pachinko entregues direto à mente', cost: 'Depende de sorte e sequência de giros para o jackpot.', limit: 'Vulnerável durante os giros antes do bônus infinito.', desc: 'Ao acertar o jackpot, concede energia amaldiçoada infinita e cura automática por 4m11s.' },
  { name: 'Amor Mútuo Autêntico (Shingan Sōai)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Técnica escolhida das espadas', cost: 'Energia extrema e coordenação com Rika.', limit: 'As katanas espalhadas só revelam a técnica após o empunhamento.', desc: 'Campo de cruzes e katanas onde cada lâmina contém uma técnica copiada aleatória.' },
  { name: 'Profusão do Útero (Taizō Hen\'ya)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Esmagamento gravitacional sem barreira', cost: 'Energia colossal nível antigo.', limit: 'Pode ser desmontada se a barreira externa for subvertida por Tengen/Domínio Simples.', desc: 'Domínio de barreira aberta focado em esmagar imediatamente o corpo e o chão do alvo.' },
  { name: 'Três Dobras de Aflição (Yorozu)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Esfera Perfeita com pressão infinita', cost: 'Consumo extremo combinado com Construção.', limit: 'Destruída se Mahoraga já estiver adaptado ao metal líquido.', desc: 'Garante o acerto da Esfera Perfeita, pulverizando qualquer matéria tocada.' },
  { name: 'Lua da Noite da Célula Temporal (Naoya)', category: 'Expansão de Domínio', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Sim — Divisão celular em 24 quadros', cost: 'Alto gasto de energia.', limit: 'Ignora pessoas com Restrição Celestial total (sem energia amaldiçoada).', desc: 'Qualquer célula que se mova fora do ritmo de 24 FPS é dilacerada.' },
  { name: 'Jardim da Sepultura Sombria (Original — East Blue)', category: 'Expansão de Domínio', grade: 'Grau 1', origin: 'Original (Grand Line)', sureHit: 'Sim — Peso das ondas marinhas', cost: 'Exaustão severa em mar aberto.', limit: 'Raio curto de 25m; desfaz-se se o usuário afundar.', desc: 'Inunda o convés com névoa salgada densa que duplica o peso dos movimentos inimigos.' },

  // DOMÍNIOS SIMPLES & ANTI-DOMÍNIO
  { name: 'Domínio Simples — Nova Escola das Sombras', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Anula o acerto garantido', cost: 'Exige postura fixa com ambos os pés no chão (salvo exceções).', limit: 'Rompe rapidamente contra Expansões de Domínio de Grau Especial.', desc: 'Cria uma pequena barreira circular ao redor do usuário que desativa o efeito garantido do domínio inimigo.' },
  { name: 'Domínio Simples: Saque Rápido (Batto Sword Drawing)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Contra-ataque automático ao entrar no raio', cost: 'Requer espada embainhada e foco contínuo.', limit: 'Se a lâmina quebrar ou o passo falhar, o contra-ataque é interrompido.', desc: 'Acelera automaticamente o saque da espada quando qualquer ameaça invade o círculo.' },
  { name: 'Domínio Simples: Lua Vespertina (Yūzuki)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Anula técnicas e amplia a lâmina', cost: 'Elevado desgaste muscular.', limit: 'Não sustenta choques prolongados contra maldições de Grau Especial.', desc: 'Estende o domínio simples pela própria lâmina, reforçando defesa e alcance.' },
  { name: 'Cesta de Vime Oca (Hōki no Kago)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Anula acerto garantido', cost: 'Requer manter o selo de mão durante o uso.', limit: 'Deixa as mãos ocupadas enquanto sustenta a cesta (salvo usuários com quatro braços).', desc: 'Técnica anti-domínio antiga que entrelaça energia para neutralizar o acerto garantido.' },
  { name: 'Emoção da Pétala Cadente (Rakka no Jō)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Contra-ataca o impacto garantido automaticamente', cost: 'Alto desgaste contínuo ao envolver o corpo.', limit: 'Ineficaz contra efeitos mentais/não-físicos como o Vazio Ilimitado.', desc: 'Manto de energia dos Grandes Clãs que dispara força de oposição assim que um golpe garantido toca o corpo.' },
  { name: 'Amplificação de Domínio (Ryōiki Ten\'en)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Neutraliza técnicas inatas ao contato', cost: 'Impossibilita usar a própria técnica inata ao mesmo tempo.', limit: 'Não neutraliza técnicas de saída máxima completamente reforçadas.', desc: 'Reveste o próprio corpo com um domínio vazio que absorve e desliga a técnica do oponente ao tocar.' },

  // ENERGIA AMALDIÇOADA & VOTOS VINCULATIVOS
  { name: 'Kokusen (Raio Negro / Black Flash)', category: 'Energia Amaldiçoada / Voto', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Exige impacto com energia em 0,000001 segundo do golpe físico.', limit: 'Não pode ser disparado sob comando garantido — depende de estado de foco ("zona").', desc: 'Distorção espacial que eleva o poder do golpe à potência de 2,5 e amplia a compreensão de energia.' },
  { name: 'Técnica Amaldiçoada Reversa (Hanten Jutsushiki)', category: 'Energia Amaldiçoada / Voto', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Multiplica energia negativa por negativa — consome o dobro.', limit: 'Veneno complexo e danos cerebrais exigem maestria rara.', desc: 'Gera energia positiva pura para regenerar membros, órgãos e ferimentos graves.' },
  { name: 'Véu (Tobari)', category: 'Energia Amaldiçoada / Voto', grade: 'Grau 3', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Baixo gasto para esconder áreas pequenas.', limit: 'Barreiras grandes podem ser perfuradas por força bruta ou restrições mal impostas.', desc: 'Cúpula negra que oculta combates e fenômenos dos olhos de civis.' },
  { name: 'Voto Vinculativo — Revelar a Própria Técnica', category: 'Energia Amaldiçoada / Voto', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Entrega vantagem tática real ao inimigo ao explicar como o poder funciona.', limit: 'Quebrar um voto consigo mesmo remove o bônus; quebrar com outro traz punição severa.', desc: 'Ao explicar o funcionamento da técnica ao oponente, eleva sua potência e alcance.' },
  { name: 'Voto Vinculativo — Hora Extra (Nanami)', category: 'Energia Amaldiçoada / Voto', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Reduz a energia amaldiçoada durante o horário normal de serviço.', limit: 'Vantagem só ativa estritamente após o fim do expediente.', desc: 'Limita o poder no turno diurno para disparar um aumento explosivo após o horário.' },
  { name: 'Punho Divergente (Keiteiken)', category: 'Energia Amaldiçoada / Voto', grade: 'Grau 2', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Atraso intencional no fluxo de energia após o impacto físico.', limit: 'Superado por golpes de precisão absoluta como o Raio Negro.', desc: 'Produz um segundo impacto retardado de energia após o soco inicial.' },
  { name: 'Barreira de Domínio Simples Marinho (Original)', category: 'Domínio Simples / Anti-Domínio', grade: 'Grau 2', origin: 'Original (Grand Line)', sureHit: 'Anula impactos de área no convés', cost: 'Dreno moderado de fôlego durante tempestades.', limit: 'Área restrita a um raio de 4m ao redor do mastro.', desc: 'Adaptação de navegadores-feiticeiros para conter ataques espirituais em alto-mar.' },

  // RESTRIÇÃO CELESTIAL
  { name: 'Restrição Celestial — Corpo de Aço (0 Energia)', category: 'Restrição Celestial', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Imune ao acerto garantido de domínios fechados', cost: 'Sacrifica 100% da energia amaldiçoada e técnicas inatas.', limit: 'Não enxerga maldições diretamente sem sentidos aguçados ou óculos especiais.', desc: 'Em troca da ausência total de energia, concede força, velocidade, cura e sentidos sobre-humanos.' },
  { name: 'Restrição Celestial — Alcance Continental (Mechamaru)', category: 'Restrição Celestial', grade: 'Grau 1', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Corpo físico extremamente frágil e incapacitado.', limit: 'Exige marionetes físicas como intermediários em campo.', desc: 'Em troca de um corpo frágil, permite projetar energia e controlar marionetes por todo um país.' },
  { name: 'Ferramenta Amaldiçoada — Lança Invertida do Céu', category: 'Restrição Celestial', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Anula técnicas ativas ao contato', cost: 'Exige combate corpo a corpo próximo.', limit: 'Raridade absoluta; arma lendária de Grau Especial.', desc: 'Adaga única capaz de desligar à força qualquer técnica amaldiçoada tocada.' },
  { name: 'Ferramenta Amaldiçoada — Katana da Alma Dividida', category: 'Restrição Celestial', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Ignora dureza física', cost: 'Só revela seu corte real para quem enxerga a alma de objetos e seres.', limit: 'Em mãos comuns, funciona apenas como uma lâmina forte.', desc: 'Corta diretamente a alma do alvo, ignorando armaduras e resistência física.' },
  { name: 'Ferramenta Amaldiçoada — Nuvem Brincalhona', category: 'Restrição Celestial', grade: 'Grau Especial', origin: 'Canônico (JJK)', sureHit: 'Não', cost: 'Nenhuma técnica embutida — depende puramente da força bruta do portador.', limit: 'Inútil para compensar falta de condicionamento físico.', desc: 'Bastão de três seções que escala seu impacto diretamente com a força muscular.' }
];

// Expansão estruturada (originais + variações táticas) para um acervo robusto (120 técnicas únicas)
const JUJUTSU_CATALOG = (() => {
  const out = [];
  const used = new Set();
  const push = (entry) => {
    const k = entry.name.toLowerCase();
    if (used.has(k)) return;
    used.add(k);
    out.push({ id: `JJ-${String(out.length + 1).padStart(3, '0')}`, ...entry });
  };
  JUJUTSU_CATALOG_RAW.forEach(push);

  const origInatas = [
    ['Âncora Espectral', 'Grau 1', 'Fixa o peso de um navio no corpo do inimigo por 5 segundos.'],
    ['Maré de Cinzas', 'Grau 2', 'Transforma fumaça de canhão em ondas densas de energia negativa.'],
    ['Bússola da Alma', 'Grau 2', 'Aponta a direção do rancor mais forte em um raio de 500m.'],
    ['Lâmina de Coral Negro', 'Grau 1', 'Condensa energia em uma serra de coral que dificulta coagulação.'],
    ['Ecos da Vigia', 'Grau 3', 'Reproduz o último som ouvido em um cômodo até 24 horas antes.'],
    ['Pêndulo da Tempestade', 'Grau 1', 'Converte balanço do mar em impulso cinético acumulado nos punhos.'],
    ['Coroa de Sal', 'Grau 2', 'Cria cristais salinos que queimam maldições aquáticas ao contato.'],
    ['Fio de Velame', 'Grau 2', 'Tece fios invisíveis de energia que cortam e prendem em corredores.'],
    ['Sino do Naufrágio', 'Grau 1', 'Toca uma frequência baixa que desestabiliza barreiras simples.'],
    ['Espelho de Piche', 'Grau 2', 'Reflete ilusões rasas de profundidade em superfícies escuras.'],
    ['Garganta do Vórtice', 'Grau Especial', 'Cria uma mini-correnteza espacial que desvia projéteis e lâminas.'],
    ['Selo de Ferro-Mar', 'Grau 2', 'Tranca portas e escotilhas com energia amaldiçoada temporária.']
  ];
  origInatas.forEach(([nm, grade, desc]) => push({
    name: `${nm} (Inata Original)`,
    category: 'Técnica Inata',
    grade,
    origin: 'Original (Grand Line)',
    sureHit: 'Não',
    cost: 'Consumo proporcional à escala e tempo de manutenção.',
    limit: 'Neutralizável por Amplificação de Domínio ou corte direto de energia.',
    desc
  }));

  const origDomains = [
    ['Convés das Águas Caladas', 'Grau 1', 'Sim — Desequilíbrio gravitacional lateral', 'Salão inundado que força o inimigo a lutar sem apoio estável.'],
    ['Farol de Ossos Brancos', 'Grau Especial', 'Sim — Feixe de luz que cega e drena foco', 'Torre costeira infinita cujo foco revela pontos fracos de energia.'],
    ['Masmorra da Chave Enferrujada', 'Grau 1', 'Sim — Acorrentamento progressivo', 'Corredor de celas que pesa sobre quem carrega culpa ou votos quebrados.'],
    ['Santuário do Recifrário', 'Grau Especial', 'Sim — Lâminas de coral ascendentes', 'Mar seco cravejado de corais cortantes que emergem sem aviso.'],
    ['Teatro de Nevoeiro de Bronze', 'Grau 1', 'Sim — Eco retardado de golpes', 'Palco circular que repete cada ataque físico 1 segundo depois.'],
    ['Abismo da Âncora Eterna', 'Grau Especial', 'Sim — Pressão abissal contínua', 'Fundo do mar seco onde a pressão esmaga quem não sustentar anti-domínio.']
  ];
  origDomains.forEach(([nm, grade, sh, desc]) => push({
    name: `${nm} (Domínio Original)`,
    category: 'Expansão de Domínio',
    grade,
    origin: 'Original (Grand Line)',
    sureHit: sh,
    cost: 'Reserva massiva de energia e risco de esgotamento da técnica após queda da barreira.',
    limit: 'Vulnerável a Domínio Simples, Cesta de Vime Oca ou invasão externa.',
    desc
  }));

  const origSimple = [
    ['Domínio Simples: Passo do Timoneiro', 'Grau 2', 'Pequena esfera de 2m que protege contra impactos de som e pressão.'],
    ['Domínio Simples: Vigília da Popa', 'Grau 2', 'Permite manter o anti-domínio andando lentamente em linha reta.'],
    ['Domínio Simples: Nó de Contenção', 'Grau 1', 'Reduz pela metade o alcance de cortes garantidos por 8 segundos.'],
    ['Anti-Domínio: Casco Espelhado', 'Grau 2', 'Coating fino de energia no peito que absorve um único golpe garantido.'],
    ['Anti-Domínio: Pétala de Salmoura', 'Grau 1', 'Dispara contra-choque imediato quando tocado por energia de domínio hostil.'],
    ['Cesta Dupla do Almirante', 'Grau 1', 'Versão reforçada da Cesta de Vime Oca para defesa em dupla.']
  ];
  origSimple.forEach(([nm, grade, desc]) => push({
    name: `${nm} (Original)`,
    category: 'Domínio Simples / Anti-Domínio',
    grade,
    origin: 'Original (Grand Line)',
    sureHit: 'Anula/reduz acerto garantido',
    cost: 'Dreno constante de foco e postura disciplinada.',
    limit: 'Quebra rapidamente se pressionado por Grau Especial.',
    desc
  }));

  // Completar para 120 únicas com técnicas gerais de energia e votos
  let idx = 1;
  while (out.length < 120) {
    const cat = JUJUTSU_CATEGORIES[idx % JUJUTSU_CATEGORIES.length];
    const gr = JUJUTSU_GRADES[idx % JUJUTSU_GRADES.length];
    push({
      name: `Técnica Amaldiçoada #${idx}: ${cat.split(' ')[0]} do Mar`,
      category: cat,
      grade: gr,
      origin: 'Original (Grand Line)',
      sureHit: cat === 'Expansão de Domínio' ? 'Sim — Efeito vinculado à barreira' : 'Não',
      cost: 'Gasto moderado a alto de energia amaldiçoada.',
      limit: 'Requer treino, foco e contrapeso narrativo.',
      desc: `Técnica catalogada no arquivo de ${cat} (${gr}) com custo e limitação rígidos.`
    });
    idx++;
  }
  return out;
})();



// ============================================================================
// SISTEMAS UNIVERSAIS DE PODER: HAKI (ESTÁGIOS), RESPIRAÇÃO, NEN & KI
// Somente leitura — progressão exclusiva em arcos da história (trava East Blue).
// ============================================================================
const UNIVERSAL_POWERS_4 = [
  // ================= HAKI EM ESTÁGIOS =================
  { id: 'HK-01', system: 'Haki', sub: 'Observação (Kenbunshoku)', stage: 'Estágio 1 — Presença', rank: 'Básico', cost: 'Foco mental leve; cai rapidamente sob pânico.', limit: 'Não lê ataques de inimigos com calma absoluta ou ocultos.', desc: 'Sente a presença, quantidade e emoção básica de seres vivos próximos mesmo de olhos fechados.' },
  { id: 'HK-02', system: 'Haki', sub: 'Observação (Kenbunshoku)', stage: 'Estágio 2 — Intenção', rank: 'Intermediário', cost: 'Concentração contínua em combate.', limit: 'Sobrecarregado por rajadas simultâneas ou movimentos aleatórios sem intenção.', desc: 'Prevê o próximo ataque imediato lendo a intenção do adversário.' },
  { id: 'HK-03', system: 'Haki', sub: 'Observação (Kenbunshoku)', stage: 'Estágio 3 — Visão do Futuro', rank: 'Avançado', cost: 'Alto desgaste mental; exige serenidade absoluta em batalha.', limit: 'Qualquer emoção descontrolada desliga a leitura temporal.', desc: 'Enxerga alguns segundos à frente no tempo com clareza suficiente para contra-atacar antes do golpe.' },
  { id: 'HK-04', system: 'Haki', sub: 'Armamento (Busoshoku)', stage: 'Estágio 1 — Revestimento Invisível', rank: 'Básico', cost: 'Energia moderada para sustentar a película protetora.', limit: 'Quebra contra força física ou Haki superior.', desc: 'Armadura espiritual invisível que reforça golpes e permite tocar o corpo real de Logias.' },
  { id: 'HK-05', system: 'Haki', sub: 'Armamento (Busoshoku)', stage: 'Estágio 2 — Endurecimento (Koka)', rank: 'Intermediário', cost: 'Gasto contínuo para cobrir membros ou armas.', limit: 'Tempo de manutenção limitado; exaustão desliga o revestimento.', desc: 'Concentra o Haki em camada negra brilhante, elevando drasticamente ataque e defesa.' },
  { id: 'HK-06', system: 'Haki', sub: 'Armamento (Busoshoku)', stage: 'Estágio 3 — Emissão (Ryuo)', rank: 'Avançado', cost: 'Controle refinado de fluxo para projetar para fora do corpo.', limit: 'Desperdício rápido se o usuário forçar em vez de deixar fluir.', desc: 'Projeta o Haki a curta distância como barreira ou onda de impacto sem contato físico direto.' },
  { id: 'HK-07', system: 'Haki', sub: 'Armamento (Busoshoku)', stage: 'Estágio 4 — Destruição Interna', rank: 'Mestre', cost: 'Exige domínio absoluto do Ryuo e foco cirúrgico.', limit: 'Poucos lutadores no mundo atingem este nível.', desc: 'Injeta Haki dentro do alvo ou armadura, destruindo-o de dentro para fora.' },
  { id: 'HK-08', system: 'Haki', sub: 'Rei (Haoshoku)', stage: 'Estágio 1 — Rajada Inconsciente', rank: 'Despertar', cost: 'Exige espírito inato de conquistador e choque emocional.', limit: 'Não pode ser controlado conscientemente; pode atingir aliados.', desc: 'Libera onda involuntária de vontade que derruba adversários de mente fraca.' },
  { id: 'HK-09', system: 'Haki', sub: 'Rei (Haoshoku)', stage: 'Estágio 2 — Explosão Controlada', rank: 'Intermediário', cost: 'Exaustão espiritual em disparos em massa.', limit: 'Ineficaz para desmaiar lutadores com força de vontade equivalente.', desc: 'Direciona e escolhe exatamente quais alvos receberão a pressão do Rei.' },
  { id: 'HK-10', system: 'Haki', sub: 'Rei (Haoshoku)', stage: 'Estágio 3 — Revestimento Avançado (ACoC)', rank: 'Yonkou', cost: 'Dreno extremo de vontade e resistência física.', limit: 'Exige maestria rara — golpes ganham força esmagadora sem tocar o alvo.', desc: 'Reveste punhos e armas com Haki do Rei, multiplicando o poder ofensivo em escala lendária.' },
  { id: 'HK-11', system: 'Haki', sub: 'Rei (Haoshoku)', stage: 'Estágio 4 — Matador de Observação', rank: 'Lendário', cost: 'Pressão contínua de vontade no ápice.', limit: 'Raridade máxima no cânone; exige domínio total do Rei.', desc: 'Neutraliza a respiração e a presença, impedindo o oponente de usar Visão do Futuro.' },

  // ================= RESPIRAÇÕES (DEMON SLAYER) =================
  { id: 'RS-01', system: 'Respiração', sub: 'Respiração do Sol (Hinokami Kagura)', stage: '13 Formas', rank: 'Suprema', cost: 'Desgaste pulmonar e muscular brutal em sequência contínua.', limit: 'Sem condicionamento extremo, causa febre e falha respiratória.', desc: 'A respiração primordial da qual todas as outras derivam; ciclo contínuo de 12+1 formas flamejantes.' },
  { id: 'RS-02', system: 'Respiração', sub: 'Respiração da Água', stage: '11 Formas', rank: 'Clássica', cost: 'Moderado; prioriza fluidez sobre força bruta.', limit: 'Menor poder de explosão única frente a Chama ou Rocha.', desc: 'Estilo versátil e adaptável com cortes suaves, giros defensivos e a 11ª Forma (Calmaria).' },
  { id: 'RS-03', system: 'Respiração', sub: 'Respiração da Chama', stage: '9 Formas', rank: 'Hashira', cost: 'Gasto elevado de vigor em cortes frontais.', limit: 'Abertura defensiva se o ataque principal errar.', desc: 'Cortes diretos e incandescentes focados em romper a guarda com potência máxima.' },
  { id: 'RS-04', system: 'Respiração', sub: 'Respiração do Trovão', stage: '7 Formas', rank: 'Veloz', cost: 'Sobrecarga extrema nas pernas e tendões.', limit: 'Sequências seguidas podem lesionar os músculos inferiores.', desc: 'Explosões instantâneas de velocidade e saque fulminante (Lampejo do Trovão).' },
  { id: 'RS-05', system: 'Respiração', sub: 'Respiração da Besta', stage: '10+ Presas', rank: 'Selvagem', cost: 'Forte impacto nas articulações com lâminas duplas.', limit: 'Técnicas improvisadas exigem instinto aguçado para não perder ritmo.', desc: 'Estilo instintivo com espadas serrilhadas, deslocamento espacial tátil e ataques erráticos.' },
  { id: 'RS-06', system: 'Respiração', sub: 'Respiração do Vento', stage: '9 Formas', rank: 'Hashira', cost: 'Alta intensidade contínua.', limit: 'Exige agressividade total e pouca margem para erro.', desc: 'Cortes espirais violentos que empurram e dilaceram o ar como ciclones.' },
  { id: 'RS-07', system: 'Respiração', sub: 'Respiração da Rocha', stage: '5 Formas', rank: 'Hashira', cost: 'Peso físico extremo do machado e mangual.', limit: 'Ineficiente em espaços apertados.', desc: 'A mais robusta defensivamente e destrutivamente, usando corrente, machado e esfera.' },
  { id: 'RS-08', system: 'Respiração', sub: 'Respiração da Névoa', stage: '7 Formas', rank: 'Hashira', cost: 'Exige alternância súbita de ritmo corporal.', limit: 'Perde impacto se o inimigo antecipar a quebra de velocidade.', desc: 'Deslocamento enganoso que confunde a visão do oponente alternando lentidão e rajada.' },
  { id: 'RS-09', system: 'Respiração', sub: 'Respiração da Serpente', stage: '5 Formas', rank: 'Hashira', cost: 'Flexibilidade extrema de punhos e torso.', limit: 'Alcance reduzido comparado a Som ou Rocha.', desc: 'Cortes curvos e sinuosos que contornam escudos e atingem ângulos mortos.' },
  { id: 'RS-10', system: 'Respiração', sub: 'Respiração do Inseto', stage: '4 Formas', rank: 'Tática', cost: 'Depende de frascos de veneno de glicínia.', limit: 'Sem veneno compatível, não decapita inimigos resistentes.', desc: 'Estocadas velozes e acrobáticas focadas em injetar venenos letais.' },
  { id: 'RS-11', system: 'Respiração', sub: 'Respiração do Som', stage: '5 Formas', rank: 'Hashira', cost: 'Usa bombas explosivas em conjunto com lâminas duplas.', limit: 'Requer munição química para máximo desempenho.', desc: 'Combina explosões e leitura rítmica de combate (Partitura Musical).' },
  { id: 'RS-12', system: 'Respiração', sub: 'Respiração do Amor', stage: '6 Formas', rank: 'Hashira', cost: 'Exige flexibilidade muscular e lâmina-chicote.', limit: 'Fácil de ferir aliados se o chicote não for controlado.', desc: 'Golpes amplos e elásticos em 360° de velocidade altíssima.' },
  { id: 'RS-13', system: 'Respiração', sub: 'Respiração da Flor', stage: '7 Formas', rank: 'Hashira', cost: 'A forma final (Olhos de Equinócio) causa risco de cegueira.', limit: 'Visão em câmera lenta agride severamente os vasos oculares.', desc: 'Estilo gracioso e preciso focado em contra-ataques cirúrgicos.' },
  { id: 'RS-14', system: 'Respiração', sub: 'Respiração da Lua', stage: '16 Formas', rank: 'Lendária', cost: 'Consumo extremo de energia e alcance maciço.', limit: 'Quase impossível de replicar fora de um corpo aprimorado.', desc: 'Cortes crescentes em larga escala acompanhados por lâminas lunares imprevisíveis.' },
  { id: 'RS-15', system: 'Respiração', sub: 'Estado Avançado', stage: 'Marca do Caçador', rank: 'Despertar', cost: 'Febre acima de 39°C e frequência cardíaca acima de 200 bpm.', limit: 'Cobra alto preço na expectativa de vida do portador.', desc: 'Amplifica força, velocidade e acesso ao Mundo Transparente e Lâmina Carmesim.' },
  { id: 'RS-16', system: 'Respiração', sub: 'Estado Avançado', stage: 'Mundo Transparente', rank: 'Mestre', cost: 'Supressão total de espírito de luta e foco absoluto.', limit: 'Difícil manter durante dor severa ou pânico.', desc: 'Permite enxergar músculos, sangue e articulações do inimigo em câmera lenta.' },

  // ================= NEN (HUNTER X HUNTER) =================
  { id: 'NN-01', system: 'Nen', sub: 'Princípio Básico', stage: 'Ten (Manto)', rank: 'Base', cost: 'Disciplina constante de contenção de aura.', limit: 'Protege pouco contra golpes de Hatsu avançado.', desc: 'Mantém a aura fluindo suavemente ao redor do corpo, retardando o envelhecimento e contendo perda energética.' },
  { id: 'NN-02', system: 'Nen', sub: 'Princípio Básico', stage: 'Zetsu (Anulação)', rank: 'Base', cost: 'Zera completamente a defesa física de aura.', limit: 'Um único golpe com aura em estado Zetsu pode ser fatal.', desc: 'Fecha todos os nós de aura, tornando a presença indetectável e acelerando recuperação de fadiga.' },
  { id: 'NN-03', system: 'Nen', sub: 'Princípio Básico', stage: 'Ren (Explosão)', rank: 'Base', cost: 'Gasta reserva rapidamente se mantido em máximo.', limit: 'Consumo alto sem treino de resistência.', desc: 'Amplifica abruptamente o volume de aura projetada para ataque e intimidação.' },
  { id: 'NN-04', system: 'Nen', sub: 'Princípio Básico', stage: 'Hatsu (Expressão Pessoal)', rank: 'Base', cost: 'Depende da afinidade nata no hexágono de Nen.', limit: 'Aprender categorias opostas reduz eficiência em até 60%.', desc: 'Manifestação única e individual da aura, moldada por personalidade, treino e votos.' },
  { id: 'NN-05', system: 'Nen', sub: 'Técnica Avançada', stage: 'Gyo (Foco Ocular/Local)', rank: 'Intermediário', cost: 'Concentra aura em um ponto, enfraquecendo o restante.', limit: 'Deixa partes não cobertas vulneráveis.', desc: 'Concentra aura nos olhos para enxergar aura oculta com In ou em um membro para reforço.' },
  { id: 'NN-06', system: 'Nen', sub: 'Técnica Avançada', stage: 'In (Ocultação)', rank: 'Intermediário', cost: 'Controle sútil sem interromper o fluxo do Hatsu.', limit: 'Revelado imediatamente por quem ativa Gyo nos olhos.', desc: 'Torna a aura e habilidades conjuradas/emitidas invisíveis aos olhos comuns.' },
  { id: 'NN-07', system: 'Nen', sub: 'Técnica Avançada', stage: 'En (Campo Sensorial)', rank: 'Avançado', cost: 'Exaustão altíssima proporcional ao raio do círculo.', limit: 'Poucos mestres sustentam raios grandes por horas.', desc: 'Expande o Ten/Ren ao redor do corpo para sentir forma e movimento de tudo no raio.' },
  { id: 'NN-08', system: 'Nen', sub: 'Técnica Avançada', stage: 'Shu (Envolvimento)', rank: 'Intermediário', cost: 'Exige aura estável transferida ao objeto.', limit: 'Perde efeito se o objeto for solto.', desc: 'Reveste armas, cordas ou ferramentas com aura para multiplicar resistência e dano.' },
  { id: 'NN-09', system: 'Nen', sub: 'Técnica Avançada', stage: 'Ken (Defesa Sustentada)', rank: 'Avançado', cost: 'Exige cerca de 10x mais foco que o Ten comum.', limit: 'Fadiga intensa em lutas muito longas.', desc: 'Mantém um manto elevado e equilibrado de Ren por todo o corpo durante o combate.' },
  { id: 'NN-10', system: 'Nen', sub: 'Técnica Avançada', stage: 'Ko (Concentração Total)', rank: 'Avançado', cost: 'Deixa 0% de aura defendendo o resto do corpo.', limit: 'Um contra-ataque fora do ponto concentrado é mortal.', desc: 'Reúne 100% da aura em um único punho ou lâmina para impacto máximo.' },
  { id: 'NN-11', system: 'Nen', sub: 'Técnica Avançada', stage: 'Ryu (Fluxo Dinâmico)', rank: 'Mestre', cost: 'Cálculo instantâneo em tempo real entre ataque e defesa.', limit: 'Qualquer erro de divisão cria abertura grave.', desc: 'Ajusta a porcentagem de aura (ex.: 70% ataque / 30% defesa) dinamicamente a cada troca.' },
  { id: 'NN-12', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Reforço (Enhancement)', rank: '100% Natural', cost: 'Consumo direto de energia física e aura.', limit: 'Pouca versatilidade mágica sem voto extra.', desc: 'Amplifica força, cura, durabilidade e impacto de armas ou punhos.' },
  { id: 'NN-13', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Emissão (Emission)', rank: '100% Natural', cost: 'Aura se dispersa mais rápido longe do corpo.', limit: 'Exige treino intenso para manter distância longa.', desc: 'Descola a aura do corpo para projéteis, teletransporte ou bestas autônomas.' },
  { id: 'NN-14', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Transmutação (Transmutation)', rank: '100% Natural', cost: 'Risco de dano ao próprio usuário se a propriedade for nociva (ex.: raio/ácido).', limit: 'Exige familiaridade sensorial profunda com o elemento copiado.', desc: 'Altera as propriedades da própria aura (elasticidade, eletricidade, calor, veneno).' },
  { id: 'NN-15', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Manipulação (Manipulation)', rank: '100% Natural', cost: 'Requer condição prévia clara para assumir controle.', limit: 'Geralmente vence quem cumprir primeiro sua condição de disparo.', desc: 'Controla objetos reais, criaturas ou pessoas por meio da aura.' },
  { id: 'NN-16', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Conjuração (Conjuration)', rank: '100% Natural', cost: 'Exige visualização hiper-detalhada e voto para poderes especiais.', limit: 'Não cria itens verdadeiramente indestrutíveis ou absolutos sem custo fatal.', desc: 'Materializa armas, correntes, salas ou criaturas físicas a partir da aura.' },
  { id: 'NN-17', system: 'Nen', sub: 'Categoria Hatsu', stage: 'Especialização (Specialization)', rank: 'Raro', cost: 'Frequentemente atrelado a restrições severas ou linhagem.', limit: 'Impossível de aprender normalmente fora da afinidade inata.', desc: 'Habilidades únicas fora das cinco categorias (roubo de poder, leitura de futuro, etc.).' },
  { id: 'NN-18', system: 'Nen', sub: 'Lei Fundamental', stage: 'Voto e Limitação (Seiyaku)', rank: 'Contrato', cost: 'Quanto mais arriscada a condição, maior o multiplicador de poder.', limit: 'Quebrar um voto de risco mortal apaga o Nen ou mata o usuário.', desc: 'Impõe regras voluntárias que multiplicam exponencialmente a potência de um Hatsu.' },

  // ================= KI (DRAGON BALL) =================
  { id: 'KI-01', system: 'Ki', sub: 'Controle Básico', stage: 'Percepção & Ocultação de Ki', rank: 'Base', cost: 'Concentração sensorial constante.', limit: 'Pode ser enganado por técnicas de ocultação perfeita.', desc: 'Lê a magnitude e direção da energia vital sem aparelhos, e suprime o próprio Ki para zero.' },
  { id: 'KI-02', system: 'Ki', sub: 'Controle Básico', stage: 'Bukūjutsu (Voo)', rank: 'Base', cost: 'Fluxo contínuo moderado de Ki.', limit: 'Queda imediata se o usuário perder consciência ou zerar o Ki.', desc: 'Voo livre e manobras aéreas de alta velocidade manipulando o Ki sob o corpo.' },
  { id: 'KI-03', system: 'Ki', sub: 'Técnica Clássica', stage: 'Kamehameha', rank: 'Icônica', cost: 'Tempo curto de concentração; alto desgaste em carga máxima.', limit: 'Pode ser absorvida, desviada ou superada em choque de feixes.', desc: 'Onda azul concentrada de Ki disparada pelas palmas das mãos.' },
  { id: 'KI-04', system: 'Ki', sub: 'Técnica Clássica', stage: 'Galick Gun / Masenko', rank: 'Icônica', cost: 'Gasto elevado de Ki concentrado.', limit: 'Vulnerável a flanqueamento durante o carregamento.', desc: 'Disparos diretos de Ki de altíssima pressão e penetração.' },
  { id: 'KI-05', system: 'Ki', sub: 'Técnica Clássica', stage: 'Makankōsappō', rank: 'Perfurante', cost: 'Carregamento demorado na ponta dos dedos.', limit: 'Exige proteção aliada durante a carga inicial.', desc: 'Feixe espiral de Ki capaz de perfurar inimigos muito mais fortes que o usuário.' },
  { id: 'KI-06', system: 'Ki', sub: 'Técnica Clássica', stage: 'Kienzan (Disco Destrutor)', rank: 'Cortante', cost: 'Controle refinado de fio de Ki.', limit: 'Pode ser esquivado por velocidade superior.', desc: 'Disco giratório ultrafino capaz de cortar quase qualquer matéria ou armadura.' },
  { id: 'KI-07', system: 'Ki', sub: 'Técnica Clássica', stage: 'Shin Kikōhō', rank: 'Proibida', cost: 'Drena diretamente a própria energia vital do usuário.', limit: 'Repetição excessiva causa colapso fatal.', desc: 'Rajadas retangulares de pressão monumental capazes de imobilizar seres muito superiores.' },
  { id: 'KI-08', system: 'Ki', sub: 'Técnica Suprema', stage: 'Genki Dama (Bola Espiritual)', rank: 'Planeta', cost: 'Exige paz de espírito e doação voluntária de energia ao redor.', limit: 'Demora longo preparo e exige vulnerabilidade total de guarda.', desc: 'Concentra energia de plantas, animais e pessoas em uma esfera purificadora colossal.' },
  { id: 'KI-09', system: 'Ki', sub: 'Utilidade & Selo', stage: 'Shunkan Idō (Teletransporte)', rank: 'Avançada', cost: 'Exige sentir uma assinatura de Ki no destino.', limit: 'Não leva para lugares sem vida ou com Ki totalmente oculto.', desc: 'Deslocamento instantâneo até a assinatura de Ki localizada.' },
  { id: 'KI-10', system: 'Ki', sub: 'Utilidade & Selo', stage: 'Mafuba (Onda de Contenção)', rank: 'Selo', cost: 'Consome energia vital e requer recipiente com talismã.', limit: 'Pode ser revertida por um oponente muito atento.', desc: 'Aprisiona alvos imortais ou superiores dentro de um recipiente selado.' },
  { id: 'KI-11', system: 'Ki', sub: 'Multiplicador', stage: 'Kaio-ken (x2 → x20)', rank: 'Risco', cost: 'Multiplica o poder mas destrói fibras musculares em excesso.', limit: 'Sem controle de Ki perfeito, rasga o próprio corpo.', desc: 'Aura vermelha que multiplica força, velocidade e sentidos instantaneamente.' },
  { id: 'KI-12', system: 'Ki', sub: 'Transformação', stage: 'Super Saiyajin (1 / 2 / 3)', rank: 'Lendária', cost: 'SSJ3 drena Ki brutalmente e reduz tempo útil.', limit: 'Gatilho emocional e linhagem compatível.', desc: 'Saltos exponenciais de poder, velocidade e aura dourada em três estágios clássicos.' },
  { id: 'KI-13', system: 'Ki', sub: 'Transformação Divina', stage: 'Super Saiyajin Deus & Blue', rank: 'Divina', cost: 'Exige contenção absoluta de Ki para não vazar.', limit: 'Mudanças bruscas reduzem o rendimento sem treino divino.', desc: 'Substitui o Ki mortal por Ki Divino calmo e de altíssima eficiência.' },
  { id: 'KI-14', system: 'Ki', sub: 'Ápice Divino', stage: 'Instinto Superior (Presságio / Completo)', rank: 'Anjo', cost: 'Coração completamente sereno; desgaste muscular extremo ao manter.', limit: 'Emoções fortes quebram a fluidez automática do corpo.', desc: 'O corpo desvia e contra-ataca de modo autônomo sem depender do pensamento consciente.' },
  { id: 'KI-15', system: 'Ki', sub: 'Ápice Divino', stage: 'Ultra Ego (Hakai)', rank: 'Destruição', cost: 'Converte dano recebido em crescimento — risco real de colapso.', limit: 'Exige mentalidade pura de destruição e tolerância à dor extrema.', desc: 'Quanto mais luta e apanha, mais elevado fica o poder de destruição do usuário.' }
];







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


/** Marca na barra do polegar a aba aberta (chamado sempre que a aba troca). */
function mobProSyncThumbBar(tabId) {
  const bar = document.getElementById('mob-thumb-bar');
  if (!bar || !bar.querySelectorAll) return;
  bar.querySelectorAll('button').forEach(b => {
    const on = b.dataset.mobtab === tabId;
    b.classList.toggle('mob-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}

function mobProEnsureThumbBar() {
  if (typeof document === 'undefined' || !document.body) return false;
  let bar = document.getElementById('mob-thumb-bar');
  if (!mobProState.showThumbBar) { if (bar && bar.remove) bar.remove(); return false; }
  if (!bar) {
    bar = document.createElement('nav');
    bar.id = 'mob-thumb-bar';
    bar.setAttribute('aria-label', 'Navegação rápida mobile');
    const items = [
      ['jogar', 'swords', 'Jogar'],
      ['mundo', 'map', 'Mundo'],
      ['tripulacao', 'anchor', 'Bando'],
      ['codex', 'book-open', 'Códex'],
      ['banco', 'database', 'Banco']
    ];
    bar.innerHTML = items.map(([id, ico, lbl]) =>
      `<button type="button" data-mobtab="${id}" aria-label="${lbl}"><i data-lucide="${ico}" class="w-4 h-4" aria-hidden="true"></i><span>${lbl}</span></button>`
    ).join('');
    document.body.appendChild(bar);
    bar.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => jumpToTab(btn.dataset.mobtab));
    });
    document.body.classList.add('mob-thumb-on');
    mobProSyncThumbBar('jogar');
  }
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



// ============================================================================
// ECONOMIA, MAPA, LEITURA E CRÔNICA: funções das telas
// ============================================================================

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
  const sea = (state.meta && state.meta.sea) || 'East Blue';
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


// Bloco 8: Modo Jogador Limpo vs. Modo Mestre + Modal de Atalhos (?)
let playerCleanMode = false;
function togglePlayerCleanMode(forceVal) {
  playerCleanMode = typeof forceVal === 'boolean' ? forceVal : !playerCleanMode;
  if (typeof document !== 'undefined' && document.body && document.body.classList) {
    document.body.classList.toggle('player-clean-mode', playerCleanMode);
  }
  return playerCleanMode;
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
      <div><strong>Alt + 0:</strong> Abrir o Banco</div>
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
  const sea = m.sea || 'East Blue';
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
  const origins = ['forja antiga do East Blue', 'oficina clandestina de porto', 'naufrágio não mapeado', 'tradição oral passada entre mestres'];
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
  const light = phase === 'Madrugada' ? 'lampiões baixos e sombras longas' : phase === 'Manhã' ? 'luz fria rasgando a neblina' : phase === 'Noite' ? 'reflexos dourados na água escura' : 'sol direto sobre madeira e pedra';
  return `[${phase} · ${w}] Em ${m.name || 'porto desconhecido'}, ${light}. O ar traz ${lore.layer2Details.smell}, enquanto ${lore.layer2Details.sound}.`;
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


// =========================================================
// SISTEMAS DE PODER DOS 12 UNIVERSOS (Mundo Único · v6.1)
// =========================================================
// Dados puros consumidos por UVP_POWER_ENGINE (11-expansion-engines-v6.js).
// Cada universo do mundo único traz UM sistema de poder (a "afinidade" do jogador).
// A Akuma no Mi é um sistema à parte, combinável com qualquer afinidade.
// Quem afeta quem é decidido pela NATUREZA da energia (POWER_NATURES), nunca por
// uma trava de "um poder anula o outro". Anulações são específicas e nomeadas
// (POWER_NULLIFIERS) e nunca desfazem dano físico já aplicado.

/** Naturezas de energia: base da regra de interação entre poderes. */
const POWER_NATURES = Object.freeze({
  ESPIRITO: Object.freeze({ label: 'Espírito / Vontade', note: 'Força da alma e da vontade. Toca o que é imaterial: maldições, intangibilidade e entidades de energia.' }),
  VITAL: Object.freeze({ label: 'Energia Vital', note: 'Energia do próprio corpo (aura, ki, fôlego). Reforça golpes; alcança o imaterial só em parte.' }),
  NATUREZA: Object.freeze({ label: 'Força da Natureza', note: 'Elementos do mundo moldados por técnica (fogo, vento, raio, terra, água). Segue o ciclo elemental.' }),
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

/** Ciclo elemental: cada elemento vence o seguinte (×1.25) e perde para o anterior (×0.75). */
const POWER_ELEMENT_CYCLE = Object.freeze(['fogo', 'vento', 'raio', 'terra', 'agua']);

/** Corpos especiais do alvo e quem consegue tocá-los. */
const POWER_BODY_RULES = Object.freeze({
  intangivel: Object.freeze({ label: 'Corpo intangível (Logia)', touchedBy: Object.freeze(['ESPIRITO']), elementCounter: true, note: 'Só vontade/espírito (Haki, Reiatsu) toca o corpo; um elemento que vence o da Logia também acerta.' }),
  maldito: Object.freeze({ label: 'Entidade amaldiçoada', touchedBy: Object.freeze(['ESPIRITO', 'MALDICAO', 'VITAL', 'ARCANO']), elementCounter: false, note: 'Segue a matriz de natureza: espírito vence, vital e arcano afetam em parte, o resto não toca.' })
});

/** Anulações específicas. Nenhuma é universal e nenhuma desfaz dano físico já aplicado. */
const POWER_NULLIFIERS = Object.freeze({
  kairouseki: Object.freeze({ label: 'Kairouseki / água do mar', cancelsSystems: Object.freeze(['akuma_no_mi']), cancelsNatures: Object.freeze([]), note: 'Desliga a Akuma no Mi enquanto houver contato. Não afeta outros sistemas.' }),
  anti_magia: Object.freeze({ label: 'Anti-Magia', cancelsSystems: Object.freeze([]), cancelsNatures: Object.freeze(['ARCANO']), note: 'Corta técnica de mana ativa. Não corta vontade, chakra, aura nem maldição.' }),
  selo_shinobi: Object.freeze({ label: 'Selo Shinobi', cancelsSystems: Object.freeze(['chakra']), cancelsNatures: Object.freeze(['MALDICAO']), note: 'Sela reserva de chakra e contém maldições. Exige preparo e contato.' }),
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
 * Poder = 1 afinidade (um dos 12 sistemas) OU 1 Akuma no Mi + 1 afinidade.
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
    fruta_e_afinidade: Object.freeze({ label: '1 Akuma no Mi + 1 afinidade', fruit: true }),
    so_afinidade: Object.freeze({ label: 'Só 1 afinidade (sem fruta)', fruit: false })
  })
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

// =========================================================
// RANK ÚNICO E → SSS (Pacote R)
// Uma escala só (RANK_TIERS, módulo 01) para itens, técnicas, habilidades e frutas.
// O rank sai dos números de cada coisa por uma regra só (pontuação 0–100 → faixa) e
// muda o jogo: preço dentro da faixa do rank, peso no loot e no sorteio, choque de
// ranks no combate e ritmo de maestria da fruta.
// =========================================================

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

/** Rank de uma técnica de poder (POWER_SYSTEMS_12 e Akuma no Mi). */
function techniqueRank(tech) {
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

/** Preço dentro da faixa do rank a partir de um número 0–1 (sorteio do PRNG do contexto). */
function priceInRankBand(kind, rank, t) {
  const band = RANK_RULES.priceBand[kind] && RANK_RULES.priceBand[kind][rank];
  if (!band) return 0;
  const f = Math.max(0, Math.min(0.999, Number(t) || 0));
  return Math.round(band[0] + (band[1] - band[0]) * f);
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
    typeof JUTSUS_CANON_CORE !== 'undefined' ? JUTSUS_CANON_CORE : [],
    typeof JUJUTSU_CATALOG_RAW !== 'undefined' ? JUJUTSU_CATALOG_RAW : [],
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

const POWER_TUNING = Object.freeze({
  xpPerTechniqueUse: 6,
  xpPerTrainingScene: 20,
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
const POWER_SYSTEMS_12 = Object.freeze([
  Object.freeze({
    id: 'haki', universe: 'One Piece', tradition: 'pirata_grand_sea', label: 'Haki', nature: 'ESPIRITO', resource: 'Vontade',
    summary: 'Força de vontade tornada poder: ler intenções, endurecer o corpo e impor a presença.', mainAxis: 'HT',
    axes: Object.freeze({ PD: 1, HT: 1, EI: 1, RV: 0, IP: 0 }),
    weakness: 'Cansa a mente; pânico e exaustão apagam a vontade.',
    techniques: Object.freeze([
      _pw('HAK-01', 'Presença Observadora', 1, 8, 'percepcao', 0, 'Sente vozes e intenções próximas.'),
      _pw('HAK-02', 'Revestimento Leve', 1, 10, 'ataque', 11, 'Película invisível que toca o imaterial no ponto de impacto.'),
      _pw('HAK-03', 'Leitura de Intenção', 2, 12, 'percepcao', 0, 'Antecipa o próximo golpe do alvo.'),
      _pw('HAK-04', 'Endurecimento', 2, 14, 'ataque', 14, 'Membro ou arma enegrecidos e mais duros.'),
      _pw('HAK-05', 'Rajada do Rei', 3, 20, 'controle', 4, 'Pressão de vontade que derruba quem tem vontade fraca.', { status: 'atordoado' }),
      _pw('HAK-06', 'Emissão (Ryuo)', 3, 18, 'ataque', 20, 'A vontade passa pela pele e fere por dentro.'),
      _pw('HAK-07', 'Vislumbre do Futuro', 4, 24, 'percepcao', 0, 'Vê o golpe segundos antes de ele existir.'),
      _pw('HAK-08', 'Destruição Interna', 4, 26, 'ataque', 26, 'Impacto que explode por dentro da defesa.'),
      _pw('HAK-09', 'Revestimento do Rei', 5, 32, 'ataque', 30, 'Vontade de conquistador envolvendo o golpe sem tocar.')
    ])
  }),
  Object.freeze({
    id: 'chakra', universe: 'Naruto', tradition: 'shinobi_selos', label: 'Chakra / Ninjutsu', nature: 'NATUREZA', resource: 'Chakra',
    summary: 'Energia física e espiritual moldada em selos, clones e transformações elementais.', mainAxis: 'EI',
    axes: Object.freeze({ PD: 0, HT: 1, EI: 1, RV: 0, IP: 1 }),
    weakness: 'Esgota a reserva; selos podem bloquear o fluxo. Não toca maldições.',
    techniques: Object.freeze([
      _pw('CHK-01', 'Passo nas Águas', 1, 6, 'mobilidade', 0, 'Chakra nos pés para andar em água e paredes.'),
      _pw('CHK-02', 'Clone de Sombra', 1, 12, 'suporte', 0, 'Cópias sólidas que dividem a energia do usuário.'),
      _pw('CHK-11', 'Kunai de Chakra', 1, 8, 'ataque', 11, 'Lâmina arremessada com chakra no fio.'),
      _pw('CHK-03', 'Bola de Fogo', 2, 14, 'ataque', 16, 'Liberação de fogo pela boca.', { element: 'fogo' }),
      _pw('CHK-04', 'Lâmina de Vento', 2, 14, 'ataque', 15, 'Corte de ar comprimido.', { element: 'vento' }),
      _pw('CHK-05', 'Muralha de Terra', 2, 12, 'defesa', 10, 'Parede de rocha erguida do chão.', { element: 'terra' }),
      _pw('CHK-06', 'Dragão d\'Água', 3, 18, 'ataque', 20, 'Torrente em forma de dragão.', { element: 'agua' }),
      _pw('CHK-07', 'Corte Relâmpago', 3, 20, 'ataque', 22, 'Mão envolta em raio que perfura.', { element: 'raio' }),
      _pw('CHK-08', 'Esfera Espiral', 3, 18, 'ataque', 21, 'Chakra girando comprimido na palma.'),
      _pw('CHK-12', 'Tempestade dos Cinco Elementos', 5, 32, 'ataque', 30, 'Todas as naturezas dominadas num só ataque.'),
      _pw('CHK-09', 'Selo de Contenção', 4, 22, 'anulacao', 0, 'Sela reserva de chakra ou contém uma maldição.', { nullifier: 'selo_shinobi' }),
      _pw('CHK-10', 'Modo Sábio do Mar', 5, 30, 'suporte', 0, 'Absorve energia natural; sentidos e força no ápice.', { axesBoost: Object.freeze({ PD: 1, HT: 1 }) })
    ])
  }),
  Object.freeze({
    id: 'energia_amaldicoada', universe: 'Jujutsu Kaisen', tradition: 'feiticaria_maldicoes', label: 'Energia Amaldiçoada', nature: 'MALDICAO', resource: 'Energia Amaldiçoada',
    summary: 'Emoções negativas refinadas em reforço, técnicas inatas, votos e domínios.', mainAxis: 'EI',
    axes: Object.freeze({ PD: 1, HT: 0, EI: 1, RV: 1, IP: 0 }),
    weakness: 'Votos quebrados cobram caro; espírito forte (Haki, Reiatsu) fere maldições.',
    techniques: Object.freeze([
      _pw('JJK-01', 'Reforço Amaldiçoado', 1, 8, 'ataque', 10, 'Energia ao redor dos punhos e armas.'),
      _pw('JJK-02', 'Visão de Maldições', 1, 6, 'percepcao', 0, 'Enxerga maldições e resíduos de energia.'),
      _pw('JJK-03', 'Técnica Inata', 2, 16, 'ataque', 18, 'Feitiço gravado no corpo desde o nascimento.'),
      _pw('JJK-04', 'Talismã de Barreira', 2, 12, 'defesa', 10, 'Cortina que esconde e protege uma área.'),
      _pw('JJK-05', 'Voto Vinculante', 3, 10, 'suporte', 0, 'Aceita uma restrição para ganhar força agora.', { axesBoost: Object.freeze({ PD: 1 }) }),
      _pw('JJK-06', 'Lampejo Negro', 3, 20, 'ataque', 24, 'Impacto e energia no mesmo instante; raro e imprevisível.'),
      _pw('JJK-07', 'Técnica Reversa', 4, 24, 'cura', 0, 'Energia positiva que regenera o corpo.', { heal: 20 }),
      _pw('JJK-08', 'Expansão de Domínio', 5, 34, 'ataque', 30, 'Território próprio onde a técnica sempre acerta.', { sureHit: true })
    ])
  }),
  Object.freeze({
    id: 'mana', universe: 'Black Clover', tradition: 'grimorio_arcano', label: 'Mana / Grimório', nature: 'ARCANO', resource: 'Mana',
    summary: 'Mana conduzida por um grimório de afinidade única, com feitiços de ataque, cura e barreira.', mainAxis: 'EI',
    axes: Object.freeze({ PD: 0, HT: 0, EI: 2, RV: 0, IP: 1 }),
    weakness: 'Anti-Magia corta a mana ativa; sem o grimório os feitiços perdem forma.',
    techniques: Object.freeze([
      _pw('MAN-01', 'Pele de Mana', 1, 6, 'defesa', 6, 'Mana envolvendo o corpo contra impactos leves.'),
      _pw('MAN-02', 'Zona de Mana', 1, 8, 'percepcao', 0, 'Sente mana ao redor e a direção de feitiços.'),
      _pw('MAN-03', 'Projétil de Afinidade', 1, 10, 'ataque', 15, 'Disparo do elemento do grimório.'),
      _pw('MAN-04', 'Lâmina Encantada', 2, 12, 'ataque', 14, 'Arma revestida de mana cortante.'),
      _pw('MAN-05', 'Cúpula de Proteção', 2, 14, 'defesa', 12, 'Barreira mágica para o grupo.'),
      _pw('MAN-06', 'Feitiço de Cura', 3, 16, 'cura', 0, 'Fecha ferimentos não permanentes.', { heal: 16 }),
      _pw('MAN-07', 'Armadilha Rúnica', 3, 16, 'controle', 10, 'Círculo que prende quem pisar.', { status: 'preso' }),
      _pw('MAN-08', 'Fragmento Anti-Magia', 4, 20, 'anulacao', 18, 'Lâmina que corta feitiços ativos.', { nullifier: 'anti_magia' }),
      _pw('MAN-09', 'Feitiço Composto', 4, 24, 'ataque', 25, 'Dois elementos fundidos num só ataque.'),
      _pw('MAN-10', 'Página Proibida', 5, 32, 'ataque', 30, 'Feitiço de última página com custo de vida.', { selfDamage: 10 })
    ])
  }),
  Object.freeze({
    id: 'reiatsu', universe: 'Bleach', tradition: 'laminas_almas', label: 'Reiatsu / Lâmina Espiritual', nature: 'ESPIRITO', resource: 'Reiatsu',
    summary: 'Pressão espiritual canalizada numa lâmina com nome e vontade próprios.', mainAxis: 'PD',
    axes: Object.freeze({ PD: 1, HT: 1, EI: 1, RV: 0, IP: 0 }),
    weakness: 'A lâmina exige diálogo e respeito; quebrar a arma fere o espírito.',
    techniques: Object.freeze([
      _pw('REI-01', 'Passo Relâmpago', 1, 8, 'mobilidade', 0, 'Deslocamento instantâneo por pressão espiritual.'),
      _pw('REI-02', 'Pressão Espiritual', 1, 8, 'controle', 2, 'Peso no ar que trava os mais fracos.', { status: 'hesitante' }),
      _pw('REI-03', 'Corte da Lâmina Selada', 1, 10, 'ataque', 12, 'Esgrima pura com reiatsu na lâmina.'),
      _pw('REI-04', 'Kidō de Ligação', 2, 12, 'controle', 6, 'Feitiço de amarras espirituais.', { status: 'preso' }),
      _pw('REI-05', 'Liberação (Shikai)', 3, 18, 'ataque', 22, 'A lâmina revela sua forma e habilidade.'),
      _pw('REI-06', 'Kidō de Destruição', 3, 18, 'ataque', 20, 'Rajada espiritual recitada.'),
      _pw('REI-07', 'Máscara Interior', 4, 26, 'suporte', 0, 'Poder vazio contido por segundos.', { axesBoost: Object.freeze({ PD: 1, HT: 1 }), selfDamage: 6 }),
      _pw('REI-08', 'Liberação Final (Bankai)', 5, 34, 'ataque', 32, 'A forma completa da lâmina; exaure o espírito.')
    ])
  }),
  Object.freeze({
    id: 'nen', universe: 'Hunter x Hunter', tradition: 'cacadores_nen', label: 'Nen', nature: 'VITAL', resource: 'Aura',
    summary: 'Aura da força vital controlada pelos princípios básicos e expressa numa habilidade pessoal.', mainAxis: 'EI',
    axes: Object.freeze({ PD: 1, HT: 0, EI: 1, RV: 1, IP: 0 }),
    weakness: 'Aura fechada (Zetsu) deixa o corpo sem defesa; votos quebrados apagam a habilidade.',
    techniques: Object.freeze([
      _pw('NEN-01', 'Ten (Manto)', 1, 4, 'defesa', 6, 'Aura presa ao corpo como armadura leve.'),
      _pw('NEN-02', 'Zetsu (Silêncio)', 1, 2, 'mobilidade', 0, 'Fecha a aura e some da percepção.', { nullifier: 'zetsu', selfOnly: true }),
      _pw('NEN-03', 'Ren (Explosão)', 1, 10, 'ataque', 12, 'Aura ampliada em ataque e defesa.'),
      _pw('NEN-04', 'Gyo (Olhar)', 2, 6, 'percepcao', 0, 'Aura nos olhos revela truques ocultos.'),
      _pw('NEN-05', 'Ko (Golpe Total)', 3, 22, 'ataque', 26, 'Toda a aura num ponto; o resto do corpo fica nu.'),
      _pw('NEN-06', 'En (Campo)', 3, 16, 'percepcao', 0, 'Esfera de aura que sente tudo dentro dela.'),
      _pw('NEN-07', 'Hatsu Pessoal', 4, 24, 'ataque', 24, 'Habilidade única da categoria do usuário.'),
      _pw('NEN-08', 'Voto e Limitação', 4, 8, 'suporte', 0, 'Regra autoimposta que multiplica o poder.', { axesBoost: Object.freeze({ PD: 1, EI: 1 }) }),
      _pw('NEN-09', 'Shu (Aura na Arma)', 2, 10, 'ataque', 15, 'Aura estendida a uma lâmina ou objeto empunhado.')
    ])
  }),
  Object.freeze({
    id: 'respiracao', universe: 'Demon Slayer', tradition: 'respiracao_forja', label: 'Respiração', nature: 'VITAL', resource: 'Fôlego',
    summary: 'Respiração total que leva o corpo humano ao limite em formas de espada.', mainAxis: 'PD',
    axes: Object.freeze({ PD: 1, HT: 2, EI: 0, RV: 0, IP: 0 }),
    weakness: 'Pulmões feridos cortam a técnica; a Marca encurta a vida.',
    techniques: Object.freeze([
      _pw('RES-01', 'Concentração Total', 1, 6, 'suporte', 0, 'Respiração constante, até dormindo.', { axesBoost: Object.freeze({ HT: 1 }) }),
      _pw('RES-02', 'Primeira Forma da Água', 1, 10, 'ataque', 12, 'Corte horizontal fluido.', { element: 'agua' }),
      _pw('RES-03', 'Forma do Trovão', 2, 14, 'ataque', 17, 'Investida num só passo.', { element: 'raio' }),
      _pw('RES-04', 'Forma da Chama', 2, 14, 'ataque', 17, 'Golpe largo e ardente.', { element: 'fogo' }),
      _pw('RES-05', 'Forma do Vento', 3, 18, 'ataque', 20, 'Rajadas cortantes em sequência.', { element: 'vento' }),
      _pw('RES-06', 'Forma da Rocha', 3, 18, 'defesa', 16, 'Postura pesada que aguenta o impacto.', { element: 'terra' }),
      _pw('RES-07', 'Marca do Caçador', 4, 24, 'suporte', 0, 'Febre de combate que dobra a força.', { axesBoost: Object.freeze({ PD: 1, HT: 1 }), selfDamage: 8 }),
      _pw('RES-08', 'Mundo Transparente', 5, 28, 'percepcao', 0, 'Vê músculos e intenção do adversário.')
    ])
  }),
  Object.freeze({
    id: 'ki', universe: 'Dragon Ball', tradition: 'artes_marciais_ki', label: 'Ki', nature: 'VITAL', resource: 'Ki',
    summary: 'Energia interior disparada em rajadas, voo e transformações de batalha.', mainAxis: 'PD',
    axes: Object.freeze({ PD: 2, HT: 1, EI: 0, RV: 0, IP: 0 }),
    weakness: 'Rajadas grandes esvaziam o corpo; ki aparente denuncia a posição.',
    techniques: Object.freeze([
      _pw('KIX-01', 'Sentir Ki', 1, 4, 'percepcao', 0, 'Lê força e posição pelo ki.'),
      _pw('KIX-02', 'Rajada de Ki', 1, 8, 'ataque', 11, 'Disparo rápido da palma.'),
      _pw('KIX-03', 'Voo Curto', 2, 10, 'mobilidade', 0, 'Flutua e salta sobre o mar por instantes.'),
      _pw('KIX-04', 'Onda Concentrada', 2, 16, 'ataque', 19, 'Feixe carregado nas mãos.'),
      _pw('KIX-05', 'Disco Cortante', 3, 16, 'ataque', 20, 'Disco fino de ki que corta quase tudo.'),
      _pw('KIX-06', 'Explosão de Aura', 3, 18, 'defesa', 14, 'Onda que afasta tudo ao redor.'),
      _pw('KIX-07', 'Punho Multiplicado', 4, 24, 'suporte', 0, 'Multiplica o ki por segundos; o corpo paga depois.', { axesBoost: Object.freeze({ PD: 2 }), selfDamage: 10 }),
      _pw('KIX-08', 'Esfera de Energia Coletiva', 5, 34, 'ataque', 32, 'Ki emprestado de tudo ao redor; carga lenta.')
    ])
  }),
  Object.freeze({
    id: 'ferro_negro', universe: 'Berserk', tradition: 'ferro_cicatriz', label: 'Vontade de Ferro', nature: 'FISICO', resource: 'Fúria',
    summary: 'Sem magia: aço pesado, resistência à dor e uma fúria que se recusa a cair.', mainAxis: 'RV',
    axes: Object.freeze({ PD: 2, HT: 0, EI: 0, RV: 2, IP: 0 }),
    weakness: 'Não toca o imaterial sem arma consagrada; a fúria desgasta o corpo para sempre.',
    techniques: Object.freeze([
      _pw('FER-01', 'Lâmina Massiva', 1, 8, 'ataque', 14, 'Golpe de espada grande que esmaga defesa.'),
      _pw('FER-02', 'Ignorar a Dor', 1, 6, 'suporte', 0, 'Continua lutando ferido.', { axesBoost: Object.freeze({ RV: 1 }) }),
      _pw('FER-03', 'Braço de Canhão', 2, 12, 'ataque', 18, 'Prótese com disparo à queima-roupa.'),
      _pw('FER-04', 'Virote em Rajada', 2, 10, 'ataque', 13, 'Besta de repetição presa ao braço.'),
      _pw('FER-05', 'Instinto da Marca', 3, 8, 'percepcao', 0, 'A marca sangra quando maldições se aproximam.'),
      _pw('FER-06', 'Arma Consagrada', 3, 14, 'suporte', 0, 'Aço banhado em sal e prece: passa a ferir maldições em parte.', { natureOverride: 'VITAL' }),
      _pw('FER-07', 'Armadura da Fúria', 4, 26, 'suporte', 0, 'Armadura que ignora limites; quebra ossos de quem veste.', { axesBoost: Object.freeze({ PD: 2, RV: 1 }), selfDamage: 12 }),
      _pw('FER-08', 'Último de Pé', 5, 30, 'ataque', 30, 'Massacre sem pausa enquanto houver fôlego.')
    ])
  }),
  Object.freeze({
    id: 'alquimia', universe: 'Fullmetal Alchemist', tradition: 'alquimia_troca', label: 'Alquimia', nature: 'MATERIA', resource: 'Concentração',
    summary: 'Compreender, decompor e reconstruir a matéria pela troca equivalente.', mainAxis: 'IP',
    axes: Object.freeze({ PD: 0, HT: 0, EI: 1, RV: 1, IP: 2 }),
    weakness: 'Sem material não há troca; não cria vida e não toca a alma.',
    techniques: Object.freeze([
      _pw('ALQ-01', 'Círculo de Transmutação', 1, 8, 'suporte', 0, 'Molda o material ao redor.'),
      _pw('ALQ-02', 'Lança do Chão', 1, 10, 'ataque', 12, 'Pedra arrancada do solo em ponta.', { element: 'terra' }),
      _pw('ALQ-03', 'Reparo Instantâneo', 2, 10, 'suporte', 0, 'Conserta casco ou arma na hora.', { repair: 10 }),
      _pw('ALQ-04', 'Muralha Alquímica', 2, 12, 'defesa', 12, 'Parede erguida do convés ou da rocha.'),
      _pw('ALQ-05', 'Faísca de Ar', 3, 16, 'ataque', 20, 'Rearranja o ar e acende com um estalo.', { element: 'fogo' }),
      _pw('ALQ-06', 'Desmontar Arma', 3, 14, 'controle', 8, 'Decompõe a arma do inimigo.', { status: 'desarmado' }),
      _pw('ALQ-07', 'Transmutação sem Círculo', 4, 22, 'ataque', 24, 'Bater palmas e transmutar sem desenhar.'),
      _pw('ALQ-08', 'Pedra de Catálise', 5, 30, 'ataque', 30, 'Amplifica a troca além do limite; custo físico.', { selfDamage: 8 }),
      _pw('ALQ-09', 'Estacas de Pedra', 2, 12, 'ataque', 15, 'Fileira de estacas erguidas do chão até o alvo.', { element: 'terra' })
    ])
  }),
  Object.freeze({
    id: 'fator_mutante', universe: 'X-Men / Marvel', tradition: 'linhagem_mutante', label: 'Fator Mutante', nature: 'BIOLOGICO', resource: 'Vigor Genético',
    summary: 'Gene desperto que dá ao corpo um dom único: regenerar, sentir, atrair metal ou ler mentes.', mainAxis: 'RV',
    axes: Object.freeze({ PD: 1, HT: 1, EI: 0, RV: 2, IP: 0 }),
    weakness: 'É o próprio corpo: cansa e adoece como ele. Não pode ser anulado por técnica.',
    techniques: Object.freeze([
      _pw('MUT-01', 'Fator de Cura', 1, 8, 'cura', 0, 'Feridas leves fecham sozinhas.', { heal: 12 }),
      _pw('MUT-02', 'Sentidos Aguçados', 1, 4, 'percepcao', 0, 'Olfato e audição de predador.'),
      _pw('MUT-03', 'Garras Ósseas', 1, 10, 'ataque', 12, 'Lâminas que saem dos punhos.'),
      _pw('MUT-04', 'Rajada Óptica', 2, 14, 'ataque', 17, 'Feixe de força pelos olhos.'),
      _pw('MUT-05', 'Magnetismo', 3, 18, 'controle', 14, 'Atrai e arremessa metal; desarma marinheiros.', { status: 'desarmado' }),
      _pw('MUT-06', 'Toque Mental', 3, 16, 'controle', 6, 'Lê e embaralha pensamentos próximos.', { status: 'confuso' }),
      _pw('MUT-07', 'Pele Metálica', 4, 22, 'defesa', 20, 'Corpo coberto de metal orgânico.'),
      _pw('MUT-08', 'Despertar Ômega', 5, 32, 'ataque', 30, 'O gene no máximo; o corpo arde depois.', { selfDamage: 10 }),
      _pw('MUT-09', 'Carga Cinética', 4, 20, 'ataque', 24, 'Energia acumulada num objeto e liberada no impacto.')
    ])
  }),
  Object.freeze({
    id: 'arsenal_vigilante', universe: 'DC / Vertigo', tradition: 'vigilantes_sombras', label: 'Arsenal do Vigilante', nature: 'TECNICO', resource: 'Preparo',
    summary: 'Treino de detetive, equipamento de precisão e, nos becos mais escuros, ocultismo de pacto.', mainAxis: 'IP',
    axes: Object.freeze({ PD: 1, HT: 1, EI: 1, RV: 0, IP: 1 }),
    weakness: 'Depende de munição, manutenção e preparo; o ocultismo sempre cobra o pacto.',
    techniques: Object.freeze([
      _pw('VIG-01', 'Investigação de Cena', 1, 4, 'percepcao', 0, 'Pistas que outros não veem.'),
      _pw('VIG-02', 'Gancho e Corda', 1, 6, 'mobilidade', 0, 'Sobe mastros e telhados num disparo.'),
      _pw('VIG-03', 'Bomba de Fumaça', 2, 8, 'controle', 0, 'Some no meio da briga.', { status: 'cego' }),
      _pw('VIG-04', 'Bumerangue Afiado', 1, 8, 'ataque', 11, 'Projétil que volta à mão.'),
      _pw('VIG-05', 'Plano de Contingência', 3, 12, 'suporte', 0, 'Já tinha uma resposta para esse poder.', { axesBoost: Object.freeze({ IP: 1, EI: 1 }) }),
      _pw('VIG-06', 'Traje Blindado', 3, 16, 'defesa', 18, 'Armadura de placas e tecido resistente.'),
      _pw('VIG-07', 'Selo Ocultista', 4, 20, 'ataque', 20, 'Pacto de beco: fere maldições em parte.', { natureOverride: 'ARCANO' }),
      _pw('VIG-08', 'Protocolo Final', 5, 28, 'ataque', 28, 'Todo o arsenal num único ataque coordenado.'),
      _pw('VIG-09', 'Dardos Táticos', 2, 10, 'ataque', 15, 'Rajada de dardos com ponta de aço contra pontos fracos.')
    ])
  })
]);

/** Akuma no Mi: sistema próprio, combinável com qualquer afinidade. Natureza depende do tipo da fruta. */
const AKUMA_POWER_SYSTEM = Object.freeze({
  id: 'akuma_no_mi', universe: 'One Piece', tradition: 'pirata_grand_sea', label: 'Akuma no Mi', resource: 'Vigor da Fruta',
  summary: 'Uma fruta, um poder para a vida inteira, em troca do mar.', mainAxis: 'PD',
  weakness: 'Kairouseki e água do mar desligam a fruta e tiram a força do corpo.',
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

// =========================================================
// NPCs DO MUNDO — Pacote N (modelo híbrido)
// Fonte: docs/lore/personagens-das-obras.md (seções 2 a 5) e
// docs/lore/doze-universos-e-tripulacao.md (seções 8.1 a 8.5).
// O banco (NPC_BANK) reúne os personagens das obras e os originais do mundo; o gerador
// (rollProceduralNpc) cria o resto: cerca de 70% civis com profissão e 30% combatentes com
// Classe/Subclasse, afinidade da tradição da ilha e rank da faixa da região. Tudo aqui é dado ou
// função pura; quem grava NPC conhecido no save é o UVP_NPC_ENGINE (módulo 11), por transação.
// =========================================================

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
 * Catálogo das obras (personagens-das-obras.md, seção 2), por universo, na ordem de CULTURES.
 * Linha: [nome, gênero, Classe/Subclasse | 'Civil:profissão' | 'Entidade:tipo', afinidade, estágio,
 *         rank, região-base, papel no mundo, extra]
 * afinidade: id de POWER_SYSTEMS_12, 'akuma:Tipo', 'akuma:Tipo+haki' ou '' (nenhuma).
 * extra: place (onde mora), body (raça ou corpo), bandException, sealed, strawHat {joinsAt, startPlace}.
 */
const CANON_FIGURE_ROWS = Object.freeze([
  // 2.1 One Piece
  [0, 'Buggy', 'm', 'Capitão/Carismático', 'akuma:Paramecia', 2, 'C', 'East Blue', 'Palhaço pirata barulhento que domina vilas costeiras.'],
  [0, 'Kuro', 'm', 'Combatente/Lutador', '', 0, 'C', 'East Blue', 'Ex-pirata escondido como mordomo, planejando um golpe.'],
  [0, 'Don Krieg', 'm', 'Capitão/Estrategista', '', 0, 'C', 'East Blue', 'Frota grande, coragem pequena; arma até os dentes.'],
  [0, 'Arlong', 'm', 'Capitão/Duelista', '', 0, 'B', 'East Blue', 'Homem-peixe vindo da Ilha dos Homens-Peixe; tirano de uma ilha do East Blue.', { body: 'homem-peixe', place: 'topo do East Blue', bandException: 'tirano_local' }],
  [0, 'Tashigi', 'f', 'Combatente/Espadachim', 'haki', 1, 'C', 'Grand Line', 'Sargento que caça espadas famosas das mãos erradas.', { place: 'entrada da Grand Line', tags: ['marinha'] }],
  [0, 'Smoker', 'm', 'Capitão/Duelista', 'akuma:Logia+haki', 3, 'A', 'Grand Line', 'Caçador de piratas da Marinha na porta da Grand Line.', { tags: ['marinha'] }],
  [0, 'Crocodile', 'm', 'Capitão/Estrategista', 'akuma:Logia', 4, 'S', 'Grand Line', 'Corsário do governo que conspira por um reino do deserto.', { tags: ['governo'] }],
  [0, 'Enel', 'm', 'Capitão/Carismático', 'akuma:Logia', 4, 'S', 'Ilhas do Céu', 'Se diz deus de uma ilha do céu e ouve tudo o que se fala nela.'],
  [0, 'Jinbe', 'm', 'Timoneiro/Piloto de Tempestade', 'haki', 4, 'A', 'Ilha dos Homens-Peixe', 'Mestre de caratê de homem-peixe, respeitado nos dois lados da Red Line.', { body: 'homem-peixe', strawHat: { joinsAt: 23, startPlace: 'Ilha dos Homens-Peixe' } }],
  [0, 'Bartholomew Kuma', 'm', 'Combatente/Brutamontes', 'akuma:Paramecia', 4, 'S', 'Grand Line', 'Gigante calado que serve ao governo por motivos ocultos.', { tags: ['governo'] }],
  [0, 'Trafalgar Law', 'm', 'Capitão/Estrategista', 'akuma:Paramecia+haki', 4, 'S', 'Grand Line', 'Cirurgião pirata frio, sempre com um plano longo.'],
  [0, 'Eustass Kid', 'm', 'Capitão/Duelista', 'akuma:Paramecia+haki', 4, 'S', 'Grand Line', 'Capitão violento que atrai metal e briga.'],
  [0, 'Marco', 'm', 'Médico/Curandeiro Arcano', 'akuma:Zoan+haki', 5, 'SS', 'Novo Mundo', 'Médico de uma ilha do Novo Mundo; ave de fogo que regenera.'],
  [0, 'Dracule Mihawk', 'm', 'Combatente/Espadachim', 'haki', 5, 'SSS', 'Novo Mundo', 'O maior espadachim; vive sozinho num castelo em ruínas.'],
  [0, 'Monkey D. Garp', 'm', 'Combatente/Lutador', 'haki', 5, 'SSS', 'Novo Mundo', 'Vice-almirante lendário que recusa promoção.', { place: 'QG da Marinha', tags: ['marinha'] }],
  [0, 'Shanks', 'm', 'Capitão/Duelista', 'haki', 5, 'SSS', 'Novo Mundo', 'Imperador que evita guerra quando pode.'],
  // 2.1.1 Bando do Chapéu de Palha (estado no início do jogo; Jinbe está acima)
  [0, 'Monkey D. Luffy', 'm', 'Capitão/Carismático', 'akuma:Zoan', 1, 'D', 'East Blue', 'Garoto de borracha que quer ser o rei dos piratas; funda o próprio bando.', { strawHat: { joinsAt: 1, startPlace: 'vila de moinhos' } }],
  [0, 'Roronoa Zoro', 'm', 'Combatente/Espadachim', '', 0, 'C', 'East Blue', 'Espadachim de três espadas preso numa base da Marinha.', { strawHat: { joinsAt: 1, startPlace: 'base da Marinha (preso)' } }],
  [0, 'Nami', 'f', 'Navegador/Meteorologista', '', 0, 'D', 'East Blue', 'Navegadora e ladra que junta dinheiro para comprar a própria vila.', { strawHat: { joinsAt: 2, joinsForGoodAt: 5, startPlace: 'ilha dominada por Arlong' } }],
  [0, 'Usopp', 'm', 'Combatente/Atirador', '', 0, 'E', 'East Blue', 'Atirador mentiroso e medroso que sonha ser bravo.', { strawHat: { joinsAt: 3, startPlace: 'vila de Syrup' } }],
  [0, 'Sanji', 'm', 'Cozinheiro/Combatente', '', 0, 'C', 'East Blue', 'Cozinheiro de chutes que nunca deixa ninguém passar fome.', { strawHat: { joinsAt: 4, startPlace: 'restaurante flutuante' } }],
  [0, 'Tony Tony Chopper', 'm', 'Médico/Boticário', 'akuma:Zoan', 1, 'D', 'Grand Line', 'Rena que comeu uma fruta e virou médico numa ilha de inverno.', { strawHat: { joinsAt: 9, startPlace: 'ilha de inverno' } }],
  [0, 'Nico Robin', 'f', 'Especialista/Arqueólogo', 'akuma:Paramecia', 3, 'B', 'Grand Line', 'Arqueóloga caçada que lê pedras que ninguém mais lê.', { strawHat: { joinsAt: 10, startPlace: 'a serviço de Crocodile' } }],
  [0, 'Franky', 'm', 'Carpinteiro Naval/Mestre de Casco', '', 0, 'B', 'Grand Line', 'Ciborgue construtor de navios de uma cidade de estaleiros.', { body: 'ciborgue', strawHat: { joinsAt: 13, startPlace: 'cidade de estaleiros' } }],
  [0, 'Brook', 'm', 'Músico/Bardo de Guerra', 'akuma:Paramecia', 2, 'B', 'Grand Line', 'Esqueleto músico e espadachim num navio fantasma na névoa.', { strawHat: { joinsAt: 14, startPlace: 'navio fantasma na névoa' } }],
  // 2.2 Naruto
  [1, 'Konohamaru Sarutobi', 'm', 'Combatente/Lutador', 'chakra', 1, 'E', 'North Blue', 'Aprendiz barulhento de uma vila de selos.'],
  [1, 'Haku', 'm', 'Vigia/Infiltrador', 'chakra', 2, 'C', 'North Blue', 'Fiel a um único mestre; agulhas e espelhos de gelo.'],
  [1, 'Zabuza Momochi', 'm', 'Combatente/Espadachim', 'chakra', 3, 'B', 'North Blue', 'Espadachim desertor da névoa, mercenário caro.'],
  [1, 'Iruka Umino', 'm', 'Especialista/Estrategista', 'chakra', 2, 'D', 'North Blue', 'Professor de academia que protege os órfãos da vila.'],
  [1, 'Hinata Hyuga', 'f', 'Combatente/Lutador', 'chakra', 3, 'B', 'Grand Line', 'Herdeira tímida de um clã de olhos que veem o chakra.'],
  [1, 'Rock Lee', 'm', 'Combatente/Lutador', 'chakra', 3, 'B', 'Grand Line', 'Não molda chakra; vence por treino e portões do corpo.'],
  [1, 'Shikamaru Nara', 'm', 'Especialista/Estrategista', 'chakra', 3, 'B', 'Grand Line', 'Estrategista preguiçoso que prende inimigos na sombra.'],
  [1, 'Kakashi Hatake', 'm', 'Capitão/Estrategista', 'chakra', 4, 'S', 'Grand Line', 'Mestre de equipe que copia técnicas alheias.'],
  [1, 'Might Guy', 'm', 'Combatente/Lutador', 'chakra', 4, 'S', 'Grand Line', 'Lutador de corpo puro, rival eterno de Kakashi.'],
  [1, 'Gaara', 'm', 'Capitão/Estrategista', 'chakra', 4, 'S', 'Grand Line', 'Líder de uma ilha de deserto que controla a areia.'],
  [1, 'Kisame Hoshigaki', 'm', 'Combatente/Espadachim', 'chakra', 4, 'S', 'Novo Mundo', 'Espadachim de espada que devora chakra.'],
  [1, 'Jiraiya', 'm', 'Vigia/Infiltrador', 'chakra', 5, 'SS', 'Novo Mundo', 'Sábio errante que espiona organizações e escreve livros.'],
  [1, 'Orochimaru', 'm', 'Inventor/Alquimista', 'chakra', 5, 'SS', 'Novo Mundo', 'Cientista renegado que busca imortalidade.'],
  [1, 'Itachi Uchiha', 'm', 'Vigia/Infiltrador', 'chakra', 5, 'SS', 'Novo Mundo', 'Membro de uma organização secreta; esconde a verdade.'],
  [1, 'Sasuke Uchiha', 'm', 'Combatente/Espadachim', 'chakra', 5, 'SS', 'Novo Mundo', 'Vingador solitário com olhos de clã.'],
  [1, 'Naruto Uzumaki', 'm', 'Capitão/Carismático', 'chakra', 5, 'SSS', 'Novo Mundo', 'Herói de uma vila com uma fera selada dentro de si.'],
  // 2.3 Jujutsu Kaisen
  [2, 'Nobara Kugisaki', 'f', 'Combatente/Duelista', 'energia_amaldicoada', 2, 'C', 'West Blue', 'Estudante de interior; martelo, pregos e boneco de palha.'],
  [2, 'Panda', 'm', 'Combatente/Brutamontes', '', 0, 'C', 'West Blue', 'Corpo feito por feitiçaria que pensa e sente.', { body: 'corpo amaldiçoado' }],
  [2, 'Yuji Itadori', 'm', 'Combatente/Lutador', 'energia_amaldicoada', 3, 'B', 'Grand Line', 'Jovem forte demais que carrega um rei amaldiçoado dentro de si.'],
  [2, 'Megumi Fushiguro', 'm', 'Combatente/Arcano', 'energia_amaldicoada', 3, 'B', 'Grand Line', 'Invoca feras de sombra; sério e protetor.'],
  [2, 'Kento Nanami', 'm', 'Combatente/Duelista', 'energia_amaldicoada', 4, 'A', 'Grand Line', 'Ex-funcionário de escritório; luta por hora marcada.'],
  [2, 'Aoi Todo', 'm', 'Combatente/Lutador', 'energia_amaldicoada', 4, 'A', 'Grand Line', 'Lutador excêntrico que troca de lugar com um bater de palmas.'],
  [2, 'Maki Zenin', 'f', 'Combatente/Duelista', '', 0, 'A', 'Grand Line', 'Nasceu sem energia; compensa com corpo e armas amaldiçoadas.', { body: 'restrição celestial' }],
  [2, 'Mahito', 'm', 'Entidade:maldição', 'energia_amaldicoada', 4, 'S', 'Grand Line', 'Maldição que remodela a carne de quem toca.'],
  [2, 'Toji Fushiguro', 'm', 'Vigia/Caçador', '', 0, 'S', 'Grand Line', 'Assassino de aluguel sem energia, que caça feiticeiros.', { body: 'restrição celestial' }],
  [2, 'Yuta Okkotsu', 'm', 'Combatente/Espadachim', 'energia_amaldicoada', 5, 'SS', 'Novo Mundo', 'Feiticeiro de reserva enorme, assombrado por uma amiga.'],
  [2, 'Satoru Gojo', 'm', 'Especialista/Exorcista', 'energia_amaldicoada', 5, 'SSS', 'Novo Mundo', 'O feiticeiro mais forte; ninguém consegue tocá-lo.'],
  [2, 'Ryomen Sukuna', 'm', 'Entidade:maldição', 'energia_amaldicoada', 5, 'SSS', 'Inferno', 'Rei das maldições; o corpo está selado no Inferno e os dedos, espalhados pelo mundo.', { sealed: true }],
  // 2.4 Black Clover
  [3, 'Charmy Pappitson', 'f', 'Cozinheiro/Combatente', 'mana', 2, 'C', 'South Blue', 'Cozinheira faminta que cria comida com magia.'],
  [3, 'Finral Roulacase', 'm', 'Timoneiro/Abordador', 'mana', 2, 'C', 'West Blue', 'Abre portais curtos; foge de briga e corre atrás de romance.'],
  [3, 'Magna Swing', 'm', 'Combatente/Brutamontes', 'mana', 2, 'C', 'West Blue', 'Plebeu esquentado de bastão de fogo.'],
  [3, 'Luck Voltia', 'm', 'Combatente/Lutador', 'mana', 3, 'B', 'Grand Line', 'Ri enquanto luta; quer sempre o rival mais forte.'],
  [3, 'Noelle Silva', 'f', 'Combatente/Arcano', 'mana', 3, 'B', 'Grand Line', 'Nobre desprezada pela família que aprende a controlar o poder.'],
  [3, 'Vanessa Enoteca', 'f', 'Especialista/Selador', 'mana', 3, 'B', 'Grand Line', 'Bruxa de fios que mexe no destino de perto.'],
  [3, 'Yuno', 'm', 'Combatente/Espadachim', 'mana', 4, 'S', 'Grand Line', 'Órfão prodígio do vento; rival do Asta.'],
  [3, 'Asta', 'm', 'Combatente/Espadachim', 'mana', 4, 'S', 'Grand Line', 'Sem mana nenhuma; corta feitiços com espadas negras.', { nullifier: 'anti_magia' }],
  [3, 'Mereoleona Vermillion', 'f', 'Combatente/Lutador', 'mana', 4, 'S', 'Grand Line', 'Nobre selvagem que treina na selva vulcânica.'],
  [3, 'Yami Sukehiro', 'm', 'Capitão/Duelista', 'mana', 5, 'SS', 'Novo Mundo', 'Capitão do esquadrão mais bagunçado e mais leal.'],
  [3, 'Julius Novachrono', 'm', 'Capitão/Diplomata', 'mana', 5, 'SS', 'Novo Mundo', 'Rei-mago curioso por toda magia nova.'],
  // 2.5 Bleach
  [4, 'Ikkaku Madarame', 'm', 'Combatente/Duelista', 'reiatsu', 3, 'B', 'Grand Line', 'Ama brigar; esconde a força real para lutar mais.'],
  [4, 'Uryu Ishida', 'm', 'Combatente/Arqueiro', 'reiatsu', 3, 'B', 'Grand Line', 'Último de uma linhagem de arqueiros espirituais.'],
  [4, 'Orihime Inoue', 'f', 'Médico/Curandeiro Arcano', 'reiatsu', 3, 'B', 'Grand Line', 'Cura recusando que o ferimento tenha acontecido.'],
  [4, 'Rukia Kuchiki', 'f', 'Combatente/Espadachim', 'reiatsu', 4, 'A', 'Grand Line', 'Espadachim de lâmina de gelo, nobre por adoção.'],
  [4, 'Renji Abarai', 'm', 'Combatente/Espadachim', 'reiatsu', 4, 'A', 'Grand Line', 'Lâmina de serpente; veio das ruas.'],
  [4, 'Toshiro Hitsugaya', 'm', 'Capitão/Duelista', 'reiatsu', 4, 'S', 'Grand Line', 'O capitão mais jovem; dragão de gelo.'],
  [4, 'Yoruichi Shihoin', 'f', 'Vigia/Infiltrador', 'reiatsu', 4, 'S', 'Grand Line', 'A mais rápida; vive disfarçada de gato.'],
  [4, 'Byakuya Kuchiki', 'm', 'Capitão/Estrategista', 'reiatsu', 5, 'SS', 'Novo Mundo', 'Nobre frio de lâmina feita de mil pétalas.'],
  [4, 'Kenpachi Zaraki', 'm', 'Capitão/Duelista', 'reiatsu', 5, 'SS', 'Novo Mundo', 'Vive pela luta; se segura para ela durar.'],
  [4, 'Kisuke Urahara', 'm', 'Inventor/Engenheiro', 'reiatsu', 5, 'SS', 'East Blue', 'Gênio exilado com loja de quinquilharias; nunca diz tudo.', { bandException: 'escondido' }],
  [4, 'Ichigo Kurosaki', 'm', 'Combatente/Espadachim', 'reiatsu', 5, 'SS', 'Novo Mundo', 'Protetor teimoso com poder misturado de várias linhagens.'],
  [4, 'Sosuke Aizen', 'm', 'Especialista/Estrategista', 'reiatsu', 5, 'SSS', 'Inferno', 'Traidor brilhante, preso nas profundezas, mas que ainda mexe peças.', { sealed: true }],
  // 2.6 Hunter x Hunter
  [5, 'Leorio Paradinight', 'm', 'Médico/Cirurgião', 'nen', 2, 'C', 'West Blue', 'Quer ser médico de graça para quem não pode pagar.'],
  [5, 'Wing', 'm', 'Especialista/Estrategista', 'nen', 3, 'B', 'West Blue', 'Mestre de Nen que ensina com paciência e severidade.'],
  [5, 'Gon Freecss', 'm', 'Combatente/Lutador', 'nen', 3, 'B', 'Grand Line', 'Garoto de ilha procurando o pai caçador.'],
  [5, 'Killua Zoldyck', 'm', 'Vigia/Infiltrador', 'nen', 4, 'A', 'Grand Line', 'Herdeiro fugido de uma família de assassinos.'],
  [5, 'Kurapika', 'm', 'Especialista/Caçador de Recompensas', 'nen', 4, 'A', 'Grand Line', 'Último de um clã; caça quem roubou os olhos do seu povo.'],
  [5, 'Feitan Portor', 'm', 'Combatente/Lutador', 'nen', 4, 'A', 'Grand Line', 'Torturador da Trupe Fantasma; quanto mais apanha, pior fica.'],
  [5, 'Biscuit Krueger', 'f', 'Combatente/Lutador', 'nen', 4, 'S', 'Grand Line', 'Mestra que parece criança; caçadora de joias.'],
  [5, 'Hisoka Morow', 'm', 'Combatente/Duelista', 'nen', 4, 'S', 'Grand Line', 'Mágico que caça lutadores fortes por diversão.'],
  [5, 'Silva Zoldyck', 'm', 'Vigia/Infiltrador', 'nen', 5, 'SS', 'Novo Mundo', 'Chefe da família de assassinos, numa montanha murada.'],
  [5, 'Chrollo Lucilfer', 'm', 'Capitão/Estrategista', 'nen', 5, 'SS', 'Novo Mundo', 'Líder da Trupe Fantasma; rouba habilidades.'],
  [5, 'Ging Freecss', 'm', 'Especialista/Arqueólogo', 'nen', 5, 'SS', 'Novo Mundo', 'Caçador lendário que some quando é procurado.'],
  [5, 'Isaac Netero', 'm', 'Combatente/Lutador', 'nen', 5, 'SSS', 'Novo Mundo', 'Velho presidente das guildas, mais rápido que a oração.'],
  // 2.7 Demon Slayer
  [6, 'Hotaru Haganezuka', 'm', 'Civil:ferreiro', '', 0, '', 'South Blue', 'Ferreiro de lâminas solares; furioso com quem quebra espada.'],
  [6, 'Nezuko Kamado', 'f', 'Entidade:demônio', 'energia_amaldicoada', 2, 'C', 'South Blue', 'Demônio que não come gente e protege o irmão.'],
  [6, 'Sakonji Urokodaki', 'm', 'Combatente/Espadachim', 'respiracao', 4, 'B', 'South Blue', 'Mestre mascarado que treina órfãos numa montanha.', { bandException: 'aposentado' }],
  [6, 'Tanjiro Kamado', 'm', 'Combatente/Espadachim', 'respiracao', 3, 'B', 'South Blue', 'Caçador gentil de olfato apurado; busca a cura da irmã.'],
  [6, 'Zenitsu Agatsuma', 'm', 'Combatente/Espadachim', 'respiracao', 3, 'B', 'South Blue', 'Medroso acordado, relâmpago dormindo.'],
  [6, 'Inosuke Hashibira', 'm', 'Combatente/Brutamontes', 'respiracao', 3, 'B', 'Grand Line', 'Criado por javalis; duas lâminas serrilhadas.'],
  [6, 'Kanao Tsuyuri', 'f', 'Combatente/Espadachim', 'respiracao', 3, 'B', 'Grand Line', 'Decide tudo jogando moeda até aprender a escolher.'],
  [6, 'Shinobu Kocho', 'f', 'Médico/Boticário', 'respiracao', 4, 'A', 'Grand Line', 'Fraca para cortar cabeças; mata com veneno.'],
  [6, 'Giyu Tomioka', 'm', 'Combatente/Espadachim', 'respiracao', 4, 'S', 'Grand Line', 'Pilar calado que acha que não merece o posto.'],
  [6, 'Kyojuro Rengoku', 'm', 'Combatente/Espadachim', 'respiracao', 4, 'S', 'Grand Line', 'Pilar caloroso que protege todos a qualquer custo.'],
  [6, 'Tengen Uzui', 'm', 'Combatente/Espadachim', 'respiracao', 4, 'S', 'Grand Line', 'Ex-shinobi espalhafatoso de lâminas duplas.'],
  [6, 'Muichiro Tokito', 'm', 'Combatente/Espadachim', 'respiracao', 4, 'S', 'Grand Line', 'Prodígio que esquece tudo e luta como névoa.'],
  [6, 'Akaza', 'm', 'Entidade:demônio', 'energia_amaldicoada', 5, 'SS', 'Novo Mundo', 'Demônio lutador que despreza os fracos.'],
  [6, 'Gyomei Himejima', 'm', 'Combatente/Brutamontes', 'respiracao', 5, 'SS', 'Novo Mundo', 'Monge cego e gigante, o mais forte dos pilares.'],
  [6, 'Muzan Kibutsuji', 'm', 'Entidade:demônio', 'energia_amaldicoada', 5, 'SSS', 'Novo Mundo', 'Primeiro demônio; se esconde entre humanos e teme o sol.'],
  // 2.8 Dragon Ball
  [7, 'Mr. Satan', 'm', 'Civil:lutador de palco', '', 0, '', 'East Blue', 'Campeão de torneio famoso que nunca enfrentou ninguém forte.'],
  [7, 'Bulma', 'f', 'Civil:inventora', '', 0, '', 'East Blue', 'Gênia de engenhocas de uma família rica.'],
  [7, 'Yamcha', 'm', 'Combatente/Lutador', 'ki', 2, 'C', 'East Blue', 'Ex-bandido do deserto; luta bem, perde na hora errada.'],
  [7, 'Videl', 'f', 'Combatente/Lutador', 'ki', 2, 'C', 'East Blue', 'Filha do campeão; justiceira de cidade.'],
  [7, 'Mestre Kame (Roshi)', 'm', 'Combatente/Lutador', 'ki', 5, 'S', 'East Blue', 'Eremita velho numa ilhota; só luta se o mundo pedir.', { bandException: 'aposentado' }],
  [7, 'Kuririn', 'm', 'Combatente/Lutador', 'ki', 4, 'A', 'Grand Line', 'Monge baixinho e leal, cheio de truques.'],
  [7, 'Tenshinhan', 'm', 'Combatente/Lutador', 'ki', 4, 'A', 'Grand Line', 'Disciplina rígida e terceiro olho.'],
  [7, 'Piccolo', 'm', 'Combatente/Lutador', 'ki', 5, 'SS', 'Ilhas do Céu', 'Do povo verde; regenera membros e treina guerreiros.', { body: 'povo verde de ilha isolada' }],
  [7, 'Gohan', 'm', 'Combatente/Lutador', 'ki', 5, 'SS', 'Novo Mundo', 'Prefere estudar; poder enorme quando os seus correm perigo.'],
  [7, 'Vegeta', 'm', 'Capitão/Duelista', 'ki', 5, 'SSS', 'Novo Mundo', 'Príncipe da linhagem extinta; orgulho maior que o mar.', { body: 'linhagem de cauda de ilha extinta' }],
  [7, 'Goku', 'm', 'Combatente/Lutador', 'ki', 5, 'SSS', 'Novo Mundo', 'Lutador ingênuo que vive para achar alguém mais forte.', { body: 'linhagem de cauda de ilha extinta' }],
  // 2.9 Berserk
  [8, 'Godot', 'm', 'Civil:ferreiro', '', 0, '', 'North Blue', 'Ferreiro velho numa mina abandonada; forja aço que ninguém levanta.'],
  [8, 'Rickert', 'm', 'Inventor/Armeiro', '', 0, 'D', 'North Blue', 'Aprendiz de ferreiro, engenhoso com mecanismos.'],
  [8, 'Pippin', 'm', 'Combatente/Brutamontes', 'ferro_negro', 2, 'C', 'North Blue', 'Gigante calado, mineiro antes de mercenário.'],
  [8, 'Judeau', 'm', 'Vigia/Batedor', 'ferro_negro', 2, 'C', 'North Blue', 'Mercenário esperto de facas de arremesso.'],
  [8, 'Casca', 'f', 'Combatente/Espadachim', 'ferro_negro', 3, 'B', 'North Blue', 'Comandante de tropa mercenária; firme e leal.'],
  [8, 'Serpico', 'm', 'Combatente/Espadachim', 'ferro_negro', 3, 'A', 'Grand Line', 'Esgrimista irônico com espada e capa de vento.'],
  [8, 'Griffith', 'm', 'Capitão/Estrategista', 'ferro_negro', 4, 'S', 'Grand Line', 'Líder carismático de mercenários, com sonho de reino.'],
  [8, 'Guts', 'm', 'Combatente/Brutamontes', 'ferro_negro', 4, 'S', 'Grand Line', 'Espadachim de espada enorme e braço de ferro; não cede.'],
  [8, 'Nosferatu Zodd', 'm', 'Entidade:apóstolo', 'energia_amaldicoada', 5, 'SS', 'Inferno', 'Fera imortal que busca a luta perfeita.', { place: 'sobe pelo Portal' }],
  [8, 'Cavaleiro da Caveira', 'm', 'Combatente/Espadachim', '', 0, 'SSS', 'Novo Mundo', 'Figura antiga que aparece quando apóstolos se movem.', { body: 'mistério' }],
  // 2.10 Fullmetal Alchemist
  [9, 'Winry Rockbell', 'f', 'Civil:mecânica de próteses', '', 0, '', 'South Blue', 'Faz membros mecânicos; bate com chave inglesa em quem os quebra.'],
  [9, 'Maes Hughes', 'm', 'Especialista/Detetive', '', 0, 'C', 'Grand Line', 'Oficial investigador que fala da filha o tempo todo.', { tags: ['governo'] }],
  [9, 'Riza Hawkeye', 'f', 'Combatente/Atirador', '', 0, 'A', 'Grand Line', 'Atiradora de elite; guarda o segredo do Mustang.', { tags: ['governo'] }],
  [9, 'Alphonse Elric', 'm', 'Combatente/Lutador', 'alquimia', 4, 'A', 'South Blue', 'Alma presa numa armadura vazia: a exceção nascida do tabu.', { body: 'alma numa armadura', bandException: 'discreto' }],
  [9, 'Edward Elric', 'm', 'Inventor/Alquimista', 'alquimia', 4, 'A', 'South Blue', 'Alquimista jovem de braço mecânico que busca reparar um erro.', { bandException: 'discreto' }],
  [9, 'Alex Louis Armstrong', 'm', 'Combatente/Brutamontes', 'alquimia', 4, 'A', 'Grand Line', 'Alquimista de punhos e músculos; chora com facilidade.', { tags: ['governo'] }],
  [9, 'Izumi Curtis', 'f', 'Cozinheiro/Combatente', 'alquimia', 4, 'S', 'South Blue', 'Dona de açougue e mestra severa dos irmãos Elric.', { bandException: 'aposentado' }],
  [9, 'Scar', 'm', 'Combatente/Lutador', 'alquimia', 4, 'S', 'Grand Line', 'Sobrevivente de um massacre que caça alquimistas.'],
  [9, 'Roy Mustang', 'm', 'Capitão/Estrategista', 'alquimia', 4, 'S', 'Grand Line', 'Coronel de fogo com ambição de mudar o governo.', { tags: ['governo'] }],
  [9, 'Greed', 'm', 'Entidade:homúnculo', 'alquimia', 4, 'S', 'Grand Line', 'Homúnculo que quer tudo e cuida dos seus.'],
  [9, 'King Bradley', 'm', 'Capitão/Duelista', '', 0, 'SS', 'Novo Mundo', 'Líder militar que prevê cada golpe.', { body: 'homúnculo', cursed: true, tags: ['governo'] }],
  [9, 'Van Hohenheim', 'm', 'Inventor/Alquimista', 'alquimia', 5, 'SSS', 'Novo Mundo', 'Andarilho imortal; guarda séculos de culpa.'],
  // 2.11 X-Men / Marvel
  [10, 'Jubileu', 'f', 'Combatente/Lutador', 'fator_mutante', 1, 'D', 'East Blue', 'Garota de rua que solta faíscas coloridas.'],
  [10, 'Kitty Pryde', 'f', 'Vigia/Infiltrador', 'fator_mutante', 3, 'B', 'Grand Line', 'Atravessa paredes e cascos de navio.'],
  [10, 'Homem de Gelo (Bobby Drake)', 'm', 'Combatente/Duelista', 'fator_mutante', 3, 'B', 'Grand Line', 'Brincalhão que congela pontes sobre o mar.'],
  [10, 'Ciclope (Scott Summers)', 'm', 'Capitão/Estrategista', 'fator_mutante', 4, 'A', 'Grand Line', 'Líder de campo; nunca tira o visor.'],
  [10, 'Vampira (Rogue)', 'f', 'Combatente/Lutador', 'fator_mutante', 4, 'A', 'Grand Line', 'Absorve poder e memória pelo toque; vive de luvas.'],
  [10, 'Noturno (Kurt Wagner)', 'm', 'Vigia/Infiltrador', 'fator_mutante', 4, 'A', 'Grand Line', 'Acrobata azul de fé profunda; some num estalo.'],
  [10, 'Colossus', 'm', 'Combatente/Brutamontes', 'fator_mutante', 4, 'A', 'Grand Line', 'Gigante gentil de pele metálica.'],
  [10, 'Gambit', 'm', 'Combatente/Atirador', 'fator_mutante', 4, 'A', 'Grand Line', 'Ladrão de cartas carregadas de energia.'],
  [10, 'Mística', 'f', 'Vigia/Infiltrador', 'fator_mutante', 4, 'A', 'Grand Line', 'Muda de rosto; espiã de causas próprias.'],
  [10, 'Dentes de Sabre', 'm', 'Combatente/Brutamontes', 'fator_mutante', 4, 'A', 'Grand Line', 'Caçador selvagem, rival de Logan.'],
  [10, 'Tempestade (Ororo)', 'f', 'Navegador/Meteorologista', 'fator_mutante', 4, 'S', 'Grand Line', 'Comanda ventos e raios; respeitada por marinheiros.'],
  [10, 'Logan (Wolverine)', 'm', 'Vigia/Caçador', 'fator_mutante', 4, 'S', 'Grand Line', 'Sobrevivente velho de garras e memória quebrada.'],
  [10, 'Jean Grey', 'f', 'Médico/Curandeiro Arcano', 'fator_mutante', 5, 'SS', 'Novo Mundo', 'Telepata poderosa que guarda uma força que assusta.'],
  [10, 'Charles Xavier', 'm', 'Capitão/Diplomata', 'fator_mutante', 5, 'SS', 'Novo Mundo', 'Fundou um refúgio para jovens despertos.'],
  [10, 'Magneto', 'm', 'Capitão/Estrategista', 'fator_mutante', 5, 'SSS', 'Novo Mundo', 'Domina o metal; quer os despertos acima de todos.'],
  // 2.12 DC / Vertigo
  [11, 'Alfred Pennyworth', 'm', 'Civil:mordomo', '', 0, '', 'West Blue', 'Mordomo que sabe costurar ferida e guardar segredo.'],
  [11, 'Oswald Cobblepot (Pinguim)', 'm', 'Civil:chefe do crime', '', 0, '', 'West Blue', 'Dono de clube e de metade dos contrabandos do porto.', { tags: ['crime'] }],
  [11, 'Jim Gordon', 'm', 'Combatente/Duelista', '', 0, 'C', 'West Blue', 'O único guarda honesto do porto.'],
  [11, 'Harley Quinn', 'f', 'Combatente/Brutamontes', 'arsenal_vigilante', 2, 'C', 'West Blue', 'Ex-médica que virou caos com marreta.', { tags: ['crime'] }],
  [11, 'Coringa', 'm', 'Artilheiro/Sabotador', 'arsenal_vigilante', 3, 'B', 'West Blue', 'Sem poder nenhum; só caos, venenos e planos sem sentido.', { tags: ['crime'] }],
  [11, 'Selina Kyle (Mulher-Gato)', 'f', 'Vigia/Infiltrador', 'arsenal_vigilante', 3, 'B', 'West Blue', 'Ladra de telhados com código próprio.'],
  [11, 'Dick Grayson', 'm', 'Combatente/Lutador', 'arsenal_vigilante', 4, 'A', 'Grand Line', 'Ex-acrobata de circo que virou justiceiro.'],
  [11, 'Arqueiro Verde (Oliver Queen)', 'm', 'Combatente/Arqueiro', 'arsenal_vigilante', 4, 'A', 'Grand Line', 'Nobre falido de ilha que caça o crime de arco.'],
  [11, 'John Constantine', 'm', 'Especialista/Exorcista', 'arsenal_vigilante', 4, 'A', 'West Blue', 'Ocultista cínico que sempre deixa alguém pagar a conta.', { bandException: 'escondido' }],
  [11, 'Exterminador (Slade Wilson)', 'm', 'Combatente/Duelista', 'arsenal_vigilante', 4, 'S', 'Grand Line', 'Mercenário com corpo alterado por soro de guerra.'],
  [11, 'Bruce Wayne (Batman)', 'm', 'Especialista/Detetive', 'arsenal_vigilante', 5, 'SS', 'West Blue', 'Herdeiro rico que caça o crime à noite com plano para tudo.', { bandException: 'recluso' }]
]);

/**
 * NPCs originais do mundo (doze-universos-e-tripulacao.md, seções 8.2 e 8.3) e as duas figuras
 * originais que já corriam como rumor. Os ids continuam os mesmos dos dados do Códex.
 * Linha: [id, nome, gênero, tradição (índice de CULTURES), Classe/Subclasse | 'Civil:profissão',
 *         afinidade, estágio, rank, região, local (LOC-xxx ou ''), papel, extra]
 */
const WORLD_ORIGINAL_ROWS = Object.freeze([
  ['NPC-001', 'Dário Mendonça', 'm', 0, 'Civil:comerciante de conservas', '', 0, '', 'East Blue', 'LOC-001', 'Comerciante de sal e conservas de Sal-Frio.'],
  ['NPC-002', 'Verena Lacerda', 'f', 11, 'Civil:tesoureira', '', 0, '', 'West Blue', 'LOC-002', 'Alta tesoureira do Porto de Cobre.'],
  ['NPC-003', 'Kaori Takeda', 'f', 1, 'Especialista/Selador', 'chakra', 4, 'A', 'North Blue', 'LOC-003', 'Anciã shinobi de Névoa-Tinta, guardiã de pergaminhos selados.', { bandException: 'aposentado' }],
  ['NPC-004', 'Marisa Corrêa', 'f', 0, 'Combatente/Espadachim', 'haki', 2, 'C', 'East Blue', 'LOC-001', 'Tenente da Marinha em Sal-Frio; Haki de Observação começando.', { tags: ['marinha'] }],
  ['NPC-005', 'Heitor Viana', 'm', 6, 'Carpinteiro Naval/Forjador', 'respiracao', 2, 'C', 'South Blue', 'LOC-004', 'Líder da Forja Livre; forja solar e fôlego de operário.'],
  ['NPC-006', 'Kiko Ferraz', 'm', 5, 'Civil:leiloeiro clandestino', '', 0, '', 'Grand Line', 'LOC-010', 'Leiloeiro clandestino do Anel Zero; só vende.', { tags: ['crime'] }],
  ['NPC-007', 'Beatriz Alencar', 'f', 3, 'Especialista/Arqueólogo', 'mana', 3, 'B', 'Grand Line', 'LOC-005', 'Reitora das Três Bibliotecas, da filosofia do Grimório Aberto.'],
  ['NPC-008', 'Renji Sato', 'm', 4, 'Inventor/Armeiro', 'reiatsu', 3, 'B', 'North Blue', 'LOC-003', 'Ferreiro de lâminas frias que estuda ligas contra choque espiritual.'],
  ['NPC-009', 'Haruki Nishi', 'm', 2, 'Especialista/Exorcista', 'energia_amaldicoada', 4, 'A', 'Grand Line', 'LOC-006', 'Abade de Cinza-Branca; rituais noturnos contêm maldições.'],
  ['NPC-010', 'Tomás Nogueira', 'm', 0, 'Civil:cartógrafo', '', 0, '', 'Grand Line', 'LOC-005', 'Cartógrafo renegado de mapas verdadeiros.'],
  ['NPC-011', 'Sílvia Rocha', 'f', 9, 'Civil:médica', '', 0, '', 'South Blue', 'LOC-004', 'Médica da Forja Salgada; usa remédios de alquimistas, mas não transmuta.'],
  ['NPC-012', 'Íris Monteiro', 'f', 8, 'Vigia/Sentinela', 'ferro_negro', 4, 'A', 'Portal do Inferno', 'LOC-007', 'Guardiã da Fenda Rubra; aço consagrado e nervos de ferro.'],
  ['NPC-013', 'Davi Cardoso', 'm', 10, 'Combatente/Brutamontes', 'fator_mutante', 3, 'B', 'Grand Line', 'LOC-008', 'Coordenador do Refúgio de Raiz-Dura; protege despertos de caçadores.'],
  ['NPC-014', 'Clarice Ventura', 'f', 7, 'Navegador/Meteorologista', 'ki', 3, 'B', 'Ilhas do Céu', 'LOC-009', 'Mestra-navegadora de Nuvem-de-Âmbar; sente o ki e voa curto.'],
  ['CHAR-001', 'Caio Valença', 'm', 0, 'Capitão/Estrategista', 'haki', 2, 'C', 'West Blue', '', 'Capitão rival em ascensão que cresce junto com o jogador.'],
  ['CHAR-002', 'Helena Mourão', 'f', 9, 'Inventor/Alquimista', 'alquimia', 3, 'B', 'South Blue', '', 'Inventora itinerante, mentora natural da Mina e da manopla.'],
  ['ANT-01', 'Comodoro Artur Vilela', 'm', 0, 'Capitão/Estrategista', 'haki', 4, 'A', 'Grand Line', '', 'Ameaça política da Marinha; a força dele é o cargo.', { antagonist: true, tags: ['marinha'] }],
  ['ANT-02', 'Marechal de Doca Vítor Andrade', 'm', 7, 'Combatente/Lutador', 'ki', 4, 'A', 'Novo Mundo', 'LOC-010', 'Lei do respeito prático na Bastilha: ganha quem aguenta.', { antagonist: true }],
  ['ANT-03', 'Renata "Agulha" Mendes', 'f', 5, 'Vigia/Caçador', 'nen', 4, 'A', 'Grand Line', '', 'Caçadora de recompensa que mira despertos.', { antagonist: true }],
  ['ANT-04', 'Kuroda Takeshi', 'm', 4, 'Combatente/Espadachim', 'reiatsu', 4, 'S', 'Grand Line', '', 'Líder da Lâmina Muda, seita de espadachins escondida na névoa.', { antagonist: true }],
  ['ANT-05', 'Irmão Caelo', 'm', 2, 'Especialista/Exorcista', 'energia_amaldicoada', 4, 'A', 'Grand Line', '', 'Exorcista renegado que quer romper barreiras e soltar maldições.', { antagonist: true }],
  ['ANT-06', 'Sombra do Cais', 'x', 11, 'Vigia/Infiltrador', 'arsenal_vigilante', 3, 'B', 'West Blue', '', 'Vigilante ambíguo de beco.', { antagonist: true }],
  ['ORIG-VESPERA', 'Capitã Vespera', 'f', 0, 'Capitão/Duelista', 'haki', 2, 'C', 'East Blue', '', 'Capitã dos Corsários da Névoa Maldita; rival em potencial nos Blues.', { aliases: ['Capitã Vespera (original)'] }],
  ['ORIG-KAIRO', 'Kairo da Forja Negra', 'm', 9, 'Carpinteiro Naval/Forjador', 'alquimia', 3, 'B', 'South Blue', '', 'Artesão que forja aço escuro raro fora dos registros oficiais.', { aliases: ['Kairo da Forja Negra (original)'] }]
]);

/**
 * Gente comum das 12 culturas (docs/lore/textos/pessoas-culturas/): 96 moradores com ofício, idade e
 * vontade própria. São civis: aparecem no cais e viram conhecidos, mas ninguém espalha boato deles.
 * Linha: [cultura, nome, gênero, idade, ofício, região, local (LOC-xxx ou ''), ilha de origem, papel].
 */
const WORLD_FOLK_ROWS = Object.freeze([
  // corsarios
  [0, 'Ademar Pacheco', 'm', 67, 'carpinteiro de botes', 'East Blue', '', 'Enseada da Bruma Serena', 'Carpinteiro de botes; quer passar a oficina à neta.'],
  [0, 'Dora Barreto', 'f', 41, 'timoneira de barcaça civil', 'East Blue', 'LOC-001', 'Ilha de Sal-Frio', 'Timoneira de barcaça civil; quer comprar vela nova de linho.'],
  [0, 'Nestor Motta', 'm', 10, 'ajudante de pomar e cais', 'East Blue', '', 'Vila do Laranjal', 'Ajudante de pomar e cais; quer montar jangada firme.'],
  [0, 'Lígia Rezende', 'f', 34, 'revestidora de bolhas', 'Ilha dos Homens-Peixe', '', 'Bolha dos Revestidores de Fundo', 'Revestidora de bolhas; quer dominar bolha para correntes fundas.'],
  [0, 'Plínio Peixoto', 'm', 72, 'consertador de Dials', 'Ilhas do Céu', '', 'Ilha-Cais do Balão de Seda', 'Consertador de Dials; quer conhecer o Mar Azul antes de morrer.'],
  [0, 'Cássia Coutinho', 'f', 15, 'costureira de velas', 'East Blue', '', 'Enseada da Bruma Serena', 'Costureira de velas; quer desenhar velas para a Grand Line.'],
  [0, 'Dirceu Salgado', 'm', 29, 'vigia de doca', 'Grand Line', '', 'Cidade das Águas e dos Estaleiros', 'Vigia de doca; quer comprar casa longe da água alta.'],
  [0, 'Ivete Borges', 'f', 53, 'cozinheira de cargueiro civil', 'West Blue', '', 'Ilha da Âncora Partida', 'Cozinheira de cargueiro civil; quer abrir pensão em terra seca.'],
  // clas-de-selos
  [1, 'Hideo Tanaka', 'm', 71, 'fabricante de papel de selo', 'North Blue', 'LOC-003', 'Arquipélago de Névoa-Tinta', 'Fabricante de papel de selo; quer manter o papel puro da família.'],
  [1, 'Mikael Fujimoto', 'm', 38, 'barqueiro de balsa civil', 'North Blue', '', 'Ponte da Geada Cinzenta', 'Barqueiro de balsa civil; quer quitar a última parcela da balsa.'],
  [1, 'Satsuki Ono', 'f', 11, 'entregadora de recados', 'North Blue', 'LOC-003', 'Arquipélago de Névoa-Tinta', 'Entregadora de recados; quer dobrar pássaros de papel que voem longe.'],
  [1, 'Tomoaki Abe', 'm', 16, 'aprendiz de vigia', 'North Blue', '', 'Ilha da Folha Fria', 'Aprendiz de vigia; quer passar na prova de escolta da Ordem.'],
  [1, 'Yoko Hayashi', 'f', 49, 'dona de barraca de caldo', 'North Blue', '', 'Ponte da Geada Cinzenta', 'Dona de barraca de caldo; quer manter o caldo barato para barqueiros.'],
  [1, 'Eiji Morimoto', 'm', 33, 'piloto de barcaça fluvial', 'Grand Line', '', 'Reino das Dunas de Areia Viva', 'Piloto de barcaça fluvial; quer comprar moinho pequeno.'],
  [1, 'Noemi Shimizu', 'f', 26, 'curandeira de ervas', 'North Blue', '', 'Ilha da Folha Fria', 'Curandeira de ervas; quer montar enfermaria com telhado seco.'],
  [1, 'Kojiro Saito', 'm', 44, 'escriba portuário', 'Novo Mundo', '', 'Arquipélago da Vila do Sol Selado', 'Escriba portuário; quer salvar arquivos civis longe de guerra.'],
  // conventos-de-barreiras
  [2, 'Otoniel Prado', 'm', 66, 'fundidor de sinos', 'West Blue', '', 'Porto das Tiras de Papel', 'Fundidor de sinos; quer fundir sino que dure cem anos.'],
  [2, 'Cibele Amaral', 'f', 35, 'remadora de barcaça silenciosa', 'Grand Line', 'LOC-006', 'Atol de Cinza-Branca', 'Remadora de barcaça silenciosa; quer morar numa ilha onde possa cantar alto.'],
  [2, 'Enzo Teles', 'm', 9, 'ajudante de velas', 'West Blue', '', 'Cais do Boneco de Pedra', 'Ajudante de velas; quer fazer a vela mais alta do festival.'],
  [2, 'Odete Vasconcelos', 'f', 73, 'fabricante de velas de sal', 'West Blue', '', 'Cais do Boneco de Pedra', 'Fabricante de velas de sal; quer ver o neto crescer sem medo.'],
  [2, 'Cleber Nogueira', 'm', 42, 'carpinteiro de cedro', 'Novo Mundo', '', 'Porto do Infinito Calado', 'Carpinteiro de cedro; quer tirar uma semana de folga.'],
  [2, 'Lila Camargo', 'f', 15, 'ajudante de talismãs', 'West Blue', '', 'Porto das Tiras de Papel', 'Ajudante de talismãs; quer desenhar barreiras limpas.'],
  [2, 'Laércio Pimenta', 'm', 51, 'piloto de rebocador civil', 'Novo Mundo', '', 'Porto do Infinito Calado', 'Piloto de rebocador civil; quer manter o canal seguro.'],
  [2, 'Nilza Queiroz', 'f', 47, 'dona de casa de caldos', 'Novo Mundo', '', 'Porto do Infinito Calado', 'Dona de casa de caldos; quer manter o salão calmo.'],
  // reinos-de-grimorios
  [3, 'Odair Mesquita', 'm', 69, 'encadernador de cais', 'Grand Line', 'LOC-005', 'Escarpa das Três Bibliotecas', 'Encadernador de cais; quer salvar cartas náuticas do mofo.'],
  [3, 'Iolanda Bastos', 'f', 44, 'barqueira de trigo civil', 'South Blue', '', 'Baía do Forno Doce', 'Barqueira de trigo civil; quer comprar segunda barcaça para a cooperativa.'],
  [3, 'Gael Pinheiro', 'm', 10, 'ajudante de moinho', 'South Blue', '', 'Baía do Forno Doce', 'Ajudante de moinho; quer ganhar grimório de vento aos quinze anos.'],
  [3, 'Elvira Souto', 'f', 58, 'vendedora de lanternas', 'West Blue', '', 'Ilha das Duas Torres', 'Vendedora de lanternas; quer pagar imposto sem demitir ninguém.'],
  [3, 'Rômulo Aguiar', 'm', 31, 'barqueiro de balsa de correio', 'West Blue', '', 'Ilha das Duas Torres', 'Barqueiro de balsa de correio; quer comprar barco maior.'],
  [3, 'Nora Cavalcanti', 'f', 27, 'pintora de bandeiras', 'Grand Line', 'LOC-005', 'Escarpa das Três Bibliotecas', 'Pintora de bandeiras; quer pintar bandeiras livres em vez de brasões nobres.'],
  [3, 'Décio Ferraz', 'm', 22, 'vigia de ponte suspensa', 'Grand Line', 'LOC-005', 'Escarpa das Três Bibliotecas', 'Vigia de ponte suspensa; quer entrar num esquadrão de resgate.'],
  [3, 'Maísa Diniz', 'f', 16, 'aprendiz de encadernação', 'Grand Line', 'LOC-005', 'Escarpa das Três Bibliotecas', 'Aprendiz de encadernação; quer ler todos os mapas das torres.'],
  // dojos-lamina-espiritual
  [4, 'Shinji Matsuda', 'm', 74, 'construtor de lanternas de água', 'East Blue', '', 'Ilha das Lanternas Molhadas', 'Construtor de lanternas de água; quer ensinar o ofício antes de parar.'],
  [4, 'Ayumi Kato', 'f', 10, 'ajudante de lanternas', 'East Blue', '', 'Ilha das Lanternas Molhadas', 'Ajudante de lanternas; quer fazer uma lanterna de baleia que flutue longe.'],
  [4, 'Genji Watanabe', 'm', 46, 'barqueiro funerário civil', 'North Blue', '', 'Cais dos Afogados Brancos', 'Barqueiro funerário civil; quer trocar as tábuas do fundo do bote.'],
  [4, 'Hanae Kimura', 'f', 40, 'cozinheira de mosteiro', 'Grand Line', '', 'Mosteiro da Geada de Verão', 'Cozinheira de mosteiro; quer manter a despensa cheia no inverno.'],
  [4, 'Taro Yoshida', 'm', 15, 'ajudante de forja fria', 'North Blue', '', 'Ilha da Forja Silenciosa', 'Ajudante de forja fria; quer forjar sua primeira lâmina digna de nome.'],
  [4, 'Chiyo Aoki', 'f', 28, 'tecelã de faixas de punho', 'North Blue', '', 'Ilha da Forja Silenciosa', 'Tecelã de faixas de punho; quer abrir banca própria.'],
  [4, 'Masao Fujita', 'm', 68, 'sineiro de vigília', 'Portal do Inferno', '', 'Rocha do Sino de Cinza', 'Sineiro de vigília; quer aguentar mais um ano no campanário.'],
  [4, 'Rina Mori', 'f', 31, 'timoneira de barco de suprimentos', 'Novo Mundo', '', 'Fortaleza das Mil Pétalas', 'Timoneira de barco de suprimentos; quer comprar casco reforçado contra névoa.'],
  // guildas-de-cacadores
  [5, 'Célio Furtado', 'm', 65, 'aferidor de balanças', 'East Blue', '', 'Ilha da Balança Torta', 'Aferidor de balanças; quer aposentar com o nome limpo.'],
  [5, 'Mônica Braga', 'f', 36, 'bilheteira da arena', 'West Blue', '', 'Ilha da Arena Branca', 'Bilheteira da arena; quer comprar uma casa longe do barulho das lutas.'],
  [5, 'Pietro Lemos', 'm', 11, 'recolhedor de fichas', 'West Blue', '', 'Ilha da Arena Branca', 'Recolhedor de fichas; quer ver uma final inteira da primeira fila.'],
  [5, 'Zilda Tavares', 'f', 59, 'lapidadora de pedras', 'West Blue', '', 'Porto da Cruz de Sal', 'Lapidadora de pedras; quer achar uma água-marinha sem rachadura.'],
  [5, 'Hugo Paiva', 'm', 32, 'enfermeiro de ringue', 'West Blue', '', 'Ilha da Arena Branca', 'Enfermeiro de ringue; quer abrir clínica própria.'],
  [5, 'Raíssa Melo', 'f', 16, 'remadora de bote de correio', 'West Blue', '', 'Porto da Cruz de Sal', 'Remadora de bote de correio; quer tirar licença de piloto de escuna.'],
  [5, 'Evandro Cordeiro', 'm', 48, 'barqueiro de leilão civil', 'Grand Line', '', 'Torre do Truque e das Correntes', 'Barqueiro de leilão civil; quer juntar moedas para sair da Grand Line.'],
  [5, 'Marli Guedes', 'f', 45, 'estalajadeira de cais neutro', 'Novo Mundo', 'LOC-010', 'Bastilha de Escória', 'Estalajadeira de cais neutro; quer manter a estalagem inteira.'],
  // serras-da-respiracao
  [6, 'Eurico Rocha', 'm', 70, 'carvoeiro de serra', 'South Blue', '', 'Vila dos Ferreiros do Sol', 'Carvoeiro de serra; quer entregar carvão limpo sem fumaça aos ferreiros.'],
  [6, 'Fátima Bezerra', 'f', 43, 'jardineira de glicínia', 'South Blue', '', 'Serra da Névoa de Glicínia', 'Jardineira de glicínia; quer manter a cerca viva fechada.'],
  [6, 'Cauã Silveira', 'm', 9, 'colhedor de pêssegos', 'South Blue', '', 'Encosta do Pêssego Seco', 'Colhedor de pêssegos; quer assoprar uma cabaça igual aos caçadores.'],
  [6, 'Jurema Brito', 'f', 39, 'barqueira de minério civil', 'South Blue', 'LOC-004', 'Cidadela da Forja Salgada', 'Barqueira de minério civil; quer quitar o reparo do casco.'],
  [6, 'Jair Santana', 'm', 16, 'ajudante de botica', 'Grand Line', '', 'Encosta da Chama e do Veneno', 'Ajudante de botica; quer virar caçador noturno para proteger a irmã.'],
  [6, 'Tânia Neves', 'f', 52, 'boticária de antídotos', 'Grand Line', '', 'Encosta da Chama e do Veneno', 'Boticária de antídotos; quer criar pomada rápida para queimaduras de fogo.'],
  [6, 'Rubens Braga', 'm', 47, 'piloto de barcaça de braseiro', 'Portal do Inferno', '', 'Ilhota da Fornalha Solar', 'Piloto de barcaça de braseiro; quer voltar inteiro para a irmã no South Blue.'],
  [6, 'Vânia Magalhães', 'f', 30, 'polidora de lâminas comuns', 'South Blue', 'LOC-004', 'Cidadela da Forja Salgada', 'Polidora de lâminas comuns; quer aprender a polir aço solar um dia.'],
  // ilhas-templo-ki
  [7, 'Heber Dias', 'm', 75, 'zelador de ringue', 'East Blue', '', 'Porto do Sino Dourado', 'Zelador de ringue; quer ver mais um grande torneio limpo.'],
  [7, 'Kika Monteiro', 'f', 34, 'vendedora de espetinhos e arroz', 'East Blue', '', 'Porto do Sino Dourado', 'Vendedora de espetinhos e arroz; quer abrir uma cozinha coberta perto da arena.'],
  [7, 'Saulo Vieira', 'm', 42, 'piloto de balão de carga civil', 'Ilhas do Céu', 'LOC-009', 'Nuvem-de-Âmbar', 'Piloto de balão de carga civil; quer comprar cesto reforçado contra raios.'],
  [7, 'Dulce Pacheco', 'f', 51, 'consertadora de cápsulas', 'East Blue', '', 'Ilhota do Casco de Tartaruga', 'Consertadora de cápsulas; quer montar uma oficina maior no cais.'],
  [7, 'Vitorino Gama', 'm', 46, 'barqueiro civil', 'East Blue', '', 'Ilhota do Casco de Tartaruga', 'Barqueiro civil; quer trocar o remo por vela leve.'],
  [7, 'Yara Fonseca', 'f', 16, 'aprendiz de templo celeste', 'Ilhas do Céu', '', 'Mirante das Pedras Flutuantes', 'Aprendiz de templo celeste; quer dominar o voo curto antes do inverno.'],
  [7, 'Natan Oliveira', 'm', 10, 'ajudante de água', 'East Blue', '', 'Porto do Sino Dourado', 'Ajudante de água; quer entrar na chave infantil no próximo torneio.'],
  [7, 'Dalva Marques', 'f', 38, 'costureira de quimonos', 'Novo Mundo', '', 'Cratera do Punho do Céu', 'Costureira de quimonos; quer criar tecido que aguente vento de aura.'],
  // fortalezas-ferro-negro
  [8, 'Geraldo Siqueira', 'm', 70, 'seleiro de correias de armadura', 'North Blue', '', 'Fortaleza do Falcão de Gelo', 'Seleiro de correias de armadura; quer entregar fivelas firmes que não abram no meio da luta.'],
  [8, 'Vanda Correia', 'f', 45, 'enfermeira de sutura', 'North Blue', '', 'Fortaleza do Falcão de Gelo', 'Enfermeira de sutura; quer montar enfermaria longe da umidade do quartel.'],
  [8, 'Igor Machado', 'm', 11, 'carregador de água da mina', 'North Blue', '', 'Rocha da Mina do Velho Ferro', 'Carregador de água da mina; quer ter um martelo de ferreiro.'],
  [8, 'Marlene Nunes', 'f', 36, 'barqueira de carga de ferro', 'North Blue', '', 'Baía das Espadas Enterradas', 'Barqueira de carga de ferro; quer comprar casco de carvalho grosso.'],
  [8, 'Gervásio Caldas', 'm', 66, 'mineiro aposentado e vigia', 'North Blue', '', 'Rocha da Mina do Velho Ferro', 'Mineiro aposentado e vigia; quer ver o neto fora dos túneis fundos.'],
  [8, 'Jandira Campos', 'f', 16, 'ajudante de amolar e salgar aço', 'Portal do Inferno', '', 'Plataforma do Ferro Consagrado', 'Ajudante de amolar e salgar aço; quer ganhar posto na muralha da Fenda.'],
  [8, 'Diogo Batista', 'm', 33, 'operador de barcaça civil', 'Portal do Inferno', 'LOC-007', 'Cidadela da Fenda Rubra', 'Operador de barcaça civil; quer pagar a aposentadoria do pai no North Blue.'],
  [8, 'Neide Farias', 'f', 48, 'cozinheira de carne salgada', 'North Blue', '', 'Baía das Espadas Enterradas', 'Cozinheira de carne salgada; quer manter a despensa seca.'],
  // oficinas-da-troca
  [9, 'Júlio Braga', 'm', 67, 'torneiro de engrenagens', 'South Blue', '', 'Porto das Próteses de Latão', 'Torneiro de engrenagens; quer deixar as medidas da oficina organizadas pra filha.'],
  [9, 'Suelen Mendes', 'f', 35, 'barqueira de peças', 'South Blue', '', 'Porto das Próteses de Latão', 'Barqueira de peças; quer trocar a caldeira velha.'],
  [9, 'Luan Rangel', 'm', 10, 'catador de parafusos', 'South Blue', '', 'Mina do Vapor Vermelho', 'Catador de parafusos; quer fazer um barquinho a mola cruzar a lagoa.'],
  [9, 'Arlete Sampaio', 'f', 72, 'vendedora de giz e réguas', 'South Blue', '', 'Mina do Vapor Vermelho', 'Vendedora de giz e réguas; quer manter a banca aberta para estudantes pobres.'],
  [9, 'Flávio Gusmão', 'm', 41, 'zelador de cisterna', 'West Blue', 'LOC-011', 'Oásis de Marfim', 'Zelador de cisterna; quer ampliar o reservatório antes do verão seco.'],
  [9, 'Cleusa Teles', 'f', 15, 'ajudante de açougue', 'South Blue', '', 'Cais do Açougue de Pedra', 'Ajudante de açougue; quer aprender alquimia medicinal para ajudar pescadores.'],
  [9, 'Osmar Assis', 'm', 50, 'piloto de barcaça de sucata', 'Portal do Inferno', '', 'Recife da Troca Proibida', 'Piloto de barcaça de sucata; quer voltar ao South Blue.'],
  [9, 'Paloma Freire', 'f', 29, 'montadora de próteses', 'South Blue', '', 'Porto das Próteses de Latão', 'Montadora de próteses; quer criar próteses leves que não doam no frio.'],
  // atois-dos-despertos
  [10, 'Clóvis Chaves', 'm', 71, 'carpinteiro de barcos sem ferro', 'Novo Mundo', '', 'Atol do Ferro Vivo', 'Carpinteiro de barcos sem ferro; quer ensinar o ofício antes de parar.'],
  [10, 'Eliane Lacerda', 'f', 39, 'bibliotecária e professora de abrigo', 'Grand Line', 'LOC-008', 'Refúgio de Raiz-Dura', 'Bibliotecária e professora de abrigo; quer conseguir livros novos para as turmas.'],
  [10, 'Kauan Duarte', 'm', 11, 'ajudante de rede', 'East Blue', '', 'Atol da Maré Rasa', 'Ajudante de rede; quer ver o mar aberto além do recife.'],
  [10, 'Miriam Porto', 'f', 34, 'barqueira de abrigo civil', 'Grand Line', 'LOC-008', 'Refúgio de Raiz-Dura', 'Barqueira de abrigo civil; quer comprar vela cinza que suma na neblina.'],
  [10, 'Renan Coelho', 'm', 27, 'pescador de mergulho', 'Ilha dos Homens-Peixe', '', 'Atol Abissal da Fenda Azul', 'Pescador de mergulho; quer comprar barco próprio.'],
  [10, 'Terezinha Cruz', 'f', 68, 'remendadeira de redes', 'East Blue', '', 'Atol da Maré Rasa', 'Remendadeira de redes; quer ver o atol livre de caçadores.'],
  [10, 'Iago Viana', 'm', 15, 'ajudante de convés civil', 'East Blue', '', 'Atol da Maré Rasa', 'Ajudante de convés civil; quer trabalhar num cargueiro da Grand Line.'],
  [10, 'Dália Soares', 'f', 46, 'lavadeira de uniformes', 'Novo Mundo', '', 'Atol do Ferro Vivo', 'Lavadeira de uniformes; quer manter a lavanderia neutra.'],
  // portos-de-detetives
  [11, 'Edson Barcellos', 'm', 68, 'acendedor de lampiões', 'West Blue', '', 'Ilha do Gasômetro', 'Acendedor de lampiões; quer manter a avenida clara até aposentar.'],
  [11, 'Neusa Peçanha', 'f', 43, 'barqueira de travessia na neblina', 'West Blue', 'LOC-002', 'Porto de Cobre', 'Barqueira de travessia na neblina; quer pagar a reforma do motor leve.'],
  [11, 'Mário Reis', 'm', 10, 'engraxate de praça', 'West Blue', '', 'Ilha do Gasômetro', 'Engraxate de praça; quer comprar uma bicicleta de entrega.'],
  [11, 'Norma Seixas', 'f', 74, 'costureira de capas de chuva', 'West Blue', '', 'Baía da Gárgula', 'Costureira de capas de chuva; quer manter a loja aberta sem dever a cartel.'],
  [11, 'Agenor Novaes', 'm', 37, 'garçom de clube noturno', 'West Blue', 'LOC-002', 'Porto de Cobre', 'Garçom de clube noturno; quer abrir um café honesto de manhã.'],
  [11, 'Cármen Lobato', 'f', 16, 'aprendiz de chaveira', 'West Blue', '', 'Baía da Gárgula', 'Aprendiz de chaveira; quer abrir oficina própria limpa.'],
  [11, 'Wálter Prado', 'm', 52, 'barqueiro de lanterna civil', 'Portal do Inferno', '', 'Ilha do Farol de Sal e Cera', 'Barqueiro de lanterna civil; quer aposentar longe da Fenda Rubra.'],
  [11, 'Zuleica Matos', 'f', 25, 'arquivista de seguros', 'West Blue', 'LOC-002', 'Porto de Cobre', 'Arquivista de seguros; quer desmontar fraudes de seguros sem perder o emprego.']
]);

/** Id estável de um nome: CAN-NOME-EM-MAIUSCULAS (sem acento nem pontuação). */
function npcBankSlug(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Traduz a coluna Classe/Subclasse de uma linha do banco. */
function parseNpcClassSpec(spec) {
  const s = String(spec || '');
  if (s.startsWith('Civil:')) return { kind: 'civil', classId: null, subclass: '', profession: s.slice(6), entity: null };
  if (s.startsWith('Entidade:')) return { kind: 'entidade', classId: null, subclass: '', profession: '', entity: s.slice(9) };
  const [label, subclass] = s.split('/');
  const cls = CREW_CLASSES.find(c => c.label === label);
  return { kind: 'combatente', classId: cls ? cls.id : null, classLabel: label, subclass: subclass || '', profession: '', entity: null };
}

/** Traduz a coluna de afinidade: sistema de poder e tipo de Akuma no Mi. */
function parseNpcAffinitySpec(spec) {
  const s = String(spec || '');
  if (!s) return { affinityId: null, akumaType: null };
  if (s.startsWith('akuma:')) {
    const [type, extra] = s.slice(6).split('+');
    return { affinityId: extra || null, akumaType: type };
  }
  return { affinityId: s, akumaType: null };
}

function buildNpcBankEntry(base) {
  const cls = parseNpcClassSpec(base.classSpec);
  const aff = parseNpcAffinitySpec(base.affinitySpec);
  const extra = base.extra || {};
  const tags = [cls.kind, base.regionBase].concat(cls.classId ? [cls.classId] : [], extra.tags || []);
  const cursed = cls.kind === 'entidade' || extra.cursed === true;
  return Object.freeze({
    id: base.id,
    name: base.name,
    aliases: Object.freeze((extra.aliases || []).slice()),
    gender: base.gender,
    origin: base.origin,
    universe: base.universe || null,
    culture: base.culture,
    kind: cls.kind,
    combatant: cls.kind !== 'civil',
    classId: cls.classId,
    subclass: cls.subclass,
    crewClass: cls.classId ? (cls.classLabel + (cls.subclass ? '/' + cls.subclass : '')) : '',
    profession: cls.profession,
    entity: cls.entity,
    body: cursed ? 'maldito' : null,
    bodyNote: extra.body || cls.entity || '',
    affinityId: aff.affinityId,
    akumaType: aff.akumaType,
    stage: Number(base.stage) || 0,
    rank: base.rank || null,
    regionBase: base.regionBase,
    locId: base.locId || null,
    place: extra.place || '',
    role: base.role,
    bandException: extra.bandException || null,
    sealed: extra.sealed === true,
    antagonist: extra.antagonist === true,
    nullifier: extra.nullifier || null,
    strawHat: extra.strawHat ? Object.freeze(Object.assign({}, extra.strawHat)) : null,
    age: Number(extra.age) || null,
    ageGroup: extra.age ? (NPC_TUNING.ageGroups.find(g => extra.age <= g.ages[1]) || NPC_TUNING.ageGroups[NPC_TUNING.ageGroups.length - 1]).id : null,
    common: extra.common === true,
    tags: Object.freeze(Array.from(new Set(tags)))
  });
}

/**
 * Banco único de NPCs prontos: personagens das obras (origin 'Canônico') e originais do mundo
 * (origin 'Original'). Substitui CANON_CORE_CHARACTERS e o antigo banco de 2.000 nomes repetidos.
 */
const NPC_BANK = Object.freeze([].concat(
  CANON_FIGURE_ROWS.map(([u, name, gender, classSpec, affinitySpec, stage, rank, regionBase, role, extra]) => buildNpcBankEntry({
    id: 'CAN-' + npcBankSlug(name), name, gender, origin: 'Canônico', universe: POWER_SYSTEMS_12[u].universe, culture: CULTURES[u],
    classSpec, affinitySpec, stage, rank, regionBase, role, extra
  })),
  WORLD_ORIGINAL_ROWS.map(([id, name, gender, u, classSpec, affinitySpec, stage, rank, regionBase, locId, role, extra]) => buildNpcBankEntry({
    id, name, gender, origin: 'Original', universe: null, culture: CULTURES[u],
    classSpec, affinitySpec, stage, rank, regionBase, locId, role, extra
  })),
  WORLD_FOLK_ROWS.map(([u, name, gender, age, job, regionBase, locId, place, role]) => buildNpcBankEntry({
    id: 'GEN-' + npcBankSlug(name), name, gender, origin: 'Original', universe: null, culture: CULTURES[u],
    classSpec: 'Civil:' + job, affinitySpec: '', stage: 0, rank: '', regionBase, locId, role, extra: { age, place, common: true }
  }))
));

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
 * Técnicas que um NPC mostra: as mais altas do estágio dele, ataque primeiro (POWER_SYSTEMS_12
 * ou Akuma no Mi). Nomes de técnica do jogo, não falas das obras.
 * @returns {Array<{id: string, name: string, stage: number, kind: string, systemId: string}>}
 */
function npcTechniques(npc) {
  if (!npc || !npc.stage) return [];
  const pool = [];
  const sys = npc.affinityId ? POWER_SYSTEMS_12.find(s => s.id === npc.affinityId) : null;
  if (sys) sys.techniques.forEach(t => pool.push(Object.assign({ systemId: sys.id }, t)));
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
  const range = regionRankRange(c.place || 'East Blue');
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
  const name = npcPick(rnd, names[gender]) + ' ' + npcPick(rnd, names.last);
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
  out.rank = rollRank(rnd, RANK_TIERS[hi], RANK_TIERS[lo]);
  if (tradition && rnd() * 100 < T.affinityFromTraditionPct) out.affinityId = tradition.systemId;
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

// ---------------------------------------------------------------------------
// Aparições raras fora da região (personagens-das-obras.md, seção 3)
// ---------------------------------------------------------------------------

/**
 * Regras: no máximo um evento por arco, nunca em dois arcos seguidos, de 1 a 3 cenas.
 * sceneChancePct é a chance de começar em cada cena de porto na região certa.
 */
const RARE_APPEARANCE_RULES = Object.freeze({ maxPerArc: 1, minArcGap: 2, scenes: Object.freeze([1, 3]), sceneChancePct: 8 });

/** Como cada aparição rara é notada (sign), o convite da cena (label) e o que se vê ao chegar perto (after). */
const RARE_APPEARANCE_SCENES = Object.freeze({
  'RARE-01': Object.freeze({ sign: 'Um corvo pousa no mastro e fica. No mercado, um homem de capa escura compra um pergaminho velho pelo primeiro preço, sem olhar para mais nada.', label: 'Puxar conversa com o homem da capa escura', after: 'Ele responde baixo, poucas palavras, e guarda o pergaminho. Quando o capitão pisca, só o corvo continua ali.' }),
  'RARE-02': Object.freeze({ sign: 'Um barco do tamanho de um caixão está amarrado entre os pesqueiros, e nenhum pescador quer atracar do lado. O dono dorme sentado, com uma espada enorme nas costas.', label: 'Ir até o barco pequeno e falar com o espadachim', after: 'Ele abre um olho só, mede o capitão da bota ao chapéu e parece quase achar graça. Já é mais atenção do que o porto inteiro ganhou.' }),
  'RARE-03': Object.freeze({ sign: 'Uma risada atravessa a rua antes do dono dela. Um velho de farda branca come biscoito sentado num canhão, e os soldados fingem que não viram.', label: 'Sentar perto do velho de farda e aceitar um biscoito', after: 'Ele fala de família o tempo todo e de serviço nenhuma vez. Na saída, bate no ombro do capitão com força de derrubar parede.' }),
  'RARE-04': Object.freeze({ sign: 'Entre a peixaria e o ferreiro há uma loja de doces que ontem não estava lá. O dono abana um leque na porta e cumprimenta todo mundo pelo nome.', label: 'Entrar na loja que ontem não estava ali', after: 'O homem do leque vende um doce, faz três perguntas que parecem bobas e fecha a porta. No dia seguinte, a parede é só parede.' }),
  'RARE-05': Object.freeze({ sign: 'Um menino de cabelo claro come chocolate no telhado da casa mais rica do porto. Um homem parecido com ele espera na sombra, sem fazer barulho nenhum.', label: 'Oferecer ao menino do telhado outro pedaço de chocolate', after: 'O menino aceita e conta mais do que devia. O homem da sombra ouve tudo e não se mexe, o que assusta mais do que uma ameaça.' }),
  'RARE-06': Object.freeze({ sign: 'Os cães do porto não chegam perto de uma caixa de madeira largada no armazém. Quem dorme ali perto acorda com a mesma palavra na boca e não sabe o que ela quer dizer.', label: 'Abrir a caixa de que os cães têm medo', after: 'Dentro da caixa, enrolado em papel de selo, um dedo que não apodrece. O bando embrulha tudo de novo, com mais nós do que antes.' }),
  'RARE-07': Object.freeze({ sign: 'Montaram um tablado de luta na praça, e um homem de roupa laranja já venceu três rodadas pedindo desculpa a cada tombo. O prêmio é comida, e ele parece feliz com isso.', label: 'Dividir a mesa com o lutador de roupa laranja', after: 'Ele come por oito e pergunta, de boca cheia, quem é a pessoa mais forte que o capitão conhece. A resposta deixa o homem com pressa de ir embora.' }),
  'RARE-08': Object.freeze({ sign: 'Chegam à praia pedaços de três navios diferentes. Do alto do penhasco, um guerreiro grande demais para ser gente olha o mar como quem espera visita.', label: 'Subir o penhasco e falar com o guerreiro', after: 'Ele pergunta se há alguém ali que valha o cansaço da espada. O silêncio do capitão parece bastar, e ele volta a olhar o mar.' }),
  'RARE-09': Object.freeze({ sign: 'Um homem de barba dourada paga a conta de toda a taberna e pergunta pela mina fechada. Os mineiros velhos param de rir quando ouvem o nome dela.', label: 'Contar ao homem de barba dourada o que se diz da mina', after: 'Ele agradece com jeito de quem já viveu muito e pede uma coisa só: que ninguém traga nada vermelho lá de dentro.' }),
  'RARE-10': Object.freeze({ sign: 'Uma luz azul cruza o céu contra o vento. Depois, no cais, um homem de jeito cansado compra todo o remédio da botica e pergunta se tem mais.', label: 'Ajudar o homem cansado a achar o remédio que falta', after: 'Ele fala da ilha dele e de gente doente, e nunca do próprio nome. Vai embora quando a rua fica vazia, e a luz azul volta ao céu.' }),
  'RARE-11': Object.freeze({ sign: 'Uma criança se esconde atrás dos barris com as mãos fumegando. Do outro lado da rua, um homem enorme fareja o ar e sorri com dentes demais.', label: 'Tirar a criança de perto do homem que fareja', after: 'O bando leva a criança pelos fundos. O homem enorme guarda o rosto de cada um e desiste sem pressa, como quem deixa para depois.' }),
  'RARE-12': Object.freeze({ sign: 'Um homem de sobretudo fuma na chuva e discute com a água do porto. O estranho é que a água parece responder.', label: 'Perguntar ao homem do sobretudo com quem ele fala', after: 'Ele ri sem vontade e diz que um pescador assinou o que não devia. De manhã o mar está calmo, e ninguém sabe quanto isso custou a ele.' })
});

/** Eventos prontos. figures = ids do banco (ou objeto, quando é uma relíquia). */
const RARE_APPEARANCE_EVENTS = Object.freeze([
  ['RARE-01', 'A névoa que fala', ['CAN-ITACHI-UCHIHA'], 'East Blue', 'Um pergaminho de selo vendido por engano num mercado de vila.'],
  ['RARE-02', 'O espadachim entediado', ['CAN-DRACULE-MIHAWK'], 'East Blue', 'Um boato de espadachim forte; desiste se ninguém for.'],
  ['RARE-03', 'Visita ao neto', ['CAN-MONKEY-D-GARP'], 'East Blue', 'Ir para a vila natal; parte de uma base da Marinha no caminho.'],
  ['RARE-04', 'A loja que não existia', ['CAN-KISUKE-URAHARA'], 'East Blue', 'Esconder um objeto perigoso longe dos poderosos.'],
  ['RARE-05', 'A família pede um alvo', ['CAN-KILLUA-ZOLDYCK', 'CAN-SILVA-ZOLDYCK'], 'West Blue', 'Um contrato de assassinato num nobre local.'],
  ['RARE-06', 'Relíquia do rei', ['CAN-RYOMEN-SUKUNA'], 'South Blue', 'Um dedo do rei das maldições; um feiticeiro da Grand Line vem atrás dele e as maldições crescem no porto.', { relic: 'Dedo de Sukuna' }],
  ['RARE-07', 'O torneio da ilhota', ['CAN-GOKU'], 'East Blue', 'Um torneio pequeno onde ouviu falar de alguém forte.'],
  ['RARE-08', 'O apóstolo à deriva', ['CAN-NOSFERATU-ZODD'], 'North Blue', 'Um guerreiro de nome; deixa um rastro de navios afundados.'],
  ['RARE-09', 'Pedra vermelha', ['CAN-VAN-HOHENHEIM'], 'South Blue', 'Restos de alquimia proibida numa mina.'],
  ['RARE-10', 'A ave que cura', ['CAN-MARCO'], 'Grand Line', 'Remédio raro para a sua ilha.'],
  ['RARE-11', 'Caça ao desperto', ['CAN-DENTES-DE-SABRE'], 'East Blue', 'Uma criança cujo gene acabou de despertar.'],
  ['RARE-12', 'O homem do sobretudo', ['CAN-JOHN-CONSTANTINE'], 'East Blue', 'Desfazer um pacto que um pescador fez com o mar.']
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

// ---------------------------------------------------------------------------
// Bando do Chapéu de Palha (personagens-das-obras.md, seções 2.1.1 e 4)
// ---------------------------------------------------------------------------

/** Os 24 marcos do bando, em ordem. A progressão pelo relógio do mundo é do mundo vivo (Pacote V). */
const STRAW_HAT_MILESTONES = Object.freeze([
  [1, 'O garoto de borracha zarpa', 'East Blue', 'Luffy sai da vila natal e liberta Zoro de uma base da Marinha corrupta.'],
  [2, 'A cidade do palhaço', 'East Blue', 'Buggy é derrotado; Nami acompanha o bando por interesse.'],
  [3, 'O mordomo pirata', 'East Blue', 'O plano de Kuro contra a vila falha; Usopp entra e o bando ganha o primeiro navio.'],
  [4, 'O restaurante no mar', 'East Blue', 'Don Krieg cai; Mihawk vence Zoro sem matá-lo; Sanji entra.'],
  [5, 'A ilha libertada', 'East Blue', 'Arlong cai e a ilha da Nami fica livre; ela entra de vez.'],
  [6, 'A cidade da execução', 'Grand Line', 'Luffy escapa de Smoker e da execução; o bando entra na Grand Line.'],
  [7, 'A baleia e a cidade dos caçadores', 'Grand Line', 'Passam pela montanha das correntes; a cidade de caçadores de recompensa cai.'],
  [8, 'A ilha dos gigantes', 'Grand Line', 'Dois gigantes duelam há gerações; agentes de Crocodile atacam.'],
  [9, 'O reino de inverno', 'Grand Line', 'Um tirano é deposto; Chopper entra.'],
  [10, 'O reino do deserto', 'Grand Line', 'Crocodile é derrotado e a guerra civil termina; Robin entra.'],
  [11, 'A cidade do mentiroso', 'Grand Line', 'Briga com um bando violento; pistas da ilha no céu.'],
  [12, 'A ilha no céu', 'Ilhas do Céu', 'Enel cai; os povos do céu ficam em paz.'],
  [13, 'A cidade dos estaleiros e a ilha judicial', 'Grand Line', 'O bando enfrenta o governo para resgatar Robin; Franky entra; o navio novo nasce.'],
  [14, 'O navio fantasma', 'Grand Line', 'Um senhor da guerra que rouba sombras cai; Brook entra; Kuma aparece.'],
  [15, 'O arquipélago dos mangues', 'Grand Line', 'Luffy agride um nobre do mundo; Kuma separa o bando.'],
  [16, 'A ilha das guerreiras', 'Grand Line', 'Luffy passa pela ilha da imperatriz pirata, no Calm Belt, a caminho da prisão.'],
  [17, 'A prisão submarina', 'Grand Line', 'Luffy invade a grande prisão para salvar o irmão; fuga em massa.'],
  [18, 'A guerra no QG da Marinha', 'Grand Line', 'Guerra total entre Marinha e um imperador; o irmão do Luffy morre.'],
  [19, 'O reencontro', 'Grand Line', 'Depois do treino, o bando se reúne mais forte e parte.'],
  [20, 'A ilha dos homens-peixe', 'Ilha dos Homens-Peixe', 'Golpe de homens-peixe radicais é derrotado.'],
  [21, 'A ilha meio fogo meio gelo', 'Novo Mundo', 'Aliança com Law contra um laboratório; Jinbe se aproxima do bando.'],
  [22, 'O reino dos brinquedos', 'Novo Mundo', 'O rei das cordas que manipula o reino cai.'],
  [23, 'O reino dos doces', 'Novo Mundo', 'Fuga do território de uma imperatriz; Jinbe entra de vez.'],
  [24, 'O país dos samurais', 'Novo Mundo', 'Aliança grande derruba um imperador e liberta o país.']
].map(([n, title, region, outcome]) => Object.freeze({ n, title, region, outcome })));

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
const PROMISE_RULES = Object.freeze({
  minRelation: 1, dueDays: 14, graceDays: 3, maxOpen: 3, supplies: 4,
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

/** De quantos em quantos dias dois bandos do mesmo mar se enfrentam (o dia certo sai da semente). */
const CREW_CLASH_EVERY_DAYS = 7;

/** Chance diária (%) de um ato sem testemunha ser descoberto, e por quantos dias ele ainda pode ser. */
const DEED_DISCOVERY = Object.freeze({ dailyPct: 4, maxDays: 30 });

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
      if (e.rank || e.affinityId || e.akumaType || e.classId || e.stage) issues.push(e.id + ': civil com classe, rank ou afinidade');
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
    rank: src.rank || null,
    tier: src.rank || '—',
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
      const p = rollProceduralNpc(npcRng('renomear|' + (n.id || n.name)), { place: n.sea || 'East Blue', forceKind: 'civil', ageGroup: 'adulto' });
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

// =============================================================================
// ARCO 1 COM RESULTADO FIXO (Pacote A1)
// O caminho, as pessoas e as escolhas variam; os marcos abaixo sempre acontecem.
// Fonte: adendo A1 da auditoria; faccoes-e-bandos.md, seções 11.2 e 11.3.
// O diretor (UVP_ARC1, módulo 11) só confere estes marcos no estado e oferece a cena;
// quem muda o estado são os motores de sempre (tripulação, combate, ficha de poder, itens).
// =============================================================================

/** Dados do arco 1: marcos, ritmo, antagonista, rival, horas por ação e maré. */
const ARC1_RULES = Object.freeze({
  milestones: Object.freeze([
    Object.freeze({ id: 'rival', label: 'Cruzar com a tripulação rival' }),
    Object.freeze({ id: 'bracoDireito', label: 'Primeiro companheiro: um Combatente, o braço direito' }),
    Object.freeze({ id: 'navegador', label: 'Um(a) Navegador(a) a bordo' }),
    Object.freeze({ id: 'antagonista', label: 'O fim de quem mandava no cais' }),
    Object.freeze({ id: 'tesouro', label: 'O tesouro que ele guardava' }),
    Object.freeze({ id: 'gancho', label: 'Deixar o mar inicial' })
  ]),
  /** Ritmo em número de cenas: quando o diretor garante que a oportunidade aparece. */
  pacing: Object.freeze({
    rivalLatestScene: 3,        // a rival aparece no máximo na 3ª cena
    antagonistFromScene: 2,     // o antagonista é apresentado a partir da 2ª cena
    companionEveryScenes: 2,    // sem o companheiro do marco, alguém da classe aparece a cada 2 cenas
    confrontMinScene: 4,        // o confronto final é oferecido a partir da 4ª cena
    ignoreScenes: 12,           // o capitão deixou para lá: a rival resolve e fica com o cofre
    pursueScenes: 3             // o bando mudou de ilha: o antagonista chega atrás
  }),
  antagonist: Object.freeze({
    // Abaixo dos capitães de bando jovem (rank C): o East Blue é calmo e o primeiro chefe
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
    'East Blue': Object.freeze(['sn-01', 'sn-05', 'sn-10']),
    'West Blue': Object.freeze(['sn-02', 'sn-06']),
    'North Blue': Object.freeze(['sn-03', 'sn-08']),
    'South Blue': Object.freeze(['sn-04', 'sn-07'])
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
    provocar: Object.freeze({ delta: -1, label: 'provocou o bando rival' }),
    humilhar: Object.freeze({ delta: -2, betrayal: true, label: 'humilhou o bando rival em público' }),
    trair: Object.freeze({ delta: -3, betrayal: true, label: 'traiu a palavra dada' }),
    atacarPelasCostas: Object.freeze({ delta: -3, betrayal: true, label: 'atacou pelas costas' })
  }),
  /** Horas que cada tipo de ação gasta no relógio (o dia vira à meia-noite pelo relógio único). */
  hoursByAction: Object.freeze({
    default: 3, combat: 1, recruit: 1, social: 2, clue: 3, seek_companion: 3,
    rest_respiro: 8, voyage_day: 24, arc_rival: 2, arc_antagonist: 4, arc_treasure: 2, arc_depart: 1, faction_step: 2,
    arc_voyage: 1, arc_contract: 2, arc_member_deed: 4, arc_prep: 3, arc_climax: 2, arc_hold: 1, arc_hide: 24, arc_escape: 1, arc_rescue: 4, arc_truth: 3,
    train_power: 4, collect_material: 3, scout_place: 4,
    mentor_civil: 4, rare_meet: 1, straw_hat: 4, warlord_pact: 3, give_word: 1, culture_act: 4, culture_event: 2
  }),
  /** Maré: duas cheias por dia, cada uma 25 minutos mais tarde que a do ciclo anterior. */
  tide: Object.freeze({ firstHighMinute: 6 * 60, periodMinutes: 745, fullWindowMinutes: 90 }),
  hook: Object.freeze({
    destination: 'Montanha Reversa',
    objective: 'Levar o bando até a Montanha Reversa, a porta da Grand Line.',
    rumor: 'Dizem que quem chega à Montanha Reversa com o mar a favor sobe a corrente até a Grand Line.'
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
  const ids = ARC1_RULES.rivalByBlue[startingSea] || ARC1_RULES.rivalByBlue['East Blue'];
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

// ============================================================================
// MUNDO VIVO (Pacote V) — CLIMA E MAR
// ============================================================================
// O tempo de cada região é uma sequência de frentes (céu aberto, nevoeiro, tempestade...) que
// duram de 1 a 3 dias. A sequência é função pura da semente da campanha, da região e do dia:
// nada é guardado e a mesma semente dá o mesmo tempo. A chance de cada frente segue a região
// (REGION_DIFFICULTY): o East Blue é calmo, a Grand Line instável e o Novo Mundo extremo. A parte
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
    'East Blue': Object.freeze({ days: Object.freeze([2, 3]), weights: Object.freeze({ ceu_aberto: 30, brisa: 26, calmaria: 14, chuva: 18, nevoeiro: 6, vento_proa: 4, tempestade: 2 }) }),
    'West Blue': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 26, brisa: 20, calmaria: 18, chuva: 18, nevoeiro: 10, vento_proa: 4, tempestade: 4 }) }),
    'North Blue': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 18, brisa: 18, calmaria: 8, chuva: 30, nevoeiro: 10, vento_proa: 4, nevasca: 8, tempestade: 4 }) }),
    'South Blue': Object.freeze({ days: Object.freeze([1, 3]), weights: Object.freeze({ ceu_aberto: 22, brisa: 18, calmaria: 12, chuva: 28, nevoeiro: 6, vento_proa: 6, tempestade: 8 }) }),
    'Grand Line': Object.freeze({ days: Object.freeze([1, 2]), weights: Object.freeze({ ceu_aberto: 18, brisa: 14, calmaria: 10, chuva: 23, nevoeiro: 6, vento_proa: 5, anomalia: 12, nevasca: 3, tempestade: 7, ciclone: 2 }) }),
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
 * Sorteia a frente que começa num dia (função pura).
 * @param {string} region região de REGION_DIFFICULTY
 * @param {number} startDay primeiro dia da frente
 * @param {string} seedKey semente da campanha
 * @param {string|null} prevKind frente anterior (extremas não se repetem)
 * @returns {{kind: string, sinceDay: number, untilDay: number}}
 */
function rollWeatherFront(region, startDay, seedKey, prevKind) {
  const reg = WEATHER_TUNING.regions[region] || WEATHER_TUNING.regions['East Blue'];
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
  let region = 'East Blue';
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
  const path = Array.isArray(vg && vg.path) && vg.path.length ? vg.path : ['East Blue'];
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
const ROUTE_WEATHER_SEAS = Object.freeze(['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo']);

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

// ---------------------------------------------------------------------------
// Mundo vivo (Pacote V), etapa 2: facções com agenda (docs/lore/faccoes-e-bandos.md, seções 1, 11.5, 12 a 14)
// Dados e funções puras. O motor é o UVP_LIVING_WORLD (módulo 11); a IA só narra o resultado.
// ---------------------------------------------------------------------------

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
    Object.freeze({ min: 45, region: 'Grand Line', label: 'Em Ascensão na Grand Line' }),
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
const FACTION_SHEETS = Object.freeze([
  { id: 'fac-gov', art: 'o', nome: 'Governo Mundial', tipo: 'governo', ritmo: 'governo', tradicao: 'Corsários (One Piece)', sede: 'Terra Santa, sobre a Red Line', sedeRegiao: 'Grand Line',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: { min: 'C', max: 'S' }, topo: 'SSS', pessoas: 30,
    rostos: [], metodos: 'Lei, recompensa, propaganda, verba para a Marinha, pacto dos Corsários', agrada: 'Entregar procurado, servir quando chamado', ofende: 'Agredir Nobre Mundial, ler a história apagada, libertar ilha de tirano aliado',
    racha: 'Reis do conselho que querem autonomia contra os Cinco Anciões', segredo: 'MYS-005 e MYS-006: crises falsas por verba e o custo escondido do pacto dos Corsários',
    metas: [
      { meta: 'Manter a ordem como ela é: os reis no lugar e o passado enterrado', passos: [{ tipo: 'PROPAGANDA', regiao: 'presenca', alvo: 'manchete' }, { tipo: 'CARTAZ', regiao: 'presenca', alvo: 'bando' }, { tipo: 'SABOTAGEM', regiao: 'Grand Line', alvo: 'faccao:fac-rev' }] },
      { meta: 'Nenhum poder grande fora do controle dele', passos: [{ tipo: 'PACTO', regiao: 'Grand Line', alvo: 'faccao:fac-gov-cors' }, { tipo: 'CARTAZ', regiao: 'presenca', alvo: 'bando' }, { tipo: 'BLOQUEIO', regiao: 'presenca', alvo: 'regiao' }] }
    ] },
  { id: 'fac-gov-cp', art: 'a', nome: 'Cipher Pol', tipo: 'espionagem', ritmo: 'espionagem', tradicao: 'Corsários (One Piece)', sede: 'Terra Santa', sedeRegiao: 'Grand Line',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: { min: 'B', max: 'S' }, topo: 'SS', pessoas: 4,
    rostos: [], metodos: 'Disfarce, assassinato, sequestro, sabotagem, prova forjada', agrada: 'Entregar quem lê a história apagada', ofende: 'Expor um agente, proteger arqueólogo',
    racha: 'Agentes que servem o Governo contra os que servem os Nobres', segredo: 'Monta as provas forjadas do arco 5 quando o conspirador é do Governo',
    metas: [
      { meta: 'Rastrear quem lê a história apagada e quem ameaça o pacto dos reis', passos: [{ tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }, { tipo: 'SABOTAGEM', regiao: 'Grand Line', alvo: 'faccao:fac-rev' }, { tipo: 'PROPAGANDA', regiao: 'presenca', alvo: 'manchete' }] },
      { meta: 'Calar tecnologia proibida antes que ela chegue ao mercado', passos: [{ tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-mn' }, { tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }] }
    ] },
  { id: 'fac-gov-cors', plural: true, art: 'os', nome: 'Corsários do Governo', tipo: 'pacto', ritmo: 'frota', tradicao: 'Corsários (One Piece)', sede: 'Nenhuma', sedeRegiao: 'Grand Line',
    presenca: ['Grand Line', 'Novo Mundo'], faixaLocal: { min: 'S', max: 'SSS' }, topo: 'SSS', pessoas: 12,
    rostos: ['Dracule Mihawk', 'Crocodile', 'Donquixote Doflamingo', 'Boa Hancock', 'Bartholomew Kuma', 'Gecko Moria'], metodos: 'Licença do Governo, frota própria, negócio sujo', agrada: 'Não atrapalhar os negócios deles', ofende: 'Atacar território de um Corsário',
    racha: 'Corsários leais ao pacto contra os que usam a licença para outra coisa', segredo: 'MYS-006: cláusulas que obrigam a caçar quem o Governo mandar',
    metas: [
      { meta: 'Servir quando chamados e lucrar no resto do tempo', passos: [{ tipo: 'TOMADA', regiao: 'Grand Line', alvo: 'ilha_alheia' }, { tipo: 'RECRUTAMENTO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'bando' }, { tipo: 'RUPTURA', regiao: 'Grand Line', alvo: 'faccao:fac-mar' }] }
    ] },
  { id: 'fac-mar', art: 'a', nome: 'Marinha', tipo: 'militar', ritmo: 'marinha', tradicao: 'Corsários (One Piece)', sede: 'QG da Marinha, Grand Line', sedeRegiao: 'Grand Line',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: 'regiao', topo: 'SSS', pessoas: 40,
    rostos: ['Garp', 'Smoker', 'Tashigi', 'NPC-004', 'ANT-01'], metodos: 'Patrulha, bloqueio, cartaz, prisão, execução pública', agrada: 'Entregar procurado, salvar civis', ofende: 'Atacar navio da Marinha, soltar preso',
    racha: 'Justiça absoluta, justiça que pondera e justiça que se vende', segredo: 'MYS-005: verba naval financiando pirata',
    metas: [
      { meta: 'Fechar a entrada da Grand Line aos bandos novos', passos: [{ tipo: 'PATRULHA', regiao: 'presenca', alvo: 'regiao' }, { tipo: 'CARTAZ', regiao: 'presenca', alvo: 'bando' }, { tipo: 'BLOQUEIO', regiao: 'Grand Line', alvo: 'regiao' }, { tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }] },
      { meta: 'Manter de pé a imagem de que o mar tem dono', passos: [{ tipo: 'PATRULHA', regiao: 'presenca', alvo: 'regiao' }, { tipo: 'TOMADA', regiao: 'presenca', alvo: 'ilha_alheia' }, { tipo: 'PROPAGANDA', regiao: 'presenca', alvo: 'manchete' }, { tipo: 'CARTAZ', regiao: 'presenca', alvo: 'bando' }] }
    ] },
  { id: 'fac-hun', plural: true, art: 'as', nome: 'Guildas de Caçadores', tipo: 'guilda', ritmo: 'guilda', tradicao: 'Guildas de Caçadores (Hunter x Hunter)', sede: 'Bastilha de Escória (LOC-010), Novo Mundo', sedeRegiao: 'Novo Mundo',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: 'regiao', topo: 'SSS', pessoas: 10,
    rostos: ['Gon', 'Killua', 'Kurapika', 'Hisoka'], metodos: 'Licença, contrato, caçada, arena', agrada: 'Cumprir contrato, entregar procurado vivo, pagar a taxa', ofende: 'Roubar presa de caçador licenciado, sabotar a arena',
    racha: 'Caçadores que só querem dinheiro contra os que caçam por causa', segredo: 'Contratos pagos pelo Governo por desperto vivo',
    metas: [
      { meta: 'Manter o monopólio da licença e lucrar com cada caçada', passos: [{ tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }, { tipo: 'RECRUTAMENTO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }, { tipo: 'PACTO', regiao: 'presenca', alvo: 'faccao:fac-mar' }] }
    ] },
  { id: 'fac-mn', art: 'a', nome: 'Rede do Lacre de Chumbo', tipo: 'crime', ritmo: 'crime', tradicao: 'Corsários (One Piece)', sede: 'Sem sede (células)', sedeRegiao: 'West Blue',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line'], faixaLocal: { min: 'D', max: 'A' }, topo: 'SS', pessoas: 8,
    rostos: ['ORG-003'], metodos: 'Contrabando, documento falso, emboscada, veneno', agrada: 'Pagar em dia, guardar segredo, levar carga sem abrir', ofende: 'Delatar uma célula, abrir carga, roubar um lote',
    racha: 'Células que vendem para quem pagar contra as que têm lado', segredo: 'MYS-005: informante pago num comando regional da Marinha',
    metas: [
      { meta: 'Controlar o contrabando de mapas, documentos falsos e peças raras', passos: [{ tipo: 'LEILAO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'RECRUTAMENTO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-mar' }, { tipo: 'TOMADA', regiao: 'presenca', alvo: 'ilha_alheia' }] },
      { meta: 'Fazer o porto inteiro depender do porão', passos: [{ tipo: 'PACTO', regiao: 'Grand Line', alvo: 'faccao:fac-gov-cors' }, { tipo: 'LEILAO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'RUPTURA', regiao: 'presenca', alvo: 'faccao:fac-hun' }] }
    ] },
  { id: 'fac-rev', art: 'o', nome: 'Exército Revolucionário', tipo: 'rebelde', ritmo: 'rebelde', tradicao: 'Corsários (One Piece)', sede: 'Escondida, Grand Line', sedeRegiao: 'Grand Line',
    presenca: ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: { min: 'C', max: 'S' }, topo: 'SSS', pessoas: 6,
    rostos: [], metodos: 'Levante popular, resgate, sabotagem, contrabando de armas, informação', agrada: 'Libertar uma ilha, salvar perseguido do Governo, recusar convite de Corsário', ofende: 'Entregar revolucionário, servir Nobre, aceitar o pacto dos Corsários',
    racha: 'Os que aceitam sangue civil pela causa e os que não aceitam', segredo: 'O líder só existe como rumor',
    metas: [
      { meta: 'Derrubar reis que servem o Governo, um por vez', passos: [{ tipo: 'RECRUTAMENTO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-gov' }, { tipo: 'LEVANTE', regiao: 'presenca', alvo: 'ilha_do_governo' }] },
      { meta: 'Revelar a história apagada', passos: [{ tipo: 'PROPAGANDA', regiao: 'presenca', alvo: 'manchete' }, { tipo: 'SABOTAGEM', regiao: 'Grand Line', alvo: 'faccao:fac-gov-cp' }] }
    ] },
  { id: 'fac-yonkou', plural: true, art: '', nome: 'Os quatro Imperadores', tipo: 'frotas piratas', ritmo: 'frota', tradicao: 'Corsários (One Piece)', sede: 'Novo Mundo', sedeRegiao: 'Novo Mundo',
    presenca: ['Novo Mundo'], faixaLocal: { min: 'A', max: 'SS' }, topo: 'SSS', pessoas: 60,
    rostos: ['Shanks', 'Barba Branca', 'Big Mom', 'Kaido', 'Marco'], metodos: 'Bandeira sobre ilhas, tributo, guerra de frota', agrada: 'Respeitar a bandeira', ofende: 'Tocar numa ilha sob a bandeira',
    racha: 'Quatro frotas que só se juntam contra o Governo', segredo: 'O que cada Imperador procura no fim da rota',
    metas: [
      { meta: 'Guardar e alargar os territórios no Novo Mundo', passos: [{ tipo: 'PATRULHA', regiao: 'Novo Mundo', alvo: 'regiao' }, { tipo: 'TOMADA', regiao: 'Novo Mundo', alvo: 'ilha_alheia' }, { tipo: 'RECRUTAMENTO', regiao: 'Novo Mundo', alvo: 'ilha' }, { tipo: 'SABOTAGEM', regiao: 'Novo Mundo', alvo: 'faccao:fac-mar' }, { tipo: 'RUPTURA', regiao: 'Novo Mundo', alvo: 'faccao:fac-gov-cors' }] }
    ] },
  { id: 'fac-peixe', art: 'o', nome: 'Reino dos Homens-Peixe', tipo: 'reino', ritmo: 'reino', tradicao: 'Corsários (One Piece)', sede: 'Ilha dos Homens-Peixe', sedeRegiao: 'Ilha dos Homens-Peixe',
    presenca: ['Ilha dos Homens-Peixe'], faixaLocal: { min: 'B', max: 'A' }, topo: 'S', pessoas: 50,
    rostos: ['Jinbe'], metodos: 'Guarda real, passagem submarina, diplomacia', agrada: 'Tratar homem-peixe como gente, libertar escravo', ofende: 'Preconceito, caça de sereia',
    racha: 'Os que querem a superfície e os radicais que querem vingança', segredo: 'A promessa antiga de mudar o reino para a superfície',
    metas: [
      { meta: 'Guardar a passagem e o reino', passos: [{ tipo: 'PATRULHA', regiao: 'Ilha dos Homens-Peixe', alvo: 'regiao' }, { tipo: 'RECRUTAMENTO', regiao: 'Ilha dos Homens-Peixe', alvo: 'ilha' }, { tipo: 'PACTO', regiao: 'Ilha dos Homens-Peixe', alvo: 'faccao:fac-gov' }] }
    ] },
  { id: 'fac-shino', art: 'a', nome: 'Ordem dos Selos Ocultos', tipo: 'ordem', ritmo: 'ordem', tradicao: 'Clãs de Selos (Naruto)', sede: 'Névoa-Tinta (LOC-003), North Blue', sedeRegiao: 'North Blue',
    presenca: ['North Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: 'regiao', topo: 'SS', pessoas: 12,
    rostos: ['NPC-003', 'Kakashi', 'Iruka'], metodos: 'Escolta, selo, perseguição de desertor', agrada: 'Devolver pergaminho, respeitar o clã', ofende: 'Vender selo ao mercado negro',
    racha: 'Clãs que vivem de contrato contra o conselho', segredo: 'Os pergaminhos que os desertores levaram',
    metas: [
      { meta: 'Trazer de volta os desertores e não deixar nenhum selo ir ao mercado negro', passos: [{ tipo: 'CACADA', regiao: 'presenca', alvo: 'bando' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-mn' }, { tipo: 'RECRUTAMENTO', regiao: 'North Blue', alvo: 'ilha' }] }
    ] },
  { id: 'fac-juju', art: 'o', nome: 'Convento das Maldições', tipo: 'ordem', ritmo: 'ordem', tradicao: 'Conventos de Barreiras (Jujutsu)', sede: 'Escolas do West Blue', sedeRegiao: 'West Blue',
    presenca: ['West Blue', 'Grand Line', 'Novo Mundo'], faixaLocal: 'regiao', topo: 'SSS', pessoas: 10,
    rostos: ['Nobara', 'Panda', 'Gojo', 'ORG-007'], metodos: 'Exorcismo, barreira, voto', agrada: 'Entregar relíquia, isolar maldição', ofende: 'Vender relíquia, soltar maldição',
    racha: 'Os anciões contra os professores que querem mudar a escola', segredo: 'O rei das maldições selado no Inferno',
    metas: [
      { meta: 'Recolher as relíquias do rei das maldições antes que alguém junte todas', passos: [{ tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-mn' }, { tipo: 'PATRULHA', regiao: 'presenca', alvo: 'regiao' }, { tipo: 'RECRUTAMENTO', regiao: 'West Blue', alvo: 'ilha' }] }
    ] },
  { id: 'fac-bc', plural: true, art: 'as', nome: 'Ordens do Grimório', tipo: 'ordem', ritmo: 'ordem', tradicao: 'Reinos de Grimórios (Black Clover)', sede: 'Reino de ilha continental, Grand Line', sedeRegiao: 'Grand Line',
    presenca: ['Grand Line', 'West Blue', 'Novo Mundo'], faixaLocal: 'regiao', topo: 'SS', pessoas: 20,
    rostos: ['Yami Sukehiro', 'Asta', 'Noelle', 'Mereoleona', 'ORG-002'], metodos: 'Esquadrões de cavaleiros magos', agrada: 'Devolver relíquia escrita, defender plebeu', ofende: 'Roubar grimório, servir o Governo contra o reino',
    racha: 'A nobreza maga despreza quem nasceu sem magia', segredo: 'Relíquias guardadas longe do Governo',
    metas: [
      { meta: 'Buscar relíquias escritas fora do alcance do Governo antes dele', passos: [{ tipo: 'PATRULHA', regiao: 'presenca', alvo: 'regiao' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-gov-cp' }, { tipo: 'RECRUTAMENTO', regiao: 'Grand Line', alvo: 'ilha' }] }
    ] },
  { id: 'fac-x', art: 'o', nome: 'Refúgio dos Despertos', tipo: 'ordem', ritmo: 'ordem', tradicao: 'Atóis dos Despertos (X-Men / Marvel)', sede: 'Atol do Refúgio, Grand Line', sedeRegiao: 'Grand Line',
    presenca: ['Grand Line', 'East Blue', 'West Blue', 'North Blue', 'South Blue'], faixaLocal: 'regiao', topo: 'SS', pessoas: 8,
    rostos: ['Charles Xavier', 'Ciclope', 'Tempestade', 'ORG-006'], metodos: 'Resgate, abrigo, ensino', agrada: 'Proteger desperto, esconder fugitivo', ofende: 'Entregar desperto aos caçadores',
    racha: 'O Refúgio contra a Irmandade de Magneto', segredo: 'O Governo paga por desperto vivo; ninguém sabe para quê',
    metas: [
      { meta: 'Tirar crianças despertas das ilhas antes dos caçadores', passos: [{ tipo: 'RECRUTAMENTO', regiao: 'presenca', alvo: 'ilha' }, { tipo: 'SABOTAGEM', regiao: 'presenca', alvo: 'faccao:fac-hun' }, { tipo: 'PATRULHA', regiao: 'presenca', alvo: 'regiao' }] }
    ] }
].map(f => Object.freeze(Object.assign({}, f, { presenca: Object.freeze(f.presenca.slice()), rostos: Object.freeze(f.rostos.slice()), metas: Object.freeze(f.metas.map(m => Object.freeze({ meta: m.meta, passos: Object.freeze(m.passos.map(p => Object.freeze(Object.assign({}, p)))) }))) }))));

/** Agenda de bando (seção 11.1): crescer, brigar com os vizinhos e firmar um porto. */
const CREW_AGENDA = Object.freeze([
  Object.freeze({ tipo: 'RECRUTAMENTO', alvo: 'ilha' }),
  Object.freeze({ tipo: 'SABOTAGEM', alvo: 'bando' }),
  Object.freeze({ tipo: 'RECRUTAMENTO', alvo: 'ilha' }),
  Object.freeze({ tipo: 'TOMADA', alvo: 'ilha_alheia' })
]);

/** Assentos dos Corsários do Governo (seção 3.4). */
const SHICHIBUKAI_SEATS = Object.freeze([
  [1, 'Dracule Mihawk', 'SSS', 'Novo Mundo', 'Maior espadachim conhecido.', null],
  [2, 'Crocodile', 'S', 'Grand Line', 'Rede de influência clandestina no reino do deserto.', 10],
  [3, 'Donquixote Doflamingo', 'SS', 'Novo Mundo', 'Submundo, armas e o corretor do Novo Mundo.', 22],
  [4, 'Boa Hancock', 'S', 'Calm Belt (ilha das guerreiras)', 'Protetora de ilha fechada.', null],
  [5, 'Bartholomew Kuma', 'S', 'Grand Line', 'Silencioso e obediente ao Governo.', null],
  [6, 'Gecko Moria', 'S', 'Grand Line (névoa)', 'Senhor do navio fantasma que rouba sombras.', 14],
  [7, null, '—', '—', 'O Governo oferece a quem servir aos interesses dele.', null]
].map(([seat, name, tier, base, note, leavesAt]) => Object.freeze({ seat, name, tier, base, note, leavesAt })));

/** Imperadores (seção 8): assento, nome, território. O território no Novo Mundo segue o assento. */
const YONKOU_SEATS = Object.freeze([
  [1, 'Shanks / Piratas do Ruivo', 'Setor norte', 'Evita guerra; passa quem não faz bagunça.'],
  [2, 'Barba Branca / Edward Newgate', 'Setor central', 'Ilhas sob a bandeira dele são protegidas.'],
  [3, 'Charlotte Linlin / Big Mom', 'Arquipélago doce', 'Cobra tributo em doce; quem não paga perde a ilha.'],
  [4, 'Kaido / Piratas das Feras', 'Setor do ferro', 'Quer guerra; recruta os fortes.']
].map(([seat, name, territory, rule]) => Object.freeze({ seat, name, territory, rule })));

/**
 * Marcos do Chapéu de Palha no relógio do mundo (personagens-das-obras.md, seção 4) e o que mudam nas
 * facções (faccoes-e-bandos.md, seção 14.7). Dias entre marcos pela região; depois do marco 18 o bando
 * treina por `trainingDays`. A ilha de cada marco sai da semente, na região do marco.
 */
const STRAW_HAT_TUNING = Object.freeze({
  firstDay: 4,
  daysByRegion: Object.freeze({ 'East Blue': Object.freeze([5, 8]), 'Grand Line': Object.freeze([9, 14]), 'Ilhas do Céu': Object.freeze([10, 14]), 'Ilha dos Homens-Peixe': Object.freeze([8, 12]), 'Novo Mundo': Object.freeze([14, 20]) }),
  trainingDays: 45,
  effects: Object.freeze({
    1: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'East Blue', delta: 1, text: 'Base podre do East Blue cai; o capitão da base vai preso.' }]),
    5: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'East Blue', delta: 1, text: 'Arlong cai; a ilha sai do controle dele; primeira recompensa do garoto de borracha.' }]),
    6: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Grand Line', delta: 1, text: 'Smoker passa a caçar o bando do Chapéu de Palha.' }]),
    10: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 2, text: 'Crocodile preso; a Baroque Works acaba; o assento 2 dos Corsários fica vago.' }]),
    13: Object.freeze([{ op: 'heat', fac: 'fac-gov', region: 'Grand Line', delta: 2, text: 'A ilha judicial cai; o Governo declara guerra ao bando; uma unidade do Cipher Pol é derrotada.' }, { op: 'setback', fac: 'fac-gov-cp', steps: 2 }]),
    14: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 6, text: 'O senhor do navio fantasma cai; o assento 6 dos Corsários fica vago.' }]),
    17: Object.freeze([{ op: 'heat', fac: 'fac-mar', region: 'Grand Line', delta: 2, text: 'Presos perigosos soltos: o mercado negro e os piratas ganham força; a Marinha fica em alerta.' }, { op: 'people', fac: 'fac-mn', delta: 4 }]),
    18: Object.freeze([{ op: 'seat', kind: 'yonkou', seat: 2, status: 'em disputa', text: 'Barba Branca morre; o território dele entra em disputa; a Marinha leva o QG para o Novo Mundo e recruta em massa.' }, { op: 'hq', fac: 'fac-mar', region: 'Novo Mundo' }, { op: 'people', fac: 'fac-mar', delta: 10 }]),
    20: Object.freeze([{ op: 'pact', a: 'fac-peixe', b: 'fac-gov', text: 'Os radicais homens-peixe caem; o reino se aproxima da superfície.' }]),
    22: Object.freeze([{ op: 'seat', kind: 'shichibukai', seat: 3, text: 'Doflamingo cai; o assento 3 fica vago; o corretor do Novo Mundo some e o mercado negro se reorganiza.' }, { op: 'setback', fac: 'fac-mn', steps: 2 }]),
    23: Object.freeze([{ op: 'heat', fac: 'fac-yonkou', region: 'Novo Mundo', delta: 1, text: 'Big Mom põe o bando do Chapéu de Palha na lista negra.' }]),
    24: Object.freeze([{ op: 'seat', kind: 'yonkou', seat: 4, holder: 'Monkey D. Luffy / Chapéu de Palha', text: 'Kaido cai; o garoto de borracha vira Imperador.' }])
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
  const r = (REGION_DIFFICULTY.regions[region]) || REGION_DIFFICULTY.regions['East Blue'];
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
  if (/Marinha/.test(a) && !/Sem Marinha|sem Marinha/.test(a)) fac = 'fac-mar';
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

/** Atraso de notícia entre regiões (seção 14.4): mesma região 1 dia, Blues entre si 3, senão estimateNewsDelayDays. */
function newsDelayBetweenRegions(from, to) {
  if (from === to) return 1;
  const blue = (r) => /Blue$/.test(String(r || ''));
  if (blue(from) && blue(to)) return 3;
  const seaOf = (r) => blue(r) ? 'East Blue' : (['Novo Mundo', 'Portal do Inferno', 'Inferno'].includes(r) ? 'Novo Mundo' : 'Grand Line');
  const w = (typeof window !== 'undefined' && window.UVP_WORLD) ? window.UVP_WORLD : null;
  if (w && typeof w.estimateNewsDelayDays === 'function') return w.estimateNewsDelayDays(seaOf(from), seaOf(to));
  const order = { 'East Blue': 0, 'Grand Line': 1, 'Novo Mundo': 2 };
  const d = Math.abs(order[seaOf(from)] - order[seaOf(to)]);
  return d === 0 ? 1 : d === 1 ? 4 : 9;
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
      const span = T.daysByRegion[m.region] || T.daysByRegion['Grand Line'];
      const rnd = npcRng('chapeu|' + String(seedKey || 'uvp') + '|' + m.n);
      day += span[0] + Math.floor(rnd() * (span[1] - span[0] + 1));
      if (prev.n === 18) day += T.trainingDays;
    }
    const isl = islandsOfRegion(m.region);
    const code = isl.length ? isl[npcHash32('chapeu-ilha|' + String(seedKey || 'uvp') + '|' + m.n) % isl.length].code : null;
    return { n: m.n, title: m.title, region: m.region, outcome: m.outcome, day, code };
  });
}

/** "no East Blue", "na Grand Line", "nas Ilhas do Céu": a região com a preposição certa. */
/**
 * Regiões válidas de uma rota de bando ("East Blue → Grand Line", "Grand Line (Entrada)"):
 * tira o detalhe entre parênteses e fica só com o que é região do mapa. Sem nenhuma, East Blue.
 */
function seaRouteRegions(sea) {
  const out = String(sea || '').split('→').map(s => s.replace(/\([^)]*\)/g, '').trim()).filter(s => REGION_DIFFICULTY.regions[s]);
  return out.length ? out : ['East Blue'];
}

function emRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grand Line': 'na', 'Ilha dos Homens-Peixe': 'na', 'Ilhas do Céu': 'nas' }[r] || 'no';
  return prep + ' ' + r;
}

/** "do East Blue", "da Grand Line", "das Ilhas do Céu". */
function deRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grand Line': 'da', 'Ilha dos Homens-Peixe': 'da', 'Ilhas do Céu': 'das' }[r] || 'do';
  return prep + ' ' + r;
}

/** "ao East Blue", "à Grand Line", "às Ilhas do Céu". */
function aRegiao(region) {
  const r = String(region || '');
  const prep = { 'Grand Line': 'à', 'Ilha dos Homens-Peixe': 'à', 'Ilhas do Céu': 'às' }[r] || 'ao';
  return prep + ' ' + r;
}

// ============================================================================
// ECONOMIA VIVA (Pacote V, etapa 3): preço de cada ilha nasce do mar, do tempo do dia, do bloqueio,
// dos choques (guerra, greve, destruição) e da falta de cada mercadoria. Funções puras: leem o
// estado sem escrever nada (também rodam nos espelhos de state.economy e portEcology, ao salvar).
// O dono do estoque e dos choques é UVP_ECON_ENGINE (state.enginesV6.econ, módulo 11).
// ============================================================================

/** Mercadorias do porto: chave do estoque, nome no mercado e preço-base por unidade no East Blue. */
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
  const sea = atlasIsl.sea || 'East Blue';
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
    tariffPct: sea === 'West Blue' ? 6 : sea === 'East Blue' ? 5 : sea === 'Novo Mundo' ? 14 : sea === 'Inferno' ? 0 : 9,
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
  const sea = rec.sea || (isl && isl.sea) || 'East Blue';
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
  }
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

// ============================================================================
// CONSEQUÊNCIAS, RECOMPENSA E JORNAL (Pacote V, etapa 4). Funções puras e dados; o motor é
// UVP_LIVING_WORLD (módulo 11): recordDeed, cartazes BNT e edições do jornal numa lista só.
// ============================================================================

/**
 * Modelos do jornal e do cartaz: cópia literal de docs/lore/jornal-e-cartazes.modelos.json
 * (scripts/test-pacote-v.mjs confere que as duas cópias são iguais).
 */
/** Congela o objeto e tudo dentro dele (deepFreezeSafe só congela o primeiro nível). */
function freezeDeep(obj) {
  if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  Object.freeze(obj);
  Object.keys(obj).forEach(k => freezeDeep(obj[k]));
  return obj;
}

const JOURNAL_MODELS = freezeDeep({
 "_doc": "docs/lore/jornal-e-cartazes.md — modelos do jornal e dos cartazes. Campos entre chaves são trocados pelo motor.",
 "versao": 1,
 "moeda": {
  "sufixo": " B$",
  "separadorMilhar": ".",
  "exemplo": "30.000.000 B$"
 },
 "palavrasProibidas": [
  "arco",
  "nível",
  "rank",
  "HP",
  "missão",
  "porcentagem",
  "progresso",
  "regressão",
  "universo",
  "dimensão"
 ],
 "fontes": {
  "Jornal do Morgans": {
   "alcance": "todos",
   "viesPadrao": "exagera"
  },
  "Governo Mundial": {
   "alcance": "todos",
   "viesPadrao": "encobre"
  },
  "QG da Marinha": {
   "alcance": "bases",
   "viesPadrao": "encobre"
  },
  "Folha do porto": {
   "alcance": "local",
   "viesPadrao": "fiel"
  },
  "Panfleto": {
   "alcance": "clandestino",
   "viesPadrao": "acusa"
  }
 },
 "vieses": [
  "fiel",
  "exagera",
  "encobre",
  "inverte",
  "acusa"
 ],
 "substituicoesGoverno": {
  "derrota": "recuo estratégico",
  "derrotada": "em operação",
  "fugiu": "segue sob vigilância"
 },
 "tipos": [
  {
   "id": "primeiro-cartaz",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Novo rosto nos murais de {mar}: {capitao} vale {valor}",
    "Marinha põe preço em {capitao} depois de confusão em {ilha}",
    "Quem é {capitao}? {ilha} ainda discute"
   ],
   "subtitulos": [
    "A primeira recompensa sai depois do que aconteceu em {ilha}; testemunhas não concordam sobre o rosto."
   ]
  },
  {
   "id": "recompensa-sobe",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{alcunha} agora vale {valor}",
    "Preço de {capitao} sobe de {valor_antigo} para {valor}",
    "Marinha reavalia {bando}: cartazes novos em {mar}"
   ],
   "subtitulos": [
    "Cartazes novos foram colados em todos os postos de {mar}."
   ]
  },
  {
   "id": "vitoria-marinha",
   "chapeu": "MARINHA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{oficial} cai diante de {bando} em {ilha}",
    "Navio da Marinha volta ao porto sem bandeira",
    "Vergonha em {ilha}: patrulha derrotada por novatos"
   ],
   "subtitulos": [
    "Marinha promete resposta; moradores dizem que a briga durou menos que o almoço."
   ]
  },
  {
   "id": "base-atacada",
   "chapeu": "MARINHA",
   "fontePreferida": "Governo Mundial",
   "manchetes": [
    "Posto de {ilha} em chamas; {bando} é o principal suspeito",
    "Ataque a base em {mar} deixa {numero} feridos"
   ],
   "subtitulos": [
    "O Governo pede que civis denunciem qualquer navio sem bandeira registrada."
   ]
  },
  {
   "id": "fuga-prisao",
   "chapeu": "FUGA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{capitao} escapa de {ilha} com {numero} presos",
    "Cela vazia, guarda amarrado: a fuga de {bando}"
   ],
   "subtitulos": [
    "Ninguém viu a saída; o guarda da noite diz que dormiu de cansaço."
   ]
  },
  {
   "id": "salvamento",
   "chapeu": "PORTO",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Vila de {ilha} agradece a piratas: 'Eles ficaram quando a Marinha foi embora'",
    "Piratas apagam incêndio em {ilha} e somem antes do amanhecer"
   ],
   "subtitulos": [
    "A Marinha não comentou."
   ]
  },
  {
   "id": "ataque-civis",
   "chapeu": "CRIME",
   "fontePreferida": "Governo Mundial",
   "manchetes": [
    "{bando} saqueia {ilha}; pescadores ficam sem barco",
    "Medo em {ilha}: {capitao} leva o caixa da vila"
   ],
   "subtitulos": [
    "A vila pede escolta; o Governo aumenta a recompensa."
   ]
  },
  {
   "id": "alcunha-nova",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Dizem que chamam {capitao} de {alcunha}",
    "{alcunha}: o apelido que corre os cais de {mar}"
   ],
   "subtitulos": [
    "O apelido nasceu numa taverna de {ilha} e chegou ao cartaz em uma semana."
   ]
  },
  {
   "id": "membro-em-destaque",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Não é só o capitão: {membro}, de {bando}, ganha cartaz próprio",
    "O {tradicao} de {bando} que derrubou três marinheiros"
   ],
   "subtitulos": [
    "A Marinha passa a caçar o bando inteiro, não só o capitão."
   ]
  },
  {
   "id": "rival-confronto",
   "chapeu": "BANDOS",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{bando} e {faccao} se enfrentam no porto de {ilha}",
    "Rivais ou aliados? {bando} e {faccao} dividem o mesmo cais",
    "Trégua estranha entre {bando} e {faccao}"
   ],
   "subtitulos": [
    "Os dois bandos chegaram a {ilha} no mesmo dia; o porto ainda conta os estragos."
   ]
  },
  {
   "id": "captura",
   "chapeu": "MARINHA",
   "fontePreferida": "Governo Mundial",
   "manchetes": [
    "{membro}, de {bando}, é levado preso para {ilha}",
    "Marinha comemora: {membro} está atrás das grades"
   ],
   "subtitulos": [
    "O preso será transferido; o Governo não diz para onde."
   ]
  },
  {
   "id": "derrota",
   "chapeu": "BANDOS",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{bando} foge de {ilha} com o navio furado",
    "Fim da linha para {bando}? Testemunhas dizem que não"
   ],
   "subtitulos": [
    "O navio foi visto remendando o casco numa enseada ao sul."
   ]
  },
  {
   "id": "desaparecido",
   "chapeu": "BANDOS",
   "fontePreferida": "Panfleto",
   "manchetes": [
    "Ninguém vê {bando} há semanas",
    "Boato: {capitao} morreu na tempestade de {mar}"
   ],
   "subtitulos": [
    "A Marinha mantém os cartazes nos murais."
   ]
  },
  {
   "id": "faccao-ataque",
   "chapeu": "BANDOS",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{faccao} toma o porto de {ilha}",
    "Guerra entre {faccao} e {faccao_b} fecha rotas de {mar}"
   ],
   "subtitulos": [
    "Mercadores esperam no porto até a fumaça baixar."
   ]
  },
  {
   "id": "faccao-tregua",
   "chapeu": "BANDOS",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{faccao} e {faccao_b} assinam trégua; mercadores respiram"
   ],
   "subtitulos": [
    "Ninguém sabe quanto tempo dura."
   ]
  },
  {
   "id": "marinha-comando",
   "chapeu": "MARINHA",
   "fontePreferida": "QG da Marinha",
   "manchetes": [
    "Movimentação no alto comando: {oficial} assume {mar}",
    "Marinha reforça patrulhas em {mar}"
   ],
   "subtitulos": [
    "Os postos de {mar} recebem ordens novas esta semana."
   ]
  },
  {
   "id": "caca-sobe",
   "chapeu": "MARINHA",
   "fontePreferida": "QG da Marinha",
   "manchetes": [
    "Marinha manda esquadrão de caça para {mar}",
    "Vice-almirante deixa o QG rumo a {mar}"
   ],
   "subtitulos": [
    "Navios civis devem mostrar registro em todo porto."
   ]
  },
  {
   "id": "shichibukai",
   "chapeu": "GOVERNO",
   "fontePreferida": "Governo Mundial",
   "manchetes": [
    "Novo Shichibukai: {faccao} aceita o perdão do Governo",
    "Shichibukai perde o cargo; recompensa volta a valer"
   ],
   "subtitulos": [
    "O cargo vem com perdão das recompensas antigas."
   ]
  },
  {
   "id": "yonkou",
   "chapeu": "NOVO MUNDO",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Trono do Novo Mundo em disputa após confronto",
    "{faccao} firma seu lugar entre os Imperadores"
   ],
   "subtitulos": [
    "Rotas do Novo Mundo mudam de dono."
   ]
  },
  {
   "id": "supernova",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Mais um passa dos cem milhões: {capitao} chega ao arquipélago",
    "Os novatos que assustam a Marinha: lista atualizada"
   ],
   "subtitulos": [
    "A lista dos que passaram de cem milhões cresce a cada edição."
   ]
  },
  {
   "id": "bando-famoso",
   "chapeu": "BANDOS",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "Bando do Chapéu de Palha visto em {ilha}",
    "{faccao} deixa {ilha} de cabeça para baixo"
   ],
   "subtitulos": [
    "Moradores contam histórias diferentes sobre o que aconteceu."
   ]
  },
  {
   "id": "aparicao-rara",
   "chapeu": "AVISTAMENTO",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "{tradicao} lendário avistado em {mar}; ninguém sabe por quê",
    "Testemunhas juram: {oficial} passou por {ilha}"
   ],
   "subtitulos": [
    "Ninguém confirma; ninguém desmente."
   ]
  },
  {
   "id": "segredo-vazado",
   "chapeu": "ESCÂNDALO",
   "fontePreferida": "Panfleto",
   "manchetes": [
    "Vazou: {segredo}",
    "Documento perdido revela o que {faccao} escondia"
   ],
   "subtitulos": [
    "O Governo diz que o documento é falso."
   ]
  },
  {
   "id": "clima-desastre",
   "chapeu": "MAR",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Tempestade fecha rotas de {mar} por {numero} dias",
    "Ilha de {ilha} some na neblina; navios esperam no porto"
   ],
   "subtitulos": [
    "Capitães experientes aconselham esperar."
   ]
  },
  {
   "id": "economia-preco",
   "chapeu": "MERCADO",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Preço do {produto} dispara em {mar}",
    "Falta {produto} nos portos depois do bloqueio"
   ],
   "subtitulos": [
    "Quem estocou cedo está rindo."
   ]
  },
  {
   "id": "festival-torneio",
   "chapeu": "PORTO",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Torneio em {ilha} atrai lutadores de todos os mares",
    "Festa da colheita em {ilha}; Marinha pede calma"
   ],
   "subtitulos": [
    "As tavernas não fecham até o fim da festa."
   ]
  },
  {
   "id": "crime-comum",
   "chapeu": "PORTO",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Contrabando de {produto} descoberto no cais de {ilha}",
    "Leilão clandestino em {ilha} termina em briga"
   ],
   "subtitulos": [
    "O dono da carga ainda não apareceu."
   ]
  },
  {
   "id": "arco1-fim",
   "chapeu": "PORTO",
   "fontePreferida": "Folha do porto",
   "manchetes": [
    "Barco estranho deixa {ilha} com gente nova a bordo"
   ],
   "subtitulos": [
    "Ninguém sabe para onde vão."
   ]
  },
  {
   "id": "catastrofe-culpa",
   "chapeu": "TRAGÉDIA",
   "fontePreferida": "Governo Mundial",
   "manchetes": [
    "TRAGÉDIA EM {ilha}: {bando} é apontado como culpado",
    "Governo confirma: {capitao} estava no local"
   ],
   "subtitulos": [
    "Testemunhas viram o bando no porto horas antes."
   ]
  },
  {
   "id": "catastrofe-eco",
   "chapeu": "RECOMPENSA",
   "fontePreferida": "Jornal do Morgans",
   "manchetes": [
    "A Pior Geração tem mais um nome: {bando}",
    "Três cartazes, uma ilha em ruínas"
   ],
   "subtitulos": [
    "Os três cartazes novos já estão nos murais de todos os mares."
   ]
  },
  {
   "id": "catastrofe-panfleto",
   "chapeu": "ESCÂNDALO",
   "fontePreferida": "Panfleto",
   "manchetes": [
    "Quem viu a carga descer à noite em {ilha}?"
   ],
   "subtitulos": [
    "Quem souber, que fale baixo."
   ]
  }
 ],
 "regioes": {
  "East Blue": {
   "fonte": "Folha do porto",
   "sotaque": "caseiro, nomes próprios, humor",
   "assuntos": [
    "pesca",
    "festa",
    "briga de taverna",
    "primeiro cartaz"
   ],
   "chamaPeloCapitao": true
  },
  "West Blue": {
   "fonte": "Jornal do Morgans",
   "sotaque": "fofoca de cidade",
   "assuntos": [
    "contrato",
    "leilão",
    "máfia",
    "guilda",
    "feitiçaria"
   ]
  },
  "North Blue": {
   "fonte": "Governo Mundial",
   "sotaque": "seco, militar",
   "assuntos": [
    "clãs",
    "desertor",
    "frio",
    "fortaleza"
   ]
  },
  "South Blue": {
   "fonte": "Folha do porto",
   "sotaque": "trabalhador, ofício",
   "assuntos": [
    "forja",
    "mina",
    "vulcão",
    "alquimia",
    "caçador de demônio"
   ]
  },
  "Grand Line": {
   "fonte": "Jornal do Morgans",
   "sotaque": "espanto contido",
   "assuntos": [
    "bandos novos",
    "clima",
    "reinos"
   ]
  },
  "Ilha dos Homens-Peixe": {
   "fonte": "Folha do porto",
   "sotaque": "cerimonioso",
   "assuntos": [
    "passagem",
    "comércio do fundo"
   ]
  },
  "Ilhas do Céu": {
   "fonte": "Folha do porto",
   "sotaque": "sereno",
   "assuntos": [
    "templo",
    "torneio de ki",
    "corrente ascendente"
   ]
  },
  "Novo Mundo": {
   "fonte": "Jornal do Morgans",
   "sotaque": "curto, pesado",
   "assuntos": [
    "imperadores",
    "almirantes",
    "guerras"
   ],
   "valorMinimoManchete": 100000000
  },
  "Portal do Inferno": {
   "fonte": "Governo Mundial",
   "sotaque": "aviso de interdição",
   "assuntos": [
    "selo",
    "desaparecimentos"
   ]
  },
  "Inferno": {
   "fonte": null,
   "semJornal": true
  }
 },
 "peso": {
  "fama": {
   "Novato do Porto": 0,
   "Bando Conhecido": 1,
   "Ameaça Regional": 2,
   "Nome dos Mares": 3,
   "Lenda": 4
  },
  "evento": {
   "E": 0,
   "D": 0,
   "C": 1,
   "B": 1,
   "A": 2,
   "S": 3,
   "SS": 4,
   "SSS": 5
  },
  "lugar": [
   {
    "ate": 1,
    "lugar": "nota"
   },
   {
    "ate": 3,
    "lugar": "coluna"
   },
   {
    "ate": 5,
    "lugar": "destaque"
   },
   {
    "ate": 7,
    "lugar": "primeira"
   },
   {
    "ate": 9,
    "lugar": "extra"
   }
  ]
 },
 "vocabularioPorRank": {
  "E-D": [
   "confusão",
   "briga",
   "incidente"
  ],
  "C-B": [
   "ataque",
   "confronto"
  ],
  "A-S": [
   "batalha",
   "humilhação"
  ],
  "SS-SSS": [
   "catástrofe",
   "guerra"
  ]
 },
 "edicao": {
  "maxNoticias": 6,
  "maxColunas": 3,
  "maxNotas": 4,
  "minFracaoMundo": 0.5
 },
 "cartaz": {
  "proporcao": "5:7",
  "larguraMinimaPx": 220,
  "faixasValor": {
   "E": [
    100000,
    1000000
   ],
   "D": [
    1000000,
    10000000
   ],
   "C": [
    10000000,
    50000000
   ],
   "B": [
    50000000,
    150000000
   ],
   "A": [
    150000000,
    500000000
   ],
   "S": [
    500000000,
    1500000000
   ],
   "SS": [
    1500000000,
    3000000000
   ],
   "SSS": [
    3000000000,
    null
   ]
  },
  "arredondamento": [
   {
    "ate": 10000000,
    "passo": 100000
   },
   {
    "ate": null,
    "passo": 1000000
   }
  ],
  "condicoes": {
   "vivo-ou-morto": "VIVO OU MORTO",
   "so-vivo": "SÓ VIVO"
  },
  "estados": {
   "ativo": null,
   "novo-valor": "NOVO VALOR",
   "capturado": "CAPTURADO",
   "suspensa": "SUSPENSA",
   "morto": "DADO COMO MORTO"
  },
  "erros": [
   "foto",
   "nome",
   "alcunha",
   "bando"
  ],
  "molduraLatao": {
   "S": "simples",
   "SS": "simples",
   "SSS": "dupla"
  },
  "diasParaEnvelhecer": 60
 }
});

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
  /** Passos de cartaz por feito público, dentro da faixa do rank do evento (bountyAfterPoster). */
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
  /** O cartaz do capitão vale pelo menos isto vezes o de qualquer membro. */
  captainOverMember: 1.1,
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
    .map(n => ({ id: n.id || null, day: n.day, scope: n.originSea || 'mundo', source: n.source, text: n.headline, tipo: n.tipo || null, lugar: n.lugar || 'nota' }));
}

// ============================================================================
// PACOTE V, ETAPA 5: VIDA DAS PESSOAS (rotina por hora e maré, metas que terminam, agenda dos
// agentes antigos, 600 bandos e frutas no leilão). Só dados e funções puras; o motor é o módulo 11.
// ============================================================================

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
  const blues = ['East Blue', 'West Blue', 'North Blue', 'South Blue'];
  return blues.includes(fromRegion) && blues.includes(toRegion) ? 4 : 3;
}

/** Faixa de poder dos 600 bandos por mar (a mesma do catálogo de 01). */
function crewPowerBand(sea) {
  return sea === 'Novo Mundo' ? [68, 95] : sea === 'Grand Line' ? [48, 81] : [18, 59];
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

// ============================================================================
// PACOTE V, ETAPA 6: O JOGADOR NO MEIO (faccoes-e-bandos 14.5) E PRESSÃO NOS ENCONTROS (14.3)
// ============================================================================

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
  const max = (REGION_DIFFICULTY.regions[region] || REGION_DIFFICULTY.regions['East Blue']).max;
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
  const max = (REGION_DIFFICULTY.regions[region] || REGION_DIFFICULTY.regions['East Blue']).max;
  const tier = rankIndex(max) >= rankIndex('A') ? 2 : rankIndex(max) >= rankIndex('C') ? 1 : 0;
  const hunt = pick.kind === 'cacada';
  const threat = ['Médio', 'Médio-Alto', 'Alto', 'Alto'][tier + (hunt ? 1 : 0)];
  const where = atSea ? 'no mar' : 'no porto';
  const title = hunt ? `${facName} no rastro do bando` : `Patrulha de ${facName} ${where}`;
  const role = hunt ? 'Caçada declarada ao bando do capitão' : 'Gente da facção de olho em quem chega';
  const kind = pick.facId === 'fac-mar' ? 'marinha' : hunt ? 'combate' : 'faccao';
  return { title, role, threat, kind, facId: pick.facId, pressure: pick.kind };
}

// =========================================================
// ARCOS 2 A 5, CATÁSTROFE E SUPERNOVAS (Pacote A5)
// docs/lore/arcos-2-a-5-e-a-catastrofe.md. Aqui ficam só dados e contas puras; quem lê e grava o
// estado é o UVP_ARCS (módulo 11). Texto próprio do jogo: a prosa não leva número nem código.
// =========================================================

/** Botões de ajuste dos arcos (seção 8.3) e do ritmo do diretor. */
const ARC_TUNING = freezeDeep({
  SUPERNOVA_THRESHOLD: 100000000,
  ARC3_MAX_DAYS: 40,
  ARC5_MAX_DAYS_IN_PARADISE: 90,
  k_rank: 8000000,
  k_feito: 3000000,
  peso: { capitao: 1, bracoDireito: 0.8, terceiro: 0.65 },
  EVIDENCE_COUNT: 2,
  /** O capitão fica acima do membro mais caro por esta margem. */
  captainMargin: 1.1,
  /** Cartaz dos outros tripulantes depois da catástrofe: multiplica o atual ou nasce neste valor. */
  otherCrewMult: 1.5,
  otherCrewFirstPoster: 5000000,
  /** Quem do bando não é Supernova (e todos, antes do arco 5) para aqui, abaixo do limiar. */
  belowThreshold: 99000000,
  /** Menos gente viva que isto (capitão incluído) segura a catástrofe. */
  minCrewAlive: 3,
  /** Primeira metade do Paraíso e arquipélago de passagem, pelo número da ilha na Grand Line. */
  paradiseHalfPos: 200,
  passagePos: [380, 400],
  /** O marco 15 do Chapéu de Palha e a catástrofe nunca caem na mesma ilha nesta janela de dias. */
  strawHatMilestone: 15,
  strawHatGuardDays: 7,
  /** Cenas entre duas sementes, entre dois convites de viagem e entre dois convites de tripulante. */
  seedEveryScenes: 2,
  voyageHintEveryScenes: 2,
  memberDeedEveryScenes: 3,
  recruitEveryScenes: 2,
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
  /** Bando com menos de três: dias até a história seguir com quem houver, e teto de convites. */
  shortCrewDays: 30,
  recruitInvites: 3,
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
  { id: 'arc2', codexId: 'ARC-002', name: 'Bandeira própria', fixed: false, regions: ['East Blue', 'West Blue', 'North Blue', 'South Blue'], seeds: ['S2-a', 'S2-b'],
    question: 'Este grupo é um bando de verdade?', objective: 'Levar o bando até a Grand Line com a própria bandeira.',
    summary: 'O bando navega pelos Blues com bandeira própria e gente nova a bordo.' },
  { id: 'arc3', codexId: 'ARC-003', name: 'O mar que mata', fixed: false, regions: ['Grand Line', 'Ilhas do Céu'], seeds: ['S3-a', 'S3-b'],
    question: 'O bando sobrevive onde o mar e o clima matam?', objective: 'Atravessar a primeira metade da Grand Line com o navio inteiro.',
    summary: 'Na entrada da Grand Line, cada erro custa o navio.' },
  { id: 'arc4', codexId: 'ARC-004', name: 'A geração que assusta o mundo', fixed: false, regions: ['Grand Line', 'Ilhas do Céu'], seeds: ['S4-a', 'S4-b'],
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

/** Troca {campos} de um texto dos arcos. Campo sem valor vira vazio. */
function arcText(tpl, fields) {
  const f = fields || {};
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (f[k] === undefined || f[k] === null ? '' : String(f[k])));
}

/** Número da ilha dentro do mar (GL-390 → 390). */
function islandPosition(code) {
  return Number(String(code || '').split('-')[1]) || 0;
}

/** A ilha é do arquipélago de passagem? (não conta ilha que ainda é só boato) */
function isPassageIsland(isl) {
  if (!isl || !/^GL-/.test(String(isl.code)) || isl.rumorOnly) return false;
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
  const pool = islandsOfRegion('Grand Line').filter(i => isPassageIsland(i) && !avoid.includes(i.code));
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
 * Quem são o braço direito e o terceiro nome (6.3 e 6.4), pelos feitos públicos.
 * @param {Array<{id: string, classId: string, rightHand?: boolean}>} members tripulantes vivos e livres
 * @param {Object<string, number>} feats feitos públicos por id
 * @returns {{rightHand: (object|null), third: (object|null), tied: object[]}} `tied`: empate pelo terceiro lugar
 */
function rankPublicDeeds(members, feats) {
  const f = feats || {};
  const score = (m) => Number(f[m.id]) || 0;
  const list = (members || []).slice().sort((a, b) => score(b) - score(a) || String(a.id).localeCompare(String(b.id)));
  const rightHand = list.find(m => m.rightHand) || list.find(m => m.classId === 'combatente') || list[0] || null;
  const rest = list.filter(m => m !== rightHand);
  const third = rest[0] || null;
  const tied = third ? rest.filter(m => score(m) === score(third)) : [];
  return { rightHand, third, tied: tied.length > 1 ? tied : [] };
}

/** Recompensa de um Supernova (6.7), já em milhões redondos e nunca abaixo do limiar. */
function supernovaBounty(m, peso) {
  const T = ARC_TUNING;
  const base = 3 * (Number(m.bounty) || 0) + T.k_rank * (Math.max(0, rankIndex(m.rank)) + 1) + T.k_feito * (Number(m.feats) || 0);
  return Math.round(Math.max(T.SUPERNOVA_THRESHOLD, base * peso) / 1000000) * 1000000;
}

/**
 * Os cartazes depois da catástrofe: três acima do limiar, o capitão no topo, o resto abaixo.
 * @param {{captain: object, rightHand: object, third: object, others?: object[]}} group cada um {id, bounty, rank, feats}
 */
function supernovaBounties(group) {
  const T = ARC_TUNING;
  // Alguém dos três pode ter morrido entre o ato e o cartaz: quem falta não ganha valor.
  const right = group.rightHand ? supernovaBounty(group.rightHand, T.peso.bracoDireito) : 0;
  const third = group.third ? supernovaBounty(group.third, T.peso.terceiro) : 0;
  const top = Math.max(right, third);
  let cap = supernovaBounty(group.captain, T.peso.capitao);
  if (cap <= top) cap = Math.ceil(top * T.captainMargin / 1000000) * 1000000;
  const others = (group.others || []).map(o => ({ id: o.id, bounty: roundBounty(Math.min(T.belowThreshold, (Number(o.bounty) || 0) > 0 ? Math.max(o.bounty, o.bounty * T.otherCrewMult) : T.otherCrewFirstPoster)) }));
  return { captain: cap, rightHand: right, third, others };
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


// ============================================================================
// AS 12 CULTURAS NA HISTÓRIA (UVP_CULTURE_ENGINE, módulo 11; ADR 0010)
// ============================================================================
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
  'CAN-MIGHT-GUY': 'Guy', 'CAN-MR-SATAN': 'Mr. Satan', 'CAN-NOSFERATU-ZODD': 'Zodd', 'CAN-CAVALEIRO-DA-CAVEIRA': 'o Cavaleiro da Caveira',
  'CAN-JEAN-GREY': 'Jean Grey', 'CAN-CHARLES-XAVIER': 'Xavier', 'CAN-VAMPIRA-ROGUE': 'Vampira', 'CAN-MISTICA': 'Mística',
  'CAN-CICLOPE-SCOTT-SUMMERS': 'Ciclope', 'CAN-TEMPESTADE-ORORO': 'Tempestade', 'CAN-DENTES-DE-SABRE': 'Dentes de Sabre',
  'CAN-HOMEM-DE-GELO-BOBBY-DRAKE': 'Bobby', 'CAN-NOTURNO-KURT-WAGNER': 'Kurt', 'CAN-LOGAN-WOLVERINE': 'Logan',
  'CAN-JIM-GORDON': 'Gordon', 'CAN-BRUCE-WAYNE-BATMAN': 'o Morcego', 'CAN-OSWALD-COBBLEPOT-PINGUIM': 'o Pinguim', 'CAN-CORINGA': 'o Coringa',
  'CAN-HARLEY-QUINN': 'Harley', 'CAN-SELINA-KYLE-MULHER-GATO': 'Selina', 'CAN-EXTERMINADOR-SLADE-WILSON': 'Slade',
  'CAN-ARQUEIRO-VERDE-OLIVER-QUEEN': 'Oliver', 'CAN-JOHN-CONSTANTINE': 'Constantine', 'CAN-VAN-HOHENHEIM': 'Hohenheim',
  'CAN-ROY-MUSTANG': 'Mustang', 'CAN-KING-BRADLEY': 'Bradley', 'CAN-ALEX-LOUIS-ARMSTRONG': 'Armstrong', 'CAN-MAES-HUGHES': 'Hughes',
  'CAN-RIZA-HAWKEYE': 'Hawkeye', 'CAN-KISUKE-URAHARA': 'Urahara', 'CAN-SOSUKE-AIZEN': 'Aizen', 'CAN-ISAAC-NETERO': 'Netero',
  'CAN-RYOMEN-SUKUNA': 'Sukuna', 'CAN-SATORU-GOJO': 'Gojo', 'CAN-KENTO-NANAMI': 'Nanami', 'CAN-AOI-TODO': 'Todo',
  'CAN-EUSTASS-KID': 'Kid', 'CAN-HOTARU-HAGANEZUKA': 'Haganezuka', 'CAN-IRUKA-UMINO': 'Iruka', 'ANT-04': 'Kuroda', 'ANT-05': 'Irmão Caelo', 'ANT-06': 'a Sombra do Cais'
});

/** Facção que anda com cada cultura (índice de CULTURES), quando existe uma. */
const CULTURE_FACTIONS = freezeDeep({ 1: 'fac-shino', 2: 'fac-juju', 3: 'fac-bc', 5: 'fac-hun', 10: 'fac-x' });

/** Como a gente de uma cultura vê o bando, pelo laço (do pior ao melhor). */
const CULTURE_BONDS = freezeDeep([
  { min: -5, label: 'Portas fechadas' }, { min: -2, label: 'Olhar torto' }, { min: 0, label: 'Desconhecidos' },
  { min: 1, label: 'Bem recebidos' }, { min: 3, label: 'Amigos' }, { min: 5, label: 'Gente da casa' }
]);

/**
 * Laços entre as culturas (docs/lore/textos/lacos-culturas.md): os 66 pares. Ajudar uma cultura num
 * marco agrada as aliadas dela e desagrada as que têm rixa com ela.
 * Linha i: tom com as culturas i+1, i+2, … (a = aliança, c = comércio, d = desconfiança, e = respeito, x = rixa).
 */
const CULTURE_TIES = freezeDeep(['cdxeceadcad', 'adedecxcex', 'dadaeedca', 'eccexxxd', 'eaedcec', 'ccxcxd', 'aecae', 'daac', 'cxd', 'dc', 'a']);
const CULTURE_TIE_LABELS = freezeDeep({ a: 'aliança', c: 'comércio', d: 'desconfiança', e: 'respeito', x: 'rixa' });

/** Marcos: [cultura, número, título, região, figuras, textos]. Formato em design/gdd/culturas-na-historia.md. */
const CULTURE_MILESTONE_ROWS = freezeDeep([
  // Clãs de Selos
  [1, 1, 'A ponte que ninguém inaugura', 'North Blue', ['CAN-ZABUZA-MOMOCHI', 'CAN-HAKU', 'NPC-003'], {
    boato: 'Barqueiros contam que a ponte de pedágio em {ilha} range de noite, e que o gelo debaixo dela já não é o mesmo.',
    sinal: 'A ponte nova corta a baía inteira, e a neblina senta em cima dela. {2} varre a neve da cabine do pedágio, e {1} vigia a fila com a espada no ombro. Debaixo das tábuas, o gelo estala.',
    padrao: ['O gelo cede em {ilha} e a ponte de pedágio se parte com a fila em cima. {1} corta as correntes da cancela, a gente atravessa a nado e a Ordem dos Selos fica com o que sobrou.', 'people:fac-shino:2 heat:fac-mn:1'],
    melhor: ['A ponte de {ilha} é esvaziada antes de o gelo abrir. {1} e {2} largam o pedágio e passam a escoltar barco pequeno, de graça para quem leva remédio.', 'paz people:fac-shino:3'],
    pior: ['O dono do pedágio de {ilha} escora a ponte com navio velho, dobra a taxa e fecha o canal. {1} some na neblina sem receber.', 'shock:guerra:5 people:fac-mn:3 fora:CAN-ZABUZA-MOMOCHI'],
    ajudar: ['Tirar a fila de cima da ponte antes de o gelo abrir', 'Água que mata em poucos minutos', 'ferida', 'O bando passa criança de mão em mão até a margem. {2} segura a última tábua no lugar com gelo novo e não pede obrigado.'],
    atrapalhar: ['Serrar os esteios da ponte de madrugada', 'Tem gente dormindo na fila', 'nome', 'O serrote canta baixo e um esteio afunda sem barulho. De manhã, {3} acha serragem nas botas de alguém do bando.'],
    lucrar: ['Atravessar lenha e sal de barco e cobrar pela pressa', 'A fila da ponte guarda rosto', 'O barco do bando cruza a baía seis vezes. Na sexta, ninguém mais dá bom-dia.'],
    assistir: ['Ficar no convés e ver a ponte trabalhar', 'De longe, a neblina abre um instante. A ponte balança como rede, e a fila continua andando.']
  }],
  [1, 2, 'As provas do barril fechado', 'Grand Line', ['CAN-SHIKAMARU-NARA', 'CAN-GAARA', 'CAN-KAKASHI-HATAKE', 'CAN-HINATA-HYUGA'], {
    boato: 'Navios cheios de aprendizes estão chegando em {ilha}. Dizem que a prova é atravessar a baía com um barril e não perguntar o que tem dentro.',
    sinal: 'Dezenas de barris com fita de papel esperam no cais, um para cada trio de aprendizes. {1} boceja e conta as marcas de água no casco dos barcos. Uma marca está funda demais.',
    antes: ['Quem se salvou da ponte do norte veio torcer pelos novatos.', 'Metade dos aprendizes do norte não veio: o canal de lá continua fechado.'],
    padrao: ['Um barril trocado se abre no meio da baía de {ilha} e bebe a água em volta. A areia de {2} segura os barcos até o último aprendiz sair. Quem trocou o barril já tinha zarpado.', 'heat:fac-shino:1'],
    melhor: ['{1} conta as marcas de água nos cascos e acha o barril trocado em {ilha} antes da largada. A prova acaba em festa, e {2} fica até o fim dela.', 'paz people:fac-shino:3'],
    pior: ['Enquanto a baía de {ilha} engole três barcos, alguém leva dois barris de arquivo dos clãs. O Cipher Pol nega ter comprado.', 'shock:ataque:4 heat:fac-gov-cp:1 ferido:CAN-GAARA'],
    ajudar: ['Revistar os barris com os vigias antes da largada', 'Um deles não gosta de ser aberto', 'dia', 'Barril por barril, fita por fita. {4} põe a mão na madeira do penúltimo e recua: tem alguma coisa ali com sede.'],
    atrapalhar: ['Vender um passe de juiz a um desconhecido educado', 'Educado demais', 'nome', 'O homem paga, sorri com a boca inteira e passa pela corda. {3} vê o passe e não vê o rosto.', 'paga'],
    lucrar: ['Abrir banca de aposta e pomada na beira do cais', 'Pai de aprendiz tem mão pesada', 'A pomada acaba antes do almoço. As apostas, depois do primeiro choro.'],
    assistir: ['Subir na muralha e torcer pelo trio mais atrapalhado', 'O trio pior rema em círculo por meia hora. Quando acerta o rumo, a muralha toda grita.']
  }],
  [1, 3, 'A chuva salgada', 'Grand Line', ['CAN-GAARA', 'CAN-MIGHT-GUY', 'CAN-KAKASHI-HATAKE'], {
    boato: 'Em {ilha}, onde não chove nunca, uns magos sem brasão estão vendendo chuva por encomenda. A primeira gota é de graça.',
    sinal: 'Três nuvens pequenas giram em cima dos barris vazios, amarradas por fio de luz. A gente do cais dança embaixo delas. {1} deixa um pingo cair na mão, prova e fecha a cara: tem sal.',
    antes: ['Os clãs mandaram os melhores das provas para guardar os poços.', 'Os clãs ainda procuram os barris roubados e mandaram pouca gente.'],
    padrao: ['A chuva vendida em {ilha} era mar puxado para cima. {1} cobre os poços de areia por três dias, e {2} sobe a duna com água nas costas até ninguém mais ter sede.', 'pact:fac-shino|fac-bc'],
    melhor: ['Os magos de {ilha} devolvem as moedas e aprendem a tirar o sal da chuva. O deserto ganha a primeira horta, e {1} planta a primeira muda.', 'paz pact:fac-shino|fac-bc people:fac-shino:2'],
    pior: ['A chuva salgada estraga os poços de {ilha}. Um copo de água doce agora custa um dia de trabalho.', 'shock:ataque:7 heat:fac-bc:1'],
    ajudar: ['Cobrir os poços e dividir a água de bordo', 'O porão do bando esvazia rápido', 'comida', 'A fila dá a volta na praça. {2} carrega dois barris por vez, conta os degraus em voz alta e pede mais dois.'],
    atrapalhar: ['Cobrar dos magos para afastar os vigias dos poços', 'Sede não esquece', 'nome', 'Os vigias correm atrás de um alarme falso. Quando voltam, já chove em cima do poço grande.', 'paga'],
    lucrar: ['Trazer água doce da ilha vizinha e vender por caneca', 'A primeira pedra vem do fundo da fila', 'Vende tudo. Uma menina paga com um dente de leite, e o bando não sabe o que fazer com ele.'],
    assistir: ['Esperar o tempo virar, com a lona esticada', 'O sal seca branco na lona. Ninguém dança mais.']
  }],
  [1, 4, 'O folhetim do sábio', 'Novo Mundo', ['CAN-JIRAIYA', 'CAN-KISAME-HOSHIGAKI', 'CAN-ITACHI-UCHIHA'], {
    boato: 'Um folhetim barato corre os portos, e cada capítulo acerta por onde as capas de nuvem vão passar. O último capítulo sai em {ilha}.',
    sinal: 'Na barcaça da gráfica, {1} escreve de cócoras em cima de um caixote, com tinta até no nariz. Do outro lado da chuva, uma capa de nuvens vermelhas espera sem se mexer.',
    antes: ['O deserto paga o papel do folhetim, e a tiragem dobrou.', 'O papel está caro desde a seca do deserto, e a tiragem é pequena.'],
    padrao: ['O último capítulo sai de {ilha} costurado no forro de cem casacos. {1} fica para trás para dar tempo aos barcos, e ninguém o vê desde então.', 'fora:CAN-JIRAIYA heat:fac-shino:1'],
    melhor: ['O folhetim inteiro chega a todos os portos no mesmo dia. As capas de nuvem perdem esconderijo, e {1} autografa exemplar em {ilha} como se fosse feriado.', 'paz people:fac-shino:4'],
    pior: ['{2} abre a barcaça da gráfica em {ilha} como quem abre uma ostra. O último capítulo vai para o fundo, e {1} vai atrás dele.', 'shock:ataque:6 fora:CAN-JIRAIYA'],
    ajudar: ['Levar os maços do folhetim para o outro cais, debaixo de chuva', 'Tem um tubarão de capa procurando papel molhado', 'casco', 'Uma lâmina enorme raspa o casco e desiste. Num dos maços, uma página que devia ter sido queimada voltou inteira: {3} a deixou cair de propósito.'],
    atrapalhar: ['Apontar a barcaça da gráfica para quem está pagando', 'Leitor de folhetim também sabe brigar', 'nome', 'A moeda vem molhada e fria. Atrás do bando, a máquina de imprimir para no meio de uma frase.', 'paga'],
    lucrar: ['Copiar o capítulo e vender antes do autor', 'O final está errado, e alguém vai navegar por ele', 'Sai tudo numa tarde. O copista trocou leste por oeste e só repara de noite.'],
    assistir: ['Comprar um exemplar e ler debaixo da marquise', 'O capítulo para na melhor parte. Na página seguinte só tem chuva.']
  }],
  [1, 5, 'A rolha do fundo do mar', 'Novo Mundo', ['CAN-NARUTO-UZUMAKI', 'CAN-SASUKE-UCHIHA', 'CAN-OROCHIMARU'], {
    boato: 'As pontes de cedro de {ilha} foram levantadas. Dizem que debaixo da vila tem uma rolha de pedra, e que ela começou a assobiar.',
    sinal: 'O chão da praça assobia fino, como garrafa mal fechada. {1} amarra corda no selo de pedra e chama todo mundo que tem braço. {3} assiste sentado na beira do poço, curioso como criança.',
    antes: ['Com as rotas das capas de nuvem expostas, a vila teve tempo de se preparar.', 'Sem o último capítulo, ninguém na vila sabia que alguém vinha mexer na rolha.'],
    padrao: ['{3} puxa a rolha de {ilha} só para ver o que tem embaixo. A vila inteira segura a corda com {1}, e {2} corta a ponte que ia levar as casas junto. O porto afunda; a vila fica.', 'shock:batalha:6 people:fac-shino:-2'],
    melhor: ['Trezentas pessoas seguram a corda em {ilha}, e a rolha volta para o lugar. {3} vai embora de mãos vazias e parece satisfeito.', 'paz people:fac-shino:4'],
    pior: ['A rolha de {ilha} racha. A corrente do setor muda de lado, e {2} parte sozinho atrás de quem mandou enterrar aquilo ali.', 'shock:ataque:8 fora:CAN-SASUKE-UCHIHA heat:fac-shino:2'],
    ajudar: ['Pôr o bando inteiro na corda', 'Mão nenhuma sai dali inteira', 'ferida', 'A corda queima a palma e ninguém larga. {1} conta piada ruim a noite toda, e a piada ruim ajuda.'],
    atrapalhar: ['Soltar a ponte do leste para o reforço não passar', 'São duas ilhas inteiras contra o bando', 'nome', 'O cedro cai bonito na água. Do outro lado, barcos cheios de gente param sem ter para onde ir.'],
    lucrar: ['Recolher os pergaminhos que a água leva', 'Alguém escreveu aquilo para não ser lido', 'O baú enche de papel molhado. Um deles tem o desenho do poço e uma data que ainda não chegou.'],
    assistir: ['Afastar o navio e acompanhar pela luneta', 'Pela luneta, a vila parece uma mão segurando outra.']
  }],
  [1, 6, 'Cinco tintas numa mesa', 'Novo Mundo', ['CAN-NARUTO-UZUMAKI', 'CAN-GAARA', 'CAN-KAKASHI-HATAKE'], {
    boato: 'Cinco bandeiras de clã subiram juntas em {ilha}. Cada povo trouxe a própria tinta para assinar.',
    sinal: 'Cinco potes de tinta esperam na mesa do cais, e cinco velhos olham para o pote do vizinho. {1} já derrubou um. {2} seca a mancha com areia e não comenta.',
    antes: ['A vila da rolha mandou a corda velha para forrar a mesa.', 'A vila da rolha mandou uma cadeira vazia.'],
    padrao: ['Os clãs assinam em {ilha} um pacto curto: rota aberta, taxa igual, ninguém caça desertor que só quer pescar. Um dos velhos assina com a mão tremendo.', 'paz pact:fac-shino|fac-mar'],
    melhor: ['O pacto de {ilha} sai com seis assinaturas: a Marinha põe a dela por último, a lápis. Os clãs contam como vitória.', 'paz pact:fac-shino|fac-mar pact:fac-shino|fac-gov people:fac-shino:4'],
    pior: ['Uma das tintas de {ilha} some do papel durante a noite. Cinco povos se acusam, e cinco portos fecham.', 'shock:levante:5 heat:fac-shino:2'],
    ajudar: ['Dormir ao lado dos potes de tinta e não deixar ninguém chegar', 'Vigília sem nome e sem prêmio', 'dia', 'Perto do amanhecer, {3} aparece com chá e aponta com o queixo: um dos potes está pela metade, e a tampa é nova.'],
    atrapalhar: ['Contar a cada velho o que o outro disse', 'Todos eles têm netos com faca', 'nome', 'Bastam três recados. Na hora do jantar, a mesa redonda ganhou lados.'],
    lucrar: ['Fechar frete com os cinco antes de assinarem', 'Se der errado, são cinco cobradores', 'Cinco apertos de mão, cinco adiantamentos. O contramestre pergunta o que acontece se não houver pacto.'],
    assistir: ['Sentar no fundo e contar as canetas', 'Ninguém levanta a voz. É o silêncio mais barulhento do Novo Mundo.']
  }],

  // Conventos de Barreiras
  [2, 1, 'O peso da peixeira', 'West Blue', ['CAN-NOBARA-KUGISAKI', 'CAN-PANDA'], {
    boato: 'A maré baixou demais em {ilha} e deixou um cofre de cedro no lodo. Os cachorros não chegam perto.',
    sinal: 'Uma peixeira usa um embrulho de pano velho como peso de balança. {1} vê, larga a sacola de compras e pede, com muita educação, que ninguém respire. {2} já está tirando as crianças da rua.',
    padrao: ['O embrulho de {ilha} se abre na balança. {1} prega a coisa no balcão com três pregos, e as sombras que saíram somem nos becos antes da reza. O convento leva o resto para longe.', 'heat:fac-juju:1'],
    melhor: ['A peixeira de {ilha} entrega o embrulho fechado e ganha uma balança nova. Nenhum cachorro uivou.', 'paz people:fac-juju:3'],
    pior: ['Alguém pagou mais que o convento, e o embrulho saiu de {ilha} num barco sem nome. As noites por ali ficaram compridas.', 'shock:ataque:4 people:fac-mn:2 heat:fac-juju:2'],
    ajudar: ['Segurar a rua enquanto a feiticeira trabalha', 'O que sai do pano não sangra, mas arranha', 'ferida', 'Uma sombra passa pelo braço do bando como água fria. {1} manda não coçar e entrega um prego de lembrança.'],
    atrapalhar: ['Abrir caminho para o barco sem nome', 'O convento tem memória comprida', 'nome', 'O barco sai leve e volta a pesar na metade da baía. O homem que segura o embrulho não pisca mais.', 'paga'],
    lucrar: ['Vender fita benta e passagem para longe', 'A fita é papel de embrulho', 'Todo mundo quer uma. {2} compra a última, cheira, olha para o bando e guarda sem dizer nada.'],
    assistir: ['Soltar as amarras e olhar da água', 'As janelas acendem uma por uma. Uma fica escura.']
  }],
  [2, 2, 'A regata em silêncio', 'Grand Line', ['CAN-AOI-TODO', 'CAN-YUJI-ITADORI', 'CAN-MAKI-ZENIN', 'ANT-05'], {
    at: 'GL-402',
    boato: 'Os monges de {ilha} vão fazer uma regata em que ninguém pode falar. Os remos já foram enrolados em pano.',
    sinal: 'Vinte barcos esperam na lagoa branca, e só se ouve a água. {1} chora de emoção sem fazer barulho. Na outra margem, um sino que não devia estar ali balança na mão de alguém.',
    antes: ['A peixeira do West Blue ganhou lugar na primeira fila.', 'Metade da plateia tem olheira: as noites continuam ruins no West Blue.'],
    padrao: ['O sino toca em {ilha} e a lagoa responde. {1} e {2} remam ao contrário para tirar os outros do meio, e {4} foge com duas relíquias. Nenhum aluno falta na contagem.', 'heat:fac-juju:1'],
    melhor: ['{3} atravessa a lagoa de {ilha} antes do sino tocar. {4} larga as relíquias para salvar a própria mão, e a regata termina com festa muda.', 'paz people:fac-juju:3'],
    pior: ['O véu de {ilha} racha como casca de ovo. Os monges fecham o portão, e forasteiro nenhum entra.', 'shock:ataque:5 people:fac-juju:-3'],
    ajudar: ['Remar no meio da lagoa e puxar aluno pela gola', 'A água da lagoa está puxando de volta', 'casco', 'Alguma coisa mastiga a quilha com calma. {2} pula para o barco do bando e rema com um pedaço de banco.'],
    atrapalhar: ['Distrair o porteiro enquanto um estranho passa', 'O estranho leva um sino', 'nome', 'O porteiro indica o caminho da latrina com toda a paciência. Quando volta, falta uma chave.', 'paga'],
    lucrar: ['Mergulhar atrás do que caiu dos barcos', 'Tem coisa que caiu porque quis', 'Dois amuletos, um remo bom e um anel que ninguém a bordo aceita experimentar.'],
    assistir: ['Ancorar fora da lagoa e respeitar o silêncio', 'Pela primeira vez em semanas dá para ouvir o próprio navio.']
  }],
  [2, 3, 'O barco mais lento da Grand Line', 'Grand Line', ['CAN-KENTO-NANAMI', 'CAN-TOJI-FUSHIGURO', 'CAN-MAHITO'], {
    boato: 'Uma contadora que sabe demais vai sair de {ilha} no barco mais lento do porto. Ninguém entende por quê.',
    sinal: 'Um barco de repolho espera carga há horas. Na proa, {1} confere o relógio e afrouxa a gravata. Encostado num poste, um homem com cicatriz na boca palita os dentes e também confere a hora: {2}.',
    antes: ['Desde a regata, os monges mandam dois remadores com cada escolta.', 'Com o portão dos monges fechado, a escolta veio menor.'],
    padrao: ['{2} tem contrato até o pôr do sol, e {1} gasta o dia inteiro em {ilha} fazendo o tempo passar. O sol cai, o homem da cicatriz guarda a lâmina e vai jantar. Na confusão, {3} leva o mapa.', 'ferido:CAN-KENTO-NANAMI heat:fac-juju:1'],
    melhor: ['A contadora sai de {ilha} dentro do barco de repolho, e o mapa sai dentro de um repolho. {2} cobra a viagem perdida de quem o contratou.', 'paz people:fac-juju:2'],
    pior: ['O barco de repolho aparece em {ilha} sem ninguém a bordo. {2} recebe o pagamento na mesma noite, em nota pequena.', 'shock:ataque:4 heat:fac-gov:1 people:fac-juju:-2'],
    ajudar: ['Trocar a contadora de barco no meio da neblina', 'O homem da cicatriz não faz barulho', 'ferida', 'O corte aparece antes da dor. {1} pede desculpa pelo horário e fica entre o bando e a neblina.'],
    atrapalhar: ['Contar a quem pergunta qual é o barco lento', 'Quem pergunta não costuma deixar recado', 'nome', '{2} agradece com um aceno e paga em nota velha. O repolho já não parece tão engraçado.', 'paga'],
    lucrar: ['Oferecer escolta aos outros mercadores com medo', 'Cobrar de quem treme não faz amigo', 'Seis barcos pagam para navegar atrás do bando. Nenhum corre perigo, e todos agradecem.'],
    assistir: ['Tomar um café e olhar o relógio junto com eles', 'O ponteiro anda. É só isso que acontece, e dá para suar.']
  }],
  [2, 4, 'A festa sem lanternas', 'Novo Mundo', ['CAN-SATORU-GOJO', 'CAN-YUTA-OKKOTSU', 'CAN-MAHITO', 'ANT-05'], {
    boato: 'As lanternas de sal de {ilha} estão se apagando uma por noite. A festa do porto foi mantida mesmo assim.',
    sinal: 'A música para no meio, e o céu fecha como tampa de panela. Do lado de fora, muito longe, alguém bate na cúpula com a ponta do dedo: {1} ficou do lado errado da festa. Dentro, {2} acende a primeira lanterna com óleo de cozinha.',
    antes: ['A contadora do barco de repolho avisou que ia ser hoje.', 'Quem podia avisar viajava num barco de repolho, e o aviso não veio.'],
    padrao: ['{ilha} passa a noite presa sob uma cúpula. {2} e os moradores acendem rua por rua até a sombra não ter onde ficar. Quando a cúpula cai, {1} está sentado do lado de fora, com doce para todo mundo.', 'shock:ataque:5 heat:fac-juju:1'],
    melhor: ['A cúpula de {ilha} dura menos que o baile. {4} é achado com a mão ainda no nó do feitiço, e {3} sai pelo esgoto sem rir.', 'paz people:fac-juju:4 fora:ANT-05'],
    pior: ['A cúpula de {ilha} não cai. Os barcos em volta ouvem música lá dentro, sempre a mesma.', 'shock:ataque:9 heat:fac-juju:2 ferido:CAN-YUTA-OKKOTSU'],
    ajudar: ['Correr as ruas com óleo e pavio', 'O escuro empurra de volta', 'comida', 'O óleo da cozinha acaba, depois a banha. A velha do primeiro andar joga a própria lamparina pela janela e grita para andarem logo.'],
    atrapalhar: ['Quebrar as lanternas do cais norte', 'Tem família no cais norte', 'nome', 'O vidro estala debaixo da bota. {2} olha do outro lado da rua e não diz o nome de ninguém, mas vai lembrar.'],
    lucrar: ['Vender lugar perto da luz', 'A conta chega quando clarear', 'O bando cobra por metro iluminado. Um velho paga pelos vizinhos e fica no escuro.'],
    assistir: ['Ficar no navio, encostado na cúpula', 'A mão atravessa a água, mas não atravessa a noite.']
  }],
  [2, 5, 'O quarto pilar', 'Portal do Inferno', ['CAN-YUTA-OKKOTSU', 'NPC-009', 'NPC-012'], {
    boato: 'Um dos pilares de {ilha} está torto. Quem passou perto diz que a água ali ferve sem esquentar.',
    sinal: 'O pilar mais velho inclina um dedo por hora, roído por craca que come pedra. {2} escora com o que tem: reza, corda e um mastro. {1} segura o resto com as duas mãos.',
    antes: ['A gente da cidade das lanternas mandou óleo e pavio.', 'Quem devia ajudar ainda está do lado de fora de uma cúpula.'],
    padrao: ['Três noites em {ilha}, e o quarto pilar fica de pé sobre mastro de navio. Convento e Guardiões da Cinza dividem a última garrafa sem combinar nada.', 'people:fac-juju:1'],
    melhor: ['O pilar de {ilha} volta ao prumo antes da segunda noite. {3} manda gravar na base o nome de quem puxou corda.', 'paz people:fac-juju:3'],
    pior: ['Dois pilares caem em {ilha}. A água do Portal muda de cor, e a guarnição dorme de bota.', 'shock:ataque:9 heat:fac-juju:2'],
    ajudar: ['Dar um mastro do navio para escorar o pilar', 'Navio sem mastro reza mais', 'casco', 'O mastro entra debaixo da pedra e geme. {1} encosta a testa nele um instante, como quem pede licença.'],
    atrapalhar: ['Levar o sal bento do posto enquanto todos puxam corda', 'Dois povos vão contar os sacos', 'nome', 'Os sacos são leves. {3} descobre a falta na hora em que mais precisa deles.'],
    lucrar: ['Vender comida quente a quem puxa corda', 'Fome no Portal não discute preço', 'A panela esvazia três vezes. O monge que paga a última rodada não tem mais moeda e deixa o rosário.'],
    assistir: ['Contornar o recife e medir o pilar com a mão', 'Um dedo, dois dedos. O bando para de medir.']
  }],
  [2, 6, 'Os carregadores da escada', 'Inferno', ['CAN-YUJI-ITADORI', 'CAN-SATORU-GOJO', 'CAN-RYOMEN-SUKUNA'], {
    boato: 'Uma fila de gente comum desce a escada de {ilha} levando caixinhas de cedro. Prometeram a eles que era enterro.',
    sinal: 'A escada da cripta desce até onde o olho desiste. Uma fila de pescadores e viúvas carrega caixinhas no colo, em silêncio. Lá de baixo, {3} boceja, e a fila inteira para. {1} pergunta à primeira velha se a caixa está pesada.',
    antes: ['Com os pilares firmes, a escada quase não treme.', 'Desde que os pilares caíram, a escada mudou de lugar duas vezes.'],
    padrao: ['{1} fala com a fila de {ilha} degrau por degrau, e a maior parte volta. As caixas que chegam ao fundo bastam para partir a baía ao meio, mas não para abrir o altar. {2} fecha a porta.', 'heat:fac-juju:1 shock:ataque:7'],
    melhor: ['A fila de {ilha} sobe a escada de volta, cada um com a própria caixa. {2} junta todas num barco e não conta para onde vai.', 'paz people:fac-juju:4'],
    pior: ['O altar de {ilha} fecha com atraso. {3} continua preso, mas a risada subiu a escada e saiu para o mar.', 'shock:ataque:9 heat:fac-juju:3 ferido:CAN-YUJI-ITADORI'],
    ajudar: ['Descer a escada e carregar os velhos de volta', 'Cada degrau pesa mais que o anterior', 'ferida', 'Uma viúva pesa nas costas do bando como uma casa. No alto, ela pede desculpa e oferece bala de mel.'],
    atrapalhar: ['Pegar uma das caixas para si', 'A caixa também escolhe', 'nome', 'A caixinha é morna. {1} vê, e a decepção no rosto dele é pior que um soco.'],
    lucrar: ['Desenhar a escada para vender o mapa', 'A escada não gosta de ser desenhada', 'O mapa fica pronto. No dia seguinte, tem um degrau a mais no papel.'],
    assistir: ['Esperar no alto, com água e cobertor', 'Os que voltam bebem água sem olhar para trás.']
  }],

  // Reinos de Grimórios
  [3, 1, 'Barcos sem licença', 'West Blue', ['CAN-MAGNA-SWING', 'CAN-FINRAL-ROULACASE'], {
    boato: 'Em {ilha}, quem nasceu sem magia agora paga licença para ter barco. Estão escondendo canoa até em igreja.',
    sinal: 'Um fiscal prega um selo de cera em cada casco sem brasão. {1} arranca um selo com o polegar quente e pergunta quanto custa o próximo. {2} já está abrindo uma saída nos fundos, por via das dúvidas.',
    padrao: ['A cobrança dos barcos de {ilha} para por trinta dias, depois que {1} derrete o carimbo do fiscal. Parte dos pescadores não espera e zarpa sem volta.', 'heat:fac-bc:1'],
    melhor: ['Os pescadores de {ilha} ganham cadeira no conselho do porto. A primeira decisão deles é usar o papel das licenças para embrulhar peixe.', 'paz people:fac-bc:2'],
    pior: ['A Marinha fecha o cais baixo de {ilha} e dobra a licença. As canoas escondidas viram lenha.', 'shock:levante:5 heat:fac-mar:1'],
    ajudar: ['Esconder canoa de pescador no meio dos botes do bando', 'O fiscal sabe contar bote', 'dia', 'Doze canoas dormem debaixo da lona do bando. {2} jura ao fiscal que aquilo é decoração.'],
    atrapalhar: ['Mostrar ao fiscal onde estão as canoas', 'Todo pescador tem primo', 'nome', 'O fiscal paga por canoa. Uma delas ainda tem brinquedo dentro.', 'paga'],
    lucrar: ['Vender remo e corda sem nota', 'O carimbo falso está torto', 'Sai mais corda que peixe. O fiscal compra um rolo e não pergunta nada, o que é pior.'],
    assistir: ['Sentar no trapiche e ouvir a discussão', '{1} perde a discussão nos argumentos e ganha no volume.']
  }],
  [3, 2, 'A biblioteca que afundou', 'Grand Line', ['CAN-NOELLE-SILVA', 'CAN-ASTA', 'CAN-YUNO', 'NPC-007'], {
    boato: 'A maré secou um recife perto de {ilha} e mostrou uma porta. Atrás da porta tem livro, e a maré volta.',
    sinal: 'Uma escada de mármore sai do meio do coral. {4} passa os livros de mão em mão e chora um pouco a cada estante perdida. {1} segura a água do lado de fora, e os braços já tremem.',
    antes: ['Os pescadores de canoa do West Blue vieram ajudar no transporte.', 'Os pescadores do West Blue não têm mais barco para mandar.'],
    padrao: ['{1} segura o mar de {ilha} até os joelhos dobrarem. Metade dos livros sai, metade fica. {2} volta três vezes para buscar gente, e {3} vai atrás dele na terceira.', 'people:fac-bc:1'],
    melhor: ['Todos os livros de {ilha} chegam secos à praia. {4} monta uma sala de leitura debaixo de uma vela de navio, aberta a qualquer um.', 'paz people:fac-bc:3'],
    pior: ['Alguém fecha a porta por dentro para ficar com os livros. A água entra em {ilha} de uma vez, e o recife não aparece mais.', 'shock:ataque:4 ferido:CAN-NOELLE-SILVA'],
    ajudar: ['Entrar na corrente e passar livro de mão em mão', 'A água está na cintura e subindo', 'dia', 'Mil livros depois, ninguém sente os braços. {2} ainda pergunta quem quer apostar corrida até o navio.'],
    atrapalhar: ['Avisar o reino rival da hora da maré', 'Eles não vêm para ler', 'nome', 'Os barcos dourados chegam com rede em vez de caixa. {4} fecha a mão num livro e não solta.', 'paga'],
    lucrar: ['Guardar para si os livros de capa mais cara', 'Livro caro pesa', 'Três volumes com fecho de prata. Um deles vira a página sozinho quando ninguém olha.'],
    assistir: ['Contar as ondas da pedra mais alta', 'A sétima onda passa do degrau. A escada tem doze.']
  }],
  [3, 3, 'O réu de capa em branco', 'Grand Line', ['CAN-JULIUS-NOVACHRONO', 'CAN-YAMI-SUKEHIRO', 'CAN-ASTA', 'NPC-007'], {
    at: 'GL-401',
    boato: 'Casas nobres querem fechar as bibliotecas de {ilha}. Botaram um livro no banco dos réus.',
    sinal: 'No meio da praça, um livro sem uma palavra ocupa a cadeira do acusado. {2} dorme na primeira fila de cigarro aceso. Um velho simpático pede pipoca, e só o bando repara que é {1}.',
    antes: ['Os livros salvos do recife enchem a praça como testemunha.', 'Os acusadores dizem que o recife afundou por culpa dos livros.'],
    padrao: ['{4} lê em voz alta a lista de quem pega livro emprestado em {ilha}, e metade são as próprias casas nobres. {1} encerra o julgamento rindo. O racha entre os brasões fica.', 'heat:fac-bc:1'],
    melhor: ['O livro em branco de {ilha} é absolvido e volta à estante. Na primeira página, alguém escreveu um agradecimento.', 'paz people:fac-bc:3'],
    pior: ['Uma ala inteira arde em {ilha} antes da sentença. {3} sai de lá com três crianças e nenhum livro, e é proibido de voltar.', 'shock:levante:6 people:fac-bc:-3 heat:fac-gov-cp:1'],
    ajudar: ['Procurar nos arquivos a lista de empréstimos', 'Gente de terno também procura', 'dia', 'A lista está atrás da estante de culinária. {4} beija o papel poeirento e corre.'],
    atrapalhar: ['Jurar que viu o livro enfeitiçar alguém', 'Juramento falso tem testemunha', 'nome', 'A plateia prende a respiração. {2} abre um olho só, e é o bastante.', 'paga'],
    lucrar: ['Tirar livro raro da ilha a preço de fuga', 'Dono de livro sabe o que emprestou', 'O frete é bom. A dona do último baú pede recibo, endereço e a palavra do capitão.'],
    assistir: ['Assistir da ponte, com o resto da ilha', 'Ninguém entende a lei. Todo mundo entende o livro.']
  }],
  [3, 4, 'O canal da cratera', 'Grand Line', ['CAN-MEREOLEONA-VERMILLION', 'CAN-CHARMY-PAPPITSON', 'CAN-YAMI-SUKEHIRO'], {
    boato: 'Cinza roxa caiu nos pomares de {ilha}. Os bichos estão descendo para a praia e não querem subir.',
    sinal: 'A montanha ronca roxo. {1} cava um canal com as próprias mãos em chamas, da cratera até o mar, e xinga cada pedra pelo nome. No sopé, {2} serve sopa para o pomar inteiro.',
    antes: ['As casas nobres mandaram carroças, por vergonha.', 'Com a biblioteca queimada, ninguém achou o mapa das galerias.'],
    padrao: ['O canal de {ilha} chega à praia no último minuto, e a cratera desce chiando para o mar. {3} corta a porta por onde o culto ia fugir. Dois deles escapam assim mesmo.', 'heat:fac-bc:1 ferido:CAN-MEREOLEONA-VERMILLION'],
    melhor: ['{1} termina o canal de {ilha} com um dia de folga e obriga todo mundo a tomar banho quente nele. O culto inteiro sai amarrado.', 'paz people:fac-bc:3'],
    pior: ['A cratera de {ilha} abre pelo lado errado. Os pomares somem, e a rota da fruta fecha.', 'shock:ataque:8 people:fac-bc:-2'],
    ajudar: ['Pegar uma pá e cavar ao lado da leoa', 'O chão queima através da bota', 'ferida', '{1} olha as bolhas na mão do bando e chama aquilo de começo. É quase um elogio.'],
    atrapalhar: ['Encher os bolsos de pedra roxa', 'A pedra está quente e sussurra', 'nome', 'A pedra some no bolso, e a mão dorme até o ombro. {3} pergunta, de costas, o que tem ali.'],
    lucrar: ['Raspar o metal que escorre na beira', 'Beira de cratera não avisa', 'O metal sai em lágrimas pretas. O bando troca três pares de bota.'],
    assistir: ['Ficar no mar, fora da cinza', 'De noite, o canal parece uma cicatriz acesa.']
  }],
  [3, 5, 'A torre que não responde', 'Portal do Inferno', ['CAN-ASTA', 'CAN-YUNO', 'CAN-NOELLE-SILVA'], {
    boato: 'O posto de pedra negra em {ilha} parou de responder aos sinais. A luz está acesa, mas pisca errado.',
    sinal: 'A névoa come feitiço: a lanterna mágica apaga, a bússola espirra. No alto da torre, {1} bate o sino com a cabeça da espada, um golpe a cada respiração, para os barcos saberem onde fica a pedra.',
    antes: ['A leoa mandou carvão e uma ameaça a quem deixasse o fogo apagar.', 'Quem escapou da cratera chegou aqui primeiro.'],
    padrao: ['{1} toca o sino de {ilha} por dois dias, e {2} abre a névoa em fatias finas. A torre fica rachada e fica de pé.', 'people:fac-bc:1 ferido:CAN-ASTA'],
    melhor: ['Quem cercava a torre de {ilha} segue o som do sino e encontra {3} esperando com a água toda da baía. A névoa abre pela primeira vez em anos.', 'paz people:fac-bc:3'],
    pior: ['O sino de {ilha} para. A névoa engole a torre, e os barcos dão a volta longa.', 'shock:ataque:8 heat:fac-bc:2'],
    ajudar: ['Revezar no sino enquanto o garoto dorme', 'O som traz também o que não é barco', 'dia', 'No terceiro turno, algo sobe a parede pelo lado de fora e desce de novo. {1} acorda gritando que já descansou.'],
    atrapalhar: ['Desviar o barco de comida da torre', 'Quem tem fome sabe contar barco', 'nome', 'O queijo da torre é bom. O sino, de longe, perde o compasso.'],
    lucrar: ['Guiar barco perdido pelo som, com tabela de preço', 'Perdido promete muito e paga pouco', 'Nove barcos, nove pagamentos. Um deles descobre que o sino era de graça.'],
    assistir: ['Ficar fora da névoa e escutar', 'Uma batida, uma respiração. O bando respira junto sem querer.']
  }],
  [3, 6, 'As folhas que sobem', 'Inferno', ['CAN-JULIUS-NOVACHRONO', 'CAN-YAMI-SUKEHIRO', 'CAN-ASTA', 'CAN-MEREOLEONA-VERMILLION'], {
    boato: 'Folhas pretas sobem da água em {ilha}. Cada uma tem um nome escrito, e o dono do nome não lembra mais dele.',
    sinal: 'Folhas pretas sobem no ar quente como neve ao contrário. {1} pega uma, lê o nome e pergunta alto se alguém ali perdeu uma Marta. Um marinheiro começa a chorar sem saber por quê.',
    antes: ['O sino da torre dá o rumo para descer.', 'Sem o sino da torre, desceram às cegas.'],
    padrao: ['{2} e {3} cortam a escada da torre das folhas em {ilha}, e {1} devolve nome por nome até a noite. O dono da torre recua para o fundo com os que sobraram.', 'people:fac-bc:2'],
    melhor: ['A torre das folhas de {ilha} se desmancha em papel. Em portos do mundo todo, gente para no meio da rua e lembra de alguém.', 'paz people:fac-bc:5'],
    pior: ['A torre das folhas de {ilha} fica de pé, e {1} volta de lá sem lembrar o caminho de casa.', 'shock:ataque:9 ferido:CAN-JULIUS-NOVACHRONO heat:fac-bc:2'],
    ajudar: ['Subir a torre arrancando folha da parede', 'A torre também quer o nome do capitão', 'ferida', 'Por um instante, ninguém do bando sabe como o navio se chama. {4} berra o nome dele lá de baixo.'],
    atrapalhar: ['Guardar no casaco uma folha com nome importante', 'Dono de nome vem buscar', 'nome', 'A folha gruda no forro. {3} fareja, franze a testa e fica triste antes de ficar bravo.'],
    lucrar: ['Devolver folha às famílias em troca de recompensa', 'Saudade não é mercadoria', 'Pagam sem regatear. É a parte ruim.'],
    assistir: ['Ficar no barco e ler os nomes que passam', 'São nomes comuns. Isso é o que mais pesa.']
  }],

  // Dojôs da Lâmina Espiritual
  [4, 1, 'O sino que tocou para um vivo', 'North Blue', ['CAN-ORIHIME-INOUE', 'CAN-URYU-ISHIDA', 'CAN-IKKAKU-MADARAME'], {
    boato: 'Em {ilha}, uma aprendiz tocou o sino dos mortos para um homem que respirava. O homem levantou, e agora querem julgar a moça.',
    sinal: 'Um marinheiro muito vivo come arroz ao lado do próprio caixão. A aprendiz que o acordou espera sentada, de cabeça baixa. {1} lhe trouxe um bolo de peixe com geleia, e {2} lê o regulamento pela terceira vez.',
    padrao: ['{2} acha a emenda falsa no regulamento de {ilha}, e a aprendiz sai livre. O ancião que escreveu a emenda pede licença de saúde.', ''],
    melhor: ['O tribunal de {ilha} muda a regra: o sino agora também toca para quem volta. {3} pede o primeiro toque e dança.', 'paz'],
    pior: ['A aprendiz de {ilha} perde a espada e a casa. Na mesma noite, onze colegas dela vão embora sem avisar.', 'shock:levante:4 heat:fac-mar:1'],
    ajudar: ['Procurar quem viu o marinheiro respirar', 'Ancião não gosta de testemunha', 'dia', 'Uma lavadeira viu, um coveiro viu, um cachorro viu. {1} insiste em anotar o cachorro.'],
    atrapalhar: ['Aceitar moedas do ancião para esvaziar a plateia', 'O homem que voltou conhece meio mundo', 'nome', 'A plateia some pela porta dos fundos. O marinheiro do caixão fica, mastigando, e olha.', 'paga'],
    lucrar: ['Vender almofada e chá para quem veio ver', 'Tribunal tem hora para acabar', 'O julgamento se arrasta, e o chá também. {3} deve três xícaras.'],
    assistir: ['Sentar atrás do caixão, onde sobrou lugar', 'O marinheiro oferece arroz. Está bom.']
  }],
  [4, 2, 'As espadas que não dormem', 'Grand Line', ['CAN-TOSHIRO-HITSUGAYA', 'CAN-RUKIA-KUCHIKI', 'ANT-04', 'CAN-RENJI-ABARAI'], {
    boato: 'Estão vendendo espada barata em {ilha}. Corta que é uma beleza, e o dono não dorme mais.',
    sinal: 'O cais está cheio de gente de olho aberto demais, cada um abraçado a uma espada nova. A água congelou em volta de uma gruta. {1} mede o gelo com o pé e diz que aquele frio não é dele.',
    antes: ['O marinheiro que voltou do caixão contou onde fica a gruta.', 'Os onze que foram embora do norte estão entre os compradores.'],
    padrao: ['{1} fecha a gruta de {ilha} com gelo novo por cima do velho, e {2} recolhe espada por espada. {3} foge com a fôrma. A cidade dorme dois dias seguidos.', 'heat:fac-mar:1'],
    melhor: ['{3} é pego em {ilha} dormindo em cima da fôrma, vencido pelo próprio cansaço. {4} teve pena e trouxe um cobertor.', 'paz fora:ANT-04'],
    pior: ['As espadas de {ilha} acordam antes dos donos. {1} segura a gruta sozinho e sai dela sem falar.', 'shock:ataque:6 ferido:CAN-TOSHIRO-HITSUGAYA'],
    ajudar: ['Segurar a boca da gruta enquanto recolhem as lâminas', 'Quem não dorme há dias não sente dor', 'ferida', 'Um padeiro de olho vermelho acerta o bando e pede desculpa no mesmo fôlego. {4} o põe no ombro e leva para a cama.'],
    atrapalhar: ['Avisar o vendedor que a patrulha vem aí', 'O vendedor não vai estar acordado para agradecer', 'nome', '{3} paga com uma das espadas. De noite, ela arranha a bainha.', 'paga'],
    lucrar: ['Catar o metal frio que a maré deixa', 'Ferreiro honesto não compra', 'O metal queima de tão gelado. O ferreiro da vila cruza a rua para não olhar.'],
    assistir: ['Vigiar o sono dos que já largaram a espada', 'Uma cidade roncando faz barulho de mar.']
  }],
  [4, 3, 'O gato que come registros', 'Grand Line', ['CAN-YORUICHI-SHIHOIN', 'CAN-KISUKE-URAHARA', 'CAN-RUKIA-KUCHIKI'], {
    boato: 'O Governo quer anotar o nome de toda espada em {ilha}. Toda noite, some uma página do livro.',
    sinal: 'Um agente de terno branco guarda um livro enorme com a cara de quem não dorme. No mastro acima dele, {1} lambe a pata em forma de gato. Tem um pedaço de papel no bigode.',
    antes: ['Quem voltou a dormir depois da gruta espalha a história do gato rindo.', 'Depois da gruta, muita gente acha que o registro é até bom.'],
    padrao: ['O livro de registro de {ilha} chega à capital só com a capa. Dentro, um bilhete assinado com uma pata. {2} jura, por carta, que não sabe de nada.', 'heat:fac-gov-cp:1'],
    melhor: ['O último a guardar o livro de {ilha} entrega as páginas ao jornal: o registro servia para tomar espada de viúva. O Governo desiste e chama aquilo de teste.', 'paz heat:fac-gov-cp:1 people:fac-rev:1'],
    pior: ['O registro de {ilha} fica pronto. {1} some dos telhados, e as espadas começam a sumir das casas.', 'shock:levante:4 people:fac-gov-cp:2 fora:CAN-YORUICHI-SHIHOIN'],
    ajudar: ['Fazer barulho na baía na hora certa', 'O barulho tem o nome do bando', 'nome', 'Fogos, panela e uma briga combinada. Quando o agente volta, o livro está mais fino, e {1} ronrona.'],
    atrapalhar: ['Contar ao agente que o gato fala', 'Ninguém corre mais que esse gato', 'ferida', 'O agente anota. No minuto seguinte, o bando está no chão e {1}, em pé, sacode a poeira das mãos.', 'paga'],
    lucrar: ['Levar espada para fora da ilha, dentro de atum', 'Atum que tilinta chama atenção', 'O peixe mais caro da história da ilha. Chega fedendo e afiado.'],
    assistir: ['Deitar no convés e vigiar o mastro', 'O gato pisca para o bando. Gato não pisca assim.']
  }],
  [4, 4, 'A lei mais velha do pátio', 'Novo Mundo', ['CAN-BYAKUYA-KUCHIKI', 'CAN-KENPACHI-ZARAKI', 'CAN-ICHIGO-KUROSAKI'], {
    boato: 'Em {ilha}, um pescador pediu para consertar a espada do avô, e disseram que ferro de pobre não entra no pátio. Um rapaz de cabelo laranja sentou no portão e não sai.',
    sinal: 'O pátio está fechado, e {3} está sentado bem no meio do portão, com uma espada enferrujada no colo que nem é dele. {2} assiste do muro, torcendo para alguém perder a paciência.',
    antes: ['A história das páginas roubadas fez muita gente perguntar quem escreve as leis.', 'Com o registro pronto, os guardas têm lista de quem pode entrar.'],
    padrao: ['No terceiro dia, {1} desce com o livro de leis de {ilha} e lê a primeira, mais velha que a casa dele: o pátio é de quem precisa. {2} derruba o muro assim mesmo, por tédio.', 'shock:batalha:3'],
    melhor: ['O pátio de {ilha} abre para qualquer ferro. {1} segura o fole para o pescador, sem uma palavra e sem uma ruga na roupa.', 'paz'],
    pior: ['A espada do avô é partida diante do portão de {ilha}. {3} levanta, e o que sobra do pátio leva meses para ser varrido.', 'shock:batalha:7 ferido:CAN-ICHIGO-KUROSAKI'],
    ajudar: ['Sentar no portão também', 'Pedra fria e olhar pior', 'dia', '{3} chega para o lado e divide um bolinho. No segundo dia, já são quarenta sentados.'],
    atrapalhar: ['Limpar o portão a pedido da guarda', 'O rapaz não está sozinho', 'ferida', 'O bando puxa, e {3} não sai do lugar. {2} pula do muro sorrindo, e a conversa acaba.', 'paga'],
    lucrar: ['Consertar ferro no cais, do lado de fora', 'Remendo mal feito volta', 'A fila é longa. O pescador do portão espia, e não entra nela.'],
    assistir: ['Escolher um bom lugar no muro', 'Três dias de um rapaz sentado. Ninguém arreda o pé.']
  }],
  [4, 5, 'A chamada dos afogados', 'Portal do Inferno', ['CAN-ICHIGO-KUROSAKI', 'CAN-TOSHIRO-HITSUGAYA', 'CAN-URYU-ISHIDA'], {
    boato: 'Navios que afundaram há décadas voltaram a boiar perto de {ilha}. Não atacam. Esperam.',
    sinal: 'Cascos podres fazem fila até o horizonte, e em cada convés tem gente em pé que não projeta sombra. {3} percebe primeiro: estão em formação, como marinheiro na hora da chamada.',
    antes: ['O pescador do pátio veio, com a espada do avô inteira.', 'Os guerreiros do pátio vieram, cada um do seu lado do convés.'],
    padrao: ['Passam duas noites lendo listas de bordo em {ilha}. Quem ouve o próprio nome desce em paz. Sobram os navios sem lista, e esses {1} e {2} acompanham um por um.', 'people:fac-mar:1'],
    melhor: ['A última lista de {ilha} é lida ao amanhecer, e a baía fica vazia. {3} e os espadachins dividem o café, coisa que os avós deles não fariam.', 'paz'],
    pior: ['Falta lista demais em {ilha}. Os que não ouvem o nome perdem a paciência, e o anel do Portal recua uma ilha.', 'shock:ataque:9 heat:fac-mar:1'],
    ajudar: ['Emprestar voz e ler lista a noite toda', 'Alguns nomes o bando conhece', 'dia', 'A garganta some antes do escuro. Um rapaz sem sombra bate continência ao ouvir o dele.'],
    atrapalhar: ['Subir num dos cascos e procurar cofre', 'A tripulação ainda está de serviço', 'casco', 'O cofre abre. Todos os rostos viram ao mesmo tempo, e alguma coisa segue o navio do bando até de manhã.'],
    lucrar: ['Vender lista de bordo às famílias', 'Tem lista copiada de memória', 'As famílias pagam por uma linha de tinta. Uma mãe pede para ficar com a pena também.'],
    assistir: ['Apagar as luzes do navio e tirar o chapéu', 'Os nomes atravessam a água. Um deles soa como o de alguém de casa.']
  }],
  [4, 6, 'A voz da cadeira', 'Inferno', ['CAN-SOSUKE-AIZEN', 'CAN-ICHIGO-KUROSAKI', 'CAN-BYAKUYA-KUCHIKI', 'CAN-KENPACHI-ZARAKI'], {
    boato: 'Os guardas de uma prisão em {ilha} pedem para ficar no turno. Dizem que o preso é boa companhia.',
    sinal: 'A cadeira tem correntes para um gigante e um homem de fala mansa. {1} pergunta ao guarda mais novo como vai a mãe dele. O guarda nunca falou da mãe. Uma das correntes já está no chão, dobrada com capricho.',
    antes: ['Os afogados que foram em paz não respondem mais ao preso.', 'Alguém lá embaixo aprendeu a chamar afogado pelo nome.'],
    padrao: ['{2} entra na cela de {ilha} de ouvido tapado, e {4} fala tanto que ninguém escuta o preso. A corrente volta ao lugar. Os guardas são trocados, e dois pedem para ficar.', 'heat:fac-gov:1'],
    melhor: ['{3} manda os guardas de {ilha} para casa e põe um sino no lugar deles. O preso, pela primeira vez, não tem com quem conversar.', 'paz'],
    pior: ['A cadeira de {ilha} segue ocupada, mas cinco guardas não sabem dizer por quem. {1} agradeceu a visita de todos pelo nome.', 'shock:ataque:9 heat:fac-gov:2 ferido:CAN-BYAKUYA-KUCHIKI'],
    ajudar: ['Tapar os ouvidos com cera e carregar a corrente', 'A voz não precisa de ouvido', 'ferida', 'A corrente pesa como navio. No meio da sala, o bando ouve um conselho muito sensato e aperta o passo.'],
    atrapalhar: ['Sentar e ouvir a proposta do preso', 'Ele já sabia que o bando vinha', 'nome', 'A proposta é justa, e isso assusta. Na saída, {3} olha para o capitão como se olha para uma porta aberta.'],
    lucrar: ['Copiar o mapa das galerias da sala da guarda', 'O mapa tem a letra do preso', 'O mapa é perfeito. Perfeito demais para estar jogado na mesa.'],
    assistir: ['Ficar no corredor, cantando alto', 'Canção de bebida serve. A voz do outro lado espera o refrão acabar, educada.']
  }],

  // Guildas de Caçadores
  [5, 1, 'A porta sem placa', 'West Blue', ['CAN-LEORIO-PARADINIGHT', 'CAN-WING'], {
    boato: 'Gente sem bagagem está chegando em {ilha} e perguntando por uma porta sem placa. Quem pergunta já perdeu a primeira prova.',
    sinal: 'O cais está cheio de candidato fazendo cara de quem não é candidato. No meio do caminho, {1} largou a prova para enfaixar o pé de um estivador. Encostado na parede, {2} anota alguma coisa e sorri.',
    padrao: ['A porta de {ilha} era a do estivador machucado: passa quem parou para ajudar. São poucos. A Marinha pede a lista de nomes e recebe um papel com desenho de peixe.', 'people:fac-hun:2'],
    melhor: ['Os candidatos de {ilha} viram a noite ajudando no cais, e {2} aprova mais gente do que tinha licença para dar. Falta lata; servem tampinha.', 'paz people:fac-hun:4'],
    pior: ['Alguém vendeu o segredo da porta de {ilha}. Metade da turma nova enfaixa pé de estivador por dinheiro, e a Marinha fica com a lista.', 'heat:fac-mar:1 people:fac-hun:-2'],
    ajudar: ['Carregar machucado junto com o médico nervoso', 'Ele grita com quem ajuda errado', 'dia', '{1} reclama do nó, refaz o nó e depois paga uma rodada que não pode pagar.'],
    atrapalhar: ['Vender a dica da porta a candidato rico', 'Examinador anda sem crachá', 'nome', 'O rapaz de anel paga em ouro. {2} fecha o caderninho com muito cuidado.', 'paga'],
    lucrar: ['Abrir banca de atadura e água', 'Quem perde prova quer o dinheiro de volta', 'Vende tudo até o meio-dia. Metade dos clientes estava só treinando a queda.'],
    assistir: ['Apostar em quem passa', 'O bando aposta no mais forte. Ganha uma avó de bengala.']
  }],
  [5, 2, 'O leilão do cofre vazio', 'Grand Line', ['CAN-KURAPIKA', 'CAN-FEITAN-PORTOR', 'CAN-HISOKA-MOROW'], {
    boato: 'O maior leilão da Grand Line vai ser em {ilha}. Os convites são pretos, e ninguém quer ficar perto do cofre.',
    sinal: 'O martelo desce, o cofre abre, e dentro só tem uma aranha de papel. Trezentas pessoas ricas se olham. As portas já foram trancadas. {1} não olha para o cofre: olha para as mãos de cada garçom.',
    antes: ['Os novatos da porta sem placa servem as mesas e contam as saídas.', 'Os novatos que compraram a dica servem as mesas e contam os anéis.'],
    padrao: ['O cofre de {ilha} estava vazio há três semanas. {1} troca silêncio por refém, e a sala esvazia um a um. {2} é o último garçom a tirar o avental.', 'shock:ataque:4 heat:fac-hun:1'],
    melhor: ['As peças do leilão de {ilha} aparecem no fundo da cozinha, dentro de sacos de batata. {3} aplaude sozinho, decepcionado por não ter havido briga.', 'paz people:fac-hun:2'],
    pior: ['Apagam as luzes em {ilha}. Quando acendem, faltam quarenta joias e três seguranças, e o seguro de carga sobe em toda a rota.', 'shock:ataque:7 people:fac-mn:3 ferido:CAN-KURAPIKA'],
    ajudar: ['Abrir a porta da cozinha e tirar gente por ela', 'Tem garçom que não é garçom', 'ferida', 'Uma lâmina fina encontra o bando no corredor. Uma corrente chega antes da segunda, e {1} pede que não parem de andar.'],
    atrapalhar: ['Aceitar moedas para trancar a saída dos fundos', 'Trezentos ricos têm trezentos advogados', 'nome', 'A chave gira. {2} pega a chave da mão do bando com dois dedos, como se estivesse suja.', 'paga'],
    lucrar: ['Comprar joia barata de quem está com medo', 'Medo passa, recibo fica', 'Uma duquesa troca o colar por um lugar perto da janela.'],
    assistir: ['Ficar no telhado, do lado da claraboia', '{3} já está lá, comendo amendoim. Oferece um. Melhor não.']
  }],
  [5, 3, 'A ilha das cartas dadas', 'Grand Line', ['CAN-GON-FREECSS', 'CAN-KILLUA-ZOLDYCK', 'CAN-BISCUIT-KRUEGER'], {
    boato: 'Em {ilha} só se entra com carta de metal, e só se sai com o baralho completo. Tem gente lá dentro há anos.',
    sinal: 'Na praia, uma quadrilha revista quem chega e fica com as cartas. {1} dá uma das dele a uma menina que perdeu a sua. {2} põe a mão na testa. A carta dada brilha e vira duas.',
    antes: ['As joias do leilão pagaram barco para tirar gente da ilha.', 'O dinheiro do leilão comprou metade das cartas da praia.'],
    padrao: ['Ninguém tinha pensado em dar as cartas. {1} dá todas, e as da quadrilha viram areia. O portão de {ilha} abre, e gente que não via o mar há anos senta e chora.', 'people:fac-hun:2'],
    melhor: ['A praia inteira de {ilha} começa a dar carta para o vizinho. A quadrilha rema para casa, e {3} finge que foi ela quem ensinou.', 'paz people:fac-hun:3'],
    pior: ['A quadrilha de {ilha} fecha a praia e cobra por saída. {1} e {2} saem a nado, com a menina nas costas.', 'shock:ataque:4 people:fac-mn:2'],
    ajudar: ['Dar comida e lugar no barco a quem quer sair', 'São mais bocas que biscoito', 'comida', 'Um velho sobe a bordo com um baralho de uma carta só. É a carta de casa, e ele não quis trocar.'],
    atrapalhar: ['Tomar carta de quem está cansado', 'Tem uma menina loira que não é menina', 'ferida', '{3} pede as cartas de volta com voz doce. O bando acorda na água.'],
    lucrar: ['Alugar bote na saída', 'Quem saiu a nado lembra o preço', 'Fila de gente feliz e sem dinheiro. Um paga com uma carta em branco que esquenta à noite.'],
    assistir: ['Jogar cartas comuns na praia do outro lado', 'O bando perde três partidas para um pescador que nunca quis entrar.']
  }],
  [5, 4, 'Os três dias do porteiro', 'Novo Mundo', ['CAN-SILVA-ZOLDYCK', 'CAN-KILLUA-ZOLDYCK', 'CAN-CHROLLO-LUCILFER'], {
    boato: 'Os cinco portões da montanha de {ilha} estão abertos. O porteiro velho morreu, e lá é costume deixar aberto por três dias.',
    sinal: 'Cinco portões do tamanho de navio, todos abertos. Uma fila de credores, inimigos e viúvas sobe o morro com flor na mão e faca na bota. {1} recebe um por um. Os cães não latem.',
    antes: ['Gente que saiu da ilha das cartas veio agradecer ao porteiro, que deu abrigo a muitos.', 'A quadrilha da ilha das cartas também está na fila.'],
    padrao: ['{2} volta para enterrar o porteiro de {ilha} e não fica para o jantar. {3} põe uma flor, risca uma dívida do livro e vai embora. No terceiro dia, os portões fecham.', 'heat:fac-mar:1'],
    melhor: ['Em três dias, ninguém puxa faca em {ilha}. {1} manda gravar o nome do porteiro na pedra, do lado de fora, onde se lê do mar.', 'paz people:fac-hun:1'],
    pior: ['A Marinha tenta entrar em {ilha} no segundo dia. Os cães latem uma vez. Do comboio volta um bote.', 'shock:batalha:7 heat:fac-mar:2'],
    ajudar: ['Carregar o caixão junto com o neto da casa', 'Todo mundo na fila está olhando as costas do bando', 'dia', 'O caixão é leve. {2} conta baixinho que o velho o deixava fugir, e que errava o caminho de propósito para demorar.'],
    atrapalhar: ['Aproveitar o portão aberto para ver os cofres', 'O portão abre para os dois lados', 'ferida', 'O corredor é comprido. {1} está no fim dele e nem precisa levantar da cadeira.'],
    lucrar: ['Vender flor na subida', 'Enterro não é feira', 'As flores acabam. Um homem compra a última e pergunta se combina com sangue.'],
    assistir: ['Tirar o chapéu e ficar no pé do morro', 'De longe a fila parece procissão. De perto também.']
  }],
  [5, 5, 'O arquipélago sem pássaros', 'Novo Mundo', ['CAN-ISAAC-NETERO', 'CAN-BISCUIT-KRUEGER', 'CAN-GON-FREECSS'], {
    boato: 'Faz dias que nenhum pássaro passa por {ilha}. Uma praga come madeira de noite e vai atrás de barulho.',
    sinal: 'A vila anda descalça e fala por gesto. Os cascos têm furos do tamanho de moeda, e alguma coisa rói debaixo do trapiche. {1} põe um sino debaixo do braço e pergunta, por mímica, qual é a pedra mais longe.',
    antes: ['Vieram botes de gente que passou pela montanha dos portões.', 'Sem os navios que se perderam na montanha, faltam cascos inteiros.'],
    padrao: ['{1} rema até uma pedra fora de {ilha} e toca o sino por dez noites. A praga inteira vai atrás do som. Quando o sino para, a praga acabou, e a pedra está vazia.', 'fora:CAN-ISAAC-NETERO shock:ataque:4'],
    melhor: ['Os caçadores revezam o sino na pedra de {ilha}, e {1} volta no décimo dia, magro, pedindo sopa. A praga fica no fundo.', 'paz people:fac-hun:3'],
    pior: ['Um canhão assustado dispara em {ilha}. A praga acha dois portos numa noite só.', 'shock:ataque:9 fora:CAN-ISAAC-NETERO people:fac-hun:-3'],
    ajudar: ['Tirar as famílias em silêncio, de remo enrolado', 'Um bebê a bordo', 'casco', 'O casco range, e o fundo responde. {2} canta sem voz para o bebê até a boia de fora.'],
    atrapalhar: ['Furar a quarentena atrás de casca da praga', 'O bicho vem junto', 'casco', 'A casca brilha como laca. Na segunda noite, o porão do bando também rói.', 'paga'],
    lucrar: ['Alugar o casco reforçado do navio', 'Cobrar de quem não pode gritar', 'Fecham preço nos dedos. Uma mulher mostra as mãos vazias, e o bando finge não entender o gesto.'],
    assistir: ['Ancorar longe e escutar o sino', 'O sino toca certo por nove noites. Na décima, devagar.']
  }],
  [5, 6, 'A fila da cadeira vazia', 'Novo Mundo', ['CAN-GING-FREECSS', 'CAN-LEORIO-PARADINIGHT', 'CAN-CHROLLO-LUCILFER'], {
    at: 'NM-401',
    boato: 'As guildas vão escolher quem senta na cadeira vazia, e a fila para votar já dá a volta em {ilha}.',
    sinal: 'A fila do voto dá três voltas no cais. {2} montou uma mesa no meio dela e atende de graça quem está em pé desde ontem. Três candidatos discursam. Ninguém está olhando para eles.',
    antes: ['O velho do sino veio votar e não quis cadeira.', 'O sino da pedra está pendurado em cima da cadeira vazia.'],
    padrao: ['As guildas de {ilha} votam no homem da mesa no meio da fila, e {2} quase desmaia. {1} acha um jeito de ele não precisar aceitar, e sobra uma presidência honesta e sem graça.', 'people:fac-hun:3'],
    melhor: ['{1} abre a contabilidade dos candidatos no telão de vela de {ilha}. Dois saem pela janela, e a guilda vota rindo.', 'paz people:fac-hun:5'],
    pior: ['As urnas de {ilha} saem cheias antes de a fila andar. Agora licença de caçador tem preço, e o preço está na porta.', 'shock:levante:5 people:fac-mn:3 people:fac-hun:-4'],
    ajudar: ['Sentar em cima da urna até a contagem', 'Tem gente paga para derrubar cadeira', 'ferida', 'Derrubam o bando duas vezes. A urna, nenhuma. {2} dá ponto na sobrancelha do capitão sem parar de falar.'],
    atrapalhar: ['Contar no salão o que cada candidato esconde', 'Um deles esconde bem', 'nome', 'O salão ferve. {3}, no fundo, fecha o livro que estava lendo para escutar melhor.', 'paga'],
    lucrar: ['Alugar rede e travesseiro para a fila', 'A fila também vota em quem cobra caro', 'As redes do bando dão a volta no cais. Pela manhã, faltam dois travesseiros e sobra um bebê, que logo é buscado.'],
    assistir: ['Entrar na fila só para ouvir as histórias', 'Quatro horas, onze histórias, nenhuma igual sobre o velho da cadeira.']
  }],

  // Serras da Respiração
  [6, 1, 'O teleférico da madrugada', 'South Blue', ['CAN-TANJIRO-KAMADO', 'CAN-NEZUKO-KAMADO', 'CAN-ZENITSU-AGATSUMA', 'CAN-GIYU-TOMIOKA'], {
    boato: 'Os cabos que descem madeira da serra de {ilha} andam sozinhos de madrugada. Lenhador que sobe não desce.',
    sinal: 'Um cesto de madeira desce a serra vazio, balançando, com uma bota dentro. {1} cheira o vento e aponta o terceiro poste. Uma moça com um bambu na boca, {2}, já está subindo pelo cabo.',
    padrao: ['A coisa que usava os cabos de {ilha} fica presa no próprio cesto até o sol subir. {3} fez metade do serviço dormindo. Os lenhadores descem a pé, contando os dedos.', 'paz'],
    melhor: ['{2} acha os lenhadores de {ilha} vivos numa casa de cabos e os traz no colo, dois por vez. {4} assiste e embainha a espada sem comentar.', 'paz'],
    pior: ['Os cabos de {ilha} chegam até o cais, e a coisa desce junto. A serraria queima até de manhã.', 'shock:ataque:5'],
    ajudar: ['Subir a serra e cortar os cabos do meio', 'O cabo corta de volta', 'ferida', 'O cabo estala como chicote. {1} pergunta três vezes se está doendo e oferece bolinho de arroz.'],
    atrapalhar: ['Dizer que na serra não tem ninguém', 'Lenhador tem família', 'nome', 'O encarregado paga para ninguém parar a serraria. De noite, os cestos descem cheios de outra coisa.', 'paga'],
    lucrar: ['Vender madeira guardada pelo dobro', 'Vila de lenhador sabe quanto vale tora', 'Compram, porque precisam. Um menino conta as toras em voz alta.'],
    assistir: ['Ficar de guarda no cais, com lampião', 'Lá em cima, um raio cai de céu limpo. Depois outro. O vento traz um choro e um ronco.']
  }],
  [6, 2, 'A balsa do sono bom', 'Grand Line', ['CAN-KYOJURO-RENGOKU', 'CAN-INOSUKE-HASHIBIRA', 'CAN-AKAZA'], {
    boato: 'A balsa noturna que chega em {ilha} é tão confortável que ninguém quer desembarcar. Alguns não desembarcam mesmo.',
    sinal: 'A balsa atraca, e ninguém se levanta. O óleo dos lampiões cheira a mel. No corredor, {1} acende um fogareiro, frita alho e canta alto e mal, e um passageiro abre o olho.',
    antes: ['Os lenhadores salvos da serra mandaram carvão para o fogareiro.', 'Faltou madeira para consertar a balsa, e ela vai atracar torta.'],
    padrao: ['Cheiro de comida e cantoria acordam a balsa de {ilha}, fileira por fileira. No trapiche, {3} esperava por {1}. O sol chega antes do fim da conversa, e {1} fica de pé, sangrando e contente.', 'ferido:CAN-KYOJURO-RENGOKU'],
    melhor: ['Todos os passageiros de {ilha} saem andando e com fome. {2} joga os lampiões no mar, e {3} encontra o trapiche cheio de gente acordada e luz demais.', 'paz'],
    pior: ['A balsa de {ilha} vira com metade dos passageiros sonhando. Quem acordou nada com quem não acordou.', 'shock:ataque:6 ferido:CAN-KYOJURO-RENGOKU'],
    ajudar: ['Levar a despensa do navio e acender mais fogo', 'O cheiro de mel também pega no bando', 'comida', 'O cozinheiro cochila de pé e acorda com um tapa de {2}. Setenta tigelas depois, a balsa faz fila.'],
    atrapalhar: ['Revistar as malas de quem dorme', 'Um deles não está dormindo', 'nome', 'Três relógios e uma carta de amor. {1} vê e pergunta, sem baixar a voz, se aquilo é o que o bando queria ser.'],
    lucrar: ['Cobrar pelos botes de desembarque', 'Gente acordada faz conta', 'Pagam bocejando. No segundo bocejo, já estão com raiva.'],
    assistir: ['Esperar o sol no trapiche vizinho', 'Alguém canta desafinado a noite toda. De manhã, faz falta.']
  }],
  [6, 3, 'A casa que compra vozes', 'Grand Line', ['CAN-TENGEN-UZUI', 'CAN-SHINOBU-KOCHO', 'CAN-KANAO-TSUYURI'], {
    boato: 'Uma casa de música em {ilha} paga bem por cantor novo. Os cantores velhos não aparecem para contar.',
    sinal: 'A rua das lanternas toca a mesma música em todas as janelas, na mesma voz. {1} odeia o arranjo e já prometeu fogos melhores para a noite. {2} prova o chá da casa, sorri e joga o resto na planta. A planta murcha.',
    antes: ['Os passageiros da balsa reconheceram o cheiro de mel e avisaram.', 'Com a balsa perdida, vieram poucos.'],
    padrao: ['{1} estoura todos os fogos do festival de {ilha} de uma vez, e por um minuto é meio-dia. A dona da casa de música não aguenta a luz. A rua toda precisa de telhado novo.', 'shock:ataque:4 ferido:CAN-TENGEN-UZUI'],
    melhor: ['{3} acha as vozes de {ilha} guardadas em potes e abre um por um. A rua inteira volta a desafinar, cada janela do seu jeito.', 'paz'],
    pior: ['A casa de música de {ilha} fecha as portas e reabre na ilha ao lado. A música é a mesma, com vozes novas.', 'shock:ataque:5'],
    ajudar: ['Carregar os fogos telhado acima', 'Pólvora, telhado velho e lanterna acesa', 'ferida', 'Um estopim curto demais leva a sobrancelha de alguém. {1} chama aquilo de estilo.'],
    atrapalhar: ['Avisar a casa que tem gente fazendo pergunta', 'A dona gosta da voz do capitão', 'nome', 'Pagam em moeda perfumada. O perfume não sai da mão.', 'paga'],
    lucrar: ['Comprar os móveis das casas que vão queimar', 'Dono que volta reconhece a cadeira', 'O porão vira sala de visita. O piano ocupa o lugar da água.'],
    assistir: ['Pagar uma mesa e ouvir a música até o fim', 'A música não tem fim. O bando sai no terceiro refrão igual.']
  }],
  [6, 4, 'A forja debaixo d\'água', 'South Blue', ['CAN-HOTARU-HAGANEZUKA', 'NPC-005', 'CAN-MUICHIRO-TOKITO'], {
    at: 'SB-351',
    boato: 'Alguém está abrindo as comportas de {ilha} de noite. Querem apagar a forja, que não apaga há cem anos.',
    sinal: 'A água já cobre o primeiro degrau da oficina. {1} afia uma lâmina de cócoras em cima da bancada e não ouve ninguém. {2} passa balde e xinga. Na porta, {3} olha a água como quem tenta lembrar um nome.',
    antes: ['Os músicos da rua das lanternas vieram fazer barulho para manter todo mundo acordado.', 'Desde a rua das lanternas, ninguém dorme direito na serra.'],
    padrao: ['A forja de {ilha} fica acesa em cima de uma jangada, com a oficina inundada em volta. {3} segura a comporta, e {1} termina a lâmina sem saber que houve ataque.', 'shock:ataque:3 ferido:CAN-MUICHIRO-TOKITO'],
    melhor: ['A comporta de {ilha} fecha antes do segundo degrau. {2} serve cachaça a todo mundo e gelo a quem levou martelada.', 'paz'],
    pior: ['A forja de {ilha} apaga. Reacendem no dia seguinte, com fogo emprestado, mas os velhos dizem que não é o mesmo.', 'shock:ataque:7'],
    ajudar: ['Entrar na fila do balde', 'A noite é comprida, e a água é fria', 'dia', '{2} aprende o nome de todo mundo do bando e usa todos para xingar.'],
    atrapalhar: ['Contar onde fica a segunda comporta', 'Ferreiro marca tudo que faz, até cobrança', 'nome', 'A água sobe calada. {1} levanta os olhos da lâmina pela primeira vez, e era melhor que não levantasse.', 'paga'],
    lucrar: ['Comprar aço antes que falte', 'O vendedor sabe por que está vendendo', 'O bando sai com vinte barras e um olhar nas costas.'],
    assistir: ['Tocar o sino do cais de hora em hora', 'Do sino dá para ver uma luzinha boiando no meio da água preta.']
  }],
  [6, 5, 'Pedras morro acima', 'Grand Line', ['CAN-GYOMEI-HIMEJIMA', 'CAN-GIYU-TOMIOKA', 'CAN-SHINOBU-KOCHO'], {
    boato: 'Um gigante cego está ensinando quem quiser a empurrar pedra morro acima em {ilha}. Já tem trezentos empurrando.',
    sinal: 'Trezentas pessoas empurram pedra ladeira acima, e metade desce de costas. {1} reza no alto e chora de orgulho. {2} parou para explicar alguma coisa a um novato e, depois de um minuto, desistiu.',
    antes: ['A forja da jangada mandou picareta para todo mundo.', 'Falta ferramenta desde que a forja apagou.'],
    padrao: ['No fim do mês, as trezentas pedras estão no alto do morro de {ilha}. Lá de cima dá para ver, longe, uma nuvem que não se mexe. Agora sabem para onde ir.', 'paz'],
    melhor: ['Capitães de três bandeiras empurram pedra em {ilha} e, no alto, oferecem navio. {3} trata as bolhas de todos e guarda a conta.', 'paz'],
    pior: ['Alguém envenena o poço do acampamento de {ilha}. {3} salva quase todos e fica acordada sete noites.', 'shock:ataque:4 ferido:CAN-SHINOBU-KOCHO'],
    ajudar: ['Escolher uma pedra e empurrar', 'A pedra não liga para a fama do bando', 'dia', 'A pedra desce duas vezes. Na terceira, {2} encosta o ombro do lado e não diz nada. Sobe.'],
    atrapalhar: ['Furar os botes do acampamento', 'Trezentas pessoas fortes e a pé', 'nome', 'Os botes afundam um a um. {1} vira o rosto para o cais, e o bando sente o olhar de quem não enxerga.', 'paga'],
    lucrar: ['Vender pomada e almoço no pé do morro', 'O gigante ouve moeda cair de longe', 'Vende muito. Quem mais compra é quem mais agradece, e isso incomoda.'],
    assistir: ['Sentar na sombra com os que já desistiram', 'Até o meio da tarde, a metade da sombra levantou e voltou para a pedra.']
  }],
  [6, 6, 'A nuvem parada', 'Novo Mundo', ['CAN-MUZAN-KIBUTSUJI', 'CAN-GYOMEI-HIMEJIMA', 'CAN-GIYU-TOMIOKA', 'CAN-SHINOBU-KOCHO'], {
    boato: 'Tem uma nuvem em cima de {ilha} que não se mexe há um mês. Não é nuvem. São chaminés.',
    sinal: 'Cem chaminés sopram cinza sem parar, e debaixo dela é noite ao meio-dia. {2} derruba a primeira com o ombro. Um fio de sol cai no pátio, e alguém lá dentro fecha uma janela depressa.',
    antes: ['Os trezentos do morro vieram todos, com ombro de pedra.', 'Vieram poucos do morro: o veneno do poço ainda pesa.'],
    padrao: ['Chaminé por chaminé, o céu de {ilha} abre. {1} foge pelo porão antes que a luz chegue ao trono. As noites do mundo ficam mais curtas, e {3} conta quem voltou.', 'fora:CAN-MUZAN-KIBUTSUJI shock:batalha:6 ferido:CAN-GIYU-TOMIOKA'],
    melhor: ['O vento muda, a última chaminé cai, e o sol de {ilha} bate em cheio no trono. {1} não chega ao porão com o corpo inteiro. Todos os que subiram o morro descem juntos.', 'paz fora:CAN-MUZAN-KIBUTSUJI'],
    pior: ['A cinza de {ilha} fecha de novo no meio da batalha. Tocam a retirada, e a noite segue o último barco por três dias.', 'shock:batalha:9 ferido:CAN-GYOMEI-HIMEJIMA ferido:CAN-SHINOBU-KOCHO'],
    ajudar: ['Mirar os canhões do navio nas chaminés', 'O que está lá dentro também mira', 'casco', 'A quinta chaminé cai em cima da sexta. Uma mão comprida demais arranca um pedaço da amurada e solta quando a luz encosta.'],
    atrapalhar: ['Dar ao homem da janela a hora do ataque', 'Ele não gosta de dever a ninguém', 'nome', '{1} agradece com modos perfeitos. Só depois o bando repara que ele não piscou nenhuma vez.', 'paga'],
    lucrar: ['Pescar no entulho o que as chaminés escondiam', 'Cinza quente e parede solta', 'Prata, louça e um calendário com todos os dias riscados.'],
    assistir: ['Contar as chaminés do convés', 'Noventa e nove. Noventa e oito. O bando grita os números sem combinar.']
  }],

  // Ilhas-Templo de Ki
  [7, 1, 'O sino que ninguém tocou', 'East Blue', ['CAN-MR-SATAN', 'CAN-VIDEL', 'CAN-YAMCHA', 'CAN-BULMA'], {
    boato: 'O torneio do sino vai lotar {ilha}. O campeão prometeu tocar o sino com um soco, sem encostar.',
    sinal: '{1} acena para a multidão e olha o sino como quem deve dinheiro a ele. {4} montou uma barraca de cápsulas ao lado. {2} repara que dois ajudantes carregam o cofre para o lado errado.',
    padrao: ['No soco do campeão de {ilha}, o sino toca. Foi o cofre, caindo do telhado em cima dele com dois ladrões. {2} e {3} descem logo atrás, e {1} agradece os aplausos.', 'paz'],
    melhor: ['{1} vê os ladrões de {ilha}, treme, e entra na frente do cofre assim mesmo. Leva um soco de verdade e fica em pé. O sino toca a noite toda.', 'paz'],
    pior: ['O sino de {ilha} não toca, e o cofre some com as cápsulas de {4} dentro. O torneio devolve o ingresso em prestação.', 'shock:ataque:3'],
    ajudar: ['Vigiar o cofre com a filha do campeão', 'Os ladrões também treinaram', 'ferida', 'O primeiro soco é do ladrão. O segundo é de {2}, e não tem terceiro.'],
    atrapalhar: ['Trocar a chave das lutas por dinheiro', 'Apostador perde o bom humor primeiro', 'nome', 'O padeiro cai na chave do gigante. O gigante pede desculpa antes.', 'paga'],
    lucrar: ['Vender espetinho na arquibancada', 'Torcida com fome não espera troco', 'O campeão compra doze e pede para dizer que foram vinte.'],
    assistir: ['Gritar o nome do campeão com a multidão', 'É ridículo e é ótimo. O bando sai rouco.']
  }],
  [7, 2, 'O pedágio de ferro', 'Grand Line', ['CAN-KURIRIN', 'CAN-TENSHINHAN'], {
    boato: 'Um forte que boia parou na entrada de {ilha} e cobra pedágio em máquina. Já levou até moedor de café.',
    sinal: 'O forte tem fita vermelha em cada canhão e um funil no convés, por onde some o que cobram. {1} conta as rodas dentadas do casco. {2} conta os homens que parecem não querer estar ali. São a maioria.',
    antes: ['O dinheiro do torneio pagou barco para os templos.', 'Uma das cápsulas roubadas no torneio move o forte.'],
    padrao: ['{2} fecha os canhões do forte de {ilha} pelo lado de fora, e {1} entra pelo funil. A tripulação larga o serviço no mesmo instante. O inventor foge numa boia.', 'paz'],
    melhor: ['A tripulação do forte de {ilha} encalha ele de propósito e devolve cada máquina. O moedor de café volta funcionando melhor.', 'paz'],
    pior: ['O forte de fitas vermelhas entra em {ilha} e vira prefeitura. Conserto agora paga pedágio.', 'shock:conquista:5 people:fac-mn:2'],
    ajudar: ['Passar com o navio debaixo dos canhões para distrair', 'Canhão distraído ainda atira', 'casco', 'Três tiros, dois na água. {1} grita obrigado de dentro do funil, com eco.'],
    atrapalhar: ['Vender peça ao forte', 'Peça boa vira canhão bom', 'nome', 'O inventor paga e elogia a rosca do parafuso por tempo demais.', 'paga'],
    lucrar: ['Pescar sucata em volta do forte', 'Sucata com dono', 'Um relógio, meia bicicleta e uma máquina que ninguém sabe para que serve e que apita.'],
    assistir: ['Fazer fila no pedágio e ver no que dá', 'A mulher da frente paga com um moinho. O funil engasga.']
  }],
  [7, 3, 'A torre sem sino', 'Ilhas do Céu', ['CAN-PICCOLO', 'NPC-014'], {
    boato: 'O sino da torre mais alta de {ilha} parou. Sem ele, ninguém sabe quando a nuvem afina.',
    sinal: 'As crianças da nuvem andam amarradas por corda, porque o chão some sem aviso. {1} está sentado no ar, de olho fechado, e fala onde pisar. {2} marca com giz. Uma frota de velas pretas espera o chão sumir de vez.',
    antes: ['As máquinas devolvidas pelo forte puxam a corda das crianças.', 'As velas pretas trazem canhão de fita vermelha.'],
    padrao: ['{1} serve de sino para {ilha} por sete dias e não dorme. A frota de velas pretas escolhe a hora errada e cai pela própria nuvem que esperava.', ''],
    melhor: ['{2} acha o sino de {ilha} no porão das velas pretas, embrulhado em lã. Quando ele toca, a nuvem inteira fica firme, e as crianças largam a corda.', 'paz'],
    pior: ['As velas pretas ficam com o mirante de {ilha} e vendem o aviso de onde pisar.', 'shock:conquista:6'],
    ajudar: ['Segurar corda de criança na nuvem fina', 'O chão também some debaixo do bando', 'ferida', 'O joelho encontra a borda de pedra. A menina puxa o capitão de volta, muito séria, como se fosse o contrário.'],
    atrapalhar: ['Mostrar às velas pretas a corrente que sobe', 'De nuvem se cai por muito tempo', 'nome', 'O dono da frota paga em pena rara. {1} abre um olho, só um.', 'paga'],
    lucrar: ['Subir água doce e cobrar por andar', 'Andar alto, sede alta', 'No terceiro andar o preço dobra. No quinto, uma velha desce para discutir.'],
    assistir: ['Ficar na beira e escutar o vento', 'O vento não toca hora nenhuma. É isso que assusta quem mora aqui.']
  }],
  [7, 4, 'Os que vieram cobrar um rei', 'Novo Mundo', ['CAN-VEGETA', 'CAN-GOKU', 'CAN-GOHAN'], {
    boato: 'Três guerreiros velhos desceram em {ilha} perguntando por um príncipe. Trouxeram uma coroa e um mapa de ilhas para tomar.',
    sinal: 'Uma coroa amassada está em cima da mesa da taverna, e três homens grandes demais esperam em volta. {1} entra, olha a coroa e pede água. {2} pergunta se eles aceitam lutar depois do almoço.',
    antes: ['As crianças da nuvem avisaram do céu que eles vinham.', 'As velas pretas mostraram o caminho aos três.'],
    padrao: ['{1} leva os três para bem longe da costa de {ilha} e devolve a coroa um por um. O mar demora dois dias para se acalmar. Os três ficam de guarda num farol, por ordem dele.', 'shock:batalha:4'],
    melhor: ['{3} faz os três velhos de {ilha} contarem como era a ilha deles. A história leva a noite inteira. De manhã, ninguém lembra do mapa.', 'paz'],
    pior: ['Um dos três perde a paciência antes de sair de {ilha}. A praia da frente agora é uma baía.', 'shock:batalha:8 ferido:CAN-GOHAN'],
    ajudar: ['Tirar os pescadores da costa antes da briga', 'A primeira onda não espera', 'casco', 'A onda levanta o navio acima dos telhados e o põe de volta quase no lugar.'],
    atrapalhar: ['Dizer aos três que o príncipe amoleceu', 'O príncipe tem bom ouvido', 'ferida', 'A mesa racha no meio. {1} não encosta no bando. Nem precisa.'],
    lucrar: ['Levar curioso para ver de perto', 'Perto é muito perto', 'Vinte passageiros vão. Dezenove desistem na primeira luz.'],
    assistir: ['Contar os clarões do convés', 'O som chega sempre depois. Na taverna, a coroa rola até a parede.']
  }],
  [7, 5, 'O farol que cansa', 'Novo Mundo', ['CAN-GOHAN', 'CAN-PICCOLO', 'CAN-KURIRIN'], {
    boato: 'O farol novo de {ilha} é tão bonito que a vila dorme de luz acesa. Faz dias que ninguém levanta cedo. Nem tarde.',
    sinal: 'O feixe do farol passa, e os joelhos do bando dobram um pouco. A vila inteira cochila sentada na soleira das portas. {3} está de óculos escuros e pede para ninguém olhar direto. {1} já subiu metade da escada, devagar demais para ele.',
    antes: ['Os três guerreiros velhos do outro farol mandaram avisar.', 'Os pescadores da baía nova vieram para cá, e agora dormem.'],
    padrao: ['{1} sobe o farol de {ilha} contra a luz e chega ao topo de gatinhas. Apaga a lâmpada com um grito que quebra todos os vidros da vila. O inventor da boia não está em casa.', 'shock:ataque:4 ferido:CAN-GOHAN'],
    melhor: ['{2} vira o espelho do farol de {ilha} para dentro, e a máquina devolve o que tomou. A vila acorda com vontade de dançar.', 'paz'],
    pior: ['O farol de {ilha} gira mais rápido e vai embora: era um navio. A vila acorda uma semana depois.', 'shock:ataque:7'],
    ajudar: ['Carregar a vila para o lado de trás do morro', 'O farol passa a cada minuto', 'dia', 'Um corpo por volta. Depois de quarenta, o bando também senta na soleira, e {3} os puxa pela gola.'],
    atrapalhar: ['Tirar uma peça do farol para vender', 'A peça ainda está puxando', 'ferida', 'A peça vem quente. A mão do capitão envelhece um minuto inteiro e volta.', 'paga'],
    lucrar: ['Vender café forte na praia', 'Quem dorme não paga', 'Quem prova o café paga três. Depois dorme em cima do balcão.'],
    assistir: ['Fechar as cortinas e contar o tempo do feixe', 'A luz passa por baixo da porta. O bando boceja sem sono.']
  }],
  [7, 6, 'O dia em que o mar prendeu o ar', 'Novo Mundo', ['CAN-GOKU', 'CAN-VEGETA', 'CAN-MR-SATAN', 'CAN-PICCOLO'], {
    boato: 'Os templos pedem que todo mundo esteja na praia de {ilha} ao meio-dia, de mão dada com quem estiver do lado.',
    sinal: 'O mar recuou até onde a vista alcança e ficou lá, parado, como quem enche o peito. {1} ensina a multidão a respirar junto. {2} acha aquilo uma bobagem e está na primeira fila. {3}, de megafone, convence os que iam fugir.',
    antes: ['A vila que dormiu no farol chegou primeiro, descansada.', 'O farol roubado está lá no fundo, puxando.'],
    padrao: ['Ao meio-dia, dez portos respiram junto com {ilha}, e a onda desce devagar, da altura de um joelho. {1} e {2} seguravam o meio dela, um de cada lado, reclamando um do outro.', 'paz'],
    melhor: ['A onda de {ilha} se deita na areia como cachorro. {3} chora no megafone. Durante uma semana, estranhos se cumprimentam na rua.', 'paz'],
    pior: ['Meia praia larga a mão do vizinho e corre. A onda entra em {ilha} pela falha, e {4} segura sozinho o que dá.', 'shock:ataque:9 ferido:CAN-PICCOLO'],
    ajudar: ['Dar a mão e respirar com todo mundo', 'Dá um cansaço que não é do corpo', 'dia', 'A mão da esquerda é de um marinheiro da Marinha. Ninguém solta.'],
    atrapalhar: ['Espalhar que é golpe dos templos', 'O mar não lê panfleto', 'nome', 'Uma ponta da praia esvazia. {2} olha a falha na fila, depois para o bando, e não diz nada.', 'paga'],
    lucrar: ['Vender lugar no morro mais alto', 'Do morro se vê quem ficou embaixo', 'O morro lota. Ninguém lá em cima conversa.'],
    assistir: ['Subir no mastro e olhar o fundo do mar', 'Navios velhos, uma cidade, uma estrada. Depois a água volta e guarda tudo.']
  }],

  // Fortalezas do Ferro Negro
  [8, 1, 'O cozinheiro do forte de gelo', 'North Blue', ['CAN-CASCA', 'CAN-JUDEAU', 'CAN-PIPPIN', 'CAN-RICKERT'], {
    boato: 'Mercenários de bandeira branca cercam o forte de {ilha}. Lá dentro acabou a carne; aqui fora está acabando a paciência.',
    sinal: 'O forte tem gelo até na bandeira. {1} estuda a muralha há dias. {2} aponta outra coisa: um homem de avental que toda noite joga um balde vazio pela janela da cozinha. {3} escuta a parede. Lá dentro, crianças tossem.',
    padrao: ['O cozinheiro do forte de {ilha} abre a porta da cozinha em troca de sopa para as crianças. A bandeira branca sobe sem escalada. O senhor do forte é achado na adega.', 'paz'],
    melhor: ['{4} constrói um guincho que sobe panela em vez de escada, e o forte de {ilha} se rende pelo cheiro. Os dois lados jantam no pátio.', 'paz'],
    pior: ['A Rede do Lacre fura o cerco de {ilha} com pólvora e sem comida. O cerco vira inverno.', 'shock:guerra:6 people:fac-mn:2'],
    ajudar: ['Levar comida até a janela da cozinha', 'Os dois lados atiram em vulto', 'comida', 'O balde desce, sobe cheio e desce com um bilhete: obrigado, mais sal. {2} ri até cair na neve.'],
    atrapalhar: ['Vender pólvora ao forte', 'O estilhaço não sabe quem vendeu', 'nome', 'Pagam com prata da igreja. De noite, um tiro acerta a tenda dos feridos.', 'paga'],
    lucrar: ['Vender lenha dos dois lados do muro', 'Lenha marcada conta a história', 'Os dois lados se aquecem com a mesma árvore. {1} repara no corte igual.'],
    assistir: ['Acender uma fogueira a meio caminho', 'Primeiro vem um soldado. Depois vem outro, do outro lado. Ninguém pergunta.']
  }],
  [8, 2, 'A cadeira que ficou vazia', 'North Blue', ['CAN-GUTS', 'CAN-GRIFFITH', 'CAN-CASCA', 'CAN-GODOT'], {
    boato: 'O melhor espadachim da bandeira branca pediu as contas em {ilha}. O chefe dele não respondeu nada, e isso assustou a tropa.',
    sinal: 'O banquete continua, mas ninguém olha para a cadeira vazia. {1} está na porta com a trouxa nas costas. {2} não se levantou. {3} olha de um para o outro, e a sopa esfria.',
    antes: ['A tropa ainda conta a história da sopa do forte.', 'A tropa ainda tem frio daquele cerco.'],
    padrao: ['{1} sai de {ilha} com a neve nos joelhos e não olha para trás. {2} assina no mesmo dia um contrato que não leu, e a bandeira branca passa a dever a gente perigosa.', 'heat:fac-mar:1'],
    melhor: ['{3} levanta, leva a trouxa de {1} até o barco e volta para o seu lugar. Em {ilha}, a bandeira branca aprende a marchar com uma cadeira vazia.', 'paz'],
    pior: ['A Marinha de {ilha} aproveita o silêncio e cerca o banquete. Metade da tropa dorme na cadeia.', 'shock:batalha:5 heat:fac-mar:1 fora:CAN-GRIFFITH'],
    ajudar: ['Dar carona a quem quiser ir embora em paz', 'Os cobradores contam cabeças', 'casco', 'Onze soldados e um cachorro. {4} aparece no trapiche com uma espada embrulhada e manda entregar ao rapaz grande, quando ele merecer.'],
    atrapalhar: ['Contar a um oficial onde é o banquete', '{3} não esquece rosto', 'nome', 'O oficial paga por prato na mesa. Eram sessenta pratos.', 'paga'],
    lucrar: ['Comprar as armas de quem vai largar a vida', 'Arma barata tem história', 'Trinta espadas e trinta motivos. O bando não consegue não ouvir.'],
    assistir: ['Ficar na taverna de {4}', 'O velho martela sem parar. O ferro fica cada vez maior, e ele não diz para quem é.']
  }],
  [8, 3, 'Três noites sem lume', 'Grand Line', ['CAN-GUTS', 'CAN-SERPICO'], {
    boato: 'Em {ilha}, acender vela virou crime. Alguma coisa no mar vem atrás da luz.',
    sinal: 'O porto inteiro está no escuro, e uma mãe tapa a boca do filho que tem medo dele. Na praia, {1} acende uma fogueira do tamanho de uma casa, bem longe de todos, e senta para esperar. {2} corta o vento para a fumaça não entrar na vila.',
    antes: ['Os que saíram do banquete em paz moram aqui agora.', 'Os que fugiram do banquete trouxeram a coisa atrás.'],
    padrao: ['Por três noites, o que vinha para {ilha} vai para a fogueira de {1}. Na quarta manhã, a maré leva embora o que sobrou. Ninguém pergunta o que era. Ele também não diz.', 'ferido:CAN-GUTS'],
    melhor: ['A vila de {ilha} acende tochas no morro, na terceira noite, para a coisa não saber qual luz seguir. {1} dorme sentado, pela primeira vez em semanas.', 'paz'],
    pior: ['Alguém acende uma vela para um doente em {ilha}. De manhã, o estaleiro não existe.', 'shock:ataque:7 ferido:CAN-GUTS'],
    ajudar: ['Levar lenha à fogueira da praia', 'A praia é onde a coisa vem', 'ferida', 'Alguma coisa molhada passa entre o bando e o fogo. A espada enorme desce, e o chão sacode. {1} manda buscar mais lenha.'],
    atrapalhar: ['Acender o farol e saquear o cais escuro', 'A coisa também vê o navio do bando', 'casco', 'O cais fica claro por um minuto. Foi tempo demais, e o mar se mexeu.'],
    lucrar: ['Vender cortina grossa e silêncio', 'Medo caro vira conversa', 'Toda janela da vila ganha pano preto. Um menino pergunta quanto custa o dia.'],
    assistir: ['Dormir vestido e sem lamparina', 'Lá fora tem uma luz só, e ela não se apaga.']
  }],
  [8, 4, 'Pão e fogueira', 'Grand Line', ['CAN-SERPICO', 'CAN-GUTS'], {
    boato: 'Um juiz em {ilha} procura monstro na fila do pão. Toda noite acha um.',
    sinal: 'A fila do pão dá a volta na torre, e um juiz de luva branca escolhe rostos nela. Hoje escolheu a padeira. {1} pergunta, com muita educação, quem é que vai fazer o pão amanhã. A fila escuta.',
    antes: ['Gente do porto sem lume veio contar como se espera uma noite passar.', 'Quem perdeu o estaleiro está na fila do pão.'],
    padrao: ['Ninguém em {ilha} acende a fogueira do juiz: a fila inteira devolve a lenha. O que o medo já tinha acordado debaixo da torre, {2} desce para resolver. De manhã a torre está vazia, e tem pão.', 'paz'],
    melhor: ['A padeira de {ilha} dá ao juiz o primeiro pão. Ele come, tira a luva e não volta à torre. Ninguém entende direito.', 'paz'],
    pior: ['Queimam a padeira de {ilha}. A torre cai na mesma noite, em cima de quem acendeu e de quem olhou.', 'shock:levante:8'],
    ajudar: ['Ficar em volta da padeira com a fila', 'O juiz tem guarda e tochas', 'ferida', 'Uma lança atravessa a manga do capitão. Atrás dele, a fila dá um passo para a frente.'],
    atrapalhar: ['Apontar um estranho para agradar o juiz', 'Amanhã o estranho é o bando', 'nome', 'O juiz agradece com um pão branco. Ninguém a bordo come.', 'paga'],
    lucrar: ['Cobrar passagem de quem quer fugir', 'Quem foge deixa a casa e leva o rancor', 'Pagam com aliança. O capitão guarda numa lata e não abre a lata.'],
    assistir: ['Olhar a fumaça do convés', 'Hoje não teve fumaça. O bando demora a perceber que estava esperando por ela.']
  }],
  [8, 5, 'Quem bate no portão', 'Portal do Inferno', ['CAN-NOSFERATU-ZODD', 'NPC-012', 'CAN-GUTS'], {
    at: 'GL-013',
    boato: 'Alguma coisa bateu três vezes no portão de {ilha}, com educação. Quer saber quem é o mais forte lá dentro.',
    sinal: '{1} está sentado diante do portão, do tamanho dele. Bateu e agora espera. Em cima da muralha, {2} põe a guarnição inteira para dormir em turnos, porque a pior parte é a espera. No terceiro dia, {3} chega e larga a espada no chão com um estrondo.',
    antes: ['A padeira da torre mandou pão para a muralha.', 'Faltou gente: a torre caiu em cima de muitos.'],
    padrao: ['{1} e {3} brigam um dia inteiro na porta de {ilha}. O portão cai, e a guarnição segura o anel de dentro. No fim, a fera agradece e vai embora, mancando e satisfeita.', 'shock:batalha:7 ferido:CAN-GUTS'],
    melhor: ['{2} abre o portão de {ilha} e pergunta a {1} o que ele quer beber. A fera ri. A muralha treme com a risada, e é só isso que treme.', 'paz'],
    pior: ['Enquanto brigam na porta de {ilha}, coisas menores entram por baixo. Levam semanas para achar todas.', 'shock:batalha:9 ferido:NPC-012'],
    ajudar: ['Levar sal e ferro ao anel de dentro', 'O chão pula a cada golpe', 'ferida', 'Uma pedra do tamanho de um barril acha o ombro de alguém do bando. {2} faz o curativo sem tirar o olho da porta.'],
    atrapalhar: ['Cortar o guincho e levar os suprimentos', 'Tem gente pendurada nele', 'nome', 'O guincho para no meio. Do fundo, uma voz pergunta se está tudo bem aí em cima.'],
    lucrar: ['Vender sono: vigia substituto por hora', 'Substituto também morre', 'O bando cobra por turno. No segundo, {1} olha para cima e boceja, e ninguém mais quer turno.'],
    assistir: ['Sentar na muralha com a guarnição', 'Esperar cansa mais que lutar. Dividem uma maçã em onze.']
  }],
  [8, 6, 'A planície em fila', 'Inferno', ['CAN-CAVALEIRO-DA-CAVEIRA', 'CAN-GRIFFITH', 'CAN-GUTS', 'CAN-NOSFERATU-ZODD'], {
    boato: 'Monstros fazem fila numa planície de {ilha}. Alguém de branco pergunta o nome de cada um e anota.',
    sinal: 'A planície é cinza e a fila é reta, e isso é o que assusta. {2}, de branco sem uma mancha, recebe cada monstro como recebia soldado. {3} está do outro lado, e a mão dele treme no cabo da espada. {1} aparece entre os dois sem que ninguém o veja chegar.',
    antes: ['A fera do portão está na fila e cumprimenta com a cabeça.', 'As coisas que entraram pelo portão abriram caminho até aqui.'],
    padrao: ['{1} corta o chão entre a fila e o mar de {ilha}. {2} fecha o livro, metade cheio, e sorri. O exército dele existe agora. Só não sai por ali.', 'shock:batalha:6 heat:fac-gov:1'],
    melhor: ['{4} sai da fila de {ilha} por conta própria, e outros vão atrás. {2} fica olhando a planície vazia com o livro aberto na mão.', 'paz'],
    pior: ['A fila de {ilha} termina, e o exército branco sobe para o mar com bandeira nova. Em vários portos, foi recebido com flores.', 'shock:guerra:9 fora:CAN-CAVALEIRO-DA-CAVEIRA heat:fac-gov:2'],
    ajudar: ['Segurar o cais para quem quer voltar', 'A fila olha para trás de vez em quando', 'ferida', 'Exploradores perdidos correm para o navio. O último pergunta que dia é hoje e não gosta da resposta.'],
    atrapalhar: ['Entrar na fila e dar o nome do bando', 'O livro não tem borracha', 'nome', '{2} escreve com letra linda. O capitão sente o nome ficar mais leve, como coisa emprestada.', 'paga'],
    lucrar: ['Mapear a planície enquanto ninguém olha', 'O mapa fica igual ao caderno de {2}', 'Passo por passo, a planície cabe no papel. Falta o canto onde {1} estava parado.'],
    assistir: ['Ficar no navio de luz apagada', 'A fila anda um passo. O bando inteiro prende a respiração junto com ela.']
  }],

  // Oficinas da Troca
  [9, 1, 'Salário de papel', 'South Blue', ['CAN-WINRY-ROCKBELL', 'CAN-EDWARD-ELRIC', 'CAN-ALPHONSE-ELRIC'], {
    boato: 'Os mineiros de {ilha} recebem em vale. O vale só compra na loja do capataz, e a loja só vende vela.',
    sinal: 'A balança da mina pesa um saco cheio e marca meio. {2} sobe nela, e o ponteiro diz que ele não pesa nada; ele fica vermelho por outro motivo. {1} fecha a oficina: nenhuma prótese do capataz ganha mais uma gota de óleo.',
    padrao: ['O capataz de {ilha} fica com o braço de latão travado no meio de um discurso. {3} abre a balança na frente de todos e mostra o ímã. Os mineiros ficam com a mina e com um estoque enorme de vela.', 'paz'],
    melhor: ['Os mineiros de {ilha} recebem em moeda os vales de um ano inteiro. A loja do capataz vira oficina, e {1} pendura a placa.', 'paz'],
    pior: ['O capataz foge de {ilha} com o livro-caixa e vende as dívidas a um cartel. Os mineiros agora devem a quem nunca viram.', 'shock:levante:5 people:fac-mn:2'],
    ajudar: ['Dividir a despensa com as famílias paradas', 'Greve come três vezes por dia', 'comida', 'As crianças fazem vela em troca de biscoito. O navio nunca esteve tão iluminado.'],
    atrapalhar: ['Escoltar o capataz até o cofre', 'O capataz anda devagar, e a rua é comprida', 'nome', 'Ninguém joga pedra. Uma por uma, as portas se fecham.', 'paga'],
    lucrar: ['Comprar minério barato de quem precisa comer', 'Mineiro sabe o peso das coisas', 'O preço é ótimo. Ninguém ajuda a carregar.'],
    assistir: ['Trocar uma moeda por um vale, de lembrança', 'O vale vale uma vela. A vela acaba em uma hora.']
  }],
  [9, 2, 'As fotos do homem falante', 'Grand Line', ['CAN-MAES-HUGHES', 'CAN-RIZA-HAWKEYE', 'CAN-ROY-MUSTANG'], {
    boato: 'Um oficial em {ilha} mostra a foto da filha a todo mundo que encontra. Já mostrou a cinquenta pessoas, e nunca é a mesma foto.',
    sinal: '{1} mostra ao bando a foto de uma menina de triciclo, e outra, e outra. Atrás de cada uma, a lápis, tem um pedaço de rua. Dois homens de casaco comprido estão na mesma página do jornal há uma hora.',
    antes: ['Uma das fotos é da mina livre do sul, com todos rindo.', 'No verso de uma foto está o nome de quem comprou as dívidas da mina.'],
    padrao: ['As fotos da menina saem de {ilha} em bolsos de desconhecidos, e metade chega a {2}. {1} leva um tiro no beco e some do hospital antes da segunda visita.', 'fora:CAN-MAES-HUGHES heat:fac-gov-cp:1'],
    melhor: ['Todas as fotos chegam. {2} as põe em ordem no chão de uma sala em {ilha}, e aparecem cinco túneis. {1} chega para o jantar, com mais fotos.', 'paz heat:fac-gov-cp:1'],
    pior: ['Os homens do jornal compram as fotos de {ilha} uma a uma. {3} recebe pelo correio só a do triciclo, sem nada atrás.', 'people:fac-gov-cp:3 fora:CAN-MAES-HUGHES'],
    ajudar: ['Levar uma foto no bolso até a moça do rifle', 'Quem lê jornal devagar corre depressa', 'nome', '{2} olha a foto, vira, e pela primeira vez no dia respira. Depois manda o bando sair pelos fundos.'],
    atrapalhar: ['Vender aos homens do jornal o caminho do falante', '{3} não grita quando tem raiva', 'nome', 'Pagam e dobram o jornal. O beco fica a duas ruas dali.', 'paga'],
    lucrar: ['Copiar os pedaços de rua para contrabando', 'Os túneis têm outro dono', 'Dá um mapa de esgoto muito bom. No meio dele tem um lugar onde nenhuma linha entra.'],
    assistir: ['Sentar e ver as fotos até o fim', 'O bando sabe agora o nome do ursinho. É difícil não gostar do homem.']
  }],
  [9, 3, 'O bar das portas soldadas', 'Grand Line', ['CAN-GREED', 'CAN-KING-BRADLEY', 'CAN-IZUMI-CURTIS'], {
    boato: 'Um bar de {ilha} soldou as portas por dentro. O dono diz que é festa particular.',
    sinal: 'Dentro do bar tem um homem com rabo de lagarto, uma moça que ouve através da parede e {1}, que chama todos de propriedade dele e serve primeiro quem tem mais medo. Do lado de fora, um senhor de tapa-olho pede para falar com a gerência.',
    antes: ['As fotos do homem falante mostraram por onde eles vinham.', 'Ninguém avisou o bar: as fotos não chegaram.'],
    padrao: ['{2} entra sozinho no bar de {ilha} e sai sozinho. {1} segurou a escada até o último barco sumir no canal. Ninguém achou o corpo, e a conta do bar ficou aberta.', 'fora:CAN-GREED shock:ataque:3'],
    melhor: ['{3} abre uma parede do bar de {ilha} com as mãos e tira todo mundo por ela, puxando pela orelha. {1} foge por último e leva a placa.', 'paz'],
    pior: ['O bar de {ilha} é entregue lacrado ao Estado. À noite, os vizinhos ouvem alguém contar piada debaixo do chão.', 'shock:ataque:5 fora:CAN-GREED heat:fac-gov:1'],
    ajudar: ['Encostar os botes na porta do canal', 'O senhor do tapa-olho é rápido demais para a idade', 'ferida', 'A espada passa onde estava a cabeça do contramestre. {1} entra na frente, rindo, e manda o bando remar.'],
    atrapalhar: ['Prender os botes a pedido do senhor educado', 'A moça ouve através da parede', 'nome', '{2} paga em moeda nova e deseja boa noite. Lá dentro, alguém diz o nome do bando em voz alta.', 'paga'],
    lucrar: ['Ficar com a adega depois da confusão', 'O dono chama aquilo de dele', 'Oito caixas do melhor rum. Em cada garrafa, a unha gravou um G.'],
    assistir: ['Beber no bar da frente', 'O balconista limpa o mesmo copo a noite toda.']
  }],
  [9, 4, 'Batidas debaixo do cais', 'Grand Line', ['CAN-SCAR', 'CAN-ALEX-LOUIS-ARMSTRONG', 'CAN-ALPHONSE-ELRIC'], {
    boato: 'Em {ilha} batem por baixo do cais, sempre à mesma hora. Quem encosta o ouvido jura que é gente.',
    sinal: 'Três batidas, pausa, três batidas. {1} já abriu um buraco no cais com a mão, e soldados apontam rifles para ele. {3} se ajoelha, encosta o elmo na pedra e pede silêncio. {2} tira a camisa, por solidariedade.',
    antes: ['Gente do bar das portas soldadas reconheceu a batida: é o sinal deles.', 'Uma das vozes lá embaixo conta piada.'],
    padrao: ['{1} e {2} abrem o cais de {ilha} de lados opostos e se encontram no meio. Saem dali quarenta operários que o Estado dava como mortos. A trégua dura até todos estarem em cobertores.', 'heat:fac-gov:1'],
    melhor: ['Os quarenta de {ilha} contam em praça pública quem os pôs para cavar. {1} ouve até o fim e, pela primeira vez, vai embora andando.', 'paz heat:fac-gov:1'],
    pior: ['Os soldados de {ilha} atiram primeiro. O túnel cede com o cais em cima, e as batidas param.', 'shock:levante:7 heat:fac-gov:2 ferido:CAN-SCAR'],
    ajudar: ['Escorar o buraco com madeira do navio', 'A pedra anda um dedo por batida', 'casco', 'A viga geme e fica. Uma mão suja sai do escuro e segura a do capitão com força demais.'],
    atrapalhar: ['Chamar mais soldados', 'Quem está embaixo ouve tudo', 'nome', 'As batidas mudam de ritmo. Depois ficam mais rápidas. O oficial paga olhando para o outro lado.', 'paga'],
    lucrar: ['Vender cobertor aos parentes no cais', 'Quarenta famílias, uma conta', 'Uma mulher compra dois. O segundo ela segura dobrado, sem saber se vai usar.'],
    assistir: ['Encostar o ouvido no chão também', 'Três batidas, pausa. O bando responde com o pé.']
  }],
  [9, 5, 'A maré dos cinco túneis', 'Novo Mundo', ['CAN-ROY-MUSTANG', 'CAN-RIZA-HAWKEYE', 'CAN-KING-BRADLEY', 'CAN-VAN-HOHENHEIM'], {
    boato: 'A maior maré do ano chega em {ilha} amanhã, e mandaram os oficiais honestos para longe.',
    sinal: 'A sirene do porto toca e uma voz cansada toma o caracol de transmissão: {1} manda todo mundo subir para os telhados. Debaixo das ruas, cinco portões esperam a maré para abrir de uma vez. {4} mede a água com um graveto e faz conta em voz baixa.',
    antes: ['Os quarenta do cais sabem onde fica cada portão.', 'Ninguém vivo conhece todos os portões.'],
    padrao: ['Quatro dos cinco portões de {ilha} ficam fechados. No quinto, {3} não deixa ninguém passar até a água chegar aos ombros. {2} tem um tiro só e usa bem. A cúpula cai antes da maré.', 'shock:batalha:6 heat:fac-gov:1'],
    melhor: ['A maré de {ilha} sobe, encontra cinco portões trancados e desce de novo. Nos telhados, a cidade aplaude o mar por não ter feito nada.', 'paz'],
    pior: ['Os cinco portões de {ilha} abrem. A cidade baixa vira lagoa, e o caracol do porto lê a lei marcial a noite toda.', 'shock:guerra:9 heat:fac-gov:2 ferido:CAN-ROY-MUSTANG'],
    ajudar: ['Segurar a roda de um dos portões', 'Água na cintura e gente armada do outro lado', 'ferida', 'A roda quer girar sozinha. {4} encosta a mão no ferro, pede licença, e ela pesa a metade.'],
    atrapalhar: ['Afundar os botes dos rebeldes', '{2} enxerga bem de longe', 'nome', 'Os botes descem com os remos em pé. Um tiro leva o chapéu do capitão. Só o chapéu.', 'paga'],
    lucrar: ['Levar mercador rico para fora da baía', 'Rico salvo não lembra do barqueiro', 'Um deles quer embarcar um piano. O bando cobra pelo piano como passageiro.'],
    assistir: ['Ouvir a transmissão até ela cair', '{1} lê nomes de rua um por um. Quando a voz falha, uma mulher continua a lista.']
  }],
  [9, 6, 'A pedra que cresce', 'Inferno', ['CAN-VAN-HOHENHEIM', 'CAN-EDWARD-ELRIC', 'CAN-SCAR'], {
    boato: 'Tem pedra nascendo no mar em volta de {ilha}. Um pescador dormiu encostado numa e acordou com a mão pesada.',
    sinal: 'A pedra cresce com um estalo, um dedo por minuto, e já fechou metade da enseada. {1} conversa com ela como se tivesse conhecido alguém lá dentro. {2} discute com ele sobre quem vai pagar a conta. Nenhum dos dois parece disposto a deixar o outro.',
    antes: ['A cidade dos telhados mandou os cinco portões para servir de barragem.', 'A água da cidade baixa desceu até aqui, e a pedra bebeu.'],
    padrao: ['{1} paga à pedra de {ilha} com o que tinha guardado de vida, e ela para. {2} e {3} desmontam o resto a martelo, sem truque nenhum. Leva o dia inteiro.', 'fora:CAN-VAN-HOHENHEIM'],
    melhor: ['Cada um que está em {ilha} dá um pouco: um dia de febre, um fio branco no cabelo. A pedra aceita. {1} volta para casa velho, e contente com isso.', 'paz'],
    pior: ['A pedra de {ilha} chega ao fundo do canal, e navio nenhum passa por ali sem raspar.', 'shock:ataque:9 ferido:CAN-EDWARD-ELRIC'],
    ajudar: ['Fincar os marcos em volta da pedra', 'Ela cresce na direção de quem se mexe', 'ferida', 'A bota do capitão fica na pedra. O pé sai, sem a unha. {3} arranca a bota depois e devolve sem sorrir.'],
    atrapalhar: ['Quebrar um pedaço da pedra e levar', 'Ela continua crescendo na mala', 'casco', 'De noite, a mala não fecha. De manhã, o porão tem um canto a menos.', 'paga'],
    lucrar: ['Marcar no mapa os veios que apareceram', 'O veio de hoje é outro amanhã', 'O mapa tem ouro em três lugares. O bando volta para conferir, e agora são dois.'],
    assistir: ['Medir o crescimento com um remo', 'Um remo, dois remos. Param de medir quando o remo gruda.']
  }],

  // Atóis dos Despertos
  [10, 1, 'A lista no muro', 'East Blue', ['CAN-JUBILEU'], {
    boato: 'Pregaram em {ilha} uma lista de sinais para reconhecer desperto. Tem gente apontando até quem espirra colorido.',
    sinal: 'O cartaz pede que se aponte vizinho diferente. Alguém rabiscou embaixo: o padeiro ronca, prendam o padeiro. {1} vende óculos coloridos na esquina, e três famílias esperam atrás da banca com mala pequena.',
    padrao: ['{1} solta fogos na ponta errada do cais de {ilha}, e três famílias embarcam na ponta certa. A lista continua no muro, com mais rabisco que lista.', 'people:fac-x:1'],
    melhor: ['A vila inteira de {ilha} assina a lista. O fiscal conta quatrocentos despertos numa ilha de quatrocentos e pede transferência.', 'paz people:fac-x:2'],
    pior: ['Os caçadores de {ilha} chegam antes dos fogos. Uma das malas pequenas fica no cais.', 'shock:ataque:3 heat:fac-gov:1'],
    ajudar: ['Esconder uma família no porão até a boia', 'A patrulha bate no casco para ouvir', 'nome', 'Um menino segura a respiração, e o porão inteiro fica frio. A patrulha estranha o frio e vai embora.'],
    atrapalhar: ['Dizer aos caçadores o que tem atrás da banca', 'São três famílias, com criança', 'nome', 'Pagam por cabeça e pedem para o bando contar. {1} para de vender e olha.', 'paga'],
    lucrar: ['Vender óculos coloridos a todo mundo', 'O preço sobe quando a patrulha passa', 'No fim da tarde, a ilha toda enxerga cor-de-rosa. Não dá para apontar ninguém.'],
    assistir: ['Ler a lista inteira', 'O contramestre tem quatro dos sinais. Ri, e depois para de rir.']
  }],
  [10, 2, 'Redes de ferro', 'Grand Line', ['CAN-KITTY-PRYDE', 'CAN-CICLOPE-SCOTT-SUMMERS', 'CAN-TEMPESTADE-ORORO', 'NPC-013'], {
    boato: 'Três navios altos sem bandeira pescam perto de {ilha}. Não devolvem barco pequeno.',
    sinal: 'Os três navios arrastam uma rede de corrente, e dentro dela tem barcos. {3} fecha o tempo em volta. {1} respira fundo e entra pelo casco, sem usar porta. {4} conta quantos cobertores tem.',
    antes: ['A vila que assinou a lista mandou barco para ajudar.', 'Um dos barcos na rede tem uma mala pequena no convés.'],
    padrao: ['{1} atravessa as três proas em {ilha} e solta quem estava preso, um por mão. {2} corta as correntes de longe. Um navio foge, e os outros dois ficam sem fundo.', 'people:fac-x:1 heat:fac-gov-cp:1'],
    melhor: ['As tripulações dos navios de rede desistem em {ilha}: não sabiam o que estavam pescando. {4} serve sopa a todos na mesma mesa.', 'paz people:fac-x:3'],
    pior: ['A rede fecha a entrada de {ilha}, e nenhum barco passa. O refúgio aperta o cinto e conta remédio.', 'shock:guerra:6 people:fac-x:-2'],
    ajudar: ['Encostar o navio e puxar gente da rede', 'Corrente solta corta mastro', 'casco', 'A corrente raspa a amurada de ponta a ponta. Sobem dezoito, e uma moça que atravessa o convés e volta, sem graça.'],
    atrapalhar: ['Guiar um dos navios altos pelo recife', 'O refúgio inteiro vê a bandeira do bando', 'nome', 'O piloto do navio alto agradece. {2} está longe demais para falar e perto o bastante para lembrar.', 'paga'],
    lucrar: ['Recolher ferro dos cascos abertos', 'O ferro tem número gravado', 'Bom ferro, frio. Em cada chapa, um número e a palavra devolver.'],
    assistir: ['Sair do canal e esperar o tempo abrir', 'O temporal cabe num círculo perfeito. Fora dele, faz sol.']
  }],
  [10, 3, 'Dois rostos no refeitório', 'Grand Line', ['CAN-LOGAN-WOLVERINE', 'CAN-MISTICA', 'CAN-VAMPIRA-ROGUE', 'CAN-DENTES-DE-SABRE'], {
    at: 'GL-403',
    boato: 'No refúgio de {ilha}, a cozinheira foi vista na praia e na cozinha à mesma hora. As duas reclamaram do sal.',
    sinal: 'No refeitório, os alunos discutem se devem parar de se esconder. A cozinheira concorda alto demais. {1} fareja a sopa, depois a cozinheira, e puxa uma cadeira para a porta. {3} tira a luva, por precaução.',
    antes: ['Os que saíram da rede de ferro contam a história nas mesas.', 'Com o canal fechado, a sopa anda rala, e os ânimos também.'],
    padrao: ['A cozinheira de {ilha} era {2}, e ela fala bem. Cinco alunos vão embora com ela, por vontade própria. Na praia, {1} segura {4} até o barco sair, porque foi isso que os cinco pediram.', 'people:fac-x:-1'],
    melhor: ['{3} convida {2} a dizer tudo de novo com a própria cara, no refeitório de {ilha}. A conversa vai até de manhã. Ninguém embarca, e ela volta para comer no domingo.', 'paz people:fac-x:2'],
    pior: ['A briga da praia sobe até os dormitórios de {ilha}. O refúgio passa o mês dormindo em barraca.', 'shock:ataque:6 people:fac-x:-3 ferido:CAN-LOGAN-WOLVERINE'],
    ajudar: ['Levar os menores para o barco até acalmar', 'Tem um caçador grande na praia', 'ferida', 'As garras acertam o remo e um pouco do capitão. {1} chega, manda o bando embora e agradece com um palavrão.'],
    atrapalhar: ['Abrir o portão da praia por moedas', 'Quem entra não fecha', 'nome', '{4} paga e pergunta qual é o quarto dos pequenos. O dinheiro pesa de um jeito errado.', 'paga'],
    lucrar: ['Vender lona e tábua no dia seguinte', 'O refúgio paga com o dinheiro do remédio', 'Vende tudo. Uma menina de luva pede desconto em nome do dormitório três.'],
    assistir: ['Aceitar um prato de sopa e ouvir', 'Os dois lados têm razão em pedaços diferentes. A sopa está sem sal.']
  }],
  [10, 4, 'A muralha de naufrágios', 'Novo Mundo', ['CAN-MAGNETO', 'CAN-CHARLES-XAVIER', 'CAN-TEMPESTADE-ORORO'], {
    boato: 'Navio afundado está subindo em volta de {ilha} e ficando de pé, um do lado do outro. As bússolas só apontam para lá.',
    sinal: 'Cem cascos mortos formam um muro, com os nomes virados para fora. {1} está em pé no mais alto. Num bote de madeira, sem um prego, {2} rema mal e sozinho na direção dele, e chama pelo primeiro nome.',
    antes: ['Quem ficou no refúgio veio com ele até a boia.', 'Os que dormem em barraca acham que o muro é boa ideia.'],
    padrao: ['A Marinha vira os canhões para {ilha}, e os canhões viram de volta. {2} e {1} jogam xadrez a noite toda dentro de um casco. De manhã o muro tem uma porta, e a porta tem regras.', 'heat:fac-mar:1 people:fac-x:1'],
    melhor: ['A porta do muro de {ilha} abre para qualquer barco que traga remédio, de qualquer gente. {1} chama de teste. {2} chama de começo.', 'paz people:fac-x:3'],
    pior: ['Alguém atira primeiro em {ilha}. O muro anda um dia para fora, e o que estava no caminho entrou para o muro.', 'shock:guerra:9 heat:fac-mar:2'],
    ajudar: ['Escoltar o bote de madeira sem levar ferro', 'O navio do bando tem muito prego', 'casco', 'Os pregos começam a cantar. Um a um, saem da madeira e apontam para o muro, até {2} levantar a mão e eles pararem.'],
    atrapalhar: ['Atirar no muro para ver o que acontece', 'Acontece', 'casco', 'A bala para no ar, pensa um pouco e volta. {1} nem virou a cabeça.'],
    lucrar: ['Vender corda, madeira e cavilha', 'Os dois lados compram do mesmo barco', 'Prego não vale nada por aqui. O bando vende até o banco do cozinheiro.'],
    assistir: ['Ler os nomes no muro', 'Um deles é de um navio que o pai de alguém a bordo esperou voltar.']
  }],
  [10, 5, 'Cinco portos, um sonho só', 'Novo Mundo', ['CAN-JEAN-GREY', 'CAN-CHARLES-XAVIER', 'CAN-CICLOPE-SCOTT-SUMMERS'], {
    boato: 'Todo mundo em {ilha} sonhou com o mesmo naufrágio na mesma noite. Um barco de crianças, e ninguém ouvindo.',
    sinal: 'Na rua, as pessoas terminam a frase umas das outras e se assustam. Os vidros das lanternas têm todos a mesma rachadura. {3} pergunta de porta em porta por uma moça ruiva. {2}, sentado na praça, pede uma coisa difícil: que a cidade pense baixo.',
    antes: ['A porta do muro deixou passar quem conhecia a moça.', 'O barco das crianças ia para o muro quando ele andou.'],
    padrao: ['{1} ouvia o mundo todo de uma vez, numa pedra fora de {ilha}. {3} senta ao lado dela e pensa numa coisa só, a noite inteira. De manhã ela consegue dormir, e pede para sumir um tempo.', 'fora:CAN-JEAN-GREY'],
    melhor: ['A cidade de {ilha} combina pensar numa canção de ninar. {1} acorda, chora, ri. E diz onde está o barco das crianças: inteiro, à deriva, a um dia dali.', 'paz people:fac-x:3'],
    pior: ['{ilha} sonha acordada por três dias. Quem dormiu na mesma hora que ela ainda acorda com o gosto do sal.', 'shock:ataque:8 fora:CAN-JEAN-GREY heat:fac-gov-cp:1'],
    ajudar: ['Cuidar de quem desmaiou na rua', 'O sonho pega em quem cansa', 'dia', 'O capitão fecha os olhos um segundo e está na água, no escuro, chamando. Uma velha o belisca de volta.'],
    atrapalhar: ['Levar os homens de terno até a pedra', 'Ela sabe disso antes de o barco sair', 'ferida', 'Os homens de terno param no meio do caminho e esquecem por que vieram. O bando também. Só sobra a dor de cabeça.', 'paga'],
    lucrar: ['Alugar quarto longe da costa', 'Sonho não paga aluguel, mas entra', 'Lota. À noite, o corredor inteiro fala dormindo, em coro.'],
    assistir: ['Escrever o sonho antes que se apague', 'O bando compara os papéis. As frases são as mesmas, até nas vírgulas.']
  }],
  [10, 6, 'Duas bandeiras num mastro', 'Novo Mundo', ['CAN-CHARLES-XAVIER', 'CAN-MAGNETO', 'CAN-TEMPESTADE-ORORO'], {
    boato: 'Duas bandeiras que não se falavam subiram no mesmo mastro em {ilha}. O mastro é de madeira, por precaução.',
    sinal: 'Na mesa tem dois velhos amigos, um tabuleiro com o jogo pela metade e uma folha em branco. {1} quer começar pelas escolas. {2} quer começar pelas armas. {3} vai e volta com o chá e ameaça chover em cima dos dois.',
    antes: ['As crianças do barco à deriva brincam debaixo da mesa.', 'O sonho dos cinco portos deixou uma cadeira que ninguém quer ocupar.'],
    padrao: ['A folha de {ilha} sai com duas linhas: um atol guarda, o outro ensina. Assinam sem apertar a mão, e deixam o tabuleiro armado para a próxima vez.', 'paz people:fac-x:3'],
    melhor: ['Portos comuns pedem para assinar a folha de {ilha}. Na ilhazinha onde pregaram a primeira lista, o muro foi pintado de branco.', 'paz people:fac-x:5 pact:fac-x|fac-mar'],
    pior: ['Uma bomba vira a mesa de {ilha}. {2} segura cada estilhaço no ar, olha em volta e fecha a mão. A folha queima em branco.', 'shock:guerra:8 heat:fac-x:2 ferido:CAN-CHARLES-XAVIER'],
    ajudar: ['Revistar o cais enquanto conversam', 'Alguém trouxe uma caixa que faz tique', 'ferida', 'A caixa vai para a água um segundo antes. O ouvido do capitão apita até de noite, e {3} manda uma brisa fresca, em agradecimento.'],
    atrapalhar: ['Mostrar a um as cartas do outro', 'Um deles lê pensamento', 'nome', 'Um lê a carta. O outro lê o bando. O silêncio na sala fica sólido.', 'paga'],
    lucrar: ['Fechar o frete entre os dois atóis', 'O contrato proíbe prego', 'Assinado em duas vias. {2} testa a caneta: é de pena.'],
    assistir: ['Olhar o tabuleiro', 'As brancas ganham em quatro. Nenhum dos dois avisou o outro.']
  }],

  // Portos de Detetives
  [11, 1, 'Guaritas vazias', 'West Blue', ['CAN-JIM-GORDON', 'CAN-BRUCE-WAYNE-BATMAN', 'CAN-OSWALD-COBBLEPOT-PINGUIM', 'NPC-002'], {
    at: 'WB-351',
    boato: 'Em {ilha}, cada guarda honesto ganhou uma guarita nova, bem longe do que precisa ser guardado.',
    sinal: 'Chove em cima de uma guarita que vigia um muro. Dentro dela, {1} toma café frio e anota o que chega ao porto sem taxa. No telhado do armazém, uma sombra não se mexe com o vento.',
    padrao: ['O livro de propinas de {ilha} aparece aberto no balcão do jornal, molhado de chuva. Três comissários são presos, e {1} volta para o centro com o mesmo café. {3} manda flores aos três.', 'heat:fac-mn:1'],
    melhor: ['{4} confere o livro de {ilha} e acha o dinheiro de volta, moeda por moeda. Os guardas das guaritas fazem fila para tirar a capa molhada.', 'paz people:fac-mn:-3'],
    pior: ['O arquivo de {ilha} pega fogo num dia de chuva. {1} ganha uma guarita ainda mais longe.', 'shock:levante:4 people:fac-mn:3'],
    ajudar: ['Levar uma testemunha de guarita em guarita', 'Os comissários pagam bem por encontro na escada', 'ferida', 'Quatro homens na escada. Dois caem com o bando. Os outros dois caem para cima, e ninguém a bordo sabe explicar.'],
    atrapalhar: ['Avisar os comissários da batida', 'A sombra do telhado escuta', 'nome', 'Pagam na hora, com o dinheiro da multa de alguém. De noite, falta uma telha em cima da cabine do capitão.', 'paga'],
    lucrar: ['Passar carga enquanto trocam a guarda', 'O próximo guarda pode ser honesto', 'Doze caixas em dez minutos. A décima terceira encontra {1}, que levanta a sobrancelha e a lanterna.'],
    assistir: ['Tomar café na guarita', 'O café é horrível. O homem é bom, e isso anda raro por aqui.']
  }],
  [11, 2, 'Chama verde', 'West Blue', ['CAN-CORINGA', 'CAN-HARLEY-QUINN', 'CAN-SELINA-KYLE-MULHER-GATO', 'CAN-JIM-GORDON'], {
    boato: 'Os lampiões de {ilha} estão queimando verde. Quem passa debaixo acha graça de tudo e não consegue parar.',
    sinal: 'A rua ri. Um açougueiro ri chorando, abraçado ao poste. No telhado da fábrica de gás, {1} rege a rua com uma colher de pau. {2} segura uma alavanca e já não está rindo tanto.',
    antes: ['Os guardas que saíram das guaritas fecham rua por rua.', 'Com as guaritas longe, ninguém viu quem mexeu no gás.'],
    padrao: ['{2} solta a alavanca do gás de {ilha} antes da hora, e ninguém sabe por quê. A cidade fica no escuro, tossindo. {1} sai pela porta da frente, de braço dado com um manequim.', 'shock:ataque:2'],
    melhor: ['{3} rouba a válvula principal de {ilha} e a devolve a {4}, com laço. {1} acende o último fósforo, e nada acontece. Ninguém ri.', 'paz fora:CAN-CORINGA'],
    pior: ['O gasômetro de {ilha} sobe como lua. A risada para na mesma hora, e isso é pior.', 'shock:ataque:6'],
    ajudar: ['Fechar registro com um pano no rosto', 'O pano não segura tudo', 'ferida', 'O contramestre ri por duas horas e chora por uma. {4} fecha o último registro com o cabo da lanterna.'],
    atrapalhar: ['Esvaziar vitrine no escuro', '{3} considera aquele telhado dela', 'nome', 'O saco enche fácil. Uma garra de metal abre um corte limpo no fundo dele, e tudo fica na calçada.'],
    lucrar: ['Vender lampião de óleo', 'O preço do óleo não tem graça', 'Em meia hora acaba. Um cliente paga rindo, e o bando não sabe se é efeito do gás.'],
    assistir: ['Ficar contra o vento', 'De longe, parece festa. O bando sabe que não é porque ninguém para.']
  }],
  [11, 3, 'Prazo de mercenário', 'Grand Line', ['CAN-EXTERMINADOR-SLADE-WILSON', 'CAN-DICK-GRAYSON', 'CAN-ARQUEIRO-VERDE-OLIVER-QUEEN'], {
    boato: 'Um juiz honesto está de passagem em {ilha}, e um homem de um olho só foi pago para isso acabar até domingo.',
    sinal: 'O juiz almoça na janela, porque diz que já se escondeu demais. {3} sentou à mesa ao lado com um arco debaixo da toalha. {2} está pendurado no lustre. Do outro lado da rua, um relógio marca a hora, e alguém limpa uma mira.',
    antes: ['O livro das guaritas está na pasta do juiz.', 'O que restou do gasômetro também está na pasta do juiz.'],
    padrao: ['{2} e {3} mudam o juiz de cadeira a cada prato até domingo em {ilha}. À meia-noite, {1} confere o relógio, desmonta a mira e cumprimenta os dois. Prazo é prazo.', 'heat:fac-mn:1'],
    melhor: ['{1} descobre em {ilha} que o cheque do contrato não tem fundo. Almoça com o juiz e entrega o nome de quem assinou.', 'paz people:fac-mn:-2'],
    pior: ['O relógio de {ilha} toca domingo uma hora antes. A pasta do juiz some com ele.', 'shock:ataque:4 people:fac-mn:3 ferido:CAN-DICK-GRAYSON'],
    ajudar: ['Servir de sósia para o juiz', 'O homem da mira não costuma errar', 'ferida', 'A bala passa pela peruca e leva um pouco de orelha. {3} assobia, admirado, e devolve uma flecha à janela.'],
    atrapalhar: ['Vender o cardápio do juiz', 'Quem compra cardápio também compra testemunha', 'nome', 'Pagam bem por um lugar à mesa. O bando perde a fome.', 'paga'],
    lucrar: ['Oferecer escolta a comerciante assustado', 'Assustado de quê, eles não sabem', 'Quinze clientes. O bando passeia com todos em volta do quarteirão.'],
    assistir: ['Almoçar no mesmo restaurante', 'A comida é boa. O lustre range.']
  }],
  [11, 4, 'Promissórias geladas', 'West Blue', ['CAN-JOHN-CONSTANTINE', 'CAN-ALFRED-PENNYWORTH', 'ANT-06'], {
    boato: 'Quem assinou fiado na taverna nova de {ilha} acorda com os dedos gelados. O dono não aparece de dia.',
    sinal: 'As sombras do beco estão compridas para o lado errado. {1} acende um cigarro no anterior e lê uma promissória com a testa franzida. {2} trouxe sopa, atadura e uma opinião muito educada sobre o que está vendo.',
    antes: ['O homem do olho só deixou com o juiz o nome do dono da taverna.', 'Sem juiz na cidade, ninguém leu as letras miúdas.'],
    padrao: ['{1} assina a própria promissória no lugar de todos em {ilha} e usa o nome do dono da taverna. A sombra cobra de quem assinou. {1} sai rindo e, na esquina, para de rir.', 'shock:ataque:2'],
    melhor: ['{2} acha um erro de ortografia no contrato de {ilha}, e contrato errado não cobra. A taverna amanhece vazia e com cheiro de limpeza.', 'paz'],
    pior: ['O quarteirão da taverna de {ilha} não amanhece. O resto da rua, sim.', 'shock:ataque:5 fora:ANT-06'],
    ajudar: ['Segurar a roda de sal até o fim', 'Alguém vai chamar o capitão pela voz da mãe', 'ferida', 'A voz é perfeita. O sal queima a mão fechada, e {2} fala do tempo, sem parar, até o dia clarear.'],
    atrapalhar: ['Pegar o livro de fiado para o bando', 'O livro anota quem pega', 'nome', 'Na última página já tem uma linha nova, com a letra do capitão.'],
    lucrar: ['Vender vela e sal fora do beco', 'Sal de cozinha não é bento', '{1} compra um saco, prova, e recomenda para batata.'],
    assistir: ['Esperar no píer, onde bate luz', '{3} está no píer também. Não diz quem é. Também prefere a luz.']
  }],
  [11, 5, 'A baía trancada', 'West Blue', ['CAN-SELINA-KYLE-MULHER-GATO', 'CAN-BRUCE-WAYNE-BATMAN', 'CAN-OSWALD-COBBLEPOT-PINGUIM', 'CAN-JIM-GORDON'], {
    boato: 'O mar tremeu, as pontes de {ilha} caíram, e a Marinha passou uma corrente na entrada da baía. Quem ficou, ficou.',
    sinal: 'Do outro lado da corrente, gente acena com lençol. {3} já é dono de toda a água limpa e sorri de guarda-chuva. {1} rouba dele e distribui, sem parecer boazinha. Todo dia, {4} varre a frente da delegacia que não tem mais porta.',
    antes: ['A rua que não deve mais a ninguém divide o que tem.', 'O quarteirão que não amanheceu fica bem no meio da baía.'],
    padrao: ['{1} e {4} levam comida de telhado em telhado por três semanas em {ilha}. Numa manhã, a corrente da Marinha está partida, e ninguém viu a sombra que partiu. O mundo se lembra da baía.', 'heat:fac-mar:1'],
    melhor: ['Barcos de pesca furam a corrente de {ilha} todos de uma vez, e a patrulha não sabe em qual atirar. Não atira. {3} dá a água de graça, porque já não vale nada.', 'paz'],
    pior: ['{3} vira prefeito de {ilha} por falta de outro. A água ganha rótulo com o rosto dele.', 'shock:conquista:6 people:fac-mn:4'],
    ajudar: ['Furar a corrente com pão e remédio', 'Tiro de aviso também fura', 'comida', 'A corrente raspa a quilha, e o aviso raspa a vela. No cais, a fila é silenciosa e faz questão de pagar com alguma coisa.'],
    atrapalhar: ['Vender arma a quem manda numa esquina', 'Esquina muda de dono', 'nome', 'Na semana seguinte, a arma está na esquina da frente. {2} deixa um aviso no mastro: uma lâmina, sem bilhete.', 'paga'],
    lucrar: ['Cobrar frete para levar carta para fora', 'Tem carta que é despedida', 'O saco de cartas é pesado. O capitão lê um endereço e resolve não cobrar daquela.'],
    assistir: ['Acenar de volta', 'Um lençol responde. O bando fica até escurecer.']
  }],
  [11, 6, 'O mesmo contrato três vezes', 'Portal do Inferno', ['CAN-JOHN-CONSTANTINE', 'CAN-ARQUEIRO-VERDE-OLIVER-QUEEN', 'CAN-EXTERMINADOR-SLADE-WILSON'], {
    boato: 'Três barqueiros sem rosto subiram até {ilha} para cobrar uma dívida antiga. A dívida é uma cidade inteira.',
    sinal: 'Três barcos de pedra preta esperam na água, e cada barqueiro tem uma via do mesmo papel. {1} ajeita a gravata torta e diz ao bando que está tudo sob controle, com a cara de quem precisa de um cigarro. {3} vigia a escada, contratado por alguém.',
    antes: ['A baía mandou uma lista com o nome de todo mundo que não deve nada.', 'O prefeito de guarda-chuva vendeu aos barqueiros uma cópia da lista de moradores.'],
    padrao: ['{1} vende a mesma cidade a cada barqueiro, em {ilha}, com exclusividade. Os três descobrem ao mesmo tempo. A briga deles vira o canal do avesso e rasga as três vias.', 'shock:ataque:5'],
    melhor: ['{2} acerta o livro-mestre dos barqueiros de {ilha} com uma flecha só, e as folhas voam. No mundo todo, gente acorda sem frio nos dedos.', 'paz'],
    pior: ['Os barqueiros de {ilha} leem a letra miúda antes de assinar. {1} paga um pedaço da conta na hora e sai de lá sem sombra.', 'shock:ataque:8 ferido:CAN-JOHN-CONSTANTINE'],
    ajudar: ['Segurar a escada enquanto ele fala', '{3} cumpre contrato até o fim', 'ferida', 'Cada degrau custa um golpe. No último, {3} olha a hora, vê que o turno acabou e ajuda o capitão a levantar.'],
    atrapalhar: ['Contar o truque a um dos barqueiros', 'Barqueiro agradecido cobra menos, mas cobra', 'nome', 'O capuz se inclina. Dentro dele tem água correndo. {1} sorri para o bando como quem já esperava.', 'paga'],
    lucrar: ['Pegar dívida de rico que caiu na água', 'O rico não vai querer lembrar', 'Três papéis encharcados. O nome num deles é de alguém que o bando já viu sorrir no jornal.'],
    assistir: ['Ficar longe e não assinar nada', 'Uma mão de pedra oferece uma pena ao cozinheiro. O bando inteiro diz não ao mesmo tempo.']
  }]
]);

/** Eventos de porto e festas: [cultura, alcance, título, regiões, figuras ou anfitrião, textos]. */
const CULTURE_EVENT_ROWS = freezeDeep([
  // Corsários
  [0, 'local', 'O sino da festa do cais', ['East Blue'], [], {
    sinal: 'As mesas da festa estão postas, o peixe já chia na brasa, e ninguém começa. A cozinheira aponta a trave vazia onde ficava o sino. Um dono de barcos olha para o banco de areia tempo demais.',
    a: ['Mergulhar no banco de areia atrás do sino', 'Os sobrinhos dele guardam o lugar', 'ferida', 'O sino sobe cheio de areia e toca rouco. A festa começa assim mesmo, com o capitão de olho roxo na ponta da mesa.', 2, 'paz'],
    b: ['Ajudar o dono dos barcos a provar que o sino é dele', 'A praça inteira está com fome', 'nome', 'O livro da capela dá razão a ele. O peixe esfria, e a cozinheira apaga a brasa sem uma palavra.', -1],
    c: ['Pagar um barril de sidra e sentar os dois na mesma mesa', 'Os dois vão tentar beber a parte do outro', 'moedas', 'No segundo copo, dividem o sino por estação do ano. No terceiro, não lembram qual estação é de quem.', 1]
  }],
  [0, 'local', 'O menino no coral que canta', ['Ilha dos Homens-Peixe'], [], {
    sinal: 'O coral canta num tom só, e está agudo. Uma mãe grita diante da bolha de saída. Um cargueiro parado entope a passagem dos mergulhadores, e o dono dele confere uma lista de carga.',
    a: ['Entrar no túnel de coral com uma lanterna', 'A corrente virou há pouco', 'ferida', 'O menino está sentado numa curva, cantando com o coral para não ter medo. Na volta, a corrente cobra uns arranhões.', 2, 'paz'],
    b: ['Rebocar o cargueiro para fora da passagem', 'A manobra é apertada', 'casco', 'O casco raspa, a passagem abre, e os mergulhadores entram como peixe. O dono do cargueiro reclama da tinta.', 1],
    c: ['Vender lanterna e corda aos parentes', 'Eles vão lembrar o preço', '', 'Pagam sem contar o troco. O coral canta mais alto.', -1, 'paga']
  }],
  [0, 'local', 'A espada do inventário', ['Grand Line'], ['CAN-SMOKER'], {
    sinal: 'Uma moça desenha na mesa da taverna a planta do depósito da Marinha, com o dedo molhado de cerveja. Quer de volta a espada do avô. Lá fora, a fumaça de {1} desce a rua pela segunda vez hoje.',
    a: ['Levar os papéis da família à Marinha, pela porta', 'Vão querer revistar o navio também', 'dia', 'Reviram o navio até a caixa de botões. {1} lê os papéis, resmunga e estende a espada pelo cabo.', 2],
    b: ['Entrar no depósito com ela, de noite', 'Fumaça não faz barulho', 'nome', 'A espada sai pela janela. O nome do bando fica lá dentro, escrito por alguém de charuto.', 1, 'heat:fac-mar:1'],
    c: ['Vender a planta ao espadachim que ela contratou', 'Ele pode cobrar duas vezes', '', 'Ele paga e entra sozinho. De manhã, ninguém na taverna fala com o bando.', -2, 'paga']
  }],
  [0, 'regional', 'Febre no cais dos revestidores', ['Ilha dos Homens-Peixe'], [], {
    sinal: 'Quem reveste casco está de cama com a febre das algas. A fila de navios some na água escura. Dois capitães batem na porta da oficina com o cabo da espada, cada vez mais forte.',
    a: ['Buscar a raiz do remédio no recife quente', 'Tem quem queira revender a cura', 'dia', 'A raiz arde na mão e cheira a gengibre. No dia seguinte, a primeira bolha sai torta e perfeita.', 2, 'paz'],
    b: ['Segurar a porta da oficina', 'Os dois capitães têm pressa e gente', 'ferida', 'A porta aguenta. O capitão também, com menos elegância.', 1],
    c: ['Comprar resina por fora e furar a fila', 'Resina ruim descola no fundo', 'moedas', 'A bolha fica pronta e faz um ruído que ninguém a bordo gosta de ouvir.', -1]
  }],
  [0, 'regional', 'O ferro do memorial', ['Novo Mundo'], ['CAN-MARCO', 'CAN-EUSTASS-KID'], {
    sinal: '{2} quer o ferro de um monumento aos mortos. {1} explica, pela terceira vez, que aquele ferro segura o barranco do hospital. Na colina, os enfermeiros já empurram as macas.',
    a: ['Descer as macas antes que alguém perca a paciência', 'Sucata voa quando ele se irrita', 'casco', 'Uma âncora passa por cima da última maca. {1} agradece com um aceno e uma chama azul no corte do contramestre.', 2, 'paz'],
    b: ['Oferecer a {2} o lastro de ferro do navio', 'Ele vai testar o bando antes de aceitar', 'ferida', 'O teste é um soco. O lastro sai do porão sozinho, em fila, e o monumento fica.', 1],
    c: ['Vender remédio dos dois lados do bloqueio', 'Médico conversa com médico', '', 'Vende tudo. No porto seguinte, a botica já sabe o preço que o bando cobrou.', -2, 'paga']
  }],
  [0, 'raro', 'A promessa do barril', ['East Blue'], ['CAN-SHANKS'], {
    sinal: 'Fogueiras na praia, e um riso que faz a areia rir junto. {1} abriu um barril com o dono da taberna e ninguém ali tem pressa. Atrás do morro, botes da Marinha remam sem lanterna.',
    a: ['Subir o morro e dizer ao tenente que não há saque', 'Ele está com medo e com canhões', 'dia', 'O tenente faz perguntas até o amanhecer. Quando desce para ver, encontra a praia varrida e o barril vazio.', 2],
    b: ['Avisar a festa sobre os botes', 'Estragar um brinde também é falta', '', 'A roda silencia um segundo. {1} olha para o morro, só olha, e os botes dão meia-volta.', 1],
    c: ['Vender gelo e peixe para a festa', 'A patrulha anota quem atraca', 'nome', 'Pagam o dobro e não aceitam troco. Alguém do morro escreve o nome do navio.', 0, 'paga']
  }],

  // Clãs de Selos
  [1, 'local', 'Tinta no cais de salga', ['North Blue'], ['CAN-IRUKA-UMINO'], {
    sinal: 'Peixe boia de lado perto de uma balsa, e a água tem cor de carvão. {1} cola papel no casco com a ajuda de crianças de pincel. Dois carregadores assistem de longe, e um deles esconde a faca.',
    a: ['Segurar a balsa e procurar o rasgo', 'Quem rasgou ainda está no cais', 'ferida', 'O rasgo é reto, de lâmina. {1} fecha o último selo na hora em que os carregadores resolvem correr.', 2, 'paz'],
    b: ['Cobrar dos carregadores para não ter visto nada', 'A menina do pincel viu o bando', 'nome', 'Pagam rápido. A menina pinta um círculo no chão, em volta de onde o capitão estava.', -2, 'paga'],
    c: ['Levar uma caixa solta do fundo falso', 'Papel selado não gosta de sacudida', 'casco', 'A caixa faz um estalo no porão, e uma tábua muda de lugar. A tinta não sai mais.', -1, 'paga']
  }],
  [1, 'local', 'O pedágio do gelo', ['North Blue'], ['CAN-HAKU'], {
    sinal: 'Correntes fecham o canal, e um bando de cais cobra em dobro para baixá-las. Os barqueiros discutem, os barris congelam. No alto da neblina, {1} espera sentado, com as mãos nas mangas.',
    a: ['Abrir o canal com os barqueiros', 'O chão é de gelo, e as facas, não', 'casco', 'A corrente parte e chicoteia a proa. Quando o bando olha para cima, não tem mais ninguém na neblina.', 2, 'paz'],
    b: ['Pagar e passar calado', 'Quem paga uma vez vira cliente', 'moedas', 'A corrente desce. Os barqueiros viram o rosto quando o navio cruza.', -1],
    c: ['Levar as cargas pelo canal raso', 'O gelo de baixo não aparece', 'dia', 'Um menino vai na proa batendo a vara no fundo. Três viagens, nenhuma quilha partida.', 1]
  }],
  [1, 'local', 'Sal na água do deserto', ['Grand Line'], ['CAN-GAARA'], {
    sinal: 'A água dos barris tem gosto de ferrugem. No portão, vendem filtro pelo preço de um bote. {1} não diz nada. A areia em volta dele anda de um lado para o outro, como gente nervosa.',
    a: ['Seguir o sal rio acima com os guardas', 'Mercador rico anda acompanhado', 'ferida', 'Os sacos vazios estão atrás da loja de filtros. {1} chega sem passos, e a loja fecha sozinha.', 2, 'paz'],
    b: ['Dar os barris cheios do navio à fila', 'O próximo trecho de mar é longo', 'comida', 'Uma velha bebe, devolve a caneca e manda o capitão beber também.', 1],
    c: ['Comprar filtro e revender mais caro', 'A sede tem boa memória', '', 'Dá lucro até o pôr do sol. Depois, a areia fecha a porta da frente, e o bando sai pelos fundos.', -2, 'paga']
  }],
  [1, 'regional', 'Barris de cera preta', ['North Blue'], ['CAN-ZABUZA-MOMOCHI', 'NPC-003'], {
    sinal: 'Barris lacrados com cera preta batem no casco, um depois do outro, vindos de um naufrágio. {2} oferece recompensa no cais. Mais longe, na névoa, {1} arrasta a ponta da espada no trapiche.',
    a: ['Entregar os barris à Ordem', 'A névoa também está contando barris', 'ferida', 'A lâmina passa onde estava o ombro. {2} estende um papel no ar, e a névoa bate nele como em vidro.', 2],
    b: ['Vender ao homem da espada', 'Ele não negocia, avisa', 'nome', '{1} deixa um saco de moedas em cima do corrimão. O corrimão está cortado.', -2, 'paga'],
    c: ['Queimar tudo no recife', 'Os dois lados vão ver a fumaça', 'dia', 'A tinta queima verde e desenha letras na fumaça. Ninguém a bordo sabe ler, e talvez seja melhor.', 0]
  }],
  [1, 'regional', 'Névoa fora de estação', ['Grand Line'], ['CAN-KAKASHI-HATAKE', 'CAN-SHIKAMARU-NARA'], {
    sinal: 'O porto amanheceu no meio de uma névoa que ninguém pediu. {2} está deitado num banco, olhando as nuvens que não dá para ver. {1} lê um livrinho ao lado de um homem algemado e pergunta se o navio é rápido.',
    a: ['Tirar a testemunha pelo mar', 'Vem alguém calar o homem', 'casco', 'Um raio corre pela água e apaga antes da quilha. {1} não virou a página, mas a mão dele solta fumaça.', 2, 'paz'],
    b: ['Contar a rota a quem paga por ela', '{2} parece dormir', 'nome', 'O comprador vai à rota e não acha ninguém. {2} abre um olho e diz que o bando deu trabalho.', -2, 'paga'],
    c: ['Aproveitar a névoa para sair sem revista', 'A Marinha também está no escuro', '', 'O navio passa a um palmo de uma patrulha. Ninguém respira até a boia.', 0]
  }],
  [1, 'raro', 'O romance ruim', ['East Blue'], ['CAN-JIRAIYA'], {
    sinal: '{1} ri sozinho de um romance péssimo numa banca de livros úmidos. Do outro lado, dois homens de capa pedem ao livreiro que queime o estoque. Pedem de novo, mais perto.',
    a: ['Ficar na frente do livreiro', 'As capas escondem mais do que papel', 'ferida', 'Uma bomba de fumaça depois, o livreiro está inteiro. {1} diz que ia ajudar no próximo capítulo.', 2],
    b: ['Comprar o livro antes dos dois', 'Todo mundo quer justo esse', 'moedas', 'Nas margens tem mapas. {1} pede emprestado, devolve sem as margens e paga uma bebida.', 1],
    c: ['Ajudar a acender o fogo', 'O autor pode estar por perto', 'nome', 'O fogo não pega. Tem um sapo sentado em cima da lenha, com cara de crítico.', -2, 'paga']
  }],

  // Conventos de Barreiras
  [2, 'local', 'As tiras do beco', ['West Blue'], ['CAN-NOBARA-KUGISAKI', 'CAN-PANDA'], {
    sinal: 'Tiras de papel boiam na poça de um beco, arrancadas. {1} prega novas a martelo e discute com um taverneiro. {2} segura a escada. Um estivador olha, vê que é um panda e resolve não perguntar.',
    a: ['Vigiar o beco até a última tira', 'O que mora ali não gosta de visita', 'ferida', 'Algo frio passa pelo tornozelo do capitão. O martelo de {1} acerta o chão, e o frio para.', 2, 'paz'],
    b: ['Arrancar as tiras a pedido do taverneiro', 'As tiras seguravam alguma coisa', 'nome', 'O beco fica limpo. À noite, a taverna fecha cedo e não abre no outro dia.', -2, 'paga'],
    c: ['Esvaziar o depósito antes que fechem o beco', 'São muitos barris', 'dia', 'O último barril sai junto com o sol. {2} carregou três de uma vez e pediu segredo.', 1]
  }],
  [2, 'local', 'Hora extra no estaleiro', ['Grand Line'], ['CAN-KENTO-NANAMI'], {
    sinal: 'As vigas do estaleiro rangem sem vento. {1} afrouxa a gravata, olha o relógio e diz que pretende terminar antes das seis. O dono da obra esconde um caderno embaixo do paletó.',
    a: ['Tirar os operários do galpão', 'O galpão conta quem sai', 'dia', 'Sai o último carpinteiro, e a porta se tranca por dentro. Às seis em ponto, {1} abre e pede um café.', 2, 'paz'],
    b: ['Pedir conserto de graça para esquecer o caderno', 'O homem da gravata sabe ler', 'nome', 'O casco sai remendado às pressas. {1} pega o caderno do paletó do dono e olha para o bando com pena.', -2],
    c: ['Copiar os nomes do caderno para as famílias', 'O dono tem vigias', 'ferida', 'São onze nomes. O vigia acerta o braço do capitão, não a folha.', 1]
  }],
  [2, 'local', 'O embrulho que gela', ['Grand Line'], ['CAN-MAKI-ZENIN'], {
    sinal: 'No ferro-velho, os pregos da mesa tremem na direção de um embrulho de lona. O cachorro não entra ali. {1} pergunta ao sucateiro quanto custa aquilo, já com a mão no cabo da arma.',
    a: ['Fechar a saída enquanto ela pega o embrulho', 'Sucateiro também tem lança', 'ferida', 'Dura o tempo de uma pilha de ferro cair. {1} sai com o embrulho no ombro e devolve o chapéu do capitão.', 2],
    b: ['Comprar o embrulho antes dela', 'Ele gela quem carrega', 'moedas', 'Meia hora depois, com os dedos roxos, o bando entrega o embrulho na mão de {1}. Ela devolve metade do dinheiro.', 1],
    c: ['Avisar o sucateiro que ela está vindo', 'Ela escuta bem', 'nome', 'O sucateiro paga e foge pelos fundos. {1} já estava nos fundos.', -2, 'paga']
  }],
  [2, 'regional', 'O porto debaixo do véu', ['West Blue'], ['ANT-05'], {
    sinal: 'Depois do sino, ninguém entra nem sai. O Convento estendeu um véu escuro sobre a baía, preso em postes. Os mercadores gritam pela carga. Alguém andou serrando os postes, sempre do lado de fora.',
    a: ['Fazer a ronda dos postes até amanhecer', 'Quem serra volta para terminar', 'dia', 'No quinto poste, um vulto larga a serra e foge. O serrote tem o cabo quente e uma cruz riscada.', 2, 'paz'],
    b: ['Escoltar um mercante pela brecha', 'A brecha também deixa entrar', 'casco', 'O mercante passa. Alguma coisa passa no sentido contrário e arranha o casco do bando de leve, como quem bate na porta.', -2, 'paga'],
    c: ['Juntar mercadores e monges na mesma mesa', 'Ninguém gosta do meio-termo', '', 'Combinam sair em comboio, de dia, com um monge em cada proa. Um deles enjoa.', 1]
  }],
  [2, 'regional', 'Navios sem ninguém', ['Grand Line'], ['CAN-YUJI-ITADORI', 'CAN-MEGUMI-FUSHIGURO', 'CAN-MAHITO'], {
    sinal: 'Dois mercantes chegaram ao porto sozinhos, de mesa posta e sopa fria. {1} entra chamando pelos nomes da lista. {2} manda que ele pare de tocar em tudo. No fundo do porão, alguém remendou a parede com pele.',
    a: ['Procurar sobreviventes com os dois', 'O porão ainda está ouvindo', 'ferida', 'Um menino sai de dentro de um barril e se agarra à perna de {1}. O porão tenta fechar a porta. Tarde.', 2],
    b: ['Levar a carga enquanto olham para o porão', 'Tem coisa viva nas caixas', 'casco', 'A terceira caixa respira. Vai para o mar com as outras duas, por precaução.', -2, 'paga'],
    c: ['Guiar o comboio do porto por outra rota', 'O desvio é longo', 'comida', 'São mais dias e menos biscoito. Nenhuma cadeira vazia na chegada.', 1]
  }],
  [2, 'raro', 'O anel no gelo', ['North Blue'], ['CAN-YUTA-OKKOTSU'], {
    sinal: '{1} pede café, agradece muito, e todos os copos da prateleira tremem quando encosta a espada no balcão. Veio buscar um anel num casco preso no gelo. Na mesma baía, um barco de pesca não consegue sair.',
    a: ['Puxar o barco de pesca enquanto ele vai ao casco', 'O gelo não escolhe quem segura', 'casco', 'O cabo canta, o barco solta. Ao longe o casco velho parte ao meio, sem barulho. {1} volta com a mão fechada.', 2, 'paz'],
    b: ['Chegar ao anel primeiro', 'O anel tem dona', 'ferida', 'A três passos do anel, os joelhos param de obedecer. {1} ajuda o bando a voltar e pede desculpa por ela.', -2],
    c: ['Segurar os curiosos na praia', 'Vão perguntar o que tem lá', 'dia', 'O bando inventa um urso. Pela metade da tarde, três pessoas já viram o urso.', 1]
  }],

  // Reinos de Grimórios
  [3, 'local', 'Desacato à torre', ['West Blue'], ['CAN-MAGNA-SWING', 'CAN-FINRAL-ROULACASE'], {
    sinal: 'Uma bola de fogo passa raspando num poste. {1} quer de volta as pedras que um comerciante tirou de uma aldeia. {2} abre um portal, vê uma moça do outro lado e esquece de passar. Um fidalgo chama a guarda.',
    a: ['Atrasar a guarda até o baú sair', 'Capa limpa bate igual', 'ferida', 'O baú sai pelo portal, {2} também, e {1} volta só para agradecer aos gritos.', 2],
    b: ['Dizer ao fidalgo onde o portal abre', 'Eles são de voltar', 'nome', 'O fidalgo põe as pedras no próprio bolso e agradece com dois dedos.', -2, 'paga'],
    c: ['Deixar o bote pronto nos fundos', 'Rajada de aviso não tem dono', 'casco', 'O portal abre a um metro do bote e a dois da água. {1} chama aquilo de aterrissagem.', 1]
  }],
  [3, 'local', 'As ovelhas do trigo', ['South Blue'], ['CAN-CHARMY-PAPPITSON'], {
    sinal: 'Um brigue dourado quer metade do trigo em troca de um recibo bonito. Na prancha dele, vinte ovelhas de algodão, sentadas. {1} come um pão do tamanho dela e não pisca.',
    a: ['Fechar a prancha junto com os moleiros', 'Os fiscais são de duelo', 'casco', 'Um feitiço erra os moleiros e queima a amurada. Uma ovelha come o recibo. O brigue vai embora vazio.', 2, 'paz'],
    b: ['Carregar as sacas dos fiscais', 'Se cair um grão, ela vai saber', 'nome', 'Cai um grão. O barulho do pão parando de ser mastigado se ouve no cais inteiro.', -2, 'paga'],
    c: ['Trocar sal e carne do navio pelo trigo do brigue', 'O fidalgo cobra a ofensa', 'comida', 'O trigo volta para o silo. {1} divide o pão ao meio, o que os moleiros nunca tinham visto.', 1]
  }],
  [3, 'local', 'O livro que não virou cinza', ['Grand Line'], ['NPC-007'], {
    sinal: 'Veio numa rede de pesca: um grimório sem dono que devia ter virado pó. Estala quando alguém fala em dívida. {1} quer guardá-lo num cofre. Um colecionador, na ponte de cima, já mandou contar as moedas.',
    a: ['Escoltar o livro pela ponte', 'A ponte balança, e a escolta dele também', 'ferida', 'Alguém corta a corda do lado esquerdo. O livro não cai. O capitão quase.', 2],
    b: ['Contar ao colecionador por onde ela vai', 'O livro ouve tudo', 'nome', 'As moedas chegam frias. À noite, uma página aparece dobrada debaixo do travesseiro do capitão, em branco.', -2, 'paga'],
    c: ['Ler as cartas presas na capa e achar a família', 'Leva um dia inteiro', 'dia', 'A última carta é de uma filha. Quando leem o nome dela em voz alta, o livro para de estalar.', 1]
  }],
  [3, 'regional', 'Estaleiros de braços cruzados', ['Grand Line'], ['CAN-ASTA', 'CAN-NOELLE-SILVA'], {
    sinal: 'Os martelos pararam. Dobraram a taxa de quem não tem magia, e os carpinteiros sentaram. {1} senta com eles e fala alto demais. {2} encara os cavaleiros do outro lado da rua, e um deles é parente.',
    a: ['Guardar o depósito enquanto ninguém trabalha', 'Corsário gosta de greve', 'ferida', 'Vêm nove pelos fundos e voltam nove, mais devagar. {1} grita que o bando é incrível. O porto ouve.', 2],
    b: ['Trabalhar para os nobres no lugar deles', 'Prego mal batido também é recado', 'casco', 'Pagam bem. De noite, alguém afrouxa o leme do bando, só um pouco.', -2, 'paga'],
    c: ['Dividir a comida do porão com o piquete', 'Greve comprida, panela curta', 'comida', '{2} diz que não está com fome. Repete duas vezes.', 1, 'paz']
  }],
  [3, 'regional', 'Nuvens da cor errada', ['Grand Line'], ['CAN-MEREOLEONA-VERMILLION', 'CAN-YUNO'], {
    sinal: 'Nuvens roxas rasgam vela nova, e as bússolas desistiram. {1} entrou na fumaça de mangas arregaçadas, atrás de quem está fazendo aquilo. {2} segura um corredor de vento para os barcos e parece entediado.',
    a: ['Fechar a fuga pelo mar', 'Quem foge de {1} foge com vontade', 'casco', 'O fugitivo vê o bando, vê {1} saindo da fumaça e se entrega ao bando.', 2, 'paz'],
    b: ['Catar pedra carregada na beira da zona', 'Elas não gostam de porão', 'casco', 'Metade das pedras vira lucro. A outra metade vira um buraco redondo na despensa.', -1, 'paga'],
    c: ['Puxar os barcos pequenos para o corredor de vento', 'O vento é de graça, o braço não', 'dia', 'O último é um bote com um galo na proa. {2} segura o vento mais um pouco, sem que ninguém peça.', 1]
  }],
  [3, 'raro', 'O velhinho da plaqueta', ['East Blue'], ['CAN-JULIUS-NOVACHRONO'], {
    sinal: 'Num leilão de baús velhos, {1}, de barba falsa, levanta a plaqueta para tudo, encantado. Atrás da lona, uma faca corta a corda da tenda, devagar.',
    a: ['Segurar quem corta a corda', 'São dois, e têm pressa', 'ferida', 'A tenda treme e fica. {1} aperta a mão do capitão com as duas mãos e pergunta se ele sabe fazer algum truque.', 2],
    b: ['Subir o lance do velhinho', 'Ele vai ficar feliz com a disputa', 'moedas', 'O bando ganha um baú de mapas errados. {1} aplaude e se oferece para ler os erros.', 0],
    c: ['Levar um baú na confusão', 'O relógio dele anda esquisito', 'nome', 'O capitão pisca. O baú está de volta no lugar, e {1} do outro lado da rua, acenando.', -2]
  }],

  // Dojôs da Lâmina Espiritual
  [4, 'local', 'Lanternas na escada', ['East Blue'], [], {
    sinal: 'Barquinhos de papel esperam nos degraus do cais, cada um com um nome. Um dono de estaleiro pôs vigias com balde na frente: diz que a luz chama o que não devia. As viúvas não discutem. Esperam.',
    a: ['Abrir caminho até a água', 'Escada molhada e bastão', 'ferida', 'A primeira lanterna desce, depois as outras. Um vigia tira o chapéu e pede um papel.', 2, 'paz'],
    b: ['Levar todos para a enseada ao lado, de bote', 'São muitas viagens', 'dia', 'O bando rema a noite inteira. Na última viagem, uma senhora entrega uma lanterna sem nome, para o bando.', 1],
    c: ['Ficar do lado do estaleiro por um conserto de graça', 'A vila toda está olhando', 'nome', 'Os baldes apagam as lanternas. O casco fica bom. A estalagem está cheia, todas estão.', -2]
  }],
  [4, 'local', 'A última barra do pai', ['North Blue'], [], {
    sinal: 'Dois irmãos ferreiros brigam por uma barra de aço frio. Um quer anzol, porque a família tem fome. A outra quer espada, porque a família tem dívida. A fila de fregueses finge olhar o teto.',
    a: ['Comprar ferro comum e propor meia barra para cada um', 'Os dois vão odiar no começo', 'moedas', 'Odeiam até a hora do almoço. À tarde, os dois martelos batem no mesmo ritmo, e o cais percebe.', 2, 'paz'],
    b: ['Pôr mais lenha: quem paga mais leva', 'Bigorna também voa', '', 'O bando compra a barra barato. Os irmãos ficam cada um numa ponta da oficina, sem o que bater.', -2, 'paga'],
    c: ['Trabalhar o fole até eles se entenderem', 'O calor não descansa', 'dia', 'Ninguém fala. Pelo fim do dia, um passa a tenaz ao outro sem olhar, e basta.', 1]
  }],
  [4, 'local', 'Aposta no pátio da geada', ['Grand Line'], ['CAN-IKKAKU-MADARAME'], {
    sinal: '{1} vai lutar contra três de uma vez e está feliz como criança. Os bastões de treino, porém, brilham demais. Um apostador conta moedas embaixo da escada, com um juiz do lado.',
    a: ['Avisar que trocaram os bastões por aço', 'Ele vai querer brincar com o mensageiro', 'ferida', '{1} ri, agradece e convida o capitão para o lugar do quarto. Dói. Foi bom.', 2],
    b: ['Apostar com quem sabe do truque', 'O careca gosta de surpresa', '', 'Dinheiro fácil, até que {1} lamba o corte, sorria e fique melhor.', -2, 'paga'],
    c: ['Destrocar as armas sem ninguém ver', 'O corredor é escuro e tem guarda', 'ferida', 'Os bastões voltam a ser de pau. O apostador perde tudo sem entender, e o bando não explica.', 1]
  }],
  [4, 'regional', 'O sino da fenda', ['Portal do Inferno'], [], {
    sinal: 'O sino que faz a fenda ficar quieta rachou. O novo vem de barcaça, coberto de lona, com monges em cima que não dormem há dias. No nevoeiro, alguém afia lâmina no ritmo dos remos.',
    a: ['Escoltar a barcaça até o guincho', 'A névoa tem gente dentro', 'casco', 'Cortam as velas do bando em tiras. O sino sobe mesmo assim, e a primeira batida apaga a névoa como vela.', 2, 'paz'],
    b: ['Vender a rota da barcaça', 'Sem sino, a fenda fala', 'nome', 'Pagam adiantado. Naquela noite, a fenda fala com o cozinheiro pelo nome.', -2, 'paga'],
    c: ['Ajudar a remendar o sino velho', 'O som dele puxa para baixo', 'dia', 'O remendo toca meio tom errado. Serve. Os monges dormem ali mesmo, no chão.', 1]
  }],
  [4, 'regional', 'Cinco espadas de túmulo', ['Novo Mundo'], ['CAN-BYAKUYA-KUCHIKI', 'CAN-KENPACHI-ZARAKI'], {
    sinal: 'Ninguém pisa no trapiche do meio. {1} espera, imóvel, que uma casa mercante devolva cinco espadas de túmulo. {2} sentou em cima dos caixotes, porque ouviu dizer que alguém ali luta bem.',
    a: ['Convencer a casa mercante a devolver', 'Vão pôr o bando na frente', 'dia', 'São cinco espadas, uma por uma, sobre um pano branco. {1} inclina a cabeça, um dedo de altura.', 2, 'paz'],
    b: ['Aceitar um golpe só com o homem dos caixotes', 'Um já é muito', 'ferida', '{2} usa uma mão e boceja. Depois olha o capitão caído, vê que ele está levantando, e se anima. O bando corre.', 1],
    c: ['Levar uma caixa pela lateral', 'As pétalas não caem à toa', 'ferida', 'Uma pétala encosta na alça e a corta. A segunda pousa no ombro do capitão e espera.', -2]
  }],
  [4, 'raro', 'O gato da gávea', ['South Blue'], ['CAN-YORUICHI-SHIHOIN'], {
    sinal: 'Um gato preto dorme no cesto da gávea do bando. Abre um olho dourado e diz, com voz grossa, que não vale a pena brigar por tão pouco. Na prancha, quatro caçadores de recompensa pedem licença para revistar.',
    a: ['Dizer que a bordo não tem gato', 'O gato está bocejando alto', 'nome', 'Os caçadores juram que ouviram alguém rir. Quando vão embora, tem um peixe a menos na cozinha, e um bilhete.', 2],
    b: ['Entregar o gato', 'O gato discorda', 'ferida', 'Dura menos que um espirro. {1}, de pé no corrimão e já sem forma de gato, conta os quatro dormindo e o capitão sentado.', -2],
    c: ['Zarpar com gato e tudo', 'Faltou encher a água', 'comida', '{1} salta na primeira boia. Na gávea ficou o cobertor dobrado.', 1]
  }],

  // Guildas de Caçadores
  [5, 'local', 'A menina do mapa', ['East Blue'], [], {
    sinal: 'Uma mãe segura um sapatinho na porta da guilda. A filha seguiu um mapa desenhado em guardanapo e entrou nas grutas da maré. Dois caçadores novos sabem em qual, e querem combinar o preço primeiro.',
    a: ['Entrar nas grutas antes da maré', 'A água sobe depressa ali', 'ferida', 'A menina está numa pedra alta, guardando um tesouro de conchas. Aceita dividir, se carregarem no colo.', 2, 'paz'],
    b: ['Pagar os dois para irem junto', 'Podem sumir na primeira curva', 'moedas', 'Eles sabem mesmo o caminho. Na volta, um deles devolve a parte dele à mãe, sem jeito.', 1],
    c: ['Vender tochas a quem está procurando', 'A mãe está sem nada nas mãos', '', 'Trinta tochas, trinta moedas. Uma delas acha a menina.', -1, 'paga']
  }],
  [5, 'local', 'Atadura pesada', ['West Blue'], [], {
    sinal: 'A noite é de luta sem aura, gente do bairro, crianças na primeira fila. Um lutador velho cai de um soco que não devia pesar tanto. Ele aponta para as ataduras do rapaz. Já tem copo voando.',
    a: ['Subir e desenrolar a atadura', 'O rapaz tem outra mão', 'ferida', 'A atadura brilha no escuro. O rapaz, vermelho, diz que só queria que o pai visse. O velho o chama para treinar.', 2, 'paz'],
    b: ['Aceitar aposta enquanto ninguém decide', 'Perdedor também sabe subir no tablado', '', 'A banca enche, e o tablado cai. O bando sai com o dinheiro e uma cadeira presa no pescoço de alguém.', -2, 'paga'],
    c: ['Tirar as crianças da primeira fila', 'Copo não tem mira', 'casco', 'Passam pelo convés do bando, que perde a pintura da amurada para um desenho de luvas.', 1]
  }],
  [5, 'local', 'A tenda de graça', ['West Blue'], ['CAN-LEORIO-PARADINIGHT'], {
    sinal: '{1} atende de graça numa tenda de lona e grita com o dono da botica, que trouxe três amigos largos. Atrás dele, uma fila de estivadores verdes de peixe estragado tenta não rir.',
    a: ['Ficar entre os três e a tenda', 'Eles ocupam a rua toda', 'ferida', 'A tenda fica em pé, o capitão mais ou menos. {1} costura o corte reclamando que assim não ganha dinheiro nunca.', 2, 'paz'],
    b: ['Emprestar o convés como enfermaria', 'Peixe estragado é o que é', 'dia', 'Esfregam o convés duas vezes. {1} deixa um vidro de remédio e uma conta de zero moedas, assinada.', 1],
    c: ['Derrubar a lona para o boticário', 'A fila está fraca, não cega', 'nome', 'A lona cai. Um estivador verde anota o nome do navio com a mão tremendo.', -2, 'paga']
  }],
  [5, 'regional', 'Envelopes trocados', ['Grand Line'], [], {
    sinal: 'Um escrivão da guilda chora em cima de dois envelopes. Trocou os lacres: os caçadores foram atrás de um mercador que nunca fez nada, e um assassino recebeu os votos de boa viagem.',
    a: ['Alcançar os caçadores e mostrar o erro', 'Eles atiram antes de ler', 'casco', 'O primeiro tiro é na vela. O segundo não vem, porque alguém enfim abriu o envelope. O mercador abraça até o mastro.', 2, 'paz'],
    b: ['Vender a história ao jornal', 'A guilda lê jornal', 'nome', 'Sai na capa. O escrivão perde o emprego e o mercador perde mais um dia.', -1, 'paga'],
    c: ['Pedir ao porto que esconda o mercador', 'O porto quer saber por quê', 'dia', 'Ele passa a noite vestido de peixeira. Passa bem, dizem.', 1]
  }],
  [5, 'regional', 'A joia que era vidro', ['Novo Mundo'], ['CAN-GING-FREECSS'], {
    sinal: 'O leilão ia bem até {1} gritar, do fundo, que a relíquia era vidro. Saiu pela janela. Agora dois sindicatos se olham, os portões desceram, e o vidro continua muito bonito no pedestal.',
    a: ['Provar que é vidro antes que atirem', 'Alguém pagou por aquilo', 'ferida', 'O capitão risca o copo com a joia, e a joia é que risca. Uma garrafa voa. Depois, por milagre, uma gargalhada.', 2, 'paz'],
    b: ['Comprar barato de quem está fugindo', 'A saída tem duas revistas', '', 'O pânico faz desconto. Na revista, uma das peças do bando também era vidro.', -1, 'paga'],
    c: ['Tirar os criados pelos canais de serviço', 'Os túneis são estreitos', 'casco', 'No último túnel, {1} está sentado, comendo. Aponta a saída certa e pede que não digam que ele estava ali.', 1]
  }],
  [5, 'raro', 'A dívida da menina de laço', ['East Blue'], ['CAN-BISCUIT-KRUEGER'], {
    sinal: '{1}, de laço e vestido, cobra uma dívida antiga de um joalheiro que se dizia morto. Ele está branco. Na porta, três ladrões veem uma menina sozinha e se acham com sorte.',
    a: ['Avisar os ladrões para irem embora', 'Eles vão rir do aviso', 'ferida', 'Riem, e acertam o capitão. {1} suspira. O telhado do vizinho ganha três ladrões.', 2],
    b: ['Propor que ele pague trabalhando', 'Ela testa quem fala em nome dos outros', 'dia', '{1} dá um empurrãozinho no mediador, que descobre onde fica a parede. Aceita o acordo.', 1],
    c: ['Ajudar os ladrões', 'É só uma menina', 'ferida', 'Não é só uma menina.', -2]
  }],
  // Serras da Respiração
  [6, 'local', 'A aposta da fornada', ['South Blue'], ['NPC-005'], {
    sinal: 'É festa da primeira fornada, e dois aprendizes apostaram quem tempera mais rápido. A brasa pulou. O galpão dos pêssegos solta fumaça doce, e os dois ainda discutem quem estava ganhando.',
    a: ['Entrar na fila dos baldes', 'Telha quente escolhe a cabeça', 'ferida', 'O galpão fica preto e em pé. {1} chega, olha os dois aprendizes e aponta a fila dos baldes vazios. Para a vida toda.', 2, 'paz'],
    b: ['Salvar os pêssegos e cobrar frete', 'O dono do pomar está olhando', '', 'Metade da safra sai a tempo, pela metade do preço da safra.', -1, 'paga'],
    c: ['Molhar o telhado do lado com a bomba do navio', 'O navio fica sem água de beber', 'comida', 'O fogo morre de tédio. Alguém traz pêssego assado sem querer, e é o melhor da festa.', 1]
  }],
  [6, 'local', 'Flores roxas antes do escuro', ['South Blue'], [], {
    sinal: 'O sino bateu cedo. Um menino subiu a serra para colher flor para a avó, e o vento derrubou a cerca que segura a mata. A mãe dele pede lanterna de porta em porta. O sol está na altura do ombro.',
    a: ['Subir a trilha com tochas', 'Alguma coisa desce quando o sol desce', 'ferida', 'O menino vem com os braços cheios de flor. O que vinha atrás dele cheira as flores e não passa.', 2],
    b: ['Levantar a cerca com os carpinteiros', 'O menino ainda está do lado de lá', 'dia', 'Deixam um vão do tamanho dele. Ele chega correndo, e fecham.', 1, 'paz'],
    c: ['Vender lanternas à mãe', 'Ela não vai pechinchar', '', 'Ela paga com a aliança e corre. O capitão fica com a aliança na mão por muito tempo.', -2, 'paga']
  }],
  [6, 'local', 'O telhado da viúva', ['South Blue'], ['CAN-TANJIRO-KAMADO'], {
    sinal: '{1} conserta um telhado que não é dele, com pregos na boca. Lá embaixo, um cobrador de terras chuta os cestos de fruta de uma viúva e pede a escritura. {1} desce a escada, ainda educado.',
    a: ['Conferir os recibos junto com ele', 'Conta errada irrita quem errou', 'ferida', 'O juro foi inventado duas vezes. O porrete sai, e {1} pede desculpa antes e depois.', 2, 'paz'],
    b: ['Comprar a safra para ela pagar', 'Fruta madura não espera porto', 'moedas', 'O navio cheira a pêssego por uma semana. A viúva manda o bando sentar e comer.', 1],
    c: ['Ajudar o cobrador a medir o pomar', 'O rapaz do telhado tem bom faro', 'nome', '{1} não grita. Pergunta se o bando dorme bem, e parece querer saber.', -2, 'paga']
  }],
  [6, 'regional', 'Tosse roxa', ['Grand Line'], ['CAN-SHINOBU-KOCHO'], {
    sinal: 'Três vilas tossem roxo, e nenhum barqueiro atravessa o canal. {1} empilha caixas de remédio na areia, sorrindo, e procura um capitão que não tenha medo de flor.',
    a: ['Levar as caixas pelo canal', 'O ar do canal arranha', 'ferida', '{1} dá ao bando uma colher amarga antes e outra depois. Na terceira vila, já tem criança pedindo doce.', 2, 'paz'],
    b: ['Espantar quem saqueia as casas vazias', 'O remédio vai esperar por isso', 'casco', 'As casas ficam em paz. {1} agradece, sorrindo, e o bando não sabe se foi bronca.', 1],
    c: ['Vender pano molhado na fila', 'A fila está doente, não surda', '', 'O pano não serve para nada, e o bando sabia.', -2, 'paga']
  }],
  [6, 'regional', 'O braseiro apagado', ['Portal do Inferno'], [], {
    sinal: 'Uma onda apagou o braseiro que mantém longe o que mora no escuro. Os guardas batem pederneira de mão molhada. No muro leste, uma pedra cai sozinha. Depois outra.',
    a: ['Segurar o muro até o fogo pegar', 'O que sobe não cansa', 'ferida', 'Uma faísca, duas, e o muro inteiro fica cor de laranja. Do outro lado, muitos passos descem.', 2, 'paz'],
    b: ['Dar o óleo e a resina do navio', 'Óleo e faísca no mesmo cais', 'casco', 'Pega de uma vez, com um pedaço da proa junto. Ninguém reclama da proa.', 1],
    c: ['Cobrar lugar no navio de quem quer sair', 'A noite é longa para quem fica', '', 'Embarcam onze. Os que ficam não acenam, estão de costas, olhando o muro.', -2, 'paga']
  }],
  [6, 'raro', 'Delicioso', ['East Blue'], ['CAN-KYOJURO-RENGOKU'], {
    sinal: '{1} come ensopado e elogia aos gritos, a cada colher. O velho cozinheiro ri. Cinco piratas entram para cobrar proteção, e o mais novo põe a mão na panela.',
    a: ['Levar os fregueses para fora', 'Uma cadeira sempre voa', 'ferida', 'Sai o último freguês, e tudo já terminou. {1} pede outra tigela e paga também a dos piratas.', 2],
    b: ['Propor aos piratas que se sentem e comam', 'Eles querem dinheiro, não sopa', 'moedas', 'O bando paga cinco tigelas. No meio da segunda, um deles pergunta a receita.', 1],
    c: ['Ficar com a parte dos piratas', 'O homem da capa ouve bem', 'nome', '{1} para de comer. O silêncio é a pior parte.', -2]
  }],

  // Ilhas-Templo de Ki
  [7, 'local', 'O juiz sumiu', ['East Blue'], [], {
    sinal: 'O festival das crianças parou no meio do tambor. O juiz sumiu, e dois mestres de escola, muito sérios, começam a arregaçar as mangas. Uma menina de faixa branca pergunta se ganhou.',
    a: ['Achar o juiz pelas tavernas', 'Alguém pagou a bebida dele', 'dia', 'Ele volta de cabeça molhada e julga com muita dignidade, sentado. A menina ganhou.', 2, 'paz'],
    b: ['Apitar a final', 'Quem perde escolhe o culpado', 'ferida', 'O mestre que perde discorda com o cotovelo. As crianças acham o melhor momento da festa.', 1],
    c: ['Aceitar aposta na briga dos mestres', 'Tem criança olhando', '', 'Dá bom dinheiro. A menina de faixa branca tira a faixa.', -2, 'paga']
  }],
  [7, 'local', 'Uma carta no sétimo dia', ['Ilhas do Céu'], [], {
    sinal: 'Um aprendiz olha para baixo, na beira da nuvem, com uma carta amassada. A irmã está doente no Mar Azul. O jejum dele acaba daqui a dias, e o abade não abre exceção para quem ama alguém.',
    a: ['Pedir ao abade, e aceitar a prova dele', 'A prova é ficar parado', 'dia', 'O capitão fica num pé só até o sino. O abade abre o portão e manda o aprendiz levar pão.', 2],
    b: ['Levar o remédio e a carta no lugar dele', 'É desvio e é botica', 'moedas', 'O rapaz escreve a resposta no verso, porque só tem aquela folha.', 1],
    c: ['Cobrar para esconder o rapaz no porão', 'Templo tem bons vigias', 'nome', 'Ele paga com o que tem, um sino pequeno. O sino toca na escada, e todos olham.', -1, 'paga']
  }],
  [7, 'local', 'O cofre de pedras', ['East Blue'], ['CAN-YAMCHA', 'CAN-VIDEL'], {
    sinal: '{1} dá um salto a mais, para as moças da frente. {2} finge que não viu. O dinheiro da festa é para o telhado da escola, e um homem de chapéu branco arrasta o cofre para trás das palmeiras.',
    a: ['Cortar o caminho do bote', 'Ele tem dois ajudantes', 'ferida', 'O cofre volta molhado. {2} conta as moedas em voz alta, para todos ouvirem, e a areia aplaude.', 2, 'paz'],
    b: ['Avisar a moça no intervalo', 'O homem já está remando', '', '{2} nada mais rápido do que ele rema. {1} pergunta se alguém reparou no salto.', 1],
    c: ['Exigir metade para ficar calado', 'É o telhado de uma escola', 'nome', 'O homem paga em moeda miúda. Muito miúda, de criança.', -2, 'paga']
  }],
  [7, 'regional', 'Relâmpago na nuvem', ['Ilhas do Céu'], ['CAN-PICCOLO'], {
    sinal: 'A nuvem do sul está trincando de luz. {1} carrega aprendizes dois a dois, debaixo da capa, sem comentar. Do outro lado, piratas de vela preta enchem barris nos reservatórios do templo.',
    a: ['Levar os menores pela ponte', 'A ponte dá choque', 'ferida', 'O capitão chega de cabelo em pé, com quatro crianças achando graça. {1} quase sorri. Quase.', 2, 'paz'],
    b: ['Expulsar os piratas da água', 'Chão molhado e raio', 'casco', 'Um raio resolve a discussão, mais ou menos no meio. A água fica.', 1],
    c: ['Encher os barris do navio também', 'A água é a que eles têm', 'nome', 'Ninguém impede. {1} olha de longe, com uma criança embaixo de cada braço.', -2, 'paga']
  }],
  [7, 'regional', 'A chave combinada', ['Novo Mundo'], [], {
    sinal: 'O favorito do torneio perdeu de propósito e chorou ao sair. A mulher do segundo favorito não aparece desde ontem. Um mestre velho procura gente de fora para vigiar os vestiários e confiar um segredo.',
    a: ['Achar a família presa pelo cartel', 'Cobrador luta sem regra', 'ferida', 'Ela estava num quarto de hotel, dando ordem nos vigias. O marido vence a final olhando para a arquibancada.', 2, 'paz'],
    b: ['Apostar em quem vai cair', 'Os mestres contam moedas também', 'nome', 'O bando acerta as três. O mestre velho devolve o aperto de mão que tinha dado.', -2, 'paga'],
    c: ['Entrar no torneio e estragar a chave', 'São lutadores de verdade', 'ferida', 'O capitão ganha uma, perde a outra e atrapalha tudo. O cartel nunca tinha previsto alguém tão teimoso.', 1]
  }],
  [7, 'raro', 'Mau humor fora de rota', ['Grand Line'], ['CAN-VEGETA'], {
    sinal: '{1} come sozinho, com um exército de pratos vazios em volta e a testa franzida. Dois capitães acham engraçada a altura dele. O taverneiro já tirou o quadro da parede.',
    a: ['Tirar a clientela pela cozinha', 'Os dois estão no caminho', 'ferida', 'Uma cotovelada bêbada, e estão todos na rua. Lá dentro, um barulho só. {1} sai palitando os dentes.', 2],
    b: ['Explicar aos dois com quem estão falando', 'O aviso parece piada', '', 'Acham a melhor piada da noite. {1} se levanta, e a piada acaba.', 1],
    c: ['Rir junto', 'A altura é assunto sério', 'ferida', 'O capitão acorda na areia, ao lado dos outros dois. O quadro da taverna está salvo.', -2]
  }],

  // Fortalezas do Ferro Negro
  [8, 'local', 'A picareta do morto', ['North Blue'], [], {
    sinal: 'Enterram um mineiro debaixo de chuva fina. O capataz espera a última pá de terra e estende um papel ao filho dele: o rapaz vai trabalhar até pagar a picareta quebrada. Ninguém no enterro olha para cima.',
    a: ['Pedir para ver o livro da mina', 'Os vigias têm porrete de ferro', 'ferida', 'A picareta tinha sido paga duas vezes. Um vizinho levanta os olhos. Depois todos.', 2, 'paz'],
    b: ['Pagar a picareta', 'Papel desses sempre tem outro', 'moedas', 'O rapaz rasga o papel em cima da terra. O capataz diz até logo.', 1],
    c: ['Comprar do capataz o contrato do rapaz', 'É gente, não ferramenta', 'nome', 'O capataz faz preço de amigo. Ninguém no enterro esquece o rosto do bando.', -2]
  }],
  [8, 'local', 'O morro das espadas', ['North Blue'], [], {
    sinal: 'O morro onde se crava a espada dos mortos está cheio de buraco. Uma viúva atravessou três ilhas para deixar ali o sabre do marido e agora não larga dele. Os ladrões vêm à noite.',
    a: ['Fazer vigília com ela', 'A noite é fria, e eles vêm armados', 'ferida', 'Eles sobem com um saco e descem sem ele. De manhã, ela crava o sabre e fica mais um pouco.', 2, 'paz'],
    b: ['Achar o barco deles à luz do dia', 'Ancoradouro escondido tem dono', 'casco', 'As espadas voltam ao morro numa carroça emprestada. Ninguém sabe qual era de quem. Cravam todas.', 1],
    c: ['Comprar o ferro dos ladrões', 'Tem nome gravado nele', 'nome', 'Ferro bom, barato. Cada barra tem um nome que ainda dá para ler.', -2, 'paga']
  }],
  [8, 'local', 'Troncos no desfiladeiro', ['North Blue'], ['CAN-PIPPIN', 'CAN-JUDEAU'], {
    sinal: 'Desertores magros fecharam a estrada com troncos e pedem metade da carne. {1} segura os cavalos. {2} gira uma faca entre os dedos e conta quantos deles conseguem mesmo ficar de pé.',
    a: ['Abrir a passagem sem matar ninguém', 'Fome puxa gatilho', 'ferida', 'Uma flecha torta acha a perna do capitão. Quem atirou começa a chorar. {1} põe o rapaz na carroça.', 2, 'paz'],
    b: ['Dar um barril do navio e abrir a conversa', 'Os dois lados desconfiam de presente', 'comida', 'Comem com a mão, sentados na neve, todos juntos. {2} guarda a faca.', 1],
    c: ['Vender comida aos desertores pelas costas', 'Eles pagam com espada roubada', 'nome', 'Três espadas por um saco de farinha. {2} reconhece uma delas.', -2, 'paga']
  }],
  [8, 'regional', 'Tosse de fuligem', ['Portal do Inferno'], ['NPC-012'], {
    sinal: 'Metade da guarnição tosse preto, e a outra metade dorme em pé. {1} puxa o guincho com as próprias mãos. Do muro, dá para ver que as coisas lá embaixo já perceberam.',
    a: ['Assumir um turno no muro', 'O turno da noite tem visita', 'ferida', 'Testam a corda sete vezes. Na oitava, amanhece. {1} aperta a mão de cada um do bando.', 2, 'paz'],
    b: ['Dar os remédios e o caldo do navio', 'O bando fica sem', 'comida', 'O primeiro soldado para de tossir e pede silêncio, só para ouvir.', 1],
    c: ['Cobrar o que quiser pelo remédio', 'Eles vão pagar, e vão lembrar', '', '{1} paga até a última moeda, sem discutir. Pede um recibo com o nome do capitão.', -2, 'paga']
  }],
  [8, 'regional', 'Uma lanterna na planície', ['Inferno'], ['CAN-CAVALEIRO-DA-CAVEIRA'], {
    sinal: 'Dois feridos acenam com uma lanterna quase morta, correndo pela planície de cinza. Atrás deles vem muita coisa. Um relâmpago de aço corta o escuro ao lado: {1} passa, e não para.',
    a: ['Abrir caminho até a lanterna', 'O que vem atrás corre mais', 'ferida', 'A lanterna apaga na mão do capitão, mas já estão nas cordas. Um deles repete obrigado até perder a voz.', 2],
    b: ['Fazer barulho do outro lado', 'O barulho leva ao navio', 'casco', 'Todas as panelas do navio viram sino. Funciona bem demais, e o casco sabe.', 1],
    c: ['Subir as cordas primeiro', 'De cima, dá para ouvir', 'nome', 'A lanterna para no meio da planície. O bando sobe olhando para as próprias mãos.', -2]
  }],
  [8, 'raro', 'O homem do galpão', ['South Blue'], ['CAN-GUTS'], {
    sinal: 'O carpinteiro alugou o galpão a um gigante com febre e se arrependeu. {1} respira lá dentro como um fole. Com o anoitecer, um frio sobe do trapiche e anda na direção dele, passando pelas casas.',
    a: ['Tirar as famílias e fechar a rua com sal e fogo', 'Aço comum não assusta frio', 'ferida', 'A rua aguenta. No galpão, ferro bate a noite toda. De manhã, está vazio, e tem prata em cima da bancada.', 2, 'paz'],
    b: ['Deixar remédio e água na porta', 'O frio também quer entrar', 'comida', 'Uma mão enorme puxa o balde para dentro. Nenhuma palavra. O balde volta vazio.', 1],
    c: ['Acordar o homem e mandá-lo embora', 'Ele acorda com a espada', 'casco', 'O galpão vira dois meios galpões. {1} pisca, entende onde está e pede desculpa ao carpinteiro.', -1]
  }],

  // Oficinas da Troca
  [9, 'local', 'A perna do velho marinheiro', ['South Blue'], [], {
    sinal: 'Um velho marinheiro amarra com arame a dobradiça da perna de bronze. A oficina cobra o preço de um barco pela peça. Dois aprendizes cochicham no portão com sucata nos bolsos e medo do gerente.',
    a: ['Montar a peça com os aprendizes, no convés', 'O gerente chama aquilo de crime', 'dia', 'Fica torta, faz barulho e anda. O velho dança uma volta no cais só para provar.', 2, 'paz'],
    b: ['Pagar a peça da oficina', 'Ainda vão cobrar a montagem', 'moedas', 'Cobram a montagem. O velho anda até o fim do cais e volta, sério, conferindo.', 1],
    c: ['Contar ao gerente o que tem nos bolsos deles', 'São dois meninos', 'nome', 'O gerente dá desconto ao bando. Os aprendizes esvaziam os bolsos em cima da mesa: arame e pão.', -2, 'paga']
  }],
  [9, 'local', 'Baldes vazios', ['West Blue'], [], {
    sinal: 'A cisterna do oásis rachou. Duas filas, a do alto e a de baixo, se acusam com balde na mão, e a água escorre pela praça enquanto isso.',
    a: ['Cavar a vala e escorar a pedra', 'A borda molhada cede', 'ferida', 'A borda cede e leva o capitão junto, até a cintura. As duas filas puxam a mesma corda.', 2, 'paz'],
    b: ['Seguir o cano até achar o desvio', 'Tem gente guardando o cano', 'ferida', 'O cano termina no pomar de um mercador. A praça toda vai ver as laranjas dele.', 1],
    c: ['Vender a água do navio', 'Água cara tem gosto', '', 'Os baldes enchem, e os bolsos também. Ninguém agradece em voz alta.', -2, 'paga']
  }],
  [9, 'local', 'O muro e as lágrimas', ['Grand Line'], ['CAN-ALEX-LOUIS-ARMSTRONG'], {
    sinal: '{1}, sem camisa e em prantos, ergue muros para pescadores que perderam a casa na ressaca. Não cobra nada. Os fiscais do porto acham isso muito suspeito e trazem um embargo selado.',
    a: ['Carregar pedra com os vizinhos', 'O fiscal anota os nomes', 'dia', 'Três casas antes do sol. {1} abraça cada pessoa do bando. Dói bastante.', 2, 'paz'],
    b: ['Mostrar no cais quanto a obra ia custar', 'A empreiteira tem amigos noturnos', 'casco', 'O fiscal muda de cor. De noite, mexem nas amarras do navio.', 1],
    c: ['Entregar o embargo no lugar do fiscal', 'Ele vai chorar mais', 'nome', '{1} lê, chora e continua. O dinheiro do fiscal vem úmido.', -2, 'paga']
  }],
  [9, 'regional', 'O cais fechado', ['Grand Line'], ['CAN-SCAR', 'CAN-ROY-MUSTANG'], {
    sinal: 'Botes militares revistam cada caixa. {1} derrubou duas oficinas do Estado, e {2} fechou o porto para achá-lo. Os operários dormem no chão do cais. Num beco, alguém de capuz divide o pão com eles.',
    a: ['Levar os operários para casa', 'Quem ajuda na saída parece cúmplice', 'nome', 'O soldado faz a mesma pergunta três vezes. Do outro lado da rua, {2} olha a chuva e manda deixar passar.', 2, 'paz'],
    b: ['Mostrar ao coronel as saídas do porto', 'O homem do capuz viu', 'ferida', 'A mão dele encosta na parede ao lado do capitão, e a parede deixa de existir. Era um aviso.', -1, 'paga'],
    c: ['Dividir a comida com quem dorme no cais', 'A fila é longa', 'comida', 'O de capuz pega o último pão e o devolve cortado ao meio.', 1]
  }],
  [9, 'regional', 'O recife que endurece', ['Portal do Inferno'], [], {
    sinal: 'Um brigue vazio tem o mastro metade madeira, metade pedra. Alguém riscou um círculo no fundo do recife e foi embora sem apagar. Três alquimistas discutem na praia quem mergulha.',
    a: ['Dar cabo e fôlego a quem mergulha', 'A água fica áspera lá embaixo', 'ferida', 'Um deles apaga a última linha com o cotovelo. O capitão sobe com a palma da mão lisa como louça, e ela volta aos poucos.', 2, 'paz'],
    b: ['Rebocar os barcos presos', 'O casco também endurece', 'casco', 'Saem quatro barcos. A proa do bando agora faz barulho de prato.', 1],
    c: ['Desmontar o brigue de pedra', 'O círculo ainda trabalha', 'casco', 'Pedra bonita. Pesa mais a cada hora.', -1, 'paga']
  }],
  [9, 'raro', 'A rodada do fugitivo', ['West Blue'], ['CAN-GREED'], {
    sinal: '{1} comprou todas as garrafas do salão e brinda com quem nunca viu na vida. Na esquina, quatro homens de uniforme fecham a rua. O dono do salão ainda não decidiu se chora ou se cobra.',
    a: ['Tirar o pessoal pelos fundos', 'Fundos também têm uniforme', 'ferida', 'Sai até o pianista. Quando a porta cai, só tem {1} lá dentro, contente, e a claraboia aberta.', 2, 'paz'],
    b: ['Aceitar um copo e contar uma história boa', 'O tempo está passando', '', '{1} ri tanto que promete pagar em dobro. E paga, em moeda velha, antes de sumir.', 1],
    c: ['Chamar os uniformes', 'Ele chama todos ali de dele', 'nome', 'Pagam. {1} tira a jaqueta sem pressa e pergunta ao bando se o copo estava bom.', -2, 'paga']
  }],

  // Atóis dos Despertos
  [10, 'local', 'O farol que pisca', ['East Blue'], [], {
    sinal: 'O farol velho está desligado há anos e pisca, forte e fora de ritmo. Lá em cima, um garoto se trancou com medo de si mesmo. Ao pé da escada, a mãe pede calma a vizinhos com tochas.',
    a: ['Subir devagar, sem arma', 'Cada susto é um clarão', 'ferida', 'O capitão chega cego ao último degrau e conta uma piada ruim. A luz tremula, e fica fraquinha, de riso.', 2, 'paz'],
    b: ['Levar mãe e filho a um porto calmo', 'A vila fecha o poço para o navio', 'comida', 'De noite, o convés tem luz de graça. O garoto aprende a apagá-la para dormir.', 1],
    c: ['Chamar os caçadores para os vizinhos', 'Eles vêm com gaiola', 'nome', 'A gaiola é do tamanho do garoto. Os vizinhos apagam as tochas, um a um, sem se olhar.', -2, 'paga']
  }],
  [10, 'local', 'A moça da fenda azul', ['Ilha dos Homens-Peixe'], [], {
    sinal: 'Uma moça humana que respira no fundo do mar se escondeu entre os pescadores, para não casar com quem escolheram. Homens de cima agitam um contrato. Os pescadores fecham a roda em volta dela, sem combinar.',
    a: ['Dizer na junta que aquele papel não vale aqui embaixo', 'A escolta não gosta de advogado', 'ferida', 'A junta vota com as mãos levantadas. Um dos homens vota com o punho, e perde.', 2, 'paz'],
    b: ['Pagar a multa do contrato', 'Podem voltar pedindo outra', 'moedas', 'Ela assina o próprio nome no recibo, pela primeira vez.', 1],
    c: ['Entregar a moça', 'O cais inteiro está na roda', 'nome', 'Ela não chora. Quando o barco sobe, a roda continua no lugar, com o espaço dela vazio.', -2, 'paga']
  }],
  [10, 'local', 'Farinha no ar', ['Grand Line'], ['CAN-NOTURNO-KURT-WAGNER', 'CAN-HOMEM-DE-GELO-BOBBY-DRAKE'], {
    sinal: 'O refúgio abriu uma feira para os vizinhos perderem o medo. {2} faz cisne de gelo para o suco. {1} vende torta e capricha no sorriso. Um sujeito rasga um saco de farinha e grita que é veneno.',
    a: ['Provar a comida na frente de todos', 'Alguém pôs pó de coceira na torta', 'ferida', 'O capitão coça até a alma e repete a torta. A praça cai na risada, e a fila volta.', 2, 'paz'],
    b: ['Cercar o sujeito da farinha com {1}', 'Ele não veio sozinho', 'ferida', '{1} some e aparece três vezes. Na terceira, segura os três pela gola e pede licença às senhoras.', 1],
    c: ['Comprar as barracas de quem corre', 'O refúgio vê quem compra', '', 'Tudo pela metade. O cisne de gelo derrete olhando para o bando.', -2, 'paga']
  }],
  [10, 'regional', 'Três barcos na neblina', ['Grand Line'], ['CAN-TEMPESTADE-ORORO'], {
    sinal: 'Um relâmpago desenha um corredor no meio da neblina e o mantém aberto. {1} está de pé numa proa pequena, de braços erguidos e exausta. Atrás dela, três barcos cheios de crianças. Em volta, caçadores.',
    a: ['Levar um dos barcos a reboque pelo corredor', 'Os caçadores atiram no vulto', 'casco', 'Dois tiros na popa. Quando saem ao sol, {1} abaixa os braços, senta e dorme ali mesmo.', 2, 'paz people:fac-x:1'],
    b: ['Acender lanternas para o lado errado', 'Isca também se morde', 'casco', 'Os caçadores seguem o bando por horas. Que capitão estranho, devem pensar, rindo sozinho.', 1],
    c: ['Vender a direção do corredor', 'São crianças', 'nome', 'Pagam bem. O corredor fecha no mesmo minuto, e chove em cima do bando durante dois dias.', -2, 'paga']
  }],
  [10, 'regional', 'Ferro louco', ['Novo Mundo'], [], {
    sinal: 'Os pregos do convés vibram. Uma tempestade magnética arrancou âncoras e jogou quatro navios na areia. Os despertos do atol e os mercadores discutem quem manda no salvamento, e ninguém está salvando.',
    a: ['Rebocar com corda e bote de madeira', 'Ferro solto voa baixo', 'ferida', 'Uma panela passa assobiando. O quarto navio desencalha com todo mundo puxando, sem lado nenhum.', 2, 'paz'],
    b: ['Repartir o comando: um manda na areia, outro na água', 'Vão testar quem propôs', 'comida', 'Aceitam depois de um almoço, pago pelo bando.', 1],
    c: ['Recolher as caixas da areia', 'Os dois lados têm lista', 'nome', 'Oito caixas. Pela primeira vez no dia, os dois lados concordam em alguma coisa, e é sobre o bando.', -2, 'paga']
  }],
  [10, 'raro', 'Uma garrafa para o ferreiro', ['South Blue'], ['CAN-LOGAN-WOLVERINE'], {
    sinal: '{1} deixou uma garrafa num túmulo e agora bebe a outra, de costas para a porta. Seis mercenários acham que ele é outra pessoa. Um deles engatilha a besta com a mão suada.',
    a: ['Dizer aos seis que é o homem errado', 'O chefe não gosta de errar', 'ferida', 'O chefe empurra o capitão pela janela e então olha melhor quem está no balcão. Pede desculpa ao balcão.', 2],
    b: ['Salvar a dona da taverna e os copos bons', 'Tem uma besta no caminho', '', 'Seis bestas viram doze pedaços. Nenhum copo quebrado. {1} deixa a gorjeta debaixo do cinzeiro.', 1],
    c: ['Apostar nos seis', 'Ele escutou', '', '{1} ri pelo nariz. O bando perde a aposta em menos tempo do que levou para fazê-la.', -1]
  }],

  // Portos de Detetives
  [11, 'local', 'O filho do relojoeiro', ['West Blue'], [], {
    sinal: 'Um relojoeiro bate de porta em porta com um relógio parado na mão. O filho viu um fiscal receber dinheiro e não voltou para casa. As venezianas se fecham à frente dele, uma por uma, sempre um pouco antes.',
    a: ['Seguir o rastro de óleo até o armazém', 'O escuro tem cassetete', 'ferida', 'O menino desmontou a fechadura por dentro e só esperava uma distração. O bando serviu.', 2, 'paz'],
    b: ['Pagar por uma soltura sem barulho', 'O informante vende dos dois lados', 'moedas', 'O menino aparece na praça ao meio-dia, comendo um doce. Lembra o rosto de todos.', 1],
    c: ['Dizer ao fiscal que o pai anda perguntando', 'A rua inteira ouve atrás da veneziana', 'nome', 'O fiscal paga e manda flores à relojoaria. O pai entende as flores.', -2, 'paga']
  }],
  [11, 'local', 'Velório na garoa', ['West Blue'], [], {
    sinal: 'Velam um vigia honesto na capela do cais. Dois chefes de bairro ocupam cada um uma ponta da escadaria, com casacos longos e gente dentro deles. A viúva acende outra vela no lugar da que apagou.',
    a: ['Ficar na porta da capela com os vizinhos', 'Entre dois casacos longos', 'ferida', 'Alguém empurra, alguém empurra de volta, e o capitão está no meio. A reza não para nenhuma vez.', 2, 'paz'],
    b: ['Pedir aos dois chefes que esperem o enterro', 'Um deles vai rir', 'dia', 'Um deles ri. O outro tira o chapéu, porque conheceu o vigia. O primeiro para de rir.', 1],
    c: ['Vender a um deles o lado do bando', 'A viúva está vendo', 'nome', 'Combinado e pago. A vela da viúva apaga de novo, e desta vez ela olha para o capitão.', -2, 'paga']
  }],
  [11, 'local', 'O baile das dívidas', ['West Blue'], ['CAN-OSWALD-COBBLEPOT-PINGUIM', 'CAN-JIM-GORDON'], {
    sinal: '{1} dá um jantar para marinheiros pobres, com orquestra. Quem deve sai pela porta dos fundos sem o barco. {2}, de paletó emprestado, segura uma taça sem beber e tenta ver o que assinam.',
    a: ['Copiar o livro de dívidas para o homem do paletó', 'O corredor dos fundos tem porteiro', 'ferida', 'O porteiro acha o capitão, mas não acha o papel, que saiu dentro de uma torta. {2} come a torta com cuidado.', 2],
    b: ['Avisar na entrada: comam e não assinem', '{1} não gosta de prato raspado', '', 'Comem tudo e não assinam nada. A orquestra toca para um anfitrião muito vermelho.', 1, 'paz'],
    c: ['Fechar negócio com o anfitrião', 'Ele nunca perde na conta', 'nome', '{1} aperta a mão do capitão com três dedos e confere depois se os anéis continuam lá.', -2, 'paga']
  }],
  [11, 'regional', 'Seguro sem fundo', ['Grand Line'], ['CAN-ARQUEIRO-VERDE-OLIVER-QUEEN', 'CAN-DICK-GRAYSON'], {
    sinal: 'Um corretor vendeu seguro falso a dez navios e fugiu num brigue cinza. {1} está no mastro, medindo o vento. {2} já está no mastro do outro navio, e ninguém viu quando.',
    a: ['Fechar o canal na frente do brigue', 'Ele não vai frear', 'casco', 'As proas se beijam com força. O corretor sai correndo e encontra {2} em todas as portas.', 2, 'paz'],
    b: ['Contar por onde o brigue passou', 'Quem conta também é contado', '', '{1} agradece com uma moeda jogada no ar, e uma flecha a prega no mastro do bando. Exibido.', 1],
    c: ['Achar o corretor antes e ficar com uma parte', 'Dez navios querem aquele dinheiro', 'nome', 'Ele paga em ouro de viúva. A flecha seguinte é um aviso, e não tem moeda.', -2, 'paga']
  }],
  [11, 'regional', 'Cera verde', ['Portal do Inferno'], [], {
    sinal: 'As velas do farol queimam verde. Um barqueiro rasgou o livro das dívidas para apagar a dele, e agora ninguém sabe quem deve o quê. Os escribas remendam páginas. Lá embaixo, alguém já vem subindo para cobrar.',
    a: ['Achar o barqueiro e as folhas que faltam', 'Ele aprendeu com quem cobra', 'ferida', 'Está sentado num recife, tentando comer o papel. Entrega o resto. Diz que não adiantou.', 2, 'paz'],
    b: ['Conferir recibo com os escribas a noite toda', 'O cobrador lê por cima do ombro', 'dia', 'De manhã a conta fecha. A última vela volta a ser amarela, e um escriba chora de sono.', 1],
    c: ['Vender um nome para pôr na página em branco', 'O livro sabe quem escreveu', 'nome', 'A cera pinga na mão do capitão e esfria na forma de uma moeda.', -2, 'paga']
  }],
  [11, 'raro', 'Balões na neve', ['North Blue'], ['CAN-CORINGA'], {
    sinal: 'A feira de inverno ri. Ri alto demais. Balões coloridos descem devagar sobre a praça, e na torre do relógio {1} acena como um prefeito. Não quer nada. Achou o porto sério.',
    a: ['Furar os balões longe e puxar as famílias', 'Contra o vento, sem respirar fundo', 'ferida', 'O capitão ri por uma hora sem achar graça. Ninguém desmaiou. Na torre só ficou um chapéu.', 2, 'paz'],
    b: ['Abrir o convés para quem passa mal', 'Gente demais, balde de menos', 'dia', 'O convés geme e depois ronca. No mastro, alguém pregou uma carta de baralho.', 1],
    c: ['Bater palmas', 'Ele gosta de plateia', 'nome', '{1} faz uma reverência só para o bando. É a pior sensação do inverno.', -2]
  }],
  // Festas dos portos: [cultura, 'festa', título, regiões, anfitrião, { sinal, a: ajudar com o que falta, b: entrar na festa }]
  [0, 'festa', 'Noite dos Cascos Pintados', ['East Blue'], 'Ademar Pacheco', {
    sinal: 'Os botes subiram para a areia e ganham listra nova, azul e branca. Tem sardinha na brasa e um acordeão que erra sempre a mesma nota. {1} olha, triste, para o barco mais velho: acabou a tinta vermelha.',
    a: ['Dar a tinta vermelha do paiol', 'Sobra menos para o casco do bando', 'casco', 'O barco velho fica escandaloso. {1} pinta também o nariz do contramestre.', 1],
    b: ['Pintar com eles até tarde', 'Assobiar perto da calafetagem dá azar e custa rodada', '', 'Alguém do bando assobia. A doca inteira pede rum.', 1, 'alegria']
  }],
  [0, 'festa', 'Colheita da Laranja Salgada', ['East Blue'], 'Nestor Motta', {
    sinal: 'As ruas estão laranja: bandeira, casca, criança. Batem tambor em barril vazio. No morro, um carro de fruta quebrou o eixo, e {1} senta em cima do último cesto para que não role.',
    a: ['Descer os cestos no ombro', 'O morro é comprido', 'dia', 'Descem trinta cestos e {1}, que torceu o pé de tanto rir. Pagam em bolo.', 1],
    b: ['Dançar a colheita', 'Casca vai no cesto, nunca no mar', '', 'O cozinheiro joga uma casca na água, e uma senhora de noventa anos lhe dá uma bronca que ele merece.', 1, 'alegria']
  }],
  [1, 'festa', 'Feira do Papel Seco', ['North Blue'], 'Hideo Tanaka', {
    sinal: 'Folhas brancas balançam em varais entre os telhados, e a cidade parece um navio de muitas velas. O vento está virando. {1} olha para o varal mais alto e depois para os joelhos.',
    a: ['Subir e recolher o varal antes do vento', 'Telhado de palha e papel molhado', 'ferida', 'Nenhuma folha se perde. {1} põe um curativo de papel no cotovelo do capitão, dobrado em forma de garça.', 1],
    b: ['Comer bolinho e olhar os pincéis', 'Mão molhada não encosta em folha', '', 'Um menino escreve o nome do bando num papel e pendura para secar com os outros.', 1, 'alegria']
  }],
  [1, 'festa', 'Noite das Pontes Iluminadas', ['North Blue'], 'Yoko Hayashi', {
    sinal: 'Lanternas descem por cordas debaixo dos arcos da ponte, e o gelo devolve cada uma. Cantam baixo. {1} mexe um caldo que não ferve: o carvão molhou.',
    a: ['Trazer carvão seco do navio', 'O fogão do bando vai sentir falta', 'comida', 'O caldo ferve, e a ponte inteira faz fila. {1} serve o bando primeiro e o dobro.', 1],
    b: ['Atravessar a ponte cantando', 'Moeda na água perto das cordas dá multa', '', 'Ninguém a bordo sabia a letra. No último arco, sabem o refrão.', 1, 'alegria']
  }],
  [2, 'festa', 'Troca das Tiras de Outono', ['West Blue'], 'Otoniel Prado', {
    sinal: 'Tiras novas, brancas e vermelhas, cobrem os beirais, e as velhas queimam num braseiro só. {1} toca o sino de bronze e erra a conta, porque o vento levou um maço de tiras rua abaixo.',
    a: ['Correr atrás das tiras', 'Elas gostam de telhado e de poça', 'dia', 'Voltam todas, menos uma, que ficou colada na proa do navio. {1} diz para deixar.', 1],
    b: ['Comer pão com mel no braseiro', 'Tira velha não é lembrança de viagem', '', 'Cada um joga no fogo um papel com uma coisa ruim. O fogo muda de cor duas vezes.', 1, 'alegria']
  }],
  [2, 'festa', 'Vigília das Cem Velas', ['West Blue'], 'Odete Vasconcelos', {
    sinal: 'Velas gordas de sal enfileiradas no quebra-mar, uma para cada um que não voltou. O coro canta baixo. {1} conta de novo: faltam pavios para as últimas vinte.',
    a: ['Trançar pavio com a corda do navio', 'Corda boa vai fazer falta no casco', 'casco', 'Vinte velas a mais. {1} pergunta ao capitão se quer acender uma por alguém.', 1],
    b: ['Ficar até a última vela', 'Ninguém fala alto nem acende cachimbo', '', 'A última apaga com o sol. O bando volta ao navio em silêncio, e é um silêncio bom.', 1, 'alegria']
  }],
  [3, 'festa', 'Feira das Capas Costuradas', ['Grand Line'], 'Odair Mesquita', {
    sinal: 'Bandeiras vão de uma torre à outra, e páginas viram sozinhas no vento. Um violino acompanha. {1} espera, de agulha na mão, dois caixotes de cola que ainda estão no trapiche.',
    a: ['Carregar os caixotes ladeira acima', 'Cola fresca pega em tudo', 'dia', '{1} costura o diário de bordo do capitão numa capa nova. Tem uma mão do contramestre marcada nela.', 1],
    b: ['Passear entre as bancas', 'Não se dobra a ponta da página', '', 'O bando sai com pão de mel e um livro sobre patos, que ninguém lembra de ter comprado.', 1, 'alegria']
  }],
  [3, 'festa', 'Noite dos Fornos Abertos', ['South Blue'], 'Iolanda Bastos', {
    sinal: 'Canela e baunilha descem até a água. Todos os fornos da vila estão abertos, e a roda canta. No moinho, a pá travou na hora da última fornada. {1} dá um tapa nela, sem resultado.',
    a: ['Consertar a pá do moinho', 'A pá destrava de repente', 'ferida', 'Destrava de repente. O capitão gira meia volta com ela, e a roda aplaude achando que é dança.', 1],
    b: ['Aceitar o primeiro pão', 'Recusar pão partido à mão é ofensa', '', 'O bando não recusa nenhum. Dormem todos sentados.', 1, 'alegria']
  }],
  [4, 'festa', 'Maré das Lanternas Brancas', ['East Blue'], 'Shinji Matsuda', {
    sinal: 'Lanternas brancas descem com a maré até o farol, sem pressa, como gente saindo de uma visita. {1} toca uma sineta para cada uma. Na mesa ao lado sobram papel e nomes, e falta bambu.',
    a: ['Buscar bambu na mata', 'A mata fica longe do cais', 'dia', 'O último nome vai para a água já de madrugada. {1} dá ao bando um chá que esperou por eles.', 1],
    b: ['Soltar uma lanterna', 'Não se pesca lanterna acesa', '', 'O capitão escreve um nome e não mostra a ninguém. Ninguém pergunta.', 1, 'alegria']
  }],
  [4, 'festa', 'Dia do Aço Limpo', ['North Blue'], 'Chiyo Aoki', {
    sinal: 'Mesas na rua, e em cada uma alguém limpa uma lâmina: espada, faca de peixe, tesoura de avó. {1} enrola um punho de seda e para no meio. Acabou o índigo.',
    a: ['Achar índigo com os barqueiros', 'Barqueiro sabe quando se precisa', 'moedas', '{1} termina o punho, vira o rosto e finge que foi o vento.', 1],
    b: ['Sentar e limpar as armas do bando', 'Ponta de lâmina nunca para o vizinho', '', 'Ao lado, um velho limpa uma espada sem fio. Diz que é a melhor que já teve.', 1, 'alegria']
  }],
  [5, 'festa', 'Feira do Peso Limpo', ['East Blue'], 'Célio Furtado', {
    sinal: 'Balanças polidas e fitas azuis. Hoje ninguém rouba no peso, ou pelo menos ninguém confessa. {1} apalpa os bolsos pela quarta vez: sumiu o peso menor da balança mestra.',
    a: ['Procurar o peso pela feira', 'Todo mundo tem um palpite', 'dia', 'Está no bolso de um menino, que queria saber quanto pesa um segredo. {1} deixa ele pesar.', 1],
    b: ['Pesar alguma coisa inútil', 'Moeda raspada aqui sai caro', '', 'O bando descobre que o chapéu do capitão pesa mais que o gato do navio vizinho.', 1, 'alegria']
  }],
  [5, 'festa', 'Noite das Fichas de Lata', ['West Blue'], 'Mônica Braga', {
    sinal: 'Hoje o prêmio é ficha de lata e milho com manteiga. Tem braço de ferro e corrida de saco. {1} põe pano molhado na testa de um campeão de saco e pergunta se alguém tem gelo.',
    a: ['Trazer o gelo da despensa', 'O peixe do bando vai reclamar', 'comida', 'O gelo resolve três galos e uma briga de casal.', 1],
    b: ['Entrar na corrida de saco', 'Sem arma e sem poder no pátio', '', 'O capitão cai na segunda passada. A criança que ganha oferece uma revanche.', 1, 'alegria']
  }],
  [6, 'festa', 'Florada da Cerca Roxa', ['South Blue'], 'Fátima Bezerra', {
    sinal: 'A cerca floriu toda na mesma noite, e a vila cheira a roxo. Abelhas trabalham sem olhar para ninguém. {1} cutuca a terra seca do canteiro do cais e balança a cabeça.',
    a: ['Carregar adubo da serra', 'É adubo', 'dia', 'O cheiro acompanha o bando até a noite. {1} pendura um ramo na proa, contra o que anda no escuro.', 1],
    b: ['Beber chá de flor na varanda', 'Galho não se arranca sem pedir', '', 'O bando pede um galho. {1} manda escolher, e a escolha leva uma hora.', 1, 'alegria']
  }],
  [6, 'festa', 'Colheita do Pêssego de Ouro', ['South Blue'], 'Eurico Rocha', {
    sinal: 'Pêssegos abertos secam ao sol em cima de esteiras, e a praça parece um mapa de ilhas. Uma escada de colheita perdeu dois degraus. {1} sobe nela assim mesmo, e a vila fecha os olhos.',
    a: ['Pregar os degraus que faltam', 'Com ele em cima', 'casco', 'Tábua do navio, prego da vila. {1} nem desceu. Joga dois pêssegos na cabeça do bando, em agradecimento.', 1],
    b: ['Virar pêssego na esteira', 'Caroço não vai no fogo, e de noite não se assobia', '', 'Ninguém sabe quantos o bando virou, nem quantos comeu.', 1, 'alegria']
  }],
  [7, 'festa', 'Lavagem do Tablado', ['East Blue'], 'Heber Dias', {
    sinal: 'A ilha inteira esfrega o tablado das lutas com água do mar. {1} comanda de vassoura em punho e não poupa canela suja. Limpo o chão, falta a cal para refazer as linhas.',
    a: ['Buscar cal no armazém', 'O armazém cobra preço de festa', 'moedas', '{1} risca a linha de olho fechado, reta. Deixa o capitão riscar a outra. Fica torta, e ele a mantém.', 1],
    b: ['Esfregar junto', 'De bota, não', '', 'Alguém sobe de bota. A vassourada se ouve no porto.', 1, 'alegria']
  }],
  [7, 'festa', 'Corrida das Escadas de Nuvem', ['Ilhas do Céu'], 'Yara Fonseca', {
    sinal: 'Bandeiras amarelas marcam uma escada que não termina. O sino bate, e todos sobem respirando no mesmo tempo. {1} ficou para trás, com a sandália arrebentada na mão.',
    a: ['Fazer uma tira nova com couro da vela', 'A vela vai sentir', 'casco', '{1} larga por último e chega em segundo. Perde para uma avó.', 1],
    b: ['Subir também', 'Pular degrau é trapaça', '', 'O capitão chega no topo sem fala. A vista responde por ele.', 1, 'alegria']
  }],
  [8, 'festa', 'Noite das Botas Secas', ['North Blue'], 'Geraldo Siqueira', {
    sinal: 'Dezenas de botas em volta das fogueiras, e os donos descalços na pedra. Aqui não se conta batalha hoje, só receita. {1} olha os recrutas novos: a lenha deles acabou.',
    a: ['Trazer lenha do navio', 'Tábua boa também queima', 'casco', 'Os recrutas esticam os pés. {1} costura a correia do capitão sem perguntar se ele quer.', 1],
    b: ['Tirar as botas', 'Cicatriz de veterano não é assunto', '', 'Trocam receita de feijão. Ninguém fala da guerra. O cheiro é terrível.', 1, 'alegria']
  }],
  [8, 'festa', 'Dia do Lampião Limpo', ['North Blue'], 'Gervásio Caldas', {
    sinal: 'Todos os lampiões da mina, polidos, pendem acesos no arco da entrada, e um fica apagado. Quem passa bate um ferro na trave. {1} procura o pavio que falta nos bolsos de todo mundo.',
    a: ['Desfiar uma corda para o pavio', 'É corda do navio', 'casco', 'O lampião pega. {1} diz o nome de quem o usava e bate o ferro duas vezes.', 1],
    b: ['Bater ferro na trave e entrar', 'Quem entra sem bater volta', '', 'A sopa é grossa, e a cantoria é seca. No terceiro verso o bando já canta no tempo certo.', 1, 'alegria']
  }],
  [9, 'festa', 'Feira da Peça Sobressalente', ['South Blue'], 'Júlio Braga', {
    sinal: 'Molas, pinos e rodas dentadas em cima de lona, tudo brilhando. Um menino toca música com chaves de boca. O torno de {1} canta desafinado: falta óleo fino.',
    a: ['Dar o óleo do leme', 'O leme vai ranger até o próximo porto', 'casco', 'O torno se cala, satisfeito. {1} aperta o leme do navio de graça, e ele range menos que antes.', 1],
    b: ['Garimpar entre as bancas', 'Parafuso no chão não é lixo', '', 'O contramestre compra uma peça que ninguém sabe o que é. Dorme com ela.', 1, 'alegria']
  }],
  [9, 'festa', 'Noite do Giz na Praça', ['South Blue'], 'Arlete Sampaio', {
    sinal: 'A praça está coberta de desenho de giz, e só se anda na ponta dos pés. Nenhum círculo funciona: hoje é proibido. {1} consola um menino cujo brinquedo de corda perdeu a mola.',
    a: ['Procurar uma mola na sucata do porão', 'Tem muita sucata', 'dia', 'O brinquedo anda em círculos e atropela o pé do capitão. O menino acha perfeito.', 1],
    b: ['Desenhar alguma coisa', 'Bota nenhuma pisa em desenho', '', 'O bando desenha o navio. Uma menina corrige o mastro, com paciência.', 1, 'alegria']
  }],
  [10, 'festa', 'Dia da Rede Nova', ['East Blue'], 'Terezinha Cruz', {
    sinal: 'Redes lavadas fazem túneis de sombra na areia, e as crianças moram neles por um dia. {1} ensina um nó vermelho a quem passar. O neto dela faz pulseira de concha, e a linha está no fim.',
    a: ['Desfiar uma bandeira velha para dar linha', 'Bandeira também é vela', 'casco', 'Vinte pulseiras com fio da bandeira do bando. {1} amarra a do capitão com três nós.', 1],
    b: ['Aprender o nó vermelho', 'Mão de luva não se aponta', '', 'Ninguém acerta. {1} diz que está lindo, e desmancha.', 1, 'alegria']
  }],
  [10, 'festa', 'Noite da Lanterna Verde', ['Grand Line'], 'Eliane Lacerda', {
    sinal: 'Lanternas de vidro verde nas varandas, e alguém lê em voz alta no pátio. Hoje festejam quem passou a primeira estação sem se esconder. {1} raspa o fundo da caixa de giz.',
    a: ['Dar o giz da mesa de cartas', 'A próxima rota vai a olho', 'dia', '{1} escreve no quadro o nome de quem chegou este ano. Tem um espaço no fim, e ela deixa.', 1],
    b: ['Sentar e ouvir a leitura', 'Aqui não se anota nome', '', 'É a história de um peixe que não sabia nadar. O contramestre pede para repetirem o fim.', 1, 'alegria']
  }],
  [11, 'festa', 'Noite dos Postes Novos', ['West Blue'], 'Edson Barcellos', {
    sinal: 'Todos os postes acendem de uma vez, e a cidade faz um som de surpresa, como todo ano. Tem castanha no cone de papel. {1}, no alto da escada, mostra a lata de graxa vazia.',
    a: ['Subir com a graxa do cabrestante', 'O cabrestante vai emperrar', 'casco', 'O último poste acende. De cima da escada, {1} mostra ao capitão a cidade que ele cuida.', 1],
    b: ['Andar pela rua iluminada', 'Longe das válvulas, sem fósforo', '', 'Pela primeira vez no West Blue, o bando volta ao navio sem olhar para trás.', 1, 'alegria']
  }],
  [11, 'festa', 'Feira das Capas Secas', ['West Blue'], 'Norma Seixas', {
    sinal: 'Varais de capas pretas brilham na garoa como uma reunião de gente magra. Cheira a caldo de cebola. {1} espera, de tesoura na mão, uma caixa de lona presa no trapiche.',
    a: ['Carregar a caixa até a loja', 'Lona molhada pesa o dobro', 'dia', '{1} remenda as capas do bando e devolve ao capitão um botão que ele nem sabia ter perdido.', 1],
    b: ['Experimentar capas', 'Bota pingando fica na porta', '', 'Todos ficam misteriosos por dez minutos. O cozinheiro não quer tirar.', 1, 'alegria']
  }]
]);

/** O que o jornal conta do bando num marco. Assistir não é notícia. */
const CULTURE_ACT_NEWS = freezeDeep({ ajudar: 'foi visto ajudando', atrapalhar: 'foi visto no meio da confusão', lucrar: 'foi visto vendendo na porta' });

/** Como a cena abre cada escolha de marco, antes do que acontece depois. */
const CULTURE_ACT_OUTCOMES = freezeDeep({
  ajudar: '{cap} arregaça as mangas antes que alguém peça.', atrapalhar: '{cap} espera o cais esvaziar.',
  lucrar: '{cap} faz as contas e gosta do resultado.', assistir: '{cap} acha um lugar com boa vista e fica quieto.'
});

const CULTURE_ACTS = freezeDeep(['ajudar', 'atrapalhar', 'lucrar', 'assistir']);

const CULTURE_MILESTONES = freezeDeep(CULTURE_MILESTONE_ROWS.map(([culture, n, title, region, figures, t]) => ({ key: culture + '-' + n, culture, n, title, region, figures, t })));

const CULTURE_EVENTS = freezeDeep(CULTURE_EVENT_ROWS.map(([culture, scope, title, regions, who, t], i) => ({
  id: 'EVC-' + String(i + 1).padStart(3, '0'), culture, scope, title, regions,
  figures: Array.isArray(who) ? who : [(NPC_BANK.find(e => e.common && e.name === who) || {}).id || ''], t
})));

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
    const all = islandsOfRegion(m.region).filter(i => !i.rumorOnly);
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

/** Lê a mini-linguagem de efeitos ("shock:guerra:5 people:fac-mn:3 fora:CAN-X"). Pura. */
function parseCultureFx(fx) {
  return String(fx || '').split(/\s+/).filter(Boolean).map(part => {
    const [op, a, b] = part.split(':');
    if (op === 'pact') { const [x, y] = a.split('|'); return { op, a: x, b: y }; }
    if (op === 'fora' || op === 'ferido') return { op, id: a };
    if (op === 'shock') return { op, kind: a, severity: Number(b) };
    if (op === 'heat' || op === 'people') return { op, fac: a, delta: Number(b) };
    return { op };
  });
}

/**
 * Confere os dados das culturas: contagens, figuras, regiões, preços, efeitos e texto sem número nem código.
 * @returns {{ok: boolean, milestones: number, events: number, festas: number, issues: string[]}}
 */
function cultureDataIntegrity() {
  const issues = [];
  const facs = new Set(FACTION_SHEETS.map(s => s.id));
  const OPS = ['shock', 'heat', 'people', 'pact', 'fora', 'ferido', 'paz', 'paga', 'alegria'];
  const fxOk = (where, fx) => parseCultureFx(fx).forEach(e => {
    if (!OPS.includes(e.op)) issues.push(where + ': efeito desconhecido ' + e.op);
    [e.fac, e.a, e.b].filter(Boolean).forEach(f => { if (!facs.has(f)) issues.push(where + ': facção desconhecida ' + f); });
    if (e.id && !npcBankById(e.id)) issues.push(where + ': figura desconhecida ' + e.id);
    if (e.op === 'shock' && (!ECONOMY_TUNING.conflictKinds.includes(e.kind) || !(e.severity > 0))) issues.push(where + ': choque inválido');
    if ((e.op === 'heat' || e.op === 'people') && !e.delta) issues.push(where + ': efeito vazio ' + e.op);
  });
  const textOk = (where, text, figures) => {
    if (!text || typeof text !== 'string') { issues.push(where + ': texto vazio'); return; }
    (text.match(/\{[^}]*\}/g) || []).forEach(tok => { if (tok !== '{ilha}' && !figures[Number(tok.slice(1, -1)) - 1]) issues.push(where + ': marcador sem dono ' + tok); });
    const bare = text.replace(/\{[^}]*\}/g, '');
    if (/\d/.test(bare)) issues.push(where + ': número na prosa');
    if (/\b(rank|missão|objetivo|NPC|CAN-)\b/i.test(bare)) issues.push(where + ': palavra de sistema na prosa');
    if (/—/.test(bare)) issues.push(where + ': travessão');
  };
  const optionOk = (where, o, figures, paid) => {
    [0, 1, paid ? 3 : 2].forEach(i => textOk(where, o[i], figures));
    if (paid && !Object.prototype.hasOwnProperty.call(CULTURE_COSTS, o[2])) issues.push(where + ': preço desconhecido ' + o[2]);
  };
  const common = (where, x) => {
    x.figures.forEach(id => { if (!npcBankById(id)) issues.push(where + ': figura desconhecida ' + id); });
    textOk(where, x.t.sinal, x.figures);
  };
  CULTURES.forEach((_c, c) => {
    const list = CULTURE_MILESTONES.filter(m => m.culture === c);
    const want = c === 0 ? 0 : 6;
    if (list.length !== want || list.some((m, i) => m.n !== i + 1)) issues.push('cultura ' + c + ': marcos fora da ordem');
    ['local', 'local', 'local', 'regional', 'regional', 'raro', 'festa', 'festa'].forEach((scope, i, all) => {
      if (CULTURE_EVENTS.filter(e => e.culture === c && e.scope === scope).length !== all.filter(s => s === scope).length) issues.push('cultura ' + c + ': eventos ' + scope);
    });
  });
  CULTURE_MILESTONES.forEach(m => {
    const w = 'marco ' + m.key;
    common(w, m);
    if (!REGION_DIFFICULTY.regions[m.region]) issues.push(w + ': região inválida');
    if (m.t.at && !ALL_ISLANDS.some(i => i.code === m.t.at && regionOfPlace(i) === m.region)) issues.push(w + ': ilha fixa fora da região');
    textOk(w, m.t.boato, m.figures);
    if ((m.n > 1) !== (Array.isArray(m.t.antes) && m.t.antes.length === 2)) issues.push(w + ': elo com o marco anterior');
    (m.t.antes || []).forEach(x => textOk(w, x, m.figures));
    ['melhor', 'padrao', 'pior'].forEach(k => { textOk(w, m.t[k][0], m.figures); fxOk(w, m.t[k][1]); });
    ['ajudar', 'atrapalhar'].forEach(k => optionOk(w + ' ' + k, m.t[k], m.figures, true));
    optionOk(w + ' lucrar', m.t.lucrar, m.figures, false);
    m.t.assistir.forEach(x => textOk(w, x, m.figures));
  });
  CULTURE_EVENTS.forEach(e => {
    const w = 'evento ' + e.id;
    common(w, e);
    if (e.regions.some(r => !REGION_DIFFICULTY.regions[r])) issues.push(w + ': região inválida');
    ['a', 'b', 'c'].filter(k => e.t[k]).forEach(k => {
      optionOk(w + ' ' + k, e.t[k], e.figures, true);
      if (!(Math.abs(e.t[k][4]) <= 2)) issues.push(w + ': laço fora da escala');
      fxOk(w, e.t[k][5]);
    });
  });
  if (CULTURE_TIES.some((row, i) => row.length !== CULTURES.length - 1 - i || /[^acdex]/.test(row))) issues.push('laços entre culturas incompletos');
  return {
    ok: issues.length === 0, milestones: CULTURE_MILESTONES.length,
    events: CULTURE_EVENTS.filter(e => e.scope !== 'festa').length, festas: CULTURE_EVENTS.filter(e => e.scope === 'festa').length, issues
  };
}
