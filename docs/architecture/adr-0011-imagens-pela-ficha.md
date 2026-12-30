# ADR-0011: Imagens presas à ficha, com o servidor dono do gasto

- **Status:** Superseded pelo ADR-0022 (2026-12-30)
- **Revisão (2026-12-23):** o Jhon pediu um botão de gerar em tudo, com o Nano Banana pelo Antigravity, mantendo as imagens atuais. Mudaram os itens 3, 5, 6 e 8. Depois disse que o jogo só roda no celular e que tem o plano Pro: entraram os itens 10 e 11.
- **Contexto:** o Jhon pediu imagem em estilo anime para quem aparece na narração, para ilhas e itens, e para o que já existe. Receita em `design/art/guia-ilustracoes.md`; plano em `docs/superpowers/plans/2026-12-23-imagens-no-jogo.md`.

## Decisão

1. **Três origens, nesta ordem:** acervo (`public/assets/img/`, feito pelo Antigravity), imagem guardada no aparelho, desenho novo em `POST /api/ilustracao`. Sem nenhuma delas fica a silhueta.
2. **A ficha manda.** O módulo 14 transforma registro do jogo em aparência. Quem é gerado ganha traços fixos pela identidade; quem tem história escrita só usa o que o banco diz. Nome próprio e obra não vão no pedido.
3. **O servidor é dono da receita, do gerador e do limite.** `IMAGE_PROVIDER` vazio usa o Antigravity (`agy`) se estiver instalado; senão, a chave do Gemini. Falha do Antigravity nunca cai na chave paga. `IMAGE_DAILY_LIMIT` vazio vale 20 por dia na chave e sem teto no Antigravity; é contado em disco e vira à meia-noite de São Paulo. Pedido repetido sai do disco.
4. **Nada na partida.** As telas põem `<img data-ilu>` (07) e o módulo 14 troca o `src`. As imagens ficam em `uma-vida-de-pirata-imagens`, banco à parte do save.
5. **Boato não mostra o rosto do acervo.** Antes do encontro fica a silhueta; o jogador pode gerar como imagina a pessoa.
6. **O jogador escolhe** (Conforto e sistema): só ao tocar (padrão), gerar sozinho ou não gerar. Sozinho, só desenha o que está na tela e o capitão conhece: gente, tripulação, ilha atual e peças do baú. Atlas e loja esperam o toque.
7. **O índice do acervo é montado pelo Vite** a partir das fichas, sem arquivo gerado no repositório.
8. **Tudo tem botão.** Além de pessoa, ilha e item há cena, criatura, poder, navio e bandeira, descritos pelo texto público do códex, sem nome de gente, código nem segredo. Imagem do acervo não ganha "Gerar de novo".
9. **O Antigravity só atende o próprio computador.** Ele usa a conta de quem o instalou, e os termos (https://antigravity.google/terms, seção 6) não deixam repartir a conta. O servidor recusa pedido de outro aparelho; para jogo publicado, use a chave. O programa roda sem alteração, em pasta vazia, com `--sandbox` e sem a chave do Gemini no ambiente.
10. **No celular, quem gera é um servidor no Supabase.** `supabase/functions/ilustracao` usa a mesma receita (`illustrationRecipe.ts`) e guarda a chave como segredo. O plano Google AI Pro dá US$ 10 por mês em créditos da API (https://aistudio.google.com/docs/google-ai-plans), perto de 297 imagens de 1K; o limite é 280 por mês (`IMAGE_MONTHLY_LIMIT`). Um código (`CODIGO_DO_JOGO`), digitado uma vez no aparelho, impede que outra pessoa gaste os créditos. O endereço do servidor fica na etiqueta `uvp-imagens` do `game.html`; em localhost o jogo usa o servidor local.
11. **Sem servidor nenhum, o botão vira pedido no GitHub.** O pedido leva só a ficha; o Antigravity desenha pela seção 8 do `GEMINI.md` e guarda no branch `imagens-do-jogo`, de onde o jogo busca. Demora e depende da cota do Antigravity, por isso é a reserva.

## Alternativas recusadas

- **Chave do Gemini dentro do jogo:** quem abrisse o link poderia copiá-la.
- **Usar o login do Antigravity num servidor:** os termos não deixam repartir a conta.
- **Imagem dentro do save:** o save já encosta no limite do navegador.
- **Limite no navegador:** bastaria limpar os dados para gastar de novo.
- **A IA escrever a aparência:** a mesma pessoa mudaria de rosto a cada pedido.

## Consequências

- Pelo Antigravity a imagem gasta a cota do plano e leva cerca de 30 a 90 segundos, segundo relatos de usuários; o formato pode vir quadrado.
- Custo pela chave: US$ 0,0336 por imagem nova de 1K, sem cota grátis (https://aistudio.google.com/docs/pricing, 2026-12-23). Com 20 por dia, no máximo cerca de US$ 0,67 por dia.
- Servidor que apaga o disco ao reiniciar perde as imagens e a conta do dia: aponte `ILLUSTRATION_DIR` para um disco que fica.
- Versão sem servidor (PlayDrop) só mostra silhueta, ou o acervo se `assets/img/` e `indice.json` forem junto.
- Mudar o traço no guia sem mudar `ILLUSTRATION_STYLE` quebra o teste.
- Testes: `scripts/test-imagens.mjs` (`IMG_ONLY=ID`) e `src/server/*.test.ts`. Nem o Antigravity nem a API foram chamados de verdade: os testes usam geradores simulados.
