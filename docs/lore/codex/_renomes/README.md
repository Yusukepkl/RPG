# Versões originais

As entradas que vêm de obras existentes (anime, mangá, quadrinhos e League of Legends) ganham nome e
visual próprios aqui, em 87 lotes. `lotes.json` diz os IDs de cada lote, na ordem do códex.

Cada lote tem um mapa `lote-NN.json`:

```json
{ "lote": 7, "nomes": { "CAN-BUGGY": { "nome": "Nome Novo", "trocar": ["Félix Palheta"] }, "VIA-HAK-OBSERVACAO": { "manter": true } } }
```

- `nome`: o nome novo, que não lembra a obra.
- `trocar`: outras formas do nome antigo que aparecem no texto (apelido, sobrenome), com 4 letras ou mais.
- `manter: true`: o nome já é do jogo e não lembra a obra.

`node scripts/codex/originais.mjs conferir docs/lore/codex/_renomes/lote-NN.json` confere o mapa sem mudar nada.
Quem junta o PR roda `node scripts/codex/originais.mjs aplicar-todos` e `npm run codex`: isso troca o título, os
nomes no comentário de dados, as citações em todo o códex e o nome nas fichas de imagem, e marca a entrada com
`original: sim`. A entrada marcada entra na fila de imagens do Kaggle. Nome que o código do jogo usa fica como está.
Ficam fora destes lotes os sistemas de poder, os estágios e os nomes das culturas, que mexem nas regras do jogo.
