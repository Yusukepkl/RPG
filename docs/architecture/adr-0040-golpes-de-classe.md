# ADR-0040: Golpes de classe e subclasse (árvore de talentos, parte 4)

- **Status:** Accepted (2027-01-01)
- **Contexto:** pedido do Jhon de 01/01: golpes e talentos também para classes e subclasses; o bando age sozinho, e cada tripulante mostra os golpes
  dele na ficha, dentro e fora da luta. GDD em `design/gdd/golpes-de-classe.md`.

## Decisões

1. **Golpe abre com talento.** `CLASS_MOVES` (02) tem 30 golpes, cada um com o talento da árvore que abre (`talent`): dois de Capitão, dois por
   subclasse de Capitão e dois por classe do bando (no primeiro e no terceiro talento). A árvore diz qual golpe cada talento abre.
2. **Capitão:** galho "Classe e subclasse" no menu da luta (ADR 0037) e no bloco Golpes. Quem já escolheu uma subclasse vê só os golpes dela e os de
   Capitão. Código `CLS-…`; `baseMove` aceita só o que abriu.
3. **Bando sozinho:** quando o tripulante decide bater, ele usa um dos golpes abertos da classe ou da fruta (reforço fica de fora), em rodízio pela
   rodada, sem sorteio. O golpe muda a força, põe status ou degrau no inimigo e dá a frase da cena. A chance do efeito sai do sorteio dos efeitos
   (`fxRnd`), para o resto da rodada seguir igual. Tripulante sem talento bate como antes.
4. **Ficha do tripulante:** `crewMoveBook` lista os golpes da classe (com o talento que falta) e os da fruta (com o estágio que falta).

## Testes

`scripts/test-golpes-de-classe.mjs` (7, `GC_ONLY=ID`).
