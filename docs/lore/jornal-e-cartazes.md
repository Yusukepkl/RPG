# Jornal e cartazes de procurado

Modelos de manchete e de cartaz para o futuro motor de recompensa e jornal de
"Uma Vida de Pirata". Diz **o que** o jornal publica, **como** a manchete muda por
evento, região e rank, e **como** o cartaz é montado. Não muda código: quem liga
isto ao jogo é a auditoria (PR 7) ou uma tarefa depois dela.

> **Documentos ligados:**
> [`narrador-tom-e-falas.md`](narrador-tom-e-falas.md) (voz do narrador, que é
> diferente da voz do jornal), [`mapa-e-ilhas.md`](mapa-e-ilhas.md) (regiões e
> ranks), [`arcos-2-a-5-e-a-catastrofe.md`](arcos-2-a-5-e-a-catastrofe.md)
> (primeiro cartaz, Supernovas, catástrofe e fórmula 6.7) e a Art Bible
> (`design/art/art-bible.md`, direção A · Diário de Bordo, PR 18).
>
> **Arte de referência:** `design/art/referencias/jornal-e-cartazes.html` (fonte)
> e as imagens `jornal-e-cartazes-desk.webp` e `jornal-e-cartazes-mobile.webp` na
> mesma pasta.
>
> **Dados prontos para o motor:** [`jornal-e-cartazes.modelos.json`](jornal-e-cartazes.modelos.json)
> (os mesmos modelos deste documento, em formato que o código pode ler).

---

## 1. Regras gerais

1. **O jornal é um documento do mundo, não o narrador.** O narrador nunca fala de
   número, rank ou sistema. O jornal pode: ele é impresso por gente do mundo, que
   publica valor de recompensa, nome de cargo e data. Mesmo assim, nunca escreve
   palavra de jogo (arco, nível, rank E–SSS, HP, missão, porcentagem).
2. **Todo jornal tem dono.** Cada notícia sai por uma **fonte** (seção 2) com
   interesse próprio. A mesma batalha vira manchete diferente no jornal do
   Governo e na folha do porto.
3. **Notícia chega atrasada e em bloco.** Segue a trava 15 que já existe
   ("Jornal do Morgans acumula e chega em cena"): o que acontece longe acumula
   (`scope: 'acumulando'`) e chega quando o jornal é entregue. O que aconteceu na
   mesma ilha chega como testemunho, não como jornal.
4. **O jornal pode mentir.** Cada notícia guarda a **versão verdadeira** e a
   **versão impressa** (seção 6). O jogador que viu o fato percebe a mentira.
5. **Nem toda notícia é sobre o capitão.** Pelo menos metade de cada edição fala
   do mundo: facções, Marinha, economia, clima, bandos famosos.
6. **Um mundo só.** O jornal trata as 12 tradições como coisas deste oceano
   ("feiticeiro de barreira", "espadachim de respiração"), nunca como "outro
   universo".
7. **Dinheiro sempre em `B$`, no fim do número, com ponto de milhar**, igual a
   `fmtBerries` (`01-state-and-world-catalogs.js`): `30.000.000 B$`. No cartaz o
   valor também pode vir por extenso pequeno embaixo ("trinta milhões").
   `buildBountyPosterHtml` hoje usa `฿` antes do número: a auditoria deve trocar
   para `B$`.

---

## 2. Quem publica

| Fonte | `source` no motor | Alcance | Interesse | Tom |
|---|---|---|---|---|
| **Jornal do Morgans** | `Jornal do Morgans` | Todos os mares | Vender jornal. Ama escândalo, gosta de bando novo e barulhento. | Exagerado, apelido fácil, ponto de exclamação. |
| **Boletim do Governo Mundial** | `Governo Mundial` | Todos os mares, colado em postos da Marinha | Manter a ordem e a imagem da Marinha. | Formal, frio, nunca admite derrota. |
| **Aviso do QG da Marinha** | `QG da Marinha` | Bases e portos com posto | Caçar, avisar civis, recrutar. | Imperativo, curto, com instrução ("denuncie"). |
| **Folha do porto** (local) | nome da ilha (`Folha de <ilha>`) | Só a ilha e vizinhas | Preço do peixe, fofoca, quem chegou. | Caseiro, nomes de gente comum. |
| **Panfleto clandestino** | `Panfleto` | Becos, tavernas, mercado negro | Contar o que o Governo esconde, ou vender boato. | Acusador, sem assinatura, às vezes errado. |

