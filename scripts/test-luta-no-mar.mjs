#!/usr/bin/env node
// Luta no mundo e no mar (ADR 0027): confiança, dupla, duelo, navio na luta, derrotados, saque, suprimentos e rotas.
// LM_ONLY=ID[,ID] roda só esses testes. LM_SHOTS=pasta grava as telas (LM-27).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.LM_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Preparo comum. win() vence a luta com T.foe; sail(n) põe o bando no mar; bond/trust acertam os laços. */
const DRIVER = `const C = UVP_CRAFT_ENGINE; const V = UVP_VOYAGE_ENGINE; const F = UVP_COMBAT_RESOLVER; const v6 = () => state.enginesV6; const cap = () => state.meta.captainName;
  const today = () => v6().worldSim.day; const offers = (s) => C.portOffers(s || 0); const act = (a, choice) => C.portAct({ act: a, choice });
  const pick = (key) => offers(0).concat(offers(1), offers(2)).filter((o, i, l) => o.key === key && l.findIndex(x => x.id === o.id) === i); const choices = (key) => pick(key).map(o => o.engineAction.choice);
  const rel = (a, b, affinity, tension) => T.tx(() => { state.crewRelations[crewRelationKey(a, b)] = { affinity, tension: tension || 0, note: '' }; }); const trust = (n) => state.crew.forEach(m => rel(cap(), m.name, n >= 0 ? n : 0, 0));
  const sail = (days, more) => T.tx(() => { v6().voyage.active = Object.assign({ fromLocId: 'a', toLocId: 'b', fromCode: state.islandCode, toCode: state.islandCode, fromName: 'A', toName: 'B', path: ['Mar do Leste'], totalDays: days, daysRemaining: days, waterPerDay: 0, foodPerDay: 0, passage: null, weatherRiskPct: 0, ambushRiskPct: 0, route: 'direta', driftDays: 0, incidents: [], startedDay: 1 }, more); });
  const land = () => T.tx(() => { v6().voyage.active = null; }); const wear = (part, n) => { if (n !== undefined) T.tx(() => { v6().craft.wear[part] = n; }); return v6().craft.wear[part]; };
  const day = (n) => { for (let i = 0; i < n; i++) { const r = UVP_WORLD_SIM.advanceDays(1); if (!r || r.ok === false) throw new Error('dia: ' + JSON.stringify(r)); } };
  const clean = (r) => (r.lines || []).length > 0 && r.lines.every(l => l.length > 20 && !/\\d|undefined|null|NaN|\\{/.test(l)); const ax = (k) => Number(state.reputationAxes[k]) || 0;
  const fit = () => { T.set('PLAYER', F.getActorVitals('PLAYER').maxHp); T.breath(100); T.tx(() => { state.injuries = []; state.crew.forEach(m => { m.stamina = 100; }); }); };
  const win = (o) => { let r; for (let i = 0; i < 60; i++) { fit(); T.set(T.foe.id, 900); T.fight(o); T.set(T.foe.id, 1); fit(); r = T.go({ act: 'golpe' }); if (r.ended) return r; } throw new Error('a luta não acabou: ' + JSON.stringify(r).slice(0, 300)); };
  const fresh = () => T.tx(() => { v6().combat.fight = null; const n = state.npcs.find(x => x.id === T.foe.id); n.beatenUntil = 0; if (v6().npcs[n.id]) v6().npcs[n.id].status = 'ativo'; v6().combat.actorVitals[T.foe.id] = undefined; delete v6().combat.actorVitals[T.foe.id]; });
  T.tx(() => { state.meta.shipName = 'Teste'; state.meta.berries = 5000000; });`;

