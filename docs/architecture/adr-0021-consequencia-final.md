# ADR-0021: Ritmo e consequência, o que faltava da 0.18.0

- **Status:** Accepted (2026-12-30)
- **Contexto:** as três partes de "Ritmo e consequência" (ADR-0016) deixaram de fora o muro de estágio de verdade, a derrota grande, a
  escolha na criação, a morte de tripulante, a ilha que cobra pelo que lembra, a dívida que alguém vem buscar e o saque. No arco 1 e no
  arco 5 o mundo ainda girava em volta do capitão: gente aparecia por contagem de cenas e o cartaz dele era sempre o maior.
  Regras do Jhon: progressão lenta, ninguém escolhido nem herdeiro, sem dom de nascença, consequência real. GDD em
  `design/gdd/ritmo-e-consequencia.md`.

## Decisões

1. **O muro não abre com treino.** `POWER_GATES` vale do segundo ao quinto estágio, para a afinidade e para a fruta. Só passa quem vence alguém à
   altura usando o poder (ou força o limite contra essa pessoa, no quarto) ou quem tem dias de aula com um mestre, já no muro. Troca a
   contagem de treinos sozinho do ADR-0012.
2. **Campanha nova não sorteia talento nem dom de nascença.** Os nomes antigos continuam em `POWER_POTENTIAL` só para o save que já os tinha.
3. **Ritmo e risco moram em `state.meta`** (`pace` e `crewDeath`) e valem até o fim. Save sem os campos abre como "lento" e sem morte.
4. **Uma perda grande por vez.** `COMBAT_FLOW.defeat.big` troca a peça roubada e o tripulante preso por cela, carga ou navio. Não vem no arco 1, nem em terra
   contra quem é mais fraco e não veio atrás do bando, nem duas vezes em 12 dias. A cela é um lugar da história, com saídas que sempre funcionam: a fuga
   planejada não é sorteada.
5. **Sem navio, a história segue de carona.** `nextStopToward` aponta a próxima parada do mesmo mar também para quem anda de passagem.
6. **Morte tem três rodadas de aviso.** O primeiro aviso nunca mata na mesma rodada, e a escolha de salvar fica na cena e no placar. O corpo
   fica em `living.fallen` até o funeral.
7. **A ilha usa a reputação que já existia.** `ISLAND_WELCOME` traduz a postura em preço, em ajuda a quem procura o bando e em portas fechadas. Comida e
   barco nunca fecham, para ninguém ficar preso numa ilha.
8. **Dívida tem dono.** Quem empresta é uma pessoa do mundo. O juro para em quatro vezes o valor, e depois do prazo vem gente cada vez mais forte, até o
   próprio credor. Palavra quebrada e ajuda não devolvida usam a mesma cobrança.
9. **Saque é luta.** Não há botão de lucro: o mercante tem guarda, e o ato pesa mesmo quando o porão fica para trás.
10. **O arco 1 anda pelo calendário.** `ARC1_RULES.pacing` conta dias. A rival já vinha para a ilha; o antagonista só persegue quem mexeu com ele; quem pede
    vaga viu o capitão agir.
11. **Três Supernovas pelos feitos.** `rankPublicDeeds` ordena, e `supernovaBounty` não tem peso por cargo: um tripulante pode valer mais que o capitão.
    Com menos de três a bordo a catástrofe espera. Isso **substitui o ponto 5 do ADR-0008** no que dizia de `shortCrewDays`.
12. **Culpa pede prova.** Todo ato escondido guarda `proof` ou fica escondido para sempre. A armação do arco 5 é a única exceção.
13. **Duelo e luta por assento são lutas comuns** (`exchange`), com o bando de fora no duelo e sem roubo nem morte. Dono de assento mora sempre na
    mesma ilha durante a campanha.

## Alternativas recusadas

- **Dado de fuga na cela:** o jogo nunca rola dado para o capitão, e perder a fuga por sorte tiraria a escolha.
- **Convite automático para completar o bando no arco 5:** era o mundo resolvendo o problema do capitão.
- **Reputação nova por ilha:** seriam dois donos para o mesmo número.

## Consequências

- O save ganha campos opcionais em `enginesV6.living` (`collect`, `grudges`, `raid`, `alarm`, `prison`, `lostShip`, `bigDefeatDay`, `fallen`, `mourning`, `duel`),
  preenchidos ao abrir. Nenhum save antigo perde estágio, talento ou cartaz.
- Ato escondido de um save antigo não tem prova guardada, então não aparece mais sozinho.
- Testes: `scripts/test-ritmo-final.mjs` (RF_ONLY=ID; RF_SHOTS=pasta grava as imagens).
