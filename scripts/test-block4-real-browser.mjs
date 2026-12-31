import { spawn } from 'node:child_process';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import assert from 'node:assert/strict';
import { requireChrome } from './lib/chrome-path.mjs';

const CHROME_PATH = requireChrome();
const BASE_URL = 'http://localhost:3000';

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error)})`));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = true) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser eval exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
    }
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function waitForEndpoint(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function launchChrome() {
  const proc = spawn(CHROME_PATH, [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--remote-debugging-port=0',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsEndpoint = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timeout. stderr=' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}. stderr=${stderr}`));
    });
  });

  const port = new URL(wsEndpoint).port;
  const targetsRes = await waitForEndpoint(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  assert.ok(pageTarget && pageTarget.webSocketDebuggerUrl, 'No page target found');
  return { proc, cdp: new CdpClient(pageTarget.webSocketDebuggerUrl) };
}

async function waitForLoad(cdp, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const rs = await cdp.eval('document.readyState');
    if (rs === 'complete') return;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('Page load timeout');
}

const { proc, cdp } = await launchChrome();
const exceptions = [];
const consoleErrors = [];
const failedLocalRequests = [];
const failedExternalRequests = [];
const passed = [];

function record(id, name, detail = '') {
  passed.push({ id, name, detail });
  console.log(`APROVADO [${id}]: ${name}${detail ? ' — ' + detail : ''}`);
}

