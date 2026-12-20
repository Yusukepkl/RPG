# PROGRESSO (leia primeiro; atualize ao fim de cada etapa, até 20 linhas)
Concluído (PR 7, branch claude/project-thread-58zh4h): pacotes C, C2, R, I, N, A1 e D da auditoria.
Pacote D (fonte única): UVP_SLICES (10 fatias com dono), mapa só do atlas (ATLAS_LANDMARKS, viagem por região, NOT_HERE, ARC1_ACTIVE), UVP_UTIL, UVP_EVENT_TYPES (71), save único (UVP_SAVE_KEYS: um IndexedDB, slot uvp_slot_N, migrateLegacySaves), escritas de 04/05 em transação. ADR docs/architecture/adr-0002-fonte-unica-das-fatias.md; testes scripts/test-pacote-d.mjs; evidência production/qa/evidence/2026-12-20-zarpar-para.png; adendo na auditoria.
Pela metade: Pacote V (mundo vivo), plano em /mnt/project-files/auditoria/pacote-v-plano.md (6 etapas). Etapa 1 (clima e mar) feita: frentes por região como função pura da semente (02: WEATHER_KINDS, WEATHER_TUNING, weatherFrontAt), campos antigos de clima viram leitura (UVP_SLICES), ciclone fecha porto e vira desastre, tempo muda o dia de mar (11: UVP_LIVING_WORLD), previsão só com Navegador; testes scripts/test-pacote-v.mjs; hashes com scripts/registry-hashes.mjs.
Próximo passo exato: Pacote V, etapa 2 (facções com agenda, docs/lore/faccoes-e-bandos.md §11.5–14), dono enginesV6.living em UVP_LIVING_WORLD. Depois etapas 3–6. Pendência do D para o passo 12 (UI): render de 08/09 ainda cria estado fora de transação.
Fila, em ordem (uma frente por vez):
1. V, A5, E, G, F (plano na auditoria, seção 4.4).
2. Arcos sem trilho: o narrador nunca força marco; as escolhas mudam as sementes e a forma dos marcos; plano para quando o jogador sai do caminho.
3. As 12 culturas na história (eventos, marcos, personagens nos arcos, mundo vivo, códex). One Piece é só a base do mapa.
4. Sistema de poder completo por cultura (poderes, técnicas, estágios), unificado com regras de afetar/anular e raridade real, com base nas wikis oficiais.
Decisões em aberto do Jhon: 88 ilhas do atlas-100 viram dado?; antagonista do arco 1 revida no combate?; renomear "universo" para "cultura" no código e nos docs.
Pendências menores: generateProceduralItem ainda não usa ITEMS_CATALOG.
Docs: auditoria em /mnt/project-files/auditoria/etapa1-2-diagnostico-e-plano.md; lore em docs/lore/ (mapa-e-ilhas, atlas-100-ilhas, arcos-2-a-5-e-a-catastrofe, faccoes-e-bandos, narrador-tom-e-falas, jornal-e-cartazes, doze-universos-e-tripulacao, personagens-das-obras); regras completas em docs/regras-do-estudio.md; ADRs em docs/architecture/; design em design/.
Testes: npm test (34 suítes, 34/34 em 2026-12-20), npx tsc --noEmit, npx vite build.
