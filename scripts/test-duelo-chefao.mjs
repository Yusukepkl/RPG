#!/usr/bin/env node
// Duelo contra chefão (ADR 0028): fama, preparo, encontro, fases, golpe anunciado, choque, vontade, intervenção e lição.
// DC_ONLY=ID[,ID] roda só esses testes. DC_SHOTS=pasta grava as telas (DC-22).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.DC_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Preparo comum. win() vence a luta com T.foe; sail(n) põe o bando no mar; bond/trust acertam os laços. */
const DRIVER = `const C = UVP_CRAFT_ENGINE; const V = UVP_VOYAGE_ENGINE; const F = UVP_COMBAT_RESOLVER; const v6 = () => state.enginesV6; const cap = () => state.meta.captainName;
  const today = () => v6().worldSim.day; const offers = (s) => C.portOffers(s || 0); const act = (a, choice) => C.portAct({ act: a, choice });
  const pick = (key) => offers(0).concat(offers(1), offers(2)).filter((o, i, l) => o.engineAction.act === key && l.findIndex(x => x.id === o.id) === i); const choices = (key) => pick(key).map(o => o.engineAction.choice);
  const rel = (a, b, affinity, tension) => T.tx(() => { state.crewRelations[crewRelationKey(a, b)] = { affinity, tension: tension || 0, note: '' }; }); const trust = (n) => state.crew.forEach(m => rel(cap(), m.name, n >= 0 ? n : 0, 0));
  const sail = (days, more) => T.tx(() => { v6().voyage.active = Object.assign({ fromLocId: 'a', toLocId: 'b', fromCode: state.islandCode, toCode: state.islandCode, fromName: 'A', toName: 'B', path: ['Mar do Leste'], totalDays: days, daysRemaining: days, waterPerDay: 0, foodPerDay: 0, passage: null, weatherRiskPct: 0, ambushRiskPct: 0, route: 'direta', driftDays: 0, incidents: [], startedDay: 1 }, more); });
  const land = () => T.tx(() => { v6().voyage.active = null; }); const wear = (part, n) => { if (n !== undefined) T.tx(() => { v6().craft.wear[part] = n; }); return v6().craft.wear[part]; };
  const day = (n) => { for (let i = 0; i < n; i++) { const r = UVP_WORLD_SIM.advanceDays(1); if (!r || r.ok === false) throw new Error('dia: ' + JSON.stringify(r)); } };
  const clean = (r) => (r.lines || []).length > 0 && r.lines.every(l => l.length > 20 && !/\\d|undefined|null|NaN|\\{/.test(l)); const ax = (k) => Number(state.reputationAxes[k]) || 0;
  const fit = () => { T.set('PLAYER', F.getActorVitals('PLAYER').maxHp); T.breath(100); T.tx(() => { state.injuries = []; state.crew.forEach(m => { m.stamina = 100; }); }); };
  const win = (o) => { let r; for (let i = 0; i < 60; i++) { fit(); T.set(T.foe.id, 900); T.fight(o); T.set(T.foe.id, 1); fit(); r = T.go({ act: 'golpe' }); if (r.ended) return r; } throw new Error('a luta não acabou: ' + JSON.stringify(r).slice(0, 300)); };
  const fresh = () => T.tx(() => { v6().combat.fight = null; const n = state.npcs.find(x => x.id === T.foe.id); n.beatenUntil = 0; if (v6().npcs[n.id]) v6().npcs[n.id].status = 'ativo'; v6().combat.actorVitals[T.foe.id] = undefined; delete v6().combat.actorVitals[T.foe.id]; });
  const chief = () => v6().combat.chefe; const come = () => { T.tx(() => { state.npcs = state.npcs.filter(n => !/^CHEFE-/.test(n.id)); v6().combat.chefe = { npcId: null, nextDay: 0 }; }); for (let i = 0; i < 6 && !chief().heard; i++) day(1); if (!chief().heard) throw new Error('nenhum chefe: ' + JSON.stringify(chief())); T.foe = { id: chief().npcId, name: chief().name }; return state.npcs.find(n => n.id === T.foe.id); };
  const there = () => T.tx(() => { state.islandCode = chief().code; }); const met = (how, won) => T.tx(() => { chief().first = { how: how || 'choque', won: won !== false, day: today() - 1 }; });
  /** O chefe na frente, com a luta aberta e quem for junto. */
  const face = (kind, patch) => { come(); there(); met(); fit(); const o = act('chefe', kind || 'todos'); if (!o.ok) throw new Error(JSON.stringify(o)); if (patch) T.fight(patch); return o; };
  const pct = (id, n) => T.set(id, Math.round(F.getActorVitals(id).maxHp * n / 100)); const notes = (o) => o.growth.map(g => g.note).join(' | '); const key = () => String(T.foe.id).toUpperCase();
  T.tx(() => { state.meta.shipName = 'Teste'; state.meta.berries = 5000000; });`;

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

