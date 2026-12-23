# Personagens das obras no mundo único

Complemento de [`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md).
Antes, os personagens das obras existiam só como rumor. **A partir daqui, eles vivem
no mundo**, protagonistas e secundários, cada um ligado a uma região e a um perigo
coerentes com o próprio poder. A auditoria aplica este catálogo no código, junto
com o banco de NPCs do modelo híbrido (Pacote N).

As descrições são minhas e curtas: dizem o papel do personagem **neste** mundo, não
resumem a obra. Não há falas copiadas. A narração mostra o jeito do personagem, sem
citar frases da obra.

## 1. O mar dita o perigo

As regiões, o perigo e os ranks de cada uma estão em
[`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md#1-as-regiões). Em resumo: East Blue é o mar
mais calmo (E a C); West, North e South Blue são calmos (E a B); a Grand Line
(Paraíso) é perigosa (B a S), a Ilha dos Homens-Peixe vai de B a A e as Ilhas do
Céu de B a SS; o Novo Mundo é extremamente perigoso (A a SSS); o Portal do Inferno
(S a SS) e o Inferno (SS a SSS) são mortais.

**Regras de lugar:**

1. Cada personagem tem uma **região-base**. É ali que ele aparece com frequência
   normal.
2. **Fora da região-base, só por evento raro** (seção 3), com motivo claro na
   história. Ele chega, faz o que veio fazer e vai embora. Não fica no East Blue
   para ser o mentor do jogador.
3. Quem é forte demais para um mar calmo e mora nele (ex.: um mestre eremita) está
   **aposentado ou escondido**. Ele não resolve os problemas do jogador.
4. Cada personagem existe numa **única fase da vida**, a do catálogo, e envelhece
   com o relógio do mundo. Não existem duas versões da mesma pessoa.
5. Personagens das obras têm **vontade própria** e não servem o jogador. Podem
   virar aliados, rivais ou inimigos, e podem até entrar na tripulação se a
   história justificar, mas sem atalho.
6. **Raças e mundos de fora não existem.** Não há espaço, outros planetas nem
   Soul Society. Quem vem de lá na obra tem aqui uma **linhagem rara de uma
   ilha**: guerreiros de cauda de uma ilha extinta, um povo verde de ilha isolada,
   espadachins que guiam almas de afogados. O **Inferno existe**, mas como região
   deste mundo, sob o Portal da Fenda Rubra.
7. **Demônios, maldições, apóstolos e homúnculos** são entidades amaldiçoadas
   (`POWER_BODY_RULES.maldito`): espírito fere com vantagem, energia vital e arcano
   ferem em parte, e aço comum só fere se for consagrado.

## 2. Catálogo por universo

Formato: **Personagem** · Classe/Subclasse · afinidade (estágio) · rank ·
região-base · papel no mundo. "Civil" = sem classe, afinidade nem rank.

### 2.1 One Piece: Corsários dos Mares Indomáveis

Os nativos do oceano. O **bando do Chapéu de Palha** existe e segue a própria
jornada (seções 2.1.1 e 4).

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Buggy | Capitão/Carismático | Akuma Paramecia (est. 2) | C | East Blue | Palhaço pirata barulhento que domina vilas costeiras. |
| Kuro | Combatente/Lutador | — | C | East Blue | Ex-pirata escondido como mordomo, planejando um golpe. |
| Don Krieg | Capitão/Brutamontes | — | C | East Blue | Frota grande, coragem pequena; arma até os dentes. |
| Arlong | Capitão/Brutamontes | — (homem-peixe) | B | East Blue (topo) | Homem-peixe vindo da Ilha dos Homens-Peixe; tirano de uma ilha do East Blue. |
| Tashigi | Combatente/Espadachim | Haki (est. 1) | C | Grand Line (entrada) | Sargento que caça espadas famosas das mãos erradas. |
| Smoker | Capitão/Combatente | Akuma Logia (est. 3) + Haki | A | Grand Line | Caçador de piratas da Marinha na porta da Grand Line. |
| Crocodile | Capitão/Estrategista | Akuma Logia (est. 4) | S | Grand Line | Corsário do governo que conspira por um reino do deserto. |
| Enel | Especialista/Tirano | Akuma Logia (est. 4) | S | Ilhas do Céu | Se diz deus de uma ilha do céu e ouve tudo o que se fala nela. |
| Jinbe | Timoneiro/Lutador | — (homem-peixe) + Haki (est. 4) | A | Ilha dos Homens-Peixe | Mestre de caratê de homem-peixe, respeitado nos dois lados da Red Line. |
| Bartholomew Kuma | Especialista/Combatente | Akuma Paramecia (est. 4) | S | Grand Line | Gigante calado que serve ao governo por motivos ocultos. |
| Trafalgar Law | Capitão/Médico | Akuma Paramecia (est. 4) + Haki | S | Grand Line | Cirurgião pirata frio, sempre com um plano longo. |
| Eustass Kid | Capitão/Brutamontes | Akuma Paramecia (est. 4) + Haki | S | Grand Line | Capitão violento que atrai metal e briga. |
| Marco | Médico/Combatente | Akuma Zoan (est. 5) + Haki | SS | Novo Mundo | Médico de uma ilha do Novo Mundo; ave de fogo que regenera. |
| Dracule Mihawk | Combatente/Espadachim | Haki (est. 5) | SSS | Novo Mundo | O maior espadachim; vive sozinho num castelo em ruínas. |
| Monkey D. Garp | Combatente/Lutador | Haki (est. 5) | SSS | Novo Mundo (QG da Marinha) | Vice-almirante lendário que recusa promoção. |
| Shanks | Capitão/Espadachim | Haki (est. 5) | SSS | Novo Mundo | Imperador que evita guerra quando pode. |

#### 2.1.1 O bando do Chapéu de Palha

Decisão do Jhon: o bando existe, é **neutro** com o jogador no começo e cumpre os
**marcos da obra** na ordem (seção 4). Rank e região mudam conforme os marcos; a
tabela mostra o estado **no início do jogo**. Quem ainda não entrou no bando vive
na própria ilha até o marco de entrada.

| Personagem | Classe/Subclasse | Afinidade | Rank inicial | Onde começa | Entra no bando |
|---|---|---|---|---|---|
| Monkey D. Luffy | Capitão/Lutador | Akuma Zoan (borracha, est. 1) + Haki latente | D | East Blue (vila de moinhos) | Funda o bando (marco 1) |
| Roronoa Zoro | Combatente/Espadachim | — (três espadas) | C | East Blue (base da Marinha, preso) | Marco 1 |
| Nami | Navegador/Meteorologista | — | D | East Blue (ilha dominada por Arlong) | Marco 2, de vez no marco 5 |
| Usopp | Combatente/Atirador | — | E | East Blue (vila de Syrup) | Marco 3 |
| Sanji | Cozinheiro/Combatente | — | C | East Blue (restaurante flutuante) | Marco 4 |
| Tony Tony Chopper | Médico/Boticário | Akuma Zoan (est. 1) | D | Grand Line (ilha de inverno) | Marco 9 |
| Nico Robin | Especialista/Arqueóloga | Akuma Paramecia (est. 3) | B | Grand Line (a serviço de Crocodile) | Marco 10 |
| Franky | Carpinteiro Naval/Inventor | — (ciborgue) | B | Grand Line (cidade de estaleiros) | Marco 13 |
| Brook | Músico/Espadachim | Akuma Paramecia (est. 2) | B | Grand Line (navio fantasma na névoa) | Marco 14 |
| Jinbe | Timoneiro/Lutador | — (homem-peixe) + Haki | A | Ilha dos Homens-Peixe | Marco 23 |

**Neutros com o jogador.** Não atacam nem ajudam de graça. A relação muda pelas
escolhas: pode virar amizade, aliança ou rivalidade, nunca inimizade sem motivo
forte (o bando não é vilão).

### 2.2 Naruto: Clãs de Selos & Névoa Costeira

Vilas escondidas em arquipélagos do **North Blue** (névoa) e ilhas de floresta da
Grand Line. Os ninjas mais fortes atuam no Novo Mundo.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Konohamaru Sarutobi | Combatente/Lutador | Chakra (est. 1) | E | North Blue | Aprendiz barulhento de uma vila de selos. |
| Haku | Vigia/Infiltrador | Chakra (est. 2, gelo) | C | North Blue | Fiel a um único mestre; agulhas e espelhos de gelo. |
| Zabuza Momochi | Combatente/Espadachim | Chakra (est. 3, água) | B | North Blue | Espadachim desertor da névoa, mercenário caro. |
| Iruka Umino | Especialista/Professor | Chakra (est. 2) | D | North Blue | Professor de academia que protege os órfãos da vila. |
| Hinata Hyuga | Combatente/Lutador | Chakra (est. 3) | B | Grand Line | Herdeira tímida de um clã de olhos que veem o chakra. |
| Rock Lee | Combatente/Lutador | Chakra (est. 3, só corpo) | B | Grand Line | Não molda chakra; vence por treino e portões do corpo. |
| Shikamaru Nara | Especialista/Estrategista | Chakra (est. 3, sombras) | B | Grand Line | Estrategista preguiçoso que prende inimigos na sombra. |
| Kakashi Hatake | Capitão/Estrategista | Chakra (est. 4, raio) | S | Grand Line | Mestre de equipe que copia técnicas alheias. |
| Might Guy | Combatente/Lutador | Chakra (est. 4) | S | Grand Line | Lutador de corpo puro, rival eterno de Kakashi. |
| Gaara | Capitão/Combatente | Chakra (est. 4, areia) | S | Grand Line | Líder de uma ilha de deserto que controla a areia. |
| Kisame Hoshigaki | Combatente/Espadachim | Chakra (est. 4, água) | S | Novo Mundo | Espadachim de espada que devora chakra. |
| Jiraiya | Especialista/Espião | Chakra (est. 5, sábio) | SS | Novo Mundo | Sábio errante que espiona organizações e escreve livros. |
| Orochimaru | Especialista/Cientista | Chakra (est. 5) | SS | Novo Mundo | Cientista renegado que busca imortalidade. |
| Itachi Uchiha | Vigia/Infiltrador | Chakra (est. 5, fogo, ilusões) | SS | Novo Mundo | Membro de uma organização secreta; esconde a verdade. |
| Sasuke Uchiha | Combatente/Espadachim | Chakra (est. 5, fogo e raio) | SS | Novo Mundo | Vingador solitário com olhos de clã. |
| Naruto Uzumaki | Capitão/Lutador | Chakra (est. 5, sábio) | SSS | Novo Mundo | Herói de uma vila com uma fera selada dentro de si. |

### 2.3 Jujutsu Kaisen: Conventos de Barreiras & Votos

Escolas de feitiçaria em cidades portuárias onde o medo acumula maldições.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Nobara Kugisaki | Combatente/Duelista | Energia Amaldiçoada (est. 2) | C | West Blue | Estudante de interior; martelo, pregos e boneco de palha. |
| Panda | Combatente/Brutamontes | — (corpo amaldiçoado) | C | West Blue | Corpo feito por feitiçaria que pensa e sente. |
| Yuji Itadori | Combatente/Lutador | Energia Amaldiçoada (est. 3) | B | Grand Line | Jovem forte demais que carrega um rei amaldiçoado dentro de si. |
| Megumi Fushiguro | Especialista/Invocador | Energia Amaldiçoada (est. 3, sombras) | B | Grand Line | Invoca feras de sombra; sério e protetor. |
| Kento Nanami | Combatente/Duelista | Energia Amaldiçoada (est. 4) | A | Grand Line | Ex-funcionário de escritório; luta por hora marcada. |
| Aoi Todo | Combatente/Lutador | Energia Amaldiçoada (est. 4) | A | Grand Line | Lutador excêntrico que troca de lugar com um bater de palmas. |
| Maki Zenin | Combatente/Lanceira | — (restrição celestial) | A | Grand Line | Nasceu sem energia; compensa com corpo e armas amaldiçoadas. |
| Mahito | Combatente (maldição) | Energia Amaldiçoada (est. 4) | S | Grand Line | Maldição que remodela a carne de quem toca. |
| Toji Fushiguro | Vigia/Caçador | — (restrição celestial) | S | Grand Line | Assassino de aluguel sem energia, que caça feiticeiros. |
| Yuta Okkotsu | Combatente/Espadachim | Energia Amaldiçoada (est. 5) | SS | Novo Mundo | Feiticeiro de reserva enorme, assombrado por uma amiga. |
| Satoru Gojo | Especialista/Professor | Energia Amaldiçoada (est. 5) | SSS | Novo Mundo | O feiticeiro mais forte; ninguém consegue tocá-lo. |
| Ryomen Sukuna | — (maldição) | Energia Amaldiçoada (est. 5) | SSS | Inferno (selado) | Rei das maldições; o corpo está selado no Inferno e os dedos, espalhados pelo mundo. |

### 2.4 Black Clover: Reinos de Grimórios & Torres

Reinos de ilha continental na Grand Line, com esquadrões de cavaleiros-magos.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Charmy Pappitson | Cozinheiro/Combatente | Mana (est. 2, algodão) | C | South Blue | Cozinheira faminta que cria comida com magia. |
| Finral Roulacase | Timoneiro/Abordador | Mana (est. 2, espaço) | C | West Blue | Abre portais curtos; foge de briga e corre atrás de romance. |
| Magna Swing | Combatente/Brutamontes | Mana (est. 2, fogo) | C | West Blue | Plebeu esquentado de bastão de fogo. |
| Luck Voltia | Combatente/Lutador | Mana (est. 3, raio) | B | Grand Line | Ri enquanto luta; quer sempre o rival mais forte. |
| Noelle Silva | Combatente/Arcano | Mana (est. 3, água) | B | Grand Line | Nobre desprezada pela família que aprende a controlar o poder. |
| Vanessa Enoteca | Especialista/Tecelã | Mana (est. 3, fios) | B | Grand Line | Bruxa de fios que mexe no destino de perto. |
| Yuno | Combatente/Espadachim | Mana (est. 4, vento) | S | Grand Line | Órfão prodígio do vento; rival do Asta. |
| Asta | Combatente/Espadachim | Mana (Anti-Magia, est. 4) | S | Grand Line | Sem mana nenhuma; corta feitiços com espadas negras. |
| Mereoleona Vermillion | Combatente/Lutador | Mana (est. 4, fogo) | S | Grand Line | Nobre selvagem que treina na selva vulcânica. |
| Yami Sukehiro | Capitão/Espadachim | Mana (est. 5, trevas) | SS | Grand Line | Capitão do esquadrão mais bagunçado e mais leal. |
| Julius Novachrono | Capitão/Diplomata | Mana (est. 5, tempo) | SS | Grand Line | Rei-mago curioso por toda magia nova. |

### 2.5 Bleach: Dojôs da Lâmina Espiritual

Ordens de espadachins que guiam as almas de afogados e mortos do mar. Não há
Soul Society: o "outro lado" é um mistério religioso, não um lugar visitável.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Ikkaku Madarame | Combatente/Lanceiro | Reiatsu (est. 3) | B | Grand Line | Ama brigar; esconde a força real para lutar mais. |
| Uryu Ishida | Combatente/Arqueiro | Reiatsu (est. 3, arco) | B | Grand Line | Último de uma linhagem de arqueiros espirituais. |
| Orihime Inoue | Médico/Curandeiro | Reiatsu (est. 3) | B | Grand Line | Cura recusando que o ferimento tenha acontecido. |
| Rukia Kuchiki | Combatente/Espadachim | Reiatsu (est. 4, gelo) | A | Grand Line | Espadachim de lâmina de gelo, nobre por adoção. |
| Renji Abarai | Combatente/Espadachim | Reiatsu (est. 4) | A | Grand Line | Lâmina de serpente; veio das ruas. |
| Toshiro Hitsugaya | Capitão/Espadachim | Reiatsu (est. 4, gelo) | S | Grand Line | O capitão mais jovem; dragão de gelo. |
| Yoruichi Shihoin | Vigia/Infiltrador | Reiatsu (est. 4) | S | Grand Line | A mais rápida; vive disfarçada de gato. |
| Byakuya Kuchiki | Capitão/Espadachim | Reiatsu (est. 5) | SS | Novo Mundo | Nobre frio de lâmina feita de mil pétalas. |
| Kenpachi Zaraki | Capitão/Brutamontes | Reiatsu (est. 5) | SS | Novo Mundo | Vive pela luta; se segura para ela durar. |
| Kisuke Urahara | Inventor/Cientista | Reiatsu (est. 5) | SS | East Blue (escondido) | Gênio exilado com loja de quinquilharias; nunca diz tudo. |
| Ichigo Kurosaki | Combatente/Espadachim | Reiatsu (est. 5) | SS | Novo Mundo | Protetor teimoso com poder misturado de várias linhagens. |
| Sosuke Aizen | Especialista/Estrategista | Reiatsu (est. 5, ilusão) | SSS | Inferno (selado) | Traidor brilhante, preso nas profundezas, mas que ainda mexe peças. |

### 2.6 Hunter x Hunter: Guildas de Caçadores & Contratos

Guildas em portos neutros; a licença de caçador abre portas em qualquer mar.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Leorio Paradinight | Médico/Combatente | Nen (est. 2) | C | West Blue | Quer ser médico de graça para quem não pode pagar. |
| Wing | Especialista/Professor | Nen (est. 3) | B | West Blue | Mestre de Nen que ensina com paciência e severidade. |
| Gon Freecss | Combatente/Lutador | Nen (est. 3) | B | Grand Line | Garoto de ilha procurando o pai caçador. |
| Killua Zoldyck | Vigia/Infiltrador | Nen (est. 4, raio) | A | Grand Line | Herdeiro fugido de uma família de assassinos. |
| Kurapika | Especialista/Caçador | Nen (est. 4, correntes) | A | Grand Line | Último de um clã; caça quem roubou os olhos do seu povo. |
| Feitan Portor | Combatente/Lutador | Nen (est. 4) | A | Grand Line | Torturador da Trupe Fantasma; quanto mais apanha, pior fica. |
| Biscuit Krueger | Especialista/Professor | Nen (est. 4) | S | Grand Line | Mestra que parece criança; caçadora de joias. |
| Hisoka Morow | Combatente/Duelista | Nen (est. 4) | S | Grand Line | Mágico que caça lutadores fortes por diversão. |
| Silva Zoldyck | Vigia/Assassino | Nen (est. 5) | SS | Novo Mundo | Chefe da família de assassinos, numa montanha murada. |
| Chrollo Lucilfer | Capitão/Ladrão | Nen (est. 5, livro) | SS | Novo Mundo | Líder da Trupe Fantasma; rouba habilidades. |
| Ging Freecss | Especialista/Arqueólogo | Nen (est. 5) | SS | Novo Mundo | Caçador lendário que some quando é procurado. |
| Isaac Netero | Especialista/Mestre | Nen (est. 5) | SSS | Novo Mundo | Velho presidente das guildas, mais rápido que a oração. |

### 2.7 Demon Slayer: Serras da Respiração & Forja Solar

Serras vulcânicas do **South Blue** e da Grand Line. Demônios são entidades
amaldiçoadas que só saem à noite e morrem ao sol.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Hotaru Haganezuka | Civil | — | — | South Blue | Ferreiro de lâminas solares; furioso com quem quebra espada. |
| Nezuko Kamado | — (demônio) | Energia Amaldiçoada (est. 2) | C | South Blue | Demônio que não come gente e protege o irmão. |
| Sakonji Urokodaki | Especialista/Professor | Respiração (est. 4, água) | B | South Blue (aposentado) | Mestre mascarado que treina órfãos numa montanha. |
| Tanjiro Kamado | Combatente/Espadachim | Respiração (est. 3, água e sol) | B | South Blue | Caçador gentil de olfato apurado; busca a cura da irmã. |
| Zenitsu Agatsuma | Combatente/Espadachim | Respiração (est. 3, trovão) | B | South Blue | Medroso acordado, relâmpago dormindo. |
| Inosuke Hashibira | Combatente/Brutamontes | Respiração (est. 3, fera) | B | Grand Line | Criado por javalis; duas lâminas serrilhadas. |
| Kanao Tsuyuri | Combatente/Espadachim | Respiração (est. 3, flor) | B | Grand Line | Decide tudo jogando moeda até aprender a escolher. |
| Shinobu Kocho | Médico/Boticário | Respiração (est. 4, inseto) | A | Grand Line | Fraca para cortar cabeças; mata com veneno. |
| Giyu Tomioka | Combatente/Espadachim | Respiração (est. 4, água) | S | Grand Line | Pilar calado que acha que não merece o posto. |
| Kyojuro Rengoku | Combatente/Espadachim | Respiração (est. 4, chama) | S | Grand Line | Pilar caloroso que protege todos a qualquer custo. |
| Tengen Uzui | Combatente/Espadachim | Respiração (est. 4, som) | S | Grand Line | Ex-shinobi espalhafatoso de lâminas duplas. |
| Muichiro Tokito | Combatente/Espadachim | Respiração (est. 4, névoa) | S | Grand Line | Prodígio que esquece tudo e luta como névoa. |
| Akaza | — (demônio) | Energia Amaldiçoada (est. 5) | SS | Novo Mundo | Demônio lutador que despreza os fracos. |
| Gyomei Himejima | Combatente/Brutamontes | Respiração (est. 5, pedra) | SS | Novo Mundo | Monge cego e gigante, o mais forte dos pilares. |
| Muzan Kibutsuji | — (demônio) | Energia Amaldiçoada (est. 5) | SSS | Novo Mundo | Primeiro demônio; se esconde entre humanos e teme o sol. |

### 2.8 Dragon Ball: Ilhas-Templo de Disciplina & Ki

Ilhas-templo e torneios. **Sem espaço**: saiyajins são uma linhagem rara de uma
ilha extinta, de cabelo espetado e cauda; namekuseijins são um povo verde de uma
ilha isolada.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Mr. Satan | Civil (lutador de palco) | — | — | East Blue | Campeão de torneio famoso que nunca enfrentou ninguém forte. |
| Bulma | Civil (Inventora) | — | — | East Blue | Gênia de engenhocas de uma família rica. |
| Yamcha | Combatente/Lutador | Ki (est. 2) | C | East Blue | Ex-bandido do deserto; luta bem, perde na hora errada. |
| Videl | Combatente/Lutador | Ki (est. 2) | C | East Blue | Filha do campeão; justiceira de cidade. |
| Mestre Kame (Roshi) | Especialista/Mestre | Ki (est. 5) | S | East Blue (aposentado) | Eremita velho numa ilhota; só luta se o mundo pedir. |
| Kuririn | Combatente/Lutador | Ki (est. 4) | A | Grand Line | Monge baixinho e leal, cheio de truques. |
| Tenshinhan | Combatente/Lutador | Ki (est. 4) | A | Grand Line | Disciplina rígida e terceiro olho. |
| Piccolo | Especialista/Mestre | Ki (est. 5) | SS | Ilhas do Céu | Do povo verde; regenera membros e treina guerreiros. |
| Gohan | Combatente/Lutador | Ki (est. 5) | SS | Novo Mundo | Prefere estudar; poder enorme quando os seus correm perigo. |
| Vegeta | Capitão/Lutador | Ki (est. 5) | SSS | Novo Mundo | Príncipe da linhagem extinta; orgulho maior que o mar. |
| Goku | Combatente/Lutador | Ki (est. 5) | SSS | Novo Mundo | Lutador ingênuo que vive para achar alguém mais forte. |

### 2.9 Berserk: Fortalezas do Ferro Negro & Sobrevivência

Ilhas de guerra eterna no **North Blue** e na Grand Line. Apóstolos são entidades
amaldiçoadas.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Godot | Civil (ferreiro) | — | — | North Blue | Ferreiro velho numa mina abandonada; forja aço que ninguém levanta. |
| Rickert | Inventor/Armeiro | — | D | North Blue | Aprendiz de ferreiro, engenhoso com mecanismos. |
| Pippin | Combatente/Brutamontes | Vontade de Ferro (est. 2) | C | North Blue | Gigante calado, mineiro antes de mercenário. |
| Judeau | Vigia/Atirador | Vontade de Ferro (est. 2, facas) | C | North Blue | Mercenário esperto de facas de arremesso. |
| Casca | Combatente/Espadachim | Vontade de Ferro (est. 3) | B | North Blue | Comandante de tropa mercenária; firme e leal. |
| Serpico | Combatente/Espadachim | Vontade de Ferro (est. 3) | A | Grand Line | Esgrimista irônico com espada e capa de vento. |
| Griffith | Capitão/Estrategista | Vontade de Ferro (est. 4) | S | Grand Line | Líder carismático de mercenários, com sonho de reino. |
| Guts | Combatente/Brutamontes | Vontade de Ferro (est. 4) | S | Grand Line | Espadachim de espada enorme e braço de ferro; não cede. |
| Nosferatu Zodd | — (apóstolo) | Energia Amaldiçoada (est. 5) | SS | Inferno (sobe pelo Portal) | Fera imortal que busca a luta perfeita. |
| Cavaleiro da Caveira | Especialista/Guardião | — (mistério) | SSS | Novo Mundo | Figura antiga que aparece quando apóstolos se movem. |

### 2.10 Fullmetal Alchemist: Oficinas da Troca Equivalente

Ilhas mineiras e cidades de engenharia, sobretudo no **South Blue**. Homúnculos
são entidades amaldiçoadas criadas por alquimia proibida.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Winry Rockbell | Civil (mecânica de próteses) | — | — | South Blue | Faz membros mecânicos; bate com chave inglesa em quem os quebra. |
| Maes Hughes | Especialista/Investigador | — | C | Grand Line | Oficial investigador que fala da filha o tempo todo. |
| Riza Hawkeye | Combatente/Atirador | — | A | Grand Line | Atiradora de elite; guarda o segredo do Mustang. |
| Alphonse Elric | Combatente/Lutador | Alquimia (est. 4) | A | South Blue | Alma presa numa armadura vazia: a exceção nascida do tabu. |
| Edward Elric | Inventor/Alquimista | Alquimia (est. 4) | A | South Blue | Alquimista jovem de braço mecânico que busca reparar um erro. |
| Alex Louis Armstrong | Combatente/Brutamontes | Alquimia (est. 4) | A | Grand Line | Alquimista de punhos e músculos; chora com facilidade. |
| Izumi Curtis | Cozinheiro/Combatente | Alquimia (est. 4) | S | South Blue | Dona de açougue e mestra severa dos irmãos Elric. |
| Scar | Combatente/Lutador | Alquimia (est. 4, só destruir) | S | Grand Line | Sobrevivente de um massacre que caça alquimistas. |
| Roy Mustang | Capitão/Estrategista | Alquimia (est. 4, fogo) | S | Grand Line | Coronel de fogo com ambição de mudar o governo. |
| Greed | — (homúnculo) | Alquimia (est. 4, pele de carbono) | S | Grand Line | Homúnculo que quer tudo e cuida dos seus. |
| King Bradley | Capitão/Espadachim | — (homúnculo, olho) | SS | Novo Mundo | Líder militar que prevê cada golpe. |
| Van Hohenheim | Especialista/Errante | Alquimia (est. 5) | SSS | Novo Mundo | Andarilho imortal; guarda séculos de culpa. |

### 2.11 X-Men / Marvel: Atóis dos Despertos & Linhagem Rara

Atóis onde o gene desperta. Um dom por personagem, como na obra.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Jubileu | Combatente/Lutador | Fator Mutante (est. 1, fogos) | D | East Blue | Garota de rua que solta faíscas coloridas. |
| Kitty Pryde | Vigia/Infiltrador | Fator Mutante (est. 3, atravessar) | B | Grand Line | Atravessa paredes e cascos de navio. |
| Homem de Gelo (Bobby Drake) | Combatente/Duelista | Fator Mutante (est. 3, gelo) | B | Grand Line | Brincalhão que congela pontes sobre o mar. |
| Ciclope (Scott Summers) | Capitão/Atirador | Fator Mutante (est. 4, rajada óptica) | A | Grand Line | Líder de campo; nunca tira o visor. |
| Vampira (Rogue) | Combatente/Lutador | Fator Mutante (est. 4, absorver) | A | Grand Line | Absorve poder e memória pelo toque; vive de luvas. |
| Noturno (Kurt Wagner) | Vigia/Infiltrador | Fator Mutante (est. 4, teleporte) | A | Grand Line | Acrobata azul de fé profunda; some num estalo. |
| Colossus | Combatente/Brutamontes | Fator Mutante (est. 4, pele de aço) | A | Grand Line | Gigante gentil de pele metálica. |
| Gambit | Combatente/Atirador | Fator Mutante (est. 4, carga) | A | Grand Line | Ladrão de cartas carregadas de energia. |
| Mística | Vigia/Infiltrador | Fator Mutante (est. 4, forma) | A | Grand Line | Muda de rosto; espiã de causas próprias. |
| Dentes de Sabre | Combatente/Brutamontes | Fator Mutante (est. 4, fera) | A | Grand Line | Caçador selvagem, rival de Logan. |
| Tempestade (Ororo) | Navegador/Meteorologista | Fator Mutante (est. 4, clima) | S | Grand Line | Comanda ventos e raios; respeitada por marinheiros. |
| Logan (Wolverine) | Vigia/Caçador | Fator Mutante (est. 4, cura e garras) | S | Grand Line | Sobrevivente velho de garras e memória quebrada. |
| Jean Grey | Médico/Telepata | Fator Mutante (est. 5, mente) | SS | Novo Mundo | Telepata poderosa que guarda uma força que assusta. |
| Charles Xavier | Especialista/Professor | Fator Mutante (est. 5, mente) | SS | Novo Mundo | Fundou um refúgio para jovens despertos. |
| Magneto | Capitão/Estrategista | Fator Mutante (est. 5, metal) | SSS | Novo Mundo | Domina o metal; quer os despertos acima de todos. |

### 2.12 DC / Vertigo: Portos de Detetives & Cartéis Sombrios

Cidades portuárias de neblina e crime. Sem alienígenas nem deuses vindos de fora: só preparo,
crime e, nos becos, ocultismo de pacto.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Alfred Pennyworth | Civil (mordomo) | — | — | West Blue | Mordomo que sabe costurar ferida e guardar segredo. |
| Oswald Cobblepot (Pinguim) | Civil (chefe do crime) | — | — | West Blue | Dono de clube e de metade dos contrabandos do porto. |
| Jim Gordon | Combatente/Duelista | — | C | West Blue | O único guarda honesto do porto. |
| Harley Quinn | Combatente/Brutamontes | Arsenal (est. 2) | C | West Blue | Ex-médica que virou caos com marreta. |
| Coringa | Especialista/Sabotador | Arsenal (est. 3) | B | West Blue | Sem poder nenhum; só caos, venenos e planos sem sentido. |
| Selina Kyle (Mulher-Gato) | Vigia/Ladra | Arsenal (est. 3) | B | West Blue | Ladra de telhados com código próprio. |
| Dick Grayson | Combatente/Acrobata | Arsenal (est. 4) | A | Grand Line | Ex-acrobata de circo que virou justiceiro. |
| Arqueiro Verde (Oliver Queen) | Combatente/Arqueiro | Arsenal (est. 4) | A | Grand Line | Nobre falido de ilha que caça o crime de arco. |
| John Constantine | Especialista/Exorcista | Arsenal (est. 4, ocultismo) | A | West Blue | Ocultista cínico que sempre deixa alguém pagar a conta. |
| Exterminador (Slade Wilson) | Combatente/Mercenário | Arsenal (est. 4) | S | Grand Line | Mercenário com corpo alterado por soro de guerra. |
| Bruce Wayne (Batman) | Vigia/Detetive | Arsenal (est. 5) | SS | West Blue | Herdeiro rico que caça o crime à noite com plano para tudo. |

> Batman mora num mar calmo, mas é SS: a regra 3 vale. Ele age só no crime da
> própria cidade e não resolve a história do jogador.

## 3. Aparições raras fora da região (eventos)

Uma figura de rank alto **pode** aparecer num mar mais calmo, mas só por evento.
Regras:

- **Raridade:** no máximo um evento desses por arco, e nunca dois seguidos.
- **Motivo próprio:** ela vem atrás de algo dela (uma pessoa, um objeto, uma
  dívida, um rastro). O jogador só cruza o caminho.
- **Duração curta:** de uma a três cenas. Depois ela vai embora, com ou sem o que
  veio buscar.
- **Sem resgate:** ela não salva o jogador. Se ajudar, é porque isso servia ao
  objetivo dela, e cobra depois.
- **Consequência:** o mundo lembra. Manchete, boato e medo no porto.

Exemplos prontos:

| Evento | Quem | Onde | O que busca |
|---|---|---|---|
| A névoa que fala | Itachi Uchiha | East Blue | Um pergaminho de selo vendido por engano num mercado de vila. |
| O espadachim entediado | Dracule Mihawk | East Blue | Um boato de espadachim forte; desiste se ninguém for. |
| Visita ao neto | Monkey D. Garp | East Blue | Ir para a vila natal; parte de uma base da Marinha no caminho. |
| A loja que não existia | Kisuke Urahara | East Blue | Esconder um objeto perigoso longe dos poderosos. |
| A família pede um alvo | Killua e Silva Zoldyck | West Blue | Um contrato de assassinato num nobre local. |
| Relíquia do rei | Dedo de Sukuna (objeto) | South Blue | Um feiticeiro do Grand Line vem atrás dela; maldições crescem no porto. |
| O torneio da ilhota | Goku | East Blue | Um torneio pequeno onde ouviu falar de "alguém forte". |
| O apóstolo à deriva | Nosferatu Zodd | North Blue (subiu pelo Portal) | Um guerreiro de nome; deixa um rastro de navios afundados. |
| Pedra vermelha | Van Hohenheim | South Blue | Restos de alquimia proibida numa mina. |
| A ave que cura | Marco | Grand Line (entrada) | Remédio raro para a sua ilha. |
| Caça ao desperto | Dentes de Sabre | East Blue | Uma criança cujo gene acabou de despertar. |
| O homem do sobretudo | John Constantine | East Blue | Desfazer um pacto que um pescador fez com o mar. |

## 4. Os marcos do Chapéu de Palha

O bando cumpre estes marcos **em ordem**, como na obra. Cada marco é um evento do
mundo com lugar e resultado central fixos. Eles avançam pelo relógio do mundo e
pela distância percorrida pelo bando, nunca pelo jogador. Se o jogador não estiver
lá, o marco acontece igual e vira manchete, boato e mudança no mapa.

**Era única, sem timeskip.** Depois da guerra no QG da Marinha (marco 18), o bando
se separa e cada um treina longe dos outros. Isso dura muitos dias no relógio do
mundo, sem salto de anos. Quando o treino termina, eles se reúnem no arquipélago
dos mangues (marco 19).

| # | Marco | Região | Resultado central | Quem muda de estado |
|---|---|---|---|---|
| 1 | O garoto de borracha zarpa | East Blue | Luffy sai da vila natal e liberta Zoro de uma base da Marinha corrupta. | Luffy, Zoro, capitão da base |
| 2 | A cidade do palhaço | East Blue | Buggy é derrotado; Nami acompanha o bando por interesse. | Buggy, Nami |
| 3 | O mordomo pirata | East Blue | O plano de Kuro contra a vila falha; Usopp entra e o bando ganha o primeiro navio. | Kuro, Usopp |
| 4 | O restaurante no mar | East Blue | Don Krieg cai; Mihawk vence Zoro sem matá-lo; Sanji entra. | Don Krieg, Sanji, Zoro (ferido) |
| 5 | A ilha libertada | East Blue | Arlong cai e a ilha da Nami fica livre; ela entra de vez. | Arlong, Nami, primeira recompensa do Luffy |
| 6 | A cidade da execução | Grand Line (entrada) | Luffy escapa de Smoker e da execução; o bando entra na Grand Line. | Smoker passa a caçar o bando |
| 7 | A baleia e a cidade dos caçadores | Grand Line | Passam pela montanha das correntes; a cidade de caçadores de recompensa cai. | — |
| 8 | A ilha dos gigantes | Grand Line | Dois gigantes duelam há gerações; agentes de Crocodile atacam. | — |
| 9 | O reino de inverno | Grand Line | Um tirano é deposto; Chopper entra. | Chopper |
| 10 | O reino do deserto | Grand Line | Crocodile é derrotado e a guerra civil termina; Robin entra. | Crocodile (preso), Robin |
| 11 | A cidade do mentiroso | Grand Line | Briga com um bando violento; pistas da ilha no céu. | — |
| 12 | A ilha no céu | Ilhas do Céu | Enel cai; os povos do céu ficam em paz. | Enel |
| 13 | A cidade dos estaleiros e a ilha judicial | Grand Line | O bando enfrenta o governo para resgatar Robin; Franky entra; o navio novo nasce. | Robin, Franky, guerra declarada ao governo |
| 14 | O navio fantasma | Grand Line | Um senhor da guerra que rouba sombras cai; Brook entra; Kuma aparece. | Brook |
| 15 | O arquipélago dos mangues | Grand Line | Luffy agride um nobre do mundo; Kuma separa o bando. | Todo o bando separado |
| 16 | A ilha das guerreiras | Calm Belt | Luffy passa pela ilha da imperatriz pirata a caminho da prisão. | — |
| 17 | A prisão submarina | Grand Line (prisão) | Luffy invade a grande prisão para salvar o irmão; fuga em massa. | Vários presos soltos |
| 18 | A guerra no QG da Marinha | Grand Line (QG) | Guerra total entre Marinha e um imperador; o irmão do Luffy morre. | Mundo inteiro (manchete máxima) |
| 19 | O reencontro | Grand Line | Depois do treino, o bando se reúne mais forte e parte. | Ranks do bando sobem |
| 20 | A ilha dos homens-peixe | Ilha dos Homens-Peixe | Golpe de homens-peixe radicais é derrotado. | — |
| 21 | A ilha meio fogo meio gelo | Novo Mundo | Aliança com Law contra um laboratório; Jinbe se aproxima do bando. | Law (aliado do bando), Jinbe |
| 22 | O reino dos brinquedos | Novo Mundo | O rei das cordas que manipula o reino cai. | Reino liberto |
| 23 | O reino dos doces | Novo Mundo | Fuga do território de uma imperatriz; Jinbe entra de vez. | Jinbe |
| 24 | O país dos samurais | Novo Mundo | Aliança grande derruba um imperador e liberta o país. | Luffy vira imperador |

Depois do marco 24 a jornada do bando fica **aberta**: o narrador decide os
próximos passos pela situação do mundo.

### Como o jogador participa

1. **Estar no lugar.** Se o jogador estiver na ilha quando o marco começar, ele
   pode entrar na história como terceiro lado: ajudar, atrapalhar, lucrar ou só
   assistir. O resultado central do marco não muda; o que muda é o custo, quem se
   fere, quem fica devendo favor e a fama do jogador.
2. **Ser convidado.** Se o bando for **aliado** do jogador, Luffy pode chamar o
   jogador para um marco que ainda vai acontecer. O convite chega por mensagem,
   encontro ou boato, com lugar e prazo. Aceitar leva o jogador até lá; recusar
   não piora a relação.
3. **Organização.** No máximo um marco do bando por arco do jogador fica ativo ao
   mesmo tempo. O narrador avisa antes por manchete ou boato ("um bando novo está
   indo para o reino do deserto"), para o jogador decidir se vai.
4. **Nunca ocupar o lugar do Luffy.** O jogador não derrota o vilão do marco no
   lugar do Luffy nem rouba a entrada de um membro do bando.
5. **Efeitos no mundo.** Cada marco atualiza os personagens envolvidos (preso,
   derrotado, liberto, aliado), as ilhas (livres, em guerra) e as recompensas do
   bando. Esses estados valem para todo o resto do jogo.

## 5. Como isso entra no jogo

**Todos os personagens originais do jogo continuam.** Kaelen, Tavio, Sora, Mina,
Hiro, os 10 bandos rivais, os NPCs do mundo e os antagonistas convivem com os
personagens das obras, sem substituição.

1. Cada personagem vira entrada do **banco de NPCs** com: `origin: 'Canônico'`,
   tradição, Classe/Subclasse, afinidade e estágio, rank, região-base e um gancho.
2. A narração puxa do banco quem **mora** na região e combina com a cena. Quem é de
   outra região só entra por evento (seção 3).
3. A entrada de rumor vira **real** quando o jogador encontra o personagem. A
   partir daí ele é lembrado (`lastSeenDay`, `memoryNote`) como qualquer NPC.
4. `CANON_CORE_CHARACTERS` e `fig-*` são absorvidos por este catálogo, sem
   entradas duplicadas.
5. Personagens das obras não mudam as regras de poder: seguem a natureza da
   energia, as anulações nomeadas e os estágios do documento principal.

Fontes: as mesmas wikis listadas em
[`doze-universos-e-tripulacao.md`](/docs/lore/codex/mundo/doze-universos-e-tripulacao.md#9-fontes-consultadas).
As obras pertencem a seus autores; aqui há só nomes e papéis resumidos com palavras
próprias.
