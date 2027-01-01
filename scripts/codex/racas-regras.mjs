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

import { preset } from './golpes-frutas.mjs';

const NEUTRA = { hp: 0, swim: 'comum', food: 0, base: {}, grounds: {}, skies: {}, clearSight: [], elem: {}, prices: {}, meet: { likes: [], dislikes: [] } };

export const RACA_PADRAO = 'COR-RAC-01';

/**
 * O golpe de cada raça (árvore de talentos, parte 5; ADR 0041): um só, do corpo, aberto desde o começo. Jeito em `preset` (golpes-frutas.mjs);
 * o terceiro campo é o elemento, quando o golpe é do elemento. Raça sem golpe escrito usa GOLPE_COMUM.
 */
const GOLPES = {
  'COR-RAC-01': ['Soco de Marujo', 'A'], 'COR-RAC-02': ['Puxão para o Fundo', 'Ad:velocidade', 'agua'], 'COR-RAC-03': ['Rasante de Asas', 'AD'],
  'COR-RAC-04': ['Garrada', 'A:sangrando'], 'COR-RAC-05': ['Pisão de Gigante', 'A:atordoado'], 'COR-RAC-06': ['Entre as Pernas', 'B:velocidade'],
  'COR-RAC-07': ['Braço Longo', 'AD'],
  'SEL-RAC-01': ['Remada', 'A'], 'SEL-RAC-02': ['Sopro de Névoa', 'S:cego'], 'SEL-RAC-03': ['Enxame', 'A:envenenado'], 'SEL-RAC-04': ['Casca de Barro', 'B:defesa'],
  'SEL-RAC-05': ['Leitura do Anil', 'B:foco'], 'SEL-RAC-06': ['Agarre Úmido', 'Ad:velocidade'],
  'ATO-RAC-01': ['Anzol no Braço', 'Ad:velocidade'], 'ATO-RAC-02': ['Brilho de Nácar', 'S:cego'], 'ATO-RAC-03': ['Ataque da Parede', 'A'], 'ATO-RAC-04': ['Unhada', 'A:sangrando'],
  'ATO-RAC-05': ['Punho de Ferro', 'A+'], 'ATO-RAC-06': ['Sumir na Parede', 'B:velocidade'],
  'DOJ-RAC-01': ['Golpe de Treino', 'A'], 'DOJ-RAC-02': ['Pó de Cal', 'S:cego'], 'DOJ-RAC-03': ['Cabeçada de Salitre', 'A:atordoado'], 'DOJ-RAC-04': ['Olho Estreito', 'B:foco'],
  'DOJ-RAC-05': ['Pé no Convés', 'B:defesa'], 'DOJ-RAC-06': ['Rasteira de Pé Largo', 'Ad:velocidade'],
  'TKI-RAC-01': ['Postura do Templo', 'B:defesa'], 'TKI-RAC-02': ['Braço Esticado', 'AD'], 'TKI-RAC-03': ['Rabada', 'A:atordoado'], 'TKI-RAC-04': ['Casca de Búzio', 'B:defesa'],
  'TKI-RAC-05': ['Palma Quente', 'A:queimado', 'fogo'], 'TKI-RAC-06': ['Cabeçada de Bicho', 'A'],
  'SER-RAC-01': ['Subida Firme', 'B:forca'], 'SER-RAC-02': ['Punho de Pedra', 'A+'], 'SER-RAC-03': ['Ataque no Escuro', 'A'], 'SER-RAC-04': ['Passo de Crista', 'B:velocidade'],
  'SER-RAC-05': ['Emboscada na Mata', 'A+'], 'SER-RAC-06': ['Abraço Quente', 'A:queimado', 'fogo'],
  'CON-RAC-01': ['Cera Quente', 'A:queimado'], 'CON-RAC-02': ['Bote de Caça', 'A'], 'CON-RAC-03': ['Grito Cortante', 'S:atordoado'], 'CON-RAC-04': ['Fechar a Ferida', 'B:defesa'],
  'CON-RAC-05': ['Olhar Duplo', 'B:foco'], 'CON-RAC-06': ['Piche Grudento', 'Ad:velocidade'],
  'CAC-RAC-01': ['Laço de Caçador', 'Ad:velocidade'], 'CAC-RAC-02': ['Investida de Casca', 'A+'], 'CAC-RAC-03': ['Olho Aceso', 'B:forca'], 'CAC-RAC-04': ['Corpo que Cede', 'B:defesa'],
  'CAC-RAC-05': ['Salto Rápido', 'B:velocidade'], 'CAC-RAC-06': ['Lama nos Olhos', 'S:cego'],
  'OFI-RAC-01': ['Chave na Mão', 'A'], 'OFI-RAC-02': ['Encarada Seca', 'D:forca'], 'OFI-RAC-03': ['Cotovelo Blindado', 'A+'], 'OFI-RAC-04': ['Corpo de Tijolo', 'B:defesa'],
  'OFI-RAC-05': ['Salto de Emenda', 'A'], 'OFI-RAC-06': ['Unha Comprida', 'A:sangrando'],
  'FER-RAC-01': ['Marretada', 'A+'], 'FER-RAC-02': ['Fôlego de Fole', 'B:forca'], 'FER-RAC-03': ['Passo no Vento', 'B:velocidade'], 'FER-RAC-04': ['Chute de Areia', 'S:cego'],
  'FER-RAC-05': ['Emboscada no Musgo', 'A'], 'FER-RAC-06': ['Investida de Cornos', 'A:atordoado'],
  'DET-RAC-01': ['Golpe de Beco', 'A'], 'DET-RAC-02': ['Pulo do Telhado', 'A+'], 'DET-RAC-03': ['Punho de Laje', 'A'], 'DET-RAC-04': ['Jato de Brânquia', 'AD', 'agua'],
  'DET-RAC-05': ['Nuvem de Fuligem', 'S:cego'], 'DET-RAC-06': ['Braço de Cais', 'A+'],
  'GRI-RAC-01': ['Pá de Forno', 'A'], 'GRI-RAC-02': ['Ouvido Atento', 'B:foco'], 'GRI-RAC-03': ['Peito Largo', 'B:defesa'], 'GRI-RAC-04': ['Seiva Grudenta', 'Ad:velocidade'],
  'GRI-RAC-05': ['Pó de Giz', 'S:cego'], 'GRI-RAC-06': ['Chifrada Baixa', 'A:atordoado'],
  'RUN-RAC-01': ['Grito de Reunião', 'B:forca'], 'RUN-RAC-02': ['Mordida Rápida', 'A'], 'RUN-RAC-03': ['Salto Encantado', 'B:velocidade'], 'RUN-RAC-04': ['Puxão da Maré', 'Ad:velocidade', 'agua'],
  'RUN-RAC-05': ['Hálito de Geada', 'Ad:velocidade', 'gelo'], 'RUN-RAC-06': ['Pancada de Pedra', 'A+'], 'RUN-RAC-07': ['Marca Dourada', 'S:cego'], 'RUN-RAC-08': ['Golpe da Lâmina Viva', 'A:sangrando'],
  'RUN-RAC-09': ['Pinça de Carapaça', 'A'], 'RUN-RAC-10': ['Frio de Fantasma', 'D:forca'], 'RUN-RAC-11': ['Brasa da Fenda', 'A:queimado', 'fogo']
};
const GOLPE_COMUM = ['Golpe de Sobrevivente', 'A'];

