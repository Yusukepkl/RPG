# Evidência: textos fixos do narrador no tom do guia

- Print: `2026-12-20-narrador-cena.png` (Chromium, 1280×900, escala 2, depois de salvar e recarregar, aba Jogar).
- Guia seguido: `docs/lore/codex/guias/narrador-tom-e-falas.md`, seções 2, 3, 4, 6.1 e 8.
- O que conferir no print:
  - A abertura segue imagem, movimento e pressão. Não há nós, hPa, porcentagem nem "Dia N".
  - A fala do capitão é curta, no tom do momento, e não decide nada pelo jogador.
  - Quem aparece no cais aparece pelo ofício. A criança corre entre os barris.
  - A gazeta e o boato chegam sem códigos internos (NPC-004, EVT-001, GL-013). O mistério vira a pergunta de alguém no balcão.
  - O resultado mecânico (encontro, dano, pista, reputação) fica no "Registro do diário de bordo", fora da prosa.
  - A opção de confronto não mira civil nem criança.
- O parágrafo do Narrador usa a classe `uvp-narration`, para a fonte de narração da identidade visual.
- Testes: `scripts/test-narrator-tone.mjs` (3/3) e `npm test` (30/30 suítes).
