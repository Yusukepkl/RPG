# Manifesto do jogo: Uma Vida de Pirata

- **Atualizado em:** 2026-12-23, ao fim do Pacote F (o último da auditoria técnica).
- **Versão do registro:** `5.0.0` (`updates/registry.json`, com o SHA-256 de cada módulo).
- **O que é:** `public/game.html`, 13 módulos em `public/js/` e um servidor Express (`server.ts`) para a voz e
  a prosa da IA. Sem a chave da IA, a história segue com o narrador do próprio jogo.

O histórico da versão 5 e dos nove blocos de 2026-12-19 está no git deste arquivo.

## Módulos (ordem de carga)

| Módulo | Papel |
| --- | --- |
| `01` | Estado, relógio, fatias com dono, save único, mapa, `hydrateGameState()` |
| `02` | Dados e regras: classes, itens, frutas, ranks, NPCs, arcos, criação |
| `03` | Porteiro das ações do jogador e bateria de continuidade |
| `04`, `05` | Motores do mundo, atualização, sistemas de poder na tela |
| `06` | Voz e som |
| `07` | Cena, escolhas e escrita da prosa da IA |
| `08` | Telas |
| `09` | Lore, narrador, direção visual e painéis do mundo |
| `12` | Transações, barramento de eventos, causalidade, presença e geração de pessoas |
| `11` | Combate, economia, viagem, mistérios, arcos e mundo vivo |
| `13` | Painéis unificados e apelidos de rotas |
| `10` | Abertura da página |

## Regras que valem para todo o código

| Regra | Decisão | Prova |
| --- | --- | --- |
| Um relógio e um barramento | ADR-0001 | `test-clock-and-bus` |
| Cada dado tem um dono e o save é um só | ADR-0002 | `test-pacote-d` |
| O mundo anda sozinho | ADR-0003 | `test-pacote-v` |
| Os arcos são dirigidos sem repetir forma | ADR-0004 | `test-arcs-2-5` |
| Toda ação passa pelo porteiro, e a IA só escreve prosa | ADR-0005 | `test-pacote-e` |
| Todo motor tem uso e prova | ADR-0006 | `test-pacote-g` |
| Tela só desenha, e o jogo abre sem internet | ADR-0007 | `test-pacote-f`, `test-visual-identity` |

Era Única sem datas, idades travadas e verdade do autor escondida continuam valendo (`test-cp6-full-suite`).

## Como conferir

- `npm test`: 38 suítes (37 em `scripts/` e a do servidor). Sobe o servidor e o Chromium sozinho.
- `npx tsc --noEmit` e `npx vite build`.
- `node scripts/build-game-assets.mjs --check`: estilo, letras e ícones em dia.
- `node scripts/update-engine.mjs health --deep`: registro, hashes e abertura.
- `production/qa/checklist-manual.md`: o que só uma pessoa julga.

## O que ainda falta

- Faixas de música: o som ambiente e os efeitos são sintetizados.
- Arcos sem trilho, as 12 culturas na história e o sistema de poder completo por cultura (fila no `PROGRESSO.md`).
