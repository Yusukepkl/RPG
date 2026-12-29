# GDD: Poder por cultura

**Status:** implementado (2026-12-23). ADR: `docs/architecture/adr-0012-poder-por-cultura.md`.
Mundo (nomes, resumos, sinais, preços em prosa) no códex único; números e regras em `public/js/02`.

## 1. Visão geral

Cada uma das 12 culturas tem um sistema de poder. Dentro dele o capitão segue uma **via** (categoria de Nen, dom
mutante, elemento, estilo de respiração, tipo de lâmina). A via decide quais técnicas ele tem. Os cinco estágios têm
nome próprio em cada cultura e os três últimos pedem uma **virada**, não só treino. Dom de nascença, talento e pacto
são raros de verdade e têm preço.

## 2. Fantasia do jogador

Dois capitães com o mesmo poder não jogam igual. Ninguém tem tudo. Descobrir um dom raro é acontecimento da campanha,
não opção de menu.

## 3. Regras

1. **Criação.** Uma afinidade (e uma fruta, se quiser). Da afinidade saem três vias sorteadas pelo peso da raridade,
   sempre com pelo menos uma comum. O jogador escolhe uma. Não há novo sorteio de vias.
2. **Técnicas.** Núcleo do sistema (de todos) + técnicas da via. Técnica citada em `uses` de uma via ou em `grants` de um
   pacto é exclusiva dela.
3. **Segunda via.** No estágio 4, só nos sistemas que se aprendem (`learnable`): a técnica dela chega um estágio depois e
   custa mais. Quem nasce com o poder (mana, dom mutante, feitiçaria, reiatsu) não troca nem soma via.
4. **Virada.** O domínio para um ponto antes dos estágios 3, 4 e 5 até acontecer um dos feitos da cultura: vencer alguém
   forte usando o poder, forçar além do limite, treinar com quem sabe. Treinar sozinho muitas vezes também abre: a
   virada nunca trava a campanha.
5. **Talento.** Sorteado pela semente, escondido: comum, talentoso, prodígio, geracional. Muda a velocidade do domínio;
   o geracional passa a primeira virada sem feito. A história dá sinais, a tela não mostra número.
6. **Dom de nascença.** Uma via lendária por cultura, com chance ínfima na semente, que desperta na virada do estágio 3.
   Arsenal e Ferro Negro não têm: os textos dizem que nascem do ofício.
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
- Nenhum capitão tem Conquistador, Anti-Magia, Ômega ou dois dons mutantes sem dom de nascença ou pacto.
- Em 20 mil sementes: geracional perto de 0,5%, dom de nascença perto de 0,4%.
- Toda virada abre só com treino solitário.
- Nenhuma frase nova mostra número, rank ou código.
