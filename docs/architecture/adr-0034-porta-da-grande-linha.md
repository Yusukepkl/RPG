# ADR-0034: A Grande Linha pede bando pronto

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon relatou que chega à Grande Linha muito rápido e fraco. Nas campanhas simuladas, a chegada caía entre os dias 14 e 26, com 0 a 3
  pessoas no bando, porque a única exigência era ter navio. Perguntado, ele escolheu "Preparo e nome feito". GDD em
  `design/gdd/porta-da-grande-linha.md`.

## Decisões

1. **Cinco condições, todas contadas do que já existe:** navegador de pé, quatro pessoas com o capitão, casco em 80%, Ponteiro de Rota e três ilhas dos
   quatro mares que lembram do bando (`NAV_RULES.gate`).
2. **A regra é uma função pura** (`grandLineGate`, 01), lida por `voyageBlockFor`. Quem monta a situação é `UVP_VOYAGE_ENGINE.gateReport` (11). Mapa,
   aba A ilha, cena e ação livre usam o mesmo resultado.
3. **Vale só na primeira saída.** Com uma ilha de fora dos quatro mares entre as visitadas, a porta não existe mais.
4. **Nome feito é fato, não pontos.** `living.marks` guarda a primeira vez em que cada ilha viu o bando fazer algo: ajuda, feito conhecido ou passo de
   facção decidido. Só passar pela ilha não conta.
5. **A história espera junto.** No arco 2, o convite de viagem aponta para uma ilha daqui que ainda não conhece o bando, até a porta abrir.
6. **O Ponteiro de Rota passou de 25.000 para 18.000 B$.** Com a porta, o dinheiro deixou de ser o único freio, e o preço antigo prendia quem já tinha o
   resto pronto.

## Save antigo

Sem `living.marks`, as ilhas saem dos feitos já conhecidos. Quem já está ou esteve fora dos quatro mares não encontra a porta.

## Alternativas recusadas

- **Rank mínimo do capitão:** o capitão novo já conta como rank C na escala dos eixos, e o número não diz nada a quem joga.
- **Prazo em dias:** esperar não é preparo.
- **Travessia mais perigosa, sem porta:** foi oferecida ao Jhon, que preferiu a porta.
