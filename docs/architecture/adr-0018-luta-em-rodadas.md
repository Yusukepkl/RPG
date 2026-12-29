# ADR-0018: Luta em rodadas

- **Status:** Accepted (2026-12-29)
- **Contexto:** a luta era golpe e resposta entre duas pessoas. O bando virava uma porcentagem no golpe do capitão, e conversar,
  usar item ou inventar algo não mudava nada. Depende do ADR-0009 (tripulação viva), do ADR-0013 (luta com resposta e ação
  livre) e do ADR-0016 (derrota com custo). GDD em `design/gdd/luta-em-rodadas.md`.

## Decisões

1. **`UVP_COMBAT_RESOLVER.exchange` virou a rodada.** Não há motor novo. `resolveTurn` segue sendo a conta de um golpe, e a
   rodada chama `resolveTurn` para o golpe do capitão e para o do inimigo. Tudo roda numa transação só.
2. **Todos decidem com a luta como ela estava no começo da rodada.** O bando planeja (`planCrew`) antes de o capitão bater.
   Na hora de aplicar, a ordem é fala, capitão, bando e inimigo. Quem cai não age, e guarda aberta tira o golpe do inimigo.
   Não há ordem por velocidade.
3. **O bando age por si, e o apoio antigo sai da conta.** Na rodada, a porcentagem de apoio (`crewSupportPct`) não soma no golpe
   do capitão. Fora da rodada ela continua valendo.
4. **Números e contas puras ficam em `COMBAT_ROUND`** (02): `crewDread`, `crewRoundChoice`, `talkChance`, `tryChance`.
5. **A ação livre é lida por regras, não pela IA.** `readFightMove` (07) acha a intenção na frase, e o motor sorteia o resultado.
   A IA só reescreve a prosa.
6. **Os sorteios saem da semente da campanha** (`npcRng`), também o tamanho do golpe do inimigo, que antes dependia de quantos
   sorteios a página já tinha feito. Recarregar o save não muda a rodada.
7. **`combat.fight` é opcional.** Nasce na primeira rodada e some no fim da luta. Save antigo, mesmo no meio de uma luta, abre e
   segue.
8. **Vitória cobrada uma vez.** Derrota do inimigo pela mão do capitão, pela de um tripulante ou por rendição passa pelas mesmas
   funções (`markFallen`, `crewWins`).

## Consequências

- `takeBlow` deixou de existir: perder a vez é `exchange({ act: 'parado' })`.
- Tipos de ação novos: `combat_talk`, `combat_try` e `combat_item`. Eventos novos: `COMBAT_ROUND_RESOLVED` e `CAPTAIN_FLED`.
- Ferida de tripulante na luta tem causa própria, `COMBAT_CREW_HIT`.
- O motor continua com **um inimigo por luta**. Luta contra vários ao mesmo tempo pede outra etapa.
- Ficam para quando os elementos entrarem: fraqueza por elemento, ordem por velocidade e quebrar a guarda.
- Testes: `scripts/test-luta-em-rodadas.mjs` (LR_ONLY=ID).
