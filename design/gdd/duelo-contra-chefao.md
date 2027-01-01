# Duelo contra chefão

## Visão
Um nome no cartaz vira uma pessoa com data para ir embora. Quem quer enfrentá-la tem dias para se preparar, e nada obriga ninguém a ir.

## Sensação que buscamos
Ouvir falar dela e decidir que ainda não. Voltar com menos dúvidas. Ver o golpe grande vindo e ter uma rodada para pensar. Ficar de pé quando não
dava, e pagar por isso.

Os números ficam em `CHIEF_RULES` (`public/js/02-rules-and-power-catalogs.js`).

## Regras

### Quem é chefe
- Um capitão dos 600 bandos do códex, do mesmo mar do jogador e um rank acima (ou o mais perto disso, nunca abaixo). Um por vez.
- Quem ocupa um assento desafiado e quem manda no cais do arco 1 também lutam como chefes: fases, golpe anunciado, choque, vontade e lição.

### Fama (item 9)
Ele chega a uma das 8 ilhas mais próximas e fica de 30 a 45 dias. Dois dias depois, o boato alcança o cais: só aí a pessoa entra no Dossiê, com
recompensa. Ferido, recupera 10% da vida por dia. Na data dele, vai embora, com ou sem luta. O próximo vem de 12 a 20 dias depois.

### Preparação (item 10)
| Escolha | Custo | O que rende |
|---|---|---|
| Treinar (até 3) | Um dia | +4% nos golpes do capitão contra ele e +4 no choque, por dia de treino |
| Informação (até 3) | Um dia e dinheiro | 1: o jeito dele. 2: o ponto fraco. 3: como ele muda quando está perdendo |
| Quem vai junto | Todos, só os de briga ou ninguém | Confiança abaixo de 38 não vai, a não ser quem é leal |

Se todos vão, o navio fica sozinho: 30% de chance de levarem 30% da carga.

### Encontro antes da luta (item 11)
Uma vez só, na ilha dele. A tela diz antes quem leva a melhor. Sem sorteio: base 44, mais a diferença dos eixos e o preparo, contra 50.

| Encontro | Vencer | Perder |
|---|---|---|
| Conversa (EI e IP, informação) | Ele começa com 60 de fôlego e 50 de guarda | Moral −4, e ele já conhece o golpe do capitão |
| Um golpe (PD e HT, treino) | Ele começa com 88% da vida | O capitão perde 20% da vida e só pode lutar no dia seguinte |

### Fases (item 12)
Com 60% e com 30% da vida, o chefe muda de jeito, recupera a guarda e 40 de fôlego. Cada um guarda dois destes três jeitos.

| Jeito | O que muda |
|---|---|
| Parte para tudo ou nada | Mais golpes fortes; bate e apanha 10% mais |
| Se fecha e espera o erro | Alterna guarda e golpe forte |
| Só tem olhos para o capitão | Age mais cedo e ignora o bando |

Chefe não foge, não se rende e não chama ajuda.

### Golpe anunciado (item 13)
Todo golpe forte de chefe é avisado no fim da rodada anterior. Bate 1,8 vez (o golpe forte comum bate 1,4) e vai no capitão. O cartão da luta mostra
o que cada resposta daria: defender, sair da frente ou bater forte junto.

### Choque de golpes (item 14)
Golpe forte ou técnica do capitão contra o golpe forte do chefe. Compara força, fôlego e preparo; 6 pontos de diferença decidem.

| Fim | Golpe do capitão | Golpe do chefe | Mais |
|---|---|---|---|
| Passa por cima | 130% | 30% | O chefe fica aberto |
| Param os dois | 70% | 70% | Os dois perdem 15 de fôlego |
| Leva a pior | 50% | 115% | A guarda do capitão perde 40 |

### Vontade (item 15)
O golpe que derrubaria o capitão o deixa com 12% da vida, uma vez por luta, se houver motivo: alguém de confiança ferido ou morrendo na luta, uma
derrota para esse chefe em outro dia, nos últimos 90, ou o sonho que ele contou ao bando e já começou a seguir. Depois: ferida grave de 5 dias, fadiga no
máximo e fôlego zero.

### Intervenção (item 16)
Com o capitão abaixo de 35% da vida, alguém que ficou de fora e confia nele (60 ou mais) pode entrar na frente do golpe. Chance de 40%, mais 1,5 por
ponto de confiança. A pessoa se fere, entra na luta e o laço cresce. Se era duelo combinado, a palavra foi quebrada.

### Aprender com o chefe (item 17)
Quem luta 4 rodadas ou mais e sai vivo, vencendo ou não, pode levar uma lição. São 6 sessões de 6 horas, com pelo menos 3 dias entre elas. Uma por
vez, e nenhuma se repete. Nunca é o poder do chefe.

| Lição | Ganho |
|---|---|
| Dosar o fôlego no golpe forte | Custa 4 de fôlego a menos |
| Segurar golpe pesado | A guarda gasta 15% menos |
| Ler o corpo antes do golpe | Observar rende 1 a mais |
| Encontrar o golpe do outro | +5 no choque |

## Casos limite
- Arco 1, crise de arco e alto-mar: nenhum chefe chega nem oferece nada.
- O chefe morre ou é solto depois da luta: a história dele acaba e a folga começa a contar.
- O capitão cai: o chefe fica até a data dele, e a luta pode ser tentada de novo.
- Nenhum capitão do mar serve (todos conhecidos ou fracos demais): ninguém chega ali; outro mar tem outros.
- Um golpe que passa pelas duas marcas leva direto à segunda fase.

## Como testar
`node scripts/test-duelo-chefao.mjs` (DC-01 a DC-22; `DC_ONLY=ID` roda só alguns).
