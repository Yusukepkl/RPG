#!/usr/bin/env node
// O que faltava da 0.18.0 (ADR 0021): muro de estágio, escolhas da criação, ilha que lembra, dívidas,
// saque, derrota grande, morte de tripulante e o resto. RF_ONLY=ID[,ID] roda só esses testes.
// RF_SHOTS=pasta grava as imagens dos testes de navegador (RF-N).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.RF_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** @param {{crew?: string, start?: object}} [o] */
function boot(o = {}) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(o.crew, o.start), r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e); }
}

// ---- 1. Muro de estágio ----

const WALL = `const pe = UVP_POWER_ENGINE; const ps = () => state.captainCanon.powerSheet; const sys = (id) => pe.getPowerSheet().systems.find(s => s.id === id);
  const wall = (id, stage) => T.tx(() => { ps().mastery[id] = POWER_STAGES[stage].xp - 1; ps().energy[id] = 100; });
  const best = (id) => pe.combatTechniques().filter(x => x.kind === 'ataque' && x.systemId === id)[0].id;
  const beat = (tech) => { T.set(T.foe.id, 1); T.set('PLAYER', 100); return UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: T.foe.id, powerTechniqueId: tech }); };`;

t('RF-01 no topo do estágio, treino sozinho não passa; o mestre passa depois dos dias de aula', () => {
  const r = run(boot(), `${WALL}
    wall('haki', 1); const alone = []; for (let i = 0; i < 15; i++) { alone.push(pe.trainSystem('haki', 't').stageUp); UVP_WORLD_SIM.advanceDays(1); }
    const text = sys('haki').gate; let days = 0;
    while (sys('haki').stage === 1 && days < 30) { T.tx(() => { const m = state.npcs.find(n => n.id === 'NPC-CAC-T'); Object.assign(m, { affinityId: 'haki', stage: 4, relationScore: 3, status: 'conhecido', islandCode: state.islandCode }); }); const x = pe.trainSystem('haki', 't'); if (!x.master) throw new Error('sem mestre'); days++; UVP_WORLD_SIM.advanceDays(1); }
    return { alone: alone.some(Boolean), held: text.held, words: text.text.length > 20, days, need: POWER_GATES[2].lessons, after: ps().feats };`);
  assert.deepEqual([r.alone, r.held, r.words, r.days], [false, true, true, r.need]);
  assert.deepEqual(r.after, { vitoria: false, limite: false, mestre: false, aulas: 0 });
});

t('RF-02 feito grande abre o muro só contra alguém à altura; vencer quem é fraco não conta', () => {
  const r = run(boot(), `${WALL}
    wall('haki', 2); T.rank('E'); beat(best('haki')); const weak = sys('haki').stage;
    T.tx(() => { state.npcs.push({ id: 'NPC-FORTE-T', name: 'Dona Bigorna', kind: 'combatente', origin: 'Original', relationScore: -2, alive: true, role: 'Capitã da Marinha', rank: 'A', islandCode: state.islandCode }); }); T.foe.id = 'NPC-FORTE-T';
    beat(best('haki')); return { weak, strong: sys('haki').stage };`);
  assert.deepEqual(r, { weak: 2, strong: 3 });
});

t('RF-03 a fruta tem o mesmo muro, e só quem comeu uma ensina', () => {
  const r = run(boot(), `${WALL}
    T.tx(() => { Object.assign(ps(), { fruit: { raw: 'Paramecia — Teste', type: 'Paramecia', name: 'Teste', rank: 'C' } }); }); pe.getPowerSheet(); wall('akuma_no_mi', 1);
    for (let i = 0; i < 5; i++) { pe.trainSystem('akuma_no_mi', 't'); UVP_WORLD_SIM.advanceDays(1); }
    const alone = sys('akuma_no_mi').stage; const text = sys('akuma_no_mi').gate.text;
    const m = () => state.npcs.find(n => n.id === 'NPC-CAC-T'); T.tx(() => { Object.assign(m(), { affinityId: 'haki', stage: 4, relationScore: 3, status: 'conhecido', islandCode: state.islandCode }); });
    const other = pe.masterHere('akuma_no_mi'); T.tx(() => { m().akumaType = 'Zoan'; }); const own = pe.masterHere('akuma_no_mi');
    return { alone, text: text.length > 20, other, own: own && own.name };`);
  assert.deepEqual(r, { alone: 1, text: true, other: null, own: 'Dona Fisga' });
});

t('RF-04 save antigo: feitos no formato velho e fruta sem feitos abrem sem perder estágio nem talento', () => {
  const r = run(boot(), `${WALL}
    const s = JSON.parse(JSON.stringify(state)); const p = s.captainCanon.powerSheet; p.mastery.haki = POWER_STAGES[3].xp + 5; p.potential = 'geracional'; p.feats = { vitoria: false, limite: false, mestre: true, solo: 7 };
    p.fruit = { raw: 'Zoan — Teste', type: 'Zoan', name: 'Teste', rank: 'C' }; p.mastery.akuma_no_mi = 200; p.energy.akuma_no_mi = 10; delete p.fruitFeats;
    const a = applyStateTransactional(s, { source: 'teste' }); return { ok: a.ok !== false, haki: sys('haki').stage, fruit: sys('akuma_no_mi').stage, gate: sys('akuma_no_mi').gate.stage, potential: ps().potential };`);
  assert.deepEqual(r, { ok: true, haki: 4, fruit: 3, gate: 4, potential: 'geracional' });
});

// ---- 3. Escolha na criação ----

t('RF-05 ritmo "bem lento" anda metade: treino, aulas e cartaz; a escolha fica no save', () => {
  const go = (pace) => run(boot({ start: { pace, crewDeath: pace === 'bem_lento' } }), `${WALL}
    T.tx(() => { ps().mastery.haki = 0; }); pe.trainSystem('haki', 't'); const xp = ps().mastery.haki; wall('haki', 1);
    const saved = JSON.parse(JSON.stringify(state)).meta;
    return { xp, lessons: sys('haki').gate.lessonsNeeded, poster: playerBountyAfterFeat(20e6, 'C', 1) - 20e6, pace: saved.pace, death: saved.crewDeath };`);
  assert.deepEqual(go('lento'), { xp: 5, lessons: 3, poster: 2e6, pace: 'lento', death: false });
  assert.deepEqual(go('bem_lento'), { xp: 2.5, lessons: 5, poster: 1e6, pace: 'bem_lento', death: true });
});

t('RF-06 save antigo abre como "lento" e sem morte; ritmo inventado é recusado na criação', () => {
  const r = run(boot(), `
    const s = JSON.parse(JSON.stringify(state)); delete s.meta.pace; delete s.meta.crewDeath; applyStateTransactional(s, { source: 'teste' });
    const bad = UVP_CHARACTER_CREATION.validateCreation({ name: 'A', age: 20, classId: 'medico', mode: 'so_afinidade', affinityId: 'haki', pace: 'rapido' });
    return { pace: state.meta.pace, death: state.meta.crewDeath, bad: bad.ok };`);
  assert.deepEqual(r, { pace: 'lento', death: false, bad: false });
});

// ---- 5. Ilha que lembra ----

