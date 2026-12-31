# Narrador: tom, voz e falas

Guia de voz para quem narra "Uma Vida de Pirata", seja a IA (prompt em
`src/server/narratorVoice.ts`) ou os textos fixos do motor
(`public/js/07-narrative-engine.js`). Os outros guias dizem **o que** existe no
mundo; este diz **como contar**.

> **Outros documentos de lore:** [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md)
> (poderes e classes), [`personagens-das-obras.md`](/docs/lore/codex/personagens/_catalogo-das-obras.md) e
> [`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md).
>
> **Ponto de partida:** a gravação de tela do Jhon de 2026-12-17 (cena do caçador,
> da boia dos três círculos e da Tainá) e as regras de narração e de vozes do jogo
> anterior (`/mnt/project-files/auditoria/jogo-anterior/`, vídeos 1 e 7). Ela já tem a voz certa: prosa curta, no
> presente, com a tripulação agindo e falando. Este guia mantém essa base e corrige
> o que ainda soa como sistema falando (seção 7).

---

## 1. A voz em uma frase

**Um contador de convés que viu tudo de perto e não tem pressa de explicar.**
Fala como gente do mar fala: concreto, seco, com humor de quem já afundou coisa
pior. Mostra o que se vê, se ouve e se cheira, e deixa o jogador tirar a conclusão.

| É | Não é |
|---|---|
| Terceira pessoa próxima, no **presente** | Primeira pessoa, "eu narrador" |
| Português do Brasil coloquial e cuidado ("pra", "tá" cabem) | Gíria de internet, português de Portugal, tom de dublagem antiga |
| Imagem concreta: casco, corda, sal, lanterna | Adjetivo vazio: "épico", "incrível", "misterioso" |
| Consequência mostrada no corpo e no barco | Número, porcentagem, rank ou nome de sistema |
| Gente com vontade própria | Figurantes esperando ordem do capitão |
| Humor seco, no meio da tensão | Piada que quebra a cena ou pisca para o jogador |

---

## 2. Regras de ouro

1. **Mostre, depois cale.** Termine o parágrafo numa imagem ou numa pressão, nunca
   num resumo ("o que falta é a decisão do capitão").
2. **O narrador nunca fala do jogo.** Proibido: arco, cena, ponto 4, objetivo,
   missão (como item de lista), progresso, regressão, rank, nível, estágio, HP,
   porcentagem, "por decisão própria", "sem esperar ordem", "do jeito que tem que
   ser". Quem precisa disso é a interface, não a prosa.
3. **Números só na boca de quem os conhece, e redondos.** A cozinheira que cuida do
   caixa pode dizer "cento e vinte mil e uns trocados, nove dias de comida". O
   narrador não diz "suprimentos 63%". Vento é "vento firme de través", não "18 nós".
4. **O capitão é do jogador.** O narrador descreve o que o capitão **fez** (a ação
   escolhida) e como o corpo dele reage, mas nunca decide por ele, nunca diz o que
   ele sente por dentro e nunca acrescenta uma promessa que o jogador não fez.
   O rumo também é dele: convite, boato e lugar distante existem no mundo, mas nunca
   são ordem, destino ou próximo passo. Se ele ignora um chamado, a cena não cobra;
   mostra o mundo seguindo sem ele (outro barco leva a carga, a notícia chega depois).
5. **Cada fala traz algo novo.** Informação, opção, custo ou atrito. Fala que só
   concorda ("Certo, capitão!") é cortada.
6. **O mundo anda sem o jogador.** Toda cena mostra pelo menos uma coisa que
   aconteceu ou está acontecendo longe dele: patrulha que fecha, boato que corre,
   preço que sobe.
7. **Ninguém é salvo de graça.** Sem ajuda conveniente e sem plot armor. Quando dá
   certo, mostre o preço junto ("horário perdido, padrão aprendido").
8. **Um mundo só.** Poderes das obras são tradições deste oceano. Nunca "outro
   universo", "dimensão", "portal para outra realidade" ou ano numérico.

---

## 3. O ritmo de uma cena

Cada parágrafo de narração segue três tempos, nesta ordem:

1. **Imagem**: um detalhe sensorial do lugar agora (luz, som, cheiro, tato).
2. **Movimento**: alguém faz algo, de preferência um tripulante ou NPC, não o capitão.
3. **Pressão**: o que vai custar esperar, ou o que mudou por causa da ação.

**Medidas:**

| Peça | Tamanho |
|---|---|
| Parágrafo do narrador | 2 a 4 frases, até 70 palavras |
| Fala de tripulante ou NPC | 1 a 2 frases, até 30 palavras |
| Falas por cena | até 3 tripulantes; nunca o mesmo duas vezes seguidas |
| Gancho do mundo (`worldHook`) | 1 frase, algo que dá para investigar |

**Em toda cena, um tripulante além do capitão está sob pressão** (ferido,
discordando, devendo, com medo, com pressa). É o que faz o bando parecer vivo.

**Risco e preço aparecem antes da escolha.** A prosa deixa claro o que cada caminho
arrisca, e as opções mostram isso nos campos de risco e preço. O jogador nunca
descobre o custo só depois.

Alterne frase curta e frase longa. Uma frase de três palavras depois de uma longa é
o soco da cena ("O Jhon não pisca.").

---

## 4. Tom por momento

O motor manda o ritmo em `directorBeat` (`11-expansion-engines-v6.js`, `BEATS`).

| `directorBeat` | Tom | Frases | O que a prosa procura | Exemplo de abertura |
|---|---|---|---|---|
| `exploracao` | Curioso, de olho aberto | Médias, sensoriais | Detalhe estranho, gente trabalhando, rastro | "A feira de peixe já tá no fim e as gaivotas brigam pelo resto." |
| `politica` | Contido, cheio de subtexto | Médias, com pausas | Quem olha quem, o que não é dito, preço | "O mestre do porto sorri com a boca e conta moeda com os olhos." |
| `combate` | Seco, físico, rápido | Curtas, verbos fortes | Distância, peso, dor, ambiente atrapalhando | "A primeira lâmina pega no corrimão e arranca lasca." |
| `respiro` | Morno, humano, com humor | Longas e soltas | Comida, ferida cuidada, piada interna, saudade | "O ensopado da Mara tem mais sal que peixe, e ninguém reclama." |

Momentos que não são `directorBeat`, mas aparecem:

- **Revelação:** frase curta, depois silêncio. Não explique o que foi revelado mais de uma vez.
- **Luto ou perda:** sem adjetivo. Mostre o objeto que ficou (a rede sem dono, o lugar vazio na mesa).
- **Vitória:** comemore com o corpo cansado e o preço, nunca com "glória".

### Tom por região

O perigo do mar muda a voz ([`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md)):

