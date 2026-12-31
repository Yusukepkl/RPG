# Mapa e ilhas do mundo único

Complemento de [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md) e
de [`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md). Define as regiões do
mapa (baseado no mapa de One Piece), o perigo de cada uma e onde cada um dos 12
universos tem suas ilhas. Também propõe o novo background das ilhas do jogo. A
auditoria aplica no código (`WORLD_LORE_GENERAL`, `CULTURES`, `BG_CULT_FLAVOR` e
`generateIslandsCatalog` em `01-state-and-world-catalogs.js`, e `DB.locations` em
`09-hubs-and-architecture.js`).

## 1. As regiões

O mapa é o de One Piece: a **Linha Vermelha** (um continente-muralha) e a **Grande Linha**
se cruzam e dividem o mundo em quatro mares. Os **Cinturão da Calmarias** (faixas sem vento,
cheias de Reis do Mar) cercam a Grande Linha dos dois lados.

| Região | Onde fica | Perigo | Ranks | O que mora ali |
|---|---|---|---|---|
| **Mar do Leste** | Um dos quatro mares | O mais calmo | E a C | Vilas de pesca, piratas pequenos, mestres aposentados. |
| **Mar do Oeste** | Um dos quatro mares | Calmo, traiçoeiro nos portos | E a B | Contratos, leilões, máfias, guildas e escolas de feitiçaria. |
| **Mar do Norte** | Um dos quatro mares | Calmo e frio | D a B | Névoa, clãs de selos, dojôs de espada, fortalezas de guerra. |
| **Mar do Sul** | Um dos quatro mares | Calmo, quente e vulcânico | D a B | Forjas, minas, oficinas de alquimia, serras de caçadores. |
| **Grande Linha (Paraíso)** | Primeira metade da Grande Linha | Perigosa | B a S | Clima que mata, Ponteiro de Rota obrigatório, reinos grandes, Marinha forte. |
| **Ilha dos Homens-Peixe** | No fundo do mar, sob a Linha Vermelha | Perigosa | B a A | Passagem submarina entre as duas metades da Grande Linha; reino de homens-peixe e sereias. |
| **Novo Mundo** | Segunda metade da Grande Linha | Extremamente perigoso | A a SSS | Imperadores, lendas, monstros; um erro custa o navio. |
| **Ilhas do Céu** | Sobre nuvens densas, acima da Grande Linha e do Novo Mundo | Perigosa | B a SS | Povos celestes, templos de ki, ilhas de nuvem; acesso por correntes ascendentes. |
| **Portal do Inferno** | Ilha GL-013, Fenda Rubra, na Grande Linha | Extremo | S a SS | A única porta conhecida para o Inferno, selada e vigiada. |
| **Inferno** | Abaixo da Fenda Rubra | Mortal | SS a SSS | Maldições antigas, demônios, apóstolos e almas condenadas. |

**O Inferno é um lugar deste mundo**, não outro universo. Fica nas profundezas sob a
Fenda Rubra e só se chega pela ilha-portal. Ninguém volta igual. As Ilhas
Secretas e Lendárias continuam existindo como tipos especiais de ilha dentro das
regiões acima, com a faixa de rank do mar e teto um ou dois ranks acima.

Essas faixas são as mesmas de `REGION_DIFFICULTY` (Pacote I da auditoria).

## 2. Onde cada universo tem suas ilhas

Cada tradição tem uma **terra natal** (onde ela é a cultura dominante das ilhas) e
**presença** em outras regiões (bairros, escolas, exilados). As regiões de cima
são sempre mais fortes que as de baixo.

| Tradição (universo) | Terra natal | Também presente em | Como são as ilhas |
|---|---|---|---|
| Corsários (One Piece) | Todos os mares; Ilha dos Homens-Peixe; Ilhas do Céu | Em todo lugar | Cais, tavernas, bases da Marinha, reinos e vilas de pesca. |
| Clãs de Selos (Naruto) | Mar do Norte | Grande Linha, Novo Mundo | Arquipélagos de névoa e florestas com vilas escondidas. |
| Conventos de Barreiras (Jujutsu) | Mar do Oeste | Grande Linha, Portal do Inferno, Inferno | Cidades portuárias densas com escolas de feitiçaria e santuários. |
| Reinos de Grimórios (Black Clover) | Grande Linha | Mar do Oeste, Novo Mundo | Reinos de ilha continental com torres, castelos e esquadrões. |
| Dojôs da Lâmina Espiritual (Bleach) | Mar do Norte | Grande Linha, Novo Mundo, Inferno | Mosteiros de espada e cemitérios de afogados. |
| Guildas de Caçadores (HxH) | Mar do Oeste | Grande Linha, Novo Mundo | Portos neutros, arenas, leilões e torres de luta. |
| Serras da Respiração (Demon Slayer) | Mar do Sul | Grande Linha, Portal do Inferno | Serras vulcânicas, vilas de forja, glicínias contra demônios. |
| Ilhas-Templo de Ki (Dragon Ball) | Mar do Leste (ilhotas de mestres) | Grande Linha, Ilhas do Céu, Novo Mundo | Templos, torneios e ilhotas de eremitas. |
| Fortalezas do Ferro Negro (Berserk) | Mar do Norte | Grande Linha, Portal do Inferno | Ilhas de guerra eterna, fortalezas e campos de batalha. |
| Oficinas da Troca (FMA) | Mar do Sul | Grande Linha, Novo Mundo | Ilhas mineiras, cidades de engenharia, quartéis com alquimistas. |
| Atóis dos Despertos (X-Men) | Grande Linha (atóis) | Todos os mares, escondidos | Atóis isolados e refúgios; nos Blues, comunidades escondidas. |
| Portos de Detetives (DC) | Mar do Oeste | Grande Linha, Novo Mundo | Cidades de neblina, becos, cartéis e mansões. |

### Peso das tradições por região (para o gerador)

Percentual de ilhas de cada tradição em cada região. Ilhas sem tradição marcada
contam como Corsários (cultura comum do mar).

| Tradição | East | West | North | South | Grande Linha | Homens-Peixe | Novo Mundo | Céu |
|---|---|---|---|---|---|---|---|---|
| Corsários (One Piece) | 70 | 40 | 35 | 40 | 30 | 100 | 25 | 60 |
| Clãs de Selos (Naruto) | 2 | 2 | 20 | 2 | 6 | — | 8 | — |
| Conventos (Jujutsu) | 2 | 12 | 2 | 2 | 6 | — | 7 | — |
| Grimórios (Black Clover) | 1 | 5 | 2 | 2 | 10 | — | 7 | — |
| Lâmina Espiritual (Bleach) | 2 | 2 | 12 | 2 | 6 | — | 7 | — |
| Caçadores (HxH) | 3 | 14 | 3 | 3 | 7 | — | 7 | — |
| Respiração (Demon Slayer) | 2 | 2 | 2 | 18 | 6 | — | 6 | — |
| Energia Vital (Dragon Ball) | 8 | 2 | 2 | 2 | 5 | — | 6 | 40 |
| Ferro Negro (Berserk) | 2 | 2 | 16 | 2 | 5 | — | 6 | — |
| Alquimia (FMA) | 2 | 2 | 2 | 22 | 6 | — | 7 | — |
| Despertos (X-Men) | 4 | 3 | 2 | 3 | 8 | — | 7 | — |
| Detetives (DC) | 2 | 14 | 2 | 2 | 5 | — | 7 | — |

## 3. Background das ilhas geradas (2.200)

Hoje o gerador usa 7 culturas antigas e marca toda ilha que não é de One Piece como
"só rumor". Proposta:

1. **`CULTURES` passa a ser as 12 tradições** de `POP_ARCHETYPES_12`, com os nomes
   da tabela acima.
2. **A tradição da ilha sai do peso da região** (seção 2), com o mesmo sorteio
   determinístico de hoje.
3. **Ilha de tradição é real**, não rumor. `rumorOnly` só vale para Ilhas Secretas
   e Lendárias.
4. **Background = geografia + história + traço da tradição + autoridade + economia +
   conflito.** Os quatro últimos ganham variantes por tradição (abaixo). Geografia e
   história continuam comuns.
5. **Regiões novas** no `SEA_QUOTAS`: Ilha dos Homens-Peixe (1 reino e poucas ilhas
   de recife ao redor) e Ilhas do Céu (como região própria, não só como tipo
   especial). GL-013 continua sendo o Portal do Inferno, e o Inferno vira uma zona
   visitável só por ele.

### Traço de cada tradição na ilha (`BG_CULT_FLAVOR`)

| Tradição | Traço da ilha | Autoridade típica | Economia típica | Conflito típico |
|---|---|---|---|---|
| Corsários | Cais cheio, taverna de boatos; respeito a quem paga ou vence. | Posto da Marinha ou conselho mercante | Peixe, sal, cordame, reparo | Taxa nova da Marinha; bando pequeno cobrando proteção. |
| Clãs de Selos | Vila escondida na névoa; forasteiro é vigiado desde o primeiro passo. | Conselho de anciões do clã | Pergaminhos, armas de arremesso, serviço de escolta | Desertor com segredos do clã solto no mar. |
| Conventos | Barreiras nos becos; toque de recolher quando a maldição cresce. | Escola de feiticeiros e sacerdotes | Talismãs, relíquias, exorcismo pago | Maldição nascida de uma tragédia recente no porto. |
| Grimórios | Torres e castelo; o grimório decide quem é alguém. | Nobreza maga e esquadrões | Livros, mana-pedras, serviço de cavaleiros | Plebeus sem magia desprezados; ameaça de rebelião. |
| Lâmina Espiritual | Mosteiro de espada perto de um cemitério de afogados. | Capitão do dojô | Lâminas, funerais, guarda de almas | Almas de afogados que não descansam. |
| Caçadores | Porto neutro com arena, leilão e mural de recompensas. | Guilda de caçadores | Recompensas, leilões, informação | Caçada valiosa atraindo gente perigosa. |
| Respiração | Serra vulcânica, forjas e glicínias na entrada da vila. | Mestre de caçadores e ferreiros | Lâminas solares, carvão, ervas | Demônio que ataca à noite e ninguém acha de dia. |
| Energia Vital | Templo no alto e torneio anual no porto. | Mestre do templo | Treino, peregrinos, apostas do torneio | Torneio comprado por um nobre ou bando. |
| Ferro Negro | Muralhas, campo de batalha e mercenários em todo canto. | Senhor da guerra ou companhia mercenária | Aço, mercenários, sucata de guerra | Cerco antigo que ninguém lembra por que começou. |
| Alquimia | Mina e oficina; círculos riscados no chão das casas. | Quartel com alquimistas do governo | Minério, próteses, reparos | Governo recrutando alquimistas à força. |
| Despertos | Atol isolado ou bairro escondido; olhar desconfiado para fardas. | Refúgio comunitário | Pesca, artesanato, contrabando de proteção | Caçadores de despertos chegando ao porto. |
| Detetives | Cidade de neblina, becos, mansões e cartéis. | Polícia de porto comprada | Contrabando, bancos, clubes | Guerra de cartéis e um vigilante que ninguém controla. |

### Regiões especiais

- **Ilha dos Homens-Peixe:** reino sob a Linha Vermelha, dentro de uma bolha de ar. Guarda
  a passagem entre Paraíso e Novo Mundo. Preconceito antigo entre humanos e
  homens-peixe é o conflito central.
- **Ilhas do Céu:** chega-se por uma corrente que sobe ao céu. Povos celestes,
  dials (conchas que guardam vento, luz e impacto) e o templo de ki mais alto do
  mundo. Pólvora é perigosa no ar rarefeito.
- **Portal do Inferno (GL-013):** cidadela de obsidiana com uma fenda selada por
  anéis de ferro negro. Guardada por sentinelas do Ferro Negro, feiticeiros de
  barreira e caçadores de demônios.
- **Inferno:** terra de cinza e fogo frio sob a fenda. Maldições, demônios e
  apóstolos são nativos; as regras de natureza de energia valem como em qualquer
  lugar. Só entra quem tem rank SS ou mais, e o custo de sair é sempre alto.

## 4. As 12 ilhas prontas (`DB.locations`)

Nome, geografia e segredo ficam iguais. Entram tradição, região e o ajuste do
traço cultural.

| Ilha | Região | Rank | Tradição | Ajuste de background |
|---|---|---|---|---|
| LOC-001 Ilha de Sal-Frio | Mar do Leste | E–D | Corsários | Fica igual: salinas e gente que paga dívida em sal. |
| LOC-002 Porto de Cobre | Mar do Oeste | D–C | Detetives (DC) | O contrato com selo de cera é a lei, e cartéis disputam o cais. |
| LOC-003 Arquipélago de Névoa-Tinta | Mar do Norte | C–B | Clãs de Selos (Naruto) | Vila de selos nos paredões; a câmara submersa guarda pergaminhos. |
| LOC-004 Cidadela da Forja Salgada | Mar do Sul | C–B | Respiração (Demon Slayer) | Forja solar e operários que treinam o fôlego. A médica usa remédios de alquimia. |
| LOC-005 Escarpa das Três Bibliotecas | Grande Linha | B–A | Grimórios (Black Clover) | A filosofia do Grimório Aberto vira a regra de um reino de magos. |
| LOC-006 Atol de Cinza-Branca | Grande Linha | B–A | Conventos (Jujutsu) | O silêncio ao anoitecer existe porque falar alto alimenta maldições. |
| LOC-007 Cidadela da Fenda Rubra | Portal do Inferno | S–SS | Ferro Negro (Berserk) | Sentinelas de aço consagrado. O rank sobe de C para S–SS por ser o portal. |
| LOC-008 Refúgio de Raiz-Dura | Grande Linha | B | Despertos (X-Men) | O Pacto do Sangue Mutável protege despertos de caçadores. |
| LOC-009 Nuvem-de-Âmbar | Ilhas do Céu | A | Energia Vital (Dragon Ball) | Templo de ki numa ilha de nuvem; o medo de pólvora continua. |
| LOC-010 Bastilha de Escória | Novo Mundo | S | Caçadores (HxH) | Arena de respeito prático; fama falsa morre no primeiro combate. |
| LOC-011 Oásis de Marfim | Mar do Oeste | C | Alquimia (FMA) | Alquimistas mantêm a cisterna e o código sagrado da água. |
| LOC-012 Baía dos Cascos Mortos | Mar do Leste | D–C | Corsários | Fica igual: cemitério de navios e desconfiança de farda. |

Com isso, as 12 ilhas prontas cobrem 10 tradições. Bleach e One Piece no topo
aparecem nas ilhas geradas e nos personagens.

Fontes: [One Piece Wiki: Geografia do mundo](https://onepiece.fandom.com/wiki/World), além das wikis
listadas em [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md#9-fontes-consultadas).
