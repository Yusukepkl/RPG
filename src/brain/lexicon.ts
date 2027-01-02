/**
 * Léxico sensorial e marítimo em PT-BR coloquial para o motor de prosa (`src/brain/lexicon.ts`).
 * Alinhado a `docs/lore/codex/guias/narrador-tom-e-falas.md`:
 * presente, concreto, humor seco, zero adjetivos gastos e zero termos de sistema.
 */

import type { DirectorBeat, PowerLayerId, SeaRegion } from './types';

export interface LexiconFragment {
  readonly id: string;
  readonly text: string;
}

export const REGION_ATMOSPHERE: Readonly<Record<SeaRegion, readonly LexiconFragment[]>> = Object.freeze({
  east_blue: [
    { id: 'reg-eb-1', text: 'O cheiro de peixe fresco e corda molhada sobe do trapiche.' },
    { id: 'reg-eb-2', text: 'Gaivotas brigam por resto de isca enquanto o cais acorda.' },
    { id: 'reg-eb-3', text: 'A maré baixa deixa sal seco nos pilastrões de madeira.' },
    { id: 'reg-eb-4', text: 'Vento morno de terra empurra fumaça de cozinha até a proa.' },
    { id: 'reg-eb-5', text: 'O sino do ancoradouro bate curto no meio da conversa do porto.' },
    { id: 'reg-eb-6', text: 'A água calma do canal espelha as lanternas acesas cedo.' },
  ],
  west_blue: [
    { id: 'reg-wb-1', text: 'Fumaça de forja e óleo de engrenagem pesam sobre o cais de pedra.' },
    { id: 'reg-wb-2', text: 'Guindastes de ferro rangem ao descarregar caixotes lacrados.' },
    { id: 'reg-wb-3', text: 'A brisa do oeste traz cheiro de carvão molhado e tinta fresca.' },
    { id: 'reg-wb-4', text: 'O cais de concreto vibra com passos apressados de estivadores.' },
    { id: 'reg-wb-5', text: 'Lâmpadas de vidro grosso cortam a neblina baixa do ancoradouro.' },
    { id: 'reg-wb-6', text: 'Correntes de aço batem contra o casco na virada da maré.' },
  ],
  north_blue: [
    { id: 'reg-nb-1', text: 'O vento frio do norte morde a mão nua e endurece o cabo molhado.' },
    { id: 'reg-nb-2', text: 'Geada fina gruda na amurada antes mesmo do sol subir.' },
    { id: 'reg-nb-3', text: 'A água cinzenta bate seca contra o casco sem dar trégua.' },
    { id: 'reg-nb-4', text: 'Fumaça branca sai da boca de quem puxa rede no trapiche.' },
    { id: 'reg-nb-5', text: 'O ar gelado carrega cheiro de pinho queimado e ferro frio.' },
    { id: 'reg-nb-6', text: 'Nuvens baixas encostam no topo do mastro e abafam o porto.' },
  ],
  south_blue: [
    { id: 'reg-sb-1', text: 'O calor seco racha o breu do convés e faz o sal arder no rosto.' },
    { id: 'reg-sb-2', text: 'Vento quente do sul traz poeira vermelha das docas até a vela.' },
    { id: 'reg-sb-3', text: 'Madeira estala sob o sol alto enquanto o porto negocia à sombra.' },
    { id: 'reg-sb-4', text: 'Cheiro de especiaria e suor cobre o cais cheio de carroças.' },
    { id: 'reg-sb-5', text: 'A água clara deixa ver o casco raspando perto do banco de areia.' },
    { id: 'reg-sb-6', text: 'Cigarras cortam o silêncio do meio-dia atrás dos armazéns.' },
  ],
  grand_line: [
    { id: 'reg-gl-1', text: 'A bússola treme dois dedos fora do rumo e a chuva cai de lado.' },
    { id: 'reg-gl-2', text: 'O vento vira na mesma frase, trazendo calor e granizo juntos.' },
    { id: 'reg-gl-3', text: 'Correnteza funda puxa o leme com força de bicho grande.' },
    { id: 'reg-gl-4', text: 'Espuma grossa sobe pela proa sob um céu partido em duas cores.' },
    { id: 'reg-gl-5', text: 'Ninguém no cais estranha quando a maré inverte fora da hora.' },
    { id: 'reg-gl-6', text: 'O sal pesado cobre as lanternas e faz cada cabo pesar o dobro.' },
  ],
  new_world: [
    { id: 'reg-nw-1', text: 'O mar escuro range sob o casco e quem trabalha no cais fala pouco.' },
    { id: 'reg-nw-2', text: 'Relâmpago seco risca o horizonte sem trazer uma gota de chuva.' },
    { id: 'reg-nw-3', text: 'A água pesada empurra a quilha como pedra solta no fundo.' },
    { id: 'reg-nw-4', text: 'O porto calado mede cada recém-chegado pelo peso da âncora.' },
    { id: 'reg-nw-5', text: 'Vento duro rasga a bandeira e testa cada nó do cordame.' },
    { id: 'reg-nw-6', text: 'Fumaça de carvão e ferro quente toma o ar antes do anoitecer.' },
  ],
});

