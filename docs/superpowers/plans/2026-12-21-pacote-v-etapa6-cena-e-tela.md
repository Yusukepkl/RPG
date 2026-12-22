# Pacote V, etapa 6: o mundo vivo chega à cena e à tela

> Execução nativa (plano do Pacote V aprovado pelo Jhon). Passos com `- [ ]`.

**Meta:** o narrador recebe um resumo do mundo vivo; o passo de facção na ilha do capitão vira escolha com Rumo, Risco e Preço (14.5); patrulha e caçada pesam nos encontros; o prisioneiro pode ser entregue; as telas mostram facções, mercado, jornal, cartazes e a rotina da ilha; ADR, GDD curto e adendo.

**Arquitetura:** tabelas e funções puras no 02 (`FACTION_INTERVENTION`, `interventionOptions`, `encounterPressurePick`); ações no 11 (`UVP_LIVING_WORLD.interveneInStep`, `narratorSummary`, `encounterPressureHere`, `deliverPrisoner`), todas em `runTx`; 07 só monta opções e chama a ação tipada; 08/09 só leem. A IA recebe texto, nunca número de estado.

## Regras globais
- Escolha da cena muda o mundo só pelo motor (`engineAction`), dentro da transação da cena.
- Ficar de fora também é escolha: o passo acontece igual no dia dele.
- Nenhum render escreve no estado; quem precisa garantir fatia usa leitura.
- Tela nova tem screenshot em `production/qa/evidence/`.

## Foco de revisão
1. Passo que espera marco (`waiting`) não vira escolha.
2. Ajudar executa o passo uma vez só (o relógio zera; o dia seguinte não repete).
3. Entregar prisioneiro fora de porto com Marinha é recusado, sem mexer em nada.
4. Encontro sem calor nem caçada sai igual ao de antes (mesma semente).
5. Resumo do narrador não leva verdade escondida (`trueVersion`), números de estado nem mortos.

## Tarefa 1: dados puros (02)
`FACTION_INTERVENTION` (ajudar: nota +5; atrapalhar: nota −10, calor +1, sabotagem pequena; lucrar: nota −3, ganho por região), `interventionOptions(step, region)` → 3 opções `{choice, label, rumo, risco, preco}`; `encounterPressurePick({heat, hunt}, roll)` → `{facId, kind: 'cacada'|'patrulha'}|null`; `ENCOUNTER_PRESSURE` (caçada 45%, patrulha 12% por ponto de calor, teto 60%).

## Tarefa 2: motor (11)
`completeStep` sai de `stepActor`; `interveneInStep(actorId, choice)`; `narratorSummary()` (tempo, quem está onde com meta, passo iminente, facção mais presente, bloqueio, boatos entregues da ilha ou da região, faixa com quem manda); `encounterPressureHere()`; `deliverPrisoner(id)` (porto com Marinha na região, paga o cartaz do preso, ato `entregar-procurado`, preso sai da lista).

## Tarefa 3: cena e encontros (07, 12, servidor)
07: opções 14.5 pelo `imminentAt(state.islandCode)` com `engineAction: {type: 'faction_step'}`; `livingWorld` no contexto e no pedido da IA. `server`: campo `livingWorld` (até 6 linhas de 160) no pedido e no prompt (`mundoVivo`). 12: `generateEncounter` usa a pressão com semente própria (sem mexer no sorteio de quem não tem calor).

## Tarefa 4: telas (08, 09)
Mundo: painel de facções (calor, meta, próximo passo, faixa com o bando). Local: movimento de cada lugar, quem está fora (mar). Jornal: edição atual (manchete, colunas, notas, fonte), cartazes BNT e faixas. Mercado: partes do preço com a faixa. Prisioneiros: botão "Entregar à Marinha". 08:841 e mural do 09 leem o formato novo. Renders sem escrita.

## Tarefa 5: testes e documentos
V6-01..V6-08 em `scripts/test-pacote-v.mjs`; teste do servidor; screenshots; ADR `docs/architecture/adr-0003-mundo-vivo.md`, GDD curto `design/gdd/mundo-vivo.md`, adendo na auditoria; suíte, tsc, build, health, hashes, PROGRESSO, commit e push.
