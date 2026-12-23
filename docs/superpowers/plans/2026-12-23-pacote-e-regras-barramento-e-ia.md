# Pacote E: regras em toda ação, um barramento só e a trava da IA

Execução nativa, em etapas, na branch `jhonatan/project-thread-btmh0z` (saída da main 6f514da, já com os PRs 7 e 32).

**Meta:** nenhuma ação do jogador mexe no estado sem passar pela autoridade de regras; existe um barramento de domínio só; e um teste prova que a IA só muda prosa.

**Arquitetura:** a tabela de regras por ação e a conta pura ficam no módulo 02; a autoridade (03) junta os fatos do estado e decide; os motores (05, 11, 12) e a tela (08) perguntam antes de abrir a transação. `AppEventBus` vira fachada do `UVP_EVENT_BUS`.

**Spec:** `/mnt/project-files/auditoria/etapa1-2-diagnostico-e-plano.md`, seções 4.2 e 4.4 (passos 10 e 11). A parte "remoção dos `*_EXT` mortos" do passo 10 já foi feita no PR 9.

## Regras globais
- Toda escrita em transação; a IA só escreve prosa, números e estado nunca mudam por ela.
- Ordem de carga 01..09, 12, 11, 13, 10. Hashes de `updates/registry.json` depois de mexer em `public/js`.
- Passo do mundo não é ação do jogador: `acquireItem`, `logSocialEvent`, `applyWear` e parecidos seguem sem porteiro próprio.

## Problemas achados no código
- Com o navio no mar dá para comprar, vender, forjar, reparar, segurar carga, abastecer, subornar e pegar empréstimo (a ilha atual continua sendo a de saída).
- Trégua de facção de graça e sem limite; esconder a bandeira funciona com o porão vazio; o mesmo preso pode ser interrogado sem fim; descansar pelo painel não gasta tempo.
- `meta.mode` é uma segunda verdade sobre estar no mar, trocada à mão por uma tela morta (`renderLocal`).
- A cena tipada (`engineAction`) só é conferida pelo texto, não por quem ela envolve.
- `Number(hull || 100)`: casco 0 vira 100 e some o aviso.
- "Testar 2 Cenas" da Mesa grava NPC, dívida e dinheiro de teste na campanha; "Limpar Testes" zera dia, cena e berries.
- A prosa da IA que chega depois de o jogador avançar cai na cena antiga e responde "deu certo".

## Interfaces
- 02: `ACTION_RULES[id] = { label, port?, blackMarket?, minSupplies?, once?: 'dia' | 'sempre' }`; `checkActionRule(id, facts) → [{ code, msg }]` com `facts = { atSea, destroyed, blackMarket, supplies, day, lastDay, done }`; `SCENE_ACTION_RULES[tipo] = id`.
- 03: `validateAction(label, { actionId, lastDay, done, ... })` aplica a tabela; `UVP_RULES_AUTHORITY.gate(actionId, meta) → null | { ok:false, msg, reason, blockedByRule }`.
- 11: `UVP_COMBAT_RESOLVER.takeRest()` = descanso do painel, 8 horas no relógio único.
- Códigos: `ACTION_UNKNOWN`, `NEEDS_PORT`, `LOCK-BLACK-MARKET`, `COST-SUPPLIES`, `ALREADY_TODAY`, `ALREADY_DONE`, `CAUSALITY-LOC-DESTROYED`.

## Foco de revisão
1. Seguro comprado junto com a partida (`startVoyage` com seguro) continua funcionando: ele é pago antes de o navio sair.
2. Save antigo com `meta.mode = 'sea'` e sem viagem volta a contar como atracado.
3. Save antigo com restos do teste de 2 cenas: some o que é de teste, ficam dia, cena, dinheiro e o resto.
4. Ação bloqueada não muda nada além do registro de regras.
5. Resposta da IA com números, chaves a mais, tipos errados ou atrasada.

## Etapas (teste primeiro, em `scripts/test-pacote-e.mjs`)
### 1. Regras em toda ação do jogador (02, 03, 05, 07, 08, 11, 12, 13, 01)
- REG-01 a tabela é congelada e toda ação citada no código existe nela; REG-02 no mar, cada ação de porto devolve `NEEDS_PORT` e o estado não muda; REG-03 atracado, as mesmas ações não são barradas pela regra de porto; REG-04 trégua uma vez por dia por facção; REG-05 esconder exige 4 de mantimentos; REG-06 preso interrogado uma vez; REG-07 `takeRest` anda 8 horas; REG-08 `meta.mode` segue a viagem; REG-09 cena com alvo morto é barrada antes de gastar turno; REG-10 seguro na partida; REG-11 casco 0 gera aviso; REG-12 ilha destruída não vende nem gera morador.
- `renderLocal` sai (a tela viva é `renderLocalV2`).
### 2. Um barramento só e teste de 2 cenas fora do jogo (02, 03, 08, 01)
- BUS-01 `AppEventBus.on` recebe o que o `UVP_EVENT_BUS` emite e vice-versa; BUS-02 inscrição feita antes da carga do 12 funciona; BUS-03 `UVP.bus` (tela) não vaza para o domínio.
- SCN-01 duas cenas reais em sequência por `advanceScene`, com tempo, diário e história coerentes e nada fictício; SCN-02 a Mesa não tem mais botão que mexe na campanha; SCN-03 limpeza de restos antigos.
### 3. Trava da IA (07)
- IA-01 resposta maliciosa: o estado inteiro fica igual, fora `currentScene.paragraphs` e `currentScene._aiEnriched`; IA-02 resposta atrasada devolve `STALE_SCENE` e não escreve; IA-03 erro e tipos errados não escrevem; IA-04 a escrita da prosa passa por transação.
### 4. Fechamento
- ADR 0005, evidência com captura, adendo da auditoria, hashes, `npm test`, `tsc`, `vite build`, `PROGRESSO.md`, memória e PR.