const ISLE = `const rep = (n) => T.tx(() => { const i = state.currentIsland; state.enginesV6.social.localReputation = { [i.code]: n }; });
  const price = () => islandMarketView(state).effectiveMult;`;

t('RF-07 a postura da ilha muda o preço e o quanto ela ajuda quem procura o bando', () => {
  const r = run(boot(), `${ISLE}
    const out = {}; for (const n of [60, 20, 0, -20, -45, -80]) { rep(n); out[islandPosture(n).posture] = price(); }
    const pick = (welcome) => { let k = 0; for (let i = 0; i < 1000; i++) if (pursuitPick({ total: 50e6, present: ['fac-mar', 'fac-hun'], welcome }, i / 1000, 0.5)) k++; return k; };
    return { out, ally: pick(ISLAND_WELCOME.Aliada.pursuitMult), plain: pick(1), hostile: pick(ISLAND_WELCOME.Hostil.pursuitMult) };`);
  const p = Object.values(r.out);
  for (let i = 1; i < p.length; i++) assert.ok(p[i] > p[i - 1], JSON.stringify(r.out));
  assert.ok(r.ally < r.plain && r.plain < r.hostile, JSON.stringify(r));
});

t('RF-08 ilha proibida fecha as portas, mas ainda vende comida e barco; a cena mostra a recepção', () => {
  const r = run(boot(), `${ISLE}
    rep(-80); const no = ['buy_item', 'sell_item', 'repair_item', 'forge_upgrade'].map(a => (playerGate(a) || {}).blockedByRule); const yes = ['buy_provisions', 'buy_boat', 'set_sail'].map(a => playerGate(a));
    const seen = (n) => { rep(n); const all = []; for (let i = 0; i < 12; i++) { rep(n); T.hour(10); advanceScene('Teste', 'Rui Maré anda pela rua.', { silentRender: true }); all.push(state.currentScene.paragraphs.map(p => p.text).join(' ')); } return all.join(' '); };
    return { no, yes, bad: /porta bate|placa e apaga|riscou a bandeira|meio da rua até/.test(seen(-80)), good: /eles voltaram|mesa posta|recusa a moeda|três lados/.test(seen(60)), view: UVP_LIVING_WORLD.islandHistory(state.islandCode).welcome };`);
  assert.deepEqual(r.no, ['UNWELCOME', 'UNWELCOME', 'UNWELCOME', 'UNWELCOME']);
  assert.deepEqual(r.yes, [null, null, null]);
  assert.ok(r.view.length > 20);
  assert.ok(r.bad && r.good, JSON.stringify(r));
});

t('RF-09 fugir à vista do porto fica na memória daquela ilha, e só dela', () => {
  const r = run(boot(), `
    const here = state.islandCode; const other = ALL_ISLANDS.find(i => i.code !== here).code; const L = UVP_LIVING_WORLD;
    const before = islandReputationIn(state, state.currentIsland); T.fight({ crowd: 1 }); const f = T.go({ act: 'fugir' });
    return { ended: f.ended, drop: islandReputationIn(state, state.currentIsland) - before, other: islandReputationIn(state, ALL_ISLANDS.find(i => i.code === other)), note: L.islandHistory(here).entries[0].text, who: L.islandHistory(here).suffered };`);
  assert.equal(r.ended, 'recuo');
  assert.deepEqual([r.drop, r.other], [-6, 0]);
  assert.match(r.note, /fugiu de Sargento Fole/);
  assert.match(r.who, /contava com o bando/);
});

// ---- 6. Dívidas e favores ----

const DEBT = `const L = UVP_LIVING_WORLD; const day = () => state.enginesV6.worldSim.day; const pass = (n) => T.tx(() => { state.enginesV6.worldSim.day += n; state.worldDay = state.enginesV6.worldSim.day; });
  const lawless = () => T.tx(() => { state.currentIsland.blackMarket = true; const i = ALL_ISLANDS.find(x => x.islandType === 'sem_lei' && !x.rumorOnly); state.currentIsland = i; state.islandCode = i.code; });
  const scene = (o) => { advanceScene('Teste', 'Rui Maré espera.', Object.assign({ silentRender: true }, o)); return state.currentScene; };`;

t('RF-10 empréstimo tem credor de verdade, prazo e teto; pagar fecha a conta e melhora a relação', () => {
  const r = run(boot(), `${DEBT}
    lawless(); const a = L.takeLoan(); const same = L.takeLoan(); const d = state.debts[0]; const who = state.npcs.find(n => n.id === d.lenderId);
    const got = state.meta.berries; for (let i = 0; i < 90; i++) d.amount = debtAfterDay(d); const cap = d.amount; const rel = Number(who.relationScore) || 0;
    const part = L.payDebt(d.id); T.tx(() => { state.meta.berries = 999999; }); const all = L.payDebt(d.id);
    return { ok: a.ok, same: same.ok, role: who.role, rank: who.rank, due: d.dueDay - d.day, got, cap, part, closed: all.closed, left: state.debts.length, rel: Number(who.relationScore) - rel };`);
  assert.equal(r.ok, true); assert.equal(r.same, false);
  assert.equal(r.role, 'Agiota'); assert.ok(['C', 'B'].includes(r.rank));
  assert.deepEqual([r.due, r.got, r.cap], [10, 30000, 80000]);
  assert.deepEqual([r.part.paid, r.part.closed, r.closed, r.left, r.rel], [30000, false, true, 0, 1]);
});

t('RF-11 dívida vencida manda gente cada vez mais forte, depois o credor; pagar na conversa encerra', () => {
  const r = run(boot(), `${DEBT}
    lawless(); L.takeLoan(); const id = state.debts[0].id; const lender = state.debts[0].lenderId; const early = L.collectorArrival(50); pass(11);
    const first = scene(); const foe = state.npcs.find(n => n.id === first.combatState.defenderId); const note = first.mechanicalNotes.join(' ');
    T.set(foe.id, 1); const win = T.go({ defenderId: foe.id }); const after = { left: state.debts.length, acc: win.accounts, rel: state.npcs.find(n => n.id === lender).relationScore };
    pass(3); const two = L.collectorArrival(60); pass(3); const three = L.collectorArrival(61);
    T.tx(() => { state.meta.berries = 999999; }); const deal = T.go({ defenderId: three.npc.id, act: 'falar', talk: 'negociar' });
    return { early, on: first.combatState.active, role: foe.role, rank: foe.rank, note, ended: win.ended, after, two: two.npc.rank, self: three.self, same: three.npc.id === lender, deal: deal.ended, acc: deal.accounts, debts: state.debts.length };`);
  assert.equal(r.early, null);
  assert.ok(r.on); assert.match(r.role, /Cobrador/); assert.ok(['D', 'C'].includes(r.rank)); assert.match(r.note, /Cobrança/);
  assert.equal(r.ended, 'vitoria'); assert.equal(r.after.left, 1); assert.equal(r.after.acc.debt, 'continua'); assert.ok(r.after.rel < 0);
  assert.ok(['C', 'B'].includes(r.two)); assert.deepEqual([r.self, r.same, r.deal, r.acc.debt, r.debts], [true, true, 'acordo', 'paga', 0]);
});

