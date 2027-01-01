# ADR-0028: Duelo contra chefão (0.21.0, parte B)

- **Status:** Accepted (2026-12-31)
- **Contexto:** enfrentar alguém muito maior usava a mesma rodada de uma briga de rua: sem fama antes, sem preparo, sem virada no meio. Regras do Jhon:
  progressão lenta, o mundo não gira ao redor do capitão, o jogador controla só o capitão. GDD em `design/gdd/duelo-contra-chefao.md`.

## Decisões

1. **O chefe é alguém que o códex já tem.** Sai de `LIVING_CREWS_600`: nenhum nome, bando ou passado novo.
2. **Nada aparece antes do boato.** A pessoa só entra em `state.npcs` quando alguém conta, porque o Dossiê lista todos os conhecidos.
3. **Ele tem data para ir embora.** Os dias de treino e de informação contam contra o capitão.
4. **O cartaz dele não entra em `living.posters`**, que o jogo lê como a recompensa do bando do jogador. Fica na ficha da pessoa e na placa da cena.
5. **Tudo dentro de `UVP_COMBAT_RESOLVER`.** O passo do dia entra por `stepCrewDay`, as escolhas por `portOffers` e `portAct`, e o que a rodada conta
   por `growth`, que a cena (07) já lê. 07 não mudou.
6. **Nada é sorteado para o capitão.** Encontro e choque comparam forças e a tela mostra antes. A semente decide pelos outros: quem chega, em que
   ilha, se alguém entra na luta e se roubam o navio vazio.
7. **Fase troca o jeito, não os atributos.** Os três jeitos valem para todos; cada chefe guarda dois.
8. **O golpe forte de chefe é sempre anunciado.** O teto de dano da rodada continua o mesmo.
9. **O choque só existe contra chefe.** Numa briga comum o golpe forte não é avisado, e um choque seria sorte.
10. **Vontade desfaz a queda antes de `captainFalls`**, então nada precisa ser revertido, e o preço é cobrado no fim da luta.
11. **Lição é costume pequeno e do capitão.** Não mexe em poder, técnica nem estágio.
12. **Todo estado novo é opcional:** `combat.chefe`, `licao`, `licoes`, `quedas`; `fight.phase`, `mode`, `team`, `will`, `stepIn`, `clashed`. Save antigo
    abre sem migração, e a folga até o primeiro chefe começa no dia em que ele é aberto.

## Alternativas recusadas

- **Chefe com vida multiplicada:** alonga a luta sem dar decisão nova.
- **Escolher na luta quem intervém:** o jogador controla só o capitão.
- **Chefe que caça o capitão:** isso é da perseguição, que já existe. Este não sabe quem é o capitão.

## Consequências

- `combat.quedas` guarda quem já derrubou o capitão. O rival que volta (parte C) pode ler junto com `combat.fates`.
- O bando do chefe não luta: cada luta continua contra uma pessoa.
