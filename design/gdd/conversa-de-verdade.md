# Conversa de verdade

Pedido do Jhon (2027-01-01): "A narração tá uma merda, não tem diálogos, as escolhas são as mesmas."

## Como funciona

1. A cada três cenas calmas ou mais, alguém presente chama o capitão e fala de uma coisa que está acontecendo ali.
2. As primeiras escolhas da cena são falas do capitão, entre aspas: perguntar, ajudar, brincar ou bater de frente.
3. Na cena seguinte o capitão diz aquilo, e a pessoa reage do jeito dela. Cabem duas respostas por conversa; bater de frente encerra antes.
4. O jogador também pode puxar conversa com quem está no cais, sem esperar.

## Assuntos

| Onde | Assunto | De onde vem |
|---|---|---|
| Ilha | problema, chegada, boato | `currentConflict`, `background` e `rumorHook` da ilha |
| Ilha | bando, cartaz | `living.islandLog` e a recompensa do bando |
| Ilha | mistério | próxima pista de `UVP_MYSTERY_ENGINE` |
| Ilha | meta, amizade, mágoa, criança | registro da pessoa |
| A bordo | rumo, aperto, ferida, noite | viagem, água, comida, casco, ferimento, hora |

O mesmo problema ou boato de uma ilha é contado uma vez. O tipo de assunto descansa 18 cenas, e a pessoa, 8.

## Números (`TALK_RULES`, 02)

| Resposta | Muda |
|---|---|
| Ganhar confiança | +1 na relação, uma vez por conversa |
| Ajudar no problema | 3 horas, 2% dos suprimentos, um favor registrado (+6 de reputação na ilha) |
| Dar uma mão | 2 horas, +1 na meta da pessoa e na relação |
| Ouvir o que não se conta | uma pista do mistério |
| Perguntar por alguém | um nome novo no dossiê |
| Bater de frente | -1 na relação, e acaba |
| Cuidar do bando / cortar | +2 / -2 no ânimo e no laço com quem falou |

## Aceite

`scripts/test-conversa-de-verdade.mjs` (CV-01 a CV-12).
