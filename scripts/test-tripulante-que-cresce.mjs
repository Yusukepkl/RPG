#!/usr/bin/env node
// Tripulante que cresce (ADR 0023): rank, caminho e estágio, fruta achada, escola, Haki por pressão, aula entre
// os dois e prova de recrutamento. TQ_ONLY=ID[,ID] roda só esses testes. TQ_SHOTS=pasta grava as telas (TQ-N).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.TQ_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Preparo comum: E = motor do bando, g(id) = ficha guardada, day(n) = passa n dias. */
const DRIVER = `const E = UVP_CREW_ENGINE; const ID = 'CREW-T0-combatente'; const NAV = 'CREW-T1-navegador'; const MED = 'CREW-T2-medico';
  const g = (id) => state.enginesV6.crewLife.growth[id || ID]; const mem = (id) => state.crew.find(m => m.id === (id || ID)); const view = (id) => E.growthOf(id || ID);
  const day = (n) => { for (let i = 0; i < n; i++) UVP_WORLD_SIM.advanceDays(1); }; const seed = (s) => T.tx(() => { state.meta.campaignSeed = s; });
  const rest = () => T.tx(() => { state.crew.forEach(m => { m.stamina = 100; m.lastActivity = null; m.restedThisScene = false; }); });
  const cap = state.meta.captainName; const trust = (id, a, t) => T.tx(() => { const k = crewRelationKey(cap, mem(id).name); state.crewRelations[k] = { affinity: a, tension: t || 0 }; });
  const foe = (rank, id) => T.tx(() => { state.npcs = state.npcs.filter(n => n.id !== id); state.npcs.push({ id, name: 'Alvo ' + id, kind: 'combatente', origin: 'Original', relationScore: -2, alive: true, role: 'Pirata', rank, sozinho: true, islandCode: state.islandCode }); });
  let n = 0; const win = (rank) => { n += 1; const id = 'NPC-ALVO-' + n; foe(rank, id); rest(); T.set('PLAYER', 100); T.set(id, 40);
    for (let i = 0; i < 40; i++) { T.set('PLAYER', 100); rest(); const o = UVP_COMBAT_RESOLVER.exchange({ defenderId: id, act: 'golpe' }); if (!o.ok) throw new Error(JSON.stringify(o)); if (o.ended) return o; } throw new Error('luta sem fim'); };
  day(1);`;

/** @param {{crew?: string, start?: object}} [o] */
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

// ---- 1. Rank, caminho e estágio ----

await t('TQ-01 cada tripulante tem ficha própria, e ela sai do registro da pessoa', () => {
  const r = run(boot(), `
    T.tx(() => { state.npcs.push({ id: NAV, name: mem(NAV).name, kind: 'combatente', origin: 'Original', alive: true, rank: 'B', affinityId: 'nen', stage: 3 }); delete state.enginesV6.crewLife.growth[NAV]; });
    const v = view(NAV); return { ids: state.crew.map(m => Boolean(view(m.id).rank)), rank: v.rank, sys: v.systems[0].id, stage: v.systems[0].stage, path: v.systems[0].path.length > 2 };`);
  assert.deepEqual(r, { ids: [true, true, true], rank: 'B', sys: 'nen', stage: 3, path: true });
});

await t('TQ-02 luta contra gente à altura rende mais; contra fraco não rende nada; uma luta por dia conta', () => {
  const r = run(boot(), `
    win('E'); const weak = g().rankXp; day(1); win('D'); const even = g().rankXp - weak; const same = g().rankXp; win('D'); const twice = g().rankXp - same;
    day(1); const b = g().rankXp; win('C'); return { weak, even, twice, above: g().rankXp - b };`);
  assert.deepEqual(r, { weak: 1, even: 3, twice: 0, above: 5 });
});

