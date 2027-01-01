# Conserto do mundo (reclamações do Jhon de 01/01, parte 1)

Seis PRs, nesta ordem: 1 conserto do mundo; 2 aba "A ilha"; 3 bando (médico que volta, convites raros, tripulante raro);
4 ritmo até a Grande Linha; 5 narração com diálogo; 6 ilhas com problema próprio. Cada um parte da main atual.

## Causas achadas (12 campanhas de 400 cenas na VM e toque em todos os botões no iPhone 13)

| Reclamação | Causa | Conserto neste PR |
| --- | --- | --- |
| "3/6, 10/6" | A cena somava pista sem fim ao mesmo mistério e nunca cruzava nem provava | Mistério da própria ilha, pistas do códex, resposta no fim |
| Evento não funciona | Evento de porto expirava uma cena antes: escolher na última cena dava "a chance passou" | A escolha vale até o fim da cena em que foi oferecida |
| Evento não ativa | 192 eventos do códex sem ninguém que os chamasse; rank e fama lidos de campos que não existem | Entram no sorteio do porto, com o rank de verdade |
| Evento de outro mar | A cena lia as 4 notícias mais novas do mundo inteiro | Só o mar do navio, ou o que é do próprio bando |
| Evento "ativo" para sempre | EVT-001 a 010 nunca terminavam | Terminam depois de WORLD_EVENT_DAYS |
| Coisa que não funciona | Zarpar pelo mapa deixava a cena do porto antigo aberta | Zarpar e dia de mar pelo mapa viram cena |
| Item quebra sem aviso | wearSlot só anotava depois de quebrar | Aviso ao ficar gasta, quase quebrando e quebrada, na luta e na cena |

## Peso

CULTURE_EVENTS.t sai da abertura e vai no pacote `mundo` (o jogo já espera esse pacote antes do primeiro toque).

## Testes

scripts/test-conserto-do-mundo.mjs (CM_ONLY=ID). Evidência em production/qa/evidence/.
