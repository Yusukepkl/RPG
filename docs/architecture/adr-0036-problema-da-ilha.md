# ADR-0036: O problema de cada ilha

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon relatou que toda ilha é igual e que as coisas dela não funcionam. Cada ilha do atlas já tem um problema escrito
  (`currentConflict`), mas ele só aparecia como texto: o jogador lia e não podia fazer nada. GDD em `design/gdd/problema-da-ilha.md`.

## Decisões

1. **O texto da ilha é o problema.** Nada de missão sorteada por cima: `troubleKindOf` (02) lê o `currentConflict` e acha o tipo entre dez. A cena e
   a aba "A ilha" mostram o texto escrito da ilha, não um resumo.
2. **Cada tipo tem jogo próprio** (`ISLAND_TROUBLES`, 02): duas perguntas, três caminhos com pista, um jeito de tirar lucro e três fins.
3. **Pista que decide.** Um dos três caminhos combina com a causa daquela ilha. A pista diz qual, sem marcar o botão. Errar não trava: soma menos.
4. **O bando conta.** Gente do ofício certo soma um ponto e aparece na cena pelo nome.
5. **Caminho de briga é briga.** A pessoa vem do banco, a luta corre no motor de combate, e o ponto só entra se ela cair.
6. **O mundo não espera** (`stepTroubles`, no dia do mundo): em 12 a 21 dias a ilha se vira sozinha ou piora.
7. **Estado em `living.troubles[código]`**, dono `UVP_LIVING_WORLD` (11). O fim troca o texto que a ilha mostra, a notícia do mercado e a conversa.
8. **Conta para a porta da Grande Linha** (ADR 0034): qualquer fim em que o bando mexeu marca a ilha, para o bem ou para o mal.

## Save antigo

`living.troubles` é opcional. A ilha em que o jogador está abre o problema na próxima cena.

## Alternativas recusadas

- **Missão escrita para cada ilha:** são 2.608; o texto delas já existe e é do Antigravity.
- **Marcar o caminho certo no botão:** tira a razão de ler a pista.
- **Expressão com `/g` nos dados:** dado congelado não aceita `lastIndex`, e a cena volta atrás com erro. A busca global é criada na hora.
