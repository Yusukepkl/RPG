# Códex único

Toda a lore do Uma Vida de Pirata fica aqui, num lugar só: o que antes vivia dentro do
código do jogo (ilhas, personagens, itens, poderes, tripulações, bestiário, mistérios,
facções, eras e glossário) e a lore nova que estava em `docs/lore/textos/` (códex das 12
culturas, vozes, pessoas comuns, itens, história das ilhas, atlas, eventos, festas,
marcos, poder em cena e laços).

O jogo inteiro lê a lore daqui. `npm run codex` (ou `node scripts/codex/gerar-codex-json.mjs`)
monta `public/js/00-codex-dados.js`, que o jogo carrega antes dos módulos: os catálogos de ilhas,
personagens, itens, frutas, jutsus, feitiçaria, bestiário, mistérios, facções, tripulações, eras,
glossário e a base canônica saem desse arquivo, e não mais de listas escritas no código. A tela do
códex, as fichas e o narrador usam o mesmo arquivo.
Mudou algo aqui? Gere de novo: `node scripts/test-codex-unico.mjs` falha se o arquivo do
jogo estiver velho, se algum catálogo do jogo for diferente do códex ou se a lore voltar a
ser copiada no código.

## Pastas

| Pasta | O que tem |
|---|---|
| `culturas/<cultura>/` | Códex da cultura, eventos, festas, marcos e poder em cena. `culturas/lacos.md` tem os laços entre culturas. `marcos-no-jogo.md` e `eventos-no-jogo.md` são o que acontece de verdade na partida; `marcos.md` é o texto de partida e fica só para o mestre |
| `personagens/` | Um arquivo por cultura: banco de personagens do jogo com a voz de cada um, e as pessoas comuns. Também antagonistas e falas de NPCs |
| `ilhas/` | Um arquivo por mar: as ilhas do catálogo do jogo, com história e atlas mesclados. As ilhas do atlas que ainda não estão no catálogo têm ID `atlas-…`. Também rotas e o mapa |
| `itens/` | Catálogo de itens por sistema, itens base, base canônica, relíquias e `itens/culturas/` |
| `poderes/` | Sistemas de poder, vias de cada cultura (`vias.md`), nomes e viradas dos estágios por cultura (`estagios-por-cultura.md`), pactos (`pactos.md`, só do mestre), estágios (Haki e outros), Fruta do Diabo por tipo, jutsus por categoria, feitiçaria, passivas e técnicas |
| `tripulacoes/` | As 600 tripulações vivas, por mar, e os 10 bandos de supernovas do início (`supernovas.md`) |
| `bestiario/`, `misterios/`, `faccoes/`, `eventos/`, `mundo/` | Bestiário, mistérios, juramentos, segredos, facções (e as fichas com metas e presença em `faccoes/fichas.md`), eventos, aparições raras, eras, lendas, religiões, glossário, economia, oceano, modelos do jornal e arcos |
| `culturas/tradicoes.md` | Onde cada cultura vive em cada mar e como são as ilhas dela |
| `guias/` e arquivos com `_` na frente | Referência: ficam no códex, fora do arquivo do jogo |

## Formato de uma entrada

```
## EB-004 — Ilha do Crepúsculo Branca
`mar: Mar do Leste · cultura: Corsários (One Piece) · tier: D · coleção: ALL_ISLANDS`
**Autoridade:** Conselho mercante local, com corrupção moderada entre os fiscais do porto
**Fundo:** Falésias de calcário que ficam brancas ao pôr do sol...
Texto livre: voz, atlas, história, o que mais couber.
[mestre] **Segredo:** Linha que só o mestre vê.
<!-- dados: {"_col":"ALL_ISLANDS","_ord":3,"code":"EB-004","name":"Ilha do Crepúsculo Branca","authority":"§Autoridade","background":"§Fundo",...} -->
```

- O ID vem antes do travessão e nunca muda. O jogo e as fichas visuais usam esse ID.
- A linha entre crases só informa (mar, cultura, rank, coleção). Quem vale é o comentário de dados.
- Cada linha `**Rótulo:** texto` é um campo de texto do jogo. Pode reescrever o texto à vontade:
  o jogo passa a usar o texto novo. Não mude o rótulo, porque é ele que liga a linha ao campo.
- O comentário `<!-- dados: ... -->` guarda o resto do registro (números, nomes, rank, preço) e
  aponta para as linhas de texto com `§Rótulo`. Não edite à mão.
- As outras linhas da entrada são lore livre (voz, atlas, história). O jogo mostra na ficha,
  busca e manda ao narrador.
- Linha que começa com `[mestre]` nunca chega ao jogador nem ao narrador público.
  `misterios/segredos.md` e `mundo/arcos-2-a-5-e-a-catastrofe.md` são inteiros só do mestre.
- As regras (escala de rank, preços por rank, cotas de ilhas por mar, classes, combate) ficam no
  código. Aqui fica tudo o que é mundo: quem, onde, o quê e por quê.

## Marcos e eventos das culturas

`culturas/<cultura>/marcos-no-jogo.md` e `eventos-no-jogo.md` são só do mestre, porque contam o fim antes de
acontecer. Pode reescrever o texto das linhas, com três cuidados:

- `{ilha}` é o lugar e `{1}`, `{2}`... são as figuras da entrada, na ordem dos dados. Escreva "de {1}" e
  "em {1}": o jogo contrai sozinho e troca quem morreu.
- Nada de número, rank ou código na frase.
- Preço, laço e efeito ficam no comentário de dados. O significado está em `design/gdd/culturas-na-historia.md`.

## De onde veio

`scripts/codex/extrair-do-jogo.mjs` fez a primeira migração em 23/12/2026, e
`scripts/codex/migrar-v2.mjs` passou tudo para o formato acima no mesmo dia, sem perder
nenhum dado nem nenhuma lore escrita. `scripts/codex/adicionar-colecoes.mjs` leva para cá uma lista
de lore que ainda esteja no código. Nenhum dos três precisa rodar de novo.
