# Golpes, status e atributos (árvore de talentos, parte 1)

Pedido do Jhon (01/01): golpes que façam sentido, árvore de talentos e a luta no jeito de Pokémon, Dragon Quest, Honkai e Baldur's Gate, com tudo o que já
existe. Esta parte é a luta; as próximas trazem a árvore e as passivas, os golpes de cada fruta, de classe e subclasse e de raça.

## Como o jogador vê

- No cartão da luta, embaixo do placar: a barra **Especial**, como cada lado está (status com as rodadas que faltam, atributos com o degrau) e os golpes
  por galho (**Corpo**, **Arma**, **Técnicas e poderes**, **Especial**). Cada galho dobra. Todos os golpes aprendidos aparecem, sem limite.
- Cada botão diz o fôlego, o acerto (e se vai roçar), o elemento e se fere mais ou menos (só depois de observar o inimigo), o status e o atributo que
  o golpe mexe. Golpe que não dá agora aparece apagado, com o motivo.
- As escolhas de sempre (bater, golpe forte, defender, observar, tentar, falar, fugir) e a ação livre escrita continuam. Todo mundo escolhe junto e o
  motor resolve pela velocidade.

## Golpes de rua e de arma

| Golpe | Galho | O que faz |
| --- | --- | --- |
| Golpe Direto | corpo | O golpe comum |
| Golpe Pesado | corpo | O golpe forte de sempre |
| Rasteira | corpo | Bate pouco e baixa a velocidade |
| Soco no Estômago | corpo | Tira fôlego do inimigo |
| Cabeçada | corpo | Pode atordoar; custa um pouco de vida |
| Poeira nos Olhos | corpo | Cega |
| Grito de Guerra | corpo | Sobe a força |
| Postura Firme | corpo | Sobe a defesa |
| Corte Fundo | arma (lâmina) | Deixa sangrando |
| Tiro na Perna | arma (disparo) | Baixa a velocidade |
| Golpe Especial | especial | Com a barra cheia, bate 2,2 vezes e passa pela guarda |

## Status

Queimado, sangrando e envenenado doem no começo da rodada e nunca derrubam. Congelado e atordoado fazem perder a vez. Encharcado faz o raio entrar mais e
o fogo menos. Cego bate mais fraco e erra mais. Números em `STATUS_EFFECTS` (02).
