// O que o motor precisa saber de cada raça do códex (docs/lore/codex/culturas/*/racas.md).
// O texto mora no códex; aqui fica a regra de cada uma, pelo código da ficha, nunca pelo nome.
// Só corpo e vida: tamanho, fôlego, água, resistência e como o mundo trata. Nenhum dom de nascença, sangue ou destino.
// Cada vantagem e cada desvantagem vem de uma frase da ficha. O humano é a medida: não ganha nem perde nada.
// - name: como a ficha do capitão chama; look: o corpo, para a ficha e para o pedido de imagem; good/bad: o que o jogador lê.
// - hp: vida em % a mais ou a menos. swim: 'bem', 'comum' ou 'mal'. food: comida a mais por dia no mar.
// - base, grounds e skies: os mesmos campos de BATTLE_GROUNDS.mods (02), sempre, num lugar ou num tempo. breath negativo poupa fôlego.
// - clearSight: tempo em que observar não demora. elem: quanto entra do golpe de cada elemento (menos de 1 = aguenta melhor).
// - prices: preço no mercado por região (rest = nas outras). meet: ofícios que recebem bem ou mal na primeira vez.
// - lines: o porto reagindo à raça. {cap} = capitão. at: só nestas regiões.

const NEUTRA = { hp: 0, swim: 'comum', food: 0, base: {}, grounds: {}, skies: {}, clearSight: [], elem: {}, prices: {}, meet: { likes: [], dislikes: [] } };

export const RACA_PADRAO = 'COR-RAC-01';

