#!/usr/bin/env node
// Luta de grupo (ADR 0045): até 6 inimigos contra o capitão e até 5 aliados. 6 é teto: quantos vêm sai do bando e da gente do lugar.
// LG-01 a LG-25 rodam em VM; LG-26, no Chromium real com o servidor na porta 3000.
// LG_ONLY=ID[,ID] roda só os testes com esses prefixos. LG_SHOTS=pasta grava as telas do LG-26.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.LG_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const SIX = "['combatente', 'combatente', 'medico', 'navegador', 'combatente', 'carpinteiro']";

/** Preparo comum. size() = quantos são hoje; want(good) anda os dias até o grupo servir; open() dá o primeiro golpe. */
const DRIVER = `const F = UVP_COMBAT_RESOLVER; const v6 = () => state.enginesV6; const C = () => v6().combat; const fight = () => C().fight; const id = T.foe.id;
  const view = () => F.groupView(fight() ? fight().foeId : id); const size = () => view().length || 1;
  const day = () => T.tx(() => { v6().worldSim.day += 1; });
  const want = (good) => { for (let d = 0; d < 400; d++) { if (good(size())) return size(); day(); } throw new Error('nenhum dia serviu'); };
  const open = (input) => F.exchange(Object.assign({ defenderId: id }, input));
  const go = (input) => F.exchange(Object.assign({ defenderId: fight() ? fight().foeId : id }, input));
  const full = () => T.tx(() => { const p = C().actorVitals.PLAYER; p.hp = p.maxHp; C().playerStamina = 100; C().playerFatigue = 0; });
  const up = () => view().filter(x => !x.how); const extras = () => view().filter(x => /^CAP-/.test(x.id));
  const quiet = () => T.tx(() => { fight().band.forEach(b => { if (b.own) b.own.intent = 'golpe'; }); fight().intent = 'golpe'; fight().goal = null; });
  const hold = (x, hp) => T.tx(() => { C().actorVitals[x].hp = hp; });
  T.gang();`;

