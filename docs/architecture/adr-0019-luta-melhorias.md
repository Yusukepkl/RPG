# ADR-0019: Luta em rodadas, as onze melhorias

- **Status:** Accepted (2026-12-29)
- **Contexto:** a luta em rodadas (ADR-0018) tinha uma conta só: bater, falar ou fugir, sempre na mesma ordem, em qualquer lugar.
  O Jhon pediu cenário, objetivo, inimigo que aprende, marcas, ordem por velocidade, quebra de guarda, fôlego, moral,
  observação, tempo e hora, e cena final. GDD em `design/gdd/luta-em-rodadas.md`.

## Decisões

1. **Nada que o capitão tenta é sorteado (LOCK-04).** A base sorteava a ação livre e a conversa. Agora cada uma tem uma força, feita dos
   fatos da luta (`tryForce`, `talkForce`), que chega em `COMBAT_ROUND.needs` ou não. A semente só decide pelos outros: bando, alvo do
   inimigo, lugar e objetivo do dia. O tamanho dos golpes do bando e do inimigo segue como no ADR-0018.
2. **A rodada virou uma fila de vezes.** Todos ainda decidem com a luta como ela estava, mas `exchange` resolve as vezes pela velocidade
   (`roundOrder`, `roundSpeed`). Fala e postura de defesa valem desde o começo. Quem cai antes não age. Isto troca a ordem fixa da
   decisão 2 do ADR-0018.
3. **Lugar, tempo e hora são dados.** `BATTLE_GROUNDS` e `BATTLE_SKIES` (02) somam num só conjunto de pesos (`battleMods`). O tempo sai do
   relógio e da frente do dia que já existiam, e nada novo é guardado sobre eles.
4. **O mundo decide lugar e objetivo antes da luta** (`battleSetting`), pela semente, pelo dia e por quem é o inimigo. A escolha de encarar
   já diz os dois. Chefe do cais não tem objetivo extra, porque já tem os próprios fins no arco 1.
5. **Só o motor conhece a intenção do inimigo.** `fight.intent` nasce no fim de cada rodada (`planFoe`): a moral vem primeiro, e depois o jeito
   de lutar da pessoa. Observar mostra essa mesma intenção, então o que o placar avisa é o que acontece.
6. **A marca é uma ferida comum com causa própria** (`COMBAT_MARK`). Há uma por vez, ela nunca troca nem encurta outra ferida, e não entra
   onde já há coisa pior. A lesão grave fica como estava (LOCK-51).
7. **A cena final é escrita pelo motor** (`closingScene`), a partir de fatos, e fica depois da fala do capitão. A IA só reescreve os dois
   primeiros parágrafos, então não muda como a luta acabou.
8. **A frase cabe no lugar.** `groundFits` tira da prosa e das escolhas o que não existe no lugar da luta.
9. **Conversa que não pode dar certo não vira escolha.** Sem sorteio, oferecer dinheiro à Marinha seria sempre perder a vez. A frase escrita ainda
   pode tentar.

## Consequências

- Tipos de ação novos: `combat_guard`, `combat_watch` e `combat_goal`. O golpe comum ganhou `heavy`.
- Fins novos: `fuga_inimigo` e `objetivo`.
- `combat.fight` ganhou campos. Save do meio de uma luta antiga abre: `openFight` preenche o que falta, e o placar antigo mostra só a vida.
- O motor continua com um inimigo por luta. A "gente do líder" e o reforço são pesos na conta, não mais inimigos.
- Testes: `scripts/test-luta-melhorias.mjs` (LM_ONLY=ID). O preparo das duas suítes de luta está em `scripts/lib/fight-driver.mjs`.
