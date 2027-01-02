# Histórico de atualizações: Uma Vida de Pirata

Este arquivo conta o que entrou e o que saiu do jogo em cada versão, da mais nova para a mais antiga.

## Como contamos as versões

- **A versão é a do app inteiro**, desde o primeiro app. O jogo ainda não está pronto para ser jogado, por isso
  todas as versões ficam abaixo da **1.0.0**. A 1.0.0 fica guardada para quando o jogo puder ser jogado de ponta
  a ponta.
- A forma é `0.MENOR.PATCH`.
  - Sobe o número do meio quando o jogo ganha um passo: sistema novo, tela nova, regra nova ou base nova.
  - Sobe o último número quando é só correção ou ajuste pequeno.
- **Nem toda PR vira versão.** Uma versão junta as PRs de um mesmo passo do jogo. As PRs de lore, arte,
  ferramentas e limpeza que entram no meio aparecem como **pequenos updates** da versão em que chegaram.
- Os motores do primeiro app usavam outra contagem (3.1.0 a 5.0.0). Ela ainda identifica versões internas dos
  motores e aparece nos módulos e no teste `test-cp6-full-suite`; não é a versão do app e permanece como está.
- O PlayDrop também tem uma numeração própria, só para os envios de teste. Ela não é a versão do jogo.

## Como atualizar este arquivo

1. A cada PR juntada à `main`, acrescente uma linha em **Ainda sem versão**, no bloco certo (Entrou, Saiu ou
   Pequenos updates), com o número da PR.
2. Quando o bloco formar um passo do jogo, troque o título pelo número novo e pela data.
3. Mude `version` no `package.json` para o mesmo número.

---

## Ainda sem versão (vai ser a 0.14.0)

**Entrou**
- Integração total na UI, cenas e combate + estresse de 10.000 cenas: **Zonas de Alto Risco / Portal do Vazio (47 zonas)** visíveis no Mapa (folha `Fendas e Zonas de Alto Risco` + selo/contenção na ilha selecionada), na aba `A ilha` (caixa de contenção com botão transacional `Reforçar contenção`) e nas cenas (opções `zone_containment` e `zone_breach_fight` contra bestiário nativo); **Invasões periódicas** expostas na aba `Diário` (folha `Invasões e Alertas das Fendas` lendo `recentInvasions`); **Mecânicas de Cultura (Ondas 1 e 2)** ligadas automaticamente ao clima/técnica no combate (`checkTechnique`), às opções de cena e à nova folha `Mecânicas de Cultura` na aba `Capitão` (Voto de Aura, Semente Verde, Dial, Bankai, Darkin); **Cartas do Narrador** (`narratorCardsFor`) injetadas no payload do `/api/narrate`; **Falas por classe, sonhos e passados do bando** (`crewClassLines`, `crewDreamLines`, `crewBackstories`) ligados à cena e à ficha do tripulante; **Espólio do Códex** (`pickCodexLoot`) integrado ao saque de combate (`lootPick`). Nova suíte `scripts/test-estresse-10k-e-integracao-ui.mjs`.
- Luta de grupo (ADR 0045): até 6 inimigos contra o capitão e até 5 aliados escolhidos antes da luta. Seis é teto: quantos vêm sai de quem puxou a briga, do lugar, da hora e do tamanho do bando. Tocar num inimigo troca o alvo sem gastar a vez, cada tripulante segura alguém por conta própria, e há um golpe novo, Giro Largo, que pega quem está em volta. Chefão, escolta de mercante e patrulha agora chegam com gente. Antes do primeiro golpe, alguém do bando pode se oferecer: o capitão leva ou deixa, e quem foi porque quis tem menos medo e aguenta mais.
- Conserto: com bando pequeno quase ninguém se oferecia para a luta (3 de 34 encontros jogados). A chance agora não depende de quantos estão a bordo, e o recado da resposta mostra o nome da pessoa em vez de "undefined".
- Conserto: o botão Modo leitura tinha encolhido para 32 px na tela única e voltou a 44 px. A suíte do GitHub passou de 45 minutos e era cortada; agora roda em três partes ao mesmo tempo (`npm test -- --parte=1/3`).
- Correção: o golpe de classe de um tripulante saía na cena com o nome dele repetido e dois pontos finais.
- Tela única, parte 4 (UI-4, fechamento do redesign): `Bando` com ficha completa do tripulante, funções, convés/convivência, oficina e presos em folhas `data-sheet` (preservando autonomia de leitura do bando); `Diário` com Consequências e Cartazes/Dívidas/Rumores em folhas `data-sheet` e `#resumo-ao-abrir` restaurado acima de `#cena-atual`; `Capitão` em 1 tela (`846 px`) com `#capitao-ferimentos` visível e Golpes, Árvore de Talentos e Livro de Poderes em folhas `data-sheet`; modal de entidade do `Códex` (`openEntityModal`) unificada como folha inferior no retrato móvel, mantendo `TAB_PACOTES`, `GM_TABS` e o orçamento da 1ª tela (`5.249.094` B raw / `1.370.520` B Brotli).
- Tela única, parte 3 (UI-3): `Mapa` reorganizado no retrato móvel com trilha horizontal de mares, rotas/atalhos/provisões/`#map-sail` sempre à vista e folha `data-sheet` para detalhes e marcas da ilha; os 8 filtros do atlas das 2.608 ilhas movidos para a folha `Filtros` com contador ativo; `FERIMENTOS` migrado de `Mapa` para a ficha do Capitão (`#capitao-ferimentos`); aba `A ilha` enxuta no celular em pé com `#local-mais` em folha `data-sheet` e limpeza de CSS legado em `public/game.html` preservando o orçamento da 1ª tela.
- Tela única, parte 2 (UI-2): no celular em pé (`<= 767px` e `orientation: portrait`), aba Aventura travada em 1 tela real (`100dvh`, `scrollHeight === 844 px`, zero scroll global), cabeçalho em 1 faixa (`53 px`), `#cena-atual` compacto com miniatura clicável (`openViewer`), rolagem só em `#cena-narracao` e `#cena-decisao`, barra fina `"Mais desta cena"` (`42 px`) e Arena de Combate azul-marinho + dourado com lista pronta para 1–6 inimigos, bando somente leitura e golpes em abas compactas por ramo.
- Tela única, parte 1 (UI-1): no celular em pé (`orientation: portrait`), casca em `100dvh` com scroll na página, folha única interna (`data-sheet`, `data-no-fold`, `z-index: 76` acima do rodapé e dos avisos, abertura após a animação `transform` de 0,28 s da aba) aplicada a "Mais desta cena" e limpeza de CSS legado (ADR 0044).
- Zonas de alto risco (PR 417): 36 zonas perigosas das culturas, 9 pontos do Portal do Vazio, o Portal do Inferno e o Inferno têm contenção
  que cai e sobe com os dias, invasões que entram no histórico da ilha e criaturas da própria cultura, com rank até SSS (ADR 0042).
