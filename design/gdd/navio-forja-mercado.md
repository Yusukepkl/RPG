# Navio, forja e mercado

## Visão
O navio cresce tábua por tábua, a arma ganha nome depois de apanhar junto com o dono, e o dinheiro vem de saber onde falta o quê.

## Sensação que buscamos
Olhar o porão, o mapa e a lista de quem espera uma entrega, e escolher a rota por causa disso.

Os números ficam em `public/js/02-rules-and-power-catalogs.js`. Preços na escala da East Blue; os outros mares seguem o preço por mar.

## Regras

### Navio (`SHIP_CRAFT`)
| Porte | Nível máximo | Porão | Preço no estaleiro |
|---|---|---|---|
| Barco pequeno | 1 | 20 | – |
| Escuna | 2 | 35 | 180.000 |
| Brigue | 3 | 55 | 600.000 |
| Galeão | 3 | 90 | 1.800.000 |

| Parte | Por nível |
|---|---|
| Casco | 12% menos desgaste no mar; no nível 2 a tempestade não molha a carga |
| Velas | Viagem 5% mais curta |
| Canhões | 15% menos emboscada e +2 de força na caça no mar |

| Nível | Trabalho | Volumes | Dias |
|---|---|---|---|
| 1 | 25.000 | 5 | 4 |
| 2 | 90.000 | 10 | 8 |
| 3 | 300.000 | 15, mais 2 escamas de colosso | 14 |

Os dias só contam com o navio parado naquele porto. Carpinteiro barateia o trabalho.

Navio novo, um porte acima: presa de uma luta vencida no mar contra rank A ou mais (2 dias para decidir), ou estaleiro de ilha Aliada (10% por dia, 10 dias
para decidir). Depois disso, 120 dias sem outro. Trocar vende o antigo, leva a carga, tira 4 de moral e deixa as obras. Vender a presa rende 25%.

### Forja (`FORGE_RECIPES`)
Oito receitas, três de rank C, três de B e duas de A. Cada uma pede volumes e material de criatura (ou um dos três materiais raros), leva 3, 6 ou 12 dias e
rende uma peça do catálogo. Uma encomenda por vez, buscada no mesmo porto; depois de 60 dias o ferreiro vende. O rank não passa do que a região trabalha.

### Arma com nome (`NAMED_WEAPON`)
Depois de 5 vitórias na mão do capitão, ele escolhe entre três nomes ou deixa sem.
| Fama | Conhecida | Força a mais |
|---|---|---|
| 0 | Só pelo bando | 0 |
| 10 | Nos portos | 1 |
| 30 | Neste mar | 2 |
| 70 | Cantada em taverna | 3 |

Vitória dá 1 de fama, mais 2 por rank que o vencido tinha acima do capitão. Na derrota, é a primeira peça que levam. Com fama 30, um ladrão pode agir em
porto (2% por dia, metade com a vigia certa) e fica 10 dias na ilha. Quebrada, refazer custa três vezes e tira 30% da fama.

### Tratos (`DEAL_RULES`)
A cada 4 dias, 45% de chance de alguém da ilha ter um. No máximo dois abertos.
| Trato | O que pede | Prazo |
|---|---|---|
| Carga | Levar 5 ou 10 volumes | O dobro da viagem, mais 6 dias |
| Recado | Chegar | O dobro da viagem, mais 6 dias |
| Busca | Trazer o que falta ali; paga 30% acima da tabela | 35 dias |
| Caça | Trazer material de criatura | 35 dias |

Cumprir: pagamento, +5 com a ilha, +1 de respeito na rua. Faltar: −8 com a ilha, +2 de infâmia, −3 de honra.

### Comércio (`TRADE_RULES`)
Lotes de 5 volumes de cinco mercadorias. Uma ilha que tem muito de uma coisa vende por até 30% menos; onde falta, custa até 45% mais. Vender rende 90%, menos a
tarifa. O porto para de comprar quando está cheio. A Marinha toma a pólvora nos portos dela. Navio perdido leva a carga; saque leva metade.

### Criaturas (`BEAST_RULES`)
Rastro por 4 dias, 22% em terra e 25% no mar. Estudar são três dias diferentes: o boato, o que se confirma e o ponto fraco. Perto de uma três ranks acima, 35% de troco.

Força do bando = 2 × (rank do capitão + 1) + metade da soma dos ranks do bando + estudo (até 4) + canhões.
| Rank | E | D | C | B | A | S | SS | SSS |
|---|---|---|---|---|---|---|---|---|
| Pede | 3 | 5 | 8 | 12 | 17 | 24 | 32 | 42 |

Alcançou: cai, dá material, fama e some por 60 dias. A partir de 70%: escapa e fere alguém. Abaixo: fere o capitão também. De S para cima, foge até ser estudada e
perseguida duas vezes.

### Taverna (`TABLE_GAMES`)
De 15h em diante, uma mesa a cada três dias, um jogo por dia.
- Braço de ferro: rank decide; no empate, fôlego 60 ou mais.
- Cartas: o jeito do outro conta a mão dele. Pagar, dobrar ou largar.
- Aposta: um dos dois está machucado, e dá para ver.

Três vitórias numa ilha fecham a mesa por 20 dias e tiram 3 com a ilha.

## Casos de borda
- Cela, crise e arco 5 no auge: nada disso aparece.
- Trocar de navio leva carga e tratos para o nome novo.
- Navio recuperado volta com as obras.
- Sem navio próprio não há porão, comércio nem trato.

## Dependências
`design/gdd/ritmo-e-consequencia.md`, `design/gdd/mundo-vivo.md`, `design/gdd/vida-a-bordo.md`.

## Pronto quando
`scripts/test-navio-forja-mercado.mjs` passa (22 testes, NF-01 a NF-22).
