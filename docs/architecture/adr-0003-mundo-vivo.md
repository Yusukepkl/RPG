# ADR-0003: Mundo vivo com dono único e o jogador no meio dele

- **Status:** Accepted (2026-12-21)
- **Contexto:** auditoria técnica, Pacote V (mundo vivo, 7 itens aprovados pelo Jhon: rotina por
  hora, consequências e boatos, recompensa e jornal, economia viva, NPCs com objetivos, clima e
  mar, facções com agenda). Plano em `/mnt/project-files/auditoria/pacote-v-plano.md`.

## Contexto

O mundo "vivo" eram sorteios soltos: 04 sorteava eventos fixos, notícias e o giro das frutas;
05 mexia preços por cena; 09 guardava um caderno de agendas de NPC; 12 somava 0,15 no preço;
o clima trocava por botão; a Marinha "aparecia" pelo número da cena. Nada disso conversava
com o relógio único (ADR-0001) nem com as fatias com dono (ADR-0002), e a cena não tinha
como o jogador entrar no que as facções faziam.

## Decisão

1. **Tudo pela semente e pelo relógio.** Tempo (`weatherFrontAt`), passos de facção e bando
   (`factionTicksOn`, `planStep`), metas de NPC (`npcGoalFor`, `npcGoalDay`), rotina por hora e
   maré (`npcWhereAt`), preço (`islandMarketView`) e 600 bandos (`crewWeekStep`) são funções
   puras no 02, chamadas por `advanceDays` dentro da transação do dia. Mesma semente, mesmo mundo.
2. **Um dono por coisa viva.** `UVP_LIVING_WORLD` (11) é dono de `enginesV6.living` (facções,
   bloqueios, caçadas, atos, cartazes BNT, nota do bando, edições) e da lista única de notícias
   `state.morgansNews`; `UVP_NPC_ENGINE` das metas e da memória dos NPCs conhecidos;
   `UVP_ECON_ENGINE` do estoque. Campos antigos (`state.economy`, `meta.totalBounty`,
   `worldSim.headlines`, clima) viram leituras (`UVP_SLICES`).
3. **O jogador entra pela cena, com ação tipada.** Passo iminente na ilha do capitão vira três
   escolhas (seção 14.5: ajudar, atrapalhar, lucrar), com `engineAction: {type: 'faction_step'}`.
   A cena chama `UVP_LIVING_WORLD.interveneInStep`, que roda em transação: ajudar executa o passo
   uma vez (`completeStep`, o mesmo fecho do passo diário), atrapalhar atrasa o relógio e esquenta
   a facção, lucrar paga pela faixa do mar. Passo que espera marco não vira escolha.
4. **Pressão nos encontros.** `generateEncounter` (12) pergunta `encounterPressureHere` (calor das
   facções na região e caçada ao bando) e sorteia com semente própria; sem calor nem caçada o
   encontro é o mesmo de antes.
5. **A IA só recebe texto.** `narratorSummary` monta até 6 linhas (tempo, gente conhecida com a meta,
   passo iminente, quem manda, bloqueio, boatos que chegaram — só a versão espalhada) e vai no pedido
   `/api/narrate` como `livingWorld` (servidor corta em 6 × 160 e põe em `mundoVivo`). Nenhum número
   de estado, nenhuma verdade escondida, nenhum morto.
6. **Telas só leem.** Painéis de facções, jornal e cartazes, partes do preço e rotina da ilha (08/09)
   leem `factionsView`, `pressView`, `islandMarketView` e a presença; entregar preso chama
   `deliverPrisoner` (porto, Marinha no mar, preso com cartaz).

## Consequências

- Cada mudança do mundo tem rollback (transação) e sai igual no save e no load.
- Escolhas do jogador mudam o mundo sem trilho: atrasar a facção muda o dia em que o passo cai.
- Ainda fora deste ADR: estado criado durante a renderização em telas antigas de 08/09 (passo 12 da
  auditoria, Pacote F).
- Testes: `scripts/test-pacote-v.mjs` (V1 a V6, 68), `src/server/narrativeService.test.ts`.

## Dependências de ADR

- **ADR-0001** (relógio e barramento únicos): o mundo anda só por `advanceDays`/`advanceHours`.
- **ADR-0002** (fonte única das fatias): os campos antigos do mundo são espelhos dos donos acima.

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca; servidor Node com `tsx`. Nenhuma API nova de navegador.

## Requisitos de design atendidos

- Mundo vivo aprovado pelo Jhon (todas as 7 partes), `design/gdd/mundo-vivo.md`.
- `docs/lore/codex/faccoes/faccoes-e-bandos.md` 13 e 14, `docs/lore/codex/mundo/jornal-e-cartazes.md`.
- Regra 5 do projeto: a IA só escreve prosa; números e estado nunca mudam pela IA.
