# Primeira tela leve: evidência (2026-12-29)

Perfil de iPhone 13 no Chromium, com a pasta `dist` servida em brotli, como a Vercel serve. Não foi medido em iPhone de verdade
nem no endereço publicado.

| | Antes | Depois |
|---|---|---|
| Baixado até a primeira tela, comprimido | 2,31 MB | 1,04 MB |
| O mesmo, sem compressão | 9,75 MB | 4,20 MB |
| Chega sozinho logo depois (`mundo.js`), comprimido | 0 | 0,52 MB |
| Primeira imagem na tela, 9 Mbps e processador 4x mais lento | 0,68 s | 0,29 s |
| Jogo pronto, nas mesmas condições | 3,2 s | 1,9 s |

| Imagem | O que mostra |
|---|---|
| `2026-12-29-primeira-tela-leve-1-abertura.png` | A primeira tela com o texto do mundo ainda sem chegar |
| `2026-12-29-primeira-tela-leve-2-retomada.png` | Partida salva, reaberta no mesmo ponto |
| `2026-12-29-primeira-tela-leve-3-mapa.png` | Mundo, sem baixar mais nada |
| `2026-12-29-primeira-tela-leve-4-poderes-abrindo.png` | Poderes enquanto o pacote de jutsus não chega |
| `2026-12-29-primeira-tela-leve-5-poderes-sem-rede.png` | A mesma tela sem rede, com o botão |
| `2026-12-29-primeira-tela-leve-6-poderes-aberto.png` | A mesma tela depois de "Tentar de novo" |

Testes: `scripts/test-primeira-tela.mjs` (10), também contra o `dist` com `UVP_BASE_URL`.
