#!/usr/bin/env node
// Pacote E da auditoria: regras em toda ação do jogador, um barramento de domínio só,
// teste de 2 cenas fora do jogo e trava da IA.
// Roda em VM Node, sem servidor. E_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const ONLY = (process.env.E_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Atalhos dentro da página: campanha pronta, foto do estado e viagem em curso. */
const HELPERS = String.raw`(() => {
  const H = {};
  H.start = (seed) => {
    const cc = UVP_CHARACTER_CREATION;
    const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: seed || 'pacote-e' }, cc.drawFruitOptions(() => 0.3));
    if (!st.ok) throw new Error(JSON.stringify(st));
    state.meta.berries = 5000000;
    return st;
  };
  /** Zarpa de verdade para a primeira sugestão de destino. */
  H.sail = () => {
    const V = UVP_VOYAGE_ENGINE;
    let last = null;
    for (const d of V.suggestDestinations()) { last = V.startVoyage(null, d.code, false); if (last.ok) return last; }
    throw new Error('não zarpou: ' + JSON.stringify(last));
  };
  /** Estado sem o que é só registro (diário de regras e contador do barramento). */
  H.snap = () => { const c = JSON.parse(JSON.stringify(state)); ['rulesAuditLog', 'txInfra', 'ledger', '_uvpTxVersion'].forEach(k => delete c[k]); delete c.meta.ledgerHeadHash; return JSON.stringify(c); };
  window.H = H; return true;
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(HELPERS, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e);
  }
}

// ---------------------------------------------------------------------------
// Etapa 1: regras em toda ação do jogador
// ---------------------------------------------------------------------------

/** Ações de porto, chamadas como a tela chama. */
const PORT_ACTIONS = String.raw`({
  provisions: () => UVP_ECON_ENGINE.buyProvisions(['water'], false),
  sys_supply: () => UVP_SYSTEMIC_ENGINES.executeTradeAction('supplies'),
  sys_repair: () => UVP_SYSTEMIC_ENGINES.executeNavalAction('repair'),
  insurance: () => UVP_ECON_ENGINE.buyInsuranceOrg001(null, 120000),
  inspection: () => UVP_ECON_ENGINE.runNavalInspection(null, true),
  repair_part: () => UVP_CRAFT_ENGINE.repairPart('hull'),
  buy: () => UVP_EQUIPMENT_ENGINE.buy(H.offer),
  sell: () => UVP_EQUIPMENT_ENGINE.sell(H.inst),
  repair_item: () => UVP_EQUIPMENT_ENGINE.repair(H.inst),
  forge: () => UVP_EQUIPMENT_ENGINE.forgeUpgrade(H.inst),
  faction_step: () => UVP_LIVING_WORLD.interveneInStep('fac-mar', 'ajudar')
})`;
const PREP_GEAR = String.raw`(() => {
  H.offer = UVP_EQUIPMENT_ENGINE.shopStock().items[0].itemId;
  const got = UVP_EQUIPMENT_ENGINE.buy(H.offer);
  if (!got.ok) throw new Error('compra de preparo: ' + JSON.stringify(got));
  H.inst = got.instId || Object.keys(state.enginesV6.gear.items)[0];
  UVP_CRAFT_ENGINE.applyWear('hull', 30);
  return true;
})()`;

await t('REG-01: a tabela é congelada, e toda ação citada no código existe nela', () => {
  const sb = boot();
  const r = run(sb, `({ frozen: Object.isFrozen(ACTION_RULES) && Object.values(ACTION_RULES).every(Object.isFrozen), ids: Object.keys(ACTION_RULES), scene: Object.values(SCENE_ACTION_RULES), unknown: UVP_RULES_AUTHORITY.gate('acao_inventada') })`);
  assert.equal(r.frozen, true);
  assert.equal(r.unknown.blockedByRule, 'ACTION_UNKNOWN');
  const used = new Set(r.scene);
  for (const f of fs.readdirSync(path.join(ROOT, 'public/js'))) {
    const src = fs.readFileSync(path.join(ROOT, 'public/js', f), 'utf8');
    if (/playerGate\(kind === 'repair' \? 'repair_ship' : 'naval_maneuver'\)/.test(src)) used.add('naval_maneuver');
    for (const m of src.matchAll(/(?:playerGate|RULES_AUTHORITY\.gate|uiGate)\('([a-z_]+)'/g)) used.add(m[1]);
  }
  assert.ok(used.size >= 30, 'ações com porteiro: ' + used.size);
  assert.deepEqual([...used].filter(id => !r.ids.includes(id)), [], 'ação usada fora da tabela');
  assert.deepEqual(r.ids.filter(id => !used.has(id)), [], 'ação da tabela sem uso');
});

await t('REG-02: com o navio no mar, ação de porto é barrada e o estado não muda', () => {
  const r = run(boot(), `(() => {
    H.start(); ${PREP_GEAR}; H.sail();
    const acts = ${PORT_ACTIONS}; const out = {};
    for (const k of Object.keys(acts)) { const before = H.snap(); const x = acts[k](); out[k] = { ok: x.ok, rule: x.blockedByRule || null, msg: x.msg || '', same: H.snap() === before }; }
    return out;
  })()`);
  for (const [k, v] of Object.entries(r)) {
    assert.equal(v.ok, false, k + ' deveria ser barrada no mar');
    assert.equal(v.rule, 'NEEDS_PORT', k + ': ' + v.msg);
    assert.equal(v.same, true, k + ' mexeu no estado');
  }
});

await t('REG-03: no porto, as mesmas ações não são barradas pela regra de porto', () => {
  const r = run(boot(), `(() => {
    H.start(); ${PREP_GEAR};
    state.survivalState.water = 40; state.meta.supplies = 40;
    const acts = ${PORT_ACTIONS}; const out = {};
    for (const k of Object.keys(acts)) { const x = acts[k](); out[k] = { ok: x.ok, rule: x.blockedByRule || null, msg: x.msg || '' }; }
    return out;
  })()`);
  for (const [k, v] of Object.entries(r)) assert.equal(v.rule, null, k + ': ' + v.msg);
  ['provisions', 'sys_supply', 'sys_repair', 'insurance', 'inspection', 'repair_part', 'buy', 'sell'].forEach(k => assert.equal(r[k].ok, true, k + ': ' + r[k].msg));
});

await t('REG-04: trégua com a mesma facção só uma vez por dia', () => {
  const r = run(boot(), `(() => {
    H.start(); const f = state.factions[0]; UVP_LIVING_WORLD.adjustFactionHeat(f.id, 5, 'teste');
    const h0 = f.heat; const S = UVP_SYSTEMIC_ENGINES;
    const a = S.negotiateFactionAction(0); const h1 = state.factions[0].heat;
    const b = S.negotiateFactionAction(0); const h2 = state.factions[0].heat;
    const other = S.negotiateFactionAction(1);
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const c = S.negotiateFactionAction(0);
    return { h0, h1, h2, a: a.ok, b, other: other.ok, c: c.ok };
  })()`);
  assert.equal(r.a, true);
  assert.equal(r.h1, r.h0 - 1);
  assert.equal(r.b.ok, false);
  assert.equal(r.b.blockedByRule, 'ALREADY_TODAY');
  assert.equal(r.h2, r.h1);
  assert.equal(r.other, true);
  assert.equal(r.c, true);
});

await t('REG-05: conta pura da tabela (mantimentos, uma vez só, mercado negro, ilha destruída)', () => {
  const r = run(boot(), `(() => {
    const base = { atSea: false, destroyed: false, blackMarket: true, supplies: 50, day: 3 };
    const codes = (id, f) => checkActionRule(id, Object.assign({}, base, f)).map(x => x.code);
    return {
      hideLow: codes('hide_flag', { supplies: 3 }), hideOk: codes('hide_flag', { supplies: 4 }), hideSea: codes('hide_flag', { atSea: true }),
      again: codes('interrogate_prisoner', { done: true }), first: codes('interrogate_prisoner', {}),
      today: codes('faction_truce', { lastDay: 3 }), yesterday: codes('faction_truce', { lastDay: 2 }),
      bm: codes('black_market_buy', { blackMarket: false }), bmSea: codes('clandestine_loan', { atSea: true }),
      gone: codes('buy_item', { destroyed: true }), equipSea: codes('equip_item', { atSea: true, destroyed: true }), unknown: codes('nada', {})
    };
  })()`);
  assert.deepEqual(r.hideLow, ['COST-SUPPLIES']);
  assert.deepEqual(r.hideOk, []);
  assert.deepEqual(r.hideSea, []);
  assert.deepEqual(r.again, ['ALREADY_DONE']);
  assert.deepEqual(r.first, []);
  assert.deepEqual(r.today, ['ALREADY_TODAY']);
  assert.deepEqual(r.yesterday, []);
  assert.deepEqual(r.bm, ['LOCK-BLACK-MARKET']);
  assert.deepEqual(r.bmSea, ['NEEDS_PORT']);
  assert.deepEqual(r.gone, ['CAUSALITY-LOC-DESTROYED']);
  assert.deepEqual(r.equipSea, []);
  assert.deepEqual(r.unknown, ['ACTION_UNKNOWN']);
});

await t('REG-06: descanso do painel anda 8 horas no relógio único, numa transação só', () => {
  const r = run(boot(), `(() => {
    H.start(); state.enginesV6.combat.playerFatigue = 80;
    const total = () => state.worldDay * 1440 + UVP_CLOCK.getMinute();
    const t0 = total(); const v0 = state._uvpTxVersion || 0;
    const x = UVP_COMBAT_RESOLVER.takeRest();
    return { ok: x.ok, min: total() - t0, fatigue: state.enginesV6.combat.playerFatigue, tx: (state._uvpTxVersion || 0) - v0 };
  })()`);
  assert.equal(r.ok, true);
  assert.equal(r.min, 480);
  assert.ok(r.fatigue <= 50);
  assert.equal(r.tx, 1);
});

await t('REG-07: meta.mode é leitura da viagem; save antigo preso no mar volta ao porto', () => {
  const r = run(boot(), `(() => {
    H.start(); const out = [state.meta.mode];
    state.meta.mode = 'sea'; out.push(state.meta.mode);
    H.sail(); out.push(state.meta.mode);
    const old = JSON.parse(JSON.stringify(state)); old.enginesV6.voyage.active = null; old.meta.mode = 'sea';
    UVP_SLICES.install(old); out.push(old.meta.mode);
    return out;
  })()`);
  assert.deepEqual(r, ['docked', 'docked', 'sea', 'docked']);
});

await t('REG-08: cena com alvo morto ou passo de porto no mar é barrada antes de gastar turno', () => {
  const r = run(boot(), `(() => {
    H.start(); const n0 = state.meta.sceneNumber; const d0 = state.journal.length;
    state.enginesV6.npcs['NPC-004'].status = 'morto';
    const dead = advanceScene('Encarar o adversário', '', { engineAction: { type: 'combat', defenderId: 'NPC-004' } });
    H.sail();
    const step = advanceScene('Ajudar no cais', '', { engineAction: { type: 'faction_step', actorId: 'fac-mar', choice: 'ajudar' } });
    return { dead: dead.gate && dead.gate.blockedByRule, step: step.gate && step.gate.blockedByRule, scenes: state.meta.sceneNumber - n0, diary: state.journal.length - d0 };
  })()`);
  assert.equal(r.dead, 'CAUSALITY-ACTOR-DEAD');
  assert.equal(r.step, 'NEEDS_PORT');
  assert.equal(r.scenes, 0);
  assert.equal(r.diary, 0);
});

await t('REG-09: partida com seguro paga o prêmio no porto e sai', () => {
  const r = run(boot(), `(() => {
    H.start(); const b0 = state.meta.berries; const V = UVP_VOYAGE_ENGINE;
    let x; for (const d of V.suggestDestinations()) { x = V.startVoyage(null, d.code, true); if (x.ok) break; }
    return { x: { ok: x.ok, msg: x.msg, insured: x.voyage && x.voyage.insured }, paid: b0 - state.meta.berries, sea: state.meta.mode };
  })()`);
  assert.equal(r.x.ok, true, r.x.msg);
  assert.equal(r.x.insured, true);
  assert.ok(r.paid > 0);
  assert.equal(r.sea, 'sea');
});

await t('REG-10: casco 0 gera aviso de casco crítico', () => {
  const r = run(boot(), `(() => { H.start(); state.meta.hull = 0; return { hull: state.meta.hull, w: UVP_RULES_AUTHORITY.validateAction('Zarpar para mar aberto').warnings.map(x => x.code) }; })()`);
  assert.equal(r.hull, 0);
  assert.deepEqual(r.w, ['HULL-CRITICAL']);
});

await t('REG-11: ilha destruída não vende, não repara e não gera morador nem contrato', () => {
  const r = run(boot(), `(() => {
    H.start(); ${PREP_GEAR};
    const code = state.islandCode;
    UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: state.enginesV6.voyage.currentLocId, causeText: 'teste' });
    state.islandCode = code; // a destruição leva o navio a outra ilha; aqui ele está de volta às ruínas
    const P = UVP_PROCEDURAL_ENGINE;
    return [UVP_EQUIPMENT_ENGINE.buy(H.offer), UVP_CRAFT_ENGINE.repairPart('hull'), P.generateLocalNpc({ salt: 'x' }), P.generateContract({ salt: 'x' }), P.generateIslandHook({ salt: 'x' })].map(x => x.blockedByRule || JSON.stringify(x).slice(0, 80));
  })()`);
  assert.deepEqual(r, Array(5).fill('CAUSALITY-LOC-DESTROYED'));
});

await t('REG-12: ação do jogador deixa registro; passo interno não enche o registro; bloqueio escreve em transação', () => {
  const sb = boot();
  run(sb, `(() => { H.start(); ${PREP_GEAR}; H.sail(); return true; })()`);
  const guard = installTxWriteGuard(vm, sb, { ignore: [/^state\.(rulesAuditLog|txInfra|timeControl|_uvpTxVersion)/] });
  guard.reset();
  const r = run(sb, `(() => {
    state.rulesAuditLog = []; const L = () => state.rulesAuditLog.length;
    UVP_EQUIPMENT_ENGINE.equip(H.inst); const one = L();
    UVP_EQUIPMENT_ENGINE.sell(H.inst); const two = L();
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    return { one, two, day: L() - two, blocked: state.rulesAuditLog.some(x => x.violations.includes('NEEDS_PORT')), led: state.ledger.some(l => /porto/i.test(String(l.text || l.msg || ''))) };
  })()`);
  const writes = guard.writes().filter(w => !/rulesAuditLog/.test(w.path));
  guard.uninstall();
  assert.deepEqual(writes, [], summarizeWrites(writes));
  assert.equal(r.one, 1);
  assert.equal(r.two, 2);
  assert.equal(r.day, 1, 'o dia conta como uma ação');
  assert.equal(r.blocked, true);
  assert.equal(r.led, true);
});

console.log(`\nPACOTE E: ${passed}/${total} aprovados`);
if (passed !== total) process.exit(1);