const REGRAS = {
  'COR-RAC-01': { name: 'Humano', look: 'porte médio, pele curtida de sal, mãos calejadas de cabo', good: 'Serve em qualquer lugar', bad: 'Não se destaca em nenhum', rules: {}, lines: [] },
  'COR-RAC-02': {
    name: 'Coralino', look: 'ombros largos, peito em barril, pele lisa azul-cinza, escamas miúdas nos antebraços, guelras atrás do maxilar e membranas entre os dedos',
    good: 'Nada como peixe e aguenta golpe de água', bad: 'Calor e frio cansam mais, fogo dói mais e o porto cobra um pouco a mais',
    rules: {
      swim: 'bem', skies: { calor: { breath: 2 }, frio: { breath: 2 } }, elem: { agua: 0.9, fogo: 1.1 },
      prices: { rest: 1.05, 'Ilha dos Homens-Peixe': 0.92 }, meet: { likes: ['pescador'], dislikes: ['guarda_cais'] }
    },
    lines: [
      { text: 'Um capataz mede os ombros de {cap}, elogia, e só depois pergunta quanto sairia para desencalhar uma âncora.' },
      { text: 'O dono da pensão tem quarto seco para {cap}. O preço dobra no meio da frase, e ele nem fica vermelho.' },
      { text: 'Um capitão velho troca de lado na rua quando vê as guelras de {cap}. O cachorro dele não troca, e abana o rabo.' }
    ]
  },
  'COR-RAC-03': {
    name: 'Alado de Barlavento', look: 'silhueta leve, ossos finos e um par de asas emplumadas curtas nas costas, branco-sal com pontas cinza',
    good: 'Esquiva melhor com vento e no convés', bad: 'Menos vida; chuva e calor pesam nas asas',
    rules: {
      hp: -5, skies: { vento: { esquiva: 6 }, chuva: { breath: 2 }, calor: { breath: 2 } }, grounds: { conves: { esquiva: 6 } }, elem: { vento: 0.9, agua: 1.1 },
      prices: { 'Ilhas do Céu': 0.92 }, meet: { likes: ['faroleiro'], dislikes: ['contrabandista'] }
    },
    lines: [
      { text: 'Um feirante pergunta se as asas de {cap} são de verdade. Pergunta de novo, mais baixo, quanto vale uma pena.' },
      { text: 'Três crianças seguem {cap} pela rua batendo os braços. A menor quase convence.' },
      { text: 'Um remador pergunta a {cap} se a rajada vira. {cap} olha para cima, responde, e o homem muda a vela sem discutir.', at: ['Ilhas do Céu'] }
    ]
  },
  'COR-RAC-04': {
    name: 'Pelamar', look: 'focinho curto, orelhas alertas no alto da cabeça, corpo coberto de pelo denso cinza-rajado e garras curtas e grossas',
    good: 'Enxerga na neblina e aguenta golpe de raio', bad: 'Calor cansa bem mais, e golpe de água dói mais',
    rules: {
      skies: { neblina: { esquiva: 5, engano: 5 }, calor: { breath: 3 } }, clearSight: ['neblina'], elem: { raio: 0.9, agua: 1.1 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['ferreiro'] }
    },
    lines: [
      { text: 'Um bêbado estica a mão para a orelha de {cap}. O estalo joga a mão de volta, e o bêbado pede desculpa para o poste.' },
      { text: 'Um mestre de convés pergunta se {cap} faz vigia de noite. Paga bem, diz ele, e olha para as orelhas.' },
      { text: 'Uma senhora oferece peixe a {cap} e tenta não fazer a voz que se faz para gato. Não consegue.' }
    ]
  },
  'COR-RAC-05': {
    name: 'Gigante das Correntes', look: 'ossatura descomunal, o dobro da altura de uma pessoa comum, antebraços grossos como mastro, peito fundo e maxilar quadrado',
    good: 'Mais vida', bad: 'Alvo grande: esquiva pior, e come mais no mar',
    rules: { hp: 6, food: 1, base: { esquiva: -5 }, grounds: { ruina: { esquiva: -3 } }, meet: { likes: ['estivador', 'taberneiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O dono da venda abre a carteira quando a sombra de {cap} entra na rua. Depois {cap} chega perto da ponte, e ele corre para fechar a ponte.' },
      { text: 'Um marinheiro de farda oferece a {cap} um alvará, um soldo e uma bota do tamanho certo. A bota não existe, mas ele promete.' },
      { text: 'A taverna arrasta três bancos para {cap} sentar. Sobra um pouco de {cap} dos dois lados.' }
    ]
  },
  'COR-RAC-06': {
    name: 'Frestante', look: 'gente miúda que não passa do joelho de um adulto, orelhas finas e pontudas, polegares largos e pele cor de oliva',
    good: 'Difícil de acertar e enxerga no escuro', bad: 'Menos vida, e o convés que balança derruba',
    rules: { hp: -5, base: { esquiva: 4 }, grounds: { conves: { esquiva: -6 } }, clearSight: ['noite'], meet: { likes: ['carpinteiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um marinheiro conta que o rato do porto agora rouba até prego. {cap} concorda, muito sério, do lado do joelho dele.' },
      { text: 'Alguém deixou uma xícara de caldo na amurada do cais, sem bilhete. {cap} sabe para quem é.' },
      { text: 'O balconista procura quem chamou. Olha para a porta, olha para o teto, e {cap} bate de novo na madeira do balcão.' }
    ]
  },
  'COR-RAC-07': {
    name: 'Vergueiro', look: 'corpo esguio, braços bem mais longos que o tronco com uma dobra a mais no antebraço, ombros estreitos e dedos compridos',
    good: 'Alcança mais longe para usar o lugar e se firma no convés', bad: 'Menos vida; braço longo atrapalha em lugar apertado',
    rules: { hp: -3, base: { ambiente: 4 }, grounds: { conves: { esquiva: 6 }, ruina: { esquiva: -6 }, mata: { esquiva: -4 } }, meet: { likes: ['carpinteiro'], dislikes: ['tecelao'] } },
    lines: [
      { text: 'Um dono de estaleiro oferece a {cap} o posto de mestre de enxárcia antes de dizer bom dia.' },
      { text: 'O alfaiate mede o braço de {cap}, anota, mede de novo e risca a primeira conta. Resmunga alguma coisa sobre tecido.' },
      { text: '{cap} aponta uma placa e derruba o copo da mesa vizinha. O copo já estava vazio, e o dono dele também.' }
    ]
  },
  'SEL-RAC-01': {
    name: 'Humano das Pontes', look: 'estatura mediana, mãos marcadas de tinta e remo, lenço oleado no bolso',
    good: 'Fecha acordo com mais jeito', bad: 'Enxerga pior no escuro e na neblina',
    rules: { base: { voz: 3 }, skies: { noite: { esquiva: -4 }, neblina: { esquiva: -4 } }, meet: { likes: ['barqueiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O guarda pede papel carimbado. {cap} tem papel e não tem carimbo, e os dois passam um minuto olhando para o papel.' },
      { text: '{cap} bate duas vezes na madeira antes de atravessar a ponte. A mulher que vem do outro lado faz igual, e as duas mãos se cumprimentam.' }
    ]
  },
  'SEL-RAC-02': {
    name: 'Brumano', look: 'pele clara e fria em cinza-pérola, escamas miúdas nos antebraços, fendas branquiais atrás do maxilar e membrana transparente sobre os olhos',
    good: 'Nada bem, enxerga na neblina e não sente o frio', bad: 'Calor cansa bem mais, e fogo dói mais',
    rules: {
      swim: 'bem', skies: { frio: { breath: -3 }, calor: { breath: 4 } }, clearSight: ['neblina'], elem: { agua: 0.9, fogo: 1.15 }, prices: { rest: 1.03 }, meet: { likes: ['barqueiro'], dislikes: ['ambulante'] }
    },
    lines: [
      { text: 'Um barqueiro pergunta a {cap} onde está o recife. {cap} cheira o ar e aponta, e o barqueiro agradece como se fosse mapa.' },
      { text: 'A dona do banho cobra caro pela água doce e fica olhando o pescoço de {cap}. O olhar não tem desconto.' },
      { text: 'Um mercador fecha negócio com todo mundo da fila. Com {cap}, que não pisca, ele prefere à vista.' }
    ]
  },
  'SEL-RAC-03': {
    name: 'Casulino', look: 'figura magra e seca, pele cor de palha queimada com marcas claras em forma de favo, anéis rígidos nos ombros e gomos de bambu presos na manga',
    good: 'Mais vida, e a colônia avisa no escuro', bad: 'Vento e mar aberto cansam mais, e fogo dói mais',
    rules: {
      hp: 4, skies: { vento: { breath: 2 } }, grounds: { conves: { breath: 1 } }, clearSight: ['noite'], elem: { fogo: 1.15 }, meet: { likes: ['escriba'], dislikes: ['taberneiro'] }
    },
    lines: [
      { text: 'Um gomo de bambu arranha por dentro da capa de {cap}. O banco ao lado fica vago, e depois o banco ao lado desse.' },
      { text: 'Um artesão de papel paga uma bebida a {cap} para saber se a traça do depósito é das boas. Não é.' },
      { text: '{cap} para no meio de uma frase para ouvir uma asa. Quem conversava espera, por educação, e depois por medo.' }
    ]
  },
  'SEL-RAC-04': {
    name: 'Argilense', look: 'tronco firme, pele terrosa em ocre e tijolo seco, placas ásperas nos joelhos, cotovelos e nas costas das mãos',
    good: 'Mais vida, e o calor não cansa', bad: 'Afunda na água, e o frio trava as juntas',
    rules: {
      hp: 4, swim: 'mal', skies: { calor: { breath: -4 }, frio: { breath: 3 }, chuva: { breath: 2 } }, elem: { terra: 0.9, agua: 1.15 }, meet: { likes: ['carpinteiro'], dislikes: ['pescador'] }
    },
    lines: [
      { text: 'Um mestre de obra bate no ombro de {cap}, ouve o som e oferece trabalho num muro.' },
      { text: '{cap} testa o assoalho com o calcanhar antes de entrar. O dono da casa olha para o assoalho, ofendido, e depois olha de novo, preocupado.' },
      { text: 'O queixo de {cap} bate com o frio. Um estivador pergunta se é código, e a doca inteira ri.', at: ['North Blue'] }
    ]
  },
  'SEL-RAC-05': {
    name: 'Anilado', look: 'ossatura fina, postura ereta e linhas naturais cor de anil nos pulsos, na clavícula e atrás das orelhas',
    good: 'Lê o inimigo mesmo no escuro e na neblina', bad: 'Menos vida: pancada direta entra fundo',
    rules: { hp: -4, base: { engano: 2 }, clearSight: ['noite', 'neblina'], meet: { likes: ['escriba'], dislikes: ['contrabandista'] } },
    lines: [
      { text: 'Um homem reconhece os riscos azuis na manga de {cap}, dobra o contrato e lembra que deixou o fogo aceso.' },
      { text: 'Um escriba pede a {cap} para passar o dedo num papel. {cap} passa, faz que não com a cabeça, e o escriba chama alguém.' },
      { text: 'Alguém derrama tinta na mesa. {cap} olha para a mancha do jeito que outros olham para sangue.' }
    ]
  },
  'SEL-RAC-06': {
    name: 'Garapeno', look: 'corpo baixo e esguio, braços compridos, dedos longos com almofadas ásperas e pele lisa oliva acinzentada',
    good: 'Firme no chão molhado e na mata, e aguenta golpe de água', bad: 'Menos vida, e o calor seco cansa mais',
    rules: { hp: -4, skies: { chuva: { esquiva: 8 }, calor: { breath: 3 } }, grounds: { mata: { esquiva: 5 } }, elem: { agua: 0.9 }, meet: { likes: ['pescador', 'tecelao'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'Um pescador entrega a {cap} uma rede rasgada sem dizer nada. {cap} acha o furo no escuro, e aí ele diz obrigado.' },
      { text: 'O guarda do cais recolhe a lanterna e tranca o cordame quando {cap} passa. Depois conta as lanternas.' },
      { text: '{cap} descansa de cócoras em cima de um poste fino. Um menino tenta igual no poste ao lado e aprende uma coisa sobre postes.' }
    ]
  }
};

const E_RACA = /^[A-Z]{3}-RAC-\d{2}$/;
/** Primeira frase de um texto, curta. */
const frase = (t, max = 200) => { const f = (String(t || '').match(/^[^.!?]+[.!?]?/) || [''])[0].trim(); return f.length > max ? f.slice(0, max).replace(/\s+\S*$/, '') + '…' : f; };

/** Nome no singular a partir do título do códex ("Basaltinos" vira "Basaltino"; "Humanos das Serras" vira "Humano das Serras"). */
const singular = t => String(t || '').replace(/^(\S+?)(?:ões)(\b)/, '$1ão$2').replace(/^(\S+?[aeiouáéíóú])s(\b)/i, '$1$2').replace(/^(\S+?)es(\b)/, '$1$2');

/** A cultura da raça, pela linha de meta do códex, sem o nome da obra entre parênteses. */
function cultura(e) {
  const c = e.cultura || (String(e.texto || '').match(/cultura:\s*([^·`\n]+)/) || [])[1] || '';
  return String(c).replace(/\s*\(.*$/, '').trim();
}

/** Raça das culturas que ainda não tem regra: neutra, com texto do próprio códex. */
function semRegra(e) {
  return { name: singular(e.titulo || e.nome || e.id), look: frase(linha(e.texto, 'Corpo'), 220), good: frase(linha(e.texto, 'Forças')), bad: frase(linha(e.texto, 'Fraquezas')), rules: {}, lines: [] };
}

const linha = (texto, rotulo) => ((texto.match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm')) || [])[1] || '').trim();

/**
 * Junta o texto do códex com a regra de cada raça, na ordem do códex, com o humano na frente.
 * @param {{textos: object[]}} codex saída de lerCodex()
 * @returns {{racas: object[], problemas: string[]}}
 */
export function montarRacas({ textos }) {
  const falta = new Set(Object.keys(REGRAS));
  const problemas = [];
  const racas = [];
  for (const e of textos) {
    if (!E_RACA.test(e.id)) continue;
    // Toda raça das culturas entra na criação. A que ainda não tem regra entra neutra, como o humano,
    // com o corpo, a força e a fraqueza tiradas do próprio códex (só texto; a regra de jogo vem depois).
    const r = REGRAS[e.id] || semRegra(e);
    if (!REGRAS[e.id]) problemas.push(`${e.id}: raça sem regra própria em scripts/codex/racas-regras.mjs (entra neutra)`);
    falta.delete(e.id);
    const raca = { id: e.id, name: r.name, culture: cultura(e), look: r.look, good: r.good, bad: r.bad, rules: { ...NEUTRA, ...(r.rules || {}) }, lines: r.lines || [], neutral: !REGRAS[e.id], body: linha(e.texto, 'Corpo'), world: linha(e.texto, 'Como o mundo trata') };
    if (!raca.body || !raca.world) problemas.push(`${e.id}: falta o texto de Corpo ou de Como o mundo trata`);
    racas.push(raca);
  }
  for (const id of falta) problemas.push(`${id}: tem regra, mas não existe no códex`);
  // O humano dos Corsários vem primeiro; depois cada cultura junta, na ordem do códex, para a criação mostrar em grupos.
  const padrao = racas.find(x => x.id === RACA_PADRAO);
  const ordemCultura = [...new Set([padrao && padrao.culture, ...racas.map(x => x.culture)])];
  const pos = new Map(racas.map((x, i) => [x.id, i]));
  racas.sort((a, b) => (ordemCultura.indexOf(a.culture) - ordemCultura.indexOf(b.culture))
    || (Number(b.id === RACA_PADRAO) - Number(a.id === RACA_PADRAO)) || (pos.get(a.id) - pos.get(b.id)));
  return { racas, problemas };
}
