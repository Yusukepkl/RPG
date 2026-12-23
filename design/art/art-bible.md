# Art Bible: Uma Vida de Pirata — Mundo Vivo

> **Status**: Direção aprovada pelo Jhon em 2026-12-20 (A · Diário de Bordo); detalhes abertos a revisão
> **Owned By**: art-director
> **Last Updated**: 2026-12-23 (ilustrações em estilo anime, ver `guia-ilustracoes.md`)
> **Art Director Sign-Off (AD-ART-BIBLE)**: Not yet reviewed
> **Quadro das direções**: https://claude.ai/artifact/9mR8AewteBX6vwffnUvc2V

Fontes usadas para escrever: `design/game-brief.md`, `docs/lore/codex/ilhas/mapa-e-ilhas.md`,
`docs/lore/codex/mundo/doze-universos-e-tripulacao.md` e o CSS atual de `public/game.html`.
Os valores prontos para código estão em `design/art/brand/tokens.css`; o emblema em
`design/art/brand/emblema.svg`. Nada disso está ligado ao jogo ainda (ver seção 8,
"Aplicação").

## 1. Visual Identity Statement

**Regra de uma linha:** *tudo parece registrado no diário de bordo de um navio que
atravessa um oceano perigoso: mar escuro, latão gasto e papel de cartaz.*

Princípios:

1. **O texto é o palco.** O jogo é narrado; a cena tem que ser gostosa de ler por
   muito tempo. *Teste: na dúvida entre enfeite e legibilidade, ganha a leitura.*
   Serve ao pilar "cada cena é consequência das anteriores" (o jogador precisa ler).
2. **O mundo muda a luz, não a marca.** Região, hora, clima e guerra mudam o
   fundo, a temperatura e o contraste; a paleta de marca (latão, pergaminho,
   tipografia) é sempre a mesma. *Teste: se um estado novo pede cor nova, mude a
   luz do fundo antes de inventar um acento.* Serve ao pilar "mundo vivo".
3. **Um oceano só.** As 12 tradições aparecem como sotaques dentro da mesma
   linguagem (um ícone e uma cor de afinidade), nunca como telas com cara de outra
   obra. *Teste: se um elemento parece tirado de outra obra, redesenhe com a
   linguagem náutica.* Serve à regra "mundo único, sem multiverso".

## 2. Mood & Atmosphere

| Estado | Alvo emocional | Luz e temperatura | Descritores | Energia |
|---|---|---|---|---|
| Cena (Jogar) | Curiosidade, peso das escolhas | Mar fundo frio, latão quente só em títulos | lento, íntimo, lamparina, maresia | média-baixa |
| Combate | Tensão e custo | Fundo esquenta para brasa (`--uvp-ember`), contraste sobe, latão vira sangue nos danos | abafado, faísca, ferro, respiração curta | alta |
| Mundo e mapa | Escala e distância | Maré (teal) domina, carta náutica sobre pergaminho | aberto, vento, rotas, horizonte | média |
| Jornal e cartazes | Fama e consequência | Pergaminho claro, tinta escura | impresso, público, notícia, carimbo | média |
| Vitória / marco | Orgulho contido | Latão brilhante, um único brilho | aceso, solene, sino do navio | alta, curta |
| Derrota / captura | Perda sem game over | Dessatura, frio, grades em vez de vinheta vermelha | silêncio, ferro, cela | baixa |
| Menus e Mesa Mestre | Clareza | Neutro, sem atmosfera | limpo, organizado | baixa |

**Regiões (mesma marca, luz diferente):**

| Região | Fundo e luz |
|---|---|
| East Blue | Azul limpo, mais luz; sensação de manhã |
| West / North / South Blue | West com neblina urbana; North mais frio e acinzentado; South mais quente, avermelhado |
| Grand Line (Paraíso) | Contraste maior, céu instável |
| Ilha dos Homens-Peixe | Azul profundo com luz de cima, filtrada |
| Ilhas do Céu | Mais claro e nevoado, latão vira branco-dourado |
| Novo Mundo | Escuro e saturado, o mar quase preto |
| Portal do Inferno e Inferno | Preto com brasa vermelha; o latão apaga |

O motor `UVP_VISUAL_DIRECTOR_V3` já varia atmosfera por hora, clima e guerra; ele
deve passar a usar estes tokens de região em vez de cores próprias.

## 3. Shape Language

- **Silhuetas:** cada personagem precisa de um traço que leia em miniatura (chapéu,
  arma, cicatriz, casaco). Capitão e tripulação têm uma peça marcante cada; civis
  são simples e arredondados; inimigos de rank alto são angulosos.
- **Formas do mundo:** curvas de onda e de casco para o mar e o navio; retângulos
  firmes para documentos (jornal, cartaz, contrato); círculos e rosa dos ventos
  para navegação e o emblema.
