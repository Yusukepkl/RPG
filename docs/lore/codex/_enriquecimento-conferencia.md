# Conferência do Enriquecimento das 12 Culturas (Lotes 01 a 72)

Relatório consolidado dos 72 lotes de enriquecimento do códex de **Uma Vida de Pirata**: **70 PRs entregues** e **2 lotes pulados** conforme instrução (`05` e `11`), somando **4.789 novas entradas originais** (`original: sim`, sem `<!-- dados -->`) e **282 linhas de `**Aparência:**`** preenchidas em fichas existentes.

## 1. Resumo por cultura

| Slug | Cultura | Raças (A) | Aparências (A) | Personagens (B) | Criaturas (C) | Itens (D) | Técnicas (E) | Facções / Mistérios / Eventos (F) | Entradas novas | Raças criadas |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `corsarios` | Corsários (One Piece) | 7 | 39 | 100 | 60 | 80 | 0 (pulado: lote 05) | 12 / 10 / 6 (28) | **275** | Humanos, Coralinos, Alados de Barlavento, Pelamares, Gigantes das Correntes, Frestantes, Vergueiros |
| `clas-de-selos` | Clãs de Selos (Naruto) | 6 | 25 | 100 | 60 | 80 | 0 (pulado: lote 11) | 12 / 10 / 6 (28) | **274** | Humanos das Pontes, Brumanos, Casulinos, Argilenses, Anilados, Garapenos |
| `serras-da-respiracao` | Serras da Respiração (Demon Slayer) | 6 | 24 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos das Serras, Basaltinos, Breunos, Cristeiros, Cedrinos, Brasados |
| `atois-dos-despertos` | Atóis dos Despertos (X-Men / Marvel) | 6 | 24 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Atóis, Nacarados, Grotenses, Courinos, Ferrinos, Mudantes |
| `ilhas-templo-ki` | Ilhas-Templo de Ki (Dragon Ball) | 6 | 21 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Templos, Verdantes, Caudanos, Buzianos, Pulsanos, Fauninos |
| `dojos-lamina-espiritual` | Dojôs da Lâmina Espiritual (Bleach) | 6 | 22 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Dojôs, Gessanos, Salitrinos, Tencinos, Limalhos, Vadeiros |
| `oficinas-da-troca` | Oficinas da Troca (Fullmetal Alchemist) | 6 | 23 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos das Oficinas, Ocrenos, Latonados, Calcinos, Enxertados, Juncanos |
| `guildas-de-cacadores` | Guildas de Caçadores (Hunter x Hunter) | 6 | 22 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos das Guildas, Quitinosos, Carmínios, Dobrinos, Copinos, Manguinos |
| `conventos-de-barreiras` | Conventos de Barreiras (Jujutsu) | 6 | 22 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Conventos, Cerrenos, Cantarinos, Lacrinos, Liminos, Alcatrinos |
| `portos-de-detetives` | Portos de Detetives (DC / Vertigo) | 6 | 21 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Portos, Noitinos, Lajinos, Drenanos, Fuliginos, Diquenses |
| `reinos-de-grimorios` | Reinos de Grimórios (Black Clover) | 6 | 20 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos dos Grimórios, Folhanos, Broquinos, Seivados, Gizenos, Turfenses |
| `fortalezas-ferro-negro` | Fortalezas do Ferro Negro (Berserk) | 6 | 19 | 100 | 60 | 80 | 150 | 12 / 10 / 6 (28) | **424** | Humanos das Fortalezas, Folinos, Alvenos, Dunanos, Musguinos, Cornados |
| **TOTAL** | **12 culturas** | **73** | **282** | **1200** | **720** | **960** | **1500** | **144 / 120 / 72 (336)** | **4789** | **—** |

## 2. Lotes pulados e lotes incompletos

- **Lotes pulados conforme instrução (2):**
  - **Lote 05** (`corsarios`, Tipo E): pulado — Corsários já possui centenas de técnicas próprias no códex.
  - **Lote 11** (`clas-de-selos`, Tipo E): pulado — Clãs de Selos já possui centenas de jutsus próprios no códex.
