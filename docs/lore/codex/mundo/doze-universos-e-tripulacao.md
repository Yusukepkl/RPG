# Lore do narrador: os 12 universos e as classes da tripulação

Guia de mestre para "Uma Vida de Pirata". Diz ao narrador (humano ou IA) como cada
sistema de poder funciona, até onde ele vai e como convive com os outros no
**mundo único de One Piece**. Também define as 12 funções da tripulação no formato
**Classe/Subclasse**.

> **Outros documentos de lore:** [`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md)
> (personagens das obras no mundo), [`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md) (regiões,
> perigo e ilhas) e [`faccoes-e-bandos.md`](/docs/lore/codex/faccoes/faccoes-e-bandos.md) (facções, agendas e
> tripulações rivais).
>
> **Fonte de verdade dos números:** `POWER_SYSTEMS_12`, `POWER_NATURES`,
> `POWER_NATURE_MATRIX`, `POWER_NULLIFIERS` e `POWER_STAGES` em
> `public/js/02-rules-and-power-catalogs.js` (aplicados por `UVP_POWER_ENGINE` em
> `11-expansion-engines-v6.js`), e `POP_ARCHETYPES_12` em `12-core-infra-v5.js`.
> Este documento explica a **ficção** por trás desses dados. Se um número aqui
> divergir do código, vale o código, e o documento deve ser corrigido.

---

## 1. Premissa: um oceano, uma era, nenhum multiverso

- Existe **um só mundo**: o oceano de One Piece, com seus Blues, a Grande Linha, a
  Linha Vermelha e o Novo Mundo. Não há portais, dimensões paralelas, "outros universos"
  nem viajantes de outra realidade.
- As obras de origem viram **tradições** deste mundo: ilhas, clãs, ordens, escolas
  e linhagens. Um guerreiro dos selos nasceu num arquipélago de névoa; um alquimista estudou
  numa oficina de ilha mineira; um mutante é filho de um atol onde o gene desperta.
- **Era única**, sem anos numéricos, sem calendário e sem timeskip.
- **Ninguém tem "universo de origem" na criação.** O jogador escolhe **1 Fruta do Diabo
  + 1 afinidade**, ou **só 1 afinidade**. A afinidade é o sistema de poder de uma
  das tradições abaixo. A tradição explica onde ele aprendeu, não de onde ele veio.
  Na criação ele também escolhe a sua **Classe/Subclasse** (seção 5).
- **Tudo tem rank** na mesma escala: E, D, C, B, A, S, SS e SSS. Vale para
  personagens, técnicas, itens e frutas.
- **O mar dita o perigo.** O mapa é o de One Piece, e cada região tem sua faixa de
  rank: Mar do Leste é o mais calmo, a Grande Linha é perigosa e o Novo Mundo é
  extremamente perigoso. Regiões, faixas e ilhas estão em
  [`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md).
- **Os personagens das obras vivem no mundo**, protagonistas e secundários, cada
  um ligado a uma região. Catálogo em
  [`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md).
- **Nenhum poder anula outro por regra geral.** Quem afeta quem depende da
  **natureza da energia** (seção 3). Anulações existem, mas são específicas,
  nomeadas e nunca desfazem dano físico já causado.

## 2. Os 12 universos catalogados

| # | Tradição no mundo único (`POP_ARCHETYPES_12`) | Obra | Afinidade (`POWER_SYSTEMS_12`) | Natureza | Recurso |
|---|---|---|---|---|---|
| 1 | Corsários dos Mares Indomáveis | One Piece | Haki (`haki`) | Espírito | Vontade |
| 2 | Clãs de Selos & Névoa Costeira | Naruto | Alento / Artes Furtivas (`alento`) | Natureza | Alento |
| 3 | Conventos de Barreiras & Votos | Jujutsu Kaisen | Energia Amaldiçoada (`energia_amaldicoada`) | Maldição | Energia Amaldiçoada |
| 4 | Reinos de Grimórios & Torres | Black Clover | Mana / Grimório (`mana`) | Arcano | Mana |
| 5 | Dojôs da Lâmina Espiritual | Bleach | Lâmina Espiritual (`pressão espiritual`) | Espírito | Pressão Espiritual |
| 6 | Guildas de Caçadores & Contratos | Hunter x Hunter | Aura (`nen`) | Vital | Aura |
| 7 | Serras da Respiração & Forja Solar | Demon Slayer | Respiração (`respiracao`) | Vital | Fôlego |
| 8 | Ilhas-Templo de Disciplina & Energia Vital | Dragon Ball | Energia Vital (`ki`) | Vital | Energia Vital |
| 9 | Fortalezas do Ferro Negro & Sobrevivência | Berserk | Vontade de Ferro (`ferro_negro`) | Físico | Fúria |
| 10 | Oficinas da Troca Equivalente | Fullmetal Alchemist | Alquimia (`alquimia`) | Matéria | Concentração |
| 11 | Atóis dos Despertos & Linhagem Rara | X-Men / Marvel | Fator Mutante (`fator_mutante`) | Biológico | Vigor Genético |
| 12 | Portos de Detetives & Cartéis Sombrios | DC / Vertigo | Arsenal do Vigilante (`arsenal_vigilante`) | Técnico | Preparo |

A **Fruta do Diabo** (`akuma_no_mi`) é um sistema à parte, também de One Piece, que se
combina com qualquer afinidade.

### Estágios de domínio (comuns a todos)

| Estágio | Nome | Na ficção |
|---|---|---|
| 1 | Desperto | Sentiu o poder, usa o básico com esforço e erra. |
| 2 | Treinado | Controle confiável; primeiras técnicas de escola. |
| 3 | Veterano | Técnica própria; reconhecido na tradição. |
| 4 | Mestre | Ensina outros; muda o rumo de uma luta. |
| 5 | Lendário | Nome falado em portos distantes; poucos chegam aqui. |

