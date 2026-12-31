# ADR-0022: Imagens só do acervo

- **Status:** Accepted (2026-12-30). **Substitui o ADR-0011.**
- **Contexto:** o acervo tem cerca de 3.800 imagens prontas no repositório. O Jhon pediu: "As imagens devem ser carregada todas já, nada de gerar pelo git".

## Decisões

1. **Nada é gerado durante o jogo.** Saíram o botão "Gerar imagem", o selo "Gerar", o pedido pelo GitHub, o código das imagens, as preferências de geração, as rotas `/api/ilustracao` e a função do Supabase no repositório.
2. **Nem pelo GitHub Actions a pedido do jogo.** `imagens-kaggle.yml` perdeu o relógio em 30/12; em 31/12 o Jhon pediu o relógio de volta ("Religar o relógio"), para a fila do acervo sair sozinha quando a cota de GPU do Kaggle voltar. Ele só gera o acervo da fila; nada no jogo pede imagem.
3. **Toda tela já sai com a imagem.** `indice.json` traz só fichas com imagem e chega logo depois da abertura; o módulo 14 acha por código do códex, por nome e por nome sem parênteses.
4. **O arquivo baixa perto da tela** (`loading="lazy"`), e a Vercel deixa o aparelho guardar por um dia. Baixar tudo na abertura custaria cerca de 250 MB por jogador.
5. **Sem imagem, silhueta desligada.** Não há botão que não leve a nada. Cena mostra a ilha que o texto cita; sem ilha, não aparece. Cultura e sistema de poder usam a escada de estágios da própria afinidade.
6. **Boato continua sem rosto.**
7. **Imagem que o jogador gerou antes fica.** O banco `uma-vida-de-pirata-imagens` do aparelho é só lido.

## Alternativas recusadas

- **Baixar o acervo inteiro ao abrir:** 250 MB no plano de dados, e desfaria a primeira tela leve (ADR-0015).
- **Dar a gente gerada o rosto de outra pessoa do códex:** duas pessoas teriam a mesma cara.

## Consequências

- Capitão, navio e gente criada pelo motor ficam em silhueta até haver imagem no acervo.
- A função `ilustracao` publicada no Supabase não é mais chamada; desligar lá é decisão do Jhon. A migração fica como registro do banco.
- Testes: `scripts/test-imagens.mjs` (`IMG_ONLY=ID`) e `src/server/acervoIndex.test.ts`.
