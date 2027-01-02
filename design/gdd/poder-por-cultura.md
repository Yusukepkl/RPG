# GDD: Poder por cultura

**Status:** implementado (2026-12-23). ADR: `docs/architecture/adr-0012-poder-por-cultura.md`.
Mundo (nomes, resumos, sinais, preços em prosa) no códex único; números e regras em `public/js/02`.

## 1. Visão geral

Cada uma das 12 culturas tem um sistema de poder. Dentro dele o capitão segue uma **via** (categoria de Nen, dom
mutante, elemento, estilo de respiração, tipo de lâmina). A via decide quais técnicas ele tem. Os cinco estágios têm
nome próprio em cada cultura e cada um, do segundo em diante, fica atrás de um **muro**: só passa com um feito grande ou com um mestre.
Ninguém nasce com dom (ADR-0021). Pacto é raro de verdade e tem preço.

## 2. Fantasia do jogador

Dois capitães com o mesmo poder não jogam igual. Ninguém tem tudo, e ninguém começa na frente.

## 3. Regras

1. **Criação.** Uma afinidade (e uma fruta, se quiser). Da afinidade saem três vias sorteadas pelo peso da raridade,
   sempre com pelo menos uma comum. O jogador escolhe uma. Não há novo sorteio de vias.
2. **Técnicas.** Núcleo do sistema (de todos) + técnicas da via. Técnica citada em `uses` de uma via ou em `grants` de um
   pacto é exclusiva dela.
3. **Segunda via.** No estágio 4, só nos sistemas que se aprendem (`learnable`): a técnica dela chega um estágio depois e
   custa mais. Quem nasce com o poder (mana, dom mutante, feitiçaria, reiatsu) não troca nem soma via.
4. **Muro de estágio.** O domínio para um ponto antes dos estágios 2, 3, 4 e 5 até acontecer um feito: vencer, usando o poder, alguém de rank D, C, B ou A
   para cima; no quarto, também forçar o limite contra alguém assim; ou ter 3, 6, 10 ou 16 dias de aula com quem está acima, já no muro.
   Treinar sozinho nunca abre. A fruta tem o mesmo muro, e só quem comeu uma ensina.
5. **Talento.** Campanha nova é sempre comum. Um save antigo com outro talento continua com ele.
6. **Dom de nascença.** Campanha nova não tem. Um save antigo que já tinha um continua com ele.
7. **Pacto.** Um por cultura e um por capitão. Só aparece no desespero (ferido, exausto) e raramente. Dá uma técnica e um
   passo de eixo, e cobra para sempre um passo de outro eixo e parte da reserva de energia.
8. **Quem afeta quem.** Segue a natureza da energia. Gente de carne que usa maldição sente o golpe comum em parte; só a
   entidade amaldiçoada não sente. Forja solar (Respiração) fere a entidade por inteiro.
9. **Anulações com nome.** Kairouseki e água parada acima do joelho desligam a fruta (chuva e água corrente, não). A Fruta
   das Trevas desliga outra fruta no toque. Fruta desligada tira o corpo de elemento. Zetsu só fecha a própria aura.
   Nada anula tudo.
10. **Técnica que não é ataque tem efeito.** Perceber, mover-se e prender abrem a guarda; defesa poupa fôlego; cura fecha
    ferida que não é permanente; reparo conserta a arma.
11. **Na cena.** Quem enfrenta alguém escolhe entre o golpe comum e a técnica. Contra corpo de elemento, dá para
    arrastar a briga para a água: a fruta dos dois lados se apaga.
12. **Pessoas.** Toda pessoa com afinidade tem via (as conhecidas pela entrada da via no códex, as outras pelo nome). As 23
    pessoas comuns com poder nos textos têm afinidade, estágio 1 e um dom miúdo, e continuam civis.
13. **Técnicas da cultura.** As 24 de cada cultura se dividem entre os caminhos dela (de 4 a 12 por caminho). Abrem uma por
    vez, com treino e uso, nunca todas na subida de estágio. A criação mostra as primeiras que cada caminho ensina, a ficha
    mostra as aprendidas e a próxima, e a cena conta o que se vê quando uma acontece.

14. **Regras próprias de cada cultura (Bloco 6, PR 417, ADR-0042).** Números no motor para Dial, Senjutsu, Energia Reversa, Cortina e Domínio,
    Restrição Celeste, espírito elemental, Kidō, Bankai partida, voto, Zetsu e En, glicínia e Marca Solar, Semente Verde, Automail e
    Alcahestria, Escala Ômega, Darkin e eco Hextec. Nenhuma anula tudo. **Ainda não chegam à partida:** falta a cena ou a luta chamar.
15. **Petricita** segura só mana. Fruta se segura com Kairouseki.

## 4. Fórmulas

- Domínio ganho = base × talento × rank da fruta × mestre (1,25 com mestre). Limiares: 60, 180, 400, 800.
- Reserva = energia do estágio × (1 − corte do pacto).
- Técnica da segunda via: estágio + 1, custo × 1,25.
- Técnica da cultura: a k-ésima de n no estágio abre em início + k / (n + 1) × tamanho do estágio; no último estágio, de 100 em
  100. No segundo caminho e no dom de nascença, nunca antes de 40 pontos entre uma e outra.
- Força da técnica da cultura: ataque de 12 (estágio 1) a 31 (SSS). Custo de 10, 14, 18, 24 e 32, menor para o que não é ataque.
- Dano de energia = poder × (1 + 0,1 por estágio acima de 1) × natureza × lesão × choque de ranks. Acerto garantido
  ignora o choque de ranks.

## 5. Casos de borda

- Save antigo: recebe a via comum padrão e guarda em `learnedExtra` tudo o que já usava.
- Domínio acima do limiar por save ou teste vale: o estágio sai sempre do domínio.
- Técnica de via alheia é recusada com motivo, como a de outro sistema.
- Fruta desligada na água vale também para o capitão que comeu uma.

## 6. Dependências

Códex único (ADR 0009 do códex, `npm run codex`), combate (11), diretor de cenas (07), banco de pessoas (02),
laços das culturas (ADR 0010).

## 7. Ajustes

`POWER_PATH_RULES`, `POWER_POTENTIAL`, `POWER_GATES`, `POWER_KIND_EFFECTS`, `POWER_PACT_RULES`, `CULTURE_TECH_RULES` e
`POWER_TUNING.balanceTargets`, todos em `public/js/02`.

## 8. Critérios de aceite

- Cada par (sistema, via) fica dentro de 1,6× dos outros no mesmo estágio e nos golpes por estágio de `balanceTargets`.
- Nenhum capitão tem Conquistador, Anti-Magia, Ômega ou dois dons mutantes sem pacto.
- Em campanha nova, nenhuma semente dá talento acima do comum nem dom de nascença.
- Nenhum muro abre só com treino solitário, e todo muro abre com aulas de um mestre.
- Nenhuma frase nova mostra número, rank ou código.
