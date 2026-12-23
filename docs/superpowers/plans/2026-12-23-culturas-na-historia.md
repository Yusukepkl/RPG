# As 12 culturas na história

**Situação:** feito em 2026-12-23. Decisões no ADR-0010; números e formato em `design/gdd/culturas-na-historia.md`.

Execução nativa, em etapas, na branch `jhonatan/project-thread-nxwcge` (saída da main 158035d).

**Meta:** as 12 culturas passam a ter história própria que anda sozinha: marcos no relógio do mundo, eventos no porto, personagens que aparecem, lembram e ajudam nos arcos, notícia, narrador e códex.

**Arquitetura:** textos no códex único (`docs/lore/codex`), regras e contas puras no fim de `02`; motor `UVP_CULTURE_ENGINE` em `11`, com fatia `enginesV6.cultures`; opções e sinais em `07`; painel do Mundo em `08`; capítulo do códex em `09`. Nenhum arquivo JS novo, nenhuma dependência nova.

**Spec:** regra 3 do Jhon (2026-12-20); `docs/lore/codex/culturas/` (marcos, eventos, festas, laços) e `docs/lore/codex/personagens/`; `docs/lore/narrador-tom-e-falas.md`; ADR-0003 e ADR-0008.

## Decisões
- **One Piece** já tem os 24 marcos do Chapéu de Palha. Ganha só os 6 eventos. As outras 11 culturas ganham 6 marcos e 6 eventos cada.
- **Marcos adaptados.** Os textos do Antigravity dão tema, região e elenco. Onde o marco repetia um arco famoso, mudam causa, virada e fim: a cena nasce do mar, do cais e do comércio deste mundo. Nada de fala copiada.
- **O mundo resolve sem o capitão.** Cada marco tem três fins (`melhor`, `padrao`, `pior`). A semente, o fim anterior e o ato do capitão pesam; nada é garantido. Diferente do Chapéu de Palha, aqui o ato muda o resultado.
- **Fins alternativos encadeiam.** O marco seguinte abre com uma frase para cada fim anterior.
- **Morto fica morto.** Personagem morto, no bando ou fora de cena vira "quem ficou no lugar de X", e a falta pesa no fim.
- **Agenda pura pela semente:** cada cultura começa num dia diferente; ilha da região, de preferência da cultura; ilha destruída troca por outra; não cai na ilha de um marco do Chapéu de Palha na mesma época, nem no palco do arco 5.
- **Preço de verdade:** o preço mostrado sai da mesma tabela que cobra (`CULTURE_COSTS`). Opção que o bando não pode pagar não aparece.
- **Eventos:** um por vez, na região certa, com peso para ilha da cultura, uma vez por partida e com folga entre eles; ignorar deixa a chance passar.
- **Laço com a cultura** (−5 a +5): vem só dos atos. Com 3 ou mais, a cultura ajuda no arco 5 (casco sofre menos na fuga, uma pista da verdade).
- **Festas, pessoas e laços:** 24 festas com calendário, 96 civis no banco de NPCs e os 66 laços entre culturas.
- **Fica de fora:** itens das culturas, `poder-em-cena` e história das ilhas do atlas fora do código.

## Regras globais
- Escrita só em transação; ação passa por `playerGate`; sorteio só pela semente; prosa sem número, rank ou código.
- Save antigo sem a fatia abre igual; marcos com dia já passado são resolvidos em silêncio, sem enchente de manchetes.
- IA só escreve prosa.
- Texto de mundo só no códex único; no código, regras e números.

## Interfaces
- 02: `CULTURE_TUNING`, `CULTURE_COSTS`, `CULTURE_SHORT_NAMES`, `CULTURE_MILESTONES`, `CULTURE_EVENTS`, `cultureSchedule(seedKey)`, `cultureOutcomeWeights({prev, act, absent})`, `cultureText(text, vars)`, `cultureDataIntegrity()`.
- 11: `UVP_CULTURE_ENGINE.{schedule, milestoneHere, milestoneAhead, aftermathHere, eventHere, act, actOnEvent, sceneTick, isAway, view}`.
- 07: ações `culture_act` e `culture_event`; 02: regra `culture_act` e `culture_event` (porto).

## Foco de revisão
1. Save antigo no dia 200: abre sem dezenas de notícias.
2. Ilha do marco destruída antes do dia.
3. Personagem morto ou dentro do bando citado no texto.
4. Sem moedas ou com pouca comida: a opção cobrada não aparece e nada fica negativo.
5. Crise do arco 5 na mesma ilha do marco: a crise manda.

## Etapas (teste primeiro, em `scripts/test-culturas.mjs`, `CU_ONLY=ID`)
- [x] 1. Dados e contas puras: CU-01 a CU-07.
- [x] 2. Marcos no relógio e escolha do capitão: CU-08 a CU-17.
- [x] 3. Eventos no porto: CU-18 a CU-20.
- [x] 4. Laços com os arcos, narrador, painel e códex: CU-21 a CU-27.
- [x] 5. ADR 0010, GDD, evidência com imagens, suítes, `PROGRESSO.md`, PR.
