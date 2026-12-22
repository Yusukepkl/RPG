# Pacote A5: arcos 2 a 5, catástrofe e Supernovas

Execução nativa, em etapas, na branch empilhada sobre o PR 7 (o Jhon aprovou o pacote na fila e mandou começar em 2026-12-22).

**Meta:** depois do arco 1, a história segue por três arcos livres que plantam sementes e chega ao arco 5, em que o bando leva a culpa de uma catástrofe, o capitão age de verdade contra o Governo e três membros viram Supernovas.

**Arquitetura:** dados e contas puras no módulo 02; camada dinâmica do códex no 12; diretor `UVP_ARCS` no 11, no mesmo molde do `UVP_ARC1`; opções e ações da cena no 07; telas em 08 e 09 só leem. Tudo sai da semente da campanha.

**Spec:** `docs/lore/arcos-2-a-5-e-a-catastrofe.md` (as seções citadas abaixo são dela).

## Regras globais
- Toda escrita em transação; a IA só recebe texto público e só devolve prosa.
- Arcos 2 a 4 nunca bloqueiam nem forçam. As opções deles entram depois das normais; as do arco 5, antes.
- Prosa do narrador sem número, código nem palavra de sistema. Nada copiado das obras.
- `SUPERNOVA_THRESHOLD` 100.000.000; `ARC3_MAX_DAYS` 40; `ARC5_MAX_DAYS_IN_PARADISE` 90; `k_rank` 8 mi; `k_feito` 3 mi; pesos 1 / 0,8 / 0,65; `EVIDENCE_COUNT` 2.
- Travas antigas (`RETIRED_STORY_LOCKS`, `maxPlayerSupernovas`) não voltam.

## Decisões que a spec deixa abertas
- **Arquipélago de passagem:** o atlas não tem um. São as ilhas GL-380 a GL-400 (fim da numeração da Grand Line), sem as de rumor e sem a ilha do marco 15. Primeira metade do Paraíso: GL-001 a GL-200. As ilhas de marco (GL-401 em diante) não têm posição e não fecham arco.
- **Conspirador:** o motivo sai primeiro da semente. Quem é do banco só serve se tiver aquele motivo (o Comodoro Vilela tem verba e cargo); nos outros casos o gerador cria um. Assim nem toda partida tem o mesmo culpado.
- **Cartazes e Pior Geração no códex** são lidos de quem já é dono do dado (`living.posters` e `supernovaCrews`), sem cópia. O resto fica em `state.codexDynamic`.
- **Sair do lugar antes da crise:** a catástrofe acontece no próximo porto. Zarpar pelo mapa durante a crise conta como furar o cerco.
- **Bando que pula a passagem** (chega à Ilha dos Homens-Peixe ou ao Novo Mundo): gatilho atrasado no primeiro porto. No Inferno, espera sair.
- **Feitos dos tripulantes:** hoje quase todo ato é do capitão. A cena passa a oferecer "deixar {tripulante} cuidar disso", que dá feito público a ele.
- **Antes do arco 5,** cartaz de ninguém do bando passa do limiar. Depois, só os três passam.
- **Capturado na fuga** guarda a vaga no bando até o resgate.

## Foco de revisão
1. Save antigo com arco 1 fechado e navio já na Grand Line: os arcos abrem na ordem, sem erro.
2. Jogador que só passa dias pelo painel, sem cena: o gatilho atrasado ainda abre o arco 5.
3. Bando de uma ou duas pessoas: o arco 5 espera e chama gente, sem travar o resto.
4. Jogador pacífico, sem nenhum choque com a Marinha: a armação ainda usa fatos reais.
5. Braço direito, testemunha ou conspirador mortos antes ou durante o arco 5.
6. Transação que falha no meio do clímax: nada fica pela metade.

## Etapas
### 1. Códex e mistérios criados na partida (12, 11, 09)
- `UVP_WORLD_CODEX.writeDynamic(entry, tx)` cria ou atualiza; `nextDynamicId(kind)`; `listDynamic()`. Evento `CODEX_ENTRY_WRITTEN`.
- `buildCodexIndex` junta as camadas; `getCodexAudit().ok` compara com `entityTotal + dynamicTotal` e procura vazamento da verdade.
- Mistério `MYS-D001` funciona em `collectClue`, `crossReference` e no novo `confirmMystery`.
- Corrigir `collectClue`, que passava um estado inexistente ao `discoverEntity` e deixava o mistério oculto.
- Testes COD-01 a COD-06.
### 2. Arcos 2 a 4 (02, 11, 12)
- Dados `ARC_DEFS`, `ARC_TUNING`, `CATASTROPHE_TYPES`, `ARC_CLIMAX_ACTS`, `ARC_CONTRACTS`, `CONSPIRATOR_*`; puras `generateCatastrophe`, `forgeEvidence`, `rankPublicDeeds`, `supernovaBounties`, `climaxNickname`, `pickPassageStage`.
- `UVP_ARCS`: abre e fecha arcos, planta S2-a a S4-b, conta feitos, converge os bandos jovens.
- Testes ARCS-01 a ARCS-12 (aceite 1, 2, 5, 8 e 9).
### 3. Arco 5 (11)
- Chegada, escalada, crise, ato, fuga e eco; marcos C1 a C8; resgate e investigação da verdade.
- Testes ARCS-13 a ARCS-28 (aceite 3, 4, 6 e 7).
### 4. Cena, narrador e telas (07, 08, 09)
- Opções e ações tipadas; linha pública do arco no `narratorSummary`; cartão dos arcos, página da Pior Geração e entradas dinâmicas no códex; checagens de saúde que exigiam 10 bandos.
- Testes ARCS-29 a ARCS-34, com o fluxo inteiro jogado pelas opções em três sementes.
### 5. Fechamento
- Navegador real com capturas em `production/qa/evidence/`; ADR 0004; GDD curto; hashes; `npm test`, `tsc`, `vite build`; `PROGRESSO.md`; PR.
