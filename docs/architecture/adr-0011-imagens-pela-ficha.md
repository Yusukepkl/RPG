# ADR-0011: Imagens presas à ficha, com o servidor dono do gasto

- **Status:** Accepted (2026-12-23)
- **Contexto:** o Jhon pediu imagem em estilo anime para quem aparece na narração, para ilhas e itens, e para o que já existe. Receita em `design/art/guia-ilustracoes.md`; plano em `docs/superpowers/plans/2026-12-23-imagens-no-jogo.md`.

## Decisão

1. **Três origens, nesta ordem:** acervo (`public/assets/img/`, feito pelo Antigravity), imagem guardada no aparelho, desenho novo em `POST /api/ilustracao`. Sem nenhuma delas fica a silhueta.
2. **A ficha manda.** O módulo 14 transforma registro do jogo em aparência. Quem é gerado ganha traços fixos pela identidade; quem tem história escrita só usa o que o banco diz. Nome próprio e obra não vão no pedido.
3. **O servidor é dono da receita, da chave e do limite.** `IMAGE_DAILY_LIMIT` (20 por dia se vazio) é contado em disco e vira à meia-noite de São Paulo. Pedido repetido sai do disco.
4. **Nada na partida.** As telas põem `<img data-ilu>` (07) e o módulo 14 troca o `src`. As imagens ficam em `uma-vida-de-pirata-imagens`, banco à parte do save.
5. **Boato não tem rosto.** A imagem só aparece depois do encontro.
6. **O jogador escolhe** (Conforto e sistema): desenhar sozinho, só ao tocar ou não desenhar. Sozinho, só desenha o que está na tela e o capitão conhece: gente, tripulação, ilha atual e peças do baú. Atlas e loja esperam o toque.
7. **O índice do acervo é montado pelo Vite** a partir das fichas, sem arquivo gerado no repositório.

## Alternativas recusadas

- **Imagem dentro do save:** o save já encosta no limite do navegador.
- **Limite no navegador:** bastaria limpar os dados para gastar de novo.
- **A IA escrever a aparência:** a mesma pessoa mudaria de rosto a cada pedido.

## Consequências

- Custo: US$ 0,0336 por imagem nova de 1K, sem cota grátis (https://aistudio.google.com/docs/pricing, 2026-12-23). Com 20 por dia, no máximo cerca de US$ 0,67 por dia.
- Servidor que apaga o disco ao reiniciar perde as imagens e a conta do dia: aponte `ILLUSTRATION_DIR` para um disco que fica.
- Versão sem servidor (PlayDrop) só mostra silhueta, ou o acervo se `assets/img/` e `indice.json` forem junto.
- Mudar o traço no guia sem mudar `ILLUSTRATION_STYLE` quebra o teste.
- Testes: `scripts/test-imagens.mjs` (`IMG_ONLY=ID`) e `src/server/*.test.ts`. O gerador real não foi chamado nos testes.
