# ADR-0020: Raça na criação e elementos na luta

- **Status:** Accepted (2026-12-29)
- **Contexto:** o códex já tinha 13 raças (84 desde 30/12) e o elemento de parte das técnicas, e o jogo não usava nenhum dos dois direito: todo capitão era
  humano, e o elemento só contava contra corpo de Logia. O Jhon pediu raça na criação, com traços pequenos de corpo e de vida, e fraqueza por
  elemento na luta, com lugar e tempo pesando. GDD em `design/gdd/raca-e-elementos.md`.

## Decisões

1. **O texto fica no códex, a regra fica numa tabela por código.** `scripts/codex/racas-regras.mjs` e `elementos-regras.mjs` ligam cada
   código do códex a uma regra, como já era com as técnicas (ADR-0017). Raça nova no códex, ou código que sumiu, para o `npm run codex`.
2. **Raça é corpo.** Vida (no máximo 6% a mais ou a menos), esquiva, fôlego, nado, visão, fome, preço de loja e primeira impressão de
   alguns ofícios. Nenhum campo mexe em poder, treino, maestria ou potencial. O humano é neutro e vale para quem não escolhe.
3. **A raça entra pela mesma conta do lugar e do tempo** (`battleMods`), para não haver uma segunda pilha de bônus na luta.
4. **O elemento só multiplica: ×1,25 ou ×0,75.** Quem decide se o golpe encosta continua sendo `POWER_NATURE_MATRIX`. Lugar e tempo somados
   ficam entre ×0,7 e ×1,3. O golpe do inimigo continua preso ao teto da rodada.
5. **Uma tabela só** (`ELEMENT_TABLE`, em 02) no lugar do ciclo de cinco (`POWER_ELEMENT_CYCLE`), montada como tabela de tipos (pedido do
   Jhon em 30/12): cada elemento diz em quem fere mais (`strong`) e quem aguenta o golpe dele (`resisted`). Não é espelho: água fere fogo e
   também aguenta fogo; gelo fere vento, água e terra, mas apanha de fogo e raio. Luz e sombra ferem mais uma à outra. Nunca zera.
6. **O elemento do capitão é o do caminho dele**, e o da fruta quando ele come uma Logia. O do inimigo sai do caminho sorteado para ele ou da
   fruta dele, sem dado novo no save.
7. **Só quem observa fica sabendo.** O elemento do inimigo aparece na mesma leitura que mostra o jeito de lutar dele. O que o lugar e o tempo
   fazem com cada elemento é visível para todos.
8. **Fruta sem elemento no códex não ganha um pelo nome.** O palpite antigo por palavra foi tirado.

## Consequências

- O save ganha `captainCanon.race` e `captainCanon.element`. Save antigo vira humano e sem elemento, e código de raça estranho também.
- O pedido de imagem e o do narrador levam o corpo da raça. A chave da imagem do capitão humano não muda, então nenhuma imagem pronta se perde.
- A ficha passou a dizer o nome da cultura do poder, e não o da obra (`systemCultureName`).
- Testes: `scripts/test-raca-e-elementos.mjs` (RE_ONLY=ID; RE_SHOTS=pasta grava as imagens).
