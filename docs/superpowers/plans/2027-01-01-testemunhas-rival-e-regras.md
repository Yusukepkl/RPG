# Testemunhas, rival que volta e regras especiais (0.21.0, parte C)

**Objetivo:** itens 18, 19 e 20 da 0.21.0: quem vê a luta muda o que ela custa; quem perdeu pode voltar; o que cada lado carrega pesa em cada golpe.

**Arquitetura:** tudo mora no resolvedor da luta (11) e usa o que já existe: atos e cartaz (UVP_LIVING_WORLD), lembrança (UVP_NPC_ENGINE), cenas de porto (portOffers/portAct) e `UVP_POWER_ENGINE.evaluateSpecialRules`. Dados e frases em 02 (WITNESS_RULES, RIVAL_RULES, SPECIAL_LINES). Estado novo é opcional.

**Pedido:** mensagem do Jhon de 31/12 (itens 18 a 20). Teto da primeira tela: 5,6 MB, sem mudar; sobram 24 KB, a parte C usa no máximo 18.

## O que já existe (não refazer)
- Ato com `witnessed`, boato, memória de quem mora na ilha, cartaz por passos, prova que aparece depois, calor da Marinha e `living.alarm`.
- Destino de quem caiu (`combat.fates`), quem derrubou o capitão (`combat.quedas`), vontade na revanche do chefe.
- `evaluateSpecialRules` pronto e sem ninguém chamando na luta; `bearerSpecialEffects` já cala a técnica do capitão.

## Tarefas
1. **Testemunhas.** `crowdAt(foeId, ground)` devolve 0 (ninguém), 1 (pouca gente) ou 2 (lugar cheio) e fica em `fight.crowd`. Vai para o ato em `deed.watch`; `applyFeat` multiplica o passo do cartaz (0: 0,4; 1: 1; 2: 1,3; repórter: 1,5). Com 0, não há boato, memória da ilha nem jornal, e a queda ou a fuga do capitão não custa fama. `witnessTalk` no fim da luta: boato do bem e do mal, eixos de reputação, chamar a Marinha (calor e `living.alarm`) e testemunha importante (repórter, oficial, chefe de facção presente). Testes TR-01 a TR-07.
2. **Rival que volta.** `combat.rivais[ID] = {how, due, tries, count, habit, here}`. Nasce quando alguém foge, é solto, entregue ou largado no chão, ou quando um chefe derruba o capitão e vai embora. Chance e prazo em RIVAL_RULES.by. `stepRivals` (no passo do dia) traz um por vez; volta mais forte, lembra do golpe que mais levou. Cena no porto: encarar, conversar, evitar; quem foi poupado pode voltar para pagar o favor. Chefe que volta luta como chefe. Testes TR-08 a TR-14.
3. **Regras especiais.** `specialsOf` chama a função a cada golpe, dos dois lados e do bando; `fight.kit` guarda a peça rara do inimigo (semente, no alcance do saque). Dano físico e de poder separados: Petricita não segura golpe físico. Cansaço, ferida e dreno caem em quem bate. Uma frase por rodada e os números na nota. Testes TR-15 a TR-20.
4. **Fecho.** Save antigo, linha "Quem olha" no cartão da luta, telas em 390 x 844, ADR 0029, GDD, CHANGELOG, PROGRESSO, todas as suítes, PR.

## Onde pode dar errado
- Luta aberta num save da parte B (sem `crowd` nem `kit`): vale a conta antiga.
- Rival morto, recrutado ou canônico: nunca volta.
- Dois rivais no mesmo dia, ou rival junto de chefe: só um por vez.
- Poder calado com dano zero: o golpe físico continua.
- Nada disso com o capitão preso, no mar ou na crise de um arco.
