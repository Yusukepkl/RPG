# Arcos 2 a 5 (GDD curto)

Depois do arco 1 a história é livre até o arco 5, que tem marcos fixos e forma sempre diferente.
Desenho completo: `docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md`. Implementação: ADR-0004 e ADR-0008.

## Arcos livres
- **2, Bandeira própria (Blues):** aparece quem vai armar tudo, e o primeiro tripulante ganha nome.
- **3, O mar que mata (entrada da Grand Line):** um serviço bem pago demais e uma testemunha.
- **4, A geração que assusta o mundo:** os bandos jovens navegam para o mesmo arquipélago.
- O jogador pode aceitar, recusar ou ignorar tudo. O que ele faz vira prova torcida no arco 5.
- **Fama do bando:** defensor, temido, negociante, colaborador ou discreto, tirada só dos atos que alguém
  viu. Muda quem vigia o bando, o serviço oferecido, a promoção, o peso de cada catástrofe e a reação do
  mundo aos cartazes. Fica travada na catástrofe.
- Quem fica mais de 6 cenas na mesma ilha recebe convite de viagem 1 vez a cada 6 cenas, e não a cada 2.

## Arco 5, A culpa
Chegada em paz → sinais (até 3 preparos salvam gente, nenhum impede) → catástrofe → o jornal culpa o
bando → **o ato do capitão contra o Governo** → três cartazes → fuga → eco depois de 3 dias.
- **Ato:** enfrentar, salvar civis, queimar provas, gritar a verdade, furar o cerco ou se entregar. Decide a
  alcunha, junto com a classe e a afinidade. Dá também para não responder: a primeira vez só espera; na
  segunda, ficar de pé diante da ordem de rendição é o ato. Ação livre nunca conta.
- **Supernovas:** sempre três: o capitão e os dois tripulantes com mais feitos públicos. O cartaz de cada um sai do que fez, e um
  tripulante pode valer mais que o capitão. Empate na segunda vaga: o capitão escolhe. Quem morre antes do cartaz dá a vaga ao próximo.
- **Fuga:** casco 8, 16 ou 24 (rival aliada, neutra ou inimiga), um ferido e chance de alguém ser preso
  com 5 ou mais no bando. Antes de sair dá para se esconder até 3 dias: cada um poupa 4 de casco e soma 15
  pontos ao risco de captura.
- **Fora do caminho:** 120 dias só nos Blues, 45 de volta neles depois do arco 2 ou 45 sem pisar num lugar
  que sirva. Na metade do prazo a cena dá um sinal. No fim, ou 3 dias depois de o bando deixar o palco, a
  tragédia acontece sem ele, e o cerco o alcança no próximo porto com jornal.
- **Menos de 3 no bando:** a catástrofe espera o tempo que for. Só pede vaga quem leu no cartaz um feito que ainda não era conhecido.

## Arco 1
Os marcos são os mesmos; muda quem, onde e como. A viagem é livre. Quem manda no cais cai por luta, pelo porto
unido (3 passos), por acordo (6.000 B$) ou pela rival, se o bando o ignora por 10 dias (o cofre fica com ela).
Nada conta cenas. A rival chega entre o primeiro e o terceiro dia. Quem manda no cais só vai atrás de quem mexeu com ele, dois dias depois. Quem
pede vaga no bando viu o capitão agir, e pede uma vez só; quem procura tripulante acha a classe que falta.

Depois de conhecer a rival, dá para duelar com o capitão dela: só os dois, sem roubo nem morte. Aceitar e ir até o fim rende respeito, ganhando ou
perdendo; correr no meio tira.

## Depois
Resgate do preso (60% + 5% por tripulante, teto 90%) e a verdade (4 pistas, testemunha vale 2). As duas
coisas são livres, sem prazo.

## O que o jogador vê
Cartão do arco em Jogar, Pior Geração no Mundo, entradas da partida no códex e o jornal.

## Ajuste
`ARC_TUNING` (02): limiar de Supernova, pesos dos três, dias, posições do arquipélago, fuga e resgate, prazos fora do caminho.
`ARC_PATHS` e `ARC_PATH_WEIGHTS` (02): fama. `ARC1_RULES.pacing` e `.antagonist.ways`: arco 1.