function boot(crew) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(crew), r.sandbox);
  return r.sandbox;
}
const run = (code, crew) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${DRIVER} ${code} })()`, boot(crew))) ?? 'null');

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e); }
}

// ---- Quantos são ----

await t('LG-01 nem toda luta é de grupo: no mesmo lugar, há dia de um só e dia de vários, e quem briga sozinho segue sozinho', () => {
  const r = run(`const sizes = []; for (let i = 0; i < 40; i++) { sizes.push(size()); day(); }
    T.tx(() => { state.npcs.find(n => n.id === id).sozinho = true; }); const alone = []; for (let i = 0; i < 20; i++) { alone.push(size()); day(); } return { sizes, alone };`);
  const ones = r.sizes.filter(n => n === 1).length;
  assert.ok(ones > 2 && ones < 38, r.sizes.join());
  assert.ok(Math.max(...r.sizes) <= 5, 'três aliados e o capitão não puxam seis: ' + r.sizes.join());
  assert.deepEqual([...new Set(r.alone)], [1]);
});

await t('LG-02 o número segue o bando: capitão só luta com um, com gente atrás do cartaz são dois no máximo, e bando cheio chega a seis, nunca a sete', () => {
  const sizes = `const out = []; for (let i = 0; i < 60; i++) { out.push(size()); day(); } return out;`;
  const alone = run(sizes, '[]');
  const hunted = run('T.hunted(); ' + sizes, '[]');
  const many = run('T.hunted(); ' + sizes, SIX);
  assert.equal(Math.max(...alone), 1, alone.join());
  assert.equal(Math.max(...hunted), 2, hunted.join());
  assert.equal(Math.max(...many), 6, many.join());
  assert.ok(new Set(many).size > 1, 'nem com o bando cheio são sempre seis');
});

await t('LG-03 antes de o arco 1 acabar, o outro lado nunca é maior que o do capitão', () => {
  const r = run(`T.tx(() => { v6().arc1.status = 'ativo'; }); const out = []; for (let i = 0; i < 60; i++) { out.push(size()); day(); } return out;`, "['combatente']");
  assert.ok(Math.max(...r) <= 2, r.join());
});

await t('LG-04 olhar não muda nada: o mesmo dia dá sempre a mesma gente, e a prévia é a gente que aparece', () => {
  const r = run(`want(n => n >= 3); const a = JSON.stringify(view()); const s = JSON.stringify(state); const b = JSON.stringify(view()); const clean = s === JSON.stringify(state);
    const names = view().map(x => x.name); const o = open(); return { same: a === b, clean, names, real: o.foes.map(x => x.name), lead: o.lead, ids: state.npcs.filter(n => /^CAP-/.test(n.id)).length };`);
  assert.ok(r.same && r.clean);
  assert.deepEqual(r.real, r.names);
  assert.deepEqual([r.lead, r.ids], ['NPC-MAR-T', 0], 'capanga não entra no mundo por ter brigado');
});

await t('LG-05 gente da ilha de mal com o capitão entra antes dos capangas', () => {
  const r = run(`T.tx(() => { state.npcs.push({ id: 'NPC-LOC-T', name: 'Cabo Rasgo', role: 'Cabo da Marinha', kind: 'combatente', origin: 'Original', rank: 'D', alive: true, islandCode: state.islandCode, relationScore: -2 }); });
    want(n => n >= 2); const a = view().map(x => x.id); T.tx(() => { state.npcs.find(n => n.id === 'NPC-LOC-T').relationScore = 2; }); return { a, b: view().map(x => x.id) };`);
  assert.equal(r.a[1], 'NPC-LOC-T', r.a.join());
  assert.ok(!r.b.includes('NPC-LOC-T'), 'amigo não entra contra o capitão');
});

// ---- A rodada ----

await t('LG-06 cada inimigo tem a própria vida, e o capanga aguenta menos que quem manda', () => {
  const r = run(`want(n => n >= 3); const o = open({ act: 'guarda' }); return o.foes;`);
  const lead = r.find(x => x.lead);
  assert.ok(r.filter(x => !x.lead).every(x => x.maxHp < lead.maxHp && x.hp > 0), JSON.stringify(r));
  assert.equal(r.filter(x => x.target).length, 1);
});

await t('LG-07 trocar de alvo não gasta a vez, guarda o estado de cada um e recusa quem não está na luta', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); quiet(); T.tx(() => { fight().foeGuard = 33; fight().read = 2; }); const [a, b] = [view()[0].id, view()[1].id]; const before = [fight().round, C().turnCount];
    const x = F.setTarget(b); const there = [fight().foeId, fight().foeGuard, fight().read]; const y = F.setTarget(a); const back = [fight().foeId, fight().foeGuard, fight().read];
    return { x: x.ok, there, back, a, b, still: [fight().round, C().turnCount].join() === before.join(), stranger: F.setTarget('NPC-CAC-T').ok, y: y.ok };`);
  assert.ok(r.x && r.y && r.still);
  assert.equal(r.there[0], r.b);
  assert.notEqual(r.there[1], 33, 'a guarda de um não é a do outro');
  assert.deepEqual(r.back, [r.a, 33, 2]);
  assert.equal(r.stranger, false);
});

await t('LG-08 o golpe do capitão pega quem ele escolheu, e os outros só perdem vida pela mão do bando', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); quiet(); const b = view()[2].id; F.setTarget(b); const was = view(); const o = go({ act: 'golpe' });
    const by = {}; o.crew.filter(a => a.damage).forEach(a => { const k = a.target || o.struck.id; by[k] = (by[k] || 0) + a.damage; });
    return { struck: o.struck.id, b, dealt: o.result.totalDamage, lost: o.foes.map(x => [x.id, was.find(w => w.id === x.id).hp - x.hp]), by };`);
  assert.equal(r.struck, r.b);
  r.lost.forEach(([id, n]) => assert.equal(n, (r.by[id] || 0) + (id === r.b ? r.dealt : 0), id + ' ' + JSON.stringify(r)));
});

await t('LG-09 o bando se espalha sozinho; com a ordem de avançar, todo mundo vai em cima do alvo', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); quiet(); const aside = new Set(); for (let i = 0; i < 6 && up().length > 2; i++) { full(); go({ act: 'guarda' }).crew.filter(a => a.target).forEach(a => aside.add(a.target)); }
    const held = Object.keys(fight().held).length; let all = null; for (let i = 0; i < 8 && !all && fight(); i++) { full(); const o = go({ act: 'falar', talk: 'ordem', order: 'avancar' }); if (o.talk && o.talk.ok) all = o.crew.filter(a => a.damage && a.why === 'O capitão mandou.').map(a => a.target || null); }
    return { aside: aside.size, held, all };`, SIX);
  assert.ok(r.aside > 0 && r.all, JSON.stringify(r));
  assert.ok(r.all.every(x => x === null), 'quem obedece bate no alvo: ' + JSON.stringify(r.all));
});

