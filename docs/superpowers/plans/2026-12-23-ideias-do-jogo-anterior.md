# Ideias do jogo anterior: plano de implementação

> Execução nativa nesta sessão (executing-plans), com teste primeiro em cada tarefa.

**Objetivo:** levar ao jogo o que a análise das gravações antigas pediu e que os Pacotes V, G e F ainda não cobriram.

**Arquitetura:** dados e contas puras no módulo 02, escrita só nos motores do 11 (`UVP_CREW_ENGINE`, `UVP_EQUIPMENT_ENGINE`, `UVP_LIVING_WORLD`), telas do 08 só leem. Nenhum arquivo js novo.

**Fonte:** `/mnt/project-files/auditoria/jogo-anterior/analise-videos-jogo-anterior.md` e item 3 da fila do PROGRESSO.md.

## O que já existia
Pessoas no Local por rotina, jornal, cartazes, facções com agenda, relação com NPC de -5 a +5, tarefas pedidas com efeito, ranks e preço dos itens.

## Restrições
- Tela só desenha (ADR 0007). Tudo por semente, sem dado de RPG. A IA só escreve prosa.
- Save antigo abre igual: campos novos nascem vazios e os antigos migram em `hydrateGameState()`.
- `relationNeverRegresses`: afinidade do bando não cai; o que sobe é a tensão.
- A aba Banco fica como está: decisão em aberto do Jhon.

## Pontos de revisão
- Bando vazio, com 1 pessoa, com todos presos ou mortos: o cartão diz isso e nada é gasto.
- Mantimentos, casco e berries nas pontas (0 e 100): nenhum ato passa dos limites nem deixa saldo negativo.
- Crise e fuga do arco 5: ninguém sai para pescar; vale a cena do marco.
- Peça ganha antes desta versão: procedência derivada do texto `source`, sem erro.
- Ilha nunca visitada: histórico e postura não aparecem (anti-spoiler).

## Tarefas
- [x] **1. A tripulação age por conta própria.** 02: `CREW_TEMPERAMENTS`, `crewTemperament(m)`, `CREW_FREE_ACTS`, `CREW_ACT_TUNING`, `crewFreeActWeights(ctx)`. 11: `UVP_CREW_ENGINE.runFreeWill(scene)` e `actsOfScene(scene)`, estado em `enginesV6.crewLife` (`acts` até 40, `training`, `watchUntilScene`). 04 `advanceCrewStaminaAndFreeWill(scene)` chama o motor. 07 e 09 deixam de inventar o cartão. Testes IJ-01 a IJ-09.
- [x] **2. Vida e relações do bando.** `crewRelationKey(a, b)` = `"A | B"`; `migrateCrewRelations()` converte número antigo em `{affinity, tension, note}`; convívio escreve `crewLifeEvents` e treino escreve `crewTrainings`. Testes IJ-10 a IJ-13.
- [x] **3. Habilidade com origem, custo, limite e contramedida.** 02: `powerCounterText(systemId, fruitType)`, `crewMemberSkills(m)`, `CREW_CLASS_COUNTERS`; ficha sem atributos FOR/DES inventados. Treino em níveis (1; 1,1; 1,2). Testes IJ-14 a IJ-17.
- [x] **4. Ficha e procedência da peça.** 02: `gearSheet(item, inst, effect)`, `itemProvenance(item, inst)`, `cargoSheet(it)`. 11: `inst.origem`, `inst.registro` (até 8). Peça caçada e equipada soma calor de caçador nos encontros. Testes IJ-18 a IJ-23.
- [x] **5. Ficha de ilha com histórico.** 11: `noteIsland(code, entry)`, `islandHistory(code)`, estado `living.islandLog` (12 por ilha); 02: `islandPosture(rep)`, `ISLAND_IMPACT`. `enrichIslandMetadata` usa reputação e histórico reais. Testes IJ-24 a IJ-28.
- [x] **6. Local.** Cartão de pessoa abre ficha ou dossiê, com estado e relação; ações com Rumo, Prioridade, Risco e Preço; relógio do lugar pelo passo de facção iminente. Testes IJ-29 a IJ-31.
- [x] **7. Fechamento.** ADR, GDD, hashes, Tailwind, capturas em celular e computador, suíte, tsc, build, PROGRESSO.md, PR.

Suíte nova: `scripts/test-ideias-jogo-anterior.mjs` (`IJ_ONLY=ID` roda só alguns).