- **Lotes incompletos (0):** nenhum lote ficou incompleto. Todos os **70 PRs** atingiram 100% da meta do tipo correspondente e passaram em `npm run codex`, `test-codex-unico.mjs` (8/8), `test-baseline-characterization.mjs verify` e nas suítes específicas (`test-items.mjs` 10/10 nos lotes D, `test-tecnicas-das-culturas.mjs` 16/16 nos lotes E, `test-culturas.mjs` 27/27 nos lotes F e `RE-01` em `test-raca-e-elementos.mjs` 1/1 nos lotes A pós-PR #308).

## 3. Tabela completa dos 72 lotes

| Lote | Cultura | Tipo | Branch | PR | Conteúdo entregue | Situação no GitHub |
|---|---|---|---|---|---|---|
| 01 | `corsarios` | A — Raças e aparências | `gemini/enr-01` | [#275](https://github.com/Yusukepkl/RPG/pull/275) | 7 raças + 39 aparências | Mesclado na `main` |
| 02 | `corsarios` | B — Personagens | `gemini/enr-02` | [#276](https://github.com/Yusukepkl/RPG/pull/276) | 100 entradas | Mesclado na `main` |
| 03 | `corsarios` | C — Criaturas | `gemini/enr-03` | [#277](https://github.com/Yusukepkl/RPG/pull/277) | 60 entradas | Mesclado na `main` |
| 04 | `corsarios` | D — Itens | `gemini/enr-04` | [#279](https://github.com/Yusukepkl/RPG/pull/279) | 80 entradas | Mesclado na `main` |
| 05 | `corsarios` | E — Técnicas | — | — | — | Pulado conforme pedido (corsarios Lote E pulado conforme pedido) |
| 06 | `corsarios` | F — Facções, mistérios e eventos | `gemini/enr-06` | [#280](https://github.com/Yusukepkl/RPG/pull/280) | 28 entradas | Mesclado na `main` |
| 07 | `clas-de-selos` | A — Raças e aparências | `gemini/enr-07` | [#282](https://github.com/Yusukepkl/RPG/pull/282) | 6 raças + 25 aparências | Mesclado na `main` |
| 08 | `clas-de-selos` | B — Personagens | `gemini/enr-08` | [#283](https://github.com/Yusukepkl/RPG/pull/283) | 100 entradas | Mesclado na `main` |
| 09 | `clas-de-selos` | C — Criaturas | `gemini/enr-09` | [#284](https://github.com/Yusukepkl/RPG/pull/284) | 60 entradas | Mesclado na `main` |
| 10 | `clas-de-selos` | D — Itens | `gemini/enr-10` | [#287](https://github.com/Yusukepkl/RPG/pull/287) | 80 entradas | Mesclado na `main` |
| 11 | `clas-de-selos` | E — Técnicas | — | — | — | Pulado conforme pedido (clas-de-selos Lote E pulado conforme pedido) |
| 12 | `clas-de-selos` | F — Facções, mistérios e eventos | `gemini/enr-12` | [#294](https://github.com/Yusukepkl/RPG/pull/294) | 28 entradas | Mesclado na `main` |
| 13 | `serras-da-respiracao` | A — Raças e aparências | `gemini/enr-13` | [#295](https://github.com/Yusukepkl/RPG/pull/295) | 6 raças + 24 aparências | Mesclado na `main` |
| 14 | `serras-da-respiracao` | B — Personagens | `gemini/enr-14` | [#296](https://github.com/Yusukepkl/RPG/pull/296) | 100 entradas | Mesclado na `main` |
| 15 | `serras-da-respiracao` | C — Criaturas | `gemini/enr-15` | [#297](https://github.com/Yusukepkl/RPG/pull/297) | 60 entradas | Mesclado na `main` |
| 16 | `serras-da-respiracao` | D — Itens | `gemini/enr-16` | [#298](https://github.com/Yusukepkl/RPG/pull/298) | 80 entradas | Mesclado na `main` |
| 17 | `serras-da-respiracao` | E — Técnicas | `gemini/enr-17` | [#299](https://github.com/Yusukepkl/RPG/pull/299) | 150 entradas | Mesclado na `main` |
| 18 | `serras-da-respiracao` | F — Facções, mistérios e eventos | `gemini/enr-18` | [#300](https://github.com/Yusukepkl/RPG/pull/300) | 28 entradas | Mesclado na `main` |
| 19 | `atois-dos-despertos` | A — Raças e aparências | `gemini/enr-19` | [#301](https://github.com/Yusukepkl/RPG/pull/301) | 6 raças + 24 aparências | Mesclado na `main` |
| 20 | `atois-dos-despertos` | B — Personagens | `gemini/enr-20` | [#302](https://github.com/Yusukepkl/RPG/pull/302) | 100 entradas | Mesclado na `main` |
| 21 | `atois-dos-despertos` | C — Criaturas | `gemini/enr-21` | [#303](https://github.com/Yusukepkl/RPG/pull/303) | 60 entradas | Mesclado na `main` |
| 22 | `atois-dos-despertos` | D — Itens | `gemini/enr-22` | [#304](https://github.com/Yusukepkl/RPG/pull/304) | 80 entradas | Mesclado na `main` |
| 23 | `atois-dos-despertos` | E — Técnicas | `gemini/enr-23` | [#305](https://github.com/Yusukepkl/RPG/pull/305) | 150 entradas | Mesclado na `main` |
| 24 | `atois-dos-despertos` | F — Facções, mistérios e eventos | `gemini/enr-24` | [#306](https://github.com/Yusukepkl/RPG/pull/306) | 28 entradas | Mesclado na `main` |
| 25 | `ilhas-templo-ki` | A — Raças e aparências | `gemini/enr-25` | [#307](https://github.com/Yusukepkl/RPG/pull/307) | 6 raças + 21 aparências | Mesclado na `main` |
| 26 | `ilhas-templo-ki` | B — Personagens | `gemini/enr-26` | [#309](https://github.com/Yusukepkl/RPG/pull/309) | 100 entradas | Mesclado na `main` |
| 27 | `ilhas-templo-ki` | C — Criaturas | `gemini/enr-27` | [#310](https://github.com/Yusukepkl/RPG/pull/310) | 60 entradas | Mesclado na `main` |
| 28 | `ilhas-templo-ki` | D — Itens | `gemini/enr-28` | [#311](https://github.com/Yusukepkl/RPG/pull/311) | 80 entradas | Mesclado na `main` |
| 29 | `ilhas-templo-ki` | E — Técnicas | `gemini/enr-29` | [#312](https://github.com/Yusukepkl/RPG/pull/312) | 150 entradas | Mesclado na `main` |
| 30 | `ilhas-templo-ki` | F — Facções, mistérios e eventos | `gemini/enr-30` | [#313](https://github.com/Yusukepkl/RPG/pull/313) | 28 entradas | Mesclado na `main` |
| 31 | `dojos-lamina-espiritual` | A — Raças e aparências | `gemini/enr-31` | [#314](https://github.com/Yusukepkl/RPG/pull/314) | 6 raças + 22 aparências | Mesclado na `main` |
| 32 | `dojos-lamina-espiritual` | B — Personagens | `gemini/enr-32` | [#315](https://github.com/Yusukepkl/RPG/pull/315) | 100 entradas | Mesclado na `main` |
| 33 | `dojos-lamina-espiritual` | C — Criaturas | `gemini/enr-33` | [#316](https://github.com/Yusukepkl/RPG/pull/316) | 60 entradas | Mesclado na `main` |
| 34 | `dojos-lamina-espiritual` | D — Itens | `gemini/enr-34` | [#317](https://github.com/Yusukepkl/RPG/pull/317) | 80 entradas | Mesclado na `main` |
| 35 | `dojos-lamina-espiritual` | E — Técnicas | `gemini/enr-35` | [#318](https://github.com/Yusukepkl/RPG/pull/318) | 150 entradas | Mesclado na `main` |
| 36 | `dojos-lamina-espiritual` | F — Facções, mistérios e eventos | `gemini/enr-36` | [#319](https://github.com/Yusukepkl/RPG/pull/319) | 28 entradas | Mesclado na `main` |
| 37 | `oficinas-da-troca` | A — Raças e aparências | `gemini/enr-37` | [#320](https://github.com/Yusukepkl/RPG/pull/320) | 6 raças + 23 aparências | Mesclado na `main` |
| 38 | `oficinas-da-troca` | B — Personagens | `gemini/enr-38` | [#321](https://github.com/Yusukepkl/RPG/pull/321) | 100 entradas | Mesclado na `main` |
| 39 | `oficinas-da-troca` | C — Criaturas | `gemini/enr-39` | [#322](https://github.com/Yusukepkl/RPG/pull/322) | 60 entradas | Mesclado na `main` |
| 40 | `oficinas-da-troca` | D — Itens | `gemini/enr-40` | [#324](https://github.com/Yusukepkl/RPG/pull/324) | 80 entradas | Mesclado na `main` |
| 41 | `oficinas-da-troca` | E — Técnicas | `gemini/enr-41` | [#325](https://github.com/Yusukepkl/RPG/pull/325) | 150 entradas | Mesclado na `main` |
| 42 | `oficinas-da-troca` | F — Facções, mistérios e eventos | `gemini/enr-42` | [#326](https://github.com/Yusukepkl/RPG/pull/326) | 28 entradas | Mesclado na `main` |
| 43 | `guildas-de-cacadores` | A — Raças e aparências | `gemini/enr-43` | [#327](https://github.com/Yusukepkl/RPG/pull/327) | 6 raças + 22 aparências | Mesclado na `main` |
| 44 | `guildas-de-cacadores` | B — Personagens | `gemini/enr-44` | [#328](https://github.com/Yusukepkl/RPG/pull/328) | 100 entradas | Mesclado na `main` |
| 45 | `guildas-de-cacadores` | C — Criaturas | `gemini/enr-45` | [#329](https://github.com/Yusukepkl/RPG/pull/329) | 60 entradas | Mesclado na `main` |
| 46 | `guildas-de-cacadores` | D — Itens | `gemini/enr-46` | [#330](https://github.com/Yusukepkl/RPG/pull/330) | 80 entradas | Mesclado na `main` |
| 47 | `guildas-de-cacadores` | E — Técnicas | `gemini/enr-47` | [#331](https://github.com/Yusukepkl/RPG/pull/331) | 150 entradas | Mesclado na `main` |
| 48 | `guildas-de-cacadores` | F — Facções, mistérios e eventos | `gemini/enr-48` | [#332](https://github.com/Yusukepkl/RPG/pull/332) | 28 entradas | Mesclado na `main` |
| 49 | `conventos-de-barreiras` | A — Raças e aparências | `gemini/enr-49` | [#333](https://github.com/Yusukepkl/RPG/pull/333) | 6 raças + 22 aparências | Mesclado na `main` |
| 50 | `conventos-de-barreiras` | B — Personagens | `gemini/enr-50` | [#334](https://github.com/Yusukepkl/RPG/pull/334) | 100 entradas | Mesclado na `main` |
| 51 | `conventos-de-barreiras` | C — Criaturas | `gemini/enr-51` | [#335](https://github.com/Yusukepkl/RPG/pull/335) | 60 entradas | Mesclado na `main` |
| 52 | `conventos-de-barreiras` | D — Itens | `gemini/enr-52` | [#338](https://github.com/Yusukepkl/RPG/pull/338) | 80 entradas | Aberto (CI verde) |
| 53 | `conventos-de-barreiras` | E — Técnicas | `gemini/enr-53` | [#339](https://github.com/Yusukepkl/RPG/pull/339) | 150 entradas | Aberto (conflito em gerados `public/js/` após #308) |
| 54 | `conventos-de-barreiras` | F — Facções, mistérios e eventos | `gemini/enr-54` | [#341](https://github.com/Yusukepkl/RPG/pull/341) | 28 entradas | Aberto (CI verde) |
| 55 | `portos-de-detetives` | A — Raças e aparências | `gemini/enr-55` | [#342](https://github.com/Yusukepkl/RPG/pull/342) | 6 raças + 21 aparências | Aberto (CI verde) |
| 56 | `portos-de-detetives` | B — Personagens | `gemini/enr-56` | [#343](https://github.com/Yusukepkl/RPG/pull/343) | 100 entradas | Aberto (CI verde) |
| 57 | `portos-de-detetives` | C — Criaturas | `gemini/enr-57` | [#344](https://github.com/Yusukepkl/RPG/pull/344) | 60 entradas | Aberto (CI verde) |
| 58 | `portos-de-detetives` | D — Itens | `gemini/enr-58` | [#345](https://github.com/Yusukepkl/RPG/pull/345) | 80 entradas | Aberto (CI verde) |
| 59 | `portos-de-detetives` | E — Técnicas | `gemini/enr-59` | [#346](https://github.com/Yusukepkl/RPG/pull/346) | 150 entradas | Aberto (CI verde) |
| 60 | `portos-de-detetives` | F — Facções, mistérios e eventos | `gemini/enr-60` | [#347](https://github.com/Yusukepkl/RPG/pull/347) | 28 entradas | Aberto (CI verde) |
| 61 | `reinos-de-grimorios` | A — Raças e aparências | `gemini/enr-61` | [#348](https://github.com/Yusukepkl/RPG/pull/348) | 6 raças + 20 aparências | Aberto (CI verde) |
| 62 | `reinos-de-grimorios` | B — Personagens | `gemini/enr-62` | [#349](https://github.com/Yusukepkl/RPG/pull/349) | 100 entradas | Aberto (CI verde) |
| 63 | `reinos-de-grimorios` | C — Criaturas | `gemini/enr-63` | [#350](https://github.com/Yusukepkl/RPG/pull/350) | 60 entradas | Aberto (CI verde) |
| 64 | `reinos-de-grimorios` | D — Itens | `gemini/enr-64` | [#351](https://github.com/Yusukepkl/RPG/pull/351) | 80 entradas | Aberto (CI verde) |
| 65 | `reinos-de-grimorios` | E — Técnicas | `gemini/enr-65` | [#352](https://github.com/Yusukepkl/RPG/pull/352) | 150 entradas | Aberto (CI verde) |
| 66 | `reinos-de-grimorios` | F — Facções, mistérios e eventos | `gemini/enr-66` | [#353](https://github.com/Yusukepkl/RPG/pull/353) | 28 entradas | Aberto (CI verde) |
| 67 | `fortalezas-ferro-negro` | A — Raças e aparências | `gemini/enr-67` | [#354](https://github.com/Yusukepkl/RPG/pull/354) | 6 raças + 19 aparências | Aberto (CI verde) |
| 68 | `fortalezas-ferro-negro` | B — Personagens | `gemini/enr-68` | [#355](https://github.com/Yusukepkl/RPG/pull/355) | 100 entradas | Aberto (CI verde) |
| 69 | `fortalezas-ferro-negro` | C — Criaturas | `gemini/enr-69` | [#356](https://github.com/Yusukepkl/RPG/pull/356) | 60 entradas | Aberto (CI verde) |
| 70 | `fortalezas-ferro-negro` | D — Itens | `gemini/enr-70` | [#357](https://github.com/Yusukepkl/RPG/pull/357) | 80 entradas | Aberto (CI verde) |
| 71 | `fortalezas-ferro-negro` | E — Técnicas | `gemini/enr-71` | [#358](https://github.com/Yusukepkl/RPG/pull/358) | 150 entradas | Aberto (CI em andamento) |
| 72 | `fortalezas-ferro-negro` | F — Facções, mistérios e eventos | `gemini/enr-72` | [#359](https://github.com/Yusukepkl/RPG/pull/359) | 28 entradas | Aberto (CI em andamento) |

## 4. Notas técnicas para integração

- **Lotes D (itens):** adicionados em `docs/lore/codex/itens/culturas/<slug>.md` (`<PREF>-ITM-19` a `<PREF>-ITM-98`) com `original: sim` e sem `<!-- dados -->`, preservando `ITEMS_CATALOG` estável (293 entradas) para `test-items.mjs`.
- **Lotes E (técnicas):** adicionados em `docs/lore/codex/poderes/tecnicas-<slug>.md` com IDs de **3 dígitos** (`<PREF>-TEC-025` a `<PREF>-TEC-174`, 25 por escola × 6 escolas, 5 por estágio 1..5), compatíveis com `scripts/codex/tecnicas-regras.mjs` e `test-tecnicas-das-culturas.mjs` (16/16).
- **Lotes F (mundo):** adicionados em `faccoes/<slug>.md` (+12), `misterios/<slug>.md` (+10) e `culturas/<slug>/eventos-no-jogo.md` (+6, `<PREF>-EV-09` a `<PREF>-EV-14`), sem `<!-- dados -->`, mantendo `CULTURE_EVENTS` estável para `test-culturas.mjs` (27/27).
- **Raças e PR #308 (`claude-code/raca-e-elementos`):** as 18 raças novas de `portos-de-detetives` (lote 55), `reinos-de-grimorios` (lote 61) e `fortalezas-ferro-negro` (lote 67) já respeitam a validação `RE-01` de `scripts/test-raca-e-elementos.mjs` e entram automaticamente na coleção `RACAS` como neutras até que as regras de corpo sejam adicionadas em `scripts/codex/racas-regras.mjs`.
- **Conflito pontual em arquivos gerados:** o PR #339 (lote 53, `gemini/enr-53`) foi aberto pouco antes do merge do PR #308 na `main`, ficando com conflito apenas nos arquivos gerados `public/js/00-codex-dados.js` e `public/js/codex/*.js`; ao juntar os lotes na `main`, basta rodar `npm run codex`.
- **Merges já realizados na `main`:** lotes 01 a 51 (exceto 05 e 11) já foram integrados na `main` (incluindo via #323 e #336); os lotes 52 a 72 permanecem em PRs abertos individuais aguardando revisão e merge.
