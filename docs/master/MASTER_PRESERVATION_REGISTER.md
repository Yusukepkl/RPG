# MASTER_PRESERVATION_REGISTER — Registro de Preservação Absoluta

- **ID:** `DOC-PRES-001`
- **Data Base:** `2026-12-18T17:48:30Z`
- **Snapshot Baseline Associado:** `rp-1797616080145-BASELINE-CP0` (`public/game.html` SHA-256: `88cdccd4d3490800ab6d88a39bf1802766aa3077e3d14f5b9860657943306b91`, `src/App.tsx` SHA-256: `6e6ed10911fe2d8196167a22c11ee42ef11a7822ece197fa2127ac7cf049d754`).

## 1. Patrimônio Preservado Integralmente Durante o CP0

- `public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html` (backup original intacto).
- `public/assets/aistudio/Paste_December_18__2026_-_2_06PM_b657a89c` e `Paste_December_18__2026_-_2_35PM_c0a1211e` (documentos-fonte preservados intactos).
- `76/76` travas canônicas (`49` base byte-idênticas em `createEmptyState().locks` + `27` hidratadas, `grandLineLockedUntilReady: false`).
- `116/116` entidades únicas da Expansão Colossal (`0` duplicatas), `2.200` ilhas procedurais, `UVP_CAUSAL_BUS`, `UVP_NARRATOR_V3`, `UVP_VISUAL_DIRECTOR_V3`, `UVP_LORE_ATLAS`, `UVP_EXPANSAO_COLOSSAL`, `UVP_CODEX_HUB` (10 categorias unificadas), e blindagem anti-spoiler (`authorTruth` exclusiva da Mesa Mestre).
- Tempo vivo contínuo com todas as idades travadas (`agesLocked: true`, `manualOnly: false`) e eventos naturais `EVT-001..010`.

## 2. Recursos Intencionalmente Removidos / Excluídos (Protegidos Contra Restauração Indevida)

| ID Exclusão | Descrição | Decisão Histórica Registrada | Estado |
| :--- | :--- | :--- | :--- |
| `EXCL-CM-DATES` | Sistema de datas (`1522 CM`, `Calendário Marítimo`, `CM`) | Substituído por Era Única do Oceano sem datas | **Mantido Excluído** |
| `EXCL-FORCED-TIMESKIP` | Time skips forçados e prazos de calendário (`Semana X`, `Mês X`) | Removidos por solicitação explícita do usuário | **Mantido Excluído** |
| `EXCL-AGE-PROGRESSION` | Envelhecimento automático de capitão, tripulação, `CH-*`, `CHAR-*`, `NPC-*` | Travado (`agesLocked: true`) por solicitação explícita | **Mantido Excluído** |
| `EXCL-SPOILER-LEAK` | Exibição de `authorTruth` fora da Mesa Mestre | Blindado por regra anti-spoiler | **Mantido Excluído** |
| `EXCL-DUP-CODEX-PANELS` | Painéis duplicados antigos empilhados fora do `UVP_CODEX_HUB` | Unificados em 10 categorias + Mesa Mestre consolidada | **Mantido Oculto/Consolidado** |

## 3. Arquivos Criados ou Alterados no CP0

- **Alterado de forma aditiva (0 perdas):** `public/game.html` (adição da 5ª sub-aba `Atualizações` na Mesa Mestre + módulo `window.UVP_UPDATE_SYSTEM`).
- **Criados no Workspace:** `scripts/update-engine.mjs`, `scripts/test-update-system.mjs`, `updates/registry.json`, `updates/update-logs.jsonl`, `updates/backups/rp-1797616080145-BASELINE-CP0/`, e pasta `/docs/master/` (`21` arquivos `MASTER_*.md`).

## 4. Achados de Preservação Verificados no CP1 (Diff `c9fff800.html` vs `public/game.html`)

- **Comparação Estrutural Linha a Linha (`20.559` linhas base → `26.001` linhas atuais):**
  - Nas `20.559` linhas originais de `c9fff800.html`, apenas `3` trechos pontuais foram modificados (`uvpRand` determinístico, `ensureTimeControl`/`enforceLockedAges` + cena inicial limpa, e `_uvpDirtyTabs` no `renderAll()`). Todas as demais lógicas, catálogos e `49` travas base originais foram preservadas.
  - Nenhum arquivo do wrapper (`/src/App.tsx`, `/metadata.json`, `/package.json`) teve funcionalidades removidas; `0` marcadores técnicos `TODO`/`FIXME`/`HACK` reais foram detectados em código.
- **Artefatos Externos Citados Apenas em Texto (Não Recriar sem Necessidade):**
  - `uma-vida-de-pirata-codigo-sem-base64.html` (`20.560` linhas citadas em `VOL01`): equivalente técnico em disco ao backup `c9fff800.html` (`20.559` linhas).
  - `expansao_colossal_db.json`: embutido no runtime dentro de `window.UVP_EXPANSAO_COLOSSAL` (`public/game.html` linhas `23.668`–`24.500`).
- **Pendência para Próximos Checkpoints (`CP6`–`CP7`):** Suite completa de integração, e2e, regressão, regras e exclusões (`CP6`) e validação final (`CP7`).

## 5. Verificação de Preservação Pós-CP5 (`PKG-FIX-CP5-311` · `v3.1.1`)

- **Ponto de Restauração Separado Criado Antes da Aplicação:** `rp-1797617307121-PKG-FIX-CP5-311` (preserva código `3.1.0` e `dataStore` pré-migração separados e recuperáveis).
- **Patrimônio Verificado Intacto Após Aplicação em `public/game.html` (`SHA-256: 8c7b6e9a1a9df28439d514edb8956d9b600efa6a60a30c40b8ae1a929629c644`):**
  - `76/76` travas canônicas intactas (`grandLineLockedUntilReady: false`, `49` travas base intactas em `createEmptyState()`).
  - `116/116` entidades únicas da Expansão Colossal, `2.200` ilhas, `10/10` tripulações Supernova, `Era Única do Oceano` e `agesLocked: true` com `manualOnly: false`.
  - APIs legadas e módulos auxiliares preservados integralmente (`UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS`, `UVP_CODEX_HUB`, `UVP_LORE_ATLAS`, `UVP_EXPANSAO_COLOSSAL`, `UVP_UPDATE_SYSTEM`).
  - `0` vazamentos das exclusões intencionais (`EXCL-CM-DATES`, `EXCL-FORCED-TIMESKIP`, `EXCL-AGE-PROGRESSION`, `EXCL-SPOILER-LEAK`, `EXCL-DUP-CODEX-PANELS`).

