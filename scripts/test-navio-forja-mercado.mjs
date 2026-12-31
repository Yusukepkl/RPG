#!/usr/bin/env node
// Navio, forja e mercado (ADR 0025): obra e troca de navio, encomenda, arma com nome, tratos, carga entre ilhas, criaturas e taverna.
// NF_ONLY=ID[,ID] roda só esses testes. NF_SHOTS=pasta grava as telas (NF-22).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.NF_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Preparo comum. seek(teste) anda os dias até a cena ter o que o teste procura; at(ilha) atraca nela; sail(n) põe o bando no mar. */
const DRIVER = `const C = UVP_CRAFT_ENGINE; const EC = UVP_ECON_ENGINE; const EQ = UVP_EQUIPMENT_ENGINE; const v6 = () => state.enginesV6;
  const today = () => v6().worldSim.day; const offers = (s) => C.portOffers(s || 0); const act = (a, choice) => C.portAct({ act: a, choice });
  const money = (n) => T.tx(() => { state.meta.berries = n; }); const at = (code) => { H.go(code); T.tx(() => { state.islandCode = code; }); };
  const sail = (days, sea) => T.tx(() => { v6().voyage.active = { fromLocId: 'a', toLocId: 'b', fromCode: state.islandCode, toCode: state.islandCode, fromName: 'A', toName: 'B', path: [sea || 'Mar do Leste'], totalDays: days, daysRemaining: days, waterPerDay: 0, foodPerDay: 0, passage: null, weatherRiskPct: 0, ambushRiskPct: 0, route: 'direta', driftDays: 0, incidents: [], startedDay: 1 }; });
  const land = () => T.tx(() => { v6().voyage.active = null; }); const day = (n) => { for (let i = 0; i < n; i++) { T.tx(() => { state.meta.supplies = 80; v6().voyage.crewFatigue = 10; }); const r = UVP_WORLD_SIM.advanceDays(1); if (!r || r.ok === false) throw new Error('dia: ' + JSON.stringify(r)); } };
  const seek = (good, max) => { for (let d = 0; d < (max || 900); d++) { for (let s = 0; s < 3; s++) { const o = offers(s); if (good(o)) return o; } T.tx(() => { v6().worldSim.day += 1; }); } throw new Error('nenhum dia serviu'); };
  const has = (id) => (o) => o.some(x => x.id === 'porto-' + id); const allies = (n) => T.tx(() => { UVP_LIVING_WORLD.ensure(); v6().social.localReputation[state.islandCode] = n; });
  const raw = (id, n) => T.tx(() => { if (!state.shipInventory.some(x => x.id === id)) state.shipInventory.push({ id, item: id, qty: 0 }); v6().craft.inventory[id] = n; });
  const stock = (key, n) => T.tx(() => { EC.ensureIslandRecord(state.islandCode).stocks[key] = n; }); const good = (key) => C.portView().trade.goods.find(g => g.key === key);
  const clean = (r) => (r.lines || []).every(l => l.length > 20 && !/\\d|undefined|null|NaN/.test(l));
  const arm = (rank) => { const it = ensureItemsCatalog().find(i => i.slot === 'arma' && i.tier === (rank || 'C')); const g = EQ.acquire(it.id, { source: 'teste' }); EQ.equip(g.instId); return g.instId; }; const inst = (id) => v6().gear.items[id];
  const win = () => { let r; for (let i = 0; i < 40; i++) { T.tx(() => { v6().combat.duel = null; v6().combat.fight = null; }); T.set('PLAYER', 100); T.breath(100); T.set(T.foe.id, 900); T.fight(); T.set(T.foe.id, 1); T.set('PLAYER', 100); T.breath(100); r = T.go({ act: 'golpe' }); if (r.ended) return r; } throw new Error('a luta não acabou: ' + JSON.stringify(r).slice(0, 300)); };
  T.tx(() => { state.meta.shipName = 'Teste'; }); money(5000000);`;

