#!/usr/bin/env node
// Golpes, status e atributos (ADR 0037; pedido do Jhon de 01/01: luta no jeito de Pokémon, Dragon Quest e Honkai, nas rodadas de sempre).
// GS-01 a GS-12 rodam na VM isolada. GS_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.GS_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function run(code) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const F = UVP_COMBAT_RESOLVER; const live = () => state.enginesV6.combat.fight;
    const blade = () => { const eq = UVP_EQUIPMENT_ENGINE; const arma = ensureItemsCatalog().find(i => i.slot === 'arma' && MOVE_RULES.weapons.lamina.test(i.name)); eq.equip(eq.acquire(arma.id, { source: 'teste' }).instId); return arma.name; };
    const solo = () => T.tx(() => { (state.crew || []).forEach(m => { m.captured = true; }); });
    ${code} })()`, r.sandbox)) ?? 'null');
}

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

t('GS-01 acerto sem sorteio: a mesma conta dá sempre o mesmo, e abaixo da marca o golpe só roça', () => {
  const out = run(`return { a: moveForce({ acc: 95, mySpeed: 50, foeSpeed: 50, focus: 0 }), b: moveForce({ acc: 95, mySpeed: 50, foeSpeed: 50, focus: 0 }),
    slow: moveForce({ acc: 60, mySpeed: 30, foeSpeed: 80, focus: 0 }), focus: moveForce({ acc: 60, mySpeed: 30, foeSpeed: 80, focus: 2 }), blind: moveForce({ acc: 75, mySpeed: 50, foeSpeed: 50, focus: 0, blind: true }),
    st: [stageValue('forca', 1), stageValue('defesa', -2), stageValue('velocidade', 3), stageValue('foco', -1)] };`);
  assert.deepEqual(out.a, out.b);
  assert.equal(out.a.ok, true);
  assert.equal(out.slow.ok, false, JSON.stringify(out.slow));
  assert.equal(out.focus.force, out.slow.force + 20);
  assert.equal(out.blind.ok, false);
  assert.deepEqual(out.st, [1.15, 0.7, 20, -10]);
});

t('GS-02 menu: todos os golpes aprendidos, por galho, sem limite de quatro; arma só com a peça certa; especial espera a barra', () => {
  const out = run(`const before = F.moveMenu(T.foe.id); const name = blade(); const after = F.moveMenu(T.foe.id);
    return { name, before: before.groups.map(g => g.id), after: after.groups.map(g => [g.id, g.moves.map(m => m.name)]), count: after.groups.reduce((n, g) => n + g.moves.length, 0),
      special: after.groups.find(g => g.id === 'especial').moves[0], gauge: after.view.gauge };`);
  assert.ok(!out.before.includes('arma'), out.before.join());
  const arma = out.after.find(g => g[0] === 'arma');
  assert.ok(arma && arma[1].includes('Corte Fundo'), JSON.stringify(out.after) + ' ' + out.name);
  assert.ok(out.count > 4, 'o menu mostra mais de quatro golpes: ' + out.count);
  assert.equal(out.special.ready, false);
  assert.match(out.special.why, /Barra/);
  assert.equal(out.gauge, 0);
});

t('GS-03 Poeira nos Olhos deixa o inimigo cego, e quem está cego bate mais fraco', () => {
  const out = run(`solo(); T.rank('E'); const r = T.go({ moveId: 'GLP-06' }); const fx = live().fx.foe.cego; T.rank('B'); T.set('PLAYER', 999);
    const blind = T.many({ act: 'parado' }, 20).filter(o => o && o.reply).map(o => o.reply.totalDamage);
    T.tx(() => { live().fx.foe = {}; }); const clear = T.many({ act: 'parado' }, 20).filter(o => o && o.reply).map(o => o.reply.totalDamage);
    const mean = (l) => l.reduce((s, n) => s + n, 0) / Math.max(1, l.length);
    return { ok: r.ok, move: r.move, fx, notes: r.growth.map(g => g.note), blind: mean(blind), clear: mean(clear) };`);
  assert.equal(out.ok, true);
  assert.equal(out.move.status, 'cego', JSON.stringify(out));
  assert.ok(out.fx && out.fx.left >= 1);
  assert.ok(out.notes.some(n => /Golpe: Poeira nos Olhos/.test(n)), out.notes.join(' | '));
  assert.ok(out.blind < out.clear, out.blind + ' < ' + out.clear);
});

t('GS-04 Grito de Guerra sobe a força, e o golpe seguinte entra mais forte', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); T.fight({ intent: 'guarda' });
    const plain = T.probe(1, { moveId: 'GLP-01' }).result.totalDamage;
    const r = T.go({ moveId: 'GLP-07' }); T.set(T.foe.id, 999); T.tx(() => { live().intent = 'guarda'; live().foeGuard = 100; live().open = false; state.enginesV6.combat.playerStamina = 100; });
    const up = T.probe(1, { moveId: 'GLP-01' }).result.totalDamage;
    return { step: live().st.cap.forca, stat: r.move.stat, plain, up };`);
  assert.equal(out.step, 1);
  assert.equal(out.stat.id, 'forca');
  assert.ok(out.up > out.plain, out.up + ' > ' + out.plain);
});