Maestria sobe com **uso em cena e treino**, nunca com salto narrativo. O narrador
não entrega estágio novo de presente: mostra o treino, o custo e o primeiro acerto.

## 3. Quem afeta quem: naturezas de energia

| Natureza | O que é | Regra para o narrador |
|---|---|---|
| Espírito / Vontade | Força da alma (Haki, Pressão Espiritual) | Toca o imaterial: Logia, maldições, entidades. Vence maldição. |
| Energia Vital | Energia do próprio corpo (Aura, Energia Vital, Respiração) | Reforça golpes; alcança maldições só em parte. |
| Couraça de Mangue-Pedra | Elementos moldados por técnica (alento elemental, Logia) | Segue o ciclo elemental. **Não toca maldição.** |
| Maldição | Emoção negativa refinada (Jujutsu) | Invisível e intocável para quem não tem espírito, vital, arcano ou maldição. |
| Arcano / Mana | Magia de grimório | Alcança maldição em parte. Cortado por Anti-Magia. |
| Matéria | Transmutação (Alquimia, Paramecia) | Molda o mundo; não cria vida, não toca a alma nem maldição. |
| Biológico | Mutação e Zoan | É corpo, não energia: **nenhuma técnica o desliga**. |
| Físico | Aço e treino (Ferro Negro) | Fere o material; não toca o imaterial sem arma consagrada. |
| Técnico | Equipamento e preparo (Vigilante) | Fere o material; depende de munição e manutenção. |

**Ciclo elemental:** fogo vence vento, vento vence raio, raio vence terra, terra
vence água, água vence fogo. Quem vence ganha vantagem; quem perde, desvantagem.

**Anulações nomeadas** (e só elas):

- **Kairouseki / água do mar:** desliga a Fruta do Diabo enquanto há contato. Não
  afeta Haki, alento, mana ou qualquer afinidade.
- **Anti-Magia:** corta técnicas de mana ativas. Não corta vontade, alento, aura
  nem maldição.
- **Selo dos Clãs:** sela a reserva de alento e contém maldições. Exige preparo e
  contato.
- **Voto quebrado:** quem quebra o próprio voto (Jujutsu ou Aura) perde a técnica
  ligada a ele por um tempo.
- **Zetsu:** o próprio usuário fecha a aura; some da percepção, mas fica sem
  defesa de aura.

Exemplo dado pelo Jhon, e que vale como regra: **Haki fere uma maldição; um jutsu
elemental não**, porque o jutsu é força da natureza e a maldição só sente espírito
e emoção.

---

## 4. Os universos, um a um

Cada ficha traz: como a energia funciona na obra (em paráfrase), estágios na
ficção, regras e limites, e o encaixe no mundo único.

### 4.1 One Piece: Haki e Fruta do Diabo

**A energia.** Haki é a força de vontade tornada poder, latente em todo ser vivo.
Tem três expressões: **Observação** (sentir presenças, intenções e, no auge, ver um
instante do futuro), **Armamento** (vestir o corpo ou a arma com uma armadura
invisível que endurece e toca o que é intangível) e **Conquistador** (a vontade de
reinar, que derruba quem tem espírito fraco e é rara de nascença). As formas
avançadas emitem o Armamento sem contato e quebram por dentro.

**Fruta do Diabo.** Fruta que dá um poder para a vida toda e tira para sempre a
capacidade de nadar. Três tipos: **Logia** (o corpo vira um elemento), **Paramecia**
(um efeito sobre o corpo, objetos ou o ambiente) e **Zoan** (transformação em
animal). O **Despertar** leva o poder do corpo para o ambiente. Uma pessoa só
suporta uma fruta.

**Estágios.** Desperto: sente vozes por um instante. Treinado: Observação e
Armamento básicos. Veterano: Armamento endurecido e primeira descarga de
Conquistador (só quem nasceu com ele). Mestre: emissão e Vislumbre do Futuro.
Lendário: Conquistador revestindo golpes.

**Regras e limites.** Haki cansa a mente; pânico, exaustão e medo apagam a
vontade. **Haki não vem cedo** (`sc-regras`): o primeiro brilho só depois de
tensão real. Conquistador não se aprende, se tem ou não. A fruta afunda o usuário
no mar e o kairouseki a desliga.

**No mundo único.** É a tradição-mãe, a do próprio oceano. Marinha, piratas e
reinos a conhecem. As outras tradições têm nomes próprios para a vontade, mas
reconhecem o Haki quando o veem.

### 4.2 Naruto: Alento e Ninjutsu

**A energia.** Alento é a mistura de energia física e espiritual, moldada pelo
usuário. Dá forma (**transformação de forma**: esferas, lâminas, clones) e elemento
(**transformação de natureza**: fogo, vento, raio, terra e água, cada um forte
contra outro). Selos de mão guiam a moldagem. A energia natural, absorvida em
equilíbrio, leva ao **Modo Sábio**; desequilíbrio transforma o corpo.

**Estágios.** Desperto: andar sobre água e paredes, clone simples. Treinado:
primeiro elemento. Veterano: dois elementos e técnica de assinatura. Mestre:
selamento. Lendário: Modo Sábio do Mar, várias naturezas numa só técnica.

**Regras e limites.** A reserva esgota: ficar sem alento derruba o corpo. Selos
podem bloquear o fluxo. Elementos seguem o ciclo. **Jutsu elemental não toca
maldição.** Kekkei genkai (linhagens) existem como raridade de clã, nunca como
escolha de criação.

**No mundo único.** Arquipélagos de névoa e vilas escondidas em ilhas de floresta,
com clãs de selos que vendem serviço a reinos e, às vezes, à Marinha. O mar é o
território dos clãs; o "passo nas águas" é o que os torna temidos em abordagens.

### 4.3 Jujutsu Kaisen: Energia Amaldiçoada

