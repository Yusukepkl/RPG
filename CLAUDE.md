# Uma Vida de Pirata: regras principais

1. Antes de qualquer coisa, leia `PROGRESSO.md` (raiz). Toda frente nova ou retomada começa por ele.
2. Ao fim de cada etapa, atualize `PROGRESSO.md` (no máximo 20 linhas). Use `/salvar` e `/retomar`.
3. Planeje antes de editar: diga o plano, depois mexa nos arquivos.
4. Responda em português. Qualidade acima de velocidade: nada de atalho, TODO ou entrega pela metade.
5. A IA do jogo só escreve prosa; números e estado nunca mudam pela IA.
6. Jogo: `public/game.html` + `public/js/00..15` (ordem de carga 00..09, 12, 11, 13, 14, 15, 10). Testes: `npm test` (102 suítes), `npx tsc --noEmit`, `npx vite build`.
7. Depois de mexer em `public/js`, atualize os hashes de `updates/registry.json` (`node scripts/registry-hashes.mjs`); classe nova do Tailwind pede `node scripts/build-game-assets.mjs`. Nunca rode `scripts/test-baseline-characterization.mjs` sem `verify` ou `capture`.
8. Nunca ponha a chave do Gemini no cliente nem no repositório. Não copie falas das obras.
9. Commits em Conventional Commits; mudança de UI precisa de screenshot em `production/qa/evidence/`.
10. Skills só sob demanda: use a skill `router` para escolher as da tarefa atual e não carregue outras. Projeto web: ignore skills de engine. Índice: `docs/skills-instaladas.md`.
11. Antes de mexer em vários arquivos, `writing-plans`; antes de dizer que terminou, `verification-before-completion`.
12. Tipagem estrita (TypeScript sem `any` solto; o mesmo cuidado com os tipos no JS do jogo) e separação clara entre estado do jogo, sistemas (regras) e interface.
13. Antes de cada commit, `git fetch` e junte a main. Três agentes escrevem aqui: Claude, Antigravity (`GEMINI.md`) e Copilot (`AGENTS.md`). `docs/lore/codex/` e `docs/antigravity-status.md` são do Antigravity: não edite. Código em `public/js`, `scripts` e `src` pode ter mudado por qualquer um: leia o que entrou antes de mexer.
14. Um PR só entra com a suíte "Testes" do GitHub verde e com o ok do Jhon; juntar publica na Vercel. Main vermelha se conserta antes de frente nova.

Pastas a ignorar (não vasculhar sem motivo): `node_modules/`, `dist/`, `.claude/third_party/`, `.claude/engines/`, `.claude/genres/`, `studio-tests/`, `production/session-logs/`.

Regras completas do estúdio (agentes, coordenação, padrões de código e de teste): `docs/regras-do-estudio.md`.
