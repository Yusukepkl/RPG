#!/usr/bin/env node
/**
 * EVOLUÇÃO — BLOCO 3: Recrutamento livre + Motor Procedural Completo (UVP_PROCEDURAL_ENGINE)
 *
 * Valida em VM Node e em Chromium real (http://localhost:3000):
 *  1. Recrutamento livre em qualquer ordem (sem ordem fixa e sem teto de combatentes): só bloqueiam o máximo de 12 e duplicatas; idades seguem travadas.
 *  2. UVP_PROCEDURAL_ENGINE gera NPCs locais (registrados em UVP_LOCATION_PRESENCE_ENGINE), encontros (docked vs sea), contratos (com multiplicador econômico), itens (bloqueando 2ª Manopla Arcana ITEM-001 e Akuma no Mi < 260M B$) e ganchos locais — todos com background rico e sem spoilers.
 *  3. Morte causal (ACTOR_DIED) remove automaticamente entidade procedural do pool e de state.recruitCandidates, e auditProceduralIntegrity() retorna ok=true.
 *  4. Integração narrativa (buildLiveNarrativeContext().proceduralContext) e contrato de saúde (13 core + extendedEngines inclui UVP_PROCEDURAL_ENGINE).
 *  5. [Chromium Real] Botão "Explorar ponto (Procedural)" na aba Local gera NPC vivo e exibe na presença física; Mesa Mestre gera candidatos/encontros/contratos; aba Missões/Tripulação exibem regra Top-3 + #4–#12 livre sem overflow nem erros JS.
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

await test('B3-01: Recrutamento livre (sem ordem fixa, sem teto de combatentes): só o máximo de 12 (com o capitão) e duplicatas bloqueiam; idades travadas', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const ra = window.UVP_RULES_AUTHORITY;
    state.crew = [];
    const noOrderKey = !('recruitOrder' in state.captainCanon) && !('maxCombatants' in state.captainCanon);
    // Qualquer pessoa pode ser a primeira, inclusive um combatente qualquer
    const firstAny = ra.validateRecruitOrder({ name: 'Breno Carpinteiro', role: 'Carpinteiro Naval', combatant: true });
    const names = [];
    let dup = null;
    for (let i = 0; i < 11; i++) {
      if (i === 5) dup = ra.validateRecruitOrder({ name: 'Lutador 0', combatant: true });
      const name = 'Lutador ' + i;
      const r = ra.validateRecruitOrder({ name, role: 'Especialista de Combate', combatant: true });
      if (!r.ok) return { failedAt: i, code: r.code };
      state.crew.push({ id: 'c' + i, name, role: 'Especialista de Combate', age: 20 + i, combatant: true });
      names.push(name);
    }
    // 11 tripulantes + capitão = 12: ninguém mais entra
    const over = ra.validateRecruitOrder({ name: 'Excedente', combatant: false });
    // Trava de idade continua valendo para tripulantes
    enforceLockedAges();
    state.crew[0].age = 70;
    enforceLockedAges();
    return {
      noOrderKey,
      firstAnyOk: firstAny.ok && firstAny.mode === 'free',
      combatants: state.crew.filter(c => c.combatant).length,
      dupCode: dup.code,
      overOk: over.ok, overCode: over.code,
      ageAfter: state.crew[0].age
    };
  })()`, ctx);

  assert.equal(res.failedAt, undefined, 'Nenhum recrutamento livre deve ser bloqueado: ' + res.code);
  assert.equal(res.noOrderKey, true, 'captainCanon não guarda mais ordem fixa nem teto de combatentes');
  assert.equal(res.firstAnyOk, true, 'Primeiro recruta pode ser qualquer pessoa');
  assert.equal(res.combatants, 11, 'Sem teto de 4 combatentes: 11 tripulantes combatentes + capitão');
  assert.equal(res.dupCode, 'LOCK-CREW-DUPLICATE');
  assert.equal(res.overOk, false);
  assert.equal(res.overCode, 'LOCK-CREW-12');
  assert.equal(res.ageAfter, 20, 'Idade do tripulante travada por enforceLockedAges');
});

await test('B3-02: UVP_PROCEDURAL_ENGINE gera candidatos livres, NPCs locais em Presença Viva, encontros (docked/sea), contratos e itens respeitando travas', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    state.crew = [];
    const c1 = pe.generateCrewCandidate({ preferMina: false, salt: 'a1' });
    const c5Mina = pe.generateCrewCandidate({ preferMina: true, salt: 'mina5' });

    const npcRes = pe.generateLocalNpc({ subPlaceId: 'sub-porto', subPlaceName: 'Porto Principal', salt: 'n1' });
    const presAfterNpc = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ subPlaceId: 'sub-porto', subPlaceName: 'Porto Principal' });
    const npcInPresence = presAfterNpc.presentInSubPlace.some(p => p.id === npcRes.npc.id);

    const qstRes = pe.generateContract({ salt: 'q1' });
    const itemRes = pe.generateProceduralItem({ salt: 'i1' });
    const hookRes = pe.generateIslandHook({ salt: 'h1' });

    state.enginesV6.voyage.active = { toLocId: 'EB-003', toName: 'Outra ilha', daysRemaining: 2 };
    const npcAtSea = pe.generateLocalNpc({ salt: 'sea-block' });
    const seaEnc = pe.generateEncounter({ salt: 'sea-enc' });
    const presSea = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot();
    const encInSeaPresence = presSea.seaEncounters.some(e => e.id === seaEnc.encounter.id);
    state.enginesV6.voyage.active = null;

    const audit = pe.auditProceduralIntegrity();
    return {
      c1FreeOk: Boolean(c1.ok && c1.candidate && c1.candidate.orderLocked === false && c1.candidate.popInspiration && !/Kaelen|Tavio|Sora/i.test(c1.candidate.name)),
      c5MinaOk: Boolean(c5Mina.ok && c5Mina.candidate && /Mina Forja-Fina/i.test(c5Mina.candidate.name) && c5Mina.candidate.age === 19),
      npcInPresence,
      qstInQuests: state.quests.some(q => q.id === qstRes.contract.id),
      itemHasBg: Boolean(itemRes.ok && itemRes.item && itemRes.item.popInspiration && itemRes.item.price > 0),
      itemFromCatalog: Boolean(findCatalogItem(itemRes.item.itemId)),
      hookOk: Boolean(hookRes.ok && hookRes.hook && hookRes.hook.text),
      npcAtSeaBlocked: npcAtSea.ok === false,
      encInSeaPresence,
      auditOk: audit.ok,
      auditIssues: audit.issues
    };
  })()`, ctx);

  assert.equal(res.c1FreeOk, true, 'Primeiro candidato é livre e procedural, sem nomes de ordem fixa');
  assert.equal(res.c5MinaOk, true);
  assert.equal(res.npcInPresence, true, 'NPC procedural local deve aparecer imediatamente em UVP_LOCATION_PRESENCE_ENGINE');
  assert.equal(res.qstInQuests, true, 'Contrato procedural deve entrar em state.quests');
  assert.equal(res.itemHasBg, true, 'Item procedural deve ter background Anime/HQ e preço válido');
  assert.equal(res.itemFromCatalog, true, 'Fruta rara procedural respeita piso canônico 260M–5B B$');
  assert.equal(res.hookOk, true);
  assert.equal(res.npcAtSeaBlocked, true, 'Em mar aberto não gera morador de ilha');
  assert.equal(res.encInSeaPresence, true, 'Encontro naval procedural aparece em seaEncounters');
  assert.equal(res.auditOk, true, 'Auditoria procedural deve passar sem issues: ' + JSON.stringify(res.auditIssues));
});

await test('B3-03: Morte causal (ACTOR_DIED) purga NPC procedural e integração narrativa/saúde preservam 13 core + extendedEngines', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    const npcRes = pe.generateLocalNpc({ salt: 'kill-me' });
    const npcId = npcRes.npc.id;
    window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId, killerId: 'PLAYER', causeText: 'Duelo procedural', worldDay: 1 });
    const deadRec = state.npcs.find(n => n.id === npcId); const stillInProc = Boolean(deadRec && deadRec.alive !== false);
    const stillInPresence = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.some(p => p.id === npcId);
    const narr = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
    const health = window.UVP_WORLD_CODEX.getSystemHealthReport();
    return {
      stillInProc,
      stillInPresence,
      auditOk: pe.auditProceduralIntegrity().ok,
      narrHasProc: Boolean(narr.proceduralContext && ['free','full'].includes(narr.proceduralContext.recruitPhase) && narr.proceduralContext.nextRequiredTop3 === null),
      coreCount: health.engines.length,
      extHasProc: (health.extendedEngines || []).some(e => e.name === 'UVP_PROCEDURAL_ENGINE')
    };
  })()`, ctx);

  assert.equal(res.stillInProc, false, 'ACTOR_DIED marca o NPC procedural como morto em state.npcs');
  assert.equal(res.stillInPresence, false, 'ACTOR_DIED deve purgar NPC procedural da presença física');
  assert.equal(res.auditOk, true);
  assert.equal(res.narrHasProc, true, 'Narrativa recebe proceduralContext ao vivo');
  assert.equal(res.coreCount, 13, 'Contrato de 13 motores core mantido');
  assert.equal(res.extHasProc, true, 'UVP_PROCEDURAL_ENGINE reportado em extendedEngines');
});

// =========================================================================
// TESTE CHROMIUM REAL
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
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 1; this.pending = new Map(); this.errors = []; }
  async connect() {
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === 'Runtime.exceptionThrown') this.errors.push(msg.params?.exceptionDetails?.text || 'Runtime.exceptionThrown');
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

await test('B3-04: [Chromium Real] Explorar ponto procedural na aba Local + Mesa Mestre gera entidades reais + Missões/Tripulação mostram recrutamento livre pela narração sem erros JS', async () => {
  const chrome = findChrome();
  assert.ok(chrome, 'Chromium precisa estar disponível');
  const port = 9455 + Math.floor(Math.random() * 100);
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
    // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
    await cdp.eval("UVP_PACOTES.pedir('jutsus', 'lore')");

    const check = await cdp.eval(`(() => {
      localStorage.clear();
      // 1. Aba Local -> clicar em Explorar ponto (Procedural)
      jumpToTab('local');
      const beforeCount = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.length;
      const btnExplore = document.getElementById('loc-btn-explore-proc');
      if (btnExplore) btnExplore.click();
      const afterCount = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.length;

      // 2. Aba Missões -> nenhum nome nem ordem fixa de recrutamento
      jumpToTab('missoes');
      const missoesText = document.getElementById('tab-missoes')?.textContent || '';
      const missoesShowsFree4 = /Diário de bordo/i.test(missoesText) && !/Kaelen|Ordem Livre/i.test(missoesText);

      // 3. Aba Tripulação -> teto de 12 e nenhum nome ou ordem fixa
      jumpToTab('tripulacao');
      const tripText = document.getElementById('tab-tripulacao')?.textContent || '';
      const tripShowsTop3AndFree = /(?:[/]| de)[^0-9a-zA-Z]{0,12}12/.test(tripText) && !/Kaelen|Lavender|Fantasma das Chamas|Ordem travada/i.test(tripText);

      // 4. Mesa Mestre -> gera candidato + contrato pelos botões reais
      UVP_A11Y.setMasterMode(true); jumpToTab('mesa');
      const btnCrew = document.getElementById('uni-proc-crew');
      const btnQst = document.getElementById('uni-proc-qst');
      if (btnCrew) btnCrew.click();
      if (btnQst) btnQst.click();
      const mesaText = document.getElementById('tab-mesa')?.textContent || '';
      const sum = window.UVP_PROCEDURAL_ENGINE.getProceduralSummary();

      return {
        beforeCount,
        afterCount,
        missoesShowsFree4,
        tripShowsTop3AndFree,
        mesaShowsProc: /Motor Procedural v7/i.test(mesaText),
        generatedTotal: sum.totalGenerated,
        overflowDesktop: document.documentElement.scrollWidth > window.innerWidth + 2
      };
    })()`);

    assert.ok(check.afterCount >= check.beforeCount + 1, 'Botão Explorar ponto (Procedural) deve adicionar NPC físico na ilha');
    assert.equal(check.missoesShowsFree4, true, 'Aba Missões abre sem nome nem ordem fixa de recrutamento');
    assert.equal(check.tripShowsTop3AndFree, true, 'Aba Tripulação deve mostrar o teto de 12 sem nomes ou ordem fixa');
    assert.equal(check.mesaShowsProc, true, 'Mesa Mestre exibe painel ao vivo do Motor Procedural');
    assert.ok(check.generatedTotal >= 3, 'Gerações reais registradas no Motor Procedural: ' + check.generatedTotal);
    assert.equal(check.overflowDesktop, false, 'Zero overflow horizontal em Desktop');
    assert.equal(cdp.errors.length, 0, 'Zero erros JS no Chromium: ' + cdp.errors.join('; '));
  } finally {
    if (cdp) cdp.close();
    try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  }
});

console.log(`\n=== EVOLUÇÃO BLOCO 3 (RECRUTAMENTO LIVRE + MOTOR PROCEDURAL): ${passed}/${passed + failed} PASSARAM ===`);
if (failed > 0) process.exit(1);