try {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  cdp.on('Runtime.exceptionThrown', (p) => {
    const text = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Unknown exception';
    exceptions.push(text);
  });
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      const msg = (p.args || []).map(a => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(msg);
    }
  });
  cdp.on('Network.loadingFailed', (p) => {
    failedExternalRequests.push(`${p.type}: ${p.errorText}`);
  });
  cdp.on('Network.responseReceived', (p) => {
    const url = p.response?.url || '';
    const status = p.response?.status || 0;
    if (status >= 400 && url.startsWith(BASE_URL)) {
      failedLocalRequests.push(`${status} ${url}`);
    }
  });

  // Set desktop viewport
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false
  });

  // -----------------------------------------------------------------------
  // B4-01: Wrapper React (/) carrega iframe /game.html
  // -----------------------------------------------------------------------
  await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
  await waitForLoad(cdp);
  await new Promise(r => setTimeout(r, 800));
  const iframeSrc = await cdp.eval(`(() => {
    const f = document.querySelector('iframe');
    return f ? f.getAttribute('src') : null;
  })()`);
  assert.equal(iframeSrc, '/game.html');
  assert.equal(exceptions.length, 0, `Exceptions on /: ${exceptions.join(' | ')}`);
  record('B4-01', 'Wrapper React (/) monta iframe /game.html sem exceções', `src=${iframeSrc}`);

  // -----------------------------------------------------------------------
  // B4-02: Boot real de /game.html com todos os 13 módulos e namespaces
  // -----------------------------------------------------------------------
  await cdp.send('Page.navigate', { url: `${BASE_URL}/game.html` });
  await waitForLoad(cdp);
  await new Promise(r => setTimeout(r, 1200));

  const bootInfo = await cdp.eval(`(() => ({
    ready: document.readyState,
    scriptsCount: document.querySelectorAll('script[src^="/js/"]:not([src^="/js/codex/"])').length,
    hasState: typeof state === 'object' && !!state && !!state.meta,
    locksCount: Object.keys((state && state.locks) || {}).length,
    agesLocked: typeof ensureTimeControl === 'function' ? ensureTimeControl().agesLocked : false,
    audit: window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.auditExpansao(),
    hasTx: !!window.UVP_TRANSACTION_ENGINE,
    hasBus: !!window.UVP_EVENT_BUS,
    hasCause: !!window.UVP_CAUSALITY_ENGINE,
    hasSys5: !!window.UVP_SYSTEMIC_ENGINES,
    hasV6: !!window.UVP_ENGINES_V6,
    hasUnified: !!window.UVP_UNIFIED_PANELS,
    hasAliases: !!window.UVP_ALIASES,
    temporalMode: window.UVP_ALIASES && window.UVP_ALIASES.temporalPolicy && window.UVP_ALIASES.temporalPolicy.mode,
    legacyDiag: (window.UVP && window.UVP.diag && Array.isArray(window.UVP.diag.errors)) ? window.UVP.diag.errors.length : -1
  }))()`);

  assert.equal(bootInfo.scriptsCount, 17); // 00 a 16 (16-tecnicas-de-mestre entrou em 31/12)
  assert.equal(bootInfo.hasState, true);
  assert.equal(bootInfo.locksCount, EXPECTED_CANON_LOCKS);
  assert.equal(bootInfo.agesLocked, true);
  assert.equal(bootInfo.audit.ok, true);
  assert.equal(bootInfo.audit.passed, 13);
  assert.equal(bootInfo.audit.totalChecks, 13);
  assert.equal(bootInfo.hasTx && bootInfo.hasBus && bootInfo.hasCause && bootInfo.hasSys5 && bootInfo.hasV6 && bootInfo.hasUnified && bootInfo.hasAliases, true);
  assert.equal(bootInfo.temporalMode, 'TIMELESS_SINGLE_ERA');
  assert.equal(exceptions.length, 0, `Exceptions on /game.html boot: ${exceptions.join(' | ')}`);
  record('B4-02', 'Boot real de /game.html carrega os 13 módulos e o códex, travas canônicas e auditoria 13/13', `scripts=${bootInfo.scriptsCount}, diagErrors=${bootInfo.legacyDiag}`);

  // -----------------------------------------------------------------------
  // B4-03: Navegação real pelos pilares, segmentos de Mecânicas e Mesa Mestre
  // -----------------------------------------------------------------------
  // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
  await cdp.eval("UVP_PACOTES.pedir('jutsus', 'lore')");
  const navResult = await cdp.eval(`(() => {
    const playerTabs = ['jogar', 'missoes', 'mundo', 'tripulacao', 'codex', 'banco', 'local', 'mecanicas', 'dossie'];
    const tabStats = [];
    const leaks = [];
    for (const t of playerTabs) {
      const btn = document.querySelector('[data-tab="' + t + '"]');
      if (btn) btn.click();
      else if (typeof _uvpRenderTabById === 'function') _uvpRenderTabById(t);
      const sec = document.getElementById('tab-' + t);
      const txt = sec ? (sec.innerText || sec.textContent || '') : '';
      const htmlLen = sec ? sec.innerHTML.length : 0;
      if (txt.includes('authorTruth')) leaks.push(t + ':authorTruth');
      if (/\\b1522\\b/.test(txt)) leaks.push(t + ':1522');
      if (/\\bCM\\b/.test(txt)) leaks.push(t + ':CM');
      tabStats.push({ t, clicked: !!btn, htmlLen });
    }

    // Exercita os 3 segmentos de Mecânicas clicando nos botões reais
    const mecBtn = document.querySelector('[data-tab="mecanicas"]');
    if (mecBtn) mecBtn.click();
    const mecSegs = ['combate', 'misterios', 'sistemico'].map(seg => {
      const b = document.querySelector('[data-uni-mec="' + seg + '"]');
      if (b) b.click();
      const sec = document.getElementById('tab-mecanicas');
      const txt = sec ? (sec.innerText || '') : '';
      return { seg, clicked: !!b, hasContent: sec ? sec.innerHTML.length > 200 : false, hasLeak: txt.includes('authorTruth') || /\\b1522\\b/.test(txt) };
    });

    // Exercita todos os 4 segmentos de Mesa Mestre clicando nos botões reais + nota temporal exclusiva
    const mesaBtn = document.querySelector('[data-tab="mesa"]');
    if (mesaBtn) mesaBtn.click();
    const mesaSegs = ['agentes', 'verdade', 'causal', 'saude'].map(seg => {
      const b = document.querySelector('[data-uni-mesa="' + seg + '"]');
      if (b) b.click();
      const sec = document.getElementById('tab-mesa');
      return {
        seg,
        clicked: !!b,
        hasContent: sec ? sec.innerHTML.length > 200 : false,
        hasTemporalNote: !!document.getElementById('uni-mesa-temporal-note')
      };
    });

    // Nota temporal exclusiva NÃO pode estar fora da aba mesa
    const mesaSec = document.getElementById('tab-mesa');
    const noteEl = document.getElementById('uni-mesa-temporal-note');
    const noteInsideMesa = !!(noteEl && mesaSec && mesaSec.contains(noteEl));
    const dupLegacyHosts = document.querySelectorAll('#uvp-v6-mecanicas-host, #uvp-v6-mesa-host').length;

    return { tabStats, leaks, mecSegs, mesaSegs, noteInsideMesa, dupLegacyHosts };
  })()`);

  assert.equal(navResult.leaks.length, 0, `Leaks no DOM real: ${navResult.leaks.join(', ')}`);
  assert.equal(navResult.tabStats.every(s => s.htmlLen > 100), true, `Abas vazias: ${JSON.stringify(navResult.tabStats)}`);
  assert.equal(navResult.mecSegs.every(s => s.hasContent && !s.hasLeak), true, `Falha em Mecânicas: ${JSON.stringify(navResult.mecSegs)}`);
  assert.equal(navResult.mesaSegs.every(s => s.hasContent), true, `Falha em Mesa Mestre: ${JSON.stringify(navResult.mesaSegs)}`);
  assert.equal(navResult.noteInsideMesa, true, 'Nota histórica #uni-mesa-temporal-note deve estar exclusivamente dentro de tab-mesa');
  assert.equal(navResult.dupLegacyHosts, 0, 'Não deve haver hosts legados duplicados');
  record('B4-03', 'Navegação DOM real: 9 abas + 3 segs Mecânicas + 4 segs Mesa Mestre + 0 leaks/duplicatas', `clickedTabs=${navResult.tabStats.filter(s => s.clicked).length}`);

  // -----------------------------------------------------------------------
  // B4-04: Ações transacionais reais + F5 real (Page.reload) + localStorage
  // -----------------------------------------------------------------------
  const beforeReload = await cdp.eval(`(() => {
    state.meta.berries = 950000;
    state.meta.shipName = 'Maré Alta'; // conserto pede navio próprio
    state.meta.hull = 74;
    state.meta.supplies = 50; // navio cheio não compra (economia viva)
    const tx0 = window.UVP_TRANSACTION_ENGINE.getStats().committed;
    const wd = window.UVP_WORLD_SIM.advanceDays(2, 'browser-e2e');
    const tr = window.UVP_ECON_ENGINE.buyProvisions(['supplies'], false);
    const rp = window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair');
    const cb = window.UVP_COMBAT_RESOLVER.resolveTurn({
      attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001',
      attackerSystem: 'SYS-005', defenderSystem: 'SYS-001', defenderNullifier: 'anti_magia'
    });
    const cl = window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', 'Pista E2E Chrome', 'browser-e2e');
    const slotRes = saveToCampaignSlot(1);
    const saved = saveState();
    const tx1 = window.UVP_TRANSACTION_ENGINE.getStats().committed;
    const integrity = window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
    return {
      okAll: wd.ok && tr.ok && rp.ok && cb.ok && cl.ok && slotRes.ok && saved === true && integrity.ok,
      day: state.worldDay,
      berries: state.meta.berries,
      txV: state._uvpTxVersion,
      txDelta: tx1 - tx0,
      hasStoredKey: !!localStorage.getItem(STORAGE_KEY),
      hasSlot1: !!localStorage.getItem('uvp_slot_1')
    };
  })()`);

  assert.equal(beforeReload.okAll, true, `Falha antes do reload: ${JSON.stringify(beforeReload)}`);
  assert.ok(beforeReload.txDelta >= 5);
  assert.equal(beforeReload.hasStoredKey, true);
  assert.equal(beforeReload.hasSlot1, true);

  await cdp.send('Page.reload', { ignoreCache: true });
  await waitForLoad(cdp);
  await new Promise(r => setTimeout(r, 1200));

  const afterReload = await cdp.eval(`(() => ({
    day: state.worldDay,
    berries: state.meta.berries,
    txV: state._uvpTxVersion,
    locks: Object.keys(state.locks || {}).length,
    agesLocked: ensureTimeControl().agesLocked,
    slots: listSaveSlots(),
    integrity: window.UVP_CAUSALITY_ENGINE.verifyIntegrity().ok
  }))()`);

  assert.equal(afterReload.day, beforeReload.day, `worldDay divergiu após F5: ${beforeReload.day} -> ${afterReload.day}`);
  assert.equal(afterReload.berries, beforeReload.berries, `berries divergiu após F5: ${beforeReload.berries} -> ${afterReload.berries}`);
  assert.equal(afterReload.txV, beforeReload.txV, `txV divergiu após F5: ${beforeReload.txV} -> ${afterReload.txV}`);
  assert.equal(afterReload.locks, EXPECTED_CANON_LOCKS);
  assert.equal(afterReload.agesLocked, true);
  assert.equal(afterReload.slots.find(s => s.slot === 1)?.occupied, true);
  assert.equal(afterReload.integrity, true);
  record('B4-04', 'Ações reais + F5 (Page.reload) preservam dia, berries, txV, slot 1 e integridade causal', `dia=${afterReload.day}, txV=${afterReload.txV}`);

  // -----------------------------------------------------------------------
  // B4-05: Chamada TTS same-origin real no navegador (WAV + cache hit)
  // -----------------------------------------------------------------------
  const ttsBrowser = await cdp.eval(`(async () => {
    const stRes = await fetch('/api/tts/status');
    const st = await stRes.json();
    const r1 = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Teste E2E navegador real', variant: 'pt-br+m2' })
    });
    const b1 = new Uint8Array(await r1.arrayBuffer());
    const magic1 = String.fromCharCode(b1[0], b1[1], b1[2], b1[3]);
    const r2 = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Teste E2E navegador real', variant: 'pt-br+m2' })
    });
    return {
      statusCode: stRes.status,
      timeoutMs: st.timeoutMs,
      r1Status: r1.status,
      r1Type: r1.headers.get('content-type'),
      magic1,
      bytes1: b1.length,
      r2Cache: r2.headers.get('x-tts-cache')
    };
  })()`);

  assert.equal(ttsBrowser.statusCode, 200);
  assert.equal(ttsBrowser.timeoutMs, 4000);
  assert.equal(ttsBrowser.r1Status, 200);
  assert.equal(ttsBrowser.magic1, 'RIFF');
  assert.ok(ttsBrowser.bytes1 > 1000);
  assert.equal(ttsBrowser.r2Cache, 'hit');
  record('B4-05', 'TTS real no navegador retorna WAV RIFF válido e cache hit', `bytes=${ttsBrowser.bytes1}, cache=${ttsBrowser.r2Cache}`);

  // -----------------------------------------------------------------------
  // B4-06: Responsividade real (desktop 1280×800 e mobile 390×844)
  // -----------------------------------------------------------------------
  const deskLayout = await cdp.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
  assert.ok(deskLayout.sw <= deskLayout.iw + 2, `Overflow horizontal desktop: ${deskLayout.sw} > ${deskLayout.iw}`);

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true
  });
  await new Promise(r => setTimeout(r, 300));
  const mobLayout = await cdp.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
  assert.ok(mobLayout.sw <= mobLayout.iw + 2, `Overflow horizontal mobile: ${mobLayout.sw} > ${mobLayout.iw}`);
  record('B4-06', 'Layout real sem overflow horizontal em desktop (1280×800) e mobile (390×844)', `desk=${deskLayout.sw}/${deskLayout.iw}, mob=${mobLayout.sw}/${mobLayout.iw}`);

  // -----------------------------------------------------------------------
  // B4-07: Zero exceções não tratadas e zero 4xx/5xx em requisições locais
  // -----------------------------------------------------------------------
  assert.equal(exceptions.length, 0, `Runtime exceptions: ${exceptions.join(' | ')}`);
  assert.equal(failedLocalRequests.length, 0, `Failed local requests: ${failedLocalRequests.join(' | ')}`);
  record('B4-07', 'Zero exceções JS e zero erros HTTP locais durante toda a sessão', `consoleErrors=${consoleErrors.length}, externalBlocked=${failedExternalRequests.length}`);

  if (consoleErrors.length > 0) {
    console.log('INFO consoleErrors:', consoleErrors);
  }
  console.log(`\nRESULTADO BLOCO 4 (NAVEGADOR REAL CHROME ${155}): ${passed.length}/7 APROVADOS`);
} finally {
  cdp.close();
  proc.kill('SIGTERM');
}