- Regras próprias das culturas no motor (PR 417): alquimia de chama na chuva, voto de Nen quebrado, Bankai partida, Dials, Senjutsu, Domínios, Kidō,
  Semente Verde, armas Darkin e outras. Têm teste, mas quase nenhuma aparece na partida ainda: falta a cena e a luta chamarem (ADR 0042).
- Música (PR 418): dez climas tocados pelo próprio aparelho, sem baixar arquivo, conforme lugar, tempo, hora e luta; abaixa quando alguém fala e tem
  volume e botão só dela em Opções (ADR 0043).
- Runeterra nas tabelas de cultura do códex, 41 festas e costumes de porto que viraram eventos do jogo, e os 12 laços com Runeterra sem repetição (PR 416).
- O problema de cada ilha: o que aperta a ilha agora tem pergunta, pista, três caminhos e um jeito de tirar lucro; o fim muda o texto da ilha, a reputação e o preço, e quem demora encontra a ilha pior ou já resolvida sem o bando (ADR 0036).
- Conversa de verdade: gente do porto e do bando puxa assunto do que está acontecendo ali, o botão é a fala do capitão e a pessoa responde do jeito dela; a cena tem no máximo dois parágrafos de ambiente, e as escolhas do lugar vêm antes das de sempre (ADR 0035).
- Porta da Grande Linha: a primeira entrada pede navegador, quatro pessoas a bordo, casco firme, Ponteiro de Rota e três ilhas que lembrem do bando. A lista do que falta fica na aba "A ilha" e no mapa (ADR 0034).
- Árvore de talentos, parte 5, golpe da raça: um golpe do corpo para cada uma das 84 raças, aberto desde a criação, e o galho Raça na árvore
  (fôlego, força do golpe do corpo e vida); a passiva da raça e o golpe aparecem na criação e na ficha.
- Árvore de talentos, parte 4, golpes de classe e subclasse: 30 golpes que abrem com talentos (Capitão, as quatro subclasses e as dez classes do
  bando); o capitão usa no menu, e o bando usa os dele sozinho na luta; a ficha de cada tripulante mostra os golpes da classe e da fruta.
- Árvore de talentos, parte 3, golpes das frutas: cinco golpes para cada uma das 376 frutas, um por estágio de domínio, com o elemento da fruta na
  tabela de fraquezas; galho Fruta do Diabo no menu da luta, bloco Golpes na aba Capitão e golpes da fruta na ficha do tripulante.
- Árvore de talentos, parte 2, talentos e passivas: pontos que vêm de subir de estágio, aprender com mestre, lição de chefão e vitória difícil;
  galhos de poder, classe e subclasse na aba Capitão, com a subclasse de Capitão escolhida pela árvore; o bando escolhe os talentos da classe sozinho,
  e a ficha de cada tripulante mostra os dele.
- Árvore de talentos, parte 1, golpes, status e atributos na luta: menu com todos os golpes aprendidos, por galho, com fôlego, acerto,
  elemento e efeito; queimado, sangrando, envenenado, congelado, atordoado, encharcado e cego; força, defesa, velocidade e foco que sobem e descem;
  barra de golpe especial; e o elemento fraco que quebra a guarda. As rodadas simultâneas, a ação livre, a conversa e a fuga seguem iguais.
- Bando mais raro: quem se oferece espera dias entre uma pessoa e outra, o primeiro companheiro pode ser de qualquer função, quem morreu abre uma vaga que volta a ser preenchida, e às vezes aparece gente rara, com selo no Bando (ADR 0033).
- Aba "A ilha" refeita: as escolhas da cena jogam dali; andar até um lugar gasta horas e vira cena, com uma pessoa nova na primeira ida e uma
  novidade da própria ilha por dia; o beco pode levar dinheiro, e capitão procurado é notado onde mora a autoridade; com luta aberta a aba só leva de
  volta à Aventura. O gesto do bando rival também não troca mais de assunto no meio do dia.
- Conserto do mundo: o mistério da ilha anda pista por pista e chega a uma resposta; os eventos do códex enfim acontecem, na ilha da cultura deles;
  a escolha de um evento vale enquanto está na tela; evento do mundo termina; notícia e boato são do mar em que se navega; zarpar pelo mapa abre a
  cena do mar, sem escolha de porto sobrando; e a peça avisa quando está gasta, por um fio ou quebrada, com botão de reparo também na que está em uso.
