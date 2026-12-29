# Guia das ilustrações: estilo anime de aventura

Pedido do Jhon em 2026-12-23: personagens, ilhas, itens e o resto do mundo ganham
imagem em **estilo anime/cartunesco**. Vale para as duas origens:

- **Acervo**: o que já existe nos textos. O Antigravity gera e guarda no repositório.
- **Na hora**: quem ou o que nasce durante a narração. O servidor do jogo gera, com a
  mesma receita, a partir da ficha.

A imagem **nunca decide nada**: ela ilustra a ficha. Nome, rank, poder, idade e lugar vêm
do estado do jogo.

## 1. O traço

Texto fixo, que abre todo pedido de imagem. Não mude de uma imagem para outra:

> Ilustração original em estilo anime de aventura marítima, cartunesca e expressiva.
> Contorno de tinta marrom-escura com espessura variável, cor chapada com duas camadas
> de sombra, formas exageradas e silhueta fácil de reconhecer. Cores quentes contra azul
> profundo, com a luz do lugar e da hora. Sem texto, sem letras, sem moldura, sem
> marca-d'água.

- Não peça "no estilo de" um artista, estúdio ou obra.
- Não use fotorrealismo, 3D nem pintura a óleo.
- Lamparina, cais de madeira e mar ao fundo só entram quando a ficha pede. O fundo muda de
  pessoa para pessoa: a oficina, a rua, a cozinha, o convés, o campo onde ela vive.
- Amostras de referência do traço: as 8 primeiras imagens de `public/assets/img/` (PR 50).
- A paleta da marca está em `design/art/brand/tokens.css`. A região muda a luz e o fundo.

## 2. A ficha visual

Antes da imagem vem a ficha. Ela garante que o mesmo personagem saia igual da próxima vez.

| Campo | O que é |
|---|---|
| `id` | Nome em `kebab-case`, sem acento, igual ao nome do arquivo |
| `nome` | Nome exato do documento de origem |
| `tipo` | `personagem`, `pessoa`, `ilha` ou `item` |
| `fonte` | Arquivo de onde veio (exemplo: `docs/lore/codex/personagens/corsarios.md`) |
| `aparencia` | 40 a 70 palavras com o que se vê, sem nome próprio, rank nem história |
| `arquivo` | Caminho da imagem a partir de `public/`, ou `null` se ainda não saiu |

**A ficha vira aparência assim:**

| Na ficha | Na imagem |
|---|---|
| Idade e profissão | Corpo, postura, mãos, roupa de trabalho |
| Personalidade, jeito e gesto | Expressão do rosto e pose |
| Cultura | Um detalhe de roupa ou ferramenta, nunca uma fantasia inteira |
| Região | Luz, clima e roupa adequada |
| Poder | Só um sinal discreto, e só se a pessoa for conhecida por ele |
| Segredo | **Nunca aparece** |

## 3. Enquadramento por tipo

| Tipo | Formato | Regra |
|---|---|---|
| Personagem e pessoa | 512×512 | Meio-corpo, uma pessoa, olhando de frente ou quase. Fundo simples da região |
| Ilha | 1024×576 | Vista do mar, um marco principal, céu e clima da região. Sem gente em destaque |
| Item | 512×512 | Um objeto só, inteiro, sobre pergaminho ou madeira escura |

Entregue em WebP: até 60 KB o quadrado e até 120 KB a ilha.

## 4. Limites

- **Personagens das obras:** o mesmo traço de todos. Desenhe a partir da nossa descrição.
  Não use imagem oficial como referência, não refaça cena conhecida e não ponha logotipo.
- **Se o gerador recusar um personagem**, não tente contornar. Deixe `arquivo: null` e siga.
- **Crianças e adolescentes:** roupa comum, pose do dia a dia, sem ferimento.
- Sem nudez, sem sangue explícito.
- **Charme** (pedido do Jhon em 2026-12-29): alguns personagens ganham um toque mais sexy, estilo ecchi leve.
  Só quem tem idade adulta declarada no códex e parece claramente adulto no desenho, e só onde combina com o
  personagem (dançarina, capitã sedutora, nobre vaidoso), para homens e mulheres. Pode roupa mais justa ou decotada,
  pose confiante e charme. Nunca nudez, roupa transparente, lingerie, foco em partes do corpo ou pose sexual, e nunca
  em criança, adolescente ou idade não dita. A fila marca essas entradas com `charme: true`.
- Não use foto nem rosto de pessoa real.
- Sem imagem pronta, o jogo mostra a silhueta da classe.

## 5. Conferência de cada imagem

1. O rosto, as mãos e o objeto estão inteiros e sem defeito?
2. Sobrou alguma letra ou marca-d'água?
3. Bate com a ficha: idade, profissão, clima?
4. O traço combina com as amostras aprovadas pelo Jhon?
5. Dá para reconhecer em 64 pixels?
