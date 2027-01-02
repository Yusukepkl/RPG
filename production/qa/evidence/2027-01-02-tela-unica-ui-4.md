# Evidência QA — UI-4 (`Bando`, `Diário`, `Capitão`, `Códex` e Menu em Tela Única com Folhas Unificadas)

- **Data:** 2027-01-02
- **Branch:** `feat/ui-4-bando-diario-capitao-codex`
- **Orçamento da 1ª tela (`scripts/test-primeira-tela.mjs`):**
  - **Raw:** `5.249.094` bytes (teto `<= 5.249.431` bytes — folga de `+337` bytes)
  - **Brotli q=5:** `1.370.520` bytes (teto `<= 1.370.645` bytes — folga de `+125` bytes)
  - **`node scripts/build-game-assets.mjs --check`:** `OK: public/css, public/fonts e public/vendor em dia.`

## Medição real em `390×844` (retrato móvel, Chromium headless)

| Aba / Tela | Antes (`UI-3`) | Depois (`UI-4`) | Diferença / Folha |
|---|---:|---:|---|
| **`Bando` (`#tab-tripulacao`)** | `3079 px` | **`1504 px`** | **`-1575 px`**; ficha do tripulante (`#trip-ficha-fold`), funções (`#trip-roles-fold`), convés/convivência (`#trip-vida-log-fold`), oficina (`#trip-oficina-fold`) e presos (`#trip-presos-fold`) em folha `data-sheet` (`z-index: 76`, `dialogs: 1`) |
| **`Diário` (`#tab-missoes`)** | `1405 px` | **`1045 px`** | **`-360 px`**; Consequências (`#missoes-conseq-fold`) e Cartazes/Dívidas/Rumores (`#missoes-fios-fold`) em folha `data-sheet`; `#resumo-ao-abrir` restaurado acima de `#cena-atual` (`DR-06` verde) |
| **`Capitão` (`#tab-poderes`)** | `1365 px` | **`846 px`** | **`-519 px`** (1 tela real!); `#capitao-ferimentos` preservado; Golpes (`#capitao-golpes-fold`), Árvore de Talentos (`#capitao-talentos-fold`) e Todos os poderes (`#capitao-poderes-fold`) em folha `data-sheet` |
| **`Códex` (`#tab-codex`)** | `1777 px` | `1777 px` | `openEntityModal` (`#uvp-exp-modal-root`) unificado como folha inferior no retrato móvel (`z-index: 80`, `openDialog`/`closeDialog`, visualizador de imagem acima — `test-imagens` 13/13) |

- **Largura (`scrollWidth`) em todas as abas:** `390 px` (zero overflow horizontal).
- **`TAB_PACOTES` e `GM_TABS`:** intocados.

## Suítes de guarda executadas
- `test-tela-unica`: **7/7 PASS**
- `test-primeira-tela`: **11/11 PASS**
- `test-visual-identity`: **10/10 PASS**
- `test-block5-ui-hygiene`: **4/4 PASS** (0 `!important`, 0 `catch` vazio, 0 overflow em 11 abas)
- `test-pacote-f`: **17/17 PASS**
- `test-pacote-g`: **49/49 PASS** (`ENG-01` / `ORF-01`)
- `test-vida-a-bordo`: **27/27 PASS**
- `test-navio-forja-mercado`: **22/22 PASS**
- `test-equipamento-do-bando`: **7/7 PASS**
- `test-arvore-de-talentos`: **9/9 PASS**
- `test-diario-e-resumo`: **6/6 PASS**
- `test-bando-mais-raro`: **11/11 PASS**
- `test-imagens`: **13/13 PASS**
- `npx tsc --noEmit`: **0 erros**
- `npx vite build`: **PASS**

## Capturas (`production/qa/evidence/2027-01-02-tela-unica-ui-4/`)
- `bando-antes.png` / `bando-depois.png` / `bando-ficha-folha-depois.png`
- `diario-antes.png` / `diario-depois.png`
- `capitao-antes.png` / `capitao-depois.png` / `capitao-talentos-folha-depois.png`
- `codex-antes.png` / `codex-depois.png` / `codex-modal-depois.png`