await t('TQ-03 o rank para no topo até um feito: treino nunca passa sozinho, vencer alguém do próprio rank passa', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    T.tx(() => { E.growthOf(ID); g().rankXp = 30; });
    for (let i = 0; i < 12; i++) { day(1); rest(); E.runFreeWill(1000 + i); } const alone = g().rank; const wall = view().rankWall;
    day(1); win('E'); const weak = g().rank; day(1); const o = win('D'); return { alone, wall, weak, after: g().rank, xp: g().rankXp, told: o.growth.some(x => /rank C/.test(x.note)), log: mem().historyLog[0].text };`);
  assert.deepEqual([r.alone, r.wall, r.weak, r.after, r.xp, r.told], ['D', true, 'D', 'C', 0, true]);
  assert.match(r.log, /rank C/);
});

await t('TQ-04 o mar segura o rank: em mar calmo ninguém passa do teto dele', () => {
  const r = run(boot(), `
    const max = regionRankRange(state.currentIsland).max; T.tx(() => { Object.assign(g(), { rank: max, rankXp: 9999, rankFeat: true }); }); win(max); return { max, now: g().rank };`);
  assert.equal(r.now, r.max);
});

await t('TQ-05 o estágio tem muro: treino sozinho para nele, e o feito contra alguém à altura abre', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    T.tx(() => { Object.assign(g(), { affinityId: 'ki', path: powerPathsOf('ki')[0].id }); g().mastery.ki = POWER_STAGES[1].xp - 1; });
    for (let i = 0; i < 10; i++) { day(1); rest(); E.runFreeWill(2000 + i); } const alone = view().systems[0].stage; const wall = view().systems[0].wall; day(1); win('D');
    return { alone, need: wall.need, after: view().systems[0].stage };`);
  assert.deepEqual(r, { alone: 1, need: 3, after: 2 });
});

await t('TQ-06 quem cresce bate mais, e o ritmo "bem lento" anda metade', () => {
  const r = run(boot(), `
    const hit = () => T.many({ act: 'golpe' }, 60).flatMap(o => (o.crew || []).filter(a => a.memberId === ID)).reduce((s, a) => s + a.damage, 0);
    const before = hit(); T.tx(() => { g().rank = 'B'; }); return { before, after: hit() };`);
  assert.ok(r.after > r.before, JSON.stringify(r));
  const slow = run(boot({ start: { pace: 'bem_lento' } }), "win('D'); return g().rankXp;");
  assert.equal(slow, 1.5);
});

// ---- 2. Fruta e escola ----

const FRUIT = `const F = () => state.enginesV6.crewLife.foundFruit; const put = () => T.tx(() => { state.enginesV6.crewLife.foundFruit = { name: 'Fruta de Teste', type: 'Logia', element: 'fogo', rank: 'B', day: 1, how: 'saque', refused: [] }; });
  const act = (choice, id) => E.act({ type: 'crew_act', act: 'fruta', choice, memberId: id });`;

await t('TQ-07 a fruta só aparece na história: não há compra nem botão, é rara e uma fica longe da outra', () => {
  const r = run(boot(), `${FRUIT}
    const found = []; let wins = 0; for (let i = 0; i < 160; i++) { seed('f' + i); day(1); win('A'); wins += 1; if (F()) { found.push(state.enginesV6.worldSim.day); T.tx(() => { state.enginesV6.crewLife.foundFruit = null; }); } }
    const none = act('oferecer', ID); return { wins, found, none: none.ok, api: Object.keys(E).filter(k => /fru/i.test(k)) };`);
  assert.ok(r.found.length <= 2, 'rara: ' + JSON.stringify(r.found));
  for (let i = 1; i < r.found.length; i++) assert.ok(r.found[i] - r.found[i - 1] >= 150);
  assert.deepEqual([r.none, r.api], [false, []]);
});

await t('TQ-08 a fruta achada é de verdade: do catálogo, sem dono, dentro da força daquele mar', () => {
  const r = run(boot(), `${FRUIT}
    for (let i = 0; i < 400 && !F(); i++) { seed('g' + i); day(1); win('A'); } const f = F(); const c = FRUITS_CATALOG.find(x => x.name === f.name);
    return { got: Boolean(f), free: !c.user && !/usu.rio original|com usu/i.test(c.owner + c.status), rank: rankIndex(f.rank) <= rankIndex(regionRankRange(state.currentIsland).max), offers: E.sceneOffers().map(o => o.key) };`);
  assert.deepEqual([r.got, r.free, r.rank], [true, true, true]);
  assert.ok(r.offers.every(k => k === 'fruta') && r.offers.length >= 2);
});

