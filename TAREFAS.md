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

> **Estado em 2027-01-01:** a lista abaixo é da época da entrega dos textos. Já feito: a cultura `runeterra` nas tabelas e os 12 laços
> unificados (PR 416); contenção, rank até SSS e invasões do Portal do Vazio e das 36 zonas perigosas (PR 417, ADR 0042). As mecânicas de técnicas
> têm regra no motor, mas quase todas ainda esperam a cena e a luta chamarem (ADR 0042, "O que falta ligar"). A Petricita segura só mana (PR 411).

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

---

# TAREFAS — Enriquecimento Completo das 12 Culturas

Branch: `gemini/culturas-12` (baseado em `origin/main` `89068e6`; não mexe em `gemini/runeterra` / PR #60).
Lista de conferência: `docs/lore/codex/guias/_culturas-inventario.md` (`2.040` IDs planejados + enriquecimento de `codex.md`, ilhas `atlas-*`, `66` pares de `lacos.md` e `1.080` fichas visuais `exp-*.json`).

## Verificação de `jhonatan/project-thread-nxwcge`

- Commit `29c2878` já é ancestral de `origin/main` (`89068e6`).
- Os 66 marcos, 72 eventos, 24 festas e 96 pessoas comuns criados em `d2f03c6` já moram em `docs/lore/codex/culturas/<slug>/{marcos-no-jogo,eventos-no-jogo}.md` e `docs/lore/codex/personagens/<slug>.md`.
- Regras no código (`CULTURE_FACTIONS`, `CULTURE_BONDS`, `CULTURE_COSTS`, `CULTURE_TIES`) foram preservadas sem alteração de código nem de `**Tom:**` em `culturas/lacos.md`.

## Status dos Lotes

| Lote | Cultura (`slug` / prefixo) | IDs feitos / inv | Fichas `exp-*.json` | Status |
|---:|---|---:|---:|---|
| 0 | Setup, inventário (`_culturas-inventario.md`) e auditor | 0 / 0 | 0 | Concluído |
| 1 | Corsários (`corsarios` / `COR`) | 170 / 170 | 90 / 90 | Concluído |
| 2 | Clãs de Selos (`clas-de-selos` / `SEL`) | 170 / 170 | 90 / 90 | Concluído |
| 3 | Conventos de Barreiras (`conventos-de-barreiras` / `CON`) | 170 / 170 | 90 / 90 | Concluído |
| 4 | Reinos de Grimórios (`reinos-de-grimorios` / `GRI`) | 170 / 170 | 90 / 90 | Concluído |
| 5 | Dojôs da Lâmina Espiritual (`dojos-lamina-espiritual` / `DOJ`) | 170 / 170 | 90 / 90 | Concluído |
| 6 | Guildas de Caçadores (`guildas-de-cacadores` / `CAC`) | 170 / 170 | 90 / 90 | Concluído |
| 7 | Serras da Respiração (`serras-da-respiracao` / `SER`) | 170 / 170 | 90 / 90 | Concluído |
| 8 | Ilhas-Templo de Ki (`ilhas-templo-ki` / `TKI`) | 170 / 170 | 90 / 90 | Concluído |
| 9 | Fortalezas do Ferro Negro (`fortalezas-ferro-negro` / `FER`) | 170 / 170 | 90 / 90 | Concluído |
| 10 | Oficinas da Troca (`oficinas-da-troca` / `OFI`) | 170 / 170 | 90 / 90 | Concluído |
| 11 | Atóis dos Despertos (`atois-dos-despertos` / `ATO`) | 170 / 170 | 90 / 90 | Concluído |
| 12 | Portos de Detetives (`portos-de-detetives` / `DET`) | 170 / 170 | 90 / 90 | Concluído |
| 13 | Conferência final (12 culturas × inventário = 0 lacunas) e PR | 2.040 / 2.040 | 1.080 / 1.080 | Concluído |

## Pendências de motor e regras para o Claude (não mexer no código)

> **Estado em 2027-01-01:** a lista abaixo é da época da entrega dos textos. Já feito: a cultura `runeterra` nas tabelas e os 12 laços
> unificados (PR 416); contenção, rank até SSS e invasões do Portal do Vazio e das 36 zonas perigosas (PR 417, ADR 0042). As mecânicas de técnicas
> têm regra no motor, mas quase todas ainda esperam a cena e a luta chamarem (ADR 0042, "O que falta ligar"). A Petricita segura só mana (PR 411).

- **Comentários `<!-- dados: ... -->`:** todas as novas entradas `COR-*`..`DET-*` nascem sem comentário de dados para o Claude ligar às coleções do jogo.
- **Zonas perigosas (`*-ZNP-*`):** implementar suporte de mapa, dificuldade até `SSS`, criaturas nativas e eventos de crise espelhando `GL-013`/`IF-001` (Portal do Inferno) para as `36` zonas (`3` por cultura).
- **Coexistência de laços com Runeterra:** ao mesclar tanto o PR #60 (`RUN-LAC-01..12`) quanto este branch (`<PREF>-LAC-runeterra`), decidir a visão unificada dos 12 pares em `culturas/lacos.md`.
- **Mecânicas de técnicas especiais:**
  - *Corsários:* recarga atmosférica das **Conchas Dials** (vento/impacto/luz), limite de **Kairouseki** só para frutas (não Haki puro) e três zonas perigosas (`COR-ZNP-triangulo-florian`, `COR-ZNP-impel-down-fossa`, `COR-ZNP-ilha-dos-raios-eternos`).
  - *Clãs de Selos:* **Selo Shinobi** restrito a chakra e maldição (com preparo/contato), **Senjutsu** por equilíbrio natural e zonas perigosas (`SEL-ZNP-floresta-da-morte`, `SEL-ZNP-caverna-ryuchi`, `SEL-ZNP-cratera-das-bestas`).
  - *Conventos de Barreiras:* **Cortinas/Domínios**, **Energia Reversa** (custo dobrado), **Voto Vinculante** (quebra desliga a técnica), **Restrição Celeste** (invisível a barreiras mas depende de ferramenta especial contra maldições) e zonas perigosas (`CON-ZNP-cratera-de-shibuya`, `CON-ZNP-tumbas-da-estrela-caida`, `CON-ZNP-colonia-dos-jogos-sombrios`).
  - *Reinos de Grimórios:* **Anti-Magia** restrita a feitiços ativos de `mana` (não anula Haki, Chakra, Aura, Ki, Reiatsu nem maldições), vínculo com **Espíritos Elementais**, **Armadilhas Rúnicas** dependentes de mana natural do terreno e zonas perigosas (`GRI-ZNP-zona-de-mana-grande`, `GRI-ZNP-masmorra-flutuante-diamante`, `GRI-ZNP-abismo-do-submundo-espadas`).
  - *Dojôs da Lâmina Espiritual:* **Reiatsu** toca o imaterial (fere maldições e Logia), dano permanente em **Bankai** quebrado, **Kidō** com tempo de encantamento, **Fullbring** ligado ao objeto afetivo e zonas perigosas (`DOJ-ZNP-las-noches-dunas`, `DOJ-ZNP-garganta-entre-mares`, `DOJ-ZNP-portoes-do-inferno-almas`).
  - *Guildas de Caçadores:* **Voto quebrado** desliga o próprio Hatsu, **Zetsu** desliga apenas a própria aura (não a do inimigo), **Selo Shinobi** nunca afeta Nen, **En** como rede de percepção espacial e zonas perigosas (`CAC-ZNP-litoral-do-continente-proibido`, `CAC-ZNP-palacio-das-formigas`, `CAC-ZNP-ninho-da-calamidade-bruma`).
  - *Serras da Respiração:* `respiracao` puramente física/pulmonar (sem magia elemental real), espada **Nichirin** / areia solar, veneno de **glicínia**, **Marca Solar** com custo corporal severo e zonas perigosas (`SER-ZNP-castelo-infinito-dobras`, `SER-ZNP-pantano-das-luas-altas`, `SER-ZNP-caverna-da-glicinia-negra`).
  - *Ilhas-Templo de Ki:* **Selo Shinobi** nunca afeta `ki`, detecção de presença não lê máquinas nem civis sem treino, **Semente Verde** rara de recuperação e zonas perigosas (`TKI-ZNP-sala-do-tempo-branco`, `TKI-ZNP-vale-dos-imperadores-ki`, `TKI-ZNP-atol-da-celula-arena`).
  - *Fortalezas do Ferro Negro:* peso físico/recarga de **besta e mão de ferro**, círculos de **sal** e bruxaria de floresta com tempo de preparo, conexão cruzada com `atlas-nucleo-do-abismo-vermelho-o-campanario-submerso` e zonas perigosas (`FER-ZNP-eclipse-do-lago-rubro`, `FER-ZNP-abismo-da-conviccao`, `FER-ZNP-citadela-da-mao-escura`).
  - *Oficinas da Troca:* **Troca Equivalente** estrita (exige matéria disponível), manutenção/óleo de **Automail** contra frio e maresia, **Alcahestria** dependente de corrente contínua no solo, **alquimia de chama** bloqueada por chuva/umidade e zonas perigosas (`OFI-ZNP-laboratorio-cinco-subsolo`, `OFI-ZNP-portao-da-verdade-abismo`, `OFI-ZNP-tuneis-do-circulo-nacional`).
  - *Atóis dos Despertos:* `fator_mutante` puramente biológico (sem anulação por Kairouseki, Anti-Magia nem Selo Shinobi), controle genético em telepatia/magnetismo/clima/fases, escala Ômega com desgaste corporal severo e zonas perigosas (`ATO-ZNP-cratera-de-genosha`, `ATO-ZNP-zona-das-sentinelas-ferro`, `ATO-ZNP-terra-selvagem-caldeira`).
  - *Portos de Detetives:* dedução/preparo/planos de contingência, **ocultismo de beco** tratado como talismãs/contratos pagos caro dentro de `arsenal_vigilante` (sem sistema paralelo), química do medo/frio e zonas perigosas (`DET-ZNP-arkham-pavilhao-fundo`, `DET-ZNP-catedral-das-corujas`, `DET-ZNP-pocos-de-lazaro-caverna`).

## Conferência final (12 culturas × inventário)

- **IDs no inventário:** `2.040 / 2.040` presentes (`0` lacunas nas 12 culturas).
- **Fichas visuais `exp-*.json`:** `1.080 / 1.080` em `48` arquivos (`0` IDs repetidos, `0` fora de 40–70 palavras, `0` termos de estilo de desenho, `46` JSONs originais intocados).
- **Regras de mundo e texto:** `0` linhas de escolha repetidas, `0` palavras proibidas de mundo único, `0` anos numéricos adicionados, `corsarios/marcos.md` ausente.

## Testes rodados (Lote 12 e Conferência Final)

- `npm run codex`: `10.882` entradas, hash `7b4f288f49201d21`, `9.593.505` bytes.
- `node scripts/codex/gerar-codex-json.mjs --check`: `Códex em dia: 10882 entradas, hash 7b4f288f49201d21`.
- `node scripts/test-codex-unico.mjs`: `8/8 APROVADOS`.
- `node scripts/test-culturas.mjs`: `27/27 testes passaram`.
- `audit_culturas12.py --final`: `Total faltando (escopo): 0`, `Erros: 0`, `Git files vs origin/main: 201 (disallowed=0)`.
