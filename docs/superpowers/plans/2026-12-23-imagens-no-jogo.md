# Imagens geradas no jogo: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** toda pessoa, ilha e peça do jogo ganha imagem em estilo anime, presa à ficha: do acervo quando existe, desenhada na hora quando não existe, silhueta enquanto espera.

**Architecture:** o servidor é dono da receita, da chave e do limite de gasto (`src/server/illustrationService.ts`). O módulo 07 dá a etiqueta `<img>` com a silhueta e o assunto. O módulo novo 14 troca a silhueta pela imagem: acervo, depois aparelho, depois servidor. A partida nunca é escrita.

**Tech Stack:** `@google/genai` (Interactions API, `gemini-nano-banana-3`, 1K), IndexedDB à parte do save, Vite para o índice do acervo.

**Spec:** pedidos do Jhon de 2026-12-23 (personagens novos, ilhas, itens e o conteúdo que já existe) e `design/art/guia-ilustracoes.md` (PR 49).

## Global Constraints

- A imagem nunca muda número nem estado; nada de imagem dentro do save.
- Chave só no servidor. Limite diário no servidor, guardado em disco: reiniciar não zera a conta.
- O nome próprio nunca vai no pedido; o segredo de mestre também não.
- Não editar `public/assets/img/` (Antigravity) nem `design/art/guia-ilustracoes.md` (PR 49).
- Custo oficial (aistudio.google.com/docs/pricing, conferido em 2026-12-23): US$ 0,0336 por imagem 1K, sem cota grátis.

## Review Focus

- Sem chave, sem servidor (PlayDrop) ou sem internet: silhueta, sem erro na tela e sem pedidos repetidos.
- Duas telas com a mesma pessoa ao mesmo tempo: um pedido só.
- Limite do dia atingido no meio da fila: a fila para e o jogador é avisado uma vez.
- Duas campanhas com pessoas de mesmo nome: cada uma com seu rosto.
- Boato: só silhueta, porque o capitão ainda não viu a pessoa.
- IndexedDB indisponível: a imagem aparece nesta sessão.

### Task 1: Servidor
- [x] Teste `src/server/illustrationService.test.ts`: validação, receita igual ao guia, criança, limite diário que sobrevive a reinício, pedido repetido usa o disco, recusa devolve a cota
- [x] `src/server/illustrationService.ts` e rotas `GET /api/ilustracao/status` e `POST /api/ilustracao`
### Task 2: Índice do acervo
- [x] `scripts/lib/acervo-index.mjs` e plugin do Vite: `/assets/img/indice.json` no desenvolvimento e no build
### Task 3: Etiqueta e ficha visual (07)
- [x] `illustrationFicha`, `illustrationImg`, silhueta por classe, tipo de ilha e tipo de peça; troca de `getCharacterAvatarUri`
### Task 4: Módulo 14
- [x] acervo, aparelho, servidor; fila; janela da imagem; escolha "Imagens" nas preferências
### Task 5: Telas
- [x] Jogar ("Nesta cena" e o topo com a ilha), Local, Dossiê, Tripulação, Equipamento, Atlas
### Task 6: Provas
- [x] `scripts/test-imagens.mjs`, suíte inteira, tsc, build, capturas, ADR 0010, GDD, PROGRESSO