await t('TQ-09 quem confia come, paga com o mar e não volta atrás; é uma por pessoa', () => {
  const r = run(boot(), `${FRUIT}
    put(); trust(ID, 95); const a = act('oferecer', ID); const v = view(); put(); const again = act('oferecer', ID);
    const acts = []; for (let i = 0; i < 60; i++) { rest(); T.tx(() => { state.meta.supplies = 10; }); E.runFreeWill(3000 + i).filter(x => x.memberId === ID).forEach(x => acts.push(x.actId)); }
    return { a: a.ok, fruit: v.fruit.name, sys: v.systems.some(s => s.id === 'akuma_no_mi' && s.stage === 1), again: again.ok, fished: acts.includes('pescar'), acts: acts.length, takers: E.sceneOffers().some(o => o.engineAction.memberId === ID) };`);
  assert.deepEqual([r.a, r.fruit, r.sys, r.again, r.fished, r.takers], [true, 'Fruta de Teste', true, false, false, false]);
  assert.ok(r.acts > 10);
});

await t('TQ-10 quem não confia recusa, a recusa fica; jogar no mar acaba com ela, vender só em porto sem lei', () => {
  const r = run(boot(), `${FRUIT}
    put(); trust(ID, 50, 40); const no = act('oferecer', ID); const kept = Boolean(F()); const second = act('oferecer', ID);
    T.tx(() => { state.currentIsland.blackMarket = false; }); const law = act('vender'); T.tx(() => { state.currentIsland.blackMarket = true; }); const b = state.meta.berries; const sold = act('vender'); const paid = state.meta.berries - b;
    put(); const sea = act('mar'); return { no: /recusou/.test(no.note), kept, second: second.ok, law: law.ok, sold: sold.ok, paid, sea: sea.ok, gone: F() };`);
  assert.deepEqual([r.no, r.kept, r.second, r.law, r.sold, r.sea, r.gone], [true, true, false, false, true, true, null]);
  assert.ok(r.paid > 1000);
});

await t('TQ-11 no mar, a fruta cobra: tempestade derruba quem comeu, e no convés o golpe sai mais fraco', () => {
  const r = run(boot(), `
    const hit = (ground) => { T.fight({ ground }); T.fight({ ground, goal: null, hurt: [], out: {} }); rest(); return T.many({ act: 'golpe' }, 60).flatMap(o => (o.crew || []).filter(a => a.memberId === ID)).reduce((s, a) => s + a.damage, 0); };
    T.tx(() => { g().rank = 'B'; }); const dry = hit('conves'); T.tx(() => { g().fruit = { name: 'X', type: 'Paramecia', element: null, rank: 'C', day: 1 }; g().mastery.akuma_no_mi = 0; }); const wet = hit('conves');
    let fell = 0; const S = UVP_CREW_ENGINE.stepDay; T.tx(() => { state.enginesV6.voyage.active = { daysRemaining: 90, totalDays: 90, path: [], toLocId: 'X', route: 'direta' }; });
    for (let d = 0; d < 1500 && !fell; d++) T.tx(() => { fell += S(d).length; }); return { dry, wet, fell, hurt: state.injuries.some(i => i.cause === 'FRUIT_OVERBOARD' && i.target === mem().name) };`);
  assert.ok(r.wet < r.dry, JSON.stringify(r));
  assert.deepEqual([r.fell > 0, r.hurt], [true, true]);
});

const SCHOOL = `const idx = Object.keys(ISLAND_TRADITIONS).map(Number).find(i => POWER_PATH_RULES.learnable.includes(ISLAND_TRADITIONS[i].systemId) && ISLAND_TRADITIONS[i].systemId !== 'haki');
  const isle = ALL_ISLANDS.find(i => cultureIndexOf(i) === idx && !i.destroyed); T.tx(() => { state.currentIsland = isle; state.islandCode = isle.code; UVP_CULTURE_ENGINE.view && 0; });
  const sys = ISLAND_TRADITIONS[idx].systemId; const bond = (n) => T.tx(() => { state.enginesV6.cultures.bonds[idx] = n; }); const ask = (id) => E.act({ type: 'crew_act', act: 'escola', memberId: id || ID });`;