await t('LG-10 não cabe todo mundo em volta do capitão: além do alvo, no máximo dois acham espaço por rodada', () => {
  const r = run(`T.hunted(); want(n => n === 6); open({ act: 'guarda' }); const out = []; for (let i = 0; i < 10 && fight(); i++) { full(); T.tx(() => { Object.keys(C().actorVitals).forEach(k => { C().actorVitals[k].hp = C().actorVitals[k].maxHp; }); }); quiet(); out.push((go({ act: 'guarda' }).sides || []).length); } return out;`, SIX);
  assert.ok(r.length === 10 && Math.max(...r) <= 2 && Math.max(...r) > 0, r.join());
});

await t('LG-11 quem do bando segura um inimigo apanha dele: a firmeza cai, vira ferida e, no zero, a pessoa sai da luta', () => {
  const r = run(`T.rank('B'); want(n => n >= 3); open({ act: 'guarda' }); const low = []; let out = null; let hurt = null;
    for (let i = 0; i < 40 && fight() && !out; i++) { full(); T.tx(() => { fight().band.forEach(b => { C().actorVitals[b.id].hp = C().actorVitals[b.id].maxHp; }); }); quiet(); const o = go({ act: 'guarda' }); low.push(Math.min(...o.crewState.map(c => c.grit)));
      hurt = hurt || o.wounds.find(w => !w.bad) || null; const w = o.wounds.find(x => x.bad); if (w) out = { name: w.name, how: o.crewState.find(c => c.name === w.name).how, injured: state.injuries.some(j => j.target === w.name) }; }
    return { low, hurt: Boolean(hurt), out };`);
  assert.ok(r.low[0] > r.low[r.low.length - 1], r.low.join());
  assert.ok(r.out && r.out.how === 'caido' && r.out.injured, JSON.stringify(r));
});

await t('LG-12 o golpe largo só aparece com dois ou mais inimigos de pé, e pega quem está em volta', () => {
  const r = run(`const has = () => F.moveMenu(fight().foeId).groups.some(g => g.moves.some(m => m.id === 'GLP-11')); const all = [];
    want(n => n >= 3); open({ act: 'guarda' }); quiet(); const many = has(); let swept = null; for (let i = 0; i < 12 && !swept && fight(); i++) { full(); const o = go({ act: 'golpe', moveId: 'GLP-11' }); if (!o.ok) throw new Error(o.msg); swept = o.swept || null; }
    return { many, swept };`);
  const solo = run(`T.tx(() => { state.npcs.find(n => n.id === id).sozinho = true; }); open({ act: 'guarda' }); return F.moveMenu(id).groups.some(g => g.moves.some(m => m.id === 'GLP-11'));`);
  assert.ok(r.many && r.swept && r.swept.length >= 1 && r.swept.every(x => x.damage > 0), JSON.stringify(r));
  assert.equal(solo, false);
});

// ---- Como acaba ----

await t('LG-13 a luta só acaba quando não sobra ninguém: cada um que cai é contado, a fama é de quem puxou, e o bolso dos capangas paga', () => {
  const r = run(`want(n => n >= 3); const n = size(); open({ act: 'guarda' }); const seen = []; let o = null; const money = state.meta.berries; let steps = 0;
    while (fight() && steps++ < 30) { full(); quiet(); hold(fight().foeId, 1); o = go({ act: 'golpe' }); seen.push(o.foes.filter(x => !x.how).length); }
    return { n, seen, ended: o.ended, downs: o.downs.length, purse: o.purse, gain: state.meta.berries - money, left: Object.keys(C().actorVitals).filter(k => /^CAP-/.test(k)), beaten: F.isBeaten(id), log: state.npcs.filter(x => /^CAP-/.test(x.id)).length };`);
  assert.equal(r.ended, 'vitoria');
  assert.ok(r.seen.slice(0, -1).every(x => x > 0) && r.seen.at(-1) === 0, r.seen.join());
  assert.ok(r.purse > 0 && r.gain >= r.purse && r.beaten, JSON.stringify(r));
  assert.deepEqual([r.left, r.log], [[], 0], 'capanga não fica no save');
});

