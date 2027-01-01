#!/usr/bin/env node
// Golpes de classe e subclasse (ADR 0040; pedido do Jhon de 01/01: golpes e talentos também para classes e subclasses, e o bando age sozinho).
// GC-01 a GC-07 rodam na VM isolada. GC_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.GC_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Pontos de talento para o capitão (vitórias difíceis) e os talentos da lista. */
const LEARN = (ids) => `T.tx(() => { state.enginesV6.combat.talentos = { nos: [], vitorias: 20 }; }); ${JSON.stringify(ids)}.forEach(id => { const r = F.learnTalent(id); if (!r.ok) throw new Error(id + ': ' + r.msg); });`;
/** O tripulante `m` sobe para o rank dado, com a ficha de crescimento inteira. */
const GROW = (rank) => `const haki = { observacao: { marks: 0, lastDay: null, day: null }, armamento: { marks: 0, lastDay: null, day: null }, conquistador: { marks: 0, lastDay: null, day: null } };
  T.tx(() => { const cl = state.enginesV6.crewLife; cl.growth = Object.assign({}, cl.growth || {}, { [m.id]: { v: 1, rank: '${rank}', rankXp: 0, rankFeat: false, affinityId: null, path: null, second: null,
    mastery: {}, feats: {}, fruit: null, haki, school: null, lastTrainDay: null, lastFightDay: null } }); });`;

function run(code) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const F = UVP_COMBAT_RESOLVER;
    const solo = () => T.tx(() => { (state.crew || []).forEach(m => { m.captured = true; }); });
    const combatente = () => state.crew.find(x => UVP_CREW_ENGINE.crewClassText(x) && /Combatente/.test(UVP_CREW_ENGINE.crewClassText(x))) || state.crew[0];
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

t('GC-01 cada classe do bando e cada subclasse do capitão têm dois golpes, e cada golpe abre com um talento da própria classe', () => {
  const out = run(`return { moves: CLASS_MOVES, tree: TALENT_TREE.map(t => ({ id: t.id, cls: t.cls || null, sub: t.sub || null })), status: Object.keys(STATUS_EFFECTS), stats: Object.keys(STAT_LABELS) };`);
  const ids = new Set(out.moves.map(m => m.id));
  assert.equal(ids.size, out.moves.length, 'código repetido');
  out.moves.forEach(m => {
    const t = out.tree.find(x => x.id === m.talent);
    assert.ok(t, m.id + ' sem talento');
    assert.equal(t.cls, m.cls, m.id);
    assert.equal(t.sub, m.sub || null, m.id);
    if (m.status) assert.ok(out.status.includes(m.status), m.id);
    if (m.stat) assert.ok(out.stats.includes(m.stat.id), m.id);
    assert.ok(m.kind === 'ataque' ? m.power > 0 : m.power === 0, m.id);
    assert.ok(/\{cap\}/.test(m.line), m.id);
  });
  const classes = [...new Set(out.tree.filter(x => x.cls && x.cls !== 'capitao').map(x => x.cls))];
  classes.forEach(c => assert.equal(out.moves.filter(m => m.cls === c).length, 2, c));
  ['Estrategista', 'Diplomata', 'Carismático', 'Duelista'].forEach(s => assert.equal(out.moves.filter(m => m.sub === s).length, 2, s));
  assert.equal(out.moves.filter(m => m.cls === 'capitao' && !m.sub).length, 2);
});

t('GC-02 menu do capitão: sem talento o golpe de classe aparece fechado com o talento que abre; aprendido, ele entra', () => {
  const out = run(`const before = F.moveMenu(T.foe.id).groups.find(g => g.id === 'classe').moves.map(m => [m.name, m.ready, m.why]); ${LEARN(['TAL-CAP-01'])}
    const after = F.moveMenu(T.foe.id).groups.find(g => g.id === 'classe').moves.map(m => [m.name, m.ready, m.why]); return { before, after };`);
  assert.deepEqual(out.before.find(m => m[0] === 'Ordem de Ataque'), ['Ordem de Ataque', false, 'Abre com o talento Voz de Comando']);
  assert.deepEqual(out.after.find(m => m[0] === 'Ordem de Ataque'), ['Ordem de Ataque', true, '']);
  assert.ok(out.after.some(m => m[0] === 'Bandeira no Alto' && !m[1]), JSON.stringify(out.after));
});

