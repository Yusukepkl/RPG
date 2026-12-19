#!/usr/bin/env node
/**
 * EVOLUÇÃO — BLOCO 2: Background Vivo Multiculturas (Animes & HQs)
 * (UVP_BACKGROUND_ENGINE + Integração em Ilhas, Armas/Itens, Frutas, NPCs, Narrativa, UI, Códex Unificado e Mesa Mestre)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';

const ROOT = process.cwd();
const MODULES = [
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
  const win = {
    document: doc,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
      clear: () => storage.clear(),
      key: (i) => Array.from(storage.keys())[i] || null,
      get length() { return storage.size; }
    },
    addEventListener() {},
    removeEventListener() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    requestAnimationFrame: () => 0,
    location: { href: 'http://localhost:3000/game.html', origin: 'http://localhost:3000' },
    navigator: { userAgent: 'node-vm' },
    performance: { now: () => Date.now() },
    speechSynthesis: { cancel() {}, getVoices: () => [] },
    console
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;

  const ctx = vm.createContext(win);
  for (const mod of MODULES) {
    const code = fs.readFileSync(path.join(ROOT, mod), 'utf8');
    vm.runInContext(code, ctx, { filename: mod });
  }
  return ctx;
}

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}\n  -> ${err && err.stack ? err.stack : err}`);
  }
}

// =========================================================================
// TESTES VM NODE (Motor UVP_BACKGROUND_ENGINE & Contratos)
// =========================================================================
await test('B2-01: 12 tradições Anime/HQ registradas, congeladas e livres de termos proibidos (multiverso/1522/CM/timeskip)', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const bg = window.UVP_BACKGROUND_ENGINE;
    const archs = bg.getArchetypes();
    const blob = JSON.stringify(archs);
    const overview = bg.getWorldOverviewBackground({ forGm: false });
    const overviewBlob = JSON.stringify(overview);
    return {
      hasEngine: Boolean(bg && bg.version),
      count: archs.length,
      frozen: Object.isFrozen(archs),
      forbiddenInArchs: /\\b(1522|timeskip|multiverso|multiverse)\\b|\\bCM\\b/i.test(blob),
      forbiddenInOverview: /\\b(1522|timeskip|multiverso|multiverse)\\b|\\bCM\\b/i.test(overviewBlob),
      labels: archs.map(a => a.label),
      hasOnePiece: archs.some(a => /One Piece/i.test(a.label)),
      hasNaruto: archs.some(a => /Naruto/i.test(a.label)),
      hasJujutsu: archs.some(a => /Jujutsu/i.test(a.label)),
      hasBlackClover: archs.some(a => /Black Clover/i.test(a.label)),
      hasMarvelOrXmen: archs.some(a => /X-Men|Marvel/i.test(a.label)),
      hasDc: archs.some(a => /DC/i.test(a.label)),
      overviewHasSingleOcean: /único oceano|mesmo oceano|Era Única/i.test(overview.loreSummary + ' ' + overview.origin),
      overviewArchetypesTotal: overview.archetypesTotal
    };
  })()`, ctx);

  assert.equal(res.hasEngine, true);
  assert.equal(res.count, 12, 'Deve possuir exatamente 12 tradições multiculturas Anime/HQ');
  assert.equal(res.frozen, true, 'Lista de 12 tradições deve estar congelada');
  assert.equal(res.forbiddenInArchs, false, 'Nenhum termo proibido nas 12 tradições');
  assert.equal(res.forbiddenInOverview, false, 'Nenhum termo proibido no panorama do mundo');
  assert.equal(res.hasOnePiece, true);
  assert.equal(res.hasNaruto, true);
  assert.equal(res.hasJujutsu, true);
  assert.equal(res.hasBlackClover, true);
  assert.equal(res.hasMarvelOrXmen, true);
  assert.equal(res.hasDc, true);
  assert.equal(res.overviewHasSingleOcean, true);
  assert.equal(res.overviewArchetypesTotal, 12);
});

await test('B2-02: Enriquecimento real de ilhas, sub-locais, armas/itens, ITEM-001 (1/1), Akuma no Mi e NPCs preservando lore e travas', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const bg = window.UVP_BACKGROUND_ENGINE;
    const isl0 = ALL_ISLANDS[0];
    const islEnr = enrichIslandMetadata(isl0);
    const subPlaces = generateDistinctIslandPlaces(isl0);
    const item1 = { id: 'ITEM-001', name: 'Manopla Arcana', kind: 'Artefato' };
    const bgItem1 = bg.enrichEntity('item', item1);
    const weaponSample = ITEMS_5000[10];
    const bgWeapon = bg.enrichEntity('weapon', weaponSample);
    const fruitSample = (typeof FRUITS_CATALOG !== 'undefined' && FRUITS_CATALOG[0]) || { id: 'FR-001', name: 'Gomu Gomu no Mi', type: 'Paramecia', price: '500M B$' };
    const bgFruit = bg.enrichEntity('fruit', fruitSample);
    const npcSample = state.npcs[0];
    const bgNpc = bg.enrichEntity('npc', npcSample);
    const deterministicCheck = JSON.stringify(bg.enrichEntity('weapon', weaponSample)) === JSON.stringify(bgWeapon);

    return {
      islHasPop: Boolean(islEnr.popInspiration && islEnr.bgOrigin && islEnr.bgHook),
      subPlaceCount: subPlaces.length,
      subPlacesAllEnriched: subPlaces.every(p => Boolean(p.popInspiration && p.bgOrigin && p.bgHook)),
      item1PreservesFutureLock: /projeto único|não pronta|1\\/1|irreplicável/i.test(bgItem1.origin + ' ' + bgItem1.signatureTrait),
      weaponFieldsOk: Boolean(bgWeapon.origin && bgWeapon.popInspiration && bgWeapon.loreSummary && bgWeapon.signatureTrait && bgWeapon.hook && bgWeapon.atmospherePalette),
      fruitPreservesRarity: /260M|5B|raríssim/i.test(bgFruit.origin + ' ' + bgFruit.loreSummary),
      npcFieldsOk: Boolean(bgNpc.origin && bgNpc.popInspiration && bgNpc.loreSummary && bgNpc.hook),
      deterministicCheck
    };
  })()`, ctx);

  assert.equal(res.islHasPop, true, 'Ilha deve receber popInspiration, bgOrigin e bgHook');
  assert.ok(res.subPlaceCount >= 3, 'Sub-locais gerados para ilha');
  assert.equal(res.subPlacesAllEnriched, true, 'Todos os sub-locais devem estar enriquecidos');
  assert.equal(res.item1PreservesFutureLock, true, 'ITEM-001 deve preservar trava de projeto futuro 1/1');
  assert.equal(res.weaponFieldsOk, true, 'Arma deve conter todos os 6 campos estruturados de background');
  assert.equal(res.fruitPreservesRarity, true, 'Akuma no Mi deve preservar raridade canônica 260M–5B B$');
  assert.equal(res.npcFieldsOk, true, 'NPC deve conter background completo');
  assert.equal(res.deterministicCheck, true, 'Enriquecimento deve ser 100% determinístico');
});

await test('B2-03: Anti-spoiler estrito — secretLayer ausente no modo jogador e liberado apenas com forGm + gmRevealTruth (UVP_EXPANSAO_COLOSSAL)', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const bg = window.UVP_BACKGROUND_ENGINE;
    const expState = window.UVP_EXPANSAO_COLOSSAL.ensureExpansaoState();
    const isl = ALL_ISLANDS[0];

    // Modo jogador padrão
    expState.gmRevealTruth = false;
    const pubBg = bg.enrichEntity('island', isl, { forGm: false });
    const gmBlocked = bg.enrichEntity('island', isl, { forGm: true });

    // Ativa verdade do autor na Mesa Mestre
    expState.gmRevealTruth = true;
    const gmAllowed = bg.enrichEntity('island', isl, { forGm: true });

    // Desliga novamente e verifica ausência de contaminação de cache
    expState.gmRevealTruth = false;
    const pubAfter = bg.enrichEntity('island', isl, { forGm: false });
    return {
      pubHasSecretKey: 'secretLayer' in pubBg,
      gmBlockedHasSecret: 'secretLayer' in gmBlocked,
      gmAllowedHasSecret: Boolean(gmAllowed.secretLayer && gmAllowed.secretLayer.length > 10),
      pubAfterHasSecretKey: 'secretLayer' in pubAfter,
      pubContainsAuthorTruth: /authorTruth|trueVersion/i.test(JSON.stringify(pubBg))
    };
  })()`, ctx);

  assert.equal(res.pubHasSecretKey, false, 'Modo jogador NUNCA pode expor chave secretLayer');
  assert.equal(res.gmBlockedHasSecret, false, 'forGm sem gmRevealTruth não libera secretLayer');
  assert.equal(res.gmAllowedHasSecret, true, 'forGm + gmRevealTruth libera secretLayer na Mesa Mestre');
  assert.equal(res.pubAfterHasSecretKey, false, 'Cache público não pode contaminar após leitura GM');
  assert.equal(res.pubContainsAuthorTruth, false, 'Sem vazamento de authorTruth/trueVersion em saída pública');
});

await test('B2-04: Integração narrativa, auditoria de integridade e contrato de saúde (13 core + extendedEngines)', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const bg = window.UVP_BACKGROUND_ENGINE;
    const audit = bg.auditBackgroundIntegrity();
    const narr = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
    const atmos = bg.getAppAtmosphere('jogar');
    const health = window.UVP_WORLD_CODEX.getSystemHealthReport();
    return {
      auditOk: audit.ok,
      auditIssues: audit.issues,
      narrHasLocBg: Boolean(narr.locationBackground && narr.locationBackground.origin && narr.locationBackground.popInspiration && narr.locationBackground.hook),
      narrLeaksSecret: Boolean(narr.locationBackground && 'secretLayer' in narr.locationBackground),
      atmosOk: Boolean(atmos && atmos.tagline && atmos.accent && atmos.popInspiration && atmos.motif),
      coreCount: health.engines.length,
      extNames: (health.extendedEngines || []).map(e => e.name)
    };
  })()`, ctx);

  assert.equal(res.auditOk, true, 'auditBackgroundIntegrity deve passar sem issues: ' + JSON.stringify(res.auditIssues));
  assert.equal(res.narrHasLocBg, true, 'buildLiveNarrativeContext() deve expor locationBackground estruturado');
  assert.equal(res.narrLeaksSecret, false, 'locationBackground na narrativa pública não pode expor secretLayer');
  assert.equal(res.atmosOk, true, 'getAppAtmosphere deve retornar atmosfera coerente para abas');
  assert.equal(res.coreCount, 13, 'Contrato de 13 motores core preservado');
  assert.equal(res.extNames.includes('UVP_LOCATION_PRESENCE_ENGINE'), true);
  assert.equal(res.extNames.includes('UVP_BACKGROUND_ENGINE'), true);
});

// =========================================================================
// TESTE CHROMIUM REAL (DOM Desktop 1440x900 + Mobile 390x844)
// =========================================================================
function findChrome() {
  const candidates = [
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome'
  ];
  for (const c of candidates) { if (fs.existsSync(c)) return c; }
  try {
    const out = execFileSync('bash', ['-lc', 'which chromium chromium-browser google-chrome 2>/dev/null | head -n1'], { encoding: 'utf8' }).trim();
    if (out) return out;
  } catch (e) { /* ignore */ }
  return null;
}

