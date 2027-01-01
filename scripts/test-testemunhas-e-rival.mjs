#!/usr/bin/env node
// Testemunhas, rival que volta e regras especiais do códex na luta (ADR 0029).
// TR_ONLY=ID[,ID] roda só esses testes. TR_SHOTS=pasta grava as telas (TR-23).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.TR_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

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
  const rivals = () => v6().combat.rivais || {}; const npc = (id) => state.npcs.find(n => n.id === (id || T.foe.id)); const poster = () => (Object.values(v6().living.posters).find(p => p.alvo === 'crew:capitao') || {}).valor || 0;
  /** O rival chega hoje: o prazo dele venceu. */
  const back = (how, more) => { fresh(); T.tx(() => { v6().combat.beaten = null; v6().combat.rivais = { [key()]: Object.assign({ how, due: today(), count: 0, tries: 0, habit: 'golpe', here: null }, more) }; }); fit(); day(1); return rivals()[key()]; };
  const give = (rule, slot) => { const it = UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: rule, limit: 400 }).find(x => x.slot === slot); if (!it) throw new Error('sem peça ' + rule + ' ' + slot); const got = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'achado' }); if (!got.ok) throw new Error(JSON.stringify(got)); const on = UVP_EQUIPMENT_ENGINE.equip(got.instId); return { id: it.id, inst: got.instId, on }; };
  const kitOf = (rule) => UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: rule, limit: 400 }).find(x => x.slot !== 'consumivel').id; const turn = (o) => { const x = F.resolveTurn(Object.assign({ attackerId: 'PLAYER', defenderId: T.foe.id }, o)); if (!x.ok) throw new Error(JSON.stringify(x)); return x.result; }; const ahead = (n) => T.tx(() => { v6().worldSim.day += n; });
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

// ---- 18. Testemunhas ----

await t('TR-01 quem olha sai do lugar e da hora: porto cheio de dia, pouca gente de noite, quase ninguém no mar e no mato', () => {
  const count = (h, sea) => run(boot(), `const n = [0, 0, 0]; ${sea ? 'sail(500);' : `T.hour(${h});`} for (let i = 0; i < 60; i++) { ahead(1); T.tx(() => { v6().combat.fight = null; }); fit(); T.set(T.foe.id, 900); T.go({ act: 'guarda' }); const f = v6().combat.fight; if (f && (${Boolean(sea)} || ['porto', 'conves'].includes(f.ground))) n[f.crowd] += 1; } return n;`);
  const r = { noon: count(14), night: count(23), sea: count(0, true) };
  const full = (n) => n[2] / (n[1] + n[2]);
  assert.ok(r.noon[0] === 0 && r.night[0] === 0 && full(r.noon) > full(r.night) + 0.15, JSON.stringify(r));
  assert.ok(r.sea[2] === 0 && r.sea[0] > r.sea[1] && r.sea[1] > 5, JSON.stringify(r));
});

await t('TR-02 o cartaz sobe mais com o lugar cheio do que com pouca gente, e menos ainda sem ninguém', () => {
  const r = run(boot(), `T.poster(5000000); const base = () => T.tx(() => { Object.values(v6().living.posters).find(p => p.alvo === 'crew:capitao').valor = 5000000; v6().living.deeds.length = 0; }); const up = [0, 1, 2].map(n => { base(); fresh(); win({ crowd: n }); day(6); return poster() - 5000000; }); return up;`);
  assert.ok(r[0] > 0 && r[0] < r[1] && r[1] < r[2], JSON.stringify(r));
});

await t('TR-03 sem cartaz ainda, o feito que ninguém viu fica guardado e não vira o primeiro cartaz nem notícia', () => {
  const r = run(boot(), `const L = v6().living; T.tx(() => { Object.keys(L.posters).forEach(k => { if (L.posters[k].alvo === 'crew:capitao') delete L.posters[k]; }); L.pendingFeats = 0; }); const news = () => state.rumors.filter(x => String(x.trueVersion).includes(T.foe.name)).length; const n0 = news(); win({ crowd: 0 }); const deed = L.deeds[0]; day(4); const a = { watch: deed.watch, poster: poster(), held: L.pendingFeats, news: news() - n0 }; fresh(); win({ crowd: 2 }); day(6); return { a, poster: poster() };`);
  assert.deepEqual([r.a.watch, r.a.poster, r.a.news], [0, 0, 0], JSON.stringify(r));
  assert.ok(r.a.held > 0 && r.poster > 0, JSON.stringify(r));
});