Regra: **o Morgans e o Governo publicam tudo que tem recompensa**; a folha do
porto só publica o que aconteceu perto; o panfleto aparece quando há segredo
vazado (`Vazamento`) ou notícia que o Governo distorceu.

---

## 3. Tipos de manchete por evento

Cada tipo tem um **id** (para o motor), o **gatilho**, os **campos** que o modelo
usa e de 3 a 5 modelos. Os campos entre chaves são trocados pelo motor:

| Campo | O que é |
|---|---|
| `{bando}` | Nome do bando (ou "um bando sem nome" se ainda não tiver) |
| `{capitao}` | Nome do capitão como o jornal conhece (pode estar errado, seção 7.4) |
| `{alcunha}` | Alcunha pública, se tiver |
| `{membro}` | Outro tripulante citado |
| `{ilha}`, `{mar}` | Lugar do fato e região (East Blue, Grand Line...) |
| `{valor}`, `{valor_antigo}` | Recompensa nova e antiga, já formatadas em `B$` |
| `{oficial}` | Oficial da Marinha ou agente do Governo envolvido |
| `{faccao}`, `{faccao_b}` | Facções envolvidas |
| `{tradicao}` | Tradição de poder dita do jeito do mundo ("usuário de fruta", "feiticeiro de barreira") |
| `{numero}` | Quantidade redonda (navios, presos, mortos) |
| `{produto}` | Mercadoria (sal, madeira, pólvora) |
| `{segredo}` | Título do segredo vazado, como o mundo o conta |

Cada manchete vem com **subtítulo** (uma frase, até 25 palavras) e **chapéu**
(rótulo pequeno em cima: "RECOMPENSA", "MARINHA", "MERCADO").

### 3.1 Bando do jogador

| id | Gatilho | Chapéu | Modelos de manchete |
|---|---|---|---|
| `primeiro-cartaz` | Primeira recompensa de qualquer membro | RECOMPENSA | "Novo rosto nos murais de `{mar}`: `{capitao}` vale `{valor}`" · "Marinha põe preço em `{capitao}` depois de confusão em `{ilha}`" · "Quem é `{capitao}`? `{ilha}` ainda discute" |
| `recompensa-sobe` | Recompensa de membro sobe | RECOMPENSA | "`{alcunha}` agora vale `{valor}`" · "Preço de `{capitao}` sobe de `{valor_antigo}` para `{valor}`" · "Marinha reavalia `{bando}`: cartazes novos em `{mar}`" |
| `vitoria-marinha` | Bando vence oficial ou navio da Marinha | MARINHA | "`{oficial}` cai diante de `{bando}` em `{ilha}`" · "Navio da Marinha volta ao porto sem bandeira" · "Vergonha em `{ilha}`: patrulha derrotada por novatos" |
| `base-atacada` | Bando ataca posto ou base | MARINHA | "Posto de `{ilha}` em chamas; `{bando}` é o principal suspeito" · "Ataque a base em `{mar}` deixa `{numero}` feridos" |
| `fuga-prisao` | Bando foge de cela ou de prisão, ou solta presos | FUGA | "`{capitao}` escapa de `{ilha}` com `{numero}` presos" · "Cela vazia, guarda amarrado: a fuga de `{bando}`" |
| `salvamento` | Bando salva civis ou vila (fama boa) | PORTO | "Vila de `{ilha}` agradece a piratas: 'Eles ficaram quando a Marinha foi embora'" · "Piratas apagam incêndio em `{ilha}` e somem antes do amanhecer" |
| `ataque-civis` | Bando ataca ou rouba civis (infâmia) | CRIME | "`{bando}` saqueia `{ilha}`; pescadores ficam sem barco" · "Medo em `{ilha}`: `{capitao}` leva o caixa da vila" |
| `alcunha-nova` | O jornal dá uma alcunha | RECOMPENSA | "Dizem que chamam `{capitao}` de `{alcunha}`" · "`{alcunha}`: o apelido que corre os cais de `{mar}`" |
| `membro-em-destaque` | Feito público de tripulante | RECOMPENSA | "Não é só o capitão: `{membro}`, de `{bando}`, ganha cartaz próprio" · "O `{tradicao}` de `{bando}` que derrubou três marinheiros" |
| `rival-confronto` | Encontro com a tripulação rival (marco fixo) | BANDOS | "`{bando}` e `{faccao}` se enfrentam no porto de `{ilha}`" · "Rivais ou aliados? `{bando}` e `{faccao}` dividem o mesmo cais" · "Trégua estranha entre `{bando}` e `{faccao}`" |
| `captura` | Membro capturado | MARINHA | "`{membro}`, de `{bando}`, é levado preso para `{ilha}`" · "Marinha comemora: `{membro}` está atrás das grades" |
| `derrota` | Bando perde batalha grande e foge | BANDOS | "`{bando}` foge de `{ilha}` com o navio furado" · "Fim da linha para `{bando}`? Testemunhas dizem que não" |
| `desaparecido` | Bando some do mapa por muitos dias | BANDOS | "Ninguém vê `{bando}` há semanas" · "Boato: `{capitao}` morreu na tempestade de `{mar}`" |

