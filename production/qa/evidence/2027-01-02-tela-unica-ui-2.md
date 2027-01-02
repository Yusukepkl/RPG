# Evidência QA — UI-2 (Aba Aventura em Tela Única Real + Arena de Combate Organizada)

- **Data:** 2027-01-02
- **Branch:** `feat/ui-2-aventura-e-combate`
- **Orçamento da 1ª tela (`scripts/test-primeira-tela.mjs`):**
  - **Raw:** `5.243.889` bytes (teto `<= 5.249.431` bytes — folga de `5.542` bytes)
  - **Brotli q=5:** `1.368.799` bytes (teto `<= 1.370.645` bytes — folga de `1.846` bytes)

## Medição real em `390×844` (retrato móvel, Chromium headless)

### Aba `Aventura` (antes vs depois)
| Métrica / Bloco | Antes (`UI-1`) | Depois (`UI-2`) | Diferença |
|---|---:|---:|---:|
| `innerHeight` | `844 px` | `844 px` | `0 px` |
| `scrollHeight` | `1909 px` | **`844 px`** | **`-1065 px` (diff `0 px` vs viewport)** |
| `scrollWidth` | `390 px` | `390 px` | `0 px` |
| `.app-header` | `106 px` | **`53 px`** | `-53 px` |
| `#cena-atual` | `236 px` | **`92 px`** (`topGap: 6 px`) | `-144 px` |
| `#cena-narracao` | `687 px` | **`266 px`** (scroll interno) | `-421 px` |
| `#cena-decisao` | `548 px` | **`287 px`** (`34dvh`, scroll interno) | `-261 px` |
| `#jogar-apoio` | `168 px` | **`42 px`** (barra fina 1 linha) | `-126 px` |
| `#mob-thumb-bar` | `66 px` | `66 px` | `0 px` |

### Arena de Combate (antes vs depois)
| Métrica / Bloco | Antes (`UI-1`) | Depois (`UI-2`) | Diferença |
|---|---:|---:|---:|
| `scrollHeight` | `3108 px` | **`844 px`** | **`-2264 px` (diff `0 px` vs viewport)** |
| `#cena-atual` | `236 px` | **`88 px`** | `-148 px` |
| `#cena-narracao` | `1614 px` | **`270 px`** (scroll interno) | `-1344 px` |
| `#cena-luta` (conteúdo interno) | `1106 px` | **`696 px`** (abas de golpes por ramo) | `-410 px` |
| `#cena-decisao` | `820 px` | **`287 px`** (sempre acessível) | `-533 px` |
| `#jogar-apoio` | `168 px` | **`42 px`** | `-126 px` |

## Suítes de guarda executadas
- `test-tela-unica`: **7/7 PASS**
- `test-primeira-tela`: **11/11 PASS**
- `test-passada-skills`: **19/19 PASS**
- `test-visual-identity`: **10/10 PASS**
- `test-block5-ui-hygiene`: **4/4 PASS** (0 `!important`, 0 `catch` vazio, 0 overflow)
- `test-imagens`: **13/13 PASS**
- `test-pacote-f`: **17/17 PASS**
- `test-golpes-e-status`: **13/13 PASS**
- `test-luta-em-rodadas`: **19/19 PASS**
- `test-luta-melhorias`: **26/26 PASS**
- `test-luta-no-mar`: **28/28 PASS**
- `test-testemunhas-e-rival`: **24/24 PASS**
- `test-duelo-chefao`: **22/22 PASS**
- `test-raca-e-elementos`: **18/18 PASS**
- `test-ritmo-final`: **43/43 PASS**
- `test-pacote-g` (`ENG-01` / `ORF-01`): **49/49 PASS**
- `npx tsc --noEmit`: **0 erros**
- `npx vite build`: **PASS**

## Capturas (`production/qa/evidence/2027-01-02-tela-unica-ui-2/`)
- `aventura-antes.png` — `390×844` antes (`scrollHeight: 1909 px`).
- `aventura-depois.png` — `390×844` depois (`scrollHeight: 844 px`, diferença `0 px`, cabeçalho `53 px`, `#cena-atual` `92 px` com miniatura clicável, `#cena-narracao` e `#cena-decisao` com scroll interno e `#jogar-apoio` em barra fina de `42 px`).
- `combate-antes.png` — `390×844` combate antes (`scrollHeight: 3108 px`).
- `combate-depois.png` — `390×844` combate depois (`scrollHeight: 844 px`, Arena azul-marinho + dourado, bando somente leitura, abas de golpes por ramo e controles do Capitão sempre acessíveis).
