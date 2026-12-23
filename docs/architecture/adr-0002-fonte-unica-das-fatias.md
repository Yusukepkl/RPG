# ADR-0002: Fonte única de estado (fatias, mapa, save e transações)

- **Status:** Aceita (2026-12-20)
- **Contexto:** auditoria técnica, Etapa 2, passos 6 e 9 da seção 4.4 (Pacote D). Mapa só
  do atlas: decisão do Jhon em 2026-12-20.

## Contexto

O mesmo dado morava em dois ou três lugares, copiados de um para o outro por
`UVP_WORLD_SYNC` e por sincronizações espalhadas:

- **Fatias duplicadas.** Casco em `meta.hull`, `shipParts.casco`, `shipSystems.casco.val` e
  `enginesV6.craft.wear.hull`; o mesmo para velame, mantimentos, água, fadiga da tripulação,
  calor alfandegário, reputação, ferimentos, materiais da forja e local atual. Uma escrita
  num campo só chegava aos outros na próxima sincronização, e a ordem decidia quem vencia.
- **Dois mapas.** O capitão começava na ilha `EB-001` do atlas, enquanto a viagem v6 dizia
  `LOC-001` (lista antiga de 14 locais). A viagem podia partir de um lugar onde o navio não
  estava.
- **Dois bancos e três formatos de save.** IndexedDB `uma-vida-de-pirata-db` (usado) e
  `uvp_db_v2` (aberto, nunca usado). Slots gravados em `uvp_slot_N` e em
  `<STORAGE_KEY>_slot_N` ao mesmo tempo, mais `uvp_v4_slot_N` (03) e um caminho em 02 que
  gravava estado cru sem checksum.
- **Escritas fora de transação** em 04 e 05: memória vetorial, criação das fatias dos 5
  motores, passos de cena e de dia chamados sozinhos, e o resumo do índice vetorial gravado
  por ouvintes depois do commit.

## Decisão

1. **Cada fatia tem um dono.** `UVP_SLICES` (01) instala os campos antigos como espelhos
   (acessores) do dono: ler devolve o valor do dono, escrever grava nele (com a mesma
   normalização). Donos: casco e velame em `enginesV6.craft.wear`, mantimentos em
   `meta.supplies`, água em `survivalState.water`, fadiga em `enginesV6.voyage.crewFatigue`,
   calor alfandegário em `enginesV6.econ.contrabandHeat`, reputação em
   `social.globalReputation[mar]`, ferimentos em `state.injuries`, materiais da forja em
   `state.shipInventory` e local em `state.islandCode`. Save antigo com valores diferentes
   carrega pelo lado que o jogo antigo tratava como verdade (`seedFrom`).
2. **Um mapa: o atlas.** Os 14 locais `LOC-001..014` viraram ilhas do atlas
   (`ATLAS_LANDMARKS`, 01), cada uma no seu mar. A viagem conta os dias entre ilhas pela
   região (`VOYAGE_TUNING`, `voyageLegBetween`), parte só da ilha atual (`NOT_HERE`) e, no
   arco 1, não saía do mar inicial (`ARC1_ACTIVE`; trava retirada pelo ADR-0008).
3. **Um save.** `UVP_SAVE_KEYS` (01) é o dono das chaves. Um banco IndexedDB
   (`uma-vida-de-pirata-db`, loja `saves`) e um formato de slot (`uvp_slot_N`, envelope com
   checksum FNV-1a, no localStorage e no IndexedDB). `UVP_PERSISTENCE` (01) é o único que lê
   e grava slots; 02 (`listSaveSlots`, `saveToCampaignSlot`, `loadFromCampaignSlot`) e 03
   (`UVP.storage.keys`, `duplicateSlot`, `exportSlotBundle`, `getSlotStorageKey`) delegam.
   Os formatos antigos só são lidos por `migrateLegacySaves`, no boot: converte, espelha no
   IndexedDB, apaga as chaves antigas e o banco `uvp_db_v2`. Se nenhuma cópia é íntegra,
   não apaga nada.
4. **Escrita em transação.** Toda escrita de 04 e 05 roda em `UVP_TRANSACTION_ENGINE.run`
   (junta-se à transação do chamador quando há uma). Valores que são recalculados a partir
   do próprio estado (fatias iniciais dos 5 motores, resumo do índice vetorial) usam
   `derived: true`: têm rollback, mas não sobem a versão do save nem entram no histórico.
5. **Passo do dia em linha, não como ouvinte.** O plano previa o pulso (04) e os 5 motores
   (05) como ouvintes de `WORLD_DAYS_ADVANCED`. Ficaram chamados por `advanceDays`, um dia
   de cada vez, dentro da transação dele: ouvinte roda depois do commit e abriria outra
   transação, e então um erro no meio do dia não desfaria o dia inteiro. O passo V3 e os
   efeitos que reagem ao lote de dias continuam ouvintes (ADR-0001).

## Consequências

- Um campo antigo nunca fica atrasado em relação ao dono; `UVP_WORLD_SYNC` não copia mais
  essas fatias.
- Duplicar e exportar slot reescrevem o envelope com o slot de destino e mantêm a data do
  save original.
- O pulso recusa (em vez de avançar o dia por fora) se o relógio único não estiver carregado.
- Ainda fora de transação: estado criado durante a renderização (08, 09). É o passo 12 da
  auditoria (PR F). `scripts/test-pacote-d.mjs` desliga a renderização para medir só 04 e 05.
- Testes: `scripts/test-pacote-d.mjs` (save único, fatias, mapa, transações),
  `scripts/test-tx-coverage-combat-econ-voyage.mjs`, `scripts/test-map-regions.mjs`.

## Dependências de ADR

- **ADR-0001** (relógio e barramento únicos): o passo do dia roda dentro de `advanceDays`,
  e os ouvintes do barramento único são os que este ADR mantém fora da transação do dia.

## Compatibilidade com o motor

Web (navegador): `localStorage` e IndexedDB nativos, sem biblioteca. `indexedDB.deleteDatabase`
é usado só na migração e, se o navegador recusar (`onblocked`/`onerror`), a migração segue
e tenta de novo no próximo boot.

## Requisitos de design atendidos

- Auditoria, seção 4.1 (`state` como raiz única, um dono por fatia, toda escrita em transação, um só IndexedDB e um só esquema de slot) e seção 4.4, passos 6 e 9.
- Decisão do Jhon de 2026-12-20: mapa só do atlas de ilhas.
- Preferência do Jhon: qualidade acima de velocidade; nenhum save antigo é perdido na troca
  de formato.
