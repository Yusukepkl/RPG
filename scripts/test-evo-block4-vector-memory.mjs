#!/usr/bin/env node
/**
 * EVOLUÇÃO — BLOCO 4: Memória Vetorial Unificada (UVP_VECTOR_MEMORY)
 *
 * Valida em VM Node e em Chromium real (http://localhost:3000):
 *  1. Busca híbrida real (TF-IDF + char 3-grams + BM25 + RRF), recall morfológico
 *     ("manoplas arcanas" -> ITEM-001), decaimento temporal (Dia 29 > Dia 2)
 *     e filtro de testemunha (diário privado).
 *  2. Separação estrita anti-spoiler (visibility: 'public' | 'gm_only') em
 *     UVP_VECTOR_MEMORY.search, vectorSearch (contrato CP6-UNIT-05), hybridMemorySearch,
 *     retrieveContextForScene e auditIntegrity().ok === true.
 *  3. Sincronização incremental viva via UVP_EVENT_BUS (NPC procedural e morte causal
 *     aparecem imediatamente nas consultas), consumo em UVP_NARRATIVE_ENGINE e
 *     UVP_PROCEDURAL_ENGINE, e relatório de saúde (13 core + 4 extendedEngines).
 *  4. [Chromium Real] Busca vetorial no Códex (#hub-global-q), Dossiê (#dossie-vec-q),
 *     strip de memórias na aba Local (#loc-vector-memories) e console completo na
 *     Mesa Mestre (#uni-mesa-vector-panel, público vs GM, reindexação manual),
 *     com 0 vazamentos, 0 erros JS e 0 overflow em Desktop 1440x900 e Mobile 390x844.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { findChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const CHROME_BIN = findChrome() || '';
const MODULES = [
  'public/js/00-codex-dados.js',
  'public/js/codex/mundo.js',
  'public/js/codex/jutsus.js',
  'public/js/codex/lore.js',
  'public/js/01-state-and-world-catalogs.js',
  'public/js/02-rules-and-power-catalogs.js',
  'public/js/03-rules-authority.js',
  'public/js/04-core-engines.js',
  'public/js/05-systemic-engines-v5.js',
  'public/js/06-voice-audio-engine.js',
  'public/js/07-narrative-engine.js',
  'public/js/08-ui-renderers.js',
  'public/js/09-hubs-and-architecture.js',
  'public/js/10-app-bootstrap.js',
  'public/js/11-expansion-engines-v6.js',
  'public/js/12-core-infra-v5.js',
  'public/js/13-unified-ui-and-aliases.js'
];

function createBootedVm() {
  const storage = new Map();
  const makeEl = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    style: {},
    dataset: {},
    className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild() {},
    prepend() {},
    insertBefore() {},
    firstChild: null,
    remove() {},
    setAttribute() {},
    getAttribute() { return ''; },
    getContext() { return null; }
  });
  const doc = {
    body: makeEl('body'),
    documentElement: makeEl('html'),
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag),
    addEventListener() {}
  };
  const ctx = {
    console,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    TypeError,
    Map,
    Set,
    WeakMap,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    Intl,
    performance: { now: () => Date.now() },
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); },
      clear: () => { storage.clear(); }
    },
    navigator: { userAgent: 'node-vm-test', language: 'pt-BR' },
    location: { href: 'http://localhost:3000/game.html', origin: 'http://localhost:3000', pathname: '/game.html', search: '', hash: '' },
    document: doc,
    HTMLElement: function HTMLElement() {},
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    speechSynthesis: { getVoices: () => [], cancel() {}, speak() {} }
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of MODULES) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  ctx.getState = () => vm.runInContext('state', ctx);
  return ctx;
}

async function httpJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
    this.errors = [];
  }
  async connect() {
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.text || 'Runtime.exceptionThrown');
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || JSON.stringify(r.exceptionDetails));
    return r.result ? r.result.value : undefined;
  }
  close() {
    try { this.ws.close(); } catch (e) { this.closed = true; }
  }
}

async function runTests() {
  const results = [];
  const runCase = async (id, label, fn) => {
    try {
      const detail = await fn();
      results.push({ id, label, ok: true, detail });
      console.log(`✅ [${id}] ${label}${detail ? ' — ' + detail : ''}`);
    } catch (err) {
      results.push({ id, label, ok: false, error: err && err.message ? err.message : String(err) });
      console.error(`❌ [${id}] ${label} — ${err && err.stack ? err.stack : err}`);
    }
  };

  // TEST 1: TF-IDF + char 3-grams + BM25 + RRF + decaimento temporal + testemunha
  await runCase('EVO-B4-01', 'Busca semântica híbrida, recall morfológico, decaimento temporal e filtro de testemunha', async () => {
    const ctx = createBootedVm();
    const st = ctx.getState();
    const vmEng = ctx.UVP_VECTOR_MEMORY;
    assert.ok(vmEng && vmEng.version === '7.0.0', 'UVP_VECTOR_MEMORY v7.0.0 deve existir');

    const total = vmEng.rebuildIndex('test-b4-01');
    const stats = vmEng.getStats();
    assert.ok(total >= 120, `Corpus esperado >= 120 docs, obtido ${total}`);
    assert.ok(stats.publicCount >= 100 && stats.gmOnlyCount >= 1, `Separação public/gm esperada, obtido ${JSON.stringify(stats)}`);
    assert.ok(stats.vocabSize >= 300, `Vocabulário esperado >= 300 termos, obtido ${stats.vocabSize}`);

    // Recall morfológico (plural/flexão via char 3-grams): "manoplas arcanas" -> ITEM-001
    const hitItem = vmEng.search('manoplas arcanas', { forGm: false, topK: 8 });
    assert.ok(hitItem.length > 0, 'Busca por "manoplas arcanas" deve retornar hits');
    assert.ok(hitItem.some(h => /ITEM-001|Manopla/i.test(h.title + ' ' + h.text)), 'Deve encontrar ITEM-001 / Manopla Arcana por aproximação morfológica');

    // Decaimento temporal: memórias equivalentes em Dia 2 vs Dia 29 (com worldDay = 30)
    st.worldDay = 30;
    vmEng.upsertDocument({
      id: 'test:old-signal',
      domain: 'scenes',
      kind: 'Cena Arquivada',
      visibility: 'public',
      worldDay: 2,
      importance: 3,
      title: 'Farol Rubro da Enseada',
      text: 'Sinalizacao antiga do farol rubro observada na enseada costeira'
    });
    vmEng.upsertDocument({
      id: 'test:new-signal',
      domain: 'scenes',
      kind: 'Cena Arquivada',
      visibility: 'public',
      worldDay: 29,
      importance: 3,
      title: 'Farol Rubro da Enseada',
      text: 'Sinalizacao recente do farol rubro observada na enseada costeira'
    });
    const timeHits = vmEng.search('farol rubro enseada', { forGm: false, topK: 5 });
    const idxNew = timeHits.findIndex(h => h.id === 'test:new-signal');
    const idxOld = timeHits.findIndex(h => h.id === 'test:old-signal');
    assert.ok(idxNew >= 0 && idxOld >= 0 && idxNew < idxOld, `Memória recente (Dia 29, pos ${idxNew}) deve superar antiga (Dia 2, pos ${idxOld})`);

    // Filtro de testemunha em diário privado da tripulação
    vmEng.upsertDocument({
      id: 'diary:kaelen:secret-blade',
      domain: 'crew',
      kind: 'Diário de Tripulante',
      visibility: 'public',
      owner: 'Kaelen Vento-Cortado',
      witnesses: ['Kaelen Vento-Cortado'],
      importance: 4,
      title: 'Anotação particular de lâmina',
      text: 'Kaelen guardou a chave de bronze prismatica da forja secreta'
    });
    const asKaelen = ctx.hybridMemorySearch('chave bronze prismatica', 'Kaelen Vento-Cortado');
    const asTavio = ctx.hybridMemorySearch('chave bronze prismatica', 'Tavio Mira-Certa');
    assert.ok(asKaelen.some(h => h.id === 'diary:kaelen:secret-blade'), 'Kaelen deve ver sua própria memória privada');
    assert.ok(!asTavio.some(h => h.id === 'diary:kaelen:secret-blade'), 'Tavio NÃO pode ver diário privado de Kaelen');

    return `${total} docs (${stats.publicCount} pub / ${stats.gmOnlyCount} GM), vocab=${stats.vocabSize}, decay OK, witness OK`;
  });

  // TEST 2: Separação anti-spoiler estrita + contrato CP6-UNIT-05
  await runCase('EVO-B4-02', 'Separação estrita anti-spoiler (public vs gm_only) e contrato CP6-UNIT-05', async () => {
    const ctx = createBootedVm();
    const st = ctx.getState();
    const vmEng = ctx.UVP_VECTOR_MEMORY;

    st.rumors.unshift({
      id: 'rum-b4-probe',
      source: 'Estalagem do Cais',
      spreadVersion: 'boato_beta_publico sobre navio fantasma no cais',
      trueVersion: 'segredo_alfa_oculto da conspiracao do almirantado'
    });

    const pubVec = ctx.vectorSearch('segredo_alfa_oculto');
    assert.equal(pubVec.some(x => x.kind === 'Rumor'), false, 'vectorSearch público NÃO pode expor trueVersion');

    const pubSpread = ctx.vectorSearch('boato_beta_publico');
    assert.equal(pubSpread.some(x => x.kind === 'Rumor'), true, 'vectorSearch público DEVE encontrar spreadVersion');

    const gmVec = ctx.vectorSearch('segredo_alfa_oculto', { includeHiddenTruth: true });
    assert.equal(gmVec.some(x => x.kind === 'Rumor'), true, 'vectorSearch GM DEVE encontrar trueVersion');

    const hybPub = ctx.hybridMemorySearch('segredo_alfa_oculto');
    assert.equal(hybPub.some(x => x.visibility === 'gm_only' || /segredo_alfa_oculto/i.test(x.text)), false, 'hybridMemorySearch público não pode vazar trueVersion');

    // Testa Verdade do Autor da Expansão Colossal (MYS-001)
    const expM1 = ctx.UVP_EXPANSAO_COLOSSAL.db.mysteries[0];
    assert.ok(expM1 && expM1.authorTruth, 'MYS-001 deve ter authorTruth na base');
    const uniqueToken = String(expM1.authorTruth).split(/\s+/).filter(w => w.length > 7)[0];
    const pubExpHits = vmEng.search(uniqueToken, { forGm: false, topK: 15 });
    assert.equal(pubExpHits.some(h => h.visibility === 'gm_only'), false, 'Busca pública jamais retorna doc gm_only');

    const gmExpHits = vmEng.search(expM1.id + ' ' + uniqueToken, { forGm: true, topK: 15 });
    assert.equal(gmExpHits.some(h => h.visibility === 'gm_only'), true, 'Busca GM encontra docs gm_only da Expansão');

    const sceneHits = vmEng.retrieveContextForScene({ state: st, topK: 8 });
    assert.ok(sceneHits.every(h => h.visibility !== 'gm_only'), 'retrieveContextForScene nunca inclui gm_only');

    const audit = vmEng.auditIntegrity();
    assert.equal(audit.ok, true, `auditIntegrity deve ser ok=true, issues=${JSON.stringify(audit.issues)}`);

    return `CP6-UNIT-05 OK · 0 vazamentos · audit ok (${audit.publicCount} pub / ${audit.gmOnlyCount} GM)`;
  });

  // TEST 3: Sync incremental via Event Bus + integração Narradora/Procedural/Saúde
  await runCase('EVO-B4-03', 'Sync incremental via UVP_EVENT_BUS + consumo Narradora/Procedural/Saúde', async () => {
    const ctx = createBootedVm();
    const st = ctx.getState();
    const vmEng = ctx.UVP_VECTOR_MEMORY;
    vmEng.rebuildIndex('init-b4-03');
    const up0 = vmEng.getStats().incrementalUpserts;

    // Gera NPC procedural local -> deve emitir PROCEDURAL_ENTITY_CREATED e indexar automaticamente
    const npcRes = ctx.UVP_PROCEDURAL_ENGINE.generateLocalNpc({ salt: 'vec-sync-npc' });
    assert.equal(npcRes.ok, true, 'generateLocalNpc deve funcionar');
    const npcName = npcRes.npc.name;
    const up1 = vmEng.getStats().incrementalUpserts;
    assert.ok(up1 > up0, `incrementalUpserts deve subir após NPC procedural (${up0} -> ${up1})`);
    const findNpc = vmEng.search(npcName, { forGm: false, topK: 8 });
    assert.ok(findNpc.some(h => h.title.includes(npcName) || h.text.includes(npcName)), `Busca vetorial deve encontrar imediatamente NPC procedural "${npcName}"`);

    // Morte causal -> deve emitir NPC_DIED e indexar óbito causal
    const deathRes = ctx.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-004', locId: 'LOC-002', causeText: 'Duelo no cais' });
    assert.equal(deathRes.ok, true, 'executeNpcDeath deve confirmar transação');
    const findDeath = vmEng.search('NPC-004 morto obito irreversivel', { forGm: false, topK: 8 });
    assert.ok(findDeath.some(h => /NPC-004/i.test(h.title + ' ' + h.text) && /morte|óbito|morto/i.test(h.title + ' ' + h.text)), 'Óbito causal deve ser indexado imediatamente');

    // Narradora & Procedural consomem UVP_VECTOR_MEMORY
    const liveCtx = ctx.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(st);
    assert.ok(Array.isArray(liveCtx.semanticMemory) && liveCtx.semanticMemory.length >= 1, 'buildLiveNarrativeContext().semanticMemory deve retornar memórias relevantes');
    assert.ok(liveCtx.semanticMemory.every(m => !/authorTruth|trueVersion|segredo_alfa/i.test(m.title)), 'semanticMemory deve ser anti-spoiler');

    const procCtx = ctx.UVP_PROCEDURAL_ENGINE.getContextSnapshot({ state: st });
    assert.ok(typeof procCtx.vectorHint === 'string' && procCtx.vectorHint.length > 0, 'UVP_PROCEDURAL_ENGINE.getContextSnapshot().vectorHint deve vir preenchido da memória vetorial');

    // syncVectorMemory() delega para UVP_VECTOR_MEMORY
    const syncedCount = ctx.syncVectorMemory();
    assert.ok(syncedCount >= 120, `syncVectorMemory deve retornar contagem real >= 120 (obtido ${syncedCount})`);

    // Relatório de saúde: 13 core preservados + 4 extendedEngines
    const health = ctx.UVP_WORLD_CODEX.getSystemHealthReport();
    assert.equal(health.engines.length, 13, 'Core engines deve continuar exatamente 13');
    assert.equal(health.extendedEngines.length, 4, 'extendedEngines deve listar os 4 motores v7');
    assert.ok(health.extendedEngines.some(e => e.name === 'UVP_VECTOR_MEMORY' && e.integrated), 'UVP_VECTOR_MEMORY deve constar como INTEGRADO');
    assert.equal(ctx.UVP_ALIASES.resolveEngine('memoriaVetorial'), vmEng, 'Alias memoriaVetorial deve resolver para UVP_VECTOR_MEMORY');

    return `upserts=${up0}->${vmEng.getStats().incrementalUpserts}, semanticMemory=${liveCtx.semanticMemory.length}, extendedEngines=4/4`;
  });

  // TEST 4: Verificação em Chromium Real via CDP (Desktop 1440x900 e Mobile 390x844)
  await runCase('EVO-B4-04', '[Chromium Real] Códex, Dossiê, Local e Mesa Mestre integrados com UVP_VECTOR_MEMORY (Desktop & Mobile)', async () => {
    assert.ok(fs.existsSync(CHROME_BIN), `Chromium não encontrado em ${CHROME_BIN}`);
    const port = 9485 + Math.floor(Math.random() * 80);
    const proc = spawn(CHROME_BIN, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      `--remote-debugging-port=${port}`, 'about:blank'
    ], { stdio: 'ignore' });

    let cdp = null;
    try {
      let target = null;
      for (let i = 0; i < 40; i++) {
        try {
          const list = await httpJson(`http://127.0.0.1:${port}/json`);
          target = list.find(t => t.type === 'page');
          if (target) break;
        } catch (e) { /* retry */ }
        await new Promise(r => setTimeout(r, 150));
      }
      assert.ok(target, 'Página Chromium pronta');
      cdp = new CdpClient(target.webSocketDebuggerUrl);
      await cdp.connect();
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await cdp.send('Page.navigate', { url: 'http://localhost:3000/game.html' });
      await new Promise(r => setTimeout(r, 1400));
      // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
      await cdp.eval("UVP_PACOTES.pedir('jutsus', 'lore')");

      const resDesktop = await cdp.eval(`(() => {
        localStorage.clear();
        state.rumors.unshift({
          id: 'rum-ui-b4',
          source: 'Docas do Norte',
          spreadVersion: 'boato_ui_publico sobre carga perdida',
          trueVersion: 'segredo_ui_gm_restrito_42'
        });
        window.UVP_VECTOR_MEMORY.rebuildIndex('chromium-b4-probe');

        // 1. Códex: busca global retorna grupo Memória Vetorial Semântica sem vazar GM
        jumpToTab('codex');
        const cq = document.getElementById('hub-global-q');
        if (cq) {
          cq.value = 'manoplas';
          cq.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const codexTxt = document.getElementById('tab-codex')?.innerText || '';
        const codexHasVec = codexTxt.includes('O que o bando viveu');
        const codexLeak = codexTxt.includes('segredo_ui_gm_restrito_42');

        // 2. Dossiê: busca vetorial pública funciona e não vaza segredo GM
        jumpToTab('dossie');
        document.querySelectorAll('#tab-dossie details').forEach(d => { d.open = true; });
        const dq = document.getElementById('dossie-vec-q');
        const dgo = document.getElementById('dossie-vec-go');
        let dosLeak = false, dosFoundManopla = false;
        if (dq && dgo) {
          dq.value = 'segredo_ui_gm_restrito_42';
          dgo.click();
          dosLeak = (document.getElementById('dossie-vec-results')?.innerText || '').includes('segredo_ui_gm_restrito_42');
          dq.value = 'manopla arcana';
          dgo.click();
          dosFoundManopla = /Manopla|ITEM-001/i.test(document.getElementById('dossie-vec-results')?.innerText || '');
        }

        // 3. Local: strip de memórias relevantes renderizado
        jumpToTab('local');
        const locVecTxt = document.getElementById('loc-vector-memories')?.textContent || '';
        const locVecOk = /Memórias relevantes deste local/i.test(locVecTxt) && !locVecTxt.includes('0 registro(s)');

        // 4. Mesa Mestre -> Saúde & Códex: painel UVP_VECTOR_MEMORY (Público vs GM + Reindexar Agora)
        UVP_A11Y.setMasterMode(true); jumpToTab('mesa');
        const btnSaude = document.querySelector('[data-uni-mesa="saude"]');
        if (btnSaude) btnSaude.click();
        const mq = document.getElementById('uni-vec-q');
        const mgm = document.getElementById('uni-vec-gm');
        const mgo = document.getElementById('uni-vec-go');
        const mrb = document.getElementById('uni-vec-rebuild');
        let mesaPubLeak = true, mesaGmFound = false, rbBefore = 0, rbAfter = 0;
        if (mq && mgm && mgo && mrb) {
          mgm.checked = false;
          mq.value = 'segredo_ui_gm_restrito_42';
          mgo.click();
          mesaPubLeak = (document.getElementById('uni-vec-results')?.innerText || '').includes('segredo_ui_gm_restrito_42');
          mgm.checked = true;
          mgo.click();
          mesaGmFound = (document.getElementById('uni-vec-results')?.innerText || '').includes('segredo_ui_gm_restrito_42');
          rbBefore = window.UVP_VECTOR_MEMORY.getStats().rebuildCount;
          mrb.click();
          rbAfter = window.UVP_VECTOR_MEMORY.getStats().rebuildCount;
        }

        const overflowDesktop = document.documentElement.scrollWidth - window.innerWidth;
        return {
          codexHasVec,
          codexLeak,
          dosLeak,
          dosFoundManopla,
          locVecOk,
          mesaPanelExists: Boolean(document.getElementById('uni-mesa-vector-panel')),
          mesaPubLeak,
          mesaGmFound,
          rbBefore,
          rbAfter,
          overflowDesktop
        };
      })()`);

      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await new Promise(r => setTimeout(r, 250));
      const overflowMobile = await cdp.eval('document.documentElement.scrollWidth - window.innerWidth');

      assert.equal(resDesktop.codexHasVec, true, 'A busca da enciclopédia deve trazer o grupo O que o bando viveu');
      assert.equal(resDesktop.codexLeak, false, 'Códex não pode vazar segredo GM');
      assert.equal(resDesktop.dosLeak, false, 'Dossiê não pode vazar segredo GM');
      assert.equal(resDesktop.dosFoundManopla, true, 'Dossiê deve encontrar Manopla Arcana');
      assert.equal(resDesktop.locVecOk, true, 'Aba Local deve exibir memórias relevantes recuperadas');
      assert.equal(resDesktop.mesaPanelExists, true, 'Mesa Mestre deve renderizar #uni-mesa-vector-panel');
      assert.equal(resDesktop.mesaPubLeak, false, 'Mesa Mestre em modo público não pode expor segredo GM');
      assert.equal(resDesktop.mesaGmFound, true, 'Mesa Mestre com GM marcado DEVE expor segredo GM');
      assert.ok(resDesktop.rbAfter > resDesktop.rbBefore, `Reindexar Agora deve incrementar rebuildCount (${resDesktop.rbBefore} -> ${resDesktop.rbAfter})`);
      assert.ok(resDesktop.overflowDesktop <= 2, `Overflow Desktop: ${resDesktop.overflowDesktop}px`);
      assert.ok(overflowMobile <= 2, `Overflow Mobile: ${overflowMobile}px`);
      assert.equal(cdp.errors.length, 0, `Erros JS de página: ${cdp.errors.join(' | ')}`);

      return `Códex+Dossiê+Local+Mesa OK · GM toggle OK · rebuild ${resDesktop.rbBefore}->${resDesktop.rbAfter} · overflow D=${resDesktop.overflowDesktop}px M=${overflowMobile}px · 0 pageErrors`;
    } finally {
      if (cdp) cdp.close();
      proc.kill('SIGKILL');
    }
  });

  const failed = results.filter(r => !r.ok);
  console.log(`\nResumo Bloco 4: ${results.length - failed.length}/${results.length} PASS`);
  if (failed.length > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
