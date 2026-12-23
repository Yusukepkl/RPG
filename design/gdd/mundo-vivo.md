# Mundo vivo (GDD curto)

O mundo anda com ou sem o capitão. Tudo sai da semente da campanha e do relógio único;
nada é sorteado na hora da tela. Implementação: ADR-0003.

## O que vive
- **Tempo e mar:** frentes por região (brisa, nevoeiro, tempestade, ciclone). Ciclone fecha porto.
  Navegador a bordo enxerga a previsão; Vigia alivia o desgaste.
- **Facções e bandos:** 13 facções com metas e passos (patrulha, cartaz, bloqueio, tomada, caçada,
  leilão, recrutamento, sabotagem...), calor por região e nota com o bando. Marcos do Chapéu de
  Palha acontecem no calendário.
- **Economia:** preço por ilha = mar × tempo × bloqueio × choques × falta × faixa com o dono.
  Compra mexe no estoque; os dias repõem.
- **Consequências e jornal:** ato visto vira boato, nota de facção (com atraso), choque de preço e
  cartaz BNT depois do arco 1. O jornal chega em edições de até 6 notícias.
- **Gente:** cada conhecido tem rotina por hora e maré e uma meta que termina com efeito (quita,
  foge, abre banca, muda de ilha, vira pirata, treina). Lembra do que viu o bando fazer.

## O capitão no meio
- **Passo de facção na ilha:** ajudar (nota +5, passo sai agora), atrapalhar (nota −10, calor +1,
  relógio −1) ou lucrar (berries pela faixa do mar, nota −3). Ficar de fora: o passo cai no dia dele.
- **Encontros:** caçada ao bando (45%) e calor de patrulha (12% por ponto, teto 60%) puxam
  encontros daquela facção.
- **Preso:** entregue à Marinha no porto paga o cartaz dele (sem cartaz, o piso do rank; civil não).

## O que o jogador vê
Mundo Vivo: facções, jornal, cartazes e faixas, partes do preço. Local: movimento de cada lugar e
quem está fora agora. Mecânicas: entregar preso. O narrador recebe um resumo em prosa.

## Ajuste
Valores em `FACTION_INTERVENTION`, `ENCOUNTER_PRESSURE`, `FACTION_TUNING`, `ECONOMY_TUNING`,
`NPC_GOAL_TUNING`, `DEED_TUNING` e `WEATHER_TUNING` (02).
