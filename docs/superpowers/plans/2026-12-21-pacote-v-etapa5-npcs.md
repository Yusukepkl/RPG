# Pacote V, etapa 5: NPCs com memória, objetivos e rotinas por hora

> Execução nativa (Jhon já aprovou o plano do Pacote V; uma frente por vez). Passos com `- [ ]`.

**Meta:** cada pessoa conhecida tem uma meta que anda por dia e termina, está num lugar da ilha conforme a hora e a maré, e lembra o que viu o bando fazer. Os agentes antigos (`UVP_NPC_BRAIN`) andam por agenda, não por sorteio. As 600 tripulações e as frutas em circulação andam pelo motor.

**Arquitetura:** dados e funções puras no 02 (como `ARC1_RULES`); motor diário no 11 (`UVP_NPC_ENGINE.stepDay` e `UVP_NPC_BRAIN.stepDay`), dentro de `advanceDays`; presença (12) e gerador de NPC (12) leem a rotina. Tudo pela semente da campanha e pelo dia. A IA só narra.

**Spec:** `/mnt/project-files/auditoria/pacote-v-plano.md`, item 5 do desenho.

## Regras globais
- Determinístico: `npcRng(semente|id|dia|...)`; mesma semente, mesma vida.
- Rank nunca acima da faixa da região (`clampRankToRegion`); figura do banco (obras) não sobe de rank nem muda de região por meta.
- Escrita só em transação (`runTx`), dono `UVP_NPC_ENGINE` (`state.npcs`) e `UVP_LIVING_WORLD` (`enginesV6.living`).
- Nada de manchete por NPC comum: fim de meta pública vira boato de cais.

## Foco de revisão
1. Save antigo sem `goal`: a meta nasce no primeiro dia que passa, sem quebrar.
2. Pessoa morta ou só de boato não anda, não ganha meta, não aparece.
3. Ilha com 6 lugares (sem Beco): rotina que pede Beco cai no Porto.
4. Pescador no mar com a maré não está na ilha (presença o tira) e volta depois.
5. Mudar de ilha só para ilha do mesmo mar; virar pirata tira a pessoa da ilha.

## Tarefa 1: dados e funções puras (02)
- `islandPlaceSkeleton(m)` → `[{id, name, role, danger, index}]` (mesma semente de hoje); `generateDistinctIslandPlaces` passa a usar.
- `PLACE_ROLE_IDS` (porto, comercio, taverna, autoridade, oficio, misterio, beco) ↔ papel de `PLACE_TEMPLATES_BY_ROLE`.
- `NPC_ROUTINES` (por rotina: blocos de hora → lugar, `mar` com maré, `casa`), `npcRoutineIdOf(rec)` (profissão do gerador, palavra-chave do banco, classe, padrão), `npcWhereAt(rec, minute, tide)` → `{at, label}` e `professionsAt(at, minute, tide, ageGroup)`.
- `placeBustleAt(at, minute, tide)` → `vazio|calmo|movimentado|cheio` (porto cheio de manhã, taberna à noite).
- `NPC_GOALS` (pagar_divida, abrir_negocio, mudar_de_ilha, virar_pirata, treinar, aprender_oficio, cuidar_familia, proteger_porto, missao) com passos, chance, recuo, prazo e fim; `NPC_GOAL_TUNING`; `npcGoalFor(rec, seed, day)`; `npcGoalDay(goal, rec, ctx)` → `{progress, setbacks, outcome}`.
- `AGENT_AGENDAS` (rota e estadia dos 16 agentes, pelo texto da meta deles) e `agentTravelDays(fromLoc, toLoc)`.
- `crewWeekStep(crew, ctx)` (600 bandos) e `livingCrewsView(st)`; `LIVING_CREWS_600` congelado.

## Tarefa 2: motor (11)
- `UVP_NPC_ENGINE.stepDay(day, tx)`: meta para quem não tem, passo do dia, fim com efeito (quita, abre banca, muda de ilha, vira pirata pelo mesmo caminho de `promoteToCombatant`, sobe rank dentro da faixa), descanso de 3 dias, histórico de metas (4), boato de cais no fim público.
- `UVP_NPC_ENGINE.placeNow(rec, islandCode)` e `agendaOf(id)` (leitura para narrador e tela).
- Memória: ato visto (`deedBecomesKnown`) entra no histórico de quem estava na ilha (não no mar) e mexe a relação pelo `povo` do ato.
- `UVP_NPC_BRAIN.stepDay`: rota da agenda, viagem pelo tempo (porto fechado segura a partida), meta com progresso; sai o sorteio de viagem, evolução e revés.
- Fruta: `LEILAO` põe uma fruta sem dono na mesa da região (faixa do mar); fim do leilão, vendida. Sai o giro `dia % 2` de 04.
- 600 bandos: um sétimo por dia por `crewWeekStep` em `enginesV6.living.crews600`; sai a amostra de 04.
- 04: sai o "voltou a ser visto" a cada 4 dias. 09: `npcAgendas` sai; evento na ilha vira lembrança e recuo de meta (`UVP_NPC_ENGINE.hearOfEvent`).

## Tarefa 3: leitores (12, 08)
- Presença: fontes 1 e 2 usam `placeNow`; `mar` sai da ilha (lista `awayNow`), `casa` fica "em outro lugar"; contexto ganha `bustle` por lugar.
- Gerador: civil novo num lugar sai de uma profissão que está lá nessa hora (`professionPool` em `rollProceduralNpc`).
- 08: catálogo das 600 lê `livingCrewsView(state)`.

## Tarefa 4: testes V5 (scripts/test-pacote-v.mjs)
V5-01 rotina pura (porto de manhã, taberna à noite, pescador no mar com a maré, ilha de 6 lugares); V5-02 meta pela semente e determinismo em 60 dias; V5-03 fins com efeito (quita, muda de ilha no mesmo mar, vira pirata e sai, treino sem passar da faixa); V5-04 morto e boato não andam; V5-05 presença e gerador leem a rotina; V5-06 memória do ato visto e relação; V5-07 agentes por agenda, sem sorteio, porto fechado segura; V5-08 fruta no leilão e sem giro; V5-09 600 bandos pelo motor e salvos; V5-10 save antigo e rollback; V5-11 04 e 09 sem os textos antigos.

## Tarefa 5: fechamento da etapa
Suíte inteira, `tsc`, `vite build`, `health --deep`, hashes, PROGRESSO.md, nota no plano do pacote, commit e push.
