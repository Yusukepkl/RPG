# ADR-0010: As 12 culturas com história própria

- **Status:** Accepted (2026-12-23)
- **Contexto:** item 1 da fila do `PROGRESSO.md`. Plano em `docs/superpowers/plans/2026-12-23-culturas-na-historia.md`;
  números e formato dos dados em `design/gdd/culturas-na-historia.md`. Depende do ADR-0003 (mundo vivo) e do ADR-0008
  (arcos sem trilho). Sem dependência nova.

## Contexto

Só o bando do Chapéu de Palha tinha marcos no relógio do mundo. As outras 11 culturas eram etiqueta de ilha e de
personagem. Os textos de `docs/lore/codex/` dão tema, elenco e lugar, mas vários marcos seguiam de perto arcos
famosos e supunham sempre o mesmo fim do marco anterior.

## Decisão

1. **O mundo resolve sem o capitão.** São 66 marcos (6 para cada cultura fora os Corsários), com dia e ilha tirados
   da semente (`cultureSchedule`, função pura). Os Corsários continuam com os marcos do Chapéu de Palha.
2. **Três fins por marco, e o ato do capitão pesa.** `cultureOutcomeWeights` soma ato, fim anterior e falta da figura
   principal. Nenhum fim é garantido nem impossível. Com o Chapéu de Palha o resultado continua fixo.
3. **Preço numa tabela só.** `CULTURE_COSTS` escreve o preço na escolha e cobra depois. Quem não pode pagar não vê a opção.
4. **Laço com cada cultura** (−5 a +5), que só atos mudam. Os 66 laços entre culturas espalham o efeito de ajudar.
5. **Morto fica morto.** Figura morta, no bando ou fora de cena vira "quem ficou no lugar de" no texto.
6. **Eventos e festas pelo passo da cena**, com folga e sem repetir evento. Festa tem calendário.
7. **Pessoas comuns no mesmo banco de NPCs** (`common: true`), fora dos boatos e das aparições raras. Pessoa comum que
   tem poder nos textos entra sem poder até o pacote de poderes.
8. **O texto mora no códex único.** Marcos, eventos, festas e pessoas são coleções do códex, só do mestre no caso dos
   marcos e eventos, para o narrador e a tela não contarem o fim antes. No código ficam regras, preços e pesos.
9. **Um motor, `UVP_CULTURE_ENGINE` (11), dono de `enginesV6.cultures`.** Telas leem só `view()`, que mostra apenas o que
   já chegou ao navio.

## Alternativas recusadas

- **Levar os marcos como vieram:** repetiam arcos das obras. Mudaram causa, virada e fim.
- **Resultado fixo para as culturas:** o capitão não teria motivo para ir até lá.
- **Encadear só pelo fim padrão:** o marco seguinte contradiria o anterior. O texto `antes` cobre os outros fins.
- **Um motor por cultura:** 12 cópias da mesma regra.

## Consequências

- Save antigo abre igual: marco com dia já passado vira memória, sem notícia nem efeito.
- Ilha destruída passa o marco para outra da mesma região. Na crise do arco 5 a crise manda.
- Cultura amiga ajuda no arco 5: poupa casco na fuga e dá uma pista da verdade.
- Ficam para depois: itens das culturas, `poder-em-cena` e a história das ilhas do atlas que não estão no código.
- Testes em `scripts/test-culturas.mjs`.
