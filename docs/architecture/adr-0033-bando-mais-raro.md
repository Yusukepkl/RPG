# ADR-0033: Gente para o bando aparece devagar

- **Status:** Accepted (2027-01-01)
- **Contexto:** o Jhon relatou que toda ilha alguém se oferece rápido, que os primeiros têm de ser combatentes, que médico morto nunca é substituído e
  que não existe tripulante raro. Três campanhas de 300 cenas confirmaram: convite nos dias 1 e 2, de 7 a 18 pessoas oferecidas e de 6 a 13 deixadas
  para trás, prendendo a função delas. GDD em `design/gdd/bando-mais-raro.md`.

## Decisões

1. **Um tempo só para todo mundo.** `CREW_MEET` (02) diz quantos dias separam uma pessoa da outra. Os sorteios do mundo perguntam antes a
   `UVP_CREW_ENGINE.meetReady`.
2. **Procurar pode falhar.** `seekCompanion` sorteia, cansa a ilha por uns dias e tem limite de falhas seguidas.
3. **A perda abre vaga de verdade.** `lostRole` lê quem morreu e quem saiu. Passado o luto, a próxima pessoa tende a ter aquela função, e depois de
   `sureDays` é certeza. O médico vem primeiro.
4. **Só quem espera nesta ilha ocupa função.** Quem não foi chamado sai da lista depois de `stayDays` e continua no mundo.
5. **O primeiro companheiro pode ter qualquer função,** e é ele o braço direito. Isso troca a regra antiga, que exigia um Combatente. Os três do arco 5
   continuam sendo o capitão e mais dois, com preferência para quem luta.
6. **Gente rara tem rank no topo do mar, poder próprio e aprende 1,5 vez mais rápido.** Não aparece no arco 1. Depois de muita gente comum, é certa.
7. **Convite que o caixa não paga não é escolha.** A pessoa fica na lista do Bando, com o preço.
8. **Um gesto por dia com a rival.** Antes dava para repetir o mesmo gesto várias vezes no mesmo dia.

## Save antigo

`crewLife.meet`, `rivalCrew.actedDay`, `rare` no tripulante e na ficha são opcionais. Candidato sem `generatedDay` não é solto.

## Alternativas recusadas

- **Um substituto garantido na ilha seguinte:** a morte não pesaria.
- **Gente rara desde o começo:** o começo é lento por decisão do Jhon.
