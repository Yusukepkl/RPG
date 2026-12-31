# Arcos 2 a 5 e a Catástrofe: como o bando vira Pior Geração

Complemento de [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md),
[`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md) e
[`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md). Esboço de design pedido pelo Jhon em
2026-12-20: arcos 2 a 5, com foco na catástrofe do arco 5, quando três membros do
bando passam a ser conhecidos como Supernovas, tudo ligado ao códex e à geração
procedural.

Este documento é **design**. Ele não muda código. A implementação fica para a
auditoria (PR 7), como um pacote novo (seção 9), para não bater com o trabalho
que já está em andamento no código central.

---

## 0. Resumo

- **Arcos 2, 3 e 4 são molduras, não trilhos.** Cada um tem uma região, um
  objetivo que o mundo empurra e as sementes que o arco 5 vai usar. Nenhum tem
  resultado fixo, ordem de cenas ou membro obrigatório. O que o bando faz dá a ele uma
  fama, e a fama muda a forma das sementes (ADR-0008). A narrativa continua livre,
  como decidido depois do arco 1.
- **O arco 5 tem resultado fixo, como o arco 1.** Acontece uma catástrofe de que o
  bando não tem culpa. A versão oficial culpa o bando. No clímax, o capitão faz um
  ato real contra o Governo Mundial (a escolha é dele, o tipo de ato varia). Três
  membros recebem recompensa de Supernova: o capitão, o braço direito e mais um.
- **A armação é feita com a história real do jogador.** O conspirador não inventa
  provas do nada. Ele pega coisas que o bando fez de verdade nos arcos 3 e 4 e
  distorce. Por isso cada partida tem uma catástrofe diferente, mas sempre coerente
  com o que o jogador viveu.
- **Tudo vira entrada de códex**, com a verdade escondida do jogador (anti-spoiler)
  até ele descobrir. Hoje o códex só lê um banco fixo. Este design pede uma
  **camada dinâmica do códex** (seção 7), porque nada do que é gerado na partida
  aparece lá hoje.
- **Tudo que varia sai da geração procedural**, com semente fixa por partida: o
  conspirador, a testemunha, o lugar, as vítimas, o tipo de catástrofe e as provas
  forjadas.

---

## 1. O que é fixo e o que varia

| Arco | Região típica | Faixa de rank | Resultado | O que o diretor faz |
|---|---|---|---|---|
| 1 | Mar inicial (um dos Blues) | E a C (East) / até B (outros Blues) | **Fixo** (Pacote A1) | Garante os marcos do A1. |
| 2 | Blues, até a Montanha Reversa | D a B | Livre | Sugere ganchos, planta sementes. |
| 3 | Entrada da Grande Linha (Paraíso) | B a A | Livre | Sugere ganchos, planta sementes. |
| 4 | Meio do Paraíso, rumo à passagem para a Ilha dos Homens-Peixe | B a S | Livre | Converge rivais e conspirador para o lugar do arco 5. |
| 5 | Arquipélago de passagem antes da Ilha dos Homens-Peixe | B a S (resposta do Governo até SS) | **Fixo** | Dispara a catástrofe e garante os marcos do arco 5. |

**Regras gerais:**

1. **Um arco começa pelo estado do mundo, não pela contagem de cenas.** O que
   abre um arco é a região onde o bando está, o tamanho da tripulação, a
   recompensa e os dias de mundo (seção 8.2).
2. **Arcos 2 a 4 não travam nada.** Se o jogador ignorar todos os ganchos e só
   pescar, os dias passam, o mundo segue (Pacote V) e o diretor continua sugerindo.
   O jogo não força cena.
3. **O arco 5 não pode ser evitado para sempre.** Ele dispara quando o bando chega
   ao arquipélago de passagem. Se o bando ficar muito tempo no Paraíso sem ir até
   lá, a catástrofe vem até onde ele está (seção 5.2).
