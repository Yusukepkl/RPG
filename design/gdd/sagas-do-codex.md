# Sagas do códex no jogo (0.22.0)

Os 30 moldes de saga do códex (`docs/lore/codex/sagas`, dois por cultura e seis gerais) já estavam no pacote `mundo`, mas o diretor
das sagas só aceitava o formato dos moldes base e deixava todos de fora. Agora eles são as sagas do jogo.

## Como um molde do códex vira saga

| No códex | Na saga |
|---|---|
| Mar | A saga vem do mar onde o bando está: moldes desse mar e os gerais. Outro mar só quando este não tem pelo menos dois. |
| Gatilho (fama, facção, rival, mistério, dívida, ferida, mar) | Pesa na escolha junto com a fama do bando. |
| Etapa 1 | O gancho: "Em (ilha), (figura) traz a notícia: ..." |
| Etapas do meio | Notícias espalhadas entre o gancho e a crise, para quem está no mesmo mar. |
| Última etapa | A crise. |
| Custo de ganhar / de perder | O fim quando o bando ajudou / piorou. Ganhar também custa. |
| O que fica | O fim quando o bando não agiu. |
| Ilha ligada | A saga cai nela quando é do mesmo mar e não foi palco recente. |

## O que fica entre uma saga e outra

- As facções do códex ligadas ao molde esfriam quando o bando ajudou e esquentam quando ele piorou ou ninguém segurou.
- Quando o bando agiu na ilha da saga, ele guarda um pedaço do mistério ligado ao molde: a próxima pista pública, como numa investigação,
  com a saga como fonte. Sem o bando, nenhuma pista.
- Sem o bando, outro bando do códex que navega naquele mar fica com a saga: resolve a crise (fim sem o bando, bom) ou tira proveito dela
  (fim sem o bando, ruim). Sai no jornal, na cena de quem está no mesmo mar e no diário do capitão ("Quem ficou com a saga"). O mundo não espera o bando.

Moldes base (`SAGA_MOLDS`) continuam valendo se o códex não tiver pelo menos dois moldes válidos. Regras em `SAGA_CODEX_RULES` (02).
Testes SC-01 a SC-04 em `scripts/test-sagas-do-codex.mjs`.