/** O golpe de uma raça, pronto para o jogo: id, nome, jeito e elemento. */
function golpeDaRaca(id) {
  const [name, code, element] = GOLPES[id] || GOLPE_COMUM;
  const g = Object.assign({ id: 'RAC-' + id, name }, preset(code));
  if (element) g.element = element;
  return g;
}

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
      { text: 'O queixo de {cap} bate com o frio. Um estivador pergunta se é código, e a doca inteira ri.', at: ['Mar do Norte'] }
    ]
  },
  'SEL-RAC-05': {
    name: 'Anilado', look: 'ossatura fina, postura ereta e linhas naturais cor de anil nos pulsos, na clavícula e atrás das orelhas',
    good: 'Lê o inimigo mesmo no escuro e na neblina', bad: 'Menos vida: pancada direta entra fundo',
    rules: { hp: -3, clearSight: ['noite', 'neblina'], meet: { likes: ['escriba'], dislikes: ['contrabandista'] } },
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
  },
  'ATO-RAC-01': {
    name: 'Humano dos Atóis', look: 'porte mediano, ombros marcados de remo e sol salgado, dedos com calo de anzol e plaina',
    good: 'Segura conversa difícil com mais jeito', bad: 'Enxerga pior no escuro, e o frio cansa mais',
    rules: { base: { voz: 3 }, skies: { noite: { esquiva: -4 }, frio: { breath: 2 } }, meet: { likes: ['pescador'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'Dois vizinhos brigam por uma rede. {cap} escuta os dois até o fim, e eles se cansam antes.' },
      { text: 'O fiscal pergunta quem assinou a ficha de {cap}. A ficha é nova, a pergunta é velha, e a fila atrás suspira.' }
    ]
  },
  'ATO-RAC-02': {
    name: 'Nacarado', look: 'pele lisa azulada ou cor de pérola, placas finas de nácar nos ombros, nas têmporas e no dorso dos pulsos, cabelo lavado de sal',
    good: 'O frio não cansa, e golpe de luz escorrega na pele', bad: 'O calor cansa mais, e no sol a pele brilhante entrega o truque',
    rules: { skies: { frio: { breath: -3 }, calor: { breath: 3, engano: -5 } }, elem: { luz: 0.85 }, meet: { likes: ['barqueiro'], dislikes: ['contrabandista'] } },
    lines: [
      { text: 'Um barqueiro olha a luz no braço de {cap} em vez de olhar o céu, e recolhe a vela.' },
      { text: 'Um pescador vira a rede do avesso quando {cap} passa. Contra má sorte, explica ele, sem ninguém perguntar.' },
      { text: 'Crianças de gorro param para ver o pulso de {cap} brilhar contra a neve. Uma pergunta se apaga de noite.', at: ['Mar do Norte'] }
    ]
  },
  'ATO-RAC-03': {
    name: 'Grotense', look: 'estatura baixa e troncuda, olhos fundos, pele fosca cor de ocre ou chumbo claro e orelhas longas e flexíveis',
    good: 'Enxerga no escuro e se mexe bem entre paredes', bad: 'Sol forte e convés aberto atrapalham a esquiva',
    rules: { grounds: { ruina: { esquiva: 6 }, conves: { esquiva: -4 } }, skies: { calor: { esquiva: -6 } }, clearSight: ['noite'], meet: { likes: ['barqueiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'O sino da igreja toca. {cap} tampa as orelhas um instante antes, e o sineiro lá em cima fica ofendido.' },
      { text: 'Uma família troca de calçada ao ver as orelhas de {cap}. A calçada de lá está em obra, e a família volta.' },
      { text: 'Um mestre de comporta pede a {cap} para encostar o ouvido no muro. O vazamento é onde {cap} diz, e o mestre já sabia, diz o mestre.' }
    ]
  },
  'ATO-RAC-04': {
    name: 'Courino', look: 'ossatura larga e pesada, pele espessa com pelo ralo e áspero nos ombros e antebraços, unhas grossas e recurvas e maxilar firme',
    good: 'Mais vida, e acha gente pelo faro na neblina', bad: 'Afunda na água, come mais no mar, e a cara fechada atrapalha a conversa',
    rules: { hp: 4, swim: 'mal', food: 1, base: { voz: -4 }, clearSight: ['neblina'], meet: { likes: ['carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O fiscal escreve o nome de {cap}, olha para a cara de {cap} e escreve de novo, por garantia.' },
      { text: '{cap} cheira o barbante de um pacote e devolve o pacote. O dono do pacote resolve não insistir.' },
      { text: 'Um patrão de estaleiro oferece turno da noite a {cap}. O serviço é ficar em pé na porta.' }
    ]
  },
  'ATO-RAC-05': {
    name: 'Ferrino', look: 'corpo seco e pesado, pele cinza-chumbo ou morena com veios metálicos finos do punho ao antebraço e atrás da orelha',
    good: 'Sente o ferro chegar e esquiva um pouco melhor', bad: 'Puxa raio, e a maresia do convés cansa os pulsos',
    rules: { base: { esquiva: 3 }, grounds: { conves: { breath: 2 } }, elem: { raio: 1.15 }, meet: { likes: ['ferreiro'], dislikes: ['marinheiro_mercante'] } },
    lines: [
      { text: 'Um piloto abraça a caixa da bússola quando {cap} sobe a prancha. Só larga quando {cap} desce.' },
      { text: 'Um ferreiro põe três correntes na mesa e pergunta a {cap} qual vai quebrar. {cap} aponta as três.' },
      { text: 'A colher da sopa de {cap} vira sozinha para o lado do pulso. O taberneiro traz uma de madeira, sem comentário.' }
    ]
  },
  'ATO-RAC-06': {
    name: 'Mudante', look: 'pele lisa sem marca antiga, que muda de tom entre oliva, areia e cinza conforme a parede ao lado, e rosto de traços móveis',
    good: 'Engana melhor no escuro da noite', bad: 'Menos vida, come mais no mar, e o frio trava a pele e o truque',
    rules: { hp: -5, food: 1, skies: { noite: { engano: 5 }, frio: { engano: -8, breath: 2 } }, meet: { likes: ['contrabandista'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O taberneiro pergunta se {cap} já não pagou. {cap} pergunta que cara tinha quem pagou, e a conversa vai longe.' },
      { text: '{cap} encosta no muro para esperar. Um carteiro cola um aviso a um palmo do ombro de {cap} e pede desculpa ao muro.' },
      { text: 'Um negociante manda um bilhete a {cap}, para tratar de um assunto discreto. O bilhete tem o nome dele, o endereço e um mapa.' }
    ]
  },
  'DOJ-RAC-01': {
    name: 'Humano dos Dojôs', look: 'estatura variada, ombros marcados de remo e madeira de treino, calo grosso na dobra dos polegares',
    good: 'O frio cansa menos', bad: 'Perde distância no escuro e na neblina',
    rules: { skies: { frio: { breath: -2 }, noite: { esquiva: -3 }, neblina: { esquiva: -3 } }, meet: { likes: ['cozinheiro_cais'], dislikes: ['monge'] } },
    lines: [
      { text: '{cap} dá a volta numa espada encostada na parede para não pisar na sombra da bainha. O dono da espada repara e endireita as costas.' },
      { text: 'O porteiro de um pátio pede a carta de apresentação de {cap}. Não há carta, e o porteiro fecha a porta com muita educação.' }
    ]
  },
  'DOJ-RAC-02': {
    name: 'Gessano', look: 'corpo alto e leve de ossatura fina, pele pálida e fosca como cal seca, veias cinza-azuladas nos pulsos e mãos sempre frias',
    good: 'Lê o inimigo no escuro e aguenta golpe de gelo', bad: 'Menos vida, e o calor cansa mais',
    rules: { hp: -3, skies: { calor: { breath: 3 } }, clearSight: ['noite'], elem: { gelo: 0.85 }, meet: { likes: ['escriba', 'curandeiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'Um bêbado jura que gente como {cap} nunca pagou uma bebida quente na vida. {cap} pede uma fria.' },
      { text: '{cap} aperta a mão de um arquivista. Ele espera um pouco e aquece a própria mão debaixo do braço.' },
      { text: '{cap} alinha a tigela com a beirada da mesa. O vizinho, sem querer, alinha a dele.' }
    ]
  },
  'DOJ-RAC-03': {
    name: 'Salitrino', look: 'pele esbranquiçada e seca, com placas rígidas de osso de salitre no maxilar, nas maçãs do rosto e na testa',
    good: 'Mais vida, e o calor quase não cansa', bad: 'A chuva amolece as placas e cansa, golpe de água dói mais, e o rosto não engana ninguém',
    rules: { hp: 4, base: { engano: -4 }, skies: { calor: { breath: -3 }, chuva: { breath: 3 } }, elem: { agua: 1.1 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'A dona da pensão pede fiança antes de dar a chave a {cap}. Pela porta, diz ela. A última testa dessas ficou com a porta.' },
      { text: '{cap} bate o nó do dedo no queixo, escuta e aprova. Um menino bate no dele e não ouve nada.' },
      { text: 'Um capitão de escolta oferece a {cap} o primeiro lugar da prancha. É uma honra, diz ele, do último lugar da prancha.' }
    ]
  },
  'DOJ-RAC-04': {
    name: 'Tencino', look: 'corpo seco e ombros retos, pele fria cor de areia clara, olhos claros de íris estreita e dedos compridos com calo de corda',
    good: 'Firme no convés, e enxerga na neblina', bad: 'Menos vida; lugar apertado e calor atrapalham',
    rules: { hp: -3, grounds: { conves: { esquiva: 6 }, ruina: { esquiva: -5 } }, skies: { calor: { breath: 2 } }, clearSight: ['neblina'], meet: { likes: ['tecelao'], dislikes: ['aprendiz'] } },
    lines: [
      { text: '{cap} solta um fiapo de lã e olha para onde ele vai. Três pessoas na fila olham também, sem saber por quê.' },
      { text: 'Um aprendiz aparece com a manga descosturada. {cap} conserta a manga e reclama até o último ponto.' },
      { text: 'Um mestre de vela pergunta a {cap} se o mastro está reto. Está, e a casa atrás dele não.' }
    ]
  },
  'DOJ-RAC-05': {
    name: 'Limalho', look: 'estatura compacta, peito largo, pele morena-acinzentada e áspera nos cotovelos e joelhos, cabelo grosso com pó de oficina',
    good: 'Mais vida, e o balanço do convés não derruba', bad: 'A chuva endurece as juntas: esquiva pior e cansa mais',
    rules: { hp: 3, grounds: { conves: { esquiva: 4 } }, skies: { chuva: { esquiva: -5, breath: 2 } }, meet: { likes: ['ferreiro', 'carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O fiscal manda {cap} esvaziar os bolsos. Sai um pente rachado, um dedal, uma argola. O fiscal procura o valor daquilo na tabela.' },
      { text: '{cap} dá duas batidinhas na bancada antes de pegar o martelo emprestado. O dono do martelo faz que sim com a cabeça.' },
      { text: 'As juntas de {cap} estalam no cais. Uma lavadeira escuta e tira a roupa do varal.' }
    ]
  },
  'DOJ-RAC-06': {
    name: 'Vadeiro', look: 'altura mediana, tornozelos firmes, pele acobreada ou cinza-água e pés largos de dedos abertos que agarram madeira molhada',
    good: 'Não escorrega na chuva nem no convés', bad: 'Chão quente fere os pés: o calor cansa mais, e fogo dói mais',
    rules: { grounds: { conves: { esquiva: 4 } }, skies: { chuva: { esquiva: 8 }, calor: { breath: 3, esquiva: -4 } }, elem: { fogo: 1.1 }, meet: { likes: ['barqueiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O balconista leva um susto: {cap} já está no balcão. Ele pendura mais uma sineta na porta. É a quarta.' },
      { text: 'Um barqueiro passa o remo a {cap} na parte rasa e vai cuidar do almoço.' },
      { text: 'A pedra do cais ferve no sol. {cap} atravessa pela sombra, que dá o dobro do caminho.' }
    ]
  },
  'TKI-RAC-01': {
    name: 'Humano dos Templos', look: 'estatura mediana, ombros moldados por balde e vara de treino, nós dos dedos calejados e postura firme nos calcanhares',
    good: 'Calor e frio cansam um pouco menos', bad: 'Um pouco menos de vida: pancada pesada quebra',
    rules: { hp: -2, skies: { calor: { breath: -2 }, frio: { breath: -1 } }, prices: { 'Ilhas do Céu': 1.05 }, meet: { likes: ['cozinheiro_cais'], dislikes: ['monge'] } },
    lines: [
      { text: '{cap} cumprimenta com o punho na palma. O feirante devolve o gesto e derruba o peixe que segurava.' },
      { text: 'Um monge olha {cap} de cima da escada e pergunta se veio subir ou veio olhar. A escada tem muito degrau.' }
    ]
  },
  'TKI-RAC-02': {
    name: 'Verdante', look: 'altura acima da média, tronco seco, pele verde-lodo lisa e sem pelos, rosto anguloso, olhos âmbar e sulcos discretos nos antebraços',
    good: 'O braço estica: usa melhor o lugar', bad: 'Braço esticado fica exposto: um pouco menos de vida, esquiva um pouco pior, e o calor seco cansa mais',
    rules: { hp: -3, base: { ambiente: 5, esquiva: -2 }, skies: { calor: { breath: 3 } }, meet: { likes: ['curandeiro'], dislikes: ['marinheiro_mercante'] } },
    lines: [
      { text: '{cap} pega um copo no outro lado da bancada sem levantar. O homem do meio paga a conta e sai.' },
      { text: 'Um curandeiro mostra a {cap} uma costura malfeita. É dele mesmo, e ele quer uma opinião sincera, mas não tanto.' },
      { text: 'A taverna canta alto. {cap} escuta duas músicas, bebe a água e vai conversar com a árvore da praça.' }
    ]
  },
  'TKI-RAC-03': {
    name: 'Caudano', look: 'tronco compacto e largo, ossos densos, antebraços marcados e uma cauda grossa de pelo áspero atrás da cintura',
    good: 'Mais vida, e a cauda firma o passo no convés', bad: 'Come mais no mar, e a cabeça quente atrapalha enganar e conversar',
    rules: { hp: 4, food: 1, base: { engano: -3, voz: -3 }, grounds: { conves: { esquiva: 4 } }, meet: { likes: ['estivador'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O taberneiro vê a cauda de {cap} e vai conferir a trava da despensa. Volta com uma segunda trava.' },
      { text: 'Um estivador apoia o cotovelo na mesa e olha para {cap}. A mesa é que perde.' },
      { text: 'Um gato segue a cauda de {cap} por meia rua. Na esquina a cauda para, e o gato repensa.' }
    ]
  },
  'TKI-RAC-04': {
    name: 'Buziano', look: 'postura ereta, pele fria com brilho de madrepérola, casca dura nos ombros, nas canelas e nas mãos, veios violetas no pescoço',
    good: 'Mais vida, o frio não cansa e golpe de gelo dói menos', bad: 'A casca pesa na esquiva, e o calor cansa bem mais',
    rules: { hp: 3, base: { esquiva: -3 }, skies: { frio: { breath: -3 }, calor: { breath: 4 } }, elem: { gelo: 0.85 }, prices: { 'Mar do Norte': 0.95 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um vendedor de praia aperta a mão de {cap} e olha para a própria mão, como se tivesse comprado um peixe.' },
      { text: 'Começa a chover. A rua corre toda para o mesmo toldo, e {cap} continua a frase do meio da rua.' },
      { text: 'Um mercador do norte deixa a chave do armazém com {cap} e a lista com outra pessoa.', at: ['Mar do Norte'] }
    ]
  },
  'TKI-RAC-05': {
    name: 'Pulsano', look: 'estatura baixa, ossatura firme, cabeça lisa com três sinais discretos na testa, peito compacto e palmas quentes',
    good: 'Percebe o golpe antes e esquiva melhor', bad: 'Menos vida, alcance curto para usar o lugar, e o frio cansa mais',
    rules: { hp: -3, base: { esquiva: 4, ambiente: -4 }, skies: { frio: { breath: 2 } }, meet: { likes: ['guarda_cais'], dislikes: ['estivador'] } },
    lines: [
      { text: 'Dois homens pedem a {cap} para dizer quem começou a briga. {cap} diz, e agora são dois contra a resposta.' },
      { text: 'Um grandalhão pergunta se {cap} precisa de um banquinho. Tropeça no banquinho dois minutos depois.' },
      { text: '{cap} conta os postes do píer ao chegar. Faltam dois na planta do porto, e o guarda anota.' }
    ]
  },
  'TKI-RAC-06': {
    name: 'Faunino', look: 'corpo atarracado de bicho que anda em pé, focinho curto ou bico escuro, pelo grosso e mãos largas de almofadas calejadas',
    good: 'Pés firmes no convés, e golpe de fogo dói menos', bad: 'O calor cansa bem mais, e chão ruim de ruína também cansa',
    rules: { grounds: { conves: { esquiva: 5 }, ruina: { breath: 2 } }, skies: { calor: { breath: 3 } }, elem: { fogo: 0.9 }, meet: { likes: ['cozinheiro_cais', 'barqueiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um viajante fala com {cap} bem alto e bem devagar. {cap} responde bem baixo e bem depressa.' },
      { text: 'O cozinheiro do cais dá a {cap} uma colher para provar o caldo. {cap} só cheira, e o cozinheiro joga o caldo fora.' },
      { text: 'O alfaiate mostra a {cap} o maior casaco da loja. Serve num dos braços.' }
    ]
  },
  'SER-RAC-01': {
    name: 'Humano das Serras', look: 'peito largo de quem sobe ladeira, mãos marcadas de fuligem e calo de cabo, lenço seco no bolso',
    good: 'O frio cansa menos', bad: 'Enxerga pior no escuro, e fogo dói mais',
    rules: { skies: { frio: { breath: -3 }, noite: { esquiva: -3 } }, elem: { fogo: 1.1 }, meet: { likes: ['lavrador'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'A fila da alfândega anda. {cap} cheira a fumaça de serra, e a fila de {cap} anda menos.' },
      { text: '{cap} bate a sola na soleira antes de entrar. A dona da casa olha para os outros convidados, um por um.' }
    ]
  },
  'SER-RAC-02': {
    name: 'Basaltino', look: 'tronco maciço, ombros caídos para a frente, pele cinzenta de pedra-pomes com manchas escuras nas juntas e palmas grossas',
    good: 'O calor não cansa, e golpe de fogo dói menos', bad: 'Afunda na água, balança no convés, e frio e chuva endurecem as juntas',
    rules: { swim: 'mal', grounds: { conves: { esquiva: -4 } }, skies: { calor: { breath: -4 }, frio: { breath: 2 }, chuva: { breath: 2 } }, elem: { fogo: 0.85 }, meet: { likes: ['ferreiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: '{cap} tira a chaleira do fogo com a mão nua e serve. Ninguém na mesa toca na xícara por um bom tempo.' },
      { text: 'Um mestre de estaleiro pergunta se {cap} tem irmãos. Quer dizer, irmãos com braço igual.' },
      { text: 'O dono de um bote estreito olha para {cap}, olha para o bote e oferece levar a bagagem de graça.' }
    ]
  },
  'SER-RAC-03': {
    name: 'Breuno', look: 'pele pálida e fria em tom de cera ou ardósia clara, pupilas largas que refletem a luz, orelhas levemente pontudas e unhas cor de chumbo',
    good: 'Enxerga no escuro, e o frio não cansa', bad: 'Sol forte cansa e atrapalha a esquiva, e golpe de luz dói mais',
    rules: { skies: { frio: { breath: -3 }, noite: { esquiva: 4 }, calor: { breath: 2, esquiva: -4 } }, clearSight: ['noite'], elem: { luz: 1.15 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['pescador'] } },
    lines: [
      { text: 'Uma janela fecha, e depois a vizinha. Alguém pendura um ramo de flor roxa na porta, e {cap} espirra.' },
      { text: 'Um comerciante contrata {cap} para vigiar o galpão e se oferece para deixar uma lanterna. Depois lembra, e leva a lanterna embora.' },
      { text: '{cap} pede a mesa do canto. É a única sem vela, e o taberneiro cobra a vela mesmo assim.' }
    ]
  },
  'SER-RAC-04': {
    name: 'Cristeiro', look: 'corpo alto e esguio, pescoço comprido, peito fundo, pele castanho-rosada ou cor de cascalho e mãos longas de juntas flexíveis',
    good: 'Equilíbrio no convés, o frio não cansa e golpe de vento dói menos', bad: 'Menos vida; lugar fechado e calor abafam',
    rules: { hp: -4, grounds: { conves: { esquiva: 6 }, ruina: { esquiva: -4 } }, skies: { frio: { breath: -3 }, calor: { breath: 2 } }, elem: { vento: 0.9 }, meet: { likes: ['faroleiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'Um homem conta a {cap} a vida inteira. {cap} olha uma nuvem por cima do ombro dele, e ele se vira para ver quem chegou.' },
      { text: 'O faroleiro sobe a escada com {cap} e para na metade para respirar. {cap} espera lá em cima.' },
      { text: '{cap} abaixa a cabeça para entrar na taverna. Levanta cedo demais, e o lampião perde a discussão.' }
    ]
  },
  'SER-RAC-05': {
    name: 'Cedrino', look: 'estatura baixa a mediana, pele mosqueada em musgo e nogueira, manchas ásperas nos antebraços e dedos finos de unhas duras',
    good: 'Na mata, esquiva e engana melhor', bad: 'Vento e calor secam a pele e cansam mais, e fogo dói mais',
    rules: { grounds: { mata: { esquiva: 6, engano: 4 } }, skies: { calor: { breath: 3 }, vento: { breath: 2 } }, elem: { fogo: 1.1 }, meet: { likes: ['curandeiro', 'lavrador'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'Um freguês confere o fundo do copo depois que {cap} passa. O fundo do copo está sujo, mas disso ele já sabia.' },
      { text: 'Uma boticária dá a {cap} uma rolha para cheirar. {cap} faz uma careta, e ela risca um barril inteiro da lista.' },
      { text: 'Alguém joga um ramo verde no fogo da cozinha. {cap} não diz nada, de um jeito que se ouve da rua.' }
    ]
  },
  'SER-RAC-06': {
    name: 'Brasado', look: 'corpo forte e sempre morno, marcas avermelhadas em desenho de veia na clavícula, no pescoço e nos pulsos, olhos cor de cobre',
    good: 'Mais vida, e o frio não cansa', bad: 'Come mais no mar, e o calor cansa bem mais',
    rules: { hp: 4, food: 1, skies: { frio: { breath: -3 }, calor: { breath: 4 } }, meet: { likes: ['marinheiro_mercante'], dislikes: ['cozinheiro_cais'] } },
    lines: [
      { text: 'O cozinheiro do cais serve {cap}, serve de novo e pergunta se o navio tem cozinheiro. Fala do coitado com carinho.' },
      { text: 'Neva, e três pessoas sentam perto de {cap} sem pedir. Uma delas estende as mãos.', at: ['Mar do Norte'] },
      { text: 'Ainda não é meio-dia, e a panela atrasou. Quem conhece gente como {cap} deixa a conversa para depois.' }
    ]
  },
  'CON-RAC-01': {
    name: 'Humano dos Conventos', look: 'estatura variada, ombros curtidos de sino e remo, mãos marcadas de cera quente e tinta vermelha',
    good: 'Não escorrega tanto na chuva', bad: 'Enxerga pior no escuro e na neblina',
    rules: { skies: { chuva: { esquiva: 4 }, noite: { esquiva: -3 }, neblina: { esquiva: -3 } }, meet: { likes: ['escriba'], dislikes: ['monge'] } },
    lines: [
      { text: '{cap} abafa a vela com a tampinha em vez de soprar. O dono da casa, que ia soprar a dele, muda de ideia.' },
      { text: 'Um monge pede a carta lacrada de {cap}. {cap} mostra o lacre. Falta a carta, observa o monge.' }
    ]
  },
  'CON-RAC-02': {
    name: 'Cerreno', look: 'tronco compacto e maciço, ombros largos, pescoço firme, músculo seco e olhos atentos de bicho de caça',
    good: 'Mais vida, e percebe passo mudo no escuro', bad: 'Sofre com quem luta de longe: golpe de fogo e de raio doem mais',
    rules: { hp: 5, clearSight: ['noite'], elem: { fogo: 1.1, raio: 1.1 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['monge'] } },
    lines: [
      { text: 'Um sacristão entrega um baú a {cap} sem perguntar nada. {cap} entrega o baú de volta, e o sacristão descobre quanto pesa.' },
      { text: 'Alguém risca um círculo no chão, muito compenetrado. {cap} ri baixo e passa por cima.' },
      { text: 'Um capitão de escolta oferece prata a {cap} para atravessar um corredor. Do outro lado, diz ele, conversam sobre o corredor.' }
    ]
  },
  'CON-RAC-03': {
    name: 'Cantarino', look: 'peito de caixa larga, pele em tom de barro pálido, sulcos rasos nos cantos da boca e duas dobras firmes descendo pelo pescoço',
    good: 'A voz corta o vento e chega a quem precisa', bad: 'O calor seca a garganta e cansa mais, e voz alta não combina com truque',
    rules: { base: { voz: 3, engano: -3 }, skies: { vento: { voz: 6 }, calor: { breath: 2 } }, meet: { likes: ['ferreiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: '{cap} tosse na capela. O sino responde, e o sacristão olha para os dois.' },
      { text: 'Um freguês repara nos riscos do pescoço de {cap} e pede outra mesa. De lá ele escuta {cap} do mesmo jeito.' },
      { text: 'Um fundidor bate no bronze e pergunta a {cap} se está bom. {cap} faz uma careta, e ele já estava desconfiado.' }
    ]
  },
  'CON-RAC-04': {
    name: 'Lacrino', look: 'corpo esguio, pele pálida-acinzentada como cera fria, lábios cor de vinho apagado e veias escuras no punho e na nuca',
    good: 'Ferida rasa fecha sozinha: um pouco mais de vida', bad: 'Frio trava os dedos e calor dá tontura: os dois cansam mais',
    rules: { hp: 4, skies: { frio: { breath: 3 }, calor: { breath: 2 } }, meet: { likes: ['curandeiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'Sumiu um galão de tinta vermelha no cais. O fiscal olha para os braços de {cap}, e depois para as mãos vermelhas do ajudante dele.' },
      { text: 'Um médico do porto pede a {cap} para segurar a bacia. O paciente está bem. O médico é que precisava de companhia.' },
      { text: '{cap} lava a tábua onde pingou o corte, com salmoura, duas vezes. O dono do barco oferece o resto do convés.' }
    ]
  },
  'CON-RAC-05': {
    name: 'Limino', look: 'silhueta comprida, dedos finos, sobrancelhas altas e íris pálida com duas pupilas estreitas em cada olho',
    good: 'Enxerga através da noite e da neblina', bad: 'Menos vida, clarão de sol atrapalha a esquiva, e golpe de luz dói mais',
    rules: { hp: -4, skies: { calor: { esquiva: -5 } }, clearSight: ['noite', 'neblina'], elem: { luz: 1.15 }, meet: { likes: ['barqueiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: '{cap} pergunta a hora da maré. O homem ao lado responde para a parede e troca de banco.' },
      { text: '{cap} passa o dedo na fresta da janela antes de sentar. A estalajadeira diz que a janela é nova. A fresta não é.' },
      { text: 'Um barqueiro mostra o casco a {cap}, todo orgulhoso. {cap} aponta um risco, e a viagem dele fica para quinta.' }
    ]
  },
  'CON-RAC-06': {
    name: 'Alcatrino', look: 'corpo de piche, resina escura e madeira lacrada com tiras de couro e linho encerado, olhos fundos de brilho fosco sob a testa larga',
    good: 'Mais vida, e o frio não cansa', bad: 'O calor amolece o piche e cansa bem mais, e fogo dói mais',
    rules: { hp: 5, base: { esquiva: -2 }, skies: { frio: { breath: -3 }, calor: { breath: 4 } }, elem: { fogo: 1.15 }, meet: { likes: ['faroleiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um viajante pendura o casaco em {cap}. {cap} pigarreia, e o casaco fica de presente.' },
      { text: '{cap} dorme de pé, junto ao pilar. De manhã o carpinteiro do cais vem medir o pilar e mede os dois.' },
      { text: 'Alguém traz um braseiro para {cap}, por gentileza. {cap} agradece de longe, cada vez de mais longe.' }
    ]
  },
  'CAC-RAC-01': {
    name: 'Humano das Guildas', look: 'estatura variada, ombros marcados de alça de mochila, mãos calejadas de remo e balança',
    good: 'Fecha acordo com mais jeito', bad: 'Perde o rumo no escuro e na neblina',
    rules: { base: { voz: 3 }, skies: { noite: { esquiva: -3 }, neblina: { esquiva: -4 } }, meet: { likes: ['mensageiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: '{cap} pesa a moeda na palma e devolve. O feirante pesa também e faz cara de surpresa, que ele tem pronta.' },
      { text: 'O guarda confere o nome de {cap} numa lista. É a lista das compras dele, mas o nome não está lá, e {cap} espera.' }
    ]
  },
  'CAC-RAC-02': {
    name: 'Quitinoso', look: 'tronco largo coberto de placas em âmbar escuro ou verde-besouro, mandíbula firme e casca espessa nos antebraços',
    good: 'Mais vida: a casca segura pancada', bad: 'Afunda na água, a casca pesa na esquiva, e o frio cansa mais',
    rules: { hp: 6, swim: 'mal', base: { esquiva: -4 }, skies: { frio: { breath: 3 } }, meet: { likes: ['estivador'], dislikes: ['pescador'] } },
    lines: [
      { text: 'As placas de {cap} estalam no trapiche. Três pessoas olham para o céu, e uma recolhe a roupa.' },
      { text: '{cap} quebra uma noz com o queixo e oferece a metade. O menino aceita e vai mostrar a noz para a rua inteira.' },
      { text: 'Um capataz pergunta se {cap} aguenta uma viga. {cap} já está com a viga, e ele pergunta de outra.' }
    ]
  },
  'CAC-RAC-03': {
    name: 'Carmínio', look: 'ossatura enxuta, traços marcados nas têmporas e olhos cor de mel que acendem em vermelho vivo na raiva ou no susto',
    good: 'Olho aceso lê o inimigo no escuro, e o corpo custa a ceder', bad: 'Os olhos entregam qualquer truque, e o calor e o frio cansam mais',
    rules: { hp: 2, base: { engano: -4 }, skies: { calor: { breath: 2 }, frio: { breath: 1 } }, clearSight: ['noite'], meet: { likes: ['aposentado'], dislikes: ['contrabandista'] } },
    lines: [
      { text: 'Um homem de anel elogia os olhos de {cap} e pergunta de onde é a família. {cap} diz o nome de uma ilha que não existe, e ele anota.' },
      { text: 'A vizinha vê a cor mudar no olho de {cap}. Resolve que é o pôr do sol, embora seja de manhã.' },
      { text: 'Um leiloeiro para no meio do lance quando {cap} entra. {cap} abaixa a aba do chapéu, e o lance continua mais baixo.' }
    ]
  },
  'CAC-RAC-04': {
    name: 'Dobrino', look: 'corpo alto de ombros estreitos, braços compridos, pescoço flexível e pele fosca cor de barro claro que estica sem marcar',
    good: 'A pele cede com a pancada: esquiva um pouco melhor, e mais ainda em ruína', bad: 'Frio endurece a pele e cansa mais, e fogo dói mais',
    rules: { base: { esquiva: 2 }, grounds: { ruina: { esquiva: 5 } }, skies: { frio: { esquiva: -5, breath: 2 } }, elem: { fogo: 1.15 }, meet: { likes: ['mensageiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um mercador faz uma marca de tinta na mão de {cap} antes de vender fiado. Depois faz uma na própria, para não esquecer por quê.' },
      { text: '{cap} pede a conta com a voz do taberneiro. O taberneiro traz a conta e só depois se senta.' },
      { text: 'A rua é estreita, e uma carroça vem vindo. {cap} se encosta na parede, e sobra rua.' }
    ]
  },
  'CAC-RAC-05': {
    name: 'Copino', look: 'corpo miúdo e firme, pernas curtas de salto rápido, orelhas redondas de penugem rala, nariz largo e pele cor de canela ou avelã',
    good: 'Na mata e na neblina ninguém pega', bad: 'Menos vida: pancada direta derruba',
    rules: { hp: -5, grounds: { mata: { esquiva: 6 }, conves: { esquiva: 4 } }, skies: { neblina: { esquiva: 4 } }, clearSight: ['neblina'], meet: { likes: ['lavrador'], dislikes: ['estivador'] } },
    lines: [
      { text: 'Um estivador pergunta quanto {cap} cobra para mostrar o caminho. Uma pera, responde {cap}. Ele ri e se perde.' },
      { text: '{cap} cheira a manga do vendedor antes de comprar. O vendedor cheira também e baixa o preço.' },
      { text: '{cap} descansa em cima da viga do trapiche. Embaixo, dois homens combinam um segredo.' }
    ]
  },
  'CAC-RAC-06': {
    name: 'Manguino', look: 'corpo alto e magro de ossos finos, pele acinzentada cor de lama fria, lábios claros e dedos compridos ligados por pele na base',
    good: 'Chuva e chão mole não atrapalham, e golpe de água dói menos', bad: 'Menos vida, e o calor cansa bem mais',
    rules: { hp: -3, grounds: { mata: { esquiva: 4 } }, skies: { chuva: { esquiva: 8 }, calor: { breath: 4 } }, elem: { agua: 0.9 }, meet: { likes: ['curandeiro'], dislikes: ['ambulante'] } },
    lines: [
      { text: '{cap} fura a poça com o bastão antes de pisar. O homem atrás não fura, e {cap} ajuda a procurar a bota.' },
      { text: 'Pedem a {cap} que espere perto da cozinha. Da cozinha se ouve tudo o que dizem no salão.' },
      { text: 'Um boticário destampa um vidro, e a loja esvazia. {cap} cheira e diz que falta sal.' }
    ]
  },
  'OFI-RAC-01': {
    name: 'Humano das Oficinas', look: 'estatura variada, dedos calejados de compasso e chave, queimadura antiga de solda no antebraço',
    good: 'Improvisa com o que tiver no lugar', bad: 'Menos vida, e calor e frio cansam mais',
    rules: { hp: -3, base: { ambiente: 3 }, skies: { calor: { breath: 2 }, frio: { breath: 2 } }, meet: { likes: ['carpinteiro'], dislikes: ['escriba'] } },
    lines: [
      { text: '{cap} conserta a dobradiça da taverna enquanto espera a sopa. A sopa atrasa mais, e a taverna fica esperançosa.' },
      { text: 'Um feirante jura pela própria mãe. {cap} pede recibo, e a mãe, na barraca ao lado, acha justo.' }
    ]
  },
  'OFI-RAC-02': {
    name: 'Ocreno', look: 'tronco seco de ossatura larga, pele acobreada curtida de sol, olhos cor de âmbar que piscam pouco e cabelo escuro e duro',
    good: 'O calor não cansa, e golpe de luz dói menos', bad: 'Frio, chuva e neblina tiram o fôlego',
    rules: { skies: { calor: { breath: -4, esquiva: 3 }, frio: { breath: 3 }, chuva: { breath: 1 }, neblina: { breath: 2 } }, elem: { luz: 0.9 }, meet: { likes: ['carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O sol do meio-dia esvazia a praça. {cap} atravessa sem pressa e fica com a sombra da estátua, por educação.' },
      { text: 'O estalajadeiro diz a {cap} que o quarto perto do quartel está ocupado. Os outros também. A chave de todos está na parede.' },
      { text: '{cap} serve a água primeiro ao mais velho da mesa. Dois homens discutem quem é, e nenhum quer ganhar.' }
    ]
  },
  'OFI-RAC-03': {
    name: 'Latonado', look: 'placas finas, pinos e rebites de latão presos às juntas dos punhos, cotovelos e joelhos, com a pele pálida em volta das emendas',
    good: 'Mais vida: junta blindada aguenta pancada', bad: 'Puxa raio, e frio e maresia travam as juntas',
    rules: { hp: 5, grounds: { conves: { breath: 1 } }, skies: { frio: { breath: 3 } }, elem: { raio: 1.15 }, meet: { likes: ['ferreiro'], dislikes: ['lavrador'] } },
    lines: [
      { text: 'O passo de {cap} faz clique na madeira. Uma velha procura o relógio na bolsa.' },
      { text: '{cap} encosta a mão na caldeira, escuta e dá um passo para trás. O maquinista dá três.' },
      { text: 'Um ferreiro pede para ver o cotovelo de {cap}. Chama o filho, chama a mulher, e {cap} fica para o jantar.' }
    ]
  },
  'OFI-RAC-04': {
    name: 'Calcino', look: 'ossatura rígida, pele mineral fria como barro cozido ou tijolo claro, percorrida por veios finos, e corpo muito mais pesado do que parece',
    good: 'Mais vida, e o calor não cansa', bad: 'Afunda direto na água, esquiva pior, e o frio racha a pele',
    rules: { hp: 5, swim: 'mal', base: { esquiva: -3 }, skies: { calor: { breath: -3 }, frio: { breath: 3 } }, elem: { gelo: 1.1 }, meet: { likes: ['carpinteiro'], dislikes: ['barqueiro'] } },
    lines: [
      { text: 'Um barqueiro olha para {cap} e começa a reforçar o bote. Reforça até o bote não caber no rio.' },
      { text: 'Um sujeito de avental varre o chão por onde {cap} passou e guarda o pó num vidro. Diz que é por capricho.' },
      { text: '{cap} escolhe o banco de pedra. A cadeira de ripa ao lado parece aliviada.' }
    ]
  },
  'OFI-RAC-05': {
    name: 'Enxertado', look: 'corpo humano com emendas antigas: mãos de palma grossa e unhas curvas, placas de couro no dorso, orelhas móveis e pupilas partidas',
    good: 'Enxerga no escuro e salta firme no convés', bad: 'Pancada nas emendas tira vida, e abrigo custa mais caro',
    rules: { hp: -4, grounds: { conves: { esquiva: 5 }, ruina: { esquiva: 3 } }, clearSight: ['noite'], prices: { rest: 1.04 }, meet: { likes: ['cozinheiro_cais'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'A dona da pousada olha as unhas de {cap}, com pena, e cobra o dobro, com pena também.' },
      { text: 'Um homem de jaleco muito branco sorri para {cap}. {cap} atravessa a rua, e o cachorro do homem vai junto com {cap}.' },
      { text: '{cap} senta perto da saída. O taberneiro repara e, dali em diante, também fica olhando para a saída.' }
    ]
  },
  'OFI-RAC-06': {
    name: 'Juncano', look: 'estatura baixa e ágil, tronco esguio, pele oliva suave, unhas compridas e resistentes e dedos sensíveis',
    good: 'Sente o passo no chão e esquiva melhor, ainda mais em lugar apertado', bad: 'Menos vida, e o frio enrijece os dedos e cansa mais',
    rules: { hp: -5, base: { esquiva: 3 }, grounds: { ruina: { esquiva: 4 } }, skies: { frio: { breath: 3 } }, meet: { likes: ['curandeiro'], dislikes: ['ferreiro'] } },
    lines: [
      { text: '{cap} para na porta da oficina e escuta o ar. O dono também escuta, e se lembra da panela no fogo.' },
      { text: 'Um valentão confunde a educação de {cap} com outra coisa. Dois passos curtos depois, ele pede desculpa sentado.' },
      { text: '{cap} avisa que vem gente pesada pela rua. Ninguém ouve nada. Depois passa o padeiro.' }
    ]
  },
  'FER-RAC-01': {
    name: 'Humano das Fortalezas', look: 'estatura variada, ombros curtidos de marreta e balde, mãos calejadas de cabo de ferro e agulha grossa',
    good: 'Lê o vento e não perde o passo na rajada', bad: 'Enxerga pior no escuro, e pancada pesada quebra',
    rules: { hp: -1, skies: { vento: { esquiva: 5 }, noite: { esquiva: -3 } }, meet: { likes: ['carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: '{cap} bate a ponta da bota na soleira antes de entrar. O taberneiro olha para a soleira e depois para o resto da casa.' },
      { text: 'O vigia pede carta de frete a {cap}. Confere o saco, confere a carta e confere o saco de novo, que a carta ele não sabe ler.' }
    ]
  },
  'FER-RAC-02': {
    name: 'Folino', look: 'tronco largo com peito em barril que sobe e desce devagar, ombros quadrados, antebraços grossos e pele entre cinza quente e cobre fosco',
    good: 'Mais vida, e o calor não cansa', bad: 'Escorrega na chuva, o frio trava as juntas, e come mais no mar',
    rules: { hp: 4, food: 1, base: { esquiva: -1 }, skies: { calor: { breath: -4 }, chuva: { esquiva: -5 }, frio: { breath: 2 } }, meet: { likes: ['ferreiro', 'carpinteiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O banco range quando {cap} senta. O dono da estalagem range junto.' },
      { text: '{cap} solta o ar devagar, e a vela da mesa ao lado se apaga. O freguês acende de novo e muda a vela de lado.' },
      { text: 'Um armeiro mostra a {cap} uma brasa que caiu da forja. Quando ele acha a pinça, {cap} já devolveu a brasa.' }
    ]
  },
  'FER-RAC-03': {
    name: 'Alveno', look: 'silhueta alta e enxuta de ossos secos, pele pálida como cal molhada, cabelo branco-areia e pálpebras espessas sobre olhos cinza-azulados',
    good: 'O frio não cansa, o vento não tira o passo, e enxerga na neblina', bad: 'Menos vida, e o calor cansa bem mais',
    rules: { hp: -3, skies: { frio: { breath: -3 }, vento: { esquiva: 4 }, calor: { breath: 3 } }, clearSight: ['neblina'], meet: { likes: ['guarda_cais'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'Um freguês jura que gente como {cap} não sente fome. {cap} pede o segundo prato sem piscar.' },
      { text: '{cap} aponta fumaça no horizonte. O patrulheiro limpa a luneta, olha e limpa a luneta de novo.' },
      { text: 'Neva de lado. {cap} para no meio da rua para ajeitar a gola, e a rua inteira espera lá de dentro.', at: ['Mar do Norte'] }
    ]
  },
  'FER-RAC-04': {
    name: 'Dunano', look: 'porte esguio e fibroso, pernas compridas e secas, pele cor de areia queimada e cílios duplos espessos sobre olhos âmbar',
    good: 'O calor não cansa, e sol forte é onde o passo sai melhor', bad: 'O frio cansa bem mais e prende o movimento, e no norte o porto cobra a mais',
    rules: { skies: { calor: { breath: -4, esquiva: 3 }, frio: { breath: 4, esquiva: -5 } }, prices: { 'Mar do Norte': 1.05 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O guarda revista a trouxa de {cap}. Revista outra vez. Acha areia nas duas.' },
      { text: '{cap} atravessa o trapiche ao meio-dia sem sapato. Um menino tenta e volta aos pulos.' },
      { text: '{cap} veste o casaco, depois o outro casaco. O dono da pensão oferece mais lenha e já diz o preço.', at: ['Mar do Norte'] }
    ]
  },
  'FER-RAC-05': {
    name: 'Musguino', look: 'estatura miúda de ossos ágeis, pele em tom de oliva apagado, cabelo escuro e fino, orelhas curtas de bico discreto e pés largos',
    good: 'Na mata, esquiva melhor e acha o que usar', bad: 'Menos vida, a rajada empurra, e ar quente cansa mais',
    rules: { hp: -3, grounds: { mata: { esquiva: 6, ambiente: 4 } }, skies: { vento: { esquiva: -5 }, calor: { breath: 2 } }, meet: { likes: ['curandeiro', 'carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O soldado do portão pergunta a {cap} para quem espiona. {cap} pergunta quem está pagando.' },
      { text: '{cap} vira uma folha do vaso da entrada e faz uma careta. A dona do vaso passa a tarde olhando para o vaso.' },
      { text: 'Um calafate enfia a mão na fresta da barrica e não alcança. {cap} enfia o braço inteiro, e o calafate acha um banco para sentar.' }
    ]
  },
  'FER-RAC-06': {
    name: 'Cornado', look: 'corpo denso de ombros largos, pele em tom de grafite fosco e dois cornos curtos e rombudos na testa, voltados para trás',
    good: 'Mais vida, e firme em ruína e na chuva', bad: 'Afunda na água, passo mais lento, e a pouca conversa atrapalha acordo',
    rules: { hp: 4, swim: 'mal', base: { esquiva: -3, voz: -4 }, grounds: { ruina: { esquiva: 5 } }, skies: { chuva: { esquiva: 4 } }, meet: { likes: ['estivador'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Uma janela fecha antes de {cap} pedir qualquer coisa. {cap} ia pedir licença para passar.' },
      { text: '{cap} esquece a viga baixa da taverna. A viga range, e o taberneiro vai ver se foi a viga.' },
      { text: 'O chapeleiro mede a cabeça de {cap}, corta dois buracos na aba e cobra pelos buracos.' }
    ]
  },
  'DET-RAC-01': {
    name: 'Humano dos Portos', look: 'estatura variada, ombros marcados de remo e garoa, mãos com tinta de carimbo e giz de doca',
    good: 'Conhece beco de porto e não perde o passo na neblina', bad: 'Um pouco menos de vida, enxerga pior no escuro, e o frio cansa mais',
    rules: { hp: -2, grounds: { porto: { engano: 2 } }, skies: { neblina: { esquiva: 4 }, noite: { esquiva: -3 }, frio: { breath: 2 } }, meet: { likes: ['escriba'], dislikes: ['aposentado'] } },
    lines: [
      { text: 'Um morador antigo pergunta de que barco {cap} desceu. {cap} responde, e ele vai até a ponta do cais conferir o barco.' },
      { text: '{cap} entra na fila da alfândega e já tira o papel certo do bolso. O funcionário procura outro papel para pedir.' }
    ]
  },
  'DET-RAC-02': {
    name: 'Noitino', look: 'corpo leve e seco, braços compridos, pés estreitos e olhos grandes e afastados em tom de âmbar sob sobrancelhas ralas',
    good: 'Enxerga no escuro, e telhado molhado não derruba', bad: 'Menos vida, sol forte cega, e golpe de luz dói mais',
    rules: { hp: -3, skies: { noite: { esquiva: 5 }, chuva: { esquiva: 5 }, calor: { esquiva: -5 } }, clearSight: ['noite'], elem: { luz: 1.15 }, meet: { likes: ['marinheiro_mercante'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'Sumiu um colar de um sótão na semana passada. O guarda pergunta a {cap} sobre o colar, sobre a semana e sobre o sótão.' },
      { text: 'O farol passa, e {cap} fecha os olhos um instante antes. O homem ao lado, que não fechou, tropeça no balde.' },
      { text: '{cap} avisa que o cabo do guindaste está solto. São dez da noite, e o vigia precisa de duas lanternas para concordar.' }
    ]
  },
  'DET-RAC-03': {
    name: 'Lajino', look: 'estatura média e tronco quadrado, pele fosca cor de calcário claro ou giz cinza, dedos de nós largos e unhas grossas e retas',
    good: 'Um pouco mais de vida, e o frio não cansa', bad: 'O passo pesado esquiva um pouco pior, e o calor cansa bem mais',
    rules: { hp: 3, base: { esquiva: -2 }, skies: { frio: { breath: -3 }, calor: { breath: 4 } }, meet: { likes: ['escriba'], dislikes: ['ambulante'] } },
    lines: [
      { text: '{cap} espera a vez sem se mexer. Um entregador pendura o guarda-chuva em {cap} e só percebe na saída.' },
      { text: 'Faz sol na praça, e ninguém vê uma gota de suor em {cap}. A vendedora de leques desiste antes de começar.' },
      { text: 'Um banqueiro pede a {cap} para olhar o cofre um minuto. Volta duas horas depois, e {cap} ainda está olhando.' }
    ]
  },
  'DET-RAC-04': {
    name: 'Drenano', look: 'silhueta flexível, pescoço largo com três fendas de brânquia sob o maxilar, pele lisa e úmida em azul-ardósia e dedos levemente palmados',
    good: 'Nada bem, a chuva não atrapalha, e golpe de água dói menos', bad: 'Menos vida, e calor e vento secam as fendas e cansam mais',
    rules: { hp: -2, swim: 'bem', skies: { chuva: { esquiva: 5 }, frio: { breath: -1 }, calor: { breath: 3 }, vento: { breath: 2 } }, elem: { agua: 0.9 }, meet: { likes: ['barqueiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O garçom diz a {cap} que a mesa está reservada. As outras seis também. A casa está vazia.' },
      { text: 'Uma corrente prende a boia no fundo do canal. {cap} desce, a boia sobe, e o prático do cais finge que ia pular.' },
      { text: '{cap} levanta a gola antes de entrar no armazém de grão. Sai tossindo, e o dono também, de tanto olhar.' }
    ]
  },
  'DET-RAC-05': {
    name: 'Fuligino', look: 'porte esguio e comprido, clavículas marcadas, pele acinzentada com manchas naturais cor de carvão nas têmporas e na dobra dos dedos',
    good: 'Neblina e fumaça não atrapalham, e se mexe bem em lugar apertado', bad: 'Menos vida, e fogo aberto dói mais e irrita a garganta',
    rules: { hp: -3, grounds: { ruina: { esquiva: 5 } }, skies: { neblina: { esquiva: 5 }, calor: { breath: 2 } }, clearSight: ['neblina'], elem: { fogo: 1.1 }, meet: { likes: ['faroleiro'], dislikes: ['escriba'] } },
    lines: [
      { text: 'A dona da pensão manda {cap} lavar as mãos. {cap} mostra que já lavou, e ela lava as dela, por via das dúvidas.' },
      { text: '{cap} cheira o ar e pede que ninguém acenda o cachimbo. O caldeireiro acha o cano furado e guarda o cachimbo por uma semana.' },
      { text: 'Uma mulher de perfume doce senta perto de {cap}. {cap} tosse, ela se ofende, e o perfume fica.' }
    ]
  },
  'DET-RAC-06': {
    name: 'Diquense', look: 'corpo largo e maciço de pescoço curto, antebraços grossos como travessa de cais e pele cinza-bronze de grão espesso',
    good: 'Mais vida, e a chuva não tira o passo', bad: 'Lento na esquiva, e come mais no mar',
    rules: { hp: 5, food: 1, base: { esquiva: -5 }, skies: { chuva: { esquiva: 6 } }, meet: { likes: ['estivador', 'ferreiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O porteiro do clube manda {cap} deixar a capa, a ferramenta e, se possível, os ombros do lado de fora.' },
      { text: 'Dois estivadores discutem como subir a caldeira. {cap} sobe a caldeira, e eles continuam discutindo.' },
      { text: 'O barqueiro senta {cap} no meio do bote. Pensa mais um pouco e senta na outra ponta com todas as malas.' }
    ]
  },
  'GRI-RAC-01': {
    name: 'Humano dos Grimórios', look: 'estatura variada, ombros curtidos de remo e pá de forno, mãos marcadas de cola de farinha e tinta azulada',
    good: 'Se arranja com o que tiver no lugar', bad: 'Menos vida: golpe pesado derruba, e o calor cansa um pouco mais',
    rules: { hp: -3, base: { ambiente: 2 }, skies: { calor: { breath: 1 } }, meet: { likes: ['lavrador'], dislikes: ['escriba'] } },
    lines: [
      { text: '{cap} emenda a alça da sacola com barbante e um prego torto. A feirante pergunta quanto custa uma igual.' },
      { text: 'Num salão de brasão limpo, alguém pergunta a {cap} de que família. A resposta é curta, e o assunto passa a ser o tempo.' }
    ]
  },
  'GRI-RAC-02': {
    name: 'Folhano', look: 'silhueta alta e enxuta, pescoço comprido, dedos longos, orelhas chatas e largas como folha dobrada e cabelo fino que se mexe com qualquer brisa',
    good: 'Ouve o golpe no escuro, e o vento é aliado na esquiva', bad: 'Menos vida, e golpe de raio dói mais: o estrondo fica no ouvido',
    rules: { hp: -4, grounds: { conves: { esquiva: 3 } }, skies: { vento: { esquiva: 6 }, noite: { esquiva: 4 } }, clearSight: ['noite'], elem: { raio: 1.15 }, meet: { likes: ['escriba'], dislikes: ['estivador'] } },
    lines: [
      { text: 'Um estivador faz uma piada sobre orelha de papelão, bem baixinho, do outro lado do trapiche. {cap} responde.' },
      { text: 'O navio apita. {cap} tapa os ouvidos um pouco antes, e o cachorro do cais também.' },
      { text: '{cap} avisa que o cabo do mastro vai abrir. O mestre de vela não ouve nada, até ouvir.' }
    ]
  },
  'GRI-RAC-03': {
    name: 'Broquino', look: 'estatura baixa e peito muito largo, antebraços curtos e maciços, nariz chato de narinas abertas e pele avermelhada de tijolo cozido',
    good: 'Firme no convés, e o calor não cansa', bad: 'Afunda na água, braço curto alcança menos do lugar, e o frio endurece os joelhos',
    rules: { hp: 2, swim: 'mal', base: { ambiente: -4 }, grounds: { conves: { esquiva: 6 } }, skies: { calor: { breath: -4 }, frio: { breath: 2 } }, meet: { likes: ['ferreiro', 'carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O porteiro aponta a {cap} a entrada dos fundos. {cap} conserta a dobradiça da entrada dos fundos e manda a conta para a da frente.' },
      { text: 'O barco joga, e a taverna do convés escorrega inteira para bombordo. {cap} segura o copo e mais dois fregueses.' },
      { text: '{cap} fareja e diz que o forno do padeiro está frio demais. O padeiro discute, prova o pão e para de discutir.' }
    ]
  },
  'GRI-RAC-04': {
    name: 'Seivado', look: 'porte fino e firme, pele seca e fibrosa em tom de cortiça clara com veios discretos nos ombros e pulsos, cabelo grosso como fibra de cipó',
    good: 'Pisa firme na chuva e na mata', bad: 'Fogo dói mais, o calor resseca e cansa, e viagem longa pede mais comida',
    rules: { food: 1, grounds: { mata: { esquiva: 4 } }, skies: { chuva: { esquiva: 7 }, calor: { breath: 3 } }, elem: { fogo: 1.15 }, meet: { likes: ['curandeiro'], dislikes: ['marinheiro_mercante'] } },
    lines: [
      { text: 'O mercante tranca o porão de mantimentos quando {cap} sobe a bordo. Depois abre, porque o cheiro de mofo já estava lá.' },
      { text: 'Chove, e a feira se cobre de lona. {cap} fica do lado de fora, de rosto para cima, atrapalhando a fila.' },
      { text: 'Uma boticária mostra duas raízes iguais a {cap}. {cap} empurra uma para longe com um dedo só.' }
    ]
  },
  'GRI-RAC-05': {
    name: 'Gizeno', look: 'corpo miúdo de ombros estreitos, pele muito pálida e seca como papel, olhos redondos e claros como vidro embaçado e pó de giz nos dedos',
    good: 'Enxerga na penumbra e engana melhor de noite', bad: 'Menos vida, sol forte queima a vista, golpe de luz dói mais, e o frio cansa mais',
    rules: { hp: -5, skies: { noite: { engano: 4 }, calor: { esquiva: -4 }, frio: { breath: 2 } }, clearSight: ['noite'], elem: { luz: 1.15 }, meet: { likes: ['escriba', 'tecelao'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um arquivista estende a {cap} um mapa em branco. {cap} lê o mapa em voz alta.' },
      { text: '{cap} aperta a mão do balconista. O balconista passa o resto da tarde com cara de professor.' },
      { text: 'A vizinha comenta que {cap} só sai depois do pôr do sol. O marido dela também, mas dele ela não comenta.' }
    ]
  },
  'GRI-RAC-06': {
    name: 'Turfense', look: 'porte médio de costelas largas, pele cor de barro escuro, pelo espesso acima dos tornozelos e dois chifres baixos e chatos virados para trás',
    good: 'Um pouco mais de vida, chuva e lama não atrapalham, e o frio não cansa', bad: 'O calor cansa bem mais, e os chifres enroscam no convés',
    rules: { hp: 2, grounds: { conves: { esquiva: -5 } }, skies: { chuva: { esquiva: 5 }, frio: { breath: -3 }, calor: { breath: 4 } }, meet: { likes: ['barqueiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'Um guarda faz graça dos chifres de {cap}. Depois esbarra no ombro de {cap} e perde o fio da graça.' },
      { text: 'A rede secando no varal agarra {cap} pela testa. O pescador vem soltar e, por costume, confere o peso.' },
      { text: 'A carroça do correio atola. {cap} empurra, e o cavalo olha para trás para ver quem foi.' }
    ]
  },
  'RUN-RAC-01': {
    name: 'Humano de Runeterra', look: 'estatura e pele de todo tipo, mãos marcadas de remo, de forja ou de pena, e roupa que denuncia o porto de onde veio',
    good: 'Junta gente depressa e se faz ouvir', bad: 'Frio e calor cansam mais, e a neblina tira o rumo',
    rules: { base: { voz: 3 }, skies: { calor: { breath: 1 }, frio: { breath: 1 }, neblina: { esquiva: -4 } }, meet: { likes: ['marinheiro_mercante'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'O vendedor de corda ouve o sotaque de {cap} e lembra que o preço subiu. Subiu agora.' },
      { text: '{cap} faz uma pergunta no balcão, e em pouco tempo há seis pessoas respondendo. Duas delas sabem do que se trata.' }
    ]
  },
  'RUN-RAC-02': {
    name: 'Felpudo', look: 'gente pequena, da altura da cintura de um marujo, de pelo curto e felpudo, orelhas compridas, nariz inquieto e dedos curtos e ágeis',
    good: 'Difícil de acertar, e some no mato', bad: 'Menos vida, água funda leva embora, e vento forte carrega',
    rules: { hp: -5, swim: 'mal', base: { esquiva: 3 }, grounds: { mata: { esquiva: 3, engano: 4 } }, skies: { vento: { esquiva: -6 } }, meet: { likes: ['ferreiro'], dislikes: ['estivador'] } },
    lines: [
      { text: 'Um marujo faz voz de criança para falar com {cap}. {cap} responde com voz de credor, e o marujo se lembra de um compromisso.' },
      { text: 'A engrenagem caiu dentro do cano. O mestre da oficina olha para o cano, olha para {cap} e oferece almoço.' },
      { text: 'O nariz de {cap} se mexe. O cozinheiro tampa a panela, mas o nariz já sabe.' }
    ]
  },
  'RUN-RAC-03': {
    name: 'Encantado', look: 'corpo de gente com algo de bicho: orelhas pontudas, cauda fina ou penas nos ombros, e olhos que brilham no escuro',
    good: 'Passo leve na mata e no mastro, e percebe perigo no escuro', bad: 'Porto cheio e barulhento atrapalha a esquiva, e golpe de fogo dói mais',
    rules: { grounds: { mata: { esquiva: 6 }, conves: { esquiva: 4 }, porto: { esquiva: -4, engano: -2 } }, clearSight: ['noite'], elem: { fogo: 1.1 }, meet: { likes: ['monge'], dislikes: ['ambulante'] } },
    lines: [
      { text: 'Um feirante pergunta se a cauda de {cap} está à venda. {cap} pergunta se o nariz dele está.' },
      { text: 'O gato do armazém senta na frente de {cap} e mia por um bom tempo. {cap} concorda com a maior parte.' },
      { text: 'O martelo do estaleiro começa a bater. {cap} abaixa as orelhas e atravessa o cais com pressa.' }
    ]
  },
  'RUN-RAC-04': {
    name: 'Guelreiro', look: 'corpo esguio coberto de escamas pequenas em verde-oliva ou azul de baía, guelras finas atrás da orelha e dedos unidos por pele',
    good: 'Nada bem e sente a tempestade antes: a chuva não derruba', bad: 'Sol forte racha as escamas e cansa bem mais, e vento seco também',
    rules: { swim: 'bem', skies: { chuva: { esquiva: 6 }, calor: { breath: 4 }, vento: { breath: 1 } }, elem: { agua: 0.9, fogo: 1.1 }, meet: { likes: ['pescador'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'O taberneiro troca a cadeira antes de {cap} sentar. A nova tem três pernas, mas está seca.' },
      { text: '{cap} prova a água do cais com a ponta do dedo e recolhe a roupa do varal. O céu está limpo. A vizinha recolhe também.' },
      { text: 'Um caçador de casco afundado paga uma bebida a {cap} e desenha um mapa na mesa. O taberneiro apaga o mapa com o pano.' }
    ]
  },
  'RUN-RAC-05': {
    name: 'Geadino', look: 'estatura alta, pele clara ou azulada, cabelo muito claro, olhos de cor gelada e geada fina nos cílios e nas unhas',
    good: 'O frio não cansa, a nevasca não atrapalha, e golpe de gelo dói menos', bad: 'O calor cansa bem mais, e fogo dói mais',
    rules: { skies: { frio: { breath: -3 }, vento: { esquiva: 4 }, calor: { breath: 4 } }, elem: { gelo: 0.85, fogo: 1.15 }, prices: { 'Mar do Norte': 0.95 }, meet: { likes: ['carpinteiro'], dislikes: ['taberneiro'] } },
    lines: [
      { text: 'Alguém pede a {cap} para segurar uma bebida. Volta dez minutos depois, e a bebida está no ponto.' },
      { text: 'O ferreiro convida {cap} para entrar na forja. {cap} prefere conversar da porta. Da porta da rua.' },
      { text: 'A neve fecha a rua, e só {cap} anda nela. Três recados e um pão vão junto, de favor.', at: ['Mar do Norte'] }
    ]
  },
  'RUN-RAC-06': {
    name: 'Penedão', look: 'corpo enorme, muito mais alto que uma pessoa comum, pele grossa cinza-azulada, nariz largo, pelo grosso nos braços e dentes tortos',
    good: 'Mais vida, e o frio cansa menos', bad: 'Alvo grande e lento, afunda na água, come mais no mar, e o calor cansa mais',
    rules: { hp: 6, swim: 'mal', food: 1, base: { esquiva: -5 }, grounds: { ruina: { esquiva: -3 } }, skies: { frio: { breath: -2 }, calor: { breath: 2 } }, meet: { likes: ['carpinteiro'], dislikes: ['guarda_cais'] } },
    lines: [
      { text: 'A estalagem tem quarto, tem cama e tem uma porta. O dono olha para {cap} e admite que o problema é a porta.' },
      { text: 'Os guardas fecham a rua para {cap} passar. {cap} só queria saber onde fica a rua.' },
      { text: 'Um mestre de estaleiro pede a {cap} para segurar o mastro um instante. Depois vai almoçar.' }
    ]
  },
  'RUN-RAC-07': {
    name: 'Areano', look: 'figura alta e forte com cabeça de bicho do deserto, pele cor de areia ou bronze velho e marcas douradas que brilham no sol',
    good: 'Um pouco mais de vida, o calor não cansa, e golpe de luz dói menos', bad: 'O convés e o frio úmido deixam o corpo lento e cansam mais',
    rules: { hp: 2, grounds: { conves: { esquiva: -6 } }, skies: { calor: { breath: -4 }, frio: { breath: 3 }, chuva: { esquiva: -3 } }, elem: { luz: 0.9 }, meet: { likes: ['escriba'], dislikes: ['marinheiro_mercante'] } },
    lines: [
      { text: 'Um velho se ajoelha quando {cap} passa. Era para amarrar a bota, diz ele depois, mas a bota não tem cadarço.' },
      { text: 'Duas crianças apostam se a cabeça de {cap} é máscara. {cap} boceja, e a aposta termina.' },
      { text: 'Um marinheiro garante que gente como {cap} não existe. {cap} pede licença para passar, e ele dá.' }
    ]
  },
  'RUN-RAC-08': {
    name: 'Embainhado', look: 'corpo emprestado com placas de ferro gasto e veias escuras, olhos que brilham em vermelho ou azul e uma arma velha que nunca sai da mão',
    good: 'Mais vida: aguenta ferida que derrubaria outra pessoa', bad: 'Corpo emprestado responde tarde na esquiva, ninguém quer conversa, e o porto cobra a mais',
    rules: { hp: 5, base: { esquiva: -4, voz: -5 }, prices: { rest: 1.05 }, meet: { likes: ['contrabandista'], dislikes: ['taberneiro', 'monge'] } },
    lines: [
      { text: 'A placa da taverna manda deixar as armas na porta. {cap} lê a placa. O taberneiro lê {cap} e vira a placa.' },
      { text: 'A rua fica vazia na frente de {cap}. Só um cachorro não sai, e late para a arma, não para {cap}.' },
      { text: 'Um homem de anel oferece uma fortuna por {cap}. Fala olhando para o cabo da arma, e o cabo parece ouvir.' }
    ]
  },
  'RUN-RAC-09': {
    name: 'Fendeiro', look: 'corpo com placas de carapaça escura ou cor de pérola, quitina nos braços e olhos sem pálpebra',
    good: 'Mais vida, e sente movimento no escuro', bad: 'Sol forte deixa lento, fogo e luz doem mais, e o porto não recebe bem',
    rules: { hp: 4, base: { voz: -4 }, skies: { calor: { esquiva: -6 } }, clearSight: ['noite'], elem: { luz: 1.15, fogo: 1.1 }, prices: { rest: 1.05 }, meet: { likes: [], dislikes: ['guarda_cais', 'marinheiro_mercante'] } },
    lines: [
      { text: 'A corrente do cais sobe quando {cap} chega perto. O guarda diz que é manutenção. A corrente tem ferrugem de dez anos.' },
      { text: '{cap} puxa a manga até o pulso. A costureira vê, não diz nada e mostra um pano mais comprido.' },
      { text: 'Um comprador de casca olha o braço de {cap} e faz uma conta nos dedos. {cap} olha de volta sem piscar, e ele perde a conta.' }
    ]
  },
  'RUN-RAC-10': {
    name: 'Brumoso', look: 'corpo pálido e meio translúcido nas bordas, roupa de outra época e um frio que embaça o vidro por perto',
    good: 'Enxerga na noite e na neblina, e o frio não cansa', bad: 'Menos vida, sol forte atrapalha, e golpe de luz dói mais',
    rules: { hp: -3, skies: { neblina: { esquiva: 5 }, noite: { esquiva: 4 }, frio: { breath: -3 }, calor: { esquiva: -5 } }, clearSight: ['noite', 'neblina'], elem: { luz: 1.15 }, meet: { likes: [], dislikes: ['marinheiro_mercante', 'pescador'] } },
    lines: [
      { text: 'Um marujo joga sal por cima do ombro quando vê {cap}. Acerta a sopa de quem vinha atrás.' },
      { text: '{cap} paga com uma moeda antiga. O balconista morde a moeda, olha a data e devolve o troco com muito respeito.' },
      { text: 'O espelho da barbearia embaça quando {cap} passa. O barbeiro limpa, e o freguês pede para ele não limpar.' }
    ]
  },
  'RUN-RAC-11': {
    name: 'Calhau', look: 'corpo de rocha cinza-esverdeada coberto de musgo e samambaia, com fendas no peito que brilham como barro quente',
    good: 'Mais vida, e sente o passo no chão mesmo no escuro', bad: 'Afunda direto na água, lento na esquiva, e frio que racha pedra cansa mais e dói mais',
    rules: { hp: 6, swim: 'mal', base: { esquiva: -5 }, skies: { frio: { breath: 3 } }, clearSight: ['noite'], elem: { gelo: 1.1 }, meet: { likes: ['lavrador'], dislikes: ['ferreiro'] } },
    lines: [
      { text: 'Um passarinho pousa no ombro de {cap} e começa a carregar palha. {cap} para de andar, por educação.' },
      { text: 'Um mineiro bate com o nó do dedo em {cap}, distraído. {cap} bate de volta, e o mineiro senta.' },
      { text: 'O barqueiro cobra de {cap} como carga. {cap} pergunta se carga pode reclamar, e ele refaz a conta.' }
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
  // Runeterra não está em CULTURAS (comum.mjs), então o nome sai da linha de cabeçalho da própria raça.
  const c = e.cultura || (String(e.cab || e.texto || '').match(/cultura:\s*([^·`\n]+)/) || [])[1] || '';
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
    falta.delete(e.id);
    const raca = { id: e.id, name: r.name, culture: cultura(e), look: r.look, good: r.good, bad: r.bad, rules: { ...NEUTRA, ...(r.rules || {}) }, lines: r.lines || [], neutral: !REGRAS[e.id], golpe: golpeDaRaca(e.id), body: linha(e.texto, 'Corpo'), world: linha(e.texto, 'Como o mundo trata') };
    if (!raca.body || !raca.world) problemas.push(`${e.id}: falta o texto de Corpo ou de Como o mundo trata`);
    racas.push(raca);
  }
  for (const id of falta) problemas.push(`${id}: tem regra, mas não existe no códex`);
  for (const id of Object.keys(GOLPES)) if (!racas.some(x => x.id === id)) problemas.push(`${id}: tem golpe em GOLPES, mas não existe no códex`);
  // O humano dos Corsários vem primeiro; depois cada cultura junta, na ordem do códex, para a criação mostrar em grupos.
  const padrao = racas.find(x => x.id === RACA_PADRAO);
  const ordemCultura = [...new Set([padrao && padrao.culture, ...racas.map(x => x.culture)])];
  const pos = new Map(racas.map((x, i) => [x.id, i]));
  racas.sort((a, b) => (ordemCultura.indexOf(a.culture) - ordemCultura.indexOf(b.culture))
    || (Number(b.id === RACA_PADRAO) - Number(a.id === RACA_PADRAO)) || (pos.get(a.id) - pos.get(b.id)));
  return { racas, problemas };
}
