# Evidência: golpes, status e atributos (ADR 0037)

- `node scripts/test-golpes-e-status.mjs`: 13/13, inclusive GS-13, que desenha o cartão da luta (`fightCardHtml`) com a barra Especial, o status do
  inimigo, os galhos de golpes (mais de quatro botões) e joga a rodada pelo toque (`sendFightMove`).
- Suítes de VM da luta, do códex, do peso da primeira tela e a caracterização (`verify`) passaram nesta máquina. As suítes de navegador real e a checagem
  do CSS dependem do Chromium e das dependências do projeto, que não estavam instalados aqui: ficam com o CI (`.github/workflows/testes.yml`).
- Imagem do cartão no celular: pendente para a primeira rodada no navegador real.
