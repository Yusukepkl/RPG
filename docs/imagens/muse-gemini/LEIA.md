# Imagens pelo Gemini (Muse)

Lista das 1.920 imagens da parte 3 que voltam a ser desenhadas, agora pelo Gemini no navegador, com a conta do Jhon.
Os textos vêm do códex atual (depois dos Originais e dos nomes em português).

## Arquivos

- `teste.json`: 10 imagens de teste (3 personagens, 2 ilhas, 1 item, 1 criatura, 2 poderes, 1 bandeira).
- `parte-01.json` a `parte-09.json`: as outras 1.910, cerca de 200 por arquivo, separadas por tipo.
- `design/art/referencias/referencia-<tipo>.jpg`: folha com imagens já aprovadas do mesmo tipo. É a referência do traço.

Cada item tem: `id`, `tipo`, `nome`, `referencia`, `saida`, `tamanho`, `limite_kb` e `pedido` (o texto pronto para o Gemini).

## Como gerar cada imagem

1. No Gemini, anexe a imagem de `referencia` e cole o `pedido` inteiro, sem mudar nada.
2. Gere uma imagem só por pedido. Se o Gemini recusar, pule o item e anote o `id` em `recusadas.txt`.
3. Baixe a imagem e grave em `saida`, no `tamanho` pedido (512x512, ou 1024x576 nas ilhas), em WebP com até `limite_kb` KB.
   Se não der para converter, grave em PNG no mesmo caminho trocando `.webp` por `.png`; a conferência converte.
4. Não mexa em nenhum outro arquivo do repositório.

## Branches e PRs

- Teste: branch `muse/gemini-teste`, PR "Muse: imagens pelo Gemini (teste)".
- Partes: branch `muse/gemini-parte-NN`, PR "Muse: imagens pelo Gemini (parte NN)", um PR por arquivo.
- Não junte nenhum PR. A conferência é feita uma a uma antes de entrar no jogo.

## Regras do guia (design/art/guia-ilustracoes.md)

- Sem texto, letra, moldura ou marca-d'água. Sem nudez, sangue explícito ou pose sensual.
- Não peça "no estilo de" artista, estúdio ou obra. Não use foto nem rosto de pessoa real.
- Criança e adolescente: roupa comum e pose do dia a dia.
