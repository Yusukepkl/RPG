# Status do Antigravity

Branch oficial: `gemini/lore` (conforme `GEMINI.md`).

## Fazendo agora

- Todas as 454 fichas visuais do acervo (`public/assets/img/fichas/`, 46 arquivos JSON) foram concluídas e enviadas para revisão (446 novas com `arquivo: null` + 8 amostras aprovadas preservadas; nenhuma imagem nova gerada). Aguardando revisão e merge pelo Jhon.

## Pronto esperando revisão

- **Fichas visuais completas do acervo (`public/assets/img/fichas/`, 46 arquivos, 454 entradas):** seguindo `GEMINI.md` seção 7 e `design/art/guia-ilustracoes.md` seção 2 (1 commit por arquivo; nenhuma imagem nova gerada):
  - `personagem-<cultura>.json`: 12 arquivos, 162 personagens de `docs/lore/textos/vozes-personagens/` (preservando literalmente `rukia-kuchiki` e `jim-gordon`).
  - `pessoa-<cultura>.json`: 12 arquivos, 96 pessoas de `docs/lore/textos/pessoas-culturas/` (preservando literalmente `dora-barreto` e `caua-silveira`).
  - `ilha-<regiao>.json`: 10 arquivos, 100 ilhas de `docs/lore/atlas-100-ilhas.md` (preservando literalmente `porto-de-cobre` e `vila-dos-ferreiros-do-sol`).
  - `item-<cultura>.json`: 12 arquivos, 96 objetos de `docs/lore/textos/itens-culturas/` (preservando literalmente `sabre-de-tres-ranhuras` e `lanterna-de-oleo-solar-da-fornalha`).
  - Validação: 454 entradas no total, 454 IDs únicos, JSON válido em todos os arquivos, `nome` e ordem fiéis aos documentos de origem, `aparencia` entre 41 e 68 palavras (0 erros, 0 avisos).

## Terminado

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

- Nenhum pedido pendente no momento.
