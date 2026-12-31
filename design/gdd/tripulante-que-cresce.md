# Tripulante que cresce

## Visão
O bando muda com o que vive. Ninguém nasce pronto e ninguém é escolhido: cada um sobe devagar, por treino, luta e feito.

## Sensação que buscamos
Olhar para alguém que embarcou fraco e lembrar de cada briga que mudou aquela pessoa.

## Regras

### Rank e domínio
| O que aconteceu | Pontos de rank | Domínio |
|---|---|---|
| Treino sozinho (um por dia) | 1 | 4 |
| Aula com quem sabe mais (uma por dia) | 2 | 7 |
| Vencer alguém um rank abaixo | 1 | 0 |
| Vencer alguém do mesmo rank | 3 | 3 |
| Vencer alguém acima | 5 | 6 |
| Perder para alguém à altura | 1 | 1 |

Só uma luta por dia conta. Contra gente dois ranks abaixo não vem nada. Em "bem lento" tudo anda metade.

Pontos para passar de rank: E 12, D 30, C 70, B 150, A 300, S 600, SS 1.200. No topo, falta vencer alguém do próprio rank ou acima. O
mar onde o bando está limita o rank.

No topo do estágio há o muro do capitão (`POWER_GATES`): vitória contra gente à altura ou dias de aula com quem está acima.

### Efeito na luta
5% por estágio acima ou abaixo do esperado para o rank; 3% por estágio do segundo caminho; 5% da fruta; 5% do armamento. Fica entre 0,9 e 1,25.

### Fruta do Diabo
- Chance: 8% num saque, 3% ao vencer alguém de rank A ou mais, 3% numa ruína. Só depois do arco 1, com 150 dias entre uma e outra.
- Escolha: oferecer a até duas pessoas, vender (só em porto sem lei) ou jogar no mar.
- Aceita quem confia: afinidade menos tensão com o capitão de 35 (impulsivo e curioso), 45 (orgulhoso), 55 (demais), 65 (reservado) ou 70 (prudente).
- Custo: não nada e não desfaz; no convés bate 15% mais fraco; em tempestade tem 6% por dia de cair no mar e se ferir. Orgulhosos e
  impulsivos ficam com 5 de tensão com quem comeu.
- Vender paga bem e soma 8 de calor aos caçadores.

### Haki
Cada tipo tem as próprias marcas, uma por luta e por tipo, com 7 dias entre elas. Só conta contra gente mais forte, de rank C para cima.

| Tipo | A pressão | Marcas | Efeito |
|---|---|---|---|
| Observação | sair ferido e continuar | 3 | quase nunca leva o golpe em cheio |
| Armamento | bater por três rodadas em quem não cede | 4 | alcança corpo intangível |
| Haki do Rei | rank A, inimigo S, alguém do bando no chão ou o capitão quase caindo | 6 | o bando treme menos |

### Escola
Ilha de uma cultura com poder que se aprende. O mestre aceita pela relação ou pelo laço com a cultura, e nunca numa ilha de portas fechadas. São 21
dias de aula na ilha (mais em "bem lento"), com a pessoa fora do serviço. No fim abre o segundo caminho, do zero. Se recusar, só ouve de novo em 10 dias.

### Um ensina o outro
Quem está acima no mesmo poder, ou no rank, ensina. Cansa 10 de estamina de quem ensina e soma 1 de afinidade entre os dois. Acontece por pedido
na cena ou por conta própria.

### Prova para entrar
Vale para gente de rank C ou mais, do rank do capitão para cima, depois do arco 1.
- **Recusa:** dois ranks acima do capitão, má fama ou relação ruim, ou 20% por ter a própria vida. Dá para tentar de novo em 30 dias.
- **Vitória:** derrubar alguém de um rank abaixo do dela, ou mais.
- **Favor:** 15% dos mantimentos.
- **Trabalho:** 3 dias na ilha.

## Casos de borda
- Sem ninguém livre, não há aula nem oferta. Quem está preso, ferido demais ou na escola não ensina.
- Zarpar no meio da escola para a contagem; ela volta quando o bando voltar.
- Fruta achada com todo mundo recusando continua no porão até ser vendida ou jogada fora.
- O arco 5 esperando gente não pede prova a quem vem procurar o bando.

## Dependências
`UVP_CREW_ENGINE`, `UVP_COMBAT_RESOLVER`, `POWER_GATES`, `POWER_MASTER_RULES`, `ISLAND_WELCOME`, `FRUITS_CATALOG`.

## Ajustes
Tudo em `CREW_GROWTH`, em `public/js/11-expansion-engines-v6.js`.

## Critérios de aceite
`scripts/test-tripulante-que-cresce.mjs` (25 testes, `TQ_ONLY=ID`).