export const BEAT_MOVEMENT: Readonly<Record<DirectorBeat, readonly LexiconFragment[]>> = Object.freeze({
  exploracao: [
    { id: 'mov-exp-1', text: 'A vigia aponta um bote sem lanterna rasgando a borda do canal.' },
    { id: 'mov-exp-2', text: 'Um estivador troca duas caixas de lugar assim que nota o casco.' },
    { id: 'mov-exp-3', text: 'O navegador dobra a carta molhada e mede o tempo que resta de maré.' },
    { id: 'mov-exp-4', text: 'Um pescador recolhe a rede antes da hora e olha por cima do ombro.' },
    { id: 'mov-exp-5', text: 'O carpinteiro passa a mão numa tábua marcada com ferro quente.' },
    { id: 'mov-exp-6', text: 'Uma lanterna pisca duas vezes no telhado do armazém e apaga.' },
    { id: 'mov-exp-7', text: 'Corda fresca de outro porto aparece enrolada no cabeço do cais.' },
    { id: 'mov-exp-8', text: 'Um garoto de recados corta o beco correndo com um tubo lacrado.' },
  ],
  politica: [
    { id: 'mov-pol-1', text: 'O mestre do porto sorri com a boca e conta moeda com os olhos.' },
    { id: 'mov-pol-2', text: 'Dois fiscais fecham o livro de carga no instante em que o bando encosta.' },
    { id: 'mov-pol-3', text: 'Um intermediário limpa os óculos devagar antes de dizer o preço novo.' },
    { id: 'mov-pol-4', text: 'A mesa do fundo da taverna fica quieta quando o nome do navio passa.' },
    { id: 'mov-pol-5', text: 'O oficial bate o carimbo seco e deixa o recibo fora do alcance.' },
    { id: 'mov-pol-6', text: 'Um mercador oferece vinho barato enquanto mede o tamanho da tripulação.' },
    { id: 'mov-pol-7', text: 'A porta do depósito encosta devagar atrás de um olhar desconfiado.' },
    { id: 'mov-pol-8', text: 'O tabelião do cais risca uma linha e finge não notar quem chegou.' },
  ],
  combate: [
    { id: 'mov-cmb-1', text: 'A primeira lâmina pega no corrimão e arranca lasca de madeira.' },
    { id: 'mov-cmb-2', text: 'Um arpéu morde a amurada e puxa o convés dois palmos pro lado.' },
    { id: 'mov-cmb-3', text: 'O chão molhado cede sob o salto e um barril rola entre os pés.' },
    { id: 'mov-cmb-4', text: 'A faísca do choque de ferro ilumina o rosto suado na frente do mastro.' },
    { id: 'mov-cmb-5', text: 'Um disparo curto estilhaça a lanterna e joga caco no trapiche.' },
    { id: 'mov-cmb-6', text: 'O adversário fecha o ângulo rápido, testando quem recua primeiro.' },
    { id: 'mov-cmb-7', text: 'O cabo arrebenta com um estalo seco e chicoteia a borda do barco.' },
    { id: 'mov-cmb-8', text: 'Duas botas cravam na tábua úmida antes do avanço direto.' },
  ],
  respiro: [
    { id: 'mov-rsp-1', text: 'A cozinheira mexe a panela com sal demais e ninguém se atreve a reclamar.' },
    { id: 'mov-rsp-2', text: 'O médico aperta a faixa no braço cansado sem levantar a voz.' },
    { id: 'mov-rsp-3', text: 'O carpinteiro espalha breu quente nas juntas enquanto assobia baixo.' },
    { id: 'mov-rsp-4', text: 'Dois tripulantes apostam o último pão seco num jogo de dados gastos.' },
    { id: 'mov-rsp-5', text: 'A gávea desce com café morno e fofoca fresca da feira do porto.' },
    { id: 'mov-rsp-6', text: 'A pedra de amolar corre devagar pela lâmina enquanto o casco balança.' },
    { id: 'mov-rsp-7', text: 'O timoneiro encosta as costas no mastro e tira sal da bota.' },
    { id: 'mov-rsp-8', text: 'Um violão desafinado puxa refrão de cais que metade do bando erra.' },
  ],
});

