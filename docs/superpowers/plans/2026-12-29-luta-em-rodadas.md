# Luta em rodadas, base: plano

> Executado na própria frente, tarefa por tarefa, em 2026-12-29.

**Goal:** cada escolha do capitão vira uma rodada em que ele, o bando e o inimigo agem juntos, e a cena conta tudo de uma vez.

**Architecture:** `UVP_COMBAT_RESOLVER.exchange` (11) deixa de ser "golpe e resposta" e passa a ser a rodada; `takeBlow` some
dentro dela. Os números e as contas puras ficam em `COMBAT_ROUND` (02). `tellFight` (07) só lê o resultado e conta.

**Tech Stack:** JavaScript do jogo, testes em VM e Chromium.

**Spec:** `docs/architecture/adr-0018-luta-em-rodadas.md`, `design/gdd/luta-em-rodadas.md`.

## Global Constraints

- Nenhum motor novo; a IA só escreve prosa; número só no registro da cena, nunca na prosa.
- Save antigo abre igual: `combat.fight` é opcional e nasce na primeira rodada.
- Sem cronômetro, sem fraqueza por elemento, sem ordem por velocidade, sem quebra de guarda nova.
- Nada em `docs/lore/`, em `.github/workflows` nem na Vercel.

## Review Focus

- Tripulante derruba o inimigo: as consequências da vitória acontecem uma vez só (LR-04).
- Capitão sem bando: a luta de antes continua com o mesmo peso (LUT-01 a 08).
- Fugir sem dinheiro, sem peça e sem cartaz não quebra (LR-15).
- Save feito no meio da luta antiga segue na rodada nova (LR-18).
- Frase com negação, com ordem ao bando ou com objeto não cai na intenção errada (LR-10).

## Tasks

- [x] **1. Regras.** `COMBAT_ROUND`, `crewDread`, `crewRoundChoice`, `talkChance`, `tryChance` (02); tipos de ação e horas.
- [x] **2. Rodada.** `exchange({act, ...})`, `markFallen`, `crewWins`, `planCrew`, `foeAnswers`, `payFlight`, `roundChoices` (11). LR-01 a 09, 13 a 16.
- [x] **3. Cena e ação livre.** `ROUND_ACTS`, `tellFight`, `buildFightOptions`, leitura da frase na luta (07). LR-10 a 12, 17.
- [x] **4. Tela.** Placar com o estado do bando (08). LR-19 no navegador.
- [x] **5. Registro.** ADR, GDD, evidência, CHANGELOG, PROGRESSO, hashes, `npm test`, tipos e build.
