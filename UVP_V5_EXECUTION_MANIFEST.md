# UVP_V5_EXECUTION_MANIFEST — Uma Vida de Pirata (Mundo Vivo Multiculturas)

- **Data:** 2026-12-19
- **Versão do registro:** `5.0.0` (com infraestrutura P0 transacional/causal e os 9 motores `P0–P3`)
- **Arquitetura real:** Aplicação servida em `/public/game.html` + 13 módulos externos ordenados em `/public/js/` + backend Express `/api/tts` em `/server.ts`.

## Módulos Integrados

| Módulo / Namespace | Papel | Estado |
| --- | --- | --- |
| `UVP_EXPANSAO_COLOSSAL` | Base congelada somente-leitura (`deepFreeze`, 116 entidades únicas) | **APROVADO** |
| `UVP_EVENT_BUS` | Barramento tipado, idempotente, com fila ordenada e guarda contra recursão | **APROVADO** |
| `UVP_TRANSACTION_ENGINE` | Transações atômicas, snapshot/rollback, compensação, idempotência e versão otimista | **APROVADO** |
| `UVP_CAUSALITY_ENGINE` | Grafo causal, guarda temporal (`t_efeito >= t_causa`), anti-ciclo e fluxos multi-motor | **APROVADO** |
| `UVP_WORLD_CODEX` | Interface unificada sobre 116 entidades + links reversos + proteção anti-spoiler | **APROVADO** |
| `UVP_WORLD_SIM` (P0) | Relógio mundial, disparo autônomo `EVT-001..010` e manchetes na aba Mundo | **APROVADO** |
| `UVP_COMBAT_RESOLVER` (P0) | 5 eixos (`PD, HT, EI, RV, IP`), custos fisiológicos e matriz `VOL05` (dano físico irreversível) | **APROVADO** |
| `UVP_MYSTERY_ENGINE` (P1) | Separação Verdade do Autor × Conhecimento do Jogador (`MYS-001..010`) | **APROVADO** |
| `UVP_NPC_BRAIN` (P1) | Agenda autônoma dos 16 agentes (`NPC-001..014`, `CHAR-001`, `CHAR-002`) com trava de morte | **APROVADO** |
| `UVP_SOCIAL_MEMORY` (P1) | Favores, dívidas, traições, promessas e reputação local × global | **APROVADO** |
| `UVP_ECON_ENGINE` (P2) | `SEA_ECONOMY_MULTIPLIERS`, estoques por ilha, `ORG-001` (2–6%), `ORG-003`, `ITEM-015` | **APROVADO** |
| `UVP_CRAFT_ENGINE` (P2) | Desgaste, reparo, receita `ITEM-007` + `ITEM-008` + resina `LOC-003` e trava `ITEM-001` 1/1 | **APROVADO** |
| `UVP_VOYAGE_ENGINE` (P2) | Rotas, tempo real, consumo de água/comida, fadiga e bloqueio de ilhas destruídas | **APROVADO** |
| `UVP_DIRECTOR_ENGINE` (P3) | Pacing, anti-repetição e respeito a ferimentos permanentes | **APROVADO** |
| `UVP_ALIASES` / `UVP_NOMENCLATURE` | Registro congelado dos 7 pilares, 11 aliases de abas legadas, 16 aliases PT-BR de motores e política oficial `temporalPolicy` (`TIMELESS_SINGLE_ERA`, `agesLocked: true`) | **APROVADO** |
| `UVP_UNIFIED_PANELS` | Painéis únicos segmentados por área em `Mecânicas` (`combate`, `forja`, `misterios`, `sistemico`) e `Mesa Mestre` (`agentes`, `verdade`, `causal`, `saude` com Nota Histórica de Cronologia exclusiva) | **APROVADO** |

## Testes Executados

| Suíte | Resultado | Evidência |
| --- | --- | --- |
| `scripts/test-tx-causality-v5.mjs` | **APROVADO** | 17/17 testes (commit, rollback, compensação, persistência estrita, dedup, temporal, idempotência, versão otimista, ciclo, recursão, morte de NPC, destruição de ilha, descoberta de segredo, ataque naval 7 motores, snapshots, códex 116/116, saúde global) |
| `scripts/test-engines-v6.mjs` | **APROVADO** | 10/10 verificações da base congelada e dos 9 motores |
| `scripts/test-cp6-full-suite.mjs` | **APROVADO** | 16/16 (`locks=76/76`, `audit=13/13 (100%)`, `EXCL-001..005` sem regressão) |
| `scripts/test-baseline-characterization.mjs verify` | **APROVADO** | 100% paridade com baseline |
| `scripts/test-unified-ui-v5.mjs` | **APROVADO** | 5/5 verificações (7 pilares, 11 rotas, 16 aliases PT-BR, Era Única sem datas, remoção de hosts duplicados, 0 spoilers nos 4 segmentos de Mecânicas e 4 segmentos de Mesa Mestre) |
| `scripts/test-block2-unification.mjs` | **APROVADO** | 6/6 (`saveState()` booleano + rollback estrito real, 9 motores + sistêmicos sob núcleo transacional/causal, `nestedJoins`, rollback de regras, bridge/dedup `UVP_CAUSAL_BUS`, cadeia combinada) |
| `scripts/test-block8-stress.mjs` | **APROVADO** | 11/11 (Blocos 3 e 8: slots `uvp_slot_*` e fallback legado, re-hidratação `.bload-btn`, F5 simulado, JSON corrompido, `QuotaExceededError`, idempotência, concorrência, versão otimista, rollback mid-tx, 56 operações mistas, invariantes 13/13 & 76/76 & 0 leaks, higiene estática 0 `catch {}` / 0 `eval()`) |
| `scripts/test-block4-real-browser.mjs` | **APROVADO** | 7/7 em Google Chrome for Testing `155.0.8059.12` headless via CDP (wrapper `/` → iframe `/game.html`, boot 13 módulos / 76/76 / 13/13, navegação DOM real em 9 abas + 4 segs Mecânicas + 4 segs Mesa Mestre sem leaks, ações reais + F5 real `Page.reload`, TTS `RIFF` `93720` bytes `cache=hit`, desktop `1265/1280` e mobile `390/390`, `consoleErrors=0` / `externalBlocked=0` / `exceptions=0`) |
| `scripts/update-engine.mjs health --deep` | **APROVADO** | 13 módulos externos JS válidos, hashes SHA-256 sincronizados (`5.0.0`), `locks=76/76`, `audit=13/13 (100%)` |
| Verificação live HTTP & TTS (`/server.ts`) | **APROVADO** | 14/14 rotas `/game.html` + `/js/01..13` com `HTTP 200`; `GET /api/tts/status` (`200`, `timeoutMs: 4000`, `15` variantes); `POST /api/tts` (`200 audio/wav`, `RIFF`, `73268` bytes, `miss`→`hit`); entrada vazia (`400`) |
| Build & Lint (`tsc --noEmit`) | **APROVADO** | Sem erros de compilação ou tipagem |