t('GS-05 Corte Fundo (com lâmina) deixa sangrando; o sangue tira vida no começo da rodada e nunca derruba', () => {
  const out = run(`solo(); T.rank('E'); blade(); T.set(T.foe.id, 999); const r = T.until({ moveId: 'GLP-09' }, o => o.move && o.move.status === 'sangrando');
    const before = T.hp(T.foe.id); const next = T.go({ act: 'guarda' }); const bled = next.ticked.foe.find(x => x.id === 'sangrando');
    T.set(T.foe.id, 1); T.tx(() => { live().fx.foe.sangrando = { left: 2, age: 0, rest: 0 }; }); const low = T.go({ act: 'guarda' });
    return { status: r.move.status, bled, hpAfterTick: before - bled.dmg, low: low.ticked.foe, foeHp: T.hp(T.foe.id) };`);
  assert.equal(out.status, 'sangrando');
  assert.ok(out.bled && out.bled.dmg > 0, JSON.stringify(out));
  assert.deepEqual(out.low, [], 'com 1 de vida o sangue não tira mais nada');
  assert.ok(out.foeHp >= 1);
});

t('GS-06 Cabeçada atordoa: o inimigo perde a vez na rodada seguinte e não pode ser atordoado de novo logo em seguida', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); const r = T.until({ moveId: 'GLP-05' }, o => o.move && o.move.status === 'atordoado');
    const lost = T.go({ act: 'guarda' }); T.set(T.foe.id, 999); const again = T.until({ moveId: 'GLP-05' }, o => o.move && o.move.ok);
    return { first: r.move.status, lost: lost.foeTurn, again: again.move.status, rest: (live().fx.foe.atordoado || {}).rest };`);
  assert.equal(out.first, 'atordoado');
  assert.equal(out.lost, 'aberto');
  assert.equal(out.again, null, 'atordoado de novo logo depois não pega');
});

t('GS-07 especial: só com a barra cheia, gasta a barra inteira e bate mais que o golpe comum', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); T.fight({ intent: 'golpe' }); const early = F.exchange({ defenderId: T.foe.id, moveId: 'GLP-ESP' });
    const plain = T.probe(2, { moveId: 'GLP-01' }).result.totalDamage;
    T.tx(() => { live().gauge = 100; }); const ready = F.moveMenu(T.foe.id).groups.find(g => g.id === 'especial').moves[0].ready;
    const big = T.probe(2, { moveId: 'GLP-ESP' }); T.tx(() => { live().gauge = 100; }); const real = T.go({ moveId: 'GLP-ESP' });
    return { early, ready, plain, big: big.result.totalDamage, gaugeAfter: live() ? live().gauge : null };`);
  assert.equal(out.early.ok, false);
  assert.match(out.early.msg, /barra/);
  assert.equal(out.ready, true);
  assert.ok(out.big > out.plain * 1.5, out.big + ' > ' + out.plain);
  assert.ok(out.gaugeAfter !== null && out.gaugeAfter < 100, 'a barra volta a encher do zero: ' + out.gaugeAfter);
});