function boot(o = {}) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(o.crew, o.start), r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${DRIVER} ${code} })()`, sb)) ?? 'null');
/** Três que lutam, para a dupla ter com quem acontecer. */
const FIGHTERS = "T.tx(() => { state.crew.forEach((m, i) => { m.classId = 'combatente'; m.subclass = ['espadachim', 'atirador', 'lutador'][i]; }); });";

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e); }
}

// ---- 1. Confiança no capitão ----

await t('LM-01 quem confia entra na frente do capitão ferido; quem não confia espera para ver ou desobedece', () => {
  const r = run(boot(), `
    const count = (n) => { trust(n); T.set('PLAYER', Math.round(F.getActorVitals('PLAYER').maxHp * 0.5)); const all = T.many({ act: 'golpe' }, 60).flatMap(o => o.crew); const by = (w) => all.filter(a => a.why === w).length; return { cover: by('Confia no capitão.'), doubt: by('Não confia no capitão.') }; };
    const deaf = (n) => { trust(n); return T.many({ act: 'falar', talk: 'ordem', order: 'proteger' }, 60).reduce((s, o) => s + o.talk.deaf.length, 0); };
    return { high: count(90), mid: count(50), low: count(10), deafHigh: deaf(90), deafMid: deaf(50), deafLow: deaf(10) };`);
  assert.ok(r.high.cover > 20 && !r.high.doubt, JSON.stringify(r));
  assert.deepEqual(r.mid, { cover: 0, doubt: 0 });
  assert.ok(r.low.doubt > 15 && !r.low.cover, JSON.stringify(r));
  assert.ok(r.deafHigh < r.deafMid && r.deafMid < r.deafLow, JSON.stringify(r));
});

await t('LM-02 confiança neutra não muda o medo de ninguém, e a força dela tem limite', () => {
  const r = run(boot(), `const f = (trust) => crewDread({ part: 'apoio', temperament: 'curioso', rankGap: 2, hurt: false, captainLow: false, foeLow: false, fallen: 0, morale: 50, heart: 0, order: null, trust }); return [f(undefined), f(50), f(100), f(-100)];`);
  assert.deepEqual(r, [39, 39, 27, 51]);
});

// ---- 2. Ataque em dupla ----

await t('LM-03 só quem tem laço forte bate em dupla, com força a mais, na cena e com descanso', () => {
  const r = run(boot(), `${FIGHTERS}
    trust(70); const [a, b] = state.crew.map(m => m.name); const duos = () => T.many({ act: 'golpe' }, 80).filter(o => o.growth.some(g => /^Ataque em dupla/.test(g.note))).length; const none = duos(); rel(a, b, 95, 0); const some = duos(); rel(a, b, 95, 40); const sour = duos(); rel(a, b, 95, 0);
    const o = T.until({ act: 'golpe' }, x => x.growth.length && !x.ended); const at = v6().combat.fight.duo; const next = T.many({ act: 'golpe' }, 60).filter(x => x.growth.length).length; const g = o.growth[0]; const who = o.crew.find(c => c.duo);
    return { none, some, sour, at, next, note: g.note, clean: clean(g), names: g.lines.every(l => l.includes(a) || l.includes(b)), who: [a, b].includes(who.who), hasDuo: Boolean(who.damage) };`);
  assert.deepEqual([r.none, r.sour, r.at, r.next, r.clean, r.names, r.who, r.hasDuo], [0, 0, 1, 0, true, true, true, true], JSON.stringify(r));
  assert.ok(r.some >= 8, JSON.stringify(r));
});

await t('LM-04 nenhuma escolha pede a dupla, e vencer junto aproxima só até certo ponto', () => {
  const r = run(boot(), `${FIGHTERS}
    trust(70); const [a, b, c] = state.crew.map(m => m.name); rel(a, b, 50); rel(a, c, 70); const fought = Object.fromEntries(state.crew.map(m => [m.id, 2])); win({ fought }); const one = crewRelationOf(a, b).affinity; const top = crewRelationOf(a, c).affinity; fresh(); win({ fought }); const same = crewRelationOf(a, b).affinity;
    fresh(); T.scene({ type: 'combat' }); const labels = state.currentScene.options.map(o => o.label).join(' '); return { one, top, same, asked: /dupla/i.test(labels) };`);
  assert.deepEqual(r, { one: 51, top: 70, same: 51, asked: false });
});

// ---- 3. Duelo ----

/** Um desafiante de rua com o dia certo. Devolve as escolhas. */
const CHALLENGED = "T.rank('C', 'NPC-CAC-T'); fit(); for (let i = 0; i < 400 && !choices('duelo').length; i++) T.tx(() => { v6().worldSim.day += 1; });";

await t('LM-05 o desafio aparece no porto, some no arco 1 e em alto-mar, e aceitar ou recusar tem preço', () => {
  const r = run(boot(), `${CHALLENGED} const list = pick('duelo'); const at = today();
    sail(5); const sea = choices('duelo').length; land(); T.tx(() => { v6().arc1.status = 'ativo'; }); const first = choices('duelo').length; T.tx(() => { v6().arc1.status = 'concluido'; }); 
    const fame0 = (T.tx(() => { state.reputationAxes.fame = 20; }), ax('fame')); const no = act('duelo', 'recusar'); const again = choices('duelo').length;
    return { list: list.map(o => o.engineAction.choice), sign: list[0].sign, sea: sea + first, no: { ok: no.ok, clean: clean(no), npc: no.npc || null }, fame: ax('fame') - fame0, again };`.replace("const a1 = arc1State ? 0 : 0;", ''));
  assert.deepEqual([r.list, r.sea, r.no, r.fame, r.again], [['aceitar', 'recusar'], 0, { ok: true, clean: true, npc: null }, -1, 0], JSON.stringify(r));
});

await t('LM-06 no duelo só os dois lutam; vencer limpo dá honra, sem saque e sem ninguém para prender', () => {
  const r = run(boot(), `${CHALLENGED} const o = act('duelo', 'aceitar'); T.foe = { id: o.npc.id, name: o.npc.name }; const h0 = ax('honor'); const first = T.go({ act: 'golpe' });
    const c = F.roundChoices(T.foe.id); const calls = T.many({ act: 'golpe' }, 20).reduce((n, x) => n + x.crew.length, 0); const e = win(); const b0 = v6().combat.beaten || null;
    return { ok: o.ok, crew: first.crew.length + calls, order: c.crew, ended: e.ended, honor: ax('honor') - h0, loot: e.loot, beaten: b0, duelo: v6().combat.duelo, clean: e.growth.every(clean), note: e.growth.map(g => g.note).join(' ') };`);
  assert.deepEqual([r.ok, r.crew, r.honor, r.loot, r.beaten, r.duelo, r.clean], [true, 0, 3, null, null, null, true], JSON.stringify(r));
  assert.match(r.note, /venceu .* num duelo limpo/);
});

await t('LM-07 o capitão propõe no meio da luta, e quem está inteiro aceita; quem está perdendo não', () => {
  const r = run(boot(), `T.fight(); T.set(T.foe.id, F.getActorVitals(T.foe.id).maxHp); fit(); const strong = F.duelAsk(T.foe.id); T.set(T.foe.id, Math.round(F.getActorVitals(T.foe.id).maxHp * 0.1)); const weak = F.duelAsk(T.foe.id);
    T.set(T.foe.id, F.getActorVitals(T.foe.id).maxHp); const o = T.go({ act: 'falar', talk: 'duelo' }); const twice = T.go({ act: 'falar', talk: 'duelo' }); return { strong, weak, talk: o.talk, clean: o.growth.every(clean), note: o.growth[0].note, crew: o.crew.length, by: v6().combat.duelo.by, twice: twice.ok };`);
  assert.equal(r.strong.ok, true, JSON.stringify(r)); assert.equal(r.weak.ok, false);
  assert.deepEqual([r.talk, r.clean, r.crew, r.by, r.twice], [null, true, 0, 'capitao', false], JSON.stringify(r));
});

await t('LM-08 quebrar a palavra: chamar o bando ou correr mancha o capitão; o inimigo sem palavra chama ajuda', () => {
  const r = run(boot(), `const set = (by) => { fresh(); T.tx(() => { v6().combat.duelo = null; }); T.fight(); T.tx(() => { v6().combat.duelo = { npcId: T.foe.id, day: today(), by, broken: null }; }); fit(); T.set(T.foe.id, 900); };
    set('capitao'); const h0 = ax('honor'); const f = T.go({ act: 'fugir' }); const ran = { ended: f.ended, honor: ax('honor') - h0 };
    T.tx(() => { state.reputationAxes.honor = 50; }); set('capitao'); const o = T.go({ act: 'falar', talk: 'ordem', order: 'avancar' }); const crew = o.crew.length; const broken = v6().combat.duelo.broken; const e = win(); const called = { crew, broken, honor: ax('honor') - 50, note: e.growth.map(g => g.note).join(' ') };
    T.tx(() => { state.reputationAxes.honor = 50; }); set('inimigo'); T.tx(() => { v6().combat.fight.intent = 'chamar'; }); const b = T.go({ act: 'guarda' }); const foe = { broken: v6().combat.duelo.broken, line: b.growth.every(clean) }; const c2 = T.go({ act: 'guarda' }).crew.length; win(); foe.honor = ax('honor') - 50; foe.crew = c2; return { ran, called, foe };`);
  assert.deepEqual(r.ran, { ended: 'recuo', honor: -5 }, JSON.stringify(r));
  assert.deepEqual([r.called.crew, r.called.broken, r.called.honor], [3, 'capitao', -5], JSON.stringify(r));
  assert.deepEqual(r.foe, { broken: 'inimigo', line: true, honor: 1, crew: 3 }, JSON.stringify(r));
});

// ---- 4. Combate no mar ----

await t('LM-09 em alto-mar os canhões dos dois lados falam: casco, velas e canhões tomam dano', () => {
  const r = run(boot(), `T.fight(); const land0 = v6().combat.fight.sea; fresh(); sail(5); const w0 = Object.assign({}, v6().craft.wear); const hits = { hull: 0, rigging: 0, weapons: 0 };
    T.fight(); for (let i = 0; i < 30; i++) { fit(); T.set(T.foe.id, 900); T.tx(() => { v6().combat.fight.sea.hull = 75; }); const before = Object.assign({}, v6().craft.wear); const o = T.go({ act: 'guarda' }); if (o.ended) { fresh(); T.fight(); } Object.keys(hits).forEach(k => { if (v6().craft.wear[k] < before[k]) hits[k] += 1; }); T.tx(() => { Object.assign(v6().craft.wear, { hull: 90, rigging: 90, weapons: 90 }); }); if (!v6().combat.fight) T.fight(); }
    fresh(); T.tx(() => { v6().voyage.active.passage = { work: true, price: 0 }; }); T.fight(); return { land: land0 || null, hits, ride: v6().combat.fight.sea || null };`);
  assert.equal(r.land, null); assert.equal(r.ride, null);
  assert.ok(r.hits.hull > 5 && r.hits.rigging > 2 && r.hits.weapons > 2, JSON.stringify(r));
});

await t('LM-10 o capitão manda nos canhões: a parte escolhida cede, e o navio inimigo sem casco se rende', () => {
  const r = run(boot(), `sail(5); T.fight(); const go = (aim) => { fit(); T.set(T.foe.id, 900); T.tx(() => { Object.assign(v6().combat.fight.sea, { hull: 75, sails: 100, guns: 100 }); Object.assign(v6().craft.wear, { hull: 90, rigging: 90, weapons: 90 }); }); const o = T.go({ act: 'falar', talk: 'canhoes', aim }); const s = Object.assign({}, v6().combat.fight ? v6().combat.fight.sea : {}); return { ok: o.ok, sails: s.sails, guns: s.guns, hull: s.hull, clean: o.growth.every(clean) }; };
    const velas = go('velas'); const guns = go('canhoes'); const casco = go('casco'); const bad = T.go({ act: 'falar', talk: 'canhoes', aim: 'lua' }).ok;
    let o; for (let i = 0; i < 40; i++) { fit(); T.set(T.foe.id, 900); if (!v6().combat.fight) T.fight(); T.tx(() => { v6().combat.fight.sea.hull = 1; v6().combat.fight.intent = 'golpe'; Object.assign(v6().craft.wear, { hull: 90, weapons: 90 }); }); o = T.go({ act: 'falar', talk: 'canhoes', aim: 'casco' }); if (o.ended) break; } return { velas, guns, casco, bad, ended: o.ended };`);
  assert.ok(r.velas.sails < 90 && r.velas.guns === 100 && r.guns.guns < 90 && r.guns.sails === 100 && r.casco.hull < 65, JSON.stringify(r));
  assert.deepEqual([r.velas.clean, r.bad, r.ended], [true, false, 'rendicao'], JSON.stringify(r));
});

await t('LM-11 casco no zero afunda o navio: carga, obra e parte do cofre somem, e o bando segue de carona', () => {
  const r = run(boot(), `T.tx(() => { v6().craft.ships = { Teste: { classId: 'brigue', parts: { casco: 1, velas: 0, canhoes: 0 }, work: null } }; v6().econ.hold = { ship: 'Teste', goods: { steel: { n: 8, paid: 1 } } }; state.meta.berries = 10000; }); sail(6); T.fight(); let o;
    for (let i = 0; i < 60; i++) { fit(); T.set(T.foe.id, 900); if (!v6().combat.fight) T.fight(); T.tx(() => { v6().combat.fight.sea.hull = 75; v6().craft.wear.hull = 1; }); o = T.go({ act: 'guarda' }); if (o.ended === 'derrota') break; }
    const vg = v6().voyage.active; const after = { ended: o.ended, own: hasOwnShip(), berries: state.meta.berries, rec: v6().craft.ships.Teste || null, ride: Boolean(vg.passage), hold: Object.keys(v6().econ.hold.goods).length, clean: o.growth.every(clean) }; day(1); return after;`);
  assert.deepEqual(r, { ended: 'derrota', own: false, berries: 7500, rec: null, ride: true, hold: 0, clean: true }, JSON.stringify(r));
});

await t('LM-12 antes do fim do arco 1 o navio não afunda, e casco fraco faz água até alguém remendar', () => {
  const sb = boot();
  const r = run(sb, `sail(9); wear('hull', 15); V.advanceVoyageDay(); const leak = v6().craft.wear.hull; T.tx(() => { state.enginesV6.arcs.phase = 'crise'; }); wear('hull', 6); V.advanceVoyageDay(); V.advanceVoyageDay(); const kept = v6().craft.wear.hull; return { leak, kept };`);
  assert.ok(r.leak < 15 && r.kept === 5, JSON.stringify(r));
  const c = run(boot({ crew: "['carpinteiro', 'navegador', 'medico']" }), `sail(9); T.tx(() => { Object.assign(v6().craft.wear, { hull: 15, rigging: 90, weapons: 90 }); }); day(4); const sea = v6().craft.wear.hull; land(); T.tx(() => { Object.assign(v6().craft.wear, { hull: 96, rigging: 40, weapons: 70 }); }); day(4); return { sea, rig: v6().craft.wear.rigging };`);
  assert.ok(c.sea >= 15 && c.rig > 40, JSON.stringify(c));
});

await t('LM-13 vela rasgada atrasa a viagem, e o conserto no porto resolve', () => {
  const r = run(boot(), `const to = V.suggestDestinations().find(d => V.planVoyage(null, d.code).days >= 3) || V.suggestDestinations()[0]; wear('rigging', 100); const fast = V.planVoyage(null, to.code).days; wear('rigging', 10); const slow = V.planVoyage(null, to.code).days; const q = C.repairPart('rigging'); return { fast, slow, ok: q.ok, up: v6().craft.wear.rigging };`);
  assert.ok(r.slow > r.fast && r.ok && r.up > 10, JSON.stringify(r));
});

// ---- 5. O que fazer com os derrotados ----

const OUTLAW = "T.tx(() => { const n = state.npcs.find(x => x.id === T.foe.id); n.role = 'Pirata de aluguel'; n.rank = 'D'; n.classId = 'cozinheiro'; n.subclass = ''; n.bounty = 0; n.age = 30; });";

await t('LM-14 quem cai fica à espera de uma decisão; soltar dá honra e a pessoa lembra', () => {
  const r = run(boot(), `${OUTLAW} win(); const list = choices('derrotado'); const signs = pick('derrotado').map(o => o.sign); const s0 = state.npcs.find(n => n.id === T.foe.id).relationScore; const h0 = ax('honor'); const o = act('derrotado', 'soltar'); const n = state.npcs.find(x => x.id === T.foe.id);
    return { list, clean: clean(o), same: new Set(signs).size, up: n.relationScore - s0, honor: ax('honor') - h0, log: n.historyLog[0].text, fate: v6().combat.fates[T.foe.id].how, gone: choices('derrotado').length };`);
  assert.ok(r.list.includes('soltar') && r.list.includes('prender'), JSON.stringify(r));
  assert.deepEqual([r.clean, r.same, r.up, r.honor, r.fate, r.gone], [true, 1, 2, 2, 'soltar', 0], JSON.stringify(r));
  assert.match(r.log, /poupou/);
});

await t('LM-15 preso ocupa lugar e come; o porão de presos tem limite, e prender marinheiro chama a Marinha', () => {
  const r = run(boot(), `win(); const list = choices('derrotado'); const heat = () => (v6().living.regionHeat['Mar do Leste'] || {})['fac-mar'] || 0; const q0 = heat(); const o = act('derrotado', 'prender'); const pr = state.prisonersList[0]; const q1 = heat(); T.tx(() => { state.meta.supplies = 50; }); day(1); const a = state.meta.supplies; T.tx(() => { state.prisonersList = []; state.meta.supplies = 50; }); day(1); const b = state.meta.supplies;
    fresh(); T.tx(() => { state.prisonersList = [1, 2, 3].map(i => ({ id: 'x' + i, name: 'P' + i })); }); win(); return { list, ok: o.ok, clean: clean(o), pr: [pr.npcId, pr.rank], heat: q1 - q0, ate: b - a, full: choices('derrotado') };`);
  assert.deepEqual([r.list, r.ok, r.clean, r.pr, r.full], [['soltar', 'prender'], true, true, ['NPC-MAR-T', 'C'], ['soltar']], JSON.stringify(r));
  assert.ok(r.heat > 0 && r.ate === 1, JSON.stringify(r));
});

await t('LM-16 recrutar quem caiu pede uma prova antes: ninguém entra na hora', () => {
  const r = run(boot(), `${OUTLAW} win(); const list = choices('derrotado'); const o = act('derrotado', 'recrutar'); const c = state.recruitCandidates.find(x => x.id === T.foe.id); const n0 = state.crew.length; const go = UVP_CREW_ENGINE.recruitCandidate(T.foe.id); return { list, ok: o.ok, clean: clean(o), cand: Boolean(c && c.voiceActor), in: state.crew.length - n0, asked: ['favor', 'trabalho', 'vitoria'].includes(go.trial), msg: go.msg };`);
  assert.ok(r.list.includes('recrutar'), JSON.stringify(r));
  assert.deepEqual([r.ok, r.clean, r.cand, r.in, r.asked], [true, true, true, 0, true], JSON.stringify(r));
});

await t('LM-17 entregar à Marinha paga a recompensa no porto e desagrada parte do bando; no mar não dá', () => {
  const r = run(boot(), `${OUTLAW} T.tx(() => { state.npcs.find(n => n.id === T.foe.id).bounty = 5000000; }); win(); sail(4); const sea = choices('derrotado'); land(); const port = choices('derrotado'); const b0 = state.meta.berries; const o = act('derrotado', 'entregar'); return { sea: sea.includes('entregar'), port: port.includes('entregar'), ok: o.ok, msg: o.msg, clean: o.ok && clean(o), paid: state.meta.berries - b0, held: state.prisonersList.length, deed: v6().living.deeds.some(d => d.kind === 'entregar-procurado') };`);
  assert.deepEqual([r.sea, r.port, r.ok, r.clean, r.paid, r.held, r.deed], [false, true, true, true, 5000000, 0, true], JSON.stringify(r));
});

// ---- 6. Saque com escolha ----

await t('LM-18 o saque de um navio é uma escolha só, e o porão cheio corta o que cabe', () => {
  const r = run(boot(), `sail(5); win(); const ids = choices('saque'); const room = C.portView().hold.cap; T.tx(() => { v6().econ.hold = { ship: 'Teste', goods: { resin: { n: room - 2, paid: 1 } } }; }); const few = pick('saque').find(o => o.engineAction.choice === 'carga').preco; T.tx(() => { v6().econ.hold.goods.resin.n = room; }); const none = choices('saque'); T.tx(() => { v6().econ.hold.goods.resin.n = 1; });
    const o = act('saque', 'carga'); const left = choices('saque').length; const share = choices('divisao'); const d = act('divisao', 'navio'); const g = v6().econ.hold.goods; return { ids, few, none, ok: o.ok, clean: clean(o) && clean(d), left, share, got: g.steel.n + g.powder.n, note: d.note };`);
  assert.deepEqual([r.ids, r.none, r.ok, r.clean, r.left, r.share, r.got], [['comida', 'carga', 'cofre'], ['comida', 'cofre'], true, true, 0, ['igual', 'navio', 'lutou'], 8], JSON.stringify(r));
  assert.match(r.few, /^2 de 8/);
});

await t('LM-19 o bando reage à divisão: igual anima, guardar tudo pesa, e quem lutou mais espera mais', () => {
  const r = run(boot(), `sail(5); const go = (how) => { fresh(); T.tx(() => { state.crewMorale.morale = 50; state.crewRelations = {}; }); win(); T.tx(() => { state.crewMorale.morale = 50; v6().combat.spoils.fought = { [state.crew[0].id]: 5, [state.crew[1].id]: 1 }; }); const b0 = state.meta.berries; act('saque', 'cofre'); const o = act('divisao', how); return { morale: state.crewMorale.morale - 50, berries: state.meta.berries - b0, tension: state.crew.map(m => crewRelationOf(cap(), m.name).tension), note: o.note }; };
    return { igual: go('igual'), navio: go('navio'), lutou: go('lutou') };`);
  assert.equal(r.igual.morale, 4, JSON.stringify(r)); assert.equal(r.navio.morale, -4);
  assert.ok(r.igual.berries < r.lutou.berries && r.lutou.berries < r.navio.berries, JSON.stringify(r));
  assert.ok(r.lutou.tension[1] > r.lutou.tension[0] && r.lutou.tension[2] > r.lutou.tension[0], JSON.stringify(r));
});

// ---- 7. Suprimentos que acabam ----

await t('LM-20 água e comida acabam no mar e não voltam sozinhas; o ânimo e o fôlego caem', () => {
  const r = run(boot(), `sail(30, { waterPerDay: 5, foodPerDay: 5 }); T.tx(() => { state.survivalState.water = 4; state.meta.supplies = 4; state.crewMorale.morale = 60; state.crew.forEach(m => { m.stamina = 100; }); }); V.advanceVoyageDay(); const dry = [state.survivalState.water, state.meta.supplies]; T.tx(() => { state.survivalState.water = 82; }); const v = V.advanceVoyageDay(); const rain = v6().voyage.active.lastSeaDay.weather; const m0 = state.crewMorale.morale; const s0 = state.crew[0].stamina; day(1);
    return { dry, again: state.survivalState.water, msg: v.msg, rain, morale: state.crewMorale.morale - m0, stamina: state.crew[0].stamina - s0 };`);
  assert.equal(r.dry[1], 0, JSON.stringify(r));
  assert.ok(r.again <= 30 && /Sem comida/.test(r.msg) && r.morale < 0, JSON.stringify(r));
});

await t('LM-21 com sede e fome o bando bate mais fraco e tem mais medo', () => {
  const r = run(boot(), `T.rank('E'); sail(9); trust(50); T.fight(); const go = (n) => { T.tx(() => { state.survivalState.water = n; v6().voyage.active.waterLeft = n; state.meta.supplies = n; state.crewMorale.morale = 60; }); fit(); T.set(T.foe.id, 900); const all = T.many({ act: 'golpe' }, 60); const hits = all.flatMap(o => o.crew).filter(c => c.damage); return { dmg: hits.reduce((s, c) => s + c.damage, 0) / hits.length, fear: all.flatMap(o => o.crew).filter(c => ['hesitar', 'fugir'].includes(c.act)).length, cap: all.reduce((s, o) => s + (o.result ? o.result.totalDamage : 0), 0) }; }; return { full: go(80), dry: go(0) };`);
  assert.ok(r.dry.dmg < r.full.dmg && r.dry.fear > r.full.fear && r.dry.cap < r.full.cap, JSON.stringify(r));
});

await t('LM-22 remédio do porão acaba: sem ele, curar no mar rende metade', () => {
  const r = run(boot(), `sail(9); T.tx(() => { state.crewMorale.morale = 90; state.injuries = []; }); T.fight(); trust(70); const set = (n) => T.tx(() => { v6().econ.hold = { ship: 'Teste', goods: n ? { medicine: { n, paid: 1 } } : {} }; }); const heal = () => { T.set('PLAYER', Math.round(F.getActorVitals('PLAYER').maxHp * 0.3)); T.set(T.foe.id, 900); return T.many({ act: 'guarda' }, 80).flatMap(o => o.crew).filter(c => c.healed).map(c => c.healed); }; set(5); const a = heal(); set(0); const b = heal(); set(3); T.set('PLAYER', 40); T.until({ act: 'guarda' }, o => o.crew.some(c => c.healed)); return { a: Math.max(...a), b: Math.max(...b), left: v6().econ.hold.goods.medicine.n };`);
  assert.ok(r.b <= Math.ceil(r.a / 2) + 1 && r.b > 0 && r.left === 2, JSON.stringify(r));
});

// ---- 8. Rotas perigosas ----

await t('LM-23 os atalhos aparecem antes de zarpar, são mais curtos e mais perigosos, e não mudam de um dia para o outro', () => {
  const r = run(boot(), `T.tx(() => { Object.assign(v6().craft.wear, { hull: 96, rigging: 95 }); }); const codes = V.suggestDestinations().map(d => d.code); const all = codes.flatMap(c => V.routesFor(c).map(x => ({ c, id: x.id, days: x.plan.days, straight: V.planVoyage(null, c).days, risk: x.plan.weatherRiskPct + x.plan.ambushRiskPct, base: V.planVoyage(null, c).weatherRiskPct + V.planVoyage(null, c).ambushRiskPct, owner: x.plan.owner }))); const ids = () => codes.map(c => V.routesFor(c).map(x => x.id).join()).join('|'); const a = ids(); T.tx(() => { v6().worldSim.day += 9; }); const b = ids(); T.tx(() => { state.meta.shipName = ''; }); return { all, same: a === b, none: codes.flatMap(c => V.routesFor(c)).length };`);
  assert.ok(r.all.length > 0, JSON.stringify(r));
  assert.ok(r.all.every(x => x.days < x.straight && x.risk > x.base && (x.id !== 'dono' || x.owner)), JSON.stringify(r));
  assert.deepEqual([r.same, r.none], [true, 0]);
});

await t('LM-24 a tempestade gasta o navio todo dia, e o recife acerta o casco de vez em quando', () => {
  const r = run(boot(), `const go = (route) => { land(); T.tx(() => { Object.assign(v6().craft.wear, { hull: 100, rigging: 100 }); v6().voyage.active = null; }); sail(60, { route, hailed: true }); const notes = []; for (let i = 0; i < 12; i++) { notes.push(V.advanceVoyageDay().msg); T.tx(() => { v6().worldSim.day += 1; }); } const d = 200 - v6().craft.wear.hull - v6().craft.wear.rigging; T.tx(() => { v6().worldSim.day -= 12; }); return { d, notes: notes.join(' ') }; }; return { plain: go('direta'), storm: go('tempestade'), reef: go('recife') };`);
  assert.ok(r.storm.d > r.plain.d + 40 && r.reef.d > r.plain.d, JSON.stringify([r.plain.d, r.storm.d, r.reef.d]));
  assert.match(r.storm.notes, /Por dentro da tempestade/); assert.match(r.reef.notes, /recife raspou/);
});

const HAILED = "for (let i = 0; i < 60 && !choices('cerco').length; i++) { land(); sail(20, { route: 'dono' }); V.advanceVoyageDay(); T.tx(() => { v6().worldSim.day += 1; if (v6().voyage.active.hail) v6().voyage.active.hail.day = v6().worldSim.day; }); }";

await t('LM-25 mar com dono: alguém barra o navio, e lutar, pagar e fugir têm cada um o seu preço', () => {
  const r = run(boot(), `${HAILED} const list = pick('cerco'); const keep = JSON.stringify(v6().voyage.active.hail); const again = () => T.tx(() => { v6().voyage.active.hail = JSON.parse(keep); }); const b0 = state.meta.berries; const pay = act('cerco', 'pagar'); const paid = b0 - state.meta.berries; again(); T.tx(() => { Object.assign(v6().craft.wear, { hull: 90, rigging: 90 }); }); const run1 = act('cerco', 'fugir'); const good = [v6().craft.wear.hull, v6().craft.wear.rigging]; again(); T.tx(() => { Object.assign(v6().craft.wear, { hull: 90, rigging: 20 }); }); act('cerco', 'fugir'); const bad = [v6().craft.wear.hull, v6().craft.wear.rigging]; again(); const f = act('cerco', 'lutar'); T.foe = { id: f.npc.id, name: f.npc.name }; const o = T.go({ act: 'golpe' });
    return { ids: list.map(x => x.engineAction.choice), signs: clean({ lines: list.map(x => x.sign) }), pay: clean(pay), paid, run: clean(run1), good, bad, fight: clean(f), sea: Boolean(o.ok && (o.ended || v6().combat.fight.sea)), once: Boolean(v6().voyage.active.hailed) };`);
  assert.deepEqual([r.ids, r.signs, r.pay, r.run, r.good, r.fight, r.sea, r.once], [['lutar', 'pagar', 'fugir'], true, true, true, [90, 85], true, true, true], JSON.stringify(r));
  assert.ok(r.paid >= 1500 && r.bad[0] < 90 && r.bad[1] === 20, JSON.stringify(r));
});

await t('LM-26 quem ignora o cerco leva a salva no dia seguinte, e nada disso acontece na crise de um arco', () => {
  const r = run(boot(), `${HAILED} wear('hull', 90); T.tx(() => { v6().worldSim.day += 1; }); const o = V.advanceVoyageDay(); const out = { hull: v6().craft.wear.hull, msg: o.msg, left: choices('cerco').length }; T.tx(() => { v6().arcs.phase = 'crise'; }); let n = 0; for (let i = 0; i < 40; i++) { land(); sail(20, { route: 'dono', ambushRiskPct: 100 }); V.advanceVoyageDay(); T.tx(() => { v6().worldSim.day += 1; }); if (v6().voyage.active && v6().voyage.active.hail) n += 1; } out.crisis = n; return out;`);
  assert.ok(r.hull < 90 && /não parou nem correu/.test(r.msg) && !r.left && r.crisis === 0, JSON.stringify(r));
});

// ---- Cena de verdade e save antigo ----

await t('LM-27 no celular, a luta mostra os dois navios, os botões funcionam e o mapa mostra os atalhos', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name, target) => {
      if (!process.env.LM_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.LM_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 500));';
    const small = "[...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && x.checkVisibility() && parseFloat(getComputedStyle(x).fontSize) < 11).length";
    const land = await page.eval(`(async () => { ${DRIVER} T.set(T.foe.id, F.getActorVitals(T.foe.id).maxHp); T.scene({ type: 'combat', techniqueId: 'TEC-001' }); T.tx(() => { v6().combat.fight.goal = null; }); renderJogar(); jumpToTab('jogar'); ${wait} const b = document.querySelector('[data-fight-order="duelo"]'); const q = document.getElementById('cena-luta-duelo'); return { seen: Boolean(b), text: q && q.innerText, ships: Boolean(document.getElementById('cena-luta-navios')) }; })()`);
    assert.ok(land.seen && /^Força \d+ de 50/.test(land.text) && !land.ships, JSON.stringify(land));
    await shoot('duelo-proposto', "document.getElementById('cena-luta')");
    const a = await page.eval(`(async () => { ${DRIVER} fresh(); sail(9); T.set(T.foe.id, F.getActorVitals(T.foe.id).maxHp); T.scene({ type: 'combat', techniqueId: 'TEC-001' }); fit(); renderJogar(); jumpToTab('jogar'); ${wait} const el = document.getElementById('cena-luta'); const ships = document.getElementById('cena-luta-navios').innerText;
      return { ships, buttons: [...el.querySelectorAll('[data-fight-order]')].map(b => [b.dataset.fightOrder, Math.round(b.getBoundingClientRect().height) >= 32]), wide: document.documentElement.scrollWidth, small: ${small} }; })()`);
    assert.match(a.ships, /Teste: casco \d+%, velas \d+%, canhões \d+%/); assert.match(a.ships, /Navio de /);
    assert.deepEqual([a.buttons.map(b => b[0]).slice(0, 3), a.buttons.every(b => b[1]), a.wide <= 390, a.small], [['casco', 'velas', 'canhoes'], true, true, 0], JSON.stringify(a));
    await shoot('luta-no-mar', "document.getElementById('cena-luta')");
    const b = await page.eval(`(async () => { ${DRIVER} const n = state.meta.sceneNumber; document.querySelector('[data-fight-order="velas"]').click(); for (let i = 0; i < 20 && state.meta.sceneNumber === n; i++) { ${wait} } ${wait} const f = v6().combat.fight; return { moved: state.meta.sceneNumber - n, sails: f ? f.sea.sails : null, title: state.currentScene.title, text: document.getElementById('tab-jogar').innerText.length }; })()`);
    assert.ok(b.moved === 1 && b.sails < 100, JSON.stringify(b));
    const c = await page.eval(`(async () => { ${DRIVER} fresh(); T.tx(() => { v6().voyage.active.hailed = false; v6().voyage.active.route = 'dono'; }); for (let i = 0; i < 60 && !choices('cerco').length; i++) { sail(20, { route: 'dono' }); V.advanceVoyageDay(); T.tx(() => { v6().worldSim.day += 1; if (v6().voyage.active.hail) v6().voyage.active.hail.day = v6().worldSim.day; }); }
      fit(); advanceScene('Teste', 'Rui Maré olha o mar.', { silentRender: true }); renderJogar(); ${wait} const el = document.getElementById('tab-jogar'); return { ids: state.currentScene.options.map(o => o.id).filter(x => /cerco/.test(x)).length, seen: /Soltar todas as velas/.test(el.innerText), wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(c.ids === 3 && c.seen && c.wide <= 390, JSON.stringify(c));
    await shoot('navio-barrado', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /^Abrir as portinholas/.test(x.textContent.trim()))");
    const d = await page.eval(`(async () => { ${DRIVER} fresh(); T.tx(() => { v6().voyage.active.hail = null; const n = state.npcs.find(x => x.id === T.foe.id); n.role = 'Pirata de aluguel'; n.rank = 'D'; n.classId = 'cozinheiro'; n.subclass = ''; n.age = 30; }); win(); fit(); advanceScene('Teste', 'Rui Maré respira.', { silentRender: true }); renderJogar(); ${wait} return state.currentScene.options.map(o => o.id).filter(x => /saque|derrotado/.test(x)).length; })()`);
    assert.ok(d >= 5, String(d));
    await shoot('derrotado-e-saque', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /^Levar comida/.test(x.textContent.trim()))");
    const e = await page.eval(`(async () => { ${DRIVER} land(); const code = V.suggestDestinations().map(x => x.code).find(x => V.routesFor(x).length); T.tx(() => { state.survivalState.water = 12; }); atlasSvgState.selectedCode = code; jumpToTab('mundo'); renderMundo(); ${wait} const box = document.getElementById('map-shortcuts'); const q = box && box.querySelector('[data-route]'); const id = q && q.dataset.route; if (q) q.click(); ${wait} const on = document.querySelector('#map-shortcuts [aria-pressed="true"]'); const short = document.getElementById('map-provisions'); const out = { code, id, on: Boolean(on), short: short && short.innerText, wide: document.documentElement.scrollWidth }; return out; })()`);
    assert.ok(e.id && e.on && /água para/.test(e.short) && e.wide <= 390, JSON.stringify(e));
    await shoot('mapa-atalhos', "document.getElementById('map-shortcuts')");
    const g = await page.eval(`(async () => { ${DRIVER} document.getElementById('map-sail').click(); ${wait} return v6().voyage.active && v6().voyage.active.route; })()`);
    assert.equal(g, e.id);
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

await t('LM-28 save antigo, sem nenhum campo novo, abre e luta no mar sem perder nada', () => {
  const r = run(boot(), `sail(5); T.fight(); T.tx(() => { const c = v6().combat; delete c.fight.sea; delete c.fight.duo; ['duelo', 'dueloKey', 'beaten', 'fates', 'spoils'].forEach(k => { delete c[k]; }); const vg = v6().voyage.active; ['waterLeft', 'sail0', 'hail', 'hailed'].forEach(k => { delete vg[k]; }); });
    const before = JSON.stringify([state.crew.map(m => m.name), state.meta.berries, state.meta.shipName, v6().craft.wear]); const load = JSON.parse(JSON.stringify(state)); migrateStateSchema(load); const after = JSON.stringify([load.crew.map(m => m.name), load.meta.berries, load.meta.shipName, load.enginesV6.craft.wear]);
    const o = T.go({ act: 'guarda' }); const sea = o.ended || Boolean(v6().combat.fight.sea); T.scene({ type: 'combat_talk', talk: 'canhoes', aim: 'velas' }); const vd = V.advanceVoyageDay(); return { same: before === after, ok: o.ok, sea: Boolean(sea), day: vd.ok, offers: Array.isArray(offers(0)) };`);
  assert.deepEqual(r, { same: true, ok: true, sea: true, day: true, offers: true }, JSON.stringify(r));
});

console.log(`\nLuta no mundo e no mar: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
