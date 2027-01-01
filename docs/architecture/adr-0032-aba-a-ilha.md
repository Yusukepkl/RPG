# ADR-0032: A aba "A ilha" joga dali mesmo

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon disse que as coisas da aba não funcionam. Os botões só trocavam de aba, "Explorar este ponto" marcava o lugar de graça e na
  hora, e nada acontecia na história. GDD em `design/gdd/aba-a-ilha.md`; plano em `docs/superpowers/plans/2027-01-01-aba-a-ilha.md`.

## Decisões

1. **O que gasta tempo na aba é uma cena da Aventura.** `walkByScene` (08) fecha a cena de agora com a ação do motor e abre a Aventura no resultado. É o
   mesmo caminho de zarpar pelo mapa (ADR 0031).
2. **Um motor só para andar pela ilha.** `UVP_VOYAGE_ENGINE.visitPlace` (11) grava a ida, apresenta uma pessoa na primeira vez e conta uma novidade por
   dia, conforme o tipo do lugar. A ação é `visit_place`, e `WORLD_SCENE_ACTIONS.visit_place` (07) só escreve a prosa.
3. **A novidade sai da própria ilha:** conflito, boato e autoridade do atlas, tempo de amanhã e casco do navio. Nada é inventado na tela.
4. **Lugar tem consequência.** O beco pode levar dinheiro, e quem é procurado é notado onde mora a autoridade (`PLACE_VISIT` em 02).
5. **As escolhas da cena têm um desenho só.** `choiceHtml` e `playOption` (08) servem a Aventura e a aba.
6. **Com luta, cela ou momento de arco aberto, a aba não oferece passeio.** Mostra só a volta para a Aventura.
7. **Lugar que o bando não viu aparece pelo tipo** ("uma taverna"), sem o nome.
8. **No mar, a aba fala do mar:** sem lugares da ilha, com quem está à vista.
9. **O gesto do rival fica o mesmo o dia todo.** No dia do duelo, capitão ferido não recebe outro convite no lugar, porque a opção trocava de
   assunto quando a vida subia.

## Save antigo

`discoveredPlacesByIsland` ganhou só o campo opcional `metDay`. Os lugares mantêm os ids. O nome perdeu a sobra "de <primeira palavra da ilha>", e
o nome é sempre derivado do id, então nada guardado muda.

## Alternativas recusadas

- **Abrir o resultado numa janela da aba:** a história ficaria em dois lugares.
- **Manter a exploração de graça:** o jogador conheceria a ilha inteira sem o dia andar.