t('RF-12 promessa quebrada vira inimigo, a ilha fica sabendo, e alguém vem cobrar', () => {
  const r = run(boot(), `${DEBT}
    T.civil(); T.tx(() => { state.promises = [{ id: 'P1', npcId: 'NPC-CIV-T', npc: 'Dona Benta', code: state.islandCode, errand: 'x', title: 'trazer farinha para Dona Benta', madeDay: 1, dueDay: day() - 10, away: true, status: 'aberta', done: false }]; });
    const before = islandReputationIn(state, state.currentIsland); H.days(1); const who = state.npcs.find(n => n.id === 'NPC-CIV-T'); const p = state.promises.find(x => x.id === 'P1');
    const drop = islandReputationIn(state, state.currentIsland) - before; const soon = L.collectorArrival(70); pass(4); const c = L.collectorArrival(71); pass(4);
    return { rel: who.relationScore, label: who.relation, status: p.status, drop, soon, kind: c && c.kind, role: c && c.npc.role, again: L.collectorArrival(72) };`);
  assert.equal(r.status, 'quebrada'); assert.ok(r.rel <= -4, JSON.stringify(r)); assert.ok(r.drop < 0);
  assert.equal(r.soon, null); assert.equal(r.kind, 'palavra'); assert.match(r.role, /Contratad[oa] de Dona Benta/); assert.equal(r.again, null);
});

t('RF-13 amigo ajuda quem está sem nada, e quer de volta', () => {
  const r = run(boot(), `${DEBT}
    T.civil(); T.tx(() => { state.npcs.find(n => n.id === 'NPC-CIV-T').relationScore = 3; state.meta.supplies = 10; state.meta.berries = 500; state.promises = []; });
    const help = UVP_NPC_ENGINE.wordHere().help; const a = UVP_NPC_ENGINE.giveWord('ajuda'); const money = state.meta.berries; const food = state.meta.supplies;
    const poor = UVP_NPC_ENGINE.wordHere().keep; T.tx(() => { state.meta.berries = 8000; }); const keep = UVP_NPC_ENGINE.wordHere().keep; const b = UVP_NPC_ENGINE.giveWord('cumprir');
    return { help, ok: a.ok, money, food, poor, keep: Boolean(keep), done: b.ok, left: state.meta.berries, status: state.promises[0].status };`);
  assert.equal(r.help.npcId, 'NPC-CIV-T'); assert.ok(r.ok);
  assert.deepEqual([r.money, r.food, r.poor, r.keep, r.done, r.left, r.status], [4500, 25, null, true, true, 1000, 'cumprida']);
});

// ---- 7. Saquear mercantes ----

const RAID = `${DEBT}
  const toSea = () => { T.tx(() => { if (!hasOwnShip()) { state.meta.shipName = 'Teimosa'; state.meta.hull = 100; } state.meta.water = 100; state.meta.food = 100; });
    const go = UVP_VOYAGE_ENGINE.voyageOptions ? null : null; const dest = ALL_ISLANDS.filter(i => i.sea === state.currentIsland.sea && i.code !== state.islandCode && !i.rumorOnly); let r = null; for (const d of dest) { r = UVP_VOYAGE_ENGINE.startVoyage(null, d.code, false); if (r.ok) break; } if (!r.ok) throw new Error(r.msg); };
  const prey = () => { for (let i = 0; i < 60; i++) { const m = L.merchantAhead(); if (m) return m; pass(1); } throw new Error('nenhum mercante'); };`;

t('RF-14 saque de mercante abre luta de verdade no mar, e quem vence leva o porão', () => {
  const r = run(boot(), `${RAID}
    const land = playerGate('raid_merchant'); toSea(); const m = prey(); const s0 = scene({ engineAction: { type: 'raid_merchant' } });
    const id = s0.combatState.defenderId; const labels = s0.options.map(o => o.engineAction && o.engineAction.type); const purse = state.meta.berries; const food = state.meta.supplies;
    T.set(id, 1); const w = T.go({ defenderId: id });
    return { land: land && land.blockedByRule, on: s0.combatState.active, title: s0.title, ground: s0.combatState.ground, labels, ended: w.ended, raid: w.accounts.raid, up: state.meta.berries - purse, food: state.meta.supplies - food, twice: L.merchantAhead(), home: m.homeCode };`);
  assert.equal(r.land, 'NEEDS_SEA'); assert.ok(r.on); assert.match(r.title, /Frente a frente/); assert.equal(r.ground, 'conves');
  assert.ok(r.labels.includes('combat') && !r.labels.includes('voyage_day'), r.labels.join());
  assert.equal(r.ended, 'vitoria'); assert.ok(r.raid.won && r.raid.berries > 0); assert.ok(r.up >= r.raid.berries); assert.equal(r.twice, null);
});

t('RF-15 o saque suja o nome na ilha de origem e chama a Marinha, mesmo sem levar nada', () => {
  const r = run(boot(), `${RAID}
    toSea(); const m = prey(); const home = ALL_ISLANDS.find(i => i.code === m.homeCode); const rep = islandReputationIn(state, home); const inf = state.reputationAxes.infamy;
    const s = scene({ engineAction: { type: 'raid_merchant' } }); const f = T.go({ defenderId: s.combatState.defenderId, act: 'fugir' }); const deeds = L.ensure().deeds || state.enginesV6.living.deeds;
    const chance = (extraPct) => { let k = 0; for (let i = 0; i < 1000; i++) if (pursuitPick({ total: 50e6, present: ['fac-mar'], extraPct }, i / 1000, 0.5)) k++; return k; };
    return { drop: islandReputationIn(state, home) - rep, inf: state.reputationAxes.infamy - inf, raid: f.accounts && f.accounts.raid, alarm: state.enginesV6.living.alarm, deed: JSON.stringify(state.enginesV6.living).includes('saque-mercante'), more: chance(RAID_RULES.alarmPct) - chance(0) };`);
  assert.equal(r.drop, -18); assert.ok(r.inf > 0); assert.equal(r.raid.won, false); assert.ok(r.alarm && r.deed); assert.equal(r.more, 400);
});

// ---- 2. Derrota grande ----

const BIG = `${RAID}
  const fall = (kind, side) => { T.tx(() => { state.enginesV6.arc1.status = 'concluido'; }); T.rank('S'); const foe = side || T.foe.id; T.rank('S', foe);
    for (let k = 0; k < 400; k++) { T.set('PLAYER', 1); T.set(foe, 100); let o = null; UVP_TRANSACTION_ENGINE.run({ name: 'Sonda', engines: ['TESTE'], persist: false, throwOnResultFalse: true, execute: () => { state.enginesV6.combat.turnCount = 2000 + k; o = JSON.parse(JSON.stringify(T.go({ defenderId: foe, act: 'observar' }))); return { ok: false, msg: 'sonda' }; } });
      if (o && o.fallen && ((o.fallen.big || {}).kind || null) === kind) { T.tx(() => { state.enginesV6.combat.turnCount = 2000 + k; }); return T.go({ defenderId: foe, act: 'observar' }); } } throw new Error('nenhuma derrota deu ' + kind); };`;

