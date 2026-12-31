#!/usr/bin/env node
/**
 * Bloco 2 — Validação Real do Núcleo Transacional e Causal em 100% das Ações de Gameplay e UI:
 * - Parte A (VM Node): advanceScene, idempotência, stale-scene guard, rollback real,
 *   setCurrentIsland, pulseLivingWorld, triggerRandomLivingEvent, briga semanal de bandos,
 *   trono tomado em luta, applyCrewActivity (com sincronia de casco).
 * - Parte B (Chromium Real via CDP): cliques reais em #btn-start-campaign, .opt-btn,
 *   convite de tripulante na cena (.opt-btn), .bm-buy-btn, #btn-take-loan, .pr-btn, #btn-mh-bribe, #btn-mh-hide,
 *   #btn-sv-resupply, #btn-sv-day e importação de save em #import-json-file.
 */
import fs from 'node:fs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const CHROME_PATH = requireChrome();
const BASE_URL = 'http://localhost:3000';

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
  'public/js/13-unified-ui-and-aliases.js'
];

function makeEl(tag = 'div', id = '') {
  const children = [];
  const attrs = {};
  const cls = new Set();
  const el = {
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
    click() { if (typeof el.onclick === 'function') el.onclick(); }
  };
  return el;
}

function createSandbox() {
  const storage = new Map();
  const byId = new Map();
  const document = {
    documentElement: makeEl('html'),
    head: makeEl('head'),
    body: makeEl('body'),
    title: 'UVP Block 2 Test',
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
  `, sandbox);
  return { sandbox, storage };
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

// =========================================================================
// PARTE A — VM NODE (Motores Transacionais, Idempotência, Rollback, Causalidade)
// =========================================================================
const { sandbox: sb, storage } = createSandbox();

await test('A1. advanceScene executa via UVP_TRANSACTION_ENGINE, grava causa, emite evento e persiste mesmo com manualOnly=true', () => {
  vm.runInContext(`
    state.started = true;
    state.meta.captainName = 'Kairo';
    state.meta.sceneNumber = 1;
    state.meta.berries = 20000;
    ensureTimeControl().manualOnly = true;
    state.currentScene = buildOpeningScene1('Kairo', 'Paramecia — Tekken', 'Haki');
  `, sb);
  const beforeStats = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  const res = sb.advanceScene('Investigar o cais norte', 'Sinais de tripulação rival perto das docas.', {
    berriesDelta: -1500,
    suppliesDelta: -2,
    expectedSceneNumber: 1,
    idempotencyKey: 'vm-scene-1-opt-a'
  });
  assert.equal(res.ok, true);
  const s = vm.runInContext('state', sb);
  assert.equal(s.meta.sceneNumber, 2);
  assert.equal(s.meta.berries, 18500);
  const afterStats = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  assert.ok(afterStats > beforeStats, 'Deve incrementar transações confirmadas');
  const savedRaw = storage.get(vm.runInContext('STORAGE_KEY', sb));
  assert.ok(savedRaw, 'Deve persistir no localStorage mesmo com manualOnly=true');
  assert.equal(JSON.parse(savedRaw).meta.sceneNumber, 2);
  const hist = sb.window.UVP_EVENT_BUS.getHistory();
  const evt = hist.find(e => e.type === 'SCENE_ADVANCED');
  assert.ok(evt && evt.handlersRun >= 1, 'Evento SCENE_ADVANCED deve ter handlersRun >= 1');
  const nodes = Object.values(s.txInfra.causalityGraph.nodes);
  assert.ok(nodes.some(n => n.type === 'SCENE_ADVANCED'), 'Grafo causal deve registrar SCENE_ADVANCED');
});

await test('A2. Idempotência e stale-scene guard impedem duplo avanço e cobrança dupla em advanceScene', () => {
  const s = vm.runInContext('state', sb);
  const sceneBefore = s.meta.sceneNumber;
  const berriesBefore = s.meta.berries;

  // Replay exato com mesma idempotencyKey
  const dup = sb.advanceScene('Investigar o cais norte', 'Replay duplo clique', {
    berriesDelta: -1500,
    idempotencyKey: 'vm-scene-1-opt-a'
  });
  assert.equal(Boolean(dup && (dup.duplicate || dup.idempotentReplay)), true);
  assert.equal(s.meta.sceneNumber, sceneBefore);
  assert.equal(s.meta.berries, berriesBefore);

  // Clique obsoleto (expectedSceneNumber antigo)
  const stale = sb.advanceScene('Clique atrasado', 'Não deve avançar', {
    berriesDelta: -1000,
    expectedSceneNumber: 1,
    idempotencyKey: 'vm-scene-stale-1'
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.staleScene, true);
  assert.equal(s.meta.sceneNumber, sceneBefore);
  assert.equal(s.meta.berries, berriesBefore);
});

await test('A3. Erro no meio de advanceScene executa rollback 100% íntegro', () => {
  const s = vm.runInContext('state', sb);
  const before = {
    sceneNumber: s.meta.sceneNumber,
    berries: s.meta.berries,
    supplies: s.meta.supplies,
    journalLen: s.journal.length,
    archiveLen: s.sceneArchive.length
  };
  const origSys = sb.window.UVP_SYSTEMIC_ENGINES;
  sb.window.UVP_SYSTEMIC_ENGINES = Object.assign({}, origSys, {
    stepOnScene() { throw new Error('Falha simulada após mutação parcial da cena'); }
  });
  try {
    const res = sb.advanceScene('Ação que falha no meio', 'Teste rollback', {
      berriesDelta: -5000,
      suppliesDelta: -10,
      expectedSceneNumber: before.sceneNumber,
      idempotencyKey: 'vm-scene-fail-rollback'
    });
    assert.equal(res.ok, false);
    assert.equal(res.rolledBack, true);
  } finally {
    sb.window.UVP_SYSTEMIC_ENGINES = origSys;
  }
  assert.equal(s.meta.sceneNumber, before.sceneNumber);
  assert.equal(s.meta.berries, before.berries);
  assert.equal(s.meta.supplies, before.supplies);
  assert.equal(s.journal.length, before.journalLen);
  assert.equal(s.sceneArchive.length, before.archiveLen);
});

await test('A4. setCurrentIsland executa transacionalmente, grava causa e rejeita ilhas destruídas', () => {
  const s = vm.runInContext('state', sb);
  const tx0 = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  const target = vm.runInContext('ALL_ISLANDS[2]', sb);
  const rOk = sb.setCurrentIsland(target);
  assert.equal(rOk.ok, true);
  assert.equal(s.currentIsland.name, target.name);
  assert.ok(sb.window.UVP_TRANSACTION_ENGINE.getStats().committed > tx0);
  const nodes = Object.values(s.txInfra.causalityGraph.nodes);
  assert.ok(nodes.some(n => n.type === 'ISLAND_CHANGED'));

  const dest = sb.window.UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: 'LOC-012', causeText: 'Fenda abissal', worldDay: 2 });
  assert.equal(dest.ok, true);
  const rBlocked = sb.setCurrentIsland({ code: 'LOC-012', name: 'LOC-012', sea: 'Mar do Leste', culture: 'Portuária', danger: 5, stance: 'neutra' });
  assert.equal(rBlocked.ok, false);
  assert.equal(rBlocked.blockedByCausality, true);
});

await test('A5. pulseLivingWorld, triggerRandomLivingEvent, briga de bandos, trono tomado em luta e applyCrewActivity são transacionais', () => {
  const s = vm.runInContext('state', sb);
  const txStart = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  s.meta.hull = 72;
  s.crew.push({ id: 'CREW-T1', name: 'Ren', role: 'Carpinteiro', age: 21, lockedAge: 21, loyalty: 65, morale: 70 });
  s.crew.push({ id: 'CREW-T2', name: 'Mira', role: 'Navegadora', age: 19, lockedAge: 19, loyalty: 68, morale: 72 });

  const pRes = sb.pulseLivingWorld('manual-autorizado');
  assert.equal(pRes.ok, true);
  assert.equal(pRes.worldDay, 2);

  const eRes = sb.triggerRandomLivingEvent('teste-bloco2');
  assert.equal(eRes.ok, true);

  // A briga semanal de bandos sai do relógio: em oito dias cai pelo menos uma.
  assert.equal(sb.window.UVP_WORLD_SIM.advanceDays(8, 'teste-bloco2').ok, true);

  // Trono de Imperador só muda por luta de perto: de longe nada acontece, na mesma ilha o assento é tomado.
  const NPC = sb.window.UVP_NPC_ENGINE;
  NPC.meet('CAN-SHANKS', {});
  const shanks = NPC.findKnown('CAN-SHANKS');
  const beat = () => {
    delete s.enginesV6.combat.actorVitals[shanks.id];
    for (let i = 0; i < 400; i++) {
      s.enginesV6.combat.playerFatigue = 0; s.enginesV6.combat.playerStamina = 100;
      const r = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: shanks.id, techniqueId: 'TEC-001', surpriseBonus: 40 });
      assert.equal(r.ok, true, r.msg);
      if (r.result.defenderDefeated) return;
    }
    assert.fail('a luta não terminou');
  };
  const throne = () => s.yonkou.some(y => y.origin === 'Jogador');
  shanks.islandCode = 'GL-395';
  beat();
  assert.equal(throne(), false);
  shanks.islandCode = s.islandCode;
  beat();
  assert.equal(throne(), true);

  // O evento aleatório pode ter gasto casco (combate): a manutenção soma 3 ao casco de antes dela.
  const hullBefore = s.meta.hull;
  const aRes = sb.applyCrewActivity('CREW-T1', 'manutencao_casco');
  assert.equal(aRes.ok, true);
  assert.equal(s.meta.hull, Math.min(100, hullBefore + 3));
  assert.equal(s.shipParts.casco, s.meta.hull);
  assert.equal(s.enginesV6.craft.wear.hull, s.meta.hull);

  const txEnd = sb.window.UVP_TRANSACTION_ENGINE.getStats().committed;
  assert.ok(txEnd - txStart >= 5, `Esperado >= 5 transações confirmadas, obteve ${txEnd - txStart}`);
  const nodeTypes = new Set(Object.values(s.txInfra.causalityGraph.nodes).map(n => n.type));
  for (const requiredType of ['WORLD_PULSE', 'LIVING_EVENT', 'CREW_CLASH', 'TITLE_SEAT_CHANGED', 'CREW_ACTIVITY']) {
    assert.ok(nodeTypes.has(requiredType), `Grafo causal deve conter ${requiredType}`);
  }
  assert.equal(sb.window.UVP_CAUSALITY_ENGINE.verifyIntegrity().ok, true);
});

// =========================================================================
// PARTE B — CHROMIUM REAL (Cliques reais de UI, duplo-clique, validações, Import JSON)
// =========================================================================
const { proc, cdp } = await launchChrome();
const exceptions = [];
try {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  cdp.on('Runtime.exceptionThrown', (p) => {
    exceptions.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Unknown');
  });

  await cdp.send('Page.navigate', { url: `${BASE_URL}/game.html` });
  await waitForLoad(cdp);
  await new Promise(r => setTimeout(r, 900));

  // Limpa localStorage para começar no Dia 1 limpo real
  await cdp.eval(`localStorage.clear();`);
  await cdp.send('Page.reload', { ignoreCache: true });
  await waitForLoad(cdp);
  await new Promise(r => setTimeout(r, 1000));

  await test('B1. #btn-start-campaign inicia campanha transacionalmente e duplo-clique é idempotente', async () => {
    const res = await cdp.eval(`(() => {
      const inp = document.getElementById('init-cap-only');
      inp.value = 'Valken';
      const btn = document.getElementById('btn-start-campaign');
      const tx0 = window.UVP_TRANSACTION_ENGINE.getStats().committed;
      btn.click();
      const journalAfter1 = state.journal.length;
      const replay = window.UVP_TRANSACTION_ENGINE.run({
        name: 'Replay start',
        idempotencyKey: 'campaign-start-scene-1',
        engines: ['UVP_NARRATOR'],
        execute: () => { state.journal.unshift({ text: 'DUPLICADO' }); return { ok: true }; }
      });
      const nodes = Object.values((state.txInfra && state.txInfra.causalityGraph && state.txInfra.causalityGraph.nodes) || {});
      return {
        started: state.started,
        captain: state.meta.captainName,
        sceneNumber: state.meta.sceneNumber,
        txDelta: window.UVP_TRANSACTION_ENGINE.getStats().committed - tx0,
        replayIdempotent: !!(replay.duplicate || replay.idempotentReplay),
        journalUnchanged: state.journal.length === journalAfter1,
        hasCause: nodes.some(n => n.type === 'CAMPAIGN_STARTED')
      };
    })()`);
    assert.equal(res.started, true);
    assert.equal(res.captain, 'Valken');
    assert.equal(res.sceneNumber, 1);
    assert.ok(res.txDelta >= 1);
    assert.equal(res.replayIdempotent, true);
    assert.equal(res.journalUnchanged, true);
    assert.equal(res.hasCause, true);
  });

  await test('B2. .opt-btn avança cena via transação, persiste com manualOnly=true e bloqueia duplo clique', async () => {
    // As técnicas da cultura do capitão chegam antes do primeiro toque: até lá o jogo guarda o toque.
    await cdp.eval(`UVP_PACOTES.pedir(cultureTechniquePack(state.captainCanon.powerSheet.affinityId))`);
    const res = await cdp.eval(`(() => {
      ensureTimeControl().manualOnly = true;
      const opt = document.querySelector('.opt-btn');
      const scene0 = state.meta.sceneNumber;
      const tx0 = window.UVP_TRANSACTION_ENGINE.getStats().committed;
      const clickHandler = opt.onclick;
      opt.click();
      const scene1 = state.meta.sceneNumber;
      if (typeof clickHandler === 'function') clickHandler();
      const scene2 = state.meta.sceneNumber;
      const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        scene0, scene1, scene2,
        txDelta: window.UVP_TRANSACTION_ENGINE.getStats().committed - tx0,
        persistedScene: persisted.meta && persisted.meta.sceneNumber
      };
    })()`);
    assert.equal(res.scene0, 1);
    assert.equal(res.scene1, 2);
    assert.equal(res.scene2, 2, 'Duplo clique no mesmo .opt-btn não pode avançar para cena 3');
    assert.equal(res.persistedScene, 2, 'Cena 2 deve persistir no localStorage');
    assert.ok(res.txDelta >= 1);
  });

  await test('B3. Convite na cena valida NPC morto, berries insuficientes, recruta transacionalmente e trava duplo clique', async () => {
    const res = await cdp.eval(`(() => {
      state.crew = [
        { id: 'top3-1', name: 'Kaelen Vento-Cortado', role: 'Espadachim', age: 19, lockedAge: 19, combatant: true },
        { id: 'top3-2', name: 'Tavio Mira-Certa', role: 'Atirador', age: 18, lockedAge: 18, combatant: true },
        { id: 'top3-3', name: 'Sora Maré-Alta', role: 'Navegadora', age: 20, lockedAge: 20, combatant: false }
      ];
      state.recruitCandidates = [
        { id: 'NPC-DEAD-99', name: 'Espectro Falecido', role: 'Atirador', age: 24, cost: 5000, loyalty: 65, morale: 70 },
        { id: 'NPC-LIVE-77', name: 'Taro do Convés', role: 'Timoneiro', age: 22, cost: 8000, loyalty: 70, morale: 75 }
      ];
      window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-DEAD-99', killerId: 'NPC-001', causeText: 'Emboscada', worldDay: 1 });
      state.recruitCandidates.unshift({ id: 'NPC-DEAD-99', name: 'Espectro Falecido', role: 'Atirador', age: 24, cost: 5000, loyalty: 65, morale: 70 });

      // 1) Tentar recrutar candidato morto
      state.meta.berries = 20000;
      // Quem entra no bando entra por uma escolha da cena: monta a cena com o convite e devolve o botão.
      const inviteButton = (candidateId, candidateName) => {
        state.currentScene.options = [{ id: 'convite', label: 'Convidar ' + candidateName, outcome: 'O capitão estende a mão.', engineAction: { type: 'recruit', candidateId, candidateName } }];
        document.querySelector('[data-tab="jogar"]').click();
        renderJogar();
        return document.querySelector('.opt-btn[data-opt="convite"]');
      };
      inviteButton('NPC-DEAD-99', 'Espectro Falecido').click();
      const recruitedDead = state.crew.some(c => c.id === 'NPC-DEAD-99');

      // 2) Tentar recrutar candidato vivo sem berries suficientes
      state.meta.berries = 1000;
      inviteButton('NPC-LIVE-77', 'Taro do Convés').click();
      const recruitedPoor = state.crew.some(c => c.id === 'NPC-LIVE-77');

      // 3) Recrutar com berries suficientes + duplo clique no mesmo botão
      state.meta.berries = 20000;
      const liveBtn = inviteButton('NPC-LIVE-77', 'Taro do Convés');
      liveBtn.click();
      // Dispara segundo clique diretamente no mesmo nó DOM (listener ainda anexado no elemento destacado)
      liveBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const crewMatches = state.crew.filter(c => c.id === 'NPC-LIVE-77');
      const nodes = Object.values(state.txInfra.causalityGraph.nodes);
      return {
        recruitedDead,
        recruitedPoor,
        crewCount: crewMatches.length,
        berriesAfter: state.meta.berries,
        agePreserved: crewMatches[0] && crewMatches[0].age === 22 && crewMatches[0].lockedAge === 22,
        hasCause: nodes.some(n => n.type === 'CREW_RECRUITED')
      };
    })()`);
    assert.equal(res.recruitedDead, false, 'Candidato morto não pode ser recrutado');
    assert.equal(res.recruitedPoor, false, 'Recrutamento sem berries deve ser bloqueado');
    assert.equal(res.crewCount, 1, 'Duplo clique não pode recrutar 2x');
    // Quem é do bando pode agir por conta própria na mesma cena (sorteado): a gorjeta e a aposta perdida deixam um pouco
    // menos, e a aposta ganha deixa 200 a mais (CREW_ACT_TUNING.betBerries). Cobrança dobrada deixaria perto de 4.000.
    assert.ok(res.berriesAfter <= 12200 && res.berriesAfter > 11000, 'Deve descontar 8.000 berries apenas 1x: ' + res.berriesAfter);
    assert.equal(res.agePreserved, true, 'Idade do recrutado deve ser preservada e travada');
    assert.equal(res.hasCause, true);
  });

  await test('B4. .bm-buy-btn compra no Mercado Negro transacionalmente, sincroniza inventário e impede compra dupla', async () => {
    const res = await cdp.eval(`(() => {
      state.atBlackMarket = true;
      state.blackMarketLots = [
        { id: 'LOT-TEST-1', item: 'Aço Estelar', kind: 'Relíquia', price: 15000, note: 'Metal raro' }
      ];
      // Sem berries suficientes
      state.meta.berries = 2000;
      jumpToTab('local');
      const poorBtn = document.querySelector('.bm-buy-btn[data-lot="LOT-TEST-1"]');
      const disabledWhenPoor = !!(poorBtn && poorBtn.disabled);
      if (poorBtn) {
        poorBtn.disabled = false; // tenta forçar clique mesmo sem saldo -> regra deve barrar!
        poorBtn.click();
      }
      const boughtPoor = state.shipInventory.some(i => i.item === 'Aço Estelar');

      // Com berries suficientes + duplo clique no mesmo botão
      state.meta.berries = 50000;
      renderLocalV2();
      const btn = document.querySelector('.bm-buy-btn[data-lot="LOT-TEST-1"]');
      btn.click();
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const matches = state.shipInventory.filter(i => i.item === 'Aço Estelar');
      const nodes = Object.values(state.txInfra.causalityGraph.nodes);
      return {
        disabledWhenPoor,
        boughtPoor,
        matchesLen: matches.length,
        berriesAfter: state.meta.berries,
        hasCause: nodes.some(n => n.type === 'BLACK_MARKET_PURCHASE')
      };
    })()`);
    assert.equal(res.disabledWhenPoor, true);
    assert.equal(res.boughtPoor, false, 'Regra deve barrar compra sem berries mesmo se disabled for removido');
    assert.equal(res.matchesLen, 1, 'Duplo clique não pode comprar 2x');
    assert.equal(res.berriesAfter, 35000);
    assert.equal(res.hasCause, true);
  });

  await test('B5. #btn-take-loan, .pr-btn, #btn-mh-bribe, #btn-mh-hide, e #btn-sv-resupply são 100% transacionais; o clima do painel é só leitura', async () => {
    const res = await cdp.eval(`(() => {
      state.atBlackMarket = true;
      state.prisonersList = [{ id: 'PR-TEST-1', name: 'Espião do Porto', role: 'Informante', status: 'Detido' }];
      state.marineHeat = { level: 3, label: 'Patrulha Dupla', patrolAlert: 'Alto', lastIncident: 'Teste', log: [] };
      state.meta.supplies = 40;
      state.meta.berries = 50000;
      renderLocalV2();
      tripSubTab = 'lavender';
      renderTripulacaoV2();

      const tx0 = window.UVP_TRANSACTION_ENGINE.getStats().committed;

      // 1) Empréstimo clandestino (+20.000 B$)
      const bPreLoan = state.meta.berries;
      document.getElementById('btn-take-loan').click();
      const loanOk = state.meta.berries === bPreLoan + 20000 && state.debts.length >= 1;

      // 2) Interrogar prisioneiro (.pr-btn)
      const prBtn = document.querySelector('.pr-btn[data-pr="PR-TEST-1"][data-act="interrogar"]');
      if (prBtn) prBtn.click();
      const prOk = state.prisonersList.some(p => p.id === 'PR-TEST-1' && p.status.includes('Interrogado'));

      // 3) Suborno da Marinha (-5.000 B$, -1 nível)
      const lvlBeforeBribe = state.marineHeat.level;
      const bBeforeBribe = state.meta.berries;
      document.getElementById('btn-mh-bribe').click();
      const bribeOk = state.marineHeat.level === lvlBeforeBribe - 1 && state.meta.berries === bBeforeBribe - 5000;

      // 4) Evasão discreta da Marinha (-4% suprimentos, -1 nível)
      const lvlBeforeHide = state.marineHeat.level;
      document.getElementById('btn-mh-hide').click();
      const hideOk = state.marineHeat.level === lvlBeforeHide - 1;

      // 5) Reabastecimento completo pelo preço do dia no porto (economia viva): cobra o orçamento e
      // enche até onde o estoque do porto deixa.
      const bBeforeResup = state.meta.berries;
      const supBefore = state.meta.supplies;
      const quotes = ['water', 'supplies'].map(k => window.UVP_ECON_ENGINE.provisionQuote(k, true));
      const quoteCost = quotes.reduce((a, q) => a + q.cost, 0);
      document.getElementById('btn-sv-resupply').click();
      const resupOk = quoteCost > 0 && state.meta.supplies === Math.min(100, supBefore + quotes[1].gainPct) && state.meta.berries === bBeforeResup - quoteCost;

      // 6) Clima do painel: sem botão de sorteio (Pacote V); o texto é a frente do dia e escrever nele não muda nada.
      const wBefore = state.survivalState.weather;
      state.survivalState.weather = 'Tempestade Ciclônica';
      const svDayOk = !document.getElementById('btn-sv-day') && state.survivalState.weather === wBefore && state.weather === wBefore && !!document.getElementById('sv-forecast');

      const nodeTypes = new Set(Object.values(state.txInfra.causalityGraph.nodes).map(n => n.type));
      return {
        loanOk, prOk, bribeOk, hideOk, resupOk, svDayOk,
        txDelta: window.UVP_TRANSACTION_ENGINE.getStats().committed - tx0,
        causesOk: ['CLANDESTINE_LOAN', 'PRISONER_ACTION', 'MARINE_BRIBE', 'MARINE_EVASION', 'PORT_RESUPPLY'].every(t => nodeTypes.has(t)),
        integrity: window.UVP_CAUSALITY_ENGINE.verifyIntegrity().ok
      };
    })()`);
    assert.equal(res.loanOk, true);
    assert.equal(res.prOk, true);
    assert.equal(res.bribeOk, true);
    assert.equal(res.hideOk, true);
    assert.equal(res.resupOk, true);
    assert.equal(res.svDayOk, true);
    assert.ok(res.txDelta >= 5);
    assert.equal(res.causesOk, true);
    assert.equal(res.integrity, true);
  });

  await test('B6. #import-json-file rejeita JSON inválido sem corromper estado e importa JSON válido com snapshot + re-hidratação + travas canônicas', async () => {
    const res = await cdp.eval(`(async () => {
      const inp = document.getElementById('import-json-file');
      const beforeCaptain = state.meta.captainName;
      const beforeBerries = state.meta.berries;

      // 1) Enviar arquivo inválido -> estado não pode mudar
      const badDt = new DataTransfer();
      badDt.items.add(new File(['{"corrompido": true'], 'bad.json', { type: 'application/json' }));
      inp.files = badDt.files;
      inp.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 150));
      const untouchedAfterBad = state.meta.captainName === beforeCaptain && state.meta.berries === beforeBerries;

      // 2) Enviar save válido (simulando save antigo sem txInfra + tentativa de violação de trava + casco divergente)
      const exported = JSON.parse(JSON.stringify(state));
      exported.meta.captainName = 'Capitão Importado';
      exported.meta.berries = 777777;
      exported.meta.hull = 81;
      exported.shipParts.casco = 50; // divergência proposital: save antigo com duas cópias do casco
      delete exported.txInfra;
      delete exported.uvpSlices; // save antigo: ainda sem dono único das fatias (UVP_SLICES)
      exported.locks.grandLineLockedUntilReady = true; // tentativa de burlar trava canônica
      const payload = JSON.stringify(exported);

      const goodDt = new DataTransfer();
      goodDt.items.add(new File([payload], 'valid-save.json', { type: 'application/json' }));
      inp.files = goodDt.files;
      inp.dispatchEvent(new Event('change'));
      await new Promise(r => setTimeout(r, 250));

      const nodes = Object.values((state.txInfra && state.txInfra.causalityGraph && state.txInfra.causalityGraph.nodes) || {});
      return {
        untouchedAfterBad,
        captain: state.meta.captainName,
        berries: state.meta.berries,
        locksCount: Object.keys(state.locks || {}).length,
        grandLineLockPreserved: state.locks.grandLineLockedUntilReady === false,
        agesLocked: ensureTimeControl().agesLocked === true,
        hullSynced: state.shipParts.casco === 81 && state.enginesV6.craft.wear.hull === 81,
        hasSaveImportedCause: nodes.some(n => n.type === 'SAVE_IMPORTED'),
        integrity: window.UVP_CAUSALITY_ENGINE.verifyIntegrity().ok
      };
    })()`);
    assert.equal(res.untouchedAfterBad, true, 'JSON inválido não pode corromper estado');
    assert.equal(res.captain, 'Capitão Importado');
    assert.equal(res.berries, 777777);
    assert.equal(res.locksCount, EXPECTED_CANON_LOCKS);
    assert.equal(res.grandLineLockPreserved, true, 'Trava canônica grandLineLockedUntilReady=false deve ser preservada');
    assert.equal(res.agesLocked, true);
    assert.equal(res.hullSynced, true, 'save antigo: meta.hull vira o casco único (dono enginesV6.craft.wear.hull) e os espelhos leem dele');
    assert.equal(res.hasSaveImportedCause, true);
    assert.equal(res.integrity, true);
  });

  await test('B7. Zero exceções JS não tratadas durante toda a bateria interativa do Bloco 2', () => {
    assert.equal(exceptions.length, 0, `Exceções no navegador: ${exceptions.join(' | ')}`);
  });
} finally {
  cdp.close();
  proc.kill('SIGTERM');
}

const failed = results.filter(r => !r.ok);
console.log(`\nBLOCO 2 RESULTADO: ${results.length - failed.length}/${results.length} aprovados.`);
if (failed.length > 0) process.exit(1);
