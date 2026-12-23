# TAREFAS — Integração de Runeterra no Códex Único

Branch: `gemini/runeterra` (baseado em `origin/main` `89068e6`).
Regra: nenhum arquivo de código do jogo é editado aqui; apenas `docs/lore/codex/`, `public/js/00-codex-dados.js` (gerado por `npm run codex`), `docs/antigravity-status.md` e este arquivo.

## Status dos Lotes

| Lote | Conteúdo | Status |
|---|---|---|
| Lote 0 | Setup do branch, coleta oficial (LoL `16.24.1`, Universe `pt_BR`, LoR `set1`–`set9`), inventário (`docs/lore/codex/guias/_runeterra-inventario.md`) | Concluído |
| Lote 1 | Cultura Runeterra, 14 subculturas, festas, poder em cena, tradições e 12 laços | Concluído |
| Lote 2 | Ilhas, arquipélagos, 81 monumentos de LoR e Portal do Vazio (`RUN-VZ-001` a `RUN-VZ-009`) | Em andamento |
| Lote 3 | 34 escolas/vias (`poderes/vias.md`) e 12 conjuntos de estágios (`poderes/estagios-por-cultura.md`) | Pendente |
| Lote 4A | Campeões 1 a 90 em `personagens/runeterra.md` | Pendente |
| Lote 4B | Campeões 91 a 178 em `personagens/runeterra.md` | Pendente |
| Lote 5A–5C | 685 personagens das cartas de LoR + 36 personagens originais em `personagens/runeterra.md` | Pendente |
| Lote 6 | Bestiário completo (191 criaturas) em `bestiario/runeterra.md` | Pendente |
| Lote 7A–7B | 865 habilidades de campeões + 566 feitiços de LoR em `poderes/` | Pendente |
| Lote 8 | 284 itens/equipamentos + 14 relíquias icônicas em `itens/` | Pendente |
| Lote 9 | 24 facções (`faccoes/runeterra.md`) e 14 tripulações/frotas (`tripulacoes/runeterra.md`) | Pendente |
| Lote 10 | 15 marcos históricos e 24 eventos/encontros/invasões do Vazio em `culturas/runeterra/` | Pendente |
| Lote 11 | 12 quadrinhos/novela e 15 mistérios/arcos de contos em `mundo/` e `misterios/` | Pendente |
| Lote 12 | Conferência final (inventário × códex = 0 lacunas) e PR para `main` | Pendente |

## Progresso do Inventário (`3.159` IDs `RUN-`)

- Feitos até aqui: **26 / 3.159** (`14` subculturas + `12` laços, além de `codex.md`, `festas.md`, `poder-em-cena.md` e `RUN-TRAD-runeterra`)
- Faltando no inventário: **3.133**

## Pendências de motor e regras para o Claude (não mexer no código)

- **Nova cultura em `scripts/codex/comum.mjs` e `src/data`:** adicionar `runeterra` em `CULTURAS`, `ISLAND_TRADITIONS` e pesos por mar quando os comentários `<!-- dados: ... -->` forem gerados.
- **Comentários `<!-- dados: ... -->`:** todas as entradas `RUN-*` nascem sem `<!-- dados: ... -->`, prontas para o Claude injetar nas coleções (`ALL_ISLANDS`, `NPC_BANK`, `BESTIARY_CATALOG_60`, `ITEMS_CATALOG`, `RELIC_CHRONICLES_40`, `POWER_PATHS`, `POWER_STAGE_LORE`, `DB.organizations`, `LIVING_CREWS_600`, `CULTURE_MILESTONES`, `CULTURE_EVENTS`, `LEGENDS_MYTHS_30`, `MYSTERIES_SEED_18`, etc.).
- **Portal do Vazio (`RUN-VZ-001`..`RUN-VZ-009`):** espelhar a regra do Portal do Inferno (`GL-013` / `IF-001`) com faixa `SSS`, ilhas de contenção e eventos periódicos de invasão.
- **Mecânicas especiais / anulações nomeadas:** registrar no motor de combate os efeitos de **Petricita** (absorve/reduz `mana`), **Gelo Verdadeiro** (resiste a fogo comum), **Corrupção do Vazio** (consome reserva espiritual/arcana em contato prolongado), **Armas Darkin** (risco de tomada de corpo por pacto) e **Ecos de Relógio/Hextec** (habilidades que pedem recarga ou estado próprio).
- **Guardas do `test-codex-unico.mjs`:** respeitar `marcos.md` (não criar em `runeterra`, mantido apenas `marcos-no-jogo.md`) e evitar os rótulos reservados `**Voz (lore nova):**`, `**História (lore nova):**` e `**Atlas (lore nova):**`.

## Testes rodados (Lote 0)

- `npm run codex` e `node scripts/test-codex-unico.mjs`: será registrado no commit deste lote.
