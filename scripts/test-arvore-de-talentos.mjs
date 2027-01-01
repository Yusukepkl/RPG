#!/usr/bin/env node
// Árvore de talentos e passivas (ADR 0038; pedido do Jhon de 01/01). AT-01 a AT-09 rodam na VM isolada. AT_ONLY=ID[,ID] roda só alguns.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.AT_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function run(code) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const F = UVP_COMBAT_RESOLVER; const live = () => state.enginesV6.combat.fight;
    const give = (n) => T.tx(() => { state.enginesV6.combat.talentos = { nos: (state.enginesV6.combat.talentos || {}).nos || [], vitorias: n }; });
    const solo = () => T.tx(() => { (state.crew || []).forEach(m => { m.captured = true; }); });
    ${code} })()`, r.sandbox)) ?? 'null');
}

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { fn(); passed += 1; console.log('PASS:', name); } catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e); }
}

t('AT-01 contas puras: efeitos somam ou multiplicam, e o tripulante pega os talentos da classe na ordem, até onde os pontos dão', () => {
  const out = run(`return { fx: talentFxOf(['TAL-POD-01', 'TAL-POD-05', 'TAL-CAP-01', 'TAL-CAR-02']), none: crewTalentPicks('medico', 0), two: crewTalentPicks('medico', 2), all: crewTalentPicks('combatente', 9) };`);
  assert.equal(out.fx.breath, 5);
  assert.ok(Math.abs(out.fx.crewStrike - 1.188) < 1e-9, String(out.fx.crewStrike));
  assert.deepEqual(out.none, []);
  assert.deepEqual(out.two, ['TAL-MED-01', 'TAL-MED-02']);
  assert.deepEqual(out.all, ['TAL-CMB-01', 'TAL-CMB-02', 'TAL-CMB-03']);
});

t('AT-02 capitão novo: nenhum ponto, a árvore aparece por galho, e aprender sem ponto é recusado', () => {
  const out = run(`const v = F.talentView(); return { left: v.left, branches: v.branches.map(b => b.id), learn: F.learnTalent('TAL-POD-01'), other: v.branches.some(b => b.nodes.some(n => n.id === 'TAL-CMB-01')) };`);
  assert.equal(out.left, 0);
  assert.deepEqual(out.branches, ['poder', 'classe', 'subclasse', 'raca']);
  assert.equal(out.learn.ok, false);
  assert.match(out.learn.msg, /pontos/);
  assert.equal(out.other, false, 'talento de outra classe não aparece na árvore do capitão');
});

t('AT-03 pontos vêm do que o capitão fez: estágio, mestre, lição de chefão e vitória difícil', () => {
  const out = run(`const a = F.talentView().earned.total;
    T.stage(3); const b = F.talentView().earned;
    T.tx(() => { state.captainCanon.powerSheet.learnedExtra = ['X-1']; state.enginesV6.combat.licoes = { folego: { from: 'Fulano', day: 1 } }; }); const c = F.talentView().earned;
    solo(); const cap = actorRankFromScores(F.getActorAxes('PLAYER').scores); T.rank(cap); T.set(T.foe.id, 1); const win = T.until({}, o => o.ended === 'vitoria');
    return { a, b, c, d: F.talentView().earned, win: win.talentPoint };`);
  assert.equal(out.a, 0);
  assert.ok(out.b.stage >= 2, JSON.stringify(out.b));
  assert.equal(out.c.master, 1);
  assert.equal(out.c.lesson, 1);
  assert.equal(out.win, true);
  assert.equal(out.d.bigWin, 1);
  assert.equal(out.d.total, out.c.total + 1);
});

t('AT-04 aprender: precisa do anterior, gasta o ponto e não se desfaz; a primeira subclasse fecha as outras', () => {
  const out = run(`give(6); const skip = F.learnTalent('TAL-POD-02'); const one = F.learnTalent('TAL-POD-01'); const two = F.learnTalent('TAL-POD-02');
    const sub = F.learnTalent('TAL-DIP-01'); const other = F.learnTalent('TAL-DUE-01'); const v = F.talentView();
    return { skip, one: one.ok, two: two.ok, sub: sub.ok, other, left: v.left, chosen: v.sub, again: F.learnTalent('TAL-POD-01') };`);
  assert.equal(out.skip.ok, false);
  assert.match(out.skip.msg, /Fôlego Treinado/);
  assert.equal(out.one && out.two && out.sub, true);
  assert.equal(out.other.ok, false);
  assert.match(out.other.msg, /Diplomata/);
  assert.equal(out.left, 3);
  assert.equal(out.chosen, 'Diplomata');
  assert.equal(out.again.ok, false);
});

t('AT-05 efeitos valem na luta: fôlego poupado e acerto a mais no menu', () => {
  const out = run(`solo(); T.set(T.foe.id, 999); T.fight({ intent: 'guarda' });
    const breath = () => { T.breath(100); const o = T.probe(1, { moveId: 'GLP-01' }); return o.breath; };
    const acc = () => F.moveMenu(T.foe.id).groups.find(g => g.id === 'corpo').moves.find(m => m.id === 'GLP-05').acc;
    const before = { breath: breath(), acc: acc() };
    give(10); ['TAL-POD-01', 'TAL-POD-02'].forEach(id => F.learnTalent(id));
    return { before, after: { breath: breath(), acc: acc() } };`);
  assert.equal(out.after.breath, out.before.breath + 2, JSON.stringify(out));
  assert.equal(out.after.acc, Math.min(100, out.before.acc + 6));
});

t('AT-06 Guarda de Veterano cansa menos a guarda', () => {
  const out = run(`solo(); T.set(T.foe.id, 999); T.set('PLAYER', 999); T.fight({ intent: 'golpe' });
    const guardLeft = () => { T.tx(() => { live().guard = 100; live().intent = 'golpe'; live().open = false; }); return T.probe(2, { act: 'guarda' }).guard; };
    const g0 = guardLeft();
    give(10); ['TAL-CAP-01', 'TAL-CAP-03'].forEach(id => F.learnTalent(id));
    const g1 = guardLeft();
    return { g0, g1 };`);
  assert.ok(out.g1 > out.g0, out.g1 + ' > ' + out.g0);
});

t('AT-07 bando: o tripulante pega os talentos sozinho pelo rank e pelo estágio, e eles pesam na luta dele', () => {
  const out = run(`const m = state.crew.find(x => UVP_CREW_ENGINE.crewClassText(x) && /Médico/.test(UVP_CREW_ENGINE.crewClassText(x))) || state.crew[0];
    const before = F.crewTalentView(m.id); const haki = { observacao: { marks: 0, lastDay: null, day: null }, armamento: { marks: 0, lastDay: null, day: null }, conquistador: { marks: 0, lastDay: null, day: null } };
    T.tx(() => { const cl = state.enginesV6.crewLife; cl.growth = Object.assign({}, cl.growth || {}, { [m.id]: { v: 1, rank: 'B', rankXp: 0, rankFeat: false, affinityId: null, path: null, second: null, mastery: {}, feats: {}, fruit: null, haki, school: null, lastTrainDay: null, lastFightDay: null } }); });
    const after = F.crewTalentView(m.id); return { before, after };`);
  assert.ok(out.after.points > out.before.points, JSON.stringify(out));
  assert.ok(out.after.nodes.some(n => n.got), JSON.stringify(out.after));
});

t('AT-08 save antigo: sem talentos guardados a luta e a árvore abrem; talento desconhecido no save é ignorado', () => {
  const out = run(`T.tx(() => { delete state.enginesV6.combat.talentos; }); const v = F.talentView(); T.tx(() => { state.enginesV6.combat.talentos = { nos: ['TAL-NAO-EXISTE'], vitorias: 'x' }; });
    const w = F.talentView(); solo(); T.set(T.foe.id, 999); const r = T.go({ moveId: 'GLP-01' }); return { a: v.spent, b: w.spent, c: w.earned.bigWin, ok: r.ok };`);
  assert.equal(out.a, 0);
  assert.equal(out.b, 0);
  assert.equal(out.c, 0);
  assert.equal(out.ok, true);
});

t('AT-09 tela: a ficha do capitão mostra a árvore com pontos e botão, e a ficha do tripulante mostra os talentos dele', () => {
  const out = run(`give(3); const html = captainTalentsHtml(); const m = state.crew[0]; T.tx(() => { const rec = state.npcs.find(n => n.id === m.id); if (rec) rec.rank = 'C'; });
    return { tree: html.includes('id="capitao-talentos"'), points: /3 pontos livres/.test(html), button: /data-talent="TAL-POD-01"/.test(html), crew: crewTalentsHtml(m) };`);
  assert.equal(out.tree, true);
  assert.equal(out.points, true);
  assert.equal(out.button, true);
  assert.match(out.crew, /Talentos/);
});

console.log(`\n${passed}/${total} testes da árvore de talentos passaram.`);
process.exit(passed === total ? 0 : 1);
