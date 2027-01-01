# Porta da Grande Linha: evidência

Data: 2027-01-01. Tela de 390 × 844, Chromium.

| Prova | Resultado |
|---|---|
| `scripts/test-porta-da-grande-linha.mjs` | 7 de 7 (PG-01 a PG-07) |
| Todas as suítes | 80 rodadas: 79 de primeira; `test-imagens` precisa do `server.ts` e passou 12 de 12 nele |
| `npx tsc --noEmit`, `npx vite build` | sem erro |
| `2027-01-01-porta-da-grande-linha/porta.png` | O que falta para a Grande Linha, na aba "A ilha" |

Campanhas simuladas que tentam chegar à Grande Linha o quanto antes:

| | Antes | Depois |
|---|---|---|
| Dia da chegada | 14 a 26 | 65 e 67 |
| Gente no bando | 0 a 3 | 4 ou mais |

Uma terceira campanha, que gastava o dinheiro ao acaso, não tinha juntado o preparo até o dia 147.
