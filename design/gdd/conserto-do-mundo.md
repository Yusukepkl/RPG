# Conserto do mundo

## Visão
O que aparece na tela funciona, tem a ver com o lugar e chega a um fim.

## Sensação que buscamos
Seguir uma pista e descobrir a verdade. Saber que a espada está no fim antes da briga. Ouvir notícia do mar em que se navega.

## Regras

| Assunto | Regra | Onde fica o número |
|---|---|---|
| Mistério da ilha | Uma pista por vez, e depois uma cena para a resposta. Respeito +4 na ilha ao resolver | `solveMystery` (11) |
| Escolha de investigar | Descansa duas cenas entre uma oferta e outra. O registro da cena diz "pista X de N" | `clueTurn` (07) |
| Evento de porto | Os do códex entram no mesmo sorteio, com peso 3 e só os da cultura da ilha, e cada um acontece uma vez | `CODEX_EVENT_RULES` (02) |
| Evento do mundo | Termina depois de 12 dias | `WORLD_EVENT_DAYS` (02) |
| Notícia e boato | Só do mar do navio, do próprio bando ou o que já chegou à região | `rumorsHere` (11) |
| Peça gasta | Gasta, por um fio (10% ou menos) e quebrada | `gearWearLabel` (02) |

## Casos de borda
- Save com mais pistas que o total: a próxima cena é a da resposta.
- No mar não há mistério de ilha entre as escolhas.
- Luta ou momento de arco aberto: o mapa não zarpa e diz por quê.
- Evento que acaba com a escolha na tela: a escolha ainda vale naquela cena.

## Critérios de aceite
Testes CM-01 a CM-10 em `scripts/test-conserto-do-mundo.mjs` (`CM_ONLY=ID` roda só alguns).