t('GC-03 subclasse: quem escolheu Duelista só vê os golpes de Duelista e os de Capitão', () => {
  const out = run(`${LEARN(['TAL-DUE-01'])} return F.moveBook().find(g => g.id === 'classe').moves.map(m => [m.name, m.sub, m.locked]);`);
  assert.ok(out.some(m => m[0] === 'Estocada' && !m[2]), JSON.stringify(out));
  assert.ok(out.some(m => m[0] === 'Finta' && m[2]));
  assert.ok(!out.some(m => m[1] && m[1] !== 'Duelista'), JSON.stringify(out));
});

t('GC-04 golpe de classe fechado é recusado; o aberto entra na rodada e deixa o efeito dele', () => {
  const out = run(`solo(); T.rank('B'); T.set(T.foe.id, 999); const shut = T.go({ moveId: 'CLS-CAP-01' }); ${LEARN(['TAL-CAP-01'])}
    const r = T.until({ moveId: 'CLS-CAP-01' }, o => o.move && o.move.ok); return { shut: [shut.ok, shut.msg], move: r.move, st: state.enginesV6.combat.fight.st.foe };`);
  assert.deepEqual(out.shut, [false, 'O capitão não sabe esse golpe.']);
  assert.equal(out.move.name, 'Ordem de Ataque');
  assert.deepEqual(out.move.stat, { side: 'foe', id: 'defesa', step: -1 });
  assert.equal(out.st.defesa, -1);
});

t('GC-05 o bando usa os próprios golpes sozinho: quem já pegou o talento da classe bate com o golpe dele, e a cena conta', () => {
  const out = run(`const m = combatente(); ${GROW('B')} T.tx(() => { state.crew.forEach(x => { if (x.id !== m.id) x.captured = true; }); }); T.set(T.foe.id, 999);
    const picked = F.crewMoveBook(m.id); const o = T.until({ act: 'guarda' }, x => (x.crew || []).some(c => c.memberId === m.id && c.move));
    const rec = o.crew.find(c => c.memberId === m.id); return { book: picked, rec };`);
  assert.ok(out.book.find(g => g.id === 'classe').moves.some(x => !x.locked), JSON.stringify(out.book));
  assert.ok(out.rec.move && /^CLS-/.test(out.rec.move.id), JSON.stringify(out.rec));
  assert.ok(out.rec.line.includes(out.rec.move.name === 'Soco Duplo' ? 'duas mãos' : ''), out.rec.line);
});

t('GC-06 bando sem talento bate com o golpe de sempre, como antes', () => {
  const out = run(`const m = combatente(); ${GROW('E')} T.tx(() => { state.crew.forEach(x => { if (x.id !== m.id) x.captured = true; }); }); T.set(T.foe.id, 999);
    const l = T.many({ act: 'guarda' }, 20).filter(Boolean).flatMap(o => o.crew || []).filter(c => c.memberId === m.id); return { moves: l.filter(c => c.move).length, hits: l.filter(c => c.act === 'golpe').length };`);
  assert.equal(out.moves, 0);
  assert.ok(out.hits > 0, JSON.stringify(out));
});

t('GC-07 a árvore diz qual golpe cada talento abre, e a ficha do tripulante lista os golpes da classe', () => {
  const out = run(`const m = combatente(); ${GROW('C')} const v = F.talentView(); const cap = v.branches.flatMap(b => b.nodes).find(n => n.id === 'TAL-CAP-01');
    const html = moveBookHtml(F.crewMoveBook(m.id), 'ficha-golpes', 'Golpes'); return { move: cap.move, crew: F.crewTalentView(m.id).nodes.map(n => n.move), html };`);
  assert.equal(out.move, 'Ordem de Ataque');
  assert.ok(out.crew.includes('Soco Duplo'), JSON.stringify(out.crew));
  assert.match(out.html, /Soco Duplo/);
  assert.match(out.html, /abre com o talento/);
});

console.log(`\n${passed}/${total} testes de golpes de classe passaram`);
if (passed !== total) process.exit(1);