await t('TR-04 quem viu conta o bem e o mal: poupar quem se rendeu e matar quem já tinha perdido pesam na fama e na ilha', () => {
  const r = run(boot(), `const talk = (o) => { const before = state.rumors.slice(); const h = ax('honor'), i = ax('infamy'); win(o); const fresh_ = state.rumors.filter(x => !before.includes(x) && x.source === 'Quem viu a luta').map(x => x.trueVersion); return { h: ax('honor') - h, i: ax('infamy') - i, said: fresh_ }; };
    const quiet = (() => { const before = state.rumors.slice(); const e = win({ crowd: 0 }); return { said: state.rumors.filter(x => !before.includes(x) && x.source === 'Quem viu a luta').length, notes: notes(e), clean: e.growth.every(clean) }; })();
    fresh(); fit(); T.set(T.foe.id, 900); T.fight(); T.fight({ intent: 'render', crowd: 2 }); const e = T.go({ act: 'guarda' });
    const gave = { ended: e.ended, said: state.rumors.filter(x => x.source === 'Quem viu a luta').map(x => x.trueVersion), notes: notes(e), clean: e.growth.every(clean) };
    fresh(); const i0 = ax('infamy'); fit(); T.fight({ crowd: 2 }); T.set(T.foe.id, 1); fit(); const k = T.go({ act: 'golpe', lethal: true }); return { quiet, gave, kill: { ended: k.ended, dead: npc().alive === false, i: ax('infamy') - i0, said: state.rumors[0].trueVersion, all: state.rumors.map(x => x.trueVersion).slice(0, 6) } };`);
  assert.ok(r.quiet.said === 0 && /Ninguém viu/.test(r.quiet.notes) && r.quiet.clean, JSON.stringify(r));
  assert.ok(r.gave.ended === 'rendicao' && r.gave.said.some(x => /baixou a mão/.test(x)) && /Quem viu: o lugar está cheio/.test(r.gave.notes) && r.gave.clean, JSON.stringify(r));
  assert.ok(r.kill.dead && r.kill.i >= 2 && r.kill.all.some(x => /matou/.test(x)), JSON.stringify(r));
});

await t('TR-05 quem viu pode chamar a Marinha, mais quando o capitão bate em gente dela; sem ninguém olhando, nunca', () => {
  const calls = (n, id) => run(boot(), `T.foe = { id: '${id}', name: 'x' }; let c = 0; for (let i = 0; i < 40; i++) { ahead(3); T.tx(() => { v6().living.alarm = null; }); fresh(); win({ crowd: ${n} }); if (v6().living.alarm) c += 1; } return c;`);
  const r = { none: calls(0, 'NPC-MAR-T'), navy: calls(2, 'NPC-MAR-T'), hunter: calls(2, 'NPC-CAC-T') };
  assert.ok(r.none === 0 && r.navy > r.hunter && r.hunter > 0, JSON.stringify(r));
});

await t('TR-06 uma testemunha importante vira gente do mundo, lembra do que viu, e a seguinte só vem depois da folga', () => {
  const r = run(boot(), `const seen = []; for (let i = 0; i < 60; i++) { ahead(1); fresh(); const e = win({ crowd: 2 }); const day_ = v6().combat.vipDay; if (day_ === today()) { const n = state.npcs.find(x => (x.witnessed || []).some(w => w.kind === 'luta' && w.day === day_)); seen.push({ day: day_, id: n.id, role: n.role, name: n.name, where: n.islandCode === state.islandCode, text: n.witnessed[0].text, log: n.historyLog.map(h => h.text).join(' '), rel: n.relationScore, note: notes(e), clean: e.growth.every(clean) }); } } return seen;`);
  assert.ok(r.length >= 2 && r.length <= 5, JSON.stringify(r));
  r.slice(1).forEach((x, i) => assert.ok(x.day - r[i].day >= 12, JSON.stringify(r)));
  r.forEach(x => assert.ok(x.where && x.clean && /Repórter|Oficial|Liderança/.test(x.role) && /Fole/.test(x.text) && /Viu de perto/.test(x.log) && x.note.includes(x.name) && x.rel !== 0, JSON.stringify(x)));
});