### 3.2 Mundo vivo (sem o jogador)

| id | Gatilho no código de hoje | Chapéu | Modelos |
|---|---|---|---|
| `faccao-ataque` | evento de facção (`04-core-engines.js`, `ev.headline`) | BANDOS | "`{faccao}` toma o porto de `{ilha}`" · "Guerra entre `{faccao}` e `{faccao_b}` fecha rotas de `{mar}`" |
| `faccao-tregua` | trégua (`pro50ListActiveTruces`) | BANDOS | "`{faccao}` e `{faccao_b}` assinam trégua; mercadores respiram" |
| `marinha-comando` | `QG da Marinha` (alto comando) | MARINHA | "Movimentação no alto comando: `{oficial}` assume `{mar}`" · "Marinha reforça patrulhas em `{mar}`" |
| `caca-sobe` | sobe o nível de `pro50BountyResponseTier` | MARINHA | "Marinha manda esquadrão de caça para `{mar}`" · "Vice-almirante deixa o QG rumo a `{mar}`" |
| `shichibukai` | assento muda (`04-core-engines.js`) | GOVERNO | "Novo Shichibukai: `{faccao}` aceita o perdão do Governo" · "Shichibukai perde o cargo; recompensa volta a valer" |
| `yonkou` | trono em disputa | NOVO MUNDO | "Trono do Novo Mundo em disputa após confronto" · "`{faccao}` firma seu lugar entre os Imperadores" |
| `supernova` | capitão passa de 100 milhões no arco 3 | RECOMPENSA | "Mais um passa dos cem milhões: `{capitao}` chega ao arquipélago" · "Os novatos que assustam a Marinha: lista atualizada" |
| `bando-famoso` | marco canônico do Bando do Chapéu de Palha ou de outro bando famoso | BANDOS | "Bando do Chapéu de Palha visto em `{ilha}`" · "`{faccao}` deixa `{ilha}` de cabeça para baixo" |
| `aparicao-rara` | personagem das obras fora da região dele | AVISTAMENTO | "`{tradicao}` lendário avistado em `{mar}`; ninguém sabe por quê" · "Testemunhas juram: `{oficial}` passou por `{ilha}`" |
| `segredo-vazado` | `Vazamento` | ESCÂNDALO | "Vazou: `{segredo}`" · "Documento perdido revela o que `{faccao}` escondia" |
| `clima-desastre` | `Clima Extremo` | MAR | "Tempestade fecha rotas de `{mar}` por `{numero}` dias" · "Ilha de `{ilha}` some na neblina; navios esperam no porto" |
| `economia-preco` | preço regional (`calcRegionalPrice`) | MERCADO | "Preço do `{produto}` dispara em `{mar}`" · "Falta `{produto}` nos portos depois do bloqueio" |
| `festival-torneio` | evento de ilha | PORTO | "Torneio em `{ilha}` atrai lutadores de todos os mares" · "Festa da colheita em `{ilha}`; Marinha pede calma" |
| `crime-comum` | NPC civil, mercado negro | PORTO | "Contrabando de `{produto}` descoberto no cais de `{ilha}`" · "Leilão clandestino em `{ilha}` termina em briga" |

