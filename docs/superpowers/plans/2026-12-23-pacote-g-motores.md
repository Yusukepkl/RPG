# Pacote G: verificar os motores um a um e reconstruir os que não funcionam

Execução nativa, em etapas, na branch `jhonatan/project-thread-ve0z96` (saída da main a60ede0, já com o Pacote E).

**Meta:** todo motor `UVP_*` faz o que promete e o jogo o usa. O que não funciona e é único é reconstruído com teste; o que repete um motor que funciona sai. Um teste impede que função pública sem uso volte.

**Arquitetura:** nada de motor novo em paralelo: cada recurso volta para o dono da fatia (NPC, mundo vivo, poder, oficina, procedural) e entra no jogo pela cena (07) ou pela tela da área (08). O áudio ganha um contexto único com ganhos reais, em 06, e só escuta o barramento.

**Spec:** pedido do Jhon de 2026-12-20 (memória do projeto e PR 7: "G | Verificar os 79 motores um a um e reconstruir os que não funcionam"); `docs/audio/trilha-e-efeitos-sonoros.md`, seções 3, 8, 9, 11 e 14; `docs/lore/codex/personagens/_catalogo-das-obras.md`, seções 3 e 4.

## Como foi verificado
Cada global `UVP_*` foi ligada numa campanha nova em VM; a função principal foi chamada e comparado o que devolve com o que muda no estado. Depois, cada função pública foi procurada no código do jogo. Resultado: 83 globais, 807 funções públicas, 347 sem uso no jogo, quase todas nos blocos antigos do módulo 03.

## O que não funciona hoje (reconstruir)
1. **Som:** `UVP_AUDIO` só guarda números. Mudo e Alt+M não calam a voz, a música não abaixa na fala, o único som é ruído branco num segundo `AudioContext`.
2. **Conforto de leitura:** tema, densidade, largura, fonte e mão canhota são salvos e nunca aplicados ao abrir; `[` e `]`, Alt+0 e "Ir para aba" do comando chamam funções que não existem; "Jogador Limpo" da Banco liga uma classe sem efeito; daltonismo e canhoto existem no CSS e não têm botão.
3. **Marcas do jogador:** cena favorita, favorito do Códex, marcador de ilha e etiqueta de local existem e nenhuma tela chama; ficam no navegador, misturando campanhas.
4. **Pessoas:** a relação com um conhecido nunca muda por ato do jogador; ninguém ouve boato de gente; aparição rara e relação com o bando do Chapéu de Palha têm regra e nenhum gatilho; ato escondido nunca é descoberto; não há como trocar a função de um tripulante nem ajudar um amigo civil a virar combatente.
5. **Poder, oficina e achados:** não há como treinar; os três materiais da manopla não podem ser obtidos, então a receita é impossível; achado procedural usa modelos próprios em vez do catálogo e ninguém o chama; gancho de ilha nunca nasce; previsão do tempo não considera o navegador na tela.
6. **Consequência grande:** `executeIslandDestruction` (porto fechado, refugiados, presença, mapa) não é chamada por nada: a ilha que cai no arco 5 continua inteira. `executeSecretDiscovery` também não.

## O que sai (repete motor que funciona)
`UVP_WORLD` (tensão, preço, fila causal, boato), `UVP_CREW` (afinidade, recrutamento, checklist), `UVP_LOCAL` (reputação, estado, notas, camadas), `UVP_PROG` (maturidade, progresso de arco), `UVP_GM` (relógios, relatório), `UVP_COMBAT` (terreno, mar, confronto), quase todos os ajudantes de `*_EXT`, `UVP_PERF`, `UVP_ARCH`, `renderMesaV6Panel`, `renderMundoPanel`, `sabotageFaction`. A tabela "saiu, quem faz" fica na evidência.

## Regras globais
- Escrita em transação; ação do jogador tem linha em `ACTION_RULES` e passa por `playerGate`; a IA só escreve prosa; sorteio sempre pela semente.
- Prosa sem número e sem nome de sistema; o resultado mecânico vai para `mechNotes`.
- O áudio nunca escreve em `state`. Preferência de tela e de som fica no aparelho; marca do jogador fica na campanha.
- Hashes de `updates/registry.json` depois de mexer em `public/js`.

