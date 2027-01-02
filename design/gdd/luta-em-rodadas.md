# Luta em rodadas

O jogador escolhe o que o capitão faz e envia. Na mesma rodada o bando e o inimigo também agem, e a cena conta tudo de uma vez.
Não há cronômetro. Decisões técnicas no ADR-0018 e no ADR-0019; números em `COMBAT_ROUND` (`public/js/02-rules-and-power-catalogs.js`).

## O capitão

| Ação | O que o motor decide |
|---|---|
| Golpe ou técnica | A conta de sempre, com o que o lugar, o fôlego e a repetição pesam |
| Golpe forte | Bate mais, gasta fôlego, sai mais devagar e quebra guarda |
| Erguer a guarda | Segura a maior parte do golpe, devolve fôlego e gasta a guarda |
| Observar | Mostra o próximo golpe e depois o ponto fraco |
| Cumprir o objetivo | Só nas lutas que têm um |
| Ação livre com o lugar | Habilidade e Estratégia contra as do inimigo. Se der certo, o inimigo perde o golpe, e a guarda abre |
| Ação livre com engano | Estratégia e Presença contra as do inimigo. Mesmo efeito |
| Esquiva | Habilidade e Resistência. Certa, o golpe entra com 35% da força; errada, com 85% |
| Provocar | O golpe vem no capitão, 15% mais forte, e a guarda do inimigo abre para a próxima rodada |
| Pedir rendição | Quase nunca funciona com quem está inteiro. Pesa a vida dele, a diferença de rank e quanta gente há em volta |
| Negociar | Custa dinheiro, pelo rank do inimigo. Caçador quer também 2% do cartaz. A Marinha não aceita |
| Ordem ao bando | Avançar, proteger ou recuar. Vale até outra ordem |
| Item | O efeito vem, a peça some, e a vez passa |
| Fugir | Sempre dá, e sempre custa |

- Toda força fica entre um piso e um teto, e repetir o mesmo truque na mesma luta vale cada vez menos.
- Tentativa livre que falha deixa o golpe do inimigo 10% mais forte.
- Chefe do cais não se compra: ele tem os próprios fins no arco 1.

## O bando

Ninguém controla o bando. Cada pessoa pesa o medo e depois age pelo papel.

- **Papel:** quem luta bate ou protege; médico trata o capitão ferido (duas vezes por luta); músico anima; os outros distraem,
  protegem ou batem com metade da força.
- **Medo:** cresce com a diferença de rank, com ferida, com o capitão mal e com gente no chão. Moral alta, jeito da pessoa e
  cantiga do músico seguram. Com medo a pessoa trava, e com muito medo pode correr.
- **Ordem:** cada um pode não ouvir, pela tensão com o capitão e pelo jeito dele. Desobedecer aumenta a tensão.
- **Teto:** o bando junto tira no máximo 14% da vida do inimigo por rodada. Quem ganha a luta ainda é o capitão.
- **Ferida:** se alguém se expõe e ninguém protege o capitão, o inimigo vira o golpe para essa pessoa em 30% das vezes. Quem protege
  também pode levar o golpe. A ferida dura dias. Golpe de alguém mais forte, ou o segundo golpe,
  tira a pessoa da luta.

## O preço da fuga

O inimigo ainda dá um golpe na saída, mais fraco. Depois vale o primeiro caso que servir:

1. Alguém do bando está no chão, e o inimigo é da Marinha ou caçador: essa pessoa fica presa, com resgate. Mandar recuar antes evita.
2. A bolsa tem 100 B$ ou mais: 15% ficam pelo caminho.
3. Sem dinheiro: uma peça equipada fica com o inimigo, e vencê-lo traz a peça de volta.
4. Sem nada: fica só o nome.

Em terra, com alguém olhando, o cartaz cai 5%. No mar ninguém vê.

## As onze melhorias