t('RF-16 derrota grande para a Marinha pode dar prisão; planejar a fuga sempre serve', () => {
  const r = run(boot(), `${BIG}
    T.poster(3000000); const f = fall('prisao'); const j = L.jailView(); const poster = state.enginesV6.living.posters['BNT-900'].estado; const shop = playerGate('buy_provisions'); const sail = playerGate('set_sail');
    T.tx(() => { state.meta.berries = 0; state.crew = state.crew.filter(m => m.id === 'crew:capitao' || m.role === 'Capitão').slice(0, 1); });
    const s = scene({ engineAction: { type: 'jail_act', choice: 'plano' } }); const opts = s.options.map(o => o.engineAction.type + ':' + o.engineAction.choice); const no = L.jailAct('pagar'); const soon = L.jailAct('fugir');
    while (!L.jailView().ready) scene({ engineAction: { type: 'jail_act', choice: 'plano' } });
    const out = scene({ engineAction: { type: 'jail_act', choice: 'fugir' } });
    return { big: f.fallen.big, taken: f.fallen.taken, gear: f.fallen.gearLost, j: Boolean(j), poster, shop: shop && shop.blockedByRule, sail: sail && sail.blockedByRule, title: s.title, opts, no: no.ok, soon: soon.ok, free: L.jailView(), back: state.enginesV6.living.posters['BNT-900'].estado, text: out.paragraphs[0].text };`);
  assert.equal(r.big.kind, 'prisao'); assert.equal(r.taken, null); assert.equal(r.gear, null);
  assert.ok(r.j); assert.equal(r.poster, 'capturado'); assert.deepEqual([r.shop, r.sail], ['JAILED', 'JAILED']);
  assert.match(r.title, /Na cela em/); assert.deepEqual(r.opts, ['jail_act:plano', 'jail_act:pagar', 'jail_act:esperar']);
  assert.deepEqual([r.no, r.soon, r.free, r.back], [false, false, null, 'ativo']); assert.ok(r.text.length > 20);
});

t('RF-17 da cela também se sai pagando ou com o bando, que volta ferido', () => {
  const r = run(boot(), `${BIG}
    T.poster(3000000); fall('prisao'); T.tx(() => { state.meta.berries = 9999999; }); const fine = L.jailView().fine; const pay = L.jailAct('pagar'); const left = state.meta.berries;
    pass(COMBAT_FLOW.defeat.big.restDays + 1); T.tx(() => { state.injuries = []; }); fall('prisao'); const n = []; let guard = 0;
    while (L.jailView() && guard++ < 8) n.push(scene({ engineAction: { type: 'jail_act', choice: 'esperar' } }).mechanicalNotes.join(' '));
    return { pay: pay.freed, paid: 9999999 - left, fine, days: n.length, last: n[n.length - 1], hurt: state.injuries.some(i => i.label === 'Corte no resgate' || i.type === 'Corte no resgate') || JSON.stringify(state.injuries).includes('Corte no resgate') };`);
  assert.ok(r.pay); assert.equal(r.paid, r.fine); assert.ok(r.fine >= 400000); assert.ok(r.days <= 4 && /Resgate pelo bando/.test(r.last), JSON.stringify(r)); assert.ok(r.hurt);
});

t('RF-18 navio perdido no mar: a viagem segue de carona, e vencer quem levou traz o navio de volta', () => {
  const r = run(boot(), `${BIG}
    toSea(); const name = state.meta.shipName; prey(); const s = scene({ engineAction: { type: 'raid_merchant' } }); const id = s.combatState.defenderId; const f = fall('navio', id);
    const vg = state.enginesV6.voyage.active; const own = hasOwnShip(); let g = 0; T.tx(() => { state.injuries = []; }); while (state.enginesV6.voyage.active && g++ < 60) UVP_VOYAGE_ENGINE.advanceVoyageDay();
    T.set('PLAYER', 100); T.set(id, 1); T.tx(() => { state.injuries = []; }); const w = T.go({ defenderId: id });
    return { big: f.fallen.big, own, ride: vg.passage, arrived: !state.enginesV6.voyage.active, ended: w.ended, ship: w.accounts.ship, back: state.meta.shipName === name };`);
  assert.equal(r.big.kind, 'navio'); assert.equal(r.own, false); assert.ok(r.ride && r.ride.work); assert.ok(r.arrived); assert.equal(r.ended, 'vitoria'); assert.ok(r.back, JSON.stringify(r));
});

t('RF-19 derrota grande não vem duas vezes seguidas, nem no arco 1, nem contra quem é mais fraco', () => {
  const r = run(boot(), `${BIG}
    const kinds = () => { const s = new Set(); for (let k = 0; k < 80; k++) { T.set('PLAYER', 1); T.set(T.foe.id, 100); const o = T.probe(k, { act: 'observar' }); if (o && o.fallen) s.add((o.fallen.big || {}).kind || 'comum'); } return [...s]; };
    T.rank('S'); T.tx(() => { state.enginesV6.arc1.status = 'ativo'; }); const arc = kinds(); T.tx(() => { state.enginesV6.arc1.status = 'concluido'; }); const open = kinds(); T.tx(() => { state.enginesV6.living.bigDefeatDay = day() - 2; }); const rest = kinds(); T.tx(() => { state.enginesV6.living.bigDefeatDay = 0; pass; }); T.rank('E'); const weak = kinds();
    return { arc, open, rest, weak };`);
  assert.deepEqual(r.arc, ['comum']); assert.ok(r.open.length > 1, JSON.stringify(r)); assert.deepEqual(r.rest, ['comum']); assert.deepEqual(r.weak, ['comum']);
});

// ---- 4. Morte de tripulante ----

const DEATH = `${DEBT}
  const risk = (on) => { T.tx(() => { state.meta.crewDeath = on; }); T.rank('S'); T.tx(() => { state.crew = state.crew.filter(m => !/m[eé]dic/i.test(m.role + ' ' + (m.classId || '') + ' ' + JSON.stringify(m.crewClass || ''))); });
    for (let k = 0; k < 600; k++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); const o = T.probe(k, { act: 'observar' }); if (o && o.ok && !o.ended && o.wounded && o.wounded.bad) { T.tx(() => { state.enginesV6.combat.turnCount = 1000 + k; }); return T.go({ act: 'observar' }); } } return null; };
  const hold = () => { T.set('PLAYER', 100); T.set(T.foe.id, 100); return T.go({ act: 'guarda' }); };`;

t('RF-20 morte só com a opção ligada, e nunca na rodada do primeiro aviso', () => {
  const off = run(boot({ crew: "['combatente', 'navegador']" }), `${DEATH} const o = risk(false); return { danger: o && o.danger || null, dead: o && o.dead || null, dying: state.enginesV6.combat.fight && state.enginesV6.combat.fight.dying || null };`);
  assert.deepEqual(off, { danger: null, dead: null, dying: null });
  const on = run(boot({ crew: "['combatente', 'navegador']" }), `${DEATH} const o = risk(true); const n = state.crew.length; const rounds = []; let g = 0; while (g++ < 6) { const x = hold(); rounds.push(x.dead ? 'morte' : x.danger ? x.danger.left : x.saved ? 'salvo' : x.ended || '-'); if (x.dead || x.ended) break; } return { first: o.danger, dead: o.dead || null, rounds, gone: n - state.crew.length, fallen: state.enginesV6.living.fallen.map(f => f.name), who: o.danger.name, enemy: state.npcs.find(x => x.id === T.foe.id).relationScore };`);
  assert.equal(on.first.fresh, true); assert.equal(on.dead, null); assert.deepEqual(on.rounds, [2, 1, 'morte']);
  assert.equal(on.gone, 1); assert.deepEqual(on.fallen, [on.who]); assert.ok(on.enemy <= -4);
});

