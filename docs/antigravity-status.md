# Status do Antigravity

Branch oficial: `gemini/lore` (conforme `GEMINI.md`).

## Fazendo agora

- **Branch `gemini/runeterra`:** integração completa de Runeterra no códex único concluída (`3.159 / 3.159` itens do inventário, `3.160` entradas `RUN-` únicas, `0` lacunas, `0` duplicados, `0` erros de regra/anti-cópia, `8/8` em `test-codex-unico.mjs`). PR aberto aguardando revisão e merge do Jhon.
- **Branch `gemini/lore`:** leva 1 de ilustrações do acervo (ordem: personagens → ilhas → pessoas → itens) pausada por limite de cota do gerador de imagens (`gemini-nano-banana-3`, previsão de retomada em ~4h32m) após 3 retratos concluídos. PR #53 aberto com os 3 retratos prontos aguardando revisão do Jhon.

## Pronto esperando revisão

- **Integração completa de Runeterra (`gemini/runeterra` → `main`):** lotes 0 a 12 concluídos em `docs/lore/codex/`, `public/js/00-codex-dados.js` (gerado por `npm run codex`: `11.920` entradas, hash `9cb90dfabc3f4223`), `TAREFAS.md` e `docs/antigravity-status.md`. Cobre as 14 subculturas, ilhas e Portal do Vazio (`RUN-VZ-001..009`), 81 monumentos de LoR, 34 vias e 12 progressões, 178 campeões + 685 personagens de cartas + 36 originais (`899` personagens), `191` criaturas, `865` habilidades + `566` feitiços, `284` itens/equipamentos + `14` relíquias, `24` facções e `14` tripulações, `15` marcos e `24` eventos/invasões, `12` quadrinhos/novela e `15` mistérios/arcos de contos. Conferência final em `TAREFAS.md`: **0 itens faltando**.
- **Leva 1 (parcial por limite de cota, branch `gemini/lore` / PR #53) — 3 retratos de personagens em `public/assets/img/personagens/`:** gerados com o novo texto fixo do traço (`design/art/guia-ilustracoes.md` §1 sem alterações), conferidos pelos 5 critérios da §5 (inclusive leitura em 64 px), convertidos para WebP `512×512` até 60 KB e com o campo `arquivo` preenchido em `public/assets/img/fichas/personagem-atois-dos-despertos.json`:
  - `personagens/jubileu.webp` (55,1 KB)
  - `personagens/homem-de-gelo.webp` (48,4 KB)
  - `personagens/vampira.webp` (57,7 KB)
- **Recusadas pelo gerador:** nenhuma (`0`). As demais chamadas do lote foram interrompidas apenas por limite de cota do plano (continuam com `arquivo: null` para a próxima rodada).
- **Saldo do acervo após PR #53:** 11 imagens prontas (8 amostras + 3 novas) e **443 faltando** (`157` personagens, `98` ilhas, `94` pessoas e `94` itens).

## Terminado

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
