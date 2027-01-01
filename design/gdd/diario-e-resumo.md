# Diário do capitão e resumo ao abrir (0.22.0)

Melhorias 7 e 34 do plano: quem volta depois de dias sem jogar sabe onde a história parou, e o diário guarda cada capítulo da viagem.

## Diário do capitão

Na aba Diário, acima das missões. Um capítulo para o começo, um para cada arco (2 a 5) e um para cada saga, do mais novo ao mais velho,
até 12. Cada capítulo diz:

- os dias e o lugar;
- como acabou (o desfecho da saga ou o resumo do arco);
- os feitos do bando, os três mais frequentes, pelos atos que o mundo já registra;
- as perdas: quem morreu e quem deixou o bando;
- as dívidas novas e as promessas (dadas, cumpridas e quebradas).

A saga guarda o capítulo dela ao fechar, em poucos bytes, porque o mundo só guarda os 80 atos mais novos. O resto é lido na hora.
Depois de uma saga, a calma até a próxima aparece como "Depois da saga N" quando teve algo para guardar.

## Resumo ao abrir

Na primeira cena depois de abrir o jogo, em cima da cena, o cartão "Até aqui", com até quatro parágrafos curtos:

1. o dia e onde o bando está (ou para onde navega);
2. a saga aberta, ou como acabou a última, ou o arco de agora;
3. o que o capítulo de agora já guardou;
4. o que falta: palavra ou dívida com prazo em até 10 dias, feridos do bando, alguém para enterrar.

Some na cena seguinte, com ou sem o toque em Seguir. Campanha nova não tem resumo.

Regras em `DIARY_RULES` (02); motor em `UVP_ARCS.diary` e `UVP_ARCS.recap` (11). Testes DR-01 a DR-06 em `scripts/test-diario-e-resumo.mjs`.
