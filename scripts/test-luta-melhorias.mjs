#!/usr/bin/env node
// Luta em rodadas, as 11 melhorias (ADR 0019). LM-01 a LM-11 seguem a lista: cenário, objetivo, inimigo que aprende, marcas,
// velocidade, guarda, fôlego, moral, observar, tempo e hora, cena final. LM-12 a LM-15: sem sorteio, save antigo, frase livre e
// prosa no lugar certo. LM-N01 a LM-N11 jogam uma luta de cada no Chromium real, 390 x 844, com o servidor na porta 3000.
// LM_ONLY=ID[,ID] roda só os testes com esses prefixos. LM_SHOTS=pasta grava a imagem de cada luta do navegador.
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

function run(code, crew) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(crew), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const mean = (l) => l.reduce((s, n) => s + n, 0) / Math.max(1, l.length); const F = UVP_COMBAT_RESOLVER; ${code} })()`, r.sandbox)) ?? 'null');
}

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

await t('LM-01 cenário: cada lugar muda a conta e tem coisas que se usam uma vez só', () => {
  const r = run(`T.seek(s => s.ground === 'mata' && !s.goal && !s.skies.length); T.fight({}); T.set('PLAYER', 100); T.set(T.foe.id, 100);
    const at = (g, input) => { T.fight({ ground: g, used: [], habit: {} }); return T.many(input, 30); };
    const dodge = (g) => at(g, { act: 'tentar', tryKind: 'esquiva' })[0].attempt.force; const crew = (g) => mean(at(g, {}).flatMap(o => o.crew.filter(a => a.damage).map(a => a.damage)));
    const effects = Object.fromEntries(Object.keys(BATTLE_GROUNDS).map(g => [g, BATTLE_GROUNDS[g].props.map(p => { const o = at(g, { act: 'tentar', tryKind: 'ambiente', prop: p.id })[0]; return { e: p.effect, ok: o.attempt.ok, dmg: o.attempt.damage, foeTurn: o.foeTurn, reply: Boolean(o.reply) }; })]));
    T.fight({ ground: 'mata', used: [], habit: {} }); const before = F.roundChoices(T.foe.id).props.length; T.go({ act: 'tentar', tryKind: 'ambiente', prop: 'galho' });
    return { mata: dodge('mata'), conves: dodge('conves'), crewMata: crew('mata'), crewPorto: crew('porto'), effects, before, wrong: (T.fight({ ground: 'mata', used: ['galho'] }), T.go({ act: 'tentar', tryKind: 'ambiente', prop: 'caixas' }).ok), again: T.go({ act: 'tentar', tryKind: 'ambiente', prop: 'galho' }).ok, after: F.roundChoices(T.foe.id).props.length };`);
  assert.equal(r.mata - r.conves, 16);
  assert.ok(r.crewMata < r.crewPorto, JSON.stringify([r.crewMata, r.crewPorto]));
  Object.entries(r.effects).forEach(([g, list]) => {
    assert.deepEqual(list.map(x => x.e).sort(), ['abre', 'cobre', 'fere'], g);
    list.forEach(x => { assert.equal(x.ok, true); assert.equal(x.dmg > 0, x.e === 'fere'); });
    assert.equal(list.find(x => x.e === 'abre').foeTurn, 'aberto', g + ': a guarda abre e o inimigo perde a vez');
  });
  assert.deepEqual([r.before, r.after, r.wrong, r.again], [3, 2, false, false]);
});

await t('LM-02 objetivo: salvar, carga, passagem e líder se vencem sem zerar a vida, e pagam uma vez só', () => {
  const r = run(`T.civil(); const rel = () => state.socialMemory ? JSON.stringify(state.socialMemory).split('Tirado do meio').length - 1 : 0;
    const s = T.seek(x => x.goal && x.goal.id === 'salvar'); const a = T.go({ act: 'objetivo' }); const b = T.go({ act: 'objetivo' });
    return { who: s.goal.who.name, a: [a.goalStep, a.ended], b: [b.ended, b.goalEnd.won, b.foe.hp > 0], face: F.canFace(T.foe.id), done: T.go({ act: 'objetivo' }).ok, hurt: state.injuries.some(i => i.target === 'Dona Benta') };`);
  assert.equal(r.who, 'Dona Benta');
  assert.deepEqual(r.a, [true, null]);
  assert.deepEqual(r.b, ['objetivo', true, true]);
  assert.deepEqual([r.face, r.done, r.hurt], [false, false, false]);

  const late = run(`T.civil(); T.seek(x => x.goal && x.goal.id === 'salvar'); let x = null; for (let i = 0; i < 5; i++) { T.set('PLAYER', 100); x = T.go({ act: 'guarda' }); }
    const y = T.go({ act: 'guarda' }); return { lost: x.goalEnd, ended: x.ended, inj: state.injuries.filter(i => i.target === 'Dona Benta').length, again: y.goalEnd, open: F.roundChoices(T.foe.id).goal, act: T.go({ act: 'objetivo' }).ok };`);
  assert.equal(late.lost.won, false);
  assert.deepEqual([late.ended, late.inj, late.again, late.open, late.act], [null, 1, null, null, false], 'perder o objetivo não encerra a luta, e só conta uma vez');

  const cargo = run(`T.seek(x => x.goal && x.goal.id === 'carga'); const b0 = state.meta.berries; T.go({ act: 'objetivo' }); const x = T.go({ act: 'objetivo' }); return { won: state.meta.berries - b0, said: x.goalEnd.berries, ended: x.ended, ground: x.ground };`);
  assert.ok(cargo.won > 0);
  assert.deepEqual([cargo.won, cargo.ended, cargo.ground], [cargo.said, 'objetivo', 'porto']);

  const door = run(`T.hunted(); T.seek(x => x.goal && x.goal.id === 'porta'); const out = []; for (let i = 0; i < 8; i++) { T.set('PLAYER', 100); const x = T.go({ act: 'guarda' }); out.push([x.goalStep, x.broke.captain]); if (x.ended) { out.push(x.ended); break; } } return out;`);
  assert.equal(door.at(-1), 'objetivo');
  assert.equal(door.filter(x => x[0] === true).length, 3, 'a rodada em que a guarda quebra não conta');

  const boss = run(`T.seek(x => x.goal && x.goal.id === 'lider'); const wall = T.many({}, 20).map(o => o.result.totalDamage); T.go({ act: 'objetivo' }); const twice = T.go({ act: 'objetivo' }); T.fight({ intent: 'golpe', habit: {} }); const open = T.many({}, 20).map(o => o.result.totalDamage);
    T.set(T.foe.id, 46); T.set('PLAYER', 100); const x = T.go({}); return { wall: mean(wall), open: mean(open), twice: twice.ok, ended: x.ended, hp: x.foe.hp };`);
  assert.ok(boss.wall < boss.open * 0.9, JSON.stringify(boss));
  assert.equal(boss.twice, false);
  assert.equal(boss.ended, 'objetivo');
  assert.ok(boss.hp > 0);
});

await t('LM-03 inimigo que aprende: o mesmo golpe rende menos, e variar faz ele esquecer', () => {
  const r = run(`T.fight({ habit: {}, goal: null }); const m = []; for (let i = 0; i < 6; i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); T.breath(100); m.push(T.go({}).habit.mult); }
    T.set(T.foe.id, 100); T.go({ act: 'guarda' }); T.go({ act: 'guarda' }); T.set('PLAYER', 100); T.breath(100); const back = T.go({}).habit.mult;
    T.fight({ habit: {} }); const tries = []; for (let i = 0; i < 4; i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); tries.push(T.go({ act: 'tentar', tryKind: 'engano' }).attempt.force); }
    return { m, back, tries };`);
  assert.deepEqual(r.m, [1, 1, 0.95, 0.9, 0.85, 0.85]);
  assert.ok(r.back > 0.85, String(r.back));
  assert.ok(r.tries.every((n, i) => !i || n < r.tries[i - 1]), r.tries.join());
});

await t('LM-04 marcas: a luta deixa dor para as cenas seguintes e nunca mexe na lesão grave (LOCK-51)', () => {
  const r = run(`addInjury('Capitão', 'Perna quebrada', { severity: 'grave', part: 'perna' }); const grave = () => JSON.stringify(state.injuries.find(i => i.label === 'Perna quebrada')); const g0 = grave();
    const mine = () => state.injuries.filter(i => i.target === 'Capitão' && i.cause === 'COMBAT_MARK'); const max = F.getActorVitals('PLAYER').maxHp;
    const end = (taken) => { T.fight({ taken: Math.round(max * taken) }); T.set(T.foe.id, 5); T.set('PLAYER', 100); let x = null; for (let i = 0; i < 6 && !(x && x.ended); i++) x = T.go({}); T.tx(() => { state.enginesV6.combat.defeated = {}; }); return x; };
    T.fight({ goal: null }); const none = end(0); const m0 = mine().length;
    T.foe = { id: 'NPC-CAC-T', name: 'Dona Fisga' }; T.fight({ goal: null }); const some = end(0.4); const m1 = mine().map(i => [i.severity, i.part, i.daysRemaining > 0]);
    return { none: none.mark, m0, some: some.mark, m1, same: grave() === g0 };`);
  assert.deepEqual([r.none, r.m0], [null, 0]);
  assert.equal(r.some.severity, 'leve');
  assert.equal(r.m1.length, 1);
  assert.notEqual(r.m1[0][1], 'perna', 'onde já há coisa pior, a marca não entra');
  assert.equal(r.same, true, 'a lesão grave fica igual');

  const next = run(`T.fight({ goal: null, taken: 90 }); T.set(T.foe.id, 5); T.breath(9); const f0 = state.enginesV6.combat.playerFatigue; let s = null; for (let i = 0; i < 6 && !(s && s.combatState.result !== 'luta'); i++) s = T.scene({ type: 'combat' });
    const mark = state.injuries.find(i => i.cause === 'COMBAT_MARK'); const cs = s.combatState; T.scene({ type: 'tavern_round' }); const kept = state.injuries.find(i => i.cause === 'COMBAT_MARK');
    return { res: cs.result, sev: mark.severity, note: s.mechanicalNotes.some(n => /^Marca da luta/.test(n)), kept: Boolean(kept), tired: state.enginesV6.combat.playerFatigue > 0, breath: state.enginesV6.combat.playerStamina < 100 };`);
  assert.deepEqual(next, { res: 'vitoria', sev: 'moderada', note: true, kept: true, tired: true, breath: true });
});

await t('LM-05 ordem por velocidade: a rodada se resolve do mais rápido ao mais lento, e quem cai antes não age', () => {
  const r = run(`T.fight({ goal: null }); const all = T.many({}, 40); const sorted = all.every(o => o.order.filter(t => !t.first).every((t, i, l) => !i || t.speed <= l[i - 1].speed));
    const pos = (o, k) => o.order.findIndex(t => t.kind === k); const speed = (input) => T.probe(3, input).order.find(t => t.kind === 'capitao').speed; const plain = speed({}), heavy = speed({ heavy: true });
    addInjury('Capitão', 'Perna quebrada', { severity: 'grave', part: 'perna' }); const lame = speed({});
    T.set(T.foe.id, 3); T.fight({ intent: 'forte' }); const kill = T.many({}, 30).filter(o => o.ended === 'vitoria');
    return { n: all[0].order.length, sorted, stance: T.probe(1, { act: 'guarda' }).order[0], plain, heavy, lame, kill: kill.length, mute: kill.every(o => { const acted = o.order.map(t => t.acted); const foe = o.order.find(t => t.kind === 'inimigo').acted; return acted.lastIndexOf(true) < (acted.indexOf(false) + 1 || 99) && foe === (o.foeTurn !== 'nenhuma') && (foe || !o.reply); }), late: kill.filter(o => !o.order.find(t => t.kind === 'inimigo').acted).length };`);
  assert.equal(r.n, 5);
  assert.equal(r.sorted, true);
  assert.equal(r.stance.kind, 'capitao', 'a guarda sobe antes de qualquer golpe');
  assert.equal(r.plain - r.heavy, 15);
  assert.ok(r.lame < r.plain);
  assert.ok(r.kill > 0);
  assert.equal(r.mute, true, 'depois do último golpe, ninguém mais age');
  assert.ok(r.late > 0);
});

await t('LM-06 guarda: só defender quebra a guarda e deixa o capitão aberto; golpe forte quebra a do inimigo', () => {
  const r = run(`T.fight({ goal: null, intent: 'golpe', guard: 100 }); const seen = []; for (let i = 0; i < 8 && !seen.some(x => x.broke); i++) { T.set('PLAYER', 100); T.fight({ intent: 'golpe' }); const x = T.go({ act: 'guarda' }); seen.push({ guard: x.guard, broke: x.broke.captain, open: x.captainOpen }); }
    const hit = (open) => { T.set('PLAYER', 100); T.fight({ open, intent: 'golpe' }); return mean(T.many({}, 40).filter(o => o.reply).map(o => o.reply.totalDamage)); };
    const wide = hit(true), shut = hit(false); T.fight({ open: false, intent: 'golpe', guard: 100 }); const blocked = mean(T.many({ act: 'guarda' }, 40).filter(o => o.reply).map(o => o.reply.totalDamage));
    T.fight({ intent: 'guarda', foeGuard: 100, open: false }); T.breath(100); T.set(T.foe.id, 100); const x = T.go({ heavy: true }); const mult = state.enginesV6.combat.opening.mult; const y = T.go({ act: 'guarda' });
    return { seen, wide, shut, blocked, foe: x.broke.foe, mult, after: y.guard >= 0 };`);
  assert.ok(r.seen.length >= 3 && r.seen.length <= 4, JSON.stringify(r.seen));
  assert.equal(r.seen.at(-1).open, true);
  assert.ok(r.wide > r.shut * 1.2, JSON.stringify(r));
  assert.ok(r.blocked < r.shut * 0.6, JSON.stringify(r));
  assert.equal(r.foe, true);
  assert.equal(r.mult, 1.35);
});

await t('LM-07 fôlego: golpe forte gasta mais, sem fôlego ele não sai e o comum enfraquece, e parar devolve o ar', () => {
  const r = run(`T.fight({ goal: null, intent: 'golpe', habit: {} }); const hit = (n, input) => { T.breath(n); T.fight({ habit: {}, intent: 'golpe' }); return T.probe(5, input || {}); };
    const plain = hit(100), heavy = hit(100, { heavy: true }), short = hit(15), empty = hit(3, { heavy: true }), rest = hit(3, { act: 'guarda' });
    T.breath(8); T.scene({ type: 'combat' }); T.breath(8); const opts = F.roundChoices(T.foe.id).canHeavy; T.breath(90);
    return { cost: [100 - plain.breath, 100 - heavy.breath], dmg: [plain, heavy, short].map(o => o.result.totalDamage), empty: [empty.heavy, empty.outOfBreath, empty.shortBreath], rest: rest.breath, opts, back: F.roundChoices(T.foe.id).canHeavy };`);
  assert.ok(r.cost[1] >= r.cost[0] + 14, r.cost.join());
  assert.ok(r.dmg[1] > r.dmg[0] && r.dmg[2] < r.dmg[0], r.dmg.join());
  assert.deepEqual(r.empty, [false, true, true]);
  assert.equal(r.rest, 21);
  assert.deepEqual([r.opts, r.back], [false, true]);
});

await t('LM-08 moral: quem vai mal chama reforço, foge ou larga a arma; a Marinha não se rende', () => {
  const r = run(`const plan = (hp, patch) => { T.fight(Object.assign({ goal: null, call: 0, helped: false, breaks: 0 }, patch)); T.set(T.foe.id, hp); return [...new Set(T.many({ act: 'guarda' }, 10).map(o => o.sight.next || ''))]; };
    const next = (hp, patch) => { T.fight(Object.assign({ goal: null, call: 0, helped: false, breaks: 0, read: 5 }, patch)); T.set(T.foe.id, hp); T.set('PLAYER', 100); return T.probe(2, { act: 'guarda' }).sight.next; };
    const calls = next(60), helped = next(60, { helped: true }); const runs = next(6, { breaks: 3 });
    T.fight({ intent: 'fugir', goal: null }); T.set(T.foe.id, 10); const away = T.probe(1, { act: 'guarda' });
    T.fight({ intent: 'chamar', call: 0, helped: false }); T.set(T.foe.id, 90); const steps = []; for (let i = 0; i < 3; i++) { T.set('PLAYER', 100); if (i) T.fight({ intent: 'golpe' }); const x = T.go({ act: 'guarda' }); steps.push([x.foeTurn, x.sight.call, x.helpCame]); }
    const hit = (h) => { T.set('PLAYER', 100); T.fight({ helped: h, intent: 'golpe', open: false }); return mean(T.many({}, 40).filter(o => o.reply).map(o => o.reply.totalDamage)); };
    const out = { calls, helped, runs, away: [away.ended, away.reply, away.loot], steps, hard: hit(true), plain: hit(false) };
    T.tx(() => { state.enginesV6.combat.fight = null; }); T.foe = { id: 'NPC-CAC-T', name: 'Dona Fisga' }; T.rank('E'); out.hunter = next(4, { breaks: 3 });
    // O bando fica de fora: com os golpes de classe (ADR 0040), um tripulante rápido derruba antes quem está com 4 de vida e ia se render.
    T.tx(() => { state.crew.forEach(m => { m.captured = true; }); }); T.fight({ intent: 'render' }); const y = T.go({ act: 'guarda' }); out.yields = [y.ended, F.canFace(T.foe.id)]; return out;`);
  assert.equal(r.calls, 'chamar');
  assert.notEqual(r.helped, 'chamar', 'só chama uma vez');
  assert.equal(r.runs, 'fugir');
  assert.deepEqual(r.away, ['fuga_inimigo', null, null]);
  assert.deepEqual(r.steps, [['chamar', 2, false], ['golpe', 1, false], ['golpe', 0, true]]);
  assert.ok(r.hard > r.plain * 1.1, JSON.stringify(r));
  assert.equal(r.hunter, 'render');
  assert.deepEqual(r.yields, ['rendicao', false]);
});

await t('LM-09 observar: mostra o próximo golpe de verdade e o ponto fraco, que passa a render', () => {
  const r = run(`T.hour(10); T.fight({ goal: null, read: 0, habit: {}, intent: 'golpe' }); const v = [F.roundChoices(T.foe.id).sight]; const right = [];
    for (let i = 0; i < 3; i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); const x = T.go({ act: 'observar' }); v.push(x.sight); const y = T.probe(1, { act: 'guarda' }); right.push([x.sight.next, y.foeTurn]); }
    const hit = (read) => { T.fight({ read, habit: {}, intent: 'golpe' }); T.breath(100); return mean(T.many({}, 30).map(o => o.result.totalDamage)); };
    const known = hit(5), blind = hit(0); T.fight({ read: 0 }); const day = T.probe(1, { act: 'observar' }).watched.slow; T.hour(23); const night = T.probe(1, { act: 'observar' }).watched.slow; return { v, right, known, blind, day, night };`);
  assert.deepEqual([r.v[0].style, r.v[0].next, r.v[0].weak], [null, null, null], 'antes de olhar, nada se sabe');
  assert.ok(r.v[1].style && r.v[1].next);
  assert.ok(r.v[3].weak && r.v[3].gain);
  r.right.forEach(([said, did]) => assert.equal(said, did));
  assert.ok(r.known > r.blind, JSON.stringify([r.known, r.blind]));
  assert.deepEqual([r.day, r.night], [false, true]);
});

await t('LM-10 clima e hora: a luta lê o relógio e a frente do dia, e cada um pesa de um jeito', () => {
  const r = run(`const at = (kind, phase) => battleSkies(kind, phase); const mods = Object.fromEntries(Object.keys(BATTLE_SKIES).map(k => [k, battleMods('porto', [k])])); const base = battleMods('porto', []);
    const seen = {}; for (let d = 0; d < 400; d++) { T.tx(() => { state.enginesV6.worldSim.day += 1; }); const kind = weatherViewFor(state).kind; seen[kind] = F.roundChoices(T.foe.id).skies.join() === at(kind, dayPhaseOf(UVP_CLOCK.getMinute())).join(); }
    T.hour(2); const night = F.roundChoices(T.foe.id).skies.includes('noite'); T.hour(9); const day = F.roundChoices(T.foe.id).skies.includes('noite');
    T.fight({ goal: null }); T.seek(s => s.skies.includes('calor') || true, 1); const cost = (() => { const go = (skies) => skies; return [mods.calor.breath, mods.frio.breath]; })();
    return { seen, night, day, all: [at('chuva', 'manha'), at('tempestade', 'noite'), at('nevoeiro', 'manha'), at('ceu_aberto', 'tarde'), at('nevasca', 'manha')], cost, rain: mods.chuva.esquiva - base.esquiva, wind: mods.vento.voz - base.voz, fog: mods.neblina.engano - base.engano, dark: mods.noite.flee, unknown: Object.values(SKIES_BY_WEATHER).flat().filter(k => !BATTLE_SKIES[k]), kinds: Object.keys(SKIES_BY_WEATHER).filter(k => !WEATHER_KINDS[k]) };`);
  assert.ok(Object.values(r.seen).every(Boolean), JSON.stringify(r.seen));
  assert.deepEqual([r.night, r.day], [true, false]);
  assert.deepEqual(r.all, [['chuva'], ['chuva', 'vento', 'noite'], ['neblina'], ['calor'], ['frio', 'vento']]);
  assert.ok(r.rain < 0 && r.wind < 0 && r.fog > 0 && r.dark < 1 && r.cost.every(n => n > 0));
  assert.deepEqual([r.unknown, r.kinds], [[], []]);
});

const ENDINGS = {
  vitoria: `T.set(T.foe.id, 3); T.fight({ goal: null, intent: 'golpe' }); play({ type: 'combat' });`,
  recuo: `T.fight({ goal: null }); play({ type: 'combat_retreat' });`,
  derrota: `T.fight({ goal: null, intent: 'forte' }); T.rank('SS'); play({ type: 'combat_stall' }, 1);`,
  fuga_inimigo: `T.fight({ goal: null, intent: 'fugir' }); play({ type: 'combat_guard' });`,
  rendicao: `T.fight({ goal: null, intent: 'render' }); play({ type: 'combat_guard' });`,
  acordo: `T.tx(() => { state.currentScene.combatState = null; }); T.foe = { id: 'NPC-CAC-T', name: 'Dona Fisga' }; T.fight({ goal: null, intent: 'golpe' }); play({ type: 'combat_talk', talk: 'negociar' });`,
  objetivo: `T.fight({ goal: { id: 'carga', step: 1, need: 2, limit: 6, who: null } }); play({ type: 'combat_goal' });`
};
await t('LM-11 cena final: todo fim de luta fecha com uma cena só, sem número, e no meio da luta ela não aparece', () => {
  for (const [res, code] of Object.entries(ENDINGS)) {
    const r = run(`const closing = (s) => s.paragraphs.filter(p => p.emotion === 'Cena final').map(p => p.text); const open = closing(T.scene({ type: 'combat' })); let s = null;
      const play = (a, hp) => { for (let i = 0; i < 12 && !(s && s.combatState.result !== 'luta'); i++) { T.set('PLAYER', hp || 100); if (hp) T.fight({ intent: 'forte' }); s = T.scene(a); } }; ${code}
      const before = state.sceneHistory; return { res: s.combatState.result, open, end: closing(s), title: s.title, paras: s.paragraphs.map(p => p.text), at: s.paragraphs.findIndex(p => p.emotion === 'Cena final') };`);
    assert.equal(r.res, res);
    assert.deepEqual(r.open, []);
    assert.equal(r.end.length, 1, res);
    assert.ok(r.end[0].length > 40, r.end[0]);
    assert.ok(!/\d|undefined|null|NaN|[{}]/.test(r.end[0]), r.end[0]);
    assert.equal(r.at, 2, 'depois da rodada e da fala: a IA só reescreve os dois primeiros');
    assert.ok(!/undefined|\{/.test(r.title), r.title);
  }
});

await t('LM-12 nada do que o capitão tenta é sorteado: os mesmos fatos dão o mesmo resultado em qualquer semente', () => {
  const r = run(`T.fight({ goal: null }); const uniq = (l) => new Set(l.map(x => JSON.stringify(x))).size;
    return [['ambiente'], ['engano'], ['esquiva']].map(([k]) => uniq(T.many({ act: 'tentar', tryKind: k }, 40).map(o => [o.attempt.ok, o.attempt.force])))
      .concat(['provocar', 'render', 'negociar'].map(k => uniq(T.many({ act: 'falar', talk: k }, 40).map(o => [o.talk.ok, o.talk.force]))), uniq(T.many({ act: 'observar' }, 40).map(o => o.sight.style)));`);
  assert.deepEqual(r, [1, 1, 1, 1, 1, 1, 1]);
});

await t('LM-13 save do meio de uma luta antiga abre: o que falta nasce, e o placar antigo não quebra', () => {
  const r = run(`T.scene({ type: 'combat' }); T.tx(() => { const f = state.enginesV6.combat.fight; ['ground', 'goal', 'habit', 'guard', 'open', 'foeGuard', 'foeBreath', 'breaks', 'beat', 'intent', 'call', 'helped', 'read', 'used', 'taken', 'nerve'].forEach(k => { delete f[k]; });
      const c = state.currentScene.combatState; ['ground', 'skies', 'breath', 'guard', 'captainOpen', 'goal', 'sight', 'order', 'closing'].forEach(k => { delete c[k]; }); });
    const card = fightCardHtml(state.currentScene.combatState); const c = F.roundChoices(T.foe.id); const s = T.scene({ type: 'combat_guard' }); const card2 = fightCardHtml(s.combatState);
    return { card, card2, c: [c.ground, c.guard, c.captainOpen], round: s.combatState.round, res: s.combatState.result, guard: s.combatState.guard };`);
  assert.ok(!/undefined|NaN/.test(r.card + r.card2), r.card2);
  assert.ok(!r.card.includes('cena-luta-ordem') && r.card2.includes('cena-luta-ordem'));
  assert.deepEqual([r.c[1], r.c[2], r.round, r.res], [100, false, 2, 'luta']);
});

await t('LM-14 a frase livre alcança tudo que é novo, e só o que existe naquele lugar', () => {
  const r = run(`T.civil(); T.scene({ type: 'combat' }); T.set('PLAYER', 90); T.set(T.foe.id, 100); T.breath(100);
    const read = (text) => { const m = UVP_NARRATIVE_ENGINE.readFreeMove(text); if (!m.ok) return 'pergunta'; const e = m.meta.engineAction; return [e.type, e.tryKind, e.prop, e.heavy ? 'forte' : ''].filter(Boolean).join(' '); };
    const goal = (id) => ({ id, step: 0, need: 2, limit: 5, who: id === 'salvar' ? { id: 'NPC-CIV-T', name: 'Dona Benta' } : null });
    T.fight({ ground: 'mata', goal: goal('salvar'), used: [] }); T.scene({ type: 'combat_guard' }); T.set('PLAYER', 90); T.breath(100);
    const a = ['Tiro a Dona Benta daqui', 'Observo o jeito dele lutar', 'Procuro o ponto fraco', 'Levanto a guarda', 'Bato com toda a força', 'Solto o galho na cara dele', 'Me escondo na moita', 'Dou um soco'].map(read);
    T.fight({ ground: 'conves', goal: goal('carga'), used: ['retranca'] }); const b = ['Pego a carga e saio', 'Solto a retranca nele', 'Puxo o cabo'].map(read);
    T.fight({ goal: null }); const c = ['Seguro a porta'].map(read); return { a, b, c };`);
  assert.deepEqual(r.a, ['combat_goal', 'combat_watch', 'combat_watch', 'combat_guard', 'combat forte', 'combat_try ambiente galho', 'combat_try ambiente moita', 'combat']);
  assert.equal(r.b[0], 'combat_goal');
  assert.ok(!r.b[1].includes('retranca'), 'o que já foi usado não volta');
  assert.equal(r.b[2], 'combat_try ambiente cabo');
  assert.notEqual(r.c[0], 'combat_goal', 'sem objetivo, não há o que segurar');
});

await t('LM-15 a prosa fica no lugar da luta: nenhum cais no meio da mata, nenhuma rua no convés', () => {
  const r = run(`const bad = []; const kinds = [{ type: 'combat' }, { type: 'combat', heavy: true }, { type: 'combat_guard' }, { type: 'combat_watch' }, { type: 'combat_try', tryKind: 'ambiente' }, { type: 'combat_try', tryKind: 'engano', strike: true }, { type: 'combat_try', tryKind: 'esquiva' }, { type: 'combat_talk', talk: 'provocar' }, { type: 'combat_talk', talk: 'ordem', order: 'recuar' }, { type: 'combat_stall' }]; let n = 0;
    for (const ground of ['conves', 'mata', 'ruina']) { T.tx(() => { state.enginesV6.combat.fight = null; state.enginesV6.combat.defeated = {}; }); T.fight({}); T.fight({ ground, goal: null });
      for (let i = 0; i < 22; i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); T.breath(100); T.fight({ ground, intent: i % 5 === 4 ? 'chamar' : ['golpe', 'forte', 'guarda'][i % 3] }); T.tx(() => { state.injuries = state.injuries.filter(x => x.target === 'Capitão'); state.enginesV6.combat.fight.out = {}; state.enginesV6.combat.fight.hurt = []; });
        const s = T.scene(kinds[i % kinds.length]); n += 1; const ids = s.options.map(o => o.id); if (new Set(ids).size < ids.length) bad.push('id repetido: ' + ids.join()); const texts = [s.paragraphs[0].text].concat(s.options.flatMap(o => [o.label, o.risco, o.outcome])); texts.forEach(x => { if (!groundFits(x, ground)) bad.push(ground + ': ' + x); if (/undefined|NaN|\\{/.test(x)) bad.push(x); }); } }
    return { bad: [...new Set(bad)], n };`);
  assert.equal(r.n, 66);
  assert.deepEqual(r.bad, []);
});

// --- Uma luta no navegador para cada melhoria, em tela de celular ---

const SHOTS = process.env.LM_SHOTS || '';
/** Abre o jogo limpo, prepara a luta, joga pela tela e devolve o que `code` leu. */
async function play(page, name, code) {
  await page.openGame();
  await page.eval(ARCS_DRIVER);
  await page.eval(FIGHT_SETUP());
  const r = await page.eval(`(async () => {
    const F = UVP_COMBAT_RESOLVER;
    const wait = async (n) => { for (let i = 0; i < 80 && state.meta.sceneNumber === n; i++) await new Promise(ok => setTimeout(ok, 50)); if (state.meta.sceneNumber === n) throw new Error('a cena não andou'); };
    const S = {
      /** Abre a luta na tela, já com o que a melhoria pede. */
      open: (patch, act) => { T.set('PLAYER', 100); T.set(T.foe.id, 100); T.scene(act || { type: 'combat' }); T.fight(patch); S.draw(); },
      /** Redesenha a cena com a luta como ela está agora, como depois de abrir um save. */
      draw: () => { state.currentScene = UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: state.currentScene.id, worldDay: state.worldDay, label: 'Teste', outcome: state.currentScene.premise, state, cap: state.meta.captainName, sideCrew: null, snap: null, fight: state.currentScene.combatState }); renderJogar(); jumpToTab('jogar'); },
      tap: async (find) => { const n = state.meta.sceneNumber; const o = state.currentScene.options.find(find); if (!o) throw new Error('escolha ausente: ' + state.currentScene.options.map(x => x.label).join(' | ')); const b = document.querySelector('[data-opt="' + o.id + '"]'); const box = b.closest('details'); if (box) box.open = true; b.click(); await wait(n); return o.label; },
      say: async (text) => { const n = state.meta.sceneNumber; document.getElementById('free-move-input').value = text; document.getElementById('btn-submit-free-move').click(); await wait(n); },
      text: (id) => (document.getElementById(id) || { textContent: '' }).textContent.trim(),
      story: () => [...document.querySelectorAll('#cena-narracao .uvp-narration')].map(p => p.textContent).join('\\n')
    };
    const type = (x) => (o) => o.engineAction.type === x;
    const out = await (async () => { ${code} })();
    return { out, wide: document.documentElement.scrollWidth - innerWidth };
  })()`);
  assert.ok(r.wide <= 0, 'sobra ' + r.wide + ' de largura');
  assert.deepEqual(page.exceptions, [], 'sem erro na página');
  if (SHOTS) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    const shoot = async (file, target) => {
      await page.eval(`new Promise(ok => { document.getElementById('toast-box').innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy({ top: -80, behavior: 'instant' }); setTimeout(ok, 400); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SHOTS, file + '.png'), Buffer.from(shot.data, 'base64'));
    };
    await shoot(name, `(document.getElementById('cena-luta') || document.getElementById('cena-atual'))`);
    if (name.endsWith('cenario')) {
      await page.eval(`document.querySelectorAll('#cena-decisao details').forEach(d => { d.open = true; })`);
      await shoot('12-escolhas', `document.getElementById('cena-decisao')`);
    }
    await page.size(390, 844, true);
  }
  return r.out;
}

