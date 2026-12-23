# As 12 culturas na história

## Resumo
Cada cultura tem uma história que anda no relógio do mundo. O capitão pode chegar a tempo, mexer nela ou só ler no jornal.

## Fantasia do jogador
Navegar num mundo onde coisas grandes acontecem sem ele, e onde a gente de cada cultura lembra o que ele fez.

## Marcos (`CULTURE_MILESTONES`, `CULTURE_TUNING`)
- 66 marcos: 11 culturas, 6 cada. O primeiro perto do dia 24, depois um a cada 7 dias, com variação de até 3.
- O boato corre 8 dias antes. A escolha abre 3 dias antes e fecha no dia do marco.
- Peso dos fins:

| Ato do capitão | Melhor | Padrão | Pior |
|---|---|---|---|
| Nenhum, assistir ou lucrar | 20 | 60 | 20 |
| Ajudar | 70 | 28 | 2 |
| Atrapalhar | 5 | 35 | 60 |

- O fim anterior puxa 10 pontos para o mesmo lado. Sem a figura principal, 20 pontos vão para o pior.

| Escolha | Laço | Nota com a facção da cultura | Preço |
|---|---|---|---|
| Ajudar | +2 | +5 | o da tabela abaixo |
| Atrapalhar | −2 | −8 | o da tabela abaixo |
| Lucrar | −1 | −2 | nenhum, e paga em berries |
| Assistir | 0 | 0 | nenhum |

Ajudar também soma 1 com as culturas aliadas e tira 1 das que têm rixa.

## Preços (`CULTURE_COSTS`)
| Preço | Efeito | Aparece se sobrar |
|---|---|---|
| Comida do porão | −8 mantimentos | 5 |
| Madeira do próprio casco | −8 casco | 20 |
| O capitão sai machucado | ferimento leve de 4 dias | sempre |
| Um dia inteiro | 24 horas | sempre |
| Moedas do cofre | um quarto do ganho da região | o valor |
| O nome do bando na boca da guarda | +1 de calor | sempre |

## Laço
−5 Portas fechadas, −2 Olhar torto, 0 Desconhecidos, 1 Bem recebidos, 3 Amigos, 5 Gente da casa.
- 3 ou mais: a cultura avisa de longe, poupa 5 de casco na fuga do arco 5 e dá uma pista da verdade.
- −3 ou menos: ninguém dela conta mais nada ao bando.

## Eventos e festas (`CULTURE_EVENTS`)
- 72 eventos (3 locais, 2 regionais e 1 raro por cultura) e 24 festas.
- 35% por cena no porto, com 4 cenas de folga. O evento fica aberto 2 cenas e não se repete na partida.
- Peso: local 6, regional 3, raro 1. Local e festa só em ilha da cultura.
- Festa abre 5 dias a cada 60 e rende 6 de moral.

## Pessoas comuns
96 civis (8 por cultura), com idade, ofício e rotina. Aparecem no porto, nunca em boato.

## Formato dos dados
Moram no códex único (`docs/lore/codex/README.md`) e chegam ao jogo por `npm run codex`: coleções `CULTURE_MILESTONES`
(`culturas/<cultura>/marcos-no-jogo.md`), `CULTURE_EVENTS` (`eventos-no-jogo.md`) e `WORLD_FOLK` (`personagens/`).
- Marco: `{ key, culture, n, title, region, figures, t }`. Textos em `t`: `at` (ilha fixa, opcional), `boato`, `sinal`,
  `antes: [se o anterior acabou melhor, se acabou pior]`, `padrao`/`melhor`/`pior: [texto, efeitos]`,
  `ajudar`/`atrapalhar: [rótulo, risco, preço, prosa, extra]`, `lucrar: [rótulo, risco, prosa]`, `assistir: [rótulo, prosa]`.
- Evento e festa: `{ id, culture, scope, title, regions, figures, t }`. Textos em `t`: `sinal` e `a`/`b`/`c: [rótulo, risco, preço, prosa, laço, efeitos]`.
- No texto, `{ilha}` é o lugar e `{1}` a primeira figura. "de {1}" contrai sozinho.
- Efeitos, em lista: `shock:tipo:força`, `heat:facção:n`, `people:facção:n`, `pact:facção|facção`, `fora:figura`, `ferido:figura` (30 dias), `paz`, `paga`, `alegria`.
- `cultureDataIntegrity()` confere tudo.

## Casos de borda
Save antigo, ilha destruída, figura morta ou no bando, crise do arco 5 na mesma ilha e cofre vazio: ver ADR-0010 e os testes.

## Critérios de aceitação
`scripts/test-culturas.mjs` (27 testes, `CU_ONLY=ID` roda só alguns).