## Interfaces
- 03: `UVP_STORE.applyPrefs()` aplica tudo que foi salvo; `UVP_A11Y.setColorblind(on)`; `UVP_MOBILE.setHandedness(lado)`.
- 03: `state.playerMarks = { scenes: [], codex: [], islands: {}, places: {} }`; `UVP_JOGAR.toggleSceneMark(id)`, `UVP_CODEX.toggleFavorite(nome)`, `UVP_ATLAS.setMarker(code, simbolo|null)`, `UVP_LOCAL.setPlaceTag(code, lugar, etiqueta|null)`.
- 06: `UVP_AUDIO` com `presetFor({weather, atSea, islandType, minute}) → id` (pura), `mixFor(estado) → { master, voice, ambient, effects }` (pura), `unlock()`, `getContext()`, `voiceDestination()`, `setDucking(on)`, `toggleMute()`, `setEnabled(on)`, `setMasterVolume(pct)`, `setBusVolume(bus, 0..1)`, `syncFromWorld()`, `playEffect(id)`.
- 11: `UVP_NPC_ENGINE.applyDeedToRelation(id, ato)`, `rumorFrom(npcId)`, `rareEventHere()`, `actOnRare(escolha)`, `strawHatHere()`, `actWithStrawHat(escolha)`, `mentorCandidateHere()`, `mentorCivil(id)`; `UVP_CRAFT_ENGINE.materialHere()`; `UVP_POWER_ENGINE.trainable()`.
- 07: ações de cena `train_power`, `collect_material`, `scout_place`, `rare_meet`, `straw_hat`, `mentor_civil`.

## Foco de revisão
1. Save antigo sem `playerMarks` e com marcas velhas no navegador abre sem erro.
2. Navegador sem `AudioContext` ou com o som bloqueado: nada quebra e a voz do sistema continua.
3. Jogador no mar: nenhuma ação de ilha aparece.
4. Aparição rara com a figura morta ou já no bando não acontece.
5. Ilha destruída com o capitão nela ou com viagem marcada para ela: ele não fica preso.

## Etapas (teste primeiro, em `scripts/test-pacote-g.mjs`, `G_ONLY=ID`)
### 1. Faxina e conforto de leitura (02, 03, 08, 10) (feita)
- UI-01 `tab:switch` e Alt+0 trocam a aba de verdade, inclusive `poderes`; UI-02 preferências salvas voltam ao abrir; UI-03 `[` e `]` mudam a fonte real; UI-04 "Jogador Limpo" usa o mesmo modo da aba Jogar; UI-05 daltonismo, canhoto e econômico têm botão e persistem.
- CLEAN-01 as funções da tabela saíram e as usadas ficaram.
### 2. Marcas do jogador (01, 03, 08, 09) (feita)
- MARK-01 a 04 cada marca liga, desliga e viaja no save; MARK-05 campanha nova começa sem marcas; MARK-06 marcar não vaza ilha escondida.
### 3. Som de verdade (02, 03, 06, 08, 10) (feita)
- SND-01 clima, mar e hora → preset; SND-02 mudo zera todos os barramentos, voz junto; SND-03 ducking de -6 dB no ambiente e volta depois da fala; SND-04 um contexto só; SND-05 som ligado por padrão e escolha lembrada; SND-06 sem `AudioContext` nada quebra; SND-07 evento do mundo troca o ambiente e o estado não muda.
### 4. Pessoas (02, 07, 08, 11) (feita)
- NPC-01 favor e luta mudam a relação; NPC-02 quem recebe favor conta de alguém da região; NPC-03 aparição rara: no máximo uma por arco, na região certa, dura até três cenas; NPC-04 bando do Chapéu de Palha: ajudar aproxima, entregar ao Governo faz inimigo, aliado recebe convite; NPC-05 amigo civil vira combatente depois de treinar; NPC-06 ato escondido pode ser descoberto; NPC-07 trocar função na tela da Tripulação.
### 5. Poder, oficina, achados e ilha que cai (02, 07, 08, 11, 12) (feita)
- PWR-01 treinar pela cena dá domínio e gasta horas; CRF-01 cada material só na sua ilha, e a receita fecha; PROC-01 achado sai do catálogo e vai para o baú; PROC-02 explorar gera gancho; WTH-01 a tela mostra os dias que o navegador enxerga; SEC-01 pista entra na corrente de causas; ISL-01 a ilha que cai no arco 5 fica destruída depois da fuga.
### 6. Prova por motor e fechamento (feita)
- ENG-xx uma prova por global; ORF-01 nenhuma função pública sem uso fora da lista de consulta, com motivo.
- ADR 0006, evidência com capturas, adendo da auditoria, `npm test`, `tsc`, `vite build`, `PROGRESSO.md`, memória e PR.
