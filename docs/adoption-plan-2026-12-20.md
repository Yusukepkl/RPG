# Adoption Plan

> **Generated**: 2026-12-20
> **Project phase**: Concept (inferido: sem `project.stage` e sem `production/stage.txt`)
> **Engine**: Not configured (o jogo real é Web: `public/game.html` + `public/js/`, Vite, TypeScript no wrapper)
> **Template version**: v1.0+ (framework 1.3.0)
> **Workflow tier**: `minimal` (nenhum `modes:` no `project.yaml`, então `modes.rigor` cai no padrão `minimal`)

Work through these steps in order. Check off each item as you complete it.
Re-run `/adopt` anytime to check remaining gaps.

## Audit summary

| Item | Resultado |
|---|---|
| GDDs (`design/gdd/`) | 0 (pasta não existe; não esperado no nível `minimal`) |
| ADRs (`docs/architecture/adr-*.md`) | 0 (não esperado no nível `minimal`) |
| Stories (`production/epics/`) | 0 |
| `design/game-brief.md` | **ausente** |
| Migração v1.0 | não necessária (`migrate-v1-config.sh --dry-run`: "Nothing to do") |
| Engine reference | presente (`docs/engine-reference/web/VERSION.md`) |
| Registros do template | presentes e vazios (`tr-registry.yaml`, `design/registry/entities.yaml`, `docs/registry/architecture.yaml`) |

Gap counts: **BLOCKING 0 · HIGH 2 · MEDIUM 2 · LOW 2**

Nota: o passo de shell embutido do `/adopt` não rodou nesta sessão (pasta não confiável); a auditoria leu os arquivos diretamente.

---

## Step 1: Fix Blocking Gaps

Nenhuma lacuna bloqueante.

---

## Step 2: Fix High-Priority Gaps

### 2.1 Motor não configurado

**Problema**: `project.yaml` não tem bloco `engine:` e `.claude/docs/technical-preferences.md` está todo em `[TO BE CONFIGURED]`, então skills que leem `engine.*` não sabem que o jogo é Web.
**Fix**: `/setup-engine` escolhendo **Web** (Vite + TypeScript/JavaScript, Canvas/DOM, sem física). Ele grava `project.yaml` e `technical-preferences.md`.
**Time**: 5 min
- [ ] `engine.name: Web` e demais campos preenchidos

### 2.2 `design/game-brief.md` ausente

**Problema**: no nível `minimal` o brief é o único registro de design; sem ele `/create-stories` e `/next-step` não têm base.
**Fix**: `/reverse-document` (ou escrever a partir de `.claude/docs/templates/game-brief.md`) usando `UVP_V5_EXECUTION_MANIFEST.md` e `docs/master/MASTER_SYSTEMS_AND_MECHANICS.md` como fonte. Não reescrever os documentos de `docs/master/`, só resumir no brief.
**Time**: 30 min
- [ ] `design/game-brief.md` com os seis campos obrigatórios preenchidos

---

## Step 3: Bootstrap Infrastructure

Not on the minimal path — the brief's build order is the plan. Next: `/create-stories` (or `/dev-story` once stories exist).

---

## Step 4: Medium-Priority Gaps

### 4.1 Convenções de nome e orçamento de performance vazios

**Problema**: `naming.*` e `performance.*` não existem no `project.yaml` (nem no fallback).
**Fix**: `/project-settings naming.<chave>=<valor>` e `performance.<chave>=<valor>`, registrando o que o código já usa (por exemplo, namespaces `UVP_*` em MAIÚSCULAS, arquivos `NN-nome.js`).
**Time**: 15 min
- [ ] naming configurado
- [ ] performance configurado

### 4.2 Rigor nunca definido por `/start`

**Problema**: sem `modes.rigor`, o projeto fica em `minimal`. Para usar GDDs, ADRs, TR-IDs e sprints (`/architecture-review`, `/create-control-manifest`, `/sprint-plan`), o rigor precisa subir.
**Fix**: `/start` (ou `/project-settings modes.rigor=standard`). Depois, rodar `/adopt` de novo: os itens do Step 3 passam a valer.
**Time**: 5 min
- [ ] decisão sobre o rigor tomada

---

## Step 5: Optional Improvements

### 5.1 Forbidden Patterns e Allowed Libraries vazios

**Fix**: preencher em `.claude/docs/technical-preferences.md` (por exemplo, proibir novas mutações diretas de `state.` fora do `UVP_TRANSACTION_ENGINE`).
**Time**: 10 min
- [ ] listas preenchidas

### 5.2 Testes fora da pasta do template

**Problema**: os testes reais estão em `scripts/test-*.mjs` (rodados com `node`), não em `tests/unit/` (Vitest) nem `tests/integration/` (Playwright), e `package.json` não tem script `test`. Só afeta `/test-setup`, `/smoke-check` e `/regression-suite`.
**Fix**: `/test-setup` quando quiser adotar Vitest; até lá, documentar o comando atual.
**Time**: 1 session
- [ ] decisão sobre a pasta de testes

---

## What to Expect from Existing Stories

Não há histórias. Quando forem criadas, as checagens novas (TR-ID, manifest version) passam automaticamente se os campos faltarem.

---

## Re-run

Run `/adopt` again after completing Step 2 (e depois de qualquer mudança de rigor) to verify all high gaps are resolved. The new run will reflect the current state of the project.
