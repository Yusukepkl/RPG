# Game Brief: Uma Vida de Pirata — Mundo Vivo

<!-- Reverse-documented on 2026-12-20 from the existing game (public/game.html,
     public/js/01..13), docs/arquivo/UVP_V5_EXECUTION_MANIFEST.md and docs/master/. Every field
     below is *(inferred (strong))* from the code and docs unless marked otherwise;
     the person has not yet reviewed it. docs/master/ stays the detailed record. -->

## In your words
Um jogo de rpg vivo de pirata baseado em one piece que mistura vários mundos da cultura pop dos animes, dc, marvel e sem multiverso

**Pitch:** Um RPG vivo de pirata baseado em One Piece, onde um pirata comum sobe num único oceano que mistura animes, DC e Marvel sem multiverso, e cada escolha deixa consequências que o mundo lembra.

**Genre:** RPG vivo de pirata (você disse); narrativo em texto, com narrador por IA e voz em PT-BR *(inferred (strong))*.

**Controls:** clique ou toque nas escolhas da cena e nas abas (Jogar, Campanha, Mundo, Tripulação, Poderes, Enciclopédia, Mesa Mestre). Também há busca global e atalhos de teclado. *(inferred (strong))*

**Question:** Os sistemas (mundo vivo, tripulação, combate, economia, mistérios e narrador) agem juntos de forma coerente, a ponto de cada cena parecer consequência das anteriores? *(provisional)*

**Hooks:** um mundo que age sozinho, antes da sua decisão e entre as cenas (Marinha, Supernovas, jornais, rumores). Combate sem dados, decidido por 5 eixos e com ferimentos que ficam. Animes, DC e Marvel no mesmo oceano, sem multiverso (você disse); o resto *(inferred (strong))*.

**Intent:** soft or no failure, porque a derrota leva à captura (Impel Down) e não a um game over fácil *(from public/js/01, impelDown)* · payoff builds, com a ascensão da fama até Shichibukai ou Yonkou *(from LOCK-24..26)*

## Look and references
- Look: interface escura, náutica e editorial, com títulos em serifa dourada, painéis por aba e um palco em SVG com atmosfera por hora, clima e guerra (`UVP_VISUAL_DIRECTOR_V3`). *(inferred (strong))*
- References: One Piece (a base: o oceano, as eras, os assentos de poder), animes como Naruto, Jujutsu Kaisen e Hunter x Hunter, DC e Marvel (personagens e poderes trazidos para o mesmo mundo). One Piece, animes, DC e Marvel: você disse; os títulos de anime e o papel de cada um *(inferred (strong))*.
- View: 2D (texto + SVG) · Camera: nenhuma, é uma interface de abas e cenas.

## First minute
O jogador abre na Cena 1 com o capitão sozinho, sem navio, sem tripulação e sem fama. O narrador descreve a ilha em três camadas. Cada escolha mostra o risco antes de ser confirmada, e outros personagens agem antes do jogador decidir. A primeira escolha já muda um rumor ou uma relação que aparece na aba Mundo ou na Tripulação. *(inferred (strong))*

## Challenge
O East Blue começa calmo e com poderes raros, mas sem armadura de roteiro. Um combate perdido custa ferimento permanente, prisão ou um tripulante. A Grand Line fica aberta desde o início, com risco alto de verdade, e rivais Supernova evoluem sob pressão no mesmo ritmo do jogador. *(inferred (strong))*

## Core loop
- Ler a cena e escolher com o risco explícito.
- O mundo e a tripulação reagem em cadeia causal (economia, rumores, relações, ferimentos).
- O tempo avança só quando autorizado: jornais, eventos `EVT-001..010` e agenda dos NPCs.
- A próxima cena nasce dessas consequências. Repete.

## Goal & fail state
- Goal: sair de pirata comum até um assento de poder (Shichibukai por convite da Marinha, ou Yonkou por proximidade e vitória real), com promessas cumpridas e um epílogo de capitão. *(inferred (strong))*
- Fail: não há game over fácil. A derrota leva à captura e a ferimentos que persistem, a perda de tripulantes é permanente, e uma sessão fica completa quando um arco finito chega ao desfecho. *(inferred (strong))*

## Features
- [x] Cena narrada com escolhas e risco explícito (UVP_JOGAR + narrador Gemini em `/api/narrate`)
- [x] Mundo vivo: relógio, eventos autônomos, economia por mar, jornais e rumores
- [x] Tripulação começando vazia (máx. 12, 4 em combate), navio Lavender, recrutamento dentro da história
- [x] Combate sem dados em 5 eixos (`UVP_COMBAT_RESOLVER`) com ferimentos permanentes
- [x] Voz única por personagem (TTS PT-BR em `/api/tts`)
- [x] Save com slots, ledger e recuperação
- [ ] Todos os sistemas sob um único barramento, um único relógio e o motor de transações (hoje há dois de cada, e cerca de 320 mutações diretas de `state`)

## Your systems
- mundo vivo e cadeia causal · in the slice
- tripulação, navio e recrutamento · in the slice
- combate tático e poderes multiculturas · in the slice
- mistérios (verdade do autor × conhecimento do jogador) · in the slice
- economia, forja e viagem · in the slice
- narração por IA e voz · in the slice
- Mesa Mestre (governança e auditoria) · in the slice
- sistema de atualização · in the slice

## Keep
- As 76 travas canônicas de `state.locks` (ver `docs/master/MASTER_RULES_AND_RESTRICTIONS.md`). *(inferred (strong))*
- Era Única sem datas e idades travadas (`TIMELESS_SINGLE_ERA`, `agesLocked: true`). Decisão do usuário em 2026-12-19, segundo o manifesto.
- Nome da tripulação Fantasma das Chamas e do navio Lavender (LOCK-46, LOCK-47).

## Avoid
- Dados para o capitão (LOCK-04, LOCK-60).
- Multiverso (LOCK-10).
- Profecia de escolhido (LOCK-59).
- Adição manual de poderes, frutas, jutsus ou prisioneiros (LOCK-37..42).
- Spoilers fora do fog of war (LOCK-50).

## Out of scope
- Multiplayer. *(guessed)*
- Datas de calendário nas eras (arquivadas só na Nota Histórica da Mesa Mestre).
- Gráficos 3D ou mapa em tempo real. *(guessed)*

## Build order
1. Unificar a base: um barramento de eventos, um relógio e toda mutação de `state` pelo motor de transações. É o risco central, porque sem isso os sistemas não conversam.
2. Fazer a cena → consequência → próxima cena atravessar todos os motores com teste automatizado.
3. Consolidar persistência (um único IndexedDB) e tirar a dependência das CDNs (Tailwind, Lucide) para o jogo rodar offline.
4. Enxugar os blocos acumulados de `03-rules-authority.js`.

---
**Kill condition:** se, depois da unificação, uma escolha ainda não aparecer como consequência em pelo menos dois sistemas (mundo e tripulação), revisar a arquitetura antes de somar conteúdo. *(provisional)*

**Who it's for / what they feel:** jogadores de RPG de mesa e fãs de anime que falam português e querem sentir que o mundo continua sem eles. *(guessed)*

**Games you love / don't:** *(not given)*