**A energia.** Nasce das emoções negativas. Feiticeiros a refinam para reforçar o
corpo e ativar a **técnica inata**, gravada no corpo desde o nascimento. Maldições
são essas emoções tomando forma, invisíveis a quem não tem a energia. **Votos
vinculantes** trocam uma restrição por poder. A **técnica reversa** converte a
energia em positiva e cura. O **Domínio** cria um espaço onde a técnica sempre
acerta. O **Lampejo Negro** é o impacto perfeito, raro e imprevisível.

**Estágios.** Desperto: vê maldições e reforça o golpe. Treinado: técnica inata e
barreiras. Veterano: votos e Lampejo Negro ocasional. Mestre: técnica reversa.
Lendário: expansão de domínio.

**Regras e limites.** Quebrar um voto cobra caro. A técnica inata é uma só; o
usuário a aprofunda, não troca. Espírito forte (Haki, Pressão Espiritual) fere maldições com
vantagem. Matéria, físico, técnico e natureza não tocam maldição sem ajuda.

**No mundo único.** Conventos de barreiras em ilhas de templo e cidades portuárias
onde tragédia e medo acumulam maldições. Por isso a Marinha não consegue limpar
certos portos: os soldados não veem o que mata seus homens.

### 4.4 Black Clover: Mana e Grimório

**A energia.** Mana está no ar e em todo ser vivo. O mago a conduz por um
**grimório** que recebe na juventude e que reflete sua afinidade única (fogo,
água, vento, luz, plantas, e assim por diante). Feitiços de ataque, cura,
barreira e armadilha. A **Anti-Magia** é a ausência de mana que corta feitiços.

**Estágios.** Desperto: pele de mana e projétil da afinidade. Treinado: armas
encantadas e cúpulas. Veterano: cura e runas. Mestre: feitiço composto e
fragmento anti-magia. Lendário: página proibida, com custo de vida.

**Regras e limites.** Sem grimório os feitiços perdem forma. A afinidade é uma
só. Anti-Magia corta mana ativa, mas não vontade, alento, aura ou maldição.

**No mundo único.** Reinos de torres e ordens de cavaleiros-magos em ilhas
continentais, que tratam o grimório como título de nobreza. Quem nasce sem mana é
desprezado, o que gera rebeldes e piratas.

### 4.5 Bleach: Pressão Espiritual e Lâmina Espiritual

**A energia.** **Pressão Espiritual** é a pressão espiritual de uma alma; quem a tem forte
esmaga o ar ao redor. O espadachim a canaliza numa **lâmina com nome e vontade
próprios**. Ao aprender o nome, libera a primeira forma (**Shikai**); ao dominar o
espírito da lâmina, a forma final (**Bankai**). **Kidō** são feitiços recitados de
amarra e destruição. O passo relâmpago desloca o corpo num instante.

**Estágios.** Desperto: lâmina selada e pressão que trava os fracos. Treinado:
kidō de ligação. Veterano: Shikai. Mestre: máscara interior por segundos.
Lendário: Bankai, que exaure o espírito.

**Regras e limites.** A lâmina exige diálogo e respeito; quebrá-la fere o
espírito. Bankai leva anos de treino na ficção, nunca uma tarde. Espírito toca
maldição e Logia.

**No mundo único.** Dojôs de ilhas de samurai e mosteiros de espadachins que
acreditam que cada lâmina guarda uma alma. Funeral, luto e espíritos de afogados
fazem parte da tradição.

### 4.6 Hunter x Hunter: Aura

**A energia.** **Aura** é a força vital que escapa do corpo. Aura é controlá-la. Os
quatro princípios: **Ten** (manter a aura junto ao corpo), **Zetsu** (fechá-la),
**Ren** (ampliá-la) e **Hatsu** (expressá-la numa habilidade pessoal). Técnicas
avançadas combinam os princípios: **Gyo** nos olhos, **En** em campo, **Shu** em
objetos, **Ko** num ponto só. Cada pessoa tem uma de **seis categorias**
(Reforço, Emissão, Transmutação, Conjuração, Manipulação, Especialização).
**Votos e limitações** multiplicam o poder em troca de risco.

**Estágios.** Desperto: Ten e Zetsu. Treinado: Ren e Gyo. Veterano: Ko e En.
Mestre: Hatsu próprio e votos. Lendário: Hatsu refinado que muda lutas.

**Regras e limites.** Zetsu deixa o corpo sem defesa de aura. Ko deixa o resto do
corpo nu. Voto quebrado apaga a habilidade por um tempo. O despertar forçado
(abrir os nós à força) pode matar quem não tem preparo.

**No mundo único.** Guildas de caçadores de recompensa, leilões e contratos. A
licença de caçador vale em portos neutros como título de passagem, e a Marinha a
tolera porque precisa dos caçadores.

### 4.7 Demon Slayer: Respiração

**A energia.** Técnica de **respiração total** que leva oxigênio ao sangue e
fortalece o corpo humano ao limite. Cada estilo (água, trovão, chama, vento,
rocha e seus derivados) tem **formas** numeradas de espada. A **Concentração
Total Constante** mantém a técnica até dormindo. A **Marca** desperta sob febre
de combate e dobra a força. O **Mundo Transparente** mostra músculos e intenção
do adversário.

**Estágios.** Desperto: concentração e primeira forma. Treinado: forma de um
estilo. Veterano: estilos completos. Mestre: a Marca. Lendário: Mundo
Transparente.

**Regras e limites.** Pulmões feridos cortam a técnica. **A Marca encurta a
vida**: o narrador cobra isso como ferida de longo prazo, não como morte certa.
Lâminas de metal de forja solar são as que melhor ferem o que é amaldiçoado.

**No mundo único.** Serras vulcânicas com forjas que fazem lâminas que mudam de
cor com o dono. Caçadores noturnos protegem vilas costeiras de criaturas que só
saem no escuro.

### 4.8 Dragon Ball: Energia Vital

