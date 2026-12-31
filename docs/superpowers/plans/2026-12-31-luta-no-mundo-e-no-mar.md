# A luta no mundo e no mar (0.21.0), PR A: plano

**Objetivo:** os itens 1 a 8 da 0.21.0: confiança, dupla, duelo, combate no mar, derrotados, saque, suprimentos e rotas.

**Pedido:** mensagem do Jhon de 2026-12-31. O PR B (9 a 17) e o PR C (18 a 20) ganham plano próprio depois que o anterior entrar na main.

**Arquitetura:** as tabelas ficam em `public/js/02` (`SEA_FIGHT_RULES`, `STREET_DUEL`, `FOE_FATE`, `SPOILS_RULES`, `PROVISION_RULES`, `SEA_ROUTES` e o que
falta em `COMBAT_ROUND.crew`); as contas ficam em `public/js/11`, dentro da rodada, da viagem e do dia que já existem. O estado novo mora em
`combat.fight`, `combat.duelo`, `combat.beaten`, `combat.spoils` e `voyage.active`, e é todo opcional. As escolhas fora da luta saem por
`portOffers`/`portAct`, que a cena já mostra; as de dentro da luta saem no cartão da luta em `08`.

**Regras em:** `design/gdd/luta-no-mundo-e-no-mar.md` e `docs/architecture/adr-0027-luta-no-mundo-e-no-mar.md`.

## Restrições

- Progressão lenta; consequência real; o capitão é o único controlado; nada é sorteado para ele; nada fora do plano.
- Não mexer em `UVP_ARCS`, `UVP_DIRECTOR_ENGINE`, `UVP_PROCEDURAL_ENGINE`, `UVP_CULTURE_ENGINE`, `UVP_MYSTERY_ENGINE`, `06`, `07`, `15`, `scripts/codex`,
  `docs/lore/codex`, `vite.config.ts`, `vercel.json`, `src/server` e `.github`. No PR A, também não em `UVP_LIVING_WORLD` e `UVP_NPC_ENGINE`.
- Telas: só o cartão da luta e funções novas. Mapa, Aventura, Bando, Diário e Capitão ficam como estão.
- Mares sempre em português. `test-primeira-tela` abaixo do teto (sobram 94 KB para os três PRs).
- Save antigo abre sem perder nada.

## O que já existe

- Ordem que pode ser desobedecida (tensão e temperamento), medo, três temperamentos que cobrem o capitão com pouca vida.
- Relação entre tripulantes (`crewRelationOf`) e convívio que a move.
- Duelo só com o capitão rival, pelo arco 1; desafio por assento.
- Convés como lugar de luta, desgaste das três partes, conserto pago no porto, carpinteiro que remenda só o casco e só no porto, perda do navio na derrota.
- Lista de presos, interrogar, libertar e entregar à Marinha (ninguém entrava nela por uma luta). Prova para entrar no bando.
- Saque de mercante com pagamento automático; porão com limite por porte.
- Água e comida que descem no mar, com um defeito: ao zerar, voltavam a 100. Fome mexe na moral.
- Rota direta ou de contorno.

## O que costuma quebrar

1. Rodada desfeita no meio (transação recusada): o duelo, o navio inimigo e o resto da luta não podem ficar pela metade.
2. Passageiro em navio dos outros: nada de dano de navio, sede ou rota que gaste o casco.
3. Save sem os campos novos, ou no meio de uma viagem ou luta antiga.
4. Água zerada que a cena seguinte devolve a 82 (`07`, fora da área): a conta da viagem precisa valer mais.
5. Bando vazio, sem navio ou no arco 1: cada item precisa não aparecer, em vez de falhar.

## Tarefas

Cada uma: teste em `scripts/test-luta-no-mar.mjs` que falha, código, teste que passa, commit.

- [ ] **1. Confiança** (`COMBAT_ROUND.crew.trust`; `crewDread({trust})`, `giveOrder`, `planCrew`). LM-01 e LM-02: em 60 sondas, quem confia cobre mais e
  hesita menos que quem não confia; 50 dá exatamente o resultado de antes.
- [ ] **2. Dupla** (`COMBAT_ROUND.crew.pair`; `pairUp(plans, fight, rnd)`; `fight.duo`). LM-03: só laço de 75 ou mais, três rodadas de descanso, contada na
  cena. LM-04: não há botão, e o laço cresce uma vez por dia com vitória.
- [ ] **3. Duelo** (`STREET_DUEL`; `duelOffer()`, `answerDuel(choice)`, `oneOnOne(foeId)`, `breakDuel(how, tx)`, `settleStreetDuel`). LM-05 a LM-08: aceitar e
  recusar, o bando fica fora, quebrar dos dois lados, consequência em honra, fama, ilha e bando.
- [ ] **4. Mar** (`SEA_FIGHT_RULES`; `fight.sea`, `seaExchange`, `sinkShip`, remendo do carpinteiro no mar, vazamento). LM-09 a LM-13: cada parte apanha e pesa, o
  navio inimigo cede, o nosso afunda e o bando é recolhido, conserto no porto e a bordo, luta em terra não gasta canhão.
- [ ] **5. Derrotados** (`FOE_FATE`; `combat.beaten`, `answerBeaten(choice)`). LM-14 a LM-17: soltar, prender, recrutar com prova, entregar, com efeito em
  cartaz e bando; não aparece com quem morreu, com gente das obras ou em duelo honrado.
- [ ] **6. Saque** (`SPOILS_RULES`; `combat.spoils`, `takeSpoils(choice)`, `shareSpoils(choice)`). LM-18 e LM-19: só cabe o que o porão tem livre, e a divisão muda moral,
  confiança e tensão.
- [ ] **7. Suprimentos** (`PROVISION_RULES`; `voyage.active.waterLeft`, `provisionsNow()`). LM-20 a LM-22: zerar fica zerado, sede e fome pesam na moral e na luta, remédio
  acaba e muda o que o médico faz, aviso antes de zarpar.
- [ ] **8. Rotas** (`SEA_ROUTES`; `planVoyage(..., {route})`, `routesFor(from, to)`). LM-23 a LM-26: três atalhos com risco próprio, vistos antes de zarpar; dono do mar
  cobra pedágio, luta ou perseguição.
- [ ] **9. Telas** (`08`: dano do navio e duelo no cartão da luta, caminhos no mapa por uma linha). LM-27, no Chromium em 390 x 844, sem estouro lateral e sem exceção.
- [ ] **10. Save antigo** LM-28. CHANGELOG, PROGRESSO, `npm test`, `tsc`, `vite build`, hashes, capturas, PR.