await t('LG-14 sem quem manda, o resto perde a vontade', () => {
  const r = run(`T.hunted(); want(n => n >= 5); open({ act: 'guarda' }); quiet(); const kept = JSON.stringify(state); let rounds = 0; let gone = 0; hold(id, 1); F.setTarget(id); full(); let o = go({ act: 'golpe' });
    const led = o.downs.some(x => x.id === id); const how = []; while (fight() && rounds++ < 40) { full(); T.tx(() => { fight().band.filter(b => !b.how).forEach(b => { C().actorVitals[b.id].hp = Math.max(1, Math.round(C().actorVitals[b.id].maxHp * 0.3)); }); }); o = go({ act: 'guarda' }); how.push(...o.downs.map(d => d.how)); }
    return { led, how };`, SIX);
  assert.ok(r.led, 'quem manda caiu primeiro');
  assert.ok(r.how.some(h => h === 'fuga_inimigo' || h === 'rendicao'), 'alguém larga a briga: ' + r.how.join());
});

await t('LG-15 capanga que derruba o capitão vira gente de verdade; se foi com quem manda de pé, a conta é de quem manda', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); quiet(); hold(id, 1); full(); F.setTarget(id); go({ act: 'golpe' }); let o = null; let k = 0;
    while (fight() && k++ < 60) { T.tx(() => { fight().band.filter(b => !b.how).forEach(b => { C().actorVitals[b.id].hp = C().actorVitals[b.id].maxHp; }); C().actorVitals.PLAYER.hp = 1; }); quiet(); o = go({ act: 'observar' }); }
    const n = state.npcs.find(x => x.id === o.fallen.foeId); return { ended: o.ended, who: o.fallen.foeId, name: o.fallen.foeName, real: n && n.name };`);
  assert.equal(r.ended, 'derrota');
  assert.match(r.who, /^CAP-/);
  assert.equal(r.real, r.name);
});

await t('LG-16 recuar tira o bando inteiro da luta e cobra uma vez só', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); full(); const o = go({ act: 'fugir' }); return { ended: o.ended, flight: o.flight && o.flight.foeName, fight: fight(), left: Object.keys(C().actorVitals).filter(k => /^CAP-/.test(k)).length };`);
  assert.deepEqual([r.ended, r.fight, r.left], ['recuo', null, 0]);
  assert.ok(r.flight);
});

// ---- Quem vai com o capitão ----

await t('LG-17 o capitão escolhe até cinco antes da luta; depois do primeiro golpe o grupo está fechado, e quem ficou não luta', () => {
  const r = run(`const v0 = F.partyView(); const out0 = v0.members.find(m => !m.goes); const sixth = F.setParty(out0.id, true); const off = v0.members.find(m => m.goes); F.setParty(off.id, false); const swap = F.setParty(out0.id, true);
    const v1 = F.partyView(); T.tx(() => { state.npcs.find(n => n.id === id).sozinho = true; }); const o = open({ act: 'guarda' }); const late = F.setParty(off.id, true);
    return { n0: v0.members.filter(m => m.goes).length, auto: v0.auto, sixth: sixth.ok, swap: swap.ok, n1: v1.members.filter(m => m.goes).length, off: off.name, fighters: o.crewState.map(c => c.name), late: late.ok, locked: F.partyView().locked };`, SIX);
  assert.deepEqual([r.n0, r.auto, r.sixth, r.swap, r.n1, r.late, r.locked], [5, true, false, true, 5, false, true]);
  assert.ok(r.fighters.length === 5 && !r.fighters.includes(r.off), JSON.stringify(r));
});

// ---- Cena, texto e save ----

