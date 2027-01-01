#!/usr/bin/env node
// Bando mais raro (ADR 0033): gente aparece devagar, por um motivo, às vezes é rara, e quem morreu pode ser substituído.
// BR_ONLY=ID[,ID] roda só esses testes. BR_SHOTS=pasta grava as telas (BR-10).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.BR_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const DRIVER = `const v6 = () => state.enginesV6;
  const play = (ea, label) => { const r = advanceScene(label || 'Teste', '', { engineAction: ea, silentRender: true }); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; };
  const text = (s) => s.paragraphs.map(p => p.text).join(' '); const opt = (type) => state.currentScene.options.find(o => o.engineAction && o.engineAction.type === type);
  const calm = () => T.tx(() => { state.injuries = []; v6().combat.fight = null; });
  T.tx(() => { state.meta.berries = 500000; });`;

function boot(crew) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(FIGHT_SETUP(crew), r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${DRIVER} ${code} })()`, sb)) ?? 'null');
let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 20).join('\n') : e); }
}

const CREW = `const C = UVP_CREW_ENGINE; const P = UVP_PROCEDURAL_ENGINE; const done = () => { state.enginesV6.arc1.status = 'concluido'; }; const person = (id, classId, subclass) => ({ id, name: 'Pessoa ' + id, role: (CREW_CLASSES.find(c => c.id === classId) || {}).label + '/' + subclass, classId, subclass, age: 30, lockedAge: 30, alive: true, joinedDay: 1, stamina: 100 }); const fresh = () => T.tx(() => { state.recruitCandidates = []; state.enginesV6.crewLife.meet = null; });`;

await t('BR-01 quem se oferece espera dias: depois de uma pessoa, a próxima só vem com o prazo cumprido', () => {
  const o = run(boot(), `${CREW} T.tx(done); fresh(); const a = C.meetReady(); P.generateCrewCandidate({ salt: 'x', preferMina: false }); const b = C.meetReady(); const ev = RANDOM_EVENTS_POOL.find(e => e.kind === 'tripulante'); const n = state.recruitCandidates.length; const said = ev.effect(state); const same = state.recruitCandidates.length === n; H.days(CREW_MEET.restDays); return { a, b, same, said, c: C.meetReady() };`);
  assert.deepEqual(o, { a: true, b: false, same: true, said: 'Ninguém pediu vaga hoje.', c: true });
});

await t('BR-02 procurar nem sempre acha, cansa a ilha por uns dias e nunca falha para sempre', () => {
  const o = run(boot(), `${CREW} T.tx(done); const out = []; for (let i = 0; i < 40; i++) { T.tx(() => { state.recruitCandidates = []; }); const r = C.seekCompanion('t' + i); out.push(r.candidate ? 1 : 0); if (i === 0) out.again = C.seekCompanion('de-novo'); H.days(CREW_MEET.seek.days); } let run = 0, worst = 0; out.forEach(x => { run = x ? 0 : run + 1; worst = Math.max(worst, run); }); return { found: out.reduce((a, b) => a + b, 0), worst, max: CREW_MEET.seek.maxMisses, tired: out.again.tired };`);
  assert.ok(o.found >= 10 && o.found <= 28, 'achou ' + o.found + ' em 40');
  assert.ok(o.worst <= o.max, 'falhas seguidas: ' + o.worst);
  assert.equal(o.tired, true);
});

await t('BR-03 o médico morre: depois do luto, a vaga dele volta a aparecer, mesmo com candidatos deixados noutras ilhas', () => {
  const o = run(boot(), `${CREW} T.tx(() => { done(); state.crew = [person('M1', 'medico', 'Cirurgião'), person('V1', 'vigia', 'Batedor')]; const subs = CREW_CLASSES.find(c => c.id === 'medico').subclasses; state.recruitCandidates = subs.map((s, i) => Object.assign(person('LONGE-' + i, 'medico', s), { procedural: true, islandCode: 'EB-099', generatedDay: state.worldDay })); state.enginesV6.living.fallen = state.enginesV6.living.fallen || []; state.enginesV6.living.fallen.unshift({ id: 'M1', name: 'Pessoa M1', role: 'Médico/Cirurgião', day: state.worldDay, foe: 'X', buriedDay: null }); state.crew = state.crew.filter(m => m.id !== 'M1'); });
    const lost = C.lostRole(); const now = C.wantedClass('a'); H.days(CREW_MEET.lost.sureDays); const later = C.wantedClass('a'); let who = null, tries = 0; while (!who && tries++ < 8) { const r = C.seekCompanion('med' + tries); who = r.candidate || null; H.days(CREW_MEET.seek.days); }
    const joined = who && T.tx(() => { state.crew.push(person('M2', 'medico', who.subclass)); return true; }); return { lost: lost && [lost.classId, lost.died], now: now || null, later, who: who && who.classId, after: C.lostRole() };`);
  assert.deepEqual(o.lost, ['medico', true]);
  assert.equal(o.now, null);
  assert.equal(o.later, 'medico');
  assert.equal(o.who, 'medico');
  assert.equal(o.after, null);
});

