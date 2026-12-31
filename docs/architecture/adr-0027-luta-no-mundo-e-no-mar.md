# ADR-0027: Luta no mundo e no mar (0.21.0, parte A)

- **Status:** Accepted (2026-12-31)
- **Contexto:** a luta em rodadas era igual em terra e no mar, o bando decidia sem olhar a confiança no capitão, e a luta acabava sem ninguém
  perguntar o que fazer com quem caiu. Regras do Jhon: o jogador controla só o capitão, tudo tem consequência real, progressão lenta.
  GDD em `design/gdd/luta-no-mundo-e-no-mar.md`.

## Decisões

1. **Nenhum motor novo.** Regras e frases em 02 (`COMBAT_ROUND.crew.trust` e `.pair`, `STREET_DUEL`, `SEA_FIGHT_RULES`, `FOE_FATE`, `SPOILS_RULES`,
   `PROVISION_RULES`, `SEA_ROUTES`); a lógica entra em `UVP_COMBAT_RESOLVER`, `UVP_CREW_ENGINE` e `UVP_VOYAGE_ENGINE`.
2. **Todo estado novo é opcional**: `combat.duelo`, `beaten`, `fates`, `spoils`; `fight.sea` e `fight.duo`; `voyage.active.waterLeft`, `sail0`, `hail` e
   `hailed`; `crewLife.bondDay`. Save antigo abre sem migração, e a luta aberta ganha o navio inimigo na rodada seguinte.
3. **O capitão não rola dado.** Propor duelo vale pela força dos fatos (lado, rank, vida, quantos estão de pé), que a tela mostra antes. Fugir de quem
   barra o navio depende do estado das velas. A semente só decide pelos outros.
4. **A dupla não tem botão.** Sai do laço entre os dois, quando os dois já tinham decidido bater.
5. **Só há combate naval com navio próprio em alto-mar.** De carona, a luta é a de antes. Os canhões falam depois que todos agiram.
6. **O navio não afunda antes do fim do arco 1 nem na crise de um arco.** Ali a história tem o próprio custo. Fora disso, afundar é perder navio,
   obra, carga e parte do cofre. O bando sempre sobrevive e segue de carona.
7. **Desgaste de canhão só no mar.** Antes, cada golpe em terra gastava os canhões do navio, o que passaria a contar na luta naval.
8. **O que a rodada tem a mais entra por `growth`**, que a cena (07) já lê. Nada mudou em 07.
9. **Escolhas de fora da luta usam `port_act`**, com o mesmo caminho das ofertas de porto. Quem está de cama não é barrado no mar, porque não teria
   como responder, e o destino dos derrotados espera quatro dias.
10. **Atalho é da carta, não do dia:** o mesmo par de ilhas responde sempre igual, e só aparece se for mesmo mais curto.

## Alternativas recusadas

- **Frota e tripulação inimiga completa:** a luta em rodadas é contra uma pessoa; o navio dela entra como corpo, não como outro bando.
- **Escolher duelo a qualquer hora na lista de opções:** a lista da luta nasce em 07, fora do alcance desta frente. O botão fica no cartão da luta.
- **Matar tripulante no naufrágio:** morte tem regra própria (ADR 0021) e precisa de aviso e de tempo para salvar.

## Consequências

- `voyage.active.waterLeft` guarda o barril do dia anterior porque a cena (07) volta a água zerada para 82. O conserto de verdade é uma linha em 07.
- Vela abaixo de 50% alonga a viagem, também para quem já estava com ela assim num save antigo.
- `combat.fates` guarda o que o capitão fez com cada um. É daqui que o rival que volta (parte C) vai ler.
