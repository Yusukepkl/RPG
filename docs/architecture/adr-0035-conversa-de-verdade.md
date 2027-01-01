# ADR-0035: Conversa de verdade

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon relatou narração ruim, sem diálogo, com escolhas sempre iguais. A cena juntava até sete parágrafos sem ligação entre si, a fala do
  capitão era sorteada por tom, e a única escolha com gente era "Oferecer um favor a X". GDD em `design/gdd/conversa-de-verdade.md`.

## Decisões

1. **Conversa é estado, não texto solto.** `enginesV6.npcWorld.talk` guarda quem fala, o assunto e o que já foi respondido. Quem manda é
   `UVP_NPC_ENGINE` (`openTalk`, `replyTalk`, `talkView`, `talkReady`, 11); a cena (07) só conta.
2. **O assunto sai do que é verdade agora:** problema da ilha (`currentConflict`), boato dela, o que o bando fez ali, cartaz, mistério com pista, meta da
   pessoa, amizade, mágoa. A bordo: rumo, aperto, ferida, noite.
3. **O botão é a fala.** O rótulo da escolha é o que o capitão diz na cena seguinte, palavra por palavra. A IA não troca essa fala.
4. **Três jeitos de responder** (bom humor, poucas palavras, quem faz conta), fixos por pessoa. Mágoa fecha a boca, amizade abre.
5. **Efeito pequeno e real** (`TALK_RULES.effects`, 02): relação, horas, comida, meta da pessoa, pista, nome novo, ânimo do bando.
6. **No máximo dois parágrafos de ambiente por cena, nenhum numa conversa** (`ambientLeft`). Ferida e notícia passam na frente de gesto e enfeite.
7. **O capitão e o bando falam do que aconteceu:** `CAP_BY_ACTION` e `CREW_REACTIONS` vêm antes das falas por ofício.

## Save antigo

`talk` e `talkSeen` são opcionais. Sem eles, a primeira conversa aparece em poucas cenas.

## Alternativas recusadas

- **Só a IA escrever diálogo:** sem chave ou sem rede o jogo voltaria a ficar mudo, e a resposta não teria efeito.
- **Árvore de diálogo por pessoa:** são milhares de pessoas; o assunto com dado vivo varia mais e pesa menos.
