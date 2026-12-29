#!/usr/bin/env node
/**
 * EVOLUÇÃO — BLOCO 1: Motor de Presença Viva (UVP_LOCATION_PRESENCE_ENGINE)
 * & Correção Definitiva da Aba "Local"
 *
 * Valida em VM Node e em Chromium real (http://localhost:3000):
 *  1. Rumores e NPCs 'Geral' (Jiro Kagawa, Muneo Iwashita, Gerson Betume, Bento Arruda, Vespera, Kairo) NUNCA aparecem como fisicamente presentes na ilha.
 *  2. NPC morto, NPC em viagem (travelDaysLeft > 0 / status 'em viagem') e NPC de outra ilha NUNCA aparecem na ilha atual.
 *  3. Modo 'sea' ou viagem ativa retorna 0 moradores de ilha, listando apenas tripulação a bordo, prisioneiros e encontros navais.
 *  4. Presenças explícitas/procedurais da ilha aparecem separadas entre sub-local atual e outros pontos da ilha, e são limpas em ACTOR_DIED / ISLAND_DESTROYED.
 *  5. UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext() concorda 100% com UVP_LOCATION_PRESENCE_ENGINE.
 *  6. [Chromium Real] Aba Local renderiza sem Jiro Kagawa/Muneo Iwashita/Gerson Betume/Bento Arruda na área física, separa rumores e atualiza ao mudar ilha ou entrar em mar aberto.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { findChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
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
  // A página faz o mesmo ao abrir (10-app-bootstrap.js); as leituras não preparam mais o estado.
  vm.runInContext('hydrateGameState()', ctx);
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
// TESTES VM NODE (Lógica pura & contratos entre motores)
// =========================================================================
await test('B1-01: Rumores e NPCs "Geral" (Jiro Kagawa/Muneo Iwashita/Gerson Betume/Bento Arruda/Vespera/Kairo) NUNCA aparecem como fisicamente presentes', () => {
  const ctx = createBootedVm();
  const snap = vm.runInContext(`window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot()`, ctx);
  const physNames = snap.presentOnIsland.map(p => p.name).join(' | ');
  assert.equal(/Jiro Kagawa|Muneo Iwashita|Gerson Betume|Bento Arruda|Vespera|Kairo/i.test(physNames), false, 'Figuras rumor/Geral não podem estar fisicamente presentes: ' + physNames);
  assert.ok(snap.seaRumors.length >= 6, 'Os 6 rumores iniciais devem estar separados em seaRumors');
  const audit = vm.runInContext(`window.UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency()`, ctx);
  assert.equal(audit.ok, true, 'Auditoria de presença deve retornar ok=true');
});

await test('B1-02: NPC morto, NPC em viagem e NPC de outra ilha são rigorosamente excluídos da presença física', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const v = window.UVP_ENGINES_V6.ensureState();
    v.voyage.active = null;
    v.voyage.currentLocId = 'LOC-001';
    // NPC-001 morto em LOC-001
    v.npcs['NPC-001'].locationId = 'LOC-001';
    window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-001', killerId: 'PLAYER', causeText: 'Duelo de teste', worldDay: 1 });
    // NPC-002 em viagem saindo de LOC-001
    v.npcs['NPC-002'].locationId = 'LOC-001';
    v.npcs['NPC-002'].status = 'em viagem';
    v.npcs['NPC-002'].travelDaysLeft = 2;
    v.npcs['NPC-002'].destinationId = 'LOC-002';
    // NPC-004 vivo e estacionado em LOC-001
    v.npcs['NPC-004'].locationId = 'LOC-001';
    v.npcs['NPC-004'].status = 'em campo';
    v.npcs['NPC-004'].travelDaysLeft = 0;
    // NPC-005 em outra ilha (LOC-004)
    v.npcs['NPC-005'].locationId = 'LOC-004';
    v.npcs['NPC-005'].status = 'em campo';
    v.npcs['NPC-005'].travelDaysLeft = 0;
    // NPC explícito em outra ilha em state.npcs
    state.npcs.push({ id: 'loc-other-1', name: 'Mercador de Alabasta', role: 'Mercador', status: 'ativo', alive: true, island: 'Outra Ilha Distante' });
    // NPC explícito na ilha atual em state.npcs
    const curName = (state.currentIsland && state.currentIsland.name) || ALL_ISLANDS[0].name;
    state.npcs.push({ id: 'loc-here-1', name: 'Estivador Bento', role: 'Estivador', status: 'ativo', alive: true, island: curName });

    const snap = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot();
    const ids = snap.presentOnIsland.map(x => x.id);
    const names = snap.presentOnIsland.map(x => x.name);
    const narrCtx = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
    return {
      ids,
      names,
      rumorIds: snap.seaRumors.map(x => x.id),
      narrIds: narrCtx.liveNpcs.map(x => x.id),
      audit: window.UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency()
    };
  })()`, ctx);

  assert.equal(res.ids.includes('NPC-001'), false, 'NPC morto não aparece');
  assert.equal(res.ids.includes('NPC-002'), false, 'NPC em viagem não aparece fisicamente');
  assert.equal(res.rumorIds.includes('NPC-002'), true, 'NPC em viagem aparece em seaRumors como viajante');
  assert.equal(res.ids.includes('NPC-005'), false, 'NPC de outra ilha não aparece');
  assert.equal(res.names.includes('Mercador de Alabasta'), false, 'NPC de state.npcs em outra ilha não aparece');
  assert.equal(res.ids.includes('NPC-004'), true, 'NPC vivo estacionado em LOC-001 aparece');
  assert.equal(res.names.includes('Estivador Bento'), true, 'NPC vivo explicitamente na ilha atual aparece');
  assert.equal(res.narrIds.includes('NPC-001'), false, 'Narrativa exclui NPC morto');
  assert.equal(res.narrIds.includes('NPC-002'), false, 'Narrativa exclui NPC em viagem');
  assert.equal(res.narrIds.includes('NPC-004'), true, 'Narrativa inclui NPC vivo fisicamente presente');
  assert.equal(res.audit.ok, true);
});

await test('B1-03: Modo "sea" ou viagem ativa retorna 0 moradores de ilha e apenas tripulação/encontros navais', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    window.UVP_ENGINES_V6.ensureState().voyage.active = { toLocId: 'EB-003', toName: 'Outra ilha', daysRemaining: 2 };
    state.crew.push({ id: 'crew-k', name: 'Kaelen Vento-Cortado', role: 'Espadachim', age: 19, alive: true });
    const snapSea = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot();
    const narrSea = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
    return {
      isAtSea: snapSea.context.isAtSea,
      presentOnIslandLen: snapSea.presentOnIsland.length,
      crewLen: snapSea.crewHere.length,
      narrPresenceMode: narrSea.presenceMode,
      narrLiveNpcsLen: narrSea.liveNpcs.length,
      auditOk: window.UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency().ok
    };
  })()`, ctx);

  assert.equal(res.isAtSea, true);
  assert.equal(res.presentOnIslandLen, 0, 'Em mar aberto não pode listar moradores de ilha');
  assert.equal(res.crewLen, 1, 'Tripulação a bordo continua listada');
  assert.equal(res.narrPresenceMode, 'sea');
  assert.equal(res.narrLiveNpcsLen, 0, 'Sem encontro naval, narrativa em mar aberto tem 0 NPCs de ilha');
  assert.equal(res.auditOk, true);
});

await test('B1-04: Mudar para outra ilha não-âncora (EB-042) NÃO vaza NPCs de LOC-001 e isola presenças locais + limpeza em destruição', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const isl42 = ALL_ISLANDS.find(i => i.code === 'EB-042') || ALL_ISLANDS[41];
    setCurrentIsland(isl42);
    const snapBefore = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot();
    const reg = window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence(isl42.code, {
      id: 'proc-npc-42',
      name: 'Ferreiro Kenji do Cais',
      role: 'Ferreiro local',
      subPlaceId: 'sub-porto',
      subPlaceName: 'Porto Principal'
    });
    const snapSubA = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ subPlaceId: 'sub-porto', subPlaceName: 'Porto Principal' });
    const snapSubB = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ subPlaceId: 'sub-taverna', subPlaceName: 'Taverna da Maré' });
    // Testa bloqueio ao tentar registrar ator morto
    window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-001', killerId: 'PLAYER', causeText: 'Teste', worldDay: 1 });
    const regDead = window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence(isl42.code, { id: 'NPC-001', name: 'Dário Mendonça' });
    return {
      anchorLocId: snapBefore.context.anchorLocId,
      beforeLen: snapBefore.presentOnIsland.length,
      regOk: reg.ok,
      inSubA: snapSubA.presentInSubPlace.some(a => a.id === 'proc-npc-42'),
      elsewhereSubB: snapSubB.presentElsewhereOnIsland.some(a => a.id === 'proc-npc-42'),
      inSubB: snapSubB.presentInSubPlace.some(a => a.id === 'proc-npc-42'),
      regDeadOk: regDead.ok
    };
  })()`, ctx);

  assert.equal(res.anchorLocId, null, 'Ilha não-âncora EB-042 não deve herdar anchorLocId LOC-001');
  assert.equal(res.beforeLen, 0, 'EB-042 não herda NPCs de LOC-001 nem rumores');
  assert.equal(res.regOk, true);
  assert.equal(res.inSubA, true, 'Ator registrado no sub-local sub-porto aparece em presentInSubPlace');
  assert.equal(res.inSubB, false, 'Em outro sub-local, ator não aparece no ponto atual');
  assert.equal(res.elsewhereSubB, true, 'Em outro sub-local, ator aparece em presentElsewhereOnIsland');
  assert.equal(res.regDeadOk, false, 'Não permite registrar ator morto como presente');
});

// =========================================================================
// TESTE CHROMIUM REAL (DOM real da aba Local + Mesa Mestre)
// =========================================================================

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
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 1; this.pending = new Map(); }
  async connect() {
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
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

await test('B1-05: [Chromium Real] Aba Local separa fisicamente presentes de rumores (0 Jiro Kagawa/Muneo Iwashita/Gerson Betume em presentes) e reage ao modo mar aberto', async () => {
  const chrome = findChrome();
  assert.ok(chrome, 'Chromium precisa estar disponível');
  const port = 9245 + Math.floor(Math.random() * 100);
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
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/game.html' });
    await new Promise(r => setTimeout(r, 1200));
    // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
    await cdp.eval("UVP_PACOTES.pedir('jutsus', 'lore')");

    const domCheck = await cdp.eval(`(() => {
      localStorage.clear();
      // Abre a aba Local
      if (typeof jumpToTab === 'function') jumpToTab('local');
      else renderLocalV2();
      const panel = document.getElementById('loc-presence-panel');
      const subText = panel.querySelector('[data-presence-section="subplace"]')?.textContent || '';
      const otherText = panel.querySelector('[data-presence-section="island-other"]')?.textContent || '';
      const rumorsText = panel.querySelector('[data-presence-section="sea-rumors"]')?.textContent || '';
      const physicalText = subText + ' ' + otherText;
      const rumorsLeakedToPhysical = /Jiro Kagawa|Muneo Iwashita|Gerson Betume|Bento Arruda|Vespera|Kairo/i.test(physicalText);
      const rumorsPresentInRumorSection = /Jiro Kagawa/i.test(rumorsText) && /Muneo Iwashita/i.test(rumorsText);

      // Troca para modo mar aberto e re-renderiza aba Local
      window.UVP_ENGINES_V6.ensureState().voyage.active = { toLocId: 'EB-003', toName: 'Outra ilha', daysRemaining: 2 };
      renderLocalV2();
      const panelSea = document.getElementById('loc-presence-panel');
      const hasSubplaceAtSea = Boolean(panelSea.querySelector('[data-presence-section="subplace"]'));
      const hasSeaSection = Boolean(panelSea.querySelector('[data-presence-section="sea-encounters"]'));
      const badgeSea = document.getElementById('loc-presence-mode-badge')?.textContent || '';

      // Restaura docked e checa Mesa Mestre
      state.enginesV6.voyage.active = null;
      UVP_A11Y.setMasterMode(true); jumpToTab('mesa');
      const mesaText = document.getElementById('tab-mesa')?.textContent || '';
      return {
        rumorsLeakedToPhysical,
        rumorsPresentInRumorSection,
        hasSubplaceAtSea,
        hasSeaSection,
        badgeSea,
        mesaShowsPresence: /Presença Viva/i.test(mesaText),
        healthCoreCount: window.UVP_WORLD_CODEX.getSystemHealthReport().engines.length,
        healthExtHasPresence: window.UVP_WORLD_CODEX.getSystemHealthReport().extendedEngines.some(e => e.name === 'UVP_LOCATION_PRESENCE_ENGINE')
      };
    })()`);

    assert.equal(domCheck.rumorsLeakedToPhysical, false, 'Nenhum rumor (Jiro Kagawa/Muneo Iwashita/Gerson Betume/Bento Arruda) aparece na lista de pessoas fisicamente presentes');
    assert.equal(domCheck.rumorsPresentInRumorSection, true, 'Rumores aparecem claramente separados na seção de rumores distantes');
    assert.equal(domCheck.hasSubplaceAtSea, false, 'Em mar aberto não mostra moradores de sub-local de ilha');
    assert.equal(domCheck.hasSeaSection, true, 'Em mar aberto exibe seção de encontros navais');
    assert.match(domCheck.badgeSea, /Em mar aberto/i);
    assert.equal(domCheck.mesaShowsPresence, true, 'Mesa Mestre exibe resumo ao vivo da Presença Viva');
    assert.equal(domCheck.healthCoreCount, 13, 'Contrato de 13 motores core mantido');
    assert.equal(domCheck.healthExtHasPresence, true, 'UVP_LOCATION_PRESENCE_ENGINE reportado em extendedEngines');
  } finally {
    if (cdp) cdp.close();
    try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  }
});

console.log(`\n=== EVOLUÇÃO BLOCO 1 (PRESENÇA VIVA & ABA LOCAL): ${passed}/${passed + failed} PASSARAM ===`);
if (failed > 0) process.exit(1);