await t('TQ-12 a escola recusa quem ela não conhece e aceita pelo laço com a cultura ou pela amizade', () => {
  const r = run(boot(), `${SCHOOL}
    bond(0); const no = ask(); const busy = E.sceneOffers().some(o => o.key === 'escola'); T.tx(() => { state.enginesV6.crewLife.schoolNo = {}; }); bond(2); const offered = E.sceneOffers().some(o => o.key === 'escola'); const yes = ask();
    bond(0); T.tx(() => { state.npcs.push({ id: 'NPC-MESTRE-T', name: 'Velha Tina', kind: 'combatente', origin: 'Original', alive: true, status: 'conhecido', rank: 'B', stage: 4, affinityId: sys, islandCode: isle.code, relationScore: 2 }); }); const friend = ask(NAV);
    return { no: /recusou/.test(no.note), busy, offered, yes: Boolean(yes.ok && g().school), friend: g(NAV).school.master };`);
  assert.deepEqual(r, { no: true, busy: false, offered: true, yes: true, friend: 'Velha Tina' });
});

await t('TQ-13 a escola leva semanas, só conta na ilha, tira a pessoa do serviço e abre um segundo caminho', () => {
  const r = run(boot(), `${SCHOOL}
    T.tx(() => { Object.assign(g(), { affinityId: 'mana', path: powerPathsOf('mana')[0].id }); g().mastery.mana = 0; }); bond(3); ask(); const need = g().school.need; const out = E.memberWeight(mem()); day(5); const five = g().school.days;
    const code = state.islandCode; const other = ALL_ISLANDS.find(i => i.code !== code); T.tx(() => { state.currentIsland = other; state.islandCode = other.code; }); const back = E.memberWeight(mem()); day(5); const away = g().school.days;
    T.tx(() => { state.currentIsland = isle; state.islandCode = isle.code; }); day(need - 5); const v = view();
    return { need, out, back: back > 0, five, away, school: v.school, sys: v.systems.map(s => s.id), path: v.systems[1].path.length > 2, stage: v.systems[1].stage, want: sys };`);
  assert.deepEqual([r.need, r.out, r.back, r.five, r.away, r.school, r.path, r.stage], [21, 0, true, 5, 5, null, true, 1]);
  assert.deepEqual(r.sys, ['mana', r.want]);
});

// ---- 3. Haki ----

const PRESS = `const at = (rank) => T.tx(() => { g().rank = rank; }); const marks = () => Object.fromEntries(Object.entries(g().haki).map(([k, x]) => [k, x.marks])); const awake = () => view().haki.map(h => h.id);
  let k = 0; const press = (rank, patch) => { k += 1; const id = 'NPC-DURO-' + k; foe(rank, id); rest(); T.set('PLAYER', 100); T.set(id, 60); T.foe.id = id; let o; for (let i = 0; i < 40; i++) { T.set('PLAYER', 100); rest(); T.fight(Object.assign({ goal: null }, patch(mem()))); o = UVP_COMBAT_RESOLVER.exchange({ defenderId: id, act: 'golpe' }); if (o.ended) return o; } throw new Error('sem fim'); };`;

await t('TQ-14 Haki não vem de treino nem de luta fácil', () => {
  const r = run(boot(), `${PRESS} at('C'); for (let i = 0; i < 10; i++) { day(8); rest(); E.runFreeWill(4000 + i); win('D'); at('C'); } return { m: marks(), a: awake() };`);
  assert.deepEqual(r, { m: { observacao: 0, armamento: 0, conquistador: 0 }, a: [] });
});

await t('TQ-15 cada tipo acorda sozinho, pela pressão dele, em lutas longe uma da outra', () => {
  const r = run(boot(), `${PRESS} at('C'); const hurt = (m) => ({ hurt: [m.id], fought: { [m.id]: 1 }, round: 1 });
    const same = []; press('B', hurt); same.push(marks().observacao); press('B', hurt); same.push(marks().observacao); at('C'); day(8); press('B', hurt); at('C'); const two = awake(); day(8); const o = press('B', hurt);
    return { same, two, now: awake(), note: o.growth.map(x => x.note).join(' ') };`);
  assert.deepEqual([r.same, r.two], [[1, 1], []]);
  assert.ok(r.now.includes('observacao') && !r.now.includes('conquistador'), JSON.stringify(r));
  assert.match(r.note, /Haki: Observação/);
});

