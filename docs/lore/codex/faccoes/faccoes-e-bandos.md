# Facções e bandos do mundo único

Complemento de [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md),
[`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md),
[`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md),
[`arcos-2-a-5-e-a-catastrofe.md`](/docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md) e
[`narrador-tom-e-falas.md`](/docs/lore/codex/guias/narrador-tom-e-falas.md).

Lore das forças que mexem no mundo sem esperar o capitão: o Governo Mundial, a
Marinha, os caçadores de recompensa, o mercado negro, os revolucionários, os
Imperadores, as ordens das 12 tradições, as guildas de porto e as tripulações
rivais. Cada facção tem **agenda, região e rank**, no formato que o futuro motor
de facções (Pacote V, item 7: "facções com agenda") vai ler.

Este documento é **design**. Ele não muda código. A auditoria (PR 7) aplica os
dados quando chegar ao Pacote V. Se um número daqui divergir do código depois da
aplicação, vale o código, e o documento deve ser corrigido.

**De onde vem o que já existe no código** (para a auditoria achar):

| Dado | Onde está hoje |
|---|---|
| Facções do pulso do mundo (`fac-mar`, `fac-hun`, `fac-shino`, `fac-juju`, `fac-bc`, `fac-x`) | `state.factions` em `01-state-and-world-catalogs.js` |
| Organizações com líder e segredo (`ORG-001` a `ORG-010`) | `DB` em `09-hubs-and-architecture.js` |
| Antagonistas (`ANT-01` a `ANT-06`) e mistérios (`MYS-005`, `MYS-006`) | `DB` em `09-hubs-and-architecture.js` |
| Os 10 bandos jovens (`sn-01` a `sn-10`) | `buildDefaultSupernovaCrews` em `02-rules-and-power-catalogs.js` |
| Outras tripulações (`oc-1` a `oc-6`), Corsários do Governo, Imperadores, Almirantes | `state.otherCrews`, `state.shichibukai`, `state.yonkou`, `state.admirals` em `01` |
| Relações entre facções | `FACTION_RELATIONS` em `03-rules-authority.js` (`alianca`, `tregua`, `rivalidade`, `guerra_fria`, `guerra_aberta`) |
| Reputação do jogador | `setFactionReputation` em `03` (hoje só 5 chaves: `marinha`, `revolucionarios`, `piratas_locais`, `mercadores`, `guildas`) |
| Nível de caça pela recompensa | `pro50BountyResponseTier` em `02` |
| Relógio das facções | `pulseLivingWorld` em `04-core-engines.js` (`clock`, `maxClock`, `heat`, `lastAction`) |

---

## 0. Resumo

- **Ninguém espera o jogador.** Toda facção tem uma meta longa e passos que andam
  pelo relógio único do mundo. Quando um passo fecha, algo muda no mapa: uma ilha
  troca de dono, uma rota fecha, um leilão abre, uma aliança nasce ou quebra. O
  jornal e os boatos contam depois, com o atraso da distância.
- **O mar dita o perigo também para as facções.** A Marinha do Mar do Leste é um
  capitão de base com soldados rasos. A do Novo Mundo é um vice-almirante com
  frota. A mesma facção manda gente da faixa de rank da região onde age. O chefe
  de verdade só aparece longe de casa por evento raro.
- **Ninguém é só vilão.** Cada facção tem um motivo que faz sentido para quem está
  dentro dela, um custo para quem está fora e uma rachadura interna que o jogador
  pode usar.
- **As 12 tradições têm ordens próprias.** Um guerreiro dos selos responde ao clã, um caçador
  de demônios ao Corpo, um alquimista ao Estado ou à própria consciência. Elas
  convivem com a Marinha e o Governo num mundo só.
- **Os 10 bandos jovens nascem pequenos.** Começam nos Blues com recompensa baixa e
  crescem no mesmo ritmo do jogador. Um deles é a **tripulação rival do arco 1**,
  e a relação com ela (rival, aliada ou inimiga declarada) fica salva para o resto
  do jogo.
- **O Chapéu de Palha não é facção do jogador nem contra ele.** É neutro. As
  facções reagem aos marcos do bando como reagem a qualquer fato do mundo.

---

## 1. Como uma facção funciona

### 1.1 A ficha

Toda facção, pronta ou gerada, tem os mesmos campos. Eles servem ao motor e ao
narrador.

| Campo | O que é | Exemplo (Marinha) |
|---|---|---|
| `id` | Identificador estável | `fac-mar` |
| `nome` | Como o mundo chama | Marinha |
| `tipo` | Governo, militar, ordem, guilda, crime, bando, povo, culto | militar |
| `tradicao` | Uma das 12 tradições, ou nenhuma | Corsários (One Piece) |
| `sede` | Onde fica a cabeça | QG da Marinha, Grande Linha |
| `presenca` | Regiões onde age | Todas |
| `faixaLocal` | Rank de quem ela manda em cada região | segue `REGION_DIFFICULTY` |
| `topo` | Rank dos chefes (aparecem por evento) | SSS (Almirantes) |
| `rostos` | NPCs do banco ligados a ela | Aníbal Fagundes, Álvaro Trindade, Berenice Lacerda, NPC-004, ANT-01 |
| `agenda` | Meta longa + passos de relógio (seção 14) | "Fechar a entrada da Grande Linha aos bandos novos" |
| `metodos` | Como age | Patrulha, bloqueio, cartaz, prisão, execução pública |
| `agrada` / `ofende` | O que mexe na reputação do jogador com ela | Entregar procurado / atacar navio da Marinha |
| `racha` | A divisão interna que a história pode abrir | Justiça absoluta contra justiça que pondera |
| `relacoes` | Relação com outras facções (seção 12) | `guerra_aberta` com Revolucionários |
| `segredo` | Verdade escondida, liberada pelo códex | MYS-005: verba naval financiando pirata |

### 1.2 Regras para o narrador

1. **Faixa local.** Quem a facção manda segue a faixa da região (`mapa-e-ilhas.md`,
   seção 1). No Mar do Leste, a Marinha luta em E a C. Um vice-almirante no Mar do Leste
   é evento raro, com motivo próprio, como os eventos de passagem de
   `personagens-das-obras.md`, seção 3.
2. **Vontade própria.** A facção age pela agenda dela. O jogador cruza o caminho,
   ajuda, atrapalha ou lucra. Ela não para porque o jogador chegou e não acelera
   para dar cena a ele.
3. **Sem salvação de graça.** Uma facção só ajuda o jogador quando isso serve à
   agenda dela, e cobra depois.
4. **Personagens das obras mantêm a ficha do catálogo.** Região-base, rank e
   Classe/Subclasse vêm de `personagens-das-obras.md`. A facção só diz a quem
   eles respondem.
5. **Um mundo só.** As ordens das tradições são instituições deste oceano, não de
   outro mundo. Nada de "enviados de outra realidade".
6. **A prosa não fala de números.** Rank, relógio e reputação são para o motor.
   O narrador mostra o efeito: patrulha dobrada no cais, preço do sal subindo,
   cartaz novo colado por cima do velho.

### 1.3 Rank e patente

O rank da escala E a SSS vale para as pessoas da facção, não para a facção
inteira. A **força** de uma facção numa ilha é o rank do mais forte que ela tem
ali, mais o número de gente.

---

## 2. Mapa de poder

Visão geral. Os detalhes estão nas seções seguintes.

| id proposto | Facção | Tipo | Sede | Age em | Faixa local | Topo | Postura inicial com o jogador |
|---|---|---|---|---|---|---|---|
| `fac-gov` | Governo Mundial | governo | Terra Santa, sobre a Linha Vermelha | Todo o mundo | por região | inalcançável | Neutra (o jogador é ninguém) |
| `fac-gov-cp` | Polícia Secreta do Governo | espionagem | Terra Santa | Todo o mundo | B a S | SS | Desconhecida |
| `fac-gov-alq` | Divisão de Alquimistas do Estado | militar | Quartel central, Grande Linha | Mar do Sul, Grande Linha, Novo Mundo | C a S | SS | Neutra |
| `fac-gov-cors` | Corsários do Governo | pacto | Nenhuma | Grande Linha, Novo Mundo | S a SSS | SSS | Desconhecida |
| `fac-mar` | Marinha | militar | QG, Grande Linha | Todo o mundo | por região | SSS | Vigilante |
| `fac-hun` | Guildas de Caçadores | guilda | Bastilha de Escória (LOC-010), Novo Mundo | Todo o mundo | por região | SSS | Neutra |
| `fac-mn` | Rede do Lacre de Chumbo (mercado negro) | crime | Sem sede | Todos os mares | D a A | SS (corretor do Novo Mundo) | Desconhecida |
| `fac-rev` | Exército Revolucionário | rebelde | Escondida, Grande Linha | Todo o mundo | C a S | SSS | Desconhecida |
| `fac-yonkou` | Os Quatro Imperadores | frotas piratas | Novo Mundo | Novo Mundo | A a SS | SSS | Desconhecida |
| `fac-peixe` | Reino dos Homens-Peixe | reino | Ilha dos Homens-Peixe | Ilha dos Homens-Peixe | B a A | S | Neutra |
| `fac-ceu` | Povos do Céu | povos | Ilhas do Céu | Ilhas do Céu | B a S | SS | Neutra |
| 12 ordens | Ordens das tradições (seção 9) | ordem, clã, culto | Terra natal de cada tradição | Ver `mapa-e-ilhas.md`, seção 2 | por região | por ordem | Neutra ou rumor |
| `ORG-001` a `ORG-010` | Guildas e ordens de porto (seção 10) | guilda, ordem, companhia | Ilhas prontas | A ilha e arredores | D a A | A | Neutra |
| `sn-01` a `sn-10` | Os 10 bandos jovens (seção 11) | bando | Um Blue cada | Blues, depois Grande Linha | E a C no começo | cresce | Rival em potencial |

---

## 3. Governo Mundial

