# ADR-0031: Árvore de talentos e passivas (árvore de talentos, parte 2)

- **Status:** Accepted (2027-01-01)
- **Contexto:** pedido do Jhon de 01/01: árvore de talentos por fruta ou estilo, classe, subclasse e raça, com passivas, e ver os talentos de cada
  tripulante. Progressão lenta, ninguém nasce com dom. GDD em `design/gdd/arvore-de-talentos.md`.

## Decisões

1. **Pontos contados do save, não guardados.** Estágio de poder acima do primeiro, técnica aprendida com mestre (`learnedExtra`), lição de chefão
   terminada (`combat.licoes`) e vitória contra alguém do rank do capitão ou acima. Só a última é nova no save: `combat.talentos.vitorias`.
2. **O que o capitão aprendeu** fica em `combat.talentos.nos`. Aprender não se desfaz. Talento desconhecido no save é ignorado.
3. **Subclasse do capitão pela árvore:** o primeiro talento de uma subclasse de Capitão (Estrategista, Diplomata, Carismático, Duelista) fecha as outras.
4. **O bando escolhe sozinho.** O tripulante ganha um ponto por rank acima de E e por estágio acima do primeiro, e pega os talentos da classe dele na ordem
   do galho (`crewTalentPicks`). Nada disso vai para o save: sai do crescimento que já existe (ADR 0023).
5. **Todo efeito é real na luta:** fôlego, acerto, barra do especial, elemento, guarda, status mais curto, velocidade, leitura, conversa, golpe e medo do
   bando (capitão); golpe, medo, velocidade e cura (tripulante). As contas ficam em `talentFxOf` (02) e entram em `exchange`, `planCrew`, `crewActs`,
   `roundOrder`, `talkStrength` e no menu de golpes.
6. **O galho de raça** chega com a parte 5; os golpes de fruta, classe e subclasse chegam nas partes 3 e 4 como talentos que dão golpes.

## Testes

`scripts/test-arvore-de-talentos.mjs` (9, `AT_ONLY=ID`).
