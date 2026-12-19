# MASTER_UPDATE_COMPATIBILITY — Regras de Compatibilidade, Segurança e Permissões

- **ID:** `DOC-COMP-UPD-001`
- **Versão Alvo Atual:** `3.1.0` (`schemaVersion: 3`, `76/76` travas canônicas, `116/116` IDs únicos, Era Única sem datas, `agesLocked: true`).

## 1. Critérios de Compatibilidade Verificados Automaticamente

| Verificação | Regra Aplicada | Ação em Caso de Violação |
| :--- | :--- | :--- |
| Faixa SemVer | `minCompatibleVersion <= atual <= targetVersion` | Bloqueio em staging (`VERSION_INCOMPATIBLE`) |
| Dependências | Todas as dependências declaradas aplicadas + grafo acíclico | Bloqueio (`MISSING_DEPENDENCY` / `CIRCULAR_DEPENDENCY`) |
| Conflitos de Arquivo | `add` em arquivo existente; `modify`/`patch` com hash base divergente | Isolado para aprovação manual (`FILE_EXISTS_CONFLICT` / `BASE_HASH_CONFLICT`) |
| Perda de Dados | Qualquer tentativa de `resetExistingData` ou sobrescrita por vazio (`EMPTY_WIPE_RISK`) | Bloqueio absoluto (`DATA_WIPE_RISK`) |
| Arquivos Protegidos | Backup histórico original e anexos originais de entrada | Bloqueio absoluto (`PROTECTED_BASELINE`) |
| Exclusões Intencionais | Reintrodução de `CM`, `1522`, `Calendário Marítimo`, `Semana/Mês`, `agesLocked: false`, spoilers no Códex | Bloqueio automático (`INTENTIONAL_EXCLUSION_VIOLATION`) |
| Travas Canônicas | Quebra de `grandLineLockedUntilReady`, `schemaVersion !== 3` ou `agesLocked: false` | Bloqueio automático (`CANONICAL_RULE_VIOLATION`) |

## 2. Permissões e Menor Privilégio (Seção 0.13)

- **Ambientes configurados:** `development`, `test`, `staging`, `production` (no workspace) e perfis `player`, `gm`, `admin` (no runtime).
- **Anti-escalonamento:** Pacotes com `grantPermissions` ou tentativa de desativar travas/segurança (`SEC-PRIV-ESC` / `SEC-SELF-GRANT`) são imediatamente bloqueados.
- **Operações destrutivas ou irreversíveis:** Remoções (`filesRemoved`) e migrações não reversíveis (`reversible: false`) exigem flag explícita de autorização.
- **Segredos redigidos:** Padrões de tokens, chaves (`AIza...`, `sk-...`, `secret=...`) são bloqueados em pacotes e mascarados como `[REDACTED]` nos logs.