await t('LG-18 a cena leva o placar de todos, mirar em outro refaz as escolhas, e o nome escrito também escolhe', () => {
  const r = run(`want(n => n >= 3); T.scene({ type: 'combat_guard' }); const s0 = state.currentScene; const num = state.meta.sceneNumber; const b = s0.combatState.enemies[1]; const c = s0.combatState.enemies[2];
    const a = UVP_NARRATIVE_ENGINE.retarget(b.id); const s1 = state.currentScene; const html = fightCardHtml(s1.combatState);
    const said = UVP_NARRATIVE_ENGINE.readFreeMove('Dou um soco em ' + c.name); const plain = UVP_NARRATIVE_ENGINE.readFreeMove('Dou um soco');
    return { ok: a.ok, same: state.meta.sceneNumber === num, enemy: s1.combatState.enemy, b: b.name, c, opts: s1.options.filter(o => o.engineAction.defenderId).every(o => o.engineAction.defenderId === b.id), label: s1.options[0].label, buttons: (html.match(/data-foe-target/g) || []).length, n: s1.combatState.enemies.length,
      said: said.meta.engineAction, plain: plain.meta.engineAction.defenderId, bid: b.id, closed: UVP_NARRATIVE_ENGINE.retarget('NPC-CAC-T').ok };`);
  assert.ok(r.ok && r.same && r.opts && r.label.includes(r.b), JSON.stringify(r));
  assert.deepEqual([r.enemy, r.buttons, r.plain, r.closed], [r.b, r.n, r.bid, false]);
  assert.deepEqual([r.said.defenderId, r.said.defenderName], [r.c.id, r.c.name]);
});

await t('LG-19 a prosa de uma luta de grupo inteira sai limpa: sem número, sem lacuna e sem nome dobrado', () => {
  const r = run(`want(n => n >= 3); const text = []; let s = null; for (let i = 0; i < 25; i++) { full(); const f = fight(); s = T.scene({ type: 'combat', techniqueId: 'TEC-001', defenderId: f ? f.foeId : id, defenderName: f ? undefined : T.foe.name }); text.push(...s.paragraphs.map(p => p.text)); if (!s.combatState.active) break; }
    return { text, over: !s.combatState.active, closing: s.combatState.closing, enemy: s.combatState.enemy, enemies: s.combatState.enemies.map(e => e.how), names: state.crew.map(m => m.name) };`);
  const all = r.text.join('\n');
  assert.ok(r.over && r.closing.length > 20 && r.enemies.every(Boolean), JSON.stringify(r.enemies));
  assert.equal(r.enemy, 'Sargento Fole', 'no fim, o nome é de quem puxou a briga');
  assert.ok(!/\d|undefined|null|NaN|\{|\}|\.\./.test(all), (all.match(/.{40}(\d|undefined|null|NaN|\{|\}|\.\.).{20}/) || [all])[0]);
  r.names.forEach(n => assert.ok(!all.includes(n + ' ' + n), n + ' dobrado'));
});

await t('LG-20 o save no meio da luta de grupo volta igual, e luta aberta em save antigo segue sendo de um só', () => {
  const r = run(`want(n => n >= 3); open({ act: 'guarda' }); F.setTarget(view()[1].id); const before = JSON.stringify(view()); const copy = JSON.parse(JSON.stringify(state)); Object.keys(copy).forEach(k => { state[k] = copy[k]; }); const same = JSON.stringify(view()) === before; full(); const o = go({ act: 'golpe' });
    const old = { foeId: id, scene: state.meta.sceneNumber, round: 2, order: null, deaf: [], said: {}, heals: 0, heart: 0, hurt: [], out: {}, lines: [] }; T.tx(() => { C().fight = old; C().actorVitals[id].hp = C().actorVitals[id].maxHp; }); full(); const x = open({ act: 'golpe' });
    return { same, ok: o.ok, n: o.foes.length, oldOk: x.ok, oldFoes: x.foes.length };`);
  assert.ok(r.same && r.ok && r.n >= 3 && r.oldOk, JSON.stringify(r));
  assert.equal(r.oldFoes, 0);
});

// ---- Quem se oferece ----

const OFFER = `const offers = () => F.volunteers(id); const until = (good) => { for (let d = 0; d < 400; d++) { const v = offers(); if (good(v)) return v; day(); } throw new Error('ninguém serviu'); }; const going = () => F.partyView().members.filter(m => m.goes).map(m => m.id);`;

