# Luta de grupo

A luta em rodadas (`luta-em-rodadas.md`) com mais de um inimigo. Decisão: ADR 0045. Números: `GROUP_RULES` (02).

## Quantos são

Seis é teto, não regra. O número sai de quem puxou a briga, do lugar, da hora e de quantos vão com o capitão.

| Quem puxa | Vem sozinho | Traz junto |
| --- | --- | --- |
| Marinheiro na rua | 25% | 1 a 2 (mais 1 no porto, de dia) |
| Patrulha atrás do cartaz | nunca | 2 a 4 (mais 1 no porto, de dia) |
| Caçador de recompensa | 45% | 1 a 2 |
| Cobrador | 40% | 1 a 2 |
| Escolta de mercante | nunca | 1 a 3 |
| Bando rival (cerco) | nunca | 1 a 4 |
| Chefão, com o bando todo | nunca | 5 |
| Chefe do cais | 20% | 1 a 2 |
| Rival que volta | 50% | 1 a 2 |
| Briga de rua | 45% | 1 a 2 |

- No mato e na ruína, um a menos.
- O outro lado tem no máximo 1 a mais que o grupo do capitão (2, se vieram atrás do cartaz). No arco 1 e contra chefão, nenhum a mais.
- Capitão sozinho: um inimigo; dois, se vieram atrás do cartaz.
- Duelo combinado, civil e personagem da história: sempre um contra um.

## Quem vai com o capitão

Até cinco, escolhidos na Aventura (antes do primeiro golpe) ou em Bando. Sem escolha, vai quem é de briga, mais forte e mais leal, com vaga para um médico. Levar menos gente também traz menos gente do outro lado.

## Quem se oferece

Antes do primeiro golpe, até dois do bando podem dar um passo à frente, um por vez na tela. Não é todo dia. Números: `VOLUNTEER_RULES` (02).

- A vontade de cada um sai do gênio (impulsivo 24, prudente 5), da confiança no capitão, do ofício e da diferença de rank. Sobe se o inimigo é alguém que voltou e cai com ferida.
- A chance de alguém falar é 45% mais a maior vontade a bordo, entre 25% e 80%. Não depende do tamanho do bando: com uma pessoa só a oferta também acontece. Com menos de 35 de confiança, ninguém se oferece.
- **Vem comigo:** a pessoa entra. Com o grupo cheio, a tela diz quem cede o lugar. Na luta ela tem 12 pontos a menos de medo e perde 25% menos firmeza, e a confiança sobe 1.
- **Hoje você fica:** a pessoa não vai nesta luta. Impulsivo e orgulhoso levam a mal (1 de tensão). Quem estava com ferida entende e confia mais.
- Vale para a próxima luta do dia. O grupo fixo do capitão volta depois, e ele ainda pode mudar tudo na folha.
- Duelo combinado e chefão ficam fora: no duelo ninguém entra, e o grupo do chefão se escolhe no preparo.
- Com o inimigo já na frente, mudar o grupo não muda quantos ele trouxe.

## A rodada

- O capitão bate no alvo. Tocar em outro inimigo troca o alvo e não gasta a vez.
- Cada tripulante que bate segura um inimigo livre e bate três vezes mais forte nele do que ajudando no alvo, até 30% da vida dele por rodada.
- Quem está seguro bate em quem o segura. Cada golpe tira firmeza: em 40 vira ferida, em 0 a pessoa sai da luta.
- Dos inimigos soltos, no máximo dois acham espaço no capitão, com 45% da força (90% se for quem manda).
- Giro Largo: golpe que também pega até dois em volta do alvo, com 60% do dano. Só aparece com dois ou mais de pé.
- Chamar ajuda traz mais uma pessoa, se couber. Sem quem manda, o ânimo do resto cai 25.
- Pagar para parar custa o preço de quem fala pelo grupo mais 40% do de cada outro.

## Como acaba

Quando não sobra ninguém de pé. Fama, rixa e saque são de quem puxou a briga; dos capangas fica o que tinham no bolso. Recuar cobra uma vez só.

## Balanço medido

Simulação de 30 lutas por linha, capitão que alterna golpe comum, golpe forte e guarda, sem item e sem técnica. Os dois lados da tabela partem do mesmo save.

| Bando | Rank de quem puxa | Um só: vitórias e rodadas | Grupo: inimigos, vitórias e rodadas |
| --- | --- | --- | --- |
| 5 | D | 100%, 4 | 4,8; 100%; 7,5 |
| 5 | C | 87%, 10,5 | 4,8; 100%; 10,6 |
| 5 | B | 57%, 12 | 4,8; 47%; 12,3 |
| 3 | D | 100%, 7,4 | 2,4; 97%; 11,3 |
| 3 | C | 0%, 15,6 | 2,5; 17%; 15,1 |
| 5 | Chefão C | 71%, 12,3 | 6; 58%; 14,5 |