- Relógio lento e salto de tempo escolhido (0.22.0, parte tempo): vinte sagas passam em perto de dois anos de história; no fim de uma saga, com o
  bando inteiro em porto e tudo calmo, o capitão pode escolher passar um, dois ou três meses treinando numa ilha; nesse tempo o mundo anda, o
  bando treina, as feridas saram e as pessoas fazem aniversário; a primeira cena da volta conta o que mudou. Fora desse salto, ninguém envelhece.
- Luta no mundo e no mar, parte C (0.21.0), testemunhas, rival que volta e regras especiais: quem olha a luta muda o tamanho do cartaz, conta o bem e o
  mal, pode chamar a Marinha e às vezes guarda o rosto do capitão; quem perdeu pode voltar dias depois, mais forte e lembrando do que o capitão fez, e dá para
  encarar, conversar ou evitar; chefão que derrubou o capitão também pode voltar; e Petricita, Kairouseki, Gelo Verdadeiro, armas Darkin, Forja Solar e
  Vazio valem a cada golpe, para o capitão, para o bando e para o inimigo.
- Luta no mundo e no mar, parte B (0.21.0, PR 389), duelo contra chefão: o nome chega antes pelo boato e pelo cartaz, e a pessoa tem data para ir embora;
  dias de treino e de informação, e quem vai junto; um encontro antes da luta que o capitão pode perder; chefe que muda de jeito quando perde sangue;
  golpe forte avisado uma rodada antes; choque de golpes; aguentar um golpe a mais por um motivo forte, com preço; alguém do bando que entra na
  frente sem ninguém pedir; e uma lição lenta para quem sobrevive.
- Luta no mundo e no mar, parte A (0.21.0, PR 385): quem confia no capitão cobre ele na luta, e quem não confia hesita; dois amigos de verdade batem juntos;
  duelo um contra um, aceito ou recusado, com palavra que pode ser quebrada; navio contra navio, com dano no casco, nas velas e nos canhões, e navio
  que afunda; soltar, prender, chamar para o bando ou entregar quem caiu; saque de navio escolhido e dividido; água, comida e remédio que acabam no
  mar; e atalhos por tempestade, recife e mar com dono, escolhidos no mapa.
- Narrador e voz, parte 1 (0.23.0), desligado até a escolha da chave: o narrador por IA pode escrever a cena inteira, como um
  mestre de mesa, com as cartas da história, o resumo da saga, as lembranças e as escolhas que o capitão já fez; o motor segue
  decidindo tudo. Ele só liga com a chave e NARRATE_ENABLED=1 no servidor, tem limite por dia (conta no Supabase, tabela
  narracao_uso) e, sem saldo, o jogo volta à narração do motor até o dia seguinte. A nota de cada cena vira uma carta da história.
  No iPhone, a voz grátis do aparelho passa a ser a melhor em pt-BR que ele tiver (Aprimorada ou Premium).
- Lore sem falhas, parte 2: o texto do códex que chega ao jogador não cita mais o nome das obras de origem, as wikis nem as
  etiquetas de autor; cinco personagens que nunca tinham ganhado nome original ganharam agora, e nomes antigos que sobraram nas
  culturas foram trocados.
- Luta em rodadas, onze melhorias: o lugar, o tempo e a hora pesam e podem ser usados; algumas lutas se vencem por outro
  objetivo; o inimigo aprende o golpe repetido, tem moral, chama reforço, foge ou se rende; ordem por velocidade, guarda que
  quebra, fôlego, golpe forte e observar; marcas que ficam depois da luta; e uma cena final. Conversa e ação livre na luta
  deixaram de ser sorteadas: dão certo ou não pelos fatos (PR 291).
- Raça na criação do capitão: as 55 do códex, por cultura, cada uma com uma vantagem e uma desvantagem pequenas, na ficha, na imagem, nos preços e no
  jeito como o porto olha. Sem escolha, humano.
- Muro de estágio: no topo de cada estágio o poder para, e só passa com um feito grande ou com um mestre. Vale também para a fruta.
- Ritmo e risco na criação: "lento" ou "bem lento", e se tripulante pode morrer. Com a morte ligada, a cena avisa antes, dá para salvar, e há funeral e luto.
- Derrota grande: cair diante de gente forte pode dar cela (com fuga, resgate ou pagamento), carga levada ou navio perdido, e a história segue.
- A ilha cobra pelo que lembra: preço, recepção e portas fechadas mudam em cada ilha, uma por uma.
- Dívida com credor de verdade, que manda gente buscar; amigo que ajuda e cobra; promessa quebrada que vira inimigo.
- Saque de navio mercante no mar: rende, suja o nome e chama a Marinha.
- Duelo com o capitão rival e luta pelos assentos de Imperador e de Corsário.
- Elementos na luta: oito, com fraqueza e resistência, lugar e tempo pesando, e a tabela à mostra para quem observa o inimigo.
- Lore no motor (parte 1 da 0.15.0): pessoas (2.675), facções (240), tripulações (86), marcos (63), eventos (192) e mistérios (195) das culturas — Runeterra incluída — viraram dados usados por `UVP_NPC_ENGINE`, `UVP_LIVING_WORLD`, `UVP_CULTURE_ENGINE` e `UVP_MYSTERY_ENGINE`, mantendo segredos do mestre fora da tela do jogador e compatibilidade com saves antigos.
- Lore no motor (parte 2 da 0.15.0): itens (1.570), criaturas do bestiário (1.055, incluindo fauna fraca E/D nos mares iniciais para a caça da 0.20.0), técnicas de 3 algarismos nos caminhos (1.800, 025 a 174) e regras especiais (21: Petricita, Gelo Verdadeiro, Vazio, armas Darkin, Névoa Negra, Hextec, Quimtec, Kairouseki, Forja Solar e as 12 culturas) viraram dados e funções em `UVP_EQUIPMENT_ENGINE`, `UVP_ECON_ENGINE`, `UVP_CRAFT_ENGINE` e `UVP_POWER_ENGINE`, no ritmo lento e sem quebrar saves antigos.
- Sagas sem fim, parte 1 (0.22.0): depois do arco 5, a história segue em sagas sem limite, cada uma com gancho, crise e desfecho numa ilha do
  mesmo mar. A saga acaba no dia dela, com o bando ou sem ele, e o fim sai do que o bando fez ali. Nunca o mesmo molde nem a mesma ilha em
  seguida; vinte sagas dão perto de um ano e meio de história. Usa os moldes do códex quando existirem.
