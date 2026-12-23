# Pacote F: interface que só desenha, jogo sem internet e fim dos cartões falsos

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** abrir ou redesenhar qualquer aba nunca muda a partida; cada aba tem um só caminho de desenho; estilo, ícones e letras funcionam sem internet; nenhum cartão anuncia melhoria que não existe.

**Architecture:** a preparação do estado sai das telas e vira uma função só, `hydrateGameState()` (módulo 01), chamada ao abrir, ao carregar ou importar save e ao zerar. As telas (08, 09, 13) leem; quem escreve são os motores, em transação. Os painéis antigos que o CSS escondia saem do código. Tailwind, Lucide e fontes viram arquivos do repositório, gerados por um script versionado.

**Tech Stack:** JS puro em `public/js`, tailwindcss 3.4.17 (CLI, só na geração), lucide 0.460.0, fontes do pacote fontsource, testes em Node/VM e Chromium.

**Spec:** `/mnt/project-files/auditoria/etapa1-2-diagnostico-e-plano.md` (4.4, passos 12 a 14) e `PROGRESSO.md`.

## Global Constraints

- A IA do jogo só escreve prosa; números e estado nunca mudam pela IA.
- Ordem de carga dos módulos: 01..09, 12, 11, 13, 10.
- Função pública `UVP_*` nova sem uso quebra ORF-01; global novo precisa de prova em ENG-01 (`scripts/test-pacote-g.mjs`).
- Depois de mexer em `public/js`: `node scripts/registry-hashes.mjs`.
- Mudança de UI precisa de screenshot em `production/qa/evidence/`.
- Não editar `docs/lore/textos/` nem `docs/antigravity-status.md`.

## Review Focus

- Save antigo ou cortado (só `meta` e `crew`): todas as abas abrem, sem erro e sem escrever.
- Escolher no mapa uma ilha só revelada: o porto dela não vira "visitado".
- Abrir o jogo sem internet no celular: estilo, ícones e letras aparecem.
- Primeira cena da campanha salva antes de abrir a aba Jogar: o texto é o mesmo de quem abriu.
- Nome de classe do Tailwind montado em código (`'bg-' + cor`): tem de estar no CSS gerado.

---

### Task 1: prova de que desenhar não escreve

**Files:** Create `scripts/test-pacote-f.mjs`; Modify `scripts/lib/tx-write-guard.mjs` (a pilha não reconhece `js/NN-*.js`).

- [ ] Teste `DES-01`: com o guarda de escrita ligado, `updateHeader()`, `runAudit()` e `_uvpRenderTabById(aba)` nas 11 abas não registram escrita em: jogo novo, campanha recém-criada, depois de 6 cenas com viagem, e save cortado. Mede também dentro de transação (desenho não abre transação).
- [ ] Teste `DES-02`: todos os segmentos do Códex, do Mundo, da Mesa, das Mecânicas e da Tripulação também não escrevem.
- [ ] Rodar: falha com a lista de escritas de hoje.

### Task 2: uma só preparação do estado

**Files:** Modify `01` (`hydrateGameState`, `fillMissingState`), `02`, `03`, `06`, `09`, `10`, `11`, `12`, `08` (retira as chamadas).

**Interfaces:** Produces `hydrateGameState(): void`; `fillMissingState(target): target` (campos de `createEmptyState()` que faltam); `islandPlacesView(m)` leitura e `recordIslandArrival(m)` escrita; `getIslandLiveState(name)` leitura e `touchIslandLiveState(name)` escrita.

- [ ] `HID-01`: abrir, importar, carregar slot e zerar chamam a mesma `hydrateGameState`; chamar duas vezes não muda o estado.
- [ ] `HID-02`: save cortado abre com todos os campos de um jogo novo e as 11 abas desenham sem erro.
- [ ] `ILH-01`: ler os lugares de uma ilha revelada e não visitada não cria registro; chegar cria.
- [ ] Implementar até DES-01/02 passarem; religar o desenho em `scripts/test-pacote-d.mjs` D3-01.

### Task 3: a cena nasce pronta

**Files:** Modify `07`, `08`, `11`.

- [ ] `CEN-01`: a cena de abertura sai de `startCampaign` com tudo que a tela mostra (parágrafos, 4 opções fora de momento de arco, conhecimento do capitão); desenhar Jogar não muda `state.currentScene`.
- [ ] `composeSceneContext()` em 09 reúne os três passos e é usada por `startCampaign` e `advanceScene`.

### Task 4: um caminho de desenho por aba

**Files:** Modify `08`, `09`, `13`, `public/game.html`, testes que citam os painéis.

- [ ] `UM-01`: nenhum id escondido (`uvp-exp-*`, `uvp-lore-*`, `uvp-mundo-eras-strip`, `uvp-dossie-lore-explorer`, `uvp-time-control-mesa`) existe em `public/`; `removeLegacyDuplicateHost` some; ids repetidos na página: zero (Chromium).
- [ ] Remover os renderizadores antigos e `renderTripulacao` (V1), mantendo as funções de dados que o Códex unificado usa.

### Task 5: cartões falsos saem

**Files:** Modify `01`, `02`, `03`, `04`, `08`, `scripts/audit-inventory.mjs`.

- [ ] `CAR-01`: `PRO_PACK_50`, `APP_DB_50`, `MOBILE_PRO_100`, `ROADMAP_500_BLOCKS`, `CHRONICLE_500_BLOCKS`, `IMPROVEMENTS_50_CATALOG`, `RPG_100_CATALOG` e `PROJECTS_INTEGRATED_16` não existem; nenhuma aba mostra "50/50", "100/100", "melhorias ativas" ou "FAISS".
- [ ] `CAR-02`: o que era de verdade continua e funciona sem abrir o Banco: salvar ao sair da página, barra do polegar no celular, botão de topo, bateria de continuidade, exportar crônica.
- [ ] Funções `pro50*`, `adb50*`, `mobPro*` sem uso saem; a bateria do 03 passa a conferir comportamento.

### Task 6: jogo sem internet

**Files:** Create `scripts/build-game-assets.mjs`, `scripts/lib/tailwind.game.config.cjs`, `public/css/tailwind.css`, `public/css/fonts.css`, `public/fonts/*`, `public/vendor/lucide.min.js`; Modify `public/game.html`, `scripts/test-visual-identity.mjs`.

- [ ] `OFF-01`: `public/game.html` e `public/js` não carregam nada de fora (`https://` em `src`/`href`/`@import`).
- [ ] `OFF-02`: toda classe do Tailwind usada em `public/` tem regra no CSS gerado (o script tem `--check`).
- [ ] `OFF-03` (Chromium com a rede externa bloqueada): cor, letra e ícone aparecem.

### Task 7: registro

- [ ] ADR 0007, GDD de criação e classes, checklist manual, `UVP_V5_EXECUTION_MANIFEST.md`, hashes, screenshots, `PROGRESSO.md`, adendo da auditoria, memória.
- [ ] `npm test`, `npx tsc --noEmit`, `npx vite build`; PR.
