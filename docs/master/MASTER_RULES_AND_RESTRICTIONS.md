# MASTER_RULES_AND_RESTRICTIONS — Leis, Regras, Travas e Hierarquias

- **ID:** `DOC-INV-RULES-001`
- **Checkpoint:** `CP2 — CONCLUÍDO (100% do CP2 · 25% da Auditoria Histórica · 45% Global)`
- **Data da Atualização:** `2026-12-18T17:56:00Z`
- **Nota de Auditoria:** Este documento cataloga integralmente todas as `76` travas canônicas, regras de aventura (`33`), regras de tempo/idades, permissões do `SYS-UPD-001` e exclusões intencionais (`EXCL-*`). A verificação se cada regra é impossível de contornar em todas as rotas de UI ocorrerá em **`CP3` e `CP5`/`CP6`**.

---

## 1. As `76` Travas Canônicas Inventariadas (`state.locks`)

### 1.1 Travas Base Definidas em `createEmptyState().locks` (`LOCK-01` a `LOCK-49` — Preservadas Byte a Byte)
1. `LOCK-01` `antiInfiniteArc` (`true`) — Impede arcos infinitos sem desfecho.
2. `LOCK-02` `autonomyBeforeDecision` (`true`) — Tripulação/mundo agem antes da escolha do jogador.
3. `LOCK-03` `choicePremiseRequired` (`true`) — Toda escolha exige premissa clara.
4. `LOCK-04` `noDiceCombat` (`true`) — Combate narrativo/causal sem rolagem de dados para o capitão.
5. `LOCK-05` `voiceLockUnique` (`true`) — Trava de voz única por personagem.
6. `LOCK-06` `relationNeverRegresses` (`true`) — Relacionamentos não regridem sem motivo narrativo.
7. `LOCK-07` `noEarlyHaki` (`true`) — Haki indisponível no início/East Blue.
8. `LOCK-08` `noTimeSkipWithoutOrder` (`true`) — Proíbe salto temporal sem ordem explícita.
9. `LOCK-09` `santaIreneNoCloseArc` (`true`) — Proteção estrutural de continuidade do arco inicial.
10. `LOCK-10` `sameWorldNoMultiverse` (`true`) — Único Oceano contínuo, proibido multiverso.
11. `LOCK-11` `grandLineLockedUntilReady` (`false`) — Entrada da Grand Line aberta com alta dificuldade natural.
12. `LOCK-12` `noPlotArmor` (`true`) — Sem armadura de roteiro para protagonista ou inimigos.
13. `LOCK-13` `playerReadOnlyWorld` (`true`) — Mundo é somente leitura direta pelo jogador (sem edição manual arbitrária).
14. `LOCK-14` `narratorDictatesEvents` (`true`) — Motor narrativo conduz os acontecimentos da cena.
15. `LOCK-15` `noPlayerHelp` (`true`) — Sem auxílios artificiais/cheats ao jogador.
16. `LOCK-16` `arcFiniteWithProgress` (`true`) — Todo arco possui progresso finito mensurável.
17. `LOCK-17` `dialogueAlwaysProgressesQuest` (`true`) — Diálogos avançam de fato estados e missões.
18. `LOCK-18` `noInitialShip` (`true`) — Início limpo sem navio prévio.
19. `LOCK-19` `initialRecruitOrderLocked` (`true`) — Ordem canônica inicial de recrutamento travada.
20. `LOCK-20` `maxCrew12MaxCombat4` (`true`) — Limite máximo de `12` tripulantes totais e `4` combatentes ativos.
21. `LOCK-21` `notEveryCrewHasFruit` (`true`) — Nem toda tripulação possui usuário de Akuma no Mi.
22. `LOCK-22` `supernovaMax3PlayerMax2Rivals` (`true`) — Limite de integrantes Supernova (máx `3` jogador / máx `2` rivais).
23. `LOCK-23` `supernovaEqualEvolution` (`true`) — Evolução justa/equivalente entre Supernovas no mundo vivo.
24. `LOCK-24` `noRemoteDuelOrSeatClaim` (`true`) — Proibido reivindicar assento Yonkou/Shichibukai à distância.
25. `LOCK-25` `seatTakeoverRequiresProximityAndVictory` (`true`) — Tomada de assento exige proximidade física e vitória real.
26. `LOCK-26` `shichibukaiRequiresMarineInvite` (`true`) — Shichibukai exige convite oficial da Marinha por feitos/fama.
27. `LOCK-27` `crewStartsEmptyAllJoinInStory` (`true`) — Tripulação começa vazia (`0`) e todos entram dentro da história.
28. `LOCK-28` `combatantNotLockedToRole` (`true`) — Combatentes não ficam presos a papel único artificial.
29. `LOCK-29` `rookiesNoEarlyFame` (`true`) — Novatos começam sem fama artificial prematura.
30. `LOCK-30` `crewStaminaAndFreeWill` (`true`) — Tripulantes possuem estamina e vontade própria.
31. `LOCK-31` `dossierReadOnlyNoManualEdit` (`true`) — Dossiês são estritamente somente leitura.
32. `LOCK-32` `canonCharactersKeepOriginalLore` (`true`) — Personagens canônicos mantêm lore primal intacta (`CH-0001..0005`+).
33. `LOCK-33` `dossierFactsOnlyNoRumors` (`true`) — Dossiê registra apenas fatos observados, não boatos misturados.
34. `LOCK-34` `uniqueEnergyGauntletOnlyOne` (`true`) — Manopla Arcana de Energia é única (`1/1`) e projeto futuro da Inventora.
35. `LOCK-35` `grandLineOpenHighDifficulty` (`true`) — Grand Line acessível, porém com risco real elevado.
36. `LOCK-36` `noManualDocking` (`true`) — Sem atracação manual/teleporte arbitrário.
37. `LOCK-37` `noManualFruitAdd` (`true`) — Proibida adição manual de Akuma no Mi.
38. `LOCK-38` `noManualJutsuAdd` (`true`) — Proibida adição manual de Jutsu.
39. `LOCK-39` `noManualPrisonerAdd` (`true`) — Proibida adição manual de prisioneiro.
40. `LOCK-40` `noManualJujutsuAdd` (`true`) — Proibida adição manual de técnica Jujutsu.
41. `LOCK-41` `noManualPowerSystemAdd` (`true`) — Proibida adição manual de sistema de poder.
42. `LOCK-42` `noManualPowerUnlock` (`true`) — Proibido desbloqueio manual de poderes.
43. `LOCK-43` `hakiLearnedLaterArc` (`true`) — Haki aprendido apenas em arcos avançados.
44. `LOCK-44` `noUniversalPowerNullification` (`true`) — Nenhum sistema anula universalmente todos os outros.
45. `LOCK-45` `calmSeaRarePowersEarly` (`true`) — East Blue permanece mais calmo com poderes raros escassos no início.
46. `LOCK-46` `crewNameLockedFantasmaDasChamas` (`true`) — Nome da tripulação travado em `Fantasma das Chamas`.
47. `LOCK-47` `shipNameLockedLavender` (`true`) — Nome do navio travado em `Lavender`.
48. `LOCK-48` `captainCanonAndNavigatorWeekFriend` (`true`) — Capitão canônico e vínculo inicial do navegador preservados.
49. `LOCK-49` `conquerorsHakiWeakBurstInEastBlue` (`true`) — Despertar do Haki do Rei limitado a surto fraco inicial no East Blue.

