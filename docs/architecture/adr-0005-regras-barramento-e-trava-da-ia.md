# ADR-0005: Um porteiro para as ações, um barramento de domínio e a IA presa à prosa

- **Status:** Accepted (2026-12-23)
- **Contexto:** auditoria técnica, Pacote E (passos 10 e 11 da seção 4.4). Plano em
  `docs/superpowers/plans/2026-12-23-pacote-e-regras-barramento-e-ia.md`.

## Contexto

`UVP_RULES_AUTHORITY` só conferia a cena. Os botões de porto, oficina, diplomacia e mercado iam direto
ao motor, então dava para comprar, consertar e subornar no meio do mar. `state.meta.mode` podia dizer
"no mar" com o navio atracado. Havia dois barramentos com o nome de domínio (`AppEventBus` no 02 e
`UVP_EVENT_BUS` no 12). O botão "Testar 2 Cenas" gravava gente, dívida e dinheiro de teste na campanha,
e "Limpar Testes" zerava dia, cena e saldo. Nada provava que a resposta da IA não mexia em números.

## Decisão

1. **Regra em tabela.** `ACTION_RULES` (02) descreve cada ação do jogador (porto, ilha de pé, mercado
   negro, mantimentos mínimos, uma vez só). `checkActionRule` é conta pura, e `SCENE_ACTION_RULES`
   liga o tipo da ação de cena à mesma regra.
2. **Um porteiro.** `UVP_RULES_AUTHORITY.gate(ação, dados)` (03), com o atalho `playerGate`, devolve
   `null` ou `{ok: false, blockedByRule, msg}`. O motor chama o porteiro antes de escrever, e a tela só
   mostra o recado. Bloqueio entra no registro; dentro de outra transação, só o bloqueio é registrado.
3. **O mar tem um dono.** `state.meta.mode` virou leitura de `enginesV6.voyage.active`.
4. **Um barramento de domínio.** `AppEventBus` é uma fachada do `UVP_EVENT_BUS`. `UVP.bus` continua,
   só para avisos de tela, e não vaza para o domínio.
5. **Teste fora do jogo.** As duas cenas rodam em `scripts/test-pacote-e.mjs` (SCN-01), em VM. O que os
   botões antigos deixaram sai do save em `removeLegacyTestScenes`, sem tocar no resto.
6. **IA só escreve prosa.** `writeAiProse` (07) é o único ponto de escrita da resposta: três textos com
   tamanho máximo, em transação derivada. Resposta vazia (`EMPTY_PROSE`), atrasada (`STALE_SCENE`) ou
   que não pôde ser gravada (`WRITE_FAILED`) é descartada, e a cena sem IA fica como estava.

## O que ficou de fora de propósito

- Não há regra "campanha iniciada": a criação já tem a validação própria.
- `logSocialEvent`, `acquireItem` e `applyWear` são passos internos dos motores e não têm porteiro.
- Cena barrada não gasta turno nem entra no diário da campanha.

## Consequências

- Ação nova do jogador precisa de uma linha em `ACTION_RULES`. REG-01 acusa ação usada fora da tabela e
  linha da tabela sem uso.
- Morto do bando ou do mundo não age, e tripulante capturado não recebe tarefa.
- Save antigo preso em "no mar" volta ao porto. O seguro é pago antes de zarpar, porque é ação de porto.
- Ficam para o Pacote F as telas de 08 e 09 que criam estado ao desenhar.
- Testes: `scripts/test-pacote-e.mjs` (23; `E_ONLY=ID` roda só alguns).

## Dependências de ADR

- **ADR-0001** (relógio e barramento), **ADR-0002** (fatias com dono).

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca. Nenhuma API nova de navegador.