t('RF-21 dá para salvar quem caiu, e a escolha está na cena', () => {
  const r = run(boot({ crew: "['combatente', 'navegador']" }), `${DEATH} const o = risk(true); T.set('PLAYER', 100); T.set(T.foe.id, 100); const s = T.scene({ type: 'combat_guard' }); const opt = s.options.find(x => x.engineAction.type === 'combat_save'); const free = opt && UVP_NARRATIVE_ENGINE.readFreeMove('salvar ' + o.danger.name); T.set('PLAYER', 100); const x = T.go({ act: 'salvar' }); return { opt: opt && opt.label, free: free && free.meta.engineAction.type, saved: x.saved, dying: (state.enginesV6.combat.fight || {}).dying || null, alive: state.crew.some(m => m.name === o.danger.name), none: T.go({ act: 'salvar' }).ok };`);
  assert.match(r.opt, /tirar .* dali/); assert.equal(r.free, 'combat_save'); assert.equal(r.saved.by, 'capitao'); assert.equal(r.dying, null); assert.ok(r.alive); assert.equal(r.none, false);
});

t('RF-22 o bando fica de luto, o funeral ajuda, e corpo sem enterro pesa', () => {
  const r = run(boot({ crew: "['combatente', 'navegador']" }), `${DEATH} risk(true); const m0 = Object.assign({}, state.crewMorale); hold(); hold(); hold(); const m1 = Object.assign({}, state.crewMorale); const card0 = renderCrewMemorialHtml(); T.go({ act: 'fugir' });
    T.set('PLAYER', 100); T.tx(() => { state.injuries = []; }); const s = scene(); const opt = s.options.find(o => o.engineAction && o.engineAction.type === 'crew_funeral'); const loyal = state.crewMorale.loyalty; H.days(5); const heavy = state.crewMorale.loyalty; const before = state.crewMorale.morale; const f = L.crewFuneral(); const texts = []; for (let i = 0; i < 8; i++) texts.push(scene().paragraphs.map(p => p.emotion).join());
    return { card0, card1: renderCrewMemorialHtml(), m0: m0.morale, m1: m1.morale, opt: opt && opt.label, loyal, heavy, up: state.crewMorale && f.ok, waiting: L.mourningView().waiting, again: L.crewFuneral().ok, grief: texts.some(x => /Luto/.test(x)), saved: JSON.parse(JSON.stringify(state.enginesV6.living.fallen)).length };`);
  assert.ok(r.m1 < r.m0); assert.match(r.opt, /^Enterrar /); assert.ok(r.heavy < r.loyal, JSON.stringify(r)); assert.ok(r.up); assert.equal(r.waiting, null); assert.equal(r.again, false); assert.ok(r.grief); assert.equal(r.saved, 1);
  assert.match(r.card0, /Quem o bando perdeu[\s\S]*Ainda sem enterro/); assert.match(r.card1, /Enterro no dia/);
});


// ---- 8. O resto da linha 0.18.0 ----

const ARC1 = `const a1 = () => state.enginesV6.arc1; const DAY = () => state.enginesV6.worldSim.day; const LW = UVP_LIVING_WORLD;
  T.tx(() => { state.crew = []; const a = a1(); a.status = 'ativo'; a.completedDay = null; });
  const tick = () => { state.meta.sceneNumber += 1; let n = []; UVP_TRANSACTION_ENGINE.run({ name: 'cena de teste', engines: ['UVP_NARRATOR'], execute: (tx) => { n = UVP_ARC1.tick(state.meta.sceneNumber, tx); return { ok: true }; } }); return n; };
  const ticks = (k) => { const n = []; for (let i = 0; i < k; i++) n.push(...tick()); return n; };
  const who = (c) => state.recruitCandidates.filter(x => x.classId === c).length;
  const hash = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h / 4294967296; };`;

t('RF-23 arco 1 anda pelo calendário: cenas não trazem a rival, nem gente pedindo vaga', () => {
  const r = run(boot({ crew: '[]' }), `${ARC1}
    T.tx(() => { a1().startedDay = DAY(); let k = 0; while (Math.floor(hash('arc1-rival-dia|' + a1().seedKey) * 4) !== 2) a1().seedKey = 'dia' + k++; });
    const early = ticks(20); const met0 = state.rivalCrew.met; const cand0 = state.recruitCandidates.length; const boss = Boolean(a1().antagonist); const fight = Boolean(UVP_ARC1.beats(state.meta.sceneNumber + 1).confront);
    const d0 = DAY(); let guard = 0; while (!state.rivalCrew.met && guard++ < 6) { H.days(1); tick(); }
    return { met0, cand0, boss, fight, waited: DAY() - d0, met: state.rivalCrew.met, cand1: state.recruitCandidates.length, early };`);
  assert.deepEqual([r.met0, r.cand0, r.boss, r.fight, r.waited, r.met, r.cand1], [false, 0, true, true, 2, true, 0], JSON.stringify(r));
});

t('RF-24 quem se oferece viu o capitão agir, espera uns dias, e só uma vez; quem procura acaba achando', () => {
  const r = run(boot({ crew: '[]' }), `${ARC1}
    const all = () => state.recruitCandidates.length; ticks(6); const before = all(); const ask0 = UVP_ARC1.companionWanted(); UVP_ARC1.dealWithAntagonist('povo'); const soon = ticks(3).length && all(); H.days(CREW_MEET.firstDays); const n = ticks(3); const after = all();
    T.tx(() => { state.recruitCandidates = []; }); const more = ticks(8); const ask1 = UVP_ARC1.companionWanted(); const name = a1().antagonist.name;
    T.tx(() => { state.enginesV6.crewLife.meet = { lastDay: null, since: 0, misses: CREW_MEET.seek.maxMisses, seeks: {} }; });
    advanceScene('Procurar alguém para o bando', 'Rui Maré anda pelas docas.', { silentRender: true, engineAction: { type: 'seek_companion' } });
    return { before, ask0, soon: Number(soon) || 0, after, said: n.some(x => x.includes('viu o que o capitão fez com ' + name)), again: more.length, ask1, found: all() };`);
  assert.deepEqual(r, { before: 0, ask0: { classId: null, free: false }, soon: 0, after: 1, said: true, again: 0, ask1: { classId: null, free: true }, found: 1 });
});

