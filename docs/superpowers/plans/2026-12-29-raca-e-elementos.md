# Raça na criação e elementos na luta: plano

> Executado na própria frente, tarefa por tarefa, em 2026-12-29. Branch `claude-code/raca-e-elementos`.

**Goal:** o capitão nasce com uma raça do códex, com traços pequenos de corpo e de vida, e cada golpe passa a ter um elemento que o
inimigo, o lugar e o tempo podem aguentar melhor ou pior.

**Architecture:** o texto vem do códex; as regras ficam em tabelas por código em `scripts/codex/` (`racas-regras.mjs`,
`elementos-regras.mjs`), e `npm run codex` para com erro se um lado mudar sem o outro. As contas puras ficam em 02, a luta em
`UVP_COMBAT_RESOLVER` (11), a prosa em 07 e a tela em 08. No save entram dois campos: `captainCanon.race` e `captainCanon.element`.

**Tech Stack:** JavaScript do jogo, gerador do códex em Node, testes em VM e Chromium.

**Spec:** pedido do Jhon de 2026-12-29 (oito pontos, "Raça na criação e elementos na luta"); ADR 0020; `design/gdd/raca-e-elementos.md`.

## Global Constraints

- Raça só mexe em corpo e vida. Nada de dom de nascença, sangue especial, herança ou escolhido. Humano é neutro.
- Elementos: fogo, agua, gelo, raio, vento, terra, luz, sombra. Sem elemento claro no códex: nenhum.
- Nenhum elemento zera golpe. Quem decide se o golpe encosta continua sendo a natureza da energia (`POWER_NATURE_MATRIX`).
- O jogo nunca rola dado para o capitão. A IA só escreve prosa. Nenhum nome de obra na tela.
- Nada em `docs/lore/`, `docs/antigravity-status.md`, workflows, Vercel. O que falta no códex vai na descrição do PR.
- Save antigo abre: capitão humano e sem elemento.

## Review Focus

- Código de raça que não existe mais, ou lixo no campo do save: vale humano, sem erro.
- Raça que nada bem e depois come uma fruta: perde a vantagem na água.
- Luta salva no meio antes desta versão: a rodada seguinte abre, com elemento calculado na hora.
- Reforço e fraqueza juntos (luz contra sombra, de noite, com fraqueza do corpo): o golpe do inimigo respeita o teto da rodada.
- Tela de criação com 13 raças em 390 px: começa sem abrir a lista, e a escolha não apaga o nome já escrito.

## Tasks

- [x] **1. Códex das raças.** `montarRacas({textos}) -> {racas, problemas}`; coleção `RACAS` com `id, name, look, good, bad, rules` na
  abertura e `body, world` no pacote `mundo`. RE-01.
- [x] **2. Raça no motor.** `captainRace()`, `raceSkies/raceGround`, vida, fôlego, água, comida, preço, primeira impressão, falas de
  porto. RE-02 a RE-06.
- [x] **3. Raça na tela.** Bloco "Raça" na criação, ficha, pedido de imagem, contexto do narrador. RE-07, RE-08.
- [x] **4. Códex dos elementos.** `elementos-regras.mjs` para técnicas dos caminhos e frutas; `tecnicas-regras.mjs` aceita gelo, luz e
  sombra. RE-09.
- [x] **5. Elementos no motor.** `ELEMENT_TABLE`, `elementEdge(atk, def)`, `techElement(tech)`, `mods.elements` em lugar e tempo, elemento do
  inimigo e do capitão nos dois sentidos da rodada. RE-10 a RE-14.
- [x] **6. Elementos na tela.** Quadro ao observar, dica na técnica, frases da cena, tabela em "Quem afeta quem". RE-15, RE-16.
- [x] **7. Equilíbrio, saves e navegador.** Simulação por raça, saves antigos, criação e luta em 390 x 844 com captura.
- [x] **8. Registro.** ADR, GDD, CHANGELOG, PROGRESSO, hashes, `npm test`, tipos, build, PR.
