# Skills instaladas (índice)

Regra: carregue skills **sob demanda**. Comece pela skill `router` e use só as que ela indicar para a
tarefa atual. Este projeto é **web** (HTML/JS em `public/`, TypeScript no wrapper e no servidor):
ignore as skills de engine listadas no fim, mesmo que o `router` as mencione.

## Fluxo padrão
1. `router` escolhe as skills de gamedev da tarefa.
2. Antes de mexer em vários arquivos: `brainstorming` (se for algo novo) e `writing-plans`.
   Para executar o plano: `executing-plans`.
3. Bug ou teste falhando: `systematic-debugging`. Código novo: `test-driven-development`.
4. Antes de dizer que terminou: `verification-before-completion`; depois `requesting-code-review`.
As regras do `CLAUDE.md` (ler `PROGRESSO.md`, planejar antes de editar, perguntar antes de escrever)
valem acima das skills.

## Design de jogo, RPG e narrativa
`rpg`, `roguelike`, `card-game`, `survival-crafting`, `visual-novel` (só a parte sem Ren'Py),
`dialogue-systems`, `game-storytelling`, `interactive-fiction`, `plot-structure`, `scene-craft`,
`premise-workshop`, `theme-craft`, `genre-craft`, `voice-style`, `worldbuilding`,
`character-management`, `uvp-narrador-cultura-pop` (própria do jogo), `game-design`, `balance-check`.

## Sistemas
`save-systems`, `save-system-patterns`, `procedural-gen`, `procgen-patterns`, `game-ai`,
`game-ai-patterns`, `ai-behavior-trees-utility-ai`, `input-systems`, `camera-systems`,
`level-design`, `game-feel`, `performance-optimization`, `game-arch-patterns`, `game-loop`.

## Interface, áudio e visual web
`game-ui-ux`, `game-ui-patterns`, `ux-design`, `ux-review`, `audio-design`, `game-audio-principles`,
`game-sfx`, `game-visuals`, `shader-programming`, `2d-games`, `create-game-assets`, `art-bible`,
`web-game-playtest`, `phaser-core`, `pixijs-rendering`, `threejs-scene-setup` (bibliotecas web, só se
um dia forem adotadas).

## Sprites e pixel art
- `codixel`: pixel art a partir de imagem de referência, com `core/pixel.js` (Node ou navegador).
- `sprite-stacking`: falso 3D girável para Canvas web (scripts em Python precisam de Pillow e NumPy).
- `spritecook-workflow-essentials`, `-generate-sprites`, `-polish-sprites`, `-animate-assets`,
  `-build-ui-kits`, `-generate-tilesets`, `-use-dual-grid-tilesets`, `-use-presets`, `-upload-assets`:
  precisam do MCP do SpriteCook (conta e créditos).
- `game-assets-enhancement`: refaz a arte do jogo em camadas; precisa do MCP do fal.ai (pago).

## Engenharia, testes e arquitetura (superpowers e estúdio)
`brainstorming`, `writing-plans`, `executing-plans`, `subagent-driven-development`,
`dispatching-parallel-agents`, `systematic-debugging`, `test-driven-development`,
`verification-before-completion`, `requesting-code-review`, `receiving-code-review`,
`using-git-worktrees`, `finishing-a-development-branch`, `using-superpowers`,
`diagnosing-superpowers`, `code-review`, `architecture-decision`, `create-architecture`,
`tech-debt`, `test-setup`, `smoke-check`, `qa-plan`. Criar ou melhorar skills: `skill-creator`,
`writing-skills`, `skill-test`, `skill-improve`.

## Fluxo do estúdio (Claude Code Game Studios 1.3.0)
`start`, `help`, `next-step`, `adopt`, `project-stage-detect`, `design-system`, `design-review`,
`create-epics`, `create-stories`, `dev-story`, `story-readiness`, `story-done`, `sprint-plan`,
`sprint-status`, `milestone-review`, `gate-check`, `team-*` e os demais em `.claude/skills/`.
Comandos próprios do projeto: `/salvar`, `/retomar`.

## Passos manuais (não ficam ativos sozinhos)
- **aseprite-mcp**: está em `.mcp.json` dentro de `_desativado`. Para ligar: instalar Aseprite,
  Python 3.13+ e `uv`; clonar https://github.com/diivi/aseprite-mcp ao lado do repo (ou definir
  `ASEPRITE_MCP_DIR`); definir `ASEPRITE_PATH` se o Aseprite não estiver no PATH; mover o bloco
  `aseprite` para dentro de `mcpServers` e reiniciar o Claude Code.
- **SpriteCast** (plugin, 107 MB): `claude plugin marketplace add Sunghwan0112/spritecast` e
  `claude plugin install spritecast@spritecast --scope project`. Precisa de chave da OpenAI (e da
  Tripo para modelos 3D), postas nas configurações do plugin, nunca no repositório.
- **SpriteCook**: `npx spritecook-mcp setup` (conta SpriteCook).
- **fal.ai** (para `game-assets-enhancement`): MCP do fal.ai com chave própria.

## Fora do filtro web (já estavam no repo antes; não usar neste projeto)
Godot (`godot-*`, 18), Unity (`unity-*`, 11), Unreal (`unreal-*`, 7), Roblox (`roblox-*`, 8),
`bevy-ecs`, `defold-core`, `love2d-core`, `pygame-core`, `ebitengine-game`, `fps-shooter`,
`platformer`, `puzzle`, `tower-defense`, `3d-games`, `itch-publish`, `steam-publish`, e os agentes
de engine em `.claude/agents/`. Remover essas pastas é uma decisão à parte.

Origem e licenças: `.claude/third_party/` (pacote desta instalação em `skills-web/NOTICE.md`) e
`skills-lock.json`.
