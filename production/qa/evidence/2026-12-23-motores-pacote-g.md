# Evidência: motores verificados e ligados ao jogo (Pacote G)

- **Data:** 2026-12-23
- **Branch:** jhonatan/project-thread-ve0z96
- **Resultado:** 14 telas abertas em computador e em celular, zero erro de página. Suítes no fim deste arquivo.

## Telas

Cada arquivo tem a versão de celular com o final `-celular.png`.

| Arquivo | O que mostra |
| --- | --- |
| `2026-12-23-g-corsario-convite-na-cena.png` | O convite do Governo aparece como escolha da cena, junto das outras. |
| `2026-12-23-g-corsario-pacto-no-mundo.png` | Pacto aceito: o capitão ocupa o assento vago e os cartazes ficam suspensos. |
| `2026-12-23-g-quem-afeta-quem.png` | A regra do combate em 15 linhas, com o que corta cada poder. |
| `2026-12-23-g-chapeu-de-palha.png` | Relação com o bando do Chapéu de Palha. |
| `2026-12-23-g-palavra-dada.png` | Promessa feita a um amigo, com prazo. |
| `2026-12-23-g-historias-do-lugar.png` | Gancho da ilha achado ao explorar. |
| `2026-12-23-g-funcao-no-bando.png` | Troca de função de um tripulante. |
| `2026-12-23-g-mercado-negro.png` | Balcão clandestino com peças do catálogo. |
| `2026-12-23-g-previsao-do-tempo.png` | Dias de previsão que o navegador enxerga. |
| `2026-12-23-g-marcas-no-mapa.png` | Marcador do jogador em ilha revelada. |
| `2026-12-23-g-favoritos.png` | Fichas favoritas do Códex. |
| `2026-12-23-g-conforto-e-som.png` | Tema, fonte, daltonismo, mão canhota e volumes que funcionam. |
| `2026-12-23-g-campanhas-salvas.png` | Três campanhas salvas com dia, cena e tamanho. |

No container o CDN do Tailwind e do Lucide é bloqueado: o CSS foi gerado com a configuração do `game.html`,
e os títulos aparecem na fonte reserva.

## O que saiu e quem faz agora

Etapas 1 a 3, 363 funções e constantes públicas:

| Global | Itens | Quem faz agora |
| --- | --- | --- |
| `UVP` | 10 | `UVP_UTIL`, `UVP_WORLD_SIM` (data), `UVP_SAVE_KEYS` |
| `UVP_EXT` | 12 | motores donos de cada fatia; paginação e bloqueio nas telas de 08 |
| `UVP_SEC` | 11 | `UVP_UTIL.escHtml`, `UVP_SEC.sanitizeImportJson` |
| `UVP_DIAG` | 17 | auditorias que a Banco já roda |
| `UVP_PERF` | 13 | nada precisava deles; modo econômico está em `UVP_MOBILE` e no conforto |
| `UVP_STORE` | 10 | `UVP_PERSISTENCE` (3 slots) e `UVP_STORE.applyPrefs` |
| `UVP_A11Y` | 3 | painel "Conforto e sistema" |
| `UVP_DESIGN` | 4 | painel "Conforto e sistema" e tokens do CSS |
| `UVP_MOBILE` | 5 | barra do celular e `setHandedness` |
| `UVP_JOGAR` | 12 | `toggleSceneMark`, `searchSceneArchive` |
| `UVP_TTS` | 6 | `cleanForSpeech` e as vozes do 06 |
| `UVP_AUDIO` | 12 | reconstruído no 06 |
| `UVP_ATLAS` | 8 | `setMarker` no save e viagem do `UVP_VOYAGE_ENGINE` |
| `UVP_LOCAL` | 12 | `setPlaceTag` no save; reputação em `UVP_SOCIAL_MEMORY` |
| `UVP_WORLD` | 8 | `UVP_LIVING_WORLD`, `UVP_ECON_ENGINE`, `UVP_CAUSALITY_ENGINE` |
| `UVP_CREW` | 8 | `UVP_NPC_ENGINE` (relação, recrutar, função) |
| `UVP_COMBAT` | 7 | `UVP_COMBAT_RESOLVER` |
| `UVP_CODEX` | 7 | `UVP_WORLD_CODEX` e `toggleFavorite` no save |
| `UVP_PROG` | 4 | `UVP_ARCS` (progresso de arco) |
| `UVP_GM` | 7 | `UVP_ARCS`, `UVP_WORLD_SIM` |
| `UVP_HUB` | 1 | `UVP_HUB.renderUvpHub` |
| `UVP_ARCH` | 14 | telas e motores donos |
| `UVP_SEC_EXT` | 24 | `UVP_UTIL.escHtml`, `UVP_SEC.sanitizeImportJson` |
| `UVP_DIAG_EXT` | 35 | auditorias que a Banco já roda |
| `UVP_PERF_EXT` | 27 | nada precisava deles; modo econômico está em `UVP_MOBILE` e no conforto |
| `UVP_STORE_EXT` | 29 | `UVP_PERSISTENCE` (3 slots) e `UVP_STORE.applyPrefs` |
| `UVP_A11Y_EXT` | 26 | painel "Conforto e sistema" |
| `UVP_DESIGN_EXT` | 6 | painel "Conforto e sistema" e tokens do CSS |
| `UVP_MOBILE_EXT` | 21 | barra do celular e `setHandedness` |
| `UVP_TTS_EXT` | 4 | `cleanForSpeech` e as vozes do 06 |

Etapa 6:

| Saiu | Quem faz agora |
| --- | --- |
| `POWER_INTERACTION_MATRIX`, `nullificationMatrix`, `getInterference`, `getRelationshipMatrix` | `UVP_POWER_ENGINE.describeInteractionRules()` e a regra do combate |
| `challengeTitleSeat` | vencer o Imperador na mesma ilha, ou o convite do Governo (`answerWarlord`) |
| `addNarrativePromise`, `addMoralDebt` | `UVP_NPC_ENGINE.giveWord` |
| `triggerCrewClash` | briga semanal de bandos do `UVP_LIVING_WORLD` |
| `createSnapshot`, `restoreSnapshot`, `loadFromCampaignSlot` | `UVP_TRANSACTION_ENGINE` e `UVP_PERSISTENCE` |
| `addItemUnified`, `consumeItemUnified` | `acquireItem` e o baú |
| `renderMesaV6Panel`, `renderMecanicasV6Panel`, `renderMesaCausalPanel`, `renderDashboardPanel` | telas atuais das mesmas abas |
| `POWER_ENGINE_50` | nada: eram 50 fórmulas que nenhuma ação chamava; a lista está no histórico do git, como ideia para o pacote de poderes |
| `UVP_CAUSAL_BUS`, `UVP_NOMENCLATURE`, `UVP_PROG` | `UVP_EVENT_BUS`, `UVP_ALIASES`, `UVP_ARCS` |

Outras funções sem nenhum chamador também saíram, e cerca de 50 de uso interno deixaram de ser públicas.

## Suítes

- 12 de 12 suítes de navegador e 22 de 22 suítes de regras, mais `test-update-system` e
  `test-baseline-characterization verify`: 36 de 36.
- `scripts/test-pacote-g.mjs`: 49 de 49, com uma prova por global (ENG-01) e a busca de função sem uso (ORF-01).
- `npx tsc --noEmit` e `npx vite build` sem erro.
