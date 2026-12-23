# TAREFAS — Integração de Runeterra no Códex Único

Branch: `gemini/runeterra` (baseado em `origin/main` `89068e6`).
Regra: nenhum arquivo de código do jogo é editado aqui; apenas `docs/lore/codex/`, `public/js/00-codex-dados.js` (gerado por `npm run codex`), `docs/antigravity-status.md` e este arquivo.

## Status dos Lotes

| Lote | Conteúdo | Status |
|---|---|---|
| Lote 0 | Setup do branch, coleta oficial (LoL `16.24.1`, Universe `pt_BR`, LoR `set1`–`set9`), inventário (`docs/lore/codex/guias/_runeterra-inventario.md`) | Concluído |
| Lote 1 | Cultura Runeterra, 14 subculturas, festas, poder em cena, tradições e 12 laços | Concluído |
| Lote 2 | Ilhas, arquipélagos, 81 monumentos de LoR e Portal do Vazio (`RUN-VZ-001` a `RUN-VZ-009`) | Concluído |
| Lote 3 | 34 escolas/vias (`poderes/vias.md`) e 12 conjuntos de estágios (`poderes/estagios-por-cultura.md`) | Concluído |
| Lote 4 | 178 campeões em `personagens/runeterra.md` | Concluído |
| Lote 5 | 685 personagens das cartas de LoR + 36 personagens originais em `personagens/runeterra.md` | Concluído |
| Lote 6 | Bestiário completo (191 criaturas) em `bestiario/runeterra.md` | Concluído |
| Lote 7 | 865 habilidades de campeões + 566 feitiços de LoR em `poderes/` | Concluído |
| Lote 8 | 284 itens/equipamentos + 14 relíquias icônicas em `itens/` | Concluído |
| Lote 9 | 24 facções (`faccoes/runeterra.md`) e 14 tripulações/frotas (`tripulacoes/runeterra.md`) | Concluído |
| Lote 10 | 15 marcos históricos e 24 eventos/encontros/invasões do Vazio em `culturas/runeterra/` | Concluído |
| Lote 11 | 12 quadrinhos/novela e 15 mistérios/arcos de contos em `mundo/` e `misterios/` | Concluído |
| Lote 12 | Conferência final (inventário × códex = 0 lacunas) e PR para `main` | Concluído |

## Progresso do Inventário (`3.159` IDs `RUN-`)

- Feitos: **3.159 / 3.159** (`RUN-TRAD-runeterra` adicional em `culturas/tradicoes.md`, totalizando **3.160** entradas `RUN-` únicas no códex)
- Faltando no inventário: **0**
- Itens fora da coleta: coleção `setEvent` do Data Dragon de LoR retornou `HTTP 403 Forbidden` (todos os 9 conjuntos principais `set1`–`set9` foram coletados integralmente); séries não canônicas (`Harmonias`/K/DA e `Star Guardian`) foram excluídas por decisão de cânone.

## Conferência Final (Inventário × Códex)

| Métrica | Resultado |
|---|---|
| IDs `RUN-` no inventário (`_runeterra-inventario.md`) | `3.159` |
| Entradas `RUN-` no códex (`docs/lore/codex/`) | `3.160` (`3.160` únicas, `0` duplicadas) |
| Extra no códex (além da lista do inventário) | `RUN-TRAD-runeterra` |
| Itens do inventário sem entrada no códex | **`0`** |
| Erros de regra / anti-cópia (9-grama) nos blocos `RUN-` | **`0`** |
| Arquivos fora da área permitida em `origin/main...HEAD` | **`0`** (`31` arquivos no PR contando este arquivo e `docs/antigravity-status.md`) |

### Contagem de entradas `RUN-` por arquivo

