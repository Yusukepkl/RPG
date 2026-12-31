#!/usr/bin/env node
/**
 * Bloco 5 — Suíte de Higiene CSS/JS, Memoização do Códex, UI Dinâmica,
 * Acessibilidade e Layout Responsivo Desktop + Mobile em Chromium Real.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const CHROME_PATH = requireChrome();
const MODULES = [
  '00-codex-dados.js',
  'codex/mundo.js',
  'codex/jutsus.js',
  'codex/lore.js',
  '01-state-and-world-catalogs.js',
  '02-rules-and-power-catalogs.js',
  '03-rules-authority.js',
  '04-core-engines.js',
  '05-systemic-engines-v5.js',
  '06-voice-audio-engine.js',
  '07-narrative-engine.js',
  '08-ui-renderers.js',
  '09-hubs-and-architecture.js',
  '10-app-bootstrap.js',
  '11-expansion-engines-v6.js',
  '12-core-infra-v5.js',
  '13-unified-ui-and-aliases.js'
];

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error('Browser eval exception: ' + JSON.stringify(res.exceptionDetails));
    return res.result ? res.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function waitForEndpoint(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('Timeout waiting for ' + url);
}

async function launchChrome() {
  const proc = spawn(CHROME_PATH, [
    '--headless=new', '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--disable-gpu', '--remote-debugging-port=0', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsEndpoint = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const port = new URL(wsEndpoint).port;
  const targets = await (await waitForEndpoint(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  return { proc, cdp: new CdpClient(pageTarget.webSocketDebuggerUrl) };
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`FAIL: ${name}\n  -> ${err.stack || err.message}`);
  }
}

await test('1. Higiene estática: 0 !important no CSS, 0 eval() executável e 0 catch {} vazio em public/ e src/', () => {
  const gameHtml = fs.readFileSync(path.join(ROOT, 'public/game.html'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.equal(/!important/i.test(gameHtml), false, 'public/game.html deve ter ZERO !important');
  assert.equal(/!important/i.test(indexHtml), false, 'index.html deve ter ZERO !important');

  for (const mod of MODULES) {
    const src = fs.readFileSync(path.join(ROOT, 'public/js', mod), 'utf8');
    // Verifica zero catch {} vazio
    assert.equal(/catch\s*(\([^)]*\))?\s*\{\s*\}/.test(src), false, `${mod} não pode ter catch {} vazio`);
    // Verifica zero chamada executável de eval( (ignorando comentários, strings e template literals)
    const stripped = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/`(?:\\.|[^`\\])*`/g, '""')
      .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
    assert.equal(/\beval\s*\(/.test(stripped), false, `${mod} não pode conter eval() executável`);
  }
});

await test('2. Memoização do índice UVP_WORLD_CODEX evita reconstruções repetidas (118 entidades em O(1))', () => {
  const store = new Map();
  const sb = {
    console, Math, Date, JSON, Object, Array, Map, Set, String, Number, Boolean, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: { get length() { return store.size; }, key: (i) => [...store.keys()][i] || null, getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() },
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {}, remove() {}, setAttribute() {} }), addEventListener: () => {} },
    navigator: { userAgent: 'node' }, location: { href: 'http://localhost:3000/game.html' }
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb);
  for (const mod of MODULES) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'public/js', mod), 'utf8'), sb, { filename: mod });
  }
  const codex = sb.window.UVP_WORLD_CODEX;
  codex.invalidateCache();
  const before = codex.getCacheStats().buildCount;
  for (let i = 0; i < 50; i++) {
    const hits = codex.search('mar');
    assert.ok(hits.length > 0);
    const e = codex.getEntry('LOC-001');
    assert.ok(e && e.id === 'LOC-001');
  }
  const after = codex.getCacheStats();
  assert.equal(after.cached, true);
  assert.equal(after.entries, 118);
  assert.equal(after.buildCount - before, 1, 'Índice deve ser construído apenas 1 vez em 100 consultas');

  const audit = codex.auditReferences();
  assert.equal(audit.totalEntries, 118);
  assert.equal(audit.brokenRefs.length, 0);
});

let chrome = null;
try {
  await waitForEndpoint('http://localhost:3000/game.html', 8000);
  chrome = await launchChrome();
  const { cdp } = chrome;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  const jsErrors = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.method === 'Runtime.exceptionThrown') jsErrors.push(msg.params);
  });

  const loadPromise = new Promise((resolve) => {
    const h = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === 'Page.loadEventFired') { cdp.ws.removeEventListener('message', h); resolve(); }
    };
    cdp.ws.addEventListener('message', h);
  });
  await cdp.send('Page.navigate', { url: 'http://localhost:3000/game.html' });
  await loadPromise;
  await cdp.eval(`window.UVP_PERSISTENCE ? window.UVP_PERSISTENCE.readyPromise : null`);

  await test('3. [Chromium Real] CSS sem !important mantém hosts legados ocultos e rótulo do mar em renderJogar atualiza dinamicamente', async () => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    const res = await cdp.eval(`(() => {
      window.UVP_PERSISTENCE.resetCampaignTransactional();
      const input = document.getElementById('init-cap-only');
      input.value = 'Kuro';
      document.getElementById('btn-start-campaign').click();
      const seaStart = document.getElementById('jogar-current-sea-label')?.textContent;
      const gl = ALL_ISLANDS.find(i => i.sea === 'Grande Linha');
      setCurrentIsland(gl);
      renderJogar();
      const seaGL = document.getElementById('jogar-current-sea-label')?.textContent;
      const nw = ALL_ISLANDS.find(i => i.sea === 'Novo Mundo');
      setCurrentIsland(nw);
      renderJogar();
      const seaNW = document.getElementById('jogar-current-sea-label')?.textContent;
      const legacyDisplay = getComputedStyle(document.getElementById('uvp-legacy-tab-proxies')).display;
      const rateAria = document.getElementById('voice-rate')?.getAttribute('aria-label');
      return { seaStart, seaGL, seaNW, legacyDisplay, rateAria };
    })()`);
    assert.equal(res.seaStart, 'Mar do Leste');
    assert.equal(res.seaGL, 'Grande Linha');
    assert.equal(res.seaNW, 'Novo Mundo');
    assert.equal(res.legacyDisplay, 'none');
    assert.equal(res.rateAria, 'Velocidade da narração');
  });

  await test('4. [Chromium Real] Todas as 11 abas sem overflow horizontal em Desktop (1440x900) e Mobile (390x844) e 0 erros JS', async () => {
    const checkTabs = `(() => {
      const tabs = ['jogar','local','dossie','missoes','mundo','tripulacao','poderes','codex','banco','mecanicas','mesa'];
      const issues = [];
      for (const t of tabs) {
        UVP_A11Y.setMasterMode(['banco', 'mecanicas', 'mesa'].includes(t));
        jumpToTab(t);
        const h = document.documentElement;
        if (h.scrollWidth > h.clientWidth + 2) issues.push({ tab: t, sw: h.scrollWidth, cw: h.clientWidth });
      }
      UVP_A11Y.setMasterMode(false);
      jumpToTab('jogar');
      return { checked: tabs.length, issues };
    })()`;

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    const desktop = await cdp.eval(checkTabs);
    assert.equal(desktop.checked, 11);
    assert.deepEqual(desktop.issues, [], 'Desktop deve ter 0 overflow em todas as 11 abas');

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    const mobile = await cdp.eval(checkTabs);
    assert.equal(mobile.checked, 11);
    assert.deepEqual(mobile.issues, [], 'Mobile deve ter 0 overflow em todas as 11 abas');

    assert.equal(jsErrors.length, 0, 'Zero exceções JS: ' + JSON.stringify(jsErrors));
  });
} finally {
  if (chrome) {
    chrome.cdp.close();
    chrome.proc.kill('SIGTERM');
  }
}

const passed = results.filter(r => r.ok).length;
console.log(`\n=== BLOCO 5 UI & HIGIENE: ${passed}/${results.length} PASSARAM ===`);
if (passed !== results.length) process.exit(1);