// ---- 9. Fama do chefe ----

await t('DC-01 o chefe chega sem avisar, e o capitão ouve falar dele antes de ver', () => {
  const r = run(boot(), `T.tx(() => { v6().combat.chefe = { npcId: null, nextDay: 0 }; }); day(1); const c = JSON.parse(JSON.stringify(chief())); const quiet = { known: state.npcs.some(n => n.id === c.npcId), offers: choices('chefe').length, view: F.chiefView(c.npcId) }; day(2);
    const npc = state.npcs.find(n => n.id === c.npcId); const rumor = state.rumors.find(x => x.npcId === c.npcId); const crew = LIVING_CREWS_600.find(x => x.id === c.crewId);
    return { quiet, heard: chief().heard - c.day, npc: { status: npc.status, role: npc.role, bounty: npc.bounty, rank: npc.rank, alive: npc.alive }, crew: { captain: crew.captain, tier: crew.tier, sea: crew.sea, origin: crew.origin }, name: c.name, region: c.region, rumor: rumor && rumor.spreadVersion, here: c.code === state.islandCode, sign: pick('chefe')[0].sign };`);
  assert.deepEqual([r.quiet, r.heard, r.npc.status, r.npc.alive, r.here], [{ known: false, offers: 0, view: null }, 2, 'rumor', true, false], JSON.stringify(r));
  assert.ok(r.npc.bounty > 0 && r.rumor.includes(r.name) && r.sign.length > 20 && !/\d|\{/.test(r.name + r.npc.role + r.sign + r.rumor), JSON.stringify(r));
  assert.ok(r.crew.captain.startsWith(r.name) && r.crew.sea === r.region && r.crew.origin === 'Original' && r.crew.tier === r.npc.rank, JSON.stringify(r));
});

await t('DC-02 o chefe não espera pelo capitão: se recupera, vai embora na data dele e outro só chega depois da folga', () => {
  const r = run(boot(), `const npc = come(); const id = npc.id; pct(key(), 50); const a = F.getActorVitals(id).hp; day(1); const b = F.getActorVitals(id).hp; T.tx(() => { chief().untilDay = today() + 1; }); day(1); const gone = JSON.parse(JSON.stringify(chief())); return { healed: b > a, gone, wait: gone.nextDay - today(), offers: choices('chefe').length, where: npc.islandCode, log: npc.historyLog[0].text };`);
  assert.ok(r.healed && r.gone.npcId === null && r.wait >= 12 && r.wait <= 20 && !r.offers && r.where === null && /Foi embora/.test(r.log), JSON.stringify(r));
});

await t('DC-03 nenhum chefe aparece no arco 1, na crise de um arco nem com o capitão em alto-mar', () => {
  const r = run(boot(), `const go = () => { T.tx(() => { v6().combat.chefe = { npcId: null, nextDay: 0 }; }); UVP_WORLD_SIM.advanceDays(1); return Boolean(chief() && chief().npcId); }; sail(30); const sea = go(); land(); T.tx(() => { v6().arcs.phase = 'crise'; }); const crisis = go(); T.tx(() => { v6().arcs.phase = null; v6().arc1.status = 'ativo'; }); const first = go(); return { sea, crisis, first };`);
  assert.deepEqual(r, { sea: false, crisis: false, first: false });
});

// ---- 10. Preparação ----

await t('DC-04 treinar e procurar informação gastam um dia cada, três vezes no máximo, e informação custa dinheiro', () => {
  const r = run(boot(), `come(); const m0 = state.meta.berries; const tr = [1, 2, 3, 4].map(() => act('chefe', 'treinar')); const inf = [1, 2, 3, 4].map(() => act('chefe', 'informar')); T.tx(() => { state.meta.berries = 0; chief().info = 0; }); const poor = choices('chefe');
    T.tx(() => { state.meta.berries = 5000; }); T.scene({ type: 'port_act', act: 'chefe', choice: 'informar' }); return { tr: tr.map(o => [o.ok, o.hours || 0]), inf: inf.map(o => [o.ok, o.hours || 0]), clean: tr.concat(inf).filter(o => o.ok).every(clean), notes: inf.map(o => o.note || ''), spent: m0 > 0, poor, chief: chief().info };`);
  assert.deepEqual([r.tr, r.inf], [[[true, 24], [true, 24], [true, 24], [false, 0]], [[true, 24], [true, 24], [true, 24], [false, 0]]], JSON.stringify(r));
  assert.ok(r.clean && r.poor.length === 0 && r.chief === 1 && /primeiro .* depois /.test(r.notes[2]), JSON.stringify(r));
});

await t('DC-05 o dia de preparo passa de verdade no mundo', () => {
  const r = run(boot(), `come(); const d = today(); T.scene({ type: 'port_act', act: 'chefe', choice: 'treinar' }); return { days: today() - d, train: chief().train, text: JSON.stringify(state.currentScene).includes('treino 1 de 3') };`);
  assert.deepEqual(r, { days: 1, train: 1, text: true });
});

await t('DC-06 a informação vira leitura na luta, e o treino pesa no golpe e no choque', () => {
  const r = run(boot(), `const go = (train, info) => { face('so'); T.tx(() => { chief().train = train; chief().info = info; }); T.set(T.foe.id, F.getActorVitals(T.foe.id).maxHp); fit(); const hit = T.many({ act: 'golpe' }, 40).reduce((n, o) => n + (o.result ? o.result.totalDamage : 0), 0); T.go({ act: 'guarda' }); const f = JSON.parse(JSON.stringify(v6().combat.fight)); const s = F.roundChoices(T.foe.id).sight; T.tx(() => { v6().combat.fight.intent = 'forte'; }); fit(); const c = F.chiefView(T.foe.id); fresh(); return { hit, read: f.read, style: Boolean(s && s.style), weak: Boolean(s && s.weak), mine: c.clash.mine, next: Boolean(c.next) }; };
    const a = go(0, 0), b = go(3, 3); return { a, b };`);
  assert.ok(r.b.hit > r.a.hit && r.a.read === 0 && r.b.weak && !r.a.weak && r.b.mine === r.a.mine + 12 && r.b.next && !r.a.next, JSON.stringify(r));
});

await t('DC-07 o capitão escolhe quem vai junto, e quem não confia nele fica', () => {
  const r = run(boot(), `T.tx(() => { state.crew.forEach((m, i) => { m.personality = 'curioso'; m.temperament = 'curioso'; }); }); const names = state.crew.map(m => m.name); const team = (kind) => { trust(60); face(kind); T.go({ act: 'guarda' }); const f = v6().combat.fight; const out = { team: f ? f.team.length : -1, crew: T.many({ act: 'guarda' }, 10).reduce((n, o) => Math.max(n, o.crew.length), 0) }; fresh(); return out; };
    const all = team('todos'), front = team('frente'), alone = team('so'); trust(60); T.tx(() => { const m = state.crew[0]; state.crewRelations[crewRelationKey(cap(), m.name)] = { affinity: 0, tension: 60, note: '' }; }); come(); there(); met(); const o = act('chefe', 'todos'); return { all, front, alone, no: o.note, who: names[0], team: chief().team.length, temp: crewTemperament(state.crew[0]).id };`);
  assert.deepEqual([r.all, r.front, r.alone], [{ team: 3, crew: 3 }, { team: 1, crew: 1 }, { team: 0, crew: 0 }], JSON.stringify(r));
  assert.ok(r.temp === 'leal' || (r.no.includes('Não quis ir: ' + r.who) && r.team === 2), JSON.stringify(r));
});

await t('DC-08 levar o bando inteiro deixa o navio sozinho, e às vezes alguém leva a carga', () => {
  const r = run(boot(), `trust(70); let lost = 0, kept = 0; for (let i = 0; i < 24; i++) { come(); there(); met(); T.tx(() => { v6().econ.hold = v6().econ.hold || { goods: {} }; v6().econ.hold.goods = { sal: { n: 10, paid: 1 } }; }); const o = act('chefe', 'todos'); if (/Levaram/.test(o.note)) lost += 1; else kept += 1; T.tx(() => { state.npcs = state.npcs.filter(n => n.id !== T.foe.id); }); } come(); there(); met(); T.tx(() => { v6().econ.hold.goods = { sal: { n: 10, paid: 1 } }; }); act('chefe', 'so'); return { lost, kept, alone: v6().econ.hold.goods.sal.n };`);
  assert.ok(r.lost > 0 && r.kept > r.lost && r.alone === 10, JSON.stringify(r));
});

// ---- 11. Encontro antes da luta ----

await t('DC-09 antes do encontro não há luta; a conversa e o choque dizem quem leva a melhor e podem ser perdidos', () => {
  const r = run(boot(), `come(); there(); const c0 = choices('chefe'); const fight0 = act('chefe', 'todos').ok; const play = (how, up) => { come(); there(); fit(); T.tx(() => { state.crewMorale.morale = 50; const n = state.npcs.find(x => x.id === T.foe.id); n.rank = up ? 'E' : 'S'; chief().train = up ? 3 : 0; chief().info = up ? 3 : 0; }); const risk = pick('chefe').find(o => o.engineAction.choice === how).risco; const hp0 = T.hp('PLAYER'), fo = F.getActorVitals(T.foe.id); const o = act('chefe', how); const f = F.getActorVitals(T.foe.id); const out = { ok: o.ok, clean: clean(o), risk, won: chief().first.won, hp: T.hp('PLAYER') < hp0, foe: f.hp < f.maxHp, morale: state.crewMorale.morale, after: choices('chefe').filter(x => ['todos', 'so'].includes(x)).length, again: act('chefe', how).ok }; const n = state.npcs.find(x => x.id === T.foe.id); out.known = n.status; T.tx(() => { state.npcs = state.npcs.filter(x => x !== n); }); return out; };
    return { c0, fight0, tw: play('conversa', true), tl: play('conversa', false), cw: play('choque', true), cl: play('choque', false) };`);
  assert.deepEqual([r.c0.slice(0, 2), r.fight0], [['conversa', 'choque'], false], JSON.stringify(r));
  for (const k of ['tw', 'tl', 'cw', 'cl']) assert.ok(r[k].ok && r[k].clean && !r[k].again && r[k].known !== 'rumor' && !/\d/.test(r[k].risk), k + JSON.stringify(r));
  assert.ok(r.tw.won && !r.tl.won && r.cw.won && !r.cl.won && /sustentar/.test(r.tw.risk) && /leva a melhor/.test(r.cl.risk), JSON.stringify(r));
  assert.deepEqual([r.tl.morale, r.tw.morale, r.cw.foe, r.cw.hp, r.cl.hp, r.cl.foe], [46, 50, true, false, true, false], JSON.stringify(r));
  assert.deepEqual([r.tw.after, r.cw.after, r.cl.after], [2, 2, 0], JSON.stringify(r));
});

await t('DC-10 a conversa muda como a luta começa', () => {
  const r = run(boot(), `const go = (won) => { face('so'); T.tx(() => { chief().first = { how: 'conversa', won, day: today() - 1 }; }); T.go({ act: 'guarda' }); const f = v6().combat.fight; const out = { breath: f.foeBreath, guard: f.foeGuard, habit: (f.habit || {}).golpe || 0 }; fresh(); return out; }; return { won: go(true), lost: go(false) };`);
  assert.ok(r.won.breath < r.lost.breath && r.won.habit === 0 && r.lost.habit >= 1, JSON.stringify(r));
});

// ---- 12 e 13. Fases e golpe anunciado ----

await t('DC-11 o chefe muda de jeito aos 60 e aos 30 por cento, e um golpe que passa pelos dois leva à segunda', () => {
  const r = run(boot(), `face('so', {}); const m = chief().modes; pct(T.foe.id, 100); fit(); const f = () => v6().combat.fight; const step = (n) => { fit(); pct(T.foe.id, n); const o = T.go({ act: 'guarda' }); return { phase: f().phase, mode: f().mode, told: notes(o), clean: o.growth.every(clean), guard: f().foeGuard }; }; const a = step(90), b = step(55), c = step(50), d = step(25), e = step(80); fresh(); face('so', {}); const jump = step(20); return { m, a, b, c, d, e, jump, m2: chief().modes };`);
  assert.deepEqual([r.a.phase, r.a.mode, r.b.phase, r.b.mode, r.c.phase, r.d.phase, r.d.mode, r.e.phase], [0, null, 1, r.m[0], 1, 2, r.m[1], 2], JSON.stringify(r));
  assert.ok(/mudou de jeito/.test(r.b.told) && !/mudou de jeito/.test(r.c.told) && r.b.clean && r.d.clean && r.jump.phase === 2 && r.jump.mode === r.m2[1], JSON.stringify(r));
});

await t('DC-12 chefe não foge, não se rende e não chama ninguém, nem quase caído; inimigo comum continua como era', () => {
  const r = run(boot(), `face('so', {}); const seen = {}; const id = T.foe.id; for (let i = 0; i < 12; i++) { fit(); pct(id, 5); T.go({ act: 'guarda' }); seen[v6().combat.fight.intent] = 1; } fresh(); T.foe = { id: 'NPC-CAC-T', name: 'Dona Fisga' }; let run2 = 0; for (let i = 0; i < 10 && !run2; i++) { fit(); pct(T.foe.id, 5); const o = T.go({ act: 'guarda' }); const f = v6().combat.fight; if (o.ended || ['fugir', 'render', 'chamar'].includes(f.intent)) run2 = 1; } return { seen: Object.keys(seen).sort(), run2, common: F.chiefView('NPC-CAC-T') };`);
  assert.ok(r.seen.every(x => ['forte', 'golpe', 'guarda'].includes(x)) && r.run2 === 1 && r.common === null, JSON.stringify(r));
});

await t('DC-13 o golpe forte é avisado uma rodada antes, dói mais que um golpe forte comum e quem defende ou sai da frente leva menos', () => {
  const r = run(boot(), `face('so', { intent: 'forte', phase: 0, mode: null, beat: 0 }); T.set(T.foe.id, 900); fit(); const s = F.roundChoices(T.foe.id).sight; const dmg = (input) => T.many(input, 40).reduce((n, o) => n + (o.reply ? o.reply.totalDamage : 0), 0); T.set('PLAYER', 900); const take = dmg({ act: 'falar', talk: 'provocar' }), guard = dmg({ act: 'guarda' }), dodge = dmg({ act: 'tentar', tryKind: 'esquiva' }); T.tx(() => { v6().combat.fight.intent = 'golpe'; }); const plain = dmg({ act: 'guarda' });
    let told = null; for (let i = 0; i < 12 && !told; i++) { fit(); T.set(T.foe.id, 900); const o = T.go({ act: 'guarda' }); if (v6().combat.fight.intent === 'forte') told = { note: notes(o), clean: o.growth.every(clean) }; } return { next: s.next, take, guard, dodge, plain, told, view: F.chiefView(T.foe.id) };`);
  assert.equal(r.next, 'forte', JSON.stringify(r));
  assert.ok(r.guard < r.take && r.guard > r.plain && /a caminho/.test(r.told.note) && r.told.clean && r.view.big, JSON.stringify(r));
  assert.equal(r.view.dodge.ok ? r.dodge < r.take : true, true, JSON.stringify(r));
});

// ---- 14. Choque de golpes ----

await t('DC-14 golpe forte contra golpe forte dá choque com três fins, e o cartão diz antes qual vai ser', () => {
  const r = run(boot(), `const go = (rank, train) => { face('so'); T.rank(rank); T.tx(() => { chief().train = train; }); T.fight({ intent: 'forte', phase: 0, mode: null, foeBreath: 100 }); T.set(T.foe.id, 900); fit(); T.set('PLAYER', 900); const see = F.chiefView(T.foe.id).clash; const o = T.go({ act: 'golpe', techniqueId: 'TEC-001', heavy: true }); const out = { see: see.how, how: o.clash && o.clash.how, note: notes(o), clean: o.growth.every(clean), hit: o.result.totalDamage, back: o.reply ? o.reply.totalDamage : 0 }; const none = (T.fight({ intent: 'golpe' }), T.probe(3, { act: 'golpe', heavy: true })); out.none = none.clash; fresh(); return out; }; const all = ['E', 'D', 'C', 'B', 'A'].flatMap(x => [go(x, 0), go(x, 3)]); return { all };`);
  const ends = new Set(r.all.map(x => x.how));
  assert.deepEqual([...ends].sort(), ['draw', 'lose', 'win'], JSON.stringify(r));
  assert.ok(r.all.every(x => x.see === x.how && x.clean && x.none === null && /^Choque de golpes: \d+ contra \d+/.test(x.note)), JSON.stringify(r));
});

// ---- 15. Vontade ----

await t('DC-15 vontade: com um motivo forte o capitão aguenta um golpe a mais, uma vez por luta, e paga depois', () => {
  const r = run(boot(), `const lose = () => { T.tx(() => { v6().combat.playerFatigue = 0; }); for (let i = 0; i < 30; i++) { T.set(T.foe.id, 900); T.set('PLAYER', 1); T.breath(100); const o = T.go({ act: 'golpe' }); if (o.ended || (v6().combat.fight && v6().combat.fight.will)) return o; } throw new Error('ninguém caiu'); };
    T.tx(() => { state.crewRelations = {}; }); face('so', {}); const none = lose(); const lostDay = (v6().combat.quedas || {})[key()] === today(); const stays = chief().npcId === T.foe.id && !chief().fallen;
    T.tx(() => { state.injuries = []; }); fresh(); fit(); T.fight({}); T.set(T.foe.id, 900); T.set('PLAYER', 1); T.fight({ intent: 'golpe' }); const sameDay = T.many({ act: 'golpe' }, 20).some(o => /Vontade/.test(notes(o))); fresh(); fit(); T.tx(() => { v6().worldSim.day += 1; }); act('chefe', 'so'); T.fight({}); const o = lose(); const f = v6().combat.fight; const hp = T.hp('PLAYER'); const saved = { ended: o.ended, will: f && f.will, hp, status: F.getActorVitals('PLAYER').status, note: notes(o), clean: o.growth.every(clean), reply: o.reply.defenderDefeated };
    let e = o; for (let i = 0; i < 40 && !e.ended; i++) { T.set(T.foe.id, 900); T.set('PLAYER', 1); T.breath(100); e = T.go({ act: 'golpe' }); } const inj = state.injuries.filter(i => i.cause === 'COMBAT_WILL').map(i => [i.target, i.severity, i.daysRemaining]);
    return { sameDay, none: none.ended, lostDay, stays, saved, end: e.ended, inj, fatigue: v6().combat.playerFatigue };`);
  assert.equal(r.sameDay, false);
  assert.deepEqual([r.none, r.lostDay, r.stays, r.saved.ended, r.saved.will, r.saved.status, r.saved.reply, r.saved.clean, r.end], ['derrota', true, true, null, 'revanche', 'ativo', false, true, 'derrota'], JSON.stringify(r));
  assert.ok(r.saved.hp > 1 && r.saved.hp <= 20 && /Vontade/.test(r.saved.note) && r.inj.length === 1 && r.inj[0][0] === 'Capitão' && r.inj[0][1] === 'grave', JSON.stringify(r));
});

await t('DC-16 os motivos são alguém do bando ferido, a revanche ou o sonho começado; contra inimigo comum não há vontade', () => {
  const r = run(boot(), `const w = (setup, foe) => { T.tx(() => { v6().combat.quedas = {}; state.crewRelations = {}; state.injuries = []; }); if (foe) { T.foe = foe; fresh(); T.fight({}); } else { face('todos', {}); } setup(); T.set(T.foe.id, 900); for (let i = 0; i < 60; i++) { T.set('PLAYER', 1); T.breath(100); T.set(T.foe.id, 900); const o = T.probe(i, { act: 'golpe' }); if (o.ended === 'derrota') { fresh(); return 'caiu'; } if (/Vontade/.test(notes(o))) { fresh(); return 'ficou'; } } throw new Error('nada'); };
    const nothing = w(() => {}); const crew = w(() => { trust(70); T.tx(() => { v6().combat.fight.hurt = [state.crew[0].id]; v6().combat.fight.stepIn = 'x'; }); }); const cold = w(() => { trust(20); T.tx(() => { v6().combat.fight.hurt = [state.crew[0].id]; }); });
    const dream = w(() => T.tx(() => { UVP_CREW_ENGINE.ensure && UVP_CREW_ENGINE.ensure(); const L = v6().crewLife || v6().bando || null; const box = Object.values(v6()).find(x => x && x.captain && typeof x.captain === 'object' && 'step' in x.captain) || L; box.captain = Object.assign({}, box.captain, { dream: 'mapa', day: 1, step: 1 }); })); const plain = w(() => T.tx(() => { v6().combat.quedas = { 'NPC-MAR-T': today() - 1 }; }), { id: 'NPC-MAR-T', name: 'Sargento Fole' }); return { nothing, crew, cold, dream, plain };`);
  assert.deepEqual(r, { nothing: 'caiu', crew: 'ficou', cold: 'caiu', dream: 'ficou', plain: 'caiu' });
});

// ---- 16. Intervenção ----

await t('DC-17 com o capitão mal, quem ficou de fora e confia entra na frente do golpe por conta própria, uma vez', () => {
  const r = run(boot(), `const go = (n, hp) => { T.tx(() => { state.injuries = []; }); trust(n); face('so', {}); T.set(T.foe.id, 900); pct('PLAYER', hp); T.breath(100); const all = T.many({ act: 'golpe' }, 60); const hits = all.filter(o => /conta própria/.test(notes(o))); const one = hits[0]; const out = { n: hits.length, reply: hits.every(o => !o.reply), hurt: hits.every(o => o.wounded), clean: hits.every(o => o.growth.every(clean)) }; if (one) { T.until({ act: 'golpe' }, o => /conta própria/.test(notes(o))); const f = v6().combat.fight; out.team = f.team.length; pct('PLAYER', hp); out.again = T.many({ act: 'golpe' }, 40).filter(o => /conta própria/.test(notes(o))).length; } fresh(); return out; }; return { close: go(90, 20), far: go(30, 20), fine: go(90, 80) };`);
  assert.ok(r.close.n > 20 && r.close.reply && r.close.hurt && r.close.clean && r.close.team === 1 && r.close.again === 0, JSON.stringify(r));
  assert.deepEqual([r.far.n, r.fine.n], [0, 0], JSON.stringify(r));
});

// ---- 17. Aprender com o chefe ----

await t('DC-18 quem luta bastante e sobrevive sai com uma lição lenta: seis sessões, com dias entre elas', () => {
  const r = run(boot(), `face('so', {}); T.fight({ round: 6, mode: 'muralha' }); T.set(T.foe.id, 1); let e = null; for (let i = 0; i < 40 && !(e && e.ended); i++) { fit(); T.set(T.foe.id, 1); e = T.go({ act: 'golpe' }); } const l = JSON.parse(JSON.stringify(v6().combat.licao)); const same = choices('licao').length; const early = act('licao').ok; const ses = []; let guard = 0; while (v6().combat.licao && guard++ < 60) { T.tx(() => { v6().worldSim.day += 1; }); if (choices('licao').length) { const o = act('licao'); ses.push([o.ok, o.hours, clean(o), today()]); } }
    const gaps = ses.slice(1).map((x, i) => x[3] - ses[i][3]); return { ended: e.ended, note: notes(e), l, same, early, n: ses.length, ok: ses.every(x => x[0] && x[1] === 6 && x[2]), gaps, got: v6().combat.licoes, left: v6().combat.licao, power: Object.keys(state.captainCanon.powerSheet.mastery).length };`);
  assert.ok(['vitoria'].includes(r.ended) && /Lição a tirar/.test(r.note) && r.l.kind === 'guarda' && !r.same && !r.early, JSON.stringify(r));
  assert.deepEqual([r.n, r.ok, r.gaps.every(g => g >= 3), Object.keys(r.got), r.left], [6, true, true, ['guarda'], null], JSON.stringify(r));
});

await t('DC-19 a lição aprendida ajuda pouco, luta curta não ensina, e a mesma lição não vem duas vezes', () => {
  const r = run(boot(), `const end = (patch) => { face('so', {}); T.fight(patch); let e = null; for (let i = 0; i < 40 && !(e && e.ended); i++) { fit(); T.set(T.foe.id, 1); e = T.go({ act: 'golpe' }); } const l = v6().combat.licao; T.tx(() => { v6().combat.licao = null; }); return l ? l.kind : null; }; const short = end({ round: 0 }); T.tx(() => { v6().combat.licoes = { guarda: { from: 'x', day: 1 } }; }); const other = end({ round: 6, mode: 'muralha' });
    const cost = (known) => { T.tx(() => { v6().combat.licoes = known ? { guarda: { from: 'x', day: 1 }, folego: { from: 'x', day: 1 }, choque: { from: 'x', day: 1 } } : {}; }); face('so', { intent: 'forte', phase: 0, mode: null, guard: 100 }); fit(); T.set(T.foe.id, 900); const mine = F.chiefView(T.foe.id).clash.mine; const o = T.probe(1, { act: 'guarda' }); T.fight({ intent: 'golpe' }); const h = T.probe(1, { act: 'golpe', heavy: true }); fresh(); return { guard: o.guard, mine, breath: h.breath }; }; return { short, other, a: cost(false), b: cost(true) };`);
  assert.ok(r.short === null && r.other && r.other !== 'guarda' && r.b.guard > r.a.guard && r.b.mine === r.a.mine + 5 && r.b.breath === r.a.breath + 4, JSON.stringify(r));
});

await t('DC-20 vencer fecha a história do chefe: escolha com o derrotado, nome na ilha e folga até o próximo', () => {
  const r = run(boot(), `face('so', {}); let e = null; for (let i = 0; i < 40 && !(e && e.ended); i++) { fit(); T.set(T.foe.id, 1); e = T.go({ act: 'golpe' }); } const fate = choices('derrotado').length; const off = choices('chefe').length; day(1); return { ended: e.ended, fate, off, c: chief(), wait: chief().nextDay - today() };`);
  assert.ok(r.ended === 'vitoria' && r.fate > 0 && !r.off && r.c.npcId === null && r.wait >= 12, JSON.stringify(r));
});

// ---- Save antigo e tela ----

await t('DC-21 save antigo, sem nada do duelo contra chefão, abre, luta e só conhece um chefe depois da folga', () => {
  const r = run(boot(), `T.fight(); T.tx(() => { const c = v6().combat; ['chefe', 'licao', 'licoes', 'quedas'].forEach(k => { delete c[k]; }); ['phase', 'mode', 'team', 'will', 'stepIn', 'clashed'].forEach(k => { delete c.fight[k]; }); }); const before = JSON.stringify([state.crew, state.npcs.length, state.meta.berries]); const load = JSON.parse(JSON.stringify(state)); migrateStateSchema(load); const same = before === JSON.stringify([load.crew, load.npcs.length, load.meta.berries]);
    const o = T.go({ act: 'guarda' }); fresh(); day(1); const c = JSON.parse(JSON.stringify(chief() || null)); return { same, ok: o.ok, c, wait: c.nextDay - today(), view: F.chiefView('NADA'), offers: Array.isArray(offers(0)) };`);
  assert.ok(r.same && r.ok && r.c.npcId === null && r.wait >= 11 && r.view === null && r.offers, JSON.stringify(r));
});

await t('DC-22 no celular: o cartaz e o encontro nas escolhas, o golpe anunciado e a fase no cartão da luta, e os botões funcionam', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name, target) => {
      if (!process.env.DC_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.DC_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 500));';
    const show = "advanceScene('Teste', 'Rui Maré olha em volta.', { silentRender: true }); renderJogar(); jumpToTab('jogar');";
    const a = await page.eval(`(async () => { ${DRIVER} come(); there(); fit(); ${show} ${wait} const el = document.getElementById('tab-jogar'); return { ids: state.currentScene.options.map(o => o.id).filter(x => /chefe/.test(x)), seen: /falar olho no olho/.test(el.innerText), name: chief().name, wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(/porto-chefe-conversa/.test(a.ids) && /porto-chefe-choque/.test(a.ids) && a.seen && a.wide <= 390, JSON.stringify(a));
    await shoot('encontro', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /olho no olho/.test(x.textContent))");
    const b = await page.eval(`(async () => { ${DRIVER} met(); T.foe = { id: chief().npcId, name: chief().name }; fit(); ${show} ${wait} const ids = state.currentScene.options.map(o => o.id).filter(x => /chefe/.test(x)); return ids; })()`);
    assert.ok(/porto-chefe-todos/.test(b) && /porto-chefe-so/.test(b), JSON.stringify(b));
    await shoot('quem-vai', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /bando inteiro/.test(x.textContent))");
    const c = await page.eval(`(async () => { ${DRIVER} T.foe = { id: chief().npcId, name: chief().name }; T.tx(() => { chief().info = 3; }); T.scene({ type: 'port_act', act: 'chefe', choice: 'todos' }); fit(); T.set(T.foe.id, Math.round(F.getActorVitals(T.foe.id).maxHp * 0.55)); T.scene({ type: 'combat_guard' }); for (let i = 0; i < 8 && v6().combat.fight.intent !== 'forte'; i++) { fit(); T.scene({ type: 'combat_guard' }); } fit(); renderJogar(); jumpToTab('jogar'); ${wait} const el = document.getElementById('cena-luta'); const w = document.getElementById('cena-luta-aviso');
      return { fase: (document.getElementById('cena-luta-fase') || {}).innerText, aviso: w && w.innerText, next: (document.getElementById('cena-luta-fase-seguinte') || {}).innerText, buttons: w ? [...w.querySelectorAll('[data-fight-order]')].map(x => [x.dataset.fightOrder, x.getBoundingClientRect().height >= 32]) : [], wide: document.documentElement.scrollWidth, small: [...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && x.checkVisibility() && parseFloat(getComputedStyle(x).fontSize) < 11).length }; })()`);
    assert.ok(/mudou de jeito/.test(c.fase) && /a caminho/.test(c.aviso) && c.next && c.wide <= 390 && !c.small, JSON.stringify(c));
    assert.deepEqual(c.buttons, [['defender', true], ['esquivar', true], ['choque', true]], JSON.stringify(c));
    await shoot('golpe-anunciado', "document.getElementById('cena-luta')");
    const d = await page.eval(`(async () => { ${DRIVER} const n = state.meta.sceneNumber; document.querySelector('[data-fight-order="choque"]').click(); for (let i = 0; i < 20 && state.meta.sceneNumber === n; i++) { ${wait} } ${wait} return { moved: state.meta.sceneNumber - n, text: JSON.stringify(state.currentScene) }; })()`);
    assert.ok(d.moved === 1 && /Choque de golpes/.test(d.text), JSON.stringify(d).slice(0, 1500));
    await shoot('choque', "document.getElementById('cena-luta') || document.getElementById('tab-jogar')");
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`\nDuelo contra chefão: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