await t('BR-04 quem não foi chamado segue a vida depois do prazo; quem espera uma prova ou foi vencido na luta fica', () => {
  const o = run(boot(), `${CREW} T.tx(() => { done(); const d = state.worldDay; const mk = (id, extra) => Object.assign(person(id, 'musico', 'Violinista'), { procedural: true, source: 'procedural', generatedDay: d, islandCode: state.islandCode }, extra); state.recruitCandidates = [mk('SOLTO'), mk('PROVA'), mk('VENCIDO', { source: 'derrotado' }), mk('ANTIGO', { generatedDay: undefined })]; state.enginesV6.crewLife.trials = { PROVA: { kind: 'favor', day: d, days: 0, done: false, rank: 'D', code: state.islandCode } }; });
    H.days(CREW_MEET.stayDays - 1); const a = state.recruitCandidates.map(c => c.id).includes('SOLTO'); H.days(2); return { a, left: state.recruitCandidates.map(c => c.id).filter(id => /^[A-Z]+$/.test(id)).sort() };`);
  assert.deepEqual(o, { a: true, left: ['ANTIGO', 'PROVA', 'VENCIDO'] });
});

await t('BR-05 o primeiro companheiro pode ter qualquer função e vira o braço direito', () => {
  const o = run(boot(), `${CREW} T.tx(() => { state.crew = []; state.recruitCandidates = []; const a = state.enginesV6.arc1; a.status = 'ativo'; a.milestones.bracoDireito = null; a.milestones.navegador = null; }); const want = UVP_ARC1.companionWanted(); const g = P.generateCrewCandidate({ classId: 'cozinheiro', free: true, preferMina: false, salt: 'coz' }); const r = C.recruitCandidate(g.candidate.id, {}); const m = state.crew[0]; return { want: want.classId, ok: r.ok, title: m && m.title, mark: Boolean(state.enginesV6.arc1.milestones.bracoDireito), next: UVP_ARC1.companionWanted().classId };`);
  assert.deepEqual(o, { want: null, ok: true, title: 'Braço direito', mark: true, next: 'navegador' });
});

await t('BR-06 gente rara existe, chega com o rank do topo do mar e poder próprio, aprende mais rápido, e nunca vem no arco 1', () => {
  const o = run(boot(), `${CREW} const roll = (n) => { let k = 0; for (let i = 0; i < n; i++) if (C.rollRare(() => (i + 0.5) / n)) k++; return k; }; fresh(); T.tx(() => { state.enginesV6.arc1.status = 'ativo'; }); const arc = roll(100); T.tx(done); const base = roll(100); T.tx(() => { state.enginesV6.crewLife.meet = { lastDay: 1, since: CREW_MEET.rare.pity, misses: 0, seeks: {} }; }); const pity = roll(100);
    const g = P.generateCrewCandidate({ rare: true, free: true, salt: 'rara' }); const c = g.candidate; const after = state.enginesV6.crewLife.meet.since; T.tx(() => { state.enginesV6.arc1.status = 'ativo'; }); const r = C.recruitCandidate(c.id, {}); const m = state.crew.find(x => x.id === c.id); return { arc, base, pity, rank: c.rank, top: regionRankRange(state.currentIsland).max, power: Boolean(c.affinityId), rare: c.rare, after, ok: r.ok, kept: m && m.rare, sheet: state.enginesV6.crewLife.growth[c.id].rare };`);
  assert.deepEqual([o.arc, o.base, o.pity], [0, 12, 100]);
  assert.equal(o.rank, o.top);
  assert.deepEqual([o.power, o.rare, o.after, o.ok, o.kept, o.sheet], [true, true, 0, true, true, true]);
});

