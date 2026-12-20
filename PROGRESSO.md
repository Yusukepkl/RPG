# PROGRESSO (leia primeiro; atualize ao fim de cada etapa, até 20 linhas)
Concluído (PR 7, branch claude/project-thread-58zh4h): pacotes C, C2, R, I, N, A1 da auditoria.
Pela metade: Pacote D (fonte única de estado). Feito: UVP_SLICES (01) com 10 fatias, incluindo local = state.islandCode; mapa único (atlas de 2213 ilhas, LOC-001..014 viraram ilhas via ATLAS_LANDMARKS); viagem entre ilhas por região (VOYAGE_TUNING, voyageLegBetween), com trava de mar no arco 1; UVP_UTIL (esc, norm, clamp, sha256); catálogo de eventos UVP_EVENT_TYPES (71 tipos, em 12).
Falta no D: IndexedDB único; slot único uvp_slot_N com migração; escritas de 04/05 dentro de transação; ADR docs/architecture/adr-0002-fonte-unica-das-fatias.md; scripts/test-pacote-d.mjs; screenshot do "Zarpar para..."; adendo na auditoria.
Próximo passo exato: unificar o IndexedDB e os slots. Pontos: 01 (PRO_IDB_NAME ~2321 e slots ~2700-2800), 02:3169 adb50OpenDbV2 ('uvp_db_v2'), 02:3693/3706 (listSaveSlots, saveToCampaignSlot), 03:3712 getSlotStorageKey ('uvp_v4_slot_'). Formatos velhos só são lidos na migração.
Fila, em ordem (uma frente por vez):
1. Terminar o D.
2. V, A5, E, G, F (plano na auditoria, seção 4.4).
3. Arcos sem trilho: o narrador nunca força marco; as escolhas mudam as sementes e a forma dos marcos; plano para quando o jogador sai do caminho.
4. As 12 culturas na história (eventos, marcos, personagens nos arcos, mundo vivo, códex). One Piece é só a base do mapa.
5. Sistema de poder completo por cultura (poderes, técnicas, estágios), unificado com regras de afetar/anular e raridade real, com base nas wikis oficiais.
Decisões em aberto do Jhon: 88 ilhas do atlas-100 viram dado?; antagonista do arco 1 revida no combate?; renomear "universo" para "cultura" no código e nos docs.
Pendências menores: generateProceduralItem ainda não usa ITEMS_CATALOG.
Docs: auditoria em /mnt/project-files/auditoria/etapa1-2-diagnostico-e-plano.md; lore em docs/lore/ (mapa-e-ilhas, atlas-100-ilhas, arcos-2-a-5-e-a-catastrofe, faccoes-e-bandos, narrador-tom-e-falas, jornal-e-cartazes, doze-universos-e-tripulacao, personagens-das-obras); regras completas em docs/regras-do-estudio.md; ADRs em docs/architecture/; design em design/.
Testes: npm test (32 suítes, 32/32 em 2026-12-20), npx tsc --noEmit, npx vite build.