### 3.3 Marcos fixos da história

| id | Quando | Modelos |
|---|---|---|
| `arco1-fim` | Fim do arco 1 (resultado fixo) | Folha do porto apenas, sem recompensa ainda: "Barco estranho deixa `{ilha}` com gente nova a bordo" |
| `catastrofe-culpa` | Arco 5, ato 3 (crise) | Boletim do Governo, no mesmo dia: "TRAGÉDIA EM `{ilha}`: `{bando}` é apontado como culpado" · "Governo confirma: `{capitao}` estava no local" |
| `catastrofe-eco` | Arco 5, ato 4 (dias depois) | Morgans, primeira página com os três cartazes: "A Pior Geração tem mais um nome: `{bando}`" · "Três cartazes, uma ilha em ruínas" |
| `catastrofe-panfleto` | Arco 5, se houver testemunha ou prova | Panfleto: "Quem viu a carga descer à noite em `{ilha}`?" |

Na catástrofe, as "provas" da manchete vêm de fatos reais do jogador, passados por
`pro50DistortRumor` (seção 6.6 do documento dos arcos). Exemplo:
"`{bando}` foi visto descarregando a carga do navio-arsenal" (era o contrato que
o jogador aceitou no arco 3).

---

## 4. Variação por região

A estrutura da manchete é a mesma; mudam o **vocabulário**, o **assunto que
manda** e a **fonte mais comum**. O motor escolhe um modelo e aplica o sotaque da
região do fato (`{mar}`), não da região do jogador.

| Região | Fonte que mais aparece | Assuntos que mandam | Sotaque do texto | Exemplo |
|---|---|---|---|---|
| **East Blue** | Folha do porto | Pesca, festa, briga de taverna, primeiro cartaz | Caseiro, nomes próprios, humor | "Confusão no cais de Pedra Branca: até o peixeiro apanhou" |
| **West Blue** | Morgans e panfleto | Contrato, leilão, máfia, guilda, escola de feitiçaria | Fofoca de cidade, quem deve a quem | "Leilão termina em sangue; guilda nega participação" |
| **North Blue** | Boletim do Governo | Clãs, desertor, frio, guerra de fortaleza | Seco, militar | "Desertor de clã visto na névoa; recompensa dobrada" |
| **South Blue** | Folha do porto | Forja, mina, vulcão, alquimia, caçador de demônio | Trabalhador, calor, ofício | "Mina de Brasa Alta fecha depois de 'acidente de troca'" |
| **Grand Line (Paraíso)** | Morgans | Bandos novos, clima que mata, reinos | Espanto contido, nada é normal | "Ilha muda de estação em uma noite; dois navios perdidos" |
| **Ilha dos Homens-Peixe** | Folha do porto (edição do reino) | Passagem, preconceito, comércio do fundo | Cerimonioso, de reino | "Coroa reabre a passagem; fila de navios dá volta na bolha" |
| **Ilhas do Céu** | Folha do porto | Templo, torneio de ki, corrente ascendente | Sereno, de outra altura | "Corrente ascendente falha; três barcos voltam ao mar de baixo" |
| **Novo Mundo** | Morgans, só o grande | Imperadores, almirantes, guerras | Curto, pesado; só manchete grande | "Imperador se move." |
| **Portal do Inferno / Inferno** | Boletim do Governo (só aviso) e panfleto | Selo, desaparecimentos | Aviso de interdição | "ÁREA INTERDITADA. Qualquer navio será afundado." |

**Regras de região:**

- No **East Blue** o jornal ainda chama o bando pelo nome do capitão; o nome do
  bando só aparece quando ele tiver cartaz em outro mar.
- No **Novo Mundo** notícia pequena não sai: uma recompensa abaixo de
  100.000.000 B$ não vira manchete lá, só nota de rodapé.
- **Inferno não tem jornal.** Notícia do Inferno só chega aos mares de cima por
  quem voltou (testemunho) ou como boato.
- A **folha do porto** mostra o **preço local** de um produto no rodapé de toda
  edição (liga com a economia viva).