**O que é.** A aliança de reis que manda no mundo de cima da Linha Vermelha. Escreve a
lei, paga a Marinha, emite recompensas, controla a história que pode ser contada
e decide quem é pirata e quem é herói. Para quase todo mundo, ele é uma bandeira
num prédio e um nome no rodapé dos cartazes.

**Agenda.** Manter a ordem como ela é: os reis no lugar, os Nobres acima da lei,
o passado enterrado e nenhum poder grande fora do controle dele.

**Racha.** Reis do conselho que querem mais autonomia, oficiais que acreditam na
justiça e descobrem a sujeira, e a própria Divisão de Alquimistas, cujo comando
tem um segredo que nem o Governo conhece por inteiro.

**Segredos (códex, anti-spoiler).** A história apagada que os arqueólogos caçam,
o custo escondido do pacto dos Corsários (`MYS-006`) e o uso de crises falsas para
pedir mais verba (`MYS-005`).

### 3.1 Conselho e Nobres Mundiais

- **Cinco Anciões.** Cabeças do Governo. Nunca aparecem em cena. Existem como
  ordem assinada, decisão que chega por carta e silêncio.
- **Nobres Mundiais.** Descendentes dos reis fundadores. Vivem na Terra Santa e
  descem às vezes em ilhas da Grande Linha, protegidos por guardas e por um medo que
  o povo inteiro aprendeu. São civis, sem rank, mas **tocar num Nobre chama a
  resposta máxima**: um Almirante vem, como no marco 15 do Chapéu de Palha.
- **Regra para o narrador:** um Nobre em cena é sempre uma pressão social, nunca
  uma luta. A humilhação que ele causa é o conflito. Agredir um é ato contra o
  Governo e conta para a alcunha do arco 5 (`arcos-2-a-5`, seção 6.5).

### 3.2 Polícia Secreta do Governo

Agentes secretos do Governo, divididos em unidades numeradas. A mais conhecida
serve na ilha judicial (marco 13 do Chapéu de Palha) e a mais alta serve aos
Nobres.

| Item | Valor |
|---|---|
| Tradição | Corsários (One Piece). Usam um estilo de luta corporal de seis técnicas, que é treino físico, não energia. Alguns comem fruta. |
| Classe típica | `Vigia/Infiltrador`, `Combatente/Lutador`, `Especialista/Detetive` |
| Faixa | B a S nos agentes de campo; SS no topo |
| Métodos | Disfarce, assassinato, sequestro, sabotagem, prova forjada |
| Rostos | Procedurais. Proposta: incluir os agentes da ilha judicial no catálogo de personagens (seção 15.3). |
| Agenda | Rastrear quem lê a história apagada, quem carrega tecnologia proibida e quem ameaça o pacto dos reis. |

A Polícia Secreta do Governo é quem **monta as provas forjadas** do arco 5 quando o conspirador é
do Governo (`arcos-2-a-5`, seção 6.6). O `advancedSystems.cipherPol` de hoje vira o
painel desta facção.

### 3.3 Divisão de Alquimistas do Estado

A tradição das **Oficinas da Troca Equivalente** (FMA) deu ao Governo o seu braço
mais temido em terra: alquimistas com patente, que juram servir em troca de
verba, oficina e licença para pesquisar.

| Item | Valor |
|---|---|
| Sede | Quartel central na Grande Linha; quartéis menores nas ilhas mineiras do Mar do Sul |
| Rostos | Conrado Silveira (comando, SS, Novo Mundo), Rui Breda (coronel, S), Júlio Caldas (investigação, C), Alcino Alencar (A), Elisa Marques (A) |
| Faixa | C no Mar do Sul, B a S na Grande Linha |
| Agenda | Registrar todo alquimista do mundo e **recrutar à força** quem tem talento. É o conflito típico das ilhas de alquimia (`mapa-e-ilhas.md`, `BG_CULT_FLAVOR`). |
| Inimigos | Samir Haddad (caça alquimistas do Estado), alquimistas livres (Sueli Pacheco, os irmãos Elric quando fogem do registro) |
| Racha | Mustang quer mudar o Governo por dentro. Hughes investiga e chega perto demais da verdade. |
| Segredo | O comando é ligado aos homúnculos. Rocco Cordeiro é um deles e fugiu. Verdade só no códex, depois de descoberta. |

### 3.4 Corsários do Governo

Sete piratas com licença do Governo. Em troca de servir quando chamados, não são
caçados. O povo odeia; a Marinha tolera; o Governo usa.

**Assentos** (proposta para `state.shichibukai`):

| Assento | Quem | Rank | Base | Muda quando |
|---|---|---|---|---|
| 1 | Dante Vasconcelos | SSS | Novo Mundo | Não muda |
| 2 | Severino Maltez | S | Grande Linha | Sai no marco 10 (preso). O assento fica vago. |
| 3 | Maurício Leal | SS | Novo Mundo | Sai no marco 22 |
| 4 | Isadora Macedo | S | Cinturão da Calmaria (ilha das guerreiras) | Não muda |
| 5 | Hermínio Galvão | S | Grande Linha | Não muda |
| 6 | Senhor do navio fantasma | S | Grande Linha (névoa) | Sai no marco 14 |
| 7 | Vaga | — | — | O Governo oferece a quem servir aos interesses dele |

- O **convite** tem custo escondido (`MYS-006`): cláusulas que obrigam a caçar
  quem o Governo mandar.
- Um assento vago é pressão no mundo: bandos fortes disputam, e o Governo usa a
  promessa da vaga para comprar traições.
- O jogador **pode receber o convite** depois do arco 5, se o bando for forte o
  bastante e o Governo achar que vale comprar. Aceitar suspende a caça, mas a
  reputação com Revolucionários, povos libertos e o próprio bando cai. É escolha
  dele.

### 3.5 Prisão submarina e ilha judicial

- **A prisão submarina** fica no fundo da Grande Linha. Seis níveis, do frio ao
  fogo. É para onde vai quem a Marinha captura com recompensa alta. O
  `advancedSystems.impelDown` de hoje vira este lugar. Derrota grave pode levar o
  capitão para lá, sem fim de jogo: a fuga vira arco.
- **A ilha judicial** é onde o Governo julga quem não deve ser ouvido. Não tem
  julgamento de verdade. Cai no marco 13.
- No marco 17, Luffy invade a prisão. Presos perigosos ficam soltos no mundo, e
  isso entra na agenda de todas as facções.

---

## 4. Marinha

**O que é.** O braço armado do Governo no mar. Para o povo de uma vila do East
Blue, é a única lei que existe: às vezes protege, às vezes cobra, às vezes as
duas coisas na mesma semana.

**Agenda.** Caçar piratas por ordem de recompensa, guardar as rotas do comércio,
fechar a entrada da Grande Linha aos bandos novos e manter de pé a imagem de que o
mar tem dono.

**Racha.** Três justiças dentro da mesma farda:

| Corrente | Quem segue | Como age |
|---|---|---|
| **Justiça absoluta** | Almirante Akainu; a maioria dos oficiais ambiciosos | Pirata é pirata. Quem ajuda pirata também é. Queima a ilha se precisar. |
| **Justiça que pondera** | Aníbal Fagundes, Álvaro Trindade, Berenice Lacerda, NPC-004 Marisa Corrêa | Segue a lei, mas vê quem está na frente. Pode deixar um bando ir se ele salvou a vila. |
| **Justiça que se vende** | Capitães de base corruptos; ANT-01 Artur Vilela | Usa a farda para lucro e carreira. Cobra proteção, inventa crise, vende rota. |

O narrador escolhe a corrente do oficial em cena pela ficha dele. A corrente
muda como a Marinha reage ao jogador: um oficial que pondera pode virar aliado
discreto; um que se vende pode ser comprado ou chantageado.

### 4.1 Patentes e rank

| Patente | Rank típico | Onde aparece |
|---|---|---|
| Recruta, marinheiro | E | Todos os mares |
| Sargento, suboficial | D a C | Todos os mares |
| Tenente | C | Blues e entrada da Grande Linha |
| Capitão (de base ou navio) | C nos Blues, B a A na Grande Linha | Comando de base |
| Comodoro, contra-almirante | B a A | Grande Linha; nos Blues só como inspeção |
| Vice-almirante | S (os lendários, SS a SSS) | Grande Linha e Novo Mundo |
| Almirante | SSS | QG e grandes operações |
| Almirante de Frota | SSS | QG |

Rostos do catálogo encaixam assim: Berenice Lacerda sargento (C), NPC-004 Marisa Corrêa
tenente (C), Álvaro Trindade capitão e caçador de piratas (A), ANT-01 Artur Vilela comodoro
(A), Aníbal Fagundes vice-almirante que recusa promoção (SSS), Akainu, Aokiji e Kizaru
almirantes (SSS, em `state.admirals`).

### 4.2 Bases por região

| Região | Quem comanda | Força | Como o jogador sente |
|---|---|---|---|
| Mar do Leste | Capitão de base | E a C, um navio ou dois | Fiscal no cais, cartaz na parede, uma base que pode ser podre (marco 1). |
| Outros Blues | Capitão de base; comodoro em portos grandes | E a B | Mais navios, mais pressa; no Mar do Oeste, oficiais comprados pelos cartéis. |
| Entrada da Grande Linha | Álvaro Trindade e patrulhas de caça | B a A | Cidade da execução (marco 6); bando novo é revistado. |
| Grande Linha (Paraíso) | Comodoros e bases fortes | B a S | Frotas que seguem o Ponteiro de Rota; vice-almirante quando a recompensa passa de 100 milhões. |
| QG da Marinha | Almirante de Frota e Almirantes | SSS | Lugar onde ninguém vai por vontade própria. |
| Novo Mundo | Bases de vice-almirantes | A a SS | Marinha que sabe que perde para Imperador e escolhe bem as brigas. |

**O QG.** Fica na Grande Linha, perto da Linha Vermelha, como diz o marco 18. Depois da
guerra do marco 18, a Marinha muda o QG para o Novo Mundo. Isso é um passo da
agenda que acontece pelo marco, não pelo jogador. (O catálogo de personagens põe
Aníbal Fagundes em "Novo Mundo (QG da Marinha)". A seção 15.3 propõe o ajuste.)