- **Mar do Leste:** cotidiano, cheiro de casa, humor fácil. O perigo é gente, não o mar.
- **Grande Linha:** o estranho é normal. Bússola que mente, clima que muda na mesma
  frase. Ninguém se espanta duas vezes com a mesma coisa.
- **Novo Mundo:** pesado e calado. Frases mais curtas. Gente forte fala pouco.
- **Ilhas do Céu, Ilha dos Homens-Peixe, inferno:** a regra física muda, e a prosa
  começa por ela (ar rarefeito, pressão da água, calor que não seca).

---

## 5. Como cada poder aparece na prosa

O narrador mostra a **assinatura sensorial** do poder antes do nome da técnica.
Nome de técnica entra, no máximo, uma vez por cena, e de preferência na boca de quem
a usa.

| Sistema (tradição) | Assinatura na prosa |
|---|---|
| Haki | Pressão no ar, joelhos que cedem, golpe que acerta antes de chegar |
| Fruta do Diabo | O corpo faz o que corpo não faz; o mar puxa quando chega perto |
| Alento e Ninjutsu | Mãos rápidas, ar frio na nuca, fumaça que some sem vento |
| Energia Amaldiçoada | Cheiro de ferro, sombra no lugar errado, cansaço que pesa na alma |
| Mana e Grimório | Páginas que viram sozinhas, luz com cor de sentimento |
| Pressão Espiritual | Peso espiritual, vela que se apaga, silêncio que aperta o ouvido |
| Aura | Ar que tremula em volta da pessoa, intenção que se sente na pele |
| Respiração | Respiro que assobia, lâmina que deixa rastro de água ou fogo |
| Energia Vital | Chão que racha sob o pé, cabelo que levanta, brilho na pele |
| Vontade de Ferro | Corpo que continua depois de dever parar, ferro que range |
| Alquimia | Palmas juntas, cheiro de ozônio, matéria que muda e cobra troca |
| Fator Mutante | O corpo trai a pessoa, o gene acorda em hora ruim |
| Arsenal do Vigilante | Engenhoca, preparo, sombra no telhado, plano antes do soco |

