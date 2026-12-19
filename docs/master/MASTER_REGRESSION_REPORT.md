# MASTER_REGRESSION_REPORT — Relatório Mestre de Regressão

- **ID:** `DOC-REGR-001`
- **Estado Atual:** `CP6 CONCLUÍDO E VALIDADO (100% em v3.1.1 — Pós PKG-FIX-CP5-311)`
- **Versão Testada:** `3.1.1` (`rp-1797617307121-PKG-FIX-CP5-311`, `public/game.html` SHA-256: `8c7b6e9a1a9df28439d514edb8956d9b600efa6a60a30c40b8ae1a929629c644`)
- **Progresso da Auditoria Histórica (`CP1`–`CP7`):** `90%` | **Progresso Global Ponderado:** `90%`
- **Script Permanente de Regressão:** `/scripts/test-cp6-full-suite.mjs` + `/scripts/test-update-system.mjs`

## 1. Bateria Integral do Ecossistema (`node scripts/test-cp6-full-suite.mjs` — `16/16 OK`)

### 1.1 Testes Unitários & Núcleo (`5/5 OK`)
- **`CP6-UNIT-01`:** Boot limpo em VM isolada (`0` `runtimeErrors`), `76/76` travas, auditoria Expansão Colossal `13/13 (100%)` e `auditAntiSpoiler().ok === true`.
- **`CP6-UNIT-02`:** Paridade exata de SHA-256 pure-JS vs Node `crypto` e sincronia `UVP_QUALITY_META.version = '3.1.1'` / `engineVersion = '3.1.1'` com `updates/registry.json`.
- **`CP6-UNIT-03`:** `UVP_SEC.sanitizeImportJson()` bloqueou `__proto__` (0 poluição), normalizou `sceneNumber >= 0` e `worldDay >= 1`, forçou `timeControl.agesLocked = true` e preservou **todas as `76/76` travas**.
- **`CP6-UNIT-04`:** `enforceLockedAges()` reverteu `7/7` adulterações simultâneas (`captainCanon`, `recruitOrder`, `crew`, `npcs`, `otherCrews`, `supernovaCrews[*].supernovas[*]`, `recruitCandidates`).
- **`CP6-UNIT-05`:** `vectorSearch()` manteve `0` vazamentos de `r.trueVersion` no modo jogador e retornou resultados completos na Mesa Mestre (`{ includeHiddenTruth: true }`).

### 1.2 Testes de Integração & Fluxos Principais E2E (`4/4 OK`)
- **`CP6-E2E-01`:** Renderização integral das `10/10` abas principais (`jogar`, `missoes`, `mundo`, `tripulacao`, `codex`, `banco`, `local`, `mecanicas`, `dossie`, `mesa`) com `0` erros e `0` vazamentos de `authorTruth`, `1522` ou `CM`.
- **`CP6-E2E-02`:** Renderização das `10/10` categorias do `UVP_CODEX_HUB` (`0` vazamentos) e das `5/5` sub-abas da Mesa Mestre (`tempo`, `verdade`, `auditoria`, `testes`, `atualizacoes`).
- **`CP6-E2E-03`:** Fluxo de Tempo Vivo (`authorizeTimeAdvance`, `pulseLivingWorld`, `UVP_CAUSAL_BUS.simulate100ScenesV3`) avançou dias (`Dia 1 -> 3`) mantendo `agesLocked: true`, `manualOnly: false` e todas as idades congeladas.
- **`CP6-E2E-04`:** `run10SceneAuditBattery('cp6')` aprovada em **`52/52` cenários**.

### 1.3 Testes de Persistência, Slots & Reset Seguro (`3/3 OK`)
- **`CP6-PERS-01`:** Ciclo `saveState()` / `localStorage` manteve `schemaVersion = 3` e `76/76` travas.
- **`CP6-PERS-02`:** Carregamento de slot adulterado passou por `UVP_SEC.sanitizeImportJson()` mantendo `noPlotArmor=true`, `grandLineLockedUntilReady=false` e `agesLocked=true`.
- **`CP6-PERS-03`:** `#btn-reset-campaign` em 2 cliques armou no 1º clique sem apagar o `Dia 15`, gravou `uvp_pre_reset_backup` (`kind: 'pre-reset-recovery'`) no 2º clique e re-hidratou `76/76` travas + `10` Supernovas + `agesLocked=true`.

### 1.4 Regras, Permissões, Offline, Preservação & Exclusões Intencionais (`4/4 OK`)
- **`CP6-REGR-01`:** `ROLE_PERMISSIONS` bloqueou papéis sem permissão (`test`) e rejeitou tentativa de escalação (`grantPermissions: true`) em staging isolado.
- **`CP6-REGR-02`:** `<style id="uvp-offline-fallback">` (`:where(...)`), guarda `window.lucide.createIcons` e os `7` namespaces preservados (`UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS`, `UVP_CODEX_HUB`, `UVP_EXPANSAO_COLOSSAL`, `UVP_UPDATE_SYSTEM`) confirmados.
- **`CP6-REGR-03`:** `3` arquivos históricos protegidos, manifesto `rp-1797617307121-PKG-FIX-CP5-311` e wrapper `src/App.tsx` (`/game.html`) íntegros.
- **`CP6-REGR-04`:** Varredura contra regressões de `EXCL-CM-DATES`, `EXCL-FORCED-TIMESKIP`, `EXCL-AGE-PROGRESSION`, `EXCL-SPOILER-LEAK` e `EXCL-DUP-CODEX-PANELS` retornou `0` violações.

## 2. Revalidação do Motor de Atualizações em `v3.1.1` (`node scripts/test-update-system.mjs`)

- **Aceitação Workspace:** `9/9 OK` (staging isolado, rollback automático pós-falha, migração idempotente, conflitos, incompatibilidade/ciclo, SHA-256 adulterado, segurança/segredos/`EXCL-*`, rollback manual).
- **Runtime VM (`public/game.html` v3.1.1):** `4/4 OK`.
- **Estresse:** Workspace `250/250 ops` (`0` erros) · Runtime `300/300 ciclos + sim100` (`0` erros, `integrityPreserved: true`).
- **Saúde Profunda (`--deep`):** `5/5 OK` (`runtimeErrors=0 · locks=76/76 · audit=13/13 (100%)`).