t('RF-25 o antagonista só vai atrás de quem mexeu com ele; esquecido, a rival fica com o cofre', () => {
  const play = (stir) => run(boot({ crew: '[]' }), `${ARC1}
    ticks(2); T.tx(() => { UVP_ARC1.meetRival(); }); const home = a1().antagonist.islandCode; if (${stir}) UVP_ARC1.dealWithAntagonist('povo');
    H.go(ALL_ISLANDS.find(i => i.sea === 'Mar do Leste' && i.code !== home && !i.rumorOnly).code); const n = ticks(12); const soon = a1().antagonist.islandCode === home;
    H.days(2); n.push(...tick()); const came = a1().antagonist.islandCode === state.islandCode; H.days(9); n.push(...tick()); const m = a1().milestones.antagonista;
    return { soon, came, how: m && m.how, holder: a1().antagonist.holder === state.rivalCrew.captainName, notes: n.filter(x => /cofre/.test(x)) };`);
  const stirred = play(true); const calm = play(false);
  assert.deepEqual([stirred.soon, stirred.came, stirred.how], [true, true, null], JSON.stringify(stirred));
  assert.deepEqual([calm.soon, calm.came, calm.how, calm.holder], [true, false, 'rival', true], JSON.stringify(calm));
  assert.match(calm.notes[0], /Um pescador que vem de/);
});

t('RF-26 no arco 5 só pede vaga quem leu um feito novo no cartaz', () => {
  const r = run(boot({ crew: '[]' }), `const asks = (k) => { let n = 0; for (let i = 0; i < k; i++) { H.scene().forEach(x => { if (/cabe gente no navio/.test(x)) n += 1; }); state.recruitCandidates = []; } return n; };
    H.go('GL-230'); H.scene(); H.go('GL-390'); asks(2); const wait = H.A().arcs.arc5 && H.A().arcs.arc5.status; const none = asks(6);
    T.poster(3000000); T.tx(() => { state.enginesV6.living.publicFeats = 1; }); const one = asks(6); T.tx(() => { state.enginesV6.living.publicFeats = 2; }); const two = asks(6);
    H.days(40); asks(3); return { wait, none, one, two, phase: H.A().phase, card: renderArcsCard() };`);
  assert.deepEqual([r.wait, r.none, r.one, r.two, r.phase], ['esperando', 0, 1, 1, null], JSON.stringify(r).slice(0, 400));
  assert.match(r.card, /com menos de três a bordo/);
});

t('RF-27 sempre três Supernovas, pelos feitos: quem fez mais entra, e pode valer mais que o capitão', () => {
  const rules = run(boot(), `const m = [{ id: 'A', classId: 'combatente', rightHand: true }, { id: 'B', classId: 'medico' }, { id: 'C', classId: 'navegador' }];
    const top = rankPublicDeeds(m, { B: 5, C: 3 }); const tie = rankPublicDeeds(m, {}); const b = supernovaBounties({ captain: { id: 'P', bounty: 1e6, rank: 'C', feats: 0 }, crew: [{ id: 'B', bounty: 9e7, rank: 'S', feats: 9 }, { id: 'C', bounty: 0, rank: 'E', feats: 0 }] });
    return { top: [top.first.id, top.second.id], tie: [tie.first.id, tie.tied.length], b };`);
  assert.deepEqual([rules.top, rules.tie], [['B', 'C'], ['A', 2]]);
  assert.ok(rules.b.crew[0] > rules.b.captain && rules.b.captain >= 1e8 && rules.b.crew[1] >= 1e8, JSON.stringify(rules.b));
  const r = run(boot({ crew: "['combatente', 'navegador', 'medico', 'vigia']" }), `H.toCrisis(); const id = state.crew.map(m => m.id); T.tx(() => { H.A().feats = { [id[2]]: 60, [id[3]]: 6 }; state.enginesV6.living.posters = {}; });
    const c = UVP_ARCS.climax(H.beats().acts[0].id); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); const sn = H.A().supernovas; const val = (k) => UVP_ARCS.status().supernovas[k].bounty;
    return { ok: c.ok, msg: c.msg, ids: sn.map(s => id.indexOf(s.id)), over: val(1) > val(0), all: [0, 1, 2].every(k => val(k) >= ARC_TUNING.SUPERNOVA_THRESHOLD) };`);
  assert.deepEqual([r.ok, r.ids, r.over, r.all], [true, [-1, 2, 3], true, true], JSON.stringify(r));
});

t('RF-28 quem morre antes do cartaz dá a vaga ao próximo; sem próximo, o Governo imprime o nome do morto', () => {
  const play = (deaths) => run(boot({ start: { crewDeath: true } }), `H.toCrisis(); const id = state.crew.map(m => m.id); T.tx(() => { H.A().feats = { [id[0]]: 5 }; });
    const c = UVP_ARCS.climax(H.beats().acts[0].id); const pend = Boolean(H.beats().third); const lost = state.crew[0]; const last = state.crew[2].id;
    T.tx(() => { for (let i = 0; i < ${deaths}; i++) { const m = state.crew.shift(); state.enginesV6.living.fallen.push({ id: m.id, name: m.name, role: 'Combatente', day: 1, foe: 'X', place: '', atSea: false, buriedDay: null }); } });
    UVP_ARCS.chooseThird(last); const sn = H.A().supernovas; const p = Object.values(state.enginesV6.living.posters).find(x => x.alvo === 'crew:' + lost.id);
    return { ok: c.ok, pend, n: sn.length, lost: sn.some(s => s.id === lost.id), estado: p && p.estado };`);
  const one = play(1); const two = play(2);
  assert.deepEqual([one.ok, one.pend, one.n, one.lost], [true, true, 3, false], JSON.stringify(one));
  assert.deepEqual([two.n, two.lost, two.estado], [3, true, 'morto'], JSON.stringify(two));
});

t('RF-29 culpa só com prova: ato escondido fica escondido, e a prova é o que o denuncia', () => {
  const r = run(boot(), `const LW = UVP_LIVING_WORLD; LW.ensure(); const deeds = () => state.enginesV6.living.deeds; const quiet = []; const loud = [];
    for (let i = 0; i < 30; i++) quiet.push(LW.recordDeed({ kind: 'briga', key: 'q' + i, witnessed: false }).deed.id); for (let i = 0; i < 30; i++) loud.push(LW.recordDeed({ kind: 'briga', key: 'l' + i, witnessed: false, proof: 'Uma bota ficou no cais.' }).deed.id);
    H.days(30); const known = (ids) => deeds().filter(d => ids.includes(d.id) && d.knownDay !== null).length; const q = known(quiet); const l = known(loud);
    const hid = LW.recordDeed({ kind: 'briga', key: 'z', witnessed: false }).deed; const no = LW.discoverDeed(hid.id); const yes = LW.discoverDeed(hid.id, 'O capitão deixou o chapéu lá.');
    return { q, l, no: no.code, yes: yes.ok, rumor: state.rumors.find(x => x.deedId === hid.id).trueVersion };`);
  assert.equal(r.q, 0); assert.ok(r.l > 10, String(r.l)); assert.equal(r.no, 'NO_PROOF'); assert.equal(r.yes, true); assert.match(r.rumor, /chapéu lá\.$/);
});

const DUEL = `const F = UVP_COMBAT_RESOLVER; const rc = () => state.rivalCrew; T.tx(() => { state.enginesV6.arc1.status = 'ativo'; }); UVP_ARC1.meetRival(); T.tx(() => { state.enginesV6.arc1.status = 'concluido'; state.enginesV6.combat.fight = null; });
  const cap = () => rc().captainNpcId; const npc = () => state.npcs.find(n => n.id === cap()); const go = (input) => F.exchange(Object.assign({ defenderId: cap() }, input));`;

