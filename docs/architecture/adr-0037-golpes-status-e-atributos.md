# ADR-0037: Golpes, status e atributos na luta (árvore de talentos, parte 1)

- **Status:** Accepted (2027-01-01)
- **Contexto:** pedido do Jhon de 01/01: a luta no jeito de Pokémon, Dragon Quest, Honkai e Baldur's Gate, sem perder as rodadas simultâneas, a ação
  livre, a conversa, a fuga com custo e o mundo em tempo real. Ele aprovou começar sem a ação bônus do Baldur's Gate e pediu que o menu mostre todos os
  golpes aprendidos, sem limite de quatro. GDD em `design/gdd/golpes-e-status.md`.

## Decisões

1. **O menu é a mesma ação de golpe.** O botão manda `{ type: 'combat', moveId }` (golpe de rua ou de arma) ou `{ powerTechniqueId }` (técnica da
   ficha). A rodada continua sendo `UVP_COMBAT_RESOLVER.exchange`; nada de tela nova decide regra.
2. **Sem sorteio no que o capitão tenta.** O acerto é uma força contra `MOVE_RULES.needs` (50), como a conversa e a ação livre: acerto de base do golpe,
   menos a velocidade que o alvo tem a mais, mais o foco, menos a cegueira. Abaixo da marca o golpe só roça: metade da força e nenhum efeito. A tela
   mostra o número e diz "vai roçar" antes do toque.
3. **O inimigo continua sorteado** pela semente da rodada. O golpe forte dele, com elemento, tem 25% de deixar o status do elemento (fogo queima, gelo
   congela, raio atordoa, água encharca, sombra cega). A semente dos status é separada da semente da rodada.
4. **Status vivem na luta** (`fight.fx`), e acabam com ela. Dor por rodada nunca derruba (para em 1). Perder a vez vale uma rodada e depois descansa
   duas. Chefe fica com metade do tempo. Quem é do elemento não pega o status dele. Status que pegou nesta rodada só conta a partir da próxima.
5. **Atributos sobem e descem por degraus** (`fight.st`), de −2 a +2: força e defesa mudam o golpe, velocidade muda a ordem da rodada, foco muda o acerto.
6. **Barra do especial** (`fight.gauge`) enche com o que o capitão tira e com o que ele leva, e mais um pouco quando acerta o elemento fraco. Cheia,
   libera o Golpe Especial, que passa pela guarda. O especial gasta a barra inteira.
7. **Ponto fraco quebra a guarda:** golpe de elemento que fere mais gasta a guarda do inimigo 1,5 vez.
8. **Golpes de rua e de arma** (`BASE_MOVES`): oito de corpo para todo mundo e um por tipo de arma (lâmina, disparo), pelo nome da peça da mão. As
   partes seguintes somam golpes de fruta, classe, subclasse, raça e da árvore de talentos na mesma lista.
9. **Estado opcional:** `fight.fx`, `fight.st` e `fight.gauge` entram vazios numa luta aberta de save antigo (`fightFx`).

## Peso da primeira tela

A frente somou uns 29 KB de código. Para caber (e sobrar para as próximas partes), a história, a aparência, os traços e o registro das 376 frutas
passaram para o pacote `mundo` (campos de `FRUITS_CATALOG` em `PACOTES`), que chega logo depois da abertura. A abertura caiu de 5,60 MB para 5,39 MB.
O pacote devolve sem campo a ficha que não tinha o campo (null apaga o vazio da abertura), e o CU-02 compara as fichas sem contar a ordem dos campos.

## Testes

`scripts/test-golpes-e-status.mjs` (13, `GS_ONLY=ID`).
