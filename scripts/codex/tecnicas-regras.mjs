// O que o motor precisa saber de cada técnica das 12 culturas (docs/lore/codex/poderes/tecnicas-*.md).
// O texto mora no códex; aqui fica só a ligação com o jogo, pelo código da técnica, nunca pelo nome.
// Uma linha por técnica: código | caminhos que a ensinam | tipo e extras | frase curta da cena.
// - caminho: o fim do id em poderes/vias.md (ARMAMENTO = VIA-HAK-ARMAMENTO). Técnica sem caminho não entra no jogo.
// - tipo: ataque, defesa, mobilidade, percepcao, controle, suporte, cura ou anulacao (POWER_KIND_EFFECTS, em 02).
// - extras: elemento (ELEMENTOS, em elementos-regras.mjs); cura:N; nulo:x (POWER_NULLIFIERS); natureza:x (POWER_NATURES);
//   desgaste:N (o golpe também cansa quem bate); certeiro (não erra por rank); conserto:N (arma gasta).
// Força e custo não ficam aqui: saem do estágio e do rank, por CULTURE_TECH_RULES (02).

import { ELEMENTOS } from './elementos-regras.mjs';

/** Começo do id dos caminhos de cada sistema. */
export const VIAS = {
  haki: 'VIA-HAK-', chakra: 'VIA-CHK-', energia_amaldicoada: 'VIA-JJK-', mana: 'VIA-MAN-', reiatsu: 'VIA-REI-', nen: 'VIA-NEN-',
  respiracao: 'VIA-RES-', ki: 'VIA-KIX-', ferro_negro: 'VIA-FER-', alquimia: 'VIA-ALQ-', fator_mutante: 'VIA-MUT-', arsenal_vigilante: 'VIA-VIG-'
};