await t('LG-21 alguém do bando pode se oferecer: nem todo dia, no máximo dois, olhar não muda nada, e quem não confia no capitão não se oferece', () => {
  const r = run(`${OFFER} const n = []; let same = true; for (let d = 0; d < 60; d++) { const a = JSON.stringify(offers()); same = same && a === JSON.stringify(offers()); n.push(JSON.parse(a).length); day(); }
    const text = until(v => v.length).map(v => v.line).join(' '); T.tx(() => { state.crew.forEach(m => touchCrewRelation(captainDisplayName(), m.name, { affinity: 0, tension: 90 })); }); let cold = 0; for (let d = 0; d < 60; d++) { cold += offers().length; day(); }
    return { n, same, text, cold };`, SIX);
  const some = r.n.filter(Boolean).length;
  assert.ok(r.same && some >= 30 && some <= 54 && Math.max(...r.n) === 2, JSON.stringify(r.n));
  assert.ok(r.text.length > 5 && !/[{}\d]|undefined/.test(r.text), r.text);
  assert.equal(r.cold, 0);
  // O bando do começo do jogo é pequeno: com uma pessoa só a oferta também precisa acontecer.
  const few = run(`${OFFER} let n = 0; for (let d = 0; d < 60; d++) { n += offers().length; day(); } return n;`, "['navegador']");
  assert.ok(few >= 24 && few <= 54, `uma pessoa a bordo se ofereceu em ${few} de 60 dias`);
});

await t('LG-22 aceitar põe a pessoa no grupo, no lugar de quem a tela disse; ela vai com mais vontade, e o grupo de sempre volta depois', () => {
  const r = run(`${OFFER} F.setParty(going()[0], true); const v = until(l => l.some(x => x.swap)).find(x => x.swap); const before = going(); const a = F.answerVolunteer(v.id, id, true); const now = going(); const again = F.answerVolunteer(v.id, id, true); const shown = F.partyView().members.find(m => m.id === v.id).offered;
    const m = state.crew.find(k => k.id === v.id); const trust = () => crewRelationOf(captainDisplayName(), m.name).affinity; const t0 = trust();
    const o = open({ act: 'guarda' }); return { swap: v.swapId, id: v.id, before, a: a.ok, note: a.note, name: v.swap, now, again: again.ok, shown, ok: o.ok, brio: fight().brio, team: fight().team, t0, t1: trust(), locked: F.volunteers(id).length, after: going() };`, SIX);
  assert.ok(r.a && !r.again && r.shown && r.ok && r.note.includes(r.name), JSON.stringify(r));
  assert.ok(r.before.includes(r.swap) && !r.before.includes(r.id) && r.now.includes(r.id) && !r.now.includes(r.swap) && r.now.length === 5, JSON.stringify(r));
  assert.deepEqual([r.brio, r.team.includes(r.id), r.team.includes(r.swap), r.locked], [[r.id], true, false, 0]);
  assert.ok(r.t1 > r.t0 || r.t0 >= 100, `confiança ${r.t0} para ${r.t1}`);
  assert.deepEqual(r.after, r.before, 'o grupo de sempre volta');
});

await t('LG-23 dizer não deixa a pessoa de fora desta luta, a oferta não volta no mesmo dia, e o capitão ainda pode mudar na folha', () => {
  const r = run(`${OFFER} const v = until(l => l.some(x => x.goes)).find(x => x.goes); const a = F.answerVolunteer(v.id, id, false); const now = going(); const gone = !offers().some(x => x.id === v.id); const back = F.setParty(v.id, true); const fixed = going();
    return { id: v.id, a: a.ok, now, gone, back: back.ok, fixed, bad: UVP_NARRATIVE_ENGINE.changeParty(K => K.answerVolunteer('ninguem', id, true)) };`);
  assert.ok(r.a && r.gone && r.back && r.bad.msg === 'Essa oferta já passou.' && !r.now.includes(r.id) && r.fixed.includes(r.id), JSON.stringify(r));
});