### 4.3 Como a Marinha caça o jogador

A resposta segue a recompensa total do bando (`pro50BountyResponseTier`):

| Recompensa total | Resposta | O que muda no mundo |
|---|---|---|
| Menos de 30 milhões | Patrulha Local | Fiscal no porto; cartaz pequeno; o oficial pode nem reconhecer o rosto. |
| 30 a 100 milhões | Esquadrão de Caça | Navio dedicado na região; portos do Governo cobram taxa alta; caçadores leem o cartaz. |
| 100 a 500 milhões | Vice-Almirante | Frota na região; bloqueio de rota; aparição rara de força SS na fuga, como no arco 5. |
| 500 milhões ou mais | Mobilização de Alto Escalão | Almirante pode ser enviado; ilhas que ajudam o bando são punidas. |

A Marinha **aprende**: técnica repetida contra ela ganha contramedida
(`advancedSystems.enemyLearning`). Kairouseki aparece nas algemas e nas redes
quando o capitão tem fruta.

### 4.4 Agenda em passos

1. **Patrulha.** Aumenta o calor numa região onde um bando apareceu.
2. **Cartaz.** Recompensa nova ou maior; caçadores entram na região.
3. **Bloqueio.** Fecha uma rota; preços sobem nas ilhas da rota (`calcLocalPrice`
   com bloqueio, multiplicador 1,35).
4. **Operação.** Ataque a um bando ou a uma ilha que esconde pirata. Resultado
   vira manchete, verdadeira ou não.

### 4.5 Comodoro Artur Vilela (ANT-01)

O rosto da justiça que se vende nos Blues. Cria crises de contrabando com verba
naval para pedir mais verba e subir ao almirantado (`MYS-005`). Paga informantes
na **Rede do Lacre de Chumbo** (seção 6) e é o candidato natural a **conspirador
do arco 5**. O livro-caixa que prova o desvio está com NPC-002 Verena Lacerda
(seção 10). Se o jogador puxar esse fio cedo, Vilela percebe e muda de tática,
mas não desiste.

---

## 5. Caçadores de recompensa

**O que é.** Gente que vive de cartaz. Vai do pescador que tenta a sorte com uma
rede até famílias de assassinos que cobram por cabeça de rei.

### 5.1 Guildas de Caçadores

A tradição das **Guildas de Caçadores & Contratos** (HxH) organizou o ofício:
licença, mural de recompensas, arena para provar valor e regras de contrato.

| Item | Valor |
|---|---|
| Sede | Bastilha de Escória (LOC-010), Novo Mundo; sedes menores nos portos neutros do Mar do Oeste |
| Presidente | Aurélio Fontoura (SSS), que quase nunca sai do Novo Mundo |
| Rostos | Kazuo Yamada (B, Mar do Oeste, examinador), Beatriz Nóbrega (S), Gon e Caio Vasques quando licenciados |
| Faixa | Por região |
| Agenda | Manter o monopólio da licença, arbitrar contratos e lucrar com cada caçada. |
| Agrada | Cumprir contrato, entregar procurado vivo, pagar a taxa |
| Ofende | Roubar presa de caçador licenciado, sabotar a arena, matar examinador |
| Racha | Caçadores que só querem dinheiro contra os que caçam por causa (ruínas, feras, justiça) |

O jogador pode **tirar licença** pela prova da guilda. Com licença, caça cartaz
de outros bandos e recebe a recompensa sem passar pela Marinha. A Marinha olha
torto, os piratas mais ainda.

### 5.2 Caçadores livres e famílias

- **Caçadores livres.** Procedurais, faixa da região. No Mar do Leste são ex-marinheiros
  e brigões de porto (E a D). Na Grande Linha há uma cidade inteira de caçadores
  disfarçada de vila acolhedora (marco 7).
- **Família Zoldyck.** Assassinos de contrato, montanha murada no Novo Mundo.
  Silva (SS) aceita qualquer alvo pelo preço certo. Caio Vasques fugiu da família e
  anda pela Grande Linha. A família não trai contrato e não perdoa quem atrapalha um.
- **ANT-03 Renata "Agulha" Mendes.** Caçadora que se especializou em **despertos**
  (X-Men). Trabalha por contrato do Governo e de nobres. Estuda rotina, usa veneno
  leve e prefere capturar dormindo. É a face dos caçadores de despertos (seção 9.11).

---
## 6. Mercado negro

**O que é.** Não é um lugar. É uma rede de favores, porões e senhas que liga um
contrabandista de sal do Mar do Leste a um leilão de frutas no Novo Mundo. Quem
compra ali paga caro, não pergunta de onde veio e aceita que pode ser enganado.

### 6.1 Rede do Lacre de Chumbo (`ORG-003`)

A espinha do mercado negro nos Blues e na entrada da Grande Linha.

| Item | Valor |
|---|---|
| Ideologia | O lucro está no espaço entre a lei e a necessidade. |
| Forma | Células fechadas (os "lacres"). Uma célula não conhece a outra. Sem sede. |
| Chefia | Três corretores no Mar do Oeste, que ninguém viu de rosto. |
| Presença | Invisível em Sal-Frio (LOC-001), Porto de Cobre (LOC-002), Baía dos Cascos Mortos (LOC-012); depois em toda a Grande Linha |
| Faixa | D a B nos Blues (contrabandistas, guarda-costas, envenenadores); A na Grande Linha |
| Força militar | Baixa. Usa emboscada e veneno, não frota. |
| Agenda | Controlar o contrabando de mapas, documentos falsos, peças raras e fugas discretas. |
| Segredo | Tem informante pago num comando regional da Marinha (`MYS-005`). É assim que Vilela financia as crises dele. |
| Agrada | Pagar em dia, guardar segredo, levar carga sem abrir |
| Ofende | Delatar uma célula, abrir carga, roubar um lote |

**Como o jogador entra.** Precisa de um **fiador**: alguém da rede que responda
por ele. Pode ser um contrabandista que deve favor, um leiloeiro, um
taberneiro. Sem fiador, a porta do porão não abre. Com fiador, a reputação do
jogador e a do fiador andam juntas: se o jogador trair, o fiador paga.

### 6.2 Leilões do Anel Zero

Leilões subterrâneos sob os cais de Porto de Cobre (LOC-002). Armas raras, mapas
rasgados, relíquias e, às vezes, uma fruta. Metade das "frutas raras" é
falsificação alquímica.

- **Rosto:** NPC-006 Kiko Ferraz, leiloeiro que quer sair vivo dessa órbita.
- **Lotes** seguem a faixa da região e o teto da ilha (Pacote R e I). Fruta
  verdadeira no mercado negro custa de 260 milhões a 5 bilhões, como já diz o
  catálogo de frutas.
- **Gente** também vai a leilão em ilhas sem lei: escravos, despertos
  capturados, homens-peixe. O narrador mostra isso sem pressa e sem tirar o peso.
  É um dos lugares onde a escolha do jogador pesa mais.

### 6.3 Mercado negro por região

| Região | Quem manda | O que se vende | Risco |
|---|---|---|---|
| Mar do Leste | Contrabandistas miúdos ligados aos lacres | Sal sem taxa, pólvora, documentos falsos | Ser roubado na troca |
| Mar do Oeste | Rede do Lacre; cartéis do Gastão Borba (seção 9.12); Anel Zero | Mapas, frutas falsas, armas, informação | Traição; dívida que vira contrato |
| Mar do Norte | Desertores dos clãs e das fortalezas | Pergaminhos roubados, armas de guerra | Clã que vem buscar o que é dele |
| Mar do Sul | Mineradores e alquimistas sem registro | Minério raro, próteses, alquimia proibida | Divisão do Estado batendo na porta |
| Grande Linha | Rede do Lacre; corretores dos portos neutros | Frutas, Kairouseki, relíquias amaldiçoadas, dials do céu | Caçadores e Polícia Secreta do Governo de olho |
| Novo Mundo | O corretor do Novo Mundo (Doflamingo, até o marco 22) | Frutas artificiais, armas em grande lote, gente | Irritar um Imperador que compra do mesmo corretor |

**Relíquias amaldiçoadas** (como um dedo do rei das maldições) circulam aqui e são
o motor de eventos raros: quem compra atrai maldição e feiticeiro
(`personagens-das-obras.md`, seção 3, "Relíquia do rei").

### 6.4 A Roda dos Doze Pés Sujos

Ladrões de elite da tradição dos caçadores (Tomás Alvim, rank SS, Novo Mundo;
Igor Savela, A; César Palhares entrou por diversão). Não vendem: **roubam o que o mercado negro
guarda**. Um leilão grande sempre tem chance de virar massacre se a Trupe
quiser o lote. Para o narrador, a Trupe é um evento raro de Grande Linha e Novo
Mundo, nunca um vizinho de cais.

---

## 7. Exército Revolucionário

**O que é.** Gente que decidiu que o Governo Mundial tem de cair. Ajudam
levantes, tiram povos da miséria imposta por reis, escondem quem foge do
Governo. Para o Governo, são o pior crime do mundo. Para muita ilha pobre, são a
única ajuda que já chegou.

| Item | Valor |
|---|---|
| Sede | Escondida, muda quando é achada |
| Líder | O homem mais procurado do mundo (Monkey D. Dragon), que só existe como rumor até o fim do jogo. Proposta de entrada no catálogo na seção 15.3. |
| Faixa | C a S nos agentes; SSS no líder |
| Presença | Todo lugar onde um rei oprime. Mais forte nos reinos da Grande Linha e nas ilhas que o Governo abandonou. |
| Agenda | Derrubar reis que servem o Governo, um por vez, e revelar a história apagada. |
| Métodos | Levante popular, resgate, sabotagem, contrabando de armas, informação |
| Agrada | Libertar uma ilha, salvar perseguido do Governo, recusar convite de Corsário |
| Ofende | Entregar revolucionário, servir Nobre, aceitar o pacto dos Corsários |
| Racha | Os que aceitam sangue civil pela causa e os que não aceitam |

