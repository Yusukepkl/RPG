# ADR-0041: Golpe da raça e galho de raça (árvore de talentos, parte 5)

- **Status:** Accepted (2027-01-01)
- **Contexto:** pedido do Jhon de 01/01: habilidades de raça, habilidades passivas e passivas de raça. As raças são só corpo e vida (ADR 0020): ninguém
  nasce com dom (ADR 0021). GDD em `design/gdd/golpe-da-raca.md`.

## Decisões

1. **Passiva da raça** é a regra que já existe (vida, água, tempo, lugar, elemento, preço), mostrada como "Bom" e "Ruim".
2. **Golpe do corpo:** um por raça, escrito em `scripts/codex/racas-regras.mjs` (`GOLPES`, no jeito de `preset` de `golpes-frutas.mjs`) e guardado na
   ficha da raça (`RACAS.golpe`). Aberto desde o começo, porque é o corpo e não um dom. Raça sem golpe escrito usa o golpe comum; golpe de raça que não
   existe no códex para o `npm run codex`.
3. **Galho de raça na árvore** (`TAL-RAC-01` a `03`): fôlego a menos e força a mais no golpe do corpo, e vida a mais (`raceBreath`, `racePower`,
   `raceHp`). Vale para qualquer raça.
4. **Na luta:** galho "Raça" no menu; código `RAC-<raça>`; o elemento do golpe passa pela tabela de fraquezas como o da fruta. Na criação e na ficha,
   o golpe aparece ao lado do bom e do ruim.
5. **Só o capitão tem raça** no save; o bando fica com os golpes de classe e de fruta (ADR 0040).

## Testes

`scripts/test-golpe-da-raca.mjs` (6, `GR_ONLY=ID`).
