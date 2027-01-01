# Bando mais raro

## Visão
Cada pessoa do bando é um acontecimento. Ela aparece por um motivo, com dias entre uma e outra.

## Fantasia do jogador
Lembrar de onde veio cada um, sentir a falta de quem morreu e reconhecer na hora alguém fora do comum.

## Regras
- **Quem se oferece:** no mínimo 12 dias entre uma pessoa e outra. No arco 1, o primeiro companheiro vem a partir do dia 4, se viu o capitão agir, e o
  navegador a partir de 6 dias depois dele.
- **Quem o capitão procura:** uma vez a cada 2 dias na mesma ilha. Nem sempre acha.
- **Quem espera:** segue a vida depois de 20 dias sem convite. Quem pediu uma prova ou foi vencido na luta continua esperando.
- **Vaga de quem morreu ou saiu:** volta a aparecer a partir de 5 dias, e com certeza a partir de 25.
- **Função que falta:** médico e navegador pesam mais, depois cozinheiro e carpinteiro.
- **Gente rara:** rank no topo do mar, poder próprio, aprendizado 1,5 vez mais rápido e selo no Bando.

## Fórmulas
- Procurar: 35% de achar; 55% com menos de três pessoas no bando (acha depois de 2 falhas); 60% com uma vaga aberta por
  perda. Com o bando maior, acha depois de 4 falhas seguidas.
- Raro: 12% por pessoa; depois de 6 pessoas comuns, a seguinte é rara.
- Vaga por perda: 65% de chance de a próxima pessoa ter a função, entre o dia 5 e o dia 25.

## Casos de borda
- Bando cheio: ninguém é procurado.
- Ninguém cabe na função perdida: o sorteio volta ao normal.
- Caixa menor que o pedido: o convite não aparece entre as escolhas.

## Dependências
Calendário do mundo, arco 1, arco 5, provas de tripulante, mortes e despedidas.

## Ajustes
`CREW_MEET` em `public/js/02-rules-and-power-catalogs.js`.

## Critérios de aceite
`scripts/test-bando-mais-raro.mjs` (`BR_ONLY=ID`, `BR_SHOTS=pasta`).
