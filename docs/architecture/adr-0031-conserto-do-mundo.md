# ADR-0031: Conserto do mundo (mistérios, eventos, notícias, travessia e peças)

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon jogou e relatou contador que não fecha, eventos que não funcionam ou são de outro mar e peça que quebra sem aviso. Simulações de
  400 cenas e um teste com toque no celular acharam as causas. GDD em `design/gdd/conserto-do-mundo.md`; plano em
  `docs/superpowers/plans/2027-01-01-conserto-do-mundo.md`.

## Decisões

1. **Mistério tem fim.** Cada pista vem uma vez, na ordem (`nextStep`). Com todas na mão, a escolha vira ir ver com os próprios olhos, e
   `solveMystery` confirma, mostra a resposta e rende respeito na ilha. Mistério confirmado não aceita mais pista nem volta às escolhas.
2. **A resposta só sai do motor depois de confirmada** (`publicMysteryView.revealedTruth`). Antes disso nem a IA a recebe.
3. **Save antigo com pistas demais continua valendo.** O número na tela para no total, e o próximo passo é a resposta.
4. **A escolha que estava na tela vale.** Evento de porto e acontecimento raro têm uma cena de tolerância só para quem está respondendo.
5. **Os eventos do códex entram no sorteio dos eventos de porto,** com a mesma cadência e só os da cultura da
   ilha (os de Runeterra, nas ilhas que vieram de lá). O rank sai dos eixos do capitão e a fama conta a ilha.
6. **Evento do relógio do mundo dura `WORLD_EVENT_DAYS` dias** e depois termina.
7. **A cena só conta o que chegaria ali:** notícia do mar do navio ou do próprio bando, e boato que correu até a região.
8. **Zarpar e avançar o dia pelo mapa são cenas,** pelas mesmas ações `set_sail` e `voyage_day`. A cena do porto não fica para trás com o navio no mar.
   Com luta ou momento de arco aberto, o mapa avisa em vez de sair.
9. **Peça avisa em três degraus:** gasta, por um fio (10% ou menos) e quebrada. O aviso sai uma vez por degrau, na prosa e no registro, e a peça em uso
   fica no topo da Aventura. Peça em uso também pode ser reparada.

## Peso da primeira tela

Os textos de `CULTURE_EVENTS` (campo `t`) foram para o pacote `mundo`, que o jogo já espera antes do primeiro toque. Por isso a lista deixou de ser
congelada na abertura.

## Alternativas recusadas

- **Mostrar só o contador certo:** o mistério continuaria sem resposta, e a escolha continuaria repetida.
- **Tirar o prazo dos eventos:** o mundo pararia de andar sem o jogador.
- **Travar o mapa durante a cena:** tira do jogador um caminho que funciona bem no celular.
