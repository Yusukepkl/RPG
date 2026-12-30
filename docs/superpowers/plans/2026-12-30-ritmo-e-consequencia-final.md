# Ritmo e consequência, o que falta da 0.18.0: plano

**Objetivo:** fechar os oito itens que faltam da 0.18.0, sem refazer o que os PRs 262, 263 e 264 já entregaram.

**Arquitetura:** dados e contas puras em `public/js/02`; estado e regras em `public/js/11` (sempre em transação); opções e prosa em `07`; telas em `08`; criação e save em `11` e `01`. ADR 0021.

**Pedido:** mensagem do Jhon de 2026-12-30 (copiada na descrição do PR).

## Restrições globais

- Progressão lenta; o mundo não gira ao redor do capitão; ninguém é escolhido nem herdeiro; sem dom de nascença; consequência real; até duas vezes a mesma classe; nada fora do plano.
- Não mexer nas raças nem na tabela de elementos. A IA só escreve prosa. O jogo não rola dado para o capitão na luta.
- Save antigo abre: ritmo `lento`, morte desligada, estágio e talento já ganhos ficam.
- Prosa sem número, código ou rank; número vai para a nota.

## Tarefas

1. **Muro de estágio.** `POWER_GATES` 2 a 5 (`minRank`, `lessons`), sem `solo` e sem `skipGate`; `limite` só vale em luta contra alguém do rank da virada; a fruta tem o mesmo muro (`ps.fruitFeats`). `rollPowerBirth` só devolve `comum`. Teste RF-01 a RF-04.
2. **Escolhas da criação.** `CREATION_RULES.paces` (`lento`, `bem_lento`), `state.meta.pace`, `state.meta.crewDeath`; `paceRule()` em 02 lido por `gainMastery`, lições e cartaz. RF-05 e RF-06.
3. **Ilha que lembra.** `ISLAND_WELCOME` por postura: preço em `islandMarketView`, recepção na cena, porta fechada para quem é Proibido; fugir de luta marca a ilha; perseguição menor onde é aliado. RF-07 a RF-09.
4. **Dívidas e favores.** `DEBT_RULES`: agiota com nome, prazo, pagamento e cobrador que vem brigar; favor recebido é cobrado; promessa quebrada faz inimigo. RF-10 a RF-13.
5. **Saquear mercantes.** `RAID_RULES`, ação `raid_merchant` no mar; dinheiro, ato `saque-mercante`, calor da Marinha. RF-14 e RF-15.
6. **Derrota grande.** `COMBAT_FLOW.defeat.big`: prisão do capitão (`living.prison`: fugir, esperar o bando, pagar), saque do porão, perda do navio; uma consequência grande por vez. RF-16 a RF-19.
7. **Morte de tripulante.** Só com a escolha ligada, só para quem já estava caído depois do aviso; `funeral` e luto. RF-20 a RF-22.
8. **Resto.** Arco 1 sem prazo de cenas; antagonista e convite só com motivo; três Supernovas pela mesma conta de feitos; culpa só com prova; duelo com o rival e luta por assento de verdade. RF-23 a RF-28.
9. **Fecho.** Suítes, `tsc`, `vite build`, hashes, telas 390 x 844, GDD, ADR 0021, CHANGELOG, PROGRESSO.

## Onde pode doer (cada um com teste)

- Save antigo sem os campos novos, ou com `feats` do formato antigo (RF-04, RF-06).
- Preso sem dinheiro, sem bando e sem navio: sempre há uma saída (RF-17).
- Dívida cobrada com a bolsa vazia, ou o agiota morto (RF-12).
- Navio perdido no meio da viagem (RF-18).
- Bando com menos de três na hora dos cartazes do arco 5 (RF-25).