await t('BR-07 procurar sem achar também é uma cena, com frase própria', () => {
  const o = run(boot(), `${CREW} T.tx(done); const seen = []; for (let i = 0; i < 14 && seen.length < 3; i++) { calm(); T.tx(() => { state.recruitCandidates = []; }); const s = play({ type: 'seek_companion' }); if (/Ninguém para o bando hoje/.test(s.mechanicalNotes.join(' '))) seen.push(SEEK_MISSES.find(x => text(s).includes(x)) || 'sem frase'); H.days(3); } return seen;`);
  assert.ok(o.length >= 2, JSON.stringify(o));
  assert.ok(!o.includes('sem frase') && new Set(o).size === o.length, JSON.stringify(o));
});

await t('BR-08 convite que o caixa não paga não aparece nas escolhas; com dinheiro, aparece', () => {
  const o = run(boot(), `${CREW} T.tx(() => { done(); state.recruitCandidates = [Object.assign(person('CARO', 'musico', 'Violinista'), { cost: 8000, islandCode: state.islandCode })]; state.meta.berries = 100; }); const has = () => { calm(); play({ type: 'rest_respiro' }); return Boolean(opt('recruit')); }; const poor = has(); T.tx(() => { state.meta.berries = 50000; }); return { poor, rich: has() };`);
  assert.deepEqual(o, { poor: false, rich: true });
});

await t('BR-09 com a rival, um gesto por dia', () => {
  const o = run(boot('[]'), `${CREW} T.tx(() => { const a = state.enginesV6.arc1; a.status = 'ativo'; a.antagonist = null; }); UVP_ARC1.meetRival(); const act = () => (UVP_ARC1.beats(state.meta.sceneNumber + 1).rival || {}).act; const a = act(); play({ type: 'arc_rival_act', actId: 'dividirSaque', reason: 'Metade do achado vai para a mesa deles.' }); const b = act(); H.days(1); return { a: Boolean(a), b: b || null, c: Boolean(act()) };`);
  assert.deepEqual(o, { a: true, b: null, c: true });
});

await t('BR-11 bando pequeno que procura gente acha em no máximo três tentativas', () => {
  const o = run(boot('[]'), `${CREW} T.tx(() => { done(); state.crew = []; }); let miss = 0, worst = 0; for (let i = 0; i < 30; i++) { T.tx(() => { state.recruitCandidates = []; }); const r = C.seekCompanion('s' + i); miss = r.candidate ? 0 : miss + 1; worst = Math.max(worst, miss); H.days(CREW_MEET.seek.days); } return worst;`);
  assert.ok(o <= 2, 'falhas seguidas: ' + o);
});

await t('BR-10 no celular: o selo de gente rara e a vaga de quem morreu aparecem no Bando', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const o = await page.eval(`(async () => { ${DRIVER} ${CREW} calm(); T.tx(() => { done(); state.crew = [Object.assign(person('R1', 'musico', 'Violinista'), { name: 'Lia Corda', rare: true })]; state.enginesV6.living.fallen = state.enginesV6.living.fallen || []; state.enginesV6.living.fallen.unshift({ id: 'M1', name: 'Nina Sal', role: 'Médico/Cirurgião', day: 1, foe: 'X', buriedDay: 1 }); }); renderAll(); jumpToTab('tripulacao'); await new Promise(ok => setTimeout(ok, 500)); const el = document.getElementById('tab-tripulacao'); el.querySelector('[data-vaga="medico"]').click(); await new Promise(ok => setTimeout(ok, 300)); const hint = document.getElementById('trip-vacancy-hint'); hint.scrollIntoView({ block: 'center', behavior: 'instant' }); return { rare: [...el.querySelectorAll('.uvp-crew-card')].filter(x => /Raro/.test(x.textContent)).map(x => x.querySelector('.uvp-crew-name').textContent), hint: hint.textContent, wide: document.documentElement.scrollWidth }; })()`);
    if (process.env.BR_SHOTS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.BR_SHOTS, 'bando.png'), Buffer.from(shot.data, 'base64'));
    }
    assert.deepEqual(o.rare, ['Lia Corda']);
    assert.ok(o.hint.includes('Era o lugar de Nina Sal'), o.hint);
    assert.ok(o.wide <= 390, 'largura ' + o.wide);
  } finally { await browser.close(); }
});

console.log(`[test-bando-mais-raro] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