---

## 5. Variação por rank e por fama

Duas escalas decidem **onde** a notícia aparece e **com que tamanho**:

- **Fama do bando:** a fase de `getCrewPhaseByBounty` (soma das recompensas):
  Novato do Porto (< 10 mi), Bando Conhecido (< 50 mi), Ameaça Regional
  (< 150 mi), Nome dos Mares (< 500 mi), Lenda.
- **Peso do evento:** o rank E a SSS de quem participou (o maior entre os
  envolvidos), o mesmo rank de NPCs, itens e técnicas.

> **Conflito a resolver na auditoria:** `UVP_PROG.bountyPhases`
> (`03-rules-authority.js`) tem outra escala (Desconhecido, Rumor, Procurado Local,
> Ameaça Regional, Lenda) com cortes diferentes. Este documento usa
> `getCrewPhaseByBounty`, que é a que o documento dos arcos cita. Fica uma escala só.

### 5.1 Posição na página

O motor soma os dois pesos e escolhe o lugar. Fama: Novato 0, Conhecido 1,
Ameaça 2, Nome 3, Lenda 4. Evento: E 0, D 0, C 1, B 1, A 2, S 3, SS 4, SSS 5.

| Soma | Lugar | Tamanho do título | Com cartaz? | Com gravura? |
|---|---|---|---|---|
| 0–1 | **Nota** (rodapé, coluna "Pelos cais") | 1 linha, corpo | Não | Não |
| 2–3 | **Coluna** (meio da página) | Título pequeno + 2 linhas | Miniatura | Não |
| 4–5 | **Destaque** (alto da página, meia largura) | Título médio + subtítulo | Sim | Opcional |
| 6–7 | **Primeira página** (manchete principal) | Título grande, largura toda | Sim, grande | Sim |
| 8–9 | **Edição extra** (folha só com a notícia) | Título em caixa alta, largura toda | Sim | Sim |

Exemplo: bando "Novato do Porto" (0) que derrota um capitão de patrulha rank C (1)
vira **nota**. O mesmo bando, como "Ameaça Regional" (2), derrotando um
vice-almirante rank S (3), vira **destaque**.

### 5.2 Como o rank muda o texto

| Peso do evento | O jornal chama de | Palavras que aparecem |
|---|---|---|
| E–D | "confusão", "briga", "incidente" | local, pequeno, ninguém se feriu |
| C–B | "ataque", "confronto" | Marinha, recompensa, feridos |
| A–S | "batalha", "humilhação" | oficial, base, cartaz novo, ameaça |
| SS–SSS | "catástrofe", "guerra" | Governo, almirante, mares inteiros, edição extra |

### 5.3 Quanto vale um cartaz (faixas de referência)

Faixas para o motor de recompensa escolher um valor inicial pelo rank do pirata.
O valor final segue as fórmulas do jogo (ex.: 6.7 dos arcos); estas faixas só
servem para o cartaz parecer coerente com o mar.

| Rank do pirata | Faixa típica | Mar onde é comum |
|---|---|---|
| E | 100.000 a 1.000.000 B$ | East Blue |
| D | 1.000.000 a 10.000.000 B$ | Blues |
| C | 10.000.000 a 50.000.000 B$ | Blues, entrada da Grand Line |
| B | 50.000.000 a 150.000.000 B$ | Grand Line |
| A | 150.000.000 a 500.000.000 B$ | Grand Line, Novo Mundo |
| S | 500.000.000 a 1.500.000.000 B$ | Novo Mundo |
| SS | 1.500.000.000 a 3.000.000.000 B$ | Novo Mundo |
| SSS | acima de 3.000.000.000 B$ | Imperadores e lendas |

Valores sempre redondos no cartaz: até 10 mi arredonda a 100 mil; acima, a milhão.

---

## 6. Verdade, distorção e propaganda

Cada notícia guarda dois textos. A UI mostra a versão impressa; a versão
verdadeira só aparece no códex se o jogador viu o fato ou confirmou o boato
(`resolveRumorTruth`).

| Campo | Exemplo |
|---|---|
| `verdade` | "O bando tirou 40 civis do porto antes da explosão." |
| `impresso` | "Piratas fogem do porto minutos antes da explosão." |
| `fonte` | `Governo Mundial` |
| `vies` | `encobre` |