await t('TQ-16 armamento alcança corpo intangível, e observação salva da pancada em cheio', () => {
  const r = run(boot(), `${PRESS}
    T.tx(() => { const f = state.npcs.find(x => x.id === T.foe.id); Object.assign(f, { akumaType: 'Logia', rank: 'B' }); }); const hits = () => T.many({ act: 'golpe' }, 50).flatMap(o => (o.crew || []).filter(a => a.memberId === ID && a.act === 'golpe')).length; const before = hits();
    T.tx(() => { g().haki.armamento.day = 1; }); const after = hits(); const bad = () => T.many({ act: 'golpe' }, 120).filter(o => o.wounded && o.wounded.memberId === ID).map(o => o.wounded.bad); const b1 = bad(); T.tx(() => { g().haki.observacao.day = 1; }); const b2 = bad();
    return { before, after, b1: b1.length > 0 && b1.every(Boolean), b2: b2.length > 0 && !b2.some(Boolean) };`);
  assert.equal(r.before, 0);
  assert.ok(r.after > 0);
  assert.deepEqual([r.b1, r.b2], [true, true]);
});

// ---- 4. Um ensina o outro ----

await t('TQ-17 o mais forte ensina: rende mais que treinar sozinho, cansa quem ensina e só uma vez por dia', () => {
  const r = run(boot(), `
    T.tx(() => { g().rank = 'B'; }); rest(); const o = E.sceneOffers().find(x => x.key === 'aula'); const id = o.engineAction.memberId; const xp = g(id).rankXp; const a = E.act(o.engineAction); const gain = g(id).rankXp - xp; const tired = mem().stamina; const again = E.act(o.engineAction);
    const strongest = E.act({ act: 'aula', memberId: ID }); return { who: id !== ID, ok: a.ok, gain, tired, again: again.ok, code: again.blockedByRule || '', strongest: strongest.ok };`);
  assert.deepEqual([r.who, r.ok, r.gain, r.tired, r.again, r.strongest], [true, true, 2, 90, false, false]);
});

await t('TQ-18 aula com quem está acima abre o muro de estágio depois dos dias pedidos', () => {
  const r = run(boot({ crew: "['combatente', 'navegador']" }), `
    T.tx(() => { [ID, NAV].forEach(id => { Object.assign(g(id), { affinityId: 'ki', path: powerPathsOf('ki')[0].id }); }); g(ID).mastery.ki = POWER_STAGES[2].xp; g(NAV).mastery.ki = POWER_STAGES[1].xp - 1; });
    let d = 0; while (view(NAV).systems[0].stage === 1 && d < 20) { rest(); E.act({ act: 'aula', memberId: NAV }); d += 1; day(1); } return { d, need: gateLessons(2) };`);
  assert.equal(r.d, r.need);
});

await t('TQ-19 sem pedido nenhum, o bando também se ensina, e a cena conta quem ensinou', () => {
  const r = run(boot(), `
    T.tx(() => { g().rank = 'A'; }); const said = []; for (let i = 0; i < 80; i++) { day(1); rest(); E.runFreeWill(5000 + i).filter(a => a.actId === 'treinar' && a.memberId !== ID).forEach(a => said.push(a.action)); }
    return { n: said.length, taught: said.filter(x => x.includes(mem().name)).length, others: [NAV, MED].some(id => g(id).rankXp > 0) };`);
  assert.ok(r.n > 0 && r.taught === r.n && r.others, JSON.stringify(r));
});

// ---- 5. Prova de recrutamento ----

