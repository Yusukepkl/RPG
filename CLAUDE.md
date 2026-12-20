# Uma Vida de Pirata: regras principais

1. Antes de qualquer coisa, leia `PROGRESSO.md` (raiz). Toda frente nova ou retomada começa por ele.
2. Ao fim de cada etapa, atualize `PROGRESSO.md` (no máximo 20 linhas). Use `/salvar` e `/retomar`.
3. Planeje antes de editar: diga o plano, depois mexa nos arquivos.
4. Responda em português. Qualidade acima de velocidade: nada de atalho, TODO ou entrega pela metade.
5. A IA do jogo só escreve prosa; números e estado nunca mudam pela IA.
6. Jogo: `public/game.html` + `public/js/01..13` (ordem de carga 01..09, 12, 11, 13, 10). Testes: `npm test` (34 suítes), `npx tsc --noEmit`, `npx vite build`.
7. Depois de mexer em `public/js`, atualize os hashes de `updates/registry.json` (`node scripts/registry-hashes.mjs`). Nunca rode `scripts/test-baseline-characterization.mjs` sem `verify` ou `capture`.
8. Nunca ponha a chave do Gemini no cliente nem no repositório. Não copie falas das obras.
9. Commits em Conventional Commits; mudança de UI precisa de screenshot em `production/qa/evidence/`.

Pastas a ignorar (não vasculhar sem motivo): `node_modules/`, `dist/`, `.claude/third_party/`, `.claude/engines/`, `.claude/genres/`, `studio-tests/`, `production/session-logs/`.

Regras completas do estúdio (agentes, coordenação, padrões de código e de teste): `docs/regras-do-estudio.md`.