**Vieses (o que cada fonte faz com a verdade):**

| `vies` | Quem usa | O que faz | Modelo |
|---|---|---|---|
| `fiel` | Folha do porto | Conta como foi, com erro de detalhe | — |
| `exagera` | Morgans | Dobra números e dá apelido | "dezenas de marinheiros" quando foram cinco |
| `encobre` | Governo | Esconde derrota da Marinha, culpa terceiros | "patrulha recua de forma estratégica" |
| `inverte` | Governo (catástrofe) | Troca vítima e culpado | "piratas fogem" quando o bando salvou gente |
| `acusa` | Panfleto | Aponta quem o Governo protege, às vezes errado | "quem pagou o comodoro?" |

**Regra da derrota da Marinha:** o Boletim do Governo nunca publica uma derrota
com a palavra "derrota". Usa "recuo", "incidente", "operação em andamento". O
Morgans publica a mesma coisa como "vergonha" ou "humilhação". Isso já está na
ideia 25 do código ("Jornal manipulado / propaganda").

---

## 7. Cartaz de procurado

### 7.1 Princípio

O cartaz é o **retrato oficial** do personagem no mundo (Art Bible, seção 5). É um
papel colado em muro de porto: claro, impresso, gasto. Junto com o jornal, é o
único elemento de fundo claro do jogo (Art Bible, seção 7).

**Desenho próprio do jogo.** O cartaz segue a hierarquia comum a cartazes de
recompensa antigos (título, retrato, nome, valor), mas não copia o cartaz de
nenhuma obra: sem palavras em inglês, sem o logotipo de nenhuma organização das
obras, e com o selo próprio do Governo Mundial do jogo (rosa dos ventos partida
em quatro, dentro de um escudo), desenhado no traço do emblema.

### 7.2 Layout

Proporção **5:7** (papel em pé). Referência em 300 × 420 px; no celular, 220 px
de largura mínima.

```
┌──────────────────────────────────┐  borda: 2 px tinta + 6 px de margem de papel
│            PROCURADO             │  1. Título — Cinzel 800, 13% da altura
│  ─────────── ✦ ───────────────   │     fio duplo com ornamento
│  ┌────────────────────────────┐  │
│  │                            │  │  2. Retrato — 4:3, 46% da altura
│  │          retrato           │  │     moldura de 2 px; foto em sépia
│  │                            │  │     (filtro tinta), pode ter "foto errada"
│  └────────────────────────────┘  │
│        VIVO OU MORTO             │  3. Condição — Cinzel 700, caixa alta
│     NOME DO PIRATA               │  4. Nome — Cinzel 800, encolhe para caber
│     "alcunha"                    │  5. Alcunha — Source Serif 4 itálico
│   30.000.000 B$                  │  6. Valor — Cinzel 800, o maior número
│   trinta milhões                 │     por extenso pequeno, Inter
│ [C] East Blue · Bando da Maré  ⚓│  7. Rodapé — selo de rank, mar, bando,
│ Nº BNT-001 · Dia 42      (selo) │     número do cartaz, dia, selo do Governo
└──────────────────────────────────┘
```

| Zona | Conteúdo | Fonte | Cor |
|---|---|---|---|
| Papel | Fundo do cartaz | — | Pergaminho `#EADBB8`, com leve granulado e cantos gastos |
| Tinta | Todo texto e fios | — | `#2A1D0E` (`--uvp-ink`) |
| Título | "PROCURADO" | Cinzel 800, espaçamento 0.12 em | Tinta |
| Retrato | Ilustração do personagem, meio-corpo | — | Sépia; moldura de tinta |
| Condição | "VIVO OU MORTO", "SÓ VIVO" ou outra (7.3) | Cinzel 700 | Tinta; "SÓ VIVO" em Sangue `#C2453A` |
| Nome | Nome público | Cinzel 800 | Tinta |
| Alcunha | Entre aspas | Source Serif 4 itálico | Tinta 80% |
| Valor | Número com `B$` no fim, `tabular-nums` | Cinzel 800 | Tinta |
| Extenso | Valor por extenso | Inter 11–12 px | Tinta 70% |
| Rodapé | Selo de rank (cores da Art Bible), mar, bando, `BNT-###`, dia de emissão | Inter 11 px | Tinta |
| Selo | Selo do Governo Mundial do jogo | SVG | Sangue, carimbado e levemente torto |