const TRIAL = `const mk = (id, rank, o) => { T.tx(() => { state.recruitCandidates = state.recruitCandidates.filter(c => c.id !== id); state.recruitCandidates.unshift(Object.assign({ id, name: 'Tito ' + id, role: 'Músico', classId: 'musico', subclass: 'Tambor ' + id, age: 30, cost: 0, rank, islandCode: state.islandCode }, o)); }); };
  const t = (id) => state.enginesV6.crewLife.trials[id]; const inv = (id) => E.recruitCandidate(id, {}); const want = (kind) => { for (let i = 0; i < 400; i++) { const id = 'C' + i; mk(id, 'C'); inv(id); if (t(id) && t(id).kind === kind) return id; state.crew.length > 3 && T.tx(() => { state.crew.length = 3; }); } throw new Error('nenhum ' + kind); };`;

await t('TQ-20 gente comum entra pelo convite; gente forte pede prova, e alguns recusam', () => {
  const r = run(boot(), `${TRIAL} mk('FRACO', 'E'); const weak = inv('FRACO').ok; T.tx(() => { state.crew.length = 3; }); const kinds = {}; for (let i = 0; i < 60; i++) { mk('F' + i, 'C'); const x = inv('F' + i); kinds[x.trial] = (kinds[x.trial] || 0) + 1; } mk('SOL', 'S'); const top = inv('SOL'); return { weak, kinds, top: top.trial, lines: top.lines.length, crew: state.crew.length };`);
  assert.equal(r.weak, true);
  assert.deepEqual(Object.keys(r.kinds).sort(), ['favor', 'recusa', 'trabalho', 'vitoria']);
  assert.deepEqual([r.top, r.crew], ['recusa', 3]);
  assert.ok(r.lines >= 2);
});

await t('TQ-21 cada prova tem um preço de verdade, e cumprida ela abre a porta', () => {
  const r = run(boot(), `${TRIAL}
    const w = want('trabalho'); const w0 = inv(w).ok; day(3); const w1 = inv(w).ok; T.tx(() => { state.crew.length = 3; });
    const f = want('favor'); T.tx(() => { state.meta.supplies = 10; }); const f0 = inv(f).ok; T.tx(() => { state.meta.supplies = 80; }); const f1 = inv(f).ok; const left = state.meta.supplies; T.tx(() => { state.crew.length = 3; });
    const v = want('vitoria'); const v0 = inv(v).ok; win('E'); const v1 = inv(v).ok; day(1); win('D'); const v2 = inv(v).ok; return { w0, w1, f0, f1, left, v0, v1, v2, open: Object.keys(state.enginesV6.crewLife.trials).includes(v) };`);
  assert.deepEqual(r, { w0: false, w1: true, f0: false, f1: true, left: 65, v0: false, v1: false, v2: true, open: false });
});

await t('TQ-22 quem recusou some dos convites e pode ser chamado de novo um mês depois; no arco 1 ninguém pede prova', () => {
  const r = run(boot(), `${TRIAL}
    const id = want('recusa'); const here = E.candidatesHere().some(c => c.id === id); day(30); const later = E.candidatesHere().some(c => c.id === id);
    T.tx(() => { state.enginesV6.arc1.status = 'ativo'; }); mk('ARC', 'B'); return { here, later, arc: inv('ARC').ok };`);
  assert.deepEqual(r, { here: false, later: true, arc: true });
});

// ---- A cena e o save ----

await t('TQ-23 na cena: a opção aparece, a ação gasta horas, a prosa não tem número e a nota tem', () => {
  const r = run(boot(), `
    T.tx(() => { g().rank = 'B'; }); let opt = null; for (let i = 0; i < 12 && !opt; i++) { rest(); T.hour(10); advanceScene('Teste', 'Rui Maré espera.', { silentRender: true }); opt = state.currentScene.options.find(o => o.engineAction && o.engineAction.act === 'aula'); }
    rest(); const h = UVP_CLOCK.getMinute(); const before = state.crewRelations; const x = advanceScene(opt.label, opt.outcome, { engineAction: opt.engineAction, silentRender: true }); const ids = state.currentScene.options.map(o => o.id);
    return { ok: x.ok, passed: UVP_CLOCK.getMinute() - h, premise: state.currentScene.premise, unique: new Set(ids).size === ids.length };`);
  assert.deepEqual([r.ok, r.passed, r.unique], [true, 180, true]);
  assert.doesNotMatch(r.premise, /\d|rank/i);
});

