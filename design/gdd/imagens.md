# Imagens no jogo

> Status: implementado (2026-12-23). Decisão técnica: `docs/architecture/adr-0011-imagens-pela-ficha.md`. Traço: `design/art/guia-ilustracoes.md`.

## Resumo
Tudo no jogo (personagens, ilhas, itens, cenas, criaturas, poderes, navios e bandeiras) pode ganhar ilustração em estilo anime, presa à ficha: aparência, ofício, gênio, cultura e lugar.

## O que o jogador sente
O selo "Gerar" aparece em cada imagem que falta. Quem a narração apresenta pode ganhar rosto na hora, e o mesmo rosto volta em toda tela.

## Regras
1. Ordem de busca: acervo, imagem guardada no aparelho, desenho novo no servidor. Sem nenhuma, fica a silhueta. Criatura, poder e bandeira são achados pelo código do códex e, sem ele, pelo nome.
2. Quem já tem ficha visual no acervo é desenhado por ela. Os outros saem dos dados do jogo, sempre com os mesmos traços.
3. Boato não mostra o rosto do acervo antes do encontro, mas o jogador pode gerar como o imagina.
4. O nome próprio nunca vai no pedido ao gerador.
5. Imagem do acervo fica como está, sem "Gerar de novo".
6. O padrão é gerar só ao tocar. No modo automático, só se desenha o que está na tela: gente encontrada, tripulação, ilha atual e peças do baú. Atlas e loja esperam o toque.

## Ajustes
| Ajuste | Onde | Padrão |
|---|---|---|
| Gerar sozinho, só ao tocar ou não gerar | Conforto e sistema | só ao tocar |
| Quem gera | `IMAGE_PROVIDER` no servidor (`antigravity` ou `gemini`) | Antigravity, se instalado; senão a chave |
| Servidor na internet (celular) | etiqueta `uvp-imagens` em `game.html` (em localhost vale o servidor local) | função `ilustracao` no Supabase |
| Imagens novas por mês nesse servidor | `IMAGE_MONTHLY_LIMIT` | 280 |
| Código que libera a geração | `CODIGO_DO_JOGO` no servidor; digitado uma vez no aparelho | sem ele, desligado |
| Endereço do Antigravity | `AGY_PATH` | procurado sozinho |
| Imagens novas por dia | `IMAGE_DAILY_LIMIT` no servidor (0 desliga, `sem-limite` libera) | 20 pela chave; sem teto pelo Antigravity |
| Pasta das imagens no servidor | `ILLUSTRATION_DIR` | `data/ilustracoes` |

## Casos de borda
- Cota do dia no fim: um aviso só, e a silhueta fica até o dia seguinte.
- Sem gerador: o botão vira pedido no GitHub (selo "Pedida") e a imagem aparece quando o Antigravity a entrega.
- Antigravity sem conta, sem cota: a janela diz o motivo.
- O gerador recusa a ficha: fica a silhueta e a janela explica.
- Falha no desenho: a cota volta.

## Critérios de aceite
Os casos FIC-01 a FIC-07 e NAV-01 a NAV-14 de `scripts/test-imagens.mjs`.