**Regras de leitura:** o valor é sempre o maior texto depois do título; o nome
nunca quebra em duas linhas (a fonte encolhe até 70% e, se ainda não couber,
abrevia o sobrenome); a alcunha some se não houver.

### 7.3 Estados do cartaz

| Estado | Quando | Como aparece |
|---|---|---|
| **Vivo ou morto** | Padrão | Condição em tinta |
| **Só vivo** | O Governo quer a pessoa viva (segredo, interrogatório) | Condição em Sangue; jornal comenta o motivo como boato |
| **Novo valor** | Recompensa subiu | Faixa diagonal "NOVO VALOR" no canto e valor antigo riscado pequeno acima do novo |
| **Capturado** | Membro preso | Carimbo "CAPTURADO" em Sangue atravessando o retrato |
| **Recompensa suspensa** | Cargo de Shichibukai ou perdão | Carimbo "SUSPENSA" em tinta; o cartaz fica guardado |
| **Dado como morto** | Boato de morte confirmado pelo Governo | Retrato desbotado e faixa preta "DADO COMO MORTO" (pode ser falso) |
| **Velho** | O cartaz tem mais de 60 dias de jogo sem atualização | Papel mais amarelado, um canto rasgado; só visual |

### 7.4 Erros da Marinha

A trava 17 do código ("Cartaz vivo") já prevê "erro da Marinha". Tipos:

| Erro | Exemplo | Como corrigir |
|---|---|---|
| Foto errada | Retrato de outra pessoa, de costas ou borrado | Some quando o jornal publica foto nova (evento `recompensa-sobe`) |
| Nome errado | "Rui Mão de Sal" vira "Ruy Mãodesal" | O jogador pode corrigir num evento (aparecer em público, se apresentar) |
| Alcunha torta | O Governo dá um apelido que humilha ("o Mentiroso") | Fica: é o Governo que escreve o cartaz |
| Bando errado | Credita o feito a outro bando | Gera atrito com o bando errado (fofoca, rival) |

### 7.5 Variação por região e por rank no cartaz

