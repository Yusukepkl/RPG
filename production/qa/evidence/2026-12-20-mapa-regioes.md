# Evidência: mapa de One Piece, faixas por região e ilhas das 12 tradições

- **Data:** 2026-12-20
- **Branch:** claude/project-thread-58zh4h (PR 7)
- **Tela 1:** `2026-12-20-mapa-regioes.png`, aba Mundo, Atlas de Ilhas. Mostra 2.202 ilhas: 4 Blues, Grand Line e Novo Mundo, mais a Ilha dos Homens-Peixe e o Inferno, cada um com sua contagem e chip de região. Cada ficha mostra o perigo em 5 estrelas e o rank da ilha. No East Blue só aparecem os ranks E, D e C.
- **Tela 2:** `2026-12-20-codex-ilhas-tradicoes.png`, Códex Unificado › Ilhas e Rotas. Mostra os 14 locais-âncora:
  - LOC-007 aparece como Portal do Inferno (Grand Line), Tier S–SS.
  - LOC-009 aparece como Ilhas do Céu.
  - LOC-013 é a Ilha dos Homens-Peixe e LOC-014 é o Inferno.
  - A linhagem de cada local vem da tradição declarada, por exemplo Detetives (DC) em LOC-002 e Caçadores (HxH) em LOC-010.
  - Embaixo ficam as 11 rotas. A descida para o Novo Mundo passa pela Ilha dos Homens-Peixe, e o Inferno só se alcança por GL-013.
- **Como reproduzir:** servidor em `npm run dev`, depois o script Playwright de screenshot. Ele começa uma campanha, salva, recarrega e clica nas abas Mundo e Códex. Erros de página: 0.
- **Testes:** `scripts/test-map-regions.mjs` (10/10) e `npm test` (27/27).
- **Observação:** no container, o Tailwind e o Lucide vêm de cópias locais do npm, porque o CDN é bloqueado pela rede.
