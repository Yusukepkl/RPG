# Luta em rodadas

O jogador escolhe o que o capitão faz e envia. Na mesma rodada o bando e o inimigo também agem, e a cena conta tudo de uma vez.
Não há cronômetro. Decisões técnicas no ADR-0018; números em `COMBAT_ROUND` (`public/js/02-rules-and-power-catalogs.js`).

## O capitão

| Ação | O que o motor decide |
|---|---|
| Golpe ou técnica | A conta de sempre |
| Ação livre com o lugar | Habilidade e Estratégia contra as do inimigo. Se der certo, o inimigo perde o golpe, e a guarda abre |
| Ação livre com engano | Estratégia e Presença contra as do inimigo. Mesmo efeito |
| Esquiva | Habilidade e Resistência. Certa, o golpe entra com 35% da força; errada, com 85% |
| Provocar | O golpe vem no capitão, 15% mais forte, e a guarda do inimigo abre para a próxima rodada |
| Pedir rendição | Quase nunca funciona com quem está inteiro. Pesa a vida dele, a diferença de rank e quanta gente há em volta |
| Negociar | Custa dinheiro, pelo rank do inimigo. Caçador quer também 2% do cartaz. A Marinha quase nunca aceita |
| Ordem ao bando | Avançar, proteger ou recuar. Vale até outra ordem |
| Item | O efeito vem, a peça some, e a vez passa |
| Fugir | Sempre dá, e sempre custa |

- Toda chance fica entre um piso e um teto, e repetir o mesmo truque na mesma luta vale cada vez menos.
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

## Peso medido

Sessenta lutas seguidas do capitão novo, só com golpe comum, por rank do inimigo:

| Inimigo | Sozinho | Com combatente, navegador e médico |
|---|---|---|
| E | vence em 5,0 rodadas | vence em 4,0 |
| D | vence em 10,0 rodadas | vence em 6,1, com 1,4 golpe no bando |
| C | perde em 9,3 rodadas | perde em 12,7, com 2,6 golpes no bando |
| A | perde em 5,4 rodadas | perde em 7,5 |

O bando encurta a luta que já dava para ganhar e compra tempo na que não dava. Ele não troca o resultado sozinho.

## Fora desta etapa

Fraqueza por elemento, ordem por velocidade, quebrar a guarda e mais de um inimigo na mesma luta.