## Certificação do Protocolo em 9 Blocos (100% Verificado e Aprovado)

| Bloco | Peso | Estado | Observação |
| --- | --- | --- | --- |
| Bloco 1 — Auditoria somente-leitura | 8% | **CONCLUÍDO** | Mapeamento real dos 13 módulos, 9 motores, núcleo transacional/causal e servidor TTS |
| Bloco 2 — Unificação dos motores & causal | 30% | **CONCLUÍDO** | `saveState()` booleano, transações aninhadas, bridge legado deduplicada, 6/6 aprovados |
| Bloco 3 — Persistência, slots e recuperação | 10% | **CONCLUÍDO** | Fallback `uvp_slot_*` / `${STORAGE_KEY}_slot_*`, re-hidratação `v5/v6`, F5 simulado e recuperação de JSON corrompido (B3-01..05) |
| Bloco 4 — Testes em navegador real (E2E DOM) | 12% | **CONCLUÍDO** | 7/7 aprovados em Chrome for Testing `155.0.8059.12` (`/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell`) via CDP |
| Bloco 5 — Qualidade textual & cronologia | 6% | **CONCLUÍDO** | Correções em `09-hubs-and-architecture.js` (`0` ocorrências residuais) e `03-rules-authority.js` |
| Bloco 6 — Áudio & TTS com timeout | 6% | **CONCLUÍDO** | `TTS_TIMEOUT_MS = 4000` em `/server.ts` (`504` em timeout, `400` em entrada vazia) e teste live WAV/cache aprovado |
| Bloco 7 — Observabilidade (zero `catch {}`) | 8% | **CONCLUÍDO** | Todos os 16 blocos `catch {}` vazios em `04/06/08/09` substituídos por `window.UVP.diag.log(...)`; **0** restantes em `04/06/08/09/11/12/13` |
| Bloco 8 — Estresse e regressão combinada | 12% | **CONCLUÍDO** | 56 operações mistas, idempotência, concorrência, versão otimista, rollback mid-tx e invariantes globais (11/11) |
| Bloco 9 — Registro, build e certificação | 8% | **CONCLUÍDO** | SHA-256 sincronizado em `/updates/registry.json` (`5.0.0`), build/lint OK e manifesto atualizado |

## Divergências e Itens Parciais (Honestidade Técnica)

| Item | Estado | Motivo |
| --- | --- | --- |
| Formato single-file HTML puro | **PARCIAL** | O projeto foi previamente modularizado em `public/game.html` + 13 arquivos em `public/js/` conforme decisão anterior do usuário; mantida essa arquitetura para preservar estabilidade e manutenibilidade. |
| Datas `1522 CM` nas 6 Eras | **DECISÃO OFICIAL CONFIRMADA** | Oficializado pelo usuário em 2026-12-19: **Era Única sem datas** (`TIMELESS_SINGLE_ERA` / `EXCL-CM-DATES`) com **idades travadas** (`agesLocked: true`) é a regra única do jogo. Referências antigas a 6 eras até 1522 CM ficam arquivadas exclusivamente na Nota Histórica de Cronologia da Mesa Mestre (`Saúde & Códex`), preservando `auditExpansao()` (`13/13`). |
| Zero `!important` no CSS | **PARCIAL** | Existem regras legadas `!important` em `public/game.html` (principalmente `prefers-reduced-motion` e ocultação de painéis legados substituídos pelo `UVP_CODEX_HUB`). Nenhum novo `!important` foi adicionado. |
| Zero `catch {}` vazios | **CONCLUÍDO** | **0** blocos `catch {}` vazios em `04`, `06`, `08`, `09`, `11`, `12` e `13` (todos substituídos por `window.UVP.diag.log(area, e)`). |
| Execução automatizada em navegador real (DOM/CDP) | **CONCLUÍDO** | 7/7 verificações E2E aprovadas em Google Chrome for Testing `155.0.8059.12` headless (`scripts/test-block4-real-browser.mjs`), com `0` exceções e `0` erros de console. |