async function httpJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 1; this.pending = new Map(); this.errors = []; }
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
  close() { try { this.ws.close(); } catch (e) { /* ignore */ } }
}

await test('B2-05: [Chromium Real] Banner inicial, Local, Códex Unificado (visão geral + itens), Dossiê e Mesa Mestre sem spoilers, erros JS ou overflow', async () => {
  const chrome = findChrome();
  assert.ok(chrome, 'Chromium precisa estar disponível');
  const port = 9355 + Math.floor(Math.random() * 100);
  const proc = spawn(chrome, [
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
    await new Promise(r => setTimeout(r, 1300));

    const desktopCheck = await cdp.eval(`(() => {
      localStorage.clear();
      if (typeof jumpToTab === 'function') jumpToTab('jogar');
      const startBanner = document.getElementById('uvp-app-world-bg-banner');
      const startText = startBanner ? startBanner.textContent : '';
      const desktopOverflowJogar = document.documentElement.scrollWidth > window.innerWidth + 2;

      if (typeof jumpToTab === 'function') jumpToTab('local');
      const localText = document.getElementById('tab-local')?.textContent || '';
      const localHasLineage = /Linhagem|Tradição|Cultura|Anime|HQ|Gancho/i.test(localText);

      if (typeof jumpToTab === 'function') jumpToTab('codex');
      const codexOverviewText = document.getElementById('tab-codex')?.textContent || '';
      const codexOverviewHasBg = /Background Vivo Multiculturas|12 Tradições/i.test(codexOverviewText) && /Linhagem/i.test(codexOverviewText);

      // Clica na categoria Itens do Códex Unificado
      const itemsBtn = document.querySelector('#tab-codex [data-hub-cat="items"]');
      if (itemsBtn) itemsBtn.click();
      const codexItemsText = document.getElementById('tab-codex')?.textContent || '';
      const codexItemsHasLineage = /Linhagem/i.test(codexItemsText) && /Gancho/i.test(codexItemsText);

      if (typeof jumpToTab === 'function') jumpToTab('dossie');
      const dossieText = document.getElementById('tab-dossie')?.textContent || '';
      const dossieHasLineage = /Linhagem|Tradição|Gancho|Multiculturas|One Piece|Naruto|Jujutsu|X-Men|DC|Bleach|Hunter/i.test(dossieText);

      // Zero vazamento de secretLayer/authorTruth nas abas de jogador
      const playerTabsText = startText + ' ' + localText + ' ' + codexOverviewText + ' ' + codexItemsText + ' ' + dossieText;
      const playerLeaksSecret = /secretLayer|authorTruth|trueVersion/i.test(playerTabsText);

      // Checa Mesa Mestre segmento verdade via clique real no botão
      if (typeof jumpToTab === 'function') jumpToTab('mesa');
      const verdadeBtn = document.querySelector('#tab-mesa [data-uni-mesa="verdade"]');
      if (verdadeBtn) verdadeBtn.click();
      const mesaText = document.getElementById('tab-mesa')?.textContent || '';
      const mesaShowsBgAudit = /Background Vivo|Multiculturas|12 tradições/i.test(mesaText);

      return {
        hasStartBanner: Boolean(startBanner && startText.length > 40),
        startShowsSingleOcean: /12 Tradições|Único Oceano|Anime/i.test(startText),
        desktopOverflowJogar,
        localHasLineage,
        codexOverviewHasBg,
        codexItemsHasLineage,
        dossieHasLineage,
        playerLeaksSecret,
        mesaShowsBgAudit
      };
    })()`);

    // Mobile 390x844 overflow check
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise(r => setTimeout(r, 250));
    const mobileCheck = await cdp.eval(`(() => {
      if (typeof jumpToTab === 'function') jumpToTab('jogar');
      const ovJogar = document.documentElement.scrollWidth > window.innerWidth + 4;
      if (typeof jumpToTab === 'function') jumpToTab('local');
      const ovLocal = document.documentElement.scrollWidth > window.innerWidth + 4;
      return { ovJogar, ovLocal };
    })()`);

    assert.equal(desktopCheck.hasStartBanner, true, 'Tela inicial deve renderizar #uvp-app-world-bg-banner');
    assert.equal(desktopCheck.startShowsSingleOcean, true, 'Banner inicial deve destacar 12 tradições Anime/HQ no único oceano');
    assert.equal(desktopCheck.desktopOverflowJogar, false, 'Sem overflow horizontal em Desktop (1440px)');
    assert.equal(desktopCheck.localHasLineage, true, 'Aba Local deve exibir linhagem/background cultural vivo');
    assert.equal(desktopCheck.codexOverviewHasBg, true, 'Aba Códex Unificado (visão geral) deve exibir Background Vivo Multiculturas');
    assert.equal(desktopCheck.codexItemsHasLineage, true, 'Aba Códex Unificado (itens/armas) deve exibir Linhagem e Gancho');
    assert.equal(desktopCheck.dossieHasLineage, true, 'Aba Dossiê deve exibir backgrounds enriquecidos');
    assert.equal(desktopCheck.playerLeaksSecret, false, 'Zero vazamento de secretLayer/authorTruth nas abas do jogador');
    assert.equal(desktopCheck.mesaShowsBgAudit, true, 'Mesa Mestre deve exibir auditoria do Background Vivo Multiculturas');
    assert.equal(mobileCheck.ovJogar, false, 'Sem overflow horizontal em Mobile (390px) na aba Jogar');
    assert.equal(mobileCheck.ovLocal, false, 'Sem overflow horizontal em Mobile (390px) na aba Local');
    assert.equal(cdp.errors.length, 0, 'Zero erros de runtime JS no browser: ' + cdp.errors.join('; '));
  } finally {
    if (cdp) cdp.close();
    try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  }
});

console.log(`\n=== EVOLUÇÃO BLOCO 2 (BACKGROUND VIVO MULTICULTURAS): ${passed}/${passed + failed} PASSARAM ===`);
if (failed > 0) process.exit(1);