4. **Sem plot armor fora dos marcos fixos.** Tripulantes podem morrer nos arcos 2 a
   4. Os marcos fixos do arco 5 só garantem que **três membros** saem vivos como
   Supernovas. Se o braço direito morreu antes, entra a regra de substituição
   (seção 6.4).
5. **O jogador nunca toma o lugar do Luffy.** Os marcos do Chapéu de Palha seguem
   em paralelo (seção 5.6).

---

## 2. Arco 2: "Bandeira própria"

**Região:** os Blues, do mar inicial até a Montanha Reversa.
**Pergunta do arco:** este grupo é um bando de verdade?

**Objetivos que o mundo empurra** (sugestões, não marcos):

- conseguir um navio que aguente a Grande Linha (o do arco 1 costuma ser pequeno);
- crescer a tripulação para 4 a 6, respeitando a regra de classes (no máximo 2
  da mesma classe, Classe/Subclasse sem repetir);
- receber o **primeiro cartaz** de procurado, com valor baixo (faixa "Novato do
  Porto" a "Bando Conhecido" de `getCrewPhaseByBounty`);
- reencontrar a **tripulação rival** do arco 1. A relação (rival, aliada ou
  inimiga declarada) muda pelas escolhas e fica salva.

**Sementes para o arco 5** (o diretor planta, o jogador nem percebe):

- **S2-a. O conspirador aparece pequeno.** Um oficial da Marinha ou agente do
  Governo cruza o caminho do bando numa cena comum: inspeção de porto, cobrança
  de taxa, um julgamento na praça. Ele é escolhido agora (seção 6.1) e ganha
  entrada de códex como alguém comum ("um capitão de patrulha atento").
- **S2-b. Um gesto que vai ser usado contra o bando.** O primeiro choque do bando
  com a Marinha (fugir de inspeção, soltar alguém preso) é marcado no grafo de
  causalidade como `evidenceCandidate`. É verdade, só que pequena.

**Fim do arco:** quando o bando cruza a Montanha Reversa ou entra na Grande Linha
por outro caminho. Se o jogador ficar nos Blues, o arco 2 continua aberto sem
pressa.

---

## 3. Arco 3: "O mar que mata"

**Região:** entrada da Grande Linha (Paraíso), ranks B a A.
**Pergunta do arco:** o bando sobrevive onde o mar e o clima matam?

**Objetivos que o mundo empurra:**

- aprender a navegar com Ponteiro de Rota; clima e correntes viram perigo real (Pacote
  V, clima e mar; classes Navegador e Vigia pesam);
- encarar o salto de dificuldade: inimigos B e A são comuns, e um erro custa o
  navio;
- tripulação chega perto de 6 a 8;
- recompensa sobe para "Bando Conhecido" ou "Ameaça Regional";
- primeiras notícias dos **outros bandos jovens** (`sn-01` a `sn-10`) e, se o
  calendário bater, um marco do Chapéu de Palha por perto (marcos 6 a 10).

**Sementes para o arco 5:**

- **S3-a. O contrato envenenado.** O quadro de contratos gera (pela geração
  procedural) um serviço que parece comum: escoltar uma carga selada, resgatar
  um mapa, entregar uma pessoa. Quem paga, sem o jogador saber, é a rede do
  conspirador. O que o bando carrega ou entrega vai aparecer na catástrofe. O
  jogador pode recusar. Se recusar, o conspirador usa outra semente (S2-b, S4-a ou
  qualquer `evidenceCandidate`).
- **S3-b. A testemunha.** Um civil gerado pelo Pacote N (pescador, estivadora,
  criança de cais) vê algo que não devia: o conspirador conversando com quem não
  devia. Ele vira a **testemunha** e fica salvo no estado. É a peça que, depois do
  arco 5, pode provar a verdade.

**Fim do arco:** quando o bando passa da primeira metade do Paraíso (a seção de
ilhas mais fracas da Grande Linha, pelo código da ilha no mapa) ou depois de um
número de dias de mundo no Paraíso (botão de ajuste, seção 8.3).

---

## 4. Arco 4: "A geração que assusta o mundo"

**Região:** meio do Paraíso, rumo à passagem para a Ilha dos Homens-Peixe. Ranks
B a S.
**Pergunta do arco:** quem é o bando entre os jovens que estão chegando?

**Objetivos que o mundo empurra:**

- os bandos jovens convergem para o mesmo arquipélago de passagem, porque todos
  precisam atravessar para o Novo Mundo. O jornal começa a chamar os capitães de
  "Supernovas" quando passam de 100 milhões. **O bando do jogador ainda não está
  na lista**;
- a tripulação rival do arco 1 aparece de novo, com recompensa maior. O estado da
  relação decide se ela ajuda, compete ou vende informação;
- o braço direito e os outros tripulantes acumulam **feitos públicos** (vitórias
  com testemunhas, resgates, duelos que viram boato). Isso decide quem é o
  terceiro Supernova (seção 6.3).

**Sementes para o arco 5:**

- **S4-a. O conspirador sobe.** O oficial do arco 2 reaparece com cargo maior
  (promovido pelas "crises" que ele mesmo cria). O códex atualiza a entrada dele.
  Se o jogador for atento, percebe o padrão.
- **S4-b. O palco.** O diretor escolhe o lugar da catástrofe no arquipélago de
  passagem (seção 6.2) e, antes dela, mostra o lugar em paz: feira, cerimônia,
  navio-arsenal ancorado, selo antigo sob a ilha. O jogador conhece as pessoas
  que vão estar lá.

**Fim do arco:** quando o bando chega ao arquipélago de passagem. Isso abre o
arco 5.

---

## 5. Arco 5: a Catástrofe

### 5.1 Resultado fixo (marcos verificáveis)

O caminho, as pessoas, o lugar e o tipo de catástrofe variam. Estes marcos
acontecem sempre:

| # | Marco | Como o jogo verifica |
|---|---|---|
| C1 | A catástrofe acontece. O jogador pode reduzir o custo (salvar gente, tirar civis), mas não impede o evento. | Evento `CATASTROPHE_TRIGGERED` gravado e nó no grafo de causalidade. |
| C2 | A versão oficial culpa o bando, com manchete máxima. | Manchete no `worldSim` com escopo global; entrada de propaganda no códex. |
| C3 | No clímax, o capitão faz um ato real contra o Governo Mundial, escolhido por ele. | Ação do jogador com tag `ACT_AGAINST_WG`; vira a alcunha (seção 6.5). |
| C4 | Três membros recebem recompensa de Supernova: capitão, braço direito e o terceiro. | Recompensa de cada um acima do limiar (botão `SUPERNOVA_THRESHOLD`, padrão 100 milhões). |
| C5 | O bando entra na Pior Geração. | `captainCanon.isSupernova = true` e o bando entra em `supernovaCrews` com os 3 nomes. |
| C6 | As facções reagem. | Nível de caça da Marinha sobe (`pro50BountyResponseTier`); caçadores, portos e rivais mudam de postura. |
| C7 | O bando escapa da região do arco 5. | O navio sai do arquipélago com o bando; o custo varia (navio avariado, ferimentos de até 5 dias, um tripulante que não é Supernova pode ser capturado e virar gancho de resgate). |
| C8 | A verdade fica escondida como mistério. | Entrada `MYS` dinâmica com a verdade só para o mestre, até o jogador descobrir. |

**Decidido pelo Jhon (2026-12-20, 08:22):** a catástrofe é armação
(C1, C2), e a entrada na Pior Geração vem do ato real do capitão (C3). Assim valem
as duas decisões já tomadas: "não é culpa do bando" e "entra na Pior Geração por
algo que fizer contra o Governo".

### 5.2 Gatilho

- **Normal:** o bando ancora no arquipélago de passagem com o arco 4 encerrado.
- **Atrasado:** se o bando ficar no Paraíso mais que `ARC5_MAX_DAYS_IN_PARADISE`
  dias depois do fim do arco 3, a catástrofe acontece na ilha onde ele está, com
  o mesmo tipo e o mesmo conspirador. O mundo não espera.
- **Sem o bando (ADR-0008):** quem sai do palco antes, fica nos Blues, volta para eles
  ou não pisa em lugar que sirva não leva a tragédia junto. Ela acontece no lugar
  previsto, e o jornal com a culpa alcança o bando no próximo porto que tenha jornal.
  O cerco é lá.
- **Bloqueio:** a catástrofe não dispara enquanto o bando tiver menos de 3
  membros vivos (capitão, um Combatente e mais um). O diretor oferece até três
  convites de recrutamento pela cena. Se depois de trinta dias o capitão continua com
  menos gente, a história segue com os nomes que houver (ADR-0008).

### 5.3 Estrutura em quatro tempos

Usa os atos que já existem no jogo (`ARC_ACTS_4`):

1. **Chegada.** O lugar em paz (semeado no S4-b). Rivais e outros bandos jovens
   também estão na ilha. O conspirador aparece com cargo e escolta.
2. **Escalada.** Sinais pequenos, que a testemunha ou o Vigia podem notar: carga
   descarregada à noite, guarda trocada, selo rachado. Um jogador atento consegue
   **salvar mais gente** depois, mas não impede o evento.
3. **Crise.** A catástrofe. Em minutos a manchete já culpa o bando, porque o
   conspirador preparou a história antes. As provas forjadas aparecem (seção 6.6).
4. **Desfecho e eco.** O clímax com o ato do capitão (C3), a fuga (C7) e, dias
   depois, o jornal com os três cartazes novos e o nome do bando na lista da Pior
   Geração.

### 5.4 Tipos de catástrofe (gerados, não fixos)

O gerador escolhe um tipo pela semente da partida, pesado pelo que existe na
história do jogador. Cada tipo traz: verdade (escondida), versão oficial,
vítimas, prova que liga o bando e o tipo de ato que o capitão pode fazer.

| Tipo | O que acontece | Pesa mais quando | Liga com |
|---|---|---|---|
| **Navio-arsenal** | Um navio de guerra do Governo explode no porto e leva parte da cidade. | O bando fez contrato de carga (S3-a) ou tem Artilheiro/Inventor. | `MYS-005` (verba naval para crises), ANT-01. |
| **Selo rompido** | Um selo antigo sob a ilha se rompe e maldições saem para a cidade. | O bando tem Energia Amaldiçoada, Selador ou Exorcista, ou passou pela Fenda Rubra. | `MYS-001`, ANT-05 Irmão Caelo. |
| **Emissário morto** | Um emissário do Conselho Mundial é assassinado numa cerimônia. | O bando teve choque com autoridade (S2-b) ou tem Atirador. | Facção do Governo, caçadores (ANT-03). |
| **Ilha que cai** | Um pilar de sustentação quebra e metade da ilha afunda. | O bando tem Carpinteiro Naval ou Inventor, ou o lugar tem ruína antiga. | `EVT-008` (Queda do Cabo Leste), `MYS-002`. |
| **Prisão aberta** | Uma prisão de passagem é arrombada e presos perigosos fogem para a cidade. | O bando já soltou alguém preso (S2-b). | Facção da Marinha, caçadores. |
| **Arma de teste** | Uma arma experimental é disparada numa vila e a vila some. | O bando tem Alquimia ou Inventor, ou carrega um protótipo (a manopla da Mina). | `MYS-008`, CHAR-002, ITEM-007. |

A semente garante que o mesmo save sempre gere a mesma catástrofe. A lista é
dado (`CATASTROPHE_TYPES`), não código fixo: dá para somar tipos depois.

### 5.5 Reação das facções (C6)

- **Marinha:** o nível de caça pula para "Vice-Almirante" ou acima. Pode haver
  uma aparição rara de força SS na fuga (um almirante a caminho), como evento de
  passagem: aparece, pressiona e não persegue até o fim.
- **Caçadores de recompensa:** passam a rastrear o bando. Encontros de caça
  entram na tabela da geração procedural do Novo Mundo e da Ilha dos
  Homens-Peixe.
- **Portos:** ilhas ligadas ao Governo fecham o porto ou cobram taxa alta
  (`estimatePortFee` já sobe com a recompensa).
- **Tripulação rival:** se aliada, ajuda na fuga ou esconde o bando; se rival, some
  com vantagem própria; se inimiga declarada, vende a rota do bando.
- **Povo da ilha:** quem foi salvo pelo bando lembra (memória social). Isso gera
  boatos que contradizem a manchete oficial. É o começo da prova.

### 5.6 E o Chapéu de Palha?

- O arco 5 acontece num lugar gerado, não no arquipélago dos mangues da obra
  (marco 15 do Chapéu de Palha).
- Se o marco 15 estiver ativo no mesmo lugar e nos mesmos dias, o diretor adia a
  catástrofe alguns dias ou passa para a ilha vizinha. Os dois eventos nunca se
  misturam, e o jogador nunca toma o lugar do Luffy.
- Luffy, Tobias Caldas e os outros entram na lista da Pior Geração pelos próprios marcos,
  não pelo arco do jogador.

---

## 6. Quem é quem na catástrofe

### 6.1 O conspirador (o verdadeiro culpado)

1. **Primeiro o banco** (Pacote N). Serve quem é do Governo ou da Marinha, está
   vivo, cabe na região e tem motivo. O candidato natural é **ANT-01 Comodoro
   Artur Vilela**: ele já cria crises artificiais para inflar a verba militar, e
   o `MYS-005` do códex é justamente isso.
2. **Sem candidato no banco**, a geração procedural cria um: oficial ambicioso,
   Classe/Subclasse e afinidade coerentes, rank dentro da faixa da região (A ou
   S no Paraíso), motivo sorteado de uma lista (subir de cargo, verba, vingança,
   fé).
3. Fica salvo do arco 2 em diante. Morte é definitiva: se o jogador matar o
   conspirador antes do arco 5, quem herda o plano é o superior dele (gerado na
   hora) e a catástrofe acontece igual. A morte vira prova a mais contra o bando.

### 6.2 O palco e as vítimas

- **Lugar:** uma ilha gerada no arquipélago de passagem, com tradição e
  economia próprias (geração de ilhas do mapa). Tem uma das estruturas que o tipo
  de catástrofe precisa (porto militar, selo, prisão, pilar, laboratório).
- **Vítimas:** civis do Pacote N (cerca de 70% civis, crianças e idosos sempre
  civis), já conhecidos do jogador no S4-b. O número de mortos depende do que o
  jogador fez na escalada.

### 6.3 Os três Supernovas

- **Capitão:** sempre.
- **Braço direito:** o primeiro companheiro Combatente do arco 1.
- **Terceiro:** o tripulante com mais **feitos públicos** desde o arco 2, sem
  contar os dois acima. A narração pode escolher outro com motivo forte na cena
  (quem fez algo enorme na catástrofe). Em empate, o jogador escolhe.

### 6.4 Casos de borda

| Situação | O que acontece |
|---|---|
| O braço direito morreu antes do arco 5. | O Combatente vivo com mais feitos vira o novo braço direito. Se não houver Combatente vivo, o tripulante com mais feitos. |
| O bando tem só 3 membros. | Os três viram Supernovas. |
| O jogador tenta se entregar no clímax. | O ato contra o Governo vira a fuga da custódia. Toda saída do clímax é um ato contra o Governo. |
| O jogador matou o conspirador antes. | O superior herda o plano (seção 6.1). |
| O bando ficou longe da passagem. | Gatilho atrasado (seção 5.2). |
| A testemunha morreu. | A prova futura fica mais difícil, mas não some: boatos de quem foi salvo também contam. |

### 6.5 O ato do capitão e a alcunha

No clímax, a cena oferece saídas geradas pelo tipo de catástrofe. Todas são atos
contra o Governo, mas de jeitos diferentes, e cada uma dá um estilo de alcunha:

- enfrentar o conspirador na frente de todos ("o que bateu no Comodoro");
- tirar os civis que o Governo ia deixar para trás ("o que roubou a cidade");
- destruir a prova forjada ou o arquivo ("o Incendiário");
- gritar a verdade para a ilha inteira ("o Mentiroso", pelo jornal do Governo);
- quebrar o bloqueio naval para fugir ("o que furou o cerco").

A alcunha final sai da ação escolhida, da classe e da afinidade do capitão, e
pode ser torta de propósito, porque é o Governo que escreve o cartaz.

### 6.6 As provas forjadas

- O gerador olha o grafo de causalidade e o diário e pega de 1 a 3 fatos reais
  marcados como `evidenceCandidate` (S2-b, S3-a e qualquer choque com a Marinha).
- Cada fato passa pela distorção de boato que já existe (`pro50DistortRumor`) e
  vira "prova": "o bando foi visto descarregando a carga do navio-arsenal" (era o
  contrato do S3-a).
- O jogador reconhece as próprias ações na manchete. É isso que faz a armação
  doer.

### 6.7 Fórmula das recompensas

Variáveis (botões em `ARC_TUNING`):

- `L` = `SUPERNOVA_THRESHOLD` (padrão 100.000.000);
- `B0` = recompensa atual do membro;
- `R` = valor do rank do membro (`rankOf`: E=1 … SSS=8);
- `F` = feitos públicos do membro desde o arco 2;
- `k_rank` (padrão 8.000.000), `k_feito` (padrão 3.000.000);
- `peso` = 1,0 capitão; 0,8 braço direito; 0,65 terceiro.

Recompensa nova:

```
base = 3 × B0 + k_rank × R + k_feito × F
nova = arredonda_para_milhão( max(L, base × peso) )
```

Os três ficam sempre em `L` ou acima (C4). O capitão fica sempre com a maior: se
a conta der outro membro acima dele, o capitão sobe para o valor desse membro
mais 10%. Os outros tripulantes recebem `B0 × 1,5` ou um primeiro cartaz baixo, nunca
acima de `L`.

---

## 7. Integração com o códex

### 7.1 O problema de hoje

O códex (`UVP_WORLD_CODEX.buildCodexIndex` em `12-core-infra-v5.js`) monta o
índice **só** do banco fixo `UVP_EXPANSAO_COLOSSAL.db` (14 lugares, 14 NPCs, 10
eventos, 10 mistérios etc., congelado com `deepFreeze`). Tudo que a geração
procedural cria (`PROC-ENC-*`, `PROC-QST-*`, NPCs gerados) nunca entra no códex.
A auditoria do códex (`getCodexAudit`) ainda compara o total com `entityTotal`
do banco fixo, então qualquer entrada nova quebraria essa checagem.

### 7.2 Camada dinâmica do códex

- Novo estado `state.codexDynamic.entries` com o **mesmo formato** das entradas
  do índice: `id`, `kind`, `name`, `sea`, `summary`, `links`, mais `authorTruth`
  (só mestre) e `createdDay`.
- IDs novos não colidem com o banco fixo: `ARC-002` a `ARC-005`, `NPC-D001…`,
  `EVT-D001…`, `MYS-D001…`, `ORG-D001…`, `BNT-001…` (cartazes).
- `buildCodexIndex` junta banco fixo e camada dinâmica. `getCodexAudit` passa a
  comparar com `entityTotal + dinâmicas`.
- A escrita na camada dinâmica é só por transação (`UVP_TRANSACTION_ENGINE`) e
  emite evento no `UVP_EVENT_BUS`.
- A descoberta usa o caminho que já existe (`discoverEntity`: oculto → rumor →
  confirmado).

### 7.3 Entradas que os arcos criam

| Entrada | Quando nasce | O que o jogador vê | O que fica escondido |
|---|---|---|---|
| `ARC-002` a `ARC-005` | Quando o arco abre | Nome do arco, região, resumo do que viveu | Sementes plantadas |
| Conspirador (`NPC-D…` ou `NPC`/ANT do banco) | Arco 2 (S2-a) | "Capitão de patrulha atento" e depois o cargo novo | O plano |
| Testemunha (`NPC-D…`) | Arco 3 (S3-b) | Um civil comum | O que ele viu |
| Contrato envenenado (`EVT-D…`) | Arco 3 (S3-a) | Um contrato comum | Quem pagou |
| Catástrofe (`EVT-D…`) | Arco 5 | A versão oficial | A causa real |
| Propaganda (`propaganda`) | Arco 5 | A manchete do Governo | — |
| Mistério (`MYS-D…`) | Arco 5 | "Quem causou a catástrofe de [ilha]?" | `authorTruth`: o conspirador e o plano |
| Cartazes (`BNT-…`) | Arco 5 | Valor, alcunha, crime oficial, descrição do retrato | — |
| Pior Geração (página) | Arco 4 (rivais) e 5 (bando) | Lista com bandos jovens, canônicos e o bando do jogador | — |

**Anti-spoiler:** a verdade da catástrofe só aparece quando o mistério vira
"confirmado", pelo mesmo mecanismo do `getPublicMystery`. A Mesa do Mestre vê a
verdade só com `gmRevealTruth`.

---

## 8. Integração com a geração procedural e os motores

### 8.1 Geração procedural

- **Semente do arco:** `proceduralWorld.seed` + id do arco. Mesmo save, mesmo
  resultado. Cada geração usa chave de idempotência, como o
  `UVP_PROCEDURAL_ENGINE` já faz.
- **Funções que já existem e passam a receber tags de arco:**
  `generateContract` (contrato envenenado, com patrocinador escondido),
  `generateLocalNpc` (testemunha, vítimas), `generateEncounter` (caçadores e
  patrulhas depois do arco 5), `generateIslandHook` (sinais da escalada).
- **Funções novas:** `generateConspirator`, `generateCatastrophe`,
  `forgeEvidence`, `rankPublicDeeds`.
- **Dificuldade por região:** tudo passa por `regionRankRange` e
  `clampRankToRegion`, como no Pacote I.

### 8.2 Diretor de arcos

O Pacote A1 já prevê um diretor de arco com marcos verificáveis. Este design
estende o mesmo diretor com dados (`ARC_DEFS`), sem voltar às travas antigas de
ordem:

```
ARC_DEFS = [
  { id: 'arc2', fixed: false, region: ['Blues'], opensWhen: 'arc1.done',
    closesWhen: 'crossedReverseMountain', seeds: ['S2-a', 'S2-b'] },
  { id: 'arc3', fixed: false, region: ['Grande Linha'], opensWhen: 'arc2.done',
    closesWhen: 'paradiseFirstHalfDone | daysInParadise >= ARC3_MAX_DAYS',
    seeds: ['S3-a', 'S3-b'] },
  { id: 'arc4', fixed: false, region: ['Grande Linha'], opensWhen: 'arc3.done',
    closesWhen: 'arrivedPassageArchipelago', seeds: ['S4-a', 'S4-b'] },
  { id: 'arc5', fixed: true, region: ['Grande Linha'], opensWhen: 'arc4.done | late',
    requires: 'crewAlive >= 3', milestones: ['C1'...'C8'] }
]
```

### 8.3 Botões de ajuste (`ARC_TUNING`)

| Botão | Padrão | Faixa segura | Efeito |
|---|---|---|---|
| `SUPERNOVA_THRESHOLD` | 100.000.000 | 80 a 150 milhões | Limiar da Pior Geração |
| `ARC3_MAX_DAYS` | 40 | 25 a 60 | Dias no Paraíso até o arco 3 fechar sozinho |
| `ARC5_MAX_DAYS_IN_PARADISE` | 90 | 60 a 150 | Dias até a catástrofe vir até o bando |
| `k_rank`, `k_feito` | 8 mi, 3 mi | — | Peso do rank e dos feitos na recompensa |
| `peso` braço direito / terceiro | 0,8 / 0,65 | 0,6 a 0,9 | Recompensa relativa ao capitão |
| `EVIDENCE_COUNT` | 2 | 1 a 3 | Quantos fatos reais viram prova forjada |

### 8.4 Eventos e motores

- Eventos novos no `UVP_EVENT_BUS`: `ARC_STARTED`, `ARC_SEED_PLANTED`,
  `ARC_COMPLETED`, `CATASTROPHE_TRIGGERED`, `BOUNTY_ISSUED`,
  `SUPERNOVA_DECLARED`.
- **Relógio:** os dias que contam para os gatilhos vêm do relógio único
  (`advanceDays`).
- **Jornal e manchetes:** `pushHeadline` do `UVP_WORLD_SIM`, escopo global na
  catástrofe.
- **Recompensa e fase:** `bountyBoard`, `getCrewPhaseByBounty`,
  `pro50BountyResponseTier`.
- **Memória social e boatos:** quem foi salvo gera boatos contra a versão oficial.
- **Tripulação:** `UVP_CREW_ENGINE` (o terceiro Supernova lê os feitos;
  recrutamento continua só pela cena).
- **Combate:** lutas do clímax pelo resolvedor de combate, com ferimentos de até
  5 dias.
- **IA só prosa:** a narração recebe o resumo do arco, a versão pública e, só na
  Mesa do Mestre, a verdade. Ela não decide o resultado dos marcos.

---

## 9. Pacote proposto para a auditoria: A5 (arcos 2 a 5)

- **Depende de:** N (banco de NPCs e civis), A1 (diretor de arco e relógio de
  horas), D (estado único e barramento) e V (jornal, recompensa, memória social e
  facções).
- **Ordem sugerida:** C ✅ → C2 ✅ → R ✅ → I ✅ → N → A1 → D → V → **A5** → E →
  G → F.
- **Trava antiga:** `RETIRED_STORY_LOCKS` tirou as supernovas travadas e o
  `maxPlayerSupernovas`. O A5 não volta com elas: a entrada na Pior Geração passa
  a ser um marco do arco 5, verificado pelo diretor.

### Critérios de aceite (para `scripts/test-arcs-2-5.mjs`)

1. Com a mesma semente, a catástrofe gerada (tipo, lugar, conspirador, provas) é
   idêntica em duas execuções.
2. Arcos 2 a 4 nunca bloqueiam ação do jogador nem forçam cena; só sugerem.
3. O arco 5 dispara ao chegar ao arquipélago de passagem e também pelo gatilho
   atrasado.
4. Depois do arco 5, exatamente 3 membros têm recompensa ≥ `SUPERNOVA_THRESHOLD`,
   o capitão tem a maior, e `captainCanon.isSupernova === true`.
5. As provas forjadas vêm de fatos reais do grafo de causalidade da partida.
6. O códex mostra a versão oficial e esconde a verdade até o mistério ser
   confirmado; `getCodexAudit().ok` continua verdadeiro com a camada dinâmica.
7. Morte do braço direito ou do conspirador antes do arco 5 segue a seção 6.4 sem
   erro.
8. Toda escrita passa por transação (checagem com `tx-write-guard`).
9. A catástrofe nunca coincide com o marco 15 do Chapéu de Palha no mesmo lugar e
   nos mesmos dias.
