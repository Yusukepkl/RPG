# Skills e ferramentas para jogo web (instaladas em 2026-12-21)

Instaladas com `npx skills add <repo> -p -a claude-code` (cópia em `.claude/skills/`, registrada em
`skills-lock.json`). Filtro: só o que serve para jogo web em HTML/TypeScript; nada de Godot, Unity,
Unreal, Ren'Py, RPG Maker, Roblox, Bevy ou C#/C++.

| Skills | Repositório | Commit | Licença |
|---|---|---|---|
| 9 `spritecook-*` (sem `spritecook-use-assets-in-godot`) | https://github.com/SpriteCook/skills | 73e6301 | MIT (`LICENSE-spritecook`) |
| `sprite-stacking` | https://github.com/danielwh2/ply2d (antigo danielwh2/sprite-stacking) | d375859 | MIT (`LICENSE-ply2d`) |
| `codixel` | https://github.com/mankidev/codixel | 604a9dc | MIT (`LICENSE-codixel` e na pasta) |
| `game-assets-enhancement` | https://github.com/adamlyttleapps/claude-skill-game-assets-enhancer | 07cdd4a | MIT (`LICENSE-game-assets-enhancer`) |
| 15 skills do superpowers | https://github.com/obra/superpowers | 522986d | MIT (`LICENSE-superpowers`) |
| `skill-creator` | https://github.com/anthropics/skills | c82f95b | Apache-2.0 (`skill-creator/LICENSE.txt`) |
| `game-loop` (atualizada para 3.1.0) | https://github.com/gamedev-skills/awesome-gamedev-agent-skills | 2edd54a | já registrada antes |

Mudanças locais:
- `codixel`: removidos `images/` (23 MB de exemplos do README), `README.md`, `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md` e `SECURITY.md`. A skill usa só `SKILL.md` e `core/pixel.js`.
  Por isso o hash em `skills-lock.json` não bate mais com a pasta; `npx skills update` traria tudo de volta.
- superpowers: as referências `superpowers:<skill>` viraram `<skill>`, porque aqui as skills são do
  projeto e não do plugin (o nome com prefixo não existiria). O hook de início de sessão do plugin
  não foi instalado; o `CLAUDE.md` diz quando usar as skills de plano e verificação.

Não copiadas para o repositório (ficam como passo manual, ver `docs/skills-instaladas.md`):
- SpriteCast (https://github.com/Sunghwan0112/spritecast, MIT, `LICENSE-spritecast`): é plugin com
  hook e 107 MB de modelos e efeitos.
- aseprite-mcp (https://github.com/diivi/aseprite-mcp, MIT, `LICENSE-aseprite-mcp`): servidor MCP em
  Python; só a configuração foi preparada, desativada, em `.mcp.json`.

Revisão feita: nenhuma skill nova adiciona hook ou mexe em `settings.json`. Rede: as skills SpriteCook
e `game-assets-enhancement` dependem de MCPs pagos externos (SpriteCook, fal.ai) que não estão
configurados; `skill-creator` abre um visualizador local e carrega fontes do Google; `brainstorming`
sobe um servidor local em 127.0.0.1 só quando chamado.
