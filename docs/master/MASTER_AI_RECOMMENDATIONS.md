# MASTER_AI_RECOMMENDATIONS — Diagnóstico Completo das Recomendações da IA

- **ID:** `DOC-REC-001`
- **Checkpoint:** `CP4 — CONCLUÍDO (12 Critérios da Seção 3 Respondidos · Decisões de Preservação Definidas)`
- **Data da Atualização:** `2026-12-18T18:02:00Z`

## Avaliação Integral (12 Critérios da Seção 3)

| ID | Proposta & Problema Resolvido | Aprovada? | Impl. / Completa? | Integrada? | Deps & Testes | Resultado Atual & Decisão (`CP4`) |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `REC-001` | Injetar `VOL01`–`VOL10` (`116` entidades) em `window.UVP_EXPANSAO_COLOSSAL` no Códex (`VOL10 §5`) | **SIM** | **SIM (Integral)** | **SIM** | `auditExpansao`: `13/13` em VM (`CP6` UI completo pendente) | Funcionando sem colisão; **PRESERVAR INTEGRALMENTE**. |
| `REC-002` | Adicionar `UVP_MEGA_UPGRADE V1+V2`, `V3_ECOSYSTEM` e `UVP_LORE_ATLAS` mantendo `76/76` travas | **SIM** | **SIM** | **SIM** | `simulate100ScenesV3` + `auditAntiSpoiler` OK em VM | Funcionando em paralelo ao core; corrigir só versão `v4.1.0`/`3.1.0` documental em `CP5`. **PRESERVAR.** |
| `REC-003` | Unificar Códex em menu lateral (`10` categorias + busca global + filtros) e organizar Mesa Mestre | **SIM** (Turno 3) | **SIM** | **SIM** | `10/10` categorias e `5/5` sub-abas testadas em VM | Zero painéis duplicados no Códex (`EXCL-DUP-CODEX-PANELS`). **PRESERVAR.** |
| `REC-004` | Tempo vivo avança com cenas/pulso opcional, travando idades de todos (`agesLocked: true`) | **SIM** (Turno 6) | **PARCIAL (`BUG-CP3-002`)** | **PARCIAL** | Teste VM provou lacuna em `otherCrews` / `supernovaCrews` | **CORRIGIR EM `CP5`**: estender `enforceLockedAges()` para `supernovaCrews[*].supernovas`, `otherCrews` e `recruitCandidates`. |
| `REC-005` | Infraestrutura híbrida `SYS-UPD-001` (`update-engine.mjs` + `Mesa Mestre → Atualizações`) | **SIM** (Turno 9) | **SIM (Integral)** | **SIM** | `9/9` workspace + `4/4` VM + `2/2` estresse + `5/5` saúde | Validada `100%` no `CP0`. **PRESERVAR COMO FLUXO OFICIAL OBRIGATÓRIO NO `CP5`.** |
| `REC-006` | `UVP_SEC_EXT.sanitizeImportJson` e `UVP_STORE_EXT.createPreResetSnapshot` (camadas de proteção em `BLOCK02`/`05`) | **SIM** (base `v4.1.0`) | **SIM, MAS DESCONECTADA** | **NÃO (`BUG-CP3-001`, `BUG-CP3-006`)** | Testável após conexão em `CP5`/`CP6` | Funções já implementadas na base foram contornadas pelos listeners diretos da UI. **CONECTAR EM `CP5`.** |
| `REC-007` | APIs auxiliares `UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS` & dual-IDB (`BUG-CP3-007`) | **SIM** (base `v4.1.0`) | **SIM (Biblioteca)** | **DESCONECTADA** | Sem falhas de runtime | Não causam erro nem violam regras; manter preservadas em `window.*` (regra suprema: não apagar) e não inventar reescritas arriscadas. |
| `REC-008` | Sugestão antiga de reescrever o app fora do HTML single-file / restaurar datas `1522 CM` | **NÃO** | **N/A** | **BLOQUEADA (`EXCL-*`)** | — | **PROIBIDO IMPLEMENTAR OU RESTAURAR** (`EXCL-CM-DATES` + Regra Suprema de Preservação). |
