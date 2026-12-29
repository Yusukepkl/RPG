# ADR-0016: Ritmo lento e derrota com custo

- **Status:** Accepted (2026-12-29)
- **Contexto:** pedido do Jhon: "A progressão deve ser lenta e demorada, o mundo não gira ao meu redor, eu não sou escolhido
  de nada, tudo tem consequência reais". Depende do ADR-0003 (cartazes), do ADR-0004 (arcos), do ADR-0012 (poder) e do
  ADR-0013 (luta). GDD em `design/gdd/ritmo-e-consequencia.md`.

## Decisões

1. **O ganho diminui, os degraus não.** `POWER_STAGES` continua igual, então save antigo mantém o estágio. Mudam
   `POWER_TUNING`, o treino uma vez por dia (`ACTION_RULES.train_power`, `powerSheet.lastTrainDay`) e `POWER_GATES`. O domínio
   guarda uma casa decimal; a tela mostra o inteiro.
2. **Cartaz do bando com passo próprio.** `playerBountyAfterFeat` (02) vale só para o bando do jogador. O mundo continua com
   `bountyAfterPoster`, e a quebra do pacto de Corsário também.
3. **Cair custa cinco coisas** (`COMBAT_FLOW.defeat`, `captainFalls` em 11): dinheiro, ferida, peça, gente e fama. Os sorteios
   saem da semente da campanha. A campanha nunca acaba por isso.
4. **Ferida longa só para a derrota.** `INJURY_RULES.maxDaysByCause` dá 10 dias a `COMBAT_DEFEAT`. As outras feridas seguem
   com teto de 5, como o Jhon pediu em 20/12. A ferida não se soma: cair de novo reabre a mesma. Depois de `bedDays` ela não
   obriga mais a cena a oferecer só respiro.
5. **Resistência ferida deixa passar mais dano** (`COMBAT_FLOW.hurtTaken`). Antes a penalidade de resistência não valia no revide.
6. **Tripulante preso usa a captura do arco 5** (`arcsCapture`) e o resgate que já existia. Ninguém do bando morre em sorteio.

## Consequências

- A peça levada fica em `enginesV6.gear.stolen[idDeQuemVenceu]` e volta em `lootFrom`, no lugar do saque.
- Teste que treina mais de uma vez avança um dia entre os treinos.
- O cartaz pode descer. `BOUNTY_ISSUED` sai com valor menor que o antigo nesse caso.
- Testes: `scripts/test-ritmo.mjs` (RIT_ONLY=ID).