**Com o jogador.** Os revolucionários não recrutam piratas, mas observam. Depois
do arco 5, um capitão que o Governo culpou por uma catástrofe vira **assunto**
para eles: podem oferecer abrigo, informação sobre o conspirador ou um caminho
para provar a verdade. Sempre cobrando um favor. Rui Breda (Divisão de
Alquimistas) e Gaspar Godinho (Mar do Oeste) são contatos possíveis dentro do sistema,
cada um pelo motivo dele.

---

## 8. Os Quatro Imperadores e o Novo Mundo

O Novo Mundo não tem um dono só. Quatro Imperadores dividem territórios, e a
Marinha só entra onde eles deixam.

| Imperador | Rank | Território | Como trata quem passa |
|---|---|---|---|
| Rafael Monteiro e Piratas do Ruivo | SSS | Setor norte | Evita guerra. Passa quem não faz bagunça no território. |
| Anselmo Alvarenga | SSS | Setor central | Ilhas sob a bandeira dele são protegidas. Mexer com uma é mexer com a família. |
| Hortênsia Viana | SSS | Arquipélago doce | Cobra tributo em doce. Quem não paga perde a ilha. |
| Daiki Takemura e Piratas das Feras | SSS | Setor do ferro | Quer guerra. Recruta os fortes, esmaga os outros. |

- **Regra:** o jogador sente os Imperadores pela **bandeira**. Ilha sob uma
  bandeira tem as regras daquele Imperador; tocar nela vira problema com a frota
  inteira.
- Os marcos do Chapéu de Palha mudam este quadro: a guerra do marco 18 tira Anselmo
  Alvarenga do mapa e abre uma disputa pelo território dele; o marco 23 põe o bando
  na lista negra de Hortênsia Viana; o marco 24 tira Daiki Takemura e põe Mateus Fagundes no lugar.
- Os comandantes dos Imperadores (como Marco, médico e comandante de Barba
  Branca) são os rostos que aparecem; o Imperador quase nunca.
- `state.yonkou` já tem os quatro assentos. A proposta é ligá-los à agenda
  (seção 14) e aos marcos.

---

## 9. As ordens das 12 tradições

Cada tradição tem pelo menos uma ordem, clã ou grupo que age no mundo. As ordens
moram na terra natal da tradição e têm presença onde `mapa-e-ilhas.md` (seção 2)
diz. As facções `fac-shino`, `fac-juju`, `fac-bc` e `fac-x` de hoje viram as
primeiras linhas desta tabela.

| # | Tradição | Ordem principal | Grupo em conflito | Terra natal | Faixa local | Topo |
|---|---|---|---|---|---|---|
| 1 | Corsários (One Piece) | Ver Marinha, Governo, Imperadores, Revolucionários | Homens-Peixe radicais | Todos os mares | por região | SSS |
| 2 | Clãs de Selos (Naruto) | Ordem dos Selos Ocultos (`fac-shino`) | Irmandade do Saco de Cinzas | Mar do Norte | C a B | SSS |
| 3 | Conventos de Barreiras (Jujutsu) | Convento das Maldições (`fac-juju`) | Maldições livres | Mar do Oeste | C a B | SSS |
| 4 | Reinos de Grimórios (Black Clover) | Ordens do Grimório (`fac-bc`) | Nobreza maga que despreza plebeus | Grande Linha | B a A | SS |
| 5 | Dojôs da Lâmina Espiritual (Bleach) | Os Treze Dojôs | Lâmina Muda (ANT-04) | Mar do Norte | C a B | SS |
| 6 | Guildas de Caçadores (HxH) | Guildas de Caçadores (`fac-hun`, seção 5) | Roda dos Doze Pés Sujos | Mar do Oeste | C a B | SSS |
| 7 | Serras da Respiração (Demon Slayer) | Corpo de Caçadores de Demônios | Luas Demoníacas | Mar do Sul | C a B | SSS |
| 8 | Ilhas-Templo de Ki (Dragon Ball) | Liga dos Templos e do Torneio | Nobres que compram o torneio | Mar do Leste | D a C | SSS |
| 9 | Fortalezas do Ferro Negro (Berserk) | Companhias mercenárias; Bando do Falcão | Apóstolos | Mar do Norte | C a B | SSS |
| 10 | Oficinas da Troca (FMA) | Divisão do Estado (seção 3.3) | Alquimistas livres; homúnculos | Mar do Sul | C a B | SSS |
| 11 | Atóis dos Despertos (X-Men) | Refúgio dos Despertos (`fac-x`) | Irmandade dos Despertos | Grande Linha | B a A | SSS |
| 12 | Portos de Detetives (DC) | Vigílias do Farol Urbano (`ORG-010`) | Cartéis do Mar do Oeste | Mar do Oeste | D a B | SS |

### 9.1 Corsários: Homens-Peixe e Povos do Céu

- **Reino dos Homens-Peixe (`fac-peixe`).** Reino sob a Linha Vermelha, dentro de uma
  bolha de ar. Guarda a passagem entre as duas metades da Grande Linha. O rei quer
  paz com a superfície; radicais querem vingança por séculos de preconceito e
  escravidão (marco 20). Damião Sarmento (A) é o rosto respeitado dos dois lados. Ramiro Salema
  (B) é o que acontece quando um radical chega ao Mar do Leste.
  - Agrada: tratar homem-peixe como gente, libertar escravo. Ofende: preconceito,
    leilão de gente.
- **Povos do Céu (`fac-ceu`).** Ilhas de nuvem, conchas que guardam vento, luz e
  impacto, e o templo de ki mais alto do mundo (Nuvem-de-Âmbar, LOC-009). Um
  tirano que se diz deus (Teobaldo Cordeiro, S) manda numa delas até o marco 12. Os povos
  nativos e os que chegaram depois brigam pela mesma terra há gerações.

### 9.2 Clãs de Selos: Ordem dos Selos Ocultos e Irmandade do Saco de Cinzas

- **Ordem dos Selos Ocultos.** Conselho dos clãs de selo do Mar do Norte e da
  Névoa-Tinta (LOC-003). Guardam pergaminhos selados e vendem escolta. Rostos:
  NPC-003 Kaori Takeda (A), Iruka (D), Taro Kinoshita (E); na Grande Linha, Seiji Okada,
  Guy e Renzo Shimada. Agenda: **trazer de volta os desertores** com segredos do clã
  e não deixar nenhum selo ir ao mercado negro.
- **Irmandade do Saco de Cinzas.** Organização secreta de renegados do Novo Mundo (Tetsuo Kagawa, Daigo Mizuno;
  rumores de outros). Caça pessoas que carregam feras seladas e pergaminhos
  proibidos. Para o jogador, é rumor e evento de passagem ("A névoa que fala").
- **Racha:** Genji Sakuma e Hanae Tanabe (Mar do Norte) são o que sobra de um clã que traiu a
  ordem e vive de contrato. Kyosuke Sawada (SS) compra desertores com promessa de
  poder.

### 9.3 Conventos de Barreiras: o Convento e as maldições

- **Convento das Maldições.** Escolas de feiticeiros nas cidades densas do West
  Blue, que isolam e exorcizam maldições nascidas de tragédias. Rostos: Rina Ozawa
  e Gorobei (C, Mar do Oeste); Haruki Endo, Kaito Taniguchi, Nanami, Maki e Todo na Grande Linha; Gojo
  (SSS) ensina no Novo Mundo. `ORG-007` Monges da Maré Cinza (NPC-009 Haruki
  Nishi, LOC-006) são o braço monástico deles na Grande Linha.
- **Maldições livres.** Não são uma ordem: são maldições com vontade (Torquês, S)
  que se juntam quando têm um objetivo. ANT-05 Irmão Caelo é o feiticeiro
  renegado que quer romper barreiras e soltá-las.
- **Agenda do Convento:** recolher as relíquias do rei das maldições (selado no
  Inferno) antes que alguém junte todas. Cada relíquia no mercado negro é um
  passo da agenda dos dois lados.

### 9.4 Reinos de Grimórios: Ordens do Grimório

- **Ordens do Grimório.** Esquadrões de cavaleiros magos de um reino de ilha
  continental na Grande Linha, sob o rei-mago Ernesto Ponteiro (SS). Cada
  esquadrão tem cor e temperamento. Os **Esquadra do Casco Torto** (Gerson Betume, SS, e os
  bagunceiros: Cadu Rebite, Clarice Enseada, Nino Estalo, Vanessa, Otávio Fresta, Zeca Tição, Lela Torresmo) são o mais
  leal e o mais malvisto. Os **Lanças da Brasa Curta** de Dora Basalto (S) treinam na selva
  vulcânica.
- `ORG-002` Guilda da Pena Cinza (NPC-007 Beatriz Alencar, LOC-005) guarda os
  livros do reino e quer o conhecimento aberto.
- **Racha:** a nobreza maga despreza quem nasceu sem magia. Cadu Rebite, com Anti-Magia
  e sem mana, é a prova viva de que isso está errado. Plebeus perto de rebelião.
- **Agenda:** buscar relíquias escritas fora do alcance do Governo antes dele.

### 9.5 Dojôs da Lâmina Espiritual: os Treze Dojôs

- **Os Treze Dojôs.** Mosteiros de espada que guiam as almas dos afogados e
  caçam almas famintas. Treze capitães, cada um com seu dojô. Rostos: Masaki Fujii e
  Raizo Hori (SS, Novo Mundo), Renya Komatsu (S), Sayuri, Renji (A), Kengo Shirai (B).
  Reika Mochizuki (S) é ex-capitã que saiu por lealdade a um amigo.
- **Linhagem dos arqueiros espirituais.** Makoto Sano (B) é o último de uma linhagem que
  os dojôs perseguiram. Ressentimento antigo.
- **Lâmina Muda.** Seita de espadachins na névoa do Mar do Norte liderada por
  ANT-04 Kuroda Takeshi (S), que quer abrir uma gruta selada e vender força.
- **Segredo:** Aizen (SSS), o traidor que os dojôs selaram no Inferno, ainda move
  peças. Urahara (SS) se exilou no Mar do Leste para esconder o que ajudou a criar.

