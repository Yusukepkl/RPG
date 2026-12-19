# MASTER_UPDATE_ARCHITECTURE — Arquitetura em Duas Camadas (Workspace + Runtime)

- **ID:** `DOC-ARCH-UPD-001`
- **Padrão Arquitetural:** Híbrido desacoplado (Camada Engenharia/CLI em Node.js + Camada Runtime no Navegador em `public/game.html`).

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    MESA MESTRE → SUB-ABA ATUALIZAÇÕES                   │
│       window.UVP_UPDATE_SYSTEM (public/game.html · pure-JS SHA-256)     │
└───────────────────────────────┬───────────────────────┬─────────────────┘
                                │                       │
                                ▼                       ▼
┌───────────────────────────────────────┐  ┌──────────────────────────────┐
│ CAMADA RUNTIME (NAVEGADOR)            │  │ CAMADA WORKSPACE (NODE CLI)  │
│ · Staging isolado em localStorage     │  │ · Staging em updates/staging │
│ · Validação SemVer, Hash e Segurança  │  │ · Backups atômicos separados │
│ · Testes isolados em cópia do save    │  │ · Patches atômicos via tmp   │
│ · Estresse runtime (300 ciclos+sim100)│  │ · Boot real em Node VM       │
│ · Backups & exportação JSON           │  │ · Logs JSONL + Registro      │
└───────────────────────────────────────┘  └──────────────────────────────┘
```

## Componentes Criados e Integrados

1. **`SYS-UPD-CLI` (`/scripts/update-engine.mjs`):** Motor Node puro (zero dependências externas) para recebimento, staging, segurança, permissões por ambiente (`development`, `test`, `staging`, `production`), backups separados código/dados, migrações idempotentes/reversíveis, aplicação atômica, rollback e saúde (`bootGameInIsolatedVm`).
2. **`SYS-UPD-UI` (`window.UVP_UPDATE_SYSTEM` em `/public/game.html`):** Núcleo runtime embutido com paridade bit-a-bit de SHA-256 com o Node `crypto`, armazenamento isolado (`uvp_update_system_v1`) e interface integrada à `Mesa Mestre → Atualizações`.
3. **`SYS-UPD-SUITE` (`/scripts/test-update-system.mjs`):** Suíte automatizada com 9 cenários de aceitação no workspace, 4 suítes de integração em VM e 2 baterias de estresse real.

## Limitações Arquiteturais Documentadas (Seções 0.16 e 0.19)

- **Sandbox de Navegador/Iframe:** O código executado dentro do iframe do jogo não grava arquivos diretamente no disco do servidor/workspace sem passar pelo motor CLI `/scripts/update-engine.mjs`. Isso é documentado na própria interface da Mesa Mestre e tratado dividindo responsabilidades reais entre os dois motores (zero simulação decorativa).
- **Ausência de Git / Servidor Backend de Produção:** O repositório atual não possui diretório `.git` nem banco de dados remoto configurado; o versionamento é mantido pelo registro imutável `updates/registry.json` + snapshots em `updates/backups/`.
