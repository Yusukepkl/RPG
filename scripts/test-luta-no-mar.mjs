#!/usr/bin/env node
// Luta no mundo e no mar (ADR 0026): confiança, dupla, duelo, navio na luta, derrotados, saque, suprimentos e rotas.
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

console.log(`\nLuta no mundo e no mar: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