### 1.2 Travas Hidratadas em Runtime (`LOCK-50` a `LOCK-76`)
50. `LOCK-50` `antiSpoilerFogOfWar` — Fog of war contra spoilers de ilhas/mistérios ainda não revelados.
51. `LOCK-51` `persistentInjuryLock` — Ferimentos graves persistem em consequência contínua.
52. `LOCK-52` `seaEconomyScalingLock` — Preserva multiplicadores econômicos `1.0x` a `6.5x`.
53. `LOCK-53` `delayedConsequenceLock` — Consequências atrasadas respeitam fila causal.
54. `LOCK-54` `crewRelationGraphLock` — Grafo de relações entre tripulantes mantido coeso.
55. `LOCK-55` `sceneAudioQueueLock` — Fila ordenada de narração/áudio por cena.
56. `LOCK-56` `autoArcSnapshotDiffLock` — Comparação automática entre snapshots de arco.
57. `LOCK-57` `worldAliveNoPlotArmor` — Mundo vivo sem proteção artificial.
58. `LOCK-58` `singleTimelineNeverErase` — Linha do tempo única (Era Única), sem apagamento retroativo.
59. `LOCK-59` `ordinaryPirateNoProphecy` — Sem profecia de "escolhido"; pirata comum em ascensão real.
60. `LOCK-60` `captainPlaysNoDice` — Capitão age por decisões narrativas e táticas, não dados aleatórios.
61. `LOCK-61` `explicitRiskBeforeChoice` — Risco explicitado antes de confirmar a escolha.
62. `LOCK-62` `crewActsBeforeDecision` — Ações autônomas da tripulação precedem a decisão final.
63. `LOCK-63` `anotherCrewUnderPressure` — Tripulações rivais evoluem sob pressão real.
64. `LOCK-64` `lifeBetweenCrewEveryScene` — Vida cotidiana entre membros ocorre entre cenas.
65. `LOCK-65` `morningNewspaperBatched` — Jornais/Morgans agrupados em lotes coerentes.
66. `LOCK-66` `rumorOrganizedAdvancing` — Rumores organizados evoluem conforme o mundo anda.
67. `LOCK-67` `livingBountyPoster` — Cartaz de recompensa reflete feitos reais acumulados.
68. `LOCK-68` `freshCoherentChoiceLock` — Opções de escolha permanecem inéditas e coerentes com a cena.
69. `LOCK-69` `revealedNameUpdatesSameSheet` — Revelar nome verdadeiro atualiza a mesma ficha sem duplicar personagem.
70. `LOCK-70` `noUnsolicitedTimeSkip` — Zero saltos temporais não solicitados.
71. `LOCK-71` `protectedRareEncounter` — Encontros raros não são desperdiçados/sobrescritos.
72. `LOCK-72` `layeredMemoryWitnessFilter` — Memória filtrada pelo que os personagens realmente testemunharam.
73. `LOCK-73` `bankSeparatedFromCodex` — Banco Geral separado funcionalmente do Códex.
74. `LOCK-74` `uniquePtBrVoicePerChar` — Voz PT-BR única por personagem.
75. `LOCK-75` `antiRepeatMixVoiceLock` — Impede repetição consecutiva de mesma voz no mix TTS.
76. `LOCK-76` `hashChainedLedgerEvents` — Eventos do Ledger encadeados por hash verificável.