t('RF-30 duelo com o rival é luta de verdade, só dos dois, sem roubo nem morte', () => {
  const r = run(boot(), `${DUEL}
    const face0 = F.canFace(cap()); const s = advanceScene('Duelar', 'Rui Maré aceita.', { silentRender: true, engineAction: { type: 'rival_duel' } }); const cs = state.currentScene.combatState; const face1 = F.canFace(cap());
    const c = F.roundChoices(cap()); T.set(cap(), 1); T.set('PLAYER', 100); const crew = []; let o = null; for (let i = 0; i < 6 && !(o && o.ended); i++) { o = go({ lethal: true }); crew.push(o.crew.length); }
    return { face0, foe: cs && cs.active && cs.defenderId === cap(), face1, crew: Math.max(...crew), seen: c.crew, goal: c.goal, ended: o.ended, loot: o.loot, duel: o.accounts.duel, alive: npc().alive !== false && !UVP_WORLD_SYNC.isActorDead(cap()), nota: rc().nota, over: state.enginesV6.living.duel };`);
  assert.deepEqual([r.foe, r.face1, r.crew, r.seen, r.goal, r.loot, r.alive, r.nota, r.over], [true, true, 0, 0, null, null, true, 2, null], JSON.stringify(r));
  assert.ok(r.duel.honored && r.duel.won, JSON.stringify(r));
});

t('RF-31 perder o duelo custa só a ferida e honra; correr dele pesa contra', () => {
  const r = run(boot(), `${DUEL}
    T.poster(3000000); const b0 = state.meta.berries; UVP_ARC1.openDuel(); let o = null; for (let i = 0; i < 40 && !(o && o.ended); i++) { T.set('PLAYER', 1); T.set(cap(), 100); o = go({ act: 'parado' }); }
    const lost = { ended: o.ended, money: b0 - state.meta.berries, taken: o.fallen && o.fallen.taken, big: o.fallen && o.fallen.big, fame: o.fallen && o.fallen.fame, wound: state.injuries.length, nota: rc().nota };
    const weak = UVP_ARC1.openDuel(); T.set('PLAYER', 100); H.days(1); T.set('PLAYER', 100); const ok = UVP_ARC1.openDuel().ok; const f = go({ act: 'fugir' }); return { lost, weak: weak.ok, ok, fled: f.ended, honored: f.accounts.duel.honored, nota: rc().nota };`);
  assert.deepEqual(r.lost, { ended: 'derrota', money: 0, taken: null, big: null, fame: null, wound: 1, nota: 2 });
  assert.deepEqual([r.weak, r.ok, r.fled, r.honored, r.nota], [false, true, 'recuo', false, 1], JSON.stringify(r));
});

t('RF-32 luta por assento: o dono mora numa ilha, a cena oferece, e vencer mexe no assento', () => {
  const r = run(boot(), `const LW = UVP_LIVING_WORLD; const F = UVP_COMBAT_RESOLVER; LW.ensure(); const found = []; const names = {};
    ALL_ISLANDS.filter(i => ['Novo Mundo', 'Grande Linha'].includes(regionOfPlace(i))).forEach(i => { H.go(i.code); const s = LW.seatHere(); if (s) { found.push(i.code); names[s.name] = i.code; } });
    const yk = state.yonkou.find(y => /Viana/.test(y.name)); H.go(names['Hortênsia Viana'] || found[0]); const here = LW.seatHere(); T.tx(() => { state.injuries = []; });
    advanceScene('Olhar o porto', 'Rui Maré olha.', { silentRender: true }); const opt = state.currentScene.options.find(o => o.engineAction && o.engineAction.type === 'seat_challenge');
    advanceScene('Desafiar', 'Rui Maré vai.', { silentRender: true, engineAction: { type: 'seat_challenge' } }); const cs = state.currentScene.combatState; const id = cs.defenderId; const rank = state.npcs.find(n => n.id === id).rank;
    T.set(id, 1); T.set('PLAYER', 100); const o = F.exchange({ defenderId: id }); let g = 0, last = o; while (!last.ended && g++ < 20) { T.set('PLAYER', 100); T.set(id, 1); last = F.exchange({ defenderId: id }); }
    const mine = state.yonkou.concat(state.shichibukai).filter(s => s.origin === 'Jogador').length; const holds = state.yonkou.concat(state.shichibukai).some(s => String(s.name).includes(here.name));
    H.go('GL-001'); const none = LW.challengeSeat(); return { seats: found.length, here, opt: opt && opt.label, active: cs.active, name: cs.enemy, rank, ended: last.ended, holds, mine, none: none.ok };`);
  assert.ok(r.seats >= 6, String(r.seats)); assert.match(r.opt || '', /^Desafiar /); assert.equal(r.name, r.here.name); assert.equal(r.rank, r.here.tier);
  assert.ok(r.active && !r.holds && !r.none, JSON.stringify(r)); assert.equal(r.mine, r.here.kind === 'yonkou' ? 1 : 0);
});

t('RF-33 até duas pessoas da mesma classe no bando, e nunca a mesma subclasse', () => {
  const r = run(boot(), `const P = (classId, subclass) => ({ classId, subclass }); const c = CREW_CLASSES.find(x => x.id === 'combatente').subclasses; const list = [P('combatente', c[0])];
    return { two: crewCompositionCheck(list, P('combatente', c[1])).ok, same: crewCompositionCheck(list, P('combatente', c[0])).ok, three: crewCompositionCheck(list.concat(P('combatente', c[1])), P('combatente', c[2])).ok };`);
  assert.deepEqual(r, { two: true, same: false, three: false });
});

// ---- No celular (390 x 844): cada item visto e tocado na tela ----

const SHOTS = process.env.RF_SHOTS || '';
/**
 * Abre o jogo limpo, monta a situação com `code` (que desenha a tela e devolve dados), confere largura e erros e fotografa `target`.
 * @param {string} name @param {string} code @param {string} target expressão que acha o elemento da foto
 * @param {(r: any) => void} check @param {{crew?: string, fresh?: boolean}} [o] fresh: sem campanha montada
 */
async function phone(name, code, target, check, o = {}) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  let browser = null;
  try {
    browser = await openRealBrowser();
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    if (!o.fresh) { await page.eval(ARCS_DRIVER); await page.eval(FIGHT_SETUP(o.crew)); }
    const r = await page.eval(`(async () => {
      const until = async (f) => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await new Promise(ok => setTimeout(ok, 50)); } throw new Error('não apareceu: ' + f); };
      /** O menor elemento visível da aba com esse texto. */
      const seek = (tab, re) => until(() => { document.querySelectorAll('#tab-' + tab + ' details').forEach(d => { d.open = true; }); const all = [...document.querySelectorAll('#tab-' + tab + ' *')].filter(x => re.test(x.textContent) && x.getBoundingClientRect().height); const el = all[all.length - 1]; if (el) el.id = 'foto'; return el; });
      const show = (tab) => { if (tab === 'jogar') renderJogar(); jumpToTab(tab); };
      const tap = async (type) => { const n = state.meta.sceneNumber; const op = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === type); if (!op) throw new Error('sem a escolha ' + type + ': ' + state.currentScene.options.map(x => x.label).join(' | ')); const b = await until(() => document.querySelector('[data-opt="' + op.id + '"]')); const box = b.closest('details'); if (box) box.open = true; b.click(); await until(() => state.meta.sceneNumber !== n); return op.label; };
      const offer = async (type, max) => { for (let i = 0; i < max; i++) { const op = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === type); if (op) return op.label; scene({}); } throw new Error('a cena não ofereceu ' + type); };
      ${code}
    })()`);
    check(r);
    assert.ok(await page.eval('document.documentElement.scrollWidth - innerWidth') <= 0, 'sobra de largura');
    assert.deepEqual(page.exceptions, [], 'sem erro na página');
    if (SHOTS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; }); ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy({ top: -80, behavior: 'instant' }); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SHOTS, name.split(' ')[1].replace(':', '') + '.png'), Buffer.from(shot.data, 'base64'));
    }
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  } finally {
    if (browser) browser.close();
  }
}
const SCENE = "document.getElementById('cena-atual')";