const TABELA = `
ATO-TEC-01|MENTE|percepcao|Um recado curto que só um ouvido escuta.
ATO-TEC-02|MENTE|defesa|Fecha a porta da cabeça antes de baterem.
ATO-TEC-03|MENTE|ataque|Nenhuma gota de sangue, e o homem no chão.
ATO-TEC-04|MENTE OMEGA|suporte|Todo mundo respira junto sem combinar.
ATO-TEC-05|ELEMENTOS|mobilidade vento|A vela enche num dia sem vento nenhum.
ATO-TEC-06|ELEMENTOS|controle agua|O cais inteiro perde a ponta do próprio braço.
ATO-TEC-07|ELEMENTOS|ataque raio|Uma nuvem só, e ela sabe onde mirar.
ATO-TEC-08|ELEMENTOS OMEGA|ataque vento desgaste:6|Calmo no meio. Em volta, ninguém fica de pé.
ATO-TEC-09|METAL|defesa|A faca muda de ideia a um palmo da camisa.
ATO-TEC-10|METAL|mobilidade|Sucata do cais vira chão debaixo do pé.
ATO-TEC-11|METAL|defesa|Chumbo e ferro dão a volta e caem longe.
ATO-TEC-12|METAL OMEGA|ataque desgaste:8|As âncoras sobem sozinhas do fundo.
ATO-TEC-13|FERAL|percepcao|O cheiro conta quem passou, e quando.
ATO-TEC-14|FERAL|cura cura:13|O corte fecha antes de alguém achar o pano.
ATO-TEC-15|FERAL|ataque|Baixo, rápido e com as garras na frente.
ATO-TEC-16|FERAL|defesa|Apanha, cospe e continua de pé.
ATO-TEC-17|ENERGIA|controle luz|Faíscas na altura dos olhos de quem vem.
ATO-TEC-18|ENERGIA|ataque|Uma carta comum, até encostar em alguma coisa.
ATO-TEC-19|ENERGIA|ataque|Tira a proteção dos olhos e olha para frente.
ATO-TEC-20|ENERGIA OMEGA|ataque fogo desgaste:8|Prende o ar, guarda o sol, solta os dois.
ATO-TEC-21|PASSAGEM|mobilidade|A porta continua trancada, e ele já entrou.
ATO-TEC-22|PASSAGEM|controle|O outro hesita: ninguém bate num rosto amigo.
ATO-TEC-23|PASSAGEM|ataque|Um estalo, cheiro de enxofre, e o soco vem de trás.
ATO-TEC-24|PASSAGEM|mobilidade|Dois discos riscados e a rua fica mais curta.
SEL-TEC-01|TERRA VENTO|suporte|Do rolo sai a lâmina que faltava.
SEL-TEC-02|CURA-E-ILUSAO|anulacao nulo:selo_shinobi|A palma encosta, e a força do outro não sobe mais.
SEL-TEC-03|TERRA|anulacao nulo:selo_shinobi|Quatro papéis na madeira, e o quadrado se fecha.
SEL-TEC-04|AGUA LINHAGEM|anulacao nulo:selo_shinobi|O desenho no chão pesa mais do que o prisioneiro.
SEL-TEC-05|AGUA CURA-E-ILUSAO|controle|A voz vem de um lado, e ele está do outro.
SEL-TEC-06|FOGO CURA-E-ILUSAO|controle|Onde havia um homem há um bando de corvos.
SEL-TEC-07|CURA-E-ILUSAO|controle|Corre em linha reta e pisa sempre na mesma tábua.
SEL-TEC-08|CURA-E-ILUSAO LINHAGEM|ataque certeiro|Um piscar aqui fora. Lá dentro, a noite inteira.
SEL-TEC-09|AGUA TERRA|percepcao|Um sapo do tamanho de uma bota sobe no telhado.
SEL-TEC-10|AGUA|ataque|A serpente passa a amurada antes do grito.
SEL-TEC-11|AGUA CURA-E-ILUSAO|cura cura:18|Uma lesma por ombro, e o sangue para.
SEL-TEC-12|FOGO TERRA|ataque|O que sobe da fumaça não cabe no cais.
SEL-TEC-13|CURA-E-ILUSAO PORTOES|defesa|Empurra o golpe do outro para o vazio.
SEL-TEC-14|PORTOES LINHAGEM|defesa|Gira no lugar, e nada chega perto.
SEL-TEC-15|RAIO LINHAGEM CURA-E-ILUSAO|ataque|Uma respiração, dezenas de toques, um braço morto.
SEL-TEC-16|PORTOES LINHAGEM|ataque|Duas cabeças de leão onde havia duas mãos.
SEL-TEC-17|AGUA VENTO|percepcao|Mão na madeira molhada, e o mar conta quem vem.
SEL-TEC-18|VENTO PORTOES|ataque vento|Desviou do punho. Do golpe, não.
SEL-TEC-19|VENTO|ataque vento|O assobio cresce até ninguém ouvir mais nada.
SEL-TEC-20|TERRA LINHAGEM|ataque terra|O cais lembra que já foi floresta.
SEL-TEC-21|VENTO RAIO|controle|Um fio na altura da canela, e a pressa faz o resto.
SEL-TEC-22|FOGO|controle|Fumaça grossa que não sai do chão.
SEL-TEC-23|FOGO RAIO|ataque fogo|Um papel colado onde ninguém olhou.
SEL-TEC-24|RAIO|ataque|O cão vem pela frente. O dono, não.
CON-TEC-01|BARREIRA|suporte|A briga acontece, e a rua não fica sabendo.
CON-TEC-02|BARREIRA|controle|Gente passa. O resto fica preso do lado de dentro.
CON-TEC-03|BARREIRA PUNHO|defesa|Um círculo no chão, e o golpe certo erra.
CON-TEC-04|BARREIRA INATA|ataque certeiro desgaste:8|Lá dentro não existe desvio.
CON-TEC-05|INATA|ataque|Junta as mãos e fura a porta do outro lado.
CON-TEC-06|INATA PUNHO|suporte|O sangue corre mais depressa do que a briga.
CON-TEC-07|INATA|defesa|A pele fica cor de ferrugem e segura a lâmina.
CON-TEC-08|INATA|ataque desgaste:6|Os frascos quebram, e o convés inteiro se abaixa.
CON-TEC-09|INATA BARREIRA|controle|Uma palavra, e o corpo obedece antes do dono.
CON-TEC-10|INATA|ataque|O berro chega primeiro. A parede, logo depois.
CON-TEC-11|INATA|controle|Fala baixo, e as pálpebras do outro pesam.
CON-TEC-12|INATA|ataque desgaste:4|Manda cair, e o que estava de pé cai.
CON-TEC-13|SOMBRAS|percepcao sombra|O lobo rosna quase sem som. Tem gente ali.
CON-TEC-14|SOMBRAS|mobilidade sombra|Uma asa escura debaixo do pé.
CON-TEC-15|SOMBRAS|controle sombra|A sombra afunda como piche até a canela.
CON-TEC-16|SOMBRAS|ataque agua|Da sombra sai um elefante, e dele sai o mar.
CON-TEC-17|BARREIRA PUNHO|cura cura:16|A palma quente vira a dor do avesso.
CON-TEC-18|PUNHO FERRAMENTA|ataque natureza:VITAL|Encosta dois dedos, e a maldição esfarela.
CON-TEC-19|BARREIRA|cura cura:18|Não solta a mão enquanto o outro respirar.
CON-TEC-20|INATA ENERGIA-ASPERA|cura cura:20|O corte fecha no mesmo passo em que abre.
CON-TEC-21|FERRAMENTA PUNHO|mobilidade|Nenhum véu sente quem não carrega nada.
CON-TEC-22|PUNHO|ataque|Sem verso, sem pose. Só o soco.
CON-TEC-23|FERRAMENTA PUNHO|mobilidade|Acha no ar um degrau que ninguém vê.
CON-TEC-24|FERRAMENTA|ataque|A lâmina morde até o que riria do aço.
COR-TEC-01|ARMAMENTO|ataque fogo|Gira no calcanhar até o sapato pegar cor.
COR-TEC-02|ARMAMENTO DUAS-CORES|mobilidade|Chuta o ar, e o ar aguenta o peso.
COR-TEC-03|ARMAMENTO|ataque|A perna escura varre tudo na altura do peito.
COR-TEC-04|ARMAMENTO|ataque fogo|A perna clareia o convés antes de acertar.
COR-TEC-05|DUAS-CORES|defesa|Duas lâminas cruzadas, e nenhuma cede.
COR-TEC-06|DUAS-CORES|ataque|Três cortes, uma arrancada, uma linha reta.
COR-TEC-07|DUAS-CORES|ataque vento|As espadas giram, e o vento sobe com elas.
COR-TEC-08|DUAS-CORES CONQUISTADOR|ataque|O aço escurece, e o corte chega antes do barco.
COR-TEC-09|ARMAMENTO|ataque agua|A poça do cais entra no soco.
COR-TEC-10|ARMAMENTO|ataque agua|Uma gota de chuva com peso de lança.
COR-TEC-11|ARMAMENTO|ataque agua|Bate na água que o outro tem por dentro.
COR-TEC-12|ARMAMENTO|ataque agua|Agarra um pedaço de mar e arremessa.
COR-TEC-13|OBSERVACAO|ataque vento|Sente o tempo virar e vira junto.
COR-TEC-14|OBSERVACAO|controle agua|Neblina feita à mão, na hora certa.
COR-TEC-15|OBSERVACAO|ataque raio|A nuvem já queria cair. Ele só aponta onde.
COR-TEC-16|OBSERVACAO|ataque vento|Lê duas frentes no céu e aperta uma na outra.
COR-TEC-17|ARMAMENTO|defesa|A concha engole o soco e guarda para depois.
COR-TEC-18|OBSERVACAO DUAS-CORES|mobilidade vento|Um sopro preso na palma joga o corpo longe.
COR-TEC-19|OBSERVACAO|controle luz|Fecha os olhos primeiro. O outro não teve tempo.
COR-TEC-20|ARMAMENTO CONQUISTADOR|ataque desgaste:5|Devolve em dobro, e o ombro reclama junto.
COR-TEC-21|DUAS-CORES OBSERVACAO|mobilidade|O chão estala várias vezes, e ele não está mais ali.
COR-TEC-22|ARMAMENTO|defesa|Para de se mexer e vira placa.
COR-TEC-23|DUAS-CORES|ataque vento|A perna corta o ar, e o ar corta o resto.
COR-TEC-24|ARMAMENTO CONQUISTADOR|ataque|A força do braço inteiro numa ponta de dedo.
DOJ-TEC-01|CORPO-A-CORPO ELEMENTAL|ataque|O polegar solta a guarda, e o arco já fechou.
DOJ-TEC-02|CORPO-A-CORPO ELEMENTAL|ataque|Dois talhos largos, e o convés inteiro recua.
DOJ-TEC-03|ELEMENTAL|ataque|Diz o nome da espada, e ela vira pétala.
DOJ-TEC-04|ELEMENTAL RESERVA|ataque fogo desgaste:8|A lâmina seca o ar, e a sombra dela queima.
DOJ-TEC-05|KIDO|controle luz|Um verso curto e um laço de luz nos pulsos.
DOJ-TEC-06|KIDO|ataque fogo|Chama clara, voz firme, mira reta.
DOJ-TEC-07|KIDO|defesa luz|Seis placas de luz entre ele e o tiro.
DOJ-TEC-08|KIDO|controle|O verso é comprido. Ninguém levanta no fim.
DOJ-TEC-09|CORPO-A-CORPO ARQUEIRO|mobilidade|Dois passos para o lado, e nenhum foi visto.
DOJ-TEC-10|CORPO-A-CORPO ELEMENTAL|mobilidade|O outro acerta em cheio o lugar de antes.
DOJ-TEC-11|KIDO CORPO-A-CORPO|mobilidade|A madeira não estala nem quando devia.
DOJ-TEC-12|KIDO CORPO-A-CORPO|ataque raio|O verso corre nos ombros, e o corpo corre atrás.
DOJ-TEC-13|ARQUEIRO|ataque luz|Puxa uma corda que ninguém enxerga.
DOJ-TEC-14|ARQUEIRO|ataque luz|Uma flecha por respiração, e ele respira depressa.
DOJ-TEC-15|ARQUEIRO|controle luz|As flechas não acertam ninguém. Elas cercam.
DOJ-TEC-16|ARQUEIRO|ataque luz|O arco é maior do que ele, e o mar clareia.
DOJ-TEC-17|CORPO-A-CORPO RESERVA|ataque|Osso pálido cresce por cima do punho.
DOJ-TEC-18|ELEMENTAL RESERVA|ataque|A esfera zumbe, cresce e vai embora de uma vez.
DOJ-TEC-19|RESERVA|ataque raio|Uma lança verde que não cabe na mão.
DOJ-TEC-20|RESERVA|ataque desgaste:5|A matilha sai em silêncio e volta sozinha.
DOJ-TEC-21|CORPO-A-CORPO|defesa|Lembra de quem lhe deu aquilo, e o braço endurece.
DOJ-TEC-22|CORPO-A-CORPO|mobilidade|A bota velha conhece o salto melhor do que ele.
DOJ-TEC-23|CORPO-A-CORPO|ataque terra|A lembrança desce pelo braço até os dedos.
DOJ-TEC-24|ELEMENTAL|suporte|Põe a alma no objeto e segura firme.
FER-TEC-01|LAMINA-MASSIVA|ataque|Pé plantado, quadril firme, e a chapa desce.
FER-TEC-02|LAMINA-MASSIVA|ataque|Gira com o ferro, e o convés abre espaço.
FER-TEC-03|LAMINA-MASSIVA|ataque|A couraça aguenta. Quem está dentro, não.
FER-TEC-04|LAMINA-MASSIVA|ataque desgaste:10|A armadura decide continuar. O corpo que acompanhe.
FER-TEC-05|CACADOR|ataque|Virote atrás de virote, sem levantar a cabeça.
FER-TEC-06|CACADOR|controle fogo|Um clarão seco e sobrancelha queimada.
FER-TEC-07|CACADOR|controle|Dois ângulos de tiro, nenhum lugar para pisar.
FER-TEC-08|LAMINA-MASSIVA CACADOR|ataque fogo desgaste:5|A mão de ferro se abre, e dentro dela há um canhão.
FER-TEC-09|DUELISTA|defesa|Escudo com escudo, ombro com ombro.
FER-TEC-10|DUELISTA|ataque|A ponta chega, belisca e volta.
FER-TEC-11|DUELISTA|suporte|A bandeira sobe, e ninguém mais recua.
FER-TEC-12|DUELISTA|ataque|Uma cunha de aço, e a ponta é ele.
FER-TEC-13|MARCADO CACADOR|defesa natureza:VITAL|Um risco de sal, e a sombra pensa duas vezes.
FER-TEC-14|MARCADO CACADOR|percepcao luz|A luz âmbar mostra o que estava agachado.
FER-TEC-15|MARCADO|suporte natureza:VITAL|A corrente marca o compasso, e o medo obedece.
FER-TEC-16|MARCADO|cura cura:15|Giz, sal e uma noite inteira de sono.
FER-TEC-17|CACADOR MARCADO|percepcao vento|O vento sabe o caminho e, hoje, resolve contar.
FER-TEC-18|MARCADO|defesa terra|A madeira do cais cria raiz e fecha a passagem.
FER-TEC-19|MARCADO|ataque vento natureza:VITAL|Folha nenhuma devia cortar assim.
FER-TEC-20|MARCADO|cura cura:20|O mar baixa a voz, e quem estava louco também.
FER-TEC-21|DUELISTA CACADOR|mobilidade|Um cabo esticado, uma volta no ar, e as costas do outro.
FER-TEC-22|CACADOR|controle|A cápsula quebra, e a rua fica cinza.
FER-TEC-23|DUELISTA|ataque|Uma lâmina desvia enquanto a outra cobra.
FER-TEC-24|CACADOR|controle sombra|Dentro da nuvem preta, só ele sabe contar passos.
CAC-TEC-01|REFORCO EMISSAO|defesa|Segura a aura rente à pele e aguenta.
CAC-TEC-02|REFORCO|ataque|Tudo o que tem, num punho só.
CAC-TEC-03|REFORCO|ataque|Cada volta do ombro deixa o soco mais pesado.
CAC-TEC-04|REFORCO|ataque desgaste:6|Junta as mãos, agradece, e as palmas chegam.
CAC-TEC-05|TRANSMUTACAO|controle|Um fio que ninguém viu segura o pulso.
CAC-TEC-06|TRANSMUTACAO|controle|Gruda, estica e volta com o outro na ponta.
CAC-TEC-07|TRANSMUTACAO|ataque raio|O cabelo levanta um instante antes do choque.
CAC-TEC-08|TRANSMUTACAO|controle|O corredor está costurado de ponta a ponta.
CAC-TEC-09|EMISSAO|ataque|Bate no chão aqui, e dói lá.
CAC-TEC-10|EMISSAO|ataque|Solta a aura da mão como quem solta uma bala.
CAC-TEC-11|EMISSAO|anulacao nulo:zetsu|Empresta força e cobra com juros.
CAC-TEC-12|EMISSAO|mobilidade|Uma porta redonda onde só havia parede.
CAC-TEC-13|CONJURACAO|controle|O gancho acha o pulso, e a corrente estica.
CAC-TEC-14|CONJURACAO|ataque|Sai o que sair. Tem de servir.
CAC-TEC-15|CONJURACAO|anulacao nulo:zetsu|Um voto pesado, e a aura do outro se cala.
CAC-TEC-16|CONJURACAO|suporte|Bolso vazio, arsenal cheio.
CAC-TEC-17|MANIPULACAO|controle|A fumaça do cachimbo tem nó e tem pressa.
CAC-TEC-18|MANIPULACAO|controle|Uma agulha, e o rosto já é de outro.
CAC-TEC-19|MANIPULACAO|suporte|Dezenas de vultos, e nenhum respira.
CAC-TEC-20|MANIPULACAO|ataque certeiro|O corpo é do outro. A vontade, não mais.
CAC-TEC-21|MANIPULACAO ESPECIALIZACAO|percepcao|Encosta a mão e lembra do que não viveu.
CAC-TEC-22|ESPECIALIZACAO|ataque|Vira a página e usa o que era de alguém.
CAC-TEC-23|EMISSAO REFORCO|percepcao|A aura se espalha até ouvir remo e respiração.
CAC-TEC-24|CONJURACAO ESPECIALIZACAO|controle|Quem levantar a mão primeiro paga a conta.
TKI-TEC-01|CASCO|ataque|Palma aberta, e o empurrão vem depois dela.
TKI-TEC-02|CASCO|ataque|Mãos em concha no quadril, e o convés clareia.
TKI-TEC-03|CASCO|ataque|Um disco fino que canta antes de cortar.
TKI-TEC-04|CASCO GUERREIRO|ataque desgaste:6|O mar se abre em corredor na frente das mãos.
TKI-TEC-05|GARCA|mobilidade|O pé esquece do chão por um instante.
TKI-TEC-06|GARCA|ataque|Um dedo, uma linha, um furo.
TKI-TEC-07|GARCA|controle luz|Mãos na testa, e o dia dobra de tamanho.
TKI-TEC-08|GARCA|ataque desgaste:10|Olha pelo triângulo dos dedos e gasta a vida nele.
TKI-TEC-09|EREMITA|cura cura:13|A dor vai embora pela mão de quem encosta.
TKI-TEC-10|EREMITA|controle|O braço cresce e chega onde não devia.
TKI-TEC-11|EREMITA|ataque|Um fio de luz torcido como corda.
TKI-TEC-12|EREMITA|cura cura:20|Dá ao outro o fôlego que era seu.
TKI-TEC-13|EREMITA|mobilidade|Respira tão baixo que some da conta.
TKI-TEC-14|EREMITA GARCA|percepcao|Conta quantos são antes de a prancha descer.
TKI-TEC-15|EREMITA|ataque|Quase nada, quase nada, e de repente tudo.
TKI-TEC-16|EREMITA|suporte|Um silêncio que cobre o bando inteiro.
TKI-TEC-17|CASCO|defesa|O bastão gira, e as pedras voltam.
TKI-TEC-18|GARCA CASCO|ataque|A lâmina é curta. O corte, não.
TKI-TEC-19|CASCO GUERREIRO|ataque|Soco, joelho, soco, e nenhum espaço no meio.
TKI-TEC-20|GARCA CASCO|ataque|Passa por cima do escudo e desce no ombro.
TKI-TEC-21|CASCO GUERREIRO|defesa|Joelho firme, e a onda que desvie.
TKI-TEC-22|GARCA GUERREIRO|ataque luz|Não mira. Enche o ar.
TKI-TEC-23|CASCO GUERREIRO|ataque desgaste:4|Um grito, e o cerco inteiro voa para trás.
TKI-TEC-24|GUERREIRO|ataque luz desgaste:8|Tudo o que sobrou, e mais um pouco de orgulho.
OFI-TEC-01|ACO-E-PEDRA|suporte conserto:8|A peça torta volta para o lugar com um estalo.
OFI-TEC-02|ACO-E-PEDRA|defesa|O antebraço trava, e o sabre escorrega nele.
OFI-TEC-03|ACO-E-PEDRA|ataque|A lâmina nasce de dentro do braço.
OFI-TEC-04|ACO-E-PEDRA|defesa|Metal leve, graxa de inverno e nenhum rangido.
OFI-TEC-05|CORPO-E-ERVAS|percepcao|O chão conta onde há um coração batendo.
OFI-TEC-06|CORPO-E-ERVAS|cura cura:16|Cinco papéis em volta, e a ferida se lembra de fechar.
OFI-TEC-07|CORPO-E-ERVAS|ataque|Cinco lâminas no chão, uma corrente só.
OFI-TEC-08|CORPO-E-ERVAS SANGUE-CATALISADOR|cura cura:20|A terra inteira empresta pulso a quem perdeu o seu.
OFI-TEC-09|CHAMA|ataque fogo|Um estalo de luva, e o escuro recua.
OFI-TEC-10|CHAMA|ataque fogo|O ar vira pavio de uma ponta à outra.
OFI-TEC-11|CHAMA|ataque fogo certeiro|Queima só o que ele escolheu queimar.
OFI-TEC-12|CHAMA|ataque fogo desgaste:6|Estalo atrás de estalo, até faltar ar para gritar.
OFI-TEC-13|DESMONTE|ataque terra|Entende a pedra, e depois desiste dela.
OFI-TEC-14|DESMONTE|controle|A espada do outro vira peça solta.
OFI-TEC-15|DESMONTE|ataque terra|A palma encosta, e a rua se abre em leque.
OFI-TEC-16|DESMONTE SANGUE-CATALISADOR|ataque fogo desgaste:8|Um estouro chama o outro, na ordem que ele quis.
OFI-TEC-17|ACO-E-PEDRA|defesa terra|Uma mureta onde havia chão.
OFI-TEC-18|ACO-E-PEDRA|ataque terra|Os pregos do cais lembram que já foram lança.
OFI-TEC-19|ACO-E-PEDRA|mobilidade terra|A ponte aparece debaixo do primeiro passo.
OFI-TEC-20|ACO-E-PEDRA SANGUE-CATALISADOR|ataque terra|Soca a rocha, e a rocha soca o resto.
OFI-TEC-21|CORPO-E-ERVAS|percepcao|O nariz do bicho sabe antes do homem.
OFI-TEC-22|CORPO-E-ERVAS|mobilidade|A perna dobra como mola e o muro fica para trás.
OFI-TEC-23|CORPO-E-ERVAS|defesa|A pele fica cinza, e o sabre perde o fio.
OFI-TEC-24|CORPO-E-ERVAS SANGUE-CATALISADOR|ataque desgaste:10|O corpo gasta hoje o que era de amanhã.
DET-TEC-01|DETETIVE|percepcao|Um prego frouxo conta a noite inteira.
DET-TEC-02|DETETIVE|controle|Repete a mesma pergunta até o outro errar.
DET-TEC-03|DETETIVE|suporte|Meses de caderno cabem em um golpe só.
DET-TEC-04|DETETIVE|ataque|Já tinha brigado com ele, no papel.
DET-TEC-05|ACROBATA|mobilidade|O gancho morde a viga, e a rua fica lá embaixo.
DET-TEC-06|ACROBATA ATIRADOR|controle|A nuvem abre, e quando fecha não tem ninguém.
DET-TEC-07|ACROBATA|ataque|Cai sem barulho em cima de quem olhava o mar.
DET-TEC-08|ACROBATA|ataque|Um grito fino, e o vidro da rua inteira se vai.
DET-TEC-09|ATIRADOR|mobilidade|A flecha leva a corda. A corda leva ele.
DET-TEC-10|ATIRADOR|controle|A malha de aço se abre no meio do voo.
DET-TEC-11|ATIRADOR|controle|A ponta de vidro quebra, e a guarda boceja.
DET-TEC-12|ATIRADOR|ataque certeiro|No escuro, atira no barulho da respiração.
DET-TEC-13|DETETIVE|defesa natureza:ARCANO|Sal na soleira, e a coisa fica do lado de fora.
DET-TEC-14|DETETIVE|controle natureza:ARCANO|Fala de trás para frente, e o barbante aperta.
DET-TEC-15|DETETIVE|ataque natureza:ARCANO|Lê o verso velho até alguém responder.
DET-TEC-16|DETETIVE|controle natureza:ARCANO|A dívida era dele. Agora é do outro.
DET-TEC-17|QUIMICO|cura cura:13|Quebra a ampola no lenço e respira fundo.
DET-TEC-18|QUIMICO|controle|Cada um vê na fumaça o que mais teme.
DET-TEC-19|QUIMICO|controle gelo|O bico chia, e a bota do outro gruda no chão.
DET-TEC-20|QUIMICO|ataque terra|Uma ampola na terra, e a trepadeira tem pressa.
DET-TEC-21|DETETIVE|controle|A moeda sobe. Ninguém olha para a mão dele.
DET-TEC-22|DETETIVE ACROBATA|controle|Deixa um enigma no chão e sai pela janela.
DET-TEC-23|QUIMICO|suporte|Abre a válvula, e os braços dobram de tamanho.
DET-TEC-24|DETETIVE ACROBATA ATIRADOR|suporte|Três portas, um sinal de lanterna, nenhuma saída.
GRI-TEC-01|AGUA|defesa agua|O livro abre, e a maresia vira parede.
GRI-TEC-02|FOGO|ataque fogo|O leão salta da página e não volta para ela.
GRI-TEC-03|ATRIBUTO-RARO AGUA|ataque|Prata líquida que faz curva atrás de quem corre.
GRI-TEC-04|AGUA|ataque agua|Veste o mar e abre as asas.
GRI-TEC-05|TERRA RAIO FOGO|controle|Um risco no chão, e a bota não descola.
GRI-TEC-06|RAIO ATRIBUTO-RARO|defesa|O feitiço entra na runa e sai pelo mesmo caminho.
GRI-TEC-07|TERRA|controle terra|Três marcas de giz esperam o primeiro passo.
GRI-TEC-08|TERRA RAIO|defesa|O vento, a maré e o chão emprestam um pouco cada um.
GRI-TEC-09|CINCO-FOLHAS|anulacao nulo:anti_magia|O fio preto passa, e do feitiço sobra cinza.
GRI-TEC-10|CINCO-FOLHAS|ataque nulo:anti_magia|Bate de chapa e manda o feitiço de volta.
GRI-TEC-11|CINCO-FOLHAS|mobilidade|Corre para dentro do feitiço, e não em volta.
GRI-TEC-12|CINCO-FOLHAS|ataque nulo:anti_magia|Um corte só, e a noite volta a ser escura.
GRI-TEC-13|ATRIBUTO-RARO|mobilidade|Entra por um aro aqui e sai pelo outro ali.
GRI-TEC-14|ATRIBUTO-RARO|mobilidade|O machado desce em quem já trocou de lugar.
GRI-TEC-15|ATRIBUTO-RARO|mobilidade|Uma porta para um cais que ele nunca esqueceu.
GRI-TEC-16|ATRIBUTO-RARO|ataque|Dobra o ar, e o golpe do outro erra o mundo.
GRI-TEC-17|VENTO TERRA|cura cura:12|Um pólen claro sai da folha e pousa no corte.
GRI-TEC-18|TERRA VENTO|percepcao|A flor vira a cabeça para onde há alguém.
GRI-TEC-19|TERRA VENTO|cura cura:16|Pétalas mornas fecham em volta de quem caiu.
GRI-TEC-20|TERRA|cura cura:20|O convés floresce por baixo dos feridos.
GRI-TEC-21|FOGO|ataque fogo|O espírito sopra junto, e a página esquenta.
GRI-TEC-22|VENTO|ataque vento|Uma flecha que só se ouve depois.
GRI-TEC-23|FOGO AGUA VENTO RAIO|suporte|Uma coroa de luz que não pesa nada.
GRI-TEC-24|FOGO AGUA VENTO RAIO|ataque desgaste:8|O espírito dá tudo, e o mago também.
SER-TEC-01|AGUA|ataque agua|Um talho reto, sem pressa e sem sobra.
SER-TEC-02|AGUA SOL|ataque agua|O corpo dá a volta inteira junto com a espada.
SER-TEC-03|AGUA|ataque agua|Um passo puxa o outro, e nenhum para.
SER-TEC-04|AGUA|defesa agua|Fica quase parado, e o ataque chega sem força.
SER-TEC-05|TROVAO|ataque raio|Um estalo no assoalho, e ele já está do outro lado.
SER-TEC-06|TROVAO|ataque raio|Mastro, amurada, escotilha: seis cantos, seis cortes.
SER-TEC-07|TROVAO|ataque raio|O primeiro corte abre o escudo para o segundo.
SER-TEC-08|TROVAO|ataque raio desgaste:6|O trovão vem depois. Ele já passou.
SER-TEC-09|CHAMA|ataque fogo|Ombro alinhado, peito cheio, e vai de frente.
SER-TEC-10|CHAMA SOL VENTO|ataque fogo|A lâmina sobe do chão até acima da cabeça.
SER-TEC-11|CHAMA|ataque fogo|Golpe largo atrás de golpe largo, sempre para frente.
SER-TEC-12|CHAMA SOL|ataque fogo desgaste:6|Segura o ar até arder e gasta tudo num passo.
SER-TEC-13|DERIVADO VENTO|controle|O passo é largo, curto, largo, e a conta do outro erra.
SER-TEC-14|DERIVADO VENTO|ataque vento|A ponta aparece de onde o quadril não avisou.
SER-TEC-15|DERIVADO VENTO|ataque vento|Gira no calcanhar, e o ar esfria em volta.
SER-TEC-16|DERIVADO VENTO|controle|Lento, lento, e o golpe já entrou.
SER-TEC-17|DERIVADO|ataque|Um toque de agulha e um gosto doce na boca.
SER-TEC-18|DERIVADO|ataque|Pousa em cima do barril, pica e já saiu.
SER-TEC-19|DERIVADO|ataque|Seis furos, e o primeiro ainda nem doeu.
SER-TEC-20|DERIVADO|ataque desgaste:4|As tábuas racham de um lado e do outro, e depois no meio.
SER-TEC-21|PEDRA|defesa terra|Abre os pés, e a rua inteira pode empurrar.
SER-TEC-22|PEDRA|ataque terra|A corrente estica, e a bola responde.
SER-TEC-23|PEDRA|defesa terra|Machado, corrente e bola em volta, e nada entra.
SER-TEC-24|PEDRA|ataque terra|Dois ferros se encontram em cima da cabeça do outro.
`;

