# Evidência QA — UI-3 (`Mapa` e `A ilha` em Tela Única + Folha de Filtros + Migração de `FERIMENTOS`)

- **Data:** 2027-01-02
- **Branch:** `feat/ui-3-mapa-e-ilha`
- **Orçamento da 1ª tela (`scripts/test-primeira-tela.mjs`):**
  - **Raw:** `5.248.414` bytes (teto `<= 5.249.431` bytes — folga de `1.017` bytes)
  - **Brotli q=5:** `1.370.602` bytes (teto `<= 1.370.645` bytes — folga de `43` bytes)
  - **`node scripts/build-game-assets.mjs --check`:** `OK: public/css, public/fonts e public/vendor em dia.`

## Medição real em `390×844` (retrato móvel, Chromium headless)

### Aba `Mapa` (`#tab-mundo`, grupo `Mapa`)
| Métrica / Bloco | Antes (`UI-2`) | Depois (`UI-3`) | Diferença |
|---|---:|---:|---:|
| `scrollHeight` | `1522 px` | **`1155 px`** | **`-367 px`** |
| `scrollWidth` | `390 px` | `390 px` | `0 px` |
| `#atlas-svg-map-card` | `1300 px` | **`933 px`** | **`-367 px`** |
| `#map-sail` / rotas / atalhos | visível | **visível** (`fora de folha fechada`) | preservado |
| Detalhes e marcas (`#map-island-fold`) | bloco fixo (`479 px`) | **folha `data-sheet`** (`z-index: 76`, `dialogs: 1`) | recolhido em folha |
| `Ferimentos` em `#tab-mundo` | presente (órfão em "Mais") | **migrado para `#capitao-ferimentos`** (`#tab-poderes`) | movido |

### `Filtros de Ilhas` (`#tab-mundo`, grupo `Ilhas`)
| Métrica / Bloco | Antes (`UI-2`) | Depois (`UI-3`) | Diferença |
|---|---:|---:|---:|
| `scrollHeight` | `3715 px` | **`2489 px`** | **`-1226 px`** |
| `scrollWidth` | `390 px` | `390 px` | `0 px` |
| Parede de filtros no topo | `57` botões empilhados | **botão `Filtros` + contador** (`57` botões na folha `data-sheet`) | lista visível de imediato |

### Aba `A ilha` (`#tab-local`)
| Métrica / Bloco | Antes (`UI-2`) | Depois (`UI-3`) | Diferença |
|---|---:|---:|---:|
| `scrollHeight` | `2671 px` | **`2537 px`** | **`-134 px`** |
| `scrollWidth` | `390 px` | `390 px` | `0 px` |
| Cabeçalho da ilha | `195 px` | **`180 px`** | `-15 px` |
| Topo de `#local-lugares` | `941 px` | **`874 px`** | `-67 px` |
| `#local-mais` | bloco inline longo | **folha `data-sheet`** (`bindSheet`) | recolhido em folha |

## Suítes de guarda executadas
- `test-tela-unica`: **7/7 PASS**
- `test-primeira-tela`: **11/11 PASS**
- `test-block5-ui-hygiene`: **4/4 PASS** (0 `!important`, 0 `catch` vazio, 0 overflow em 11 abas)
- `test-pacote-f`: **17/17 PASS**
- `test-pacote-g`: **49/49 PASS** (`ENG-01` / `ORF-01`)
- `test-aba-a-ilha`: **6/6 PASS** (`texto >= 12 px`, `botões >= 40 px`, `scrollWidth <= 390 px`)
- `test-luta-no-mar`: **28/28 PASS** (`#map-shortcuts`, `[data-route]`, `#map-provisions`, `#map-sail`)
- `test-diagnostico`: **31/31 PASS** (`TEL-08`, `MES-03`)
- `test-map-regions`: **21/21 PASS**
- `test-problema-da-ilha`: **11/11 PASS**
- `test-porta-da-grande-linha`: **7/7 PASS**
- `npx tsc --noEmit`: **0 erros**
- `npx vite build`: **PASS**

## Capturas (`production/qa/evidence/2027-01-02-tela-unica-ui-3/`)
- `mapa-antes.png` / `mapa-depois.png` / `mapa-folha-depois.png` — carta do mar + trilha horizontal de mares + controles de rota/zarpar sempre visíveis + folha `data-sheet` de detalhes e marcas.
- `filtros-ilhas-antes.png` / `filtros-ilhas-depois.png` / `filtros-ilhas-folha-depois.png` — busca + botão `Filtros` + lista das 2.608 ilhas visível logo na 1ª dobra, com os 8 filtros na folha `data-sheet`.
- `a-ilha-antes.png` / `a-ilha-depois.png` — cabeçalho enxuto, escolhas `.loc-opt-play` e lugares `[data-visit]` organizados sem overflow.
