# Conversa de verdade: evidência

Data: 2027-01-01. Tela de 390 × 844, Chromium. Com a main do relógio lento (PR 396) já dentro.

| Prova | Resultado |
|---|---|
| `scripts/test-conversa-de-verdade.mjs` | 12 de 12 (CV-01 a CV-12) |
| Todas as suítes | 79 mais as duas pesadas e a base congelada; duas falharam e passaram depois do conserto |
| `npx tsc --noEmit`, testes do servidor, `npx vite build` | sem erro |
| `2027-01-01-conversa-de-verdade/conversa.png` | Nina Sal responde ao que o capitão disse, e a próxima fala dele já é o botão |

As duas falhas:

- `test-diagnostico` (REP-01): a frase de falta de remédio se repetia. Agora tem três formas e descansa doze dias.
- `test-tempo-e-salto` (TS-04): contava como idade mudada quem só tinha ido embora do cais. A conta agora olha quem continua ali.

Leitura de campanhas inteiras, cena por cena, antes e depois:

| | Antes | Depois |
|---|---|---|
| Parágrafos de ambiente por cena | até 7 | no máximo 2, nenhum numa conversa |
| Fala de alguém que responde ao capitão | nenhuma | uma conversa a cada três cenas calmas ou mais |
| Escolhas que são falas | nenhuma | duas ou três por conversa |
