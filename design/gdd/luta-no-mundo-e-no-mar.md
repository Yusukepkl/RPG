# Luta no mundo e no mar

## Visão
Uma luta mostra o que o bando acha do capitão, e o que se faz depois dela muda mais do que o último golpe.

## Sensação que buscamos
Ver alguém entrar na frente sem ninguém pedir. Ouvir o casco estalar e pensar se ainda dá para fugir. Olhar para quem caiu e não saber direito o
que fazer.

Os números ficam em `public/js/02-rules-and-power-catalogs.js`.

## Regras

### Confiança no capitão (`COMBAT_ROUND.crew.trust`)
| Confiança | O que muda |
|---|---|
| 60 ou mais | Capitão abaixo de 60% de vida: metade das vezes a pessoa entra na frente. Menos medo e mais obediência |
| 50 | Nada |
| Abaixo de 38 | Em 40% das rodadas a pessoa espera para ver. Mais medo e mais ordem ignorada |

### Ataque em dupla (`COMBAT_ROUND.crew.pair`)
Laço é afinidade menos tensão. Com 75 ou mais, se os dois decidiram bater, a chance é de 25% a 60%, e o segundo golpe bate 35% mais forte. Descansa
três rodadas. Vencer lado a lado aproxima 1 ponto por dia, só até 70: o resto vem do convívio.

### Duelo (`STREET_DUEL`)
- No porto, alguém que não gosta do capitão e tem rank parecido pode chamar, no máximo uma vez a cada seis dias.
- O capitão também pode propor no meio da luta. A tela mostra a força do convite, e 50 basta.
- Só os dois lutam, ninguém morre e não há saque. Chamar o bando ou correr quebra a palavra. O inimigo sem palavra chama ajuda, e aí o bando entra.

| Fim | Honra | Fama | Infâmia | Ilha |
|---|---|---|---|---|
| Venceu limpo | +3 | +2 | | +4 |
| Perdeu de pé | +2 | | | +1 |
| Capitão quebrou a palavra | −5 | | +2 | −5 |
| Inimigo quebrou a palavra | +1 | +1 | | +2 |
| Recusou | | −1 | | −1 |

### Combate no mar (`SEA_FIGHT_RULES`)
- A cada rodada os dois navios atiram. O casco do outro vai de 40 (rank E) a 320 (SSS), e a salva dele, de 4 a 25.
- O nosso tiro é 5, mais 4 por nível dos canhões, vezes o estado deles, com 30% a mais se houver artilheiro.
- O capitão pode gastar a vez nos canhões: o dobro do dano, na parte escolhida. Sem vela, o outro navio não persegue; sem canhão, não atira.
- Casco inimigo no zero é rendição. O nosso no zero é naufrágio: navio, obra, carga e 25% do cofre.
- Casco abaixo de 20% faz água, 3% por dia, sem carpinteiro. O carpinteiro remenda a parte pior: no porto até o fim, no mar até 60%.
- Vela abaixo de 50% alonga a viagem.

### Derrotados (`FOE_FATE`)
| Escolha | Quando | O que custa e o que rende |
|---|---|---|
| Soltar | Sempre | Honra +2, infâmia −1, e a pessoa lembra |
| Prender | Navio próprio, até 3 presos | Infâmia +1, uma boca a mais; preso da Marinha chama a Marinha |
| Recrutar | Não é da Marinha nem caçador, rank até o do capitão, vaga na classe | Respeito +1 e uma prova antes de entrar |
| Entregar | No porto, com Marinha no mar e cartaz | A recompensa, honra −1 e parte do bando contra |

### Saque (`SPOILS_RULES`)
Vencer no mar abre o porão do outro: comida com remédio, aço com pólvora ou o cofre. Só um, e só o que cabe. Depois vem a divisão.

| Divisão | Fica com o navio | O bando |
|---|---|---|
| Igual | Metade | Moral +4 |
| Tudo para o navio | Tudo | Moral −4, e a maioria não gosta |
| Mais a quem mais lutou | 70% | Quem lutou aprova; quem ficou atrás guarda |

### Suprimentos (`PROVISION_RULES`)
Sem água ou sem comida em alto-mar, a moral cai, o fôlego cai 10 por dia, a força fica em 85% e o medo cresce. Remédio é carga: curar na luta no mar
gasta um, e um ferido gasta outro a cada dois dias. Sem remédio, a cura rende metade.

### Rotas perigosas (`SEA_ROUTES`)
| Atalho | Mais curto | Risco |
|---|---|---|
| Tempestade | 30% | 3% de casco e 5% de vela por dia, e mais cansaço |
| Recife | 25% | 28% por dia de perder 12% do casco; navegador erra menos |
| Mar com dono | 35% | 30% por dia de ser barrado: lutar, pagar ou fugir |

Só aparecem com navio próprio e em viagem de três dias ou mais. A emboscada comum também pode barrar o navio, uma vez por viagem.

## Casos limite
- Capitão de cama: ninguém barra o navio.
- Navio barrado sem resposta: no dia seguinte uma salva tira até 15% do casco.
- Porão cheio: a carga some da lista de saque; comida e cofre continuam.
- Gente das obras, chefe do porto, patrulha em perseguição e capitão rival não entram na escolha dos derrotados.

## Como testar
`node scripts/test-luta-no-mar.mjs` (LM-01 a LM-28; `LM_ONLY=ID` roda só alguns).
