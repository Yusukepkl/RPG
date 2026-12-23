# Poder por cultura: plano de implementação

> **For agentic workers:** executar na própria sessão (executing-plans), tarefa a tarefa.

**Goal:** cada cultura com vias, técnicas, estágios com virada, raridade real e regras de afetar, valendo na cena.
**Architecture:** texto no códex (`POWER_PATHS`, `POWER_STAGE_LORE`, `POWER_PACTS`), regras em 02, conta em `UVP_POWER_ENGINE` (11), opções em 07, telas em 08.
**Tech Stack:** JS do jogo, Node VM nos testes.
**Spec:** `design/gdd/poder-por-cultura.md`

## Global Constraints

- Escrita de estado só em transação; tela só desenha; ação do jogador passa por `playerGate`.
- Prosa sem número, rank ou código. IA só escreve prosa. Nada copiado das obras.
- Sorteio só por semente (a criação usa crypto, como as frutas).
- Os testes PWR-01 a PWR-12 continuam valendo.

## Review Focus

- Save antigo com técnica que virou exclusiva: continua usável (PC-08).
- Alvo Logia contra capitão sem Haki: há sempre uma saída na cena (PC-14).
- Capitão com fruta na água: a dele também apaga (PC-13).
- Clique repetido no pacto: um só pacto (PC-11).
- Civil com poder: nunca vira alvo de briga nem recruta forte (PC-16).

## Tarefas

- [ ] **1. Dados no códex.** `scripts/codex/formato.mjs` ganha 3 coleções; arquivos `poderes/vias.md`, `poderes/estagios-por-cultura.md`, `poderes/pactos.md`. Testes PC-01 a PC-03 (referências válidas, prosa limpa, cada via com ataque desde o estágio 1).
- [ ] **2. Regras puras em 02.** `powerPathById(id)`, `powerPathsOf(systemId)`, `techniqueOwners(techId)`, `pathTechniques(path)`, `rollPowerBirth(seed, systemId)`, `drawPowerPaths(systemId, rnd)`, `npcPathOf(npc)`. PC-04, PC-05.
- [ ] **3. Ficha em 11.** via, segunda via, talento, dom, pacto, feitos; migração; `chooseSecondPath`, `pactOffer`, `sealPact`. PC-06 a PC-11.
- [ ] **4. Combate em 11.** `defenderProfile`, corpo humano, trevas, água, efeitos por tipo. PC-12, PC-13.
- [ ] **5. Cena e telas (07, 08).** opções de técnica, água, cura, segunda via, pacto; criação; ficha. PC-14, PC-15, screenshots.
- [ ] **6. Pessoas.** 23 comuns com dom; técnicas por via. PC-16.
- [ ] **7. Equilíbrio por via, tudo verde, PROGRESSO, PR.** PC-17.
