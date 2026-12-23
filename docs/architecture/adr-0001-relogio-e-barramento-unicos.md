# ADR-0001: Relógio único do mundo e barramento único de eventos

- **Status:** Aceita (2026-12-20)
- **Contexto:** auditoria técnica, Etapa 2, seções 3.1, 3.2 e "Um barramento de domínio" / "Um único comando de tempo".

## Contexto

O jogo tinha dois dias (`state.worldDay` e `state.enginesV6.worldSim.day`), copiados
um para o outro em vários pontos, e dois caminhos para avançar o tempo:

- `pulseLivingWorld` (04): movia facções, bandos rivais, assentos de título e o passo V3.
- `UVP_WORLD_SIM.advanceDays` (11, botão da Mesa): movia só os motores v6.

Avançar 5 dias pela Mesa não movia facções nem rivais. Além disso havia `UVP_CAUSAL_BUS`
(09), que não era barramento e sim o passo do mundo V3, ligado ao `UVP_EVENT_BUS` (12)
por uma ponte (`LEGACY_CAUSAL_EVENT_BRIDGED`, `recordLegacyBridge`).

## Decisão

1. **Um relógio.** O dia mora em `state.enginesV6.worldSim.day`. `state.worldDay` é um
   apelido instalado por `UVP_CLOCK` (01): ler devolve o dia do relógio, escrever grava
   nele. Saves antigos com os dois dias diferentes carregam pelo maior.
2. **Um comando de tempo.** `UVP_WORLD_SIM.advanceDays(n, motivo)` é o único jeito de
   o tempo passar. Cada dia roda os motores v6 e `stepLivingWorldDay` (04).
   `pulseLivingWorld` só confere a trava de tempo e chama `advanceDays(1)`.
3. **Um barramento.** `UVP_EVENT_BUS` é o único barramento de domínio. O passo V3 virou
   `UVP_WORLD_STEP_V3` (o nome `UVP_CAUSAL_BUS` fica como apelido) e reage a eventos:
   `WORLD_DAY_STARTED` (um por dia), `SCENE_ADVANCED` e `WORLD_EVENT_PROPAGATED`.
   A ponte foi removida. Scripts que carregam antes do 12 se inscrevem por
   `window.UVP_BUS_PENDING_SUBSCRIPTIONS`.

Eventos do tempo, por avanço de `n` dias: `n` × `WORLD_DAY_STARTED { day, source }` e
`WORLD_PULSE_COMPLETED`, depois um `WORLD_DAYS_ADVANCED { days, day, eventsCount, reason }`.

## Consequências

- Pulso e Mesa dão o mesmo resultado por dia.
- Como toda cena avança 1 dia e agora isso também recupera os feridos, ferida nova não
  cura na mesma passagem de dia em que foi notada (`recoverLivingActorsOnNewDay`, 12).
- Testes: `scripts/test-clock-and-bus.mjs`.