const EXTRAS = { cura: ['heal', Number], desgaste: ['selfDamage', Number], conserto: ['repair', Number], nulo: ['nullifier', String], natureza: ['natureOverride', String] };
const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
const NOME_DO_CODIGO = /^[A-Z]{3}-TEC-\d{2}$/;

/** Regras por código: { paths (fim do id), kind, note, extras }. */
function lerTabela() {
  const regras = new Map();
  for (const linha of TABELA.trim().split('\n')) {
    const [id, vias, tipo, note] = linha.split('|');
    const [kind, ...tokens] = tipo.split(' ');
    const extra = {};
    for (const tk of tokens) {
      const [nome, valor] = tk.split(':');
      if (ELEMENTOS.includes(nome)) extra.element = nome;
      else if (nome === 'certeiro') extra.sureHit = true;
      else if (EXTRAS[nome] && valor) extra[EXTRAS[nome][0]] = EXTRAS[nome][1](valor);
      else throw new Error(`${id}: extra desconhecido "${tk}" em scripts/codex/tecnicas-regras.mjs`);
    }
    if (regras.has(id)) throw new Error(`${id}: repetido em scripts/codex/tecnicas-regras.mjs`);
    regras.set(id, { vias: vias.split(' '), kind, note, extra });
  }
  return regras;
}