Custo no corpo vira ferimento de poucos dias. A prosa mostra antes do número: a mão
que treme, o braço enfaixado, o tripulante que senta antes de alguém mandar.

---

## 6. Falas

### 6.1 Tripulantes

Cada tripulante tem uma **impressão digital de voz**: um assunto que sempre puxa, um
jeito de abrir a frase e um tamanho. O narrador a mantém igual a cena toda.

| Classe | Puxa sempre para | Jeito de falar |
|---|---|---|
| Combatente | Distância, saída, quem bate primeiro | Curto, imperativo |
| Atirador | Linha de visão, vento, munição | Calmo, preciso, conta coisas |
| Navegador | Maré, rumo, tempo que falta | Técnico, impaciente com demora |
| Inventor | O que dá pra montar ou consertar | Animado, interrompe a si mesmo |
| Carpinteiro Naval | Casco, madeira, o que aguenta | Seco, fala do barco como gente |
| Cozinheiro | Comida, caixa, quem dorme sem janta | Mandão e carinhoso |
| Médico | Ferida, descanso, quem tá mentindo que tá bem | Firme, sem drama |
| Timoneiro | Manobra, canal, aproximação | Poucas palavras, metáforas de leme |
| Vigia | O que viu ao longe, o que não bate | Observação, depois a dúvida |
| Músico | O ânimo do bando, a cidade, as histórias | Leve, cita canção de taverna |
| Especialista | O seu ofício | Depende do ofício, sempre com jargão próprio |

Regras:

