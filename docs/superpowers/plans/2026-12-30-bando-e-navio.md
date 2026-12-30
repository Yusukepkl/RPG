# Bando e navio que crescem (0.20.0): plano

**Objetivo:** os 17 itens da 0.20.0, em três PRs: A (tripulante que cresce), B (vida a bordo) e C (navio, forja e mercado).

**Pedido:** mensagem do Jhon de 2026-12-30.

**Arquitetura:** as tabelas de regra ficam ao lado do motor que as usa, em `public/js/11` (área liberada). Estado em
`enginesV6.crewLife`, `craft`, `gear` e `econ`, sempre em transação. Em 02, 07 e 12 entra só o registro: regra de ação, tipo
de evento e um gancho para as ofertas da cena. Telas em 08.

## Restrições

- Progressão lenta (`paceRule`), sem escolhido, herdeiro ou dom de nascença. Consequência real. Nada fora do plano.
- Não mexer em `UVP_NPC_ENGINE`, `UVP_LIVING_WORLD`, `UVP_CULTURE_ENGINE`, `UVP_MYSTERY_ENGINE`, `15-lore-no-motor.js`,
  `scripts/codex/` e `docs/lore/codex`. O que depender deles vira nota no PR.
- Prosa sem número; número vai para a nota. Texto de lore vem do códex; sem coleção lá, poucas frases neutras.
- Save antigo: a ficha que falta é tirada do registro da pessoa; nada é apagado.

## O que já existe

Classe e treino de ofício, vontade própria (`runFreeWill`), convívio em parte das cenas, falas por classe, moral e lealdade
(o risco de motim é só um rótulo), muros e mestres só para o capitão, até duas da mesma classe, preço por mar, compra do primeiro
barco, forja da Manopla e melhoria de peça, contratos pela Mesa, efeito de cozinheiro, médico, navegador e carpinteiro em viagem.

## PR A

1. `CREW_GROWTH` e a ficha do tripulante (rank, caminho, estágio) com treino, luta e feito; o rank tem muro.
2. Fruta achada na história e escola de afinidade numa ilha da cultura.
3. Haki por pressão, três tipos separados.
4. Um ensina o outro, por conta própria e a pedido.
5. Prova de recrutamento e recusa.
6. Ficha em 08, teste `test-tripulante-que-cresce.mjs`, telas, ADR 0023, GDD.

## PR B

Sonho, passado e arco; convívio em toda cena com romance; fogueira; moral com efeito; saída e volta; escala a bordo.
Teste `test-vida-a-bordo.mjs`.

## PR C

Navio (casco, velas, canhões, troca); receitas e arma com nome; contratos na cena; comércio; criaturas; jogos de taverna.
Teste `test-navio-forja-mercado.mjs`.

## Onde pode doer

- Tripulante sem registro em `state.npcs`, preso, morto ou que saiu com ficha guardada.
- Fruta achada com o bando inteiro sem querer comer: jogar no mar sempre é saída.
- Candidato do arco 1 com prova trancaria o arco: durante o arco 1 não há prova.
- Duas fontes de rank: a ficha do bando manda e escreve no registro da pessoa.
