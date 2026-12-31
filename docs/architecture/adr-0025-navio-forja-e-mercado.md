# ADR-0025: Navio, forja e mercado

- **Status:** Accepted (2026-12-30)
- **Contexto:** o navio só gastava e era consertado, a forja só fazia a Manopla, contrato só nascia de um botão da Mesa, o porto tinha preço mas não
  comprava carga, o bestiário era texto e a taverna só dava boato. Regras do Jhon: progressão lenta, consequência real, o mundo não gira ao redor
  do capitão. GDD em `design/gdd/navio-forja-mercado.md`.

## Decisões

1. **Nenhum motor novo.** Um bloco só em 11, exposto por `UVP_CRAFT_ENGINE` (`portView`, `portOffers`, `portAct`, `upgradeShip`, `orderForge`) e
   `UVP_ECON_ENGINE` (`tradeGoods`). As tabelas ficam em 02.
2. **Todo estado novo é opcional** (`craft.ships`, `craft.order`, `craft.beasts`, `econ.hold`, `econ.tables`, `gear.thief` e, na peça, `deeds`, `title`,
   `fame`). Save antigo abre como barco pequeno, sem obra e com o porão vazio.
3. **A obra é do navio, pelo nome.** Quem perde o navio perde a obra; quem o recupera, recupera com ela.
4. **Navio maior não tem preço de balcão.** Só aparece por uma presa grande no mar ou pelo estaleiro de uma ilha aliada, no máximo a cada 120 dias.
5. **Nada disso rola dado para o capitão.** Caça compara força com o que a criatura pede; a mesa se ganha lendo o que está escrito na cena. O que é
   sorteado (quem oferece trato, que rastro aparece) sai da semente, da ilha e do dia, e não muda ao recarregar.
6. **Na cena, só um assunto por vez.** O que não espera (entrega, ladrão, navio, nome) vem sempre; trato, criatura e mesa se revezam.
7. **O trato usa o gerador de contratos que já existia** (`generateContract({ deal })`), com prazo, pagamento e quem pediu.
8. **Comércio mexe no estoque do porto**, que já era a fonte do preço. A venda é calculada com o estoque depois da entrega, então girar carga no
   mesmo porto sempre perde.
9. **Detectar a perda do navio pelo nome**, sem tocar no bloco do mundo vivo: carga e trato guardam o nome do navio em que estavam.

## Alternativas recusadas

- **Estaleiro com navios à venda:** viraria compra de botão, e o pedido é ocasião marcante.
- **Receita com item próprio:** criaria peças fora do catálogo de ranks. A receita escolhe uma peça que já existe, no slot e no rank dela.
- **Luta em rodadas contra criaturas:** a luta em rodadas é contra uma pessoa. Fica anotado para uma versão futura.

## Consequências

- `getCrewModifiers` agora soma casco, velas e canhões; viagem e desgaste já liam dali.
- `stealGear` leva primeiro a arma com fama.
- `state.bestiary` ganha `study` e `hunted` nas criaturas vistas de perto.
