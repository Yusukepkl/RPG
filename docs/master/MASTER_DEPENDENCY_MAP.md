# MASTER_DEPENDENCY_MAP — Mapa Mestre de Dependências

- **ID:** `DOC-DEP-001`
- **Checkpoint:** `CP3 — CONCLUÍDO (Mapa Estrutural e Quebras de Integração Mapeadas; Rastreabilidade Profunda em CP4)`
- **Data da Atualização:** `2026-12-18T18:00:00Z`

---

## 1. Topologia de Dependências do Ecossistema

```text
[ /src/App.tsx (React 19 + Vite 8) ]
        │ iframe fullscreen (/game.html)
        ▼
[ /public/game.html (26.001 linhas) ]
  ├── <head>: CDN Tailwind 3.4.17 + Lucide 0.460.0        <── PONTO FRÁGIL OFFLINE (BUG-CP3-003)
  ├── Núcleo Estado & Regras:
  │     ├── state (98 chaves) + locks (76/76)
  │     ├── ensureTimeControl / enforceLockedAges       <── OMITE rivais/supernovas (BUG-CP3-002)
  │     ├── ALL_ISLANDS (2.200) + CANON_CORE (10) + catálogos (77)
  │     └── vectorSearch / runAudit / publishScene      <── vSearch indexa trueVersion (BUG-CP3-004)
  ├── Importação / Save / Reset:
  │     ├── saveState() -> localStorage[STORAGE_KEY]
  │     ├── #import-json-file & .bload-btn              <── NÃO chama UVP_SEC_EXT.sanitizeImportJson (BUG-CP3-001)
  │     ├── #btn-reset-campaign                         <── NÃO chama createPreResetSnapshot (BUG-CP3-006)
  │     └── IDB1 ('uma-vida-de-pirata-db') + IDB2 ('uvp_db_v2') <── DESCONECTADOS DO SAVE PRINCIPAL (BUG-CP3-007)
  ├── Camada Unificada & Expansão:
  │     ├── UVP_MEGA_UPGRADE V1+V2 ──► hooks em publishScene / renderMesa
  │     ├── UVP_V3_ECOSYSTEM (UVP_CAUSAL_BUS, UVP_NARRATOR_V3*, UVP_VISUAL_DIRECTOR_V3)
  │     ├── UVP_LORE_ATLAS ──► UVP_CODEX_HUB
  │     ├── UVP_EXPANSAO_COLOSSAL (116 IDs) ──► UVP_CODEX_HUB + enforceLockedAges
  │     └── UVP_CODEX_HUB ──► envolve renderCodex, renderMundo, renderLocalV2, renderDossie, renderMesa
  └── Camada Atualização Runtime (CP0):
        └── UVP_UPDATE_SYSTEM ──► localStorage['uvp_update_system_v1'] + renderUnifiedMesa ('atualizacoes')
                                 ▲ mesmo SHA-256 canônico ▼
[ /scripts/update-engine.mjs ] ──► /updates/{registry.json, staging/, backups/, update-logs.jsonl}
                                 ──► valida /docs/master/* e protege /public/assets/aistudio/*
```

*Nota:* `UVP_NARRATOR_V3` expõe funções locais (`buildNarratorBriefV3`, `validateSceneCoherenceV3`, `enrichSceneV3`) consumidas diretamente dentro do módulo `UVP_V3_ECOSYSTEM` (`stepCausalWorldV3` e `simulate100ScenesV3`), portanto sua mecânica **está conectada** em runtime.

---

## 2. Desconexões de Integração Confirmadas no `CP3`

| Consumidor Esperado | Provedor Existente (Desconectado) | Impacto |
| :--- | :--- | :--- |
| `#import-json-file` (`11801`) & `.bload-btn` (`4973`) | `UVP_SEC_EXT.sanitizeImportJson()` + `hydrateCanonRulesAndSupernovas()` + `enforceLockedAges()` | JSON importado ou slot carregado contorna travas e idades travadas (`BUG-CP3-001`) |
| `enforceLockedAges()` (`1786`) | `state.otherCrews`, `state.supernovaCrews`, `state.recruitCandidates` | Idades de rivais/candidatos ficam mutáveis (`BUG-CP3-002`) |
| `#btn-reset-campaign` (`5006`) | `UVP_STORE_EXT.createPreResetSnapshot()` / confirmação explícita | Apagamento acidental da campanha sem snapshot de proteção (`BUG-CP3-006`) |
| `#global-search` (`11840`) | `vectorSearch(q)` filtrando `r.trueVersion` quando `!gmRevealTruth` | Vazamento indireto de rumor verdadeiro na busca do jogador (`BUG-CP3-004`) |
| `UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS` | Renderizadores principais (`renderJogar`, `renderDossie`, etc.) | Bibliotecas utilitárias carregadas apenas em `window.*` (`BUG-CP3-007`) |
