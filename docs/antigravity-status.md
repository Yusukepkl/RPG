# Status do Antigravity

Branch oficial: `gemini/lore` (conforme `GEMINI.md`).

## Fazendo agora

- **Branch `gemini/lore`:** leva 1 de ilustrações do acervo (ordem: personagens → ilhas → pessoas → itens) pausada por limite de cota do gerador de imagens (`gemini-nano-banana-3`, previsão de retomada em ~4h32m) após 3 retratos concluídos. PR #53 aberto com os 3 retratos prontos aguardando revisão do Jhon.

## Pronto esperando revisão

- **Runeterra — Habilidades 601 a 700 (`RUN-HAB-shaco-apunhalar` a `RUN-HAB-tristana-tiro-destruidor`, `gemini/rt-hab-7` → `main`):** reescritos `Efeito narrativo` e `Custo e limite` das `100` entradas (`20` campeões, incluindo o rework recente da Shyvana e os kits de Skarner e Smolder) de `docs/lore/codex/poderes/runeterra-habilidades.md` em 4 commits de 25, preservando títulos, linhas entre crases, `Sistema base`, `Fonte` e todas as entradas fora de `601–700`, com `0` frases repetidas (inclusive contra habilidades `1–400`), `0` moldes e `0` dígitos/termos de sistema. `public/js/00-codex-dados.js` e `public/js/codex/textos.js` regenerados (`14.069` entradas, hash `09476e71452c6269`), `npm run codex -- --check` em dia e `test-codex-unico.mjs` `8/8 APROVADOS`.
- **Runeterra — Eventos e marcos (`RUN-EV- 1 a 24` e `RUN-MAR- 1 a 15`, `gemini/rt-eventos` → `main`):** reescritos os 7 campos de todas as `24` entradas de `docs/lore/codex/culturas/runeterra/eventos-no-jogo.md` e os 13 campos de todas as `15` entradas de `docs/lore/codex/culturas/runeterra/marcos-no-jogo.md`, preservando títulos, linhas entre crases, rótulos, prefixos `[mestre]` e coringas `{ilha}`, `{1}` e `{2}` sem contrações proibidas, com `0` frases repetidas entre si, `0` moldes e `0` dígitos/termos de sistema. `public/js/00-codex-dados.js` e `public/js/codex/textos.js` regenerados (`14.069` entradas, hash `d6eb443a78a40e60`), `npm run codex -- --check` em dia e `test-codex-unico.mjs` `8/8 APROVADOS`.
- **Runeterra — Itens Lote 1 (`RUN-ITM- 1 a 100`, `gemini/runeterra-vozes` → `main`):** reescritos `Origem`, `Quem usa`, `Uso` e `Custo e limite` — e acrescentados `Aparência` e `História` — das `100` primeiras entradas de `docs/lore/codex/itens/runeterra-catalogo.md` (`RUN-ITM-a-coletora` até `RUN-ITM-elixir-de-ferro`) em 4 commits de 25, preservando títulos, linhas entre crases, linhas `**Fonte:**` e as `184` entradas restantes intactas, com `0` frases repetidas, `0` frases de molde e `0` dígitos/termos de sistema na prosa. `public/js/00-codex-dados.js` e `public/js/codex/textos.js` regenerados (`14.069` entradas, hash `1d6cee86c53cd404`), `npm run codex -- --check` em dia e `test-codex-unico.mjs` `8/8 APROVADOS`.
- **Runeterra — Bestiário Lote 2 (`RUN-BST- 101 a 191`, `gemini/runeterra-vozes` → `main`):** reescritos `Rumor`, `Lore confirmada`, `Ecologia`, `Sinais de alerta`, `Fraqueza` e `Espólio e risco` das `91` criaturas restantes de `docs/lore/codex/bestiario/runeterra.md` (`RUN-BST-dragao-de-papel` até `RUN-BST-poro-rei-errante-das-neves`) em 4 commits (`101–125`, `126–150`, `151–175`, `176–191`), fechando `191/191` entradas sem mexer nas `100` primeiras, com `0` frases repetidas, `0` frases de molde e risco/espólio coerentes com cada criatura. `public/js/00-codex-dados.js` e `public/js/codex/textos.js` regenerados (`14.069` entradas, hash `0dea774a24eb3ac6`), `npm run codex -- --check` em dia e `test-codex-unico.mjs` `8/8 APROVADOS`.
- **Runeterra — Bestiário Lote 1 (`RUN-BST- 1 a 100`, `gemini/runeterra-vozes` → `main`):** reescritos `Rumor`, `Lore confirmada`, `Ecologia`, `Sinais de alerta`, `Fraqueza` e `Espólio e risco` das `100` primeiras criaturas de `docs/lore/codex/bestiario/runeterra.md` (`RUN-BST-plumageiro-rastreador` até `RUN-BST-telescopio-errante`) em 4 commits de 25, com `0` frases repetidas em todo o arquivo (`191` verificadas), acentuação correta e risco/espólio coerentes com tamanho e tier. `public/js/00-codex-dados.js` e `public/js/codex/textos.js` regenerados (`14.069` entradas, hash `70d318a580e76abf`), `test-codex-unico.mjs` `8/8 APROVADOS`.
- **Integração completa de Runeterra (`gemini/runeterra` → `main`):** lotes 0 a 12 concluídos em `docs/lore/codex/`, `public/js/00-codex-dados.js` (gerado por `npm run codex`: `11.920` entradas, hash `9cb90dfabc3f4223`), `TAREFAS.md` e `docs/antigravity-status.md`. Cobre as 14 subculturas, ilhas e Portal do Vazio (`RUN-VZ-001..009`), 81 monumentos de LoR, 34 vias e 12 progressões, 178 campeões + 685 personagens de cartas + 36 originais (`899` personagens), `191` criaturas, `865` habilidades + `566` feitiços, `284` itens/equipamentos + `14` relíquias, `24` facções e `14` tripulações, `15` marcos e `24` eventos/invasões, `12` quadrinhos/novela e `15` mistérios/arcos de contos. Conferência final em `TAREFAS.md`: **0 itens faltando**.
- **Branch `gemini/culturas-12` — Enriquecimento completo das 12 culturas existentes no códex único (`2.040 / 2.040` IDs planejados, `0` lacunas):**
  - Cobertura integral das 12 culturas (`corsarios`, `clas-de-selos`, `conventos-de-barreiras`, `reinos-de-grimorios`, `dojos-lamina-espiritual`, `guildas-de-cacadores`, `serras-da-respiracao`, `ilhas-templo-ki`, `fortalezas-ferro-negro`, `oficinas-da-troca`, `atois-dos-despertos`, `portos-de-detetives`): `codex.md` sintetizados, `subculturas.md`, `historia.md`, ilhas `atlas-*` enriquecidas, `108` ilhas novas + `36` zonas perigosas (`*-ZNP-*`), `216` personagens canônicos + `360` originais únicos, `72` vias + `24` estágios + `288` técnicas, `216` itens, `144` criaturas, `72` facções + `72` tripulações, `48` marcos + `96` eventos de jogo (`[mestre]`, zero dígitos/termos de sistema), `60` lendas + `60` mistérios e `66` laços enriquecidos + `12` laços `<PREF>-LAC-runeterra`.
  - **`1.080 / 1.080` fichas visuais novas** em `public/assets/img/fichas/exp-*.json` (`48` arquivos JSON, `arquivo: null`, `40–70` palavras, `0` IDs repetidos, `0` termos de estilo de desenho após limpeza de `45` fichas iniciais; os `46` arquivos JSON originais permanecem intocados).
  - **`public/js/00-codex-dados.js` regenerado:** `10.882` entradas, hash `7b4f288f49201d21` (`9.593.505` bytes).
  - **Testes finais aprovados:** `gerar-codex-json.mjs --check`, `test-codex-unico.mjs` (`8/8 APROVADOS`), `test-culturas.mjs` (`27/27 testes passaram`), `audit_culturas12.py --final` (`0` faltando, `0` erros, `disallowed=0`).
  - Detalhes completos e lista por lote em `TAREFAS.md` e `docs/lore/codex/guias/_culturas-inventario.md`.