const linha = (texto, rotulo) => ((texto.match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm')) || [])[1] || '').trim();

/**
 * Junta o texto do códex com as regras: uma coleção TECNICAS_<sistema> por cultura, na ordem do códex.
 * @param {{textos: object[]}} codex saída de lerCodex()
 * @param {Set<string>} viasDoJogo ids que existem em POWER_PATHS
 * @returns {{colecoes: Object<string, object[]>, problemas: string[]}}
 */
export function montarTecnicas({ textos }, viasDoJogo) {
  const regras = lerTabela();
  const colecoes = Object.fromEntries(Object.keys(VIAS).map(s => [`TECNICAS_${s}`, []]));
  const problemas = [];
  for (const e of textos) {
    if (!NOME_DO_CODIGO.test(e.id)) continue;
    const campo = (nome) => ((e.cab || '').match(new RegExp(`${nome}: ([^·\`]+)`)) || [])[1]?.trim() || '';
    const sistema = campo('sistema');
    const r = regras.get(e.id);
    if (!r) { problemas.push(`${e.id}: técnica nova sem linha em scripts/codex/tecnicas-regras.mjs`); continue; }
    regras.delete(e.id);
    if (!VIAS[sistema]) { problemas.push(`${e.id}: sistema "${sistema}" não existe`); continue; }
    const t = {
      id: e.id, name: e.nome, stage: Number(campo('estágio')), rank: campo('rank'), kind: r.kind, note: r.note, paths: r.vias.map(v => VIAS[sistema] + v), ...r.extra,
      school: campo('escola'), effect: linha(e.texto, 'Efeito'), limit: linha(e.texto, 'Custo e limite'), counter: linha(e.texto, 'Contramedida'), sign: linha(e.texto, 'Assinatura em cena')
    };
    t.paths.filter(v => !viasDoJogo.has(v)).forEach(v => problemas.push(`${e.id}: caminho ${v} não existe`));
    if (!(t.stage >= 1 && t.stage <= 5) || !RANKS.includes(t.rank)) problemas.push(`${e.id}: estágio ou rank inválido`);
    ['effect', 'limit', 'counter', 'sign'].filter(k => !t[k]).forEach(k => problemas.push(`${e.id}: falta o texto de ${k}`));
    colecoes[`TECNICAS_${sistema}`].push(t);
  }
  for (const id of regras.keys()) problemas.push(`${id}: tem regra, mas não existe no códex`);
  return { colecoes, problemas };
}

const NOME_DO_CODIGO_3 = /^[A-Z]{3}-TEC-\d{3}$/;

const VIAS_POR_ESCOLA = {
  alquimia: {
    'Ajuste de Mola e Encaixe': ['ACO-E-PEDRA'],
    'Traço de Terra e Alívio': ['CORPO-E-ERVAS'],
    'Centelha de Luva Seca': ['CHAMA'],
    'Quebra de Emenda Curta': ['DESMONTE'],
    'Moldagem de Pedra e Verga': ['ACO-E-PEDRA', 'SANGUE-CATALISADOR'],
    'Enxerto de Carne Proibido': ['CORPO-E-ERVAS', 'SANGUE-CATALISADOR']
  },
  arsenal_vigilante: {
    'Dedução e Perícia de Docas': ['DETETIVE'],
    'Acrobacia e Sombras Urbanas': ['ACROBATA'],
    'Arqueria Tática e Cabos': ['ATIRADOR'],
    'Ocultismo de Beco e Talismãs': ['DETETIVE'],
    'Química Tática e Toxinas': ['QUIMICO'],
    'Estratégia de Cartel e Contingência': ['DETETIVE', 'ACROBATA', 'ATIRADOR']
  },
  chakra: {
    'Lacre de Papel Impermeável': ['TERRA', 'CURA-E-ILUSAO'],
    'Miragem de Bruma e Lente': ['AGUA', 'CURA-E-ILUSAO'],
    'Apito de Contrato Marinho': ['AGUA', 'TERRA'],
    'Taijutsu de Toque de Nó Vital': ['PORTOES', 'LINHAGEM'],
    'Sintonia de Mar e Rocha': ['VENTO', 'TERRA'],
    'Batedoria de Fio e Farejador': ['FOGO', 'RAIO']
  },
  energia_amaldicoada: {
    'Cerco de Tenda e Lacre': ['BARREIRA'],
    'Ofício da Veia Selada': ['INATA'],
    'Ordem de Garganta Fechada': ['INATA', 'BARREIRA'],
    'Escolta de Papel e Breu': ['SOMBRAS'],
    'Inversão de Pulso e Sutura': ['BARREIRA', 'PUNHO'],
    'Troca de Carne e Vigor': ['FERRAMENTA', 'PUNHO', 'ENERGIA-ASPERA']
  },
  fator_mutante: {
    'Trava e Recado de Mente': ['MENTE'],
    'Regência de Rajada e Nevoeiro': ['ELEMENTOS'],
    'Puxo de Âncora e Prego': ['METAL'],
    'Couro Fechado e Faro': ['FERAL'],
    'Descarga de Lente e Carga': ['ENERGIA'],
    'Pulo Curto e Troca de Rosto': ['PASSAGEM']
  },
  ferro_negro: {
    'Chapa de Viga de Campo': ['LAMINA-MASSIVA'],
    'Balestra e Mecanismos de Cerco': ['CACADOR'],
    'Guarda de Cavalaria e Lança': ['DUELISTA'],
    'Sal e Ritos Contra Sombra': ['MARCADO', 'CACADOR'],
    'Reza de Giz e Raiz': ['MARCADO'],
    'Sabres Tortos de Areia': ['DUELISTA', 'CACADOR']
  },
  haki: {
    'Dança de Sola Quente': ['ARMAMENTO'],
    'Trama de Aços Cruzados': ['DUAS-CORES'],
    'Pugilato de Maré Funda': ['ARMAMENTO'],
    'Leitura de Barômetro e Alísio': ['OBSERVACAO'],
    'Engenharia dos Búzios de Pressão': ['ARMAMENTO', 'OBSERVACAO'],
    'Seis Artes da Marinha': ['DUAS-CORES', 'ARMAMENTO']
  },
  ki: {
    'Palma de Onda Direta': ['CASCO'],
    'Prática do Pouso Alto': ['GARCA'],
    'Método do Estiramento Verde': ['EREMITA'],
    'Freio de Rastro Vital': ['EREMITA', 'GARCA'],
    'Jogo de Vara e Giro': ['CASCO', 'GUERREIRO'],
    'Forja de Lastro Pesado': ['GUERREIRO', 'CASCO']
  },
  mana: {
    'Feitiço de Molde e Prumo': ['AGUA', 'FOGO'],
    'Risco de Chão e Repique': ['TERRA', 'RAIO'],
    'Ferro que Cala Mana': ['CINCO-FOLHAS'],
    'Dobras de Fresta e Atalho': ['ATRIBUTO-RARO'],
    'Sutura de Seiva e Broto': ['TERRA', 'VENTO'],
    'Parceria de Elemental Solto': ['FOGO', 'AGUA', 'VENTO', 'RAIO']
  },
  nen: {
    'Carga de Osso Firme': ['REFORCO'],
    'Fiação de Aura Moldável': ['TRANSMUTACAO'],
    'Disparo de Sopro Destacado': ['EMISSAO'],
    'Ofício de Voto e Ferramenta': ['CONJURACAO'],
    'Regência de Ponta e Fumaça': ['MANIPULACAO'],
    'Exceção de Juramento Raro': ['ESPECIALIZACAO']
  },
  reiatsu: {
    'Esgrima de Fio Acordado': ['CORPO-A-CORPO', 'ELEMENTAL'],
    'Versos de Barreira e Estalo': ['KIDO'],
    'Trote de Salto Curto': ['CORPO-A-CORPO', 'ARQUEIRO'],
    'Corda de Clarão Tensionado': ['ARQUEIRO'],
    'Quebra da Carranca Branca': ['RESERVA'],
    'Vínculo de Talismã Caseiro': ['CORPO-A-CORPO', 'ELEMENTAL']
  },
  respiracao: {
    'Cadência de Enchente Mansa': ['AGUA'],
    'Saque de Estouro Seco': ['TROVAO'],
    'Golpe de Fornalha Alta': ['CHAMA', 'SOL'],
    'Passo de Cerração Baixa': ['DERIVADO', 'VENTO'],
    'Agulhada de Seiva Amarga': ['DERIVADO'],
    'Base de Cantaria e Corrente': ['PEDRA']
  }
};

function inferirTipoTecnica(efeito, escola, sistema) {
  const s = `${efeito} ${escola}`.toLowerCase();
  if (/anula|cala mana|selar poder|trava o poder|corta o feitiço|zetsu/.test(s)) return 'anulacao';
  if (/fecha o corte|estanca|cura|cicatriz|sutura|alívio|recompõe/.test(s)) return 'cura';
  if (/escuta|percebe|fareja|leitura|sonda|vigia|rastreia|enxerga|encontra|alerta/.test(s)) return 'percepcao';
  if (/escudo|aparar|defesa|barreira|bloqueia|segura o golpe|protege|mureta/.test(s)) return 'defesa';
  if (/salto|desloca|recua|atalho|fresta|pulo|passagem|corre|esquiva|cabo/.test(s)) return 'mobilidade';
  if (/prende|trava|imobiliza|derruba|cega|desequilibra|fumaça|engodo|miragem|névoa/.test(s)) return 'controle';
  if (/ajuda|aliado|conserta|reparo|prepara|reforça o bando|sinal|recado/.test(s)) return 'suporte';
  if (sistema === 'mana' && escola === 'Ferro que Cala Mana') return 'anulacao';
  return 'ataque';
}

function inferirElementoTecnica(efeito, escola) {
  const s = `${efeito} ${escola}`.toLowerCase();
  if (/fogo|chama|brasa|fornalha|queima|centelha/.test(s)) return 'fogo';
  if (/água|maré|chuva|onda|enchente|bruma/.test(s)) return 'agua';
  if (/vento|rajada|alísio|sopro|vendaval/.test(s)) return 'vento';
  if (/raio|trovão|relâmpago|choque|descarga/.test(s)) return 'raio';
  if (/terra|rocha|pedra|cantaria|lama/.test(s)) return 'terra';
  if (/gelo|geada|neve|congel/.test(s)) return 'gelo';
  if (/sombra|breu|escurid/.test(s)) return 'sombra';
  if (/luz|clarão|sol|brilho/.test(s)) return 'luz';
  return null;
}

function primeiraFrase(txt, max = 140) {
  const s = String(txt || '').trim();
  if (!s) return '';
  const f = (s.split(/(?<=[.!?])\s+/)[0] || s).trim();
  return f.length > max ? f.slice(0, max - 3).trimEnd() + '...' : f;
}

/**
 * Monta CODEX_TECNICAS a partir das técnicas de 3 algarismos (025 a 174) de poderes/tecnicas-*.md.
 * Fica separada de TECNICAS_<sistema> (as 24 base por cultura) para manter o pacote por cultura leve,
 * e entra nos caminhos de poder pelo UVP_POWER_ENGINE no ritmo lento.
 * @param {{ textos: object[] }} codex saída de lerCodex()
 * @param {Set<string>} viasDoJogo ids que existem em POWER_PATHS
 * @returns {{ tecnicas: object[], problemas: string[], relatorio: object }}
 */
export function montarTecnicasCodex({ textos }, viasDoJogo) {
  const tecnicas = [];
  const problemas = [];
  const excluidas = [];
  const porSistema = {};
  const neutros = { viaFallback: 0, elemento: 0 };

  for (const e of textos) {
    if (!NOME_DO_CODIGO_3.test(e.id)) continue;
    const campo = (nome) => ((e.cab || '').match(new RegExp(`${nome}: ([^·\`]+)`)) || [])[1]?.trim() || '';
    const sistema = campo('sistema');
    if (!VIAS[sistema]) {
      excluidas.push({ id: e.id, arq: e.arq, motivo: `sistema "${sistema}" não existe` });
      continue;
    }
    const stage = Number(campo('estágio'));
    const rank = campo('rank');
    const school = campo('escola');
    if (!(stage >= 1 && stage <= 5) || !RANKS.includes(rank)) {
      problemas.push(`${e.id}: estágio (${stage}) ou rank (${rank}) inválido`);
      continue;
    }
    const effect = linha(e.texto, 'Efeito');
    const limit = linha(e.texto, 'Custo e limite');
    const counter = linha(e.texto, 'Contramedida');
    const sign = linha(e.texto, 'Assinatura em cena');
    const mapa = VIAS_POR_ESCOLA[sistema] || {};
    let vias = mapa[school];
    if (!vias || !vias.length) {
      vias = Object.values(mapa)[0] || [];
      neutros.viaFallback += 1;
    }
    const paths = vias.map(v => VIAS[sistema] + v).filter(v => viasDoJogo.has(v));
    if (!paths.length) {
      problemas.push(`${e.id}: nenhum caminho válido em POWER_PATHS para escola "${school}"`);
      continue;
    }
    const kind = inferirTipoTecnica(effect, school, sistema);
    const element = inferirElementoTecnica(effect, school);
    if (!element) neutros.elemento += 1;
    const extra = {};
    if (element && ELEMENTOS.includes(element)) extra.element = element;
    if (kind === 'cura') extra.heal = 10 + stage * 2;
    if (kind === 'anulacao') {
      if (sistema === 'mana') extra.nullifier = 'anti_magia';
      else if (sistema === 'chakra') extra.nullifier = 'selo_shinobi';
      else if (sistema === 'nen') extra.nullifier = 'zetsu';
    }

    porSistema[sistema] = (porSistema[sistema] || 0) + 1;
    tecnicas.push({
      id: e.id,
      codexTech: true,
      system: sistema,
      name: e.nome,
      stage,
      rank,
      kind,
      paths,
      school,
      note: primeiraFrase(sign || effect),
      effect: primeiraFrase(effect, 180),
      limit: primeiraFrase(limit, 160),
      counter: primeiraFrase(counter, 160),
      sign: primeiraFrase(sign, 160),
      ...extra
    });
  }

  return {
    tecnicas,
    problemas,
    relatorio: {
      convertidas: tecnicas.length,
      excluidas: excluidas.length,
      motivosExclusao: excluidas,
      neutros,
      porSistema
    }
  };
}