| Arquivo | Entradas `RUN-` |
|---|---:|
| `docs/lore/codex/personagens/runeterra.md` | 899 |
| `docs/lore/codex/poderes/runeterra-habilidades.md` | 865 |
| `docs/lore/codex/poderes/runeterra-feiticos.md` | 566 |
| `docs/lore/codex/itens/runeterra-catalogo.md` | 284 |
| `docs/lore/codex/bestiario/runeterra.md` | 191 |
| `docs/lore/codex/ilhas/grand-line.md` | 71 |
| `docs/lore/codex/poderes/vias.md` | 34 |
| `docs/lore/codex/ilhas/outros-mares.md` | 25 |
| `docs/lore/codex/culturas/runeterra/eventos-no-jogo.md` | 24 |
| `docs/lore/codex/faccoes/runeterra.md` | 24 |
| `docs/lore/codex/ilhas/west-blue.md` | 24 |
| `docs/lore/codex/culturas/runeterra/marcos-no-jogo.md` | 15 |
| `docs/lore/codex/ilhas/north-blue.md` | 15 |
| `docs/lore/codex/misterios/runeterra.md` | 15 |
| `docs/lore/codex/culturas/runeterra/subculturas.md` | 14 |
| `docs/lore/codex/ilhas/east-blue.md` | 14 |
| `docs/lore/codex/itens/culturas/runeterra.md` | 14 |
| `docs/lore/codex/tripulacoes/runeterra.md` | 14 |
| `docs/lore/codex/culturas/lacos.md` | 12 |
| `docs/lore/codex/mundo/lendas-runeterra.md` | 12 |
| `docs/lore/codex/poderes/estagios-por-cultura.md` | 12 |
| `docs/lore/codex/ilhas/south-blue.md` | 8 |
| `docs/lore/codex/ilhas/novo-mundo.md` | 7 |
| `docs/lore/codex/culturas/tradicoes.md` | 1 |

## Pendências de motor e regras para o Claude (não mexer no código)

- **Nova cultura em `scripts/codex/comum.mjs` e `src/data`:** adicionar `runeterra` em `CULTURAS`, `ISLAND_TRADITIONS` e pesos por mar quando os comentários `<!-- dados: ... -->` forem gerados.
- **Comentários `<!-- dados: ... -->`:** todas as entradas `RUN-*` nascem sem `<!-- dados: ... -->`, prontas para o Claude injetar nas coleções (`ALL_ISLANDS`, `NPC_BANK`, `BESTIARY_CATALOG_60`, `ITEMS_CATALOG`, `RELIC_CHRONICLES_40`, `POWER_PATHS`, `POWER_STAGE_LORE`, `DB.organizations`, `LIVING_CREWS_600`, `CULTURE_MILESTONES`, `CULTURE_EVENTS`, `LEGENDS_MYTHS_30`, `MYSTERIES_SEED_18`, etc.).
- **Portal do Vazio (`RUN-VZ-001`..`RUN-VZ-009`):** espelhar a regra do Portal do Inferno (`GL-013` / `IF-001`) com faixa `SSS`, ilhas de contenção e eventos periódicos de invasão.
- **Mecânicas especiais / anulações nomeadas:** registrar no motor de combate os efeitos de **Petricita** (absorve/reduz `mana`), **Gelo Verdadeiro** (resiste a fogo comum), **Corrupção do Vazio** (consome reserva espiritual/arcana em contato prolongado), **Armas Darkin** (risco de tomada de corpo por pacto) e **Ecos de Relógio/Hextec** (habilidades que pedem recarga ou estado próprio).
- **Guardas do `test-codex-unico.mjs`:** respeitar `marcos.md` (não criar em `runeterra`, mantido apenas `marcos-no-jogo.md`) e evitar os rótulos reservados `**Voz (lore nova):**`, `**História (lore nova):**` e `**Atlas (lore nova):**`.
- **Ajustes opcionais de texto na ligação ao motor:** revisar `RUN-FEI-julgamento` (texto genérico de fallback) e capitalização de nomes de passivas vindos de tags HTML em alguns itens de `itens/runeterra-catalogo.md` se desejar refinar durante a integração.

## Testes rodados (Conferência Final)

- `npm run codex`: `11.920` entradas, hash `9cb90dfabc3f4223` (geração limpa de `public/js/00-codex-dados.js`).
- `node scripts/codex/gerar-codex-json.mjs --check`: `Códex em dia: 11920 entradas, hash 9cb90dfabc3f4223`.
- `node scripts/test-codex-unico.mjs`: **8/8 APROVADOS**.
- `audit_final.py` (inventário × códex, regras de mundo e anti-cópia 9-grama): **0 lacunas, 0 duplicados, 0 erros**.
