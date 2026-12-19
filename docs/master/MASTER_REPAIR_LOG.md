# MASTER_REPAIR_LOG — Registro Mestre de Reparos Executados

- **Estado Atual:** `CP5 CONCLUÍDO — 6/6 Correções Aplicadas via Fluxo Oficial SYS-UPD-001 (v3.1.1)`
- **Progresso da Auditoria Histórica (`CP1`–`CP7`):** `75%` | **Progresso Global Ponderado:** `80%`
- **Pacote Oficial Aplicado:** `PKG-FIX-CP5-311` (`updates/packages/pkg-fix-cp5-311.json`, `sha256: aec534865e046cd6...`)
- **Ponto de Restauração Separado:** `rp-1797617307121-PKG-FIX-CP5-311` (`public/game.html` pós-CP5 SHA-256: `8c7b6e9a1a9df28439d514edb8956d9b600efa6a60a30c40b8ae1a929629c644`)

## 1. Reparos Executados e Validados no `CP0` (Histórico Mantido)

1. **`REP-CP0-001` (`scripts/update-engine.mjs`):**  
   Ampliação do detector de wipe para capturar tanto `payload.resetExistingData` quanto `payload.dataChanges.resetExistingData`, emitindo bloqueio `DATA_WIPE_RISK` e exigindo aprovação manual explícita.
2. **`REP-CP0-002` (`public/game.html` — `UVP_UPDATE_SYSTEM`):**  
   Recarregamento explícito de `loadStore()` após `createSeparatedBackup()` e `runHealthCheck()` em `applyStagedPackage()`, e cálculo de `restoredExactSha256` imediatamente após `Object.assign(state, restoredData)` antes da re-renderização em `rollbackToBackup()`.
3. **`REP-CP0-003` (`scripts/update-engine.mjs` + `scripts/test-update-system.mjs`):**  
   Suporte no mock DOM da VM para localizar IDs inseridos via `innerHTML` (`#uvp-mesa-updates-host`, etc.) e verificação dupla em `VM 04` (staging vazio com `up-stage-btn` e staging ativo com `up-apply-btn`).

## 2. Reparos Executados e Validados no `CP5` (`PKG-FIX-CP5-311`: `3.1.0 -> 3.1.1`)

| ID Reparo | Bug Associado | Alvos em `public/game.html` | O Que Foi Corrigido | Prova Empírica em VM (`3.1.1`) |
| :--- | :--- | :--- | :--- | :--- |
| **`FIX-CP5-001`** | `BUG-CP3-001` (**Crítica**) | `UVP_SEC.sanitizeImportJson`, `#import-json-file`, `.bload-btn` | `sanitizeImportJson()` passou a preservar **todas** as travas canônicas booleanas (`76/76`, incluindo `grandLineLockedUntilReady: false`, `noPlotArmor`, `playerReadOnlyWorld`, `noManual*`) e forçar `timeControl.agesLocked = true`. `#import-json-file` e `.bload-btn` abandonaram `JSON.parse()` cru, exigindo `UVP_SEC.sanitizeImportJson()`, re-hidratando regras/Supernovas/sistema de vídeo/campanha longa (`76/76`) e chamando `enforceLockedAges()`. | JSON adulterado testado em VM: `76/76` travas preservadas, `agesLockedForcedTrue=true`, `sceneClamped=true`, `worldDayClamped=true`. |
| **`FIX-CP5-002`** | `BUG-CP3-002` (**Alta**) | `enforceLockedAges()` | Ampliação do travamento de idades para cobrir também `state.captainCanon.age`, `state.captainCanon.recruitOrder[*]`, `state.otherCrews[*]`, `state.supernovaCrews[*].supernovas[*]` e `state.recruitCandidates[*]`. | Alterações simuladas para `99/88/77/55/66` em todos os escopos foram revertidas em 100% (`restoredCount=5`, `trackedCount=40`). |
| **`FIX-CP5-003`** | `BUG-CP3-004` (**Média**) | `vectorSearch(query, opts)`, `#btn-vec-search` | `vectorSearch` passou a omitir `r.trueVersion` por padrão (`includeHiddenTruth = false`), mantendo a busca pública (`#global-search`) estritamente livre de spoilers; apenas a busca técnica da Mesa Mestre (`#btn-vec-search`) passa `{ includeHiddenTruth: true }`. | Query por `trueVersion` na busca do jogador retornou `playerLeakedTrueVersion=false`; busca pública em `spreadVersion` OK; Mesa Mestre encontrou `gmFindsTrueVersion=true`. |
| **`FIX-CP5-004`** | `BUG-CP3-006` (**Média**) | `#btn-reset-campaign` | Substituição do wipe imediato em 1 clique por confirmação segura em 2 etapas no próprio botão (desarme automático em 5s, zero `window.confirm`), gravação automática do snapshot recuperável via `UVP_STORE_EXT.createPreResetSnapshot()` em `localStorage['uvp_pre_reset_backup']`, e re-hidratação integral das `76/76` travas, `schemaVersion=3`, `10` bandos Supernova e `agesLocked=true` pós-reset. | 1º clique armou sem apagar (`worldDay=9`); 2º clique gravou `uvp_pre_reset_backup` (`kind='pre-reset-recovery'`) e resetou com `76/76` travas e `10` Supernovas. |
| **`FIX-CP5-005`** | `BUG-CP3-003` (**Alta**) | `<head>` (`lucide` + `<style id="uvp-offline-fallback">`) | Inclusão de guarda segura `window.lucide = { createIcons: function(){} }` caso o CDN falhe offline e folha `<style id="uvp-offline-fallback">` encapsulada em `:where(...)` (especificidade 0) garantindo layout base offline sem interferir no Tailwind quando online. | Presença confirmada no HTML + boot offline em VM com `runtimeErrors=0` e `window.lucide.createIcons` seguro. |
| **`FIX-CP5-006`** | `BUG-CP3-005` (**Média**) | `UVP_QUALITY_META` (`QUALITY_BADGE`) | Alinhamento de `version: '3.1.1'` e `engineVersion: '3.1.1'` com o registro oficial `SYS-UPD-001`, preservando `legacyBatchLabel: 'v4.1.0 · Bateria 52/52 · Stress 25/25'` para rastreabilidade histórica. | Confirmado em VM (`version='3.1.1'`, `engineVersion='3.1.1'`). |

> Todos os módulos preservados por decisão do `CP4` (`UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS`, dual IndexedDB, `UVP_CODEX_HUB`, `UVP_EXPANSAO_COLOSSAL` e exclusões `EXCL-*`) permanecem intactos e validados.