**A energia.** **Energia Vital** é a energia interior de todo ser vivo. Artistas marciais o
sentem, o disparam em rajadas e feixes, voam e o multiplicam por segundos em
técnicas que cobram do corpo depois. A **energia coletiva** reúne ki emprestado de
tudo ao redor numa esfera lenta e devastadora.

**Estágios.** Desperto: sentir ki e rajada da palma. Treinado: voo curto e feixe
carregado. Veterano: disco cortante e explosão de aura. Mestre: multiplicação do
punho. Lendário: esfera coletiva.

**Regras e limites.** Rajadas grandes esvaziam o corpo. Energia Vital aparente denuncia a
posição. Multiplicar a Energia Vital rasga músculos: o narrador cobra como ferimento de
alguns dias. **No mundo único não há transformações de raça alienígena**: ki é
disciplina humana (ou de povos do mar), sem viagem espacial.

**No mundo único.** Ilhas-templo de mestres eremitas e torneios marciais que
atraem caçadores, marinheiros e piratas. Ganhar um torneio dá fama e inimigos.

### 4.9 Berserk: Vontade de Ferro

**A energia.** Não há magia. É **aço pesado, resistência à dor e fúria** que se
recusa a cair. A prótese com canhão e a besta de repetição mostram o preparo de
sobrevivente. A **Marca** do sacrifício sangra quando o sobrenatural se aproxima
e atrai o que é amaldiçoado. A **armadura da fúria** ignora limites e quebra os
ossos de quem a veste.

**Estágios.** Desperto: lâmina massiva e ignorar a dor. Treinado: braço de canhão
e besta. Veterano: instinto da marca e arma consagrada. Mestre: armadura da
fúria. Lendário: último de pé.

**Regras e limites.** Físico puro **não toca o imaterial**; só a arma consagrada
(sal e prece) fere maldição em parte. A fúria desgasta o corpo para sempre: cada
uso da armadura deixa uma ferida de alguns dias. Nada de regeneração mágica.

**No mundo único.** Fortalezas mercenárias em ilhas de guerra eterna. Os
sobreviventes viram a tripulação mais dura do mar e os mais desconfiados de
qualquer poder.

### 4.10 Fullmetal Alchemist: Alquimia

**A energia.** Compreender, **decompor** e **reconstruir** a matéria. A regra é a
**troca equivalente**: para obter algo, dá-se algo de igual valor. O **círculo de
transmutação** guia o fluxo; mestres que já pagaram um preço terrível transmutam
batendo palmas. A transmutação humana é tabu e cobra partes do corpo.

**Estágios.** Desperto: círculo simples, moldar material. Treinado: reparo,
muralha, estacas. Veterano: faísca de ar, desmontar arma. Mestre: transmutação sem
círculo. Lendário: pedra de catálise, com custo físico.

**Regras e limites.** Sem material não há troca. **Não cria vida e não toca a
alma.** Não toca maldição. Ressuscitar alguém é impossível; tentar custa um
membro ou mais. A pedra de catálise nunca é feita com vidas humanas no jogo: é
uma liga rara que o próprio usuário paga com o corpo.

**No mundo único.** Oficinas em ilhas mineiras e cidades de engenharia. Alquimistas
são os melhores carpinteiros navais e inventores do mar, e governos querem
alistá-los.

### 4.11 X-Men / Marvel: Fator Mutante

**A energia.** Um **gene desperto**, quase sempre na adolescência, dá ao corpo um
dom único: regenerar, sentir como predador, garras, rajada óptica, magnetismo,
toque mental, pele metálica, carga cinética. Mutações secundárias podem surgir
depois. **Ômega** é o mutante no limite do próprio dom.

**Estágios.** Desperto: o dom aparece, muitas vezes sem controle. Treinado:
controle e segundo uso do dom. Veterano: aplicação criativa. Mestre: defesa e
ataque no mesmo dom. Lendário: Despertar Ômega, com custo no corpo.

**Regras e limites.** É o próprio corpo: cansa e adoece como ele. **Nenhuma técnica
desliga o gene** (biológico não é energia); kairouseki também não. O jogador
escolhe **um dom** principal; o narrador não empilha dons.

**No mundo único.** Atóis onde o gene desperta com mais frequência. Reinos e a
Marinha temem os "despertos", alguns os caçam e outros os recrutam. A tensão entre
aceitar e esconder o dom é o centro dessa tradição.

### 4.12 DC / Vertigo: Arsenal do Vigilante

**A energia.** Não é uma energia. É **treino de detetive, artes marciais e
equipamento** (gancho, bumerangue, fumaça, armadura) somados a um **plano de
contingência** para cada ameaça. Nos becos mais escuros (lado Vertigo) existe o
**ocultismo de pacto**: selos e acordos que ferem o sobrenatural, sempre com um
preço.

**Estágios.** Desperto: investigação e gancho. Treinado: fumaça e dardos.
Veterano: plano de contingência e traje blindado. Mestre: selo ocultista.
Lendário: protocolo final.

**Regras e limites.** Depende de munição, manutenção e preparo: sem tempo para se
preparar, o vigilante é só um lutador treinado. O ocultismo **sempre cobra o
pacto** (uma dívida, uma memória, um favor futuro).

**No mundo único.** Portos de neblina com cartéis, sindicatos e detetives
particulares. Vigilantes caçam o crime onde a Marinha foi comprada. Ocultistas de
beco vendem proteção contra maldições aos marinheiros que voltam do mar.

---

## 5. Tripulação: 12 funções no formato Classe/Subclasse

A tripulação tem **no máximo 12 membros**. Não há ordem fixa de entrada nem
membros obrigatórios: cada um entra pela narração. Cada tripulante tem uma
**Classe** (a função a bordo) e uma **Subclasse** (o jeito dele de exercê-la, ou
uma segunda função). A subclasse pode ser outra classe: `Cozinheiro/Combatente`
é um cozinheiro que também luta.

