# Histórico de atualizações: Uma Vida de Pirata

Este arquivo conta o que entrou e o que saiu do jogo em cada versão, da mais nova para a mais antiga.

## Como contamos as versões

- **A versão do jogo é a do PlayDrop**, onde o jogo roda no celular. Ela segue a forma `0.MENOR.PATCH`.
  - Sobe o número do meio (0.5.0 para 0.6.0) quando quem joga sente mudança: sistema novo, tela nova, regra nova.
  - Sobe o último número (0.5.0 para 0.5.1) quando é só correção ou ajuste pequeno.
- **Nem toda PR vira versão.** Uma versão só existe quando sai um pacote novo para o PlayDrop. As PRs de lore, arte,
  ferramentas e limpeza que entram entre duas versões ficam listadas como **pequenos updates** da versão seguinte.
- **O `5.0.0` dentro do código não é a versão do jogo.** Ele vem do app antigo, antes deste repositório, e está em
  `updates/registry.json`, no `UVP_V5_EXECUTION_MANIFEST.md` e no nome de alguns módulos. A história dele está no
  fim deste arquivo.
- No PlayDrop, a versão aberta a quem tem o link é a **0.3.1**. A mais nova é a **0.5.1**, privada, só para teste.

## Como atualizar este arquivo

1. A cada PR juntada à `main`, acrescente uma linha em **Ainda sem versão**, no bloco certo (Entrou, Saiu ou
   Pequenos updates), com o número da PR.
2. Ao subir um pacote novo para o PlayDrop, troque o título **Ainda sem versão** pelo número novo e pela data,
   e use a primeira linha de "Entrou" como nota da versão no PlayDrop.
3. Mude `version` no `package.json` para o mesmo número.

---

## Ainda sem versão (vai ser a 0.6.0)

Já está na `main`, mas ainda não foi para o PlayDrop.

**Entrou**
- O universo de Runeterra no códex único: 3.159 entradas novas, com a cultura e suas 14 subculturas, 74 ilhas,
  34 vias de poder e 899 personagens, entre outras (PR 60). As entradas ainda não estão ligadas aos motores do jogo.
- As 12 culturas enriquecidas no códex: 2.040 entradas novas e 90 fichas visuais por cultura (PRs 61 e 62).
- Este histórico de atualizações.

**Saiu**
- Nada.

---

## 0.5.1, 23 de dezembro de 2026 (privada)

Nota no PlayDrop: "Botão Gerar imagem no alto da narração."

**Entrou**
- O botão "Gerar imagem" no alto da narração, na primeira tela de Jogar. Ele vira "Ver imagem" quando a imagem
  fica pronta (PR 59).
- O selo "Gerar" aparece sempre, em dourado. Ele some só com "Não gerar" ou quando a cota do mês acaba (PR 59).

**Saiu**
- O selo pequeno no fim da narração, que só surgia depois da resposta do servidor e não aparecia no iPhone (PR 59).

---

## 0.5.0, 23 de dezembro de 2026 (privada)

Nota no PlayDrop: "Imagens em estilo anime, culturas na história e poder por cultura."

Primeira versão montada em pasta (`scripts/build-playdrop.mjs`), com o acervo de imagens junto, em vez de um único
`index.html`.

**Entrou**
- **Telas que só desenham e jogo sem internet** (Pacote F, PR 41). Abrir uma tela não muda mais a partida. Estilo,
  ícones e letras vêm do próprio jogo. A ficha de cada tripulante aceita quatro tarefas, todas com efeito. No
  celular, a tela sobe para a cena nova depois de cada escolha.
- **Arcos sem trilho** (PR 43). A fama do bando nasce do que ele fez. Dá para sair do mar inicial, não responder ao
  Governo e se esconder. A tragédia acontece mesmo sem o bando, e o jornal leva a culpa até ele.
- **Tripulação viva** (PR 47). A tripulação age por conta própria (14 atos). Peças têm procedência, e cada ilha
  lembra o que o bando fez ali.
- **Passada geral do app** (PR 48). Salvar ficou mais rápido e mais seguro, a tela Jogar começa pela cena, as letras
  ficaram maiores, o narrador repete muito menos e o Ctrl/Cmd+K funciona.
- **Códex único** (PRs 54 e 55). Toda a lore do jogo mora em `docs/lore/codex`, e o jogo lê tudo dela. Reescrever
  uma ilha no códex muda a ilha no jogo.
