#!/usr/bin/env node
/**
 * Bloco 6 — Bateria E2E Integral de Campanha Completa, Estresse/Concorrência
 * e Certificação Final dos 12 Critérios de Aceitação em Chromium Real + Express Live.
 */
import assert from 'node:assert/strict';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { requireChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const BASE_URL = 'http://localhost:3000';
const CHROME_PATH = requireChrome();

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
    if (res.exceptionDetails) {
      throw new Error('Browser eval exception: ' + JSON.stringify(res.exceptionDetails));
    }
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
  const t0 = Date.now();
  try {
    await fn();
    const ms = Date.now() - t0;
    results.push({ name, ok: true, ms });
    console.log(`PASS [${ms}ms]: ${name}`);
  } catch (err) {
    const ms = Date.now() - t0;
    results.push({ name, ok: false, ms, err });
    console.error(`FAIL [${ms}ms]: ${name}\n  -> ${err.stack || err.message}`);
  }
}

let chrome = null;
try {
  await waitForEndpoint(`${BASE_URL}/game.html`, 10000);
  chrome = await launchChrome();
  const { cdp } = chrome;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  const jsErrors = [];
  const failedLocalHttp = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.method === 'Runtime.exceptionThrown') jsErrors.push(msg.params);
    if (msg.method === 'Network.responseReceived') {
      const r = msg.params.response;
      if (r && r.url && r.url.startsWith(BASE_URL) && r.status >= 400 && !r.url.includes('/api/narrate')) {
        failedLocalHttp.push({ url: r.url, status: r.status });
      }
    }
  });

  async function navigateAndWaitReady(url, useReload = false) {
    const loadPromise = new Promise((resolve) => {
      const h = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.method === 'Page.loadEventFired') { cdp.ws.removeEventListener('message', h); resolve(); }
      };
      cdp.ws.addEventListener('message', h);
    });
    if (useReload) await cdp.send('Page.reload', { ignoreCache: true });
    else await cdp.send('Page.navigate', { url });
    await loadPromise;
    for (let i = 0; i < 60; i++) {
      const ok = await cdp.eval(`Boolean(window.UVP_PERSISTENCE && document.getElementById('tab-jogar'))`);
      if (ok) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await cdp.eval(`window.UVP_PERSISTENCE ? window.UVP_PERSISTENCE.readyPromise : null`);
  }

  // =========================================================================
  // E2E-01: Wrapper React (/) + Serviços Express reais (/api/tts & /api/narrate)
  // =========================================================================
  await test('E2E-01: Wrapper React (/) monta /game.html + /api/tts retorna WAV RIFF + /api/narrate aplica salvaguardas', async () => {
    const rootLoad = new Promise((resolve) => {
      const h = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.method === 'Page.loadEventFired') { cdp.ws.removeEventListener('message', h); resolve(); }
      };
      cdp.ws.addEventListener('message', h);
    });
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await rootLoad;
    const iframeSrc = await cdp.eval(`document.querySelector('iframe')?.getAttribute('src') || ''`);
    assert.equal(iframeSrc, '/game.html', 'App React deve montar iframe apontando para /game.html');

    // TTS real
    const ttsRes = await fetch(`${BASE_URL}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Rumo à Grande Linha!', voice: 'narrator' })
    });
    assert.equal(ttsRes.status, 200);
    const wavBuf = Buffer.from(await ttsRes.arrayBuffer());
    assert.equal(wavBuf.subarray(0, 4).toString('ascii'), 'RIFF', 'TTS deve retornar áudio WAV RIFF válido');

    // Narrate status + bloqueio de authorTruth
    const stRes = await fetch(`${BASE_URL}/api/narrate/status`);
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(typeof stJson.available, 'boolean');
    assert.equal(stJson.mutatesState, false);

    const badRes = await fetch(`${BASE_URL}/api/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sceneTitle: 'Teste',
        location: 'Enseada',
        worldDay: 1,
        authorTruth: 'SEGREDO PROIBIDO'
      })
    });
    assert.equal(badRes.status, 400, '/api/narrate deve rejeitar payload contendo authorTruth');
  });

  // =========================================================================
  // E2E-02: Início Limpo Canônico & Invariantes Preservados
  // =========================================================================
  await test('E2E-02: Início limpo (Dia 1, Cena 0, contadores zerados) e travas canônicas completas + 13/13 motores', async () => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await navigateAndWaitReady(`${BASE_URL}/game.html`);
    const clean = await cdp.eval(`(async () => {
      window.UVP_PERSISTENCE.resetCampaignTransactional();
      await window.UVP_PERSISTENCE.flushIdb();
      const health = window.UVP_WORLD_CODEX.getSystemHealthReport();
      const item001 = window.UVP_EXPANSAO_COLOSSAL.db.items.find(i => i.id === 'ITEM-001');
      const gl013 = ALL_ISLANDS.find(i => i.code === 'GL-013');
      return {
        sceneNumber: state.meta.sceneNumber,
        worldDay: state.worldDay,
        crewCount: state.crew.length,
        sceneArchive: state.sceneArchive.length,
        prisoners: state.prisonersList.length,
        promises: state.promises.length,
        activeEffects: state.activeEffects.length,
        locksCount: Object.keys(state.locks || {}).length,
        grandLineLocked: state.locks.grandLineLockedUntilReady,
        sameWorldNoMultiverse: state.locks.sameWorldNoMultiverse,
        agesLocked: state.timeControl.agesLocked,
        schemaVersion: state.schemaVersion,
        enginesCount: health.engines.length,
        healthOk: health.ok,
        hasHeroBanner: typeof HERO_BANNER_URI === 'string' && HERO_BANNER_URI.startsWith('data:image/'),
        item001Ok: Boolean(item001 && /Manopla/i.test(item001.name || '')),
        gl013Ok: Boolean(gl013)
      };
    })()`);

    assert.equal(clean.sceneNumber, 0);
    assert.equal(clean.worldDay, 1);
    assert.equal(clean.crewCount, 0);
    assert.equal(clean.sceneArchive, 0);
    assert.equal(clean.prisoners, 0);
    assert.equal(clean.promises, 0);
    assert.equal(clean.activeEffects, 0);
    assert.equal(clean.locksCount, EXPECTED_CANON_LOCKS);
    assert.equal(clean.grandLineLocked, false);
    assert.equal(clean.sameWorldNoMultiverse, true);
    assert.equal(clean.agesLocked, true);
    assert.equal(clean.schemaVersion, 4);
    assert.equal(clean.enginesCount, 13);
    assert.equal(clean.healthOk, true);
    assert.equal(clean.hasHeroBanner, true);
    assert.equal(clean.item001Ok, true);
    assert.equal(clean.gl013Ok, true);
  });

  // =========================================================================
  // E2E-03: Criação do Capitão via UI Real + Economia + Viagem + Recursos
  // =========================================================================
  await test('E2E-03: Criação do capitão via UI -> compra real -> viagem ativa consumindo suprimentos e fadiga', async () => {
    const res = await cdp.eval(`(() => {
      const input = document.getElementById('init-cap-only');
      input.value = 'Vesper';
      document.getElementById('btn-start-campaign').click();
      // Concede fundos iniciais para seguro marítimo ORG-001 real
      state.meta.berries = 25000;
      const tradeRes = window.UVP_ECON_ENGINE.buyInsuranceOrg001('LOC-001', 120000);
      // Esta viagem é no navio próprio (passageiro come e bebe do barco que o leva).
      if (!String(state.meta.shipName || '').trim()) state.meta.shipName = 'Maré de Vesper';
      // Inicia viagem marítima real (da ilha atual) e avança 1 dia pela narrativa
      const vStart = window.UVP_VOYAGE_ENGINE.startVoyage(null, 'LOC-012', false);
      const waterBefore = state.survivalState ? state.survivalState.water : 100;
      const suppliesBefore = state.meta.supplies;
      const daysBefore = window.UVP_VOYAGE_ENGINE.getState().active.daysRemaining;
      const waterPerDay = window.UVP_VOYAGE_ENGINE.getState().active.waterPerDay;
      const adv = advanceScene('Manter rumo pela correnteza', 'Vesper ajusta as velas em mar aberto.', {
        engineAction: { type: 'voyage_day' }
      });
      const vAfter = window.UVP_VOYAGE_ENGINE.getState();
      return {
        started: state.started,
        captainName: state.meta.captainName,
        sceneNumber: state.meta.sceneNumber,
        tradeOk: tradeRes && tradeRes.ok,
        berriesAfterTrade: state.meta.berries,
        vStartOk: vStart && vStart.ok,
        advOk: adv && adv.ok,
        daysBefore,
        daysAfter: vAfter.active ? vAfter.active.daysRemaining : 0,
        seaDayAdvanced: vAfter.active && vAfter.active.lastSeaDay ? vAfter.active.lastSeaDay.advanced : null,
        waterBefore,
        waterAfter: state.survivalState ? state.survivalState.water : 100,
        waterPerDay,
        rainWater: vAfter.active && vAfter.active.lastSeaDay ? (WEATHER_KINDS[vAfter.active.lastSeaDay.weather] || {}).water || 0 : 0,
        suppliesBefore,
        suppliesAfter: state.meta.supplies
      };
    })()`);

    assert.equal(res.started, true);
    assert.equal(res.captainName, 'Vesper');
    assert.equal(res.sceneNumber, 2);
    assert.equal(res.tradeOk, true);
    assert.ok(res.berriesAfterTrade < 25000, 'Compra real deve debitar berries');
    assert.equal(res.vStartOk, true);
    assert.equal(res.advOk, true);
    // Um dia de mar só (sem duplicação); o quanto ele rende vem da frente de tempo do trecho (Pacote V).
    assert.ok(typeof res.seaDayAdvanced === 'number' && res.seaDayAdvanced > 0, 'O dia de mar registra quanto rendeu');
    assert.equal(res.daysAfter, Number((res.daysBefore - res.seaDayAdvanced).toFixed(2)), 'Viagem deve avançar exatamente 1 dia de mar sem duplicação');
    // O dia de mar tira a água do dia (e a cena gasta mais um pouco); chuva no trecho devolve até 6.
    // Com chuva, o saldo pode ficar igual ou subir: o que se confere é que o consumo do dia foi descontado.
    assert.ok(res.waterPerDay > 0, 'Viagem tem consumo de água por dia');
    assert.ok(res.waterAfter <= Math.min(100, res.waterBefore - res.waterPerDay + res.rainWater), 'Viagem deve consumir água real em survivalState (descontada a chuva do dia)');
    assert.ok(res.suppliesAfter < res.suppliesBefore, 'Viagem deve consumir suprimentos reais em state.meta.supplies');
  });

  // =========================================================================
  // E2E-04: Combate Real, Ferimento Permanente e Morte Causal Propagada em TODOS os Módulos
  // =========================================================================
  await test('E2E-04: Combate real -> ferimento permanente -> morte causal de NPC-001 propagada em todos os motores e excluída da narrativa', async () => {
    const res = await cdp.eval(`(() => {
      // Conclui travessia e posiciona NPC-001 e NPC-002 em LOC-001
      state.enginesV6.voyage.active = null;
      state.enginesV6.voyage.currentLocId = 'LOC-001';
      state.enginesV6.npcs['NPC-001'].locationId = 'LOC-001';
      state.enginesV6.npcs['NPC-002'].locationId = 'LOC-001';

      // Combate real contra NPC-001 com técnica TEC-001
      const hpBefore = window.UVP_COMBAT_RESOLVER.getActorVitals('NPC-001').hp;
      const turn = window.UVP_COMBAT_RESOLVER.resolveTurn({
        attackerId: 'PLAYER',
        defenderId: 'NPC-001',
        techniqueId: 'TEC-001',
        worldDay: state.worldDay
      });
      const hpAfter = window.UVP_COMBAT_RESOLVER.getActorVitals('NPC-001').hp;

      // Registra ferimento permanente real
      addInjury('Capitão', 'Corte profundo no antebraço direito', { part: 'braço', severity: 'permanente' });

      // Executa morte causal de NPC-001
      const death = window.UVP_CAUSALITY_ENGINE.executeNpcDeath({
        npcId: 'NPC-001',
        killerId: 'PLAYER',
        causeText: 'Derrotado em duelo decisivo no cais',
        worldDay: state.worldDay
      });

      // Executa stepDay do NPC Brain (NPC-001 morto NÃO pode reviver nem viajar) e valida regra de bloqueio
      const locAtDeath = state.enginesV6.npcs['NPC-001'].locationId;
      window.UVP_NPC_BRAIN.stepDay(state.worldDay + 1);
      const npcAfterStep = window.UVP_NPC_BRAIN.getAgent('NPC-001');
      const stayedDeadAndStill = Boolean(npcAfterStep && npcAfterStep.status === 'morto' && npcAfterStep.locationId === locAtDeath);
      const gateDead = window.UVP_RULES_AUTHORITY.validateAction('Recrutar NPC-001', { actorId: 'NPC-001' });

      // Garante NPC-002 vivo e estacionado em LOC-001 (sem viagem pendente do stepDay anterior) para confirmar contraste vivo vs morto
      state.enginesV6.npcs['NPC-002'].locationId = 'LOC-001';
      state.enginesV6.npcs['NPC-002'].status = 'em campo';
      state.enginesV6.npcs['NPC-002'].travelDaysLeft = 0;
      state.enginesV6.npcs['NPC-002'].destinationId = null;

      // Gera próxima cena e inspeciona contexto vivo + texto público
      const next = advanceScene('Avaliar consequências do duelo', 'Vesper enfaixa o braço no cais.');
      const ctx = window.UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext();
      const sceneBlob = JSON.stringify(state.currentScene.paragraphs) + JSON.stringify(state.currentScene.options);

      return {
        turnOk: turn && turn.ok,
        hpBefore,
        hpAfter,
        deathOk: death && death.ok,
        isDeadSync: window.UVP_WORLD_SYNC.isActorDead('NPC-001'),
        npcBrainStatus: state.enginesV6.npcs['NPC-001'].status,
        stayedDeadAndStill,
        gateDeadAllowed: gateDead.allowed,
        gateDeadRule: gateDead.blockedByRule,
        nextOk: next && next.ok,
        npc001InLiveNpcs: ctx.liveNpcs.some(n => n.id === 'NPC-001'),
        npc002InLiveNpcs: ctx.liveNpcs.some(n => n.id === 'NPC-002'),
        injuryInNarrative: sceneBlob.includes('Corte profundo no antebraço direito'),
        hasAuthorTruthLeak: /authorTruth|trueVersion/i.test(sceneBlob),
        hasExclLeak: /\\b1522\\b|\\bCM\\b|timeskip|multiverso/i.test(sceneBlob)
      };
    })()`);

    assert.equal(res.turnOk, true);
    assert.ok(res.hpAfter < res.hpBefore, 'Combate deve reduzir HP real do alvo');
    assert.equal(res.deathOk, true);
    assert.equal(res.isDeadSync, true, 'UVP_WORLD_SYNC deve marcar NPC-001 morto');
    assert.equal(res.npcBrainStatus, 'morto', 'UVP_NPC_BRAIN deve sincronizar status morto');
    assert.equal(res.stayedDeadAndStill, true, 'NPC morto não revive nem se move após stepDay');
    assert.equal(res.gateDeadAllowed, false, 'UVP_RULES_AUTHORITY deve bloquear ações com ator morto');
    assert.equal(res.gateDeadRule, 'CAUSALITY-ACTOR-DEAD');
    assert.equal(res.nextOk, true);
    assert.equal(res.npc001InLiveNpcs, false, 'NPC morto jamais aparece em liveNpcs');
    assert.equal(res.npc002InLiveNpcs, true, 'NPC vivo no mesmo local permanece em liveNpcs');
    assert.equal(res.injuryInNarrative, true, 'Ferimento permanente real refletido na cena');
    assert.equal(res.hasAuthorTruthLeak, false, 'Zero vazamento de authorTruth');
    assert.equal(res.hasExclLeak, false, 'Zero regressão de exclusões EXCL-*');
  });

  // =========================================================================
  // E2E-05: Mistério (Anti-Spoiler), Reputação Local vs Global & Concorrência/Estresse
  // =========================================================================
  await test('E2E-05: Pista de mistério anti-spoiler, reputação local/global e estresse de 30 operações com idempotência e rollback', async () => {
    const res = await cdp.eval(`(() => {
      const clueRes = window.UVP_MYSTERY_ENGINE.collectClue('MYS-001', 'Pista encontrada no diário de bordo do cais');
      const pubMys = window.UVP_MYSTERY_ENGINE.getPublicMysteryView('MYS-001');
      const repBefore = window.UVP_SOCIAL_MEMORY.getReputationView('LOC-001');
      window.UVP_SOCIAL_MEMORY.logSocialEvent({
        kind: 'favor',
        locationId: 'LOC-001',
        actorId: 'NPC-002',
        weight: 18,
        witnessed: true,
        summary: 'Protegeu mercadores do porto'
      });
      const rep = window.UVP_SOCIAL_MEMORY.getReputationView('LOC-001');
      const localDelta = rep.local - repBefore.local;
      const globalDelta = rep.global - repBefore.global;

      // Estresse: 30 transações mistas + duplicação idempotente + rollback forçado
      const berriesBeforeIdem = state.meta.berries;
      const idemKey = 'e2e-idem-charge-001';
      const tx1 = window.UVP_TRANSACTION_ENGINE.run({
        name: 'Cobrança idempotente E2E',
        idempotencyKey: idemKey,
        engines: ['UVP_ECON_ENGINE'],
        resources: ['econ:berries'],
        execute: () => { state.meta.berries -= 500; return { ok: true }; }
      });
      const tx2 = window.UVP_TRANSACTION_ENGINE.run({
        name: 'Cobrança idempotente E2E (duplicata)',
        idempotencyKey: idemKey,
        engines: ['UVP_ECON_ENGINE'],
        resources: ['econ:berries'],
        execute: () => { state.meta.berries -= 500; return { ok: true }; }
      });
      const berriesAfterIdem = state.meta.berries;

      // Rollback forçado no meio da transação
      const berriesBeforeRb = state.meta.berries;
      const txRb = window.UVP_TRANSACTION_ENGINE.run({
        name: 'Falha simulada com rollback',
        engines: ['UVP_ECON_ENGINE'],
        resources: ['econ:rollback'],
        execute: () => {
          state.meta.berries -= 9999;
          throw new Error('Falha controlada de teste');
        }
      });
      const berriesAfterRb = state.meta.berries;

      // 30 operações mistas rápidas
      let stressOk = 0;
      for (let i = 0; i < 30; i++) {
        if (i % 3 === 0) {
          const r = window.UVP_WORLD_SIM.advanceDays(1);
          if (r && r.ok !== false) stressOk++;
        } else if (i % 3 === 1) {
          const r = window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'favor', locationId: 'LOC-001', actorId: 'NPC-002', weight: 2, summary: 'Pulso ' + i });
          if (r && r.ok !== false) stressOk++;
        } else {
          const r = window.UVP_MYSTERY_ENGINE.collectClue('MYS-002', 'Indício ' + i);
          if (r && r.ok !== false) stressOk++;
        }
      }

      const integrity = window.UVP_CAUSALITY_ENGINE.verifyIntegrity();
      const health = window.UVP_WORLD_CODEX.getSystemHealthReport();
      const codexCache = window.UVP_WORLD_CODEX.getCacheStats();
      return {
        clueOk: Boolean(clueRes && clueRes.ok),
        hasAuthorTruth: pubMys.hasAuthorTruth,
        localDelta,
        globalDelta,
        tx1Ok: tx1.ok,
        tx2Duplicate: Boolean(tx2.duplicate),
        chargedOnce: (berriesBeforeIdem - berriesAfterIdem) === 500,
        rbRejected: !txRb.ok,
        rbRestored: berriesAfterRb === berriesBeforeRb,
        stressOk,
        integrityOk: integrity.ok,
        enginesCount: health.engines.length,
        codexCached: codexCache.cached,
        codexEntries: codexCache.entries
      };
    })()`);

    assert.equal(res.clueOk, true);
    assert.equal(res.hasAuthorTruth, false, 'Visão pública de mistério nunca inclui Verdade do Autor');
    assert.ok(res.localDelta > 0 && res.localDelta > res.globalDelta, 'Reputação local cresce separada e acima da global (sem fama instantânea)');
    assert.equal(res.tx1Ok, true);
    assert.equal(res.tx2Duplicate, true, 'Transação duplicada deve ser deduplicada por idempotencyKey');
    assert.equal(res.chargedOnce, true, 'Débito deve ocorrer exatamente uma vez');
    assert.equal(res.rbRejected, true);
    assert.equal(res.rbRestored, true, 'Rollback deve restaurar berries integralmente');
    assert.equal(res.stressOk, 30);
    assert.equal(res.integrityOk, true, 'Grafo causal deve permanecer 100% íntegro após estresse');
    assert.equal(res.enginesCount, 13);
    assert.equal(res.codexCached, true);
    assert.equal(res.codexEntries, 118);
  });

  // =========================================================================
  // E2E-06: Persistência Real (F5 Reload + localStorage.clear() + Auto-Recuperação IndexedDB)
  // =========================================================================
  await test('E2E-06: Save + F5 real + localStorage.clear() + Auto-Recuperação IndexedDB preservam 100% da campanha e morte causal', async () => {
    const before = await cdp.eval(`(async () => {
      const slot1 = saveToCampaignSlot(1);
      saveState({ forceIdb: true });
      await window.UVP_PERSISTENCE.flushIdb();
      return {
        slotOk: slot1.ok,
        captainName: state.meta.captainName,
        sceneNumber: state.meta.sceneNumber,
        worldDay: state.worldDay,
        berries: state.meta.berries,
        causesCount: state.txInfra.causalityGraph.order.length
      };
    })()`);
    assert.equal(before.slotOk, true);

    // 1) F5 normal (localStorage íntegro)
    await navigateAndWaitReady(`${BASE_URL}/game.html`, true);
    const afterF5 = await cdp.eval(`({
      captainName: state.meta.captainName,
      sceneNumber: state.meta.sceneNumber,
      worldDay: state.worldDay,
      berries: state.meta.berries,
      npc001Dead: window.UVP_WORLD_SYNC.isActorDead('NPC-001'),
      injuryPresent: state.enginesV6.combat.permanentInjuries.includes('Corte profundo no antebraço direito'),
      locksCount: Object.keys(state.locks || {}).length,
      agesLocked: state.timeControl.agesLocked,
      integrityOk: window.UVP_CAUSALITY_ENGINE.verifyIntegrity().ok,
      causesCount: state.txInfra.causalityGraph.order.length
    })`);

    assert.equal(afterF5.captainName, before.captainName);
    assert.equal(afterF5.sceneNumber, before.sceneNumber);
    assert.equal(afterF5.worldDay, before.worldDay);
    assert.equal(afterF5.berries, before.berries);
    assert.equal(afterF5.npc001Dead, true, 'NPC-001 continua morto após F5');
    assert.equal(afterF5.injuryPresent, true, 'Ferimento permanente preservado após F5');
    assert.equal(afterF5.locksCount, EXPECTED_CANON_LOCKS);
    assert.equal(afterF5.agesLocked, true);
    assert.equal(afterF5.integrityOk, true);
    assert.ok(afterF5.causesCount >= before.causesCount);

    // 2) Apaga localStorage inteiro e recarrega -> IndexedDB deve recuperar tudo!
    await cdp.eval(`localStorage.clear()`);
    await navigateAndWaitReady(`${BASE_URL}/game.html`, true);
    const afterIdb = await cdp.eval(`({
      recovered: window.UVP_PERSISTENCE.getStatus().recoveredFromIdb,
      captainName: state.meta.captainName,
      sceneNumber: state.meta.sceneNumber,
      worldDay: state.worldDay,
      npc001Dead: window.UVP_WORLD_SYNC.isActorDead('NPC-001'),
      injuryPresent: state.enginesV6.combat.permanentInjuries.includes('Corte profundo no antebraço direito')
    })`);
    assert.equal(afterIdb.recovered, true, 'Auto-recuperação IndexedDB deve disparar após localStorage.clear()');
    assert.equal(afterIdb.captainName, 'Vesper');
    assert.equal(afterIdb.sceneNumber, before.sceneNumber);
    assert.equal(afterIdb.worldDay, before.worldDay);
    assert.equal(afterIdb.npc001Dead, true);
    assert.equal(afterIdb.injuryPresent, true);
  });

  // =========================================================================
  // E2E-07: Todas as 11 Abas em Desktop (1440x900) e Mobile (390x844), Zero Overflow, Zero Erros
  // =========================================================================
  await test('E2E-07: Navegação completa nas 11 abas (Desktop 1440x900 e Mobile 390x844), 0 overflow, 0 spoilers e 0 erros JS/HTTP', async () => {
    const inspectTabs = `(() => {
      const tabs = ['jogar','local','dossie','missoes','mundo','tripulacao','poderes','codex','banco','mecanicas','mesa'];
      const playerTabs = ['jogar','local','dossie','missoes','mundo','tripulacao','poderes','codex','banco','mecanicas'];
      const overflows = [];
      const spoilerLeaks = [];
      for (const t of tabs) {
        // Banco, Mecânicas e Mesa só abrem no modo mestre.
        UVP_A11Y.setMasterMode(['banco', 'mecanicas', 'mesa'].includes(t));
        jumpToTab(t);
        const h = document.documentElement;
        if (h.scrollWidth > h.clientWidth + 2) overflows.push({ tab: t, sw: h.scrollWidth, cw: h.clientWidth });
        if (playerTabs.includes(t)) {
          const panel = document.getElementById('tab-' + t);
          const txt = panel ? panel.textContent || '' : '';
          if (/authorTruth/i.test(txt)) spoilerLeaks.push(t);
        }
      }
      UVP_A11Y.setMasterMode(false);
      jumpToTab('jogar');
      return { checked: tabs.length, overflows, spoilerLeaks };
    })()`;

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    const d = await cdp.eval(inspectTabs);
    assert.equal(d.checked, 11);
    assert.deepEqual(d.overflows, []);
    assert.deepEqual(d.spoilerLeaks, []);

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    const m = await cdp.eval(inspectTabs);
    assert.equal(m.checked, 11);
    assert.deepEqual(m.overflows, []);
    assert.deepEqual(m.spoilerLeaks, []);

    assert.equal(jsErrors.length, 0, 'Zero exceções JS: ' + JSON.stringify(jsErrors));
    assert.equal(failedLocalHttp.length, 0, 'Zero erros HTTP locais: ' + JSON.stringify(failedLocalHttp));
  });
} finally {
  if (chrome) {
    chrome.cdp.close();
    chrome.proc.kill('SIGTERM');
  }
}

const passed = results.filter(r => r.ok).length;
console.log(`\n=== BLOCO 6 CERTIFICAÇÃO E2E FINAL: ${passed}/${results.length} PASSARAM ===`);
if (passed !== results.length) process.exit(1);
