# Imagens só do acervo: plano

**Pedido (Jhon, 2026-12-30):** "As imagens devem ser carregada todas já, nada de gerar pelo git".
**Leitura:** toda imagem vem pronta do repositório. Sai a geração na hora (botão, pedido no GitHub, servidor) e sai o relógio que gera imagens pelo GitHub Actions. Baixar tudo na abertura custaria cerca de 250 MB, então cada imagem baixa quando chega perto da tela.

**Fora do escopo:** `docs/lore/codex/`, nomes, os arquivos de imagem e as fichas do Antigravity.

## Tarefas
1. **Lista do acervo** (`src/server/acervoIndex.ts` + teste): só fichas com imagem, campos `{kind, id?, name, src}`.
2. **Módulo 14** reescrito: `UVP_ILLUSTRATIONS = { carregar(): Promise<void>, readySrc(subject): string }`. Ordem: código do códex, nome, nome sem parênteses; cena usa a ilha citada no texto; boato nunca mostra o rosto. Imagem já gerada neste aparelho continua à vista (só leitura).
3. **Módulo 07**: `illustrationImg` já sai com a imagem; `illustrationButton` só é botão ativo quando há imagem; sai `auto`.
4. **Telas** (03, 08, 09, `game.html`): sai "Gerar imagem", o selo "Gerar" e o grupo "Imagens novas"; culturas e sistemas usam a imagem da escada de estágios.
5. **Servidor**: saem as rotas `/api/ilustracao`, o serviço, a função do Supabase e a seção 8 do `GEMINI.md`; sai o `schedule` de `imagens-kaggle.yml`.
6. **Entrega**: cache das imagens no `vercel.json`, ADR 0022, GDD, `PROGRESSO.md`, hashes, evidência de celular.

## O que mais pode dar errado (cada um com teste em `scripts/test-imagens.mjs`)
- Lista não chega (sem rede): silhueta, sem erro, e nova tentativa ao voltar para o jogo.
- Arquivo de imagem não abre: volta a silhueta, nunca o ícone quebrado.
- Lista chega depois da tela desenhada: as imagens entram sem redesenhar.
- Boato com imagem no acervo: continua silhueta.
- Nome de ilha com parênteses na ficha e sem parênteses no mapa: acha.
