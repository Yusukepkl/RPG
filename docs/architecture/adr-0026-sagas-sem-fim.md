# ADR-0026: Sagas sem fim

- **Status:** Accepted (2026-12-31)
- **Contexto:** depois do arco 5 o jogo só tinha um contador (`6 + dia/60`). Regras do Jhon (28/12): campanha sem fim, "um RPG que vai
  narrando infinitamente", progressão lenta, o mundo não gira ao redor do capitão, consequência que fica, uns dois anos de história no total.
  GDD em `design/gdd/sagas-sem-fim.md`.

## Decisões

1. **Nenhum motor novo.** O diretor das sagas é um bloco de `UVP_ARCS` (11), chamado por `arcsEvaluate` no passo do dia e da cena. Regras em 02
   (`SAGA_TUNING`, `SAGA_MOLDS`). A figura do centro vem do motor procedural (`UVP_PROCEDURAL_ENGINE.generateSagaFigure`, 12), sem gravar encontro.
2. **Uma saga por vez, sem limite:** calma, gancho, crise e desfecho, cada fase com uma faixa de dias sorteada pela semente da partida. Vinte sagas
   somam perto de dois anos de história (faixas ajustadas no ADR-0030).
3. **O mundo não espera.** A saga acontece numa ilha do mesmo mar, perto do bando, e fecha no dia dela, com o bando ou sem ele.
4. **O desfecho sai dos atos.** O diretor só lê os atos do mundo vivo (`deeds`) feitos na ilha entre o gancho e o desfecho: os que o molde conta a
   favor de quem sofre e os que contam contra. Sem ato do bando, um dos dois fins "sem o bando".
5. **Variedade:** nunca o mesmo molde em seguida, nem uma das últimas três ilhas de saga, nem ilha destruída ou de passagem. Molde pesa pela fama do bando.
6. **Moldes do códex primeiro.** Quando o códex trouxer moldes (`UVP_LORE_MOTOR.sagaTemplates`, Antigravity), o diretor usa os válidos (com
   gancho, crise e os quatro fins). Com menos de dois válidos, valem os oito moldes base de 02.
7. **Save enxuto e opcional:** `arcs.sagas` nasce só depois do arco 5, guarda a saga de agora e as últimas 24. Cada saga também vira uma entrada
   `ARC-006` em diante no códex da partida, com o desfecho.
8. **Na cena, sem opção nova:** o boato, a crise e o desfecho chegam pelas notas do diretor, e o convite de viagem aponta para a ilha da saga.

## Alternativas recusadas

- **Opções próprias de saga na cena:** pedem o módulo 07, que está com o narrador. Fica para a parte das telas.
- **Mudar dono de ilha, rivais e mistérios no desfecho:** é a parte 3 (mundo e pistas), que mexe no mundo vivo e espera a 0.21.0.

## Consequências

- Teste `scripts/test-sagas-sem-fim.mjs` (6, `SAG_ONLY=ID`), com a partida automática de 20 sagas.
- `currentArcNumber` (11, pessoas em cena) continua com o contador antigo até a parte do NPC ser liberada.
