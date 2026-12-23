# Imagens no jogo

> Status: implementado (2026-12-23). Decisão técnica: `docs/architecture/adr-0010-imagens-pela-ficha.md`. Traço: `design/art/guia-ilustracoes.md`.

## Resumo
Personagens, ilhas e itens ganham ilustração em estilo anime, presa à ficha: aparência, ofício, gênio, cultura e lugar.

## O que o jogador sente
Quem a narração apresenta passa a ter rosto, e o mesmo rosto volta em toda tela.

## Regras
1. Ordem de busca: acervo, imagem guardada no aparelho, desenho novo no servidor. Sem nenhuma, fica a silhueta.
2. Quem já tem ficha visual no acervo é desenhado por ela. Os outros saem dos dados do jogo, sempre com os mesmos traços.
3. Boato não tem imagem: ela aparece depois do encontro.
4. O nome próprio nunca vai no pedido ao gerador.
5. No modo automático, só se desenha o que está na tela: gente encontrada, tripulação, ilha atual e peças do baú. Atlas e loja esperam o toque.

## Ajustes
| Ajuste | Onde | Padrão |
|---|---|---|
| Desenhar sozinho, só ao tocar ou não desenhar | Conforto e sistema | sozinho |
| Imagens novas por dia | `IMAGE_DAILY_LIMIT` no servidor (0 desliga, `sem-limite` libera) | 20 |
| Pasta das imagens no servidor | `ILLUSTRATION_DIR` | `data/ilustracoes` |

## Casos de borda
- Cota do dia no fim: um aviso só, e a silhueta fica até o dia seguinte.
- Sem servidor ou sem chave: só acervo e silhueta.
- O gerador recusa a ficha: fica a silhueta e a janela explica.
- Falha no desenho: a cota volta.

## Critérios de aceite
Os casos FIC-01 a FIC-06 e NAV-01 a NAV-07 de `scripts/test-imagens.mjs`.
