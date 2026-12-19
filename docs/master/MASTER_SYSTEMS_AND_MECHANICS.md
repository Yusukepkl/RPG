# MASTER_SYSTEMS_AND_MECHANICS — Inventário Universal do Ecossistema

- **ID:** `DOC-INV-SYS-001`
- **Checkpoint:** `CP2 — CONCLUÍDO (100% do CP2 · 25% da Auditoria Histórica · 45% Global)`
- **Data da Atualização:** `2026-12-18T17:56:00Z`
- **Regra de Honestidade (Seção 12.6):** Neste checkpoint `CP2`, os componentes abaixo foram **mapeados e classificados estruturalmente** por inspeção direta do workspace e da VM. Apenas o `SYS-UPD-001` (`CP0`) já possui validação integral ponta-a-ponta; os sistemas de gameplay e UI seguem como **`EXISTENTE · A AUDITAR EM CP3/CP6`** (não contabilizados como auditados antes do `CP3`).

---

## 1. Arquitetura de Infraestrutura (`INFRA-001` a `INFRA-008`)

| ID | Camada / Artefato | Localização Real | Papel no Ecossistema | Estado CP2 |
| :--- | :--- | :--- | :--- | :--- |
| `INFRA-001` | Host React 19 + Vite 8 + Tailwind v4 | `/src/App.tsx`, `/src/main.tsx`, `/src/index.css`, `/index.html` | Container fullscreen (`100vw × 100vh`) montando `/game.html` via iframe | **Existente (Build OK)** |
| `INFRA-002` | Motor Principal Single-File Offline-First | `/public/game.html` (`26.001` linhas, `1.801.271` bytes, `6` `<script>`) | Contém engine, catálogos, narrativa, áudio TTS, SVG e UI completa | **Existente · A Auditar (`CP3`)** |
| `INFRA-003` | Bibliotecas Externas CDN (UI/Estilos) | Tailwind CDN `3.4.17` + Lucide UMD `0.460.0` (em `<head>` de `public/game.html`) | Utilitários CSS e ícones vetoriais runtime | **Existente · Risco Offline (`CP3`)** |
| `INFRA-004` | Persistência `localStorage` | Chaves `uma_vida_de_pirata_mundo_vivo_v2`, `_slot_*`, `uvp_slot_*`, `uvp_pro50_backups`, `uvp_draft_*` | Save principal (`98` chaves raiz em `state`), slots manuais e rascunhos | **Existente · A Auditar (`CP3`)** |
| `INFRA-005` | Persistência `IndexedDB` + FileSystemAccess | `uma-vida-de-pirata-db` (`PRO_IDB_NAME`), `'uvp_db_v2'`, `showSaveFilePicker` | Armazenamento auxiliar de backups, cenas frias e exportação local | **Existente · A Auditar (`CP3`)** |
| `INFRA-006` | Armazenamento Isolado de Atualizações | `localStorage['uvp_update_system_v1']` + `/updates/` (`registry.json`, `staging/`, `backups/`, `update-logs.jsonl`) | Isolamento completo de staging, backups código/dados e logs sanitizados | **Validado (`CP0`)** |
| `INFRA-007` | Motor CLI de Atualização & Testes | `/scripts/update-engine.mjs`, `/scripts/test-update-system.mjs` | Staging/apply/rollback no workspace + Node VM + suíte de estresse | **Validado (`CP0`)** |
| `INFRA-008` | Cofre Histórico & Docs Mestres | `/public/assets/aistudio/` (`c9fff800.html`, `Paste_2_06PM`, `Paste_2_35PM`), `/docs/master/` (`21` docs) | Preservação do baseline original e documentação rastreável | **Preservado** |

---

## 2. Sistemas Principais, Secundários e Subsistemas (`SYS-INV-001` a `SYS-INV-020`)

