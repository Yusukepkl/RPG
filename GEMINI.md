# Regras do Antigravity neste repositório

Este repositório é do Jhon. Três assistentes trabalham aqui: o **Claude**, que coordena
e cuida do código e dos arcos; **você, o Antigravity**, que escreve os textos de lore,
gera as imagens do acervo e, quando o Jhon pede, faz blocos de código (seção 9); e o
**Copilot** do GitHub, que segue o `AGENTS.md`.
Estas regras existem para ninguém mexer na mesma coisa ao mesmo tempo. Responda e escreva em
português do Brasil.

## 1. Antes de começar

1. Atualize a main e o seu branch: `git fetch origin`, vá para `gemini/lore` e
   rode `git merge origin/main`. Se o branch não existir, crie com
   `git switch -c gemini/lore origin/main`.
2. Leia `docs/lore/codex/guias/narrador-tom-e-falas.md` (como escrever) e
   `docs/antigravity-status.md`, se existir (onde você parou).
3. Leia `PROGRESSO.md`. Ele diz o que está pronto, pela metade e quebrado, e qual é a fila.
4. Só comece um texto que o Jhon pediu. Se não houver pedido, pergunte a ele.

`CLAUDE.md` e a pasta `.claude/` são instruções do Claude. Para texto e imagem não valem para você; num bloco de
código valem as regras do `CLAUDE.md` citadas na seção 9.

## 2. Onde você mexe

| Lugar | O que pode |
|---|---|
| `docs/lore/codex/` | O códex único: toda a lore do jogo num lugar só. Você enriquece as entradas que já existem, pelas regras de `docs/lore/codex/README.md` (não crie pasta nova) |
| `docs/lore/codex/personagens/falas-de-npcs.md` | Falas de NPCs e boatos de porto |
| `docs/lore/codex/ilhas/` | Melhorar a prosa das ilhas |
| `docs/lore/codex/faccoes/faccoes-e-bandos.md` | Melhorar a prosa das facções e dos bandos |
| `public/assets/img/` | Imagens do acervo e as fichas delas, pela seção 7 |
| `docs/antigravity-status.md` | Seu diário. Só você escreve nele. Se não existir, crie com as partes: Fazendo agora, Pronto esperando revisão, Terminado, Pedidos ao Claude |

Nos dois documentos que já existem, mude só a prosa. Não mude nomes, IDs (`LOC-001`,
`NPC-004`, `fac-mar`), ranks, números, tabelas, títulos nem a ordem das seções: o jogo
já usa parte desses dados.

Em toda entrada do códex (`## ID — Nome`), nunca mude o ID, o nome, a linha entre crases nem o comentário `<!-- dados: ... -->`. Nas linhas `**Rótulo:** texto`, mude só o texto depois dos dois pontos, numa linha só: o jogo usa esse texto. `public/js/00-codex-dados.js` é gerado a partir do códex: não edite.

**Todo o resto é do Claude e você não edita, a não ser num bloco de código pedido pelo Jhon (seção 9).** Isso inclui o resto de `public/`, `src/`,
`scripts/`, `updates/`, `design/`, `production/`, `.claude/`, `package.json`,
`PROGRESSO.md`, `CLAUDE.md`, este arquivo e estes textos do códex:

- `arcos-*`: o Claude está transformando em jogo agora.
- `jornal-e-cartazes.md` e `jornal-modelos.md`: os modelos do jornal que o jogo usa.
- `doze-universos-e-tripulacao.md`, `personagens-das-obras.md` e `mapa-e-ilhas.md`: o código copia dados deles.
- `narrador-tom-e-falas.md`: é o guia que o narrador do jogo segue.

Precisa mudar algo fora da sua área? Escreva o pedido em `docs/antigravity-status.md`,
na parte "Pedidos ao Claude", e siga com outro texto.

## 3. Como entregar