await t('LG-24 com o inimigo já na frente, mudar o grupo não muda quantos ele trouxe; sem ele ali, a escolha de encarar refaz a conta', () => {
  const r = run(`want(n => n >= 4); T.tx(() => { state.currentScene.combatState = faceOff(state.npcs.find(n => n.id === id), F.getActorVitals(id)); }); const names = () => view().map(x => x.name).join(); const a = names(); going().slice(0, 3).forEach(x => F.setParty(x, false)); const b = names(); const o = open({ act: 'guarda' });
    return { a, b, foes: o.foes.map(x => x.name).join() };`.replace('want(', OFFER + ' want('), SIX);
  assert.deepEqual([r.b, r.foes], [r.a, r.a]);
  const q = run(`${OFFER} want(n => n >= 4); T.tx(() => { state.currentScene.combatState = null; state.currentScene.options = [{ id: 'x', label: 'Encarar', risco: 'velho', soloRisk: 'sozinho', engineAction: { type: 'combat', defenderId: id } }]; });
    const r = []; going().forEach(x => { UVP_NARRATIVE_ENGINE.changeParty(K => K.setParty(x, false)); r.push(state.currentScene.options[0].risco); }); return r;`, SIX);
  assert.ok(/contando com .+, cinco$/.test(q[0]) && q[4] === 'sozinho', JSON.stringify(q));
});

await t('LG-25 quem se ofereceu tem menos medo e perde menos firmeza que a mesma pessoa chamada', () => {
  const r = run(`want(n => n >= 4); open({ act: 'guarda' }); const ids = fight().team || state.crew.map(m => m.id); const sum = (brio) => { let lost = 0; let fear = 0; T.tx(() => { fight().brio = brio; }); for (let k = 0; k < 60; k++) { let o = null; UVP_TRANSACTION_ENGINE.run({ name: 'Sonda', engines: ['TESTE'], persist: false, throwOnResultFalse: true, execute: () => { C().turnCount = 2000 + k; o = go({ act: 'guarda' }); lost += o.crewState.reduce((a, c) => a + 100 - c.grit, 0); fear += o.crew.filter(x => x.act === 'hesitar' || x.act === 'fugir').length; return { ok: false, msg: 'sonda' }; } }); } return { lost, fear }; };
    return { a: sum([]), b: sum(ids) };`, SIX);
  assert.ok(r.b.lost < r.a.lost && r.b.fear < r.a.fear, JSON.stringify(r));
});

// ---- Tela ----

