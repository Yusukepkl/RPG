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
[`mapa-e-ilhas.md`](/docs/lore/codex/ilhas/mapa-e-ilhas.md#1-as-regiões). Em resumo: Mar do Leste é o mar
mais calmo (E a C); West, North e Mar do Sul são calmos (E a B); a Grande Linha
(Paraíso) é perigosa (B a S), a Ilha dos Homens-Peixe vai de B a A e as Ilhas do
Céu de B a SS; o Novo Mundo é extremamente perigoso (A a SSS); o Portal do Inferno
(S a SS) e o Inferno (SS a SSS) são mortais.

**Regras de lugar:**

1. Cada personagem tem uma **região-base**. É ali que ele aparece com frequência
   normal.
2. **Fora da região-base, só por evento raro** (seção 3), com motivo claro na
   história. Ele chega, faz o que veio fazer e vai embora. Não fica no Mar do Leste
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
| Félix Palheta | Capitão/Carismático | Akuma Paramecia (est. 2) | C | Mar do Leste | Palhaço pirata barulhento que domina vilas costeiras. |
| Osvaldo Pena | Combatente/Lutador | — | C | Mar do Leste | Ex-pirata escondido como mordomo, planejando um golpe. |
| Baltazar Ferro | Capitão/Brutamontes | — | C | Mar do Leste | Frota grande, coragem pequena; arma até os dentes. |
| Ramiro Salema | Capitão/Brutamontes | — (homem-peixe) | B | Mar do Leste (topo) | Homem-peixe vindo da Ilha dos Homens-Peixe; tirano de uma ilha do Mar do Leste. |
| Berenice Lacerda | Combatente/Espadachim | Haki (est. 1) | C | Grande Linha (entrada) | Sargento que caça espadas famosas das mãos erradas. |
| Álvaro Trindade | Capitão/Combatente | Akuma Logia (est. 3) + Haki | A | Grande Linha | Caçador de piratas da Marinha na porta da Grande Linha. |
| Severino Maltez | Capitão/Estrategista | Akuma Logia (est. 4) | S | Grande Linha | Corsário do governo que conspira por um reino do deserto. |
| Teobaldo Cordeiro | Especialista/Tirano | Akuma Logia (est. 4) | S | Ilhas do Céu | Se diz deus de uma ilha do céu e ouve tudo o que se fala nela. |
| Damião Sarmento | Timoneiro/Lutador | — (homem-peixe) + Haki (est. 4) | A | Ilha dos Homens-Peixe | Mestre de caratê de homem-peixe, respeitado nos dois lados da Linha Vermelha. |
| Hermínio Galvão | Especialista/Combatente | Akuma Paramecia (est. 4) | S | Grande Linha | Gigante calado que serve ao governo por motivos ocultos. |
| Lúcio Alencar | Capitão/Médico | Akuma Paramecia (est. 4) + Haki | S | Grande Linha | Cirurgião pirata frio, sempre com um plano longo. |
| Cássio Ventura | Capitão/Brutamontes | Akuma Paramecia (est. 4) + Haki | S | Grande Linha | Capitão violento que atrai metal e briga. |
| Marco | Médico/Combatente | Akuma Zoan (est. 5) + Haki | SS | Novo Mundo | Médico de uma ilha do Novo Mundo; ave de fogo que regenera. |
| Dante Vasconcelos | Combatente/Espadachim | Haki (est. 5) | SSS | Novo Mundo | O maior espadachim; vive sozinho num castelo em ruínas. |
| Aníbal Fagundes | Combatente/Lutador | Haki (est. 5) | SSS | Novo Mundo (QG da Marinha) | Vice-almirante lendário que recusa promoção. |
| Rafael Monteiro | Capitão/Espadachim | Haki (est. 5) | SSS | Novo Mundo | Imperador que evita guerra quando pode. |

#### 2.1.1 O bando do Chapéu de Palha

Decisão do Jhon: o bando existe, é **neutro** com o jogador no começo e cumpre os
**marcos da obra** na ordem (seção 4). Rank e região mudam conforme os marcos; a
tabela mostra o estado **no início do jogo**. Quem ainda não entrou no bando vive
na própria ilha até o marco de entrada.

| Personagem | Classe/Subclasse | Afinidade | Rank inicial | Onde começa | Entra no bando |
|---|---|---|---|---|---|
| Mateus Fagundes | Capitão/Lutador | Akuma Zoan (borracha, est. 1) + Haki latente | D | Mar do Leste (vila de moinhos) | Funda o bando (marco 1) |
| Tobias Caldas | Combatente/Espadachim | — (três espadas) | C | Mar do Leste (base da Marinha, preso) | Marco 1 |
| Nami | Navegador/Meteorologista | — | D | Mar do Leste (ilha dominada por Ramiro Salema) | Marco 2, de vez no marco 5 |
| Bartolomeu Teles | Combatente/Atirador | — | E | Mar do Leste (vila do Melaço) | Marco 3 |
| Gael Resende | Cozinheiro/Combatente | — | C | Mar do Leste (restaurante flutuante) | Marco 4 |
| Guto Esteves | Médico/Boticário | Akuma Zoan (est. 1) | D | Grande Linha (ilha de inverno) | Marco 9 |
| Amália Silveira | Especialista/Arqueóloga | Akuma Paramecia (est. 3) | B | Grande Linha (a serviço de Severino Maltez) | Marco 10 |
| Breno Cavalcante | Carpinteiro Naval/Inventor | — (ciborgue) | B | Grande Linha (cidade de estaleiros) | Marco 13 |
| Valério Figueiredo | Músico/Espadachim | Akuma Paramecia (est. 2) | B | Grande Linha (navio fantasma na névoa) | Marco 14 |
| Damião Sarmento | Timoneiro/Lutador | — (homem-peixe) + Haki | A | Ilha dos Homens-Peixe | Marco 23 |

**Neutros com o jogador.** Não atacam nem ajudam de graça. A relação muda pelas
escolhas: pode virar amizade, aliança ou rivalidade, nunca inimizade sem motivo
forte (o bando não é vilão).

### 2.2 Naruto: Clãs de Selos & Névoa Costeira

Vilas escondidas em arquipélagos do **Mar do Norte** (névoa) e ilhas de floresta da
Grande Linha. Os ninjas mais fortes atuam no Novo Mundo.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Taro Kinoshita | Combatente/Lutador | Alento (est. 1) | E | Mar do Norte | Aprendiz barulhento de uma vila de selos. |
| Hanae Tanabe | Vigia/Infiltrador | Alento (est. 2, gelo) | C | Mar do Norte | Fiel a um único mestre; agulhas e espelhos de gelo. |
| Genji Sakuma | Combatente/Espadachim | Alento (est. 3, água) | B | Mar do Norte | Espadachim desertor da névoa, mercenário caro. |
| Fumio Nakano | Especialista/Professor | Alento (est. 2) | D | Mar do Norte | Professor de academia que protege os órfãos da vila. |
| Yumi Morita | Combatente/Lutador | Alento (est. 3) | B | Grande Linha | Herdeira tímida de um clã de olhos que veem o alento. |
| Koji Hayakawa | Combatente/Lutador | Alento (est. 3, só corpo) | B | Grande Linha | Não molda alento; vence por treino e portões do corpo. |
| Renzo Shimada | Especialista/Estrategista | Alento (est. 3, sombras) | B | Grande Linha | Estrategista preguiçoso que prende inimigos na sombra. |
| Seiji Okada | Capitão/Estrategista | Alento (est. 4, raio) | S | Grande Linha | Mestre de equipe que copia técnicas alheias. |
| Takeshi Oshiro | Combatente/Lutador | Alento (est. 4) | S | Grande Linha | Lutador de corpo puro, rival eterno de Seiji Okada. |
| Nabil Darwish | Capitão/Combatente | Alento (est. 4, areia) | S | Grande Linha | Líder de uma ilha de deserto que controla a areia. |
| Daigo Mizuno | Combatente/Espadachim | Alento (est. 4, água) | S | Novo Mundo | Espadachim de espada que devora alento. |
| Goro Ishida | Especialista/Espião | Alento (est. 5, sábio) | SS | Novo Mundo | Sábio errante que espiona organizações e escreve livros. |
| Kyosuke Sawada | Especialista/Cientista | Alento (est. 5) | SS | Novo Mundo | Cientista renegado que busca imortalidade. |
| Tetsuo Kagawa | Vigia/Infiltrador | Alento (est. 5, fogo, ilusões) | SS | Novo Mundo | Membro de uma organização secreta; esconde a verdade. |
| Jiro Kagawa | Combatente/Espadachim | Alento (est. 5, fogo e raio) | SS | Novo Mundo | Vingador solitário com olhos de clã. |
| Yuto Akiyama | Capitão/Lutador | Alento (est. 5, sábio) | SSS | Novo Mundo | Herói de uma vila com uma fera selada dentro de si. |

### 2.3 Jujutsu Kaisen: Conventos de Barreiras & Votos

Escolas de feitiçaria em cidades portuárias onde o medo acumula maldições.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Rina Ozawa | Combatente/Duelista | Energia Amaldiçoada (est. 2) | C | Mar do Oeste | Estudante de interior; martelo, pregos e boneco de palha. |
| Gorobei | Combatente/Brutamontes | — (corpo amaldiçoado) | C | Mar do Oeste | Corpo feito por feitiçaria que pensa e sente. |
| Haruki Endo | Combatente/Lutador | Energia Amaldiçoada (est. 3) | B | Grande Linha | Jovem forte demais que carrega um rei amaldiçoado dentro de si. |
| Kaito Taniguchi | Especialista/Invocador | Energia Amaldiçoada (est. 3, sombras) | B | Grande Linha | Invoca feras de sombra; sério e protetor. |
| Saburo Arai | Combatente/Duelista | Energia Amaldiçoada (est. 4) | A | Grande Linha | Ex-funcionário de escritório; luta por hora marcada. |
| Tadashi Honma | Combatente/Lutador | Energia Amaldiçoada (est. 4) | A | Grande Linha | Lutador excêntrico que troca de lugar com um bater de palmas. |
| Ayumi Hasegawa | Combatente/Lanceira | — (restrição celestial) | A | Grande Linha | Nasceu sem energia; compensa com corpo e armas amaldiçoadas. |
| Torquês | Combatente (maldição) | Energia Amaldiçoada (est. 4) | S | Grande Linha | Maldição que remodela a carne de quem toca. |
| Daisuke Taniguchi | Vigia/Caçador | — (restrição celestial) | S | Grande Linha | Assassino de aluguel sem energia, que caça feiticeiros. |
| Takumi Ogawa | Combatente/Espadachim | Energia Amaldiçoada (est. 5) | SS | Novo Mundo | Feiticeiro de reserva enorme, assombrado por uma amiga. |
| Muneo Iwashita | Especialista/Professor | Energia Amaldiçoada (est. 5) | SSS | Novo Mundo | O feiticeiro mais forte; ninguém consegue tocá-lo. |
| Reizan | — (maldição) | Energia Amaldiçoada (est. 5) | SSS | Inferno (selado) | Rei das maldições; o corpo está selado no Inferno e os dedos, espalhados pelo mundo. |

### 2.4 Black Clover: Reinos de Grimórios & Torres

Reinos de ilha continental na Grande Linha, com esquadrões de cavaleiros-magos.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Lela Torresmo | Cozinheiro/Combatente | Mana (est. 2, algodão) | C | Mar do Sul | Cozinheira faminta que cria comida com magia. |
| Otávio Fresta | Timoneiro/Abordador | Mana (est. 2, espaço) | C | Mar do Oeste | Abre portais curtos; foge de briga e corre atrás de romance. |
| Zeca Tição | Combatente/Brutamontes | Mana (est. 2, fogo) | C | Mar do Oeste | Plebeu esquentado de bastão de fogo. |
| Nino Estalo | Combatente/Lutador | Mana (est. 3, raio) | B | Grande Linha | Ri enquanto luta; quer sempre o rival mais forte. |
| Clarice Enseada | Combatente/Arcano | Mana (est. 3, água) | B | Grande Linha | Nobre desprezada pela família que aprende a controlar o poder. |
| Sônia Carretel | Especialista/Tecelã | Mana (est. 3, fios) | B | Grande Linha | Bruxa de fios que mexe no destino de perto. |
| Murilo Alísio | Combatente/Espadachim | Mana (est. 4, vento) | S | Grande Linha | Órfão prodígio do vento; rival do Cadu Rebite. |
| Cadu Rebite | Combatente/Espadachim | Mana (Anti-Magia, est. 4) | S | Grande Linha | Sem mana nenhuma; corta feitiços com espadas negras. |
| Dora Basalto | Combatente/Lutador | Mana (est. 4, fogo) | S | Grande Linha | Nobre selvagem que treina na selva vulcânica. |
| Gerson Betume | Capitão/Espadachim | Mana (est. 5, trevas) | SS | Grande Linha | Capitão do esquadrão mais bagunçado e mais leal. |
| Ernesto Ponteiro | Capitão/Diplomata | Mana (est. 5, tempo) | SS | Grande Linha | Rei-mago curioso por toda magia nova. |

### 2.5 Bleach: Dojôs da Lâmina Espiritual

Ordens de espadachins que guiam as almas de afogados e mortos do mar. Não há
Soul Society: o "outro lado" é um mistério religioso, não um lugar visitável.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Kengo Shirai | Combatente/Lanceiro | Pressão Espiritual (est. 3) | B | Grande Linha | Ama brigar; esconde a força real para lutar mais. |
| Makoto Sano | Combatente/Arqueiro | Pressão Espiritual (est. 3, arco) | B | Grande Linha | Último de uma linhagem de arqueiros espirituais. |
| Saki Murata | Médico/Curandeiro | Pressão Espiritual (est. 3) | B | Grande Linha | Cura recusando que o ferimento tenha acontecido. |
| Sayuri Kanzaki | Combatente/Espadachim | Pressão Espiritual (est. 4, gelo) | A | Grande Linha | Espadachim de lâmina de gelo, nobre por adoção. |
| Riku Narita | Combatente/Espadachim | Pressão Espiritual (est. 4) | A | Grande Linha | Lâmina de serpente; veio das ruas. |
| Renya Komatsu | Capitão/Espadachim | Pressão Espiritual (est. 4, gelo) | S | Grande Linha | O capitão mais jovem; dragão de gelo. |
| Reika Mochizuki | Vigia/Infiltrador | Pressão Espiritual (est. 4) | S | Grande Linha | A mais rápida; vive disfarçada de gato. |
| Masaki Fujii | Capitão/Espadachim | Pressão Espiritual (est. 5) | SS | Novo Mundo | Nobre frio de lâmina feita de mil pétalas. |
| Raizo Hori | Capitão/Brutamontes | Pressão Espiritual (est. 5) | SS | Novo Mundo | Vive pela luta; se segura para ela durar. |
| Yoichi Kanno | Inventor/Cientista | Pressão Espiritual (est. 5) | SS | Mar do Leste (escondido) | Gênio exilado com loja de quinquilharias; nunca diz tudo. |
| Hayato Iwata | Combatente/Espadachim | Pressão Espiritual (est. 5) | SS | Novo Mundo | Protetor teimoso com poder misturado de várias linhagens. |
| Sadao Ueda | Especialista/Estrategista | Pressão Espiritual (est. 5, ilusão) | SSS | Inferno (selado) | Traidor brilhante, preso nas profundezas, mas que ainda mexe peças. |

### 2.6 Hunter x Hunter: Guildas de Caçadores & Contratos

Guildas em portos neutros; a licença de caçador abre portas em qualquer mar.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Fábio Correia | Médico/Combatente | Aura (est. 2) | C | Mar do Oeste | Quer ser médico de graça para quem não pode pagar. |
| Kazuo Yamada | Especialista/Professor | Aura (est. 3) | B | Mar do Oeste | Mestre de Aura que ensina com paciência e severidade. |
| Téo Amaral | Combatente/Lutador | Aura (est. 3) | B | Grande Linha | Garoto de ilha procurando o pai caçador. |
| Caio Vasques | Vigia/Infiltrador | Aura (est. 4, raio) | A | Grande Linha | Herdeiro fugido de uma família de assassinos. |
| Estêvão Matos | Especialista/Caçador | Aura (est. 4, correntes) | A | Grande Linha | Último de um clã; caça quem roubou os olhos do seu povo. |
| Igor Savela | Combatente/Lutador | Aura (est. 4) | A | Grande Linha | Torturador da Roda dos Doze Pés Sujos; quanto mais apanha, pior fica. |
| Beatriz Nóbrega | Especialista/Professor | Aura (est. 4) | S | Grande Linha | Mestra que parece criança; caçadora de joias. |
| César Palhares | Combatente/Duelista | Aura (est. 4) | S | Grande Linha | Mágico que caça lutadores fortes por diversão. |
| Heitor Vasques | Vigia/Assassino | Aura (est. 5) | SS | Novo Mundo | Chefe da família de assassinos, numa montanha murada. |
| Tomás Alvim | Capitão/Ladrão | Aura (est. 5, livro) | SS | Novo Mundo | Líder da Roda dos Doze Pés Sujos; rouba habilidades. |
| Dante Amaral | Especialista/Arqueólogo | Aura (est. 5) | SS | Novo Mundo | Caçador lendário que some quando é procurado. |
| Aurélio Fontoura | Especialista/Mestre | Aura (est. 5) | SSS | Novo Mundo | Velho presidente das guildas, mais rápido que a oração. |

### 2.7 Demon Slayer: Serras da Respiração & Forja Solar

Serras vulcânicas do **Mar do Sul** e da Grande Linha. Demônios são entidades
amaldiçoadas que só saem à noite e morrem ao sol.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Geraldo Têmpera | Civil | — | — | Mar do Sul | Ferreiro de lâminas solares; furioso com quem quebra espada. |
| Rosa Serrano | — (demônio) | Energia Amaldiçoada (est. 2) | C | Mar do Sul | Demônio que não come gente e protege o irmão. |
| Aníbal Lajeado | Especialista/Professor | Respiração (est. 4, água) | B | Mar do Sul (aposentado) | Mestre mascarado que treina órfãos numa montanha. |
| Téo Serrano | Combatente/Espadachim | Respiração (est. 3, água e sol) | B | Mar do Sul | Caçador gentil de olfato apurado; busca a cura da irmã. |
| Filipe Corisco | Combatente/Espadachim | Respiração (est. 3, trovão) | B | Mar do Sul | Medroso acordado, relâmpago dormindo. |
| Guga Matagal | Combatente/Brutamontes | Respiração (est. 3, fera) | B | Grande Linha | Criado por javalis; duas lâminas serrilhadas. |
| Lívia Orvalho | Combatente/Espadachim | Respiração (est. 3, flor) | B | Grande Linha | Decide tudo jogando moeda até aprender a escolher. |
| Emília Malva | Médico/Boticário | Respiração (est. 4, inseto) | A | Grande Linha | Fraca para cortar cabeças; mata com veneno. |
| Renato Remanso | Combatente/Espadachim | Respiração (est. 4, água) | S | Grande Linha | Pilar calado que acha que não merece o posto. |
| Gonçalo Lareira | Combatente/Espadachim | Respiração (est. 4, chama) | S | Grande Linha | Pilar caloroso que protege todos a qualquer custo. |
| Sandro Repique | Combatente/Espadachim | Respiração (est. 4, som) | S | Grande Linha | Ex-guerreiro dos selos espalhafatoso de lâminas duplas. |
| Saulo Garoa | Combatente/Espadachim | Respiração (est. 4, névoa) | S | Grande Linha | Prodígio que esquece tudo e luta como névoa. |
| Nestor Tarimba | — (demônio) | Energia Amaldiçoada (est. 5) | SS | Novo Mundo | Demônio lutador que despreza os fracos. |
| Benedito Sino | Combatente/Brutamontes | Respiração (est. 5, pedra) | SS | Novo Mundo | Monge cego e gigante, o mais forte dos pilares. |
| Virgílio Lacre | — (demônio) | Energia Amaldiçoada (est. 5) | SSS | Novo Mundo | Primeiro demônio; se esconde entre humanos e teme o sol. |

### 2.8 Dragon Ball: Ilhas-Templo de Disciplina & Energia Vital

Ilhas-templo e torneios. **Sem espaço**: saiyajins são uma linhagem rara de uma
ilha extinta, de cabelo espetado e cauda; namekuseijins são um povo verde de uma
ilha isolada.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Gervásio Balbino | Civil (lutador de palco) | — | — | Mar do Leste | Campeão de torneio famoso que nunca enfrentou ninguém forte. |
| Lídia Mesquita | Civil (Inventora) | — | — | Mar do Leste | Gênia de engenhocas de uma família rica. |
| Ramiro Freitas | Combatente/Lutador | Energia Vital (est. 2) | C | Mar do Leste | Ex-bandido do deserto; luta bem, perde na hora errada. |
| Débora Balbino | Combatente/Lutador | Energia Vital (est. 2) | C | Mar do Leste | Filha do campeão; justiceira de cidade. |
| Sabino Calixto | Especialista/Mestre | Energia Vital (est. 5) | S | Mar do Leste (aposentado) | Eremita velho numa ilhota; só luta se o mundo pedir. |
| Tito Gandra | Combatente/Lutador | Energia Vital (est. 4) | A | Grande Linha | Monge baixinho e leal, cheio de truques. |
| Aldo Seixas | Combatente/Lutador | Energia Vital (est. 4) | A | Grande Linha | Disciplina rígida e terceiro olho. |
| Zaren | Especialista/Mestre | Energia Vital (est. 5) | SS | Ilhas do Céu | Do povo verde; regenera membros e treina guerreiros. |
| Danilo Castilho | Combatente/Lutador | Energia Vital (est. 5) | SS | Novo Mundo | Prefere estudar; poder enorme quando os seus correm perigo. |
| Vasco Caires | Capitão/Lutador | Energia Vital (est. 5) | SSS | Novo Mundo | Príncipe da linhagem extinta; orgulho maior que o mar. |
| Léo Castilho | Combatente/Lutador | Energia Vital (est. 5) | SSS | Novo Mundo | Lutador ingênuo que vive para achar alguém mais forte. |

### 2.9 Berserk: Fortalezas do Ferro Negro & Sobrevivência

Ilhas de guerra eterna no **Mar do Norte** e na Grande Linha. Apóstolos são entidades
amaldiçoadas.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Américo Bragança | Civil (ferreiro) | — | — | Mar do Norte | Ferreiro velho numa mina abandonada; forja aço que ninguém levanta. |
| Simão Gouveia | Inventor/Armeiro | — | D | Mar do Norte | Aprendiz de ferreiro, engenhoso com mecanismos. |
| Bóris Caldeira | Combatente/Brutamontes | Vontade de Ferro (est. 2) | C | Mar do Norte | Gigante calado, mineiro antes de mercenário. |
| Nuno Mendanha | Vigia/Atirador | Vontade de Ferro (est. 2, facas) | C | Mar do Norte | Mercenário esperto de facas de arremesso. |
| Helena Padilha | Combatente/Espadachim | Vontade de Ferro (est. 3) | B | Mar do Norte | Comandante de tropa mercenária; firme e leal. |
| Vasco Miranda | Combatente/Espadachim | Vontade de Ferro (est. 3) | A | Grande Linha | Esgrimista irônico com espada e capa de vento. |
| Vítor Alcântara | Capitão/Estrategista | Vontade de Ferro (est. 4) | S | Grande Linha | Líder carismático de mercenários, com sonho de reino. |
| Roque Valente | Combatente/Brutamontes | Vontade de Ferro (est. 4) | S | Grande Linha | Espadachim de espada enorme e braço de ferro; não cede. |
| Gorrão | — (apóstolo) | Energia Amaldiçoada (est. 5) | SS | Inferno (sobe pelo Portal) | Fera imortal que busca a luta perfeita. |
| Cristóvão da Cinza | Especialista/Guardião | — (mistério) | SSS | Novo Mundo | Figura antiga que aparece quando apóstolos se movem. |

### 2.10 Fullmetal Alchemist: Oficinas da Troca Equivalente

Ilhas mineiras e cidades de engenharia, sobretudo no **Mar do Sul**. Homúnculos
são entidades amaldiçoadas criadas por alquimia proibida.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Elaine Ferraz | Civil (mecânica de próteses) | — | — | Mar do Sul | Faz membros mecânicos; bate com chave inglesa em quem os quebra. |
| Júlio Caldas | Especialista/Investigador | — | C | Grande Linha | Oficial investigador que fala da filha o tempo todo. |
| Elisa Marques | Combatente/Atirador | — | A | Grande Linha | Atiradora de elite; guarda o segredo do Mustang. |
| Pietro Vilela | Combatente/Lutador | Alquimia (est. 4) | A | Mar do Sul | Alma presa numa armadura vazia: a exceção nascida do tabu. |
| Natan Vilela | Inventor/Alquimista | Alquimia (est. 4) | A | Mar do Sul | Alquimista jovem de braço mecânico que busca reparar um erro. |
| Alcino Alencar | Combatente/Brutamontes | Alquimia (est. 4) | A | Grande Linha | Alquimista de punhos e músculos; chora com facilidade. |
| Sueli Pacheco | Cozinheiro/Combatente | Alquimia (est. 4) | S | Mar do Sul | Dona de açougue e mestra severa dos irmãos Elric. |
| Samir Haddad | Combatente/Lutador | Alquimia (est. 4, só destruir) | S | Grande Linha | Sobrevivente de um massacre que caça alquimistas. |
| Rui Breda | Capitão/Estrategista | Alquimia (est. 4, fogo) | S | Grande Linha | Coronel de fogo com ambição de mudar o governo. |
| Rocco Cordeiro | — (homúnculo) | Alquimia (est. 4, pele de carbono) | S | Grande Linha | Homúnculo que quer tudo e cuida dos seus. |
| Conrado Silveira | Capitão/Espadachim | — (homúnculo, olho) | SS | Novo Mundo | Líder militar que prevê cada golpe. |
| Elias Dorneles | Especialista/Errante | Alquimia (est. 5) | SSS | Novo Mundo | Andarilho imortal; guarda séculos de culpa. |

### 2.11 X-Men / Marvel: Atóis dos Despertos & Linhagem Rara

Atóis onde o gene desperta. Um dom por personagem, como na obra.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Jussara Lima | Combatente/Lutador | Fator Mutante (est. 1, fogos) | D | Mar do Leste | Garota de rua que solta faíscas coloridas. |
| Catarina Prado | Vigia/Infiltrador | Fator Mutante (est. 3, atravessar) | B | Grande Linha | Atravessa paredes e cascos de navio. |
| Bruno Geada | Combatente/Duelista | Fator Mutante (est. 3, gelo) | B | Grande Linha | Brincalhão que congela pontes sobre o mar. |
| Arnaldo Bastos | Capitão/Atirador | Fator Mutante (est. 4, rajada óptica) | A | Grande Linha | Líder de campo; nunca tira o visor. |
| Rosana Vidal | Combatente/Lutador | Fator Mutante (est. 4, absorver) | A | Grande Linha | Absorve poder e memória pelo toque; vive de luvas. |
| Benito Salgado | Vigia/Infiltrador | Fator Mutante (est. 4, teleporte) | A | Grande Linha | Acrobata azul de fé profunda; some num estalo. |
| Olegário Bicalho | Combatente/Brutamontes | Fator Mutante (est. 4, pele de aço) | A | Grande Linha | Gigante gentil de pele metálica. |
| Caetano Duarte | Combatente/Atirador | Fator Mutante (est. 4, carga) | A | Grande Linha | Ladrão de cartas carregadas de energia. |
| Celeste Queiroz | Vigia/Infiltrador | Fator Mutante (est. 4, forma) | A | Grande Linha | Muda de rosto; espiã de causas próprias. |
| Gerson Valadares | Combatente/Brutamontes | Fator Mutante (est. 4, fera) | A | Grande Linha | Caçador selvagem, rival de Bento Arruda. |
| Iara Fontes | Navegador/Meteorologista | Fator Mutante (est. 4, clima) | S | Grande Linha | Comanda ventos e raios; respeitada por marinheiros. |
| Bento Arruda | Vigia/Caçador | Fator Mutante (est. 4, cura e garras) | S | Grande Linha | Sobrevivente velho de garras e memória quebrada. |
| Verônica Paes | Médico/Telepata | Fator Mutante (est. 5, mente) | SS | Novo Mundo | Telepata poderosa que guarda uma força que assusta. |
| Afonso Medeiros | Especialista/Professor | Fator Mutante (est. 5, mente) | SS | Novo Mundo | Fundou um refúgio para jovens despertos. |
| Salomão Peixoto | Capitão/Estrategista | Fator Mutante (est. 5, metal) | SSS | Novo Mundo | Domina o metal; quer os despertos acima de todos. |

### 2.12 DC / Vertigo: Portos de Detetives & Cartéis Sombrios

Cidades portuárias de neblina e crime. Sem alienígenas nem deuses vindos de fora: só preparo,
crime e, nos becos, ocultismo de pacto.

| Personagem | Classe/Subclasse | Afinidade | Rank | Região-base | Papel no mundo |
|---|---|---|---|---|---|
| Eustáquio Rangel | Civil (mordomo) | — | — | Mar do Oeste | Mordomo que sabe costurar ferida e guardar segredo. |
| Gastão Borba | Civil (chefe do crime) | — | — | Mar do Oeste | Dono de clube e de metade dos contrabandos do porto. |
| Gaspar Godinho | Combatente/Duelista | — | C | Mar do Oeste | O único guarda honesto do porto. |
| Gina Varga | Combatente/Brutamontes | Arsenal (est. 2) | C | Mar do Oeste | Ex-médica que virou caos com marreta. |
| Osório Barroso | Especialista/Sabotador | Arsenal (est. 3) | B | Mar do Oeste | Sem poder nenhum; só caos, venenos e planos sem sentido. |
| Noemi Veloso | Vigia/Ladra | Arsenal (est. 3) | B | Mar do Oeste | Ladra de telhados com código próprio. |
| Felipe Torres | Combatente/Acrobata | Arsenal (est. 4) | A | Grande Linha | Ex-acrobata de circo que virou justiceiro. |
| Sandro Vianna | Combatente/Arqueiro | Arsenal (est. 4) | A | Grande Linha | Nobre falido de ilha que caça o crime de arco. |
| Mílton Saraiva | Especialista/Exorcista | Arsenal (est. 4, ocultismo) | A | Mar do Oeste | Ocultista cínico que sempre deixa alguém pagar a conta. |
| Evandro Macedo | Combatente/Mercenário | Arsenal (est. 4) | S | Grande Linha | Mercenário com corpo alterado por soro de guerra. |
| Ricardo Montenegro | Vigia/Detetive | Arsenal (est. 5) | SS | Mar do Oeste | Herdeiro rico que caça o crime à noite com plano para tudo. |

> Ricardo Montenegro mora num mar calmo, mas é SS: a regra 3 vale. Ele age só no crime da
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
| A névoa que fala | Tetsuo Kagawa | Mar do Leste | Um pergaminho de selo vendido por engano num mercado de vila. |
| O espadachim entediado | Dante Vasconcelos | Mar do Leste | Um boato de espadachim forte; desiste se ninguém for. |
| Visita ao neto | Aníbal Fagundes | Mar do Leste | Ir para a vila natal; parte de uma base da Marinha no caminho. |
| A loja que não existia | Yoichi Kanno | Mar do Leste | Esconder um objeto perigoso longe dos poderosos. |
| A família pede um alvo | Caio Vasques e Heitor Vasques | Mar do Oeste | Um contrato de assassinato num nobre local. |
| Relíquia do rei | Dedo de Sukuna (objeto) | Mar do Sul | Um feiticeiro da Grande Linha vem atrás dela; maldições crescem no porto. |
| O torneio da ilhota | Léo Castilho | Mar do Leste | Um torneio pequeno onde ouviu falar de "alguém forte". |
| O apóstolo à deriva | Gorrão | Mar do Norte (subiu pelo Portal) | Um guerreiro de nome; deixa um rastro de navios afundados. |
| Pedra vermelha | Elias Dorneles | Mar do Sul | Restos de alquimia proibida numa mina. |
| A ave que cura | Marco | Grande Linha (entrada) | Remédio raro para a sua ilha. |
| Caça ao desperto | Gerson Valadares | Mar do Leste | Uma criança cujo gene acabou de despertar. |
| O homem do sobretudo | Mílton Saraiva | Mar do Leste | Desfazer um pacto que um pescador fez com o mar. |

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
| 1 | O garoto de borracha zarpa | Mar do Leste | Luffy sai da vila natal e liberta Tobias Caldas de uma base da Marinha corrupta. | Luffy, Tobias Caldas, capitão da base |
| 2 | A cidade do palhaço | Mar do Leste | Félix Palheta é derrotado; Nami acompanha o bando por interesse. | Félix Palheta, Nami |
| 3 | O mordomo pirata | Mar do Leste | O plano de Osvaldo Pena contra a vila falha; Bartolomeu Teles entra e o bando ganha o primeiro navio. | Osvaldo Pena, Bartolomeu Teles |
| 4 | O restaurante no mar | Mar do Leste | Baltazar Ferro cai; Mihawk vence Tobias Caldas sem matá-lo; Gael Resende entra. | Baltazar Ferro, Gael Resende, Tobias Caldas (ferido) |
| 5 | A ilha libertada | Mar do Leste | Ramiro Salema cai e a ilha da Nami fica livre; ela entra de vez. | Ramiro Salema, Nami, primeira recompensa do Luffy |
| 6 | A cidade da execução | Grande Linha (entrada) | Luffy escapa de Álvaro Trindade e da execução; o bando entra na Grande Linha. | Álvaro Trindade passa a caçar o bando |
| 7 | A baleia e a cidade dos caçadores | Grande Linha | Passam pela montanha das correntes; a cidade de caçadores de recompensa cai. | — |
| 8 | A ilha dos gigantes | Grande Linha | Dois gigantes duelam há gerações; agentes de Severino Maltez atacam. | — |
| 9 | O reino de inverno | Grande Linha | Um tirano é deposto; Guto Esteves entra. | Guto Esteves |
| 10 | O reino do deserto | Grande Linha | Severino Maltez é derrotado e a guerra civil termina; Amália Silveira entra. | Severino Maltez (preso), Amália Silveira |
| 11 | A cidade do mentiroso | Grande Linha | Briga com um bando violento; pistas da ilha no céu. | — |
| 12 | A ilha no céu | Ilhas do Céu | Teobaldo Cordeiro cai; os povos do céu ficam em paz. | Teobaldo Cordeiro |
| 13 | A cidade dos estaleiros e a ilha judicial | Grande Linha | O bando enfrenta o governo para resgatar Amália Silveira; Breno Cavalcante entra; o navio novo nasce. | Amália Silveira, Breno Cavalcante, guerra declarada ao governo |
| 14 | O navio fantasma | Grande Linha | Um senhor da guerra que rouba sombras cai; Valério Figueiredo entra; Kuma aparece. | Valério Figueiredo |
| 15 | O arquipélago dos mangues | Grande Linha | Luffy agride um nobre do mundo; Kuma separa o bando. | Todo o bando separado |
| 16 | A ilha das guerreiras | Cinturão da Calmaria | Luffy passa pela ilha da imperatriz pirata a caminho da prisão. | — |
| 17 | A prisão submarina | Grande Linha (prisão) | Luffy invade a grande prisão para salvar o irmão; fuga em massa. | Vários presos soltos |
| 18 | A guerra no QG da Marinha | Grande Linha (QG) | Guerra total entre Marinha e um imperador; o irmão do Luffy morre. | Mundo inteiro (manchete máxima) |
| 19 | O reencontro | Grande Linha | Depois do treino, o bando se reúne mais forte e parte. | Ranks do bando sobem |
| 20 | A ilha dos homens-peixe | Ilha dos Homens-Peixe | Golpe de homens-peixe radicais é derrotado. | — |
| 21 | A ilha meio fogo meio gelo | Novo Mundo | Aliança com Law contra um laboratório; Damião Sarmento se aproxima do bando. | Law (aliado do bando), Damião Sarmento |
| 22 | O reino dos brinquedos | Novo Mundo | O rei das cordas que manipula o reino cai. | Reino liberto |
| 23 | O reino dos doces | Novo Mundo | Fuga do território de uma imperatriz; Damião Sarmento entra de vez. | Damião Sarmento |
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
