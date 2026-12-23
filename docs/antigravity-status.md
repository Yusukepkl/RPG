# Status do Antigravity

Branch oficial: `gemini/lore` (conforme `GEMINI.md`).

## Fazendo agora

- Leva 1 de ilustrações do acervo (ordem: personagens → ilhas → pessoas → itens) pausada por limite de cota do gerador de imagens (`gemini-nano-banana-3`, previsão de retomada em ~4h32m) após 3 retratos concluídos. PR aberto com os 3 retratos prontos aguardando revisão do Jhon.

## Pronto esperando revisão

- **Leva 1 (parcial por limite de cota) — 3 retratos de personagens em `public/assets/img/personagens/`:** gerados com o novo texto fixo do traço (`design/art/guia-ilustracoes.md` §1 sem alterações), conferidos pelos 5 critérios da §5 (inclusive leitura em 64 px), convertidos para WebP `512×512` até 60 KB e com o campo `arquivo` preenchido em `public/assets/img/fichas/personagem-atois-dos-despertos.json`:
  - `personagens/jubileu.webp` (55,1 KB)
  - `personagens/homem-de-gelo.webp` (48,4 KB)
  - `personagens/vampira.webp` (57,7 KB)
- **Recusadas pelo gerador:** nenhuma (`0`). As demais chamadas do lote foram interrompidas apenas por limite de cota do plano (continuam com `arquivo: null` para a próxima rodada).
- **Saldo do acervo após este PR:** 11 imagens prontas (8 amostras + 3 novas) e **443 faltando** (`157` personagens, `98` ilhas, `94` pessoas e `94` itens).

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

- Nenhum pedido pendente no momento.