- Cara nova de jogo de celular: rodapé com Mapa, Bando, Aventura, Diário e Capitão; menu com som, busca, Códex e opções;
  cena com imagem no topo, narração em papel claro e escolhas em botões grandes; criação em quatro passos; Mapa com
  atalhos no lugar dos blocos empilhados; Bando em cartas; letras Lilita One e Nunito (PR 340).
- Tripulante que cresce: cada um tem rank, caminho e estágio que sobem devagar por treino, luta e feito, com os mesmos muros do
  capitão. O mais forte ensina quem sabe menos, uma escola de ilha abre um segundo caminho depois de semanas, e o Haki só acorda sob
  pressão, um tipo de cada vez.
- Fruta do Diabo achada na história, rara, com escolha na cena: alguém confia e come, perdendo o mar para sempre, ou ela é vendida ou jogada fora.
- Gente forte pede prova ou favor antes de entrar no bando, e alguns recusam.
- Vida a bordo: cada tripulante tem passado e sonho, contados aos poucos na fogueira. Ajudar o sonho aproxima; o do capitão, dito uma vez, combina com uns e
  bate com outros.
- Um momento entre dois tripulantes em toda cena, com falas por classe e romance em cinco etapas, só entre adultos. O capitão também pode viver um, se a história levar a isso: é sempre escolha do jogador.
- Moral baixa cobra: briga, gente que foge no porto e motim, que se responde dividindo, falando ou enfrentando.
- Quem perde a confiança ou quer outra coisa do mar avisa, se despede e vai; quem saiu em paz escreve e pode voltar.
- Escala de vigia, cozinha e leme: mão certa ajuda, mão errada estraga. Cozinheiro, médico e carpinteiro contam no dia comum.
- Navio que cresce: casco, velas e canhões em três níveis, com obra paga em dinheiro, carga e dias de porto. Navio maior só aparece em ocasião marcante.
- Oito receitas de forja sob encomenda, com material de criatura. Arma que vence cinco lutas ganha nome, junta fama, atrai ladrão e pode quebrar.
- Tratos que nascem na cena: carga, recado, busca e caça, com prazo. Quem não cumpre perde nome naquela ilha.
- Comércio entre ilhas: porão com limite, cinco mercadorias baratas onde sobram e caras onde faltam.
- Criaturas do bestiário para estudar ou caçar, com material e fama; as raras fogem.
- Mesa de taverna: braço de ferro, cartas e aposta, que se ganham lendo quem está na frente.

**Saiu**
- Cerca de 100 regras de estilo sem uso em `game.html`; a abertura ficou 8,5 KB mais leve.
- O nome da obra no nome das 12 culturas e no glossário (PR 414). Os nomes antigos de saves seguem reconhecidos.
- A Petricita não segura mais Fruta do Diabo, só mana; fruta continua sendo com o Kairouseki (PR 411).
- React, lucide-react e o Tailwind 4 solto das dependências: nada mais os usava (PR 414).
- O nome da obra na origem do poder, na ficha: agora aparece o nome da cultura.
- Talento sorteado e dom de nascença em campanha nova.
- Prazo de cenas no arco 1, convites automáticos para o bando pequeno e a regra que punha o cartaz do capitão sempre acima.
- Culpa que aparecia sem prova.

**Pequenos updates**
- Os testes voltam a passar na main: as ilhas, as facções e as pessoas do códex usam o mesmo nome de cultura do resto do jogo, sem o nome da obra,
  e cada ilha continua com os mesmos lugares de antes; usar uma técnica não mexe mais na ficha do capitão sem passar pelas regras.
- Sem rede, os botões de opções, som e fechar janela voltam a responder, e o jogo avisa que o resto do mundo não chegou (PR 411).
- Servidor: limite de 20 pedidos de voz por minuto por pessoa, aviso no registro quando o limite diário do narrador conta só na memória, e as
  variáveis do narrador em `.env.example` (PR 412).
