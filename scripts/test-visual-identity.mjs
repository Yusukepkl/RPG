#!/usr/bin/env node
/**
 * Identidade visual "Diário de Bordo" (design/art/art-bible.md).
 * Confere os tokens da marca no game.html, a luz por região do
 * UVP_VISUAL_DIRECTOR_V3 e o cabeçalho do celular em Chromium real.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const CHROME_PATH = requireChrome();
const BASE_URL = process.env.UVP_BASE_URL || 'http://localhost:3000';
const GAME_HTML = fs.readFileSync(path.join(ROOT, 'public/game.html'), 'utf8');
const TOKENS_CSS = fs.readFileSync(path.join(ROOT, 'design/art/brand/tokens.css'), 'utf8');

/** Casos de região: entrada do brief do narrador e a chave esperada (Art Bible, seção 2). */
const REGION_CASES = Object.freeze([
  [{ sea: 'East Blue', islandName: 'Enseada da Bruma Serena' }, 'east-blue'],
  [{ sea: 'West Blue' }, 'west-blue'],
  [{ sea: 'North Blue' }, 'north-blue'],
  [{ sea: 'South Blue' }, 'south-blue'],
  [{ sea: 'Grand Line' }, 'grand-line'],
  [{ sea: 'Novo Mundo (Setor Ferro)' }, 'novo-mundo'],
  [{ sea: 'Grand Line', islandName: 'Ilha dos Homens-Peixe' }, 'homens-peixe'],
  [{ sea: 'Grand Line', biome: 'flutuante' }, 'ceu'],
  [{ sea: 'Grand Line', islandName: 'Portal do Inferno (Fenda Rubra)' }, 'portal'],
  [{ sea: 'Inferno' }, 'inferno'],
  [{}, 'east-blue']
]);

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

await test('1. game.html carrega os tokens da marca iguais a design/art/brand/tokens.css', () => {
  const names = [...TOKENS_CSS.matchAll(/(--uvp-[a-z0-9-]+):\s*([^;]+);/g)].filter(m => !m[0].includes('var('));
  assert.ok(names.length > 40, 'tokens.css deve ter os tokens da marca');
  for (const [, name, value] of names.slice(0, 60)) {
    assert.ok(GAME_HTML.includes(`${name}: ${value.trim()};`), `game.html deve definir ${name}: ${value.trim()}`);
  }
});

