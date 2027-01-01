# ADR-0029: Testemunhas, rival que volta e regras especiais na luta (0.21.0, parte C)

- **Status:** Accepted (2027-01-01)
- **Contexto:** a luta valia o mesmo com a rua cheia ou no meio do mato; quem perdia sumia da história; e as regras especiais do códex só calavam a
  técnica do próprio capitão. GDD em `design/gdd/testemunhas-e-rival.md`.

## Decisões

1. **A lotação é da luta, e não de cada ato.** `fight.crowd` (0, 1 ou 2) sai do lugar, da parte do dia e da semente, e não muda até o fim.
2. **Ninguém viu não é segredo.** O ato continua registrado e a prova ainda pode aparecer (`DEED_DISCOVERY`). Só o que corre de boca em boca some, e o
   passo do cartaz vale 0,4. O primeiro cartaz espera alguém que tenha visto.
3. **Quem viu conta o bem e o mal**, pelos boatos, eixos de reputação e memória da ilha que já existiam.
4. **Testemunha importante é gente de verdade do mundo:** alguém da ilha com aquele ofício ou, se não houver, gente do gerador que já existe. Guarda em
   `npc.witnessed`, que o jogo já lia.
5. **Rival nasce do que o capitão fez.** `combat.rivais[ID]` guarda como acabou, a data, quantas vezes voltou e o golpe que mais levou. A semente decide
   se volta e quando, e a chance cai a cada volta. Volta três vezes no máximo.
6. **Um por vez, e sem caçar ninguém.** Chega numa ilha onde o capitão está, espera quatro dias e cansa. Não aparece no mar, na crise de um arco, com o
   capitão de cama nem junto de um chefe.
7. **A revanche do chefão usa a mesma lista** (`how: 'derrubou'`), e a pessoa continua lutando como chefe. Ela já venceu, então não volta mais forte.
8. **Figura do cânone, dono do cais, capitão do bando rival e gente comum nunca viram rival de rua.**
9. **A conta das regras especiais é toda de `evaluateSpecialRules`.** O resolvedor chama a função duas vezes por golpe, com e sem o poder, porque
   Petricita segura o poder e não o soco. Kairouseki do capitão entra pela mesma porta da Pedra do Mar que já existia.
10. **O preço nunca derruba sozinho.** A ferida de Gelo Verdadeiro ou Darkin para em 1 de vida, e o Vazio morde o casco uma vez por luta.
11. **O inimigo pode ter uma dessas peças** (`fight.kit`), no alcance do que o saque dele já permitia. É a mesma peça que fica no chão, se cair alguma.
12. **Peça com alguém do bando pesa nessa pessoa.** Ela bate com a regra da peça, paga em fôlego, e não cala o poder do capitão.
13. **Todo estado novo é opcional:** `combat.rivais`, `combat.vipDay`, `fight.crowd`, `kit`, `rules`, `rotted`, `deed.watch`. Uma luta aberta num save
    antigo termina pela conta de antes, sem testemunha.

## Peso da primeira tela

A parte B deixou 24 KB de folga, e a main de 01/01 gastou 8 KB. O teto de 5,6 MB não mudou. O espaço veio de três lugares: `tailwind.css` agora sai
compactado do gerador, `cultureDataIntegrity` (só um teste a usava) foi para `scripts/test-culturas.mjs`, e as linhas de enfeite dos comentários
encurtaram.

## Alternativas recusadas

- **Contar testemunhas por cabeça:** número que ninguém vê e não muda decisão.
- **Rival que persegue de ilha em ilha:** isso é da perseguição da Marinha e dos caçadores, que já existe.
- **Mudar a função em 15-lore-no-motor.js:** fora do pedido. O que falta nela está no PR.