### 9.6 Guildas de Caçadores

Ver seção 5. A tradição também dá a **Bastilha de Escória** (LOC-010), arena e
porto neutro do Novo Mundo, administrado pela **Companhia do Albatroz Negro**
(`ORG-008`, seção 10).

### 9.7 Serras da Respiração: Corpo de Caçadores de Demônios

- **Corpo de Caçadores de Demônios.** Espadachins que caçam demônios à noite
  nas serras vulcânicas do Mar do Sul. Os mais fortes são os **Pilares**: Renato Remanso,
  Gonçalo Lareira, Yorimasa e Saulo Garoa (S, Grande Linha), Shinobu (A), Benedito Sino (SS, Novo
  Mundo). Aníbal Lajeado (B) é mestre aposentado. Téo Serrano, Filipe Corisco e Rosa Serrano começam no
  Mar do Sul.
- A `ORG-005` Guilda da Forja Livre (NPC-005 Heitor Viana, LOC-004) forja as
  lâminas solares. Aliança antiga.
- **Luas Demoníacas.** Os doze demônios mais fortes, sob o primeiro demônio
  (Virgílio Lacre, SSS, Novo Mundo, escondido entre humanos). Nestor Tarimba (SS) é uma das luas
  superiores. Agenda: achar o que torna um demônio imune ao sol.
- **Regra:** demônios são entidades amaldiçoadas (`POWER_BODY_RULES.maldito`). Aço
  comum não mata; lâmina solar e espírito, sim.

### 9.8 Ilhas-Templo de Ki: Liga dos Templos e do Torneio

- Não é exército. É uma rede de templos e mestres que organiza o **Torneio**,
  aberto a qualquer um, e treina quem sobe as escadas do templo.
- Rostos: Sabino Calixto (S, aposentado no Mar do Leste), Tito Gandra e Aldo Seixas (A),
  Zaren (SS, Ilhas do Céu), Léo Castilho e Vasco Caires (SSS, Novo Mundo, que aparecem quando
  ouvem falar de "alguém forte"). Gervásio Balbino é o campeão civil que ganhou fama sem
  poder e vive dela.
- **Agenda:** manter o torneio limpo. **Racha:** nobres e bandos que compram
  lutas; o conflito típico das ilhas de ki.
- Lídia Mesquita (civil, Mar do Leste) e a família dela financiam inventores e vendem
  cápsulas de carga. Ponte com o Inventor do bando.

### 9.9 Fortalezas do Ferro Negro: mercenários e Apóstolos

- **Companhias mercenárias.** Ilhas de guerra eterna no Mar do Norte. Lutam por
  quem paga. A mais famosa é o **Bando do Falcão** (Vítor Alcântara, S; Helena Padilha, B;
  Nuno Mendanha, Bóris Caldeira, Simão Gouveia), que sonha com um reino. Roque Valente (S) saiu do Falcão.
- **Apóstolos.** Demônios que um dia foram gente e fizeram um pacto. Nativos do
  Inferno; sobem pelo Portal (Tauro, SS). O Cristóvão da Cinza (SSS) aparece
  quando eles se movem.
- `ORG-004` Ordem dos Guardiões da Cinza (NPC-012 Íris Monteiro, LOC-007) vigia o
  Portal do Inferno com aço consagrado. Segredo: fechar o portal à força abriria
  outro.
- **Segredo (códex):** o sonho de reino de Vítor Alcântara tem um preço que o Bando do
  Falcão não sabe. O narrador planta sinais, nunca entrega.

### 9.10 Oficinas da Troca: Estado contra livres

- A **Divisão do Estado** está na seção 3.3.
- **Alquimistas livres.** Sueli Pacheco (S) ensina no Mar do Sul e recusa o
  registro. Os irmãos Elric (A) começam lá. Elias Dorneles (SSS) anda pelo Novo
  Mundo atrás dos restos de uma alquimia proibida. No Mar do Oeste, o Oásis de Marfim
  (LOC-011), onde alquimistas mantêm a água da cisterna.
- **Homúnculos.** Seres feitos de alquimia proibida, com nomes de pecados. Rocco Cordeiro
  (S) fugiu e cuida dos seus. Os outros servem a um criador escondido. São
  entidades amaldiçoadas para as regras de poder.
- **Samir Haddad (S).** Sobrevivente de um massacre feito pelo Estado. Caça alquimistas
  com patente. Para o Governo, terrorista; para o povo dele, vingador.

### 9.11 Atóis dos Despertos: Refúgio contra Irmandade

- **Refúgio dos Despertos (`fac-x`).** Fundado por Afonso Medeiros (SS) para
  ensinar jovens despertos a viver com o dom. Rostos: Arnaldo Bastos, Rosana, Benito Salgado,
  Olegário Bicalho, Iara Fontes, Catarina Prado, Bruno Geada, Jussara Lima (Mar do Leste). `ORG-006` Rede
  do Abrigo Verde (NPC-013 Davi Cardoso, LOC-008) é um refúgio irmão.
- **Irmandade dos Despertos.** Salomão Peixoto (SSS) acha que despertos devem estar acima
  dos outros. Celeste Queiroz (A) espiona, Gerson Valadares (A) caça.
- **Caçadores de despertos.** Contratados pelo Governo e por nobres (ANT-03). O
  Governo paga por desperto vivo; ninguém sabe para quê. É um segredo de códex.
- **Agenda do Refúgio:** tirar crianças despertas das ilhas antes dos caçadores.
  **Agenda da Irmandade:** tomar um atol e fazer dele um reino.
- Bento Arruda (S) não é de nenhum lado. Caça quem caça despertos.

### 9.12 Portos de Detetives: cartéis e vigílias

- **Cartéis do Mar do Oeste.** Gastão Borba (civil, chefe do crime) é dono de clube e de
  metade do contrabando do porto; trabalha com a Rede do Lacre de Chumbo. O
  Osório Barroso (B) não serve ninguém: só caos e veneno. Gina Varga (C) anda com ele.
- **Vigílias do Farol Urbano (`ORG-010`).** Células de vigilantes sem comando
  central. Ricardo Montenegro Wayne (SS) caça o crime à noite com um plano para tudo; ANT-06
  Sombra do Cais é o vigilante ambíguo do cais de LOC-002. Herança do **Pacto
  das Sete Lanternas**, código antigo de proteger quem não pode pagar escolta.
- Gaspar Godinho (C) é o único guarda honesto do porto e a ponte entre vigílias e
  lei.
- **Agenda dos cartéis:** comprar a polícia do porto e a Marinha local.
  **Agenda das vigílias:** derrubar um cartel por vez sem virar o que combatem.
- Mílton Saraiva (A) não tem facção. Desfaz pactos e deixa alguém pagar a conta.

---

## 10. Guildas e ordens de porto

As organizações prontas do banco (`ORG-001` a `ORG-010`) são facções locais. Têm
ilha, líder e segredo, e agem na escala de uma ilha ou de um mar.

| Org | Nome | Ilha | Líder | Tipo | Agenda | Segredo |
|---|---|---|---|---|---|---|
| ORG-001 | Conselho da Balança de Prata | Porto de Cobre (LOC-002), agências em LOC-011 | NPC-002 Verena Lacerda | Banco e seguros | Manter o berry forte, arbitrar seguros marítimos e evitar que o Governo anexe o porto. | Livro-caixa que prova o desvio naval de Vilela (`MYS-005`). |
| ORG-002 | Guilda da Pena Cinza | Três Bibliotecas (LOC-005) | NPC-007 Beatriz Alencar | Arquivo | Copiar e salvar a história antes que queimem. | Quarta biblioteca submersa (`MYS-002`). |
| ORG-003 | Rede do Lacre de Chumbo | Sem sede | Três corretores | Crime | Seção 6.1. | Informante na Marinha. |
| ORG-004 | Ordem dos Guardiões da Cinza | Fenda Rubra (LOC-007) | NPC-012 Íris Monteiro | Ordem militar | Vigiar o Portal do Inferno. | Fechar o portal abriria outro. |
| ORG-005 | Guilda da Forja Livre | Forja Salgada (LOC-004) | NPC-005 Heitor Viana | Guilda operária | Independência da ilha; comida para os operários. | Amostras da liga anômala ITEM-007. |
| ORG-006 | Rede do Abrigo Verde | Raiz-Dura (LOC-008) | NPC-013 Davi Cardoso | Refúgio | Esconder despertos perseguidos. | Diário do incêndio (`MYS-004`). |
| ORG-007 | Monges da Maré Cinza | Cinza-Branca (LOC-006) | NPC-009 Haruki Nishi | Mosteiro | Conter energia amaldiçoada na Grande Linha. | Alicerce submerso sob a lagoa (`MYS-001`). |
| ORG-008 | Companhia do Albatroz Negro | Bastilha de Escória (LOC-010) | ANT-02 Vítor Andrade | Companhia mercenária | Manter o porto neutro e lucrativo no Novo Mundo, sem dobrar joelho a Imperador. | Registros do custo do convite de Corsário (`MYS-006`). |
| ORG-009 | Ordem da Cruz de Sal | Clínicas em LOC-004 e nos Blues | NPC-011 Sílvia Rocha | Médicos neutros | Tratar qualquer ferido, de qualquer bandeira. | Prontuários que protegem despertos e desertores. |
| ORG-010 | Vigílias do Farol Urbano | Portos densos | Descentralizada | Vigilantes | Seção 9.12. | Informação vem de ex-soldados. |

**Guildas menores** (`getRegionalMinorFactions`): Guilda dos Pescadores,
Círculo de Cartógrafos e Ordem dos Curandeiros. Existem em toda região, com
rosto procedural. Não têm agenda de mapa; mexem em preço e serviço (peixe,
mapa, remédio) e dão trabalho pequeno ao jogador.

---

## 11. Tripulações rivais

### 11.1 Os 10 bandos jovens

