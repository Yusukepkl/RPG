# MASTER_UPDATE_TEST_REPORT — Relatório Real de Testes de Aceitação (CP0)

- **ID:** `DOC-TEST-UPD-001`
- **Comando Executado:** `node scripts/test-update-system.mjs`
- **Data da Última Execução:** `2026-12-18T17:47:49Z`
- **Resultado Geral:** `18/18 verificações reais aprovadas (9/9 Workspace + 4/4 Runtime VM + 5/5 Saúde Profunda)`

## 1. Suíte de Aceitação do Motor Workspace (Ambiente Temporário Isolado)

| # | Cenário Testado (Seção 0.18) | Tempo | Resultado | Evidência Real |
| :--- | :--- | :---: | :---: | :--- |
| 01 | Staging isolado não altera arquivos nem versão | `4.74ms` | **OK** | `STAGED_READY`, 0 alterações em `config/app-settings.json` |
| 02 | Falha controlada no meio da aplicação aciona rollback | `7.78ms` | **OK** | Arquivo adicionado removido, `app-settings.json` e `v3.1.0` restaurados |
| 03 | Aplicação controlada (`add` + `patch` + `config` + migração) | `57.15ms` | **OK** | `v3.1.1` aplicada, preferência antiga `keepUserChoice` e `userNotes` intactos |
| 04 | Migração idempotente reexecutada | `0.32ms` | **OK** | `2/2` migrações ignoradas sem duplicar registros |
| 05 | Conflito de arquivo existente | `1.62ms` | **OK** | `FILE_EXISTS_CONFLICT` detectado e aplicação bloqueada |
| 06 | Versão incompatível, dependência ausente e ciclo | `1.26ms` | **OK** | `VERSION_INCOMPATIBLE`, `MISSING_DEPENDENCY`, `CIRCULAR_DEPENDENCY` |
| 07 | Pacote adulterado com SHA-256 divergente | `0.90ms` | **OK** | Bloqueado por verificação SHA-256 |
| 08 | Segurança, redação de segredo, `EXCL-CM-DATES` e baseline protegido | `1.95ms` | **OK** | `3` riscos de segurança + `5` violações bloqueados; `AIza...` ausente dos logs |
| 09 | Rollback manual comprovado para `v3.1.0` | `1.31ms` | **OK** | Arquivos e `dataStore` revertidos preservando histórico de `APPLY` e `ROLLBACK` |

## 2. Suíte Integrada no Código Real (`public/game.html` via Node VM)

| # | Cenário Runtime VM | Tempo | Resultado | Evidência |
| :--- | :--- | :---: | :---: | :--- |
| VM 01 | Paridade Pure-JS SHA-256 vs Node `crypto` | `0.52ms` | **OK** | Digest idêntico (`7fe5a35534d84a00...`) |
| VM 02 | Staging, 6/6 testes isolados e bloqueio malicioso | `0.04ms` | **OK** | Pacotes adulterado e malicioso rejeitados |
| VM 03 | Falha simulada + auto-rollback e apply + rollback manual | `0.02ms` | **OK** | SHA-256 exato restaurado após rollback (`exactMatch: true`) |
| VM 04 | Sub-aba `Atualizações` na Mesa Mestre + saúde | `0.03ms` | **OK** | `76/76` travas · `13/13 (100%)` auditoria · UI renderizada |

## 3. Falhas Encontradas e Corrigidas Durante os Testes Reais

1. **Bug de sobrescrita de `localStorage` em `applyStagedPackage` (`public/game.html`):** `applyStagedPackage()` mantinha referência antiga de `st` após chamar `createSeparatedBackup()`, sobrescrevendo o backup recém-criado ao salvar. Corrigido recarregando `loadStore()` após backup/saúde.
2. **Normalização do alerta `DATA_WIPE_RISK` (`scripts/update-engine.mjs`):** Ajustado para inspecionar tanto `payload.resetExistingData` quanto `payload.dataChanges.resetExistingData`.
3. **Ordem de medição de checksum no rollback runtime:** Captura de `restoredExactSha256` movida para logo após restaurar `state` (antes de `renderAll()` inicializar coleções preguiçosas de UI).