- **Leva 1 (parcial por limite de cota, branch `gemini/lore` / PR #53) — 3 retratos de personagens em `public/assets/img/personagens/`:** gerados com o novo texto fixo do traço (`design/art/guia-ilustracoes.md` §1 sem alterações), conferidos pelos 5 critérios da §5 (inclusive leitura em 64 px), convertidos para WebP `512×512` até 60 KB e com o campo `arquivo` preenchido em `public/assets/img/fichas/personagem-atois-dos-despertos.json`:
  - `personagens/jubileu.webp` (55,1 KB)
  - `personagens/homem-de-gelo.webp` (48,4 KB)
  - `personagens/vampira.webp` (57,7 KB)
- **Recusadas pelo gerador:** nenhuma (`0`). As demais chamadas do lote foram interrompidas apenas por limite de cota do plano (continuam com `arquivo: null` para a próxima rodada).
- **Saldo do acervo após PR #53:** 11 imagens prontas (8 amostras + 3 novas) e **443 faltando** (`157` personagens, `98` ilhas, `94` pessoas e `94` itens).

## Terminado

- **PR #74 (mesclado na `main`):** Runeterra — Lote final de personagens (`RUN-CRT- 601 a 685` + `RUN-ORI- 1 a 36`, encerrando todos os `899 / 899` personagens de `docs/lore/codex/personagens/runeterra.md` com `0` frases repetidas).
- **PR #73 (mesclado na `main`):** Runeterra — Lote 6 dos `RUN-CRT-` (`501 a 600`, `RUN-CRT-definharra-baccai` a `RUN-CRT-sargento-fiscalizador`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #71 (mesclado na `main`):** Runeterra — Lote 5 dos `RUN-CRT-` (`401 a 500`, `RUN-CRT-monge-da-brasa` a `RUN-CRT-dominacao`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #70 (mesclado na `main`):** Runeterra — Lote 4 dos `RUN-CRT-` (`301 a 400`, `RUN-CRT-aprendiz-das-sombras` a `RUN-CRT-viajantes-aborrecidos`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #69 (mesclado na `main`):** Runeterra — Lote 3 dos `RUN-CRT-` (`201 a 300`, `RUN-CRT-aurok-chifreluzente` a `RUN-CRT-protetor-sagrado`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #68 (mesclado na `main`):** Runeterra — Lote 2 dos `RUN-CRT-` (`101 a 200`, `RUN-CRT-curador-carmesim` a `RUN-CRT-o-leviata`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #67 (mesclado na `main`):** Runeterra — correções de Ekko/Zilean (sem viagem no tempo) e Lote 1 dos `RUN-CRT-` (`1 a 100`, `RUN-CRT-porta-estandarte-da-vanguarda` a `RUN-CRT-vigia-aracnidea`) em `docs/lore/codex/personagens/runeterra.md`.
- **PR #66 (mesclado na `main`):** Runeterra — Lote 3/3 dos campeões (`RUN-CAM-shaco` a `RUN-CAM-lux-iluminada`, 121 a 178 de 178) fechando todos os 178 campeões `RUN-CAM-` com perfis e falas únicas em `docs/lore/codex/personagens/runeterra.md`.
- **PR #65 (mesclado na `main`):** Runeterra — Lote 2/3 dos campeões (`RUN-CAM-kassadin` a `RUN-CAM-sett`, 61 a 120 de 178) com `Papel`, `Aparência`, `Voz` e falas únicas em `docs/lore/codex/personagens/runeterra.md`.
- **PR #64 (mesclado na `main`):** Runeterra — Lote 1/3 dos campeões (`RUN-CAM-aatrox` a `RUN-CAM-karthus`, 60 de 178) com `Papel`, `Aparência`, `Voz` e falas únicas em `docs/lore/codex/personagens/runeterra.md`.
- **PR #52 (mesclado na `main`):** Fichas visuais completas do acervo (`public/assets/img/fichas/`, 46 arquivos JSON, 454 entradas: 162 personagens, 96 pessoas, 100 ilhas e 96 itens; 8 amostras preservadas).
- **PR #50 (mesclado na `main`):** 8 amostras de ilustrações WebP em `public/assets/img/` (`dora-barreto`, `caua-silveira`, `rukia-kuchiki` v2, `jim-gordon`, `vila-dos-ferreiros-do-sol`, `porto-de-cobre`, `sabre-de-tres-ranhuras`, `lanterna-de-oleo-solar-da-fornalha`) e suas 8 fichas visuais iniciais.
- **PR #46 (mesclado na `main`):** Blocos 2 a 5 de lore — `itens-culturas/` (12 arquivos, 96 objetos), `historia-ilhas/` (10 regiões, 100 ilhas), `lacos-culturas.md` (66 pares) e `poder-em-cena/` (12 arquivos).
- **PR #45 (mesclado na `main`):** Bloco 1 — Festas e costumes das 12 culturas em `docs/lore/textos/festas-culturas/`.
- **PR #44 (mesclado na `main`):** Pessoas comuns das 12 culturas em `docs/lore/textos/pessoas-culturas/` (96 personagens originais).
- **PR #42 (mesclado na `main`):** Marcos das 11 culturas em `docs/lore/textos/marcos-culturas/` (todas menos `corsarios`, que já tem os marcos do Chapéu de Palha).
- **PR #39 (mesclado na `main`):** Vozes dos 162 personagens das 12 culturas (`docs/lore/textos/vozes-personagens/`) + correção do rank de Íris Monteiro em `eventos-culturas/fortalezas-ferro-negro.md`.
- **PR #37 (mesclado na `main`):** Eventos das 9 culturas restantes (`docs/lore/textos/eventos-culturas/`, 12/12 completo) + correção do Local 2 em `clas-de-selos.md`.
- **PR #36 (mesclado na `main`):** Correções de anulação (Selo Shinobi e Haki do Conquistador) em 4 códex + eventos das 3 primeiras culturas (`clas-de-selos.md`, `conventos-de-barreiras.md`, `reinos-de-grimorios.md`).
- **PR #34 (mesclado na `main`):** Códex completo das 12 culturas em `docs/lore/textos/codex-culturas/` no formato compacto (resumo de 10 linhas + blocos até 300 palavras).
- **PR #31 (mesclado na `main`):** Códex 4/12 — Reinos de Grimórios & Torres (`reinos-de-grimorios.md`).
- **PR #30 (mesclado na `main`):** Códex 3/12 — Conventos de Barreiras & Votos (`conventos-de-barreiras.md`).
- **PR #29 (mesclado na `main`):** Códex 2/12 — Clãs de Selos & Névoa Costeira (`clas-de-selos.md`).
- **PR #28 (mesclado na `main`):** Códex 1/12 — Corsários dos Mares Indomáveis (`corsarios.md`) e banco de falas de NPCs (`falas-de-npcs.md`).

## Pedidos ao Claude

- **Integração de Runeterra (`gemini/runeterra`):** detalhes completos em `TAREFAS.md`. Resumo:
  1. Registrar a cultura `runeterra` em `scripts/codex/comum.mjs` / `src/data` (`CULTURAS`, `ISLAND_TRADITIONS` e pesos por mar).
  2. Gerar e injetar os comentários `<!-- dados: ... -->` para as `3.160` entradas `RUN-` novas.
  3. Implementar o **Portal do Vazio** (`RUN-VZ-001`..`RUN-VZ-009`) espelhando `GL-013`/`IF-001` (faixa `SSS`, ilhas de contenção e eventos de invasão).
  4. Adicionar regras nomeadas no motor de combate para **Petricita**, **Gelo Verdadeiro**, **Corrupção do Vazio**, **Armas Darkin** e **Ecos de Relógio/Hextec**.
- **Gerar `<!-- dados: ... -->`** para as `2.040` novas entradas (`COR-*`..`DET-*`) do branch `gemini/culturas-12` e integrá-las às coleções do jogo.
- **Zonas perigosas (`*-ZNP-*`):** suporte no motor para as `36` zonas de dificuldade `S`–`SSS` (3 por cultura), espelhando o molde de `GL-013`/`IF-001` (Portal do Inferno).
- **`src/server/acervoIndex.ts`:** adicionar `criatura: 'criatura'` ao mapa `KINDS` para indexar `public/assets/img/fichas/exp-criatura-*.json`.
- **Coexistência de laços com Runeterra:** harmonizar `<PREF>-LAC-runeterra` (`gemini/culturas-12`) com `RUN-LAC-01..12` (PR #60, `gemini/runeterra`) em `docs/lore/codex/culturas/lacos.md`.
- **Mecânicas especiais das 12 culturas:** lista detalhada por cultura consolidada em `TAREFAS.md` (Conchas Dials, Kairouseki restrito a frutas, Selo Shinobi restrito a chakra e maldição, Anti-Magia restrita a mana ativa, Voto Vinculante/quebrado, Restrição Celeste, Bankai quebrado, Zetsu, Respiração física/Nichirin, Semente Verde, Automail/Troca Equivalente/Alcahestria, `fator_mutante` sem anulação, ocultismo de beco dentro de `arsenal_vigilante`).
