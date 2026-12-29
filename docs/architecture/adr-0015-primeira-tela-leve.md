# ADR-0015: Primeira tela leve

- **Status:** Accepted (2026-12-29)
- **Contexto:** versão 0.17.0, pedida pelo Jhon. Depende do códex único (`npm run codex`) e do ADR-0007 (telas só desenham).

## Contexto

O jogo baixava 9,75 MB (2,31 MB comprimidos) antes da primeira tela. Quase 7 MB eram o códex inteiro, em um arquivo só, e a
abertura lê uma parte pequena dele. O resto era código com comentários, 1.900 ícones para usar 9, e React só para abrir um iframe.

## Decisões

1. **Códex em pacotes.** `scripts/codex/gerar-codex-json.mjs` (`PACOTES`) separa o que a abertura não lê:

   | Arquivo em `public/js/codex/` | O que tem | Quando baixa |
   |---|---|---|
   | `mundo.js` | economia, conflito, história e boato das ilhas; história dos bandos | sozinho, logo depois da primeira tela |
   | `jutsus.js` | catálogo de jutsus | Poderes, Códex, busca, Banco, Regras e Mesa |
   | `lore.js` | texto longo por código | Códex, Dossiê e ficha de ilha ou pessoa |
   | `textos.js` | a enciclopédia (já era separado) | leitura da enciclopédia e "reescrever" com IA |

2. **O texto entra nas fichas que o jogo já tem.** `UVP_PACOTES` (01) completa os mesmos objetos. Não há cópia, nem catálogo
   novo, nem motor novo. Pacote com o hash de outra versão do códex é recusado.
3. **Toque dado antes de `mundo` chegar espera.** Regras e narração usam o texto das ilhas. `holdTapsUntilWorldArrives` (10)
   guarda o último toque e o repete uma vez. Sem rede, avisa e tenta de novo no toque seguinte.
4. **Telas declaram o que precisam** em `TAB_PACOTES` (08). Enquanto o pacote não chega, a tela diz "Abrindo…". Se falhar, tem
   botão de tentar de novo.
5. **Código compactado só na publicação.** `src/server/minifyGame.ts` age no `dist`; o repositório continua com o texto inteiro.
6. **`index.html` é só o iframe.** O React que o embrulhava saiu.
7. **Só os ícones usados** entram em `public/vendor/lucide.min.js` (`scripts/build-game-assets.mjs`).

## Consequências

- Campo do códex lido na abertura fica na base. Se um código novo da abertura precisar de campo adiado, LEVE-05 e LEVE-06
  (`scripts/test-primeira-tela.mjs`) acusam: eles comparam tela, estado e fichas de imagem com e sem o pacote.
- LEVE-02 põe teto no tamanho da abertura. Tela nova que use jutsus ou lore entra em `TAB_PACOTES`.
- Teste que carrega os módulos em VM inclui os pacotes depois do `00`. Teste de navegador que lê Códex, Poderes, Dossiê ou Mesa
  na mesma hora chama antes `UVP_PACOTES.pedir('jutsus', 'lore')`.
- O formato dos arquivos gerados mudou. Ramo que já rodou `npm run codex` junta a main e roda de novo.
