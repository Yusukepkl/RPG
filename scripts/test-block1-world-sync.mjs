#!/usr/bin/env node
/**
 * Bloco 1 — Validação Real: Contrato UVP_RULES_AUTHORITY.validateAction,
 * Event Bus Vivo (UVP_EVENT_BUS com inscritos reais) e Ponte de Estado Único (UVP_WORLD_SYNC).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const GAME_HTML = fs.readFileSync(path.join(ROOT, 'public/game.html'), 'utf8');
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
    insertBefore(child) { children.unshift(child); return child; },
    remove() {},
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    addEventListener() {},
    removeEventListener() {},
    querySelector(sel) {
      if (sel.startsWith('#')) {
        const target = sel.slice(1);
        for (const ch of children) {
          if (ch.id === target) return ch;
          const nested = ch.querySelector ? ch.querySelector(sel) : null;
          if (nested) return nested;
        }
      }
      return null;
    },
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
    title: 'UVP Block 1 Test',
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
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Map,
    Set,
    Error,
    TypeError,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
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
  // Initialize engines safely
  vm.runInContext('if (window.UVP_ENGINES_V6) window.UVP_ENGINES_V6.ensureState(); if (window.UVP_SYSTEMIC_ENGINES) window.UVP_SYSTEMIC_ENGINES.ensureState();', sandbox);
  return sandbox;
}

const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`FAIL: ${name}\n  -> ${err.stack || err.message}`);
  }
}

const sb = createSandbox();

test('1. Início limpo preservado após carregamento com UVP_WORLD_SYNC ativo', () => {
  const s = vm.runInContext('state', sb);
  assert.equal(s.meta.sceneNumber, 0);
  assert.equal(s.worldDay, 1);
  assert.equal(s.crew.length, 0);
  assert.equal(s.injuries.length, 0);
  assert.equal(Object.keys((s.txInfra && s.txInfra.deadActors) || {}).length, 0);
  assert.ok(sb.window.UVP_WORLD_SYNC && sb.window.UVP_WORLD_SYNC.version);
});

test('2. UVP_RULES_AUTHORITY.validateAction existe e rejeita ações inválidas reais', () => {
  const auth = sb.window.UVP_RULES_AUTHORITY;
  assert.equal(typeof auth.validateAction, 'function');

  const rDate = auth.validateAction('Viajar no ano 1522 CM', {});
  assert.equal(rDate.allowed, false);
  assert.equal(rDate.blockedByRule, 'EXCL-CM-DATES');

  const rHaki = auth.validateAction('Usar Ryuo e dominar Haki no cais', {});
  // Travas de arco foram retiradas: Haki não é mais bloqueado por capítulo.
  assert.notEqual(rHaki.blockedByRule, 'LOCK-NO-EARLY-HAKI');

  const rMoney = auth.validateAction('Comprar galeão', { berriesDelta: -999999999, strictCost: true });
  assert.equal(rMoney.allowed, false);
  assert.equal(rMoney.blockedByRule, 'COST-BERRIES');

  const rItem = auth.validateAction('Forjar componente raro', { requiredItems: { 'ITEM-007': 2 } });
  assert.equal(rItem.allowed, false);
  assert.equal(rItem.blockedByRule, 'COST-ITEM-MISSING');

  const rStam = auth.validateAction('Técnica exaustiva', { staminaCost: 150, strictStamina: true });
  assert.equal(rStam.allowed, false);
  assert.equal(rStam.blockedByRule, 'COST-STAMINA');
});

test('3. UVP_EVENT_BUS possui inscritos reais e executa handlers em operações reais', () => {
  const statsBefore = sb.window.UVP_EVENT_BUS.getStats();
  assert.ok(statsBefore.registeredTypes.length >= 10, `Esperado >=10 tipos inscritos, obteve ${statsBefore.registeredTypes.length}`);

  const back = vm.runInContext("(() => { const c = state.islandCode; state.islandCode = UVP_SLICES.findIsland('LOC-004').code; return c; })()", sb);
  const rCraft = sb.window.UVP_CRAFT_ENGINE.collectMaterial('ITEM-007');
  assert.equal(rCraft.ok, true);
  vm.runInContext(`state.islandCode = '${back}'`, sb);
  // Coletar material é evento informativo (o inventário tem dono único); avançar o dia tem ouvintes.
  const rDay = sb.window.UVP_WORLD_SIM.advanceDays(1, 'teste do barramento');
  assert.equal(rDay.ok, true);

  const hist = sb.window.UVP_EVENT_BUS.getHistory();
  assert.ok(hist.find(e => e.type === 'MATERIAL_COLLECTED'), 'Evento MATERIAL_COLLECTED deve constar no histórico');
  const evt = hist.find(e => e.type === 'WORLD_DAYS_ADVANCED');
  assert.ok(evt, 'Evento WORLD_DAYS_ADVANCED deve constar no histórico');
  assert.ok(evt.handlersRun >= 1, `Esperado handlersRun >= 1, obteve ${evt.handlersRun}`);
});

test('4. Inventário único: craft.inventory é vista de state.shipInventory', () => {
  const s = vm.runInContext('state', sb);
  const hit = s.shipInventory.find(i => i.id === 'ITEM-007');
  assert.ok(hit && hit.qty === 1, 'ITEM-007 coletado no Craft deve aparecer em state.shipInventory');

  // Gastar no registro do navio aparece na oficina, porque é a mesma lista.
  s.shipInventory.splice(s.shipInventory.indexOf(hit), 1);
  sb.window.UVP_ENGINES_V6.ensureState();
  assert.equal(s.enginesV6.craft.inventory['ITEM-007'] || 0, 0);
});

test('5. Morte de NPC propaga para TODOS os módulos e bloqueia combate e recrutamento', () => {
  vm.runInContext(`
    state.npcs = state.npcs || [];
    state.npcs.push({ id: 'NPC-006', name: 'Nero da Docagem', status: 'Ativo', alive: true });
    state.recruitCandidates = [{ id: 'NPC-006', name: 'Nero da Docagem', role: 'Contramestre', cost: 1000 }];
  `, sb);

  const dRes = sb.window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-006', killerId: 'PLAYER', causeText: 'Duelo no porto', worldDay: 2 });
  assert.equal(dRes.ok, true);

  const s = vm.runInContext('state', sb);
  assert.ok(s.txInfra.deadActors['NPC-006']);
  assert.equal(s.enginesV6.npcs['NPC-006'].status, 'morto');
  assert.equal(s.enginesV6.combat.actorVitals['NPC-006'].status, 'morto');
  assert.equal(s.enginesV6.combat.actorVitals['NPC-006'].hp, 0);
  const legNpc = s.npcs.find(n => n.id === 'NPC-006');
  assert.equal(legNpc.alive, false);
  assert.equal(legNpc.status, 'Morto');
  assert.equal(s.recruitCandidates.some(rc => rc.id === 'NPC-006'), false, 'NPC morto removido de recruitCandidates');

  const atkDead = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-006', techniqueId: 'TEC-001' });
  assert.equal(atkDead.ok, false);
  assert.equal(atkDead.blockedByRule, 'CAUSALITY-ACTOR-DEAD');
});

test('6. Combate reduz HP real do alvo e golpe letal a 0 HP mata NPC causalmente', () => {
  const v0 = sb.window.UVP_COMBAT_RESOLVER.getActorVitals('NPC-001');
  assert.ok(v0.hp > 0 && v0.status === 'ativo');

  let turns = 0;
  let last = null;
  while (turns < 15) {
    sb.window.UVP_COMBAT_RESOLVER.restPlayer();
    last = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({
      attackerId: 'PLAYER',
      defenderId: 'NPC-001',
      techniqueId: 'TEC-001',
      surprise: true,
      environmentBonus: 20,
      lethal: true
    });
    assert.equal(last.ok, true);
    turns += 1;
    if (last.result.defenderDefeated) break;
  }
  assert.ok(last && last.result.defenderDefeated === true, 'Defensor deve chegar a 0 HP');
  assert.equal(last.result.defenderKilled, true, 'Golpe letal a 0 HP deve acionar morte causal');
  assert.equal(sb.window.UVP_WORLD_SYNC.isActorDead('NPC-001'), true);

  const afterKill = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-001', techniqueId: 'TEC-001' });
  assert.equal(afterKill.ok, false);
  assert.equal(afterKill.blockedByRule, 'CAUSALITY-ACTOR-DEAD');
});

test('7. Exaustão no combate gera lesão temporária (poucos dias) em state.injuries, nunca sequela permanente', () => {
  vm.runInContext('state.enginesV6.combat.playerFatigue = 85;', sb);
  const t = sb.window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001' });
  assert.equal(t.ok, true);
  const strain = (t.result.injuries || []).find(i => i.label === 'Distensão por exaustão');
  assert.ok(strain, 'Atacar exausto deve distender o braço');
  assert.equal(strain.part, 'braço');
  assert.ok(strain.daysRemaining >= 1 && strain.daysRemaining <= 5, 'Lesão dura poucos dias: ' + strain.daysRemaining);
  assert.equal(t.result.newInjury, null, 'Exaustão não deixa sequela permanente');
  const s = vm.runInContext('state', sb);
  assert.ok(s.injuries.some(i => i.label === 'Distensão por exaustão' && !i.permanent), 'Ferimento deve existir em state.injuries');
});

test('8. Viagem V6 chega pelo local único (state.islandCode) e bloqueia ilhas destruídas', () => {
  // Mapa único: o navio parte da ilha onde está; coloca o navio em Sal-Frio (LOC-001 = EB-351).
  vm.runInContext("state.enginesV6.voyage.currentLocId = 'LOC-001'", sb);
  const start = sb.window.UVP_VOYAGE_ENGINE.startVoyage('LOC-001', 'LOC-012', false);
  assert.equal(start.ok, true);
  const s = vm.runInContext('state', sb);
  let guard = 0;
  while (s.enginesV6.voyage.active && guard < 15) {
    sb.window.UVP_VOYAGE_ENGINE.advanceVoyageDay();
    guard += 1;
  }
  assert.equal(s.enginesV6.voyage.currentLocId, 'LOC-012');
  assert.equal(s.currentIsland.locId, 'LOC-012');
  assert.equal(s.meta.location, s.currentIsland.name);

  // Destruir LOC-012 com o jogador ancorado lá -> evacua para um porto seguro do mesmo mar
  const dest = sb.window.UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: 'LOC-012', causeText: 'Colapso sísmico', worldDay: 5 });
  assert.equal(dest.ok, true);
  assert.notEqual(s.enginesV6.voyage.currentLocId, 'LOC-012');
  assert.equal(s.currentIsland.sea, 'Mar do Leste');
  assert.equal(s.islandCode, s.currentIsland.code, 'Ilha atual e dono do local são o mesmo fato');
  assert.equal(sb.window.UVP_WORLD_SYNC.isLocationDestroyed(s.currentIsland), false);

  // setCurrentIsland legado também deve bloquear ilha destruída
  const legacyBlock = sb.setCurrentIsland({ code: 'LOC-012', name: 'LOC-012', sea: 'Mar do Leste', culture: 'Portuária', danger: 5, stance: 'neutra' });
  assert.equal(legacyBlock.ok, false);
  assert.equal(legacyBlock.blockedByCausality, true);
});

test('9. Casco do navio sincroniza nas 4 representações + prontidão naval', () => {
  const s = vm.runInContext('state', sb);
  s.meta.berries = 200000;
  s.meta.shipName = 'Maré Alta'; // conserto pede navio próprio
  sb.window.UVP_CRAFT_ENGINE.applyWear('hull', 26);
  const worn = s.enginesV6.craft.wear.hull;
  assert.equal(s.meta.hull, worn);
  assert.equal(s.shipParts.casco, worn);
  if (s.shipSystems && s.shipSystems.casco) assert.equal(s.shipSystems.casco.val, worn);

  const rep = sb.window.UVP_CRAFT_ENGINE.repairPart('hull');
  assert.equal(rep.ok, true);
  assert.equal(s.meta.hull, rep.value);
  assert.equal(s.shipParts.casco, rep.value);
  if (s.shipSystems && s.shipSystems.casco) assert.equal(s.shipSystems.casco.val, rep.value);
});

test('10. Reputação social propaga pelo Event Bus para regionReputations e diplomacy', () => {
  const s = vm.runInContext('state', sb);
  s.meta.startingSea = 'Mar do Leste';
  const soc = sb.window.UVP_SOCIAL_MEMORY.logSocialEvent({
    kind: 'resgate',
    actorId: 'NPC-002',
    locationId: 'LOC-001',
    witnessed: true,
    weight: 14,
    note: 'Resgate público nas docas'
  });
  assert.equal(soc.ok, true);
  const ebRep = s.regionReputations.find(r => r.region === 'Mar do Leste');
  assert.equal(ebRep.score, s.enginesV6.social.globalReputation['Mar do Leste']);
  assert.equal(s.sys5Engines.diplomacy.regionalInfluence, ebRep.score);
});

test('11. Diagnóstico global preserva 13 subsistemas integrados e reporta worldSync ativo', () => {
  const health = sb.window.UVP_WORLD_CODEX.getSystemHealthReport();
  assert.equal(health.ok, true);
  assert.equal(health.engines.length, 13);
  assert.equal(health.worldSync.busWired, true);
  assert.ok(health.worldSync.subscribedEventTypes >= 10);
  assert.ok(health.worldSync.syncOpsCount > 0);
});

const failed = results.filter(r => !r.ok);
console.log(`\nBLOCO 1 RESULTADO: ${results.length - failed.length}/${results.length} aprovados.`);
if (failed.length > 0) process.exit(1);