| ID | Sistema / Orquestrador | Namespaces / Estruturas Envolvidas | Função Central | Estado CP2 |
| :--- | :--- | :--- | :--- | :--- |
| `SYS-INV-001` | **Núcleo Global & EventBus** | `window.UVP`, `UVP_EXT`, `UVP_ARCH`, `UVP_PERF`, `UVP_PERF_EXT`, `APP_CONFIG` | Orquestração de abas dirty (`_uvpDirtyTabs`), paginação, cache e flags | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-002` | **Motor Narrativo & Cenas** | `UVP_JOGAR`, `UVP_JOGAR_EXT`, `UVP_NARRATOR_V3`, `buildOpeningScene1`, `publishScene` | Abertura limpa, progressão de cenas, escolhas, foco e diário de bordo | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-003` | **Tempo Vivo Contínuo & Idades Travadas** | `ensureTimeControl`, `enforceLockedAges`, `toggleTimeLockManual`, `authorizeTimeAdvance`, `EVT-001..010` | Avanço contínuo por cena/pulso opcional mantendo `agesLocked: true` para todos | **Existente · A Auditar (`CP3`/`CP6`)** |
| `SYS-INV-004` | **Mundo Vivo & Cadeia Causal V3** | `UVP_WORLD`, `UVP_WORLD_EXT`, `UVP_CAUSAL_BUS`, `UVP_MEGA_UPGRADE`, `SEA_QUOTAS` | Economia por mar (`1.0x`–`6.5x`), rumores, Supernovas, Marinha, jornais, clima | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-005` | **Cartografia & Atlas Marítimo** | `UVP_ATLAS`, `UVP_ATLAS_EXT`, `ALL_ISLANDS` (`2.200`), `LOC-001..012` | Navegação, fog of war, rotas SVG, biomas, ilhas âncora e clima regional | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-006` | **Localidades, Pistas & Sub-lugares** | `UVP_LOCAL`, `UVP_LOCAL_EXT`, `PLACE_TEMPLATES_BY_ROLE`, `BG_GEO..BG_CULT_FLAVOR` | Descrição em 3 camadas, serviços de porto, pistas físicas e tensões locais | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-007` | **Tripulação, Navio & Recrutamento** | `UVP_CREW`, `UVP_CREW_EXT`, `CREW_LIFE_STAGES`, `RECRUITMENT_EVENTS_30`, `SHIP_SYSTEMS_7` | Bando `Fantasma das Chamas` (máx `12`/`4` combate), navio `Lavender`, prisioneiros | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-008` | **Combate Tático & Poderes Multiculturas** | `UVP_COMBAT`, `UVP_COMBAT_EXT`, `POWER_ENGINE_50`, `POWER_INTERACTION_MATRIX` | Akuma no Mi, Jutsus (`3.050+`), Jujutsu (`120+`), Haki, Respiração, Nen, Ki, `SYS-001..008` | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-009` | **Códex Unificado Hub (`10` Categorias)** | `UVP_CODEX_HUB`, `UVP_CODEX`, `UVP_CODEX_EXT` | Menu lateral unificado, fusão de duplicatas, busca global e filtros | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-010` | **Crônicas do Único Oceano (`Lore Atlas`)** | `UVP_LORE_ATLAS` | Seis eras sem datas/`CM`, bestiário, lendas, relíquias e blindagem `authorTruth` | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-011` | **Expansão Colossal (`VOL01`–`VOL10`)** | `window.UVP_EXPANSAO_COLOSSAL` (`116` entidades únicas) | `12` ilhas, `14` NPCs, `2` rivais, `8` sistemas, `8` passivas, `24` técnicas (`TEC-*`), `18` itens, `10` orgs, `10` eventos, `10` mistérios | **Existente · `13/13` Check Estrutura (`CP3` para fluxo UI)** |
| `SYS-INV-012` | **Banco Geral & Ledger Encadeado** | `APP_DB_50`, `UVP_STORE`, `UVP_STORE_EXT`, `state.ledger` | Export/import, slots 1–3, ledger hash-chained, histórico frio e backup portátil | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-013` | **Dossiês, Progressão & Legado** | `UVP_PROG`, `UVP_PROG_EXT`, `CANON_CORE_CHARACTERS` (`10`) | Cartazes de recompensa vivos, promessas, dívidas morais, conquistas e epílogos | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-014` | **Mesa Mestre & Governança** | `UVP_GM`, `UVP_GM_EXT`, `UVP_MEGA_UPGRADE_V2`, `renderUnifiedMesa` | Sub-abas: `Tempo e Momentos`, `Verdade do Autor`, `Auditoria e Travas`, `Simulação`, `Atualizações` | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-015` | **Narração TTS & Áudio Procedural** | `UVP_TTS`, `UVP_TTS_EXT`, `UVP_AUDIO`, `UVP_AUDIO_EXT`, `VOICE_LIBRARY_PTBR` | Voz única por personagem sem repetição, pronúncia PT-BR, mixer SFX/ambiente | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-016` | **Diretor Visual V3 & Estágio SVG** | `UVP_VISUAL_DIRECTOR_V3`, `UVP_DESIGN`, `UVP_DESIGN_EXT` | Atmosfera por hora/clima/guerra, paralaxe, densidade e temas | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-017` | **Acessibilidade & Mobile / PWA Hooks** | `UVP_A11Y`, `UVP_A11Y_EXT`, `UVP_MOBILE`, `UVP_MOBILE_EXT` | WCAG AA, leitor de dislexia, largura de leitura, atalhos teclado e gestos touch | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-018` | **Segurança Runtime & Diagnóstico** | `UVP_SEC`, `UVP_SEC_EXT`, `UVP_DIAG`, `UVP_DIAG_EXT`, `UVP_QUALITY_META` | Sanitização XSS/`__proto__`, checksums FNV-1a/SHA-256, auditoria e telemetry UI | **Existente · A Auditar (`CP3`)** |
| `SYS-INV-019` | **Painéis Legados / Hub Auxiliar** | `UVP_HUB`, `UVP_RENDER_FORCE` | Antigos renderizadores encapsulados/ocultos para compatibilidade sem quebra de API | **Consolidado/Oculto sob `UVP_CODEX_HUB`** |
| `SYS-INV-020` | **Sistema Oficial de Atualização (`SYS-UPD-001`)** | `window.UVP_UPDATE_SYSTEM` + `/scripts/update-engine.mjs` | Staging isolado, segurança, permissões, backups separados, aplicação atômica e rollback | **CONCLUÍDO E VALIDADO (`CP0 = 100%`)** |

---

## 3. Mapa Completo dos `50` Namespaces `window.UVP*`

- **Núcleo & UI (`8`):** `UVP` (`23`), `UVP_EXT` (`12`), `UVP_ARCH` (`14`), `UVP_HUB` (`2`), `UVP_CODEX_HUB` (`10`), `UVP_DESIGN` (`5`), `UVP_DESIGN_EXT` (`16`), `UVP_RENDER_FORCE`.
- **Narrativa, Mundo & Locais (`12`):** `UVP_JOGAR` (`13`), `UVP_JOGAR_EXT` (`45`), `UVP_WORLD` (`10`), `UVP_WORLD_EXT` (`45`), `UVP_ATLAS` (`9`), `UVP_ATLAS_EXT` (`47`), `UVP_LOCAL` (`14`), `UVP_LOCAL_EXT` (`45`), `UVP_CREW` (`9`), `UVP_CREW_EXT` (`47`), `UVP_PROG` (`6`), `UVP_PROG_EXT` (`47`).
- **Combate, Códex & Lore (`8`):** `UVP_COMBAT` (`8`), `UVP_COMBAT_EXT` (`44`), `UVP_CODEX` (`8`), `UVP_CODEX_EXT` (`44`), `UVP_LORE_ATLAS` (`23`), `UVP_EXPANSAO_COLOSSAL` (`22`), `UVP_MEGA_UPGRADE` (`14`), `UVP_MEGA_UPGRADE_V2` (`5`).
- **Ecossistema V3 (`3`):** `UVP_CAUSAL_BUS` (`7`), `UVP_NARRATOR_V3` (`6`), `UVP_VISUAL_DIRECTOR_V3` (`5`).
- **Áudio, Voz, Acessibilidade & Mobile (`6`):** `UVP_TTS` (`7`), `UVP_TTS_EXT` (`48`), `UVP_AUDIO` (`12`), `UVP_AUDIO_EXT` (`28`), `UVP_A11Y` (`8`), `UVP_A11Y_EXT` (`43`), `UVP_MOBILE`, `UVP_MOBILE_EXT` *(totalizando `8` com A11Y+Mobile!)*.
- **Armazenamento, Segurança, Perf, Diag, GM & Update (`11`):** `UVP_STORE` (`16`), `UVP_STORE_EXT` (`40`), `UVP_SEC` (`15`), `UVP_SEC_EXT` (`27`), `UVP_PERF` (`13`), `UVP_PERF_EXT` (`44`), `UVP_DIAG` (`19`), `UVP_DIAG_EXT` (`35`), `UVP_GM` (`7`), `UVP_GM_EXT` (`48`), `UVP_QUALITY_META` (`3`), `UVP_UPDATE_SYSTEM` (`14`).
*(Total exato confirmado em runtime: `50` propriedades `window.UVP*`).*

---

## 4. Interfaces Principais Mapeadas (`UI-001` a `UI-010`)

1. `UI-001` (`jogar` → `#tab-jogar`): Painel de campanha ativa, abertura/cena atual, escolhas com risco explícito, narração e áudio.
2. `UI-002` (`missoes` → `#tab-missoes`): Missões ativas, rastreamento (`trackedQuestId`), promessas, juramentos e prazos narrativos.
3. `UI-003` (`mundo` → `#tab-mundo`): Mundo vivo unificado (`renderUnifiedMundo`), facções, Supernovas, Marinha, eventos `EVT-001..010`, rumores/jornais e economia.
4. `UI-004` (`tripulacao` → `#tab-tripulacao`): Integrantes, relações, humor, diários, enfermaria, prisioneiros e sistemas do navio `Lavender`.
5. `UI-005` (`codex` → `#tab-codex`): Códex Hub (`UVP_CODEX_HUB`) com `10` categorias em menu lateral, busca global e filtros rápidos.
6. `UI-006` (`banco` → `#tab-banco`): Banco geral, export/import JSON, slots 1–3, ledger e backups portáteis.
7. `UI-007` (`local` → `#tab-local`): Ilha atual, 3 camadas locais, locais descobertos, pistas e atlas/mapa (`renderUnifiedLocal`).
8. `UI-008` (`mecanicas` → `#tab-mecanicas`): Simulador de combate, matriz de interação de poderes e regras mecânicas.
9. `UI-009` (`dossie` → `#tab-dossie`): Dossiês somente leitura (`renderUnifiedDossie`), personagens canônicos, rivais, NPCs e cartazes.
10. `UI-010` (`mesa` → `#tab-mesa`): Mesa Mestre consolidada com sub-abas (`Tempo e Momentos`, `Verdade do Autor`, `Auditoria e Travas`, `Simulação`, `Atualizações`).
