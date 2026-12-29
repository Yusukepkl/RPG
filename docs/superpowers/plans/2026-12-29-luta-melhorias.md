# Luta em rodadas, melhorias: plano

> Executado na própria frente, tarefa por tarefa, em 2026-12-29. Branch `claude-code/luta-melhorias`.

**Goal:** a rodada que já existe passa a contar lugar, tempo, velocidade, guarda, fôlego, hábito, leitura do inimigo, moral, objetivo,
marcas no corpo e uma cena final.

**Architecture:** números e contas puras em `COMBAT_ROUND` e nos catálogos novos (02); `UVP_COMBAT_RESOLVER.exchange` (11) vira uma fila de
turnos por velocidade; `tellFight` e as escolhas (07) só leem o resultado; o placar (08) mostra. Tudo o que é novo mora em campos
opcionais de `combat.fight`.

**Tech Stack:** JavaScript do jogo, testes em VM e Chromium.

**Spec:** pedido do Jhon de 2026-12-29 (as 11 melhorias), `docs/architecture/adr-0019-luta-melhorias.md`, `design/gdd/luta-em-rodadas.md`.

## Global Constraints

- O jogo nunca rola dado para o capitão (LOCK-04): tentativa, conversa e objetivo são conta contra uma marca fixa (50). A semente só
  decide pelo inimigo, pelo bando e pelo mundo. Isso também troca o sorteio que a base usava na tentativa e na conversa.
- A IA só escreve prosa; número só no registro da cena e no placar.
- Save antigo abre, inclusive salvo no meio de uma luta; lesão grave nunca é apagada nem encurtada (LOCK-51).
- Nada em `docs/lore/codex/`, `docs/lore/textos/`, `atlas-100-ilhas.md`, `faccoes-e-bandos.md`, `docs/antigravity-status.md`, workflows, Vercel.
- Um inimigo por luta, como na base. O chefe do cais não foge, não se rende e não tem objetivo: ele tem os próprios fins no arco 1.

## Review Focus

- Save salvo no meio da luta antiga, sem nenhum campo novo: a rodada seguinte abre com lugar e sem objetivo inventado.
- Capitão sem fôlego pede golpe forte: sai golpe comum, a tela diz por quê, e a rodada não trava.
- Inimigo cai, foge ou se rende na mesma rodada em que o objetivo se fecharia: um fim só, cobrado uma vez.
- Marca de luta nova com lesão grave aberta: a grave fica igual, e a marca leve não prende o capitão à cama.
- Frase livre que cita coisa que não existe naquele lugar ("puxo o cipó" no cais) não usa peça de outro cenário.

## Tasks

- [x] **1. Regras (02).** `BATTLE_GROUNDS`, `BATTLE_SKIES`, `battleSkies(kind, phase)`, `battleMods(groundId, skies)`, `FOE_STYLES`, `FOE_WEAK_POINTS`,
  `BATTLE_GOALS`, `foeNerve(facts)`, `roundSpeed(facts)`, `habitMult(n)`, `breathMult(stamina)`; `tryChance`/`talkChance` viram `tryForce`/`talkForce`
  contra `COMBAT_ROUND.needs`; tipos `combat_guard`, `combat_watch`, `combat_goal`.
- [x] **2. Rodada (11).** `resolveTurn` aceita `strikeMult` e `extraBreath`; `battleSetting(foeId)`; `exchange` com fila de turnos, guarda, fôlego,
  hábito, observar, objetivos, moral, reforço, marcas. ML-01 a ML-10.
- [x] **3. Cena (07).** Escolhas novas, frase livre, prosa que cabe em cada lugar, cena final. ML-11, ML-12, ML-13.
- [x] **4. Tela (08).** Placar com ordem, lugar e tempo, fôlego, guarda, objetivo, leitura; escolhas de apoio dobradas; marcas no topo da cena.
- [x] **5. Navegador.** Uma luta por melhoria em 390 x 844, com captura em `production/qa/evidence/`.
- [x] **6. Registro.** ADR, GDD, CHANGELOG, PROGRESSO, hashes, `npm test`, tipos, build, PR.
