# Imagens de criaturas, bandeiras e poderes: evidência (2026-12-29)

Chrome de verdade, tela de 390 × 844 (celular), com `public/game.html` servido por `server.ts` e o acervo do repositório.

| Imagem | O que mostra |
|---|---|
| `2026-12-29-imagens-criacao.png` | As 12 afinidades da criação, cada uma com a imagem do acervo |
| `2026-12-29-imagens-ficha-poder.png` | O poder do capitão na ficha da tripulação |
| `2026-12-29-imagens-criaturas.png` | Bestiário do Códex com as criaturas do acervo |
| `2026-12-29-imagens-local.png` | A criatura de que se fala na ilha, na aba Local |
| `2026-12-29-imagens-bandos.png` | Bandos do Mundo com a silhueta da bandeira, à espera da parte 4 do Kaggle |

Acervo: 186 criaturas e 33 poderes com imagem; 16 fichas de criatura sem imagem e nenhuma bandeira ainda (silhueta).
`vite build` sem nenhum aviso do acervo (eram 144).

Testes: `IMG_ONLY=NAV-16 node scripts/test-imagens.mjs` e `src/server/acervoIndex.test.ts`.
