# Tripulação viva, procedência e memória da ilha

## Resumo
Quem não recebeu tarefa decide o próprio dia, com custo e resultado reais. Peças têm história. Ilhas lembram.

## Fantasia do jogador
Comandar gente com vontade própria, que às vezes ajuda sem ninguém pedir e às vezes discorda.

## Vontade própria (`CREW_FREE_ACTS`, `CREW_ACT_TUNING`)
- Até 2 pessoas por cena. Quem está há mais tempo sem agir vem primeiro.
- Fica de fora quem está morto, preso, com tarefa pedida ou descansando.
- Peso do ato = (função 3 + subclasse 1 + gênio 1 a 4) × necessidade (0 a 3). Repetir o último ato: × 0,25.
- Abaixo de 35% de estamina a pessoa descansa e recupera 45%.
- Na crise e na fuga do arco 5 ninguém age sozinho.

| Ato | Ganho | Custo além da estamina |
|---|---|---|
| Consertar o casco | +3 casco | 1 mantimento |
| Pescar | +3 mantimentos | nenhum |
| Cozinhar | +3 moral, −3 tensão | 2 mantimentos |
| Cuidar de feridos | 1 dia a menos | 1 mantimento |
| Conferir a rota | −3 cansaço | nenhum |
| Vigiar | −1 ponto de calor até a cena seguinte | nenhum |
| Tocar música | +2 moral, −5 tensão | nenhum |
| Treinar | +1 treino | nenhum |
| Estudar peça | procedência confirmada | nenhum |
| Ouvir boato | um nome no dossiê | gorjeta (60 na escala do mar) |
| Ajudar moradores | +2 reputação local | 1 mantimento |
| Dar comida (contra a ordem) | +4 reputação local | 4 mantimentos, +6 tensão |
| Apostar (contra a ordem) | 45% de ganhar 200 na escala do mar | perde a aposta, +6 tensão |
| Reclamar | o bando ouve | 2 moral, +6 tensão |

A tensão com o capitão cai 1 por cena.

## Treino
Em formação (0): peso 1. Firme (4 treinos): 1,1. Afiado (10 treinos): 1,2.

## Convívio
Em 45% das cenas, com duas pessoas livres, um momento a dois muda a relação e entra em "Vida entre eles".

## Procedência
Compra e tesouro nascem confirmados. Saque, mar, achado e Mercado Negro nascem como boato, e o mercador paga 90%
até alguém estudar a peça. Peça com dono no mundo, equipada, soma 1 ponto de calor aos caçadores.

## Postura da ilha (reputação local)
40 Aliada, 15 Amigável, −10 Neutra, −30 Desconfiada, −60 Hostil, abaixo disso Proibida.

## Casos de borda
Bando vazio ou sem ninguém livre: o cartão diz isso. Nada passa de 0 ou 100, e o cofre nunca fica negativo.

## Dependências
`UVP_CREW_ENGINE`, `UVP_EQUIPMENT_ENGINE`, `UVP_LIVING_WORLD`, `UVP_SOCIAL_MEMORY`, `UVP_NPC_ENGINE`.

## Critérios de aceite
`scripts/test-ideias-jogo-anterior.mjs`.
