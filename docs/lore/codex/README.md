# Códex único

Toda a lore do Uma Vida de Pirata fica aqui, num lugar só: o que antes vivia dentro do
código do jogo (ilhas, personagens, itens, poderes, tripulações, bestiário, mistérios,
facções, eras e glossário) e a lore nova que estava em `docs/lore/textos/` (códex das 12
culturas, vozes, pessoas comuns, itens, história das ilhas, atlas, eventos, festas,
marcos, poder em cena e laços).

O jogo não lê estes arquivos direto. `npm run codex` (ou `node scripts/codex/gerar-codex-json.mjs`)
gera `public/lore/codex/`, que o códex na tela e o narrador leem em partes, por mar e cultura.
Mudou algo aqui? Gere de novo: `node scripts/test-codex-unico.mjs` falha se o arquivo do
jogo estiver velho.

## Pastas

| Pasta | O que tem |
|---|---|
| `culturas/<cultura>/` | Códex da cultura, eventos, festas, marcos e poder em cena. `culturas/lacos.md` tem os laços entre culturas |
| `personagens/` | Um arquivo por cultura: banco de personagens do jogo com a voz de cada um, e as pessoas comuns. Também antagonistas e falas de NPCs |
| `ilhas/` | Um arquivo por mar: as ilhas do catálogo do jogo, com história e atlas mesclados. As ilhas do atlas que ainda não estão no catálogo têm ID `atlas-…`. Também rotas e o mapa |
| `itens/` | Catálogo de itens por sistema, itens base, base canônica, relíquias e `itens/culturas/` |
| `poderes/` | Sistemas de poder, estágios (Haki e outros), Akuma no Mi por tipo, jutsus por categoria, feitiçaria, passivas e técnicas |
| `tripulacoes/` | As 600 tripulações vivas, por mar |
| `bestiario/`, `misterios/`, `faccoes/`, `eventos/`, `mundo/` | Bestiário, mistérios, juramentos, segredos, facções, eventos, eras, lendas, religiões, glossário, economia e arcos |
| `guias/` e arquivos com `_` na frente | Referência: ficam no códex, fora do arquivo do jogo |

## Formato de uma entrada

```
## EB-004 — Ilha do Crepúsculo Branca
`mar: East Blue · cultura: Corsários (One Piece) · tier: D · fonte: jogo`
**Autoridade:** Conselho mercante local (corrupção moderada)
Texto livre, até 120 palavras por bloco novo.
[mestre] Linha que só o mestre vê.
```

- O ID vem antes do travessão e nunca muda. O jogo e as fichas visuais usam esse ID.
- A linha entre crases é de dados do jogo (cultura, mar, rank, preço). Não mude.
- Linha que começa com `[mestre]` nunca chega ao jogador nem ao narrador público.
  `misterios/segredos.md` e `mundo/arcos-2-a-5-e-a-catastrofe.md` são inteiros só do mestre.
- Os números de regra (rank, preço, perigo) continuam valendo no código. Aqui ficam o texto
  e o retrato do mundo.

## De onde veio

`scripts/codex/extrair-do-jogo.mjs` fez a migração única em 23/12/2026. Ele não roda de
novo sem `--forcar`, porque apagaria o que foi escrito aqui depois.
