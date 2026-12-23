# Passada de skills pelo app inteiro: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** aplicar no jogo inteiro as skills instaladas (playtest, saves, desempenho, interface, acessibilidade, voz) e corrigir o que a auditoria no navegador mostrou.

**Architecture:** correções na origem, nos módulos que já são donos de cada assunto (saves em 01, telas em 08, tempo em 09, índice em 12, narração em 07). As telas continuam só desenhando (ADR 0007). Nada de sistema paralelo novo.

**Tech Stack:** JavaScript do jogo (`public/js`), Tailwind compilado por `scripts/build-game-assets.mjs`, Playwright e axe-core só como ferramenta de teste.

**Spec:** pedido do Jhon de 2026-12-22 (item 4 da fila do `PROGRESSO.md`) e a auditoria abaixo.

## Achados da auditoria (medidos antes de mexer)

| Skill | Achado | Medida |
|---|---|---|
| save-systems | Com o armazenamento cheio, o jogo segue sem aviso e reabre num save velho | jogou até a cena 6, reabriu na 2 |
| save-systems | A recuperação do IndexedDB não confere de novo o progresso depois de esperar o banco | voltou da cena 4 para a 2 no meio do jogo |
| web-game-playtest | No celular a narração começa em y=2640 e as escolhas em y=3559 | tela de 740 px |
| game-ui-ux | Buscas e listas perdem o foco a cada letra | 4 buscas, 5 listas, 2 grupos de rádio |
| game-ui-ux | Janelas sem papel de diálogo, sem foco preso e sem devolver o foco | 3 janelas |
| game-ui-ux | Textos de 8 a 11 px que não crescem com a "letra G" | cerca de 500 usos |
| game-ui-ux | Cabeçalho e barra ocupam 55% da tela deitada (360 px) | |
| performance | 230 a 1360 ms por escolha, crescendo (CPU 4x mais lenta) | save 2,5 s e índice 1,6 s em 40 cenas |
| performance | Dossiê desenha 349 itens de uma vez | 94.493 px de altura |
| voz | O mesmo parágrafo aparece até 24 vezes em 60 cenas; a mesma opção em 49 de 60 | |
| audio-design | Contexto único, barramentos, limitador, ducking e pausa em aba oculta | sem defeito: nada muda |

## Global Constraints

- A IA só escreve prosa; números e estado nunca mudam por ela.
- Tela não escreve em `state`.
- `node scripts/registry-hashes.mjs` depois de mexer em `public/js`; `node scripts/build-game-assets.mjs` com classe ou tema novo.
- Não tocar nos arquivos do Antigravity nem nos das outras duas frentes sem necessidade.
- Texto mínimo de 12 px na letra padrão; contraste mínimo de 4,5:1.

## Review Focus

- Armazenamento cheio e IndexedDB também indisponível: avisa que não salvou.
- Fechar o jogo logo depois de uma escolha com o armazenamento cheio: reabre na última cena.
- Slot salvo só no IndexedDB: aparece como ocupado e carrega.
- Save antigo sem os campos novos: abre e joga.
- Letra G no celular de 360 px: nada sai da tela.

### Task 1: Saves (01)
- [x] Teste: `SAV-01` (recuperação não volta progresso), `SAV-02` (cheio, reabre na última cena), `SAV-03` (slot só no IndexedDB), `SAV-04` (os dois falham: aviso e selo "Não salvo")
- [x] `attemptBootAutoRecovery`: conferir `_uvpHasMeaningfulProgress(state)` de novo depois de cada espera
- [x] `saveState`: se o localStorage falha e o IndexedDB confirma, apagar a cópia velha do localStorage; se os dois falham, avisar uma vez
- [x] `_uvpWriteSlotEnvelope`: mesma regra, deixando no localStorage só um cartão do slot (`payloadIn: 'indexedDB'`, dia, cena, data)
- [x] `tx.onabort` resolve `false` (hoje a promessa nunca termina)

### Task 2: Desempenho (01, 12)
- [x] Teste: `PER-01` um `saveState` serializa o estado uma vez e grava as duas chaves numa transação; `PER-02` o índice remontado é igual ao calculado do zero
- [x] `_uvpQueueIdbSave(keys, serialized)`: junta os saves da mesma tarefa
- [x] Guardar os termos de cada documento do índice pelo texto

### Task 3: Tela Jogar (08, 09, game.html)
- [x] Teste: `JOG-01` a ordem no DOM é cena, narração, escolhas, ação livre, apoio; `JOG-02` no celular a narração começa na primeira tela
- [x] Reordenar `renderJogar`; painéis de apoio num bloco `#jogar-apoio` abaixo

### Task 4: Foco, janelas e nomes (01, 02, 04, 06, 08, 09, 11, 13, game.html)
- [x] Teste: `ACC-01` foco fica nas buscas e listas; `ACC-02` janela prende e devolve o foco; `ACC-03` nome em todo controle e texto alternativo em toda imagem (o axe rodou fora da suíte, sem falhas)
- [x] `preserveFocusRefresh` acha o alvo por id ou por nome e valor; os redesenhos passam por ele
- [x] `openDialog(el, opts)` e `closeDialog(el)` em 01, usados pelas janelas
- [x] Nomes nas listas, imagens e áreas de rolagem

### Task 5: Texto e cabeçalho (build-game-assets, game.html)
- [x] Teste: `TXT-01` nenhum texto visível abaixo de 12 px; `TXT-02` a narração cresce na letra G; `CAB-01` cabeçalho grudado ocupa no máximo 20% no celular
- [x] Tamanhos de letra em rem, com piso de 0,75rem, no build do CSS

### Task 6: Dossiê (08)
- [x] Teste: `DOS-01` no máximo 18 itens e 18 frutas por página, e a busca alcança todos

### Task 7: Repetição do narrador (07, 09)
- [x] Teste: `REP-01` em 60 cenas, nenhum parágrafo de mundo se repete dentro de 8 cenas; `REP-02` a opção de provisões varia o texto e não aparece em mais da metade das cenas
- [x] Memória curta dos apartes no estado, limitada, criada em `hydrateGameState`

### Task 8: Entrega
- [x] `npm test`, `npx tsc --noEmit`, `npx vite build`, auditoria "depois", screenshots e evidência em `production/qa/evidence/`, `PROGRESSO.md`, PR
