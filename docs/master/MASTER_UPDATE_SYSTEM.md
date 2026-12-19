# MASTER_UPDATE_SYSTEM — Infraestrutura Oficial de Atualização Futura

- **ID do Sistema:** `SYS-UPD-001`
- **Versão Instalada:** `3.1.0`
- **Checkpoint:** `CP0 — PRIORIDADE ZERO (Concluído e Validado)`
- **Estado de Prontidão:** `PRONTO COM LIMITAÇÃO DOCUMENTADA DE SANDBOX DE NAVEGADOR` (Motor CLI Workspace em disco + Motor Runtime no navegador operacionais; alterações de arquivos no repositório passam pelo CLI Node enquanto atualizações de dados/config/módulos runtime podem ser testadas e aplicadas na Mesa Mestre).

## 1. Fluxo Oficial Obrigatório para Próximas Atualizações (Seção 0.17)

1. Receber pacote estruturado JSON (via `/scripts/update-engine.mjs` ou sub-aba **Mesa Mestre → Atualizações**).
2. Validar campos obrigatórios (`id`, `name`, `version`, `origin`, `targetVersion`, `integrityHash`, `signature`, `requiredPermissions`).
3. Verificar integridade criptográfica **SHA-256** (`canonicalPackageBody`) e assinatura lógica antes de qualquer leitura de payload.
4. Isolar em área de **Staging** (`updates/staging/*.staged.json` no workspace; `uvp_update_system_v1.staging` no navegador) **sem alterar arquivos nem o save ativo**.
5. Executar scanner de segurança (`execSync`/`eval`/`rmSync`/exposição de segredos/escalonamento de privilégios/comunicação externa não justificada/alterações não declaradas).
6. Verificar compatibilidade SemVer, dependências ausentes/circulares, proteção contra `DATA_WIPE_RISK`, trava das `76/76` regras canônicas e bloqueio de exclusões intencionais (`EXCL-*`).
7. Exigir aprovação manual quando houver conflitos não-bloqueantes (`FILE_EXISTS_CONFLICT`, `BASE_HASH_CONFLICT`, `LOCKS_CONFLICT`, `REMOVAL_APPROVAL`).
8. Executar bateria isolada de testes + teste de estresse sem tocar no estado ativo.
9. Criar ponto de restauração separado (**camada de código** + **camada de dados**) antes de aplicar.
10. Aplicar migrações idempotentes/reversíveis e patches de forma atômica (escrita via arquivo temporário + rename no workspace), executando verificação de saúde pós-aplicação e acionando **rollback automático** em qualquer falha.
11. Registrar versão, diff, hashes e logs sanitizados (segredos redigidos com `[REDACTED]`) em histórico imutável.

## 2. Comandos Oficiais e Acesso

- **Interface na Mesa Mestre:** `Mesa Mestre → Atualizações` (`window.UVP_UPDATE_SYSTEM`)
- **CLI do Workspace:**
  - Saúde: `node scripts/update-engine.mjs health --deep`
  - Staging: `node scripts/update-engine.mjs stage <pacote.json>`
  - Aplicação controlada: `node scripts/update-engine.mjs apply <pacote.json>`
  - Rollback: `node scripts/update-engine.mjs rollback <restoreId>`
  - Histórico: `node scripts/update-engine.mjs history`
  - Suíte completa + Estresse: `node scripts/test-update-system.mjs`
