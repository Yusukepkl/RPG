#!/usr/bin/env node
// Vida a bordo (ADR 0024): sonho e passado, convívio e romance, fogueira, moral com efeito, despedida e volta, escala.
// VB_ONLY=ID[,ID] roda só esses testes. VB_SHOTS=pasta grava as telas (VB-N).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.VB_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Preparo comum: L() = estado da vida a bordo, st(id) = história guardada, mood(m, l) = ânimo, sail(n) = no mar por n dias. */
const DRIVER = `const E = UVP_CREW_ENGINE; const ID = 'CREW-T0-combatente'; const NAV = 'CREW-T1-navegador'; const MED = 'CREW-T2-medico';
  const L = () => state.enginesV6.crewLife; const mem = (id) => state.crew.find(m => m.id === (id || ID)); const st = (id) => L().stories[id || ID];
  const cap = state.meta.captainName; const rel = (id) => crewRelationOf(cap, mem(id).name);
  const trust = (id, a, t) => T.tx(() => { state.crewRelations[crewRelationKey(cap, mem(id).name)] = { affinity: a, tension: t || 0 }; });
  const rest = () => T.tx(() => { state.crew.forEach(m => { m.stamina = 100; m.lastActivity = null; m.restedThisScene = false; }); });
  const mood = (m, l) => T.tx(() => { state.crewMorale.morale = m; state.crewMorale.loyalty = l === undefined ? 80 : l; });
  const day = (n, keep) => { for (let i = 0; i < n; i++) { if (keep) keep(); UVP_WORLD_SIM.advanceDays(1); } };
  const fed = () => T.tx(() => { state.meta.supplies = 80; state.enginesV6.voyage.crewFatigue = 10; });
  const old = () => T.tx(() => { state.crew.forEach(m => { m.joinedDay = -200; }); });
  const act = (o) => { rest(); return E.act(o); }; const offers = (key) => { rest(); return E.sceneOffers().filter(o => o.key === key); };
  const night = () => T.hour(21);
  const sail = (days) => T.tx(() => { state.enginesV6.voyage.active = { fromLocId: 'a', toLocId: 'b', fromCode: state.islandCode, toCode: state.islandCode, fromName: 'A', toName: 'B', path: ['Mar do Leste'], totalDays: days, daysRemaining: days, waterPerDay: 0, foodPerDay: 0, passage: null, weatherRiskPct: 0, ambushRiskPct: 0, route: 'direta', driftDays: 0, incidents: [], startedDay: 1 }; });
  day(1);`;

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

// ---- 6. Sonho, passado e arco pessoal ----

await t('VB-01 cada um tem passado e sonho próprios, e a tela só mostra o que já foi contado', () => {
  const r = run(boot(), `const v = E.storyOf(ID); return { pasts: new Set(state.crew.map(m => st(m.id).past)).size, dreams: new Set(state.crew.map(m => st(m.id).dream)).size, v };`);
  assert.deepEqual([r.pasts, r.dreams], [3, 3]);
  assert.deepEqual([r.v.open, r.v.past, r.v.secret, r.v.dream], [0, '', '', null]);
});

await t('VB-02 a história se abre em três partes, com dias e confiança, e nunca duas na mesma noite', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    const tell = () => { night(); return act({ act: 'fogueira', memberId: ID }); }; const open = []; T.tx(() => { mem().joinedDay = state.enginesV6.worldSim.day; });
    trust(ID, 90); tell(); open.push(st().open); day(4); tell(); open.push(st().open); const again = tell(); day(1); tell(); open.push(st().open); day(16); tell(); open.push(st().open); day(30); tell(); open.push(st().open); const v = E.storyOf(ID);
    return { open, again: again.ok, past: v.past.length > 20, secret: v.secret.length > 20, dream: Boolean(v.dream.label), log: mem().historyLog.filter(x => /Contou ao capitão/.test(x.text)).length };`);
  assert.deepEqual(r, { open: [0, 1, 1, 2, 3], again: false, past: true, secret: true, dream: true, log: 3 });
});

await t('VB-03 ajudar o sonho custa de verdade, sobe a confiança, espera semanas e na terceira vez se cumpre', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    T.tx(() => { Object.assign(st(), { dream: 'casa', open: 2 }); state.meta.berries = 10; }); const poor = act({ act: 'sonho', memberId: ID }).ok; const missing = E.storyOf(ID).dream.missing;
    T.tx(() => { state.meta.berries = 1000000; }); trust(ID, 55, 20); const a = act({ act: 'sonho', memberId: ID }); const spent = 1000000 - state.meta.berries; const now = rel(); const soon = act({ act: 'sonho', memberId: ID }).ok;
    for (let i = 0; i < 2; i++) { day(20, fed); T.tx(() => { state.meta.berries = 1000000; }); act({ act: 'sonho', memberId: ID }); } return { poor, missing, ok: a.ok, spent, cost: getScaledPrice(40000), aff: now.affinity, ten: now.tension, soon, helped: st().helped, bound: st().bound, after: rel().affinity };`);
  assert.deepEqual([r.poor, r.missing, r.ok, r.soon, r.helped, r.bound], [false, 'dinheiro no cofre', true, false, 3, true]);
  assert.equal(r.spent, r.cost);
  assert.deepEqual([r.aff, r.ten], [63, 10]);
  assert.ok(r.after >= 85, String(r.after));
});

