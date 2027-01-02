# ADR-0044: Folha única e casca de uma tela

- **Status:** Accepted (2027-01-01, aprovado pelo Jhon: "Aprovar o UI-1"). Primeiro passo do redesign de tela única.
- **Contexto:** no celular em pé, abrir "Mais desta cena" empurrava a página em quase mil pixels. O jogo já tinha janelas
  (`openDialog`, `closeDialog`, 01), mas cada tela resolvia do seu jeito o que era detalhe.

## Decisões

1. **Casca (`100dvh` em retrato móvel):** em `(max-width: 640px) and (orientation: portrait)`, `body` monta `header`, `main` e `MOB_DOCK` em coluna com `min-height: 100dvh`. `--uvp-dock-h` reserva o rodapé e `--uvp-sheet-max` limita a altura da folha. Quem rola continua sendo a página (`window`), e em paisagem o cabeçalho rola junto.
2. **Folha é uma dobra interna:** o `<details>` continua no HTML dentro do respetivo `#tab-*`. `sheetHtml` monta o recheio com `data-sheet` e `data-no-fold="1"` (sem `.card`, protegido contra `foldTab`/`groupWorldTab`) e `bindSheet` liga (01). Só ativa no retrato móvel; deitado (mesmo até 640 px) e na tela larga, continua a dobra de sempre.
3. **Animação da aba e abertura:** `_afterTabTransform` espera a animação `transform` (`0,28 s`, `uvpTabReveal`) da aba terminar antes de abrir a folha com `openDialog`, evitando que `position: fixed` fique preso no containing block da aba.
4. **Fecha com:** toque na alça, arrasto da alça para baixo (mais de 72 px; arrasto curto devolve com suavidade), Esc ou toque fora. O foco volta para quem abriu.
5. **Estar aberta é da tela, não da partida:** fica numa variável de tela (ADR 0007). No redesenho da aba, a entrada antiga desconectada é limpa e a folha é reconstruída; cena nova, troca de aba e aparelho virado fecham.
6. **Camadas:** com folha aberta, `main` e `.uvp-sheet` sobem para `z-index: 76`, acima do `MOB_DOCK` (`70`) e dos avisos (`#toast-box`, `75`), e abaixo das janelas (`#modal-overlay`, `80`).
7. **Antes de o mundo chegar,** `[data-sheet]` fica fora da isenção de `holdTapsUntilWorldArrives` (10): o que está dentro da folha espera o mundo como o resto da tela; só fechar funciona.

## Como usar numa tela nova

`<details id="x" data-no-fold="1"><summary id="x-abrir">…</summary>${sheetHtml('x', 'Título', corpo)}</details>` e, depois de desenhar, `bindSheet(el, aberta => { … })`.

## Testes

`scripts/test-tela-unica.mjs` (TU-01 a TU-07). Imagens: `production/qa/evidence/`.