await test('2. Fontes num único link (Cinzel, Inter, Source Serif 4) e sem Plus Jakarta Sans nem JetBrains Mono', () => {
  const links = GAME_HTML.match(/fonts\.googleapis\.com\/css2\?[^"]+/g) || [];
  assert.equal(links.length, 1, 'deve haver um único link de fontes');
  for (const fam of ['Cinzel', 'Inter', 'Source+Serif+4']) assert.ok(links[0].includes(fam), `link de fontes deve trazer ${fam}`);
  assert.equal(/Plus Jakarta|JetBrains/.test(GAME_HTML), false, 'fontes antigas não podem voltar');
});

await test('3. tailwind.config troca slate, amber, sky, rose, emerald e violet pelas cores da marca', () => {
  const m = GAME_HTML.match(/tailwind\.config = (\{[\s\S]*?\n  \});/);
  assert.ok(m, 'game.html deve ter tailwind.config');
  const cfg = vm.runInNewContext('(' + m[1] + ')');
  const c = cfg.theme.extend.colors;
  assert.equal(c.slate[950], '#0B1A2A');
  assert.equal(c.slate[900], '#15283D');
  assert.equal(c.amber[400], '#D4A24C');
  assert.equal(c.sky[400], '#3AA3A8');
  assert.equal(c.rose[500], '#C2453A');
  assert.equal(c.emerald[500], '#3FA97A');
  assert.equal(c.violet[500], '#7A5BC0');
  for (const fam of ['slate', 'amber', 'sky', 'rose', 'emerald', 'violet']) {
    assert.equal(Object.keys(c[fam]).length, 11, `${fam} deve ter os 11 tons (50 a 950)`);
  }
});

const { proc, cdp } = await launchChrome();
try {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `${BASE_URL}/game.html` });
  const t0 = Date.now();
  while (Date.now() - t0 < 20000) {
    const ok = await cdp.eval('!!(window.UVP_VISUAL_DIRECTOR_V3 && document.readyState === "complete")').catch(() => false);
    if (ok) break;
    await new Promise(r => setTimeout(r, 200));
  }

  await test('4. [Chromium Real] regionKeyV3 dá a região certa para cada mar e ilha especial', async () => {
    const got = await cdp.eval(`(${JSON.stringify(REGION_CASES)}).map(([b]) => window.UVP_VISUAL_DIRECTOR_V3.regionKeyV3(b))`);
    assert.deepEqual(got, REGION_CASES.map(([, k]) => k));
  });

  await test('5. [Chromium Real] syncAtmosphere grava data-uvp-region e o fundo usa a luz da região', async () => {
    const r = await cdp.eval(`(() => {
      window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
      const html = document.documentElement;
      const region = html.getAttribute('data-uvp-region');
      const cs = getComputedStyle(html);
      const before = { region, bg: cs.getPropertyValue('--uvp-bg').trim(), want: cs.getPropertyValue('--uvp-region-' + region).trim() };
      html.setAttribute('data-uvp-region', 'inferno');
      const inferno = getComputedStyle(html).getPropertyValue('--uvp-bg').trim();
      window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
      return { ...before, inferno, restored: html.getAttribute('data-uvp-region') };
    })()`);
    assert.ok(r.region, 'data-uvp-region deve existir');
    assert.ok(r.want, 'token da região deve existir');
    assert.equal(r.bg, r.want, '--uvp-bg deve seguir a região');
    assert.equal(r.inferno.toLowerCase(), '#120605');
    assert.equal(r.restored, r.region, 'syncAtmosphere volta para a região da cena');
  });

  await test('6. [Chromium Real] no celular (390px) todas as abas principais começam visíveis ou alcançáveis pela rolagem', async () => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await new Promise(r => setTimeout(r, 400));
    const r = await cdp.eval(`(() => {
      const nav = document.getElementById('main-nav');
      const brand = document.getElementById('uvp-brand-home');
      nav.scrollLeft = 0;
      const first = nav.querySelector('.uvp-pillar-btn').getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      const b = brand.getBoundingClientRect();
      return { firstLeft: first.left, navLeft: n.left, overlapsBrand: !(n.top >= b.bottom - 1 || n.right <= b.left || n.left >= b.right), docWidth: document.documentElement.scrollWidth };
    })()`);
    assert.ok(r.firstLeft >= r.navLeft - 1, 'a primeira aba (Jogar) não pode ficar cortada à esquerda');
    assert.equal(r.overlapsBrand, false, 'as abas não podem ficar por baixo do nome do jogo');
    assert.ok(r.docWidth <= 391, 'sem rolagem horizontal da página');
  });

  await test('7. [Chromium Real] Registro do diário de bordo usa as classes da marca', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'public/js/08-ui-renderers.js'), 'utf8');
    assert.ok(src.includes('class="uvp-logbook '), '08 deve usar .uvp-logbook');
    const r = await cdp.eval(`(() => { const d = document.createElement('div'); d.className = 'uvp-logbook-title'; document.body.appendChild(d); const f = getComputedStyle(d).fontFamily; d.remove(); return f; })()`);
    assert.ok(/Cinzel/.test(r), 'título do registro em Cinzel');
  });
} finally {
  cdp.close();
  proc.kill('SIGKILL');
}

const failed = results.filter(r => !r.ok);
console.log(`\n=== IDENTIDADE VISUAL: ${results.length - failed.length}/${results.length} PASSARAM ===`);
process.exit(failed.length ? 1 : 0);