- **Gramática da interface:** painéis com canto 10–14 px (madeira lixada), botões
  de escolha retangulares com borda fina; cartazes e jornais com canto quase reto
  (papel). Nada de pílula para escolhas narrativas: pílula só para filtros e tags.
- **Herói vs apoio:** só um elemento por tela usa latão cheio (título da cena ou a
  ação principal). O resto usa contorno.

## 4. Color System

**Paleta principal**

| Nome | Hex | Significado |
|---|---|---|
| Mar fundo | `#0B1A2A` | O oceano; fundo de tudo |
| Convés | `#15283D` | Painéis e cartões |
| Latão | `#D4A24C` | Marca, títulos, ação principal, ouro e fama |
| Pergaminho | `#EADBB8` | Texto da narração; papel de cartaz e jornal |
| Maré | `#3AA3A8` | Mundo, navegação, risco baixo, informação |
| Sangue | `#C2453A` | Perigo, dano, risco alto, Marinha em guerra |
| Brasa | `#3A1A14` | Fundo de combate e do Inferno |

**Uso semântico**

- Risco: baixo = Maré, médio = Latão, alto = Sangue, e **sempre com a palavra
  escrita** ("risco alto"), nunca só a cor. Sangue como texto sobre fundo escuro
  usa o tom claro `#E0705F` (`--uvp-blood-text`), que passa 4.5:1.
- Contraste conferido (WCAG AA): pergaminho no mar 12.8:1, rótulos 8.2:1, maré
  no convés 5.0:1, todos os selos de rank acima de 4.5:1.
- Ferimento e status: Sangue para dano, Maré para cura; a duração em dias aparece
  em número.
- Dinheiro e recompensa: Latão, moeda escrita `B$`.

**Ranks E → SSS (escala única para itens, técnicas, habilidades e frutas)**

| Rank | Fundo | Texto | Reforço sem cor |
|---|---|---|---|
| E | `#3B4654` | `#E6E9EE` | — |
| D | `#2F6B4A` | `#E9F5EE` | — |
| C | `#23628A` | `#E8F2FA` | — |
| B | `#5E3F99` | `#F1ECFA` | — |
| A | `#A8572A` | `#FBEEE6` | — |
| S | `#D4A24C` | `#1D1405` | fundo claro (único claro) |
| SS | `#8F2A22` | `#FDE9E4` | moldura de latão |
| SSS | `#05070B` | `#F0C674` | moldura dupla de latão |

A letra é sempre escrita no selo, então a cor é reforço. S, SS e SSS ainda se
destacam pela moldura e pelo contraste.

**Afinidades das 12 tradições (proposta)** — cor + ícone, nunca só cor:

| Tradição | Cor | Ícone |
|---|---|---|
| Corsários (Haki e Akuma no Mi) | `#E0B04A` | fruta em espiral |
| Clãs de Selos | `#F28C28` | espiral de selo |
| Conventos de Barreiras | `#7A5BC0` | selo com olho fechado |
| Reinos de Grimórios | `#3E8E5A` | livro aberto |
| Dojôs da Lâmina Espiritual | `#8FB3E0` | lâmina reta |
| Guildas de Caçadores | `#D95D8B` | mão aberta |
| Serras da Respiração | `#4FB3BF` | sopro em onda |
| Ilhas-Templo de Ki | `#F5D547` | aura em chama |
| Fortalezas do Ferro Negro | `#8A3B3B` | marca em ferro |
| Oficinas da Troca | `#B87333` | círculo de transmutação |
| Atóis dos Despertos | `#2F6FD6` | hélice |
| Portos de Detetives | `#5A5A9E` | lupa |

Ícones são desenhos próprios do jogo (traço náutico), nunca símbolos ou logos das
obras.

**Daltonismo:** o modo `.uvp-colorblind` já existe; ele passa a trocar só Maré e
Sangue por azul `#5AA9E6` e laranja `#F08A3C`, porque todo o resto já tem texto,
ícone ou moldura.

## 5. Character Design Direction

- **Traço (decisão do Jhon, 2026-12-23):** ilustrações em estilo anime/cartunesco, com a
  receita de `design/art/guia-ilustracoes.md`. A interface continua Diário de Bordo.
- **Capitão:** pirata comum que cresce; o retrato começa simples e ganha peças com a
  fama (casaco, cicatriz, arma de rank alto). O cartaz de procurado é o retrato
  oficial e muda de valor e de foto com a recompensa.
- **Ler de relance:** tripulação = moldura de latão; aliados = maré; inimigos =
  sangue; civis = sem moldura. Classe aparece como ícone pequeno (Capitão,
  Combatente, Navegador...), afinidade como o ícone da tabela da seção 4.
- **Personagens das obras:** aparecem com o nome e o retrato estilizado do jogo, no
  mesmo traço de todos; nunca imagens oficiais das obras.
- **Expressão:** retratos em meio-corpo, três estados (neutro, ferido, em fúria). O
  ferido mostra a parte machucada (braço, olho), ligado às lesões de poucos dias.

