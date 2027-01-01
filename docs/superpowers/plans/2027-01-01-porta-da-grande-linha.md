# Porta da Grande Linha: plano (PR 4)

**Objetivo:** chegar à Grande Linha com história, gente e navio prontos, por volta do dia 60 a 90 (hoje: dia 14 a 26, com 0 a 3 pessoas).

1. `NAV_RULES.gate` (01): navegador a bordo, 4 pessoas contando o capitão, casco em 80%, Ponteiro de Rota e 3 ilhas dos quatro mares onde o bando deixou marca.
2. `gateReport` em `UVP_VOYAGE_ENGINE` (11): o que já está pronto e o que falta. `voyageBlockFor` recebe isso em `gear.gate`.
3. Vale só na primeira entrada. Quem já esteve na Grande Linha entra e sai como antes, e save antigo também.
4. A cena, o mapa e a ficha do mar dizem o que falta, com as palavras do mundo.
5. Testes em `scripts/test-porta-da-grande-linha.mjs`, três campanhas de novo, ADR 0034, GDD e evidência.