Os bandos de `buildDefaultSupernovaCrews` são a geração do jogador: começam
pequenos nos Blues, na mesma época, e sobem juntos. Classe, tradição e afinidade
vêm da tabela 7.2 de `doze-universos-e-tripulacao.md`. Esta seção dá a cada um
**agenda, temperamento, ponto fraco** e o que faz a relação com o jogador mudar.

| Bando | Mar inicial | Capitão (rank inicial) | Temperamento | Agenda | Ponto fraco | Vira aliado se | Vira inimigo se |
|---|---|---|---|---|---|---|---|
| Corsários da Lâmina Cinza (`sn-01`) | Mar do Leste | Riven Kael, `Capitão/Duelista`, Pressão Espiritual (C) | Duelistas de honra. Não atacam quem não sacou a arma. | Juntar contratos de escolta para pagar a travessia da Grande Linha. Riven quer um dia enfrentar o maior espadachim do mundo. | Aceita qualquer desafio de duelo, mesmo em desvantagem. | O jogador honra um duelo ou um contrato junto com eles. | O jogador ataca pelas costas ou quebra um duelo. |
| Bando do Selo Carmesim (`sn-02`) | Mar do Oeste | Renzo Kuro, `Capitão/Selador`, Alento (C) | Frios e pontuais. Palavra dada é selo. | Recuperar um pergaminho que um desertor roubou do clã deles. Vivem de escolta e contrato enquanto isso. | Cumprem o pacto mesmo quando perdem com ele. | Um pacto com o jogador é cumprido dos dois lados. | O jogador quebra um pacto ou vende um pergaminho no mercado negro. |
| Matilha de Bronze (`sn-03`) | Mar do Norte | Bram Orlov, `Capitão/Lutador`, Energia Vital (C) | Ex-operários de estaleiro. Ódio a nobre, carinho por pescador. | Atacar comboios de nobres e nunca barco de pesca. | A fragata roubada tem um defeito de projeto que só a Marinha conhece. | O jogador enfrenta um nobre junto ou ajuda a consertar a fragata. | O jogador serve um nobre ou entrega um deles à Marinha. |
| Filhos do Eclipse (`sn-04`) | Mar do Sul | Nyxia Sol, `Capitão/Exorcista`, Energia Amaldiçoada + Paramecia (C) | Quietos, noturnos, supersticiosos. | Achar relíquias submersas da história apagada. Isso atrai o Convento e a Polícia Secreta do Governo. | Uma relíquia amaldiçoada que carregam cobra um preço a cada lua. | O jogador divide um achado ou ajuda com a maldição. | O jogador rouba uma relíquia deles. |
| Galeão dos Sete Nós (`sn-05`) | Mar do Leste | Ciro Valen, `Capitão/Estrategista`, Haki (C) | Disciplina de navio de guerra. Pouca graça, muita ordem. | Resgatar presos por dinheiro e, um dia, expor o oficial que o fez desertar. | A Marinha quer Ciro de volta para a corte marcial. | O jogador ajuda num resgate ou esconde Ciro de uma patrulha. | O jogador entrega Ciro ou a rota do Galeão à Marinha. |
| Bruma de Esmeralda (`sn-06`) | Mar do Oeste | Lira Maren, `Capitão/Espadachim`, Aura (C) | Espiões. Vendem informação a quem pagar. | Pagar uma dívida com a Rede do Lacre de Chumbo, feita num porto neutro. | A dívida. Por ela, vendem até amigo. | O jogador ajuda a quitar ou limpar a dívida. | O jogador os entrega à Rede. Antes disso, eles mesmos podem vender a rota do jogador. |
| Fornalha do Sul (`sn-07`) | Mar do Sul | Krag Ferreiro, `Capitão/Brutamontes`, Vontade de Ferro (C) | Brutos e generosos. Respeitam quem trabalha com as mãos. | Roubar minério raro para forjar armas que valham mais que fruta. Rixa com a Divisão do Estado. | Navio pesado e lento; dependem de minério. | O jogador troca armas ou serviço de forja com eles. | O jogador humilha a forja deles ou rouba o minério. |
| Coroa Quebrada (`sn-08`) | Mar do Norte | Alec Draven, `Capitão/Combatente`, Respiração + fruta (C) | Nobres rebeldes. Discurso alto, coragem de verdade. | Derrubar oligarquias portuárias do Mar do Norte. Os revolucionários estão de olho. | A família de Alec quer ele de volta e paga caçador para isso. | O jogador derruba um governador corrupto junto. | O jogador protege um nobre contra eles. |
| Sereias da Fenda (`sn-09`) | Entrada da Grande Linha | Naiara Costa, `Capitão/Navegador`, Fator Mutante (B) | Mergulhadoras. Calmas, práticas, salvam náufrago de qualquer bandeira. | Mapear correntes ocultas e proteger despertos do mar. | São alvo dos caçadores de despertos (ANT-03). | O jogador as protege de um caçador. | O jogador vende o mapa de correntes delas. |
| Rouxinóis de Pólvora (`sn-10`) | Mar do Leste | Juno Faísca, `Capitão/Lutador`, Arsenal do Vigilante (C) | Barulhentos e audaciosos. Brigam com bando maior por esporte. | Ter o maior cartaz do mar. | O orgulho: caem em armadilha se alguém disser que têm medo. | O jogador briga junto contra alguém maior. | O jogador rouba a fama deles numa manchete. |

**Regras dos bandos jovens:**

1. **Nascem pequenos.** No dia 1, cada bando tem de 2 a 5 tripulantes, capitão
   de rank C (B para as Sereias, que já estão na entrada da Grande Linha) e
   recompensa de **0 a 10 milhões**. Hoje os dados começam com 94 a 151 milhões,
   o que põe Supernovas no Mar do Leste no dia 1 e contradiz a faixa da região e a
   regra de que a Pior Geração não é no arco 1. A seção 15.2 propõe o ajuste.
2. **Crescem no mesmo ritmo do mundo.** O relógio de cada bando sobe recompensa,
   membros e rank pela agenda (seção 14), dentro da faixa da região onde está.
   Um bando só sobe de faixa quando muda de região.
3. **Andam pelo mapa.** Entram na Grande Linha entre o arco 2 e o arco 3, pela
   Montanha Reversa, como o jogador. A ordem varia pela semente.
4. **Sem classe repetida.** Quando um bando recruta, o novo membro segue a regra
   do bando do jogador: cada Classe/Subclasse uma vez só e no máximo 2 membros
   com a mesma classe. Os dados de hoje já cumprem isso.
5. **Podem morrer, se desfazer ou virar Supernova.** Nada protege um bando
   rival. Os que chegam ao Paraíso com recompensa acima de 100 milhões entram na
   lista da Pior Geração pelos próprios feitos, ao lado do bando do jogador e dos
   bandos das obras.

### 11.2 O marco da tripulação rival (arco 1)

O capitão **sempre** encontra uma tripulação rival no começo (marco fixo do A1).

**Quem é a rival.** O diretor escolhe, com a semente da partida, um dos bandos
jovens que começam no mesmo Blue do jogador:

| Blue inicial | Candidatos |
|---|---|
| Mar do Leste | `sn-01` Lâmina Cinza, `sn-05` Sete Nós, `sn-10` Rouxinóis |
| Mar do Oeste | `sn-02` Selo Carmesim, `sn-06` Bruma de Esmeralda |
| Mar do Norte | `sn-03` Matilha de Bronze, `sn-08` Coroa Quebrada |
| Mar do Sul | `sn-04` Filhos do Eclipse, `sn-07` Fornalha do Sul |

Critério de desempate, nesta ordem: o capitão rival tem **afinidade diferente**
da do jogador e **classe diferente** da do jogador (contraste em cena). Se ainda
sobrar mais de um, a semente decide. Os outros bandos do mesmo Blue aparecem
depois, como boato e manchete.

**Como se encontram.** O rival quer **a mesma coisa** que o jogador no arco 1
(um mapa, um navio, um tripulante, uma recompensa). Ele chega antes, chega
junto ou chega depois. O narrador apresenta o rival pela agenda dele, não como
obstáculo posto no caminho.

**CHAR-001 Caio Valença** não é a rival do arco 1. É um capitão independente que
navega entre o Mar do Oeste e a entrada da Grande Linha e cruza o jogador a partir do
arco 2, com a mesma trilha de relação.

### 11.3 A trilha de relação com a rival

A relação tem um **estado** e uma **nota** de -5 a +5 (a mesma escala de relação
dos tripulantes no jogo anterior).

| Estado | Começa | O que a rival faz |
|---|---|---|
| **Rival** | Sim, nota 0 | Corre atrás dos mesmos alvos. Duela, provoca, compara cartazes. Ajuda só se ganhar algo. Não trai a palavra, mas também não dá. |
| **Aliada** | Nota +3 ou mais e um ato de confiança (salvar, cumprir pacto, dividir saque) | Divide informação, avisa de patrulha, pode lutar junto uma vez por arco. No arco 5, ajuda na fuga ou esconde o bando (`arcos-2-a-5`, seção 5.5). |
| **Inimiga declarada** | Nota -3 ou menos e um ato de traição ou humilhação | Caça o bando, vende a rota à Marinha e ao mercado negro, aparece no pior momento. No arco 5, vende a rota do bando. |

- **Voltar atrás custa.** Aliada traída cai direto para inimiga declarada.
  Inimiga declarada só volta a rival com um ato grande (salvar a vida do capitão
  rival, devolver o que foi tirado). Nunca pula de inimiga para aliada.
- **O estado fica salvo** e vale para sempre: a narração, as facções e o jornal
  leem a relação. Uma rival aliada derrotada pela Marinha vira manchete que o
  jogador sente.
- **Recusa pontual não regride.** Dizer "não" a um pedido da rival não baixa a
  nota. Só ato baixa nota.

### 11.4 Bandos das obras e bandos procedurais

- **Bandos das obras** seguem o catálogo de personagens: Félix Palheta, Baltazar Ferro e Ramiro Salema
  no Mar do Leste; Baroque Works, a rede secreta de Severino Maltez, na Grande Linha até o
  marco 10; Piratas do Coração (Law) e de Kid na Grande Linha; as frotas dos
  Imperadores no Novo Mundo. Eles têm agenda própria e reagem aos marcos.
