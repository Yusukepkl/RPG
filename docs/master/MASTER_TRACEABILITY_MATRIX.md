# MASTER_TRACEABILITY_MATRIX — Matriz de Rastreabilidade (Histórico → Código → Auditoria)

- **ID:** `DOC-TRC-001`
- **Checkpoint:** `CP4 — CONCLUÍDO (100% do CP4 · 55% da Auditoria Histórica · 65% Global)`
- **Data da Atualização:** `2026-12-18T18:02:00Z`
- **Critérios (Seção 8):** Classificação separada de **Origem**, **Estado Real** e ciclo (**Sugerida · Aprovada · Implementada · Integrada · Testada · Validada**).

---

## Matriz Integral de Rastreabilidade do Ecossistema

| ID | Elemento / Bloco / Funcionalidade | Origem | Localização | Sug. | Apr. | Imp. | Int. | Test. | Val. | Estado Classificado (`Seção 8`) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `TRC-001` | Núcleo RPG + 2.200 Ilhas + 7 Culturas + `49` Travas Base | `FUNCIONALIDADE HISTÓRICA` | `public/game.html:1-10825` | S | S | S | S | S | S* | **ATIVO E FUNCIONAL** *(validação integral em CP6)* |
| `TRC-002` | Blocos `1–10` (`500 Melhorias`), Background `1–10`, `UVP_BLOCK01–19`, `UVP_LOTE41–50` | `PACOTE DE MELHORIAS` | `public/game.html:10826-20995` | S | S | S | Parcial | Parcial | N* | **ATIVO E FUNCIONAL** *(`4` APIs auxiliares sem consumidor direto UI = `IMPLEMENTADO, MAS DESCONECTADO`)* |
| `TRC-003` | Catálogos `IMPROVEMENTS_50_CATALOG`, `RPG_100_CATALOG`, `ROADMAP_500_BLOCKS` | `PACOTE DE MELHORIAS` | `public/game.html:1525`, `1582`, `11170` | S | S | S | S | S | N* | **ATIVO E FUNCIONAL** *(rotulados corretamente como Referência/Regra em `Banco Geral`)* |
| `TRC-004` | `UVP_MEGA_UPGRADE V1+V2` + `V3_ECOSYSTEM` (`CAUSAL_BUS`, `NARRATOR_V3`, `VISUAL_DIRECTOR_V3`) | `EXPANSÃO DE SISTEMA` | `public/game.html:20997-22635` | S | S | S | S | Parcial | N* | **ATIVO E FUNCIONAL** *(fluxos completos a testar no `CP6`)* |
| `TRC-005` | `UVP_LORE_ATLAS` (6 eras sem datas + `authorTruth` isolado) | `RECOMENDAÇÃO DA IA` | `public/game.html:22637-23666` | S | S | S | S | Parcial | N* | **ATIVO E FUNCIONAL** *(anti-spoiler `0` vazamentos na Mesa)* |
| `TRC-006` | `UVP_EXPANSAO_COLOSSAL` (`VOL01–10`: `116` entidades únicas) | `EXPANSÃO DE SISTEMA` | `public/game.html:23668-24500` | S | S | S | S | S | N* | **ATIVO E FUNCIONAL** *(`13/13` checks OK na VM)* |
| `TRC-007` | Códex Unificado `UVP_CODEX_HUB` (10 categorias, fusão de duplicatas, busca global) | `SOLICITAÇÃO DO USUÁRIO` | `public/game.html:24502-25306` | S | S | S | S | Parcial | N* | **ATIVO E FUNCIONAL** *(`10/10` categorias renderizando em VM)* |
| `TRC-008` | Tempo Vivo Contínuo com Idades Travadas (`agesLocked: true`) + `EVT-001..010` | `SOLICITAÇÃO DO USUÁRIO` | `public/game.html:1776-1830` | S | S | S | Parcial | S | N | **ATIVO E INCOMPLETO (`BUG-CP3-002`)** — omite rivais (`supernovaCrews[*].supernovas`, `otherCrews`) e candidatos |
| `TRC-009` | Importação JSON (`#import-json-file`) & Load Slot (`.bload-btn`) | `FUNCIONALIDADE HISTÓRICA` | `public/game.html:11801`, `4973` | S | S | S | Quebrada | N | N | **ATIVO E DEFEITUOSO (`BUG-CP3-001`)** — ignora `UVP_SEC_EXT.sanitizeImportJson` e permite sobrescrever `locks` |
| `TRC-010` | `vectorSearch()` em `#global-search` | `FUNCIONALIDADE HISTÓRICA` | `public/game.html:2223`, `11840` | S | S | S | S | N | N | **ATIVO E DEFEITUOSO (`BUG-CP3-004`)** — indexa `r.trueVersion` de rumores na busca do jogador |
| `TRC-011` | Reset de Campanha (`#btn-reset-campaign`) & `createPreResetSnapshot` | `IMPLEMENTAÇÃO TÉCNICA AUXILIAR` | `public/game.html:5006` | S | S | S | Quebrada | N | N | **ATIVO E DEFEITUOSO (`BUG-CP3-006`)** — `createPreResetSnapshot` desconectado e reset sem confirmação |
| `TRC-012` | Dependência CDN Tailwind/Lucide (`INFRA-003`) em build Offline-First | `IMPLEMENTAÇÃO TÉCNICA AUXILIAR` | `public/game.html:8`, `24` | S | S | S | S | N | N | **ATIVO E INCOMPLETO (`BUG-CP3-003`)** — sem CSS de contingência offline |
| `TRC-013` | `UVP_QUALITY_META` (`v4.1.0`) vs `registry.json` (`3.1.0`) | `FUNCIONALIDADE HISTÓRICA` | `public/game.html:20987` | — | — | S | Dessinc. | N | N | **ATIVO E DEFEITUOSO (`BUG-CP3-005`)** — divergência documental/metadado |
| `TRC-014` | Dualidade `IndexedDB` (`uma-vida-de-pirata-db` vs `uvp_db_v2`) | `IMPLEMENTAÇÃO TÉCNICA AUXILIAR` | `public/game.html:8000`, `10237` | S | S | S | N | N | N | **IMPLEMENTADO, MAS DESCONECTADO (`BUG-CP3-007`)** |
| `TRC-015` | `UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS` (APIs auxiliares em `window.*`) | `PACOTE DE MELHORIAS` | `public/game.html:11858-20995` | S | S | S | N | N | N | **IMPLEMENTADO, MAS DESCONECTADO (`BUG-CP3-007`)** — preservadas sem excluir |
| `TRC-016` | `SYS-UPD-001` (`scripts/update-engine.mjs` + `UVP_UPDATE_SYSTEM` + `Mesa → Atualizações`) | `SOLICITAÇÃO DO USUÁRIO` (`CP0`) | `/scripts/` + `public/game.html:25308-25997` | S | S | S | S | S | S | **ATIVO E FUNCIONAL (Validado `100%` no `CP0`, com limitação sandbox)** |
| `TRC-017` | `EXCL-CM-DATES`, `EXCL-FORCED-TIMESKIP`, `EXCL-AGE-PROGRESSION`, `EXCL-SPOILER-LEAK`, `EXCL-DUP-CODEX-PANELS` | `SOLICITAÇÃO DO USUÁRIO` | Bloqueios em `EXPANSAO`, `CODEX_HUB`, `update-engine` | S | S | S | S | S | S | **REMOVIDO INTENCIONALMENTE (Protegido contra restauração)** |
| `TRC-018` | `uma-vida-de-pirata-codigo-sem-base64.html` & `expansao_colossal_db.json` soltos | `IMPLEMENTAÇÃO TÉCNICA AUXILIAR` | Citados em `Paste_2_06PM` | N | N | N | N | — | — | **SUBSTITUÍDO / ESPELHADO EM CODEBASE** (`c9fff800.html` e `UVP_EXPANSAO_COLOSSAL`) |

*\*Nota Seção 12.6:* Coluna **Test. / Val.** marcada como `N` ou `Parcial` nos módulos de gameplay porque a bateria final integrada **CP6** ainda não foi executada!
