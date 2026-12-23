# Passada das skills no app inteiro: evidência

Plano: `docs/superpowers/plans/2026-12-23-passada-skills-app-inteiro.md`. Testes: `scripts/test-passada-skills.mjs`
(19 testes; `S_ONLY=ID` roda só alguns).

Medido no Chromium real, com a campanha de teste "Rui Maré", no celular (360×740) quando a linha não diz outra coisa.

| Skill | O que mudou | Antes | Depois |
|---|---|---|---|
| save-systems | Aparelho cheio: joga até a cena 6 e reabre | voltava para a cena 2 | reabre na cena 6 |
| save-systems | Sem lugar nenhum para salvar | nenhum aviso | aviso e selo "Não salvo: sem espaço" |
| performance-optimization | Tempo somado de `saveState` em 40 cenas | 2546 ms | 645 ms |
| performance-optimization | Tempo somado do índice de memória em 40 cenas | 1617 ms | cerca de 350 ms |
| web-game-playtest | Onde a narração começa ao avançar a cena | 2640 px | 356 px |
| web-game-playtest | Onde as escolhas começam | 3559 px | 1494 px |
| game-ui-ux | Cabeçalho que fica grudado | 165 px | 102 px (deitado, rola junto) |
| game-ui-ux | Altura do Dossiê | 94.493 px | 9.434 px |
| game-ui-ux | Menor letra | 8 px | 12 px, e cresce com a letra G |
| game-ui-ux | Buscas e listas que perdiam o foco | 9 | 0 |
| acessibilidade (axe-core, 4 tamanhos × 11 abas + criação) | Falhas | contraste, nomes, imagens, rolagem | 0 |
| uvp-narrador-cultura-pop | Frases repetidas em até 8 cenas, em 60 cenas, três sementes | 472, 460 e 344 | 12, 13 e 15 (quase todas são resposta à mesma ação escolhida de novo) |
| audio-design | Barramentos, limitador, ducking e aba oculta | sem defeito | nada mudou |

O axe-core e o roteiro de playtest rodaram fora do repositório; a suíte guarda as conferências que não pedem
dependência nova (nome de todo controle, texto alternativo, foco, tamanho de letra).

Não testado: aparelho físico e leitor de tela de verdade. O celular aqui é a emulação do Chromium.

Imagens: `2026-12-23-passada-skills-antes-depois-celular.png`, `…-jogar-celular.png`, `…-jogar-deitado.png`,
`…-jogar-computador.png`. O contorno dourado no título é o foco do teclado; com toque ele não aparece.

## Junção com o PR 47 (ideias do jogo anterior)

- Jogar: a ordem desta passada ficou (cena, narração, decisão, apoio) e o cartão "A tripulação agiu por conta própria" do PR 47 entrou no lugar do antigo cartão de autonomia. Captura: `2026-12-23-ps-jogar-com-tripulacao-computador.png`.
- Local: ficaram os cartões clicáveis do PR 47, com texto alternativo nas imagens.
- Depois da junção: 41 de 41 suítes, tsc e vite build sem erro.
