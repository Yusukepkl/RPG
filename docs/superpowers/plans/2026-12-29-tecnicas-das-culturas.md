# Técnicas das 12 culturas: plano

> Executado na própria frente, tarefa por tarefa, em 2026-12-29.

**Goal:** levar ao jogo as 288 técnicas do códex, ligadas à criação, à luta e ao narrador, sem pesar a abertura.

**Architecture:** regras por código em `scripts/codex/tecnicas-regras.mjs`; o gerador junta com o texto e grava um pacote por
cultura; 02 calcula força, custo e hora de abrir; 11 junta à ficha; 07, 08 e 10 mostram e carregam.

**Tech Stack:** JavaScript do jogo, gerador em Node, testes em VM e Chromium.

**Spec:** `docs/architecture/adr-0017-tecnicas-das-culturas.md`, `design/gdd/poder-por-cultura.md`.

## Global Constraints

- Os arquivos do Antigravity em `docs/lore/codex/` são só leitura; nenhum nome muda.
- A IA só escreve prosa; número e estado só pelo motor; nenhum motor novo.
- Save antigo abre igual e não ganha campo.
- A primeira tela continua leve (ADR 0015) e o ritmo continua lento (ADR 0016).

## Review Focus

- Sem rede para o pacote: o toque vale e o jogo segue (TC-14).
- Trocar de afinidade na criação: só baixa a cultura que a pessoa olha (TC-13).
- Subir de estágio não entrega várias técnicas de uma vez (TC-04).
- Segundo caminho aberto tarde não despeja as técnicas atrasadas (TC-06).
- Save feito com técnica da cultura e aberto sem o pacote (TC-11).

## Tasks

- [x] **1. Regras e pacotes.** `tecnicas-regras.mjs` (`montarTecnicas`), `gerar-codex-json.mjs`, `UVP_PACOTES` em 01. TC-01 a 03 e 12.
- [x] **2. Motor.** `CULTURE_TECH_RULES`, `pathCultureTechniques` (02); `sheetTechniques`, `knowsTechnique`, `fightChoices`, `techniqueLore` (11). TC-04 a 07 e 11.
- [x] **3. Cena e IA.** `techniqueSignProse`, `learnedProse`, opções de luta e `codexLore` (07). TC-08 a 10.
- [x] **4. Telas e carga.** Criação e ficha (08), guarda de toques (10). TC-13 a 16.
- [x] **5. Medida e registro.** Peso no `dist`, imagens, ADR, GDD, CHANGELOG e PROGRESSO.