---

## 2. Leis Temporais, Anti-Spoiler e Governança (`RULE-001` a `RULE-006`)

- **`RULE-001` (Tempo Vivo Contínuo + Idades Travadas):** `state.timeControl.agesLocked === true` e `manualOnly === false`; passagem de cena / pulso opcional avança eventos (`EVT-001..010`), mundo e rotinas, enquanto `enforceLockedAges()` congela idade de capitão, tripulação, `CH-*`, `CHAR-*`, `NPC-*`.
- **`RULE-002` (Era Única sem Datas):** Proibido exibir `1522 CM`, `Calendário Marítimo`, `CM` ou prazos de Semana/Mês na experiência do jogador.
- **`RULE-003` (Separação Verdade do Autor vs Conhecimento):** Campos `authorTruth` em `UVP_LORE_ATLAS` e `MYS-001..010` permanecem restritos à sub-aba `Mesa Mestre → Verdade do Autor`.
- **`RULE-004` (Catálogo `ADVENTURE_RULES_33`):** Conjunto de `33` regras narrativas em `public/game.html` (linha `6125`) — verificação granular de execução em **`CP3`/`CP5`**.
- **`RULE-005` (Matriz de Permissões `SYS-UPD-001`):** Menor privilégio em `ROLE_PERMISSIONS` (`development`, `test`, `staging`, `production`) bloqueando auto-escalonamento e exigindo aprovação para remoções/migrações irreversíveis.
- **`RULE-006` (Proteção de Baseline e `EXCL-*`):** `/scripts/update-engine.mjs` protege `PROTECTED_FILES` (`c9fff800.html`, `Paste_2_06PM`, `Paste_2_35PM`) e bloqueia pacotes que tentem restaurar qualquer uma das `5` exclusões `EXCL-*` (`EXCL-CM-DATES`, `EXCL-FORCED-TIMESKIP`, `EXCL-AGE-PROGRESSION`, `EXCL-SPOILER-LEAK`, `EXCL-DUP-CODEX-PANELS`).
