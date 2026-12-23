# MASTER_UPDATE_ROLLBACK — Estratégia e Evidência de Rollback Separado

- **ID:** `DOC-RB-UPD-001`
- **Baseline Protegido Ativo:** `rp-1797616080145-BASELINE-CP0`

> **Nota (2026-12):** os pontos de restauração em `updates/backups/` (BASELINE-CP0 e os dos pacotes 3.1.1 a 5.0.0) foram retirados do repositório. Todos guardavam o `game.html` monolítico de antes da divisão em `public/js/`, então restaurar qualquer um deles quebraria o jogo atual. Eles seguem recuperáveis pelo git (`git show 9ef2343:updates/backups/<restoreId>/...`). O `update-engine` continua criando um ponto novo em `updates/backups/` antes de cada aplicação; `rollbackUpdate` de um `restoreId` antigo responde "Ponto de restauração não encontrado".

## 1. Separação Estrita Entre Código e Dados (Seção 0.9)

1. **Camada de Código / Módulos:**
   - Workspace: Cópia completa + SHA-256 individual de cada arquivo afetado dentro de `updates/backups/<restoreId>/code/` + registro de arquivos que não existiam antes (`existed: false`, removidos no rollback).
   - Runtime (`UVP_UPDATE_SYSTEM`): Cópia isolada dos patches aplicados (`codeLayer` + `codeSha256`) em `uvp_update_system_v1.backups`.
2. **Camada de Dados Persistentes:**
   - Workspace: Snapshot JSON separado (`data-backup.json` + `dataBackupSha256`) restaurado independentemente sem apagar o histórico de atualizações/rollbacks (`reg.history` preservado).
   - Runtime: Snapshot completo do estado do jogador (`dataLayer` + `dataSha256`), verificado por SHA-256 antes de sobrescrever o estado ativo em memória e no `localStorage`.

## 2. Comprovação Real em Ambiente Isolado

- **Falha provocada no meio da aplicação (Workspace):** Revertido para `v3.1.0`, arquivo recém-criado removido do disco, `config/app-settings.json` restaurado ao SHA-256 idêntico ao inicial e `userNotes` originais preservados.
- **Falha simulada no meio da aplicação (Runtime VM):** `exactMatch: true`, `dataSha256 === hashPreFail`, `installedVersion === '3.1.0'`.
- **Rollback manual pós-aplicação (`v3.1.1 -> v3.1.0`):** Comprovado em ambos os motores (Workspace e Runtime VM), removendo alterações de código e dados da atualização de teste e mantendo registro auditável do `ROLLBACK` no histórico.