await t('VB-04 cada sonho pede o que lhe cabe: outra ilha, outro mar, mesa cheia, crescer ou vencer', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    const miss = (dream, o) => { T.tx(() => { Object.assign(st(), { dream, open: 2, helped: 0, helpedDay: null, places: [], mark: null, wins: 0, winsUsed: 0 }, o); state.meta.berries = 9e6; state.meta.supplies = 80; }); return E.storyOf(ID).dream.missing; };
    const out = { mapa: miss('mapa'), mapa2: miss('mapa', { places: [state.islandCode] }), mares2: miss('mares', { places: ['Mar do Leste'] }), oficio: miss('oficio'), acerto: miss('acerto'), acerto2: miss('acerto', { wins: 1 }), terra: miss('terra') };
    T.tx(() => { state.meta.supplies = 80; }); miss('mesa'); const s = state.meta.supplies; act({ act: 'sonho', memberId: ID }); out.food = s - state.meta.supplies; return out;`);
  assert.deepEqual(r, { mapa: null, mapa2: 'chegar a outra ilha', mares2: 'chegar a outro mar', oficio: 'subir de rank ou de estágio', acerto: 'vencer alguém à altura', acerto2: null, terra: 'uma ilha que goste do bando', food: 20 });
});

await t('VB-05 o capitão diz o que quer uma vez só; quem quer o contrário sente, e o sonho anda com o que ele faz', () => {
  const r = run(boot(), `
    T.tx(() => { st(ID).dream = 'terra'; st(NAV).dream = 'oficio'; st(MED).dream = 'acerto'; L().fire = { night: -9, nights: 2, ask: null }; });
    night(); const seat = offers('fogueira').map(o => o.engineAction.act); act({ act: 'falar', choice: 'sonho' }); const asks = offers('capitao').length; const t0 = rel(ID).tension; const a0 = rel(NAV).affinity;
    const x = act({ act: 'capitao', choice: 'sonho', dream: 'trono' }); const twice = act({ act: 'capitao', choice: 'sonho', dream: 'lar' }).ok; const clash = rel(ID).tension - t0; const step0 = E.aboard().captain.dream.step; T.poster(60000000); fed(); day(1); return { seat, asks, ok: x.ok, note: x.note, clash, kin: rel(NAV).affinity - a0, twice, step0, step1: E.aboard().captain.dream.step, news: E.news().some(n => /proa/.test(n.text)), who: mem(ID).name };`);
  assert.ok(r.seat.includes('falar') && r.seat.includes('fogueira'));
  assert.deepEqual([r.asks, r.ok, r.clash, r.kin, r.twice, r.step0, r.step1, r.news], [5, true, 10, 4, false, 0, 1, true]);
  assert.ok(r.note.includes(r.who));
});

// ---- 7. Vida entre eles ----

await t('VB-06 em toda cena há um momento entre dois, sem repetir a frase, e a cena conta', () => {
  const r = run(boot(), `
    const cats = new Set(); let told = 0; const texts = []; for (let i = 0; i < 24; i++) { rest(); fed(); T.hour(10); advanceScene('Teste', 'Rui Maré espera.', { silentRender: true }); const e = E.lifeOfScene(state.currentScene.id); if (!e) continue; cats.add(e.cat); texts.push(e.k); if (state.currentScene.paragraphs.some(p => p.text === e.text)) told += 1; }
    return { n: texts.length, told, cats: [...cats], close: texts.some((k, i) => texts.slice(i + 1, i + 10).includes(k)) };`);
  assert.ok(r.n >= 23, 'momentos: ' + r.n);
  assert.ok(r.told >= r.n - 6, 'contados: ' + r.told);
  assert.equal(r.close, false);
  assert.ok(r.cats.includes('Ofício'), r.cats.join());
});

await t('VB-07 romance anda por etapas, com dias entre elas, só entre adultos, e briga demais acaba com ele', () => {
  const r = run(boot({ crew: "['combatente', 'navegador']" }), `
    const pair = (a, t) => T.tx(() => { state.crewRelations[crewRelationKey(mem().name, mem(NAV).name)] = { affinity: a, tension: t }; }); let n = 9000;
    const go = (days) => { for (let i = 0; i < days; i++) { [ID, NAV].forEach(id => trust(id, 80)); pair(95, 0); fed(); rest(); E.runFreeWill(n++); day(1); } return Object.values(L().romances || {})[0] || { step: 0 }; };
    let seed = 0; for (; seed < 60; seed++) { T.tx(() => { state.meta.campaignSeed = 'amor' + seed; L().romances = {}; }); if (go(2).step) break; }
    T.tx(() => { L().romances = {}; }); let minor = 0; for (let i = 0; i < 4; i++) { T.tx(() => { mem().age = 16; }); minor += go(1).step; } T.tx(() => { mem().age = 24; }); const first = go(1).step; const early = go(5).step; const second = go(12).step; const all = go(110).step; const view = E.storyOf(ID).love;
    pair(95, 60); day(1, fed); const over = Object.values(L().romances)[0]; const gone = E.storyOf(ID).love; return { seed, minor, first, early, second, all, view: Boolean(view && view.name), over: over.over, gone };`);
  assert.ok(r.seed < 60);
  assert.deepEqual([r.minor, r.first, r.early, r.second, r.all, r.view, r.over, r.gone], [0, 1, 1, 2, 5, true, true, null]);
});

// ---- Romance do capitão: opcional, e só pela história ----

const HEART = `const S = (o) => T.tx(() => { Object.assign(st(), Object.assign({ open: 3, dream: 'casa', helped: 0 }, o || {})); });
  const love = () => (L().romances || {})['CAPTAIN|' + ID] || { step: 0 }; const set = (o) => T.tx(() => { L().romances = { ['CAPTAIN|' + ID]: o }; });
  const ask = () => { night(); return offers('romance'); }; const say = (choice) => { night(); return act({ act: 'romance', choice, memberId: ID }); };
  S(); trust(ID, 95); let seed = 0; for (; seed < 60; seed++) { T.tx(() => { state.meta.campaignSeed = 'capitao' + seed; }); if (ask().length) break; } S();`;

await t('VB-24 romance do capitão só anda com o sim do jogador, uma etapa por vez, e quem ignora não perde nada', () => {
  const r = run(boot({ crew: "['combatente']" }), `${HEART}
    const ids = ask().map(o => o.id); T.hour(10); const noon = offers('romance').length; const a0 = rel().affinity; const m0 = state.crewMorale.morale; let n = 9000;
    for (let i = 0; i < 40; i++) { fed(); T.tx(() => { state.crewMorale.morale = m0; }); rest(); E.runFreeWill(n++); day(1); } const ignored = [love().step, rel().affinity >= a0, state.crew.length];
    trust(ID, 95); const yes = say('sim'); const one = love().step; const soon = ask().length + Number(say('sim').ok); const steps = []; for (let i = 0; i < 4; i++) { day(46, () => { fed(); trust(ID, 95); }); say('sim'); steps.push(love().step); }
    const end = ask().length; const v = E.storyOf(ID).love; return { seed, ids, noon, ignored, ok: yes.ok, clean: yes.lines.every(l => !/\\d|\\{/.test(l)), one, soon, steps, end, who: v.name, cap: E.aboard().captain.love.name === mem().name };`);
  assert.ok(r.seed < 60);
  delete r.seed;
  assert.deepEqual(r, { ids: ['romance-sim', 'romance-nao'], noon: 0, ignored: [0, true, 1], ok: true, clean: true, one: 1, soon: 0, steps: [2, 3, 4, 5], end: 0, who: 'você', cap: true });
});

await t('VB-25 dizer não é respeitado sem perda: demora a voltar e, na segunda vez, é para sempre', () => {
  const r = run(boot({ crew: "['combatente']" }), `${HEART}
    const a0 = JSON.stringify([rel().affinity, rel().tension, state.crewMorale.morale]); const no = say('nao'); const kept = JSON.stringify([rel().affinity, rel().tension, state.crewMorale.morale]) === a0; const keep = () => { fed(); trust(ID, 95); };
    day(30, keep); const wait = ask().length; day(31, keep); const again = ask().length; say('nao'); day(200, keep); const never = ask().length;
    set({ step: 2, day: -200 }); const later = say('nao'); const same = love().step; const pause = ask().length; day(21, keep); return { ok: no.ok, kept, wait, again, never, later: later.ok, same, pause, back: ask().length };`);
  assert.deepEqual(r, { ok: true, kept: true, wait: 0, again: 2, never: 0, later: true, same: 2, pause: 0, back: 2 });
});

await t('VB-26 depende da história: menor de idade, passado calado, sonho contrário ou outro par fecham a porta', () => {
  const r = run(boot(), `${HEART}
    const base = ask().length; const age = state.captainCanon.age; T.tx(() => { state.captainCanon.age = 17; }); const young = ask().length; T.tx(() => { state.captainCanon.age = age; const a = mem().age; mem().age = 17; }); const minor = ask().length; T.tx(() => { mem().age = 24; });
    S({ open: 0 }); const silent = ask().length; S(); trust(ID, 95, 30); const tense = ask().length; trust(ID, 95);
    set({ step: 3, day: -200 }); S({ dream: 'terra' }); T.tx(() => { L().captain = { dream: 'trono', day: 1, step: 0, past: null }; }); const clash = ask().length; S(); const fits = ask().length;
    T.tx(() => { L().romances = { [[ID, NAV].sort().join('|')]: { step: 2, day: 1 } }; }); const taken = ask().length; T.tx(() => { L().romances = { ['CAPTAIN|' + NAV]: { step: 2, day: livingDay() } }; }); const mine = ask().length;
    return { base, adult: age >= 18, young, minor, silent, tense, clash, fits, taken, mine };`);
  assert.deepEqual(r, { base: 2, adult: true, young: 0, minor: 0, silent: 0, tense: 0, clash: 0, fits: 2, taken: 0, mine: 0 });
});

await t('VB-27 terminar, brigar, partir ou morrer acaba com o romance do capitão e custa de verdade', () => {
  const r = run(boot(), `${HEART}
    const on = () => { set({ step: 4, day: 1 }); trust(ID, 95); mood(70); }; on(); const t0 = rel().tension; const end = E.act({ act: 'romance', choice: 'fim', memberId: ID }); const cut = [end.ok, love().step, love().over, rel().tension - t0, state.crewMorale.morale]; const twice = E.act({ act: 'romance', choice: 'fim', memberId: ID }).ok;
    on(); trust(ID, 95, 60); day(1, fed); const fight = [love().step, love().over]; on(); T.tx(() => { mem().alive = false; }); day(1, fed); const dead = [love().step, L().tell.some(x => /fica vazio ao lado/.test(x.text))]; T.tx(() => { mem().alive = true; });
    on(); T.tx(() => { L().leaving = { id: ID, why: 'sonho', since: 1, days: 0 }; }); act({ act: 'saida', choice: 'despedida' }); return { cut, twice, fight, dead, gone: !mem(), left: [love().step, love().over], told: L().tell.some(x => /dorme pouco/.test(x.text)), love: E.aboard().captain.love };`);
  assert.deepEqual(r, { cut: [true, 0, true, 15, 68], twice: false, fight: [0, true], dead: [0, true], gone: true, left: [0, true], told: true, love: null });
});

await t('VB-08 toda classe do bando tem fala na cena e momento próprio', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '11-expansion-engines-v6.js'), 'utf8');
  const voices = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '07-narrative-engine.js'), 'utf8');
  const block = src.slice(src.indexOf('const CLASS_LIFE'), src.indexOf('const MORE_LIFE'));
  const ids = run(boot(), 'return E.listClasses().filter(c => !c.captainOnly).map(c => c.id);');
  ids.forEach(id => { assert.ok(block.includes('    ' + id + ':'), 'momento de ' + id); assert.ok(voices.includes(`classes: ['${id}']`), 'fala de ' + id); });
});

// ---- 8. Fogueira ----

await t('VB-09 a fogueira só acende de noite, uma conversa por noite, e quem ainda não confia só faz companhia', () => {
  const r = run(boot(), `
    T.hour(10); const noon = offers('fogueira').length; night(); const list = offers('fogueira'); const a0 = rel(ID).affinity; T.tx(() => { state.crew.length = 1; }); const x = act({ act: 'fogueira', memberId: ID }); const again = offers('fogueira').length; day(1); night(); return { noon, seats: list.length, ok: x.ok, open: st().open, up: rel(ID).affinity - a0, again, next: offers('fogueira').length > 0, clean: x.lines.every(l => !/\\d/.test(l)) };`);
  assert.deepEqual(r, { noon: 0, seats: 2, ok: true, open: 0, up: 2, again: 0, next: true, clean: true });
});

await t('VB-10 de noite, a cena oferece a fogueira e a conversa gasta horas', () => {
  const r = run(boot(), `
    let opt = null; for (let i = 0; i < 12 && !opt; i++) { rest(); T.hour(19); advanceScene('Teste', 'Rui Maré espera.', { silentRender: true }); opt = state.currentScene.options.find(o => o.engineAction && o.engineAction.act === 'fogueira'); }
    rest(); const h = UVP_CLOCK.getMinute(); const x = advanceScene(opt.label, opt.outcome, { engineAction: opt.engineAction, silentRender: true }); const ids = state.currentScene.options.map(o => o.id); return { ok: x.ok, passed: (UVP_CLOCK.getMinute() - h + 1440) % 1440, unique: new Set(ids).size === ids.length };`);
  assert.deepEqual(r, { ok: true, passed: 120, unique: true });
});

// ---- 9. Moral baixa ----

await t('VB-11 fome e cansaço baixam a moral; comida, porto e vitória levantam; a derrota pesa', () => {
  const r = run(boot({ crew: "['combatente']" }), `
    mood(50); T.tx(() => { state.meta.supplies = 0; state.enginesV6.voyage.crewFatigue = 10; }); const h0 = state.crewMorale.morale; day(1); const hungry = state.crewMorale.morale - h0; mood(50); fed(); day(1); const ok = state.crewMorale.morale - 50;
    T.tx(() => { state.enginesV6.voyage.crewFatigue = 80; }); day(1, () => T.tx(() => { state.meta.supplies = 80; })); return { hungry, ok, tired: state.enginesV6.voyage.crewFatigue };`);
  assert.equal(r.hungry, -4);
  assert.ok(r.ok >= 1);
  assert.equal(r.tired, 55);
});

await t('VB-12 moral baixa vira briga, com ferida e tensão; moral boa não', () => {
  const r = run(boot({ crew: "['combatente', 'navegador']" }), `
    T.tx(() => { state.crewRelations[crewRelationKey(mem(ID).name, mem(NAV).name)] = { affinity: 50, tension: 30 }; });
    day(20, () => { mood(80); fed(); }); const calm = L().brawlDay || 0; for (let i = 0; i < 40 && !L().brawlDay; i++) day(1, () => { mood(30); fed(); }); const now = crewRelationOf(mem(ID).name, mem(NAV).name).tension;
    return { calm, fought: L().brawlDay > 0, tension: now, hurt: JSON.stringify(state.injuries).includes('Rosto inchado de briga'), news: E.news().some(n => /braço/.test(n.text)) };`);
  assert.deepEqual([r.calm, r.fought, r.hurt, r.news], [0, true, true, true]);
  assert.ok(r.tension >= 42);
});

await t('VB-13 com a moral no fundo, quem menos confia foge no porto e leva comida e moedas; no arco 1, não', () => {
  const r = run(boot(), `
    T.tx(() => { state.meta.berries = 100000; }); trust(ID, 50, 45); trust(NAV, 90); trust(MED, 90); const arc = state.enginesV6.arc1 || null; const low = () => { mood(22); fed(); };
    let held = null; const a = UVP_ARC1.getState ? UVP_ARC1.getState() : null; const s0 = state.crew.length; for (let i = 0; i < 120 && state.crew.length === s0; i++) day(1, low); const out = L().left[0]; return { gone: out && out.id, how: out && out.how, money: state.meta.berries < 100000, crew: state.crew.length, kept: Boolean(L().growth[ID] && L().stories[ID]), log: state.playerCrewHistory.some(h => h.event === 'Saída') };`);
  assert.deepEqual(r, { gone: 'CREW-T0-combatente', how: 'desercao', money: true, crew: 2, kept: true, log: true });
});

const MUTINY = `state.crew.forEach(m => trust(m.id, 50, 30)); T.tx(() => { state.meta.berries = 100000; }); for (let i = 0; i < 12 && !L().mutiny; i++) day(1, () => { mood(12, 40); fed(); T.tx(() => { L().leftDay = 9999; L().brawlDay = state.enginesV6.worldSim.day; }); });`;

await t('VB-14 dias seguidos no fundo viram motim, a cena só fala disso, e sem resposta o capitão perde', () => {
  const r = run(boot(), `const sail0 = sail(60); ${MUTINY} const up = Boolean(L().mutiny); const keys = [...new Set(E.sceneOffers().map(o => o.key))]; const front = (() => { rest(); T.hour(10); return E.sceneOffers().every(o => o.first); })(); day(3, () => { mood(12, 40); fed(); }); return { up, keys, front, crew: state.crew.length, money: state.meta.berries, how: L().left.map(x => x.how), over: L().mutiny, hurt: JSON.stringify(state.injuries).includes('Surra') };`);
  assert.deepEqual([r.up, r.keys, r.front, r.crew, r.over, r.hurt], [true, ['motim'], true, 0, null, true]);
  assert.ok(r.money <= 40000 && r.how.every(h => h === 'motim'));
});

await t('VB-15 o motim tem três respostas, e cada uma cobra o seu preço, sem sorteio', () => {
  const go = (pre, choice) => run(boot(), `sail(60); ${MUTINY} ${pre} const x = act({ act: 'motim', choice: '${choice}' }); return { ok: x.ok, crew: state.crew.length, money: state.meta.berries, over: L().mutiny, morale: state.crewMorale.morale };`);
  const split = go('', 'dividir');
  assert.deepEqual([split.ok, split.crew, split.money, split.over], [true, 3, 50000, null]);
  assert.ok(split.morale >= 45);
  assert.equal(go('', 'falar').crew, 0);
  assert.equal(go('state.crew.forEach(m => trust(m.id, 80, 40));', 'falar').crew, 3);
  const weak = go("T.tx(() => { state.crew.forEach(m => { L().growth[m.id].rank = 'S'; }); });", 'enfrentar');
  assert.deepEqual([weak.crew, weak.money], [0, 40000]);
  const strong = go("T.tx(() => { state.crew.forEach(m => { L().growth[m.id].rank = 'E'; }); L().mutiny.ids.length = 2; });", 'enfrentar');
  assert.deepEqual([strong.crew, strong.money], [1, 100000]);
});

// ---- 10. Sair e voltar ----

await t('VB-16 quem não confia avisa antes, espera uma resposta no porto e só então vai embora', () => {
  const r = run(boot(), `
    old(); const keep = () => { mood(70); fed(); }; trust(ID, 50, 45); trust(NAV, 90); trust(MED, 90); day(1, keep); const who = L().leaving; const warn = E.news().some(n => /porto/.test(n.text)); const three = offers('saida').length;
    day(3, keep); const waits = state.crew.length; day(1, keep); return { who: who.id, why: who.why, warn, three, waits, after: state.crew.length, how: L().left[0].how };`);
  assert.deepEqual(r, { who: 'CREW-T0-combatente', why: 'confianca', warn: true, three: 3, waits: 3, after: 2, how: 'frio' });
});

await t('VB-17 sonho contra o do capitão também leva gente embora; ajudar o sonho até o fim prende', () => {
  const r = run(boot(), `
    old(); const keep = () => { mood(70); fed(); }; [NAV, MED].forEach(id => trust(id, 90)); trust(ID, 60); T.tx(() => { st(ID).dream = 'terra'; st(NAV).dream = 'oficio'; st(MED).dream = 'acerto'; L().captain = { dream: 'trono', day: state.enginesV6.worldSim.day, step: 0, past: null }; });
    day(30, keep); const early = Boolean(L().leaving); trust(ID, 50); day(12, keep); const why = L().leaving && L().leaving.why; T.tx(() => { st(ID).bound = true; }); day(1, keep); return { early, why, stays: L().leaving };`);
  assert.deepEqual(r, { early: false, why: 'sonho', stays: null });
});

await t('VB-18 pedir que fique só vale com quem o capitão conhece, uma vez, e com prazo', () => {
  const r = run(boot(), `
    old(); const keep = () => { mood(70); fed(); }; trust(ID, 50, 45); [NAV, MED].forEach(id => trust(id, 90)); day(1, keep); const no = act({ act: 'saida', choice: 'pedir' }); const still = Boolean(L().leaving); T.tx(() => { st().open = 1; });
    act({ act: 'saida', choice: 'pedir' }); const yes = L().leaving; trust(ID, 50, 45); day(20, keep); const grace = L().leaving; day(45, () => { keep(); trust(ID, 50, 45); }); const back = L().leaving && L().leaving.id; return { no: no.ok, still, yes, grace, back, options: offers('saida').map(o => o.engineAction.choice) };`);
  assert.deepEqual([r.no, r.still, r.yes, r.grace], [true, true, null, null]);
  assert.ok(r.back === 'CREW-T0-combatente' || r.back === null);
});

await t('VB-19 quem sai em paz escreve e pode voltar com a mesma ficha; quem sai no frio, não', () => {
  const r = run(boot(), `
    old(); const keep = () => { mood(75); fed(); }; trust(ID, 50, 45); [NAV, MED].forEach(id => trust(id, 90)); T.tx(() => { L().growth[ID].rank = 'B'; state.meta.berries = 100000; }); day(1, keep); T.tx(() => { state.meta.berries = 100000; }); act({ act: 'saida', choice: 'despedida' }); const paid = 100000 - state.meta.berries; const left = state.crew.length;
    const soon = offers('volta').length; let letter = false; for (let i = 0; i < 64; i++) { day(1, keep); if (E.news().some(n => /carta/.test(n.text))) letter = true; } const o = offers('volta')[0]; const x = act(o.engineAction); return { paid, left, soon, letter, ok: x.ok, crew: state.crew.length, rank: E.growthOf(ID).rank, gone: L().left.length, stays: (day(3, keep), L().leaving) };`);
  assert.deepEqual(r, { paid: 3000, left: 2, soon: 0, letter: true, ok: true, crew: 3, rank: 'B', gone: 0, stays: null });
});

// ---- 11. Escala a bordo ----

await t('VB-20 escala: mão certa ajuda, mão errada estraga, posto vazio não muda nada', () => {
  const r = run(boot({ crew: "['cozinheiro', 'timoneiro', 'medico']" }), `
    const [COZ, TIM] = ['CREW-T0-cozinheiro', 'CREW-T1-timoneiro']; T.tx(() => { state.meta.shipName = 'Teste'; });
    const month = (set) => { T.tx(() => { L().shifts = null; L().tell = []; }); Object.entries(set).forEach(([p, id]) => E.assignShift(p, id)); let bad = 0; let good = 0; for (let i = 0; i < 90; i++) { sail(50); T.tx(() => { state.enginesV6.voyage.crewFatigue = 10; state.meta.supplies = 60; state.enginesV6.craft.wear.rigging = 100; }); rest(); const o = UVP_WORLD_SIM.advanceDays(1); const n = JSON.stringify(o); bad += (n.match(/errad[ao]:/g) || []).length; good += (n.match(/cert[ao]:/g) || []).length; } return { bad, good }; };
    const empty = month({}); const right = month({ leme: TIM, cozinha: COZ }); const fit = E.aboard().shifts.filter(s => s.memberId).every(s => s.ok); const wrong = month({ leme: COZ, vigia: COZ, cozinha: TIM }); const why = E.aboard().shifts.map(s => s.why); return { empty, right, fit, wrong, why };`);
  assert.deepEqual(r.empty, { bad: 0, good: 0 });
  assert.ok(r.right.good > 0 && r.right.bad === 0 && r.fit, JSON.stringify(r.right));
  assert.ok(r.wrong.bad > 5 && r.wrong.good === 0, JSON.stringify(r.wrong));
  assert.deepEqual(r.why, ['está em dois postos', 'não é do ofício', 'está em dois postos']);
});

await t('VB-21 cozinheiro, médico e carpinteiro fazem diferença num dia comum', () => {
  const r = run(boot({ crew: "['cozinheiro', 'carpinteiro', 'combatente']" }), `
    T.tx(() => { state.meta.shipName = 'Teste'; state.enginesV6.craft.wear.hull = 50; }); mood(68); day(8, () => fed()); const up = state.crewMorale.morale; const hull = state.enginesV6.craft.wear.hull;
    const fever = () => JSON.stringify(state.injuries).includes('Febre de cansaço'); for (let i = 0; i < 200 && !fever(); i++) day(1, () => T.tx(() => { state.meta.supplies = 80; state.enginesV6.voyage.crewFatigue = 100; state.crewMorale.morale = 70; })); const sick = fever();
    return { up, hull, sick };`);
  const none = run(boot({ crew: "['medico', 'navegador', 'combatente']" }), `T.tx(() => { state.meta.shipName = 'Teste'; state.enginesV6.craft.wear.hull = 50; }); mood(68); day(8, () => fed()); const up = state.crewMorale.morale; const hull = state.enginesV6.craft.wear.hull; for (let i = 0; i < 120; i++) day(1, () => T.tx(() => { state.meta.supplies = 80; state.enginesV6.voyage.crewFatigue = 100; state.crewMorale.morale = 70; })); return { up, hull, sick: JSON.stringify(state.injuries).includes('Febre de cansaço') };`);
  assert.ok(r.up > none.up && r.hull > none.hull && r.sick && !none.sick, JSON.stringify([r, none]));
});

// ---- Save e tela ----

await t('VB-22 save antigo abre sem perder nada e ganha a vida a bordo ao andar', () => {
  const r = run(boot(), `
    const s = JSON.parse(JSON.stringify(state)); ['stories', 'captain', 'romances', 'fire', 'mutiny', 'leaving', 'left', 'shifts', 'tell', 'brawlDay', 'leftDay', 'lowDays', 'mutinyDay'].forEach(k => delete s.enginesV6.crewLife[k]); s.crewLifeEvents.forEach(e => delete e.k); const names = s.crew.map(m => m.name).join(); const rels = JSON.stringify(s.crewRelations);
    const a = applyStateTransactional(s, { source: 'teste' }); const v = E.aboard(); const story = E.storyOf(ID).open; return { ok: a.ok !== false, names: state.crew.map(m => m.name).join() === names, rels: JSON.stringify(state.crewRelations) === rels, shifts: v.shifts.length, story, day: (day(1), Boolean(L().stories[ID])) };`);
  assert.deepEqual(r, { ok: true, names: true, rels: true, shifts: 3, story: 0, day: true });
});

await t('VB-23 (navegador) história na ficha, ânimo, escala e quem saiu em 390 x 844, com a escala mudando pelo toque', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name, target) => {
      if (!process.env.VB_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.VB_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const small = "[...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 12).length";
    const a = await page.eval(`(async () => {
      UVP_WORLD_SIM.advanceDays(1); const L = () => state.enginesV6.crewLife; const id = state.crew[0].id;
      T.tx(() => { Object.assign(L().stories[id], { open: 3, dream: 'terra', helped: 1, helpedDay: 1 }); L().captain = { dream: 'trono', day: 1, step: 0, past: 'cais' }; L().romances = { [[state.crew[0].id, state.crew[1].id].sort().join('|')]: { step: 3, day: 2 } }; L().left = [{ id: 'X', name: 'Tina Proa', role: 'Vigia', how: 'paz', why: 'sonho', day: 1, code: state.islandCode, place: 'Sal-Frio', member: {}, wrote: true }]; state.crewMorale.morale = 40; });
      tripSubTab = 'fichas'; selectedCrewSheetName = state.crew[0].name; jumpToTab('tripulacao'); renderTripulacaoV2(); await new Promise(ok => setTimeout(ok, 500));
      const el = document.getElementById('ficha-historia'); return { text: el.innerText, wide: document.documentElement.scrollWidth, small: ${small} };
    })()`);
    assert.match(a.text, /Um pedaço de chão sossegado/);
    assert.match(a.text, /não cabe no que você disse/);
    assert.match(a.text, /Com .+: Já disseram o que sentem/);
    assert.deepEqual([a.wide <= 390, a.small], [true, 0]);
    await shoot('ficha-historia', "document.getElementById('ficha-historia')");
    const b = await page.eval(`(async () => {
      tripSubTab = 'vida'; renderTripulacaoV2(); const sel = document.querySelector('[data-shift="leme"]'); sel.value = state.crew[1].id; sel.dispatchEvent(new Event('change')); await new Promise(ok => setTimeout(ok, 300));
      const other = document.querySelector('[data-shift="cozinha"]'); other.value = state.crew[0].id; other.dispatchEvent(new Event('change')); await new Promise(ok => setTimeout(ok, 300));
      const el = document.getElementById('tab-tripulacao'); return { set: state.enginesV6.crewLife.shifts, text: el.innerText, wide: document.documentElement.scrollWidth, small: ${small.replace("el.", "document.getElementById('vida-escala').")} };
    })()`);
    assert.equal(b.set.leme, 'CREW-T1-navegador');
    ['Em boas mãos', 'não é do ofício', 'Tina Proa', 'O que o bando sabe de você', 'saem brigas'].forEach(x => assert.ok(b.text.includes(x), x));
    assert.deepEqual([b.wide <= 390, b.small], [true, 0]);
    await shoot('vida-a-bordo', "document.getElementById('vida-animo')");
    const c = await page.eval(`(async () => { let op = null; for (let i = 0; i < 6 && !op; i++) { T.hour(19); advanceScene('Teste', 'Rui Maré espera a noite.', { silentRender: true }); op = state.currentScene.options.find(o => o.engineAction && o.engineAction.act === 'fogueira'); }
      renderJogar(); jumpToTab('jogar'); await new Promise(ok => setTimeout(ok, 400)); document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; }); return { op: Boolean(op), seen: document.getElementById('tab-jogar').innerText.includes(op ? op.label : '?') }; })()`);
    assert.deepEqual(c, { op: true, seen: true });
    await shoot('fogueira', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /^Sentar com/.test(x.textContent.trim()))");
    const d = await page.eval(`(async () => { const L = () => state.enginesV6.crewLife; const m = state.crew[2]; const cap = state.meta.captainName; let op = null;
      T.tx(() => { Object.assign(L().stories[m.id], { open: 3, dream: 'casa' }); state.crewRelations[crewRelationKey(cap, m.name)] = { affinity: 95, tension: 0 }; });
      for (let i = 0; i < 60; i++) { T.tx(() => { state.meta.campaignSeed = 'capitao' + i; UVP_CLOCK.setMinute(21 * 60); state.crew.forEach(x => { x.lastActivity = null; x.restedThisScene = false; }); }); if (UVP_CREW_ENGINE.sceneOffers().some(o => o.key === 'romance' && o.engineAction.memberId === m.id)) break; }
      for (let i = 0; i < 12 && !op; i++) { T.hour(19); advanceScene('Teste', 'Rui Maré espera a noite.', { silentRender: true }); op = state.currentScene.options.find(o => o.engineAction && o.engineAction.act === 'romance'); }
      renderJogar(); jumpToTab('jogar'); await new Promise(ok => setTimeout(ok, 400)); document.querySelectorAll('#cena-decisao details').forEach(x => { x.open = true; }); return { op: Boolean(op), seen: document.getElementById('tab-jogar').innerText.includes(op ? op.label : '?') }; })()`);
    assert.deepEqual(d, { op: true, seen: true });
    await shoot('romance-escolha', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /^Sustentar o olhar/.test(x.textContent.trim()))");
    const f = await page.eval(`(async () => { const L = () => state.enginesV6.crewLife; const m = state.crew[2]; T.tx(() => { L().romances = { ['CAPTAIN|' + m.id]: { step: 4, day: 1 } }; });
      tripSubTab = 'fichas'; selectedCrewSheetName = m.name; jumpToTab('tripulacao'); renderTripulacaoV2(); document.querySelector('#ficha-historia details').open = true; await new Promise(ok => setTimeout(ok, 500));
      const el = document.getElementById('ficha-historia'); return { text: el.innerText, wide: document.documentElement.scrollWidth, small: ${small}, tap: document.querySelector('[data-end-love]').getBoundingClientRect().height }; })()`);
    assert.match(f.text, /Com você: Estão juntos/);
    assert.deepEqual([f.wide <= 390, f.small, f.tap >= 44], [true, 0, true], JSON.stringify(f));
    await shoot('romance-ficha', "document.getElementById('ficha-historia')");
    const g = await page.eval(`(async () => { document.querySelector('[data-end-love]').click(); await new Promise(ok => setTimeout(ok, 300)); return { over: Object.values(state.enginesV6.crewLife.romances)[0].over, button: Boolean(document.querySelector('[data-end-love]')) }; })()`);
    assert.deepEqual(g, { over: true, button: false });
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`\nVida a bordo: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
