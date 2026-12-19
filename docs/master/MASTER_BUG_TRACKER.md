# MASTER_BUG_TRACKER — Rastreador Mestre de Defeitos e Falhas

- **ID:** `DOC-BUG-001`
- **Checkpoint:** `CP5 — CONCLUÍDO (BUG-CP3-001..006 Corrigidos e Validados via PKG-FIX-CP5-311 · v3.1.1)`
- **Data da Atualização:** `2026-12-18T18:10:00Z`

## 1. Defeitos do `CP0` Já Resolvidos (Histórico Preservado)

| ID | Gravidade | Descrição | Causa Raiz | Estado |
| :--- | :---: | :--- | :--- | :---: |
| `BUG-CP0-001` | Alta | Pacotes com wipe fora de `dataChanges` geravam `DATA_LOSS_RISK` em vez de `DATA_WIPE_RISK` | `update-engine.mjs` checava apenas campo aninhado | **CORRIGIDO (`CP0`)** |
| `BUG-CP0-002` | Crítica | `applyStagedPackage` sobrescrevia backup recém-salvo e `rollbackToBackup` divergia no hash pós-render | Referência `st` desatualizada + cálculo pós-`renderAll(true)` | **CORRIGIDO (`CP0`)** |
| `BUG-CP0-003` | Média | Mock DOM na VM não indexava filhos inseridos por `innerHTML` e teste exigia `up-apply-btn` com fila vazia | `makeEl.querySelector` sem índice em `innerHTML` | **CORRIGIDO (`CP0`)** |

## 2. Defeitos e Pontas Soltas Reais Identificados no `CP3` (`Tratados em CP4–CP5`)

| ID | Gravidade | Localização Exata | Falha Real Comprovada | Evidência Verificada | Estado |
| :--- | :---: | :--- | :--- | :--- | :---: |
| `BUG-CP3-001` | **Crítica** | `UVP_SEC.sanitizeImportJson`, `#import-json-file`, `.bload-btn` | `#import-json-file` e `.bload-btn` usavam `JSON.parse()` cru e `sanitizeImportJson()` preservava só `noManual*`. | `FIX-CP5-001` aplicado (`rp-1797617307121-PKG-FIX-CP5-311`): preservadas `76/76` travas e `agesLocked=true` em teste VM | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-002` | **Alta** | `enforceLockedAges()` (`public/game.html`) | `enforceLockedAges()` omitia `otherCrews`, `supernovaCrews[*].supernovas[*]` e `recruitCandidates`. | `FIX-CP5-002` aplicado: `40` campos rastreados e `5/5` adulterações restauradas no teste VM | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-003` | **Alta** | `<head>` (`public/game.html`) | Dependência exclusiva de CDN externa sem fallback CSS/Lucide local offline. | `FIX-CP5-005` aplicado: `<style id="uvp-offline-fallback">` (`:where(...)`) + guarda `window.lucide.createIcons` | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-004` | **Média** | `vectorSearch()`, `#btn-vec-search` | `vectorSearch()` indexava `r.trueVersion` para a busca do jogador (`#global-search`). | `FIX-CP5-003` aplicado: `playerLeakedTrueVersion=false`; Mesa Mestre usa `includeHiddenTruth: true` | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-005` | **Média** | `UVP_QUALITY_META` vs `updates/registry.json` | `UVP_QUALITY_META.version` marcava `'v4.1.0'` contra `'3.1.0'` do registro oficial. | `FIX-CP5-006` aplicado: `version='3.1.1'` / `engineVersion='3.1.1'` + `legacyBatchLabel` preservado | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-006` | **Média** | `#btn-reset-campaign` (`public/game.html`) | Botão "Zerar tudo" apagava campanha em 1 clique sem confirmação nem snapshot pré-reset. | `FIX-CP5-004` aplicado: arma em 2 cliques + `uvp_pre_reset_backup` + re-hidratação `76/76` travas em VM | **CORRIGIDO (`CP5 · 3.1.1`)** |
| `BUG-CP3-007` | **Baixa** | `public/game.html` (`UVP_JOGAR/MOBILE/PROG/TTS` + dual IDB) | 2 bancos `IndexedDB` e 4 APIs auxiliares passivas coexistem sem erros. | Preservado em `CP4` e verificado íntegro em VM pós-CP5 (`hasUvpJogar/Mobile/Prog/Tts=true`) | **PRESERVADO (`CP4/CP5`)** |
| `BUG-CP3-008` | **Limitação** | `UVP_UPDATE_SYSTEM` vs `update-engine.mjs` | Sandbox de navegador não grava em disco; alterações de código-fonte usam CLI Workspace. | Comprovado na aplicação oficial `PKG-FIX-CP5-311` via CLI | **DOCUMENTADA (Sem defeito de código)** |

## 3. Diagnóstico de Causa-Raiz e Preservação (`CP4 -> CP5`)

- **Causa Raiz `BUG-CP3-001`:** Evolução em blocos onde `UVP_SEC.sanitizeImportJson` não estava conectada a `#import-json-file`/`.bload-btn` e só cobria `noManual*`. **Resolvido:** `FIX-CP5-001`.
- **Causa Raiz `BUG-CP3-002`:** `enforceLockedAges()` não varria arrays aninhados de rivais/candidatos. **Resolvido:** `FIX-CP5-002`.
- **Causa Raiz `BUG-CP3-003`:** Confiança exclusiva em CDN externa no `<head>`. **Resolvido:** `FIX-CP5-005`.
- **Causa Raiz `BUG-CP3-004`:** Reuso de `vectorSearch()` entre `#global-search` e Mesa Mestre sem flag `includeHiddenTruth`. **Resolvido:** `FIX-CP5-003`.
- **Causa Raiz `BUG-CP3-005`:** Rótulo legado `'v4.1.0'` descolado da árvore SemVer `3.1.x` do `SYS-UPD-001`. **Resolvido:** `FIX-CP5-006`.
- **Causa Raiz `BUG-CP3-006`:** Handler de reset antecedia `UVP_STORE_EXT.createPreResetSnapshot()`. **Resolvido:** `FIX-CP5-004`.