- **Bandos procedurais** enchem o resto do mar. O gerador cria nome, bandeira,
  capitão, de 2 a 8 membros e recompensa, tudo dentro da faixa da região, com a
  regra de classes do item 11.1.4. A tradição do capitão sai do peso da região
  (`mapa-e-ilhas.md`, seção 2). Bando procedural conhecido persiste como NPC
  conhecido.

### 11.5 Ajustes nas outras tripulações (`state.otherCrews`)

| Tripulação | Problema | Proposta |
|---|---|---|
| `oc-1` Piratas do Ruivo | Duplica o assento 1 dos Imperadores | Ligar ao assento, sem segunda entrada. |
| `oc-2` Piratas do Coração | Nenhum | Manter (Law, S, Grande Linha). |
| `oc-3` Touro Negro do Mar | A Esquadra do Casco Torto são um esquadrão do reino de magos, não um bando pirata | Mover para as Ordens do Grimório (seção 9.4). |
| `oc-4` Lâminas do Selo Verde | Capitão "Renzo Kage" quase igual a Renzo Kuro (`sn-02`), mesma tradição | Fundir com `sn-02` ou dar outro capitão e outra tradição. |
| `oc-5` Corsários da Névoa Maldita | Rank A no Mar do Leste, acima da faixa (E a C) | Rank C no Mar do Leste, ou mudar para a Grande Linha com rank A. |
| `oc-6` Matilha de Ferro | Põe Bento Arruda como capitão pirata no Mar do Oeste; no catálogo ele é caçador solitário na Grande Linha. Nome parecido com Matilha de Bronze. | Capitão original, outro nome, Bento Arruda fora do bando. |

---

## 12. Relações entre facções

Valores de `FACTION_RELATIONS`. A relação muda por passo de agenda (PACTO e
RUPTURA, seção 14) e por marco.

| | Gov | Mar | CP | Cors | Hun | MN | Rev | Yonk | Peixe |
|---|---|---|---|---|---|---|---|---|---|
| **Governo** | — | aliança | aliança | trégua | trégua | guerra fria | guerra aberta | guerra fria | trégua |
| **Marinha** | aliança | — | aliança | guerra fria | trégua | guerra fria | guerra aberta | guerra fria | trégua |
| **Polícia Secreta do Governo** | aliança | aliança | — | guerra fria | rivalidade | guerra fria | guerra aberta | guerra fria | trégua |
| **Corsários do Governo** | trégua | guerra fria | guerra fria | — | rivalidade | trégua | rivalidade | rivalidade | rivalidade |
| **Caçadores** | trégua | trégua | rivalidade | rivalidade | — | trégua | rivalidade | guerra fria | trégua |
| **Mercado negro** | guerra fria | guerra fria | guerra fria | trégua | trégua | — | trégua | trégua | rivalidade |
| **Revolucionários** | guerra aberta | guerra aberta | guerra aberta | rivalidade | rivalidade | trégua | — | guerra fria | trégua |
| **Imperadores** | guerra fria | guerra fria | guerra fria | rivalidade | guerra fria | trégua | guerra fria | — | trégua |
| **Homens-Peixe** | trégua | trégua | trégua | rivalidade | trégua | rivalidade | trégua | trégua | — |

Pares fora da tabela:

| Par | Relação | Por quê |
|---|---|---|
| Corpo de Caçadores de Demônios × Luas Demoníacas | guerra aberta | Caça mútua, sem trégua possível. |
| Convento × maldições livres | guerra aberta | O Convento existe para isso. |
| Ordem dos Selos × Irmandade do Saco de Cinzas | guerra fria | A Ordem teme, mas não tem força para atacar. |
| Treze Dojôs × Lâmina Muda | guerra fria | Seita na névoa, fora do alcance. |
| Refúgio dos Despertos × Irmandade | rivalidade | Mesmo povo, caminhos opostos. |
| Refúgio dos Despertos × Governo | guerra fria | O Governo paga por desperto vivo. |
| Divisão do Estado × alquimistas livres | rivalidade | Registro à força. |
| Vigílias × cartéis do Mar do Oeste | guerra aberta | Guerra de rua. |
| Guildas de Caçadores × Roda dos Doze Pés Sujos | guerra fria | A Trupe rouba da guilda; a guilda põe preço nela. |
| Guarda da Cinza × Apóstolos | guerra aberta | A porta do Inferno. |
| Ordens do Grimório × Governo | trégua | Reino aliado, mas que guarda relíquias longe dele. |
| Forja Livre × Corpo de Caçadores | aliança | A forja faz as lâminas solares. |
| Balança de Prata × Rede do Lacre | guerra fria | O banco quer o porto limpo; a rede quer o porão. |

---

## 13. Reputação do jogador com as facções

### 13.1 Escala

Cada facção guarda uma nota de **-100 a +100** com o bando do jogador. Hoje
`setFactionReputation` só aceita 5 chaves; a proposta é aceitar qualquer `id` de
facção desta lista.

| Faixa | Nome | Efeito |
|---|---|---|
| -100 a -50 | Hostil | A facção caça o bando. Preço +25% nos lugares dela; alerta alto. |
| -49 a -15 | Desconfiada | Porta fechada, serviço caro, vigia na cola. |
| -14 a 14 | Neutra | Trata como qualquer um. |
| 15 a 49 | Respeitada | Serviço normal, informação de graça às vezes, pedido de trabalho. |
| 50 a 100 | Aliada | Desconto de 15%, aviso de perigo, abrigo uma vez. |

As faixas Hostil e Aliada são as de `getFactionPerk`. As do meio são novas.

### 13.2 O que mexe na nota

Exemplos para as facções grandes. Os números são botões de ajuste
(`FACTION_TUNING.rep`), não regra fechada.

| Ato do jogador | Marinha | Governo | Caçadores | Mercado negro | Revolucionários | Povo da ilha |
|---|---|---|---|---|---|---|
| Afundar navio da Marinha | -20 | -10 | 0 | +5 | +5 | depende |
| Entregar um procurado à Marinha | +10 | +5 | +5 | -5 | -5 | 0 |
| Libertar uma ilha de um tirano ligado ao Governo | -10 | -15 | 0 | 0 | +15 | +20 |
| Agredir um Nobre Mundial | -40 | -60 | 0 | 0 | +20 | depende |
| Cumprir contrato de caçador | 0 | 0 | +10 | 0 | 0 | 0 |
| Delatar uma célula do Lacre | +10 | +5 | 0 | -40 | 0 | 0 |
| Comprar no mercado negro com fiador | 0 | 0 | 0 | +3 | 0 | 0 |
| Salvar civis numa batalha | +5 | 0 | 0 | 0 | +5 | +15 |
| Aceitar o convite de Corsário | +20 | +30 | 0 | 0 | -50 | -10 |

**Regras:**

1. **Só conta o que alguém viu.** O ato muda a nota quando uma testemunha conta.
   O tempo até a facção saber segue o atraso das notícias (`estimateNewsDelayDays`).
   Ato sem testemunha não mexe em nada até alguém descobrir.
2. **O inimigo do meu amigo.** Ganhar nota com uma facção dá um quarto do valor,
   negativo, nas que estão em guerra aberta com ela.
3. **Rostos têm memória própria.** A nota é da facção. O oficial que o jogador
   poupou lembra disso como pessoa, e pode ajudar mesmo com a Marinha hostil.

---

## 14. Agenda no relógio (o motor de facções)

Esta seção é a parte do Pacote V, item 7. Tudo anda pelo relógio único
(`UVP_WORLD_SIM.advanceDays`, ouvinte de `WORLD_DAYS_ADVANCED`) e por transação.
A IA só narra o resultado.

### 14.1 Estrutura

```text
agenda: {
  meta:   "Fechar a entrada da Grande Linha aos bandos novos",
  passos: [ { tipo: "PATRULHA", alvo: "região", regiao: "Grande Linha" },
            { tipo: "BLOQUEIO", alvo: "rota",   regiao: "Grande Linha" },
            { tipo: "OPERACAO", alvo: "bando de maior recompensa na região" } ],
  passoAtual: 0
}
clock, maxClock, ritmo (dias por avanço), heat (0 a 5)
```

### 14.2 Fórmulas

**Avanço diário.** No dia `d`, a facção `f` avança o relógio se
`(d + desvio_f) mod ritmo_ef = 0`, com:

- `desvio_f` = número fixo tirado da semente da partida e do `id` da facção;
- `ritmo_ef = max(1, ritmo - (heat >= 4 ? 1 : 0))`.

Sem sorteio solto: a mesma semente dá a mesma história.

**Passo concluído.** Quando `clock = maxClock`, o passo atual acontece, o
relógio volta a 0 e `passoAtual` sobe. Quando os passos acabam, a facção pega a
próxima meta da lista dela (ou uma meta gerada do mesmo tipo).

**Pausa.** Se o líder da facção na região é preso ou morto, o relógio daquela
facção naquela região para até um sucessor assumir (de 3 a 7 dias, semente).

**Sabotagem.** Se o jogador atrapalha um passo em cena, o relógio volta 1 ou 2
casas, conforme o tamanho do estrago.

**Força local.** Quando duas facções disputam a mesma ilha no mesmo dia:

```text
força = 10 × valor(rank do mais forte ali) + piso(raiz(pessoas ali))
valor: E=1, D=2, C=3, B=4, A=5, S=6, SS=7, SSS=8
```

Ganha a força maior. Empate fica com quem já controla a ilha. O resultado vai
para `pro50LogOffscreenClash` e para o jornal.

### 14.3 Tipos de movimento