- **Região:** o papel muda só a cor da luz (Art Bible: "o mundo muda a luz, não a
  marca"). East Blue papel mais claro; Novo Mundo papel mais escuro e gasto; Ilhas
  do Céu papel quase branco. O cartaz do mesmo personagem é o mesmo em todo mar:
  só muda o papel de quem imprimiu.
- **Rank:** o rank aparece só no selo do rodapé, com a cor e a letra da Art Bible.
  Do rank **S** para cima o cartaz ganha **moldura de latão** fina por fora; **SSS**
  ganha moldura dupla. É o único lugar em que o cartaz usa latão.
- **Rank no texto:** o cartaz nunca escreve a palavra "rank". O selo é para o
  jogador; dentro do mundo, ele é o "grau de ameaça" que a Marinha carimba.

### 7.6 Retrato

- Meio-corpo, olhando para a frente ou um pouco de lado, no traço do jogo (Art
  Bible, seção 5). Nunca imagens oficiais das obras.
- A foto do cartaz é tirada **no momento do fato** que gerou a recompensa: o
  capitão sai como estava (ferido, sujo, no meio do golpe). A cada cartaz novo, a
  foto é nova.
- Personagens das obras que têm cartaz usam o mesmo traço do jogo.
- Enquanto não houver retrato, o motor usa a **silhueta** da classe (Capitão,
  Combatente, Navegador...) com um ponto de interrogação, como na arte de
  referência.

---

## 8. Layout do jornal

Referência visual: `design/art/referencias/jornal-e-cartazes.html`.

| Zona | Conteúdo | Fonte |
|---|---|---|
| Cabeçalho | Nome da fonte ("Jornal do Morgans"), edição, dia, mar da edição, preço | Cinzel 800 (nome), Inter (linha de dados) |
| Primeira página | Chapéu + manchete + subtítulo + cartaz ou gravura | Cinzel 700 (título), Source Serif 4 (texto) |
| Colunas | 2 colunas no computador, 1 no celular; notícias tipo "Coluna" | Source Serif 4 17 px |
| Cartazes da semana | Faixa com até 4 cartazes em miniatura | — |
| Pelos cais | Notas de uma linha | Source Serif 4 15 px |
| Rodapé do porto | Preço de 3 produtos no mar da edição | Inter, `tabular-nums` |

Regras:

- Papel pergaminho, tinta `--uvp-ink`. Nada de fonte gótica (Art Bible, seção 9).
- Uma edição tem **no máximo 6 notícias**: 1 manchete, até 3 colunas, até 4 notas
  (as notas contam como 1). O resto fica para a próxima edição.
- Cada notícia tem um botão discreto "Guardar no códex" (fora do papel, na UI).
- Animação de entrega: a folha desdobra em 180 ms; respeita
  `prefers-reduced-motion`.

---

## 9. Formato dos dados para o motor

Formato proposto para cada notícia, compatível com o que `state.morgansNews` já
guarda (`day`, `scope`, `source`, `headline`, `deliveryDay`, `originSea`):

```js
{
  id: 'NEWS-D0001',
  day: 42,                     // dia do fato
  deliveryDay: 45,             // dia em que chega ao jogador
  scope: 'acumulando',         // 'acumulando' | 'entregue'
  source: 'Jornal do Morgans', // seção 2
  originSea: 'East Blue',
  tipo: 'vitoria-marinha',     // id da seção 3
  vies: 'exagera',             // seção 6
  peso: 5,                     // fama + evento (seção 5.1)
  lugar: 'destaque',           // nota | coluna | destaque | primeira | extra
  chapeu: 'MARINHA',
  headline: 'Vergonha em Pedra Branca: patrulha derrotada por novatos',
  subtitulo: 'Capitão de patrulha volta ao posto sem a espada; Marinha promete resposta.',
  verdade: 'O bando derrotou um capitão de patrulha e cinco marinheiros no cais.',
  cartazes: ['BNT-001'],       // cartazes citados
  envolvidos: ['crew:capitao', 'npc:NPC-D014']
}
```

E para cada cartaz (id `BNT-###`, já previsto em 7.2 do documento dos arcos):

```js
{
  id: 'BNT-001',
  alvo: 'crew:capitao',
  nomeImpresso: 'Rui "Mão de Sal"',  // pode ter erro (7.4)
  alcunha: 'Mão de Sal',
  valor: 30000000,
  valorAntigo: null,
  condicao: 'vivo-ou-morto',         // vivo-ou-morto | so-vivo
  estado: 'ativo',                   // ativo | capturado | suspensa | morto
  erro: null,                        // foto | nome | bando | null
  rank: 'C',
  mar: 'East Blue',
  bando: 'Bando da Maré',
  diaEmissao: 42,
  retrato: 'retrato-crew-capitao-042.webp'
}
```

Os modelos de manchete, região, viés e faixas de valor estão em
[`jornal-e-cartazes.modelos.json`](jornal-e-cartazes.modelos.json).

---

## 10. Critérios de aceite (para quando o motor existir)

- [ ] Toda notícia tem `source`, `tipo` e `vies`; nenhuma manchete contém as
      palavras proibidas da regra 1.
- [ ] Uma edição nunca passa de 6 notícias, e pelo menos metade não é sobre o bando.
- [ ] A mesma vitória sobre a Marinha gera manchetes diferentes no Morgans e no
      Boletim do Governo; o Governo não usa "derrota".
- [ ] Recompensa abaixo de 100.000.000 B$ não vira manchete no Novo Mundo.
- [ ] Todo valor aparece como `30.000.000 B$`.
- [ ] O cartaz cabe em 220 px de largura sem quebrar o nome, e o valor é o maior
      texto depois do título.
- [ ] Cartaz de rank S ou acima tem moldura de latão; o selo mostra a letra.
- [ ] Na catástrofe do arco 5, a manchete do Governo sai no ato 3 e cita pelo
      menos um fato real do jogador distorcido.
- [ ] Captura e soltura trocam o estado do cartaz sem criar cartaz novo.
