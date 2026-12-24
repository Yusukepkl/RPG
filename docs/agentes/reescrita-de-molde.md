# Reescrita do texto de modelo do códex (ilhas e tripulações)

Regras para o agente de texto (Jules, Gemini ou outro) que reescreve um bloco de ilhas ou de tripulações. Cada tarefa
diz o arquivo e o primeiro e o último ID do bloco.

## Onde mexer
- Só no arquivo e nos IDs que a tarefa pede, dentro de `docs/lore/codex/ilhas/` ou `docs/lore/codex/tripulacoes/`.
- Em cada entrada, reescreva só o texto depois dos rótulos que já existem nela: Autoridade, Economia, Conflito atual,
  História e Boato nas ilhas; História e memberHistory nas tripulações.

## O que não pode mudar
- O título `## ID — Nome`, a linha entre crases logo abaixo e o comentário `<!-- dados: ... -->` ficam exatamente como
  estão.
- Os rótulos ficam iguais, com o mesmo texto entre `**` e os dois-pontos. Não crie nem apague linhas de rótulo, e cada
  texto fica numa linha só.
- Não mexa em código (`public/js`, `scripts`, `src`, `server.ts`), nem em `public/js/00-codex-dados.js` ou
  `public/js/codex/textos.js`, nem em `GEMINI.md`, `TAREFAS.md` ou `docs/antigravity-status.md`.
- Não mexa em entrada cujo ID começa com `RUN-`, nem em arquivo de Runeterra, nem em outro branch.
- Não faça merge nem force-push.

## Como escrever
- Português do Brasil, com acento.
- Cada ilha e cada tripulação com texto próprio: nenhuma frase pode se repetir no arquivo, nem com os blocos já
  reescritos.
- O texto combina com a linha entre crases: mar, cultura, perigo, tier, tipo de ilha, postura, capitão, membros e
  recompensa.
- Ilha: Autoridade diz quem manda; Economia, do que vivem; Conflito atual, o problema de agora; História, como a ilha é e
  de onde veio, em 2 ou 3 frases; Boato, uma conversa de cais que dê vontade de ir ver, sem repetir o Conflito atual.
- Tripulação: História diz quem são, de onde vieram e o que querem, em 2 ou 3 frases, sem "atua no", sem repetir o nome
  e o mar e sem ponto duplo no fim; cada memberHistory conta o que aquela pessoa fez, com motivo.
- Sem número (nem por extenso), código, ano, palavra de sistema (rank, missão, objetivo, NPC) e sem viagem no tempo.
- Os blocos já reescritos do mesmo arquivo servem de exemplo do tom.

## Como entregar
1. Parta da `main` atualizada.
2. Reescreva de 25 em 25 entradas, com um commit a cada 25: `docs(lore): bloco <arquivo> <primeiro ID> a <último ID>`.
3. Rode `npm install` (se preciso), `npm run codex` e `node scripts/test-codex-unico.mjs` para conferir. Depois desfaça as
   mudanças nos arquivos gerados (`git checkout -- public/js`), porque o Claude gera esses arquivos ao juntar.
4. Abra um PR para a `main` com o arquivo, o primeiro e o último ID feitos.
5. Se a cota estiver acabando, pare no último grupo de 25 completo, faça o commit, abra o PR e diga em qual ID parou.

## Pela API do Gemini (sem agente)
O workflow `.github/workflows/reescrita-gemini.yml` faz o mesmo trabalho com o segredo `GEMINI_API_KEY`: em Actions,
"Reescrita do códex pelo Gemini", "Run workflow", com os números das tarefas (1 a 22, lista em
`scripts/codex/reescrever-molde.mjs`). Cada tarefa vira um branch `gemini-api/tarefa-N` e um PR. O script confere cada
entrada (rótulos iguais, sem número, sem frase repetida no arquivo) e devolve ao Gemini o que não passar.