await t('TR-07 perder ou correr sem ninguém ver não custa fama; com gente olhando, custa', () => {
  const r = run(boot(), `T.poster(5000000); const mine = () => Object.values(v6().living.posters).find(p => p.alvo === 'crew:capitao'); const lose = (act_, n) => { fresh(); fit(); T.tx(() => { mine().valor = 5000000; state.injuries = []; }); T.set(T.foe.id, 900); T.fight({ crowd: n }); let e; for (let i = 0; i < 40; i++) { if (act_ === 'golpe') T.set('PLAYER', 1); else fit(); T.fight({ crowd: n }); e = T.go({ act: act_ }); if (e.ended) break; } return [e.ended, mine().valor - 5000000, e.growth.every(clean)]; }; return [lose('fugir', 0), lose('fugir', 2), lose('golpe', 0), lose('golpe', 2)];`);
  assert.deepEqual([r[0], r[2]], [['recuo', 0, true], ['derrota', 0, true]], JSON.stringify(r));
  assert.ok(r[1][0] === 'recuo' && r[1][1] < 0 && r[3][0] === 'derrota' && r[3][1] < 0 && r[1][2] && r[3][2], JSON.stringify(r));
});

// ---- 19. Rival que volta ----

await t('TR-08 a chance e o prazo de voltar saem do que o capitão fez: humilhar traz mais gente, e mais cedo, do que poupar', () => {
  const many = (patch) => run(boot(), `const due = []; for (let i = 0; i < 80; i++) { ahead(1); T.tx(() => { v6().combat.rivais = {}; v6().combat.beaten = Object.assign({ npcId: key(), rank: 'C', side: 'marinha', day: today(), robbed: false, mocked: false, habit: 'golpe' }, ${JSON.stringify(patch)}); }); fit(); const o = act('derrotado', 'soltar'); if (!o.ok) throw new Error(JSON.stringify(o)); const x = rivals()[key()]; if (x) due.push([x.how, x.due - today(), x.habit]); } return due;`);
  const r = { spared: many({}), robbed: many({ robbed: true }), mocked: many({ mocked: true }) };
  const days = (l) => l.map(x => x[1]);
  assert.ok(r.spared.length > 12 && r.spared.length < 45 && r.spared.length < r.robbed.length && r.robbed.length <= r.mocked.length + 6 && r.mocked.length < 75, JSON.stringify([r.spared.length, r.robbed.length, r.mocked.length]));
  assert.deepEqual([r.spared[0][0], r.robbed[0][0], r.mocked[0][0], r.mocked[0][2]], ['poupou', 'roubou', 'humilhou', 'golpe']);
  assert.ok(Math.min(...days(r.spared)) >= 14 && Math.max(...days(r.spared)) <= 30 && Math.min(...days(r.mocked)) >= 8 && Math.max(...days(r.mocked)) <= 20, JSON.stringify(r));
});

await t('TR-09 quem fugiu, quem ficou no chão e quem foi entregue também podem voltar; quem morreu, gente comum e figura da história, não', () => {
  const r = run(boot(), `const how = {}; for (let i = 0; i < 40; i++) { T.tx(() => { v6().combat.rivais = {}; v6().combat.beaten = { npcId: key(), rank: 'C', side: 'marinha', day: today() - 5, robbed: false, mocked: false, habit: null }; }); day(1); const x = rivals()[key()]; if (x) how[x.how] = (how[x.how] || 0) + 1; }
    T.tx(() => { npc().bounty = 900000; }); for (let i = 0; i < 40 && !how.entregou; i++) { T.tx(() => { v6().worldSim.day += 1; npc().bounty = 900000; v6().combat.rivais = {}; v6().combat.beaten = { npcId: key(), rank: 'C', side: 'cacador', day: today(), robbed: false, mocked: false, habit: null }; }); fit(); if (!choices('derrotado').includes('entregar')) break; act('derrotado', 'entregar'); const x = rivals()[key()]; if (x) how[x.how] = 1; }
    const never = (patch) => { let n = 0; for (let i = 0; i < 30; i++) { T.tx(() => { Object.assign(npc(), { alive: true, kind: 'combatente', origin: 'Original' }, patch); v6().worldSim.day += 1; v6().combat.rivais = {}; v6().combat.beaten = { npcId: key(), rank: 'C', side: 'outro', day: today() - 5 }; }); day(1); if (rivals()[key()]) n += 1; } return n; };
    return { how, civil: never({ kind: 'civil' }), canon: never({ origin: 'Canônico' }), dead: never({ alive: false }) };`);
  assert.ok(r.how.largou > 5 && r.how.largou < 35 && r.how.entregou === 1, JSON.stringify(r));
  assert.deepEqual([r.civil, r.canon, r.dead], [0, 0, 0], JSON.stringify(r));
});

