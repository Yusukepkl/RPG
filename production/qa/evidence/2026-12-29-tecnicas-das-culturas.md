# Técnicas das 12 culturas: evidência (2026-12-29)

Tela de 390 x 844 no Chromium, com a pasta `dist` servida em brotli, 9 Mbps e processador 4x mais lento, três aberturas (vale
a do meio). Não foi medido em celular de verdade nem no endereço publicado.

| | Antes (main) | Depois |
|---|---|---|
| Baixado até a primeira tela, comprimido | 1.036 KB | 1.038 KB |
| Texto do mundo, que chega sozinho depois | 518 KB | 518 KB |
| Jogo pronto | 1,85 s | 1,85 s |
| Técnicas da cultura do capitão, comprimidas | não havia | 11 a 14 KB (32 a 38 KB abertas) |
| Espera por esse pacote | não havia | 0,08 s |

| Imagem | O que mostra |
|---|---|
| `2026-12-29-tecnicas-das-culturas-1-criacao.png` | O que cada caminho ensina, na criação |
| `2026-12-29-tecnicas-das-culturas-2-luta.png` | A técnica usada na luta, contada pela cena |
| `2026-12-29-tecnicas-das-culturas-3-ficha.png` | As técnicas aprendidas e a próxima, na ficha do capitão |

Testes: `scripts/test-tecnicas-das-culturas.mjs` (16).
