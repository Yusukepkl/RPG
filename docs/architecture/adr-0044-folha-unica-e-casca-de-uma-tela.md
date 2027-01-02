# ADR-0044: Folha única e casca de uma tela

- **Status:** Accepted (2027-01-01, aprovado pelo Jhon: "Aprovar o UI-1"). Primeiro passo do redesign de tela única.
- **Contexto:** no celular em pé, abrir "Mais desta cena" empurrava a página em quase mil pixels. O jogo já tinha janelas
  (`openDialog`, `closeDialog`, 01), mas cada tela resolvia do seu jeito o que era detalhe.

## Decisões

1. **Casca:** até 640 px de largura, cabeçalho, conteúdo e rodapé se medem por `100dvh`. `--uvp-dock-h` é o espaço do rodapé e `--uvp-sheet-max`
   é a altura máxima de folha e janela. Quem rola continua sendo a página (`window`), porque o botão de voltar ao alto, o cabeçalho e o `jumpToTab` contam com isso.
2. **Folha é uma dobra:** o `<details>` continua no HTML. `sheetHtml` monta o recheio com `data-sheet` e `bindSheet` liga (01). No celular em pé, o CSS
   põe o recheio fixo embaixo e `bindSheet` o registra como janela; deitado e na tela larga, é a dobra de sempre.
3. **Fecha com:** toque na alça, arrasto da alça para baixo (mais de 72 px), Esc ou toque fora. O foco volta para quem abriu.
4. **Estar aberta é da tela, não da partida:** fica numa variável (ADR 0007). O redesenho mantém a folha; cena nova, troca de aba e aparelho virado fecham.
5. **Camadas:** com folha aberta, o `main` sobe para 72, acima do rodapé (70) e abaixo dos avisos (75) e das janelas (80).
6. **Antes de o mundo chegar,** o que está dentro da folha espera como o resto da tela (`holdTapsUntilWorldArrives`, 10); só fechar funciona.

## Como usar numa tela nova

`<details id="x"><summary id="x-abrir">…</summary>${sheetHtml('x', 'Título', corpo)}</details>` e, depois de desenhar, `bindSheet(el, aberta => { … })`.

## Testes

`scripts/test-tela-unica.mjs` (TU-01 a TU-06). Imagens: `production/qa/evidence/2027-01-01-tela-unica-ui-1/`.
