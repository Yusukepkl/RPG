# Skills de terceiros: narração, IA e áudio

Copiadas sem alteração para `.claude/skills/`. Revisadas em 2026-12-20 (licença, chamadas de rede, chaves, comandos e instruções escondidas).

| Skills | Origem | Commit | Licença |
|---|---|---|---|
| gemini-api-dev, gemini-live-api-dev, gemini-embeddings-rag | https://github.com/google-gemini/gemini-skills | f4f25e3 | Apache-2.0 (`LICENSE-gemini-skills`) |
| worldbuilding, character-management, voice-style, interactive-fiction, plot-structure, scene-craft, genre-craft, premise-workshop, theme-craft, story-maintenance/references | https://github.com/danjdewhurst/story-skills | bd36742 | MIT (`LICENSE-story-skills`) |
| game-sfx | https://github.com/GhazaGG/Game-Sound-Effect-for-Claude | c633dbb | MIT (`LICENSE-game-sfx`); amostras CC0 creditadas em `game-sfx/recipes/samples/CREDITS.md` |

Ficaram de fora de propósito:
- `story-maintenance/SKILL.md` e `story-maintenance/scripts/story.js` (CLI minificado de 1,9 MB, impossível de revisar). As skills de história fazem a checagem à mão quando o CLI não existe.
- `uvp-narrador-cultura-pop` não é de terceiros: foi escrita para este repositório.

Rede: só `game-sfx/scripts/freesound.py` acessa a internet (freesound.org), e só quando alguém roda o script com `FREESOUND_API_KEY` definida no ambiente. Nenhuma dessas skills adiciona hooks, comandos automáticos ou mudanças em `settings.json`.
