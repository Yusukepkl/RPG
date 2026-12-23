# ADR-0009: Tripulação que age sozinha, procedência e ilha com memória

- **Status:** Accepted (2026-12-23)
- **Contexto:** item 3 da fila do `PROGRESSO.md`, a partir da análise das gravações do jogo anterior. Plano em
  `docs/superpowers/plans/2026-12-23-ideias-do-jogo-anterior.md`; números em `design/gdd/tripulacao-e-procedencia.md`.

## Contexto

O cartão de autonomia da cena era texto fixo: "revisou o casco" não mexia no casco, e o custo escrito não era
cobrado. As relações do bando guardavam um número que as telas liam como ficha. A ficha do tripulante mostrava
atributos e vida iguais para todos. A postura da ilha era sorteada, sem ligação com o que o bando fez nela.

## Decisão

1. **O cartão só mostra o que aconteceu.** `UVP_CREW_ENGINE.runFreeWill(scene)` roda na transação da cena, cobra o
   custo, aplica o ganho e grava em `enginesV6.crewLife`. `generateScene`, a voz, o Local e a IA leem
   `actsOfScene`. Nenhuma tela ou narrador cria ato.
2. **A escolha é função, gênio e necessidade** (`crewFreeActWeights`, função pura), com sorteio pela semente. O gênio
   sai do id da pessoa e não precisa de campo no save.
3. **Contrariar o capitão sobe a tensão, nunca baixa a afinidade.** A trava `relationNeverRegresses` continua.
4. **Uma chave por par de pessoas** (`crewRelationKey`, "A | B"). `migrateCrewRelations` converte o número antigo.
5. **Contramedida vem das regras do combate.** `powerCounterText` lê a matriz de natureza e as anulações.
6. **Procedência derivada de `inst.source`**, para valer em peça de save antigo. O motor só grava o que não dá para
   derivar: lugar (`origem`), registro e quem provou (`provado`).
7. **A ilha lembra.** `living.islandLog` guarda o que foi público em cada ilha. Postura, quem sofreu e quem ganhou são
   lidos dali e da reputação local. Ilha não visitada não mostra nada.

## Alternativas recusadas

- **Deixar a IA escolher o que o tripulante faz:** números e estado nunca mudam pela IA.
- **Afinidade que cai:** contraria uma trava do jogo.
- **Preencher FOR e DES por classe:** nenhum motor lê esses números; a ficha mostra o que tem efeito.
- **Tirar a aba Banco:** decisão em aberto do Jhon, fora desta frente.

## Consequências

- Save antigo abre igual; a memória das ilhas é refeita uma vez com o que já era público.
- Treino passa a render: nível alto da função pesa até 1,2 em `getCrewModifiers`.
- Mercador paga menos por peça de origem não provada.
- Testes em `scripts/test-ideias-jogo-anterior.mjs`.
