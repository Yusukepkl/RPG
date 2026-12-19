# MASTER_HISTORICAL_INVENTORY — Reconstrução Histórica Completa

- **ID:** `DOC-HIST-001`
- **Checkpoint:** `CP1 — CONCLUÍDO (100% do CP1 · 10% da Auditoria Histórica · 35% Global)`
- **Data da Atualização:** `2026-12-18T17:54:00Z`
- **Fontes Investigadas Diretamente:**
  1. `public/assets/aistudio/Uma_Vida_de_Pirata___Mundo_Vivo_Multiculturas_c9fff800.html` (`20.559` linhas, `1.240.793` bytes, SHA-256 `c9fff800e076...`, `UVP_QUALITY_META.version = 'v4.1.0'`, `5` tags `<script>`, `40` namespaces `window.UVP*`).
  2. `public/assets/aistudio/Paste_December_18__2026_-_2_06PM_b657a89c` (`2.158` linhas, `182.754` bytes — documento mestre **Operação: Expansão Colossal do Universo**, `VOL01` a `VOL10`, descrevendo o build base `v4.1.0 / 991/1000` + `116` entidades originais).
  3. `public/assets/aistudio/Paste_December_18__2026_-_2_35PM_c0a1211e` (`1.725` linhas, `53.795` bytes — especificação **OPERAÇÃO ZERO PONTAS SOLTAS**).
  4. `public/game.html` (`26.001` linhas, `1.801.271` bytes, SHA-256 `88cdccd4d349...`, `6` tags `<script>`, `50` namespaces `window.UVP*`).
  5. Wrapper e build config (`/src/App.tsx`, `/src/main.tsx`, `/src/index.css`, `/index.html`, `/package.json`, `/metadata.json`, `/vite.config.ts`, `/tsconfig.json`).
  6. Infraestrutura `CP0` (`/scripts/update-engine.mjs`, `/scripts/test-update-system.mjs`, `/updates/registry.json`, `/updates/backups/rp-1797616080145-BASELINE-CP0/`).
  7. Artefato de plano aprovado (`/.aistudio/artifacts/brain/a132ecc1-7d00-4682-a558-fcdef9c9a868/implementation_plan.md`) e histórico compactado dos Turnos 1–10.

## Limitações Históricas Registradas (Seção 1 + 12.6)
- **Ausência de repositório `.git`:** `GIT_EXISTS = false`. Não existem commits, branches ou pull requests históricos no workspace.
- **Artefatos externos citados em `VOL01`/`VOL10`:** Os nomes `uma-vida-de-pirata-codigo-sem-base64.html` (`20.560` linhas) e `expansao_colossal_db.json` mencionados em `Paste_December_18__2026_-_2_06PM_b657a89c` não existem como arquivos separados no disco; seus conteúdos correspondem respectivamente ao backup `c9fff800.html` (`20.559` linhas) e ao objeto embutido `DB` dentro de `UVP_EXPANSAO_COLOSSAL` (`public/game.html`, linhas `23.668`–`24.500`).
- **Histórico de chat anterior à compactação:** Transcrições brutas anteriores aos Turnos 1–10 não estão disponíveis em arquivo; a reconstrução baseia-se nas evidências técnicas em disco + plano aprovado + resumo de sessão.

## Sequência Histórica em 10 Marcos (Seção 1)