await t('LG-26 no celular: escolher aliados, ver os seis, mirar em outro com um toque, e nada passa da largura', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP(SIX));
    const shoot = async (name, target) => {
      if (!process.env.LG_SHOTS) return;
      fs.mkdirSync(process.env.LG_SHOTS, { recursive: true });
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target ? `${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -90);` : ''} setTimeout(ok, 600); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.LG_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 700));';
    // Antes do primeiro golpe: quem veio já está no placar, e a folha de aliados abre.
    const a = await page.eval(`(async () => { ${DRIVER} T.hunted(); want(n => n === 6); T.tx(() => { state.currentScene.combatState = faceOff(state.npcs.find(n => n.id === id), F.getActorVitals(id)); }); renderJogar(); jumpToTab('jogar'); ${wait}
      const fold = document.getElementById('jogar-grupo'); fold.querySelector('summary').click(); ${wait} const rows = [...document.querySelectorAll('[data-party-member]')];
      return { foes: document.querySelectorAll('#cena-luta .uvp-arena-foe').length, aims: document.querySelectorAll('[data-foe-target]').length, rows: rows.length, on: rows.filter(x => x.getAttribute('aria-checked') === 'true').length, tall: rows.every(x => x.getBoundingClientRect().height >= 44), wide: document.documentElement.scrollWidth }; })()`);
    assert.deepEqual(a, { foes: 6, aims: 0, rows: 6, on: 5, tall: true, wide: 390 }, JSON.stringify(a));
    await shoot('aliados', '');
    const b = await page.eval(`(async () => { const rows = () => [...document.querySelectorAll('[data-party-member]')]; const first = rows().find(x => x.getAttribute('aria-checked') === 'true').dataset.partyMember; rows().find(x => x.dataset.partyMember === first).click(); ${wait}
      const now = rows().find(x => x.dataset.partyMember === first).getAttribute('aria-checked'); const open = document.getElementById('jogar-grupo').open; rows().find(x => x.dataset.partyMember === first).click(); ${wait} const back = rows().find(x => x.dataset.partyMember === first).getAttribute('aria-checked'); closeSheets(); ${wait} return { now, open, back }; })()`);
    assert.deepEqual(b, { now: 'false', open: true, back: 'true' });
    await shoot('encontro', "document.getElementById('cena-luta')");
    // Alguém se oferece: a resposta é um toque, e o grupo muda na hora.
    const o = await page.eval(`(async () => { ${DRIVER} T.tx(() => { state.currentScene.combatState = null; }); for (let d = 0; d < 1500 && !(size() === 6 && (F.volunteers(id)[0] || {}).swap); d++) day(); T.tx(() => { state.currentScene.combatState = faceOff(state.npcs.find(n => n.id === id), F.getActorVitals(id)); }); renderJogar(); lucide.createIcons(); ${wait}
      const box = document.getElementById('cena-voluntarios'); const v = F.volunteers(id)[0]; const btns = [...box.querySelectorAll('button')]; return { id: v.id, said: box.innerText.includes(v.line), swap: box.innerText.includes(v.swap), one: btns.length === 2, tall: btns.every(b => b.getBoundingClientRect().height >= 44), wide: document.documentElement.scrollWidth }; })()`);
    assert.deepEqual([o.said, o.swap, o.one, o.tall, o.wide], [true, true, true, true, 390], JSON.stringify(o));
    await shoot('voluntario', "document.getElementById('cena-voluntarios')");
    const yes = await page.eval(`(async () => { document.querySelector('[data-offer-member="${o.id}"][data-offer-yes]').click(); ${wait} const row = document.querySelector('[data-party-member="${o.id}"]'); return { on: row.getAttribute('aria-checked'), text: row.textContent.includes('Se ofereceu'), gone: !document.querySelector('[data-offer-member="${o.id}"]'), focus: document.activeElement !== document.body, toast: document.getElementById('toast-box').innerText }; })()`);
    assert.ok(yes.toast.includes('vai com você, no lugar de ') && !yes.toast.includes('undefined'), yes.toast);
    assert.deepEqual([yes.on, yes.text, yes.gone, yes.focus], ['true', true, true, true]);
    // No meio da luta: seis no placar, um toque muda o alvo e as escolhas, sem passar a rodada.
    const c = await page.eval(`(async () => { ${DRIVER} T.scene({ type: 'combat', techniqueId: 'TEC-001' }); full(); T.scene({ type: 'combat_guard' }); renderJogar(); ${wait} const n = state.meta.sceneNumber; const btns = [...document.querySelectorAll('[data-foe-target]')]; const to = btns.find(x => x.getAttribute('aria-pressed') !== 'true');
      const name = state.currentScene.combatState.enemies.find(e => e.id === to.dataset.foeTarget).name; const tall = btns.every(x => x.getBoundingClientRect().height >= 44); to.click(); ${wait}
      const on = document.querySelector('[data-foe-target][aria-pressed="true"]'); const el = document.getElementById('tab-jogar');
      return { many: btns.length >= 5, tall, aimed: on.dataset.foeTarget === to.dataset.foeTarget, focus: document.activeElement === on, icons: Boolean(document.querySelector('#cena-decisao .uvp-choice-icon svg')), still: state.meta.sceneNumber === n, options: document.querySelector('#cena-decisao .opt-btn').innerText.includes(name), locked: !document.getElementById('jogar-grupo'), wide: document.documentElement.scrollWidth,
        small: [...el.querySelectorAll('#cena-luta *')].filter(x => !x.children.length && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 12).length }; })()`);
    assert.deepEqual(c, { many: true, tall: true, aimed: true, focus: true, icons: true, still: true, options: true, locked: true, wide: 390, small: 0 }, JSON.stringify(c));
    await shoot('mira', "document.getElementById('cena-luta')");
    // Tela estreita: o placar de seis não estoura.
    await page.size(320, 640, true);
    const d = await page.eval(`(async () => { ${wait} return document.documentElement.scrollWidth; })()`);
    assert.equal(d, 320);
    const e = await page.eval(`(async () => { ${DRIVER} T.tx(() => { const x = fight().band.filter(k => !k.how && k.id !== fight().foeId)[0]; C().actorVitals[fight().foeId].hp = 1; C().actorVitals[x.id].hp = 1; }); full(); T.scene({ type: 'combat', techniqueId: 'TEC-001', defenderId: fight().foeId }); renderJogar(); lucide.createIcons(); ${wait} return document.querySelectorAll('.uvp-arena-foe.is-out').length; })()`);
    assert.ok(e >= 1);
    await page.size(390, 844, true);
    await shoot('caidos', "document.getElementById('cena-luta')");
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`Luta de grupo: ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