| # | Classe | O que faz a bordo | Subclasses sugeridas | Afinidades que combinam |
|---|---|---|---|---|
| 1 | **Capitão** | Decide o rumo, negocia, segura o moral (classe dos capitães NPC; veja a regra 6) | Estrategista, Diplomata, Carismático, Duelista | Haki (Conquistador), Energia Vital, Pressão Espiritual |
| 2 | **Combatente** | Linha de frente nas abordagens, de perto ou de longe | Espadachim, Atirador, Lutador, Brutamontes, Duelista, Arqueiro, Arcano | Pressão Espiritual, Respiração, Ferro Negro, Energia Vital, Mana, Arsenal |
| 3 | **Artilheiro** | Canhões do navio, pólvora e batalha naval | Canhoneiro, Mestre de Pólvora, Sabotador, Engenheiro de Armas | Arsenal, Alquimia, Fator Mutante (carga cinética) |
| 4 | **Navegador** | Rota, mapas, clima e correntes | Meteorologista, Cartógrafo, Astrônomo | Alento (vento/água), Mana, Haki (Observação) |
| 5 | **Inventor** | Engenhos, armas e protótipos | Engenheiro, Armeiro, Alquimista, Artífice de Pólvora | Alquimia, Arsenal, Fator Mutante (magnetismo) |
| 6 | **Carpinteiro Naval** | Casco, mastros e reparos | Mestre de Casco, Forjador, Calafate | Alquimia, Ferro Negro |
| 7 | **Cozinheiro** | Comida, conservas e moral | Combatente, Herbalista, Mercador de Bordo | Energia Vital, Respiração, Haki |
| 8 | **Médico** | Cura, venenos e doenças | Boticário, Cirurgião, Curandeiro Arcano | Mana (cura), Energia Amaldiçoada (técnica reversa), Fator Mutante |
| 9 | **Timoneiro** | Manobra, abordagem e fuga | Piloto de Tempestade, Amarrador, Abordador | Alento, Aura, Haki |
| 10 | **Vigia** | Batedor, espião e sentinela | Batedor, Infiltrador, Sentinela, Caçador | Aura (Zetsu/En), Haki (Observação), Arsenal |
| 11 | **Músico** | Moral, crônica, voz da tripulação | Cronista, Diplomata, Bardo de Guerra | Mana, Pressão Espiritual (kidō recitado), Aura |
| 12 | **Especialista** | Uma função que só esse tripulante tem | Arqueólogo, Exorcista, Detetive, Selador, Estrategista, Caçador de Recompensas | Qualquer uma |

**Regras de classe para o narrador:**

1. A **classe** diz o que o tripulante faz quando não há luta. É ela que pesa em
   viagem, reparo, comida, cura e moral.
2. A **subclasse** diz o que ele faz de diferente dos outros da mesma classe. Ela
   pode ser uma segunda classe (`Médico/Combatente`) ou uma especialização
   (`Combatente/Atirador`). **Atirador é subclasse de Combatente**: quem atira com
   arma de mão luta. Quem cuida dos canhões do navio é **Artilheiro**.
3. A **afinidade** é independente da classe. Um `Cozinheiro/Combatente` pode ter
   Energia Vital, Haki ou nenhuma afinidade. A tabela só sugere combinações que soam bem.
4. **Sem repetição no bando.** Cada Classe/Subclasse aparece **uma vez só** na
   tripulação, e **no máximo 2 membros** têm a mesma classe. O capitão conta. Um
   bando com capitão `Combatente/Lutador` ainda pode ter um braço direito
   `Combatente/Espadachim`, mas não um terceiro Combatente nem outro
   `Combatente/Lutador`. Nada de quatro lutadores de perto ou dez atiradores.
5. Ninguém tem duas classes principais. Trocar de classe exige um motivo na
   história (treino, perda, ferimento), e a troca respeita a regra 4.
6. **O jogador é o capitão pelo cargo.** Na criação ele escolhe a própria
   Classe/Subclasse entre as outras 11 (por exemplo `Combatente/Lutador`), e essa
   escolha entra na regra 4. A classe **Capitão** fica para capitães NPC, como os
   dos bandos rivais.
7. Uma tripulação desequilibrada sofre na viagem: sem navegador, cozinheiro e
   médico, o mar cobra em dias, comida e feridas.

## 6. Checklist do narrador ao usar um poder

1. **De onde vem?** Afinidade (tradição) ou fruta. Nunca "outro universo".
2. **Quanto custa?** Gasta o recurso do sistema (vontade, alento, aura...). Sem
   recurso, sem técnica.
3. **Toca o alvo?** Confira a natureza na seção 3 antes de narrar o dano.
4. **Há anulação nomeada em jogo?** Só as cinco da seção 3.
5. **Deixa marca?** Técnicas com custo no corpo viram ferimento de alguns dias
   (nunca muitos), que a prosa mostra antes do número.
6. **Respeita o estágio?** Nada acima do estágio atual sem treino em cena.

## 7. Proposta: tripulantes e bandos ajustados à lore

Tabela para a auditoria aplicar nos dados (`hydrateCanonRulesAndSupernovas` e
`buildDefaultSupernovaCrews` em `02-rules-and-power-catalogs.js`, `CREW_PERSONAS`
em `07-narrative-engine.js`). Os nomes ficam iguais: só mudam classe, tradição e
afinidade. Quem tem Fruta do Diabo nos dados mantém a fruta e ganha uma afinidade
ao lado, como na criação do jogador.

### 7.1 Tripulantes conhecidos do jogador (sem ordem de entrada)

