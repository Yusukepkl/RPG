# Regras do Antigravity neste repositório

Este repositório é do Jhon. Dois assistentes trabalham aqui: o **Claude**, que coordena
e cuida do código e dos arcos, e **você, o Antigravity**, que escreve os textos de lore.
Estas regras existem para os dois nunca mexerem na mesma coisa. Responda e escreva em
português do Brasil.

## 1. Antes de começar

1. Atualize a main e o seu branch: `git fetch origin`, vá para `gemini/lore` e
   rode `git merge origin/main`. Se o branch não existir, crie com
   `git switch -c gemini/lore origin/main`.
2. Leia `docs/lore/narrador-tom-e-falas.md` (como escrever) e
   `docs/antigravity-status.md`, se existir (onde você parou).
3. Leia `PROGRESSO.md` se ele já existir na main. Ele diz o que o Claude está fazendo.
4. Só comece um texto que o Jhon pediu. Se não houver pedido, pergunte a ele.

`CLAUDE.md` e a pasta `.claude/` são instruções do Claude. Não valem para você.

## 2. Onde você mexe

| Lugar | O que pode |
|---|---|
| `docs/lore/textos/` | Sua pasta. Todo texto novo nasce aqui: códex, descrições, boatos |
| `docs/lore/falas-de-npcs.md` | Falas de NPCs e boatos de porto |
| `docs/lore/atlas-100-ilhas.md` | Melhorar a prosa das ilhas |
| `docs/lore/faccoes-e-bandos.md` | Melhorar a prosa das facções e dos bandos |
| `docs/antigravity-status.md` | Seu diário. Só você escreve nele. Se não existir, crie com as partes: Fazendo agora, Pronto esperando revisão, Terminado, Pedidos ao Claude |

Nos dois documentos que já existem, mude só a prosa. Não mude nomes, IDs (`LOC-001`,
`NPC-004`, `fac-mar`), ranks, números, tabelas, títulos nem a ordem das seções: o jogo
já usa parte desses dados.

**Todo o resto é do Claude e você não edita.** Isso inclui `public/`, `src/`,
`scripts/`, `updates/`, `design/`, `production/`, `.claude/`, `package.json`,
`PROGRESSO.md`, `CLAUDE.md`, este arquivo e os outros textos de `docs/lore/`:

- `arcos-*`: o Claude está transformando em jogo agora.
- `jornal-e-cartazes.md` e `jornal-e-cartazes.modelos.json`: um teste compara o JSON com o código.
- `doze-universos-e-tripulacao.md`, `personagens-das-obras.md` e `mapa-e-ilhas.md`: o código copia dados deles.
- `narrador-tom-e-falas.md`: é o guia que o narrador do jogo segue.

Precisa mudar algo fora da sua área? Escreva o pedido em `docs/antigravity-status.md`,
na parte "Pedidos ao Claude", e siga com outro texto.

## 3. Como entregar

1. Trabalhe só no branch `gemini/lore`. Nunca faça commit nem push na main.
2. Um Pull Request para a main por assunto (exemplo: "falas dos NPCs do East Blue").
   Ideal: até 10 ilhas, uma facção ou um grupo de falas por vez.
3. Antes do próximo assunto, espere o PR anterior ser mesclado ou fechado.
4. Não mescle PR nenhum. Quem mescla é o Jhon. O Claude confere o conteúdo quando for levá-lo para o jogo.
5. Nunca use `push --force`, nem apague ou renomeie arquivos e branches.
6. Mensagem de commit: `docs(lore): o que mudou`.
7. Atualize `docs/antigravity-status.md` no mesmo PR.

## 4. Regras do mundo

- **Mundo único.** Sem multiverso, dimensões, outros planetas, viagem no tempo ou ano numérico.
- Diga **"culturas"** (ou "tradições", como o atlas), nunca "universos". One Piece é só
  a base do mapa; as 12 culturas têm o mesmo peso.
- **Ranks:** E, D, C, B, A, S, SS, SSS, dentro da faixa da região (regra 3 do começo do atlas).
- Quem tem poder tem **Classe/Subclasse** e afinidade. Capitão é classe só de capitão NPC.
- Personagem das obras fica na região dele (`personagens-das-obras.md`). Fora dela, só
  como boato ou evento raro com motivo.
- O **Chapéu de Palha** é neutro. O jogador nunca toma o lugar do Luffy.
- **Anulação de poder:** só as da lista "Anulações nomeadas" de `doze-universos-e-tripulacao.md`
  (seção 3). O Selo Shinobi, por exemplo, só sela chakra e maldição.
- Nada de trilho: um texto não decide o que o capitão faz, sente ou promete.
- Não entregue segredos dos arcos 2 a 5, como quem está por trás da catástrofe.
- Não copie falas nem trechos das obras. Escreva tudo novo.
- Pessoa ou ilha nova: procure o nome em `docs/lore/` antes, para não repetir. Não
  invente ID; escreva `ID: a definir`.

## 5. Voz

- Presente, português do Brasil coloquial, imagem concreta, humor seco.
- Parágrafo de 2 a 4 frases, até 70 palavras. Fala de 1 a 2 frases, até 30 palavras.
- Dentro do mundo, ninguém fala de rank, nível, missão, sistema, jogador ou porcentagem.
  Rank e classe só aparecem na linha de ficha.
- Cada fala traz informação, opção, custo ou atrito. Civil fala do próprio dia.
- Evite palavras gastas: épico, lendário, misterioso, sombrio, imponente.

## 6. Antes de abrir o PR

- `git diff --name-only origin/main...HEAD` mostra só arquivos da tabela da seção 2?
- Algum "universo", ano numérico ou rank fora da faixa escapou?
- Nomes, IDs, números e tabelas continuam iguais?
- O texto passa no checklist da seção 9 de `narrador-tom-e-falas.md`?