- **Imagens em estilo anime** (PR 56). Pessoas, ilhas, itens, cenas, criaturas, poderes, navios e bandeiras podem
  ganhar imagem com um toque. No celular, um servidor no Supabase gera a imagem.
- **História das 12 culturas** (PR 57). 66 marcos que andam sozinhos no relógio do mundo, 72 eventos, 24 festas,
  96 pessoas comuns e o laço do bando com cada cultura.
- **Poder por cultura** (PR 58). 67 caminhos de poder, talento raro sorteado na campanha, viradas de estágio por
  feito, segundo caminho e pacto.

**Saiu**
- A tela antiga da Tripulação e 11 painéis que o estilo escondia (PR 41).
- Os cartões que anunciavam o que não existia: as listas de "50, 100 e 500 melhorias", FAISS e Chroma (PR 41).
- Os pedidos de estilo, ícones e letras a sites de fora (CDN) (PR 41).
- A trava `ARC1_ACTIVE`, que prendia o jogador no arco 1, e a tragédia que perseguia o bando (PR 43).
- Os atributos FOR/DES e a vida 10/10 da ficha do tripulante, que nenhuma regra usava (PR 47).
- O "Consolidar provisões…" que aparecia em quase toda cena (PR 48).
- Os geradores de ilhas, tripulações, itens, jutsus e NPCs escritos no código, e as listas fixas de frutas,
  feitiçaria, bestiário, lendas, relíquias, glossário, mistérios e eras. Tudo isso agora sai do códex (PR 55).
- A pasta `public/lore/codex` (161 arquivos), trocada pelo `public/js/00-codex-dados.js` gerado do códex (PR 55).
- Os textos soltos de vozes, pessoas comuns e história das ilhas, que viraram entradas do códex (PR 54).

**Pequenos updates no caminho**
- Lore: vozes dos 162 personagens (PR 39), marcos de 11 culturas (PR 42), 96 pessoas comuns (PR 44), festas e
  costumes (PR 45), itens, passado das 100 ilhas, laços e poder em cena (PR 46).
- Arte: estilo anime e área de imagens (PR 49), 8 imagens de amostra (PR 50), variar fundo e luz (PR 51), fichas
  visuais de 454 entradas (PR 52), primeiros retratos do acervo (PR 53).
- Limpeza: saíram os pontos de restauração antigos de `updates/backups` (PR 40).

---

## 0.4.0, 23 de dezembro de 2026 (privada)

Nota no PlayDrop: "Mundo vivo, arcos 2 a 5, regras em toda ação e som ambiente."

Esta versão fecha a auditoria técnica, que ficou dias aberta na PR 7 e recebeu as PRs 8, 9, 25, 26 e 32.

**Entrou**
- **Poderes dos 12 universos** e a regra de quem afeta quem, com Akuma no Mi no combate (PR 7, pacote B).
- **Criação rápida de personagem** e lesões temporárias (PR 7, pacote C).
- **Classes e subclasses da tripulação** (PR 7, pacote C2).
- **Rank único de E a SSS** para itens, técnicas, habilidades e frutas (PR 7, pacote R).
- **Itens dos 12 universos** ligados a combate, forja e economia, e equipamento do capitão (PR 7, pacote I).
- **NPCs prontos e gerados na hora**, com civis e barcos comuns (PR 7, pacote N).
- **Primeiro arco** com resultado fixo e caminho livre (PR 7, pacote A1).
- **Uma fonte só para o estado do jogo**, com um relógio que conta minutos (PR 7, pacote D).
- **Mundo vivo**: rotinas por hora, boatos, recompensa, jornal, economia, clima e facções (PR 7, pacote V).
- **Combate, economia e viagem por transação**, que podem ser desfeitas sem estragar o save (PR 8).
- **Arcos 2 a 5**, a catástrofe e os Supernovas (PR 32).
- **Regras em toda ação** do jogador, um só canal de eventos e a IA presa à prosa (PR 33).
- **Motores verificados e ligados** (PR 38): som ambiente por clima, mar, lugar e hora; conforto que volta ao
  abrir; marcas no save; boato, aparição rara e palavra dada com prazo; ilha destruída no arco 5; convite para
  Corsário.