await phone('RF-N01 01-criacao-ritmo: a escolha é tocada na criação e vai para o save', `
  document.getElementById('init-cap-only').value = 'Nara Quilha';
  // A criação vem em quatro passos: ritmo e risco ficam no último, junto com o poder.
  for (let i = 0; i < 3; i++) document.getElementById('btn-step-next').click();
  document.querySelector('details[data-fold="ritmo"] summary').click(); document.querySelector('input[name="init-pace"][value="bem_lento"]').click(); (await until(() => document.getElementById('init-crew-death'))).click();
  const d = await until(() => { const x = document.querySelector('details[data-fold="ritmo"]'); return x && /pode morrer/.test(x.querySelector('summary').textContent) && x; });
  return { name: document.getElementById('init-cap-only').value, title: d.querySelector('summary').textContent, open: d.open, small: [...d.querySelectorAll('label')].filter(l => l.getBoundingClientRect().height < 44).length };`,
'document.querySelector(\'details[data-fold="ritmo"]\')', (r) => {
  assert.deepEqual([r.name, r.open, r.small], ['Nara Quilha', true, 0]); assert.match(r.title, /Bem lento, tripulante pode morrer/);
}, { fresh: true });

await phone('RF-N02 02-muro-na-ficha: a ficha diz o que falta para passar do muro', `${WALL}
  wall('haki', 1); UVP_POWER_ENGINE.trainSystem('haki', 't'); selectedCrewSheetName = 'Rui Maré'; show('tripulacao');
  return (await seek('tripulacao', /Sozinho ele não passa daqui/)).textContent;`,
"document.getElementById('foto').parentElement", (r) => assert.match(r, /Sozinho ele não passa daqui/));

await phone('RF-N03 03-ilha-lembra: a ilha que sofreu com o bando cobra mais caro e diz por quê', `${ISLE}
  rep(-60); UVP_LIVING_WORLD.recordDeed({ kind: 'ataque-civis', code: state.islandCode, key: 'foto', rank: 'D' }); show('local');
  return { text: (await seek('local', /Portas fechadas|Cobram caro/)).textContent, mult: price() };`,
"document.getElementById('foto').parentElement", (r) => { assert.ok(r.text.length > 20); assert.ok(r.mult > 1.2, JSON.stringify(r)); });

await phone('RF-N04 04-divida: pegar dinheiro com gente perigosa mostra quem emprestou e o prazo', `${DEBT}
  lawless(); show('local'); const b = await until(() => document.getElementById('btn-take-loan')); const box = b.closest('details'); if (box) box.open = true; b.click(); await until(() => state.debts.length === 1);
  const who = state.npcs.find(n => n.id === state.debts[0].lenderId).name; return { who, text: (await seek('local', new RegExp('emprest.*' + who + '|' + who + '.*(dia|prazo)', 's'))).textContent };`,
"document.getElementById('foto').parentElement", (r) => assert.ok(r.text.includes(r.who)));

await phone('RF-N05 05-mercante: no mar, a cena oferece o saque e o toque abre a luta', `${RAID}
  toSea(); prey(); const label = await offer('raid_merchant', 12); show('jogar'); await tap('raid_merchant'); const cs = state.currentScene.combatState; return { label, fight: Boolean(cs && cs.active) };`,
SCENE, (r) => { assert.match(r.label, /mercante|carga|Saquear/i); assert.ok(r.fight); });

await phone('RF-N06 06-prisao: preso, o capitão só tem as saídas da cela', `${BIG}
  T.poster(3000000); fall('prisao'); scene({ engineAction: { type: 'jail_act', choice: 'plano' } }); show('jogar'); return state.currentScene.options.map(x => x.engineAction.type);`,
SCENE, (r) => assert.ok(r.length >= 3 && r.every(x => x === 'jail_act'), JSON.stringify(r)));

await phone('RF-N07 07-risco-de-morte: a cena avisa antes e oferece salvar', `${DEATH}
  risk(true); T.set('PLAYER', 100); T.set(T.foe.id, 100); T.scene({ type: 'combat_guard' }); show('jogar'); const o = state.currentScene.options.find(x => x.engineAction.type === 'combat_save'); return { label: o && o.label, board: (document.getElementById('cena-luta-risco') || { textContent: '' }).textContent };`,
"document.getElementById('cena-luta')", (r) => { assert.match(r.label || '', /dali/); assert.match(r.board, /pode morrer aqui/); }, { crew: "['combatente', 'navegador']" });

await phone('RF-N08 08-luto: o bando enterra quem perdeu, e a tela da tripulação guarda o nome', `${DEATH}
  risk(true); hold(); hold(); hold(); T.go({ act: 'fugir' }); T.set('PLAYER', 100); T.tx(() => { state.injuries = []; }); scene({}); show('jogar'); await tap('crew_funeral'); show('tripulacao');
  return (await until(() => document.getElementById('trip-memorial'))).textContent;`,
"document.getElementById('trip-memorial')", (r) => { assert.match(r, /luto por/); assert.match(r, /Enterro no dia/); }, { crew: "['combatente', 'navegador']" });

await phone('RF-N09 09-duelo: o duelo com o capitão rival abre a luta só dos dois', `${DUEL}
  T.scene({ type: 'rival_duel' }); show('jogar'); const cs = state.currentScene.combatState; return { on: Boolean(cs && cs.active && cs.defenderId === cap()), text: document.getElementById('cena-luta').textContent };`,
SCENE, (r) => assert.ok(r.on && r.text.length > 20));

await phone('RF-N10 10-assento: quem encontra o dono de um assento em casa pode desafiar', `${DEBT}
  const code = ALL_ISLANDS.filter(i => ['Novo Mundo', 'Grande Linha'].includes(regionOfPlace(i))).map(i => i.code).find(c => { H.go(c); return UVP_LIVING_WORLD.seatHere(); }); H.go(code); const label = await offer('seat_challenge', 8); show('jogar'); await until(() => { const b = [...document.querySelectorAll('[data-opt]')].find(x => x.textContent.includes(label)); if (b) b.id = 'foto'; return b; }); return label;`,
"document.getElementById('foto')", (r) => assert.match(r, /^Desafiar /));

// FIM DOS TESTES

console.log(`\n${passed}/${total} testes passaram`);
process.exit(passed === total ? 0 : 1);
