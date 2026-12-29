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

## Parte 2: quem vem atrás do cartaz

7. **Um sorteio por cena, no fim de `advanceScene`** (07), depois do relógio e dos diretores. A tabela `PURSUIT` e as contas
   puras (`pursuitBandFor`, `pursuitPick`, `pursuerRole`) ficam em 02; `UVP_LIVING_WORLD.pursuitArrival` (11) confere se a rua
   está livre, sorteia pela semente da campanha e grava `living.pursuit`. A luta aberta é a mesma `combatState` de sempre.
8. **Nada de motor novo.** O calor e a caçada vêm de `encounterPressureHere`, a pessoa vem de `generateLocalNpc` e o ofício
   dela é o que `defenderSide` já reconhece. Vencer conta como ato, e perder pode prender alguém do bando, como na parte 1.
9. **O cartaz fura o teto da região.** `rankMin` acima do teto do mar traz gente mais forte que a do lugar. É a exceção
   combinada: a pessoa veio de fora por causa do valor.
10. **Quem não é alcançado:** sem cartaz ativo (pacto de Corsário suspende), no mar, no arco 1, com um arco em cena, nos dias
    de cama depois de uma derrota, numa cena que já teve luta e durante o sossego da faixa. O sossego conta da última chegada
    ou do dia do cartaz, então save antigo não ganha uma luta por abrir.

Evento novo: `BOUNTY_PURSUIT_ARRIVED`. Testes RIT-12 a RIT-17.

## Parte 3: o dia em três partes

11. **`DAY_PARTS` e `dayPartOf` (02) leem o relógio único.** Manhã das 6h às 12h, tarde até as 18h, noite até as 6h. O tempo e
    o céu continuam com quatro fases (`dayPhaseOf`); a madrugada só é noite para as regras e para a tela.
12. **A cena lê a hora uma vez, em `generateScene`** (07), depois que o relógio andou, e guarda `scene.dayPart`. Save antigo não
    tem esse campo: a primeira cena nova o cria sem anunciar virada nenhuma.
13. **Quem está na rua vem da rotina que já existia** (`UVP_NPC_ENGINE.placeNow`). Quem está em casa, no campo ou no mar sai da
    cena. Quem o capitão acabou de encontrar fica.
14. **Descanso cura pela hora em que começa** (`restHpPct` saiu de `COMBAT_FLOW` e foi para `DAY_PARTS`).

Testes RIT-18 a RIT-22.
