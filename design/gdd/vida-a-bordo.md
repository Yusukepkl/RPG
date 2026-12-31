# Vida a bordo

## Visão
O navio é uma casa com gente dentro. Cada pessoa trouxe um passado, quer uma coisa do mar e pode ir embora.

## Sensação que buscamos
Conhecer alguém aos poucos, de noite, e sentir falta quando o lugar na mesa amanhece vazio.

Os números ficam em `ABOARD` (`public/js/11-expansion-engines-v6.js`). Confiança = afinidade menos tensão com o capitão.

## Regras

### História de cada um
| Parte | Afinidade | Dias a bordo |
|---|---|---|
| Passado | 54 | 4 |
| Sonho | 62 | 20 |
| O que ficou por contar | 72 | 45 |

Abre na fogueira, uma parte por noite. Depois do sonho contado, o capitão pode ajudar três vezes, com 20 dias entre elas. Cada ajuda dá +8 de
afinidade e −10 de tensão; a terceira dá mais 14 e a pessoa não vai mais embora por mágoa.

| Sonho | O que cada ajuda pede | Bate com | Combina com |
|---|---|---|---|
| Carta que ninguém tem | Ilha nova e 8 horas | lar | livre |
| Dinheiro para casa | Moedas | justiça | fortuna |
| Ser a melhor pessoa no ofício | Ter subido de rank ou estágio | – | trono |
| Não fugir mais | Vitória contra gente à altura | – | justiça |
| Encher a mesa | 20 de mantimentos, em porto | fortuna | justiça |
| Todos os mares | Mar novo | lar | livre |
| Chão sossegado | Moedas e uma ilha que goste do bando | trono | lar |

Na segunda fogueira alguém pergunta ao capitão o que ele quer: livre, trono, justiça, lar ou fortuna. É dito uma vez. Quem combina ganha 4 de
afinidade; quem bate ganha 10 de tensão. O sonho anda em três passos pelo que o mundo já mede (mares, recompensa, ódio do Governo, ilhas amigas, cofre).

### Fogueira
De noite, em lugar que permita, uma conversa por noite, 2 horas. Dá +2 de afinidade e −3 de tensão mesmo com quem ainda não conta nada.

### Vida entre eles
Toda cena com duas pessoas livres. O momento sai da classe, da relação, da hora e do lugar, e não repete em 14 cenas.

Romance: só adultos, um par por pessoa, 30% dos pares. Etapas: Olhares (62), Companhia (68, 12 dias), Confissão (75, 18 dias), Namoro (82, 25 dias),
Compromisso (90, 45 dias). Com tensão 45 ou mais, acaba e não volta.

Romance do capitão: opcional, só pela história. Mesmas etapas, dias e contas (30% das pessoas podem sentir algo), e ainda:

| Pede | Valor |
|---|---|
| História contada, por etapa | 1, 1, 2, 2 e 3 partes |
| Sonhos que não batem | Da etapa 4 em diante |
| Quando aparece | De noite, fora de crise, fuga e cela, uma pessoa por vez |

| Resposta | O que acontece |
|---|---|
| Sim | Sobe uma etapa, +2 de afinidade, −3 de tensão, 2 horas |
| Ignorar | Nada |
| Só amizade | Sem perda. Volta a aparecer depois de 60 dias; o segundo não é para sempre |
| Pedir tempo (já juntos) | Sem perda, 20 dias |
| Terminar (na ficha) | +15 de tensão, −2 de moral, sem volta |

Se a pessoa for embora, −4 de moral.

### Ânimo
| Fato | Moral por dia |
|---|---|
| Mantimentos no fim (5 ou menos) | −4 |
| Cansaço 90 ou mais | −2 |
| Comida e descanso, abaixo de 66 | +1 |
| Derrota / vitória | −6 / +2 |

Cansaço cai 25 por dia em porto e 4 no mar. Moral abaixo de 35 tira 2 de lealdade por dia; acima de 65 devolve 1.

| Faixa | O que acontece |
|---|---|
| Abaixo de 45 | Briga entre os dois que menos se entendem: ferida, estamina, tensão +12 |
| Abaixo de 28 | Em porto, quem confia menos que 40 pode fugir com comida e 5% do cofre |
| Abaixo de 18, ou lealdade abaixo de 15, por 4 dias | Motim, com 3 pessoas ou mais e 3 dias para responder |

Respostas ao motim: dividir metade do cofre; falar (depende da confiança e dos amigos do capitão); enfrentar (depende da força dos dois lados).
Perder custa quem se levantou, 60% do cofre, metade da comida e uma surra.

### Ir embora e voltar
Depois de 30 dias a bordo: confiança abaixo de 15, ou sonho contra o do capitão por 40 dias com confiança abaixo de 60. A pessoa avisa e espera 3 dias de porto.
- Pedir que fique: só com quem já contou o passado. Vale 60 dias.
- Despedida: 3% do cofre e 5 de comida; a pessoa sai em paz.
- Frio, ou sem resposta: −10 de moral, e não volta.

Quem saiu em paz escreve e aceita voltar depois de 60 dias (120 se foi pelo sonho), na ilha onde ficou, com a mesma ficha.

### Escala
Vale no mar, em navio do bando. Mão certa ajuda; mão errada, ferida ou em dois postos dá problema; posto vazio não muda nada.

| Posto | Ajuda | Problema |
|---|---|---|
| Vigia (vigia, artilheiro, navegador) | 3 de mantimentos achados | Velas gastam 4 |
| Cozinha (cozinheiro, médico) | Cansaço cai 2 | 5 de comida estragada |
| Leme (timoneiro, navegador) | Meio dia a menos | Um dia a mais |

A cada dia no mar: 8% de ajuda com a mão certa, 12% de problema com a errada. Quem está escalado gasta 6 de estamina por dia.

Fora da luta e da escala: cozinheiro levanta a moral até 75; carpinteiro remenda o casco em porto; sem médico, gente cansada pega febre; o
navegador já encurtava a rota.

## Casos de borda
- Arco 1, crise, fuga e cela: ninguém foge, briga ou se amotina.
- Quem morre ou sai larga o posto e o par.
- Vaga ocupada por duas pessoas da mesma classe: quem saiu não volta até haver lugar.

## Dependências
`design/gdd/tripulante-que-cresce.md`, `design/gdd/tripulacao-e-procedencia.md`, `design/gdd/ritmo-e-consequencia.md`.

## Pronto quando
`scripts/test-vida-a-bordo.mjs` passa (27 testes, VB-01 a VB-27).
