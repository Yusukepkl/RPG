#!/usr/bin/env node
/**
 * Bloco 3 — Validação Real: Inteligência Narrativa Conectada ao Estado Real
 * dos Motores V6/V5 + Ações Tipadas Transacionais + Rota Segura /api/narrate.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const BASE_URL = 'http://localhost:3000';
const CHROME_PATH = requireChrome();

const MODULE_ORDER = [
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
  'public/js/12-core-infra-v5.js',
  'public/js/11-expansion-engines-v6.js',
  'public/js/13-unified-ui-and-aliases.js',
  'public/js/15-lore-no-motor.js'
];

function makeEl(tag = 'div', id = '') {
  const children = [];
  const attrs = {};
  const cls = new Set();
  return {
    tagName: tag.toUpperCase(),
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    checked: false,
    dataset: {},
    style: {},
    children,
    classList: {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (f ? cls.add(c) : cls.delete(c))),
      contains: (c) => cls.has(c)
    },
    appendChild(child) { children.push(child); return child; },
    prepend(child) { children.unshift(child); return child; },
    insertBefore(child) { children.unshift(child); return child; },
    remove() {},
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    focus() {},
    click() {}
  };
}

function createSandbox() {
  const storage = new Map();
  const byId = new Map();
  const document = {
    documentElement: makeEl('html'),
    head: makeEl('head'),
    body: makeEl('body'),
    title: 'UVP Block 3 Test',
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, makeEl('div', id));
      return byId.get(id);
    },
    createElement(tag) { return makeEl(tag); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {}
  };
  const sandbox = {
    console, Math, Date, JSON, Object, Array, String, Number, Boolean,
    RegExp, Map, Set, Error, TypeError, Promise, parseInt, parseFloat,
    isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => { if (typeof fn === 'function') fn(); return 1; },
    document,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
      clear: () => storage.clear()
    },
    navigator: { userAgent: 'node-vm', clipboard: { writeText: async () => {} } },
    location: { href: 'http://localhost:3000/game.html', reload: () => {} },
    speechSynthesis: { getVoices: () => [], speak: () => {}, cancel: () => {} }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const rel of MODULE_ORDER) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  vm.runInContext(`
    if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
    if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
    if (typeof ensureTimeControl === 'function') ensureTimeControl();
    if (window.UVP_SYSTEMIC_ENGINES) window.UVP_SYSTEMIC_ENGINES.ensureState();
    if (window.UVP_ENGINES_V6) window.UVP_ENGINES_V6.ensureState();
    state.started = true;
    state.meta.captainName = 'Kairo';
    state.meta.berries = 50000;
    state.meta.sceneNumber = 1;
    state.currentScene = buildOpeningScene1('Kairo', 'Paramecia — Tekken', 'Haki');
  `, sandbox);
  return sandbox;
}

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
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (res.exceptionDetails) throw new Error(`Browser eval exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
    return res.result?.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function waitForEndpoint(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return r; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for ${url}`);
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

const sb = createSandbox();

await test('1. buildLiveNarrativeContext lê motores reais e exclui rigorosamente NPCs mortos sem vazar authorTruth', () => {
  // Posiciona NPC-001 e NPC-002 em LOC-001 e mata NPC-001 causalmente
  vm.runInContext(`
    state.enginesV6.voyage.currentLocId = 'LOC-001';
    state.enginesV6.npcs['NPC-001'].locationId = 'LOC-001';
    state.enginesV6.npcs['NPC-002'].locationId = 'LOC-001';
  `, sb);
  sb.window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-001', killerId: 'PLAYER', causeText: 'Duelo no porto', worldDay: 1 });

  const ctx = sb.window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
  assert.ok(ctx);
  assert.equal(ctx.currentLocId, 'LOC-001');
  assert.equal(ctx.liveNpcs.some(n => n.id === 'NPC-001'), false, 'NPC morto jamais pode aparecer em liveNpcs');
  assert.equal(ctx.liveNpcs.some(n => n.id === 'NPC-002'), true, 'NPC vivo no local deve aparecer em liveNpcs');
  assert.ok(ctx.publicMysteries.length > 0);
  const serialized = JSON.stringify(ctx);
  assert.equal(serialized.includes('authorTruth'), false, 'Contexto público não pode conter authorTruth');
  assert.equal(serialized.includes('trueVersion'), false, 'Contexto público não pode conter trueVersion');
});

await test('2. Cena gerada reflete NPCs vivos, ferimentos reais e manchetes sem jamais mencionar NPC morto', () => {
  vm.runInContext(`
    addInjury('Capitão', 'Cicatriz no ombro esquerdo', { part: 'ombro', severity: 'permanente' });
    window.UVP_WORLD_SIM.pushHeadline(1, 'Mar do Leste', 'Jornal do Morgans', 'Bloqueio alfandegário altera rotas no Mar do Leste', { tipo: 'faccao-ataque', severity: 7 });
    // O jornal chega no dia seguinte, numa edição (Pacote V, etapa 4): a cena só conta o que o capitão leu.
    window.UVP_WORLD_SIM.advanceDays(1, 'jornal chega');
  `, sb);
  const res = sb.advanceScene('Observar movimentação das docas', 'O capitão analisa o porto atento.', { silentRender: true });
  assert.equal(res.ok, true);
  const scene = vm.runInContext('state.currentScene', sb);
  assert.ok(scene.liveContext);
  assert.equal(scene.liveContext.liveNpcIds.includes('NPC-001'), false, 'NPC morto fora de liveNpcIds');
  assert.equal(scene.liveContext.liveNpcIds.includes('NPC-002'), true, 'NPC vivo incluído');
  assert.ok(scene.liveContext.injuriesCount >= 1);
  const fullText = JSON.stringify(scene.paragraphs) + JSON.stringify(scene.options);
  assert.equal(fullText.includes('Cicatriz no ombro esquerdo'), true, 'Ferimento real refletido na narrativa');
  assert.equal(fullText.includes('Bloqueio alfandegário'), true, 'Manchete real do UVP_WORLD_SIM refletida');
  assert.equal(fullText.includes('authorTruth'), false, 'Zero leak de authorTruth');
  assert.equal(/\b1522\b/.test(fullText), false, 'Zero regressão EXCL-001 (1522)');
});

await test('3. Opções tipadas da cena executam motores reais (combate, pista de mistério, memória social e respiro) dentro da transação', () => {
  const s = vm.runInContext('state', sb);
  // Limpa ferimentos para habilitar opção de combate com NPC-002 vivo
  s.injuries = []; // registro único: as sequelas do combate leem daqui

  // 3a) Combate real via engineAction em advanceScene
  const hpBefore = sb.window.UVP_COMBAT_RESOLVER.getActorVitals('NPC-002').hp;
  const rCombat = sb.advanceScene('Encarar NPC-002', 'Confronto nas docas', {
    silentRender: true,
    engineAction: { type: 'combat', defenderId: 'NPC-002', defenderName: 'NPC-002', techniqueId: 'TEC-001' }
  });
  assert.equal(rCombat.ok, true);
  const hpAfter = sb.window.UVP_COMBAT_RESOLVER.getActorVitals('NPC-002').hp;
  assert.ok(hpAfter < hpBefore, `HP real de NPC-002 deve cair (${hpBefore} -> ${hpAfter})`);
  assert.ok(s.currentScene.combatState.enemy === 'NPC-002');

  // 3b) Coleta de pista real via UVP_MYSTERY_ENGINE
  const mys = sb.window.UVP_MYSTERY_ENGINE.islandMysteries()[0];
  assert.ok(mys, 'A ilha tem um mistério do códex');
  const mysBefore = mys.discoveredClues.length;
  const rClue = sb.advanceScene('Investigar pistas', 'Pista levantada no cais', {
    silentRender: true,
    engineAction: { type: 'clue', mysteryId: mys.id, title: mys.title }
  });
  assert.equal(rClue.ok, true);
  const mysAfter = sb.window.UVP_MYSTERY_ENGINE.getPublicMysteryView(mys.id).discoveredClues.length;
  assert.equal(mysAfter, mysBefore + 1, 'Pista real deve ser registrada no UVP_MYSTERY_ENGINE');

  // 3c) Memória social real via UVP_SOCIAL_MEMORY
  const repBefore = sb.window.UVP_SOCIAL_MEMORY.getReputationView('LOC-001', 'Mar do Leste').local;
  const rSoc = sb.advanceScene('Negociar favor com NPC-002', 'Acordo local firmado', {
    silentRender: true,
    engineAction: { type: 'social', kind: 'favor', actorId: 'NPC-002', actorName: 'NPC-002', locationId: 'LOC-001' }
  });
  assert.equal(rSoc.ok, true);
  const repAfter = sb.window.UVP_SOCIAL_MEMORY.getReputationView('LOC-001', 'Mar do Leste').local;
  assert.ok(repAfter > repBefore, `Reputação local deve subir (${repBefore} -> ${repAfter})`);
});

await test('4. Viagem ativa (UVP_VOYAGE_ENGINE) gera cena de travessia e opção real voyage_day avança a viagem', () => {
  vm.runInContext("state.enginesV6.voyage.currentLocId = 'LOC-001'", sb); // o navio parte de onde está
  const start = sb.window.UVP_VOYAGE_ENGINE.startVoyage('LOC-001', 'LOC-012', false);
  assert.equal(start.ok, true);
  const days0 = sb.window.UVP_VOYAGE_ENGINE.getState().active.daysRemaining;

  const r1 = sb.advanceScene('Içar velas', 'Partida para o mar aberto.', { silentRender: true });
  assert.equal(r1.ok, true);
  const scene = vm.runInContext('state.currentScene', sb);
  assert.equal(scene.liveContext.voyageActive, true);
  const voyageOpt = scene.options.find(o => o.engineAction && o.engineAction.type === 'voyage_day');
  assert.ok(voyageOpt, 'Cena em viagem deve oferecer opção voyage_day');

  const daysBeforeR2 = sb.window.UVP_VOYAGE_ENGINE.getState().active.daysRemaining;
  const r2 = sb.advanceScene(voyageOpt.label, voyageOpt.outcome, Object.assign({ silentRender: true }, voyageOpt));
  assert.equal(r2.ok, true);
  const vgAfter = sb.window.UVP_VOYAGE_ENGINE.getState();
  const days1 = vgAfter.active ? vgAfter.active.daysRemaining : 0;
  assert.equal(days1, daysBeforeR2 - 1, `Viagem deve avançar exatamente 1 dia real sem duplo avanço (${daysBeforeR2} -> ${days1})`);
});

await test('5. Servidor Express responde GET /api/narrate/status e valida POST /api/narrate sem vazar segredos', async () => {
  const stRes = await fetch(`${BASE_URL}/api/narrate/status`);
  assert.equal(stRes.status, 200);
  const stJson = await stRes.json();
  assert.equal(stJson.ok, true);
  assert.equal(stJson.model, 'gemini-helium');
  assert.equal(stJson.mutatesState, false);

  // Payload inválido -> 400
  const badRes = await fetch(`${BASE_URL}/api/narrate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ captainName: '' })
  });
  assert.equal(badRes.status, 400);

  // Tentativa de injetar authorTruth -> 400
  const spoilerRes = await fetch(`${BASE_URL}/api/narrate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ captainName: 'Kairo', location: 'Enseada', authorTruth: 'SEGREDO' })
  });
  assert.equal(spoilerRes.status, 400);
});

await test('6. Chromium real: botão #btn-ai-enrich-scene funciona sem mutar estado mecânico e sem exceções JS', async () => {
  const { proc, cdp } = await launchChrome();
  const exceptions = [];
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    cdp.on('Runtime.exceptionThrown', (p) => {
      exceptions.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Unknown');
    });
    await cdp.send('Page.navigate', { url: `${BASE_URL}/game.html` });
    await new Promise(r => setTimeout(r, 1200));

    const res = await cdp.eval(`(async () => {
      localStorage.clear();
      const inp = document.getElementById('init-cap-only');
      if (inp) {
        inp.value = 'Valken';
        document.getElementById('btn-start-campaign').click();
      }
      const btn = document.getElementById('btn-ai-enrich-scene');
      const berries0 = state.meta.berries;
      const hull0 = state.meta.hull;
      const day0 = state.worldDay;
      const locks0 = Object.keys(state.locks || {}).length;
      const apiRes = await window.UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);
      return {
        hasBtn: !!btn,
        statusReturned: apiRes && (apiRes.ok === true || apiRes.status === 503 || apiRes.code === 'AI_NOT_CONFIGURED' || apiRes.status === 429 || apiRes.status === 502),
        stateUnchanged: state.meta.berries === berries0 && state.meta.hull === hull0 && state.worldDay === day0 && Object.keys(state.locks || {}).length === locks0
      };
    })()`);
    assert.equal(res.hasBtn, true, 'Botão #btn-ai-enrich-scene deve estar presente na cena ativa');
    assert.equal(res.statusReturned, true, 'Chamada a /api/narrate deve responder de forma estruturada');
    assert.equal(res.stateUnchanged, true, 'Enriquecimento de prosa jamais pode mutar estado mecânico');
    assert.equal(exceptions.length, 0, `Exceções JS: ${exceptions.join(' | ')}`);
  } finally {
    cdp.close();
    proc.kill('SIGTERM');
  }
});

const failed = results.filter(r => !r.ok);
console.log(`\nBLOCO 3 RESULTADO: ${results.length - failed.length}/${results.length} aprovados.`);
if (failed.length > 0) process.exit(1);