export const POWER_SENSORY_LINES: Readonly<Record<PowerLayerId, readonly LexiconFragment[]>> = Object.freeze({
  haki: [
    { id: 'pwr-haki-1', text: 'O ar pesa de repente e faz os joelhos mais fracos cederem um passo.' },
    { id: 'pwr-haki-2', text: 'A madeira sob a bota range antes mesmo do punho fechar.' },
  ],
  akuma_no_mi: [
    { id: 'pwr-akm-1', text: 'O corpo muda de jeito que carne comum não muda, enquanto a água abaixo puxa.' },
    { id: 'pwr-akm-2', text: 'A força da fruta responde no gesto, mas o sal do mar lembra o limite.' },
  ],
  chakra: [
    { id: 'pwr-chk-1', text: 'Dedos cruzam rápido e um sopro frio corta a nuca sem vento.' },
    { id: 'pwr-chk-2', text: 'Fumaça curta sobe do chão e some antes da poeira assentar.' },
  ],
  energia_amaldicoada: [
    { id: 'pwr-mal-1', text: 'Cheiro de ferro molhado sobe no ar e a sombra cai pro lado errado.' },
    { id: 'pwr-mal-2', text: 'Um cansaço fino aperta o peito de quem chega perto demais.' },
  ],
  mana: [
    { id: 'pwr-mna-1', text: 'Páginas viram sozinhas e um brilho curto tinge o convés molhado.' },
    { id: 'pwr-mna-2', text: 'O traço de mana acende no ar com estalo seco de faísca.' },
  ],
  reiatsu: [
    { id: 'pwr-rei-1', text: 'A chama da lanterna encolhe e o silêncio aperta o ouvido.' },
    { id: 'pwr-rei-2', text: 'O fio da lâmina vibra baixo, cobrando espaço ao redor.' },
  ],
  nen: [
    { id: 'pwr-nen-1', text: 'O ar tremula em volta dos ombros com intenção clara na pele.' },
    { id: 'pwr-nen-2', text: 'A aura fecha curta sobre o corpo, firme como lona esticada.' },
  ],
  respiracao: [
    { id: 'pwr-rsp-1', text: 'O fôlego assobia longo e o aço deixa um rastro vivo no ar.' },
    { id: 'pwr-rsp-2', text: 'A cadência da respiração acerta o passo antes da lâmina subir.' },
  ],
  ki: [
    { id: 'pwr-ki-1', text: 'A tábua racha sob o calcanhar e o ar estala em volta do punho.' },
    { id: 'pwr-ki-2', text: 'Calor firme sobe pela pele e levanta a poeira solta do chão.' },
  ],
  ferro_negro: [
    { id: 'pwr-fn-1', text: 'O ferro range na junta e o corpo continua firme depois do limite.' },
    { id: 'pwr-fn-2', text: 'Aço escuro segura o tranco sem ceder um dedo de terreno.' },
  ],
  alquimia: [
    { id: 'pwr-alq-1', text: 'As palmas batem juntas com cheiro de ozônio e a pedra muda de forma.' },
    { id: 'pwr-alq-2', text: 'Um risco rápido no chão cobra troca exata do metal ao redor.' },
  ],
  fator_mutante: [
    { id: 'pwr-mut-1', text: 'O músculo responde antes do aviso e a pele endurece no reflexo.' },
    { id: 'pwr-mut-2', text: 'O sangue desperto cobra calor alto enquanto dobra a força do braço.' },
  ],
  arsenal_vigilante: [
    { id: 'pwr-ars-1', text: 'O gancho trava na viga acima e a engenhoca arma sem fazer barulho.' },
    { id: 'pwr-ars-2', text: 'O cabo corre pela luva com precisão de quem já mediu cada saída.' },
  ],
});

