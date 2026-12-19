# MASTER_UPDATE_HISTORY — Histórico Imutável de Versões e Pontos de Restauração

- **ID:** `DOC-HIST-UPD-001`
- **Registro no Workspace:** `updates/registry.json`

| Versão | Registro / Marco | Data | Origem | Arquivos / Escopo | Ponto de Restauração |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `3.1.0` | Baseline Pré-CP0 + Ativação da Infraestrutura Oficial de Atualizações | `2026-12-18T17:48:00Z` | Operação Zero Pontas Soltas (CP0) | `public/game.html`, `src/App.tsx`, `scripts/update-engine.mjs`, `scripts/test-update-system.mjs` | `rp-1797616080145-BASELINE-CP0` |
| `3.1.1` | Pacote Oficial `PKG-FIX-CP5-311` (`FIX-CP5-001`..`006` + Migração `MIG-CP5-311-001`) | `2026-12-18T18:08:27Z` | Auditoria Histórica (CP5 via `SYS-UPD-001`) | `public/game.html` (`SHA-256: 8c7b6e9a1a9df28439d514edb8956d9b600efa6a60a30c40b8ae1a929629c644`), `updates/packages/pkg-fix-cp5-311.json` | `rp-1797617307121-PKG-FIX-CP5-311` |

> **Regra de Continuidade:** Toda atualização de código no workspace entra obrigatoriamente via `node scripts/update-engine.mjs stage <pacote.json>` -> `apply`, e pacotes de runtime/configuração/dados via **Mesa Mestre → Atualizações**.
