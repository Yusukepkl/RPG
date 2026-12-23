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

- **Comentários `<!-- dados: ... -->`:** todas as novas entradas `COR-*`..`DET-*` nascem sem comentário de dados para o Claude ligar às coleções do jogo.
- **Zonas perigosas (`*-ZNP-*`):** implementar suporte de mapa, dificuldade até `SSS`, criaturas nativas e eventos de crise espelhando `GL-013`/`IF-001` (Portal do Inferno) para as `36` zonas (`3` por cultura).
- **Acervo de criaturas (`src/server/acervoIndex.ts`):** incluir `criatura: 'criatura'` no mapa `KINDS` para indexar os arquivos `public/assets/img/fichas/exp-criatura-*.json`.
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
