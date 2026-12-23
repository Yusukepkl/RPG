# Evidência: telas que só desenham e jogo sem internet (Pacote F)

- **Data:** 2026-12-23
- **Branch:** jhonatan/project-thread-1l7hlv
- **Como foi feito:** Chromium em iPhone 13 e em 1280 px, com toda a rede externa bloqueada. Nenhum pedido saiu
  do jogo e nenhum erro apareceu no console.

## Telas

Cada arquivo tem a versão de celular com o final `-celular.png`.

| Arquivo | O que mostra |
| --- | --- |
| `2026-12-23-f-cena-no-topo.png` | Depois da escolha, a tela para no começo da cena nova. |
| `2026-12-23-f-banco-sem-anuncio.png` | Banco sem os cartões de "melhorias" e com a bateria que roda de verdade. |
| `2026-12-23-f-mesa-checklist.png` | Checklist da sessão dentro da largura. |
| `2026-12-23-f-local-sem-vazar.png` | "Pessoas fisicamente aqui" dentro da largura. |
| `2026-12-23-f-pedir-tarefa.png` | Tarefa pedida na ficha: a estamina cai de 100% para 88%. |

## O que saiu e quem faz agora

| Saiu | Agora |
| --- | --- |
| `PRO_PACK_50`, `APP_DB_50`, `MOBILE_PRO_100`, `ROADMAP_500`, `CHRONICLE_500`, `IMPROVEMENTS_50`, `RPG_100`, "Projetos Integrados", "Sistemas em Uso" | Nada: anunciavam o que não existia. O que era real (barra do polegar, botão de topo, exportar crônica, salvar ao sair, bateria) continua. |
| Tela antiga da Tripulação (V1), que já não abria | `renderTripulacaoV2`; as tarefas do bando ganharam lugar na ficha. |
| 11 painéis escondidos pelo CSS | Códex, Mundo, Dossiê e Mesa unificados. |
| `ensure*` dentro das telas | `hydrateGameState()` (01). |
| Tailwind, Lucide e Google Fonts por CDN | `public/css`, `public/vendor`, `public/fonts`. |

## Defeitos achados e corrigidos

- Abrir o mapa marcava como visitado o porto de ilha só revelada.
- A simulação de 100 cenas devolvia a partida sem o relógio e os espelhos ligados.
- Fruta canônica que entrava no catálogo depois da escala de ranks ficava com o rank "S+", fora da escala.
- Segredo novo aparecia com "Risco undefined%".
- Ao fechar a página, uma aba velha podia gravar por cima do save de outra.
- No celular, a rolagem ficava no fim depois da escolha, e Local, Mesa e o seletor de destino passavam da largura.

## Testes

| Conferência | Resultado |
| --- | --- |
| As 38 suítes do `npm test`, rodadas em grupos paralelos | 38/38 |
| `scripts/test-pacote-f.mjs` | 17/17 |
| `scripts/test-visual-identity.mjs` | 10/10 |
| `npx tsc --noEmit` | sem erros |
| `npx vite build` | concluído |

A primeira rodada completa teve 8 suítes com falha, todas causadas por esta mudança. Três levaram a conserto no
código: rank das frutas, botão da bateria e o save de despedida. As outras dependiam de tela antiga, de CDN ou de
estado criado na leitura, e os testes passaram a abrir o jogo como a página abre. A bateria de continuidade tem
49 conferências em vez de 51, porque saíram as que só contavam cartões de "melhorias".