- Celular: manifesto do app, altura certa da tela e tela acesa permitida dentro do quadro do jogo; cache revisto para ícones e lista de imagens (PR 412).
- Imagem pedida antes de a lista do acervo chegar não fica mais presa na silhueta, e a cena acha também as ilhas novas do atlas (PR 413).
- Idade que muda no salto de tempo fica no save; "Resolver turno" em Mecânicas joga a luta da cena e fica apagado sem luta (PR 414).
- Acervo: 12 imagens sem ficha ligadas e `node scripts/auditar-acervo-imagens.mjs`, que mostra o que falta (PR 418).
- Testes: suítes pesadas soltam a memória entre um caso e outro, TypeScript em modo estrito e conferência dos assets a cada PR (PRs 412 e 413).
- O jogo no iPhone podia juntar um arquivo novo com outro antigo guardado no aparelho e quebrar a cena ("Can't find
  variable: DEAL_RULES"). Agora cada arquivo do jogo publicado leva a versão do próprio conteúdo, a página não fica guardada, e
  um teste abre o jogo montado no motor do Safari a cada PR.
- Limpeza do repositório, parte 1: saíram os relatórios da versão 5 (`docs/master`, `docs/arquivo`), as fotos de conferência antigas (`production/qa/evidence`), os pacotes e inventários de update antigos (`updates/packages`, `updates/audits`, menos o retrato do teste de base) e os scripts que só serviam a eles, além dos três scripts que fizeram a migração do códex em 23/12. Tudo segue no histórico do git.
- Técnicas de selo (3.085) e de feitiçaria (120) todas em português: categorias (Arte Furtiva, Arte da Ilusão, Herança de Sangue...), elementos (fogo, vento, raio...), origem e textos sem as palavras da obra de origem. Os nomes das técnicas já eram nossos. Save antigo troca os campos ao abrir. Script `scripts/codex/tecnicas-em-portugues.mjs`.
- Nomes dos sistemas de poder em português: Chakra / Ninjutsu vira Alento / Artes Furtivas, Reiatsu vira Lâmina Espiritual (recurso: Pressão Espiritual), Nen vira Aura e Ki vira Energia Vital, na criação, no livro de poderes e no códex. Haki fica, como Governo Mundial. Os nomes das culturas ficam (são chave do save). Save antigo troca o nome ao abrir. Script `scripts/codex/sistemas-em-portugues.mjs`.
- Técnicas de selo e de feitiçaria na campanha: as 3.205 ganham classificação (cultura, escola, tipo, estágio, elemento, custo, aulas e quem ensina) e se aprendem com mestre, uma aula por dia, até o estágio do capitão; herança de sangue, olhar de nascença, técnica inata e restrição celestial não se aprendem. Técnica aprendida vale na luta. Módulo novo `16-tecnicas-de-mestre.js`.
- Cenas menos confusas e sem repetição (pedido do Jhon em 31/12): o mistério da ilha não troca de assunto a cada cena; o gesto com o bando rival muda por dia, não por cena; o título da cena diz o que o capitão fez, no lugar de cinco começos sorteados; a cena abre pelo que aconteceu, com no máximo uma imagem de cenário, e a pessoa do cais só é descrita quando entra em cena; fora da luta, o dono do cais tem só "Enfrentar" e a técnica de abertura (guarda e o resto ficam dentro da luta); notícia do mar mais espaçada; quem entra no bando antes da briga não "viu o que o capitão fez". Teste novo `test-cenas-sem-repeticao`.
- Equipamento do bando (pedido do Jhon em 01/01): a tripulação usa o mesmo baú do capitão. Cada peça pode ir para o capitão ou para alguém do bando; a arma aumenta o golpe de quem a leva, a defesa segura o primeiro golpe feio, e quem sai do bando devolve a peça. Tela de equipamento com "Equipamento do bando" e a escolha de quem usa cada peça. Save antigo abre sem mudança. Também: a recepção da ilha volta a aparecer na cena de tempos em tempos, e o teste de repetição não conta a frase da própria escolha.
- Codinomes que sobraram da obra de origem trocados no códex (lote 89): Tempestade, Noturno e Mística viram Iara Fontes, Benito Salgado e Celeste Queiroz; "Magia (Lívia Bicalho)" vira só Lívia Bicalho; Big Mom e Barba Branca viram Hortênsia Viana e Anselmo Alvarenga; as citações de Luffy nos marcos viram Mateus Fagundes; Encosta de Syrup vira Encosta do Melaço. Clima, bicho, natureza de técnica e poder ficaram como estavam.
- Moldes de saga para a campanha sem fim (0.22.0): 30 moldes em docs/lore/codex/sagas, dois por cultura e seis gerais (mar, Marinha, governo, caçadores, rival e bando). Cada um tem gatilho que vem do mundo, de 3 a 5 etapas, custo de ganhar, custo de perder e o que fica depois, ligado a facções, mistérios e ilhas que já existem. Vão no pacote mundo (CODEX_MOLDES_SAGA) e o motor lê com UVP_LORE_MOTOR.sagaTemplates e sagaTemplateById.
- Bando no códex (0.20.0): falas de fogueira, ajuda e fim para os 5 sonhos do capitão e os 7 da tripulação; 96 passados (8 por cultura), cada um em 3 partes com um custo que pesa no presente; e 10 falas de cena para cada uma das 11 classes. Vão no pacote mundo (CODEX_BANDO) e o motor lê com UVP_LORE_MOTOR.crewDreamLines, crewBackstories e crewClassLines. O motor do bando passa a usar quando a 0.21.0 terminar.
- Cartas do narrador (0.23.0): 4.700 cartas de até 220 letras, uma para cada ilha, facção, cultura e mar e para cada pessoa de rank C ou acima, só com o que o jogador pode saber. Vão no pacote lore (CODEX_CARTAS_NARRADOR), e UVP_LORE_MOTOR.narratorCardsFor devolve até 8 para a cena, na ordem ilha, pessoas, facções, cultura e mar. O narrador por IA segue desligado; quando ligar, leva essas cartas no pedido.
- Ilhas que estavam fora do mapa (pedido do Jhon em 01/01): 126 lugares do códex que tinham quem manda, do que vivem e o que se teme, mas não tinham lugar no mar, entram no mapa e no atlas. São as 36 zonas perigosas das culturas (três por cultura, hostis, com o nome em português), 81 monumentos de Runeterra e 9 lugares do cerco do Vazio, na Grande Linha. O mapa passa de 2.482 para 2.608 ilhas. Para caber, a primeira tela ficou 330 KB mais leve: coluna do códex com poucos valores (mar, cultura, região, tipo da ilha) vai como índice de uma letra.
- Diário do capitão e resumo ao abrir (0.22.0, melhorias 7 e 34): a aba Diário ganha um capítulo para o começo, cada arco e cada saga, com os feitos, as perdas, as dívidas novas e as promessas; a saga guarda o dela ao fechar. Na primeira cena depois de abrir o jogo, o cartão "Até aqui" conta em até quatro parágrafos onde o bando está, a saga ou o arco de agora e o que falta fazer com prazo perto.
- Sagas do códex no jogo (0.22.0): os 30 moldes de saga do códex, que o jogo deixava de fora, viram as sagas. A saga vem do mar onde o bando está, as etapas do meio chegam como notícia, o custo de ganhar e o de perder viram os fins com o bando, e o que fica vira o fim sem ele. No desfecho, as facções ligadas ao molde esfriam ou esquentam pelo que aconteceu, e quando o bando agiu ele guarda um pedaço do mistério ligado ao molde. Sem o bando, outro bando do códex daquele mar fica com a saga, e isso sai no jornal.
- Save enxuto (0.22.0): uma vez por mês de história o jogo arruma o que só cresce. Ilha onde o bando nunca pisou guarda só as notícias mais novas do último ano, e gente vista uma vez só, há muito tempo e sem laço com o bando, guarda só o começo da vida dela. Numa campanha de vinte sagas o save crescia uns 27 KB por saga e agora cresce uns 12 KB. Teste novo de 20 sagas seguidas (test-save-enxuto).
- Modo leitura (0.23.0, melhoria 41): um botão no canto da narração liga a letra maior, abre a cena inteira (sem o "Ler a cena inteira") e lê cada cena nova em voz alta, uma vez, com a voz do narrador. A escolha fica guardada no aparelho. Ligar é o toque que o iPhone pede para soltar a voz, então a cena de agora já começa a ser lida.

---

## 0.13.0, 29 de dezembro de 2026

Nomes originais, técnicas das culturas e luta em rodadas.

**Entrou**
- Os 87 lotes de nomes originais estão completos: as entradas tiradas de obras existentes ganharam nome, aparência e texto
  próprios. Os lotes 81 a 87 entraram juntos (PR 281).
- Nomes comuns de volta em português: Governo Mundial, Quatro Imperadores, Corsários do Governo, Exército Revolucionário,
  Quartel-General da Marinha, Polícia Secreta do Governo, Pedra do Mar, Haki do Rei, e 354 frutas como Fruta da X
  (PR 281). As telas do jogo também passaram a dizer Fruta do Diabo, Imperadores, Corsários do Governo e Pedra do Mar
  (PR 285).
- As 288 técnicas das 12 culturas: cada caminho ensina as suas, uma por vez, com treino. Elas aparecem na criação, na luta,
  na ficha do capitão e na narração (PR 267).
- Luta em rodadas: capitão, bando e inimigo agem na mesma rodada, contada como uma cena só. O bando decide sozinho, dá para
  provocar, pedir rendição, negociar, dar ordem e inventar uma ação, e fugir custa alguma coisa (PR 278).

---

## 0.12.0, 29 de dezembro de 2026

Lore nova e jogo na Vercel.

**Entrou**
- O universo de Runeterra no códex único: 3.159 entradas novas, com a cultura e suas 14 subculturas, 74 ilhas,
  34 vias de poder e 899 personagens, entre outras (PR 60). Depois vieram bestiário, itens, eventos, feitiços,
  habilidades e laços dos personagens (PRs 64 a 75 e 126 a 149). As entradas ainda não estão ligadas aos motores do jogo.
- As 12 culturas enriquecidas no códex: 2.040 entradas novas e 90 fichas visuais por cultura (PRs 61 e 62), e as
  técnicas de cada cultura, 288 no total (PRs 150 a 161).
- Ilhas e tripulações com texto próprio, sem molde (PRs 76 a 115).
- Originais: nomes e visuais próprios no lugar dos de obras existentes, lotes 1 a 80 (PRs 164, 179, 182, 183 a 261 e 265).
- Imagens do códex geradas de graça no Kaggle (PRs 116 a 125, 137, 138, 162, 180, 181 e 205); partes 1 e 2 no jogo
  (PRs 163 e 204).
- Jogo publicado na Vercel, com deploy automático da `main` (PRs 214 e 238). O narrador fica desligado lá.
- Testes no verde, com navegador, rodando em cada PR (PRs 214, 221 e 240).
- Banco e Mecânicas só no modo mestre (PR 228).
- Mapa completo com 269 ilhas e travas de viagem (PR 235).
- Imagens de criaturas, bandeiras e poderes nas telas (PR 237).
- Primeira tela leve: a abertura baixa menos da metade, e o resto do códex vem depois ou só quando a tela pede (PR 259).
- Ritmo e consequência, parte 1: poder e cartaz sobem bem mais devagar, e perder uma luta custa dinheiro, ferida de dias,
  às vezes uma peça ou um tripulante preso, e fama (PR 262).
- Ritmo e consequência, parte 2: caçadores de recompensa e a Marinha alcançam o capitão conforme o cartaz. Quanto maior
  o valor, mais vezes vem gente, mais forte ela é e mais vezes é a Marinha (PR 263).
- Ritmo e consequência, parte 3: o dia tem manhã, tarde e noite. A hora muda o trabalho que a cena oferece, quem está na
  rua, quanto um descanso cura e quem vem atrás do cartaz (PR 264).
- Este histórico de atualizações.

**Saiu**
- Nada.

**Pequenos updates**
- Correções do diagnóstico no celular (PR 72), raiz do repositório arrumada (PR 165) e códex regenerado (PR 166).

---

## 0.11.1, 23 de dezembro de 2026

Correção pequena do botão de imagem no celular.

**Entrou**
- O botão "Gerar imagem" no alto da narração, na primeira tela de Jogar. Ele vira "Ver imagem" quando a imagem
  fica pronta (PR 59).
- O selo "Gerar" aparece sempre, em dourado. Ele some só com "Não gerar" ou quando a cota do mês acaba (PR 59).

**Saiu**
- O selo pequeno no fim da narração, que só surgia depois da resposta do servidor e não aparecia no iPhone (PR 59).

---

## 0.11.0, 23 de dezembro de 2026: imagens, culturas e poder

**Entrou**
- **Imagens em estilo anime** (PR 56). Pessoas, ilhas, itens, cenas, criaturas, poderes, navios e bandeiras podem
  ganhar imagem com um toque. No celular, um servidor no Supabase gera a imagem.
- **História das 12 culturas** (PR 57). 66 marcos que andam sozinhos no relógio do mundo, 72 eventos, 24 festas,
  96 pessoas comuns e o laço do bando com cada cultura.
- **Poder por cultura** (PR 58). 67 caminhos de poder, talento raro sorteado na campanha, viradas de estágio por
  feito, segundo caminho e pacto.

**Saiu**
- Os gestos, recusas e golpes que o narrador repetia, e o parêntese solto na frase de ferimento (PR 58).

---

## 0.10.0, 23 de dezembro de 2026: códex único

**Entrou**
- **Códex único** (PRs 54 e 55). Toda a lore do jogo mora em `docs/lore/codex`, e o jogo lê tudo dela. Reescrever
  uma ilha no códex muda a ilha no jogo. Sete coleções que viviam soltas no código entraram no códex.

**Saiu**
- Os geradores de ilhas, tripulações, itens, jutsus e NPCs escritos no código, e as listas fixas de frutas,
  feitiçaria, bestiário, lendas, relíquias, glossário, mistérios e eras. Tudo isso agora sai do códex (PR 55).
- A pasta `public/lore/codex` (161 arquivos), trocada pelo `public/js/00-codex-dados.js` gerado do códex (PR 55).
- Os textos soltos de vozes, pessoas comuns e história das ilhas, que viraram entradas do códex (PR 54).

**Pequenos updates no caminho**
- Arte: estilo anime e área de imagens (PR 49), 8 imagens de amostra (PR 50), variar fundo e luz (PR 51), fichas
  visuais de 454 entradas (PR 52), primeiros retratos do acervo (PR 53).

---

## 0.9.0, 23 de dezembro de 2026: um mundo que reage ao bando

**Entrou**
- **Arcos sem trilho** (PR 43). A fama do bando nasce do que ele fez. Dá para sair do mar inicial, não responder ao
  Governo e se esconder. A tragédia acontece mesmo sem o bando, e o jornal leva a culpa até ele.
- **Tripulação viva** (PR 47). A tripulação age por conta própria (14 atos). Peças têm procedência, e cada ilha
  lembra o que o bando fez ali.
- **Passada geral do app** (PR 48). Salvar ficou mais rápido e mais seguro, a tela Jogar começa pela cena, as letras
  ficaram maiores, o narrador repete muito menos e o Ctrl/Cmd+K funciona.

**Saiu**
- A trava `ARC1_ACTIVE`, que prendia o jogador no arco 1, e a tragédia que perseguia o bando (PR 43).
- Os atributos FOR/DES e a vida 10/10 da ficha do tripulante, que nenhuma regra usava (PR 47).
- O "Consolidar provisões…" que aparecia em quase toda cena (PR 48).

**Pequenos updates no caminho**
- Lore: 96 pessoas comuns (PR 44), festas e costumes (PR 45), itens, passado das 100 ilhas, laços e poder em cena
  (PR 46).

---

## 0.8.0, 23 de dezembro de 2026: telas que só desenham e jogo sem internet

**Entrou**
- **Pacote F** (PR 41). Abrir uma tela não muda mais a partida. Estilo, ícones e letras vêm do próprio jogo. A
  ficha de cada tripulante aceita quatro tarefas, todas com efeito. No celular, a tela sobe para a cena nova
  depois de cada escolha.

**Saiu**
- A tela antiga da Tripulação e 11 painéis que o estilo escondia (PR 41).
- Os cartões que anunciavam o que não existia: as listas de "50, 100 e 500 melhorias", FAISS e Chroma (PR 41).
- Os pedidos de estilo, ícones e letras a sites de fora (CDN) (PR 41).
- Os pontos de restauração antigos de `updates/backups` (PR 40).

**Pequenos updates no caminho**
- Lore: vozes dos 162 personagens (PR 39), marcos de 11 culturas (PR 42).

---

## 0.7.0, 22 de dezembro de 2026: regras em toda ação e motores ligados

**Entrou**
- **Regras em toda ação** do jogador, um só canal de eventos e a IA presa à prosa (Pacote E, PR 33).
- **Motores verificados e ligados** (Pacote G, PR 38): som ambiente por clima, mar, lugar e hora; conforto que
  volta ao abrir; marcas no save; boato, aparição rara e palavra dada com prazo; ilha destruída no arco 5;
  convite para Corsário.

**Saiu**
- Os botões "Testar 2 Cenas" e "Limpar Testes", que mexiam na campanha (PR 33).
- 363 funções e constantes que repetiam um motor que já funcionava, como `POWER_ENGINE_50`, `UVP_CAUSAL_BUS` e
  `UVP_PROG` (PR 38).

**Pequenos updates no caminho**
- Lore: códex das 12 culturas em formato para a IA (PR 34), correções e eventos das culturas (PRs 36 e 37).
- Regras de trabalho do Antigravity atualizadas (PR 35).

---

## 0.6.0, 22 de dezembro de 2026: a auditoria técnica

A auditoria ficou dias aberta na PR 7 e recebeu as PRs 8, 9, 25, 26 e 32 antes de entrar na `main`.

**Entrou**
- **Poderes dos 12 universos** e a regra de quem afeta quem, com Akuma no Mi no combate (pacote B).
- **Criação rápida de personagem** e lesões temporárias (pacote C).
- **Classes e subclasses da tripulação** (pacote C2).
- **Rank único de E a SSS** para itens, técnicas, habilidades e frutas (pacote R).
- **Itens dos 12 universos** ligados a combate, forja e economia, e equipamento do capitão (pacote I).
- **NPCs prontos e gerados na hora**, com civis e barcos comuns (pacote N).
- **Primeiro arco** com resultado fixo e caminho livre (pacote A1).
- **Uma fonte só para o estado do jogo**, com um relógio que conta minutos (pacote D).
- **Mundo vivo**: rotinas por hora, boatos, recompensa, jornal, economia, clima e facções (pacote V).
- **Combate, economia e viagem por transação**, que podem ser desfeitas sem estragar o save (PR 8).
- **Arcos 2 a 5**, a catástrofe e os Supernovas (PR 32).
- Identidade visual: luz por região, verde e roxo da marca e cabeçalho do celular (PR 25).

**Saiu**
- 511 funções mortas do módulo `03` (lotes `*_EXT`). O arquivo caiu de 9.927 para 5.648 linhas (PR 9).
- O segundo console da Mesa Mestre. Ficou um só, com 9 abas (PR 9).
- As travas de história antigas dos saves e o rank "S+", que estava fora da escala (PR 7).
- As listas `CHARACTERS_2000` e `CANON_CORE_CHARACTERS` e a lista paralela de NPCs locais (PR 7).
- A maré dentro do relógio (PR 7).

**Pequenos updates no caminho**
- Lore: códex Corsários, Clãs de Selos, Conventos de Barreiras e Reinos de Grimórios (PRs 28 a 31).
- Regras de trabalho do Antigravity (PR 27).
- Ferramentas: skills de gamedev web (PR 26).

---

## 0.5.1, 20 de dezembro de 2026: narrador e identidade visual

**Entrou**
- Tom, voz e falas do narrador (PRs 17 e 19).
- Identidade visual "Diário de Bordo": marca, cores e letras aplicadas ao jogo (PR 18).

**Saiu**
- As fontes Plus Jakarta Sans e JetBrains Mono. Ficaram Cinzel, Inter e Source Serif 4 (PR 18).
- Os backups revertidos e restos de staging em `updates/` (PR 20).

**Pequenos updates no caminho**
- Ferramentas: skills e plugins de gamedev, Game Studios, narração viva e efeitos sonoros (PRs 1 a 4, 11 e 12).
- Documentos: game brief (PR 5), registro do projeto Vite e plano de adoção (PR 6), lore dos 12 universos e
  classes (PR 10), NPCs prontos (PR 13), personagens, mapa e ilhas (PR 14), revisão da lore (PR 15), arcos 2 a 5
  (PR 16), trilha e efeitos sonoros (PR 21), jornal e cartazes de procurado (PR 22), facções (PR 23), atlas das
  100 ilhas (PR 24).

---

## 0.5.0, 19 de dezembro de 2026: o app em módulos (era 5.0.0)

O código foi dividido em módulos. É deste ponto que o repositório começa.

---

## 0.4.0, 18 de dezembro de 2026: motor narrativo (era 4.1.0)

**Entrou**
- 2.200 nomes de lugar naturais, começando na Enseada da Bruma Serena.
- Motor narrativo com vozes próprias do capitão e da tripulação, e escolhas dramáticas com apostas reais.

**Saiu**
- Os nomes de lugar genéricos com números.
- A metalinguagem e as quebras da quarta parede nos diálogos e objetivos.

---

## 0.3.0, 18 de dezembro de 2026: nova arquitetura (era 4.0.0)

**Entrou**
- Navegação em 7 pilares, com as 10 rotas antigas ainda funcionando.
- Registro de poderes com 5 fontes independentes e a matriz de relações.
- Visual "Atlas Náutico Editorial Sombrio".

---

## 0.2.0, 18 de dezembro de 2026: vozes (era 3.2.0)

**Entrou**
- 1.054 vozes em português, narrador masculino épico e vozes prioritárias de Jhon e Hiro.
- Escolha automática de voz por idade, gênero e personalidade, direto na ficha.

---

## 0.1.1, 18 de dezembro de 2026: correções (era 3.1.1)

**Entrou**
- Importar save com segurança, idades travadas para rivais e Supernovas, busca sem spoiler, zerar em duas etapas
  com cópia antes e estilo que funciona sem internet.
- Foi desfeita uma vez e aplicada de novo.

---

## 0.1.0: a base do app (era 3.1.0)

O ponto de partida do app que deu origem ao jogo.

**Saiu antes da 0.5.0**
- O calendário com datas (Calendário Marítimo, ano 1522). Ficou uma era única, sem datas.
- Os saltos de tempo forçados e os prazos fixos de semana e mês nos eventos.
- O envelhecimento automático dos personagens.
- A verdade do autor à mostra fora da Mesa Mestre.
- Os painéis repetidos do códex.
