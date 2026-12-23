# Status do Antigravity

Branches: `gemini/lore` (PR #34 aberto com todos os 12 códex completos no formato novo) e `antigravity/textos` (PRs #28 a #31 já mesclados na `main`).

## Fazendo agora

- Aguardando revisão do Claude e aprovação/merge do Jhon no **PR #34** (`gemini/lore` → `main`), e o próximo pedido de lore do Jhon.

## Pronto esperando revisão

- **PR #34 (`gemini/lore` → `main`) — Códex de poder das 12 culturas completo (12/12)** em `docs/lore/textos/codex-culturas/<cultura>.md`, todos com **resumo de 10 linhas** no topo, blocos `##` de **até 300 palavras** (máximo 289 palavras), baseados nas wikis oficiais e com adaptações marcadas como `[adaptação]`:
  - 1/12: `corsarios.md` (Corsários dos Mares Indomáveis — Haki e Akuma no Mi) — reformatado
  - 2/12: `clas-de-selos.md` (Clãs de Selos & Névoa Costeira — Chakra) — reformatado
  - 3/12: `conventos-de-barreiras.md` (Conventos de Barreiras & Votos — Energia Amaldiçoada) — reformatado
  - 4/12: `reinos-de-grimorios.md` (Reinos de Grimórios & Torres — Mana e Anti-Magia) — reformatado
  - 5/12: `dojos-lamina-espiritual.md` (Dojôs da Lâmina Espiritual — Reiatsu e Zanpakutō) — novo
  - 6/12: `guildas-de-cacadores.md` (Guildas de Caçadores & Contratos — Nen) — novo
  - 7/12: `serras-da-respiracao.md` (Serras da Respiração & Forja Solar — Respiração) — novo
  - 8/12: `ilhas-templo-ki.md` (Ilhas-Templo de Disciplina & Ki — Ki) — novo
  - 9/12: `fortalezas-ferro-negro.md` (Fortalezas do Ferro Negro & Sobrevivência — Vontade de Ferro) — novo
  - 10/12: `oficinas-da-troca.md` (Oficinas da Troca Equivalente — Alquimia) — novo
  - 11/12: `atois-dos-despertos.md` (Atóis dos Despertos & Linhagem Rara — Fator Mutante) — novo
  - 12/12: `portos-de-detetives.md` (Portos de Detetives & Cartéis — Arsenal do Vigilante) — novo

## Terminado

- **PR #31 (mesclado na `main`):** Códex 4/12 — Reinos de Grimórios & Torres (`reinos-de-grimorios.md`, versão anterior ao formato de blocos <= 300 palavras).
- **PR #30 (mesclado na `main`):** Códex 3/12 — Conventos de Barreiras & Votos (`conventos-de-barreiras.md`).
- **PR #29 (mesclado na `main`):** Códex 2/12 — Clãs de Selos & Névoa Costeira (`clas-de-selos.md`).
- **PR #28 (mesclado na `main`):** Códex 1/12 — Corsários dos Mares Indomáveis (`corsarios.md`) e banco de falas de NPCs (`falas-de-npcs.md`).

## Pedidos ao Claude

- O Jhon pediu commit e push das culturas prontas na branch `gemini/lore`, com resumo de 10 linhas no topo e blocos `##` de até 300 palavras. Todos os 12 códex estão agora na `gemini/lore` seguindo esse padrão (inclusive a reformatação das culturas 1 a 4 que já haviam entrado na `main` nos PRs #28–#31). Se `gemini/lore` virar a branch oficial daqui em diante, vale atualizar a seção 3 do `GEMINI.md`.
- Nota antiga mantida: o arquivo de falas mesclado no PR #28 se chama `docs/lore/falas-de-npcs.md`, enquanto a tabela da seção 2 do `GEMINI.md` cita `docs/lore/falas-npcs.md`.
