# ADR-0030: Relógio lento e salto de tempo escolhido

- **Status:** Accepted (2027-01-01)
- **Contexto:** regras do Jhon: uns dois anos de história numa campanha longa; salto raro, curto e só por escolha do jogador; idades travadas que só
  andam nesse salto. Vinte sagas automáticas passavam em uns 450 dias, e nada no jogo abria as idades. GDD em `design/gdd/tempo-e-salto.md`.

## Decisões

1. **O ritmo sai das sagas.** Só `SAGA_TUNING` (02) mudou: faixas de calma, gancho e crise, e `calmRestHours` para o descanso na calma. Horas por cena,
   viagens, prazos e rotinas ficam iguais, porque muita regra depende deles.
2. **Nenhum motor novo.** O salto é `UVP_ARCS.timeSkip(choice)` (11), ao lado das sagas, com os números em `TIME_SKIP` e as frases em `TIME_SKIP_LINES` (02).
   O mundo anda por `UVP_WORLD_SIM.advanceDays`, em passos de 3 dias; o treino é o `trainMember` e o `trainSystem` que já existiam.
3. **As idades têm uma porta só.** `openTimeSkip(order)` e `closeTimeSkip(days)` (03). Abre apenas dentro de transação, com a ordem do jogador e uma das
   durações oferecidas. `enforceLockedAges` fecha sozinha qualquer outra abertura de `agesLocked`. Falha no meio devolve tudo, idades inclusive.
4. **O pedido do jogador tem prova.** `LOCK-NO-TIMESKIP` exige a marca do pedido, a duração da lista e `UVP_ARCS.timeSkipReady()`, que só vale na cena logo
   depois de o capitão pensar no assunto. A trava também passou a barrar duração escrita por extenso no rótulo ("passar três meses").
5. **Pacote de atualização continua barrado.** As regras EXCL-AGE-PROGRESSION e EXCL-FORCED-TIMESKIP de pacote não mudaram; só a descrição cita o salto.
6. **Aniversário pelo nome.** O dia de cada um sai de um sorteio fixo do nome sobre os dias de salto somados (`timeControl.skipDays`). A mesma pessoa em
   duas listas envelhece igual, sem campo novo por pessoa.
7. **O resumo é prosa do motor.** Fica em `arcs.sagas.skip.report`, preso ao número da cena da volta, e é apagado no passo seguinte das sagas.
8. **Save antigo abre igual.** Os campos novos são opcionais e nascem no primeiro salto. A migração só apaga uma marca de salto aberta, que nunca deveria
   estar num save.
9. **Peso da primeira tela.** O código novo soma uns 25 KB. Seis coleções do códex passaram a ir em colunas em `00-codex-dados.js` (`EM_COLUNAS` no gerador,
   o mesmo formato que as ilhas já usavam), o que tira 34 KB. Conferido ficha por ficha: as coleções abertas são iguais às de antes.

## Alternativas recusadas

- **Mais horas por cena ou viagens mais longas:** mexeria em fome, dívidas, prazos e rotinas.
- **Saltos de um ano:** o pedido é salto curto, e 90 dias já levam uns 3 segundos no computador de teste.
- **Guardar data de nascimento:** campo novo em seis listas e nos saves antigos, para o mesmo resultado.

## Consequências

- Teste `scripts/test-tempo-e-salto.mjs` (12, `TS_ONLY=ID`). O do relógio roda vinte sagas em três sementes.
- Enquanto os meses passam, o botão escolhido mostra "O tempo passa..." e os outros ficam parados.
- Quem acrescentar lista nova de pessoas com idade põe a lista em `walkAges` (03), e ela trava e envelhece junto.