1. **Cenário.** A luta acontece no porto, no convés, na mata ou numa ruína (só onde a ilha tem ruína ou gruta). Cada lugar facilita e
   atrapalha coisas diferentes e tem três coisas para usar, uma vez cada: uma fere, uma abre a guarda e uma cobre o capitão.
2. **Objetivo.** Cerca de uma luta em três tem outro jeito de ser vencida: tirar alguém da briga (duas ações, em cinco rodadas), sair com a carga
   (duas ações, em seis rodadas), segurar a passagem até o bando sair (três rodadas de guarda, só contra quem veio atrás do cartaz)
   ou abrir caminho até o líder, que perde a própria gente com 40% da vida. Vencer do jeito comum também cumpre o objetivo.
3. **Inimigo que aprende.** Da terceira vez em diante, o mesmo golpe rende 95%, 90% e 85%. Outra ação faz ele esquecer um pouco.
   A mesma tentativa livre perde 12 de força a cada vez.
4. **Marcas.** Quem perde 25% da vida na luta sai com uma dor leve; com 60%, moderada. Ela dura dias e aparece no alto da cena. Fadiga e fôlego
   também passam para a cena seguinte.
5. **Velocidade.** Habilidade do capitão e do inimigo, rank do bando. Golpe forte é mais lento, perna ferida atrasa, e o placar mostra a ordem.
6. **Guarda.** Defender segura 60% do golpe e gasta a guarda. No zero ela quebra, e o próximo golpe entra 35% mais forte. Golpe forte
   quebra a guarda do inimigo de uma vez.
7. **Fôlego.** O golpe comum custa o de sempre; o forte bate 50% mais e custa bem mais. Abaixo de 20% o golpe perde força. Defender, observar e
   falar devolvem fôlego.
8. **Moral.** Pesa o lado, a diferença de rank, a vida perdida e a guarda quebrada. O inimigo abalado chama reforço, que chega duas rodadas depois
   e deixa o golpe dele 25% mais forte. Por um fio, ele foge, ou se rende se não for da Marinha.
9. **Observar.** A primeira leitura mostra o jeito de lutar e o próximo golpe. A leitura completa mostra um ponto fraco: todo golpe rende 15% mais, e
   ele ainda fica mais lento, bate mais fraco ou cai fácil em engano.
10. **Tempo e hora.** Chuva, vento, neblina, frio, calor e noite, pelo relógio e pela frente do dia.
11. **Cena final.** Um parágrafo fecha a luta: como acabou, o que houve com o objetivo, quem se machucou, o que o corpo leva e o tempo que faz.

Conversa e ação livre não têm sorteio. Cada uma tem uma força de 0 a 100, feita dos fatos da luta, e dá certo quando chega a 50. O diário de bordo
mostra a força de cada tentativa.

## Peso medido

Trinta lutas por linha, sem objetivo, contra um lutador de rua. "Repete" só usa o golpe comum. "Varia" observa, defende o golpe forte e bate forte
quando dá.

| Inimigo | Sozinho, repete | Sozinho, varia | Com o bando, repete | Com o bando, varia |
|---|---|---|---|---|
| E | vence em 5,2 rodadas | vence em 5,6 | vence em 4,3 | vence em 4,5 |
| D | vence em 10,6 e sai com 27 de vida | vence em 8,8 e sai com 73 | vence em 6,7 | vence em 6,0 |
| C | perde sempre, em 10,5 | perde 21; em 9 o inimigo foge | perde sempre, em 13,4 | perde 22; em 8 o inimigo foge |
| B | perde sempre, em 7,7 | perde sempre, em 11,0 | perde sempre, em 11,0 | perde 26; em 4 o inimigo foge |

"Vence" junta queda, rendição e fuga do inimigo. Contra gente do mesmo rank, variar poupa muita vida. Contra gente mais forte, ajuda, mas não vira a
luta sozinho: para isso há o objetivo, o acordo e a fuga.

## Fora desta etapa

Mais de um inimigo na mesma luta entrou depois: `luta-em-grupo.md`. A fraqueza por elemento entrou depois: `raca-e-elementos.md`.