await t('TR-10 quem volta chega mais forte, lembra do que aconteceu, e encarar abre a revanche já esperando o golpe de sempre', () => {
  const r = run(boot(), `T.tx(() => { npc().rank = 'E'; }); const hp0 = F.getActorVitals(T.foe.id).maxHp; const x = JSON.parse(JSON.stringify(back('roubou'))); const hp1 = F.getActorVitals(T.foe.id).maxHp; const list = pick('rival'); const o = act('rival', 'encarar'); const go = T.go({ act: 'golpe' }); return { hp0, hp1, rank: npc().rank, x, here: state.islandCode, ids: list.map(y => y.engineAction.choice), sign: list[0].sign, ok: o.ok, clean: clean(o), note: o.note, habit: go.habit, log: npc().historyLog.slice(0, 3).map(y => y.text) };`);
  assert.ok(r.hp1 > r.hp0 && r.rank === 'D' && r.x.count === 1 && r.x.here.code === r.here && r.log.some(y => /Voltou atrás do capitão/.test(y)), JSON.stringify(r));
  assert.deepEqual([r.ids, r.ok, r.clean], [['encarar', 'falar', 'evitar'], true, true], JSON.stringify(r));
  assert.ok(/perdeu o que tinha/.test(r.note) && /rank D/.test(r.note) && r.sign.length > 20 && !/\d|\{/.test(r.sign) && r.habit.seen === 1, JSON.stringify(r));
});

await t('TR-11 dá para conversar, evitar ou ouvir quem veio agradecer, e cada saída tem a sua conta', () => {
  const r = run(boot(), `const out = {}; T.tx(() => { state.reputationAxes.streetCred = 20; }); back('fugiu'); T.tx(() => { rivals()[key()].here.thanks = false; }); const s0 = ax('streetCred'); const av = act('rival', 'evitar'); out.avoid = [av.ok, clean(av), ax('streetCred') - s0, choices('rival').length]; day(1); out.left = Boolean((rivals()[key()] || {}).here);
    back('humilhou'); const bad = act('rival', 'falar'); out.bad = [bad.ok, clean(bad), Boolean(bad.npc), bad.note]; back('poupou'); T.tx(() => { rivals()[key()].here.thanks = true; }); out.thanksIds = choices('rival'); const th = act('rival', 'ouvir'); out.thanks = [th.ok, clean(th), Boolean(th.npc), Boolean(rivals()[key()]), th.note];
    T.tx(() => { npc().rank = 'E'; }); back('poupou'); T.tx(() => { rivals()[key()].here.thanks = false; }); const good = act('rival', 'falar'); out.good = [good.ok, clean(good), good.note, Boolean(rivals()[key()])]; return out;`);
  assert.deepEqual([r.avoid, r.left], [[true, true, -1, 0], false], JSON.stringify(r));
  assert.ok(r.bad[0] && r.bad[1] && r.bad[2] && /força \d+ de \d+ pedidos/.test(r.bad[3]), JSON.stringify(r));
  assert.deepEqual([r.thanksIds, r.thanks.slice(0, 4)], [['ouvir', 'evitar'], [true, true, false, false]], JSON.stringify(r));
  assert.ok(r.good[0] && r.good[1] && /Foi embora sem luta/.test(r.good[2]) && r.good[3] === false, JSON.stringify(r));
});

await t('TR-12 quem volta não espera para sempre, não volta mais de três vezes e não aparece no mar nem na crise de um arco', () => {
  const r = run(boot(), `back('largou'); const d = today(); let waited = 0; while ((rivals()[key()] || {}).here && waited < 20) { day(1); waited += 1; } const where = npc().islandCode; T.tx(() => { v6().combat.rivais = { [key()]: { how: 'fugiu', due: null, count: 3, tries: 0, habit: null, here: null } }; }); let again = 0; for (let i = 0; i < 30; i++) { T.tx(() => { v6().worldSim.day += 1; v6().combat.rivais = { [key()]: { how: 'fugiu', due: null, count: 3, tries: 0, habit: null, here: null } }; v6().combat.beaten = { npcId: key(), rank: 'C', side: 'outro', day: today() - 5 }; }); day(1); if (rivals()[key()]) again += 1; }
    const comes = (on, off) => { on(); const x = back('fugiu'); off(); return Boolean(x && x.here); }; const sea = comes(() => sail(40), land); const crisis = comes(() => T.tx(() => { v6().arcs.phase = 'crise'; }), () => T.tx(() => { v6().arcs.phase = null; })); return { waited, where, again, sea, crisis, normal: comes(() => 0, () => 0) };`);
  assert.deepEqual(r, { waited: 4, where: null, again: 0, sea: false, crisis: false, normal: true }, JSON.stringify(r));
});

await t('TR-13 perder a revanche encerra a conta; ganhar de novo devolve a escolha, e a chance de outra volta cai', () => {
  const r = run(boot(), `back('fugiu'); act('rival', 'encarar'); T.fight({ crowd: 1 }); let e; for (let i = 0; i < 12; i++) { T.set('PLAYER', 1); e = T.go({ act: 'golpe' }); if (e.ended) break; } const lost = [e.ended, Boolean(rivals()[key()])]; T.tx(() => { state.injuries = []; }); day(1); back('fugiu'); act('rival', 'encarar'); win({ crowd: 1 }); const x = JSON.parse(JSON.stringify(rivals()[key()] || null)); return { lost, x, beaten: (v6().combat.beaten || {}).npcId, offers: choices('rival').length, fate: choices('derrotado') };`);
  assert.deepEqual([r.lost, r.beaten, r.offers, r.x.count, r.x.here], [['derrota', false], 'NPC-MAR-T', 0, 1, null], JSON.stringify(r));
  assert.ok(r.fate.includes('soltar'), JSON.stringify(r));
});

await t('TR-14 a revanche do chefão: quem derrubou o capitão e foi embora pode cruzar com ele de novo, com as fases de chefe', () => {
  const r = run(boot(), `face('so'); const id = key(); let e; for (let i = 0; i < 20; i++) { T.set('PLAYER', 1); e = T.go({ act: 'golpe' }); if (e.ended) break; } const fell = [e.ended, Boolean(v6().combat.quedas[id])]; T.tx(() => { state.injuries = []; }); let x = null; const c0 = JSON.parse(JSON.stringify(chief()));
    for (let i = 0; i < 40 && !x; i++) { T.tx(() => { v6().combat.rivais = {}; v6().worldSim.day += 1; v6().combat.chefe = Object.assign(JSON.parse(JSON.stringify(c0)), { day: today() - 5, untilDay: today() }); v6().combat.quedas[id] = Object.assign({}, v6().combat.quedas[id], typeof v6().combat.quedas[id] === 'object' ? { day: today() } : {}); if (typeof v6().combat.quedas[id] !== 'object' || !Object.keys(v6().combat.quedas[id]).length) v6().combat.quedas[id] = today(); }); day(1); x = rivals()[id]; }
    const how = x && x.how; const rank0 = npc(c0.npcId).rank; T.tx(() => { v6().combat.rivais[id].due = today(); }); fit(); day(1); const here = Boolean((rivals()[id] || {}).here); const risk = JSON.stringify(pick('rival').map(o => o.risco || o.risk || o)); const o = act('rival', 'encarar'); T.foe = { id: c0.npcId, name: c0.name }; fit(); T.go({ act: 'guarda' }); return { fell, how, here, same: rank0 === npc(c0.npcId).rank, risk: /já venceu uma vez/.test(risk), ok: o.ok, note: o.note, view: F.chiefView(c0.npcId) };`);
  assert.deepEqual([r.fell, r.how, r.here, r.same, r.risk, r.ok], [['derrota', true], 'derrubou', true, true, true, true], JSON.stringify(r));
  assert.ok(r.view && r.view.phase === 0 && /já venceu uma vez/.test(r.note), JSON.stringify(r));
});

// ---- 20. Regras especiais do códex ----

await t('TR-15 Petricita com o inimigo corta o poder de mana, e não segura o soco', () => {
  const r = run(boot({ start: { affinityId: 'mana' } }), `T.stage(3); const tech = UVP_POWER_ENGINE.getPowerSheet().systems.find(s => s.id === 'mana').techniques.find(x => x.power > 0 && UVP_POWER_ENGINE.checkTechnique(x.id).ok); const hit = (kit) => { T.stage(3); T.set(T.foe.id, 900); T.fight({ kit }); return turn({ powerTechniqueId: tech.id }); }; const a = hit(null), b = hit(kitOf('petricita')); return { a: [a.physicalDamageApplied, a.residualEnergyDamage, a.special], b: [b.physicalDamageApplied, b.residualEnergyDamage, b.special.keys, b.special.power], };`);
  assert.ok(r.a[2] === null && r.a[1] > 0 && Math.abs(r.b[1] - r.a[1] * 0.45) <= 1.5 && r.a[0] === r.b[0], JSON.stringify(r));
  assert.deepEqual(r.b[2], ['petricita']);
});

await t('TR-16 Pedra do Mar com o capitão desliga a fruta do inimigo; com o inimigo de fruta, cala a dele mesmo', () => {
  const r = run(boot(), `give('kairouseki', 'acessorio'); T.fight({ kit: null }); const a = turn({ defenderSystem: 'akuma_no_mi', defenderFruitType: 'Logia', defenderBody: 'intangivel' }); T.fight({ kit: kitOf('kairouseki') }); const b = F.resolveTurn({ attackerId: T.foe.id, defenderId: 'PLAYER', reply: true, foeSystem: 'akuma_no_mi', replyDamage: 20 }).result; return { a: [a.physicalDamageApplied, a.special], b: b.special };`);
  assert.ok(r.a[1].cutsFoe && r.a[1].keys.includes('kairouseki') && r.a[0] > 0, JSON.stringify(r));
  assert.ok(r.b.mute && r.b.keys[0] === 'calado' && r.b.power === 0 && r.b.phys === 1, JSON.stringify(r));
});

await t('TR-17 Gelo Verdadeiro e armas Darkin cobram sangue e fôlego abaixo do estágio 3, e param de cobrar depois', () => {
  const r = run(boot(), `const go = (rule, slot, n) => { T.tx(() => { v6().gear = null; }); const it = give(rule, slot); T.stage(n); fit(); T.set(T.foe.id, 900); T.fight({ kit: null }); const x = turn({}); return { on: it.on.ok, self: x.special.self, hurt: x.special.hurt, fat: x.special.fatigue, phys: x.special.phys, keys: x.special.keys }; }; const out = { ice1: go('gelo_verdadeiro', 'acessorio', 1), ice3: go('gelo_verdadeiro', 'acessorio', 3), dar1: go('darkin', 'arma', 1), dar3: go('darkin', 'arma', 3) }; T.tx(() => { v6().gear = null; }); give('darkin', 'arma'); T.stage(1); T.set('PLAYER', 2); turn({}); out.left = T.hp('PLAYER'); return out;`);
  assert.ok(r.ice1.self > 0 && r.ice1.hurt === r.ice1.self && r.ice1.keys.includes('gelo_verdadeiro') && r.ice3.self === 0, JSON.stringify(r));
  assert.ok(r.dar1.phys > 1 && r.dar1.fat > 0 && r.dar1.fat > r.dar3.fat - 1 && r.dar1.self >= r.dar3.self, JSON.stringify(r));
  assert.ok(r.left >= 1, 'a regra nunca derruba sozinha: ' + r.left);
});

await t('TR-18 Forja Solar fere mais um corpo maldito, e o gelo que não derrete segura o fogo', () => {
  const r = run(boot(), `give('forja_solar', 'arma'); T.set(T.foe.id, 900); T.fight({ kit: null }); const a = turn({ defenderBody: 'maldito' }), b = turn({}); const c = UVP_POWER_ENGINE.evaluateSpecialRules({ defenderRules: [{ specialRules: ['gelo_verdadeiro'] }], attackerElement: 'fogo', attackerSystem: 'mana' }); return { a: a.special, b: b.special, c: c.damageMult };`);
  assert.ok(r.a.phys > r.b.phys && r.a.keys.includes('forja_solar') && !r.b.keys.includes('forja_solar') && r.c < 1, JSON.stringify(r));
});

await t('TR-19 o Vazio come a energia de quem bate, dos dois lados, e morde o casco uma vez só em luta no mar', () => {
  const r = run(boot(), `T.stage(2); const en = () => { const ps = state.captainCanon.powerSheet; return ps.energy[ps.affinityId]; }; give('vazio', 'arma'); T.set(T.foe.id, 900); T.fight({ kit: null }); const e0 = en(); const a = turn({}); const lost = e0 - en(); sail(9); const h0 = wear('hull', 100); T.fight({ kit: null, rotted: false }); turn({}); const h1 = wear('hull'); turn({}); const h2 = wear('hull'); T.fight({ foeBreath: 80 }); const f = F.resolveTurn({ attackerId: T.foe.id, defenderId: 'PLAYER', reply: true, replyDamage: 10 }).result; return { drain: a.special.drain, lost, hull: [h0 - h1, h1 - h2], foe: 80 - v6().combat.fight.foeBreath, keys: f.special.keys };`);
  assert.ok(r.drain > 0 && r.lost === r.drain && r.hull[0] > 0 && r.hull[1] === 0 && r.foe > 0 && r.keys.includes('vazio'), JSON.stringify(r));
});

await t('TR-20 a rodada conta o motivo em uma frase, e alguns inimigos trazem uma peça dessas, que é a que fica no chão', () => {
  const r = run(boot(), `give('vazio', 'arma'); fit(); T.set(T.foe.id, 900); T.fight({ kit: kitOf('petricita'), rules: undefined }); const o = T.go({ act: 'golpe' }); const d0 = today(); let kits = 0; const bad = []; for (let i = 0; i < 200; i++) { T.tx(() => { v6().combat.fight = null; if (!state.npcs.some(n => n.id === 'NPC-K' + i)) state.npcs.push({ id: 'NPC-K' + i, name: 'Zé ' + 'ABCDEFGHIJ'[i % 10], role: 'Bandido', kind: 'combatente', origin: 'Original', rank: 'B', alive: true, islandCode: state.islandCode, relationScore: -2 }); }); fit(); F.exchange({ defenderId: 'NPC-K' + i }); const k = v6().combat.fight && v6().combat.fight.kit; if (k) { kits += 1; if (!/./.test(k)) bad.push(k); } }
    return { told: o.growth.filter(g => /Vazio|Petricita/.test(g.note)), clean: o.growth.every(g => !g.lines.length || clean(g)), notes: notes(o), kits, bad };`);
  assert.ok(r.told.length >= 1 && r.told[0].lines.length >= 1 && r.clean && /Vazio.*bate/.test(r.notes), JSON.stringify(r));
  assert.ok(r.kits >= 4 && r.kits <= 40 && !r.bad.length, JSON.stringify(r));
});

await t('TR-21 sem peça especial de nenhum lado, a conta do golpe é a mesma de antes', () => {
  const r = run(boot(), `T.set(T.foe.id, 900); T.fight({ kit: null }); const a = turn({}); return [a.special, a.totalDamage > 0];`);
  assert.deepEqual(r, [null, true]);
});

await t('TR-24 a peça que alguém do bando leva pesa nessa pessoa: bate mais, cansa mais, e não cala o poder do capitão', () => {
  const r = run(boot(), `const m = state.crew[0]; const pet = UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: 'petricita', limit: 400 }).find(x => x.slot === 'defesa'); const a = UVP_EQUIPMENT_ENGINE.acquire(pet.id, { source: 'achado' }); const own = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects().suppressedSystems.length; UVP_EQUIPMENT_ENGINE.equip(a.instId, m.id); const held = UVP_EQUIPMENT_ENGINE.bearerSpecialEffects().suppressedSystems.length;
    const mean = (l) => l.reduce((x, y) => x + y, 0) / l.length; const swing = () => { T.set(T.foe.id, 5000); const hits = T.many({ act: 'guarda' }, 80).flatMap(o => o.crew.filter(c => c.memberId === m.id && c.act === 'golpe').map(c => c.damage)); let spent = 0; for (let i = 0; i < 40 && !spent; i++) { fresh(); fit(); T.set(T.foe.id, 5000); const o = T.go({ act: 'guarda' }); if (o.crew.some(c => c.memberId === m.id && c.act === 'golpe')) spent = 100 - state.crew[0].stamina; } return [mean(hits), spent]; };
    const weapon = UVP_EQUIPMENT_ENGINE.codexItems({ specialRule: 'darkin', limit: 400 }).find(x => x.slot === 'arma'); const bare = swing(); const w = UVP_EQUIPMENT_ENGINE.acquire(weapon.id, { source: 'achado' }); UVP_EQUIPMENT_ENGINE.equip(w.instId, m.id); return { own, held, bare, armed: swing() };`);
  assert.ok(r.own > 0 && r.held === 0 && r.armed[0] > r.bare[0] && r.armed[1] > r.bare[1] && r.bare[1] > 0, JSON.stringify(r));
});

// ---- Save antigo e tela ----

await t('TR-22 save antigo, sem nada de testemunha nem de rival, abre no meio de uma luta e segue sem perder nada', () => {
  const r = run(boot(), `T.poster(5000000); T.fight(); T.tx(() => { const c = v6().combat; ['rivais', 'vipDay', 'beaten'].forEach(k => { delete c[k]; }); ['crowd', 'kit', 'rules', 'rotted'].forEach(k => { delete c.fight[k]; }); }); const before = JSON.stringify([state.crew, state.npcs, state.meta.berries, v6().gear]); const load = JSON.parse(JSON.stringify(state)); migrateStateSchema(load); const same = before === JSON.stringify([load.crew, load.npcs, load.meta.berries, load.enginesV6.gear]);
    const o = T.go({ act: 'guarda' }); T.set(T.foe.id, 1); fit(); const e = T.go({ act: 'golpe' }); day(5); return { same, ok: o.ok, ended: e.ended, clean: e.growth.every(clean), quem: /Quem viu|Ninguém viu/.test(notes(e)), offers: Array.isArray(offers(0)) };`);
  assert.deepEqual(r, { same: true, ok: true, ended: 'vitoria', clean: true, quem: false, offers: true }, JSON.stringify(r));
});

await t('TR-23 no celular: quem olha aparece no cartão da luta, e quem volta aparece nas escolhas do porto', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name, target) => {
      if (!process.env.TR_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.TR_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 500));';
    const show = "advanceScene('Teste', 'Rui Maré olha em volta.', { silentRender: true }); renderJogar(); jumpToTab('jogar');";
    const a = await page.eval(`(async () => { ${DRIVER} back('roubou'); ${show} ${wait} const el = document.getElementById('tab-jogar'); return { ids: state.currentScene.options.map(o => o.id).filter(x => /rival/.test(x)), seen: /de novo/.test(el.innerText), wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(/rival-encarar/.test(a.ids) && /rival-falar/.test(a.ids) && a.seen && a.wide <= 390, JSON.stringify(a));
    await shoot('quem-volta', "[...document.querySelectorAll('#cena-decisao *')].find(x => !x.children.length && /de novo/.test(x.textContent))");
    const b = await page.eval(`(async () => { ${DRIVER} T.scene({ type: 'port_act', act: 'rival', choice: 'encarar' }); fit(); T.set(T.foe.id, 200); T.tx(() => { if (v6().combat.fight) Object.assign(v6().combat.fight, { crowd: 2, kit: kitOf('vazio') }); }); T.scene({ type: 'combat_guard' }); fit(); T.tx(() => { Object.assign(v6().combat.fight, { ground: 'porto', crowd: 2 }); }); renderJogar(); jumpToTab('jogar'); ${wait} const el = document.getElementById('cena-luta'); return { eyes: (document.getElementById('cena-luta-olhares') || {}).innerText, wide: document.documentElement.scrollWidth, small: el ? [...el.querySelectorAll('*')].filter(x => !x.children.length && x.textContent.trim() && x.checkVisibility() && parseFloat(getComputedStyle(x).fontSize) < 11).length : -1 }; })()`);
    assert.ok(b.eyes === 'Quem olha: o lugar está cheio.' && b.wide <= 390 && b.small === 0, JSON.stringify(b));
    await shoot('quem-olha', "document.getElementById('cena-luta')");
    const c = await page.eval(`(async () => { ${DRIVER} T.tx(() => { v6().combat.fight.crowd = 2; }); T.set(T.foe.id, 1); fit(); T.scene({ type: 'combat' }); renderJogar(); jumpToTab('jogar'); ${wait} const t = document.getElementById('tab-jogar').innerText; return { scene: /Quem viu/.test(JSON.stringify(state.currentScene)), seen: /Quem viu já|história começa a andar|na direção do posto|onde fica a Marinha|viu tudo, sem piscar|parecia ter memória/.test(t), fight: Boolean(v6().combat.fight), wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(c.scene && c.seen && c.wide <= 390, JSON.stringify(c));
    await shoot('quem-viu', "[...document.querySelectorAll('#tab-jogar *')].reverse().find(x => x.checkVisibility() && /Quem viu já|história começa a andar|na direção do posto|onde fica a Marinha|viu tudo, sem piscar|parecia ter memória/.test(x.textContent))");
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`\nTestemunhas, rival e regras especiais: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
