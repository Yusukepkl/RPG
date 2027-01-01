# O problema de cada ilha

Pedido do Jhon (2027-01-01): "toda ilha é a mesma coisa", "as coisas lá não funcionam".

## Como funciona

1. Ao chegar, a cena conta o que aperta a ilha, com o texto escrito dela.
2. O capitão pergunta por aí e recebe uma pista.
3. Aparecem três caminhos. Um combina com a pista. Os outros ajudam menos.
4. Também dá para tirar lucro, e a ilha piora.
5. O fim muda a ilha: o texto dela, a reputação, o preço e o que se comenta.

Os dez tipos: doença, fera, sumiço, estrago, cobrança, falta, briga, gente presa, ordem injusta e segredo.

## Números (`TROUBLE_RULES`, 02)

| O quê | Valor |
|---|---|
| Pontos para resolver | 3 |
| Caminho certo / outro caminho | 2 / 1 |
| Gente do ofício a bordo | +1 |
| Perguntar | 2 horas |
| Resolver | +8 de reputação na ilha, +1 de fama, +6% de mantimentos, preço mais leve |
| Ajudar pela metade | +2 de reputação na ilha |
| Tirar lucro | 7.000 B$ pela escala, -8 de reputação, -2 de ânimo, 3 horas, e o problema piora |
| Deixar para lá | em 12 a 21 dias piora (55%) ou se ajeita sozinho |

O lucro some depois que o bando já ajudou. Quem foi enfrentado guarda mágoa.

## Aceite

`scripts/test-problema-da-ilha.mjs` (PI-01 a PI-11).