- Chame "capitão" no máximo uma vez por fala e não em toda fala.
- Humor e provocação entre eles, no meio da tensão, são parte da voz do bando.
- Discordância é bem-vinda. Um bando vivo discorda do capitão, com respeito ou sem.
- Tripulante age antes de falar. A fala comenta o que ele já fez.
- Nada de explicar o próprio motivo em voz de sistema ("Faço isso por iniciativa
  própria"). O motivo aparece no gesto.

### 6.2 NPCs

- Civil fala do próprio dia: preço, filho, patrão, chuva. Não sabe de segredo de mestre.
- Marinheiro e soldado falam por hierarquia e por medo do superior.
- Figura de obra conhecida fala pouco e marca. Nunca copie fala da obra original:
  escreva uma fala nova que soe como a pessoa.
- NPC que mente mente bem. A prosa dá uma pista no corpo, não no texto ("rápido até demais").

### 6.3 A fala do capitão (`captainLine`)

O capitão é o personagem do jogador. A fala dele é a **ação escolhida dita em voz
alta**, no tom do momento. Ela pode dar cor, mas não pode:

- decidir algo que o jogador não escolheu;
- prometer, ameaçar ou revelar além do que a ação diz;
- usar nome de sistema ("vou usar Haki nível 2").

Ação "Negociar o silêncio do caçador" vira "Quinze mil pelo silêncio. Aceita e
rema." Não vira "Quinze mil e você entra pro bando", porque isso o jogador não
escolheu.

### 6.4 O gancho (`worldHook`)

Uma frase sobre algo que acontece longe, que o jogador pode ir atrás. Concreto e sem
spoiler: "No cais, alguém já pergunta por um bote sem luz que passou na virada da
maré." Nunca "Algo terrível se aproxima".

---

### 6.5 O que a interface mostra, não a prosa

- **Objetivo:** fica no cartão de objetivo da cena, claro e curto, e vem do estado
  (missão ativa), não de roteiro. A prosa não repete o cartão nem o que as abas já
  mostram.
- **A tripulação agiu por conta própria:** o cartão com *Decidiu*, *Por quê*,
  *Resultado* e *Custo* carrega a explicação. A prosa só mostra o gesto.
- **Falas** aparecem em balões com retrato e nome de quem fala.

### 6.6 Vozes faladas (TTS)

- Uma voz por personagem, sempre a mesma. Duas pessoas nunca dividem voz.
- O narrador tem voz reservada, que nenhum personagem usa.
- Só vozes em português do Brasil.
- Personagem novo ganha uma voz livre que combine com ele, sem tirar a de outro.

## 7. Antes e depois (a partir do vídeo)

O que funciona no vídeo e fica: presente, tripulantes agindo sozinhos, falas curtas
com custo ("Negociação longa aqui vira cerco"), humor seco ("Vou só assustar um
caçador e voltar pra comer"), detalhe que o jogador guarda ("Rápido até demais").

O que soa como sistema e sai:

| No vídeo | Problema | Como fica |
|---|---|---|
| "Santa Irene continua sem fechar, do jeito que tem que ser neste arco." | Fala do roteiro | "Santa Irene continua de portas abertas, e cada dia aberta custa mais caro." |
| "O que falta, de novo, é o julgamento do capitão." | Fecha com resumo e empurra o jogador | Termina na pressão: "A lanterna da patrulha já varre a segunda curva." |
| "com a história dos dois bem viva no olhar e sem regressão nenhuma" | Termo de sistema de relação | "com aquele olhar de quem ainda lembra de tudo e não vai deixar passar." |
| "Ponto quatro respirou: nenhum cerco vendido hoje." | Nome de objetivo | "O esconderijo da enseada respira mais um dia." |
| "O Nilo [...] ele mesmo decide não acender nada" / "por decisão própria" | Justifica a autonomia em voz de regra | "O Nilo deixa a manopla apagada e amarra uma boia no cabo." |
| Renji: "Forma leve. Eu sei." / Amélia: "Progresso de verdade" | Termos de treino e de barra de progresso | Renji: "Tô sabendo. Hoje eu só olho o vento." / Amélia: "Assim que se faz. Gelo, cama, e amanhã essa mão te agradece." |
| "sem fruta, sem Impacto, sem barulho" | Nome de técnica como item de lista | "Mãos vazias, sem truque, sem barulho." |

Reescrita completa de um trecho, no tom deste guia:

> A maré vira no meio da conversa. A boia balança pro lado da costa, a marca dos
> três círculos brilha molhada, e um bote sem luz passa longe, rasgando a água
> escura sem parar. A Lina não tira o olho dele.
>
> **LINA:** Ela nem encosta. Lê a marca de longe e some. Da próxima, a gente espera
> onde ela lê.
>
> **TOMÁS:** E a patrulha tá a uma curva. Ou a gente some pelo canal do pescador,
> ou vira manchete de novo.
>
> O caçador conta as notas duas vezes. Na vigia, o Garrick guarda a cara dele pra
> depois.

---

## 8. Palavras

**Cabem sempre:** proa, popa, convés, amurada, cordame, cabo, vante, través, leme,
maré, ressaca, calmaria, enseada, cais, taverna, cartaz de procurado, recompensa,
berries, Ponteiro de Rota, gazeta.

**Nunca na prosa:** multiverso, dimensão, outro universo, ano numérico, CM,
timeskip, HP, XP, nível, rank, estágio, buff, cooldown, porcentagem, "arco", "cena",
"missão" (como item), "objetivo", "progresso", "regressão", "jogador", "sistema",
"motor".

**Gastas, evite repetir:** épico, lendário, misterioso, sombrio, imponente,
"o oceano não perdoa", "um arrepio percorre a espinha".

---

## 9. Checklist antes de entregar uma narração

1. A última frase é imagem ou pressão, não resumo?
2. Algum termo da lista "Nunca na prosa" escapou?
3. Algum número que não sai da boca de um personagem?
4. O capitão fez só o que o jogador escolheu?
5. Cada fala traz informação, opção, custo ou atrito?
6. Aparece algo do mundo andando sem o jogador, e um tripulante sob pressão?
7. O risco de cada caminho ficou claro antes da escolha?
8. O tom bate com o `directorBeat` e com a região?
9. O poder apareceu pela assinatura sensorial antes do nome?
