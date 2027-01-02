# Evidência QA — UI-1 (Refazimento completo da Base da Tela Única e Folha Única)

- **Data:** 2027-01-02
- **Branch:** `feat/ui-1-tela-unica-base` (PR #425)
- **Abertura medida (`scripts/test-primeira-tela.mjs`):** `5.238.200` bytes raw (teto `<= 5.249.431`) / `1.369.468` bytes Brotli q=5 (teto `<= 1.370.645`)

## Medição real em `390×844` (retrato móvel, Chromium headless)
- **Viewport (`innerHeight`):** `844 px` | **Largura rolável (`scrollWidth`):** `390 px`
- **Folha fechada (`scrollHeight`):** `1909 px`
- **Folha aberta (`scrollHeight`):** `1909 px` (**+0 px** — a folha não empurra a página)
- **Casca:** `.app-header` `106 px` | `#mob-thumb-bar` `66 px` | `.uvp-sheet-panel` aberta `780 px` (`100dvh - 4rem`)
- **Blocos de `#tab-jogar` (em ordem):**
  - `#cena-atual`: `236 px`
  - `#cena-narracao`: `687 px`
  - `#cena-decisao`: `548 px`
  - `#jogar-apoio`: `168 px`

## Suítes de guarda executadas
- `test-tela-unica`: **7/7 PASS**
- `test-primeira-tela`: **11/11 PASS**
- `test-passada-skills`: **19/19 PASS**
- `test-visual-identity`: **10/10 PASS**
- `test-block5-ui-hygiene`: **4/4 PASS**
- `test-imagens`: **13/13 PASS**
- `test-pacote-f`: **17/17 PASS**
- `test-pacote-g` (`ENG-01` / `ORF-01`): **49/49 PASS**
- `npx tsc --noEmit`: **0 erros**

## Capturas (`production/qa/evidence/2027-01-02-tela-unica-ui-1/`)
- `retrato-aventura-fechada.png` — `390×844` (retrato): casca `100dvh`, ordem `#cena-atual`, `#cena-narracao`, `#cena-decisao`, `#jogar-apoio` e `MOB_DOCK` fixo na base.
- `retrato-folha-mais-desta-cena.png` — `390×844` (retrato): folha única `"Mais desta cena"` aberta dentro de `#tab-jogar`, acima de `MOB_DOCK` (`70`) e avisos (`75`), com alça arrastável e corpo rolável.
- `paisagem-640x360-dobra.png` — `640×360` (paisagem <= 640 px): continua dobra normal sem folha e cabeçalho rolando junto com a página.