| Etapa | Fase Histórica | Evidência Técnica Verificada | Estado Classificado |
| :--- | :--- | :--- | :--- |
| `HIST-01` | **O que existia originalmente (`c9fff800.html`)** | SPA single-file `v4.1.0` (`20.559` linhas, `40` namespaces `window.UVP*`, `10` abas, Blocos `1`–`10` + Background `1`–`10` + `UVP_BLOCK01`–`19` + `UVP_LOTE41`–`50`, `2.200` ilhas procedurais, `7` culturas, catálogos Naruto/Jujutsu/Haki/Respiração/Nen/Ki, travas base intactas). | **PRESERVADO COMO BASE** |
| `HIST-02` | **Expansão Colossal + Ecossistema V2/V3 + Crônicas** | Solicitado/executado sobre a base: `UVP_MEGA_UPGRADE V1+V2` (linhas `20.997`–`21.850`), `UVP_V3_ECOSYSTEM` (`21.852`–`22.635`), `UVP_LORE_ATLAS` (`22.637`–`23.666`), `UVP_EXPANSAO_COLOSSAL` (`23.668`–`24.500`, `VOL01`–`VOL10`). | **IMPLEMENTADO (Auditoria profunda em CP2/CP3)** |
| `HIST-03` | **Reorganização do Códex Unificado (`UVP_CODEX_HUB`)** | Solicitado pelo usuário: menu lateral por categoria (1 painel por vez), fusão de duplicatas entre Base/Crônicas/Expansão, manutenção das 10 abas principais + limpeza da Mesa Mestre, busca global + filtros rápidos. Implementado em `public/game.html` (linhas `24.502`–`25.306`). | **APROVADO E IMPLEMENTADO** |
| `HIST-04` | **Era Única sem Datas & Remoção de Calendário (`CM` / `1522`)** | Remoção intencional de datas fixas (`1522 CM`, `Calendário Marítimo`, `Semana X / Mês X`) e time skips forçados, substituídos por `Era Única do Oceano` com preservação de texto histórico na Mesa Mestre quando aplicável. | **REMOVIDO INTENCIONALMENTE (`EXCL-CM-DATES`, `EXCL-FORCED-TIMESKIP`)** |
| `HIST-05` | **Tempo Vivo Contínuo com Idades Travadas** | Solicitado pelo usuário: tempo volta a avançar ao avançar cenas e com pulso opcional, `agesLocked: true` para todos (capitão, tripulação, `CH-*`, `CHAR-*`, `NPC-*`), e `EVT-001`–`EVT-010` ocorrendo naturalmente sem calendário fixo. Implementado em `ensureTimeControl()` / `enforceLockedAges()` (`public/game.html` linhas `1776`–`1830`). | **APROVADO E IMPLEMENTADO** |
| `HIST-06` | **Otimizações Internas e Determinismo** | Diff cirúrgico `c9fff800.html` → `public/game.html` (`lines 1..20996`): apenas `3` blocos alterados na base — PRNG determinístico (`uvpRand`), controle de tempo/idades travadas + abertura limpa, e `_uvpDirtyTabs` / `_uvpRenderTabById` no `renderAll()`. `0` marcadores `TODO`/`FIXME` encontrados. | **IMPLEMENTADO (Verificar impacto em CP3)** |
| `HIST-07` | **Sistema Oficial de Atualização Futura (`CP0` / `SYS-UPD-001`)** | `scripts/update-engine.mjs` + `window.UVP_UPDATE_SYSTEM` (`public/game.html` linhas `25.308`–`25.997`) + sub-aba `Mesa Mestre → Atualizações` + `21` docs mestres + snapshot `BASELINE-CP0`. | **CONCLUÍDO E VALIDADO (100% do CP0)** |
| `HIST-08` | **Divergência Histórica de Versão Identificada (`ACHADO CP1`)** | `UVP_QUALITY_META.version` dentro de `public/game.html` registra `'v4.1.0'` (herdada de `c9fff800.html`), enquanto `updates/registry.json` e `UVP_UPDATE_SYSTEM` registram versão atual `'3.1.0'`. | **SINALIZADO PARA DIAGNÓSTICO EM CP3/CP4** |
| `HIST-09` | **Checagem Preliminar de Artefatos Ausentes** | `uma-vida-de-pirata-codigo-sem-base64.html` e `expansao_colossal_db.json` citados em `Paste_2_06PM` não estão como arquivos soltos em disco (conteúdos já presentes em `c9fff800.html` e `UVP_EXPANSAO_COLOSSAL`). | **NÃO LOCALIZADO COMO ARQUIVO SOLTO (ESPELHADO EM CODEBASE)** |
| `HIST-10` | **Auditoria Item a Item dos Blocos/Lotes/1.000 Requisitos** | O texto `Paste_2_35PM` menciona `20 blocos`, `1.000 requisitos`, pacotes de melhorias e recomendações históricas da IA. Mapeamento exaustivo de cada item pendente para `CP2`–`CP4`. | **PENDENTE PARA CP2–CP4 (Aguardando autorização pós-CP1)** |