function boot(o = {}) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(o.crew, o.start), r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${DRIVER} ${code} })()`, sb)) ?? 'null');

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e); }
}

// ---- 12. Navio ----

await t('NF-01 obra custa, leva dias parado no porto, melhora a viagem e respeita o porte do navio', () => {
  const r = run(boot(), `
    const mod = () => UVP_CREW_ENGINE.getCrewModifiers().voyageDaysMult; const m0 = mod(); const part = () => C.portView().ship.parts.find(p => p.part === 'velas'); const cost = part().cost; const b0 = state.meta.berries;
    const x = C.upgradeShip('velas'); const spent = b0 - state.meta.berries; const two = C.upgradeShip('casco').ok; const left = C.portView().ship.work.left; sail(20); day(2); const sea = C.portView().ship.work.left; land(); day(left - 1); const before = part().level; day(1);
    return { ok: x.ok, paid: spent === cost && cost > 0, two, left, sea, before, after: part().level, faster: mod() < m0, capped: part().done, why: part().why };`);
  assert.deepEqual(r, { ok: true, paid: true, two: false, left: 4, sea: 4, before: 0, after: 1, faster: true, capped: true, why: 'Navio deste porte não aguenta mais que isso.' });
});

await t('NF-02 sem navio, sem dinheiro ou sem mercadoria no porto, não há obra', () => {
  const r = run(boot(), `money(10); const poor = C.upgradeShip('casco').msg; money(5000000); stock('resin', 0); const dry = C.upgradeShip('casco').msg; T.tx(() => { state.meta.shipName = ''; }); return { poor, dry, none: C.portView().ship, trade: C.portView().trade };`);
  assert.match(r.poor, /dinheiro/i);
  assert.match(r.dry, /não tem/);
  assert.deepEqual([r.none, r.trade], [null, null]);
});

await t('NF-03 navio maior só aparece em ocasião: presa de luta grande no mar, ou estaleiro de ilha aliada, e demora a repetir', () => {
  const r = run(boot(), `
    day(3); const port = Boolean(v6().craft.shipOffer); sail(30); T.rank('E'); win(); const small = Boolean(v6().craft.shipOffer); T.rank('A'); const w = win(); const o = v6().craft.shipOffer; const ids = offers().map(x => x.id); const first = offers().every(x => x.first || x.key !== 'navio-novo');
    const y = act('navio', 'vender'); T.rank('A'); win(); const again = Boolean(v6().craft.shipOffer);
    return { port, small, how: w.ended, kind: o && o.kind, cls: o && o.classId, ids, first, sold: y.ok, clean: clean(y), again };`);
  const y = run(boot(), `allies(0); day(20); const neutral = Boolean(v6().craft.shipOffer); let yard = null; for (let i = 0; i < 80 && !yard; i++) { allies(90); day(1); yard = v6().craft.shipOffer; } money(10); const poor = offers().map(o => o.id).filter(o => /navio/.test(o)); return { neutral, yard: yard && [yard.kind, yard.price > 0], poor };`);
  assert.deepEqual([r.port, r.small, r.kind, r.cls, r.first, r.sold, r.clean, r.again], [false, false, 'presa', 'escuna', true, true, true, false]);
  assert.deepEqual(r.ids.filter(x => /navio/.test(x)), ['porto-navio-ficar', 'porto-navio-vender', 'porto-navio-largar']);
  assert.deepEqual(y, { neutral: false, yard: ['estaleiro', true], poor: ['porto-navio-largar'] });
});

await t('NF-04 trocar de navio leva a carga, deixa a obra e pesa no bando', () => {
  const r = run(boot(), `
    T.tx(() => { v6().craft.ships = { Teste: { classId: 'barco', parts: { casco: 1, velas: 0, canhoes: 0 }, work: null } }; v6().econ.hold = { ship: 'Teste', goods: { resin: { n: 10, paid: 5 } } }; state.crewMorale.morale = 70; v6().craft.shipOffer = { kind: 'presa', classId: 'escuna', name: 'Sem Pressa', price: 0, code: null, until: today() + 2 }; });
    const x = act('navio', 'ficar'); const p = C.portView(); return { ok: x.ok, clean: clean(x), name: state.meta.shipName, label: p.ship.label, levels: p.ship.parts.map(q => q.level), own: p.hold.own, cap: p.hold.cap, hull: v6().craft.wear.hull, morale: state.crewMorale.morale, old: Boolean(v6().craft.ships.Teste), twice: act('navio', 'ficar').ok };`);
  assert.deepEqual(r, { ok: true, clean: true, name: 'Sem Pressa', label: 'Escuna', levels: [0, 0, 0], own: 10, cap: 35, hull: 75, morale: 66, old: false, twice: false });
});

// ---- 13. Forja ----

await t('NF-05 encomenda pede material de criatura, leva dias, é buscada no mesmo porto e não espera para sempre', () => {
  const r = run(boot(), `
    const n = C.portView().forge.recipes.length; const no = C.orderForge('gume-de-presa').msg; raw('MAT-PRESA', 2); const x = C.orderForge('gume-de-presa'); const used = v6().craft.inventory['MAT-PRESA']; const two = C.orderForge('gume-de-presa').ok; const early = C.takeForgeOrder().ok;
    const code = state.islandCode; day(3); at('EB-004'); const far = C.takeForgeOrder().ok; at(code); const y = C.takeForgeOrder(); const it = EQ.listInventory().find(i => i.instId === y.instId); C.orderForge('gume-de-presa'); T.tx(() => { v6().worldSim.day += 70; }); day(1);
    const high = C.portView().forge.recipes.find(q => q.rank === 'A').why; return { n, no, ok: x.ok, used, two, early, far, got: y.ok, slot: it.item.slot, rank: it.rank, gone: C.portView().forge.order, high };`);
  assert.ok(r.n >= 8);
  assert.match(r.no, /presa de fera/);
  assert.match(r.high, /Nenhuma forja deste mar/);
  assert.deepEqual([r.ok, r.used, r.two, r.early, r.far, r.got, r.slot, r.rank, r.gone], [true, 1, false, false, false, true, 'arma', 'C', null]);
});

await t('NF-06 a arma só pede nome depois de cinco feitos, e a fama vem das vitórias', () => {
  const r = run(boot(), `
    const id = arm(); T.rank('C'); win(); const one = inst(id).deeds >= 1; T.tx(() => { inst(id).deeds = 4; }); const four = has('batismo-0')(offers()); win(); const list = offers().filter(o => o.key === 'batismo'); const name = list[0].engineAction.choice; const p0 = EQ.getGearBoost().weaponPower; const x = act('batismo', name); const fame0 = inst(id).fame; win(); const fame1 = inst(id).fame;
    T.tx(() => { inst(id).fame = 29; }); const p1 = EQ.getGearBoost().weaponPower; const w = win(); T.tx(() => { inst(id).fame = 90; }); const p2 = EQ.getGearBoost().weaponPower; return { one, four, n: list.length, sign: list[0].sign, ok: x.ok, clean: clean(x), title: inst(id).title === name, fame0, up: fame1 > fame0, p0, p1, p2, tier: w.port && w.port.weapon && w.port.weapon.label, shown: EQ.getGearBoost().pieces[0].name === name, again: offers().some(o => o.key === 'batismo') };`);
  assert.deepEqual([r.one, r.four, r.n, r.ok, r.clean, r.title, r.fame0, r.up, r.shown, r.again], [true, false, 4, true, true, true, 0, true, true, false]);
  assert.ok(r.p1 > r.p0 && r.p2 > r.p1 && r.tier, JSON.stringify(r));
  assert.doesNotMatch(r.sign, /\d/);
});

await t('NF-07 arma famosa atrai ladrão em porto, a cena deixa ir atrás e a vitória devolve', () => {
  const r = run(boot(), `
    const id = arm(); T.tx(() => { Object.assign(inst(id), { title: 'Teimosa', fame: 40, deeds: 9 }); }); let n = 0; while (!v6().gear.thief && n < 500) { day(1); n += 1; } const th = v6().gear.thief; const gone = !v6().gear.items[id]; const o = offers().find(x => x.key === 'ladrao');
    const x = act('ladrao'); T.foe = { id: x.npc.id, name: x.npc.name }; const w = win(); const back = v6().gear.items[id]; return { n, gone, offer: Boolean(o && o.first), ok: x.ok, clean: clean(x), foe: x.npc.id === th.npcId, back: back && back.title, ended: w.ended };`);
  assert.ok(r.n > 5, 'o roubo é raro: ' + r.n);
  assert.deepEqual([r.gone, r.offer, r.ok, r.clean, r.foe, r.back], [true, true, true, true, true, 'Teimosa'], JSON.stringify(r));
});

await t('NF-08 arma com nome quebrada custa o triplo e volta com menos fama', () => {
  const r = run(boot(), `const id = arm(); T.tx(() => { inst(id).durability = 0; }); const plain = EQ.repairCost(id); T.tx(() => { Object.assign(inst(id), { title: 'Teimosa', fame: 50 }); }); const named = EQ.repairCost(id); const x = EQ.repair(id); return { times: named / plain, ok: x.ok, fame: inst(id).fame, whole: inst(id).durability > 0 };`);
  assert.ok(Math.abs(r.times - 3) < 0.05, String(r.times));
  assert.deepEqual([r.ok, r.fame, r.whole], [true, 35, true]);
});

// ---- 14. Tratos ----

await t('NF-09 o trato nasce na cena, com alguém da ilha, e vira contrato com prazo e pagamento', () => {
  const r = run(boot(), `
    const o = seek(has('trato')).find(x => x.key === 'trato'); const n = state.quests.length; const x = act('trato'); const q = state.quests.find(y => y.deal); const again = act('trato').ok; const said = o.sign.includes(q.deal.who);
    return { ok: x.ok, clean: clean(x), one: state.quests.length - n, status: q.status, pay: q.payoutBerries > 0, due: q.deal.dueDay > today(), title: q.title, impact: q.impact, said, again };`);
  assert.deepEqual([r.ok, r.clean, r.one, r.status, r.pay, r.due, r.said, r.again], [true, true, 1, 'ativa', true, true, true, false]);
  assert.doesNotMatch(r.title, /\d/);
  assert.match(r.impact, /Prazo: dia \d+/);
});

await t('NF-10 cada tipo de trato fecha do seu jeito e paga uma vez', () => {
  const r = run(boot(), `
    const out = {}; const home = state.islandCode; for (let i = 0; i < 400 && Object.keys(out).length < 4; i++) {
      T.tx(() => { state.quests = state.quests.filter(q => !q.deal); v6().worldSim.day += 4; v6().econ.hold = null; }); if (i % 40 === 0) at(['EB-001', 'EB-004', 'EB-007', 'EB-010'][(i / 40) % 4]); if (!offers(0).concat(offers(1), offers(2)).some(o => o.key === 'trato')) continue; act('trato'); const q = state.quests.find(y => y.deal); const d = q.deal; if (out[d.kind]) continue;
      const cargo = C.portView().hold.cargo; const from = state.islandCode; const early = act('entrega').ok; if (d.good) T.tx(() => { v6().econ.hold = { ship: 'Teste', goods: { [d.good]: { n: d.units, paid: 1 } } }; }); if (d.raw) raw(d.raw, 1); if (d.toCode !== from) at(d.toCode);
      const b = state.meta.berries; const shown = offers().some(o => o.key === 'entrega' && o.first); const x = act('entrega'); out[d.kind] = { early, shown, ok: x.ok, clean: clean(x), paid: state.meta.berries - b === q.payoutBerries, done: state.quests.find(y => y.id === q.id).status, twice: act('entrega').ok, cargo: d.kind === 'carga' ? cargo === d.units && C.portView().hold.cargo === 0 : cargo === 0, used: !d.raw || !v6().craft.inventory[d.raw] }; at(from); } return out;`);
  assert.deepEqual(Object.keys(r).sort(), ['busca', 'caca', 'carga', 'recado']);
  Object.entries(r).forEach(([k, x]) => assert.deepEqual(x, { early: false, shown: true, ok: true, clean: true, paid: true, done: 'concluída', twice: false, cargo: true, used: true }, k));
});

await t('NF-11 trato vencido e carga perdida com o navio pesam no nome do bando', () => {
  const code = (lose) => `T.tx(() => { state.quests.unshift({ id: 'Q-T', title: 'Levar a carga', status: 'ativa', payoutBerries: 10, deal: { kind: 'carga', who: 'Lia', fromCode: state.islandCode, toCode: 'EB-004', units: 5, ship: 'Teste', dueDay: today() + 3 } }); state.reputationAxes.honor = 50; state.reputationAxes.infamy = 0; ${lose ? "state.meta.shipName = '';" : ''} });
    day(3); const a = state.quests.find(q => q.id === 'Q-T').status; day(1); const q = state.quests.find(y => y.id === 'Q-T'); return { a, b: q.status, honor: state.reputationAxes.honor, infamy: state.reputationAxes.infamy, rep: v6().social.localReputation[state.islandCode] < 0 };`;
  assert.deepEqual(run(boot(), code(false)), { a: 'ativa', b: 'expirada', honor: 47, infamy: 2, rep: true });
  assert.deepEqual(run(boot(), code(true)), { a: 'falhada', b: 'falhada', honor: 47, infamy: 2, rep: true });
});

// ---- 15. Comércio ----

await t('NF-12 comprar onde sobra e vender onde falta dá lucro; ida e volta no mesmo porto sempre perde', () => {
  const r = run(boot(), `
    const best = {}; let loop = 0; let ports = 0; ['EB-001', 'EB-002', 'EB-003', 'EB-004', 'EB-005', 'EB-006', 'EB-007', 'EB-008', 'EB-009', 'EB-010'].map(code => ({ code })).forEach(i => { try { at(i.code); } catch (e) { return; } const p = C.portView().trade; if (!p) return; ports += 1; p.goods.forEach(g => {
      if (g.canBuy) { const b = state.meta.berries; EC.tradeGoods(g.key, 'buy'); EC.tradeGoods(g.key, 'sell'); if (state.meta.berries > b) loop += 1; T.tx(() => { v6().econ.hold = null; }); } const b = best[g.key] = best[g.key] || { buy: null, sell: null }; if (g.canBuy && (!b.buy || g.buy < b.buy.v)) b.buy = { v: g.buy, code: i.code }; if (!g.banned && g.stock && (!b.sell || g.sell > b.sell.v)) b.sell = { v: g.sell, code: i.code }; }); });
    const [key, b] = Object.entries(best).filter(([, x]) => x.buy && x.sell).sort((x, y) => y[1].sell.v / y[1].buy.v - x[1].sell.v / x[1].buy.v)[0]; at(b.buy.code); const m0 = state.meta.berries; const x = EC.tradeGoods(key, 'buy'); at(b.sell.code); T.tx(() => { const rec = EC.ensureIslandRecord(state.islandCode); rec.stocks[key] = Math.min(rec.stocks[key], good(key).stock); }); const y = EC.tradeGoods(key, 'sell');
    return { ports, loop, key, ratio: b.sell.v / b.buy.v, ok: [x.ok, y.ok], msg: y.msg, gain: state.meta.berries - m0, profit: y.profit };`);
  assert.ok(r.ports >= 5, String(r.ports));
  assert.equal(r.loop, 0);
  assert.deepEqual(r.ok, [true, true], JSON.stringify(r));
  assert.ok(r.gain > 0 && r.gain === r.profit && r.ratio < 3, JSON.stringify(r));
});

await t('NF-13 o porão tem fim, o porto enche, e o preço anda com o estoque', () => {
  const r = run(boot(), `
    stock('resin', 200); const p0 = good('resin').buy; let n = 0; while (EC.tradeGoods('resin', 'buy').ok) n += 1; const full = C.portView().hold.free; const p1 = good('resin').buy; stock('resin', 9999); const flood = EC.tradeGoods('resin', 'sell'); return { n, full, p0, p1, flood: flood.ok, msg: flood.msg };`);
  assert.deepEqual([r.n, r.full, r.flood], [4, 0, false]);
  assert.ok(r.p1 >= r.p0);
  assert.match(r.msg, /já está cheio/);
});

await t('NF-14 porto da Marinha toma a pólvora, e tempestade molha carga só em casco fraco', () => {
  const storm = (hull) => `T.tx(() => { v6().craft.ships = { Teste: { classId: 'brigue', parts: { casco: ${hull}, velas: 0, canhoes: 0 }, work: null } }; v6().econ.hold = { ship: 'Teste', goods: { rations: { n: 30, paid: 1 } } }; }); let lost = 0; for (let i = 0; i < 150; i++) { sail(50, 'Novo Mundo'); T.tx(() => { v6().craft.wear.hull = 100; }); day(1); } return 30 - ((v6().econ.hold.goods.rations || { n: 0 }).n);`;
  const r = run(boot(), `at('EB-001'); T.tx(() => { v6().econ.hold = { ship: 'Teste', goods: { powder: { n: 5, paid: 1 }, resin: { n: 5, paid: 1 } } }; }); const deal = EC.tradeGoods('powder', 'sell').ok; day(1); return { deal, goods: Object.keys(v6().econ.hold.goods) };`);
  assert.deepEqual(r, { deal: false, goods: ['resin'] });
  assert.ok(run(boot(), storm(0)) > 0);
  assert.equal(run(boot(), storm(2)), 0);
});

// ---- 16. Criaturas ----

await t('NF-15 estudar uma criatura leva dias e conta um pedaço de cada vez', () => {
  const r = run(boot(), `
    const o = seek(has('fera-estudar')).find(x => x.id === 'porto-fera-estudar'); const x = act('fera', 'estudar'); const again = act('fera', 'estudar').ok; const id = Object.keys(v6().craft.beasts)[0]; const row = state.bestiary.find(b => b.id === id || b.name === o.label.replace(/^Observar | de longe$/g, '')); const weak1 = row.weakness;
    T.tx(() => { v6().craft.beasts[id].study = 2; }); seek(has('fera-estudar')); for (let i = 0; i < 400 && (v6().craft.beasts[id].study < 3); i++) { act('fera', 'estudar'); T.tx(() => { v6().worldSim.day += 1; }); } return { sign: o.sign, ok: x.ok, clean: clean(x), again, seen: row.seen, weak1, known: C.beastLore(id).known.length, weak3: state.bestiary.find(b => b === row || b.id === id).weakness };`);
  assert.deepEqual([r.ok, r.clean, r.again, r.seen, r.known], [true, true, false, true, 3]);
  assert.notEqual(r.weak1, r.weak3);
  assert.doesNotMatch(r.sign, /\d/);
});

await t('NF-16 caçar segue a força do bando: a que ele alcança cai e dá material, a maior escapa e machuca, e a rara foge até ser conhecida', () => {
  const r = run(boot(), `
    const name = (o) => o.find(x => x.id === 'porto-fera-cacar').label.replace('Caçar ', ''); const all = UVP_LORE_ATLAS.bestiary; const tier = (o) => (all.find(b => b.name === name(o)) || {}).tier; const hunt = (pick, prep) => { const o = seek(x => has('fera-cacar')(x) && pick(tier(x)), 6000); const b = all.find(q => q.name === name(o)); if (prep) prep(b); T.tx(() => { state.injuries = []; state.reputationAxes.fame = 10; }); const mat = BEAST_MATERIALS[b.family].id; const m0 = Number(v6().craft.inventory[mat]) || 0; const x = act('fera', 'cacar'); return { how: x.how, clean: clean(x), mat: (Number(v6().craft.inventory[mat]) || 0) - m0, fame: state.reputationAxes.fame - 10, hurt: state.injuries.length, tier: b.tier, risk: o.find(q => q.id === 'porto-fera-cacar').risco }; };
    const sea = (n) => { sail(n, 'Grande Linha'); }; const weak = hunt(z => z === 'C', (b) => T.tx(() => { v6().craft.beasts = { [b.id]: { study: 3, day: 0, fled: 0, hunted: 0 } }; Object.values(v6().crewLife.growth || {}).forEach(g => { g.rank = 'C'; }); })); const big = hunt(z => z === 'B', () => T.tx(() => { v6().craft.beasts = {}; Object.values(v6().crewLife.growth).forEach(g => { g.rank = 'E'; }); })); sea(9999); const rare = hunt(z => ['S', 'SS', 'SSS'].includes(z)); const known = hunt(z => ['S', 'SS', 'SSS'].includes(z), (b) => T.tx(() => { v6().craft.beasts = { [b.id]: { study: 3, day: 0, fled: 2, hunted: 0 } }; })); return { weak, big, rare, known };`);
  assert.equal(r.weak.how, 'vence', JSON.stringify(r));
  assert.ok(r.weak.mat > 0 && r.weak.fame > 0 && r.weak.hurt === 0, JSON.stringify(r.weak));
  assert.ok(r.big.how === 'escapa' && r.big.mat === 0 && r.big.hurt === 1, JSON.stringify(r.big));
  assert.deepEqual([r.rare.how, r.rare.hurt], ['some', 0]);
  assert.ok(r.known.how === 'perde' && r.known.hurt >= 2, JSON.stringify(r.known));
  assert.ok([r.weak, r.big, r.rare, r.known].every(x => x.clean));
});

// ---- 17. Taverna ----

await t('NF-17 braço de ferro, cartas e aposta saem do que estava à vista, uma vez por dia e só de tarde em diante', () => {
  const r = run(boot(), `
    T.hour(10); const morning = (() => { for (let i = 0; i < 60; i++) { if (offers(i).some(o => o.key === 'mesa')) return true; T.tx(() => { v6().worldSim.day += 1; }); } return false; })(); T.hour(18); const seen = {}; const bad = [];
    for (let i = 0; i < 900 && Object.keys(seen).length < 9; i++) { T.tx(() => { v6().worldSim.day += 1; if (v6().econ.tables) v6().econ.tables = null; }); const o = offers(0).concat(offers(1), offers(2)).filter(x => x.key === 'mesa'); if (!o.length) continue; T.breath(100); const list = [...new Set(o.map(x => x.engineAction.choice))]; const choice = list[i % list.length]; const b = state.meta.berries; const x = act('mesa', choice); if (!x.ok || !clean(x) || state.meta.berries - b !== x.gain || act('mesa', choice).ok) bad.push(x);
      const kind = list[0] === 'braco' ? 'braco-' + (/com mais voz/.test(o[0].sign) ? 'fraco' : /já derrubou/.test(o[0].sign) ? 'forte' : 'igual') : list.includes('subir') ? 'cartas-' + choice : 'aposta-' + (x.won ? 'ganha' : 'perdida'); (seen[kind] = seen[kind] || []).push(x.won); if (/\\d/.test(o[0].sign)) bad.push(o[0].sign); } return { morning, seen, bad };`);
  assert.equal(r.morning, false);
  assert.deepEqual(r.bad, []);
  ['braco-fraco', 'cartas-pagar', 'cartas-subir', 'cartas-largar', 'aposta-ganha', 'aposta-perdida'].forEach(k => assert.ok(r.seen[k], k + ' em ' + JSON.stringify(r.seen)));
  assert.ok(r.seen['braco-fraco'].every(Boolean) && !(r.seen['braco-forte'] || []).some(Boolean) && !r.seen['cartas-largar'].some(Boolean));
});

await t('NF-18 quem limpa a mesa três vezes é convidado a não voltar', () => {
  const r = run(boot(), `T.hour(18); T.tx(() => { v6().econ.tables = { day: 0, wins: { [state.islandCode]: 2 }, closed: {} }; }); const rep = () => v6().social.localReputation[state.islandCode] || 0; const r0 = rep(); let x = null; for (let i = 0; i < 900 && !(x && x.won); i++) { T.tx(() => { v6().worldSim.day += 1; }); const o = offers(0).concat(offers(1), offers(2)).filter(y => y.key === 'mesa' && /com mais voz/.test(y.sign)); if (o.length) x = act('mesa', 'braco'); }
    const until = v6().econ.tables.closed[state.islandCode] - today(); let back = false; for (let i = 0; i < 19; i++) { T.tx(() => { v6().worldSim.day += 1; }); back = back || offers(0).concat(offers(1), offers(2)).some(o => o.key === 'mesa'); } return { until, back, rep: rep() < r0, note: x.note };`);
  assert.deepEqual([r.until, r.back, r.rep], [20, false, true]);
  assert.match(r.note, /não volte à mesa/);
});

// ---- Cena, save e tela ----

await t('NF-19 na cena, o convite vem com o que se vê, sem repetir escolha, e escolher gasta horas', () => {
  const r = run(boot(), `
    let opt = null; let told = false; for (let i = 0; i < 60 && !opt; i++) { T.tx(() => { v6().worldSim.day += 1; }); T.hour(17); advanceScene('Teste', 'Rui Maré espera.', { silentRender: true }); opt = state.currentScene.options.find(o => /porto-/.test(o.id)); } const s = state.currentScene; told = s.paragraphs.some(p => ['Um rastro', 'Na taverna', 'Alguém com um pedido'].includes(p.emotion)); const ids = s.options.map(o => o.id);
    const m = UVP_CLOCK.getMinute(); const x = advanceScene(opt.label, opt.outcome, { engineAction: opt.engineAction, silentRender: true }); return { told, unique: new Set(ids).size === ids.length, extra: 'sign' in opt, ok: x.ok, hours: (UVP_CLOCK.getMinute() - m + 1440) % 1440 >= 60 };`);
  assert.deepEqual(r, { told: true, unique: true, extra: false, ok: true, hours: true });
});

await t('NF-20 na derrota grande o navio leva a carga junto, o saque leva metade, e a arma famosa é a primeira a ir', () => {
  const r = run(boot(), `
    const out = {}; for (let i = 0; i < 400 && !(out.saque && out.navio && out.arma); i++) {
      T.tx(() => { v6().worldSim.day += 1; v6().combat.duel = null; v6().combat.fight = null; v6().gear.items = {}; v6().gear.equipped = { arma: null, defesa: null, acessorio: null }; v6().gear.stolen = {}; state.meta.shipName = 'Teste'; v6().econ.hold = { ship: 'Teste', goods: { resin: { n: 10, paid: 1 } } }; v6().living.prison = null; v6().living.bigDefeatDay = -99; }); T.foe = i % 2 ? { id: 'NPC-MAR-T', name: 'Sargento Fole' } : { id: 'NPC-CAC-T', name: 'Dona Fisga' }; T.rank('S');
      const id = arm(); const it = ensureItemsCatalog().find(x => x.slot === 'defesa' && x.tier === 'C'); EQ.equip(EQ.acquire(it.id, { source: 'teste' }).instId); T.tx(() => { Object.assign(inst(id), { title: 'Teimosa', fame: 40 }); });
      T.set('PLAYER', 100); T.breath(100); T.fight(); T.set('PLAYER', 1); const w = T.go({ act: 'golpe' }); if (w.ended !== 'derrota') continue; const big = w.fallen && w.fallen.big && w.fallen.big.kind; const left = (v6().econ.hold.goods.resin || { n: 0 }).n; const lost = Object.values(v6().gear.stolen || {}).flat();
      if (big === 'saque' || big === 'navio') out[big] = left; if (lost.length) out.arma = lost[0].title || 'outra'; } return out;`);
  assert.deepEqual(r, { saque: 5, navio: 0, arma: 'Teimosa' });
});

await t('NF-21 save antigo abre sem perder nada, e o que é novo sobrevive ao salvar', () => {
  const r = run(boot(), `
    const s = JSON.parse(JSON.stringify(state)); ['ships', 'shipOffer', 'shipOfferDay', 'order', 'beasts'].forEach(k => delete s.enginesV6.craft[k]); ['hold', 'dealTaken', 'tables'].forEach(k => delete s.enginesV6.econ[k]); if (s.enginesV6.gear) delete s.enginesV6.gear.thief; const names = state.crew.map(m => m.name).join(); const bag = EQ.listInventory().length;
    const a = applyStateTransactional(s, { source: 'teste' }); const p = C.portView(); const same = state.crew.map(m => m.name).join() === names && EQ.listInventory().length === bag && state.meta.shipName === 'Teste'; stock('resin', 100); EC.tradeGoods('resin', 'buy'); C.upgradeShip('casco'); raw('MAT-PRESA', 1); C.orderForge('gume-de-presa'); act('trato'); day(1);
    const before = JSON.stringify([v6().craft.ships, v6().craft.order, v6().econ.hold]); applyStateTransactional(JSON.parse(JSON.stringify(state)), { source: 'teste' }); const kept = JSON.stringify([v6().craft.ships, v6().craft.order, v6().econ.hold]) === before; return { ok: a.ok !== false, same, label: p.ship.label, own: p.hold.own, kept, some: before.length > 60 };`);
  assert.deepEqual(r, { ok: true, same: true, label: 'Barco pequeno', own: 0, kept: true, some: true });
});

await t('NF-22 (navegador) estaleiro, forja, porão, arma com nome, bichos e a cena em 390 x 844, com os botões valendo pelo toque', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name, target) => {
      if (!process.env.NF_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.NF_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const small = "[...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && x.checkVisibility() && parseFloat(getComputedStyle(x).fontSize) < 12).length";
    const wait = 'await new Promise(ok => setTimeout(ok, 400));';
    const a = await page.eval(`(async () => { ${DRIVER} raw('MAT-PRESA', 1); window.nfArm = arm(); T.tx(() => { Object.assign(inst(window.nfArm), { title: 'Teimosa', fame: 34, deeds: 9 }); });
      tripSubTab = 'lavender'; jumpToTab('tripulacao'); renderTripulacaoV2(); ${wait} const tap = (q) => { const b = document.querySelector(q); if (!b || b.disabled) throw new Error('botão ' + q); b.click(); }; tap('[data-trade]:not([disabled])'); ${wait} tap('[data-ship-up="casco"]'); ${wait} document.getElementById('porto-receitas').open = true; tap('[data-forge-order="gume-de-presa"]'); ${wait}
      document.getElementById('porto-receitas').open = true; const el = document.getElementById('navio-porto'); return { text: el.innerText, own: C.portView().hold.own, work: Boolean(C.portView().ship.work), order: Boolean(C.portView().forge.order), wide: document.documentElement.scrollWidth, small: ${small} }; })()`);
    assert.deepEqual([a.own, a.work, a.order, a.wide <= 390, a.small], [5, true, true, true, 0]);
    ['Em obra: casco', 'Gume de presa', 'Porão', 'volumes'].forEach(x => assert.ok(a.text.includes(x), x));
    await shoot('estaleiro', "document.getElementById('navio-porto')");
    await shoot('forja', "document.getElementById('porto-receitas')");
    await shoot('porao', "[...document.querySelectorAll('#navio-porto h4')].pop()");
    const b = await page.eval(`(async () => { tripSubTab = 'equipamento'; renderTripulacaoV2(); ${wait} const x = [...document.querySelectorAll('#tab-tripulacao .font-bold')].find(q => q.textContent.startsWith('Teimosa')); if (x) x.id = 'nf-arma'; return { seen: Boolean(x), text: x && x.innerText, tabs: [...document.querySelectorAll('.tsub-btn')].map(q => q.dataset.tsub) }; })()`);
    assert.ok(b.seen, JSON.stringify(b));
    await shoot('arma-com-nome', "document.getElementById('nf-arma').closest('.rounded-xl')");
    const c = await page.eval(`(async () => { let op = null; for (let i = 0; i < 90 && !op; i++) { T.tx(() => { state.enginesV6.worldSim.day += 1; }); T.hour(18); advanceScene('Teste', 'Rui Maré olha o cais.', { silentRender: true }); op = state.currentScene.options.find(o => /porto-(cartas|braco|aposta)/.test(o.id)); }
      renderJogar(); jumpToTab('jogar'); ${wait} document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; }); const el = document.getElementById('tab-jogar'); return { op: op && op.label, seen: Boolean(op) && el.innerText.includes(op.label), sign: /Sobra uma cadeira|No fundo da taverna|cotovelo|braço de ferro/.test(el.innerText), wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(c.seen && c.sign && c.wide <= 390, JSON.stringify(c));
    await shoot('cena-taverna', "[...document.querySelectorAll('#tab-jogar *')].find(x => !x.children.length && x.checkVisibility() && /Sobra uma cadeira|No fundo da taverna|cotovelo|braço de ferro/.test(x.textContent))");
    await shoot('cena-escolhas', `[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && x.textContent.trim() === ${JSON.stringify(c.op)})`);
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`\nNavio, forja e mercado: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