1. Texto e imagem: trabalhe só no branch `gemini/lore` (bloco de código tem branch próprio, seção 9). Nunca faça commit nem push na main.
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
  a base do mapa; as 12 culturas têm o mesmo peso. Runeterra está registrada à parte,
  com regras próprias, e não conta como uma das 12.
- **Nome de cultura sem o nome da obra:** "Clãs de Selos", nunca "Clãs de Selos (Naruto)".
- **Ranks:** E, D, C, B, A, S, SS, SSS, dentro da faixa da região (regra 3 do começo do atlas).
- Quem tem poder tem **Classe/Subclasse** e afinidade. Capitão é classe só de capitão NPC.
- Personagem das obras fica na região dele (`personagens-das-obras.md`). Fora dela, só
  como boato ou evento raro com motivo.
- O **Chapéu de Palha** é neutro. O jogador nunca toma o lugar do Luffy.
- **Anulação de poder:** só as da lista "Anulações nomeadas" de `doze-universos-e-tripulacao.md`
  (seção 3). O Selo Shinobi só sela chakra e maldição, a Petricita só segura mana e o
  Kairouseki só segura fruta.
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

## 7. Imagens

1. Leia `design/art/guia-ilustracoes.md` antes de cada leva. O texto do traço (seção 1 do
   guia) abre todo pedido de imagem, sem mudar uma palavra.
2. Pastas dentro de `public/assets/img/`: `personagens/`, `pessoas/`, `ilhas/` e `itens/`.
   Nome do arquivo: `<id>.webp`.
3. As fichas ficam em `public/assets/img/fichas/<tipo>-<grupo>.json`, uma lista por
   cultura ou região (exemplo: `pessoa-corsarios.json`), com os campos da seção 2 do guia.
4. Escreva a ficha antes de gerar a imagem. A ficha entra no PR mesmo sem imagem.
5. Leva grande só depois que o Jhon aprovar as amostras. Até 40 imagens por PR.
6. Não altere uma imagem já aprovada sem pedido do Jhon.
7. Use só o gerador de imagem do próprio Antigravity. Não use chave de API nem serviço pago.

## 8. Pedidos de imagem do jogo (encerrado)

Desde 2026-12-30 o jogo não pede mais imagens: usa só as prontas de `public/assets/img/` (ADR 0022).
Não atenda issues `Imagem: ...` nem use o branch `imagens-do-jogo`.

## 9. Blocos de código

Desde 2027-01-01 o Jhon também pede código a você (os Blocos 5 a 7 da auditoria). Só faça o
bloco que ele pediu, e siga estas regras:

1. Um branch por bloco, `feat/<assunto>` ou `fix/<assunto>`, a partir da main de agora. Um PR por bloco.
2. Com a main vermelha, conserte a main ou avise o Jhon. Não empilhe um bloco novo em cima.
3. Leia o `CLAUDE.md`: as regras 5 a 9 e 12 valem para qualquer código, de qualquer agente.
4. Rode `npm test` inteiro, e não só o teste novo. Se não deu, escreva no PR quais suítes não rodaram.
   Espere a suíte "Testes" do GitHub ficar verde antes de dizer que está pronto.
5. O que as suítes cobram e já quebrou a main:
   - motor `UVP_*` novo pede prova em `scripts/test-pacote-g.mjs` (ENG-01);
   - função pública nova precisa de quem a chame no jogo (ORF-01);
   - escrita em `state` só dentro de transação, inclusive valor padrão criado numa leitura;
   - nada de `catch` vazio;
   - nomes dos sistemas em português (`node scripts/codex/sistemas-em-portugues.mjs --check`);
   - nome trocado numa tabela muda também nos dados do códex e nos saves antigos.
6. Diga no PR o que o jogador já sente na partida e o que só existe no motor.
7. No mesmo PR: linha no `CHANGELOG.md`, ADR em `docs/architecture/` se houver sistema novo, GDD em
   `design/gdd/`, e o `PROGRESSO.md` em até 20 linhas.
8. Nunca use `git push --force` nem junte o PR. Quem junta é o Jhon.
