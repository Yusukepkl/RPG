# Aba "A ilha"

## Visão
A aba mostra o que há para fazer na ilha onde o bando está, e o que se faz ali acontece na história.

## Fantasia do jogador
Andar por um porto desconhecido, perguntar o caminho, ouvir o que a gente do lugar tem a dizer e, às vezes, sair com a bolsa mais leve.

## Regras
- **O que dá para fazer agora:** as escolhas da cena atual. O toque joga a escolha e abre a Aventura.
- **Lugares:** até sete por ilha. Um lugar não visto aparece pelo tipo. Procurar custa 2 h, e voltar custa 1 h.
- **Primeira ida:** o bando conhece uma pessoa, que fala da ilha. Ela fica guardada entre as pessoas da campanha.
- **Uma novidade por lugar e por dia:**

| Lugar | O que conta |
|---|---|
| Porto | o tempo de amanhã |
| Mercado | como estão os preços e o problema da ilha |
| Taverna | o boato da ilha |
| Quem manda | quem é a autoridade; com calor 3 ou mais, o capitão é notado |
| Oficina | o estado do casco |
| Lugar antigo | a história do lugar, e às vezes um achado |
| Becos | um boato, com risco de furto |

- **Gente:** só quem o bando conhece. Quem está no lugar, quem está no resto da ilha, quem está fora e quem é só boato. O toque abre o dossiê.
- **Serviços do porto e história da ilha** ficam dobrados no fim.

## Fórmulas
- Furto: 25% de chance por novidade do beco; leva 5% do caixa, com teto de 3.000 B$.
- Ser notado: perde 2 de reputação na ilha quando o calor da Marinha é 3 ou mais.

## Casos de borda
- Luta, cela ou momento de arco aberto: só o botão de voltar para a Aventura.
- No mar: sem lugares, com quem está à vista.
- Lugar inexistente, ou ida pedida no mar: recusada, e nada muda.
- Segunda ida no mesmo dia: sem novidade e sem pessoa nova.

## Dependências
Relógio do mundo (horas), atlas das ilhas, presença das pessoas, reputação da ilha, calor da Marinha.

## Ajustes
`PLACE_VISIT` em `public/js/02-rules-and-power-catalogs.js`.

## Critérios de aceite
`scripts/test-aba-a-ilha.mjs` (`AI_ONLY=ID`, `AI_SHOTS=pasta`).
