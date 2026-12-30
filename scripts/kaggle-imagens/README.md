# Imagens do códex no Kaggle

Gera as imagens do códex de graça, na GPU do Kaggle (T4 x2), com o Animagine XL 4.0.
Quem comanda é `.github/workflows/imagens-kaggle.yml`, só quando alguém roda à mão (o relógio saiu em 2026-12-30: o jogo usa as imagens prontas).

## O que precisa existir
Segredos do repositório: `KAGGLE_USERNAME` e `KAGGLE_API_TOKEN` (ou `KAGGLE_KEY`, do kaggle.json antigo).
A conta do Kaggle precisa de celular confirmado, para liberar GPU e internet.

## Como usar
Actions > "Imagens do códex no Kaggle" > Run workflow:
- `teste`: 3 imagens de cada tipo (começo, meio e fim da lista), vão para o branch `imagens/teste-NNN`.
- `iniciar`: liga o lote todo; cada parte (até 2.400 imagens, ~10 h) vai para `imagens/parte-NNN`.
- `pausar`: para de mandar partes novas.

O estado fica em `estado.json` no branch `fila-imagens`, com o log e o manifesto de cada parte em `partes/`.

## O que entra
`filtro.py`: só criação do jogo. Fica de fora personagem, técnica, objeto e símbolo de obra
existente (anime, mangá, quadrinhos, League of Legends). Hoje: 4.821 imagens.

## Como cada imagem é feita (`gerar.py`)
1. O Qwen2.5-7B tira da descrição em português só o que se vê e escreve tags em inglês.
2. O Animagine desenha (Euler a, 28 passos; refaz uma vez quando a nota CLIP fica baixa, CFG 5), 1024x1024 ou 1344x768 nas ilhas.
3. Corte para o tamanho da fila e WebP qualidade 80, no caminho `public/assets/img/...`.

## Como a imagem chega à tela
Com as imagens da parte em `public/assets/img/`, rode `python3 scripts/kaggle-imagens/fichas.py parte-NNN.jsonl`
(o manifesto fica em `partes/`, no branch `fila-imagens`). Ele liga cada imagem a uma ficha; o jogo acha criatura,
poder e bandeira pelo código do códex (`bst-02`, `PACTO-CHK`, `TR-001`). Imagem que não está na pasta é pulada.

Para gerar de novo imagens que ficaram ruins, ponha os IDs em `refazer` no `estado.json`: entram na próxima parte, antes do resto, e substituem a imagem antiga.