/** @type {Array<[string, string, string, (r: any) => void]>} id, título, código na página, conferência */
const PLAYS = [
  ['LM-N01', 'cenario', `T.seek(s => s.ground === 'mata'); S.open({ goal: null }); await S.tap(o => o.engineAction.prop); return { place: S.text('cena-luta-lugar'), story: S.story(), used: state.enginesV6.combat.fight.used.length };`,
    r => { assert.match(r.place, /Mata/); assert.equal(r.used, 1); assert.match(r.story, /galho|cipó|folhas/i); }],
  ['LM-N02', 'objetivo', `T.civil(); T.seek(s => s.goal && s.goal.id === 'salvar'); S.open({}); const goal = S.text('cena-luta-objetivo'); await S.tap(type('combat_goal')); const mid = S.text('cena-luta-objetivo'); await S.tap(type('combat_goal')); return { goal, mid, title: S.text('cena-titulo'), end: S.text('cena-luta-objetivo') };`,
    r => { assert.match(r.goal, /Tirar Dona Benta.*0 de 2/); assert.match(r.mid, /1 de 2/); assert.equal(r.title, 'Dona Benta está a salvo'); assert.match(r.end, /cumprido/); }],
  ['LM-N03', 'aprende', `S.open({ goal: null }); for (let i = 0; i < 3; i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); T.fight({ intent: 'golpe' }); await S.say('Dou um soco nele'); } return { story: S.story(), notes: state.currentScene.mechanicalNotes.join(' ') };`,
    r => { assert.match(r.notes, /já conhece esse golpe: rende 9\d%/); assert.match(r.story, /conhece esse golpe|mesmo golpe|decorou/); }],
  ['LM-N04', 'marcas', `S.open({ goal: null }); T.fight({ taken: 50 }); T.set(T.foe.id, 3); for (let i = 0; i < 6 && state.currentScene.combatState.active; i++) await S.tap(type('combat')); const chips = document.getElementById('cena-atual').textContent; const mark = state.injuries.find(i => i.cause === 'COMBAT_MARK'); const scene = state.currentScene; await S.tap(o => !/^combat/.test(o.engineAction ? o.engineAction.type : '')); const later = document.getElementById('cena-atual').textContent; renderJogar(); return { label: mark.label, chips, later, notes: scene.mechanicalNotes.join(' ') };`,
    r => { assert.ok(r.chips.includes(r.label), r.chips); assert.ok(r.later.includes(r.label), 'a marca segue na cena seguinte'); assert.match(r.notes, /Marca da luta/); }],
  ['LM-N05', 'velocidade', `S.open({ goal: null }); await S.tap(type('combat')); return [...document.querySelectorAll('#cena-luta-ordem li')].map(x => x.textContent);`,
    r => { assert.equal(r.length, 5, r.join()); const n = r.map(x => Number((/ (\d+)( \(não agiu\))?,?$/.exec(x) || [])[1])).filter(Number.isFinite); assert.ok(n.length >= 4 && n.every((v, i) => !i || v <= n[i - 1]), r.join()); }],
  ['LM-N06', 'guarda', `S.open({ goal: null, intent: 'golpe' }); let broke = 0; for (let i = 0; i < 6 && !broke; i++) { T.set('PLAYER', 100); T.fight({ intent: 'golpe' }); await S.tap(type('combat_guard')); if (state.currentScene.combatState.captainOpen) broke = i + 1; } return { broke, body: S.text('cena-luta-corpo'), story: S.story(), risk: state.currentScene.options[0].risco };`,
    r => { assert.ok(r.broke >= 3, JSON.stringify(r)); assert.match(r.body, /Guarda aberta/); assert.match(r.story, /guarda/); assert.match(r.risk, /aberta/); }],
  ['LM-N07', 'folego', `S.open({ goal: null, intent: 'golpe' }); T.breath(40); S.draw(); await S.tap(o => o.engineAction.heavy); const after = S.text('cena-luta-corpo'); const again = state.currentScene.options.some(o => o.engineAction.heavy); await S.tap(type('combat_guard')); return { after, again, rest: S.text('cena-luta-corpo') };`,
    r => { assert.ok(Number(/Fôlego (\d+)/.exec(r.after)[1]) < 20, r.after); assert.equal(r.again, false, 'sem ar, o golpe forte sai da lista'); assert.ok(Number(/Fôlego (\d+)/.exec(r.rest)[1]) > 20, r.rest); }],
  ['LM-N08', 'moral', `S.open({ goal: null, intent: 'chamar' }); T.set(T.foe.id, 60); await S.tap(type('combat_guard')); const call = S.text('cena-luta-leitura'); T.fight({ intent: 'fugir' }); await S.tap(type('combat_guard')); return { call, title: S.text('cena-titulo'), story: S.story() };`,
    r => { assert.match(r.call, /reforço em 2 rodadas/); assert.match(r.title, /foge/); }],
  ['LM-N09', 'observar', `T.hour(9); S.open({ goal: null }); await S.tap(type('combat_watch')); const one = S.text('cena-luta-leitura'); for (let i = 0; i < 4 && !state.currentScene.combatState.sight.weak; i++) { T.set('PLAYER', 100); await S.tap(type('combat_watch')); } return { one, two: S.text('cena-luta-leitura'), left: state.currentScene.options.some(type('combat_watch')) };`,
    r => { assert.match(r.one, /vem com um golpe|fechar a guarda|chamar|saída/); assert.match(r.two, /pisa torto|mão cansada|enxerga mal/); assert.equal(r.left, false); }],
  ['LM-N10', 'clima', `T.seek(s => s.skies.includes('chuva')); T.hour(22); S.open({ goal: null }); await S.tap(type('combat')); document.getElementById('cena-luta-lugar').closest('details').open = true; return { place: S.text('cena-luta-lugar'), hints: document.getElementById('cena-luta-lugar').closest('details').textContent, when: document.getElementById('cena-atual').textContent };`,
    r => { assert.match(r.place, /chuva/); assert.match(r.place, /noite/); assert.match(r.hints, /chão liso/i); assert.match(r.when, /noite|madrugada/); }],
  ['LM-N11', 'cena-final', `S.open({ goal: null, intent: 'golpe', taken: 50 }); T.set(T.foe.id, 3); for (let i = 0; i < 6 && state.currentScene.combatState.active; i++) await S.tap(type('combat')); const end = state.currentScene.paragraphs.find(p => p.emotion === 'Cena final').text; return { end, shown: S.story().includes(end), head: document.querySelector('#cena-luta > div').textContent };`,
    r => { assert.equal(r.shown, true); assert.equal(r.head, 'Vitória'); assert.ok(!/\d/.test(r.end)); }]
];

for (const [id, name, code, check] of PLAYS) {
  await t(`${id} no celular: ${name}`, async () => {
    // Um navegador por luta: o save de uma não aparece na outra.
    const { page, close } = await openRealBrowser();
    try {
      await page.size(390, 844, true);
      check(await play(page, `${id.slice(-2)}-${name}`, code));
    } finally {
      close();
    }
  });
}

console.log(`\n${passed}/${total} testes das melhorias da luta passaram.`);
process.exit(passed === total ? 0 : 1);
