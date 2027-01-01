# Testemunhas, rival que volta e regras especiais na luta

## Visão
Uma luta não acaba quando alguém cai. Quem viu conta, quem perdeu lembra, e o que cada um carrega cobra o preço na hora.

## Sensação que buscamos
Olhar em volta antes de dar o golpe final. Ver um rosto conhecido no cais e saber por que ele veio. Largar uma arma boa porque ela machuca quem usa.

Os números ficam em `WITNESS_RULES`, `RIVAL_RULES` e `SPECIAL_RULES` (`public/js/02-rules-and-power-catalogs.js`).

## Testemunhas (item 18)

| Lugar | Quem olha |
|---|---|
| Porto ou convés atracado | Sempre alguém. Lugar cheio: 55% de manhã, 65% de tarde, 30% de noite |
| Mar | 35% de haver um navio por perto, e sempre há num saque |
| Mato, ruína e outros | 12% de alguém de passagem |

- **Cartaz:** o passo vale 0,4 sem ninguém, 1 com pouca gente, 1,3 com o lugar cheio e 1,5 com um repórter. Sem cartaz ainda, um feito que ninguém
  viu fica guardado.
- **O que se conta:** matar, quebrar a palavra num duelo, correr e cair; salvar alguém, poupar quem se rendeu e vencer. Com o lugar cheio, mexe na
  honra, na infâmia ou no respeito das ruas, e a ilha lembra.
- **Sem ninguém:** não há boato nem notícia, e perder ou fugir não baixa o cartaz.
- **Marinha:** numa vitória no porto, onde há Marinha, 8% de chance com pouca gente e 22% com o lugar cheio, mais 25 pontos se foi contra gente dela, contra um
  civil ou se alguém morreu.
- **Testemunha importante:** repórter, oficial ou liderança local, 22% com o lugar cheio, no máximo uma a cada 12 dias. Fica no Dossiê e lembra.

## Rival que volta (item 19)

| O que aconteceu | Chance | Dias | Força da conversa |
|---|---|---|---|
| Foi poupado | 35% | 14 a 30 | 62 |
| Ficou no chão, sem decisão | 45% | 10 a 24 | 46 |
| Fugiu | 55% | 7 a 18 | 42 |
| Foi roubado e solto | 60% | 9 a 22 | 30 |
| Foi provocado e perdeu | 72% | 8 a 20 | 22 |
| Foi entregue à Marinha | 28% | 30 a 60 | 15 |
| Chefe que derrubou o capitão | 60% | 12 a 25 | 20 |

- Cada volta tira 15 pontos da próxima chance. São três voltas no máximo.
- **Mais forte:** um rank a mais, se não passava do capitão, e 12% de vida por volta. Começa a luta já esperando o golpe que mais levou.
- **No cais, por quatro dias:** encarar, falar (a presença dos dois soma na força; 50 resolve) ou evitar, que custa um ponto de respeito.
- **Quem foi poupado** tem 40% de chance de voltar para pagar: a Marinha procura menos por ali, e a conta fecha.
- **A conta fecha** quando a pessoa vence a revanche, aceita a conversa, é paga para parar, morre, é presa ou entra no bando.

## Regras especiais do códex (item 20)

A cada golpe, dos dois lados, vale o que `UVP_POWER_ENGINE.evaluateSpecialRules` devolve.

| Peça | Na luta |
|---|---|
| Petricita | Com quem apanha, segura mana e fruta. Com quem bate, cala o próprio poder. O soco passa inteiro |
| Kairouseki | Com quem bate, desliga a fruta do alvo. Com quem tem fruta, cala a dele |
| Gelo Verdadeiro | Resiste a fogo, e fere a mão de quem usa abaixo do estágio 3 |
| Arma Darkin | Bate mais, e cobra fôlego e sangue abaixo do estágio 3 |
| Forja Solar | Fere mais um corpo maldito |
| Vazio | Drena a energia de quem bate e morde o casco uma vez numa luta no mar |

- 9% dos inimigos trazem uma dessas peças (30% dos chefes), dentro do que o saque deles já permitia.
- Quem do bando leva uma peça dessas bate com a regra dela e paga em fôlego.
- A rodada diz o motivo em uma frase, no máximo duas vezes por regra em cada luta. A conta fica sempre na anotação.

## Casos de borda
- Save antigo no meio de uma luta: sem testemunha, e a luta termina pela conta de antes.
- Rival recrutado, preso ou morto antes da data: sai da lista.
- Poder calado: o dano físico continua.