- Identidade visual: luz por região, verde e roxo da marca e cabeçalho do celular (PR 25).

**Saiu**
- 511 funções mortas do módulo `03` (lotes `*_EXT`). O arquivo caiu de 9.927 para 5.648 linhas (PR 9).
- O segundo console da Mesa Mestre. Ficou um só, com 9 abas (PR 9).
- As travas de história antigas dos saves e o rank "S+", que estava fora da escala (PR 7).
- As listas `CHARACTERS_2000` e `CANON_CORE_CHARACTERS` e a lista paralela de NPCs locais (PR 7).
- A maré dentro do relógio (PR 7).
- Os botões "Testar 2 Cenas" e "Limpar Testes", que mexiam na campanha (PR 33).
- 363 funções e constantes que repetiam um motor que já funcionava, como `POWER_ENGINE_50`, `UVP_CAUSAL_BUS` e
  `UVP_PROG` (PR 38).

**Pequenos updates no caminho**
- Lore: códex das 12 culturas em formato para a IA (PRs 28 a 31 e 34), correções e eventos das culturas (PRs 36
  e 37).
- Regras de trabalho do Antigravity (PRs 27 e 35).
- Ferramentas: skills de gamedev web (PR 26).

---

## 0.1.0 a 0.3.1, de 19 a 22 de dezembro de 2026

As primeiras versões no PlayDrop, cada uma num único `index.html`. A 0.1.0, a 0.3.0 e a 0.3.1 ficaram abertas
para quem tem o link; a 0.2.0 ficou privada.

O PlayDrop não guardou nota da 0.1.0, da 0.2.0 nem da 0.3.0, e o repositório não marca de qual commit cada uma
saiu. Por isso as três ficam juntas aqui, com o que entrou no jogo nesses dias.

**0.3.1**: "Corrige a rolagem com o dedo no celular." É a versão aberta hoje no link do jogo.

**Entrou**
- Tom, voz e falas do narrador (PR 17).
- Identidade visual "Diário de Bordo": marca, cores e letras aplicadas ao jogo (PR 18).

**Saiu**
- As fontes Plus Jakarta Sans e JetBrains Mono. Ficaram Cinzel, Inter e Source Serif 4 (PR 18).
- Os backups revertidos e restos de staging em `updates/` (PR 20).

**Pequenos updates no caminho**
- Ferramentas: skills e plugins de gamedev, Game Studios, narração viva e efeitos sonoros (PRs 1 a 4, 11 e 12).
- Documentos: game brief (PR 5), registro do projeto Vite e plano de adoção (PR 6), lore dos 12 universos e
  classes (PR 10), NPCs prontos (PR 13), personagens, mapa e ilhas (PR 14), revisão da lore (PR 15), arcos 2 a 5
  (PR 16), regras do narrador antigo (PR 19), trilha e efeitos sonoros (PR 21), jornal e cartazes de procurado
  (PR 22), facções (PR 23), atlas das 100 ilhas (PR 24).

---

## Antes deste repositório: o app antigo (3.1.0 a 5.0.0)

Numeração interna do app que deu origem ao jogo, de 18 e 19 de dezembro de 2026. Ela fica registrada em
`updates/registry.json` e não segue a linha do PlayDrop.

- **3.1.0**: base do app.
- **3.1.1**: correções (importar save com segurança, idades travadas, busca sem spoiler, zerar em duas etapas,
  estilo sem internet). Foi desfeita uma vez e aplicada de novo.
- **3.2.0**: 1.054 vozes em português, narrador masculino épico e vozes prioritárias de Jhon e Hiro.
- **4.0.0**: navegação em 7 pilares, registro de poderes com 5 fontes e o visual "Atlas Náutico Editorial Sombrio".
- **4.1.0**: 2.200 nomes de lugar naturais, começando na Enseada da Bruma Serena; fim da metalinguagem; motor
  narrativo e escolhas dramáticas.
- **5.0.0**: o código foi dividido em módulos. É deste ponto que o repositório começa, em 19 de dezembro.

**Saiu no app antigo**
- O calendário com datas (Calendário Marítimo, ano 1522). Ficou uma era única, sem datas.
- Os saltos de tempo forçados e os prazos fixos de semana e mês nos eventos.
- O envelhecimento automático dos personagens.
- A verdade do autor à mostra fora da Mesa Mestre.
- Os painéis repetidos do códex.