await t('TQ-24 save antigo abre sem perder nada: a ficha nasce do registro, com o mesmo rank e o mesmo estágio', () => {
  const r = run(boot(), `
    T.tx(() => { state.npcs.push({ id: NAV, name: mem(NAV).name, kind: 'combatente', origin: 'Original', alive: true, status: 'conhecido', rank: 'B', affinityId: 'nen', stage: 3 }); });
    const s = JSON.parse(JSON.stringify(state)); ['growth', 'trials', 'foundFruit', 'lastFruitDay', 'schoolNo', 'fruitsGone', 'tell'].forEach(k => delete s.enginesV6.crewLife[k]); s.enginesV6.crewLife.training = { [ID]: 5 }; const names = s.crew.map(m => m.name);
    const a = applyStateTransactional(s, { source: 'teste' }); const read = view(NAV); day(1); const kept = g(NAV); return { ok: a.ok !== false, names: state.crew.map(m => m.name).join() === names.join(), rank: read.rank, stage: read.systems[0].stage, kept: kept.rank, training: E.trainingOf(ID).points };`);
  assert.deepEqual(r, { ok: true, names: true, rank: 'B', stage: 3, kept: 'B', training: 5 });
});

await t('TQ-25 (navegador) a ficha mostra rank, caminhos, fruta e Haki em 390 x 844, sem estourar a largura', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const r = await page.eval(`(async () => {
      UVP_WORLD_SIM.advanceDays(1);
      T.tx(() => { const g = state.enginesV6.crewLife.growth['CREW-T0-combatente']; Object.assign(g, { rank: 'B', rankXp: 96, affinityId: 'ki', path: powerPathsOf('ki')[0].id, second: { systemId: 'nen', path: powerPathsOf('nen')[0].id, day: 3 }, fruit: { name: 'Fruta da Barreira', type: 'Paramecia', element: null, rank: 'S', day: 5 } }); Object.assign(g.mastery, { ki: 210, nen: 59, akuma_no_mi: 20 }); g.haki.armamento.day = 4; });
      tripSubTab = 'fichas'; selectedCrewSheetName = state.crew[0].name; jumpToTab('tripulacao'); renderTripulacaoV2();
      await new Promise(ok => setTimeout(ok, 500));
      const el = document.getElementById('ficha-crescimento'); el.scrollIntoView({ block: 'center' });
      return { text: el.innerText, wide: document.documentElement.scrollWidth, small: [...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 12).length };
    })()`);
    assert.match(r.text, /Rank B/);
    assert.match(r.text, /Fruta da Barreira/);
    assert.match(r.text, /Armamento/);
    assert.ok(r.wide <= 390, 'largura ' + r.wide);
    assert.equal(r.small, 0);
    const shoot = async (name, target) => {
      if (!process.env.TQ_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; }); ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.TQ_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    await shoot('ficha-crescimento', "document.getElementById('ficha-crescimento')");
    const scene = await page.eval(`(async () => {
      T.tx(() => { state.enginesV6.crewLife.foundFruit = { name: 'Fruta da Barreira', type: 'Paramecia', element: null, rank: 'S', day: 1, how: 'saque', refused: [] }; });
      let op = null; for (let i = 0; i < 6 && !op; i++) { T.hour(10); advanceScene('Teste', 'Rui Maré olha a fruta na mesa.', { silentRender: true }); op = state.currentScene.options.find(o => /Jogar a fruta/.test(o.label)); }
      renderJogar(); jumpToTab('jogar'); await new Promise(ok => setTimeout(ok, 400));
      document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; }); const seen = document.getElementById('tab-jogar').innerText; return { op: Boolean(op), seen: /Oferecer a fruta a/i.test(seen) && /Jogar a fruta no mar/i.test(seen), wide: document.documentElement.scrollWidth };
    })()`);
    assert.deepEqual([scene.op, scene.seen, scene.wide <= 390], [true, true, true]);
    assert.deepEqual(page.exceptions, []);
    await shoot('escolha-da-fruta', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /Oferecer a fruta/.test(x.textContent))");
  } finally { await browser.close(); }
});

console.log(`\nTripulante que cresce: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