## 6. Environment Design Language

- O palco SVG desenha cada ilha com poucas formas: silhueta da ilha, céu, mar e um
  marco (farol, castelo, templo) que diz a tradição dominante (`BG_CULT_FLAVOR`).
- **Textura:** chapada e pintada, sem fotorrealismo; papel e madeira só como leve
  granulado nos painéis e cartazes.
- **Densidade:** cena = 1 marco + atmosfera; mapa = rotas, ilhas e região; jornal =
  texto e uma ilustração.
- **Contar pelo cenário:** ilhas mostram o efeito do mundo vivo (navio da Marinha no
  porto, fumaça depois de batalha, cartaz novo no cais).

## 7. UI/HUD Visual Direction

- **HUD:** de tela, discreto; nada cobre a narração. Topo: dia, hora, região,
  dinheiro. Status de ferimento perto do retrato.
- **Tipografia (uma família por papel):**
  - Títulos: **Cinzel** 600–800, 22–44 px, em caixa normal (Cinzel já é versalete).
  - Narração: **Source Serif 4** 17–19 px, linha 1.6, largura máx. 72 caracteres.
  - Interface: **Inter** 13–16 px; números com `tabular-nums`.
  - Mínimo legível: 12 px; rótulos em caixa alta com espaçamento 0.12–0.18 em.
  - Saem **Plus Jakarta Sans** e **JetBrains Mono**, hoje carregadas em paralelo com
    Inter; menos fontes também deixa o jogo mais leve no celular.
- **Ícones:** traço de 1.75 px, cantos arredondados, desenhados no grid de 24 px.
- **Animação:** curta (120–220 ms), como papel virando ou lanterna acendendo;
  respeita `prefers-reduced-motion`.
- **Conflito decidido:** o cartaz de procurado é claro num jogo escuro. Fica claro de
  propósito, porque é um documento do mundo, e só ele e o jornal usam fundo claro.

## 8. Asset Standards

- **Formatos:** ícones e emblemas em SVG (sem texto embutido convertido, sem
  imagens dentro); retratos em WebP 512×512 com versão 256×256; ilustrações de
  jornal em WebP até 1200 px de largura.
- **Nomes:** `kebab-case`, prefixo por tipo: `icone-afinidade-clas-de-selos.svg`,
  `retrato-npc-<id>-ferido.webp`, `emblema.svg`.
- **Pastas:** ilustrações em `public/assets/img/`; fonte da marca em
  `design/art/brand/`; o que o jogo carrega em
  `public/assets/brand/` quando for ligado.
- **Peso:** ícone SVG até 4 KB; retrato até 60 KB; o jogo inteiro roda no celular
  (PlayDrop), então cada imagem conta.
- **Fontes:** só pelo Google Fonts num único `<link>` com as três famílias.
- **Aplicação (2026-12-20):** `tokens.css` é a fonte da verdade e está copiado no
  topo do `<style>` de `public/game.html` (bloco `UVP_BRAND_TOKENS`). Os blocos
  `:root` antigos passaram a apontar para ele, sem renomear variável nem classe.
  Como os renderizadores de `public/js` montam o HTML com classes do Tailwind, o
  `tailwind.config` do `game.html` troca as famílias `slate` (mar e convés),
  `amber` (latão), `sky` (maré) e `rose` (sangue). As fontes ficaram num único
  `<link>` (Cinzel, Inter, Source Serif 4). Evidência em
  `production/qa/evidence/2026-12-20-identidade-*.png`.
- **Segunda leva (2026-12-20, sobre o PR 7):** o parágrafo do narrador usa
  `uvp-narration prose-narrative`, com Source Serif 4; `emerald` e `violet` também
  foram trocados no `tailwind.config`; o `UVP_VISUAL_DIRECTOR_V3.regionKeyV3` grava
  `data-uvp-region` no `<html>` e o fundo segue a região; o "Registro do diário de
  bordo" usa `.uvp-logbook`; no celular as abas ganharam linha própria. Teste:
  `scripts/test-visual-identity.mjs`.

## 9. Reference Direction

| Referência | O que pegar | O que evitar |
|---|---|---|
| Cartas náuticas e diários de bordo antigos | Linhas finas, rosa dos ventos, anotações à margem | Textura de papel pesada atrás do texto |
| Cartazes de recompensa do Velho Oeste e de piratas | Hierarquia do cartaz: título, retrato, nome, valor | Copiar o cartaz de uma obra específica |
| *Sunless Sea* (jogo narrativo náutico) | Mar escuro como fundo de uma história escrita | A paleta e os ícones do jogo |
| *80 Days* (jogo narrativo) | Escolhas claras, texto bonito, mapa elegante | O estilo art déco dele |
| Jornais impressos do século XIX | Colunas, manchetes, gravura | Fonte gótica ilegível |