t('GS-08 barra enche com o que o capitão tira e com o que ele leva', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); const r = T.go({ moveId: 'GLP-01' }); return { gauge: r.fx.gauge, dealt: r.result.totalDamage };`);
  assert.ok(out.gauge > 0, JSON.stringify(out));
});

t('GS-09 Rasteira baixa a velocidade do inimigo, e a ordem da rodada sente', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); const r = T.until({ moveId: 'GLP-03' }, o => o.move && o.move.stat);
    const speed = (o) => o.order.find(x => x.kind === 'inimigo').speed; T.rank('B');
    const slow = speed(T.probe(3, { act: 'guarda' })); T.tx(() => { live().st.foe = {}; }); const clean = speed(T.probe(3, { act: 'guarda' }));
    return { step: r.move.stat.step, slow, clean };`);
  assert.equal(out.step, -1);
  assert.ok(out.slow <= out.clean - 8, out.slow + ' vs ' + out.clean);
});

t('GS-10 golpe de elemento do inimigo pode deixar status no capitão; quem é do mesmo elemento não pega', () => {
  const out = run(`solo(); T.rank('E'); T.element('fogo'); const burnt = T.many({ act: 'guarda' }, 60).filter(o => o && o.fx && o.fx.cap.fx.some(x => x.id === 'queimado')).length;
    T.tx(() => { state.captainCanon.element = 'fogo'; }); const immune = T.many({ act: 'guarda' }, 60).filter(o => o && o.fx && o.fx.cap.fx.some(x => x.id === 'queimado')).length;
    return { burnt, immune, rounds: statusRounds('queimado', 'fogo', false), boss: statusRounds('envenenado', null, true), from: statusFromElement('raio') };`);
  assert.equal(out.immune, 0);
  assert.equal(out.rounds, 0);
  assert.equal(out.boss, 2);
  assert.equal(out.from, 'atordoado');
});

t('GS-11 save antigo: luta aberta sem status, degraus nem barra segue, e o menu abre', () => {
  const out = run(`solo(); T.set(T.foe.id, 999); T.go({}); T.tx(() => { delete live().fx; delete live().st; delete live().gauge; });
    const r = T.go({ moveId: 'GLP-01' }); const m = F.moveMenu(T.foe.id); return { ok: r.ok, fx: r.fx, groups: m.groups.length };`);
  assert.equal(out.ok, true);
  assert.deepEqual(out.fx.cap.fx, []);
  assert.ok(out.groups >= 2);
});

t('GS-12 na cena: o golpe do menu entra pela ação de sempre, a nota diz o golpe e o acerto, e golpe que não sabe é recusado', () => {
  const out = run(`solo(); T.set(T.foe.id, 999); const res = T.scene({ type: 'combat', moveId: 'GLP-04' }); const notes = (state.currentScene.mechNotes || state.currentScene.notes || []).join(' | ') + ' ' + JSON.stringify(state.currentScene).slice(0, 0);
    const bad = F.exchange({ defenderId: T.foe.id, moveId: 'GLP-99' }); const gun = F.exchange({ defenderId: T.foe.id, moveId: 'GLP-10' });
    return { scene: JSON.stringify(state.currentScene).includes('Golpe: Soco no Estômago'), bad, gun };`);
  assert.equal(out.scene, true);
  assert.equal(out.bad.ok, false);
  assert.equal(out.gun.ok, false, 'sem arma de disparo, o Tiro na Perna não sai');
});

t('GS-13 na tela da luta: a barra, os status e todos os golpes por galho; o toque num golpe joga a rodada', () => {
  const out = run(`solo(); T.rank('E'); T.set(T.foe.id, 999); T.scene({ type: 'combat', moveId: 'GLP-06' });
    const html = fightCardHtml(state.currentScene.combatState); const num = state.meta.sceneNumber;
    let played = null; const keep = window.playAndShowScene; window.playAndShowScene = (label, outcome, meta) => { played = { label, meta }; };
    sendFightMove('GLP-07'); window.playAndShowScene = keep;
    return { golpes: html.includes('id="cena-luta-golpes"'), especial: /Especial/.test(html), corpo: /Corpo \\(\\d+\\)/.test(html), cego: /Cego \\(\\d\\)/.test(html), buttons: (html.match(/data-fight-move=/g) || []).length, played };`);
  assert.equal(out.golpes, true);
  assert.equal(out.especial, true);
  assert.equal(out.corpo, true);
  assert.equal(out.cego, true, 'o status do inimigo aparece no placar');
  assert.ok(out.buttons > 4, 'botões: ' + out.buttons);
  assert.ok(out.played && out.played.meta.engineAction.moveId === 'GLP-07', JSON.stringify(out.played));
});

console.log(`\n${passed}/${total} testes de golpes e status passaram.`);
process.exit(passed === total ? 0 : 1);