export const BEAT_PRESSURE: Readonly<Record<DirectorBeat, readonly LexiconFragment[]>> = Object.freeze({
  exploracao: [
    { id: 'prs-exp-1', text: 'Se a maré virar antes da escolha, a pista vai embora com o canal.' },
    { id: 'prs-exp-2', text: 'A lanterna da patrulha já varre a segunda curva do cais.' },
    { id: 'prs-exp-3', text: 'Outro barco já solta as amarras de olho na mesma carga.' },
    { id: 'prs-exp-4', text: 'O tempo de porto curto cobra decisão antes do sino bater.' },
    { id: 'prs-exp-5', text: 'O cheiro de chuva grossa avisa que o rastro não dura meia hora.' },
    { id: 'prs-exp-6', text: 'A vigia avisa que duas velas desconhecidas apontam na barra.' },
  ],
  politica: [
    { id: 'prs-pol-1', text: 'Cada minuto parado na mesa encarece a saída do ancoradouro.' },
    { id: 'prs-pol-2', text: 'Dois ouvidos errados já escutam atrás da cortina de lona.' },
    { id: 'prs-pol-3', text: 'O acordo esfria rápido quando outro comprador entra pela porta.' },
    { id: 'prs-pol-4', text: 'Recusar sem plano fecha o estaleiro até a próxima lua.' },
    { id: 'prs-pol-5', text: 'A patrulha do cais espera só um pretexto pra lacrar o porão.' },
    { id: 'prs-pol-6', text: 'O silêncio da mesa pesa mais do que qualquer ameaça aberta.' },
  ],
  combate: [
    { id: 'prs-cmb-1', text: 'Segurar posição ali custa madeira do casco e fôlego do bando.' },
    { id: 'prs-cmb-2', text: 'O flanco direito abre espaço por dois segundos, não mais que isso.' },
    { id: 'prs-cmb-3', text: 'Se o segundo bote encostar, o convés fica pequeno demais.' },
    { id: 'prs-cmb-4', text: 'A mão cansada já sente o peso do ferro na troca curta.' },
    { id: 'prs-cmb-5', text: 'Quem perder o equilíbrio no piso molhado não levanta inteiro.' },
    { id: 'prs-cmb-6', text: 'A corda da vela principal ameaça ceder no próximo impacto.' },
  ],
  respiro: [
    { id: 'prs-rsp-1', text: 'A calma dura só até o próximo turno de guarda no farol.' },
    { id: 'prs-rsp-2', text: 'O estoque de água doce pede reabastecimento antes da saída.' },
    { id: 'prs-rsp-3', text: 'Um tripulante ainda esconde o corte na costela pra não sair da escala.' },
    { id: 'prs-rsp-4', text: 'A conversa leve não apaga a conta pendente no porto vizinho.' },
    { id: 'prs-rsp-5', text: 'O vento muda devagar, lembrando que a maré não espera ninguém.' },
    { id: 'prs-rsp-6', text: 'A fogueira baixa enquanto o porto volta a fechar as janelas.' },
  ],
});

export const WORLD_HOOKS: readonly LexiconFragment[] = Object.freeze([
  { id: 'hook-1', text: 'No cais, alguém pergunta por um bote sem luz que passou na virada da maré.' },
  { id: 'hook-2', text: 'O preço do ferro subiu desde que dois carregamentos sumiram na rota do sal.' },
  { id: 'hook-3', text: 'Um cartaz novo apareceu pregado por cima de outro ainda molhado de cola.' },
  { id: 'hook-4', text: 'Pescadores evitam a ponta norte desde que a patrulha dobrou a ronda.' },
  { id: 'hook-5', text: 'Corre na taverna que um estaleiro vizinho fechou as portas sem aviso.' },
  { id: 'hook-6', text: 'Um mensageiro de capa cinza paga o dobro por passagem rápida pro mar aberto.' },
  { id: 'hook-7', text: 'Dois navios mercantes ancoraram fora da barra preferindo não entrar no porto.' },
  { id: 'hook-8', text: 'O sino da capela bateu fora de hora quando um brigue sem bandeira cruzou o canal.' },
  { id: 'hook-9', text: 'Ferreiros do cais recusam encomenda grande até saber quem manda no trapiche.' },
  { id: 'hook-10', text: 'Uma carta sem remetente circula de mão em mão entre os pilotos da enseada.' },
]);
