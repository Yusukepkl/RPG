# MASTER_IMPROVEMENT_PACKAGES — Pacotes Históricos e Plano de Correção CP5

- **ID:** `DOC-PKG-001`
- **Checkpoint:** `CP4 — CONCLUÍDO (Diagnóstico Final + Especificação do Pacote Oficial de Reparos CP5)`
- **Data da Atualização:** `2026-12-18T18:02:00Z`

## 1. Classificação Pós-Auditoria (`CP4`) dos Pacotes Históricos

- `PKG-HIST-CORE`, `PKG-HIST-B1-10`, `PKG-HIST-BG1-10`, `PKG-HIST-MOD-EXT`: Preservar **100%** sem exclusão de módulos legados (`BUG-CP3-007` documentado apenas como APIs auxiliares passivas).
- `PKG-MEGA-V1-V2`, `PKG-V3-ECO`, `PKG-LORE-ATLAS`, `PKG-EXP-COLOSSAL`, `PKG-CODEX-HUB`: Funcionando de forma aditiva com **0** violações de travas base; apenas alinhar metadado de versão (`BUG-CP3-005`).
- `PKG-TIME-LOCK`: Necessita ampliação cirúrgica em `enforceLockedAges()` para cobrir rivais (`supernovaCrews[*].supernovas[*]`, `otherCrews`) e `recruitCandidates` (`BUG-CP3-002`).
- `PKG-UPD-SYS-CP0`: Concluído e ativo — **será utilizado obrigatoriamente como mecanismo oficial de backup, staging, segurança, aplicação controlada e rollback durante o `CP5`**.

---

## 2. Plano Oficial de Correções Cirúrgicas para o `CP5` (`PKG-FIX-CP5-311`)

> Nenhuma alteração será aplicada fora do fluxo oficial `/scripts/update-engine.mjs` (`staging → conflitos/travas → backup separado → patch atômico → health --deep + suíte CP6`).

1. **`FIX-CP5-001` (Resolve `BUG-CP3-001` — Blindagem de Importação JSON & Slot Load):**
   - Atualizar `UVP_SEC_EXT.sanitizeImportJson(rawStr, currentLocks, baselineLocks)` para preservar **TODAS** as `76` chaves canônicas (`baselineLocks` + `currentLocks`, além de `timeControl.agesLocked = true` se aplicável), rejeitar `__proto__`/`constructor`/`prototype`, e aplicar em `#import-json-file` (`11801`) e `.bload-btn` (`4973`) seguidos de `hydrateCanonRulesAndSupernovas()` e `enforceLockedAges()`.
2. **`FIX-CP5-002` (Resolve `BUG-CP3-002` — Trava Universal de Idades para Rivais e Candidatos):**
   - Estender `enforceLockedAges()` (`1786`–`1810`) para registrar e restaurar automaticamente `state.otherCrews[*].age` / `captainAge`, `state.supernovaCrews[*].supernovas[*].age`, e `state.recruitCandidates[*].age`, mantendo `agesLocked: true` inviolável.
3. **`FIX-CP5-003` (Resolve `BUG-CP3-004` — Filtro Anti-Spoiler no `#global-search`):**
   - Adicionar parâmetro opcional `includeHiddenTruth = false` em `vectorSearch(query, opts)` e omitir `r.trueVersion` quando chamado pelo buscador público do jogador (`#global-search`), preservando busca completa apenas na Mesa Mestre (`#btn-vec-search`).
4. **`FIX-CP5-004` (Resolve `BUG-CP3-006` — Segurança Contra Perda no `"Zerar tudo"`):**
   - Em `#btn-reset-campaign` (`5006`): exigir confirmação segura dentro da UI (segundo clique armado em 5s — sem usar `window.alert`/`window.confirm` bloqueados por iframe!) e gravar snapshot de recuperação via `UVP_STORE_EXT.createPreResetSnapshot(state)` no `localStorage['uvp_pre_reset_backup']` + `hydrateCanonRulesAndSupernovas()` + `enforceLockedAges()` imediatamente após criar estado vazio.
5. **`FIX-CP5-005` (Resolve `BUG-CP3-003` — Resiliência Offline Mínima em `<head>`):**
   - Adicionar bloco `<style id="uvp-offline-fallback">` leve em `public/game.html` cobrindo classes essenciais de layout/visibilidade (`.hidden`, `.flex`, `.grid`, `.card`, `.tab-panel`, `.pill`, paleta escura base `#05080f`) e proteção segura quando `window.lucide` estiver indisponível offline, sem alterar o visual padrão quando Tailwind/Lucide carregam online.
6. **`FIX-CP5-006` (Resolve `BUG-CP3-005` — Consistência de Versão `3.1.1` ↔ `v4.1.0`):**
   - Alinhar `UVP_QUALITY_META` preservando referência histórica (`legacyBatchLabel: 'v4.1.0 · Bateria 52/52 · Stress 25/25'`) e expondo `engineVersion` alinhada ao registro oficial do `SYS-UPD-001` após aplicação (`3.1.1`).
7. **`DECISÃO DE PRESERVAÇÃO` (`BUG-CP3-007` & `BUG-CP3-008`):**
   - Não apagar `UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS` nem os bancos `IndexedDB` auxiliares (`uma-vida-de-pirata-db` / `uvp_db_v2`) para cumprir a Diretriz Suprema de Preservação; documentar o papel de cada um sem alterações arriscadas desnecessárias.
