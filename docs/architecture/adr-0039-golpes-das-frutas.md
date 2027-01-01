# ADR-0039: Golpes das frutas (árvore de talentos, parte 3)

- **Status:** Accepted (2027-01-01)
- **Contexto:** pedido do Jhon de 01/01: golpes que façam sentido com cada fruta, "nada de nomes estranhos", no menu da luta com tudo o que o
  capitão aprende na campanha, e os golpes de cada tripulante à vista na ficha. GDD em `design/gdd/golpes-das-frutas.md`.

## Decisões

1. **Os golpes moram no códex.** `scripts/codex/golpes-frutas.mjs` monta a coleção `GOLPES_FRUTAS` (um registro por fruta do `FRUITS_CATALOG`, na
   mesma ordem) e o gerador põe a coleção no pacote `mundo`, que o jogo já espera antes de qualquer motor rodar. A primeira tela não cresce.
2. **Três jeitos de montar.** Fera (Zoan), pelo bicho do nome; elemento, pelo elemento da fruta; e uma lista escrita à mão para cada fruta de efeito
   (Borracha, Operação, Linha, Tempo…). Fruta sem golpes, ou lista sem fruta, é problema do códex e para o `npm run codex`.
3. **O elemento é o do códex** (`FRUITS_CATALOG.element`, com `elementos-regras.mjs`). O nome da fruta só escolhe o jeito dos golpes quando o códex
   não dá elemento: Fumaça tem Véu de Fumaça, que cega, e o golpe fica sem elemento.
4. **Cinco golpes, um por estágio de domínio da fruta** (Desperto a Lendário). O menu mostra os abertos e o próximo fechado, com o estágio que falta.
5. **O golpe é um golpe de menu** (ADR 0037): mesmo acerto sem sorteio, fôlego, status, degrau e barra do especial. Código `FRT-NNNN-K`; `baseMove`
   aceita o da fruta só quando ele já abriu. O elemento do golpe entra pela tabela de fraquezas no soco (`elementEdge`, lugar, status e talento), e
   acertar o elemento fraco quebra a guarda como a técnica.
6. **Fora da luta:** `moveBook` (aba Capitão, bloco Golpes) e `crewMoveBook` (ficha do tripulante que comeu fruta). Só leitura. O bando ainda bate com
   o golpe de sempre; usar os próprios golpes na luta chega com a parte 4.

## Testes

`scripts/test-golpes-das-frutas.mjs` (8, `GF_ONLY=ID`).
