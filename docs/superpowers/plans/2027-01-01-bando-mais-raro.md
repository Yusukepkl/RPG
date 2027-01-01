# Bando mais raro: plano (PR 3)

**Objetivo:** gente para o bando aparece devagar, por um motivo, e às vezes é alguém raro. Quem morreu pode ser substituído.

Medido antes (3 campanhas de 300 cenas): convite já nos dias 1 e 2; 7 a 18 pessoas oferecidas; 6 a 13 deixadas para trás, prendendo a função.

1. Regras em `CREW_MEET` (02): dias entre uma pessoa e outra, chance de achar procurando, prazo de quem espera no porto, chance de gente rara.
2. `UVP_CREW_ENGINE` (11): `lostRole` (função de quem morreu ou saiu), `seekCompanion`, `meetReady`, e o passo do dia que solta quem ficou para trás.
3. Arco 1: o primeiro companheiro é de qualquer função. Arco 5: quem lê o cartaz também.
4. `generateCrewCandidate` (12): só quem está nesta ilha ocupa função; gente rara com rank no topo do mar, poder próprio e aprendizado mais rápido.
5. Cena (07) e Bando (08): falhar na procura também é história; selo de gente rara; a vaga diz quem a ocupava.
6. Testes em `scripts/test-bando-mais-raro.mjs`, medida de novo nas mesmas campanhas, ADR 0033, GDD e evidência.
