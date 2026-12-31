# Duelo contra chefão (0.21.0), PR B: plano

**Objetivo:** os itens 9 a 17 da 0.21.0: fama, preparação, encontro, fases, golpe anunciado, choque, vontade, intervenção e lição.

**Pedido:** mensagem do Jhon de 2026-12-31. O PR A (itens 1 a 8) está na main (PR 385). O PR C (18 a 20) ganha plano próprio depois deste.

**Arquitetura:** regras e frases em `CHIEF_RULES` e `CHIEF_LINES` (02); lógica no `UVP_COMBAT_RESOLVER` (11), dentro da rodada que já existe; o
passo do dia entra pelo dia do bando (`stepCrewDay`); as escolhas de fora da luta saem por `portOffers`/`portAct`; a tela é só o cartão da luta (08).
Estado: `combat.chefe`, `combat.licao`, `combat.licoes` e campos novos em `combat.fight`, todos opcionais.

**Regras em:** `design/gdd/duelo-contra-chefao.md` e `docs/architecture/adr-0028-duelo-contra-chefao.md`.

## Restrições

- As do PR A: progressão lenta, consequência real, o jogador só manda no capitão, nada sorteado para ele, nada fora do plano.
- Não mexer em `UVP_ARCS`, diretor, procedural, culturas, mistérios, `06`, `07`, `15`, `scripts/codex`, `docs/lore/codex`, e neste PR também não em
  `UVP_LIVING_WORLD` e `UVP_NPC_ENGINE`. Lore nova: nenhuma. O chefe é um capitão que o códex já tem.
- `test-primeira-tela` abaixo do teto (sobram uns 70 KB para B e C).

## O que já existe

- Pessoas conhecidas só de boato (`status: 'rumor'`), lista de boatos, jornal, cartazes do bando, 600 bandos do códex com capitão, poder e recompensa.
- Desafio por assento e chefe do cais do arco 1: lutas contra gente grande, mas com a mesma rodada de uma briga de rua.
- Observar revela o jeito, o próximo golpe e o ponto fraco. Golpe forte, guarda e esquiva. Fôlego dos dois lados.
- Duelo de rua com regra e palavra quebrada (PR A). Confiança e laço (PR A). Sonho do capitão e quem corre risco de morrer (0.20.0).
- Treino de poder por cena. Não há treino para uma pessoa certa, nem lição de quem se enfrentou.

## O que costuma quebrar

1. O chefe morre, some ou vira tripulante no meio do caminho: a campanha segue e outro aparece depois da folga.
2. Queda desfeita pela vontade: vida, estado do corpo e placar precisam concordar, e só uma vez.
3. Luta aberta de um save antigo, sem fase, equipe nem aviso.
4. Bando vazio, preso ou de cama; capitão em alto-mar; arco 1 ou crise de arco.
5. Um golpe que atravessa duas fases de uma vez.

## Etapas (cada uma com teste próprio em `scripts/test-duelo-chefao.mjs`, `DC_ONLY=ID`)

- [x] 1. `stepChief(day, tx)`, `chiefNow()`, `isChief(foeId)`: chefe do códex, ilha, prazo, boato e recompensa (9).
- [x] 2. `chiefOffers(op, cap)` e `chiefAct(choice)`: `treinar`, `informar`, `conversa`, `choque`, `todos`, `frente`, `so` (10 e 11).
- [x] 3. `chiefPhase`, `planFoe` do chefe, aviso do golpe, `chiefClash` (12 a 14).
- [x] 4. `captainMotive`, `holdOn` (vontade) e `chiefStepIn` (intervenção) (15 e 16).
- [x] 5. `settleChief` e `practiceLesson` (17).
- [x] 6. `chiefView` e o quadro no cartão da luta (08), fotos em 390 x 844, save antigo, todas as suítes, PR.
