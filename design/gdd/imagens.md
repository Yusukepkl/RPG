# Imagens no jogo

> Status: implementado (2026-12-30). Decisão técnica: `docs/architecture/adr-0022-imagens-so-do-acervo.md`. Traço: `design/art/guia-ilustracoes.md`.

## Resumo
O jogo mostra só as imagens prontas do acervo (`public/assets/img/`), em estilo anime. Nada é gerado durante a partida.

## O que o jogador sente
A imagem já está lá quando a tela abre. Tocar nela abre a imagem grande. O que não tem imagem mostra uma silhueta quieta, sem botão.

## Regras
1. Ordem de busca: código do códex, nome, nome sem o que está entre parênteses. Sem nenhuma, silhueta.
2. Boato não mostra o rosto antes do encontro.
3. Cena mostra a ilha que o texto cita; se não cita nenhuma com imagem, a cena fica sem quadro.
4. Cultura e sistema de poder mostram a escada de estágios da própria afinidade.
5. Imagem que o jogador gerou no aparelho antes de 2026-12-30 continua valendo onde o acervo não tem outra.
6. A imagem só ilustra: nunca muda nem entra na partida.

## Casos de borda
- Sem rede: silhueta, e nova tentativa ao voltar para o jogo.
- Arquivo que não abre: volta a silhueta.

## Critérios de aceite
Os casos FIC e NAV de `scripts/test-imagens.mjs`.
