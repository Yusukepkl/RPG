# Tempo e salto escolhido (0.22.0): plano

**Objetivo:** relógio lento (20 sagas em uns 2 anos), salto de tempo raro e só por escolha do jogador, idades que só andam no salto, e a volta
contada em prosa uma vez.

**Pedido:** mensagem do Jhon de 2026-12-31. **Regras em:** `design/gdd/tempo-e-salto.md` e `docs/architecture/adr-0030-tempo-e-salto.md`.

**Arquitetura:** nenhum motor novo. Números em `SAGA_TUNING` e `TIME_SKIP` (02); idades e o pedido do jogador em 03 (`openTimeSkip`,
`closeTimeSkip`); a execução e o resumo em `UVP_ARCS.timeSkip` (11), ao lado das sagas; a opção e a cena da volta em 07.

## Restrições

- Nada nas funções de combate (11), na tela da luta (08) nem em `COMBAT_ROUND` e `COMBAT_FLOW` (02).
- O jogo oferece, nunca pula sozinho. Fora do salto, `agesLocked` é sempre `true`.
- Sem número de sistema na prosa. Save antigo abre igual. `test-primeira-tela` abaixo do teto.

## O que foi medido antes

20 sagas automáticas: 439, 451 e 463 dias (sementes a1, a3, a2). Cena a cena: 250 cenas somam de 50 a 58 dias.

## Tarefas

1. **Relógio (02, 07).** `calmDays` [14, 20], `hookDays` [10, 16], `crisisDays` [5, 8]. Na calma entre sagas, em porto, o descanso da cena toma
   dias (`SAGA_TUNING.calmRestHours`), para a calma maior não virar mais cenas. Teste TS-01: 20 sagas entre 640 e 820 dias em três sementes.
2. **Idades (03, 01).** `walkAges(visit)` lista todo mundo; `enforceLockedAges()` trava e fecha sozinha uma abertura sem pedido;
   `openTimeSkip(order)` e `closeTimeSkip(days)`. Aniversário de cada pessoa sai do nome; só contam os dias de salto (`timeControl.skipDays`).
   Testes TS-04, TS-05, TS-06.
3. **Salto (02, 03, 11, 12, 07).** `TIME_SKIP`, ação `time_skip`, evento `TIME_SKIPPED`, `UVP_ARCS.timeSkip(choice)` com `pensar`, `um-mes`,
   `dois-meses`, `tres-meses` e `depois`. Testes TS-02, TS-03, TS-08 a TS-10, TS-12.
4. **Resumo (11, 07).** `arcs.sagas.skip.report`, parágrafos só na cena da volta. Teste TS-07.
5. **Travas (03, 04, update-engine).** `LOCK-NO-TIMESKIP` aceita só a duração oferecida; pacote continua barrado. Teste TS-06.
6. **Documentos, evidência, hashes, suítes, PR.**

## O que costuma quebrar (cada um com teste)

1. Falha no meio do salto: a transação volta inteira, idades inclusive (TS-09).
2. A mesma pessoa em duas listas (bando e dossiê): envelhece igual nas duas (TS-05).
3. Clique repetido ou escolha velha: a duração só vale na cena logo depois de pensar (TS-06).
4. Saga, motim ou cobrança no meio do salto: sagas esperam; motim interrompe a estada (TS-10).
5. Save fechado no meio: a marca do salto nunca fica no save (TS-11).
