# Correções do diagnóstico: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** corrigir os sete problemas de código achados jogando (luta sem resposta, ação livre morta, viagem sem navio, narração fora de lugar, frase repetida, telas longas, botão de IA que dá erro) antes de ligar as técnicas das culturas.

**Architecture:** cada regra nova entra no dono dela: números em 02, conferência em 03, motores em 11, prosa em 07, desenho em 08. A cena só chama o motor e conta o que ele devolveu. A IA não toca em número nenhum.

**Tech Stack:** JavaScript do jogo (`public/js`), testes em VM e Chromium real (`scripts/`).

**Spec:** pedido do Jhon de 2026-12-24 ("corrigir esses problemas primeiro e depois ligar as técnicas") e o diagnóstico abaixo.

## O que foi medido antes de mexer

| # | Problema | Causa |
|---|---|---|
| 1 | Chefe do cais vai de 80 a 0 em 8 golpes sem revidar; a vitória só sai em nota | `advanceScene` chama `resolveTurn` num sentido só; a luta não passa de uma cena para a outra |
| 2 | Ação livre repete o texto e emenda frase de sistema | `renderJogar` publica o texto sem ação de motor |
| 3 | Dia 1, sem navio, zarpa até para o Inferno | `startVoyage` não confere navio; `meta.shipName` nunca é preenchido |
| 4 | Taverna e cais em alto-mar; "arma no navio" sem navio | os trechos não sabem se é mar, porto ou se há navio |
| 5 | "A palavra dada ainda pesa" em 54 de 60 cenas | 12 juramentos do mundo e 18 mistérios com uma chave cada um para o mesmo molde |
| 6 | Primeira escolha a 2,08 telas; aba Mundo com 24 telas | ordem e cartões sempre abertos |
| 7 | "Enriquecer prosa" dá erro sem servidor | a tela não sabe que o servidor não existe |

## Global Constraints

- Só celular. Letra mínima 12 px em rem. Números só em `mechanicalNotes`, nunca na prosa.
- Toda escrita de estado por `UVP_TRANSACTION_ENGINE`; toda ação do jogador passa por `ACTION_RULES`.
- Frase do mundo passa por `freshLine`. Não copiar falas das obras. Não editar `docs/lore`.
- As 288 técnicas das culturas ficam para a frente seguinte.

## Review Focus

- Save antigo no meio de uma viagem ou depois do arco 1: abre com navio, sem ficar preso.
- Capitão derrotado sem dinheiro nenhum: não fica negativo e o jogo segue.
- Ação livre com texto que cita regra proibida (dados, salto de tempo) ou alguém que não está ali.
- Fuga da ilha na crise do arco 5: a luta em andamento não engole as opções de fuga.
- Passagem sem dinheiro: paga com trabalho no convés, ninguém fica preso na ilha.

### Task 1: Luta com resposta (02, 03, 11, 07, 08)
**Interfaces:** `COMBAT_FLOW` em 02 (`defeat`, `restHpPct`); `UVP_COMBAT_RESOLVER.exchange(input) -> {ok, turn, reply|null, fallen|null}` e `retreat(foeId) -> {ok, reply, fallen}`; `scene.combatState = {active, defenderId, enemy, round, foeHp, foeMaxHp, captainHp, captainMaxHp, dealt, taken, result}` com `result` em `luta|vitoria|derrota|recuo`.
- [x] Teste `LUT-01` o inimigo revida e o capitão perde vida; `LUT-02` golpe que abre a guarda não leva revide; `LUT-03` a luta segue na cena seguinte só com opções de luta; `LUT-04` a vitória aparece na prosa e no título; `LUT-05` derrota custa dinheiro, horas e lesão, sem fim de jogo; `LUT-06` recuar encerra; `LUT-07` ninguém do bando, amigo ou derrotado vira alvo; `LUT-08` chefe D vencível em 5 a 10 trocas por um capitão novo
- [x] Implementar e desenhar o cartão da luta no alto da narração

### Task 2: Ação livre (07, 08)
**Interfaces:** `UVP_NARRATIVE_ENGINE.readFreeMove(text) -> {ok, label, outcome, meta, understood} | {ok:false, ask}`.
- [x] Teste `LIV-01` a `LIV-04` lutar, investigar, descansar, treinar, conversar, explorar, recrutar, viajar e comprar barco viram a ação certa; `LIV-02` sem correspondência, a prosa não tem frase de sistema nem muda número; `LIV-03` viajar sem destino pergunta e não gasta cena; `LIV-04` no meio da luta o inimigo não espera

### Task 3: Navio (01, 02, 03, 11, 07, 08)
**Interfaces:** `hasOwnShip(st?) -> boolean` em 01; `SHIP_RULES` em 02; `voyageBlock(from, to) -> null | {code, msg}`; `UVP_VOYAGE_ENGINE.buyBoat()`; `plan.passage = null | {price}`.
- [x] Teste `NAV-01` sem navio não sai do mar (`NO_SHIP`); `NAV-02` passagem na mesma região cobra ou põe para trabalhar, sem gastar casco; `NAV-03` Inferno só do portal (`HELL_GATE`); `NAV-04` o tesouro do arco 1 traz o barco; `NAV-05` comprar barco; `NAV-06` save antigo ganha navio; `NAV-07` destinos sugeridos são os alcançáveis

### Task 4: Narração no lugar certo e sem repetir (07, 09)
- [x] Teste `LUG-01` em 40 cenas de mar, nenhuma palavra de porto na voz do narrador ou do bando; `LUG-02` sem navio, nenhuma frase fala do navio do bando; `REP-03` em 60 cenas, o mesmo molde aparece em no máximo 6

### Task 5: Telas curtas (08, 09, 11)
- [x] Teste `TEL-01` no iPhone 13 a primeira escolha da cena 1 começa antes de uma tela; `TEL-02` a aba Mundo abre com no máximo 6 telas e nada some (tudo dentro de seções que abrem)

### Task 6: Enriquecer prosa (07, 08, build do PlayDrop)
- [x] Teste `PRO-01` sem servidor o botão não aparece e nenhuma mensagem de erro sai; com servidor e chave, aparece

### Task 7: O que entrou no caminho (itens 8 a 19)
Achados na mesma noite, jogando e lendo as telas. Provas em `scripts/test-diagnostico.mjs` (TXT, TEL, MES, ENC).
- [x] Mesa do Mestre e números de bastidor só com o modo mestre, em Opções (escolha do Jhon)
- [x] Textos de sistema reescritos para quem joga; código (`LOC-002`) vira nome só na hora de mostrar
- [x] Uma navegação só no celular, criação com o nome na primeira tela, um recado por vez
- [x] Campanhas guardadas, voz e conforto juntos na janela Opções
- [x] Leitura da enciclopédia (6 MB) baixada só quando se abre, com aviso e nova tentativa se falhar

### Task 8: Entrega
- [x] Hashes, CSS, `npm test`, `npx tsc --noEmit`, `npx vite build`, capturas e evidência, ADR 0013, `PROGRESSO.md`, PR
