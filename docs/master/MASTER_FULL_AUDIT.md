# MASTER_FULL_AUDIT — Auditoria Técnica Integral do Ecossistema

- **ID:** `DOC-AUDIT-001`
- **Checkpoint:** `CP3 — CONCLUÍDO (100% do CP3 · 40% da Auditoria Histórica · 55% Global)`
- **Data da Atualização:** `2026-12-18T18:00:00Z`
- **Regra Obrigatória (Seções 3, 4, 5, 6, 7 e 12.6):** Nenhuma correção de código de gameplay foi executada antecipadamente no `CP3`; todas as falhas reais comprovadas abaixo foram isoladas por evidência direta de código/VM e encaminhadas para diagnóstico (`CP4`) e correção controlada (`CP5`).

---

## 1. Auditoria de Implementações Artificiais e UI (Seção 4)

- **Controles HTML estáticos (`180` elementos `<button>/<input>/<select>/<textarea>`):** **`0` IDs mortos** (`deadInteractiveIds = []`).
- **Botões dinâmicos em `script 5` (`108` IDs gerados + `.bm-buy-btn`, `.pr-btn`, `.bsave-btn`, `.bload-btn`, `[data-hub-*]`, `[data-mm-tab]`):**
  - Verificados no código e em VM: `.pr-btn` (`interrogar` e `libertar` na linha `5130`–`5131`) possuem listeners reais nas linhas `5223`–`5239`.
  - Funções vazias (`stubMatches`): **`0`** encontradas.
- **Renderização Real das 10 Abas (`UI-001`..`UI-010`) e Sub-abas na Node VM:**
  - `tab-jogar` (`200.028` chars), `tab-missoes` (`13.583`), `tab-mundo` (`60.776`), `tab-tripulacao` (`5.148`), `tab-banco` (`96.877`), `tab-local` (`19.132`), `tab-mecanicas` (`29.507`), `tab-dossie` (`440.486`), `uvp-codex-unified-root` (`38.873` com todas as 10 categorias ativas: `overview` a `lore`), `uvp-hub-mesa-unified` (`5` sub-abas operacionais: `tempo`, `verdade`, `auditoria`, `testes`, `atualizacoes`).
  - **Transparência sobre Catálogos Declarativos (`IMPROVEMENTS_50_CATALOG`, `RPG_100_CATALOG`, `ROADMAP_500_BLOCKS`, `CHRONICLE_500_BLOCKS`):** A própria aba `Banco Geral` (`renderBanco`, linhas `4566`–`4574`) os classifica corretamente como *"Referência / Regra"*, sem fingir botões jogáveis falsos.

---

## 2. Auditoria de Regras, Travas, Permissões e Exclusões (Seção 5)

| Alvo Auditado | Resultado da Verificação Real | Veredito |
| :--- | :--- | :--- |
| **`76/76` Travas em Estado Ativo** | `49/49` base em `createEmptyState().locks` + `27/27` hidratadas preservadas (`grandLineLockedUntilReady: false`). | **Íntegro em runtime normal** |
| **Importação JSON (`#import-json-file` · linha `11801`) & Slots (`.bload-btn` · linha `4973`)** | Fazem `JSON.parse()` direto sem usar `UVP_SEC_EXT.sanitizeImportJson()`, sem `hydrateCanonRulesAndSupernovas()` e sem `enforceLockedAges()`. Além disso, `sanitizeImportJson()` preserva só chaves `noManual*`. | **`FALHA CRÍTICA` (`BUG-CP3-001`)** |
| **Idades Travadas (`enforceLockedAges` · linhas `1786`–`1810`)** | Trava capitão (`19→19`), tripulação (`21→21`), `CANON_CORE_CHARACTERS`, `state.npcs` e `EXPANSAO.db`, porém **omite `state.otherCrews`, `state.supernovaCrews` e `state.recruitCandidates`** (`rival 24→55` passou sem restauração!). | **`FALHA ALTA` (`BUG-CP3-002`)** |
| **Tempo Vivo Contínuo (`authorizeTimeAdvance`)** | Avança `worldDay` (`1 → 2`) mantendo idade do capitão/tripulação travada (`19`). | **Funcional (corrigir rivais em `CP5`)** |
| **`EXCL-CM-DATES` (`1522 CM`, `Semana`, `Mês`)** | `0` vazamentos em todas as 10 abas renderizadas (`cmLeaks = []`); 2 ocorrências no JSON `EXPANSAO` são `"24 cm"` e `"30 cm"` (centímetros). | **Conforme (`EXCL-*` mantida)** |
| **`EXCL-SPOILER-LEAK` (`authorTruth` / `#global-search`)** | `authorTruth` permanece isolada na sub-aba `Mesa Mestre → Verdade do Autor` (`leaksSpoiler = false` nas demais abas). Porém `vectorSearch()` (usado por `#global-search`) indexa `r.trueVersion` de rumores (`linha 2229`). | **`FALHA MÉDIA` (`BUG-CP3-004`)** |
| **Botão `"Zerar tudo"` (`#btn-reset-campaign` · linha `5006`)** | Executa wipe imediato do `state` em 1 clique sem confirmação de segurança nem pós-hidratação explícita imediata. | **`FALHA MÉDIA` (`BUG-CP3-006`)** |

---

## 3. Auditoria de Pontas Soltas e Integrações (Seções 6 e 7)

1. **`INFRA-003` — Dependência Externa CDN (`BUG-CP3-003` / Alta para uso 100% offline):** `public/game.html` importa `https://cdn.tailwindcss.com/3.4.17` e `https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js`. Em navegação offline sem cache, estilos utilitários Tailwind e ícones Lucide degradam sem fallback local mínimo.
2. **Divergência de Versão (`BUG-CP3-005` / Média):** `UVP_QUALITY_META.version` = `'v4.1.0'` vs `updates/registry.json` & `UVP_UPDATE_SYSTEM` = `'3.1.0'`.
3. **Namespaces e Bancos Desconectados (`BUG-CP3-007` / Baixa):**
   - `4` namespaces de camada legada (`UVP_JOGAR`, `UVP_MOBILE`, `UVP_PROG`, `UVP_TTS`) têm `0` chamadas no núcleo `0..11857` (funções auxiliares órfãs de uso direto, embora coexistam sem erro). Já `UVP_NARRATOR_V3` tem funções internas ativas chamadas por `stepCausalWorldV3` e `simulate100ScenesV3`.
   - Dois bancos `IndexedDB` (`uma-vida-de-pirata-db` e `uvp_db_v2`) operam separados sem unificação automática com `localStorage[STORAGE_KEY]`.
4. **Pendência Documentada do `SYS-UPD-001` (`BUG-CP3-008` / Limitação):** Navegador não grava arquivos no disco do projeto sem passar pelo CLI `/scripts/update-engine.mjs` (limitação natural de sandbox documentada e esperada).