| Atual | Novo valor | Motivo de lore |
|---|---|---|
| Kaelen Vento-Cortado · Espadachim · ref. "Yasuo (League of Legends)" | `Combatente/Espadachim` · Clãs de Selos (Naruto) · afinidade Alento (vento) | League of Legends não é um dos 12 universos. Lâmina de vento e muralha cabem nas técnicas Lâmina de Vento e Muralha de Terra do alento. |
| Tavio Mira-Certa · Atirador · "Atirador Arcano" | `Combatente/Atirador` · Reinos de Grimórios (Black Clover) · afinidade Mana | O título "Arcano" pede mana; a manopla da Mina vira o foco que molda o disparo, no lugar de um grimório. Atirador agora é subclasse de Combatente. |
| Sora Maré-Alta · Navegadora | `Navegador/Meteorologista` · Corsários (One Piece) · afinidade Haki (Observação) | "Aquela que Enganou o Mar" combina com ler intenções e o próprio mar antes de todos. |
| Mina Forja-Fina · Inventora | `Inventor/Alquimista` · Oficinas da Troca Equivalente (FMA) · afinidade Alquimia | A manopla protótipo nasce de transmutação; explica por que ela vira ameaça ao Governo. |
| Hiro · Tripulante-Chave · Navegação & Apoio | `Timoneiro/Amarrador` · sem afinidade | Já cuida de leme e amarras nas falas; não precisa de poder. |

Os títulos futuros (alcunhas) continuam como ganchos, não como eventos travados.

### 7.2 Bandos rivais (as 10 tripulações jovens)

| Bando (id) | Tripulante: classe atual → Classe/Subclasse | Tradição e afinidade | Motivo de lore |
|---|---|---|---|
| Corsários da Lâmina Cinza (`sn-01`) | Riven Kael: Capitão/Duelista → `Capitão/Duelista` · Dante Vesper: Imediato/Estrategista → `Especialista/Estrategista` | Dojôs da Lâmina Espiritual (Bleach) · Pressão Espiritual | Ex-duelistas de arquipélago: esgrima com lâmina de nome próprio. |
| Bando do Selo Carmesim (`sn-02`) | Renzo Kuro: Capitão/Guerreiro Naval dos Selos → `Capitão/Selador` · Aya Shinkai: Apoio → `Especialista/Selador` | Clãs de Selos (Naruto) · Alento; Aya mantém a Paramecia | O texto já diz "ilha de cultura dos selos". |
| Matilha de Bronze (`sn-03`) | Bram Orlov: Capitão/Lutador → `Capitão/Lutador` | Ilhas-Templo de Ki (Dragon Ball) · Energia Vital | Boxe de ferro e convés: ki como disciplina de operário. |
| Filhos do Eclipse (`sn-04`) | Nyxia Sol: Capitã/Ocultista → `Capitão/Exorcista` · Corvo Bell: Atirador → `Combatente/Atirador` | Conventos de Barreiras (Jujutsu) · Energia Amaldiçoada; Nyxia mantém a Paramecia | Navegam à noite atrás de artefatos: maldições e barreiras. |
| Galeão dos Sete Nós (`sn-05`) | Ciro Valen: Capitão/Oficial Desertor → `Capitão/Estrategista` | Corsários (One Piece) · Haki | Desertor da Marinha: aprendeu Haki no serviço. |
| Bruma de Esmeralda (`sn-06`) | Lira Maren: Capitã/Espadachim → `Capitão/Espadachim` · Vex Hallow: Alquimista/Combatente → `Inventor/Combatente` | Guildas de Caçadores (HxH) · Aura (Zetsu para infiltração); Vex: Alquimia + mantém a Zoan | Espionagem e fuga casam com fechar a aura. |
| Fornalha do Sul (`sn-07`) | Krag Ferreiro: Capitão/Mestre de Martelo → `Capitão/Brutamontes` · Tessa Brasa: Artilheira/Engenheira → `Artilheiro/Engenheiro de Armas` | Fortalezas do Ferro Negro (Berserk) · Vontade de Ferro | "Armas artesanais e combate físico acima de fruta" é o Ferro Negro. |
| Coroa Quebrada (`sn-08`) | Alec Draven: Capitão/Guerreiro → `Capitão/Combatente` | Serras da Respiração (Demon Slayer) · Respiração | Nobres rebeldes com sabre: formas de espada treinadas em família. |
| Sereias da Fenda (`sn-09`) | Naiara Costa: Capitã/Navegadora-Combatente → `Capitão/Navegador` · Orin Sal: Vigia/Atirador → `Vigia/Atirador` | Atóis dos Despertos (X-Men) · Fator Mutante (respirar e enxergar no fundo) | Mergulho onde barcos comuns afundam pede um dom do corpo. |
| Rouxinóis de Pólvora (`sn-10`) | Juno Faísca: Capitã/Lutadora → `Capitão/Lutador` · Bento Mirante: Atirador/Sabotador → `Artilheiro/Sabotador` | Portos de Detetives (DC) · Arsenal do Vigilante | Pólvora, fumaça e ricochete são equipamento, não energia. |

Assim os 10 bandos cobrem 10 tradições diferentes. Mana (Black Clover) e Alquimia
(FMA) aparecem na tripulação do jogador (Tavio e Mina), e Vex também usa Alquimia.

## 8. Proposta: NPCs prontos ajustados aos 12 universos

O jogo usa um **modelo híbrido**: a narração puxa um NPC pronto quando o lugar e a
situação combinam, e o motor procedural cria um novo quando nenhum serve. Esta
seção ajusta os NPCs prontos à lore. A auditoria aplica no código.

### 8.1 Civis e combatentes

**Nem todo NPC tem classe, afinidade ou rank.** A maior parte do mundo é gente
comum: crianças, idosos, pescadores, estivadores, taberneiros, mercadores,
funcionários de porto, artesãos, camponeses, monges que nunca lutaram. Um NPC
civil tem só:

- **Profissão** (ex.: pescadora, leiloeiro, tesoureira, aprendiz de ferreiro).
- **Tradição de origem**, quando ajuda o tom (uma criança de vila dos selos sabe
  o que é um selo, mesmo sem alento treinado). Pode ficar vazia.
