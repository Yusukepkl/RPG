# Evidência: "Zarpar para..." no mapa único, depois de salvar e recarregar

- **Data:** 2026-12-20
- **Branch:** claude/project-thread-58zh4h (PR 7), Pacote D
- **Tela:** `2026-12-20-zarpar-para.png`, Jogar › Local Atual. O capitão está na ilha do atlas
  `EB-001` (Enseada da Bruma Serena, QG da Marinha do East Blue). O seletor "Zarpar para..."
  lista 22 destinos do próprio atlas, com a região e os dias de viagem (2d para as vizinhas,
  5d para a Baía dos Cascos Mortos, LOC-012). Só aparecem ilhas do East Blue porque o arco 1
  está ativo e trava o mar inicial.
- **Fluxo:** começar campanha (criação rápida) → `saveToCampaignSlot(1)` → recarregar (F5) →
  abrir Local Atual. Depois do F5 a ilha continua `EB-001`, o slot 1 aparece íntegro
  (`verified: true`) e o localStorage só tem a chave `uvp_slot_1` (nenhuma chave antiga).
  Erros de página: 0.
- **Observação:** para a foto, a lista do seletor foi aberta com `size = 9` (um `<select>`
  fechado não mostra as opções em screenshot). No container o CDN do Tailwind e do Lucide é
  bloqueado; o CSS foi gerado localmente com tailwindcss 3.4.17 e a configuração do
  `game.html`, e o Lucide veio do npm (0.460.0).
- **Testes:** `scripts/test-pacote-d.mjs` (15/15), `npm test` (33/33).
