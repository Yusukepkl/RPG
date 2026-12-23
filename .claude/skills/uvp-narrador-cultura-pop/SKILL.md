---
name: uvp-narrador-cultura-pop
description: Regras e mapa do narrador vivo de "Uma Vida de Pirata" (UVP). Use ao criar ou mudar ilhas, culturas, figuras de anime/Marvel/DC, story cards, prompts do Gemini em src/server/narrativeService.ts, falas e vozes, ou qualquer texto que o narrador gere ou leia.
---

# Narrador vivo de cultura pop (UVP)

Skill escrita para este repositório. Ela junta as regras de mundo que o jogo já impõe e diz onde cada peça mora, para que um novo conteúdo de anime, Marvel ou DC entre sem quebrar os outros sistemas.

## Premissa do mundo (não negociável)

- Um único oceano, o mundo de One Piece. **Sem multiverso.** Naruto, Jujutsu, Black Clover, X-Men, Marvel/DC e outras fantasias existem como **ilhas, clãs e tradições** deste mesmo mundo (`public/js/01-state-and-world-catalogs.js`, comentário do topo e `storyCards`).
- Era única: nunca cite anos numéricos, "CM" ou timeskip.
- O narrador dita o mundo. O jogador não sorteia eventos e não é o centro do universo. Sem ajuda conveniente e sem plot armor (`storyCards` `sc-soberania` e `sc-regras`).
- Consequência real: Haki não vem cedo, a Grand Line só abre após missões e mistérios, uma recusa pontual não regride uma relação.

## Onde cada sistema mora

| Peça | Arquivo | Observação |
|---|---|---|
| Culturas (`CULTURES`), figuras (`fig-*`), `storyCards`, `VOICE_POOL` | `public/js/01-state-and-world-catalogs.js` | Novas culturas entram aqui primeiro |
| Poderes e regras de poder | `public/js/02-rules-and-power-catalogs.js`, `03-rules-authority.js` | A autoridade de regras valida a ação **antes** da narrativa |
| Narrativa determinística e pedido à IA | `public/js/07-narrative-engine.js` (`generateScene`, `requestAiEnrichment`) | A IA só troca prosa, nunca números |
| Voz e áudio | `public/js/06-voice-audio-engine.js`, `/api/tts` em `server.ts` | Variantes pt-BR permitidas em `ALLOWED_VARIANTS` |
| Prompt e chamada do Gemini | `src/server/narrativeService.ts` (`buildNarrationPrompt`, `generateAiNarration`) | Usa a Interactions API com `response_format` JSON |
| Tom, voz e falas do narrador | `docs/lore/codex/guias/narrador-tom-e-falas.md` (guia) e `src/server/narratorVoice.ts` (versão curta no prompt) | Leia o guia antes de escrever qualquer texto do Narrador, fixo ou de IA |

Ordem de carga dos scripts em `game.html`: 01..09, 12, 11, 13, 10. Um símbolo novo precisa existir antes do script que o usa.

## Contrato da camada de IA

A IA é uma camada de **prosa**. O que ela devolve é `atmosphericParagraph` (2 a 3 frases), `captainLine` (1 fala) e `worldHook` (1 frase), em pt-BR e JSON válido. Ao mudar o prompt:

1. Mantenha as quatro regras invioláveis do `systemInstruction` (mundo único e era única; não revelar segredos nem mudar estado; não inventar nem ressuscitar NPCs fora de `npcsVivosNoLocal`; só JSON).
2. Todo campo novo do contexto passa por `validateNarrateRequest` e tem limite de tamanho.
3. A saída passa por `sanitizeNarrativeOutput` no cliente. Não confie em texto da IA para berries, HP, mortes, travas ou inventário.
4. Para detalhes da API (modelos, `thinking_level`, esquemas, streaming), use a skill `gemini-api-dev`. O projeto usa `@google/genai` ^2.4.0: confira a versão antes de seguir um exemplo que peça outra.
5. Nunca coloque a chave do Gemini no cliente nem em arquivos do repositório. Ela fica no ambiente do servidor.

## Trazer um personagem ou poder de anime, Marvel ou DC

1. **Escolha a cultura.** Use uma de `CULTURES` ou crie uma nova com o formato `Nome do eixo (Obra)`. A cultura vira uma ilha ou um clã, nunca outro universo.
2. **Traduza o poder para as regras do mundo.** Diga de onde vem (fruta, linhagem, técnica, grimório, mutação), quanto custa e qual o limite. Registre no catálogo de poderes, não só no texto.
3. **Figura real da obra ou original?** As duas convivem (`sc-figuras`). Personagem original leva `(original)` no nome e `origin: 'Original'`. Figura de obra existente entra primeiro como rumor (`status: 'rumor'`), com `lastSeenDay` e `memoryNote`.
4. **Voz.** Escolha um ator do `VOICE_POOL` cujo timbre combine. A fala deve soar como a personagem sem copiar falas da obra.
5. **Story card.** Se a regra nova precisa ser lembrada pelo narrador, crie um card com `keys` em minúsculas e texto curto.
6. **Teste.** Rode os testes de `scripts/test-*.mjs` com `node` (não há `npm test`).

### Respeito às obras de origem

- Escreva texto próprio. Não copie falas, diálogos, letras ou trechos de mangá, quadrinho ou roteiro. Referências curtas a nomes, técnicas conhecidas e traços de personalidade servem de homenagem; parágrafos copiados não.
- Prefira mecânicas e nomes próprios do jogo para tudo que for central. Figuras de obras existentes funcionam melhor como convidadas raras e marcantes.
- Não use logos, artes ou trilhas das obras dentro de `public/`.

## Ritmo de mestre vivo

- **Cena = pressão + escolha.** Cada cena mostra o que o mundo está fazendo sem o jogador e oferece uma escolha com custo.
- **O mundo anda sozinho.** Manchetes públicas, rumores e rivais mudam entre cenas (o relógio é `state.worldDay` e `worldSim.day`, sincronizados em `11-expansion-engines-v6.js`).
- **Fale pelas consequências.** Ferimentos, casco e suprimentos baixos aparecem na prosa antes de aparecerem num número.
- **Ganchos sem spoiler.** `worldHook` aponta para algo que o jogador pode investigar, nunca revela segredo de mestre.

## Skills vizinhas

- `gemini-api-dev`, `gemini-live-api-dev`, `gemini-embeddings-rag`: chamada ao Gemini, voz em tempo real e memória de lore por busca.
- `worldbuilding`, `character-management`, `voice-style`, `genre-craft`, `plot-structure`, `scene-craft`, `interactive-fiction`, `premise-workshop`, `theme-craft`: ofício de história. Elas esperam um projeto de livro em Markdown; aqui, aplique os métodos e grave o resultado nos catálogos do jogo.
- `game-sfx`: efeitos sonoros para golpes, poderes e interface.