- Personalidade, ambição e segredo, como hoje.

Só NPCs que lutam ou usam poder recebem **Classe/Subclasse, afinidade e rank**. O
rank segue a escala do jogo:

| Rank | Quem é |
|---|---|
| E | Novato ou brigão de porto |
| D | Lutador treinado comum, soldado raso |
| C | Veterano local, oficial jovem |
| B | Referência de uma ilha |
| A | Nome conhecido num mar inteiro |
| S | Ameaça de Grande Linha |
| SS | Força do Novo Mundo |
| SSS | Lenda viva; aparece quase só como rumor |

Afinidade e estágio andam juntos com o rank, sem ser a mesma coisa: rank E a D
costuma ser estágio 1, C estágio 2, B estágio 3, A e S estágio 4, SS e SSS
estágio 5. Um NPC pode ter rank alto sem afinidade (força, aço e experiência).

Um civil pode virar combatente pela história (treino, despertar, tragédia). Aí
ele ganha classe, afinidade e rank, e a mudança fica salva.

### 8.2 NPCs do mundo (`DB.npcs`, `DB.chars` em `09-hubs-and-architecture.js`)

Nomes, idades, personalidades e segredos ficam iguais. Só entram tradição,
classe, afinidade e rank.

| NPC | Hoje | Tipo | Tradição | Classe/Subclasse | Afinidade | Rank | Motivo de lore |
|---|---|---|---|---|---|---|---|
| NPC-001 Dário Mendonça | Comerciante de sal, Sal-Frio | Civil | Corsários (One Piece) | Profissão: comerciante de conservas | — | — | Gente de porto do Mar do Leste. |
| NPC-002 Verena Lacerda | Tesoureira, Porto de Cobre | Civil | Portos de Detetives (DC) | Profissão: tesoureira | — | — | Porto de contratos e auditoria; o mundo dos cartéis passa pela mesa dela. |
| NPC-003 Kaori Takeda | Anciã dos selos, Névoa-Tinta | Combatente | Clãs de Selos (Naruto) | Especialista/Selador | Alento (est. 4) | A | Guardiã de pergaminhos selados. |
| NPC-004 Marisa Corrêa | Tenente da Marinha | Combatente | Corsários (One Piece) | Combatente/Espadachim | Haki (est. 2, só Observação) | C | Oficial jovem; Haki começando, como pede a regra de Haki tardio. |
| NPC-005 Heitor Viana | Líder da Forja Livre | Combatente | Serras da Respiração (Demon Slayer) | Carpinteiro Naval/Forjador | Respiração (est. 2) | C | Forja solar e fôlego de operário. |
| NPC-006 Kiko Ferraz | Leiloeiro do Anel Zero | Civil | Guildas de Caçadores (HxH) | Profissão: leiloeiro clandestino | — | — | Leilões e contratos são o mundo dos caçadores; ele só vende. |
| NPC-007 Beatriz Alencar | Reitora, Três Bibliotecas | Combatente | Reinos de Grimórios (Black Clover) | Especialista/Arqueólogo | Mana (est. 3) | B | "Filosofia do Grimório Aberto". |
| NPC-008 Renji Sato | Ferreiro de lâminas frias | Combatente | Dojôs da Lâmina Espiritual (Bleach) | Inventor/Armeiro | Pressão Espiritual (est. 3) | B | Estuda ligas que resistem a choque espiritual (lâmina Quebra-Eco). |
| NPC-009 Haruki Nishi | Abade de Cinza-Branca | Combatente | Conventos de Barreiras (Jujutsu) | Especialista/Exorcista | Energia Amaldiçoada (est. 4) | A | Rituais noturnos e silêncio ao anoitecer contêm maldições. |
| NPC-010 Tomás Nogueira | Cartógrafo renegado | Civil | Corsários (One Piece) | Profissão: cartógrafo | — | — | Mapas verdadeiros, sem poder. |
| NPC-011 Sílvia Rocha | Médica da Forja Salgada | Civil | Oficinas da Troca (FMA) | Profissão: médica | — | — | Usa remédios de alquimistas, mas não transmuta. |
| NPC-012 Íris Monteiro | Guardiã da Fenda Rubra | Combatente | Fortalezas do Ferro Negro (Berserk) | Vigia/Sentinela | Vontade de Ferro (est. 4) | A | GL-013 e a quarentena pedem aço consagrado e nervos de ferro. |
| NPC-013 Davi Cardoso | Coordenador de Raiz-Dura | Combatente | Atóis dos Despertos (X-Men) | Especialista/Protetor | Fator Mutante (est. 3, pele endurecida) | B | "Pacto do Sangue Mutável": protege despertos de caçadores. |
| NPC-014 Clarice Ventura | Mestra-navegadora, Nuvem-de-Âmbar | Combatente | Ilhas-Templo de Ki (Dragon Ball) | Navegador/Piloto de Tempestade | Energia Vital (est. 3, voo curto) | B | Ilha no céu; sentir ki e voar curto salvam quem cai. |
| CHAR-001 Caio Valença | Capitão rival | Combatente | Corsários (One Piece) | Capitão/Estrategista | Haki (est. 2) | C | Rival em ascensão; cresce junto com o jogador. |
| CHAR-002 Helena Mourão | Inventora itinerante | Combatente | Oficinas da Troca (FMA) | Inventor/Alquimista | Alquimia (est. 3) | B | Mentora natural da Mina e da manopla. |

### 8.3 Antagonistas (`DB.antagonists`)

