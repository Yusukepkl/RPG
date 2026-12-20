# Pacote "Indie Game Dev" (Agentic Awesome Skills)

Origem: plugin `agentic-bundle-indie-game-dev` v22.8.0 de https://github.com/sickn33/agentic-awesome-skills
(commit `8d8669e867541f05c3f4de63ccd7d3a15f497452`, 2026-12-19). O `/plugin install` não roda neste ambiente,
então as 7 skills do pacote foram copiadas para `.claude/skills/` e versionadas aqui. O pacote só tem skills:
nenhum agente, comando, hook, servidor MCP ou mudança em `settings.json`.

| Skill em `.claude/skills/` | Nome original | Mudança local |
|---|---|---|
| 2d-games | 2d-games | nenhuma |
| 3d-games | 3d-games | nenhuma |
| game-design | game-design | nenhuma |
| game-audio-principles | game-audio | renomeada: `/game-audio` já é um comando em `.claude/commands/game-audio.md` |
| godot-gdscript-patterns | godot-gdscript-patterns | nenhuma |
| unity-developer | unity-developer | nenhuma |
| algorithmic-art | algorithmic-art | nenhuma |

Licenças:
- Código: MIT (`LICENSE`). Texto/documentação: CC BY 4.0 (`LICENSE-CONTENT`), crédito a "sickn33 and contributors".
- `algorithmic-art` é derivada da skill da Anthropic e mantém a própria Apache-2.0 em `algorithmic-art/LICENSE.txt`.

Revisão de segurança (2026-12-20): sem scripts executáveis, sem chaves, sem comandos perigosos, sem
caracteres invisíveis nem instruções escondidas. Rede: só o modelo `algorithmic-art/templates/viewer.html`
carrega p5.js do cdnjs (com SRI) e fontes do Google Fonts quando alguém abre o HTML gerado no navegador.
O exemplo de save do `godot-gdscript-patterns` usa uma chave de criptografia fixa de exemplo
(`your_secret_key_here`); a própria skill avisa que isso não protege nada num jogo distribuído.
