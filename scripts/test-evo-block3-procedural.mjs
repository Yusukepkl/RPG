#!/usr/bin/env node
/**
 * EVOLUÇÃO — BLOCO 3: Trava de Ordem SOMENTE nos 3 Primeiros + Motor Procedural Completo (UVP_PROCEDURAL_ENGINE)
 *
 * Valida em VM Node e em Chromium real (http://localhost:3000):
 *  1. Trava de ordem de tripulação aplica-se SOMENTE aos 3 primeiros (1º Kaelen -> 2º Tavio -> 3º Sora);
 *     bloqueia Tavio/Sora/Mina/aleatório antes dos 3 primeiros e libera QUALQUER ordem (incluindo Mina Forja-Fina 19a e candidatos procedurais) a partir da vaga #4 até #12, respeitando maxCombatants=4 e idades travadas.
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

await test('B3-01: Trava de ordem SOMENTE nos 3 primeiros (Kaelen -> Tavio -> Sora); #4-#12 livres (incl. Mina sem ordem fixa) + maxCombatants=4 + idades travadas', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const ra = window.UVP_RULES_AUTHORITY;
    const orderLen = state.captainCanon.recruitOrder.length;
    const hasMinaOptional = (state.captainCanon.optionalCanonAllies || []).some(a => /Mina Forja-Fina/i.test(a.name) && a.age === 19 && a.fixedOrder === false);

    // 0 membros: bloqueia Tavio, Sora, Mina e aleatório; libera Kaelen
    const blockTavioAt0 = ra.validateRecruitOrder({ name: 'Tavio Mira-Certa', role: 'Atirador' });
    const blockMinaAt0 = ra.validateRecruitOrder({ name: 'Mina Forja-Fina', role: 'Inventora' });
    const blockRandAt0 = ra.validateRecruitOrder({ name: 'Breno Carpinteiro', role: 'Carpinteiro Naval' });
    const okKaelenAt0 = ra.validateRecruitOrder({ name: 'Kaelen Vento-Cortado', role: 'Espadachim', combatant: true });

    state.crew.push({ id: 'c1', name: 'Kaelen Vento-Cortado', role: 'Espadachim', age: 19, combatant: true });
    const blockSoraAt1 = ra.validateRecruitOrder({ name: 'Sora Maré-Alta', role: 'Navegadora' });
    const okTavioAt1 = ra.validateRecruitOrder({ name: 'Tavio Mira-Certa', role: 'Atirador', combatant: true });

    state.crew.push({ id: 'c2', name: 'Tavio Mira-Certa', role: 'Atirador', age: 18, combatant: true });
    const blockMinaAt2 = ra.validateRecruitOrder({ name: 'Mina Forja-Fina', role: 'Inventora' });
    const okSoraAt2 = ra.validateRecruitOrder({ name: 'Sora Maré-Alta', role: 'Navegadora', combatant: false });

    state.crew.push({ id: 'c3', name: 'Sora Maré-Alta', role: 'Navegadora', age: 20, combatant: false });
    // Agora 3 primeiros concluídos -> #4 pode ser QUALQUER ordem (aleatório ANTES de Mina, ou Mina em #5!)
    const okRandAt3 = ra.validateRecruitOrder({ name: 'Renji da Quilha Brava', role: 'Carpinteiro Naval', combatant: false });
    const okCombat4 = ra.validateRecruitOrder({ name: 'Kuroda Lâmina', role: 'Especialista de Combate', combatant: true });
    state.crew.push({ id: 'c4', name: 'Kuroda Lâmina', role: 'Especialista de Combate', age: 22, combatant: true });
    // Agora já temos 4 combatentes (Capitão + Kaelen + Tavio + Kuroda) -> 5º combatente DEVE ser bloqueado!
    const blockCombat5 = ra.validateRecruitOrder({ name: 'Dante Lutador', role: 'Especialista de Combate', combatant: true });
    // Mas Mina (suporte/Inventora) entra livremente em #5!
    const okMinaAt4 = ra.validateRecruitOrder({ name: 'Mina Forja-Fina', role: 'Inventora', combatant: false });

    // Testa trava de idade em optionalCanonAllies (Mina 19a)
    enforceLockedAges();
    state.captainCanon.optionalCanonAllies[0].age = 45;
    enforceLockedAges();
    const minaAgeAfter = state.captainCanon.optionalCanonAllies[0].age;

    return {
      orderLen, hasMinaOptional,
      blockTavioAt0: blockTavioAt0.ok,
      blockMinaAt0: blockMinaAt0.ok,
      blockRandAt0: blockRandAt0.ok,
      okKaelenAt0: okKaelenAt0.ok,
      blockSoraAt1: blockSoraAt1.ok,
      okTavioAt1: okTavioAt1.ok,
      blockMinaAt2: blockMinaAt2.ok,
      okSoraAt2: okSoraAt2.ok,
      okRandAt3: okRandAt3.ok && okRandAt3.mode === 'free-4-to-12',
      okCombat4: okCombat4.ok,
      blockCombat5: blockCombat5.ok,
      blockCombat5Code: blockCombat5.code,
      okMinaAt4: okMinaAt4.ok,
      minaAgeAfter
    };
  })()`, ctx);

  assert.equal(res.orderLen, 3, 'recruitOrder deve conter exatamente 3 membros travados');
  assert.equal(res.hasMinaOptional, true, 'Mina Forja-Fina (19a) preservada em optionalCanonAllies sem ordem fixa');
  assert.equal(res.blockTavioAt0, false);
  assert.equal(res.blockMinaAt0, false);
  assert.equal(res.blockRandAt0, false);
  assert.equal(res.okKaelenAt0, true);
  assert.equal(res.blockSoraAt1, false);
  assert.equal(res.okTavioAt1, true);
  assert.equal(res.blockMinaAt2, false);
  assert.equal(res.okSoraAt2, true);
  assert.equal(res.okRandAt3, true, 'Vaga #4 deve aceitar recrutamento aleatório/orgânico');
  assert.equal(res.okCombat4, true, '4º combatente total permitido');
  assert.equal(res.blockCombat5, false, '5º combatente bloqueado por maxCombatants=4');
  assert.equal(res.blockCombat5Code, 'LOCK-MAX-COMBATANTS-4');
  assert.equal(res.okMinaAt4, true, 'Mina entra livremente em #5 sem ordem fixa');
  assert.equal(res.minaAgeAfter, 19, 'Idade canônica de Mina (19a) travada por enforceLockedAges');
});

await test('B3-02: UVP_PROCEDURAL_ENGINE gera candidatos (Top-3 -> livre #4-#12), NPCs locais em Presença Viva, encontros (docked/sea), contratos e itens respeitando travas', () => {
  const ctx = createBootedVm();
  const res = vm.runInContext(`(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    // 1. Candidato com crew vazio -> devolve Kaelen (Top-3)
    const c1 = pe.generateCrewCandidate({ salt: 'a1' });
    // Completa Top-3 e gera candidato livre #4 + Mina
    state.crew = [
      { id: 'k1', name: 'Kaelen Vento-Cortado', role: 'Espadachim', age: 19, combatant: true },
      { id: 't2', name: 'Tavio Mira-Certa', role: 'Atirador', age: 18, combatant: true },
      { id: 's3', name: 'Sora Maré-Alta', role: 'Navegadora', age: 20, combatant: false }
    ];
    const c4Free = pe.generateCrewCandidate({ preferMina: false, salt: 'free4' });
    const c5Mina = pe.generateCrewCandidate({ preferMina: true, salt: 'mina5' });

    // 2. NPC local -> registrado automaticamente em UVP_LOCATION_PRESENCE_ENGINE
    const npcRes = pe.generateLocalNpc({ subPlaceId: 'sub-porto', subPlaceName: 'Porto Principal', salt: 'n1' });
    const presAfterNpc = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ subPlaceId: 'sub-porto', subPlaceName: 'Porto Principal' });
    const npcInPresence = presAfterNpc.presentInSubPlace.some(p => p.id === npcRes.npc.id);

    // 3. Contrato contextual + item normal + fruta de leilão clandestino (>= 260M B$)
    const qstRes = pe.generateContract({ salt: 'q1' });
    const itemRes = pe.generateProceduralItem({ salt: 'i1' });
    const fruitRes = pe.generateProceduralItem({ allowBlackMarketFruit: true, salt: 'f1' });
    const hookRes = pe.generateIslandHook({ salt: 'h1' });

    // 4. Modo mar aberto: bloqueia generateLocalNpc, gera encontro naval em UVP_LOCATION_PRESENCE_ENGINE
    state.meta.mode = 'sea';
    const npcAtSea = pe.generateLocalNpc({ salt: 'sea-block' });
    const seaEnc = pe.generateEncounter({ salt: 'sea-enc' });
    const presSea = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot();
    const encInSeaPresence = presSea.seaEncounters.some(e => e.id === seaEnc.encounter.id);
    state.meta.mode = 'docked';

    const audit = pe.auditProceduralIntegrity();
    return {
      c1Name: c1.candidate && c1.candidate.name,
      c1Locked: Boolean(c1.candidate && c1.candidate.orderLocked),
      c4FreeOk: Boolean(c4Free.ok && c4Free.candidate && c4Free.candidate.orderLocked === false && c4Free.candidate.popInspiration),
      c5MinaOk: Boolean(c5Mina.ok && c5Mina.candidate && /Mina Forja-Fina/i.test(c5Mina.candidate.name) && c5Mina.candidate.age === 19),
      npcInPresence,
      qstInQuests: state.quests.some(q => q.id === qstRes.contract.id),
      itemHasBg: Boolean(itemRes.ok && itemRes.item && itemRes.item.popInspiration && itemRes.item.price > 0),
      fruitPriceOk: Boolean(fruitRes.ok && fruitRes.item && fruitRes.item.isFruit && fruitRes.item.price >= 260000000 && fruitRes.item.price <= 5000000000),
      hookOk: Boolean(hookRes.ok && hookRes.hook && hookRes.hook.text),
      npcAtSeaBlocked: npcAtSea.ok === false,
      encInSeaPresence,
      auditOk: audit.ok,
      auditIssues: audit.issues
    };
  })()`, ctx);

  assert.match(res.c1Name || '', /Kaelen/i);
  assert.equal(res.c1Locked, true);
  assert.equal(res.c4FreeOk, true);
  assert.equal(res.c5MinaOk, true);
  assert.equal(res.npcInPresence, true, 'NPC procedural local deve aparecer imediatamente em UVP_LOCATION_PRESENCE_ENGINE');
  assert.equal(res.qstInQuests, true, 'Contrato procedural deve entrar em state.quests');
  assert.equal(res.itemHasBg, true, 'Item procedural deve ter background Anime/HQ e preço válido');
  assert.equal(res.fruitPriceOk, true, 'Fruta rara procedural respeita piso canônico 260M–5B B$');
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
    const stillInProc = (state.proceduralWorld.localNpcs || []).some(n => n.id === npcId);
    const stillInPresence = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.some(p => p.id === npcId);
    const narr = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
    const health = window.UVP_WORLD_CODEX.getSystemHealthReport();
    return {
      stillInProc,
      stillInPresence,
      auditOk: pe.auditProceduralIntegrity().ok,
      narrHasProc: Boolean(narr.proceduralContext && narr.proceduralContext.recruitPhase === 'locked-top3' && narr.proceduralContext.nextRequiredTop3),
      coreCount: health.engines.length,
      extHasProc: (health.extendedEngines || []).some(e => e.name === 'UVP_PROCEDURAL_ENGINE')
    };
  })()`, ctx);

  assert.equal(res.stillInProc, false, 'ACTOR_DIED deve purgar NPC procedural do pool');
  assert.equal(res.stillInPresence, false, 'ACTOR_DIED deve purgar NPC procedural da presença física');
  assert.equal(res.auditOk, true);
  assert.equal(res.narrHasProc, true, 'Narrativa recebe proceduralContext ao vivo');
  assert.equal(res.coreCount, 13, 'Contrato de 13 motores core mantido');
  assert.equal(res.extHasProc, true, 'UVP_PROCEDURAL_ENGINE reportado em extendedEngines');
});

// =========================================================================
// TESTE CHROMIUM REAL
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

await test('B3-04: [Chromium Real] Explorar ponto procedural na aba Local + Mesa Mestre gera entidades reais + Missões/Tripulação refletem Top-3 e #4–#12 livre sem erros JS', async () => {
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

    const check = await cdp.eval(`(() => {
      localStorage.clear();
      // 1. Aba Local -> clicar em Explorar ponto (Procedural)
      jumpToTab('local');
      const beforeCount = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.length;
      const btnExplore = document.getElementById('loc-btn-explore-proc');
      if (btnExplore) btnExplore.click();
      const afterCount = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot().presentOnIsland.length;

      // 2. Aba Missões -> verifica card 4º-12º Ordem Livre
      jumpToTab('missoes');
      const missoesText = document.getElementById('tab-missoes')?.textContent || '';
      const missoesShowsFree4 = /4º–12º Ordem Livre|Vagas #4–#12/i.test(missoesText);

      // 3. Aba Tripulação -> verifica aviso Top 3 travados + #4-#12 livres
      jumpToTab('tripulacao');
      const tripText = document.getElementById('tab-tripulacao')?.textContent || '';
      const tripShowsTop3AndFree = /Ordem travada somente nos 3 primeiros/i.test(tripText) && /#4–#12/i.test(tripText);

      // 4. Mesa Mestre -> gera candidato + contrato pelos botões reais
      jumpToTab('mesa');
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
    assert.equal(check.missoesShowsFree4, true, 'Aba Missões deve destacar vagas #4–#12 livres');
    assert.equal(check.tripShowsTop3AndFree, true, 'Aba Tripulação deve exibir trava somente nos 3 primeiros');
    assert.equal(check.mesaShowsProc, true, 'Mesa Mestre exibe painel ao vivo do Motor Procedural');
    assert.ok(check.generatedTotal >= 3, 'Gerações reais registradas no Motor Procedural: ' + check.generatedTotal);
    assert.equal(check.overflowDesktop, false, 'Zero overflow horizontal em Desktop');
    assert.equal(cdp.errors.length, 0, 'Zero erros JS no Chromium: ' + cdp.errors.join('; '));
  } finally {
    if (cdp) cdp.close();
    try { proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
  }
});

console.log(`\n=== EVOLUÇÃO BLOCO 3 (TRAVA TOP-3 + MOTOR PROCEDURAL): ${passed}/${passed + failed} PASSARAM ===`);
if (failed > 0) process.exit(1);