| Antagonista | Tradição | Classe/Subclasse | Afinidade | Rank | Motivo |
|---|---|---|---|---|---|
| ANT-01 Comodoro Artur Vilela | Corsários (One Piece) | Capitão/Estrategista | Haki (est. 4) | A | Ameaça política da Marinha; a força dele é o cargo. |
| ANT-02 Marechal de Doca Vítor Andrade | Ilhas-Templo de Ki (Dragon Ball) | Combatente/Lutador | Energia Vital (est. 4) | A | Lei do respeito prático na Bastilha: ganha quem aguenta. |
| ANT-03 Renata "Agulha" Mendes | Guildas de Caçadores (HxH) | Vigia/Caçador | Aura (est. 4) | A | Caçadora de recompensa que mira despertos. |
| ANT-04 Kuroda Takeshi | Dojôs da Lâmina Espiritual (Bleach) | Combatente/Espadachim | Pressão Espiritual (est. 4, Shikai) | S | "Lâmina Muda": seita de espadachins escondida na névoa. |
| ANT-05 Irmão Caelo | Conventos de Barreiras (Jujutsu) | Especialista/Exorcista (renegado) | Energia Amaldiçoada (est. 4) | A | Quer romper barreiras e soltar maldições. |
| ANT-06 Sombra do Cais | Portos de Detetives (DC) | Vigia/Infiltrador | Arsenal do Vigilante (est. 3) | B | Vigilante ambíguo de beco. |

### 8.4 Personagens das obras

**Substituído.** Os personagens das obras deixaram de ser só rumor: agora vivem no
mundo, protagonistas e secundários, cada um com região-base, rank e eventos raros
de aparição fora dela. O catálogo está em
[`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md). O mapa, as regiões e o
background das ilhas estão em [`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md).

### 8.5 Gerador procedural (`generateCharacters2000` em `02`)

Hoje ele sorteia só 7 culturas antigas e dá poder a todo mundo. Proposta:

1. **Culturas = as 12 tradições** de `POP_ARCHETYPES_12`, mais "sem tradição"
   (gente de porto qualquer).
2. **Cerca de 70% civis**: profissão comum, sem classe, afinidade nem rank.
   Pool de profissões: criança, aprendiz, idosa, pescador, estivadora,
   taberneiro, cozinheira de cais, vendedor ambulante, tecelã, carpinteiro,
   ferreira, lavrador, mensageiro, escriba, monge, curandeira, guarda de cais,
   marinheiro mercante, faroleira, contrabandista miúdo.
3. **Cerca de 30% combatentes**: classe e subclasse da seção 5, afinidade da
   tradição dele (ou nenhuma), técnicas tiradas do estágio certo de
   `POWER_SYSTEMS_12`, e rank pela tabela de 8.1.
4. Crianças e idosos são sempre civis na criação. O rank de cada NPC gerado fica
   dentro da faixa da região (`REGION_DIFFICULTY`, em
   [`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md#1-as-regiões)).

## 9. Fontes consultadas

Os textos acima são paráfrases próprias. Nenhum trecho foi copiado das obras ou
das wikis. Para conferir detalhes, consulte:

- One Piece Wiki: [Haki](https://onepiece.fandom.com/wiki/Haki), [Armamento](https://onepiece.fandom.com/wiki/Haki/Armament_Haki), [Fruta do Diabo](https://onepiece.fandom.com/wiki/Devil_Fruit)
- Narutopedia: [Transformação de natureza](https://naruto.fandom.com/wiki/Nature_Transformation), [Transformação de forma](https://naruto.fandom.com/wiki/Shape_Transformation), [Alento](https://naruto.fandom.com/wiki/Alento)
- Jujutsu Kaisen Wiki: [Energia amaldiçoada](https://jujutsu-kaisen.fandom.com/wiki/Cursed_Energy), [Votos vinculantes](https://jujutsu-kaisen.fandom.com/wiki/Binding_Vow), [Expansão de domínio](https://jujutsu-kaisen.fandom.com/wiki/Domain_Expansion)
- Black Clover Wiki: [Grimório](https://blackclover.fandom.com/wiki/Grimoire), [Mana](https://blackclover.fandom.com/wiki/Mana), [Anti-Magia](https://blackclover.fandom.com/wiki/Anti_Magic)
- Bleach Wiki: [Pressão Espiritual](https://bleach.fandom.com/wiki/Pressão Espiritual), [Zanpakutō](https://bleach.fandom.com/wiki/Zanpakut%C5%8D), [Glossário](https://bleach.fandom.com/wiki/Glossary)
- Hunter x Hunter Wiki: [Aura](https://hunterxhunter.fandom.com/wiki/Aura), [Ken](https://hunterxhunter.fandom.com/wiki/Ken)
- Kimetsu no Yaiba Wiki: [Estilos de respiração](https://kimetsu-no-yaiba.fandom.com/wiki/Breathing_Styles), [Hinokami Kagura](https://kimetsu-no-yaiba.fandom.com/wiki/Hinokami_Kagura)
- Dragon Ball Wiki: [Energia Vital](https://dragonball.fandom.com/wiki/Energia Vital), [Página principal](https://dragonball.fandom.com/wiki/Main_Page)
- Berserk Wiki: [Cerimônia de sacrifício](https://berserk.fandom.com/wiki/Sacrificial_Ceremony), [Armadura Berserker](https://berserk.fandom.com/wiki/Berserker_Armor)
- Fullmetal Alchemist Wiki: [Alquimia](https://fma.fandom.com/wiki/Alchemy)
- X-Men Wiki e Marvel Database: [Mutantes](https://x-men.fandom.com/wiki/Mutants), [Mutante (Wikipedia)](https://en.wikipedia.org/wiki/Mutant_(Marvel_Comics))
- DC Database: [Mílton Saraiva](https://dc.fandom.com/wiki/John_Constantine), [Ricardo Montenegro (Wikipedia: cinto de utilidades)](https://en.wikipedia.org/wiki/Ricardo Montenegro%27s_utility_belt)

Consultado em 2026-12-20. As obras pertencem a seus autores e editoras; o jogo usa
apenas conceitos gerais como homenagem, com nomes e textos próprios para o que é
central.