| Tipo | O que acontece | Efeito no mundo |
|---|---|---|
| PATRULHA | A facção aumenta a presença numa região | `heat` da região +1; mais encontros dessa facção |
| CARTAZ | Recompensa nova ou maior | Caçadores entram na região; jornal |
| BLOQUEIO | Fecha uma rota | Preço ×1,35 nas ilhas da rota; viagem mais longa |
| TOMADA | Toma o controle de uma ilha | `controllingFaction` muda (`resolveIslandControlShift`); imposto, postura e segurança mudam |
| PACTO | Aproxima duas facções | Relação sobe um degrau (ex.: rivalidade → trégua) |
| RUPTURA | Afasta duas facções | Relação desce um degrau |
| CACADA | Caça uma pessoa ou bando | Encontros de caça com o alvo; pode atingir a rival ou o jogador |
| LEILAO | Abre um leilão | Lote raro numa ilha por poucos dias |
| RECRUTAMENTO | Recruta, às vezes à força | NPCs de uma ilha somem ou mudam de lado; ilha fica com raiva |
| SABOTAGEM | Golpe contra rival | Navio, armazém ou base de outra facção é atingido |
| PROPAGANDA | Manchete a favor dela | Notícia com verdade "duvidosa" (`createPropagandaNews`) |
| LEVANTE | Povo se rebela (revolucionários) | Ilha em guerra; pode trocar de dono |

### 14.4 Notícia e boato

Todo passo concluído vira **manchete** (quando é público) ou **boato** (quando é
secreto). O atraso segue `estimateNewsDelayDays`. Cada salto de boato distorce o
texto (`pro50DistortRumor`). A prosa mostra o efeito no cais antes da notícia
chegar: o preço sobe hoje, o jornal explica daqui a quatro dias.

### 14.5 O jogador no meio

Se o jogador está na ilha quando um passo vai acontecer, o diretor oferece uma
cena com **Rumo, Risco e Preço** (formato do jogo anterior). Ajudar, atrapalhar
ou lucrar muda o resultado, a nota de reputação e o relógio. Ficar de fora
também é escolha: o passo acontece igual.

### 14.6 Marcos fixos mandam

Os marcos do Chapéu de Palha, os do arco 1 e os do arco 5 têm prioridade. Um
passo de agenda que bata com um marco (mesma ilha, mesmos dias) espera alguns
dias ou vai para a ilha vizinha, como já diz a regra do arco 5 com o marco 15.

### 14.7 Como os marcos do Chapéu de Palha mexem nas facções

| Marco | Facções que mudam |
|---|---|
| 1 | Base podre do Mar do Leste cai; capitão da base preso. |
| 5 | Ramiro Salema cai; a ilha da Nami sai do controle dele; primeira recompensa do Luffy. |
| 6 | Álvaro Trindade passa a caçar o bando do Luffy. |
| 10 | Severino Maltez preso; Baroque Works desfeita; assento 2 dos Corsários vago. |
| 13 | Ilha judicial cai; Governo declara guerra ao bando; unidade da Polícia Secreta do Governo derrotada. |
| 14 | Assento 6 dos Corsários vago. |
| 17 | Presos perigosos soltos: mercado negro e piratas ganham força; Marinha em alerta. |
| 18 | Anselmo Alvarenga morre; território dele em disputa; o QG da Marinha muda para o Novo Mundo; Marinha recruta em massa. |
| 20 | Radicais homens-peixe derrotados; o Reino dos Homens-Peixe se aproxima da superfície. |
| 22 | Doflamingo cai; assento 3 vago; o corretor do mercado negro do Novo Mundo some e o mercado se reorganiza. |
| 23 | Hortênsia Viana hostil ao bando de Mateus Fagundes. |
| 24 | Daiki Takemura cai; Mateus Fagundes vira Imperador. |

### 14.8 Arco 5: a reação das facções (C6)

Liga com `arcos-2-a-5-e-a-catastrofe.md`, seção 5.5:

- **Governo:** PROPAGANDA com a versão oficial; CARTAZ para os três Supernovas.
- **Polícia Secreta do Governo:** já agiu antes (provas forjadas); depois, CACADA discreta das
  testemunhas que contradizem a manchete.
- **Marinha:** resposta pula para Vice-Almirante ou acima; BLOQUEIO da região.
- **Caçadores:** CACADA do bando.
- **Mercado negro:** vende a rota do bando a quem pagar, a menos que o jogador
  tenha fiador e nota Respeitada ou mais.
- **Revolucionários:** passam a observar o bando (seção 7).
- **Rival:** pelo estado da trilha (seção 11.3).
- **Balança de Prata (`ORG-001`):** o livro-caixa de Verena é prova contra
  Vilela, se ele for o conspirador.

### 14.9 Botões de ajuste (`FACTION_TUNING`)

| Botão | Valor inicial | O que controla |
|---|---|---|
| `ritmo.governo` | 6 dias | Governo é lento e pesado |
| `ritmo.marinha` | 3 dias | Marinha age rápido nos Blues |
| `ritmo.crime` | 2 dias | Mercado negro e cartéis mudam todo dia |
| `ritmo.ordem` | 5 dias | Ordens das tradições |
| `ritmo.bando` | 2 dias | Bandos jovens |
| `maxClock` | 4 a 6 | Casas por passo |
| `heat.decai` | 1 a cada 7 dias | Calor que esfria sem ação |
| `movimentosPorRegiaoSemana` | 3 | Teto para o mundo não virar só notícia |
| `rep.respingo` | 25% | Efeito "inimigo do meu amigo" |
| `pausaLider` | 3 a 7 dias | Tempo até o sucessor |
| `rep.*` | Tabela 13.2 | Quanto cada ato vale |

---

## 15. Proposta para a auditoria

### 15.1 Dados de facções

1. `state.factions` passa a usar a ficha da seção 1.1. As 6 facções de hoje viram
   `fac-mar`, `fac-hun`, `fac-shino`, `fac-juju`, `fac-bc` e `fac-x` com a ficha
   cheia. Entram as outras da seção 2 e as ordens da seção 9.
2. `culture` das facções usa as 12 tradições de `POP_ARCHETYPES_12`, não os nomes
   antigos ("One Piece (Clássica)", "Shinobi (Naruto)").
3. `ORG-001` a `ORG-010` ganham `agenda` e `relacoes` e passam a andar no relógio
   como facções locais.
4. `setFactionReputation` aceita qualquer `id` de facção.
5. `state.shichibukai` segue a tabela da seção 3.4. `state.yonkou` liga aos
   marcos (seção 14.7).

### 15.2 Bandos

1. `buildDefaultSupernovaCrews`: recompensa inicial de 0 a 10 milhões; rank do
   capitão C (B para `sn-09`); campos novos `temperamento`, `agenda`,
   `pontoFraco`, `viraAliado`, `viraInimigo` (seção 11.1).
2. Estado da rival do arco 1 salvo como `state.rivalCrew = { id, estado, nota }`
   (seção 11.3), lido pela narração, facções e jornal.
3. `state.otherCrews` com os ajustes da seção 11.5.
4. Recrutamento dos bandos rivais (`pulseLivingWorld`) passa pela mesma regra de
   classes do bando do jogador.

### 15.3 Personagens que faltam no catálogo

Estes nomes já estão nos dados (`state.shichibukai`, `state.yonkou`,
`state.admirals`) ou nos marcos, mas não em `personagens-das-obras.md`. A
proposta é a thread de lore incluir com a mesma ficha (classe, afinidade, rank,
região-base, papel):

| Personagem | Por que falta | Região proposta |
|---|---|---|
| Maurício Leal | Corsário e corretor do Novo Mundo; marco 22 | Novo Mundo |
| Isadora Macedo | Corsária; marco 16 | Cinturão da Calmaria |
| Senhor do navio fantasma (Gecko Moria) | Corsário; marco 14 | Grande Linha |
| Akainu, Aokiji, Kizaru | Almirantes em `state.admirals` | QG da Marinha |
| Sengoku | Almirante de Frota | QG da Marinha |
| Anselmo Alvarenga, Hortênsia Viana, Daiki Takemura | Imperadores em `state.yonkou` | Novo Mundo |
| Tiago Neves | Irmão do Luffy; marcos 17 e 18 | Grande Linha |
| Monkey D. Dragon | Líder revolucionário (só rumor) | Escondido |
| Agentes da ilha judicial (Rob Lucci e outros) | Polícia Secreta do Governo; marco 13 | Grande Linha |

Também: o catálogo põe Aníbal Fagundes em "Novo Mundo (QG da Marinha)", mas o QG fica na
Grande Linha até o marco 18 (seção 4.2). Proposta: Aníbal Fagundes na Grande Linha (QG) e
mudança para o Novo Mundo pelo marco.

### 15.4 Critérios de aceite (para um futuro `scripts/test-factions.mjs`)

1. Toda facção tem `id`, `tipo`, `sede`, `presenca`, `faixaLocal`, `agenda` e
   `relacoes`.
2. Com a mesma semente, 100 dias de mundo dão a mesma lista de passos e
   manchetes.
3. Nenhuma facção põe em cena alguém acima da faixa da região, a não ser em
   evento raro marcado.
4. Todo passo concluído gera uma manchete ou um boato com atraso de notícia.
5. A rival do arco 1 é sempre um bando do Blue inicial do jogador, e o estado
   dela sobrevive a salvar e carregar.
6. Um bando rival nunca fica com Classe/Subclasse repetida nem com 3 membros da
   mesma classe.
7. Passo de agenda que bate com marco fixo é adiado ou movido, nunca executado
   por cima.
8. Ato sem testemunha não muda a reputação até ser descoberto.

---

## 16. Fontes

Textos próprios, sem trechos copiados das obras. Para conferir detalhes das
organizações das obras, as mesmas wikis listadas em
[`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md#9-fontes-consultadas),
mais:

- One Piece Wiki: [Governo Mundial](https://onepiece.fandom.com/wiki/World_Government), [Marinha](https://onepiece.fandom.com/wiki/Marines), [Polícia Secreta do Governo](https://onepiece.fandom.com/wiki/Cipher_Pol), [Sete Corsários](https://onepiece.fandom.com/wiki/Seven_Warlords_of_the_Sea), [Quatro Imperadores](https://onepiece.fandom.com/wiki/Four_Emperors), [Exército Revolucionário](https://onepiece.fandom.com/wiki/Revolutionary_Army)
