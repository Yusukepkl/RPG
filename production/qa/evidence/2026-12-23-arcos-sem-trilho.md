# Evidência: arcos sem trilho

- **Data:** 2026-12-23
- **Branch:** jhonatan/project-thread-xpu80e
- **Telas** (computador 1280×900 e celular Pixel 7, este com o sufixo `-celular`):
  - `2026-12-23-st-arco1-saidas.png`, Jogar: além da luta, juntar o porto contra quem manda no cais ou pagar
    para ele ir embora.
  - `2026-12-23-st-cerco-cartao.png`, Jogar: a tragédia aconteceu longe, e o jornal alcança o bando em outro
    porto. O cartão mostra a fama do bando e o rumo daquele porto.
  - `2026-12-23-st-cerco-opcoes.png`, Jogar: os atos da crise longe do palco e a opção de não responder.
  - `2026-12-23-st-fuga-esconder.png`, Jogar: esconder o bando antes de fugir. A ilha da tragédia não entra
    entre os destinos.
- **Preparo:** a situação foi montada pelos motoristas de teste (`scripts/lib/arcs-driver.mjs`); a cena de cada
  foto foi gerada pelo jogo. Não é uma campanha inteira jogada à mão no navegador. A história completa pelas
  opções da cena roda em `scripts/test-arcs-2-5.mjs` (ARCS-29 a 31) e `scripts/test-arc1.mjs` (ARC-07).
- **Resultado:** zero erro de página ou de console, sem rolagem lateral.
- **Testes:** `scripts/test-arcos-sem-trilho.mjs` (23) e as 39 suítes do projeto.
